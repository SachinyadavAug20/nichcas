# NIHCAS

Twenty creative tools. Zero cloud. Local GPU.

<img src="qa-artifacts/gifs/v7_flow_instant_home_and_showcase_remix.gif" width="700" alt="Instant home + showcase remix" />

---

## What it is

NIHCAS is a sticker-pack OS 9 styled creative suite that runs entirely on your device. Extrude SVGs into 3D, spin viral toys, run live WebGL2 shaders, dither pixels, forge palettes, and export real GLB / PNG / MP4 files — nothing ever uploads.

---

## The look & feel

Sticker-pack OS 9 throughout:

- **Canvas background** — lilac `#E6DCFA` dot-grid
- **Window headers** — mint `#7BF1A8` pinstripes with solid title pills
- **Window body** — warm cream `#F9F8F4`, `2px` ink borders, hard `4px 4px 0 #000` offset shadow
- **CTAs / accents** — `#FFE500` yellow, `#FF7EB6` bubblegum, `2px` ink strokes
- **Brand mark** — Simple Peahen 1-bit pixel icon (zero Apple logos)

---

## V7 in motion

### Instant home paint → showcase remix
<img src="qa-artifacts/gifs/v7_flow_instant_home_and_showcase_remix.gif" width="700" alt="Home paint and remix" />

### Full-bleed design labs
<img src="qa-artifacts/gifs/v7_flow_design_labs_fullbleed.gif" width="700" alt="Design labs fullbleed" />

### Front-facing 3D hero angles + share
<img src="qa-artifacts/gifs/v7_flow_3d_hero_angles_and_share.gif" width="700" alt="3D hero angles" />

### Mobile desktop + pricing
<img src="qa-artifacts/gifs/v7_flow_mobile_desktop_and_pricing.gif" width="700" alt="Mobile desktop" />

---

## Contact sheets

Full V7 verification across all 20 tools + pages + mobile.

<img src="qa-artifacts/contact_sheet_v7_20_tools.png" width="900" alt="All 20 tools" />
<img src="qa-artifacts/contact_sheet_v7_pages.png" width="900" alt="Pages" />
<img src="qa-artifacts/contact_sheet_v7_mobile.png" width="900" alt="Mobile" />

---

## Architecture

### High-level design

```mermaid
flowchart TD
    subgraph Browser["Client — Local GPU (zero uploads)"]
        App[React Router + Zustand]
        Home[Home Page — Instant Paint]
        Studio[SVG → 3D Studio]
        Tools[20 Tools / Labs]
        Share[Stage Share Bar — Copy / Export / Remix]
        Drop[Global Drag-Drop Overlay]
    end

    subgraph Engine["Rendering Engine"]
        SharedStage[SharedStage — WebGL2 / Canvas2D]
        UseResponsiveCanvas[useResponsiveCanvas — DPR ≤ 2, full-bleed]
        Builders[Mesh Builders — 13 tools]
    end

    App --> Home
    App --> Studio
    App --> Tools
    Studio --> SharedStage
    Tools --> SharedStage
    SharedStage --> UseResponsiveCanvas
    SharedStage --> Builders
    Share --> App
    Drop --> Tools
```

### Build pipeline

```mermaid
flowchart LR
    Src[src/] --> TSC[tsc --noEmit]
    TSC --> Vite[vite build]
    Vite --> Entry[index.js < 360 kB]
    Vite --> Lazy[20 tool lazy chunks]
    QA[scripts/visual_qa.py] --> G8[8 hard-fail gates]
```

### Data flow — remix (local-first)

```mermaid
sequenceDiagram
    participant U as User
    participant T as Tool
    participant S as Stage Share Bar
    participant L as Local Storage / IndexedDB

    U->>T: Create artwork
    T->>S: Click "Share Remix"
    S->>S: Encode #remix=... (params, colors, text)
    S->>U: Copy link / Post on X
    U->>L: Save project / preset (local only)
    note over U,L: Zero uploads — nothing leaves the tab
```

---

## The 20 tools

| 3D Viral Toys | Design Labs | Labs |
|---|---|---|
| SVG → 3D Studio | Shader Lab | Dither Lab |
| 3D Balloon Text | Mockup Stage | Texture Lab |
| 3D Holo Card | Kinetic Type | Pixel Forge |
| 3D Spinning Coin | Palette Lab | |
| 3D Vinyl / CD | | |
| 3D Puffy Keychain | | |
| 3D Cassette | | |
| 3D Snowglobe | | |
| 3D Holo Ticket | | |
| 3D Polaroid Stack | | |
| 3D Soda Can | | |
| 3D QR Sculpture | | |

---

## Launch readiness

### V7 hard-fail QA (8 gates)

| Gate | Check | Result |
|------|-------|--------|
| 1 | Zero runtime / console / page errors | ✅ PASS |
| 2 | Non-blank DOM on every route | ✅ PASS |
| 3 | Non-blank screenshots (Pillow) | ✅ PASS |
| 4 | Canvas live & framed | ✅ PASS |
| 5 | Layout & route integrity | ✅ PASS |
| 6 | Canvas stage fill ratio | ✅ PASS |
| 7 | Control panel overflow (desktop + mobile) | ✅ PASS |
| 8 | Homepage instant first paint | ✅ PASS |

**Build:** `npx tsc --noEmit && npm run build` — clean, zero warnings  
**Entry chunk:** 359.14 kB (< 360 kB budget)  
**QA:** `python3 scripts/visual_qa.py` → exit code `0`

---

## Tech stack

React 19 · React Router 7 · Zustand · Three.js r188 · Vite · TypeScript · Canvas2D / WebGL2 · WebCodecs (local MP4/GLB export)

---

> Built on a laptop. Rendered on yours. Nothing uploaded. Just a peahen.
