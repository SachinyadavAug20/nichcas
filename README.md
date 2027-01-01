<div align="center">

# NIHCAS

<img src="docs/media/hero-banner.svg" width="100%" alt="NIHCAS — 20 Creative Tools, Zero Cloud, Local GPU" />

**Sticker-pack OS 9 creative workbench. 20 browser-native 3D & design tools rendered on your local GPU — zero uploads.**

</div>

<p align="center">
  <a href="https://img.shields.io/badge/20%20Tools-000?style=for-the-badge&logo=react" height="24"><img src="https://img.shields.io/badge/20%20Tools-000?style=for-the-badge" alt="20 Tools"/></a>
  <a href="https://img.shields.io/badge/Zero%20Cloud-7BF1A8?style=for-the-badge" height="24"><img src="https://img.shields.io/badge/Zero%20Cloud-7BF1A8?style=for-the-badge" alt="Zero Cloud"/></a>
  <a href="https://img.shields.io/badge/React%2019%20%2B%20Three.js-FFE500?style=for-the-badge" height="24"><img src="https://img.shields.io/badge/React%2019%20%2B%20Three.js-FFE500?style=for-the-badge" alt="React 19 + Three.js"/></a>
  <a href="https://img.shields.io/badge/Entry%20%3C%20360%20kB-FF7EB6?style=for-the-badge" height="24"><img src="https://img.shields.io/badge/Entry%20%3C%20360%20kB-FF7EB6?style=for-the-badge" alt="Entry &lt; 360 kB"/></a>
  <a href="https://img.shields.io/badge/QA%208%2F8-E6DCFA?style=for-the-badge" height="24"><img src="https://img.shields.io/badge/QA%208/8-E6DCFA?style=for-the-badge" alt="QA 8/8 PASS"/></a>
</p>

<p align="center">
  <strong>Quick-jump:</strong>
  <a href="#live-demos">Live Demos</a> ·
  <a href="#the-20-tools">20 Tools</a> ·
  <a href="#architecture--uml">Architecture & UML</a> ·
  <a href="#v7-hard-fail-qa-8-gates">QA Proof</a> ·
  <a href="#quick-start">Quick Start</a>
</p>

---

## Live Demos

<div align="center">

<img src="docs/media/demo-hero-home-remix.gif" width="880" alt="NIHCAS instant home paint and showcase remix" />

<p><em>Instant &lt;150ms first paint → live 3D peahen stage → one-click Showcase Remix.</em></p>

</div>

### In Motion

<table>
  <tr>
    <td>
      <b>Full-bleed design labs</b><br>
      <img src="docs/media/demo-design-labs.gif" width="360" alt="Design labs fullbleed" /><br>
      <em>Shader, Dither, Mockup, Pixel Forge.</em>
    </td>
    <td>
      <b>3D hero angles + share</b><br>
      <img src="docs/media/demo-3d-hero-share.gif" width="360" alt="3D hero angles and share" /><br>
      <em>Front-facing poses, remix links.</em>
    </td>
  </tr>
  <tr>
    <td>
      <b>Mobile desktop + pricing</b><br>
      <img src="docs/media/demo-mobile-pricing.gif" width="360" alt="Mobile desktop and pricing" /><br>
      <em>Responsive studio, phone to tablet.</em>
    </td>
    <td>
      <i>&nbsp;</i>
    </td>
  </tr>
</table>

---

## Design Language

<div align="center">

<img src="docs/media/palette-strip.svg" width="100%" alt="Sticker-Pack OS 9 Mint & Lilac Design Tokens" />

</div>

---

## The 20 Tools

### 3D Studio & Viral Toys (13)

| Tool | Route | Exports |
|------|-------|---------|
| SVG → 3D Studio | `/tools/svg-to-3d` | GLB · PNG · MP4 |
| 3D Balloon Text | `/tools/3d-text` | GLB · PNG · MP4 |
| 3D Holo Card | `/tools/holo-card` | GLB · PNG · MP4 |
| Doodle → 3D Inflate | `/tools/doodle-3d` | GLB · PNG · MP4 |
| 3D Spinning Coin | `/tools/3d-coin` | GLB · PNG · MP4 |
| 3D Vinyl / CD | `/tools/3d-disc` | GLB · PNG · MP4 |
| 3D Puffy Keychain | `/tools/3d-charm` | GLB · PNG · MP4 |
| 3D Cassette | `/tools/3d-cassette` | GLB · PNG · MP4 |
| 3D Snowglobe | `/tools/3d-capsule` | GLB · PNG · MP4 |
| 3D Holo Ticket | `/tools/3d-ticket` | GLB · PNG · MP4 |
| 3D Polaroid Stack | `/tools/3d-polaroid` | GLB · PNG · MP4 |
| 3D Soda Can | `/tools/3d-can` | GLB · PNG · MP4 |
| 3D QR Sculpture | `/tools/3d-qr` | GLB · PNG · MP4 |

### 2D / WebGL Design Labs (7)

| Tool | Route | Exports |
|------|-------|---------|
| Shader Lab | `/tools/shader-lab` | PNG · MP4 |
| Dither Lab | `/tools/dither-lab` | PNG |
| Mockup Stage | `/tools/mockup-stage` | PNG · MP4 |
| Texture Lab | `/tools/texture-lab` | PNG |
| Pixel Forge | `/tools/pixel-forge` | PNG |
| Kinetic Type | `/tools/kinetic-type` | PNG · MP4 |
| Palette Lab | `/tools/palette-lab` | PNG |

**Total: 20 tools · every tool runs locally on your GPU — nothing uploads.**

---

## Architecture & UML

### Diagram 1 — High-Level Architecture

```mermaid
flowchart TD
    subgraph Browser["Client Browser Sandbox — Local GPU (zero uploads)"]
        AppShell["App Shell & Lazy Router"]
        State["Zustand + useShallow State"]
        Persist["IndexedDB Local Persistence"]
        DragDrop["Global Drag-Drop + Stage Share Bar"]
    end

    subgraph Engine["Dual Rendering Engines"]
        SharedStage["SharedStage — WebGL2 + PMREM Softboxes + 12 PBR Materials"]
        Labs["useResponsiveCanvas — DPR ≤ 2 — 2D / GLSL Labs"]
    end

    subgraph Exporters["Local Exporters"]
        GLB["GLB"]
        PNG["4K PNG"]
        MP4["WebCodecs MP4"]
        Clip["Clipboard PNG"]
        Remix["#remix URL"]
    end

    Browser --> Engine
    Engine --> Exporters
    AppShell --> State
    State --> Persist
    DragDrop --> Browser
```

### Diagram 2 — 3D Stage & Auto-Fit Logic

```mermaid
flowchart LR
    Input["User Input / SVG / Photo"]
    Builder["Geometry Builder — 13 builders"]
    Fit["normalizeAndFitObject — Scale 2.6u + FOV Fit"]
    Pose["Front-Biased 3/4 Pose + Pendulum Sway"]
    Frame["Synchronous First-Frame Render"]
    Dispose["Clean GPU dispose() on Unmount"]

    Input --> Builder
    Builder --> updateMatrixWorld["updateMatrixWorld(true) + Box3 Bounds"]
    updateMatrixWorld --> Fit
    Fit --> Pose
    Pose --> Frame
    Frame --> Dispose
```

### Diagram 3 — Zero-Cloud #remix= & Export Flow

```mermaid
sequenceDiagram
    participant U as User
    participant T as Tool
    participant S as Stage Share Bar
    participant L as Local GPU

    U->>T: Create / tweak artwork
    T->>S: Click "Share Remix"
    S->>S: Serialize deterministic JSON params/colors/preset
    S->>S: Encode Base64url #remix=... (never touches images/files)
    S->>U: Copy link / Post on X
    U->>U: Recipient opens URL
    U->>L: Tool hydrates exact state locally on their GPU
    note over U,L: Zero uploads — nothing leaves the tab
```

### Diagram 4 — Build & 8-Gate Hard-Fail QA Pipeline

```mermaid
flowchart LR
    Src["src/"]
    TSC["tsc --noEmit"]
    Vite["vite build"]
    QA["scripts/visual_qa.py"]
    Gates["8 hard-fail gates"]
    Exit["Exit 0"]

    Src --> TSC
    TSC --> Vite
    Vite --> QA
    QA --> Gates
    Gates --> Exit
```

---

## Full V7 Contact Sheets

Compact preview of the three full-resolution V7 contact sheets (20 tools · pages · mobile). Click a sheet to zoom.

<table>
  <tr>
    <td>
      <b>All 20 Tools</b><br>
      <img src="docs/media/sheet-20-tools.jpg" width="320" alt="All 20 tools contact sheet" />
    </td>
    <td>
      <b>Pages</b><br>
      <img src="docs/media/sheet-pages.jpg" width="320" alt="Pages contact sheet" />
    </td>
    <td>
      <b>Mobile</b><br>
      <img src="docs/media/sheet-mobile.jpg" width="320" alt="Mobile contact sheet" />
    </td>
  </tr>
</table>

<details>
<summary>Inspect full-resolution V7 contact sheets (20 tools · pages · mobile)</summary>

- <img src="docs/media/sheet-20-tools.jpg" width="900" alt="V7 contact sheet — all 20 tools" />
- <img src="docs/media/sheet-pages.jpg" width="900" alt="V7 contact sheet — pages" />
- <img src="docs/media/sheet-mobile.jpg" width="900" alt="V7 contact sheet — mobile" />

</details>

---

## V7 Hard-Fail QA — 8 Gates

| # | Gate | Check | Result |
|---|------|-------|--------|
| 1 | Zero runtime / console / page errors | No errors on any route | ✅ PASS |
| 2 | Non-blank DOM | Every route renders content | ✅ PASS |
| 3 | Non-blank screenshots | Pillow-verified screenshots | ✅ PASS |
| 4 | Canvas live & framed | WebGL2 canvas centered & live | ✅ PASS |
| 5 | Layout & route integrity | All 30 pages/tools, 3 viewports | ✅ PASS |
| 6 | Canvas stage fill ratio | Stage fill ≥ 65% | ✅ PASS |
| 7 | Control panel overflow | Desktop + mobile clean | ✅ PASS |
| 8 | Homepage instant first paint | &lt; 150 ms | ✅ PASS |

**Build:** `npx tsc --noEmit && npm run build` — clean, zero warnings  
**Entry chunk:** 350.7 kB (< 360 kB budget)  
**QA:** `python3 scripts/visual_qa.py` → exit code `0`

---

## Quick Start

```bash
git clone git@github.com:SachinyadavAug20/nichcas.git
cd nihcas && npm install
npm run dev          # Local studio on http://localhost:5173
npm run build        # Production bundle (< 360 kB entry)
python3 scripts/visual_qa.py   # Full 8-gate Playwright + Pillow QA
```

---

## Tech Stack

React 19 · React Router 7 · Zustand · Three.js r188 · Vite · TypeScript · Canvas2D / WebGL2 · WebCodecs (local MP4/GLB export) · Playwright

---

> Built on a laptop. Rendered on yours. Nothing uploaded. Just a peahen.
