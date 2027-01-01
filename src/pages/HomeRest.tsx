import { Suspense, lazy, useState, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Box, Check, Cpu, Film, ShieldCheck, Sparkles, Upload } from 'lucide-react';
import { Container } from '../components/chrome/PageShell';
import { OSWindow } from '../components/ui/OSWindow';
import { Sticker } from '../components/ui/Sticker';
import { Segmented } from '../components/ui/Field';
import { Pill } from '../components/ui/Pill';
import { PixelIcon } from '../components/ui/PixelIcon';
import { PeahenMark } from '../components/brand/PeahenMark';
import { PresetCard } from '../components/showcase/PresetCard';
import { ShowcaseCardArt } from '../components/showcase/ShowcaseCardArt';
import { PosterArt } from '../components/showcase/PosterArt';
import { getPreset } from '../lib/presets';
import { getMaterial, swatchGradient } from '../lib/materials';
import { SHOWCASE_ITEMS } from '../lib/showcase';
import { cn } from '../lib/utils';
import { BOLT_SVG } from '../lib/sampleSvgs';
import { DEFAULT_CAMERA } from '../lib/studioTypes';
import type { NihcasScene } from '../lib/three/NihcasScene';
import { playSfx } from '../lib/soundFx';

const Svg3DViewportLazy = lazy(() => import('../components/three/Svg3DViewport').then((m) => ({ default: m.Svg3DViewport })));

function HeroStageSkeleton() {
  return (
    <div className="home-hero__viewport" style={{ minHeight: 300 }}>
      <div className="stage-skeleton" />
    </div>
  );
}

const QUICK_PLAY_V3D = [
  {
    n: '01',
    to: '/tools/3d-text',
    tone: 'pink' as const,
    title: 'Type Your Name in 3D',
    copy: 'Any word becomes puffed 3D typography. Pick a vibe, export a 4K PNG or 60fps MP4.',
  },
  {
    n: '02',
    to: '/tools/3d-cassette',
    tone: 'pink' as const,
    title: 'Spin a 3D Cassette',
    copy: 'Pick a translucent shell, write the tracklist, and watch the dual spools spin.',
  },
  {
    n: '03',
    to: '/tools/3d-can',
    tone: 'yellow' as const,
    title: 'Wrap a 3D Soda Can',
    copy: 'Brand, flavor, and tagline on a beveled aluminum can with condensation.',
  },
  {
    n: '04',
    to: '/tools/3d-qr',
    tone: 'mint' as const,
    title: 'Extrude a 3D QR Code',
    copy: 'Paste any URL and turn it into a scannable 3D QR sculpture.',
  },
];

const QUICK_PLAY_LABS = [
  {
    n: '01',
    to: '/tools/svg-to-3d',
    tone: 'mint' as const,
    title: 'SVG → 3D Studio',
    copy: 'Drop an SVG, extrude it, and export a game-ready GLB.',
  },
  {
    n: '02',
    to: '/tools/shader-lab',
    tone: 'pink' as const,
    title: 'Shader Gradient Lab',
    copy: 'Live WebGL2 fragment shaders: aurora, liquid chrome, plasma.',
  },
  {
    n: '03',
    to: '/tools/dither-lab',
    tone: 'lilac' as const,
    title: 'Dither & Halftone Lab',
    copy: 'Atkinson, Riso dots, scanline CRT on any image.',
  },
  {
    n: '04',
    to: '/tools/pixel-forge',
    tone: 'pink' as const,
    title: 'Pixel & Sticker Forge',
    copy: '16×16 pixel editor and die-cut vinyl sticker maker.',
  },
];

const STEPS = [
  {
    n: '01',
    file: 'drop.svg',
    tone: 'yellow' as const,
    title: 'Drop an SVG',
    copy: 'Logos, wordmarks, stickers, hand-drawn blobs. NIHCAS parses paths locally and shows you exactly what it sees — with fixes for open contours and stroke-only art.',
  },
  {
    n: '02',
    file: 'finish.pbr',
    tone: 'pink' as const,
    title: 'Pick a finish',
    copy: 'Twelve physically based materials and thirty-two curated looks. Tune roughness, clearcoat, iridescence, bevel, inflate, and the three-lamp softbox rig.',
  },
  {
    n: '03',
    file: 'export.zip',
    tone: 'lilac' as const,
    title: 'Export anything',
    copy: 'A game-ready GLB, a 4K transparent PNG, or a deterministic 60fps MP4 loop. Rendered on your GPU, saved on your device, uploaded nowhere.',
  },
];

const BENTO_EXPORTS = [
  { icon: Box, name: 'web.glb', note: 'Game-ready glTF binary. Optional dedupe, weld & quantize pass.', size: '~480 KB' },
  { icon: Film, name: 'hero_4k.png', note: '3840 × 3840, 16-bit-clean edges, transparent background.', size: '~2.4 MB' },
  { icon: Film, name: 'loop_60fps.mp4', note: '1080 × 1080, H.264, every frame seeked to an exact timestamp.', size: '~6.1 MB' },
];

const TICKER = [
  'SVG → 3D',
  'SHADER LAB',
  'DITHER',
  'MOCKUP STAGE',
  'KINETIC TYPE',
  'PIXEL FORGE',
  'TEXTURE LAB',
  'PALETTE LAB',
  'GLB',
  '4K PNG',
  '60FPS MP4',
  '32 PRESETS',
  '12 MATERIALS',
  'NO CLOUD',
  'NO AI SLOP',
  'JUST A PEAHEN',
];

interface HomeRestProps {
  activeLookId: string;
  applyLook: (id: string) => void;
  heroPlaying: boolean;
  setHeroPlaying: (v: boolean) => void;
  heroBackdrop: string;
  setHeroBackdrop: (v: string) => void;
  heroSceneRef: React.RefObject<NihcasScene | null>;
}

export function HomeRest({ activeLookId, applyLook, heroPlaying, setHeroPlaying, heroBackdrop, setHeroBackdrop, heroSceneRef }: HomeRestProps) {
  const navigate = useNavigate();
  const [quickTab, setQuickTab] = useState<'v3d' | 'labs'>('v3d');
  const [activeExport, setActiveExport] = useState<string | null>(null);
  const boltPreset = getPreset('acid-slime');
  const looks = [
    'bubblegum-chrome',
    'acid-slime',
    'poolsuite-sunset',
    'optical-glass',
    'brushed-gold',
    'matte-clay',
    'hologram-foil',
    'midnight-chrome',
  ].map((id) => getPreset(id));
  const featured = SHOWCASE_ITEMS.filter((item) => item.featured).slice(0, 3);

  const EXPORT_SPECS: Record<string, { size: string; detail: string }> = {
    glb: { size: '~42 KB Draco', detail: 'Game-ready glTF binary · quantized mesh · draco compression' },
    png: { size: '3840 × 3840 Alpha', detail: '4K transparent PNG · 16-bit-clean edges · local GPU render' },
    mp4: { size: '1080p 60fps H.264', detail: 'Deterministic loop · every frame seeked to an exact timestamp' },
  };

  const openSurpriseTool = () => {
    playSfx('chime');
    const all = [...QUICK_PLAY_V3D, ...QUICK_PLAY_LABS];
    const pick = all[Math.floor(Math.random() * all.length)];
    navigate(pick.to);
  };

  const openCommandPalette = () => {
    playSfx('click');
    window.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'k', metaKey: true, ctrlKey: true, bubbles: true, cancelable: true }),
    );
  };

  return (
    <>
      {/* ── Quick Play Bar ───────────────────────────────────── */}
      <section className="section section--flush-top">
        <Container>
          <div className="section-head">
            <div className="section-head__copy">
              <span className="eyebrow">TRY IN 3 SECONDS</span>
              <h2 className="section-head__title">No SVG? No problem.</h2>
              <p className="section-head__desc">
                Pick a starter, tweak it, and export — each one opens with a jaw-dropping 3D scene already rendered.
              </p>
            </div>
          </div>
          <div className="quickplay">
            <div className="suite-tabs">
              <Segmented
                options={[
                  { value: 'v3d', label: '3D VIRAL TOYS' },
                  { value: 'labs', label: 'DESIGN LABS' },
                ]}
                value={quickTab}
                onChange={setQuickTab}
                ariaLabel="Quick play tabs"
              />
            </div>
            {(quickTab === 'v3d' ? QUICK_PLAY_V3D : QUICK_PLAY_LABS).map((item) => (
              <Link key={item.to} to={item.to} className="quickplay__card">
                <div className="quickplay__art" aria-hidden="true">
                  <div className={cn('quickplay__glyph', `quickplay__glyph--${item.tone}`)} />
                </div>
                <div className="quickplay__body">
                  <span className="quickplay__n">{item.n}</span>
                  <h3 className="quickplay__title">{item.title}</h3>
                  <p className="quickplay__copy">{item.copy}</p>
                </div>
                <ArrowRight size={14} aria-hidden="true" />
              </Link>
            ))}
            <Link
              to="#"
              className="btn btn--primary btn--lg quickplay__random"
              onClick={(event) => {
                event.preventDefault();
                const all = [...QUICK_PLAY_V3D, ...QUICK_PLAY_LABS];
                const pick = all[Math.floor(Math.random() * all.length)];
                navigate(pick.to);
              }}
            >
              <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true" style={{ display: 'block', marginRight: '6px' }}>
                <rect x="2" y="2" width="20" height="20" rx="4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
                <circle cx="7" cy="7" r="1.2" fill="currentColor" />
                <circle cx="17" cy="17" r="1.2" fill="currentColor" />
                <circle cx="12" cy="12" r="1.2" fill="currentColor" />
              </svg>
              OPEN RANDOM TOOL
            </Link>
          </div>
        </Container>
      </section>

      {/* ── Ticker ───────────────────────────────────────────── */}
      <div className="ticker" aria-hidden="true">
        <div className="ticker__track">
          {[0, 1].map((group) => (
            <div className="ticker__group" key={group}>
              {TICKER.map((item) => (
                <span className="ticker__item" key={`${group}-${item}`}>
                  {item} <span className="ticker__star">✦</span>
                </span>
              ))}
            </div>
          ))}
        </div>
      </div>

      {/* ── Steps ────────────────────────────────────────────── */}
      <section className="section">
        <Container>
          <div className="section-head">
            <div className="section-head__copy">
              <span className="eyebrow">THREE STEPS · ABOUT NINETY SECONDS</span>
              <h2 className="section-head__title">From flat file to “whoa”</h2>
              <p className="section-head__desc">
                No scene graph to babysit, no material nodes to wire. Every control in the studio does one obvious thing
                and updates the stage instantly.
              </p>
            </div>
            <Link to="/studio" className="link-arrow">
              TRY IT NOW <ArrowRight size={14} aria-hidden="true" />
            </Link>
          </div>

          <div className="step-grid">
            {STEPS.map((step, index) => (
              <OSWindow key={step.n} title={step.file} titleMeta={`STEP ${step.n}`} tone={step.tone} tape={index === 1 ? 'tr' : false}>
                <div className={`step-art step-art--${index + 1}`} aria-hidden="true">
                  {index === 0 && (
                    <div className="step-drop" role="button" tabIndex={0} onClick={() => navigate('/studio/new')} onKeyDown={(e) => e.key === 'Enter' && navigate('/studio/new')}>
                      <div className="step-drop__icon">
                        <Upload size={22} />
                      </div>
                      <span className="pixel-type">DROP SVG HERE</span>
                      <div className="step-drop__sources">
                        <span>FIGMA</span>
                        <span>ILLUSTRATOR</span>
                        <span>INKSCAPE</span>
                      </div>
                    </div>
                  )}
                  {index === 1 && (
                    <div className="step-swatches">
                      {['bubblegum-chrome', 'acid-slime', 'poolsuite-blue', 'matte-clay', 'optical-glass'].map((id, i) => {
                        const preset = getPreset(id);
                        const material = getMaterial(id);
                        const active = activeLookId === id;
                        return (
                          <button
                            key={id}
                            type="button"
                            className={cn('step-swatch', `step-swatch--${i + 1}`, active && 'is-active')}
                            aria-label={`Apply ${preset.name} finish`}
                            title={preset.name}
                            onClick={() => applyLook(id)}
                            style={{
                              background: active
                                ? `radial-gradient(circle at 35% 30%, #ffffff 0 8%, ${material.swatch[1]} 42%, ${material.swatch[2]} 78%, #120a20 100%)`
                                : swatchGradient(material),
                            }}
                          />
                        );
                      })}
                    </div>
                  )}
                  {index === 2 && (
                    <div className="step-exports">
                      {['glb', 'png', 'mp4'].map((fmt) => {
                        const spec = EXPORT_SPECS[fmt];
                        const active = activeExport === fmt;
                        return (
                          <button
                            key={fmt}
                            type="button"
                            className={cn('step-export', `step-export--${fmt}`, active && 'is-active')}
                            aria-label={`Export as ${fmt.toUpperCase()}`}
                            onClick={() => setActiveExport(active ? null : fmt)}
                          >
                            {fmt.toUpperCase()}
                          </button>
                        );
                      })}
                      {activeExport && (
                        <div className="step-export-readout">
                          <span className="step-export-spec">{EXPORT_SPECS[activeExport].size}</span>
                          <span className="step-export-detail">{EXPORT_SPECS[activeExport].detail}</span>
                        </div>
                      )}
                    </div>
                  )}
                </div>
                <h3 className="step-card__title">{step.title}</h3>
                <p className="step-card__copy">{step.copy}</p>
              </OSWindow>
            ))}
          </div>
        </Container>
      </section>

      {/* ── Looks ────────────────────────────────────────────── */}
      <section className="section section--flush-top">
        <Container>
          <div className="section-head">
            <div className="section-head__copy">
              <span className="eyebrow">THE LOOKS</span>
              <h2 className="section-head__title">
                Finishes with <span className="hl-pink">feelings</span>
              </h2>
              <p className="section-head__desc">
                Thirty-two hand-mixed starting points, from wet bubblegum mirror to sun-baked terracotta. One click
                applies the material, light rig, bevel, depth, and loop.
              </p>
            </div>
            <Link to="/presets" className="link-arrow">
              ALL 32 LOOKS <ArrowRight size={14} aria-hidden="true" />
            </Link>
          </div>
          <div className="look-grid">
            {looks.map((preset) => (
              <PresetCard key={preset.id} preset={preset} />
            ))}
          </div>
        </Container>
      </section>

      {/* ── Bento features ───────────────────────────────────── */}
      <section className="section section--flush-top">
        <Container>
          <div className="section-head">
            <div className="section-head__copy">
              <span className="eyebrow">UNDER THE HOOD</span>
              <h2 className="section-head__title">A real renderer wearing a sticker pack</h2>
            </div>
            <Link to="/features" className="link-arrow">
              EVERY FEATURE <ArrowRight size={14} aria-hidden="true" />
            </Link>
          </div>

          <div className="bento">
            <div className="bento__cell bento__cell--wide">
              <OSWindow title="ai-style-bar.exe" titleMeta="DETERMINISTIC PARSER" tone="mint" tape="tr">
                <div className="ai-demo">
                  <div className="ai-demo__row">
                    <Sparkles size={16} aria-hidden="true" />
                    <div className="ai-demo__prompt">
                      “wet pink chrome, violet rim light, deep bevel, slow spin”
                      <span className="ai-demo__caret" aria-hidden="true" />
                    </div>
                    <span className="btn btn--primary btn--sm">APPLY</span>
                  </div>
                  <div className="ai-demo__parsed">
                    <span className="ai-demo__chip">material: bubblegum-chrome</span>
                    <span className="ai-demo__chip">rim: 1.5</span>
                    <span className="ai-demo__chip">bevel: 9</span>
                    <span className="ai-demo__chip">depth: 50</span>
                    <span className="ai-demo__chip">motion: spin</span>
                  </div>
                  <div className="ai-demo__grid">
                    {['“matte clay, warm afternoon light”', '“frosted sea glass, cool and calm”', '“acid lime gummy, big bevel”'].map(
                      (text) => (
                        <span key={text} className="ai-demo__suggest">
                          {text}
                        </span>
                      ),
                    )}
                  </div>
                </div>
                <div className="bento__copy">
                  <h3 className="bento__title">Type a vibe. Get a material.</h3>
                  <p>
                    The Style Bar reads plain English and emits a strict, clamped <code>StylePatch</code> — no cloud call.
                    When Chrome&rsquo;s built-in AI is available it can help; otherwise the deterministic parser does the
                    exact same job, every time.
                  </p>
                </div>
              </OSWindow>
            </div>

            <div className="bento__cell bento__cell--narrow">
              <OSWindow title="loop.mp4" titleMeta="60 FPS · 1080²" tone="yellow">
                <Suspense fallback={<HeroStageSkeleton />}>
                  <div className="bento-viewport">
                    <Svg3DViewportLazy
                      svg={BOLT_SVG}
                      materialId={boltPreset.materialId}
                      tuning={boltPreset.tuning}
                      lighting={boltPreset.lighting}
                      geometry={boltPreset.geometry}
                      motion={{ type: 'pendulum', duration: 4, playing: true }}
                      camera={{ ...DEFAULT_CAMERA, preset: 'front' }}
                      stage="obsidian"
                      interactive={false}
                      ariaLabel="A lime bolt swinging in a 4 second pendulum loop"
                    />
                    <span className="bento-viewport__tag">
                      <span className="pill pill--yellow">LIVE</span> 4.0s pendulum · 240 frames
                    </span>
                  </div>
                </Suspense>
                <div className="bento__copy">
                  <h3 className="bento__title">It moves at 60fps. So does the MP4.</h3>
                  <p>
                    Spin, bob, pendulum, or spin + bob. Every frame is seeked to an exact timestamp and encoded locally
                    with WebCodecs, so the export loops seamlessly and matches the preview.
                  </p>
                </div>
              </OSWindow>
            </div>

            <div className="bento__cell bento__cell--narrow">
              <OSWindow title="rig.os9" titleMeta="PMREM SOFTBOXES · AgX" tone="pink">
                <div className="rig-demo" aria-hidden="true">
                  <div className="rig-demo__stage">
                    <span className="rig-demo__model">
                      <PeahenMark size={92} accent="#ff9ecf" />
                    </span>
                    <span className="rig-demo__lamp rig-demo__lamp--key">KEY 1.5</span>
                    <span className="rig-demo__lamp rig-demo__lamp--fill">FILL 0.8</span>
                    <span className="rig-demo__lamp rig-demo__lamp--rim">RIM 1.2</span>
                  </div>
                </div>
                <div className="bento__copy">
                  <h3 className="bento__title">A photo studio in three sliders.</h3>
                  <p>
                    Emissive softboxes are baked into a PMREM environment map for honest reflections on every curved
                    bevel. Key, fill, and rim — plus warm, neutral, or cool lamps and AgX or Neutral tone mapping.
                  </p>
                </div>
              </OSWindow>
            </div>

            <div className="bento__cell bento__cell--wide">
              <OSWindow title="exports.folder" titleMeta="REAL FILES · ON YOUR DISK" tone="lilac">
                <div className="export-demo">
                  <PixelIcon kind="folder" size={64} />
                  <ul className="export-demo__list">
                    {BENTO_EXPORTS.map((item) => (
                      <li key={item.name}>
                        <span className="export-demo__icon">
                          <item.icon size={16} aria-hidden="true" />
                        </span>
                        <span className="export-demo__text">
                          <strong>{item.name}</strong>
                          <small>{item.note}</small>
                        </span>
                        <span className="export-demo__size">{item.size}</span>
                      </li>
                    ))}
                  </ul>
                </div>
                <div className="bento__copy">
                  <h3 className="bento__title">Real files, not screenshots.</h3>
                  <p>
                    GLB for Three.js, Blender, or <code>&lt;model-viewer&gt;</code>. 4K PNG with true alpha for decks and
                    stickers. MP4 for launches. Your first export is free; Pro removes the cap.
                  </p>
                </div>
              </OSWindow>
            </div>
          </div>
        </Container>
      </section>

      {/* ── Showcase strip ───────────────────────────────────── */}
      <section className="section section--flush-top">
        <Container>
          <div className="section-head">
            <div className="section-head__copy">
              <span className="eyebrow">FROM THE COMMUNITY</span>
              <h2 className="section-head__title">Made by people who should be asleep</h2>
            </div>
            <Link to="/showcase" className="link-arrow">
              ENTER THE SHOWCASE <ArrowRight size={14} aria-hidden="true" />
            </Link>
          </div>
          <div className="showcase-strip">
            {featured.map((item) => (
              <Link key={item.slug} to={`/showcase/${item.slug}`} className="showcase-card">
                <div className="showcase-card__art">
                  <ShowcaseCardArt item={item} />
                </div>
                <div className="showcase-card__meta">
                  <div>
                    <h3>{item.title}</h3>
                    <span>@{item.creator.handle}</span>
                  </div>
                  <span className="showcase-card__likes">♥ {item.likes.toLocaleString('en-US')}</span>
                </div>
              </Link>
            ))}
          </div>
        </Container>
      </section>

      {/* ── Pricing teaser ───────────────────────────────────── */}
      <section className="section section--flush-top">
        <Container>
          <OSWindow title="pricing.rtf" titleMeta="NO SUBSCRIPTION TRAPDOOR" tone="yellow" tape="tl" className="teaser">
            <div className="teaser__grid">
              <div className="teaser__copy">
                <span className="eyebrow">SIMPLE PRICING</span>
                <h2 className="display display--lg">Start free. Upgrade when the renders get serious.</h2>
                <p className="lead">
                  The studio is fully usable for free with one export on the house. Go Pro for unlimited exports and every
                  look, or grab the 7-Day Launch Pass for a launch-week sprint.
                </p>
                <div className="teaser__actions">
                  <Link to="/pricing" className="btn btn--primary">
                    SEE PRICING <ArrowRight size={15} aria-hidden="true" />
                  </Link>
                  <Link to="/compare" className="btn btn--ghost">
                    COMPARE
                  </Link>
                </div>
              </div>
              <ul className="teaser__list">
                <li>
                  <span className="teaser__plan">FREE</span>
                  <span>
                    <strong>$0</strong> — full studio, 1 export
                  </span>
                </li>
                <li>
                  <span className="teaser__plan teaser__plan--pro">PRO</span>
                  <span>
                    <strong>$9/mo</strong> — unlimited exports, all 32 looks
                  </span>
                </li>
                <li>
                  <span className="teaser__plan teaser__plan--pass">PASS</span>
                  <span>
                    <strong>$15 / 7 days</strong> — unlimited exports, every tool
                  </span>
                </li>
              </ul>
            </div>
          </OSWindow>
        </Container>
      </section>

      {/* ── Final CTA ────────────────────────────────────────── */}
      <section className="section section--flush-top">
        <Container>
          <div className="final-cta">
            <div className="final-cta__copy">
              <Sticker tone="ink" shape="pill" rotate={-2} className="final-cta__sticker">
                PEAHEN APPROVED
              </Sticker>
              <h2 className="display display--xl">
                Your flat logo called.
                <br />
                It wants <span className="hl-mint">depth.</span>
              </h2>
            </div>
            <div className="final-cta__actions">
              <Link to="/studio" className="btn btn--dark btn--lg">
                <Box size={17} aria-hidden="true" /> OPEN THE STUDIO <ArrowRight size={16} aria-hidden="true" />
              </Link>
              <span className="final-cta__note">
                <ShieldCheck size={14} aria-hidden="true" /> Runs on your machine · Nothing uploaded
              </span>
            </div>
            <span className="final-cta__corner" aria-hidden="true">
              <Cpu size={18} /> LOCAL GPU
            </span>
          </div>
        </Container>
      </section>
    </>
  );
}
