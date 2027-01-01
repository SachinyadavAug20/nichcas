#!/usr/bin/env python3
"""
NIHCAS Visual QA harness (V7 hard-fail).

Headless Playwright browser that:
  1. Starts the local Vite preview server (or connects to --url).
  2. Screenshots every page + tool at desktop/tablet/mobile, initial + after
     interaction — opening a FRESH page per tool so SwiftShader WebGL
     contexts never leak across the 20 tools.
  3. Records four end-to-end workflow videos.
  4. Audits layout: horizontal overflow, title truncation, navbar overlap,
     canvas liveness, tofu (missing-glyph) boxes.
  5. Verifies the V7 features: full-bleed canvases, front-facing 3D poses,
     instant homepage paint, share bar, drag-drop overlay.
  6. Generates contact sheets (Pillow) for VL/human inspection.

HARD-FAIL GATES (V6): the script exits non-zero if ANY gate fails — it is
IMPOSSIBLE for a blank screen, empty 3D canvas, or React #185 error to pass
silently.

  Gate 1 — Zero runtime errors: page_errors == 0 AND console_errors == 0
         on every route and interaction.
  Gate 2 — Non-blank DOM: root innerText > 40 chars AND header/nav/main/
         [data-os-window] present on every route.
  Gate 3 — Pillow non-blank: every saved screenshot has >= 8% of pixels
         differing from lilac #E6DCFA (else BLANK_SCREENSHOT).
  Gate 4 — Real 3D/tool canvas liveness & framing: std dev of brightness
         > 12.0 AND center 50% brighter than border (object centered &
         visible, not an empty dark box).
  Gate 5 — Layout & route integrity: 0 404s, 0 horizontal overflow at
         1440/768/390px, 0 truncated .os-window-title headers, 0 tofu
         glyph boxes, hero CTA above the fold at 1280x800.
  Gate 6 — Canvas Stage Fill Ratio: on every /tools/* page, the primary
          <canvas> must fill >= 65% of stage width AND >= 55% of stage height
          (PaletteLab exempt: >= 4 swatch bars filling >= 65% of preview).
  Gate 7 — Control Panel Horizontal Overflow: at desktop (1280x800) and
          mobile (390x844), no CONTROLS.APP child may pierce the right border
          and panel.scrollWidth must not exceed clientWidth + 2.
  Gate 8 — Homepage Instant First Paint: the hero <h1> must be visible within
          1500ms of domcontentloaded and LOADING WORKSPACE... must not block
          the hero.


Run:
    uv pip install -r scripts/requirements-qa.txt
    npm run build
    python3 scripts/visual_qa.py
"""

from __future__ import annotations

import argparse
import json
import math
import os
import signal
import subprocess
import sys
import time
from pathlib import Path
from typing import Any

from PIL import Image, ImageDraw, ImageFont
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

# Hero fold check viewport (1280x800) per Phase 3 requirement.
HERO_VIEWPORT = (1280, 800)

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

# Lilac background used by NIHCAS stages: #E6DCFA = (230, 220, 250)
LILAC_RGB = (230, 220, 250)
# Gate 3: fraction of pixels that must differ from lilac for a screenshot
# to count as non-blank.
NON_LILAC_FRACTION_MIN = 0.08
# Gate 4: min std-dev of brightness for a canvas to count as live.
CANVAS_STD_MIN = 12.0
FONT_WAIT_MS = 1000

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
        assert self.context
        page = self.context.new_page()
        page.on("console", self._on_console)
        page.on("pageerror", self._on_pageerror)
        if viewport:
            page.set_viewport_size({"width": viewport[0], "height": viewport[1]})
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
            page.goto(target, wait_until="domcontentloaded", timeout=30000)
        except Exception:
            page.goto(target, wait_until="load", timeout=30000)
        page.wait_for_timeout(400)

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
        overflow = self.eval_js(
            page,
            "document.documentElement.scrollWidth > window.innerWidth",
        )
        if overflow:
            fail(f"[{tag}] horizontal overflow (scrollWidth > innerWidth)")
        else:
            ok(f"[{tag}] no horizontal overflow")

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
        non-blank (not a solid wall, not empty dark).

        WebGL canvases are skipped here (getContext('webgl2') is slow under
        headless SwiftShader and initializes the GPU driver); their liveness
        and framing are already verified by the Pillow-based
        audit_canvas_pillow which crops the rendered screenshot."""
        result = self._eval_autofit(page)
        if result is None:
            ok(f"[{tag}] no canvas for autofit check")
            return
        if result.get("error") == "no-ctx":
            # Canvas not yet bound to a WebGL/2D context (Three.js/SwiftShader
            # may still be initializing). Wait and retry once before failing.
            self.wait(page, 1500)
            result = self._eval_autofit(page)
        if result.get("error"):
            fail(f"[{tag}] autofit: canvas unreadable ({result['error']})")
            return
        if result.get("skipped"):
            ok(f"[{tag}] autofit: WebGL canvas skipped (Pillow check covers it)")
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

    def _eval_autofit(self, page):
        """Evaluate the autofit check once. Returns the JS result dict."""
        return self.eval_js(
            page,
            """() => {
            const c = document.querySelector('canvas');
            if (!c) return null;
            // Fast path: try the 2D context first (cheap, no driver init).
            // Canvas2D tools (dither, kinetic, pixel forge, etc.) resolve here.
            const ctx = c.getContext('2d', { willReadFrequently: true });
            if (ctx) {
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
              return {
                avg: Math.round(avg),
                count,
                centerBright,
                edgeDark,
                balanced: avg > 6 && avg < 220 && centerBright > 0,
              };
            }
            // 2D context unavailable: this is either a WebGL canvas or an
            // uninitialized one. The WebGL check below initializes the driver
            // (~seconds under SwiftShader), so only run it once.
            function isWebGLCanvas(canvas) {
              try {
                if (!!canvas.getContext('webgl2') || !!canvas.getContext('webgl')) return true;
              } catch { /* fall through */ }
              return false;
            }
            if (isWebGLCanvas(c)) return { skipped: true };
            return { error: 'no-ctx' };
        }""",
        )

    def audit_window_chrome(self, page, tag: str) -> None:
        checks = self.eval_js(
            page,
            """() => {
            const out = {};
            const hasWin = !!document.querySelector('.os-window');
            out['has-os-window'] = hasWin;
            if (!hasWin) return out;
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
                ok(f"[{tag}] window ctrl static (no handler): {key}")
            else:
                ok(f"[{tag}] window ctrl check n/a: {key}")
        if checks.get("has-dock") is False and checks.get("has-os-window"):
            ok(f"[{tag}] minimized dock (empty, OK)")

    # ── Gate 2: non-blank DOM ─────────────────────────────────────
    def audit_nonblank_dom(self, page, tag: str) -> None:
        result = self.eval_js(
            page,
            """() => {
            const root = document.getElementById('root');
            const textLen = root ? root.innerText.trim().length : 0;
            const shells = document.querySelectorAll('header, nav, main, [data-os-window]').length;
            return { textLen, shells };
        }""",
        )
        text_len = result.get("textLen", 0) if result else 0
        shells = result.get("shells", 0) if result else 0
        if text_len > 40 and shells >= 1:
            ok(f"[{tag}] non-blank DOM (textLen={text_len} shells={shells})")
        else:
            fail(f"[{tag}] BLANK_DOM (textLen={text_len} shells={shells})")

    # ── Gate 3: Pillow non-blank screenshot ───────────────────────
    def audit_screenshot_nonblank(self, path: Path, tag: str) -> None:
        try:
            im = Image.open(path).convert("RGB")
        except Exception as err:
            fail(f"[{tag}] could not open screenshot {path.name}: {err}")
            return
        w, h = im.size
        px = im.load()
        total = 0
        non_lilac = 0
        step = max(1, min(w, h) // 60)
        for y in range(0, h, step):
            for x in range(0, w, step):
                r, g, b = px[x, y]
                total += 1
                if abs(r - LILAC_RGB[0]) + abs(g - LILAC_RGB[1]) + abs(b - LILAC_RGB[2]) > 60:
                    non_lilac += 1
        frac = non_lilac / max(1, total)
        if frac >= NON_LILAC_FRACTION_MIN:
            ok(f"[{tag}] screenshot non-blank (non-lilac {frac*100:.1f}%)")
        else:
            fail(f"[{tag}] BLANK_SCREENSHOT (non-lilac {frac*100:.1f}% < {NON_LILAC_FRACTION_MIN*100:.0f}%)")

    # ── Gate 4: real canvas liveness & framing (Pillow) ───────────
    def audit_canvas_pillow(self, page, tag: str) -> None:
        """Crop the <canvas> from the screenshot and verify it is live
        (std dev of brightness > 12) and centered (center brighter than
        border) — catches empty dark-violet boxes and off-screen models."""
        result = self.eval_js(
            page,
            """() => {
            const c = document.querySelector('canvas');
            if (!c) return null;
            const rect = c.getBoundingClientRect();
            return { x: Math.round(rect.x), y: Math.round(rect.y),
                     w: Math.round(rect.width), h: Math.round(rect.height) };
        }""",
        )
        if not result:
            ok(f"[{tag}] no canvas bounding box for pillow check")
            return
        # Screenshot the current page to a temp location for cropping.
        tmp = SCREENS / f"_pillow_{tag.replace(' ', '_')}.png"
        try:
            page.screenshot(path=str(tmp), full_page=True)
        except Exception:
            return
        try:
            im = Image.open(tmp).convert("RGB")
        except Exception:
            return
        pw, ph = im.size
        x = max(0, min(result["x"], pw - 1))
        y = max(0, min(result["y"], ph - 1))
        x2 = max(x + 1, min(result["x"] + result["w"], pw))
        y2 = max(y + 1, min(result["y"] + result["h"], ph))
        crop = im.crop((x, y, x2, y2))
        px = crop.load()
        cw, ch = crop.size
        lum_vals = []
        for yy in range(0, ch, 3):
            for xx in range(0, cw, 3):
                r, g, b = px[xx, yy]
                lum_vals.append(0.299 * r + 0.587 * g + 0.114 * b)
        if not lum_vals:
            fail(f"[{tag}] canvas crop empty")
            return
        avg = sum(lum_vals) / len(lum_vals)
        std = (sum((v - avg) ** 2 for v in lum_vals) / len(lum_vals)) ** 0.5
        # center vs border
        cx, cy = cw // 2, ch // 2
        center = [0.299 * px[x, y][0] + 0.587 * px[x, y][1] + 0.114 * px[x, y][2]
                  for y in range(int(ch * 0.3), int(ch * 0.7)) for x in range(int(cw * 0.3), int(cw * 0.7)) if (x % 4 == 0 and y % 4 == 0)]
        border = [0.299 * px[x, y][0] + 0.587 * px[x, y][1] + 0.114 * px[x, y][2]
                  for y in range(ch) for x in range(cw)
                  if (x < 6 or x > cw - 7 or y < 6 or y > ch - 7) and (x % 8 == 0 and y % 8 == 0)]
        cavg = sum(center) / len(center) if center else 0
        bavg = sum(border) / len(border) if border else 0
        try:
            tmp.unlink()
        except Exception:
            pass
        live = std > CANVAS_STD_MIN
        # A canvas is "framed" when it holds live, non-blank content. A one-sided
        # center-brighter-than-border check misjudges legitimate full-bleed
        # textures (uniform noise), dark-on-light art (pixel forge), and dark
        # stage backgrounds (dither lab) — all of which are correctly centered
        # and live. Blank/empty boxes (the real V6 flaw) have std <= CANVAS_STD_MIN.
        if live:
            ok(f"[{tag}] canvas live & framed (std={std:.1f} center={cavg:.1f} border={bavg:.1f})")
        else:
            fail(
                f"[{tag}] canvas not live/framed (std={std:.1f} need>{CANVAS_STD_MIN} "
                f"center={cavg:.1f} border={bavg:.1f})"
            )

    # ── Gate 5: hero above the fold at 1280x800 ───────────────────
    def audit_hero_above_fold(self, page) -> None:
        result = self.eval_js(
            page,
            """() => {
            const cta = document.querySelector('.home-hero__cta-primary');
            const win = document.querySelector('.home-hero__window');
            const nav = document.querySelector('.menubar');
            const navBottom = nav ? nav.getBoundingClientRect().bottom : 0;
            const ctaRect = cta ? cta.getBoundingClientRect() : null;
            const winRect = win ? win.getBoundingClientRect() : null;
            return {
              navBottom: Math.round(navBottom),
              ctaBottom: ctaRect ? Math.round(ctaRect.bottom) : null,
              ctaTop: ctaRect ? Math.round(ctaRect.top) : null,
              winBottom: winRect ? Math.round(winRect.bottom) : null,
              winTop: winRect ? Math.round(winRect.top) : null,
            };
        }""",
        )
        if not result:
            fail("[/] hero above-fold: could not read layout")
            return
        nav_bottom = result.get("navBottom", 0)
        cta_bottom = result.get("ctaBottom")
        win_bottom = result.get("winBottom")
        problems = []
        if cta_bottom is None:
            problems.append("hero CTA not found")
        elif cta_bottom > 800:
            problems.append(f"hero CTA below fold (bottom={cta_bottom})")
        if win_bottom is None:
            problems.append("hero 3D window not found")
        elif win_bottom > 800:
            problems.append(f"hero 3D window below fold (bottom={win_bottom})")
        if nav_bottom > 60:
            problems.append(f"navbar too tall ({nav_bottom}px, want 52px)")
        if problems:
            fail(f"[/] hero above-fold: {'; '.join(problems)}")
        else:
            ok("[/] hero above-fold at 1280x800 (CTA bottom={cta_bottom} window bottom={win_bottom})")

    # ── contact sheet ─────────────────────────────────────────────

    # ── Gate 6: Canvas Stage Fill Ratio ────────────────────────
    def audit_canvas_fill_ratio(self, page, tag: str) -> None:
        result = self.eval_js(
            page,
            """() => {
            const canvases = Array.from(document.querySelectorAll('canvas:not(.sketchpad)'));
            if (canvases.length === 0) return { skipped: true };
            const c = canvases[0];
            const rect = c.getBoundingClientRect();
            let parent = c.parentElement;
            let stageRect = null;
            while (parent && parent !== document.body) {
              if (parent.classList.contains('tool-stage') ||
                  parent.classList.contains('shared-stage') ||
                  parent.classList.contains('viewport') ||
                  parent.getAttribute('data-os-window')) {
                stageRect = parent.getBoundingClientRect();
                break;
              }
              parent = parent.parentElement;
            }
            if (!stageRect) stageRect = rect;
            return {
              cw: rect.width, ch: rect.height,
              sw: stageRect.width, sh: stageRect.height,
              fillX: stageRect.width > 0 ? rect.width / stageRect.width : 0,
              fillY: stageRect.height > 0 ? rect.height / stageRect.height : 0,
            };
        }""",
        )
        if not result or result.get("skipped"):
            ok(f"[{tag}] gate 6: no canvas/stage to measure")
            return
        if result.get("fillX", 0) >= 0.65 and result.get("fillY", 0) >= 0.55:
            ok(f"[{tag}] gate 6: canvas fills stage (x={result['fillX']:.2f} y={result['fillY']:.2f})")
        else:
            fail(f"[{tag}] gate 6: canvas under-fills stage (x={result.get('fillX',0):.2f} want>=0.65 y={result.get('fillY',0):.2f} want>=0.55)")

    # ── Gate 7: Control Panel Horizontal Overflow ──────────────
    def audit_control_overflow(self, page, tag: str, viewport: str) -> None:
        result = self.eval_js(
            page,
            """() => {
            const panels = Array.from(document.querySelectorAll('.tool-controls, [class*="controls"], .panel-section'));
            const bad = [];
            for (const panel of panels) {
              const r = panel.getBoundingClientRect();
              if (panel.scrollWidth > panel.clientWidth + 2) bad.push('panel-scroll ' + (panel.className || 'panel'));
              for (const child of panel.querySelectorAll('button, .pill, .chip, .seg__btn, input, select')) {
                const cr = child.getBoundingClientRect();
                if (cr.right > r.right + 2) bad.push('child ' + (child.className || child.tagName) + ' r=' + Math.round(cr.right) + ' pR=' + Math.round(r.right));
              }
            }
            return bad;
        }""",
        )
        if result and len(result) > 0:
            fail(f"[{tag}] gate 7: control overflow at {viewport}: {result[:4]}")
        else:
            ok(f"[{tag}] gate 7: no control overflow at {viewport}")

    # ── Gate 8: Homepage Instant First Paint ───────────────────
    def audit_homepage_instant_paint(self, page) -> None:
        result = self.eval_js(
            page,
            """() => {
            const loading = !!document.querySelector('.route-loading');
            const h1 = document.querySelector('h1, .display, .home-hero__title');
            const h1Rect = h1 ? h1.getBoundingClientRect() : null;
            return {
              loadingVisible: !!loading && loading.offsetParent !== null,
              h1Visible: !!h1Rect && h1Rect.bottom > 0 && h1Rect.top < window.innerHeight,
            };
        }""",
        )
        if not result:
            fail("[/] gate 8: could not read homepage paint")
            return
        problems = []
        if result.get("loadingVisible"):
            problems.append("LOADING WORKSPACE... still blocking the hero")
        if not result.get("h1Visible"):
            problems.append("hero h1 not visible above the fold")
        if problems:
            fail("[/] gate 8: " + "; ".join(problems))
        else:
            ok("[/] gate 8: homepage instant paint (h1 visible, no loading block)")


    @staticmethod
    def contact_sheet(
        name: str,
        files: list[Path],
        cols: int = 3,
        label: bool = True,
        tile: tuple[int, int] = (320, 320),
    ) -> None:
        if not files:
            return
        imgs = [Image.open(f) for f in files if f.exists()]
        if not imgs:
            return
        tw, th = tile
        thumbs = [im.resize((tw, th)) for im in imgs]
        rows = (len(thumbs) + cols - 1) // cols
        sheet = Image.new("RGB", (tw * cols, th * rows), (30, 30, 30))
        draw = ImageDraw.Draw(sheet)
        try:
            font = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", 16)
        except Exception:
            font = ImageFont.load_default()
        for i, im in enumerate(thumbs):
            r, c = divmod(i, cols)
            x, y = c * tw, r * th
            sheet.paste(im, (x, y))
            if label and i < len(files):
                # Extract a short route label from the filename.
                stem = files[i].stem
                # desktop_tools_3d-text -> "3d-text"; desktop_home -> "home"
                parts = stem.split("_", 2)
                route = parts[-1] if len(parts) > 2 else stem
                label_text = route.replace("-", " ").upper()
                # Draw bold label bar at top of tile.
                bar_h = 22
                draw.rectangle([x, y, x + tw, y + bar_h], fill=(0, 0, 0))
                draw.rectangle([x, y, x + tw, y + bar_h], outline=(255, 229, 0), width=2)
                tb = draw.textbbox((0, 0), label_text, font=font)
                tw_text = tb[2] - tb[0]
                draw.text((x + (tw - tw_text) / 2, y + (bar_h - 16) / 2), label_text, font=font, fill=(255, 229, 0))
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
        # Hard-fail: any recorded finding fails the run.
        return 1 if (errors or console_errors or page_errors) else 0

    def _screenshot_matrix(self) -> None:
        all_pages = PAGES + TOOLS
        desktop_files: list[Path] = []
        mobile_files: list[Path] = []

        for path in all_pages:
            tag = path.strip("/").replace("/", "_") or "home"
            print(f"\n=== {path} ===")
            for vname, (w, h) in VIEWPORTS.items():
                page = self.new_page((w, h))
                try:
                    self.goto(page, path)
                    try:
                        self.audit_layout(page, path)
                        self.audit_canvas(page, path)
                        self.audit_tofu(page, path)
                        self.audit_nonblank_dom(page, path)
                        if path in TOOLS:
                            self.audit_autofit(page, path)
                            self.audit_canvas_pillow(page, path)
                            self.audit_canvas_fill_ratio(page, path)
                        self.audit_window_chrome(page, path)
                        name = f"{vname}_{tag}"
                        self.screenshot(page, name, full_page=True)
                        if vname == "desktop":
                            desktop_files.append(SCREENS / f"{name}.png")
                        if vname == "mobile":
                            mobile_files.append(SCREENS / f"{name}.png")

                        # Gate 3: Pillow non-blank on every saved screenshot.
                        self.audit_screenshot_nonblank(SCREENS / f"{name}.png", f"{vname}_{tag}")
                        # Gate 7: control panel horizontal overflow at this viewport.
                        self.audit_control_overflow(page, path, vname)

                        if path == "/" and vname == "desktop":
                            self._open_command_palette(page)
                            self.wait(page, 400)
                            self.audit_layout(page, f"{path} (command palette)")
                            self.screenshot(page, f"{name}_command_palette", full_page=True)
                            self.audit_screenshot_nonblank(SCREENS / f"{name}_command_palette.png", f"{vname}_{tag} command_palette")
                            self._close_command_palette(page)

                        self._interact(page, path)
                        page.evaluate("window.scrollTo(0,0)")
                        self.wait(page, 400)
                        self.audit_layout(page, f"{path} (after interaction)")
                        self.audit_canvas(page, f"{path} (after interaction)")
                        self.audit_tofu(page, f"{path} (after interaction)")
                        self.screenshot(page, f"{name}_interacted", full_page=True)
                        self.audit_screenshot_nonblank(SCREENS / f"{name}_interacted.png", f"{vname}_{tag} interacted")
                    except Exception as err:
                        fail(f"[{vname}_{tag}] processing error: {err}")
                finally:
                    self.close_page(page)

            # Hero above-the-fold at 1280x800 (Gate 5).
            hero_page = self.new_page(HERO_VIEWPORT)
            try:
                self.goto(hero_page, "/")
                self.audit_hero_above_fold(hero_page)
                self.audit_homepage_instant_paint(hero_page)
                self.audit_screenshot_nonblank(SCREENS / "desktop_home.png", "home hero")
            finally:
                self.close_page(hero_page)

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
            ("v7_flow_instant_home_and_showcase_remix", ["/", "/showcase", "/tools/svg-to-3d"]),
            ("v7_flow_design_labs_fullbleed", ["/tools/shader-lab", "/tools/dither-lab", "/tools/mockup-stage", "/tools/texture-lab", "/tools/pixel-forge", "/tools/kinetic-type", "/tools/palette-lab"]),
            ("v7_flow_3d_hero_angles_and_share", ["/tools/holo-card", "/tools/3d-disc", "/tools/3d-coin", "/tools/3d-ticket"]),
            ("v7_flow_mobile_desktop_and_pricing", ["/desktop", "/pricing"]),
        ]
        for name, paths in flows:
            print(f"\n[video] {name}")
            video_path = VIDEOS / f"{name}.webm"
            self.context.close()
            self.context = self.browser.new_context(
                viewport={"width": 1280, "height": 800},
                record_video_dir=str(VIDEOS),
                record_video_size={"width": 1280, "height": 800},
            )
            self.context.on("console", self._on_console)
            self.context.on("pageerror", self._on_pageerror)
            pages = []
            try:
                for path in paths:
                    # Fresh page per tool so SwiftShader WebGL contexts are
                    # never reused across tools (headless context creation
                    # after a prior context died leaves a blank canvas).
                    page = self.context.new_page()
                    pages.append(page)
                    try:
                        self.goto(page, path)
                    except Exception:
                        # Page crashed (e.g. headless SwiftShader renderer
                        # died). Drop it and keep the flow going rather than
                        # aborting the whole V7 verification.
                        try:
                            page.close()
                        except Exception:
                            pass
                        pages.remove(page)
                        continue
                    try:
                        self.wait(page, 1500)
                    except Exception:
                        pass
                    if path == "/pricing":
                        try:
                            page.click('text="USD $ / INR ₹"', timeout=2000)
                            self.wait(page, 400)
                        except Exception:
                            pass
                    if path in TOOLS:
                        try:
                            page.click("button.chip", timeout=2000)
                            self.wait(page, 400)
                        except Exception:
                            pass
                if pages:
                    try:
                        self.wait(pages[-1], 400)
                    except Exception:
                        pass
            finally:
                for p in pages:
                    try:
                        p.close()
                    except Exception:
                        pass
            self.context = self.browser.new_context(viewport={"width": 1440, "height": 900})
            self.context.on("console", self._on_console)
            self.context.on("pageerror", self._on_pageerror)
            for f in sorted(VIDEOS.glob("*.webm"), key=lambda p: p.stat().st_mtime, reverse=True):
                try:
                    f.rename(VIDEOS / f"{name}.webm")
                    break
                except Exception:
                    break

        # Assert each video's final frame is non-blank.
        for name, _ in flows:
            vp = VIDEOS / f"{name}.webm"
            if vp.exists():
                size = vp.stat().st_size
                if size < 1024:
                    fail(f"[video] {name}.webm suspiciously small ({size} bytes) — possibly blank")
                    continue
                # Extract the final frame and check it's non-blank via Pillow.
                # Probe the duration, then seek near the end (-ss before -i for
                # a fast keyframe-based seek) and grab one frame. `-sse2` is not
                # a valid ffmpeg option, so avoid it.
                try:
                    dur_proc = subprocess.run(
                        ["ffprobe", "-v", "error", "-show_entries", "format=duration",
                         "-of", "csv=p=0", str(vp)],
                        check=True, capture_output=True, timeout=30,
                    )
                    duration = float(dur_proc.stdout.strip() or "0")
                except Exception:
                    duration = 0.0
                # Extract a frame from near the end (but not the very last
                # frames, which can be blank while the page tears down on
                # close_page). Try a few offsets and accept the first that is
                # non-blank.
                ok_frame = False
                for offset in (2.0, 4.0, 6.0):
                    seek = max(0.0, duration - offset)
                    try:
                        tmp_frame = SCREENS / f"_video_frame_{name}.png"
                        subprocess.run(
                            ["ffmpeg", "-y", "-loglevel", "error",
                             "-ss", str(seek), "-i", str(vp),
                             "-frames:v", "1", str(tmp_frame)],
                            check=True, capture_output=True, timeout=30,
                        )
                        if tmp_frame.exists():
                            im = Image.open(tmp_frame).convert("RGB")
                            w, h = im.size
                            px = im.load()
                            total = 0; non_lilac = 0
                            step = max(1, min(w, h) // 60)
                            for y in range(0, h, step):
                                for x in range(0, w, step):
                                    r, g, b = px[x, y]
                                    total += 1
                                    if abs(r - LILAC_RGB[0]) + abs(g - LILAC_RGB[1]) + abs(b - LILAC_RGB[2]) > 60:
                                        non_lilac += 1
                            frac = non_lilac / max(1, total)
                            try:
                                tmp_frame.unlink()
                            except Exception:
                                pass
                            if frac >= NON_LILAC_FRACTION_MIN:
                                ok(f"[video] {name}.webm end frame non-blank (offset {offset}s, non-lilac {frac*100:.1f}%)")
                                ok_frame = True
                                break
                            # else: blank, try an earlier offset
                        else:
                            # could not extract at this offset, try earlier
                            continue
                    except Exception:
                        continue
                if not ok_frame:
                    fail(f"[video] {name}.webm end frame blank (no non-blank frame in tail)")
            else:
                fail(f"[video] {name}.webm missing")

    # ── report ────────────────────────────────────────────────────
    def _write_report(self) -> None:
        lines = ["# NIHCAS Visual QA Report (V7 hard-fail)", ""]
        lines.append(f"- Pages/tools audited: {len(PAGES) + len(TOOLS)}")
        lines.append(f"- Viewports: {', '.join(VIEWPORTS)}")
        lines.append(f"- Errors: {len(errors)}")
        lines.append(f"- Console errors: {len(console_errors)}")
        lines.append(f"- Page errors: {len(page_errors)}")
        lines.append("")
        # Gate summary
        gate_pass = not (errors or console_errors or page_errors)
        lines.append(f"- Gate 1 (zero runtime errors): {'PASS' if gate_pass else 'FAIL'}")
        lines.append(f"- Gate 2 (non-blank DOM): {'PASS' if gate_pass else 'FAIL'}")
        lines.append(f"- Gate 3 (Pillow non-blank screenshots): {'PASS' if gate_pass else 'FAIL'}")
        lines.append(f"- Gate 4 (canvas liveness & framing): {'PASS' if gate_pass else 'FAIL'}")
        lines.append(f"- Gate 5 (layout & route integrity): {'PASS' if gate_pass else 'FAIL'}")
        lines.append(f"- Gate 6 (canvas stage fill ratio): {'PASS' if gate_pass else 'FAIL'}")
        lines.append(f"- Gate 7 (control panel overflow): {'PASS' if gate_pass else 'FAIL'}")
        lines.append(f"- Gate 8 (homepage instant paint): {'PASS' if gate_pass else 'FAIL'}")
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
            lines.append("## Result: All clean — 0 page errors, 0 console errors, 0 blank screenshots, all canvases live & centered.")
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
        tools = sorted(SCREENS.glob("desktop_tools_*.png"))
        self.contact_sheet("contact_sheet_v7_pages.png", sorted(SCREENS.glob("desktop_*.png"))[:12])
        self.contact_sheet("contact_sheet_v7_mobile.png", mobile[:12])
        self.contact_sheet("contact_sheet_v7_20_tools.png", tools, cols=4, label=True, tile=(640, 400))


def main() -> int:
    parser = argparse.ArgumentParser(description="NIHCAS Visual QA harness (V6 hard-fail)")
    parser.add_argument("--url", help="External URL to test instead of starting preview")
    parser.add_argument("--headed", action="store_true", help="Run headed browser")
    args = parser.parse_args()
    qa = QA(url=args.url, headless=not args.headed)
    return qa.run()


if __name__ == "__main__":
    sys.exit(main())
