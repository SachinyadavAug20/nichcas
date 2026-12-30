import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { PageShell, Container } from '../../components/chrome/PageShell';
import { Sticker } from '../../components/ui/Sticker';
import { Pill, type PillTone } from '../../components/ui/Pill';
import { usePageTitle } from '../../lib/hooks';

interface LogEntry {
  version: string;
  date: string;
  title: string;
  summary: string;
  tone: PillTone;
  tags: Array<{ label: string; tone: PillTone }>;
  items: string[];
}

const ENTRIES: LogEntry[] = [
  {
    version: 'v1.0.0',
    date: 'December 2026',
    title: 'Sticker-Pack OS 9 ships',
    summary: 'The first stable release of the full studio, the preset library, the showcase, and the desktop mode.',
    tone: 'yellow',
    tags: [
      { label: 'RELEASE', tone: 'yellow' },
      { label: 'NEW', tone: 'mint' },
    ],
    items: [
      'SVG → 3D studio with 12 PBR materials, 32 curated looks, PMREM softbox lighting, AgX and Neutral tone mapping, and four camera presets.',
      'Deterministic 60fps MP4 export through WebCodecs and Mediabunny, with automatic WebM fallback when H.264 is unavailable.',
      'GLB export with an optional glTF-Transform pass: dedupe, prune, weld, and quantize.',
      'AI Style Bar: strict StylePatch output from plain English, with a deterministic parser that works offline.',
      'Local-first library: projects, exports, saved presets, and submissions stored in IndexedDB.',
      'New desktop mode: drag, minimize, and stack the studio’s windows like it’s 1999.',
    ],
  },
  {
    version: 'v0.9.0',
    date: 'November 2026',
    title: 'Loops, glass, and the repair bay',
    summary: 'The update that made exports feel finished and made broken SVGs fixable.',
    tone: 'lilac',
    tags: [
      { label: 'FEATURE', tone: 'lilac' },
      { label: 'POLISH', tone: 'pink' },
    ],
    items: [
      'Added spin, bob, pendulum, and spin + bob motion loops with durations from 2 to 10 seconds.',
      'Introduced Optical Glass and Gummy Berry: real transmission, thickness, and IOR controls.',
      'SVG Diagnostics & Repair modal now reports open contours, stroke-only shapes, live text, and node counts.',
      'Stroke-only artwork is automatically outlined into closed ribbons for extrusion.',
      'New aspect guides: 16:9, 1:1, and 9:16 overlays on the stage.',
    ],
  },
  {
    version: 'v0.8.0',
    date: 'October 2026',
    title: 'The one where it got fast',
    summary: 'Rendering moved to on-demand loops and editing stopped rebuilding the whole mesh.',
    tone: 'mint',
    tags: [
      { label: 'PERFORMANCE', tone: 'mint' },
      { label: 'FIX', tone: 'red' },
    ],
    items: [
      'Viewports now sleep when scrolled out of view and wake on intersection.',
      'Camera moves tween over 420ms instead of snapping; scrubbing the lens no longer resets your orbit.',
      'Material tweaks update the existing shader instead of rebuilding geometry.',
      'Fixed: extruded shapes with multiple holes no longer lose their inner contours.',
      'Fixed: toCreasedNormals produced seams on very thin stroke ribbons.',
    ],
  },
  {
    version: 'v0.7.0',
    date: 'September 2026',
    title: 'Showcase, presets, and the peahen',
    summary: 'The tools were usable. Now they were shareable.',
    tone: 'pink',
    tags: [
      { label: 'COMMUNITY', tone: 'pink' },
      { label: 'NEW', tone: 'mint' },
    ],
    items: [
      'Launched the preset library with 32 looks across chrome, glass, clay, acid, foil, and metal.',
      'Shareable look links: the entire finish is encoded into the URL, no account required.',
      'Community showcase with 12 launch projects, creator profiles, and one-click remixing.',
      'Replaced placeholder branding with the 16 × 16 pixel peahen and the monoline geometric mark.',
    ],
  },
  {
    version: 'v0.6.0',
    date: 'August 2026',
    title: 'First light',
    summary: 'A private alpha of the extruder: drop an SVG, get a beveled chrome object.',
    tone: 'cream',
    tags: [
      { label: 'ALPHA', tone: 'cream' },
      { label: 'INTERNAL', tone: 'cream' },
    ],
    items: [
      'SVGLoader → ExtrudeGeometry → toCreasedNormals pipeline working end to end.',
      'Three materials: chrome, clay, and glass. One light: a hopeful directional light.',
      'Export: a PNG screenshot of the canvas, if the canvas felt like it.',
    ],
  },
];

export function ChangelogPage() {
  usePageTitle('Changelog');
  return (
    <PageShell>
      <section className="subhero">
        <Container>
          <div className="subhero__stickers">
            <Sticker tone="yellow" rotate={-2}>
              CHANGELOG
            </Sticker>
            <Sticker tone="lilac" shape="tag" rotate={2}>
              CURRENT: v1.0.0
            </Sticker>
          </div>
          <div className="subhero__split">
            <div>
              <h1 className="display subhero__title">
                Shipped, fixed, <span className="hl-mint">polished.</span>
              </h1>
            </div>
            <p className="lead subhero__lead">
              Every release of NIHCAS, newest first. We keep the notes specific: what changed, what was fixed, and
              anything that might break a saved project.
            </p>
          </div>
        </Container>
      </section>

      <section className="section section--tight section--flush-top">
        <Container narrow>
          <ol className="changelog-list">
            {ENTRIES.map((entry) => (
              <li key={entry.version} className="log-entry">
                <div className="log-entry__stripe" aria-hidden="true" />
                <div className="log-entry__head">
                  <span className={`log-entry__version log-entry__version--${entry.tone}`}>{entry.version}</span>
                  <span className="log-entry__date">{entry.date}</span>
                  <div className="log-entry__tags">
                    {entry.tags.map((tag) => (
                      <Pill key={tag.label} tone={tag.tone}>
                        {tag.label}
                      </Pill>
                    ))}
                  </div>
                </div>
                <h2 className="log-entry__title">{entry.title}</h2>
                <p className="log-entry__summary">{entry.summary}</p>
                <ul className="log-entry__list">
                  {entry.items.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </li>
            ))}
          </ol>
          <div className="changelog-foot">
            <span className="mono">Missing a fix you reported? The peahen is probably on it.</span>
            <Link to="/submit" className="link-arrow">
              SUBMIT TO THE SHOWCASE <ArrowRight size={14} aria-hidden="true" />
            </Link>
          </div>
        </Container>
      </section>
    </PageShell>
  );
}
