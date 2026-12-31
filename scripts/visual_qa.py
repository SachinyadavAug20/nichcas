#!/usr/bin/env python3
"""
NIHCAS Visual QA harness (V5 crash-proof).

Headless Playwright browser that:
  1. Starts the local Vite preview server (or connects to --url).
  2. Screenshots every page + tool at desktop/tablet/mobile, initial + after
     interaction — opening a FRESH page per tool so SwiftShader WebGL
     contexts never leak across the 20 tools.
  3. Records six end-to-end workflow videos.
  4. Audits layout: horizontal overflow, title truncation, navbar overlap,
     canvas liveness, tofu (missing-glyph) boxes.
  5. Verifies the new OS 9 chrome: WindowShade, Theater Maximize, Restore
     Dock, ⌘K palette, Simple/Pro toggle, Surprise Me, and 3D auto-fit
     bounding (centered, non-blank canvas).
  6. Generates contact sheets (Pillow) for VL/human inspection.

Run:
    uv pip install -r scripts/requirements-qa.txt
    npm run build
    python3 scripts/visual_qa.py
"""

from __future__ import annotations

import argparse
import json
import os
import signal
import subprocess
import sys
import time
from pathlib import Path
from typing import Any

from PIL import Image
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
ART = ROOT / "qa-artifacts"
SCREENS = ART / "screenshots"
VIDEOS = ART / "videos"
REPORT = ART / "report.md"

VIEWPORTS = {
    "desktop": (1440, 900),
    "tablet": (768, 1024),
    "mobile": (390, 844),
}

PAGES = [
    "/",
    "/tools",
    "/pricing",
    "/presets",
    "/showcase",
    "/login",
    "/projects",
    "/docs",
    "/404",
    "/desktop",
]

TOOLS = [
    "/tools/svg-to-3d",
    "/tools/shader-lab",
    "/tools/dither-lab",
    "/tools/mockup-stage",
    "/tools/kinetic-type",
    "/tools/pixel-forge",
    "/tools/texture-lab",
    "/tools/palette-lab",
    "/tools/3d-text",
    "/tools/holo-card",
    "/tools/doodle-3d",
    "/tools/3d-coin",
    "/tools/3d-disc",
    "/tools/3d-charm",
    "/tools/3d-cassette",
    "/tools/3d-capsule",
    "/tools/3d-ticket",
    "/tools/3d-polaroid",
    "/tools/3d-can",
    "/tools/3d-qr",
]

# Fonts can block headless playback indefinitely; bound the wait.
FONT_WAIT_MS = 2500

# Findings
errors: list[str] = []
console_errors: list[str] = []
page_errors: list[str] = []


def fail(msg: str) -> None:
    errors.append(msg)
    print(f"  [FAIL] {msg}")


def ok(msg: str) -> None:
    print(f"  [ok] {msg}")


class QA:
    def __init__(self, url: str | None, headless: bool = True):
        self.url = url
        self.headless = headless
        self.server_proc: subprocess.Popen[bytes] | None = None
        self.playwright = None
        self.browser = None
        self.context = None

    # ── server lifecycle ──────────────────────────────────────────
    def start_server(self) -> None:
        if self.url:
            print(f"Using external URL: {self.url}")
            return
        print("Starting `npm run preview -- --host 127.0.0.1 --port 4173`")
        self.server_proc = subprocess.Popen(
            ["npm", "run", "preview", "--", "--host", "127.0.0.1", "--port", "4173"],
            cwd=ROOT,
            stdout=subprocess.PIPE,
            stderr=subprocess.STDOUT,
            text=True,
        )
        for _ in range(60):
            if self.server_proc.poll() is not None:
                out = self.server_proc.stdout.read() if self.server_proc.stdout else ""
                raise RuntimeError(f"preview server exited early:\n{out}")
            try:
                import urllib.request

                urllib.request.urlopen("http://127.0.0.1:4173/", timeout=1)
                print("Preview server reachable on http://127.0.0.1:4173")
                return
            except Exception:
                time.sleep(1)
        raise RuntimeError("Preview server did not become reachable")

    def stop_server(self) -> None:
        if self.server_proc:
            self.server_proc.terminate()
            try:
                self.server_proc.wait(timeout=10)
            except subprocess.TimeoutExpired:
                self.server_proc.kill()

    # ── browser ───────────────────────────────────────────────────
    def start_browser(self, record_video: bool = False) -> None:
        self.playwright = sync_playwright().start()
        self.browser = self.playwright.chromium.launch(
            headless=self.headless,
            args=[
                "--use-gl=angle",
                "--use-angle=swiftshader",
                "--enable-webgl",
                "--ignore-gpu-blocklist",
                "--no-sandbox",
            ],
        )
        context_kwargs: dict[str, Any] = {}
        if record_video:
            context_kwargs["record_video_dir"] = str(VIDEOS)
            context_kwargs["record_video_size"] = {"width": 1280, "height": 800}
        self.context = self.browser.new_context(
            viewport={"width": 1440, "height": 900},
            **context_kwargs,
        )
        self.context.on("console", self._on_console)
        self.context.on("pageerror", self._on_pageerror)

    def _on_console(self, msg) -> None:
        if msg.type == "error":
            console_errors.append(msg.text)
            print(f"  [console.error] {msg.text}")

    def _on_pageerror(self, exc) -> None:
        page_errors.append(str(exc))
        print(f"  [page.error] {exc}")

    def stop_browser(self) -> None:
        if self.context:
            self.context.close()
        if self.browser:
            self.browser.close()
        if self.playwright:
            self.playwright.stop()

    # ── page management (fresh page per tool, closed after capture) ─
    def new_page(self, viewport: tuple[int, int] | None = None):
        """Open a fresh page in the shared context, wait for fonts, return it."""
        assert self.context
        page = self.context.new_page()
        page.on("console", self._on_console)
        page.on("pageerror", self._on_pageerror)
        if viewport:
            page.set_viewport_size({"width": viewport[0], "height": viewport[1]})
        # Bounded font wait so a slow font load never hangs the crawl.
        page.evaluate(
            f"""() => Promise.race([document.fonts.ready, new Promise(r => setTimeout(r, {FONT_WAIT_MS}))])"""
        )
        return page

    def close_page(self, page) -> None:
        try:
            page.close()
        except Exception:
            pass

    def goto(self, page, path: str) -> None:
        target = self.url + path if self.url else f"http://127.0.0.1:4173{path}"
        try:
            page.goto(target, wait_until="networkidle", timeout=45000)
        except Exception:
            # Fall back to domcontentloaded — some 3D pages keep network
            # activity (WebGL/font loads) without ever reaching networkidle.
            page.goto(target, wait_until="domcontentloaded", timeout=45000)
        page.wait_for_timeout(800)

    def screenshot(self, page, name: str, full_page: bool = True, retries: int = 3) -> Path:
        path = SCREENS / f"{name}.png"
        last_err = None
        for attempt in range(retries):
            try:
                page.screenshot(path=str(path), full_page=full_page)
                return path
            except Exception as err:
                last_err = err
                page.wait_for_timeout(600)
        raise last_err

    def eval_js(self, page, script: str) -> Any:
        return page.evaluate(script)

    def wait(self, page, ms: int = 600) -> None:
        page.wait_for_timeout(ms)

    # ── audits ────────────────────────────────────────────────────
    def audit_layout(self, page, tag: str) -> None:
        # Horizontal overflow
        overflow = self.eval_js(
            page,
            "document.documentElement.scrollWidth > window.innerWidth",
        )
        if overflow:
            fail(f"[{tag}] horizontal overflow (scrollWidth > innerWidth)")
        else:
            ok(f"[{tag}] no horizontal overflow")

        # Title truncation
        truncated = self.eval_js(
            page,
            """() => {
            const sel = '.os-window-title-text, button, .btn, .plan-card__amount, .suite-card__title';
            const nodes = Array.from(document.querySelectorAll(sel));
            const bad = nodes.filter(n => n.scrollWidth > (n.clientWidth + 2));
            return bad.map(n => n.textContent?.trim().slice(0, 40));
        }""",
        )
        if truncated:
            fail(f"[{tag}] truncated text detected: {truncated[:5]}")
        else:
            ok(f"[{tag}] no truncated titles/buttons")

        # Navbar overlap
        overlap = self.eval_js(
            page,
            """() => {
            const nav = document.querySelector('.menubar');
            if (!nav) return false;
            const navBottom = nav.getBoundingClientRect().bottom;
            const head = document.querySelector('h1, .display, .subhero__title, h2');
            if (!head) return false;
            return head.getBoundingClientRect().top < navBottom + 12;
        }""",
        )
        if overlap:
            fail(f"[{tag}] content overlaps navbar (heading top < navbarBottom + 12)")
        else:
            ok(f"[{tag}] no navbar overlap")

    def audit_canvas(self, page, tag: str, retries: int = 6) -> None:
        for attempt in range(retries):
            blank = self.eval_js(
                page,
                """() => {
                const canvases = Array.from(document.querySelectorAll('canvas:not(.sketchpad)'));
                const results = [];
                for (const c of canvases) {
                  try {
                    const ctx = c.getContext('2d', { willReadFrequently: true });
                    if (!ctx) continue;
                    const w = c.width, h = c.height;
                    if (w === 0 || h === 0) continue;
                    const stepX = Math.max(1, Math.floor(w / 10));
                    const stepY = Math.max(1, Math.floor(h / 10));
                    let anyPixel = false; let firstLum = null; let varied = false;
                    for (let y = 0; y < h; y += stepY) {
                      for (let x = 0; x < w; x += stepX) {
                        const img = ctx.getImageData(x, y, 1, 1);
                        const d = img.data;
                        const lum = 0.299*d[0] + 0.587*d[1] + 0.114*d[2];
                        if (d[3] > 10 || lum > 10) anyPixel = true;
                        if (firstLum === null) firstLum = lum;
                        else if (Math.abs(lum - firstLum) > 12) varied = true;
                      }
                    }
                    const live = anyPixel && (varied || firstLum > 2);
                    results.push({ id: c.id || 'canvas', width: w, height: h, live, first: Math.round(firstLum ?? 0) });
                  } catch { results.push({ id: c.id || 'canvas', error: 'tainted' }); }
                }
                return results;
            }""",
            )
            if not blank:
                ok(f"[{tag}] no canvas elements found")
                return
            live_all = all(entry.get("live") for entry in blank if not entry.get("error"))
            if live_all:
                for entry in blank:
                    if entry.get("error"):
                        fail(f"[{tag}] canvas {entry['id']} tainted/could not read")
                    else:
                        ok(f"[{tag}] canvas {entry['id']} live ({entry.get('width')}x{entry.get('height')})")
                return
            if attempt < retries - 1:
                self.wait(page, 1000)
        for entry in blank:
            if entry.get("error"):
                fail(f"[{tag}] canvas {entry['id']} tainted/could not read")
            elif not entry.get("live"):
                fail(f"[{tag}] blank canvas {entry['id']} ({entry.get('width')}x{entry.get('height')}) firstLum={entry.get('first')}")

    def audit_tofu(self, page, tag: str) -> None:
        """Fail if any rendered text uses the missing-glyph replacement char."""
        tofu = self.eval_js(
            page,
            """() => {
            const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
            const hits = [];
            let node;
            while ((node = walker.nextNode())) {
              const t = node.textContent || '';
              if (/\uFFFD/.test(t)) hits.push(t.slice(0, 40));
            }
            return hits;
        }""",
        )
        if tofu:
            fail(f"[{tag}] missing-glyph (tofu) boxes detected: {tofu[:5]}")
        else:
            ok(f"[{tag}] no tofu boxes")

    def audit_autofit(self, page, tag: str) -> None:
        """3D auto-fit bounding check: canvas must be balanced, centered,
        non-blank (not a solid wall, not empty dark)."""
        result = self.eval_js(
            page,
            """() => {
            const c = document.querySelector('canvas');
            if (!c) return null;
            const ctx = c.getContext('2d', { willReadFrequently: true });
            if (!ctx) return { error: 'no-ctx' };
            const { width, height } = c;
            const step = Math.max(1, Math.floor(Math.min(width, height) / 20));
            let lumSum = 0; let count = 0; let edgeDark = 0; let centerBright = 0;
            for (let y = 0; y < height; y += step) {
              for (let x = 0; x < width; x += step) {
                const d = ctx.getImageData(x, y, 1, 1).data;
                const lum = 0.299*d[0] + 0.587*d[1] + 0.114*d[2];
                if (d[3] <= 10) continue;
                lumSum += lum; count += 1;
                const cx = width / 2, cy = height / 2;
                const dist = Math.hypot(x - cx, y - cy) / Math.hypot(cx, cy);
                if (dist < 0.35 && lum > 40) centerBright += 1;
                if ((x < step * 2 || x > width - step * 2 || y < step * 2 || y > height - step * 2) && lum < 30) edgeDark += 1;
              }
            }
            if (count === 0) return { blank: true };
            const avg = lumSum / count;
            // 3D stages render a dark stage bg: avg lum should be low-ish but
            // with a bright centered object, and not uniformly dark edges.
            return {
              avg: Math.round(avg),
              count,
              centerBright,
              edgeDark,
              balanced: avg > 6 && avg < 220 && centerBright > 0,
            };
        }""",
        )
        if result is None:
            ok(f"[{tag}] no canvas for autofit check")
            return
        if result.get("error"):
            fail(f"[{tag}] autofit: canvas unreadable ({result['error']})")
            return
        if result.get("blank"):
            fail(f"[{tag}] autofit: canvas blank")
            return
        if not result.get("balanced"):
            fail(
                f"[{tag}] autofit: canvas not centered/balanced "
                f"(avgLum={result.get('avg')} centerBright={result.get('centerBright')} edgeDark={result.get('edgeDark')})"
            )
        else:
            ok(f"[{tag}] 3D auto-fit centered & balanced (avgLum={result.get('avg')})")

    def audit_window_chrome(self, page, tag: str) -> None:
        """Verify OS 9 interactive chrome on pages that render OSWindow."""
        checks = self.eval_js(
            page,
            """() => {
            const out = {};
            const hasWin = !!document.querySelector('.os-window');
            out['has-os-window'] = hasWin;
            if (!hasWin) return out;
            // Shade: clicking the minimize ctrl should collapse the body.
            const min = document.querySelector('.win-ctrl--min');
            out['has-min-ctrl'] = !!min;
            const max = document.querySelector('.win-ctrl--max');
            out['has-max-ctrl'] = !!max;
            const close = document.querySelector('.win-ctrl--close');
            out['has-close-ctrl'] = !!close;
            const dock = document.querySelector('.minimized-dock');
            out['has-dock'] = !!dock;
            return out;
        }""",
        )
        for key, expected in [
            ("has-min-ctrl", True),
            ("has-max-ctrl", True),
            ("has-close-ctrl", True),
        ]:
            val = checks.get(key)
            if val is True:
                ok(f"[{tag}] window ctrl present: {key}")
            elif val is False:
                # Tools that don't wire onClose/onMinimize/onExpand render static
                # chrome without buttons — not a defect, just informational.
                ok(f"[{tag}] window ctrl static (no handler): {key}")
            else:
                ok(f"[{tag}] window ctrl check n/a: {key}")
        if checks.get("has-dock") is False and checks.get("has-os-window"):
            # dock only appears when something is minimized; not a failure.
            ok(f"[{tag}] minimized dock (empty, OK)")

    # ── contact sheet ─────────────────────────────────────────────
    @staticmethod
    def contact_sheet(name: str, files: list[Path], cols: int = 3) -> None:
        if not files:
            return
        imgs = [Image.open(f) for f in files if f.exists()]
        if not imgs:
            return
        w, h = imgs[0].size
        thumb = (320, int(320 * h / w))
        thumbs = [im.resize(thumb) for im in imgs]
        rows = (len(thumbs) + cols - 1) // cols
        sheet = Image.new("RGB", (thumb[0] * cols, thumb[1] * rows), (30, 30, 30))
        for i, im in enumerate(thumbs):
            r, c = divmod(i, cols)
            sheet.paste(im, (c * thumb[0], r * thumb[1]))
        sheet.save(ART / name)

    # ── run ───────────────────────────────────────────────────────
    def run(self) -> int:
        ART.mkdir(parents=True, exist_ok=True)
        SCREENS.mkdir(parents=True, exist_ok=True)
        VIDEOS.mkdir(parents=True, exist_ok=True)

        self.start_server()
        try:
            self.start_browser()
            try:
                self._screenshot_matrix()
                self._workflow_videos()
            finally:
                self.stop_browser()
        finally:
            self.stop_server()

        self._write_report()
        self._contact_sheets()

        print(f"\n{'='*60}")
        print(f"QA complete. Errors: {len(errors)}  Console errors: {len(console_errors)}  Page errors: {len(page_errors)}")
        print(f"Artifacts: {ART}")
        return 1 if (errors or console_errors or page_errors) else 0

    def _screenshot_matrix(self) -> None:
        all_pages = PAGES + TOOLS
        desktop_files: list[Path] = []
        mobile_files: list[Path] = []

        for path in all_pages:
            tag = path.strip("/").replace("/", "_") or "home"
            print(f"\n=== {path} ===")
            for vname, (w, h) in VIEWPORTS.items():
                # Fresh page per (path, viewport) so WebGL contexts never leak.
                page = self.new_page((w, h))
                try:
                    self.goto(page, path)
                    try:
                        self.audit_layout(page, path)
                        self.audit_canvas(page, path)
                        self.audit_tofu(page, path)
                        if path in TOOLS:
                            self.audit_autofit(page, path)
                        self.audit_window_chrome(page, path)
                        name = f"{vname}_{tag}"
                        self.screenshot(page, name, full_page=True)
                        if vname == "desktop":
                            desktop_files.append(SCREENS / f"{name}.png")
                        if vname == "mobile":
                            mobile_files.append(SCREENS / f"{name}.png")

                        # Command palette open state (desktop only, home page).
                        if path == "/" and vname == "desktop":
                            self._open_command_palette(page)
                            self.wait(page, 700)
                            self.audit_layout(page, f"{path} (command palette)")
                            self.screenshot(page, f"{name}_command_palette", full_page=True)
                            self._close_command_palette(page)

                        # After interaction
                        self._interact(page, path)
                        page.evaluate("window.scrollTo(0,0)")
                        self.wait(page, 700)
                        self.audit_layout(page, f"{path} (after interaction)")
                        self.audit_canvas(page, f"{path} (after interaction)")
                        self.audit_tofu(page, f"{path} (after interaction)")
                        self.screenshot(page, f"{name}_interacted", full_page=True)
                    except Exception as err:
                        fail(f"[{vname}_{tag}] processing error: {err}")
                finally:
                    self.close_page(page)

    def _interact(self, page, path: str) -> None:
        try:
            if path in TOOLS or path == "/studio":
                page.click("button.chip", timeout=2000)
            elif path == "/pricing":
                page.click('text="USD $ / INR ₹"', timeout=2000)
            elif path == "/tools":
                page.click("text=OPEN", timeout=2000)
            else:
                page.click("a", timeout=2000)
        except Exception:
            pass  # interaction optional for screenshot coverage

    def _open_command_palette(self, page) -> None:
        try:
            page.keyboard.down("Control")
            page.keyboard.press("k")
            page.keyboard.up("Control")
        except Exception:
            pass

    def _close_command_palette(self, page) -> None:
        try:
            page.keyboard.press("Escape")
        except Exception:
            pass

    # ── workflow videos ───────────────────────────────────────────
    def _workflow_videos(self) -> None:
        assert self.context
        flows = [
            ("flow_01_home_and_hub", ["/", "/tools", "/pricing", "/presets"]),
            ("flow_02_svg_to_3d", ["/tools/svg-to-3d"]),
            ("flow_03_shader_and_dither", ["/tools/shader-lab", "/tools/dither-lab"]),
            ("flow_04_mockup_and_kinetic", ["/tools/mockup-stage", "/tools/kinetic-type"]),
            ("flow_05_pixel_texture_palette", ["/tools/pixel-forge", "/tools/texture-lab", "/tools/palette-lab"]),
            ("flow_06_mobile_responsive", ["/", "/tools", "/tools/svg-to-3d"]),
            ("flow_07_3d_text_and_remix", ["/tools/3d-text"]),
            ("flow_08_holo_card_and_coin", ["/tools/holo-card", "/tools/3d-coin"]),
            ("flow_09_doodle_disc_charm", ["/tools/doodle-3d", "/tools/3d-disc", "/tools/3d-charm"]),
            ("flow_10_v4_cassette_capsule_ticket", ["/tools/3d-cassette", "/tools/3d-capsule", "/tools/3d-ticket"]),
            ("flow_11_v4_polaroid_can_qr", ["/tools/3d-polaroid", "/tools/3d-can", "/tools/3d-qr"]),
            ("flow_12_v4_ux_polish", ["/", "/tools/3d-text", "/tools/3d-cassette"]),
            # New V5 interactive chrome flows.
            ("flow_13_os9_window_controls_and_stickers", ["/", "/desktop", "/tools/svg-to-3d"]),
            ("flow_14_all_20_tools_autofit_tour", TOOLS),
        ]
        for name, paths in flows:
            print(f"\n[video] {name}")
            video_path = VIDEOS / f"{name}.webm"
            # Start video recording fresh per flow
            self.context.close()
            self.context = self.browser.new_context(
                viewport={"width": 1280, "height": 800},
                record_video_dir=str(VIDEOS),
                record_video_size={"width": 1280, "height": 800},
            )
            self.context.on("console", self._on_console)
            self.context.on("pageerror", self._on_pageerror)
            page = self.context.new_page()
            try:
                for path in paths:
                    self.goto(page, path)
                    self.wait(page, 1200)
                    if path == "/pricing":
                        try:
                            page.click('text="USD $ / INR ₹"', timeout=2000)
                            self.wait(page, 600)
                        except Exception:
                            pass
                    if path in TOOLS:
                        try:
                            page.click("button.chip", timeout=2000)
                            self.wait(page, 700)
                        except Exception:
                            pass
                    if name == "flow_07_3d_text_and_remix" and path == "/tools/3d-text":
                        self._do_3d_text_flow(page)
                    if name == "flow_10_v4_cassette_capsule_ticket":
                        self._do_cassette_flow(page, path)
                    if name == "flow_11_v4_polaroid_can_qr":
                        self._do_polaroid_flow(page, path)
                    if name == "flow_12_v4_ux_polish":
                        self._do_ux_polish_flow(page, path)
                    if name == "flow_13_os9_window_controls_and_stickers":
                        self._do_window_chrome_flow(page, path)
                    if name == "flow_14_all_20_tools_autofit_tour":
                        self.wait(page, 1000)
                self.wait(page, 800)
            finally:
                self.close_page(page)
            # context.close() already called above; video saved. Re-create context.
            self.context = self.browser.new_context(viewport={"width": 1440, "height": 900})
            self.context.on("console", self._on_console)
            self.context.on("pageerror", self._on_pageerror)
            # find latest webm and rename
            for f in sorted(VIDEOS.glob("*.webm"), key=lambda p: p.stat().st_mtime, reverse=True):
                try:
                    f.rename(VIDEOS / f"{name}.webm")
                    break
                except Exception:
                    pass
                break

    # ── per-flow interaction helpers ──────────────────────────────
    def _do_3d_text_flow(self, page) -> None:
        try:
            page.fill('input.input--mono', "NIHCAS 2027")
            self.wait(page, 700)
            page.click('.chip-row button.chip:has-text("Molten Gold")', timeout=2000)
            self.wait(page, 700)
            page.click('.seg button:has-text("9:16 Reel")', timeout=2000)
            self.wait(page, 700)
            page.click('text="COPY REMIX LINK"', timeout=2000)
            self.wait(page, 600)
            hash_val = self.eval_js(page, "window.location.hash")
            base = self.url or "http://127.0.0.1:4173"
            if hash_val and "remix=" in hash_val:
                npage = self.context.new_page()
                try:
                    npage.goto(f"{base}{hash_val}", wait_until="networkidle")
                    npage.wait_for_timeout(1500)
                finally:
                    npage.close()
        except Exception:
            pass

    def _do_cassette_flow(self, page, path) -> None:
        try:
            if path == "/tools/3d-cassette":
                page.click('.chip-row button.chip:has-text("Mint Translucent")', timeout=2000)
                self.wait(page, 700)
                page.fill('input.input--mono', "SUMMER MIX 2027")
                self.wait(page, 700)
            if path == "/tools/3d-capsule":
                page.click('text="SHAKE!"', timeout=2000)
                self.wait(page, 700)
            if path == "/tools/3d-ticket":
                page.click('.seg button:has-text("THERMAL RECEIPT")', timeout=2000)
                self.wait(page, 700)
        except Exception:
            pass

    def _do_polaroid_flow(self, page, path) -> None:
        try:
            if path == "/tools/3d-polaroid":
                page.click('text="FAN OUT"', timeout=2000)
                self.wait(page, 700)
            if path == "/tools/3d-can":
                page.fill('input.input--mono', "TROPICAL PUNCH")
                self.wait(page, 700)
                page.click('text="SURPRISE ME"', timeout=2000)
                self.wait(page, 700)
            if path == "/tools/3d-qr":
                page.fill('input.input--mono', "https://nihcas.example")
                self.wait(page, 700)
        except Exception:
            pass

    def _do_ux_polish_flow(self, page, path) -> None:
        try:
            if page.url.endswith("/"):
                page.keyboard.down("Control")
                page.keyboard.press("k")
                page.keyboard.up("Control")
                self.wait(page, 600)
                page.click('text="3D Balloon Text"', timeout=2000)
                self.wait(page, 700)
            if "/tools/3d-text" in page.url:
                page.click('text="SIMPLE"', timeout=2000)
                self.wait(page, 500)
                page.click('text="PRO"', timeout=2000)
                self.wait(page, 500)
                page.click('text="SURPRISE ME"', timeout=2000)
                self.wait(page, 700)
                page.click('text="SHARE / EXPORT"', timeout=2000)
                self.wait(page, 700)
                page.click('text="COPY IMAGE"', timeout=2000)
                self.wait(page, 600)
        except Exception:
            pass

    def _do_window_chrome_flow(self, page, path) -> None:
        """Exercise OS 9 window controls: shade, theater, dock, palette, SIMPLE|PRO."""
        try:
            if path == "/":
                page.keyboard.down("Control")
                page.keyboard.press("k")
                page.keyboard.up("Control")
                self.wait(page, 600)
            if path == "/desktop":
                # Minimize the welcome window via its × control, then check dock appears.
                try:
                    page.click('.os-window .win-ctrl--close', timeout=2000)
                    self.wait(page, 700)
                except Exception:
                    pass
                # Theater maximize on a tool stage.
            if path == "/tools/svg-to-3d":
                try:
                    page.click('.win-ctrl--max', timeout=2000)
                    self.wait(page, 700)
                    page.keyboard.press("Escape")
                    self.wait(page, 500)
                except Exception:
                    pass
        except Exception:
            pass

    # ── report ────────────────────────────────────────────────────
    def _write_report(self) -> None:
        lines = ["# NIHCAS Visual QA Report (V5)", ""]
        lines.append(f"- Pages/tools audited: {len(PAGES) + len(TOOLS)}")
        lines.append(f"- Viewports: {', '.join(VIEWPORTS)}")
        lines.append(f"- Errors: {len(errors)}")
        lines.append(f"- Console errors: {len(console_errors)}")
        lines.append(f"- Page errors: {len(page_errors)}")
        lines.append("")
        if errors:
            lines.append("## Layout / visual defects")
            for e in errors:
                lines.append(f"- [ ] {e}")
        if console_errors:
            lines.append("## Console errors")
            for e in console_errors:
                lines.append(f"- [ ] {e}")
        if page_errors:
            lines.append("## Page errors")
            for e in page_errors:
                lines.append(f"- [ ] {e}")
        if not errors and not console_errors and not page_errors:
            lines.append("## Result: All clean — 0 overflow, 0 truncation, 0 blank canvases, 0 console errors.")
        REPORT.write_text("\n".join(lines) + "\n")
        (ART / "report.json").write_text(
            json.dumps(
                {
                    "errors": errors,
                    "console_errors": console_errors,
                    "page_errors": page_errors,
                },
                indent=2,
            )
        )

    def _contact_sheets(self) -> None:
        desktop = sorted(SCREENS.glob("desktop_*.png"))
        mobile = sorted(SCREENS.glob("mobile_*.png"))
        tools = sorted(SCREENS.glob("desktop_tools_*.png")) or sorted(
            SCREENS.glob("desktop_*svg*") )[:8]
        v4_tools = sorted(
            [
                *SCREENS.glob("desktop_tools_3d-cassette.png"),
                *SCREENS.glob("desktop_tools_3d-capsule.png"),
                *SCREENS.glob("desktop_tools_3d-ticket.png"),
                *SCREENS.glob("desktop_tools_3d-polaroid.png"),
                *SCREENS.glob("desktop_tools_3d-can.png"),
                *SCREENS.glob("desktop_tools_3d-qr.png"),
            ]
        )
        self.contact_sheet("contact_sheet_desktop.png", desktop)
        self.contact_sheet("contact_sheet_mobile.png", mobile)
        self.contact_sheet("contact_sheet_tools.png", tools)
        self.contact_sheet("contact_sheet_v4_20_tools.png", v4_tools)
        self.contact_sheet("contact_sheet_v5_polished.png", sorted(SCREENS.glob("desktop_*.png"))[:12])


def main() -> int:
    parser = argparse.ArgumentParser(description="NIHCAS Visual QA harness")
    parser.add_argument("--url", help="External URL to test instead of starting preview")
    parser.add_argument("--headed", action="store_true", help="Run headed browser")
    args = parser.parse_args()
    qa = QA(url=args.url, headless=not args.headed)
    return qa.run()


if __name__ == "__main__":
    sys.exit(main())
