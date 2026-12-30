import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Aperture,
  ArrowRight,
  Box,
  Camera,
  Database,
  Film,
  Keyboard,
  Layers,
  Lightbulb,
  Package,
  Palette,
  SlidersHorizontal,
  Smartphone,
  Sparkles,
} from 'lucide-react';
import { PageShell, Container } from '../../components/chrome/PageShell';
import { OSWindow } from '../../components/ui/OSWindow';
import { Sticker } from '../../components/ui/Sticker';
import { Svg3DViewport } from '../../components/three/Svg3DViewport';
import { usePageTitle } from '../../lib/hooks';
import { getPreset } from '../../lib/presets';
import { PEAHEN_SVG } from '../../lib/sampleSvgs';
import { DEFAULT_CAMERA } from '../../lib/studioTypes';
import { cn } from '../../lib/utils';

const DEMO_LOOKS = ['chrome', 'bubblegum-chrome', 'acid-slime', 'obsidian-noir', 'optical-glass', 'matte-clay'];

const FEATURES = [
  {
    icon: Layers,
    tone: 'mint',
    title: 'Extrude, bevel, inflate',
    copy: 'SVG fill paths become closed shapes, holes stay holes, and open strokes are outlined into ribbons. Push depth, bevel, and inflate separately, then re-crease edges at 60° for crisp highlights.',
    tag: 'GEOMETRY',
  },
  {
    icon: Palette,
    tone: 'pink',
    title: '12 PBR materials',
    copy: 'Chrome, liquid mercury, brushed gold, obsidian, matte clay, acid slime, hologram foil, optical glass, poolsuite blue, terracotta, OP-1 aluminium, and gummy berry.',
    tag: 'FINISH',
  },
  {
    icon: Lightbulb,
    tone: 'yellow',
    title: 'PMREM softbox rig',
    copy: 'Key, fill, and rim lamps exist as real emissive panels baked into an environment map — so reflections wrap around bevels instead of faking a gradient.',
    tag: 'LIGHTING',
  },
  {
    icon: Aperture,
    tone: 'lilac',
    title: 'AgX & Neutral tone mapping',
    copy: 'Two filmic curves keep hot chrome highlights from clipping to white. Warm, neutral, and cool lamp temperatures move the whole mood in one click.',
    tag: 'COLOR',
  },
  {
    icon: Camera,
    tone: 'mint',
    title: 'Camera with manners',
    copy: 'Hero, front, top, and isometric presets, a 24–85mm lens slider, perspective or orthographic projection, and 16:9 / 1:1 / 9:16 framing guides.',
    tag: 'CAMERA',
  },
  {
    icon: Film,
    tone: 'yellow',
    title: 'Loop machine',
    copy: 'Spin, bob, pendulum, or spin + bob your object. Every loop is a pure function of time, so exports are deterministic and restart without a seam.',
    tag: 'MOTION',
  },
  {
    icon: Sparkles,
    tone: 'pink',
    title: 'AI Style Bar',
    copy: 'Describe a finish in plain English. A strict StylePatch is parsed, clamped, and applied — with Chrome’s built-in AI when present and a deterministic parser always.',
    tag: 'STYLE',
  },
  {
    icon: Package,
    tone: 'lilac',
    title: 'Three honest exports',
    copy: 'GLB with optional weld, dedupe, prune, and quantize. A 3840px transparent PNG. A 1080 × 1080 60fps MP4 encoded locally with WebCodecs.',
    tag: 'EXPORT',
  },
  {
    icon: SlidersHorizontal,
    tone: 'mint',
    title: 'Diagnostics & repair',
    copy: 'Before anything renders, the SVG is sanitized and measured: open contours, stroke-only shapes, live text, heavy nodes, and missing viewBox all get called out.',
    tag: 'IMPORT',
  },
  {
    icon: Database,
    tone: 'yellow',
    title: 'Local-first library',
    copy: 'Projects, saved presets, and your export log live in IndexedDB on this device. Share a look with a base64url link instead of an account.',
    tag: 'STORAGE',
  },
  {
    icon: Keyboard,
    tone: 'pink',
    title: 'Keyboard-first studio',
    copy: 'Cmd/Ctrl + E exports, Cmd/Ctrl + S saves, 1–6 switch panels, Space plays the loop, R resets the camera, and ? opens the shortcut sheet.',
    tag: 'SPEED',
  },
  {
    icon: Smartphone,
    tone: 'lilac',
    title: 'Works on your phone',
    copy: 'Below 768px the studio becomes a touch stage with a bottom panel tray. Pause the loop when the battery matters; the interface gets out of the way.',
    tag: 'RESPONSIVE',
  },
];

const SPECS = [
  ['RENDERER', 'Three.js r188 · WebGL 2 · ACES-free AgX / Neutral'],
  ['EXTRUSION', 'ExtrudeGeometry + toCreasedNormals (60°)'],
  ['ENVIRONMENT', 'Custom emissive softbox scene → PMREMGenerator'],
  ['GLB', 'GLTFExporter → glTF-Transform dedupe / prune / weld / quantize'],
  ['PNG', '3840 × 3840 · alpha preserved · 1:1 pixels'],
  ['MP4', 'Mediabunny · CanvasSource · H.264 · 60 fps · 1080²'],
  ['STYLE PATCH', 'Clamped JSON object · materialId, tuning, lighting, geometry, motion'],
  ['DATA', 'IndexedDB nihcas_local · exports, projects, presets, submissions'],
];

function toneClass(tone: string): string {
  return `feature-card__icon feature-card__icon--${tone}`;
}

export function FeaturesPage() {
  usePageTitle('Features');
  const [presetId, setPresetId] = useState('chrome');
  const [wireframe, setWireframe] = useState(false);
  const [stats, setStats] = useState<{ triangles: number; layers: number } | null>(null);
  const preset = getPreset(presetId);

  return (
    <PageShell>
      <section className="subhero">
        <Container>
          <div className="subhero__stickers">
            <Sticker tone="yellow" rotate={-2}>
              THE WHOLE TOOLKIT
            </Sticker>
            <Sticker tone="lilac" shape="tag" rotate={2}>
              v1.0 · EVERYTHING BELOW IS LIVE
            </Sticker>
          </div>
          <div className="subhero__split">
            <div>
              <h1 className="display subhero__title">
                Everything the flat version was <span className="hl-pink">missing.</span>
              </h1>
            </div>
            <p className="lead subhero__lead">
              NIHCAS is a focused 3D studio, not a kitchen sink. Every control below changes the object in front of you,
              every export is generated on your machine, and nothing is sent anywhere to make it happen.
            </p>
          </div>
        </Container>
      </section>

      <section className="section section--tight section--flush-top">
        <Container>
          <OSWindow
            title="feature-demo.app"
            titleMeta="TRY IT RIGHT HERE"
            tone="mint"
            tape="tl"
            noPadding
            bodyClassName="feature-demo__body"
            footer={
              <>
                <span>● WEBGL 2 · DRAG TO ORBIT · SCROLL TO ZOOM</span>
                <span>
                  {stats ? `${stats.triangles.toLocaleString('en-US')} TRIANGLES · ${stats.layers} LAYERS` : 'MEASURING MESH…'}
                </span>
              </>
            }
          >
            <div className="feature-demo__toolbar">
              <div className="chip-row">
                {DEMO_LOOKS.map((id) => (
                  <button
                    key={id}
                    type="button"
                    className={cn('chip', presetId === id && 'is-active')}
                    aria-pressed={presetId === id}
                    onClick={() => setPresetId(id)}
                  >
                    {getPreset(id).name}
                  </button>
                ))}
              </div>
              <button
                type="button"
                className={cn('chip chip--mint', wireframe && 'is-active')}
                aria-pressed={wireframe}
                onClick={() => setWireframe((value) => !value)}
              >
                WIREFRAME
              </button>
            </div>
            <Svg3DViewport
              className="feature-demo__viewport"
              svg={PEAHEN_SVG}
              materialId={preset.materialId}
              tuning={preset.tuning}
              lighting={preset.lighting}
              geometry={preset.geometry}
              wireframe={wireframe}
              motion={{ type: 'spin', duration: 14, playing: true }}
              camera={{ ...DEFAULT_CAMERA, preset: 'hero' }}
              onStats={(next) => setStats({ triangles: next.triangles, layers: next.layers.length })}
              ariaLabel={`Live feature demo: the NIHCAS peahen in ${preset.name}`}
            >
              <div className="feature-demo__hud">
                <span className="feature-demo__hud-name">{preset.name}</span>
                <span className="feature-demo__hud-meta">
                  roughness {preset.tuning.roughness.toFixed(2)} · metalness {preset.tuning.metalness.toFixed(2)} · key {preset.lighting.key}
                </span>
              </div>
            </Svg3DViewport>
          </OSWindow>
          <p className="feature-demo__caption">
            ↑ This is the actual studio renderer, not a video. Click a look, flip the wireframe, then{' '}
            <Link to="/studio?preset=chrome">open it in the full studio</Link>.
          </p>
        </Container>
      </section>

      <section className="section section--tight">
        <Container>
          <div className="section-head">
            <div className="section-head__copy">
              <span className="eyebrow">TWELVE THINGS THAT MATTER</span>
              <h2 className="section-head__title">Small studio. Deep bench.</h2>
            </div>
            <Link to="/docs" className="link-arrow">
              READ THE DOCS <ArrowRight size={14} aria-hidden="true" />
            </Link>
          </div>
          <div className="feature-grid">
            {FEATURES.map((feature) => (
              <article key={feature.title} className="feature-card">
                <div className="feature-card__head">
                  <span className={toneClass(feature.tone)}>
                    <feature.icon size={19} aria-hidden="true" />
                  </span>
                  <span className="feature-card__tag">{feature.tag}</span>
                </div>
                <h3 className="feature-card__title">{feature.title}</h3>
                <p className="feature-card__copy">{feature.copy}</p>
              </article>
            ))}
          </div>
        </Container>
      </section>

      <section className="section section--tight">
        <Container>
          <OSWindow title="spec-sheet.txt" titleMeta="FOR THE CURIOUS" tone="yellow" tape="tr">
            <dl className="spec-list">
              {SPECS.map(([key, value]) => (
                <div key={key} className="spec-list__row">
                  <dt>{key}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
            </dl>
          </OSWindow>
        </Container>
      </section>

      <section className="section section--tight">
        <Container>
          <div className="cta-band">
            <div>
              <span className="eyebrow eyebrow--light">SEE IT WITH YOUR OWN SVG</span>
              <h2 className="cta-band__title">The demo is nice. Your logo is better.</h2>
              <p className="cta-band__desc">Drop a file into the studio — no account, no watermark, one free export on the house.</p>
            </div>
            <div className="cta-band__actions">
              <Link to="/studio" className="btn btn--primary btn--lg">
                <Box size={17} aria-hidden="true" /> OPEN THE STUDIO
              </Link>
            </div>
          </div>
        </Container>
      </section>
    </PageShell>
  );
}
