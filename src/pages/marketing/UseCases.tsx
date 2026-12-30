import { Link } from 'react-router-dom';
import { ArrowRight, Check, Sparkles } from 'lucide-react';
import { PageShell, Container } from '../../components/chrome/PageShell';
import { OSWindow } from '../../components/ui/OSWindow';
import { Sticker } from '../../components/ui/Sticker';
import { Svg3DViewport } from '../../components/three/Svg3DViewport';
import { usePageTitle } from '../../lib/hooks';
import { getPreset } from '../../lib/presets';
import { BOLT_SVG, PEAHEN_SVG, STARBURST_SVG } from '../../lib/sampleSvgs';
import { DEFAULT_CAMERA } from '../../lib/studioTypes';
import { cn } from '../../lib/utils';

type UseCaseSlug = 'brand-designers' | 'web-developers' | 'motion-reels';

interface UseCaseStep {
  n: string;
  title: string;
  copy: string;
}

interface UseCaseContent {
  slug: UseCaseSlug;
  nav: string;
  eyebrow: string;
  title: string;
  highlight: string;
  lead: string;
  presetId: string;
  svg: string;
  svgName: string;
  windowNote: string;
  stageTheme: 'violet' | 'obsidian' | 'ink';
  primaryCta: { label: string; to: string };
  primaryIcon: 'box' | 'code' | 'motion';
  steps: UseCaseStep[];
  deliverables: string[];
  quote: { text: string; author: string; role: string };
  code?: string;
  proof: string[];
}

const CONTENT: Record<UseCaseSlug, UseCaseContent> = {
  'brand-designers': {
    slug: 'brand-designers',
    nav: 'Brand designers',
    eyebrow: 'FOR BRAND & IDENTITY DESIGNERS',
    title: 'Logos that get to have a little',
    highlight: 'presence.',
    lead: 'Your identity work lives in decks, guidelines, and launch moments. Give the mark a physical finish — without opening a 3D suite or booking a render farm.',
    presetId: 'chrome',
    svg: PEAHEN_SVG,
    svgName: 'peahen-mark.svg',
    windowNote: 'studio chrome · hero angle',
    stageTheme: 'violet',
    primaryCta: { label: 'OPEN THE BRAND STARTER', to: '/studio?preset=chrome' },
    primaryIcon: 'box',
    steps: [
      {
        n: '01',
        title: 'Drop in the outlined mark',
        copy: 'Export the SVG from Figma or Illustrator with text converted to outlines. NIHCAS checks for open contours, stroke-only shapes, and heavy nodes before anything hits the GPU.',
      },
      {
        n: '02',
        title: 'Choose a house finish',
        copy: 'Start from Studio Chrome, Bubblegum Chrome, or Brushed Gold. Nudge the bevel, clearcoat, and rim light until it matches the brand’s temperature — not a trend.',
      },
      {
        n: '03',
        title: 'Ship the static and the loop',
        copy: 'A 4K transparent PNG drops straight into decks and guidelines. A five-second MP4 loop carries the same finish onto launch pages and social avatars.',
      },
    ],
    deliverables: ['4K transparent PNG', 'Pitch-deck hero renders', 'Brand guideline motion tile', 'Avatar & app-icon crops', 'Seamless MP4 loop'],
    quote: {
      text: 'I stopped opening Blender to make one hero image. The whole identity exploration now happens in the browser, between client calls.',
      author: 'Mira Okafor',
      role: 'Brand designer · Peahen, But Make It Chrome',
    },
    proof: ['Deterministic renders — the same look every time you open the link', 'Look links share the exact material, lighting, and geometry settings', 'All 32 looks are free to preview before you export'],
  },
  'web-developers': {
    slug: 'web-developers',
    nav: 'Web developers',
    eyebrow: 'FOR WEB & CREATIVE DEVELOPERS',
    title: 'Hero objects, not hero',
    highlight: 'images.',
    lead: 'Ship a real GLB with clean normals and a predictable footprint. No art pipeline, no asset server, no waiting on someone else to press export.',
    presetId: 'liquid-mercury',
    svg: STARBURST_SVG,
    svgName: 'starburst.svg',
    windowNote: 'liquid-mercury · iso angle',
    stageTheme: 'obsidian',
    primaryCta: { label: 'START A WEB EXPORT', to: '/studio?preset=liquid-mercury' },
    primaryIcon: 'code',
    steps: [
      {
        n: '01',
        title: 'Bring the vector you already have',
        copy: 'An icon from your design system, a logo exported from code, or a hand-written path. The SVG stays local — the studio parses it in the tab.',
      },
      {
        n: '02',
        title: 'Dial the geometry for the web',
        copy: 'Keep depth modest, bevels smooth, and curve segments honest. Turn on “Compress GLB” to weld, dedupe, prune, and quantize attributes before download.',
      },
      {
        n: '03',
        title: 'Drop the file into your app',
        copy: 'The GLB uses glTF 2.0 PBR metallic-roughness materials, so it works with three.js, model-viewer, Babylon, and React Three Fiber without custom shaders. Pair it with a 4K PNG poster.',
      },
    ],
    deliverables: ['Optimized .glb (glTF 2.0)', '4K transparent PNG poster', 'Shareable look URL', 'Tagged export log on device'],
    quote: {
      text: 'The GLB imported on the first try with clean creased normals. I spent the saved afternoon on the actual interaction instead of cleaning geometry.',
      author: 'Kito Studio',
      role: 'Motion & identity · Acid Bloom',
    },
    code: `<model-viewer
  src="/models/nihcas-mark.glb"
  poster="/models/nihcas-mark.png"
  camera-controls
  auto-rotate
  shadow-intensity="1"
  exposure="1.1"
  alt="NIHCAS mark"
></model-viewer>`,
    proof: ['No server round-trip: GLB is assembled in the browser with GLTFExporter', 'Optional glTF-Transform pass keeps models lean for landing pages', 'Every project and export record lives in IndexedDB on your machine'],
  },
  'motion-reels': {
    slug: 'motion-reels',
    nav: 'Motion & social',
    eyebrow: 'FOR MOTION & SOCIAL TEAMS',
    title: 'Loops that stop the',
    highlight: 'thumb.',
    lead: 'Design a six-second object loop that actually loops. Pick a motion, set the duration, and export a 60fps MP4 with every frame seeked to an exact timestamp.',
    presetId: 'gummy-berry',
    svg: BOLT_SVG,
    svgName: 'bolt.svg',
    windowNote: 'gummy-berry · pendulum 4s',
    stageTheme: 'ink',
    primaryCta: { label: 'OPEN THE MOTION PANEL', to: '/studio?panel=motion' },
    primaryIcon: 'motion',
    steps: [
      {
        n: '01',
        title: 'Pick a motion with a clean seam',
        copy: 'Spin, bob, pendulum, or spin + bob. Every loop is a pure function of time, so the last frame flows back into the first without a jump cut.',
      },
      {
        n: '02',
        title: 'Choose the length and framing',
        copy: 'Set a loop between 2 and 10 seconds. Use the 1:1, 9:16, or 16:9 guides to frame for feed, story, or landscape placements before you export.',
      },
      {
        n: '03',
        title: 'Export 1080 × 1080 at 60fps',
        copy: 'WebCodecs renders each frame offline, seeked to an exact timestamp, then muxes H.264 into an MP4 with Mediabunny. Deterministic preview in, deterministic export out.',
      },
    ],
    deliverables: ['60fps H.264 MP4 loop', '1080 × 1080 square master', '4K PNG key frame', 'Matched framing guides (1:1 · 9:16 · 16:9)'],
    quote: {
      text: 'A four-second bounce sold the whole launch. The loop restarts without a visible seam, and it rendered while I wrote the caption.',
      author: 'Lottie Motion',
      role: 'Motion designer · Slime Time Loop',
    },
    proof: ['Frame-accurate seek: the MP4 matches the preview frame for frame', 'Loop duration from 2s to 10s at 60 frames per second', 'Prefer stills? Export the same look as 4K PNG or GLB in one click'],
  },
};

const ORDER: UseCaseSlug[] = ['brand-designers', 'web-developers', 'motion-reels'];

interface UseCasePageProps {
  slug: UseCaseSlug;
}

export function UseCasePage({ slug }: UseCasePageProps) {
  const content = CONTENT[slug];
  usePageTitle(content.eyebrow.replace('FOR ', 'For ').toLowerCase());
  const preset = getPreset(content.presetId);
  const others = ORDER.filter((item) => item !== slug);

  return (
    <PageShell>
      <section className="usecase-hero">
        <Container>
          <div className="usecase-hero__grid">
            <div className="usecase-hero__copy">
              <div className="usecase-hero__sticker">
                <Sticker tone="mint" rotate={-2}>
                  {content.eyebrow}
                </Sticker>
              </div>
              <h1 className="display usecase-hero__title">
                {content.title} <span className="hl-yellow">{content.highlight}</span>
              </h1>
              <p className="lead">{content.lead}</p>
              <div className="usecase-hero__ctas">
                <Link to={content.primaryCta.to} className="btn btn--primary btn--lg">
                  {content.primaryCta.label} <ArrowRight size={16} aria-hidden="true" />
                </Link>
                <Link to="/presets" className="btn btn--ghost btn--lg">
                  BROWSE LOOKS
                </Link>
              </div>
              <ul className="usecase-hero__proof">
                {content.proof.map((line) => (
                  <li key={line}>
                    <Check size={14} strokeWidth={3} aria-hidden="true" /> {line}
                  </li>
                ))}
              </ul>
            </div>
            <div className="usecase-hero__stage">
              <OSWindow
                title={`studio.app — ${content.svgName}`}
                titleMeta={content.windowNote}
                tone={slug === 'web-developers' ? 'yellow' : slug === 'motion-reels' ? 'pink' : 'mint'}
                tape="tr"
                noPadding
                bodyClassName="usecase-window__body"
                footer={
                  <>
                    <span>● LIVE · {preset.name.toUpperCase()}</span>
                    <span>DRAG TO ORBIT</span>
                  </>
                }
              >
                <Svg3DViewport
                  className="usecase-window__viewport"
                  svg={content.svg}
                  materialId={preset.materialId}
                  tuning={preset.tuning}
                  lighting={preset.lighting}
                  geometry={preset.geometry}
                  motion={{ type: preset.motion?.type ?? 'spin', duration: preset.motion?.duration ?? 7, playing: true }}
                  camera={{ ...DEFAULT_CAMERA, preset: slug === 'web-developers' ? 'iso' : 'hero' }}
                  stage={content.stageTheme}
                  ariaLabel={`${content.nav} example rendered in ${preset.name}`}
                />
              </OSWindow>
              <Sticker className="usecase-hero__float" tone="yellow" shape="burst" rotate={8}>
                {slug === 'brand-designers' ? 'PITCH-DECK READY' : slug === 'web-developers' ? 'GLTF 2.0' : '60 FPS'}
              </Sticker>
            </div>
          </div>
        </Container>
      </section>

      <section className="section section--tight">
        <Container>
          <div className="usecase-steps">
            {content.steps.map((step) => (
              <article key={step.n} className="usecase-step">
                <span className="usecase-step__n">{step.n}</span>
                <h2>{step.title}</h2>
                <p>{step.copy}</p>
              </article>
            ))}
          </div>
        </Container>
      </section>

      <section className="section section--tight">
        <Container>
          <div className="usecase-detail">
            <div className="usecase-detail__col">
              <span className="eyebrow">WHAT YOU WALK AWAY WITH</span>
              <h2 className="display display--md">Deliverables</h2>
              <div className="usecase-deliverables">
                {content.deliverables.map((item) => (
                  <span key={item} className="deliverable">
                    <Sparkles size={13} aria-hidden="true" /> {item}
                  </span>
                ))}
              </div>
              <figure className="quote-block">
                <blockquote>“{content.quote.text}”</blockquote>
                <figcaption>
                  <strong>{content.quote.author}</strong>
                  <span>{content.quote.role}</span>
                </figcaption>
              </figure>
            </div>
            <div className="usecase-detail__col">
              {content.code ? (
                <OSWindow title="embed.html" titleMeta="ANY STATIC HOST" tone="lilac" controls={false} bodyClassName="code-window__body">
                  <pre className="code-window">
                    <code>{content.code}</code>
                  </pre>
                </OSWindow>
              ) : (
                <OSWindow title="finish-card.pdf" titleMeta={preset.name.toUpperCase()} tone="lilac" controls={false}>
                  <div className="finish-card">
                    <div className="finish-card__swatch" style={{ background: `radial-gradient(circle at 32% 28%, #fff 0 5%, ${preset.seed % 2 ? '#ffc1de' : '#ffe0b0'} 22%, ${preset.seed % 2 ? '#ff8fc4 55%, #7a3cff' : '#ffb03a 55%, #7a3cff'} 100%)` }} />
                    <div>
                      <h3>{preset.name}</h3>
                      <p>{preset.description}</p>
                      <dl className="finish-card__specs">
                        <div>
                          <dt>EXTRUDE</dt>
                          <dd>{preset.geometry.depth}</dd>
                        </div>
                        <div>
                          <dt>BEVEL</dt>
                          <dd>{preset.geometry.bevel}</dd>
                        </div>
                        <div>
                          <dt>KEY</dt>
                          <dd>{preset.lighting.key}</dd>
                        </div>
                        <div>
                          <dt>RIM</dt>
                          <dd>{preset.lighting.rim}</dd>
                        </div>
                      </dl>
                    </div>
                  </div>
                </OSWindow>
              )}
            </div>
          </div>
        </Container>
      </section>

      <section className="section section--tight">
        <Container>
          <div className="cta-band">
            <div>
              <span className="eyebrow eyebrow--light">MADE FOR {content.nav.toUpperCase()}</span>
              <h2 className="cta-band__title">
                {slug === 'motion-reels' ? 'Make the next loop in about six minutes.' : slug === 'web-developers' ? 'Export the GLB. Paste the tag. Ship it.' : 'Give the next mark a finish it deserves.'}
              </h2>
            </div>
            <div className="cta-band__actions">
              <Link to={content.primaryCta.to} className="btn btn--primary btn--lg">
                {content.primaryCta.label} <ArrowRight size={16} aria-hidden="true" />
              </Link>
            </div>
          </div>
          <div className="usecase-others">
            <span className="mono">ALSO FOR:</span>
            {others.map((item) => (
              <Link key={item} to={`/use-cases/${item}`} className={cn('chip')}>
                {CONTENT[item].nav} <ArrowRight size={12} aria-hidden="true" />
              </Link>
            ))}
          </div>
        </Container>
      </section>
    </PageShell>
  );
}
