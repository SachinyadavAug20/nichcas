import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Box, Cpu, Film, Image, Palette as PaletteIcon, Sparkles, Wand, Type, Zap } from 'lucide-react';
import { PageShell, Container } from '../../components/chrome/PageShell';
import { OSWindow } from '../../components/ui/OSWindow';
import { Sticker } from '../../components/ui/Sticker';
import { Pill } from '../../components/ui/Pill';
import { Segmented } from '../../components/ui/Field';
import { usePageTitle } from '../../lib/hooks';
import { cn } from '../../lib/utils';

/* ─────────────────────────────────────────────────────────────
   /tools — suite index (14 live tools, two tabs)
   ───────────────────────────────────────────────────────────── */

const TOYBOX = [
  {
    to: '/tools/3d-text',
    n: '09',
    icon: Type,
    title: '3D Balloon Text',
    tag: 'LIVE',
    tone: 'pink' as const,
    copy: 'Type any word and puff it into real-time 3D typography. Mylar balloon, chrome, gummy, clay, or ice — export PNG, MP4, or .GLB.',
    spec: 'WebGL2 · deterministic',
  },
  {
    to: '/tools/holo-card',
    n: '10',
    icon: Image,
    title: '3D Holo Card',
    tag: 'LIVE',
    tone: 'yellow' as const,
    copy: 'Drop a photo, add a name and stats, and mint a thick iridescent foil trading card with a back stamp. Flip, spin, export.',
    spec: 'WebGL2 · holo shader',
  },
  {
    to: '/tools/doodle-3d',
    n: '11',
    icon: Zap,
    title: 'Doodle → 3D',
    tag: 'LIVE',
    tone: 'mint' as const,
    copy: 'Draw on the sketchpad and inflate your strokes into pillow-soft 3D forms. Balloon, clay, or chrome materials.',
    spec: 'WebGL2 · Chaikin inflate',
  },
  {
    to: '/tools/3d-coin',
    n: '12',
    icon: Box,
    title: '3D Spinning Coin',
    tag: 'LIVE',
    tone: 'yellow' as const,
    copy: 'Mint a reeded-edge medal with curved rim text and a photo emblem. 24K gold, silver, copper, or titanium. 360° turntable.',
    spec: 'WebGL2 · coin flip',
  },
  {
    to: '/tools/3d-disc',
    n: '13',
    icon: Film,
    title: '3D Vinyl & CD',
    tag: 'LIVE',
    tone: 'pink' as const,
    copy: 'Spin a grooved vinyl record or a Y2K iridescent CD jewel case. Add artist and track, pick a cover, export a reel.',
    spec: 'WebGL2 · spin loop',
  },
  {
    to: '/tools/3d-charm',
    n: '14',
    icon: PaletteIcon,
    title: '3D Puffy Keychain',
    tag: 'LIVE',
    tone: 'pink' as const,
    copy: 'Wrap an icon in a glossy acrylic charm with a white die-cut border and jump ring. Gentle pendulum swing. Transparent PNG export.',
    spec: 'WebGL2 · keychain',
  },
  {
    to: '/tools/svg-to-3d',
    n: '01',
    icon: Box,
    title: 'SVG → 3D Studio',
    tag: 'LIVE',
    tone: 'mint' as const,
    copy: 'Drop an SVG, extrude, bevel, and inflate it, finish with 12 PBR materials, and export GLB, 4K PNG, or 60fps MP4.',
    spec: 'WebGL2 · WebCodecs · on-device',
  },
];

const LABS = [
  {
    to: '/tools/shader-lab',
    n: '02',
    icon: Sparkles,
    title: 'Shader Gradient Lab',
    tag: 'LIVE',
    tone: 'pink' as const,
    copy: 'Live WebGL2 fragment shaders: mesh, aurora, liquid chrome, plasma, voronoi. Copy GLSL + CSS.',
    spec: 'WebGL2 · GLSL',
  },
  {
    to: '/tools/dither-lab',
    n: '03',
    icon: PaletteIcon,
    title: 'Dither & Halftone Lab',
    tag: 'LIVE',
    tone: 'lilac' as const,
    copy: 'Atkinson, Floyd-Steinberg, Bayer, Riso dots, scanline CRT, and ASCII filters on any image.',
    spec: 'Canvas2D · deterministic',
  },
  {
    to: '/tools/mockup-stage',
    n: '04',
    icon: Image,
    title: 'Shots & Mockup Stage',
    tag: 'LIVE',
    tone: 'yellow' as const,
    copy: 'Frame screenshots in OS 9 windows, browsers, phones, or 3D perspective tilts.',
    spec: 'Canvas2D · 4K PNG',
  },
  {
    to: '/tools/kinetic-type',
    n: '05',
    icon: Film,
    title: 'Kinetic Type & Motion Reel',
    tag: 'LIVE',
    tone: 'yellow' as const,
    copy: 'Typographic posters and loops: wave warp, cylinder spin, echo stack, brutalist marquee.',
    spec: 'Canvas2D · WebCodecs',
  },
  {
    to: '/tools/pixel-forge',
    n: '06',
    icon: Zap,
    title: 'Pixel & Sticker Forge',
    tag: 'LIVE',
    tone: 'pink' as const,
    copy: '16×16–32×32 pixel editor, image-to-pixel converter, and die-cut vinyl sticker maker.',
    spec: 'Canvas2D · SVG/PNG',
  },
  {
    to: '/tools/texture-lab',
    n: '07',
    icon: Wand,
    title: 'Seamless Texture & Grain Lab',
    tag: 'LIVE',
    tone: 'lilac' as const,
    copy: 'Procedural tileable textures: film grain, frosted glass, brushed metal, paper fiber.',
    spec: 'Canvas2D · seamless',
  },
  {
    to: '/tools/palette-lab',
    n: '08',
    icon: Sparkles,
    title: 'Brutalist Palette & Token Studio',
    tag: 'LIVE',
    tone: 'mint' as const,
    copy: 'OKLCH palette generator with WCAG contrast readout. Export CSS vars, Tailwind v4, JSON.',
    spec: 'OKLCH · WCAG AA/AAA',
  },
];

export function ToolsPage() {
  usePageTitle('Tools');
  const [tab, setTab] = useState<'toybox' | 'labs'>('toybox');

  const suite = tab === 'toybox' ? TOYBOX : LABS;
  const heading = tab === 'toybox' ? '3D Toybox & Viral Creators' : 'Design & Visual Labs';
  const subhead = tab === 'toybox'
    ? 'Zero-skill 3D creators. Type a word, drop a photo, scribble a doodle — and share it.'
    : 'Canvas2D, WebGL2, and OKLCH design labs for the pixel-obsessed.';

  return (
    <PageShell className="page--tools">
      <Container>
        <header className="subhero tools-hero">
          <div>
            <span className="eyebrow">THE WORKBENCH / 14 TOOLS</span>
            <h1 className="subhero__title">
              One workbench.
              <br />
              Fourteen ways to <span className="hl-yellow">make it pop</span>.
            </h1>
            <p className="subhero__copy">
              Every tool runs in the tab, on your GPU, saved on your device — zero uploads, no cloud render farm. One free
              export across the suite; Pro lifts the cap.
            </p>
            <div className="tools-hero__actions">
              <Link to="/tools/svg-to-3d" className="btn btn--primary btn--lg">
                <Box size={17} aria-hidden="true" /> OPEN SVG → 3D
              </Link>
              <Link to="/desktop" className="btn btn--ghost btn--lg">
                <Cpu size={16} aria-hidden="true" /> DESKTOP MODE
              </Link>
            </div>
          </div>
          <Sticker tone="mint" rotate={4} className="tools-hero__sticker">
            14 LIVE · 0 COMING SOON
          </Sticker>
        </header>

        <div className="suite-tabs">
          <Segmented
            options={[
              { value: 'toybox', label: '3D TOYBOX & VIRAL CREATORS' },
              { value: 'labs', label: 'DESIGN & VISUAL LABS' },
            ]}
            value={tab}
            onChange={setTab}
            ariaLabel="Tool suite tabs"
          />
        </div>

        <div className="suite-tabs__note mono">{subhead}</div>

        <div className="suite-grid">
          {suite.map((tool) => {
            const Icon = tool.icon;
            return (
              <article key={tool.to} className="suite-card">
                <Link to={tool.to} className="suite-card__link">
                  <div className="suite-card__top">
                    <span className={cn('suite-card__icon', `suite-card__icon--${tool.tone}`)} aria-hidden="true">
                      <Icon size={20} />
                    </span>
                    <span className="suite-card__n">{tool.n}</span>
                    <Pill tone={tool.tone}>{tool.tag}</Pill>
                  </div>
                  <h2 className="suite-card__title">{tool.title}</h2>
                  <p className="suite-card__copy">{tool.copy}</p>
                  <div className="suite-card__foot">
                    <span className="suite-card__spec mono">{tool.spec}</span>
                    <span className="suite-card__arrow">OPEN <ArrowRight size={13} aria-hidden="true" /></span>
                  </div>
                </Link>
              </article>
            );
          })}
        </div>

        <div className="tools-roadmap">
          <div>
            <span className="eyebrow">HOW THE WORKBENCH WORKS</span>
            <h2 className="section-head__title">Small tools, stubbornly local.</h2>
          </div>
          <ul className="tools-roadmap__list">
            <li>
              <Box size={15} aria-hidden="true" /> Every tool runs in the browser tab — your files stay on your machine.
            </li>
            <li>
              <Box size={15} aria-hidden="true" /> One free export across the whole suite; Pro removes the cap.
            </li>
            <li>
              <Box size={15} aria-hidden="true" /> Previews here are real, working tools — not screenshots.
            </li>
          </ul>
        </div>
      </Container>
    </PageShell>
  );
}
