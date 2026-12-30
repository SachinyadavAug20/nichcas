import { Link } from 'react-router-dom';
import { ArrowRight, Check, X } from 'lucide-react';
import { PageShell, Container } from '../../components/chrome/PageShell';
import { Sticker } from '../../components/ui/Sticker';
import { Pill } from '../../components/ui/Pill';
import { usePageTitle } from '../../lib/hooks';

interface CompareRow {
  label: string;
  nihcas: string;
  desktop: string;
  ai: string;
  nihcasGood?: boolean;
  aiGood?: boolean;
}

const ROWS: CompareRow[] = [
  {
    label: 'Time to a 3D logo',
    nihcas: 'About a minute. Open tab, drop SVG, pick look.',
    desktop: 'Hours. Install, learn the UI, build lights, set a camera, configure export.',
    ai: 'Not possible — it returns flat pixels, not geometry.',
    nihcasGood: true,
    aiGood: false,
  },
  {
    label: 'What you get out',
    nihcas: 'A real GLB, a 4K transparent PNG, and a 60fps MP4 loop.',
    desktop: 'Anything — if you know which twelve dialogs to open.',
    ai: 'A raster image. No mesh, no alpha, no loop.',
    nihcasGood: true,
    aiGood: false,
  },
  {
    label: 'Physically based materials',
    nihcas: 'Yes — 12 tuned materials with clearcoat, iridescence, glass, and PMREM softboxes.',
    desktop: 'Yes, and far deeper node graphs than NIHCAS will ever have.',
    ai: 'Simulated lighting baked into pixels. Looks right from one angle only.',
    nihcasGood: true,
    aiGood: false,
  },
  {
    label: 'Deterministic output',
    nihcas: 'Yes. Same SVG + same look = identical frames, every export.',
    desktop: 'Yes, for a saved scene file.',
    ai: 'No. Re-rolls, shifts, and hallucinated details on every run.',
    nihcasGood: true,
    aiGood: false,
  },
  {
    label: 'Runs in a browser tab, nothing to install',
    nihcas: 'Yes. Chromium, Firefox, and Safari with WebGL 2.',
    desktop: 'No. A multi-gigabyte install and a capable GPU.',
    ai: 'Usually cloud-only, with an account and credits.',
    nihcasGood: true,
    aiGood: true,
  },
  {
    label: 'Your files stay on your device',
    nihcas: 'Yes. Parsing, rendering, and saving all happen locally.',
    desktop: 'Yes, local by nature.',
    ai: 'Usually no — artwork is uploaded to someone else’s servers.',
    nihcasGood: true,
    aiGood: false,
  },
  {
    label: 'Loops and motion',
    nihcas: 'Four clean loop types, 2–10s, exportable at 60fps.',
    desktop: 'Full character rigs, simulations, physics — a different craft entirely.',
    ai: 'Short generated video clips; not seamless or repeatable.',
    nihcasGood: true,
    aiGood: false,
  },
  {
    label: 'Price to start',
    nihcas: '$0 with one free export. Pro $9/mo (₹299/mo), or a $15 7-day pass.',
    desktop: 'Free–$60/mo depending on the suite.',
    ai: '$10–$60/mo in credits, usually.',
    nihcasGood: true,
    aiGood: true,
  },
];

const PICK_NIHCAS = [
  'You have flat vector marks — logos, icons, wordmarks, stickers — and want them to feel dimensional today.',
  'You want files a developer or printer can actually use: GLB, transparent PNG, MP4.',
  'You bounce between machines and hate waiting for installs, sign-ins, or upload bars.',
  'You want a consistent house look you can link to a teammate with a URL.',
];

const PICK_OTHER = [
  'You need sculpted characters, rigged animation, simulations, or cloth.',
  'You need camera-tracked edits or full NLE timelines in the app.',
  'You need CAD-accurate solid modelling for manufacturing.',
  'You want an image generator that invents new subject matter for you.',
];

function Cell({ text, good }: { text: string; good?: boolean }) {
  return (
    <td className="compare-cell">
      {good === true && (
        <span className="compare-mark compare-mark--yes" aria-hidden="true">
          <Check size={12} strokeWidth={3.4} />
        </span>
      )}
      {good === false && (
        <span className="compare-mark compare-mark--no" aria-hidden="true">
          <X size={12} strokeWidth={3.4} />
        </span>
      )}
      <span>{text}</span>
    </td>
  );
}

export function ComparePage() {
  usePageTitle('Compare');
  return (
    <PageShell>
      <section className="subhero">
        <Container>
          <div className="subhero__stickers">
            <Sticker tone="mint" rotate={-2}>
              HONEST COMPARISON
            </Sticker>
            <Sticker tone="pink" shape="tag" rotate={2}>
              WE WILL TELL YOU WHEN TO USE SOMETHING ELSE
            </Sticker>
          </div>
          <div className="subhero__split">
            <div>
              <h1 className="display subhero__title">
                A sticker tool next to <span className="hl-yellow">heavy metal.</span>
              </h1>
            </div>
            <p className="lead subhero__lead">
              NIHCAS is deliberately small. It does one job — turning 2D vector art into polished, exportable 3D objects —
              and it does that job in a browser tab. Here is how that compares with the two tools people usually reach
              for instead.
            </p>
          </div>
        </Container>
      </section>

      <section className="section section--tight section--flush-top">
        <Container>
          <div className="compare-wrap">
            <table className="compare-table">
              <thead>
                <tr>
                  <th scope="col" className="compare-table__corner">
                    WHAT MATTERS
                  </th>
                  <th scope="col" className="col-nihcas">
                    <span className="compare-th__brand">NIHCAS</span>
                    <Pill tone="yellow">STICKER-PACK OS 9</Pill>
                  </th>
                  <th scope="col">
                    <span className="compare-th__brand">Desktop 3D suites</span>
                    <Pill tone="cream">BLENDER · C4D · MAYA</Pill>
                  </th>
                  <th scope="col">
                    <span className="compare-th__brand">General AI image tools</span>
                    <Pill tone="cream">TEXT → IMAGE</Pill>
                  </th>
                </tr>
              </thead>
              <tbody>
                {ROWS.map((row) => (
                  <tr key={row.label}>
                    <th scope="row">{row.label}</th>
                    <Cell text={row.nihcas} good={row.nihcasGood} />
                    <td>{row.desktop}</td>
                    <Cell text={row.ai} good={row.aiGood} />
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="compare-scroll-hint mono">← SWIPE THE TABLE ON SMALL SCREENS →</p>
        </Container>
      </section>

      <section className="section section--tight">
        <Container>
          <div className="compare-verdict">
            <article className="verdict-card verdict-card--yes">
              <span className="eyebrow">PICK NIHCAS WHEN</span>
              <h2 className="display display--md">You want 2D marks to feel three-dimensional, fast.</h2>
              <ul>
                {PICK_NIHCAS.map((line) => (
                  <li key={line}>
                    <Check size={16} strokeWidth={3} aria-hidden="true" /> {line}
                  </li>
                ))}
              </ul>
              <Link to="/studio" className="btn btn--primary">
                OPEN THE STUDIO <ArrowRight size={15} aria-hidden="true" />
              </Link>
            </article>
            <article className="verdict-card">
              <span className="eyebrow">REACH FOR SOMETHING ELSE WHEN</span>
              <h2 className="display display--md">You need a full 3D production pipeline.</h2>
              <ul>
                {PICK_OTHER.map((line) => (
                  <li key={line}>
                    <span className="verdict-card__dash" aria-hidden="true">
                      →
                    </span>{' '}
                    {line}
                  </li>
                ))}
              </ul>
              <Link to="/docs" className="btn btn--ghost">
                READ THE DOCS FIRST
              </Link>
            </article>
          </div>
        </Container>
      </section>
    </PageShell>
  );
}
