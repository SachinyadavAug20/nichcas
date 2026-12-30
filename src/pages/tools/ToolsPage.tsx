import { useEffect, useMemo, useRef, useState, type CSSProperties, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  ArrowUpRight,
  Box,
  Check,
  Clock,
  Film,
  Monitor,
  Palette,
  Sparkles,
  Waves,
} from 'lucide-react';
import { PageShell, Container } from '../../components/chrome/PageShell';
import { OSWindow } from '../../components/ui/OSWindow';
import { Sticker } from '../../components/ui/Sticker';
import { Pill } from '../../components/ui/Pill';
import { Svg3DViewport } from '../../components/three/Svg3DViewport';
import { usePageTitle } from '../../lib/hooks';
import { toast } from '../../store/useToast';
import { BOLT_SVG, PEAHEN_SVG } from '../../lib/sampleSvgs';
import { getPreset } from '../../lib/presets';
import { DEFAULT_CAMERA } from '../../lib/studioTypes';
import { cn } from '../../lib/utils';
import type { MotionSettings } from '../../lib/studioTypes';

/* ─────────────────────────────────────────────────────────────
   Shared waitlist form (demo, local only)
   ───────────────────────────────────────────────────────────── */

function WaitlistForm({ tool, accent = 'yellow' }: { tool: string; accent?: 'yellow' | 'pink' | 'lilac' | 'mint' }) {
  const key = `nihcas.waitlist.${tool}`;
  const [email, setEmail] = useState('');
  const [joined, setJoined] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    try {
      setJoined(Boolean(localStorage.getItem(key)));
    } catch {
      setJoined(false);
    }
  }, [key]);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const value = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
      setError('That email does not look finished. Try you@studio.com.');
      return;
    }
    setError(null);
    try {
      localStorage.setItem(key, value);
    } catch {
      // ignore storage errors — this is a demo list
    }
    setJoined(true);
    toast(`You're on the demo list for ${tool}. No email will actually be sent.`, 'success');
  };

  if (joined) {
    return (
      <div className="note-box note-box--mint waitlist-joined" role="status">
        <Check size={16} aria-hidden="true" />
        <span>
          <strong>You’re on the list.</strong> This is a local demo waitlist stored in your browser — we’ll keep the light on.
        </span>
      </div>
    );
  }

  return (
    <form className="waitlist" onSubmit={submit} noValidate>
      <label className="sr-only" htmlFor={`waitlist-${tool}`}>
        Email for the {tool} waitlist
      </label>
      <input
        id={`waitlist-${tool}`}
        type="email"
        className={cn('input waitlist__input', error && 'input--error')}
        placeholder="you@studio.com"
        autoComplete="email"
        value={email}
        aria-invalid={Boolean(error)}
        onChange={(event) => {
          setEmail(event.target.value);
          setError(null);
        }}
      />
      <button type="submit" className={cn('btn', `btn--${accent}`)}>
        NOTIFY ME <ArrowRight size={14} aria-hidden="true" />
      </button>
      <p className={cn('waitlist__msg', error && 'is-error')} role={error ? 'alert' : undefined}>
        {error ?? 'Demo waitlist · stored on this device only · no spam ever'}
      </p>
    </form>
  );
}

/* ─────────────────────────────────────────────────────────────
   /tools — suite index
   ───────────────────────────────────────────────────────────── */

const SUITE = [
  {
    to: '/studio',
    n: '01',
    icon: Box,
    title: 'SVG → 3D',
    tag: 'LIVE',
    tone: 'mint' as const,
    copy: 'The flagship. Drop an SVG, extrude, bevel, and inflate it, finish it with 12 PBR materials, light it with a softbox rig, and export GLB, 4K PNG, or a 60fps MP4 loop.',
    cta: 'OPEN THE STUDIO',
    spec: 'WebGL2 · WebCodecs · on-device',
  },
  {
    to: '/tools/shader-lab',
    n: '02',
    icon: Sparkles,
    title: 'Shader Lab',
    tag: 'IN THE LAB',
    tone: 'pink' as const,
    copy: 'Animated procedural finishes that bake onto your 3D object. Swirl liquid chrome, push iridescent noise, and preview gradients that move without a single texture file.',
    cta: 'PEEK AT THE LAB',
    spec: 'Roadmap · v1.1',
  },
  {
    to: '/tools/motion-reel',
    n: '03',
    icon: Film,
    title: 'Motion Reel',
    tag: 'IN THE LAB',
    tone: 'yellow' as const,
    copy: 'Stitch several loops into one seamless reel. Change camera angles between beats, add holds, and export a ready-to-post square or vertical cut.',
    cta: 'SEE THE TIMELINE',
    spec: 'Roadmap · v1.2',
  },
  {
    to: '/tools/grain-halftone',
    n: '04',
    icon: Palette,
    title: 'Grain & Halftone',
    tag: 'IN THE LAB',
    tone: 'lilac' as const,
    copy: 'Print-shop texture for clean renders. Add risograph grain, halftone dots, and paper tones as a post pass — non-destructive and toggled per export.',
    cta: 'PLAY WITH TEXTURE',
    spec: 'Roadmap · v1.3',
  },
];

export function ToolsPage() {
  usePageTitle('Tools');
  return (
    <PageShell className="page--tools">
      <Container>
        <header className="subhero tools-hero">
          <div>
            <span className="eyebrow">THE SUITE / 04 TOOLS</span>
            <h1 className="subhero__title">
              One workbench.
              <br />
              Four ways to <span className="hl-yellow">make it pop</span>.
            </h1>
            <p className="subhero__copy">
              The studio is live today. Three more tools are on the bench, each built on the same local-first engine — no
              uploads, no queues, no cloud render farms.
            </p>
            <div className="tools-hero__actions">
              <Link to="/studio/new" className="btn btn--primary btn--lg">
                <Box size={17} aria-hidden="true" /> START IN THE STUDIO
              </Link>
              <Link to="/desktop" className="btn btn--ghost btn--lg">
                <Monitor size={16} aria-hidden="true" /> TRY THE DESKTOP <ArrowUpRight size={14} aria-hidden="true" />
              </Link>
            </div>
          </div>
          <Sticker tone="mint" rotate={4} className="tools-hero__sticker">
            1 LIVE · 3 BREWING
          </Sticker>
        </header>

        <div className="suite-grid">
          {SUITE.map((tool) => {
            const live = tool.tag === 'LIVE';
            return (
              <article key={tool.to} className={cn('suite-card', `suite-card--${tool.tone}`, live && 'is-live')}>
                <div className="suite-card__top">
                  <span className="suite-card__icon" aria-hidden="true">
                    <tool.icon size={22} />
                  </span>
                  <span className="suite-card__n">{tool.n}</span>
                  <Pill tone={live ? 'mint' : tool.tone}>{tool.tag}</Pill>
                </div>
                <h2 className="suite-card__title">{tool.title}</h2>
                <p className="suite-card__copy">{tool.copy}</p>
                <div className="suite-card__foot">
                  <span className="suite-card__spec mono">{tool.spec}</span>
                  <Link to={tool.to} className={cn('btn btn--sm', live ? 'btn--primary' : 'btn--ghost')}>
                    {tool.cta} <ArrowRight size={14} aria-hidden="true" />
                  </Link>
                </div>
              </article>
            );
          })}
        </div>

        <div className="tools-roadmap">
          <div>
            <span className="eyebrow">HOW SHIPPING WORKS HERE</span>
            <h2 className="section-head__title">Small tools, stubbornly local.</h2>
          </div>
          <ul className="tools-roadmap__list">
            <li>
              <Check size={15} aria-hidden="true" /> Every tool runs in the browser tab — your files stay on your machine.
            </li>
            <li>
              <Check size={15} aria-hidden="true" /> Pro covers every new tool as it ships — or try the 7-Day Launch Pass for a sprint.
            </li>
            <li>
              <Check size={15} aria-hidden="true" /> Previews on this site are real, working demos — not screenshots.
            </li>
          </ul>
        </div>
      </Container>
    </PageShell>
  );
}

/* ─────────────────────────────────────────────────────────────
   /tools/shader-lab
   ───────────────────────────────────────────────────────────── */

const SHADERS = [
  { id: 'liquid', name: 'Liquid Chrome', tone: 'pink', vars: { '--orb-a': '#ff7eb6', '--orb-b': '#7b4dff', '--orb-c': '#2d1750', '--orb-d': '#ffe500' } },
  { id: 'acid', name: 'Acid Pool', tone: 'mint', vars: { '--orb-a': '#7bf1a8', '--orb-b': '#1f8f55', '--orb-c': '#0e1a2b', '--orb-d': '#d9fbe5' } },
  { id: 'dusk', name: 'Dusk Foil', tone: 'lilac', vars: { '--orb-a': '#ffb46b', '--orb-b': '#ff7eb6', '--orb-c': '#3a2a8c', '--orb-d': '#fff3b0' } },
  { id: 'pool', name: 'Poolside', tone: 'yellow', vars: { '--orb-a': '#5ec8ff', '--orb-b': '#1461d9', '--orb-c': '#0d2b5c', '--orb-d': '#fff2a8' } },
] as const;

export function ShaderLabPage() {
  usePageTitle('Shader Lab');
  const [shaderId, setShaderId] = useState<(typeof SHADERS)[number]['id']>('liquid');
  const [speed, setSpeed] = useState(6);
  const [warp, setWarp] = useState(55);
  const shader = SHADERS.find((item) => item.id === shaderId) ?? SHADERS[0];
  const style = {
    ...shader.vars,
    '--orb-speed': `${speed}s`,
    '--orb-warp': `${warp}%`,
  } as unknown as CSSProperties;

  return (
    <PageShell className="page--tool">
      <Container>
        <nav className="crumb" aria-label="Breadcrumb">
          <Link to="/tools">Tools</Link> <span aria-hidden="true">/</span> <span>Shader Lab</span>
        </nav>
        <header className="subhero tool-hero">
          <div>
            <span className="eyebrow">TOOL 02 · PREVIEW</span>
            <h1 className="subhero__title">
              Finishes that <span className="hl-pink">move</span>
              <br />
              before you press play.
            </h1>
            <p className="subhero__copy">
              Shader Lab turns procedural gradients into animated PBR finishes. Preview the motion below — the real lab
              bakes these into the studio’s material slots.
            </p>
            <div className="tool-hero__meta">
              <Pill tone="pink">IN THE LAB</Pill>
              <Pill tone="cream">TARGET · v1.1</Pill>
              <Pill tone="lilac">NO TEXTURE FILES</Pill>
            </div>
          </div>
        </header>

        <div className="tool-playground">
          <OSWindow title="shader-lab.preview" titleMeta="PROCEDURAL · LIVE CSS" tone="pink" className="tool-stage" noPadding>
            <div className="shader-stage" style={style}>
              <div className="shader-orb" aria-hidden="true">
                <span className="shader-orb__blob shader-orb__blob--a" />
                <span className="shader-orb__blob shader-orb__blob--b" />
                <span className="shader-orb__blob shader-orb__blob--c" />
                <span className="shader-orb__shine" />
              </div>
              <span className="shader-stage__tag mono">{shader.name.toUpperCase()} · {speed.toFixed(1)}s LOOP</span>
            </div>
          </OSWindow>

          <OSWindow title="controls.app" titleMeta="DEMO KNOBS" tone="mint" className="tool-controls">
            <div className="panel-section">
              <h3 className="panel-section__title">
                <span>FINISH</span>
                <small>4 PROCEDURAL PRESETS</small>
              </h3>
              <div className="chip-row" role="group" aria-label="Shader presets">
                {SHADERS.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    className={cn('chip', shaderId === item.id && 'is-active')}
                    aria-pressed={shaderId === item.id}
                    onClick={() => setShaderId(item.id)}
                  >
                    {item.name}
                  </button>
                ))}
              </div>
            </div>
            <div className="panel-section">
              <h3 className="panel-section__title">
                <span>MOTION</span>
                <small>DEMO ONLY</small>
              </h3>
              <div className="field">
                <div className="range-field__head">
                  <label className="range-field__label" htmlFor="shader-speed">
                    Loop speed
                  </label>
                  <output className="range-field__value" htmlFor="shader-speed">
                    {speed.toFixed(1)}s
                  </output>
                </div>
                <input
                  id="shader-speed"
                  type="range"
                  className="range range--pink"
                  min={2}
                  max={12}
                  step={0.5}
                  value={speed}
                  style={{ '--range-pct': `${((speed - 2) / 10) * 100}%` } as CSSProperties}
                  onChange={(event) => setSpeed(Number(event.target.value))}
                />
              </div>
              <div className="field">
                <div className="range-field__head">
                  <label className="range-field__label" htmlFor="shader-warp">
                    Warp amount
                  </label>
                  <output className="range-field__value" htmlFor="shader-warp">
                    {warp}%
                  </output>
                </div>
                <input
                  id="shader-warp"
                  type="range"
                  className="range range--lilac"
                  min={10}
                  max={100}
                  step={5}
                  value={warp}
                  style={{ '--range-pct': `${((warp - 10) / 90) * 100}%` } as CSSProperties}
                  onChange={(event) => setWarp(Number(event.target.value))}
                />
              </div>
            </div>
            <div className="panel-section">
              <h3 className="panel-section__title">
                <span>WAITLIST</span>
                <small>DEMO</small>
              </h3>
              <WaitlistForm tool="Shader Lab" accent="pink" />
            </div>
          </OSWindow>
        </div>

        <div className="tool-features">
          {[
            { icon: Waves, title: 'Procedural, not painted', copy: 'Each finish is a tiny function of position and time. No image maps to download, no seams to hide.' },
            { icon: Sparkles, title: 'Bakes into existing materials', copy: 'A shader overrides color and emissive while keeping the studio’s metalness, roughness, and clearcoat controls.' },
            { icon: Box, title: 'Exports with your object', copy: 'Static or looping finishes come along into GLB, PNG, and MP4 with the same deterministic frames.' },
          ].map((item) => (
            <div key={item.title} className="tool-feature">
              <span className="tool-feature__icon" aria-hidden="true">
                <item.icon size={18} />
              </span>
              <h3>{item.title}</h3>
              <p>{item.copy}</p>
            </div>
          ))}
        </div>
      </Container>
    </PageShell>
  );
}

/* ─────────────────────────────────────────────────────────────
   /tools/motion-reel
   ───────────────────────────────────────────────────────────── */

const REEL_BEATS = [
  { label: 'HERO SPIN', seconds: 3, preset: 'bubblegum-chrome', motion: 'spin' as const },
  { label: 'ACID BOB', seconds: 2, preset: 'acid-slime', motion: 'bob' as const },
  { label: 'GOLD SWING', seconds: 3, preset: 'brushed-gold', motion: 'pendulum' as const },
];

export function MotionReelPage() {
  usePageTitle('Motion Reel');
  const [beat, setBeat] = useState(0);
  const active = REEL_BEATS[beat];
  const preset = getPreset(active.preset);
  const motion: MotionSettings = useMemo(
    () => ({ type: active.motion, duration: active.seconds, playing: true }),
    [active],
  );
  const total = REEL_BEATS.reduce((sum, item) => sum + item.seconds, 0);

  return (
    <PageShell className="page--tool">
      <Container>
        <nav className="crumb" aria-label="Breadcrumb">
          <Link to="/tools">Tools</Link> <span aria-hidden="true">/</span> <span>Motion Reel</span>
        </nav>
        <header className="subhero tool-hero">
          <div>
            <span className="eyebrow">TOOL 03 · PREVIEW</span>
            <h1 className="subhero__title">
              Several loops.
              <br />
              One <span className="hl-mint">seamless reel</span>.
            </h1>
            <p className="subhero__copy">
              Motion Reel strings multiple looks together with matching timing. Tap a beat below to preview it live — the
              timeline math already works in the current studio loop engine.
            </p>
            <div className="tool-hero__meta">
              <Pill tone="yellow">IN THE LAB</Pill>
              <Pill tone="cream">TARGET · v1.2</Pill>
              <Pill tone="mint">1080 × 1080 · 60FPS</Pill>
            </div>
          </div>
        </header>

        <div className="tool-playground">
          <OSWindow title="reel.preview" titleMeta={`BEAT ${beat + 1} OF ${REEL_BEATS.length} · ${total}S TOTAL`} tone="yellow" noPadding className="tool-stage">
            <div className="reel-stage">
              <Svg3DViewport
                svg={BOLT_SVG}
                geometry={preset.geometry}
                materialId={preset.materialId}
                tuning={preset.tuning}
                lighting={preset.lighting}
                motion={motion}
                camera={{ ...DEFAULT_CAMERA, preset: 'hero' }}
                stage="violet"
                className="reel-viewport"
                ariaLabel={`${active.label} motion preview`}
              />
              <div className="reel-stage__hud">
                <span className="stage-chip">{active.label}</span>
                <span className="stage-chip">{active.seconds}S · {(active.seconds * 60).toLocaleString('en-US')} FRAMES</span>
              </div>
            </div>
          </OSWindow>

          <OSWindow title="timeline.app" titleMeta="3 BEATS · LOOPING" tone="lilac" className="tool-controls">
            <div className="panel-section">
              <h3 className="panel-section__title">
                <span>BEATS</span>
                <small>TAP TO PREVIEW</small>
              </h3>
              <div className="reel-beats" role="group" aria-label="Reel beats">
                {REEL_BEATS.map((item, index) => (
                  <button
                    key={item.label}
                    type="button"
                    className={cn('reel-beat', beat === index && 'is-active')}
                    aria-pressed={beat === index}
                    onClick={() => setBeat(index)}
                  >
                    <span className="reel-beat__n">0{index + 1}</span>
                    <span className="reel-beat__text">
                      <strong>{item.label}</strong>
                      <small>
                        {getPreset(item.preset).name} · {item.seconds}s
                      </small>
                    </span>
                    <span className="reel-beat__dur">{item.seconds}.0s</span>
                  </button>
                ))}
              </div>
              <div className="reel-track" aria-hidden="true">
                {REEL_BEATS.map((item, index) => (
                  <span
                    key={item.label}
                    className={cn('reel-track__seg', beat === index && 'is-active')}
                    style={{ flexGrow: item.seconds }}
                  />
                ))}
              </div>
              <p className="panel-note">Each beat exports as its own clip today. Reel stitching lands in v1.2.</p>
            </div>
            <div className="panel-section">
              <h3 className="panel-section__title">
                <span>WAITLIST</span>
                <small>DEMO</small>
              </h3>
              <WaitlistForm tool="Motion Reel" accent="yellow" />
            </div>
          </OSWindow>
        </div>

        <div className="tool-features">
          {[
            { icon: Film, title: 'Beat-accurate timing', copy: 'Every loop is a pure function of time, so beats start and end on the exact frame you asked for.' },
            { icon: Clock, title: 'Holds and cuts', copy: 'Drop in a 1.5s hold, swap camera angles between beats, or repeat a beat to fill a longer cut.' },
            { icon: Sparkles, title: 'One render, many crops', copy: 'Square, vertical, and landscape safe frames come from the same pass with guide-aware framing.' },
          ].map((item) => (
            <div key={item.title} className="tool-feature">
              <span className="tool-feature__icon" aria-hidden="true">
                <item.icon size={18} />
              </span>
              <h3>{item.title}</h3>
              <p>{item.copy}</p>
            </div>
          ))}
        </div>
      </Container>
    </PageShell>
  );
}

/* ─────────────────────────────────────────────────────────────
   /tools/grain-halftone
   ───────────────────────────────────────────────────────────── */

const PAPER_TONES = [
  { id: 'cream', name: 'Newsprint', color: '#f4ecd8', ink: '#1b1530' },
  { id: 'lilac', name: 'Lilac Stock', color: '#e6dcfa', ink: '#1a0d2e' },
  { id: 'mint', name: 'Mint Bond', color: '#d9fbe5', ink: '#0d2b1b' },
  { id: 'pink', name: 'Bubblegum', color: '#ffd6e9', ink: '#3a0f24' },
] as const;

export function GrainHalftonePage() {
  usePageTitle('Grain & Halftone');
  const [grain, setGrain] = useState(32);
  const [dot, setDot] = useState(9);
  const [ink, setInk] = useState<'dots' | 'scan' | 'both'>('dots');
  const [paperId, setPaperId] = useState<(typeof PAPER_TONES)[number]['id']>('cream');
  const paper = PAPER_TONES.find((item) => item.id === paperId) ?? PAPER_TONES[0];
  const style = {
    '--grain-opacity': (grain / 100).toFixed(2),
    '--dot-size': `${dot}px`,
    '--paper-color': paper.color,
    '--ink-color': paper.ink,
  } as CSSProperties;
  const tid = useRef(0);

  return (
    <PageShell className="page--tool">
      <Container>
        <nav className="crumb" aria-label="Breadcrumb">
          <Link to="/tools">Tools</Link> <span aria-hidden="true">/</span> <span>Grain &amp; Halftone</span>
        </nav>
        <header className="subhero tool-hero">
          <div>
            <span className="eyebrow">TOOL 04 · PREVIEW</span>
            <h1 className="subhero__title">
              A little <span className="hl-pink">print grit</span>
              <br />
              for clean renders.
            </h1>
            <p className="subhero__copy">
              Grain &amp; Halftone adds risograph texture as a post pass. Move the knobs below — this preview runs on the
              peahen SVG already in your studio.
            </p>
            <div className="tool-hero__meta">
              <Pill tone="lilac">IN THE LAB</Pill>
              <Pill tone="cream">TARGET · v1.3</Pill>
              <Pill tone="pink">NON-DESTRUCTIVE</Pill>
            </div>
          </div>
        </header>

        <div className="tool-playground">
          <OSWindow title="texture.preview" titleMeta="LIVE POST PASS" tone="lilac" className="tool-stage" noPadding>
            <div className={cn('texture-stage', `texture-stage--${ink}`)} style={style}>
              <div className="texture-stage__art" aria-hidden="true">
                <img src={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(PEAHEN_SVG)}`} alt="" />
              </div>
              <span className="texture-stage__grain" aria-hidden="true" />
              <span className="texture-stage__dots" aria-hidden="true" />
              <span className="texture-stage__label mono">
                {paper.name.toUpperCase()} · GRAIN {grain}% · {dot}PX DOTS
              </span>
            </div>
          </OSWindow>

          <OSWindow title="texture-knobs.app" titleMeta="DEMO CONTROLS" tone="pink" className="tool-controls">
            <div className="panel-section">
              <h3 className="panel-section__title">
                <span>PAPER STOCK</span>
                <small>4 TONES</small>
              </h3>
              <div className="chip-row" role="group" aria-label="Paper tone">
                {PAPER_TONES.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    className={cn('chip', paperId === item.id && 'is-active')}
                    aria-pressed={paperId === item.id}
                    onClick={() => setPaperId(item.id)}
                  >
                    <span className="paper-swatch" style={{ background: item.color }} aria-hidden="true" />
                    {item.name}
                  </button>
                ))}
              </div>
            </div>
            <div className="panel-section">
              <h3 className="panel-section__title">
                <span>TEXTURE</span>
                <small>NON-DESTRUCTIVE</small>
              </h3>
              <div className="field">
                <div className="range-field__head">
                  <label className="range-field__label" htmlFor="grain-amount">
                    Film grain
                  </label>
                  <output className="range-field__value" htmlFor="grain-amount">
                    {grain}%
                  </output>
                </div>
                <input
                  id="grain-amount"
                  type="range"
                  className="range range--pink"
                  min={0}
                  max={80}
                  step={2}
                  value={grain}
                  style={{ '--range-pct': `${(grain / 80) * 100}%` } as CSSProperties}
                  onChange={(event) => setGrain(Number(event.target.value))}
                />
              </div>
              <div className="field">
                <div className="range-field__head">
                  <label className="range-field__label" htmlFor="dot-size">
                    Halftone pitch
                  </label>
                  <output className="range-field__value" htmlFor="dot-size">
                    {dot}px
                  </output>
                </div>
                <input
                  id="dot-size"
                  type="range"
                  className="range range--lilac"
                  min={5}
                  max={18}
                  step={1}
                  value={dot}
                  style={{ '--range-pct': `${((dot - 5) / 13) * 100}%` } as CSSProperties}
                  onChange={(event) => setDot(Number(event.target.value))}
                />
              </div>
              <div className="field">
                <span className="field__label">Overlay</span>
                <div className="seg seg--block" role="group" aria-label="Texture overlay style">
                  {(
                    [
                      { id: 'dots', label: 'HALFTONE' },
                      { id: 'scan', label: 'GRAIN' },
                      { id: 'both', label: 'BOTH' },
                    ] as const
                  ).map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      className={cn('seg__btn', ink === item.id && 'is-active')}
                      aria-pressed={ink === item.id}
                      onClick={() => setInk(item.id)}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
            <div className="panel-section">
              <h3 className="panel-section__title">
                <span>WAITLIST</span>
                <small>DEMO</small>
              </h3>
              <WaitlistForm tool="Grain & Halftone" accent="lilac" />
            </div>
          </OSWindow>
        </div>

        <div className="tool-features">
          {[
            { icon: Palette, title: 'Risograph color pairs', copy: 'Paper stock and ink are two knobs. Swap either one without re-rendering the 3D object.' },
            { icon: Sparkles, title: 'Toggled per export', copy: 'Keep the clean render for a deck and a grainy one for social — same project, two checkboxes.' },
            { icon: Box, title: 'Stationary, not noisy', copy: 'Grain is seeded per frame so your loop stays smooth instead of flickering like a bad TV.' },
          ].map((item) => (
            <div key={item.title} className="tool-feature">
              <span className="tool-feature__icon" aria-hidden="true">
                <item.icon size={18} />
              </span>
              <h3>{item.title}</h3>
              <p>{item.copy}</p>
            </div>
          ))}
        </div>
      </Container>
    </PageShell>
  );
}
