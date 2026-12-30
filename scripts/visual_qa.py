#!/usr/bin/env python3
"""
NIHCAS Visual QA harness.

Headless Playwright browser that:
  1. Starts the local Vite preview server (or connects to --url).
  2. Screenshots every page + tool at desktop/tablet/mobile, initial + after interaction.
  3. Records six end-to-end workflow videos.
  4. Audits layout: horizontal overflow, title truncation, navbar overlap, canvas liveness.
  5. Generates contact sheets (Pillow) for VL/human inspection.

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
        self.page = None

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
        # wait for server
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
        self.page = self.context.new_page()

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

    # ── helpers ───────────────────────────────────────────────────
    def goto(self, path: str) -> None:
        assert self.page
        target = self.url + path if self.url else f"http://127.0.0.1:4173{path}"
        self.page.goto(target, wait_until="networkidle")
        self.page.wait_for_timeout(800)

    def screenshot(self, name: str, full_page: bool = True) -> Path:
        assert self.page
        path = SCREENS / f"{name}.png"
        last_err = None
        for attempt in range(3):
            try:
                self.page.screenshot(path=str(path), full_page=full_page)
                return path
            except Exception as err:
                last_err = err
                # Headless browsers sometimes fail while waiting for fonts;
                # give the page a moment and retry once.
                self.page.wait_for_timeout(600)
        raise last_err

    def eval_js(self, script: str) -> Any:
        assert self.page
        return self.page.evaluate(script)

    def wait(self, ms: int = 600) -> None:
        assert self.page
        self.page.wait_for_timeout(ms)

    # ── audits ────────────────────────────────────────────────────
    def audit_layout(self, tag: str) -> None:
        assert self.page
        # Horizontal overflow
        overflow = self.eval_js(
            "document.documentElement.scrollWidth > window.innerWidth"
        )
        if overflow:
            fail(f"[{tag}] horizontal overflow (scrollWidth > innerWidth)")
        else:
            ok(f"[{tag}] no horizontal overflow")

        # Title truncation: any .os-window-title or button with scrollWidth > clientWidth + 2
        truncated = self.eval_js(
            """() => {
            const sel = '.os-window-title-text, button, .btn, .plan-card__amount, .suite-card__title';
            const nodes = Array.from(document.querySelectorAll(sel));
            const bad = nodes.filter(n => n.scrollWidth > (n.clientWidth + 2));
            return bad.map(n => n.textContent?.trim().slice(0, 40));
        }"""
        )
        if truncated:
            fail(f"[{tag}] truncated text detected: {truncated[:5]}")
        else:
            ok(f"[{tag}] no truncated titles/buttons")

        # Navbar overlap: first heading/content top >= navbar bottom + 12
        overlap = self.eval_js(
            """() => {
            const nav = document.querySelector('.menubar');
            if (!nav) return false;
            const navBottom = nav.getBoundingClientRect().bottom;
            const head = document.querySelector('h1, .display, .subhero__title, h2');
            if (!head) return false;
            return head.getBoundingClientRect().top < navBottom + 12;
        }"""
        )
        if overlap:
            fail(f"[{tag}] content overlaps navbar (heading top < navbarBottom + 12)")
        else:
            ok(f"[{tag}] no navbar overlap")

    def audit_canvas(self, tag: str, retries: int = 6) -> None:
        assert self.page
        for attempt in range(retries):
            blank = self.eval_js(
                """() => {
                const canvases = Array.from(document.querySelectorAll('canvas:not(.sketchpad)'));
                const results = [];
                for (const c of canvases) {
                  try {
                    const ctx = c.getContext('2d', { willReadFrequently: true });
                    if (!ctx) continue;
                    const w = c.width, h = c.height;
                    if (w === 0 || h === 0) continue;
                    // scan a grid across the whole canvas for any drawn content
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
                self.wait(1000)
        for entry in blank:
            if entry.get("error"):
                fail(f"[{tag}] canvas {entry['id']} tainted/could not read")
            elif not entry.get("live"):
                fail(f"[{tag}] blank canvas {entry['id']} ({entry.get('width')}x{entry.get('height')}) firstLum={entry.get('first')}")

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
        assert self.page
        all_pages = PAGES + TOOLS
        desktop_files: list[Path] = []
        mobile_files: list[Path] = []

        for path in all_pages:
            tag = path.strip("/").replace("/", "_") or "home"
            print(f"\n=== {path} ===")
            for vname, (w, h) in VIEWPORTS.items():
                self.page.set_viewport_size({"width": w, "height": h})
                self.goto(path)
                self.audit_layout(path)
                self.audit_canvas(path)
                name = f"{vname}_{tag}"
                self.screenshot(name, full_page=True)
                if vname == "desktop":
                    desktop_files.append(SCREENS / f"{name}.png")
                if vname == "mobile":
                    mobile_files.append(SCREENS / f"{name}.png")

                # Command palette open state (desktop only, on the home page).
                if path == "/" and vname == "desktop":
                    self._open_command_palette()
                    self.wait(700)
                    self.audit_layout(f"{path} (command palette)")
                    self.screenshot(f"{name}_command_palette", full_page=True)
                    self._close_command_palette()

                # After interaction
                self._interact(path)
                self.page.evaluate("window.scrollTo(0,0)")
                self.wait(700)
                self.audit_layout(f"{path} (after interaction)")
                self.audit_canvas(f"{path} (after interaction)")
                self.screenshot(f"{name}_interacted", full_page=True)

    def _interact(self, path: str) -> None:
        assert self.page
        try:
            if path in TOOLS or path == "/studio":
                # Try moving a slider / clicking a preset
                self.page.click("button.chip", timeout=2000)
            elif path == "/pricing":
                self.page.click('text="USD $ / INR ₹"', timeout=2000)
            elif path == "/tools":
                self.page.click("text=OPEN", timeout=2000)
            else:
                self.page.click("a", timeout=2000)
        except Exception:
            pass  # interaction optional for screenshot coverage

    def _open_command_palette(self) -> None:
        assert self.page
        try:
            self.page.keyboard.down("Control")
            self.page.keyboard.press("k")
            self.page.keyboard.up("Control")
        except Exception:
            pass

    def _close_command_palette(self) -> None:
        assert self.page
        try:
            self.page.keyboard.press("Escape")
        except Exception:
            pass

    def _workflow_videos(self) -> None:
        assert self.page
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
            self.page = self.context.new_page()
            for path in paths:
                self.goto(path)
                self.wait(1200)
                if path == "/pricing":
                    try:
                        self.page.click('text="USD $ / INR ₹"', timeout=2000)
                        self.wait(600)
                    except Exception:
                        pass
                if path in TOOLS:
                    try:
                        self.page.click("button.chip", timeout=2000)
                        self.wait(700)
                    except Exception:
                        pass
                if name == "flow_07_3d_text_and_remix" and path == "/tools/3d-text":
                    try:
                        self.page.fill('input.input--mono', "NIHCAS 2027")
                        self.wait(700)
                        # Switch to Molten Gold vibe chip (second vibe chip).
                        self.page.click('.chip-row button.chip:has-text("Molten Gold")', timeout=2000)
                        self.wait(700)
                        # Toggle 9:16 frame.
                        self.page.click('.seg button:has-text("9:16 Reel")', timeout=2000)
                        self.wait(700)
                        # Copy remix link.
                        self.page.click('text="COPY REMIX LINK"', timeout=2000)
                        self.wait(600)
                        # Grab the remix hash from the URL and open it in a new tab to verify restoration.
                        hash_val = self.page.eval_js("window.location.hash")
                        base = self.url or "http://127.0.0.1:4173"
                        if hash_val and "remix=" in hash_val:
                            new_page = self.context.new_page()
                            new_page.goto(f"{base}{hash_val}", wait_until="networkidle")
                            new_page.wait_for_timeout(1500)
                            new_page.close()
                    except Exception:
                        pass
                if name == "flow_10_v4_cassette_capsule_ticket":
                    try:
                        if path == "/tools/3d-cassette":
                            self.page.click('.chip-row button.chip:has-text("Mint Translucent")', timeout=2000)
                            self.wait(700)
                            self.page.fill('input.input--mono', "SUMMER MIX 2027")
                            self.wait(700)
                        if path == "/tools/3d-capsule":
                            self.page.click('text="SHAKE!"', timeout=2000)
                            self.wait(700)
                        if path == "/tools/3d-ticket":
                            self.page.click('.seg button:has-text("THERMAL RECEIPT")', timeout=2000)
                            self.wait(700)
                    except Exception:
                        pass
                if name == "flow_11_v4_polaroid_can_qr":
                    try:
                        if path == "/tools/3d-polaroid":
                            self.page.click('text="FAN OUT"', timeout=2000)
                            self.wait(700)
                        if path == "/tools/3d-can":
                            self.page.fill('input.input--mono', "TROPICAL PUNCH")
                            self.wait(700)
                            self.page.click('text="🎲 SURPRISE ME"', timeout=2000)
                            self.wait(700)
                        if path == "/tools/3d-qr":
                            self.page.fill('input.input--mono', "https://nihcas.example")
                            self.wait(700)
                    except Exception:
                        pass
                if name == "flow_12_v4_ux_polish":
                    try:
                        if path == "/":
                            self.page.keyboard.down("Control")
                            self.page.keyboard.press("k")
                            self.page.keyboard.up("Control")
                            self.wait(600)
                            self.page.click('text="3D Balloon Text"', timeout=2000)
                            self.wait(700)
                        if path == "/tools/3d-text":
                            self.page.click('text="SIMPLE"', timeout=2000)
                            self.wait(500)
                            self.page.click('text="PRO"', timeout=2000)
                            self.wait(500)
                            self.page.click('text="🎲 SURPRISE ME"', timeout=2000)
                            self.wait(700)
                            self.page.click('text="SHARE / EXPORT"', timeout=2000)
                            self.wait(700)
                            self.page.click('text="COPY IMAGE"', timeout=2000)
                            self.wait(600)
                    except Exception:
                        pass
            self.page.wait_for_timeout(800)
            # video file is saved on context close; save as name
            self.context.close()
            # Playwright names video automatically; we rename
            self.context = self.browser.new_context(viewport={"width": 1440, "height": 900})
            self.context.on("console", self._on_console)
            self.context.on("pageerror", self._on_pageerror)
            self.page = self.context.new_page()
            # find latest webm and rename
            for f in sorted(VIDEOS.glob("*.webm"), key=lambda p: p.stat().st_mtime, reverse=True):
                try:
                    f.rename(VIDEOS / f"{name}.webm")
                    break
                except Exception:
                    pass
                break

    def _write_report(self) -> None:
        lines = ["# NIHCAS Visual QA Report", ""]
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


def main() -> int:
    parser = argparse.ArgumentParser(description="NIHCAS Visual QA harness")
    parser.add_argument("--url", help="External URL to test instead of starting preview")
    parser.add_argument("--headed", action="store_true", help="Run headed browser")
    args = parser.parse_args()
    qa = QA(url=args.url, headless=not args.headed)
    return qa.run()


if __name__ == "__main__":
    sys.exit(main())
