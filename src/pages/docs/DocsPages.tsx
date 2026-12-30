import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  ClipboardCopy,
  Code2,
  Download,
  Info,
  ListChecks,
  Sparkles,
  TriangleAlert,
} from 'lucide-react';
import { PageShell, Container } from '../../components/chrome/PageShell';
import { OSWindow } from '../../components/ui/OSWindow';
import { Pill } from '../../components/ui/Pill';
import { Sticker } from '../../components/ui/Sticker';
import { Dropzone } from '../../components/studio/Dropzone';
import { usePageTitle } from '../../lib/hooks';
import { useStudio } from '../../store/useStudio';
import { toast } from '../../store/useToast';
import { MATERIALS } from '../../lib/materials';
import { closeOpenContours, inspectSvg } from '../../lib/svg';
import { cn, copyText, formatBytes } from '../../lib/utils';
import type { SvgDiagnostics } from '../../lib/svg';

/* ─────────────────────────────────────────────────────────────
   /docs
   ───────────────────────────────────────────────────────────── */

const TOC = [
  { id: 'quickstart', label: 'Quick start' },
  { id: 'tour', label: 'Studio tour' },
  { id: 'svg', label: 'SVG input' },
  { id: 'materials', label: 'Materials' },
  { id: 'lighting', label: 'Lighting' },
  { id: 'camera', label: 'Camera' },
  { id: 'motion', label: 'Motion loops' },
  { id: 'stylebar', label: 'AI Style Bar' },
  { id: 'exports', label: 'Exports' },
  { id: 'storage', label: 'Storage & privacy' },
  { id: 'shortcuts', label: 'Shortcuts' },
  { id: 'faq', label: 'FAQ' },
];

const SHORTCUT_ROWS: Array<[string, string]> = [
  ['⌘/Ctrl + E', 'Open the export sheet'],
  ['⌘/Ctrl + S', 'Save the project to this device'],
  ['Space', 'Play or pause the motion loop'],
  ['R', 'Reset the camera to the current preset'],
  ['1 – 6', 'Switch inspector panels (Layers → Style Bar)'],
  ['?', 'Open the shortcut sheet'],
  ['Esc', 'Close a modal or the mobile tray'],
  ['Drag / Scroll', 'Orbit / zoom the stage (wheel zooms, drag rotates)'],
];

const FAQS = [
  {
    q: 'Do my SVGs get uploaded anywhere?',
    a: 'No. Parsing, extrusion, rendering, and encoding all happen in your browser tab. There is no upload endpoint in this build.',
  },
  {
    q: 'What happens after my one free export?',
    a: 'Everything in the studio keeps working — only the Export button opens the upgrade sheet. Pro and the 7-Day Launch Pass lift the cap immediately on this device.',
  },
  {
    q: 'Why does a complex SVG look slow?',
    a: 'Every curve is sampled into mesh triangles before beveling. Open Diagnostics and turn on “Simplify curves” to sample at 5 segments instead of 12+.',
  },
  {
    q: 'Is the MP4 always H.264?',
    a: 'Yes when WebCodecs H.264 encoding is available. If the browser refuses, the exporter falls back to a real-time WebM recording through MediaRecorder and logs it as WEBM.',
  },
  {
    q: 'Is the AI Style Bar calling a server?',
    a: 'Never. If Chrome’s built-in LanguageModel is available locally, it can help propose a patch; every patch is validated and clamped. Otherwise a deterministic parser does the whole job.',
  },
  {
    q: 'Where are my projects and plan stored?',
    a: 'Projects, export history, saved looks, and submissions live in IndexedDB. Session, plan flag, preferences, and the current draft live in localStorage. Settings → Reset demo data wipes both.',
  },
];

export function DocsPage() {
  usePageTitle('Docs');
  return (
    <PageShell className="page--docs">
      <Container>
        <header className="subhero docs-hero">
          <div>
            <span className="eyebrow">DOCS / QUICKSTART & REFERENCE</span>
            <h1 className="subhero__title">
              From flat vector to <span className="hl-mint">solid object</span>, in one sitting.
            </h1>
            <p className="subhero__copy">
              Everything you need to know about the studio, the maths behind the mesh, and exactly where your files live.
              No sign-up required to read.
            </p>
            <div className="docs-hero__actions">
              <Link to="/docs/svg-guide" className="btn btn--primary">
                <ListChecks size={15} aria-hidden="true" /> SVG PREP GUIDE
              </Link>
              <Link to="/studio/new" className="btn btn--ghost">
                OPEN THE STUDIO <ArrowRight size={14} aria-hidden="true" />
              </Link>
            </div>
          </div>
          <Sticker tone="yellow" rotate={4} className="docs-hero__sticker">
            v1.0 · UPDATED FOR LAUNCH
          </Sticker>
        </header>

        <div className="docs-layout">
          <aside className="docs-toc" aria-label="On this page">
            <span className="docs-toc__title">ON THIS PAGE</span>
            <ol>
              {TOC.map((item, index) => (
                <li key={item.id}>
                  <a href={`#${item.id}`}>
                    <span className="docs-toc__n">{String(index + 1).padStart(2, '0')}</span>
                    {item.label}
                  </a>
                </li>
              ))}
            </ol>
            <div className="docs-toc__card">
              <strong>Stuck on an SVG?</strong>
              <p>Paste it into the live checker in the SVG guide and it will tell you what to fix.</p>
              <Link to="/docs/svg-guide" className="mini-link">
                OPEN THE CHECKER <ArrowRight size={12} aria-hidden="true" />
              </Link>
            </div>
          </aside>

          <div className="docs-main">
            <section id="quickstart" className="docs-section">
              <span className="eyebrow">01 / QUICK START</span>
              <h2 className="display display--md">Three steps to your first render</h2>
              <ol className="docs-steps">
                <li>
                  <span className="docs-steps__n">1</span>
                  <div>
                    <strong>Drop a clean SVG.</strong>
                    <p>
                      Start at <Link to="/studio/new">/studio/new</Link>, drop a file, or pick a{' '}
                      <Link to="/studio/new">starter shape</Link>. NIHCAS sanitizes it, counts what it can extrude, and
                      warns you about stroke-only art or open contours before anything hits the GPU.
                    </p>
                  </div>
                </li>
                <li>
                  <span className="docs-steps__n">2</span>
                  <div>
                    <strong>Shape the form and finish.</strong>
                    <p>
                      The <strong>Finish</strong> panel holds both the FORM sliders (Depth, Bevel, Puff, Curve detail) and
                      the FINISH controls (12 PBR materials, roughness, metalness, clearcoat, iridescence, 32 looks).
                    </p>
                  </div>
                </li>
                <li>
                  <span className="docs-steps__n">3</span>
                  <div>
                    <strong>Pick a loop and export.</strong>
                    <p>
                      Choose Spin, Bob, Pendulum, or Spin + Bob in Motion, check the framing in Camera, then hit{' '}
                      <kbd className="kbd">⌘E</kbd> for GLB, a 4K PNG, or a 60fps MP4. One export is on the house.
                    </p>
                  </div>
                </li>
              </ol>
              <div className="note-box note-box--mint">
                <Sparkles size={15} aria-hidden="true" />
                <span>
                  New here? The <Link to="/onboarding" className="link-inline">three-step setup</Link> picks a handle, a
                  starter look, and a default export format for you.
                </span>
              </div>
            </section>

            <section id="tour" className="docs-section">
              <span className="eyebrow">02 / STUDIO TOUR</span>
              <h2 className="display display--md">What lives where</h2>
              <div className="docs-table-wrap">
                <table className="docs-table">
                  <thead>
                    <tr>
                      <th scope="col">Area</th>
                      <th scope="col">What it does</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td>
                        <strong>Left tool rail</strong>
                      </td>
                      <td>
                        Select, Extrude, Bevel, Inflate, Camera. Picking a sculpt tool jumps to Finish and highlights the
                        matching FORM slider.
                      </td>
                    </tr>
                    <tr>
                      <td>
                        <strong>Stage</strong>
                      </td>
                      <td>
                        The live WebGL2 viewport. Top-left shows triangle and layer counts; top-right toggles wireframe and
                        resets the camera; bottom-center controls the loop.
                      </td>
                    </tr>
                    <tr>
                      <td>
                        <strong>Layers</strong>
                      </td>
                      <td>
                        Every compound shape in your SVG becomes a layer. Toggle visibility or nudge it forward and back
                        along depth.
                      </td>
                    </tr>
                    <tr>
                      <td>
                        <strong>Finish</strong>
                      </td>
                      <td>
                        FORM sliders, the 12-material grid with four surface dials, 32 curated looks, and “Save current
                        look”.
                      </td>
                    </tr>
                    <tr>
                      <td>
                        <strong>Light</strong>
                      </td>
                      <td>
                        Key, fill, and rim lamps baked into a softbox environment, lamp temperature, and tone mapping.
                      </td>
                    </tr>
                    <tr>
                      <td>
                        <strong>Camera</strong>
                      </td>
                      <td>
                        Hero / Front / Top / Iso presets, focal length, perspective vs orthographic, framing guides.
                      </td>
                    </tr>
                    <tr>
                      <td>
                        <strong>Motion</strong>
                      </td>
                      <td>
                        Five loop types, duration, play/pause. Loops are pure functions of time, so exports are frame-exact.
                      </td>
                    </tr>
                    <tr>
                      <td>
                        <strong>Style Bar</strong>
                      </td>
                      <td>
                        Plain-English style prompts compiled into a strict, clamped <code>StylePatch</code>.
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </section>

            <section id="svg" className="docs-section">
              <span className="eyebrow">03 / SVG INPUT</span>
              <h2 className="display display--md">What NIHCAS can and can’t extrude</h2>
              <div className="docs-cols">
                <div>
                  <h3>
                    <Check size={16} aria-hidden="true" /> Works great
                  </h3>
                  <ul className="docs-list docs-list--good">
                    <li>Filled paths, rects, circles, ellipses, polygons, polylines</li>
                    <li>Compound paths with holes (even-odd or non-zero fill rules)</li>
                    <li>Gradient fills, flattened to a clean mid-tone</li>
                    <li>Inline styles and grouped transforms</li>
                    <li>Single-color icons and wordmarks up to 3.5 MB</li>
                  </ul>
                </div>
                <div>
                  <h3>
                    <TriangleAlert size={16} aria-hidden="true" /> Needs a hand
                  </h3>
                  <ul className="docs-list docs-list--warn">
                    <li>Stroke-only icons — outlined into ribbons, which can thicken fine hairline art</li>
                    <li>Open filled subpaths — close them in Diagnostics or let “Close open contours” do it</li>
                    <li>Live &lt;text&gt; — convert to outlines in your design tool first</li>
                    <li>Embedded rasters, scripts, and external images — stripped for safety</li>
                    <li>Hundreds of nodes — turn on “Simplify curves” to stay smooth</li>
                  </ul>
                </div>
              </div>
              <p className="docs-p">
                For a hands-on check, paste your file into the live checker in the{' '}
                <Link to="/docs/svg-guide" className="link-inline">
                  SVG prep guide
                </Link>
                .
              </p>
            </section>

            <section id="materials" className="docs-section">
              <span className="eyebrow">04 / MATERIALS</span>
              <h2 className="display display--md">Twelve physically based finishes</h2>
              <p className="docs-p">
                Every material is a Three.js <code>MeshPhysicalMaterial</code> configured with metalness, roughness,
                clearcoat, iridescence, and where relevant transmission. The four FINISH dials override the preset values
                live.
              </p>
              <div className="docs-mat-grid">
                {MATERIALS.map((material) => (
                  <div key={material.id} className="docs-mat">
                    <span className="docs-mat__dot" style={{ background: `radial-gradient(circle at 33% 27%, #fff 0 5%, ${material.swatch[0]} 12%, ${material.swatch[1]} 45%, ${material.swatch[2]} 80%)` }} aria-hidden="true" />
                    <div>
                      <strong>{material.name}</strong>
                      <small>{material.category.toUpperCase()} · {material.tagline}</small>
                    </div>
                  </div>
                ))}
              </div>
            </section>

            <section id="lighting" className="docs-section">
              <span className="eyebrow">05 / LIGHTING</span>
              <h2 className="display display--md">A softbox rig baked into the reflections</h2>
              <p className="docs-p">
                Three emissive panels — key from the front-left, fill from the right, rim strips behind — are rendered into
                a small cube scene and prefiltered with PMREM. That environment is what chrome reflects; the three
                directional lamps then add crisp speculars on top.
              </p>
              <ul className="docs-list">
                <li>
                  <strong>Key / Fill / Rim</strong> sliders run 0–2 and scale both the lamps and the softbox panels.
                </li>
                <li>
                  <strong>Lamp temperature</strong> shifts the three panel colors: warm amber, neutral studio white, or cool
                  blue hour.
                </li>
                <li>
                  <strong>Tone mapping</strong> is AgX (filmic highlight roll-off) or Neutral (literal product colors).
                </li>
              </ul>
            </section>

            <section id="camera" className="docs-section">
              <span className="eyebrow">06 / CAMERA</span>
              <h2 className="display display--md">Angles that behave</h2>
              <p className="docs-p">
                Hero (three-quarter, slightly low), Front, Top, and Iso (isometric) set the orbit angle. The camera glides
                toward whichever preset you pick; dragging on the stage orbits freely from there.
              </p>
              <ul className="docs-list">
                <li>
                  <strong>Focal length</strong> 24–85 mm controls perspective compression (ignored in orthographic mode).
                </li>
                <li>
                  <strong>Projection</strong> switches between a perspective camera and an orthographic one.
                </li>
                <li>
                  <strong>Guide</strong> overlays 1:1, 16:9, or 9:16 safe frames on the stage. Guides never appear in
                  exports.
                </li>
              </ul>
            </section>

            <section id="motion" className="docs-section">
              <span className="eyebrow">07 / MOTION LOOPS</span>
              <h2 className="display display--md">Seamless by construction</h2>
              <p className="docs-p">
                Motion is a pure function of loop time <code>t</code> in seconds. The last frame of a loop lands exactly on
                the first, so a looped video never jumps.
              </p>
              <div className="docs-table-wrap">
                <table className="docs-table">
                  <thead>
                    <tr>
                      <th scope="col">Loop</th>
                      <th scope="col">What moves</th>
                      <th scope="col">Seamless because</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td>Spin</td>
                      <td>One full Y-axis turn per loop</td>
                      <td>360° arrives back at the start</td>
                    </tr>
                    <tr>
                      <td>Bob</td>
                      <td>Vertical float</td>
                      <td>Sine wave completes whole cycles</td>
                    </tr>
                    <tr>
                      <td>Pendulum</td>
                      <td>Tilt swing left and right</td>
                      <td>Symmetric sine crossing zero</td>
                    </tr>
                    <tr>
                      <td>Spin + Bob</td>
                      <td>Turntable spin plus a bounce</td>
                      <td>Both cycles are integer multiples</td>
                    </tr>
                    <tr>
                      <td>Still</td>
                      <td>Nothing — a hero hold</td>
                      <td>Every frame is identical</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </section>

            <section id="stylebar" className="docs-section">
              <span className="eyebrow">08 / AI STYLE BAR</span>
              <h2 className="display display--md">Strict patches, clamped values</h2>
              <p className="docs-p">
                The Style Bar compiles a sentence into a <code>StylePatch</code>. Chrome’s built-in LanguageModel is used
                when it exists on-device; otherwise — or if it returns anything surprising — a deterministic parser
                handles the prompt. Either way the patch is validated against known materials and ranges before it is
                applied.
              </p>
              <pre className="docs-code">{`// "wet pink chrome, violet rim light, deep bevel, slow spin"
{
  "materialId": "bubblegum-chrome",
  "tuning":   { "roughness": 0.05, "clearcoat": 0.95 },
  "lighting": { "rim": 1.85 },
  "geometry": { "depth": 78, "bevel": 15 },
  "motion":   { "type": "spin", "duration": 9 }
}`}</pre>
              <p className="docs-p">
                Nothing is uploaded and no prompt leaves the tab. Unrecognised prompts produce an empty patch and change
                nothing.
              </p>
            </section>

            <section id="exports" className="docs-section">
              <span className="eyebrow">09 / EXPORTS</span>
              <h2 className="display display--md">Three formats, all rendered on your GPU</h2>
              <div className="docs-export-grid">
                <div className="docs-export">
                  <Pill tone="mint">GLB</Pill>
                  <strong>3D model</strong>
                  <p>
                    glTF 2.0 binary with PBR metallic-roughness values baked into the material. Optional compression pass
                    runs dedupe, prune, weld, and attribute quantization — kept only when it makes the file smaller.
                  </p>
                </div>
                <div className="docs-export">
                  <Pill tone="pink">PNG</Pill>
                  <strong>4K still</strong>
                  <p>
                    3840 × 3840 render with optional transparent background. The stage ground shadow and guides are
                    hidden for exports.
                  </p>
                </div>
                <div className="docs-export">
                  <Pill tone="yellow">MP4 · WEBM</Pill>
                  <strong>Motion loop</strong>
                  <p>
                    1080 × 1080 at 60fps, H.264 via WebCodecs and Mediabunny. If H.264 is unavailable, the exporter falls
                    back to a real-time WebM recording and tells you in the result.
                  </p>
                </div>
              </div>
              <div className="note-box note-box--yellow">
                <Info size={15} aria-hidden="true" />
                <span>
                  Free includes one finished export. After that, Export opens the upgrade sheet; Pro ($9/mo) and the $15
                  7-Day Launch Pass remove the cap instantly on this device. Exports are logged in <Link to="/projects/exports" className="link-inline">Exports</Link>.
                </span>
              </div>
            </section>

            <section id="storage" className="docs-section">
              <span className="eyebrow">10 / STORAGE & PRIVACY</span>
              <h2 className="display display--md">Local-first means you can point at where it lives</h2>
              <div className="docs-table-wrap">
                <table className="docs-table">
                  <thead>
                    <tr>
                      <th scope="col">Where</th>
                      <th scope="col">What</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td>
                        <code>localStorage["nihcas.studio.v1"]</code>
                      </td>
                      <td>Current draft: SVG (up to 160k chars), finish, lighting, form, motion type and duration</td>
                    </tr>
                    <tr>
                      <td>
                        <code>localStorage["nihcas.session.v1"]</code>
                      </td>
                      <td>Demo handle, email, plan flag, export count, demo receipts</td>
                    </tr>
                    <tr>
                      <td>
                        <code>localStorage["nihcas.prefs.v1"]</code>
                      </td>
                      <td>Default export format, stage theme, pixel cursor</td>
                    </tr>
                    <tr>
                      <td>
                        <code>IndexedDB · nihcas_local</code>
                      </td>
                      <td>Stores: projects, exports, presets (saved looks), submissions</td>
                    </tr>
                  </tbody>
                </table>
              </div>
              <p className="docs-p">
                There is no analytics script, no remote font request (fonts are bundled), and no API key. See the{' '}
                <Link to="/privacy" className="link-inline">
                  privacy page
                </Link>{' '}
                for the plain-English version.
              </p>
            </section>

            <section id="shortcuts" className="docs-section">
              <span className="eyebrow">11 / SHORTCUTS</span>
              <h2 className="display display--md">Keys that stay out of the way</h2>
              <p className="docs-p">Shortcuts pause automatically while you are typing in a field.</p>
              <div className="docs-table-wrap">
                <table className="docs-table docs-table--keys">
                  <tbody>
                    {SHORTCUT_ROWS.map(([keys, action]) => (
                      <tr key={keys}>
                        <td>
                          <span className="kbd">{keys}</span>
                        </td>
                        <td>{action}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            <section id="faq" className="docs-section">
              <span className="eyebrow">12 / FAQ</span>
              <h2 className="display display--md">Reasonable questions, straight answers</h2>
              <div className="docs-faq">
                {FAQS.map((item, index) => (
                  <details key={item.q} className="docs-faq__item" open={index === 0}>
                    <summary>{item.q}</summary>
                    <p>{item.a}</p>
                  </details>
                ))}
              </div>
            </section>

            <div className="docs-end">
              <BookOpen size={20} aria-hidden="true" />
              <div>
                <strong>Still curious?</strong>
                <p>
                  The <Link to="/docs/svg-guide" className="link-inline">SVG prep guide</Link> covers diagnostics in detail, and{' '}
                  <Link to="/changelog" className="link-inline">the changelog</Link> lists everything that shipped in v1.0.
                </p>
              </div>
            </div>
          </div>
        </div>
      </Container>
    </PageShell>
  );
}

/* ─────────────────────────────────────────────────────────────
   /docs/svg-guide
   ───────────────────────────────────────────────────────────── */

const SAMPLES: Array<{ id: string; label: string; svg: string }> = [
  {
    id: 'clean',
    label: 'Clean star',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <path fill="#000" d="M256 32 L318 192 L490 198 L354 304 L400 470 L256 376 L112 470 L158 304 L22 198 L194 192 Z"/>
</svg>`,
  },
  {
    id: 'open',
    label: 'Open fill path',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <path fill="#000" d="M96 96 L416 128 L384 400 C300 448 180 448 120 384 Z"/>
  <path fill="#000" d="M200 200 L320 220 L300 330"/>
</svg>`,
  },
  {
    id: 'stroke',
    label: 'Stroke-only icon',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" fill="none" stroke="#000" stroke-width="24" stroke-linecap="round" stroke-linejoin="round">
  <circle cx="256" cy="256" r="180"/>
  <path d="M170 266 L232 328 L350 196"/>
</svg>`,
  },
  {
    id: 'live',
    label: 'Live text + raster',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 256">
  <rect x="16" y="16" width="480" height="224" rx="24" fill="#FFE500"/>
  <text x="256" y="150" font-family="Arial" font-size="72" text-anchor="middle" font-weight="900">LOGO</text>
  <image href="https://example.com/photo.png" x="0" y="0" width="120" height="120"/>
</svg>`,
  },
  {
    id: 'heavy',
    label: 'Heavy curve mesh',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <path fill="#000" d="${Array.from({ length: 26 }, (_, index) => {
    const angle = (Math.PI * 2 * index) / 26;
    const radius = index % 2 === 0 ? 220 : 150;
    const x = (256 + Math.cos(angle) * radius).toFixed(1);
    const y = (256 + Math.sin(angle) * radius).toFixed(1);
    if (index === 0) return `M${x} ${y}`;
    const prevAngle = (Math.PI * 2 * (index - 0.5)) / 26;
    const cx = (256 + Math.cos(prevAngle) * (radius + 34)).toFixed(1);
    const cy = (256 + Math.sin(prevAngle) * (radius + 34)).toFixed(1);
    return `Q${cx} ${cy} ${x} ${y}`;
  }).join(' ')} Z"/>
</svg>`,
  },
  {
    id: 'broken',
    label: 'Broken file',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <path fill="#000" d="M128 128 L384 128 L256 400 Z"
</svg>`,
  },
];

function diagnosticsSummary(fileName: string, diag: SvgDiagnostics): string {
  return [
    `NIHCAS SVG report — ${fileName}`,
    `status: ${diag.ok ? (diag.warnings.some((w) => w.severity !== 'info') ? 'ok with warnings' : 'clean') : 'blocked'}`,
    `shapes: ${diag.renderableShapes} (${diag.filledShapes} filled, ${diag.strokeOnlyShapes} stroke-only)`,
    `subpaths: ${diag.closedSubpaths} closed, ${diag.openSubpaths} open`,
    `commands: ${diag.nodeCount} · viewBox: ${diag.viewBox ?? 'missing'}`,
    `size: ${formatBytes(diag.originalSize)} → ${formatBytes(diag.cleanedSize)} sanitized`,
    '',
    ...diag.warnings.map((warning) => `[${warning.severity.toUpperCase()}] ${warning.title}: ${warning.detail}`),
  ].join('\n');
}

function SvgChecker() {
  const navigate = useNavigate();
  const [text, setText] = useState(SAMPLES[0].svg);
  const [sampleId, setSampleId] = useState(SAMPLES[0].id);
  const diagnostics = useMemo(() => (text.trim() ? inspectSvg(text).diagnostics : null), [text]);
  const sanitized = useMemo(() => (text.trim() ? inspectSvg(text).svg : ''), [text]);

  const hasSeriousWarnings = Boolean(diagnostics?.warnings.some((warning) => warning.severity !== 'info'));
  const canFixOpen = Boolean(diagnostics?.ok && diagnostics.openSubpaths > 0);

  const openInStudio = () => {
    if (!diagnostics?.ok) return;
    const studio = useStudio.getState();
    studio.setSvg(sanitized, `pasted-${sampleId}.svg`, 'upload');
    studio.setProjectName('Pasted SVG study');
    studio.setProjectId(null);
    toast('Clean SVG loaded into the studio.', 'success');
    navigate('/studio?panel=materials');
  };

  const fixOpen = () => {
    const fixed = closeOpenContours(sanitized);
    setText(fixed);
    setSampleId('fixed');
    toast('Appended Z to open filled subpaths. Check the report again.', 'success');
  };

  return (
    <OSWindow
      title="svg-checker.app"
      titleMeta="LIVE · NOTHING LEAVES THIS TAB"
      tone="lilac"
      className="checker"
      footer={
        <>
          <span className="modal__footer-note">
            Runs the same <code>inspectSvg()</code> the studio uses before anything hits WebGL.
          </span>
          <button
            type="button"
            className="btn btn--ghost btn--sm"
            disabled={!diagnostics}
            onClick={async () => {
              if (!diagnostics) return;
              const ok = await copyText(diagnosticsSummary('pasted.svg', diagnostics));
              toast(ok ? 'Report copied.' : 'Clipboard blocked.', ok ? 'success' : 'error');
            }}
          >
            <ClipboardCopy size={13} aria-hidden="true" /> COPY REPORT
          </button>
          <button type="button" className="btn btn--primary btn--sm" disabled={!diagnostics?.ok} onClick={openInStudio}>
            OPEN IN STUDIO <ArrowRight size={14} aria-hidden="true" />
          </button>
        </>
      }
    >
      <div className="checker__grid">
        <div className="checker__input">
          <div className="checker__samples" role="group" aria-label="Sample SVGs">
            {SAMPLES.map((sample) => (
              <button
                key={sample.id}
                type="button"
                className={cn('chip', sampleId === sample.id && 'is-active')}
                aria-pressed={sampleId === sample.id}
                onClick={() => {
                  setSampleId(sample.id);
                  setText(sample.svg);
                }}
              >
                {sample.label}
              </button>
            ))}
          </div>
          <label className="field__label" htmlFor="checker-text">
            Paste SVG source
          </label>
          <textarea
            id="checker-text"
            className="textarea checker__textarea"
            spellCheck={false}
            rows={12}
            value={text}
            onChange={(event) => {
              setText(event.target.value);
              setSampleId('custom');
            }}
            placeholder="<svg viewBox=&quot;0 0 512 512&quot;>…</svg>"
          />
          <Dropzone
            label="Drop an SVG to check it"
            onAccept={(input) => {
              const raw = input.svg;
              setText(raw);
              setSampleId(input.name);
            }}
          >
            <span className="dropzone__compact">…or drop an .svg file to check it</span>
          </Dropzone>
          <p className="field__hint">Files stay in this tab. Max 3.5 MB. Sanitizer strips scripts, styles, images, and external references.</p>
        </div>

        <div className="checker__report" aria-live="polite">
          {!diagnostics ? (
            <div className="empty-state">
              <Code2 size={26} aria-hidden="true" />
              <span className="empty-state__title">Paste an SVG to inspect it</span>
              <p className="empty-state__desc">Shapes, subpaths, warnings, and a repair suggestion will appear here.</p>
            </div>
          ) : !diagnostics.ok ? (
            <div className="note-box note-box--pink">
              <TriangleAlert size={16} aria-hidden="true" />
              <span>
                <strong>Can’t extrude this file.</strong> {diagnostics.error}
              </span>
            </div>
          ) : (
            <>
              <div className={cn('checker__status', hasSeriousWarnings ? 'is-warn' : 'is-clean')}>
                {hasSeriousWarnings ? <TriangleAlert size={16} aria-hidden="true" /> : <Check size={16} aria-hidden="true" />}
                <div>
                  <strong>{hasSeriousWarnings ? 'Extrudable, with fixes worth making' : 'Clean and ready to extrude'}</strong>
                  <span>
                    {diagnostics.renderableShapes} shapes · {diagnostics.filledShapes} filled · {diagnostics.strokeOnlyShapes} stroke-only
                  </span>
                </div>
              </div>

              <div className="checker__stats">
                <div className={cn(diagnostics.openSubpaths > 0 && 'is-warn')}>
                  <strong>{diagnostics.openSubpaths}</strong>
                  <span>OPEN SUBPATHS</span>
                </div>
                <div>
                  <strong>{diagnostics.closedSubpaths}</strong>
                  <span>CLOSED</span>
                </div>
                <div>
                  <strong>{diagnostics.nodeCount.toLocaleString('en-US')}</strong>
                  <span>COMMANDS</span>
                </div>
                <div>
                  <strong>{formatBytes(diagnostics.cleanedSize)}</strong>
                  <span>CLEANED SIZE</span>
                </div>
              </div>

              {(canFixOpen || diagnostics.strokeOnlyShapes > 0 || diagnostics.nodeCount > 900) && (
                <div className="checker__fixes">
                  {canFixOpen && (
                    <button type="button" className="btn btn--mint btn--sm" onClick={fixOpen}>
                      <Sparkles size={13} aria-hidden="true" /> CLOSE OPEN CONTOURS
                    </button>
                  )}
                  {diagnostics.strokeOnlyShapes > 0 && (
                    <span className="checker__fix-note">Stroke-only shapes are outlined automatically when loaded.</span>
                  )}
                  {diagnostics.nodeCount > 900 && (
                    <span className="checker__fix-note">Heavy mesh: turn on “Simplify curves” in Diagnostics after loading.</span>
                  )}
                </div>
              )}

              {diagnostics.warnings.length > 0 ? (
                <ul className="warn-list">
                  {diagnostics.warnings.map((warning) => (
                    <li key={warning.id} className={cn('warn-item', `warn-item--${warning.severity}`)}>
                      <span className="warn-item__badge">
                        {warning.severity === 'info' ? <Info size={13} aria-hidden="true" /> : <TriangleAlert size={13} aria-hidden="true" />}
                        {warning.severity.toUpperCase()}
                      </span>
                      <div>
                        <strong>{warning.title}</strong>
                        <p>{warning.detail}</p>
                      </div>
                    </li>
                  ))}
                </ul>
              ) : (
                <div className="note-box note-box--mint">
                  <Check size={15} aria-hidden="true" />
                  <span>No warnings. All shapes are filled and closed.</span>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </OSWindow>
  );
}

const CHECKLIST = [
  {
    title: 'Fill your shapes',
    copy: 'NIHCAS extrudes filled paths. A stroke with no fill becomes an outlined ribbon, which thickens hairlines and fine type. Convert strokes to outlines in your design tool before exporting.',
  },
  {
    title: 'Convert live text to outlines',
    copy: 'A <text> element has no geometry for the extruder to read. Outline the type (in Figma: Flatten; in Illustrator: Create Outlines) before exporting the SVG.',
  },
  {
    title: 'Close your contours',
    copy: 'A filled path that was never closed still renders flat, but bevels and back faces can look pinched in 3D. Annotation: the studio’s “Close open contours” repair appends Z to filled subpaths.',
  },
  {
    title: 'Keep the viewBox, trim the bloat',
    copy: 'A viewBox makes scaling predictable. Remove hidden layers and raster previews, and run SVGO if the file is over a megabyte. The limit here is 3.5 MB.',
  },
  {
    title: 'Mind the node count',
    copy: 'Each curve command is sampled into segments before beveling. Icon-grade art under ~500 nodes feels instant. Above ~1,500, flip on “Simplify curves” (5 segments) in Diagnostics.',
  },
];

const ANATOMY = [
  { part: '<svg viewBox>', verdict: 'Required', detail: 'Sets the coordinate space that becomes the extrusion plane.' },
  { part: '<path fill d>', verdict: 'Best', detail: 'Fills extrude directly. Compound subpaths keep their holes.' },
  { part: 'rect / circle / polygon', verdict: 'Supported', detail: 'Converted to paths during sanitizing.' },
  { part: 'stroke="…" without fill', verdict: 'Outlined', detail: 'Stroke geometry becomes a ribbon so it can be extruded.' },
  { part: '<text>', verdict: 'Stripped', detail: 'No glyph outlines available in-browser — outline it first.' },
  { part: '<image>, <use>, <style>', verdict: 'Stripped', detail: 'Removed for safety and because raster pixels are not vectors.' },
  { part: '<script>, on* handlers', verdict: 'Stripped', detail: 'Never executed. SVGs are treated as untrusted input.' },
  { part: 'Gradients / patterns', verdict: 'Flattened', detail: 'Gradient fills resolve to a mid-tone paint so the form still extrudes.' },
];

export function SvgGuidePage() {
  usePageTitle('SVG prep guide');
  return (
    <PageShell className="page--docs">
      <Container>
        <nav className="crumb" aria-label="Breadcrumb">
          <Link to="/docs">Docs</Link> <span aria-hidden="true">/</span> <span>SVG prep guide</span>
        </nav>

        <header className="subhero docs-hero docs-hero--compact">
          <div>
            <span className="eyebrow">DOCS / SVG PREP GUIDE</span>
            <h1 className="subhero__title">
              Clean SVG in.
              <br />
              <span className="hl-yellow">Great mesh</span> out.
            </h1>
            <p className="subhero__copy">
              Nine times out of ten a strange extrude is really an SVG problem: a stroke pretending to be a fill, an open
              contour, or live text. Here is what to fix — and a live checker that tells you exactly what it sees.
            </p>
            <div className="docs-hero__actions">
              <a href="#checker" className="btn btn--primary">
                <ListChecks size={15} aria-hidden="true" /> JUMP TO THE CHECKER
              </a>
              <Link to="/studio/new" className="btn btn--ghost">
                TRY IT IN THE STUDIO <ArrowRight size={14} aria-hidden="true" />
              </Link>
            </div>
          </div>
          <Sticker tone="mint" rotate={-4} className="docs-hero__sticker">
            3.5 MB MAX · STAYS LOCAL
          </Sticker>
        </header>

        <section id="checker" aria-label="Live SVG checker">
          <SvgChecker />
        </section>

        <div className="docs-two">
          <article className="docs-article">
            <span className="eyebrow">THE FIVE-MINUTE CHECKLIST</span>
            <h2 className="display display--md">Before you drop the file</h2>
            <ol className="checklist">
              {CHECKLIST.map((item, index) => (
                <li key={item.title}>
                  <span className="checklist__n">{String(index + 1).padStart(2, '0')}</span>
                  <div>
                    <h3>{item.title}</h3>
                    <p>{item.copy}</p>
                  </div>
                </li>
              ))}
            </ol>

            <span className="eyebrow">ELEMENT BY ELEMENT</span>
            <h2 className="display display--md">What the sanitizer does to your markup</h2>
            <div className="docs-table-wrap">
              <table className="docs-table">
                <thead>
                  <tr>
                    <th scope="col">Element</th>
                    <th scope="col">Verdict</th>
                    <th scope="col">What happens</th>
                  </tr>
                </thead>
                <tbody>
                  {ANATOMY.map((row) => (
                    <tr key={row.part}>
                      <td>
                        <code>{row.part}</code>
                      </td>
                      <td>
                        <Pill tone={row.verdict === 'Required' || row.verdict === 'Best' ? 'mint' : row.verdict === 'Stripped' ? 'cream' : 'yellow'}>
                          {row.verdict.toUpperCase()}
                        </Pill>
                      </td>
                      <td>{row.detail}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <span className="eyebrow">FIXING THINGS IN THE STUDIO</span>
            <h2 className="display display--md">When the file still needs a nudge</h2>
            <div className="docs-cols">
              <div>
                <h3>Close open contours</h3>
                <p>
                  In the studio, hit <strong>Diagnose</strong> in the header and turn on “Close open contours”. Filled
                  subpaths that lacked a <code>Z</code> get one appended before extrusion, which resolves pinched bevels
                  and flipped holes. It is on by default.
                </p>
              </div>
              <div>
                <h3>Simplify curves</h3>
                <p>
                  The same Diagnostics window has “Simplify curves”. It samples every curve at 5 segments no matter what
                  the Curve detail slider says — ideal for heavy traced logos that feel sticky while orbiting.
                </p>
              </div>
            </div>
            <div className="docs-end">
              <BookOpen size={20} aria-hidden="true" />
              <div>
                <strong>Want the full studio reference?</strong>
                <p>
                  Head back to <Link to="/docs" className="link-inline">Docs</Link> for lighting, camera, Style Bar, export
                  details, and the shortcuts table.
                </p>
              </div>
            </div>
          </article>

          <aside className="docs-aside">
            <OSWindow title="cheat-sheet.txt" titleMeta="TL;DR" tone="mint">
              <ul className="cheat-list">
                <li>
                  <Check size={14} aria-hidden="true" /> Fill shapes before exporting
                </li>
                <li>
                  <Check size={14} aria-hidden="true" /> Outline all type
                </li>
                <li>
                  <Check size={14} aria-hidden="true" /> Keep a viewBox
                </li>
                <li>
                  <Check size={14} aria-hidden="true" /> Close open fills with Z
                </li>
                <li>
                  <Check size={14} aria-hidden="true" /> Strip rasters &amp; hidden layers
                </li>
                <li>
                  <Check size={14} aria-hidden="true" /> Under 3.5 MB, ideally 500 nodes
                </li>
              </ul>
            </OSWindow>
            <OSWindow title="tool-picks.app" titleMeta="GOOD FIRST PROJECTS" tone="pink">
              <ul className="cheat-links">
                <li>
                  <Link to="/studio/new">
                    <strong>Logo mark</strong>
                    <span>Single filled path, big bevel, chrome look</span>
                    <ArrowRight size={14} aria-hidden="true" />
                  </Link>
                </li>
                <li>
                  <Link to="/studio/new">
                    <strong>Pixel wordmark</strong>
                    <span>Blocky letters, gummy material, spin loop</span>
                    <ArrowRight size={14} aria-hidden="true" />
                  </Link>
                </li>
                <li>
                  <Link to="/studio/new">
                    <strong>Sticker burst</strong>
                    <span>Hologram foil, shallow depth, 1:1 export</span>
                    <ArrowRight size={14} aria-hidden="true" />
                  </Link>
                </li>
              </ul>
            </OSWindow>
            <Link to="/docs" className="btn btn--ghost btn--sm btn--block">
              <ArrowLeft size={13} aria-hidden="true" /> BACK TO DOCS
            </Link>
          </aside>
        </div>
      </Container>
    </PageShell>
  );
}
