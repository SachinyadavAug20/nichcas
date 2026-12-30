import { useRef, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ClipboardCopy, Download, Info, Palette, Shapes } from 'lucide-react';
import { PageShell, Container } from '../../components/chrome/PageShell';
import { OSWindow } from '../../components/ui/OSWindow';
import { Pill } from '../../components/ui/Pill';
import { Sticker } from '../../components/ui/Sticker';
import { PeahenMark } from '../../components/brand/PeahenMark';
import { PixelPeahen } from '../../components/brand/PixelPeahen';
import { usePageTitle } from '../../lib/hooks';
import { toast } from '../../store/useToast';
import { cn, copyText, downloadBlob } from '../../lib/utils';

const PALETTE = [
  { name: 'Mint Bar', token: '--mint-bar', hex: '#7BF1A8', note: 'Window headers, the live dot, success states.' },
  { name: 'Canvas Lilac', token: '--canvas-lilac', hex: '#E6DCFA', note: 'The dot-grid desktop and page backdrop.' },
  { name: 'Bubblegum', token: '--accent-bubblegum', hex: '#FF7EB6', note: 'Sticker accents, pink windows, highlights.' },
  { name: 'CTA Yellow', token: '--cta-yellow', hex: '#FFE500', note: 'Primary actions and attention stickers.' },
  { name: 'Window Cream', token: '--window-cream', hex: '#F9F8F4', note: 'Content surfaces and window bodies.' },
  { name: 'Stage Violet', token: '--stage-violet', hex: '#1A0D2E', note: 'The 3D stage and dark sections.' },
  { name: 'Ink Black', token: '--ink-black', hex: '#000000', note: '2px borders, 4px hard shadows, body copy.' },
  { name: 'Lilac Deep', token: '--lilac-deep', hex: '#7B4DFF', note: 'Secondary accents and focus rings.' },
];

const TYPE = [
  { role: 'Display', family: 'Archivo Black', className: 'type-spec display display--md', sample: 'LOUD HEADLINES' },
  { role: 'Interface', family: 'Space Grotesk', className: 'type-spec type-spec--ui', sample: 'Clear buttons, labels, and body copy' },
  { role: 'Mono', family: 'IBM Plex Mono', className: 'type-spec type-spec--mono', sample: '$ nihcas --export glb --4k --60fps' },
  { role: 'Pixel', family: 'Silkscreen', className: 'type-spec type-spec--pixel', sample: 'v1.0 · OS 9 MINT & LILAC' },
];

const RULES = [
  { ok: true, text: 'Give the pixel peahen at least 16px of breathing room and never redraw it with curves.' },
  { ok: true, text: 'Pair the mark with the wordmark “NIHCAS” set in Archivo Black, all caps, tight tracking.' },
  { ok: true, text: 'Keep the 2px black border and hard offset shadow together — they are one unit.' },
  { ok: false, text: 'Don’t place the peahen on a low-contrast lilac or bubblegum background without a cream chip behind it.' },
  { ok: false, text: 'Don’t stretch, rotate the wordmark, add glows, or soften the hard shadow into a blur.' },
  { ok: false, text: 'Don’t use the mark to imply endorsement of a modified product called NIHCAS.' },
];

const STICKERS: Array<{ label: string; tone: 'yellow' | 'mint' | 'pink' | 'lilac' | 'cream'; shape: 'pill' | 'burst' | 'tag' }> = [
  { label: 'SHIP IT LOCAL', tone: 'yellow', shape: 'pill' },
  { label: '60FPS OR NOTHING', tone: 'mint', shape: 'pill' },
  { label: 'NEW!', tone: 'pink', shape: 'burst' },
  { label: 'STAYS ON DEVICE', tone: 'lilac', shape: 'tag' },
  { label: 'MINT & LILAC 4EVER', tone: 'cream', shape: 'pill' },
];

const RESOLVE: Record<string, string> = {
  'var(--mint-bar)': '#7BF1A8',
  'var(--cta-yellow)': '#FFE500',
  'var(--accent-bubblegum)': '#FF7EB6',
  'var(--window-cream)': '#F9F8F4',
  'var(--stage-violet)': '#1A0D2E',
  'var(--ink-black)': '#000000',
};

function standaloneSvg(node: Element | null, fallbackColor = '#000000'): string {
  if (!node) return '';
  const html = node.outerHTML
    .replace(/var\(--[a-z-]+\)/g, (match) => RESOLVE[match] ?? fallbackColor)
    .replace(/currentColor/g, fallbackColor);
  const withNs = html.includes('xmlns=') ? html : html.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"');
  return `<?xml version="1.0" encoding="UTF-8"?>\n${withNs}\n`;
}

function BrandAsset({
  title,
  meta,
  fileName,
  onDownload,
  children,
}: {
  title: string;
  meta: string;
  fileName: string;
  onDownload: () => void;
  children: ReactNode;
}) {
  return (
    <OSWindow title={fileName} titleMeta={meta} tone="cream" className="brand-asset">
      <div className="brand-asset__preview">{children}</div>
      <div className="brand-asset__foot">
        <div>
          <strong>{title}</strong>
          <small>{fileName}</small>
        </div>
        <button type="button" className="btn btn--ghost btn--sm" onClick={onDownload}>
          <Download size={13} aria-hidden="true" /> SVG
        </button>
      </div>
    </OSWindow>
  );
}

export function BrandPage() {
  usePageTitle('Brand & press kit');
  const markRef = useRef<HTMLDivElement>(null);

  const copyHex = async (hex: string, name: string) => {
    const ok = await copyText(hex);
    toast(ok ? `${name} ${hex} copied.` : 'Clipboard blocked — select the hex and copy it manually.', ok ? 'success' : 'error');
  };

  const downloadPixel = async () => {
    try {
      const response = await fetch('/favicon.svg');
      if (!response.ok) throw new Error('missing');
      const text = await response.text();
      downloadBlob(new Blob([text], { type: 'image/svg+xml' }), 'nihcas-peahen-pixel.svg');
      toast('Pixel peahen downloaded.', 'success');
    } catch {
      toast('Could not load the favicon. Try the monoline mark instead.', 'error');
    }
  };

  const downloadMonoline = () => {
    const node = markRef.current?.querySelector('svg') ?? null;
    const source = standaloneSvg(node);
    if (!source) {
      toast('The mark is not ready yet.', 'error');
      return;
    }
    downloadBlob(new Blob([source], { type: 'image/svg+xml' }), 'nihcas-peahen-monoline.svg');
    toast('Monoline peahen downloaded.', 'success');
  };

  const copyToken = async (token: string) => {
    const ok = await copyText(`var(${token})`);
    toast(ok ? `var(${token}) copied.` : 'Clipboard blocked.', ok ? 'success' : 'error');
  };

  return (
    <PageShell className="page--brand">
      <Container>
        <header className="subhero brand-hero">
          <div>
            <span className="eyebrow">PRESS KIT / BRAND &amp; STICKERS</span>
            <h1 className="subhero__title">
              A peahen, a pinstripe,
              <br />
              and a very <span className="hl-mint">hard shadow</span>.
            </h1>
            <p className="subhero__copy">
              Everything you need to write about, link to, or sticker NIHCAS. Grab the marks, sample the palette, and follow
              the few rules that keep the OS 9 mint-and-lilac look recognizable.
            </p>
            <div className="brand-hero__actions">
              <a href="#assets" className="btn btn--primary">
                <Download size={15} aria-hidden="true" /> GET THE ASSETS
              </a>
              <a href="#palette" className="btn btn--ghost">
                <Palette size={15} aria-hidden="true" /> THE PALETTE
              </a>
            </div>
          </div>
          <div className="brand-hero__sticker-stack" aria-hidden="true">
            <Sticker tone="yellow" rotate={-7} className="brand-hero__sticker brand-hero__sticker--a">
              MINT &amp; LILAC
            </Sticker>
            <Sticker tone="pink" shape="burst" rotate={8} className="brand-hero__sticker brand-hero__sticker--b">
              OS 9
            </Sticker>
            <Sticker tone="mint" rotate={-3} className="brand-hero__sticker brand-hero__sticker--c">
              60 FPS
            </Sticker>
          </div>
        </header>

        <section id="assets" className="section section--tight" aria-labelledby="brand-assets-title">
          <div className="section-head">
            <div>
              <span className="eyebrow">01 / THE MARKS</span>
              <h2 id="brand-assets-title" className="section-head__title">
                Two peahens, one job each
              </h2>
            </div>
            <p className="section-head__copy">
              The 16×16 1-bit peahen is the favicon and menu-bar mark. The monoline geometric peahen is for stickers,
              avatars, and larger applications. Never swap or blend them.
            </p>
          </div>

          <div className="brand-assets-grid">
            <BrandAsset
              title="Pixel peahen (framed favicon)"
              meta="16 × 16 · 1-BIT"
              fileName="nihcas-peahen-pixel.svg"
              onDownload={() => void downloadPixel()}
            >
              <span className="brand-asset__chip brand-asset__chip--pixel">
                <PixelPeahen size={96} framed title="Pixel peahen mark" />
              </span>
              <span className="brand-asset__chip brand-asset__chip--small">
                <PixelPeahen size={16} framed />
                <PixelPeahen size={24} framed />
                <PixelPeahen size={32} framed />
              </span>
            </BrandAsset>

            <BrandAsset
              title="Monoline peahen"
              meta="64 × 64 VIEWBOX · 3PX STROKE"
              fileName="nihcas-peahen-monoline.svg"
              onDownload={downloadMonoline}
            >
              <div ref={markRef} className="brand-asset__mark" style={{ color: '#000000' }}>
                <PeahenMark size={132} accent="#7BF1A8" title="Monoline peahen mark" />
              </div>
              <span className="brand-asset__chip brand-asset__chip--dark" aria-hidden="true">
                <PeahenMark size={40} accent="#7BF1A8" />
              </span>
            </BrandAsset>

            <OSWindow title="wordmark.preview" titleMeta="ARCHIVO BLACK · ALL CAPS" tone="mint" className="brand-asset brand-asset--wordmark">
              <div className="brand-asset__preview brand-asset__preview--wordmark">
                <div className="brand-wordmark">
                  <span className="brand-wordmark__pixel" aria-hidden="true">
                    <PixelPeahen size={28} framed />
                  </span>
                  <span className="brand-wordmark__text">NIHCAS</span>
                </div>
                <div className="brand-wordmark brand-wordmark--small">
                  <span className="brand-wordmark__pixel" aria-hidden="true">
                    <PixelPeahen size={16} framed />
                  </span>
                  <span className="brand-wordmark__text">NIHCAS</span>
                </div>
              </div>
              <div className="brand-asset__foot">
                <div>
                  <strong>Lockup</strong>
                  <small>Use SVG text or set Archivo Black 400 · tracking -0.03em</small>
                </div>
                <button
                  type="button"
                  className="btn btn--ghost btn--sm"
                  onClick={async () => {
                    const ok = await copyText('NIHCAS');
                    toast(ok ? '“NIHCAS” copied.' : 'Clipboard blocked.', ok ? 'success' : 'error');
                  }}
                >
                  <ClipboardCopy size={13} aria-hidden="true" /> COPY NAME
                </button>
              </div>
            </OSWindow>
          </div>

          <div className="note-box note-box--lilac">
            <Info size={15} aria-hidden="true" />
            <span>
              The wordmark is always set in <strong>Archivo Black, uppercase, no outline</strong>. Give the peahen chip 8px of
              clear space on every side. For favicons, use <code>/favicon.svg</code> exactly as shipped.
            </span>
          </div>
        </section>

        <section id="palette" className="section section--tight" aria-labelledby="brand-palette-title">
          <div className="section-head">
            <div>
              <span className="eyebrow">02 / COLOR</span>
              <h2 id="brand-palette-title" className="section-head__title">
                Eight tokens and no more
              </h2>
            </div>
            <p className="section-head__copy">
              Every color in the product and on this page comes from these eight tokens (plus derived softs in CSS). Click a
              swatch to copy its hex.
            </p>
          </div>

          <div className="palette-grid">
            {PALETTE.map((color) => {
              const dark = ['#1A0D2E', '#000000', '#7B4DFF'].includes(color.hex);
              return (
                <div key={color.hex} className={cn('palette-card', dark && 'is-dark')} style={{ background: color.hex }}>
                  <button
                    type="button"
                    className="palette-card__copy"
                    onClick={() => void copyHex(color.hex, color.name)}
                    aria-label={`Copy ${color.name} hex ${color.hex}`}
                  >
                    <span className="palette-card__top">
                      <strong>{color.name}</strong>
                      <span className="palette-card__hex mono">{color.hex}</span>
                    </span>
                    <span className="palette-card__note">{color.note}</span>
                  </button>
                  <button
                    type="button"
                    className="palette-card__token mono"
                    onClick={() => void copyToken(color.token)}
                    aria-label={`Copy ${color.token}`}
                  >
                    {color.token}
                  </button>
                </div>
              );
            })}
          </div>
        </section>

        <section className="section section--tight" aria-labelledby="brand-type-title">
          <div className="section-head">
            <div>
              <span className="eyebrow">03 / TYPOGRAPHY &amp; TEXTURE</span>
              <h2 id="brand-type-title" className="section-head__title">
                Loud display, quiet interface
              </h2>
            </div>
          </div>
          <div className="type-grid">
            {TYPE.map((item) => (
              <div key={item.role} className="type-card">
                <span className="type-card__role">{item.role}</span>
                <p className={item.className}>{item.sample}</p>
                <span className="type-card__family mono">{item.family}</span>
              </div>
            ))}
          </div>
          <div className="texture-row">
            <div className="texture-row__tile texture-row__tile--pinstripe">
              <span className="mono">PINSTRIPE HEADER · 4PX MINT LINES</span>
            </div>
            <div className="texture-row__tile texture-row__tile--dots">
              <span className="mono">DOT GRID · 22PX PITCH ON LILAC</span>
            </div>
            <div className="texture-row__tile texture-row__tile--shadow">
              <span className="mono">2PX BORDER + 4PX HARD SHADOW</span>
            </div>
          </div>
        </section>

        <section className="section section--tight" aria-labelledby="brand-stickers-title">
          <div className="section-head">
            <div>
              <span className="eyebrow">04 / STICKER SHEET</span>
              <h2 id="brand-stickers-title" className="section-head__title">
                Take a sticker, leave a sticker
              </h2>
            </div>
            <p className="section-head__copy">
              Five official sticker sayings in the five official tones. Screenshot the sheet, or right-click and save any
              sticker — they are pure SVG + CSS.
            </p>
          </div>
          <div className="sticker-sheet">
            {STICKERS.map((item) => (
              <div key={item.label} className="sticker-sheet__cell">
                <Sticker tone={item.tone} shape={item.shape} rotate={item.shape === 'burst' ? 6 : -3}>
                  {item.label}
                </Sticker>
              </div>
            ))}
          </div>
        </section>

        <section className="section section--tight" aria-labelledby="brand-rules-title">
          <div className="section-head">
            <div>
              <span className="eyebrow">05 / THE RULES</span>
              <h2 id="brand-rules-title" className="section-head__title">
                Do these, skip those
              </h2>
            </div>
          </div>
          <div className="brand-rules">
            <div className="brand-rules__col brand-rules__col--do">
              <h3>
                <Shapes size={17} aria-hidden="true" /> Do
              </h3>
              <ul>
                {RULES.filter((rule) => rule.ok).map((rule) => (
                  <li key={rule.text}>{rule.text}</li>
                ))}
              </ul>
            </div>
            <div className="brand-rules__col brand-rules__col--dont">
              <h3>Don’t</h3>
              <ul>
                {RULES.filter((rule) => !rule.ok).map((rule) => (
                  <li key={rule.text}>{rule.text}</li>
                ))}
              </ul>
            </div>
          </div>
          <div className="brand-footer-cta">
            <div>
              <strong>Writing about NIHCAS?</strong>
              <p>
                Use the name in caps, link to <code>nihcas.local</code> or this site, and call it “the local-first SVG → 3D
                studio”. We’re happy to preview launch posts.
              </p>
            </div>
            <div className="brand-footer-cta__actions">
              <Link to="/about" className="btn btn--primary">
                ABOUT NIHCAS <ArrowRight size={14} aria-hidden="true" />
              </Link>
              <Link to="/brand#assets" className="btn btn--ghost">
                <Pill tone="mint">v1.0</Pill> PRESS ASSETS
              </Link>
            </div>
          </div>
        </section>
      </Container>
    </PageShell>
  );
}
