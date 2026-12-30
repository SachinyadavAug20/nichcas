import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Copy,
  Heart,
  Link2,
  MapPin,
  Palette,
  Repeat2,
  Sparkles,
  Upload,
} from 'lucide-react';
import { PageShell, Container } from '../../components/chrome/PageShell';
import { OSWindow } from '../../components/ui/OSWindow';
import { Sticker } from '../../components/ui/Sticker';
import { Pill } from '../../components/ui/Pill';
import { PixelPeahen } from '../../components/brand/PixelPeahen';
import { ShowcaseCardArt } from '../../components/showcase/ShowcaseCardArt';
import { Svg3DViewport } from '../../components/three/Svg3DViewport';
import { usePageTitle } from '../../lib/hooks';
import { useStudio } from '../../store/useStudio';
import { toast } from '../../store/useToast';
import {
  CREATOR_LIST,
  SHOWCASE_ITEMS,
  SHOWCASE_MAP,
  SHOWCASE_TAGS,
  itemsByCreator,
  type ShowcaseItem,
  type ShowcaseTag,
} from '../../lib/showcase';
import { showcaseSvg } from '../../lib/showcaseArt';
import { getPreset } from '../../lib/presets';
import { tuningFromMaterial, getMaterial } from '../../lib/materials';
import {
  DEFAULT_CAMERA,
  DEFAULT_GEOMETRY,
  DEFAULT_MOTION,
  DEFAULT_TUNING,
  type GeometryOptions,
  type LookSnapshot,
} from '../../lib/studioTypes';
import { dbGetAll, snapshotFromPreset, type ProjectRecord } from '../../lib/db';
import { cn, copyText, encodeLook, safeRedirect } from '../../lib/utils';

type SortKey = 'featured' | 'liked' | 'remixed' | 'newest';

interface CreatorTool {
  slug: string;
  to: string;
  title: string;
  tagline: string;
  badge: string;
  tags: ShowcaseTag[];
}

const CREATOR_TOOLS: CreatorTool[] = [
  {
    slug: 'holo-card',
    to: '/tools/holo-card',
    title: '3D Holo Card',
    tagline: 'Drop a photo, add a name, and mint an iridescent foil trading card.',
    badge: 'NEW',
    tags: ['REELS'],
  },
  {
    slug: 'gold-coin',
    to: '/tools/3d-coin',
    title: '3D Spinning Coin',
    tagline: 'Curved rim text, a photo emblem, and a 360° turntable.',
    badge: 'NEW',
    tags: ['CHROME'],
  },
  {
    slug: 'balloon-text',
    to: '/tools/3d-text',
    title: '3D Balloon Text',
    tagline: 'Type any word and puff it into glossy 3D typography.',
    badge: 'NEW',
    tags: ['REELS'],
  },
  {
    slug: 'vinyl-cd',
    to: '/tools/3d-disc',
    title: '3D Vinyl & CD',
    tagline: 'Spin a grooved vinyl record or an iridescent Y2K jewel case.',
    badge: 'NEW',
    tags: ['CHROME'],
  },
];

const SORTS: Array<{ id: SortKey; label: string }> = [
  { id: 'featured', label: 'Featured' },
  { id: 'liked', label: 'Most liked' },
  { id: 'remixed', label: 'Most remixed' },
  { id: 'newest', label: 'Newest' },
];

function lookFromPreset(presetId: string): LookSnapshot {
  const preset = getPreset(presetId);
  const material = getMaterial(preset.materialId);
  return {
    materialId: material.id,
    tuning: { ...tuningFromMaterial(material), ...preset.tuning },
    lighting: { ...preset.lighting },
    geometry: { ...DEFAULT_GEOMETRY, ...preset.geometry },
  };
}

function fullGeometry(presetId: string): GeometryOptions {
  return { ...DEFAULT_GEOMETRY, ...getPreset(presetId).geometry };
}

function creatorInitials(name: string): string {
  return name
    .split(/\s+/)
    .map((part) => part[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();
}

/* ─────────────────────────────────────────────────────────────
   /showcase
   ───────────────────────────────────────────────────────────── */

export function ShowcasePage() {
  usePageTitle('Showcase');
  const [tag, setTag] = useState<'ALL' | ShowcaseTag>('ALL');
  const [sort, setSort] = useState<SortKey>('featured');

  const items = useMemo(() => {
    const filtered = tag === 'ALL' ? [...SHOWCASE_ITEMS] : SHOWCASE_ITEMS.filter((item) => item.tags.includes(tag));
    const sorted = [...filtered];
    if (sort === 'liked') sorted.sort((a, b) => b.likes - a.likes);
    else if (sort === 'remixed') sorted.sort((a, b) => b.remixes - a.remixes);
    else if (sort === 'newest') sorted.reverse();
    else sorted.sort((a, b) => Number(Boolean(b.featured)) - Number(Boolean(a.featured)) || b.likes - a.likes);
    return sorted;
  }, [tag, sort]);

  return (
    <PageShell className="page--showcase">
      <Container>
        <header className="subhero showcase-hero">
          <div>
            <span className="eyebrow">COMMUNITY / SHOWCASE</span>
            <h1 className="subhero__title">
              Made in NIHCAS.
              <br />
              <span className="hl-pink">Remixable</span>, all of it.
            </h1>
            <p className="subhero__copy">
              Real looks from real makers — every entry runs live in the studio with one click. Open one, remix it, copy the
              look link, or submit your own.
            </p>
            <div className="showcase-hero__actions">
              <Link to="/studio/new" className="btn btn--primary">
                <Sparkles size={15} aria-hidden="true" /> MAKE SOMETHING
              </Link>
              <Link to="/submit" className="btn btn--ghost">
                <Upload size={15} aria-hidden="true" /> SUBMIT YOUR WORK
              </Link>
            </div>
          </div>
          <Sticker tone="yellow" rotate={4} className="showcase-hero__sticker">
            {SHOWCASE_ITEMS.length} WORKS · 0 UPLOADS TO A SERVER
          </Sticker>
        </header>

        <section aria-labelledby="creators-title">
          <div className="section-head">
            <div>
              <span className="eyebrow">VIRAL CREATORS</span>
              <h2 id="creators-title" className="section-head__title">
                Open any creator in one click
              </h2>
              <p className="section-head__desc">
                Each opens a live 3D scene pre-loaded and ready to remix. Copy the remix link from inside the tool and
                share it anywhere.
              </p>
            </div>
          </div>
          <div className="folio-grid folio-grid--four">
            {CREATOR_TOOLS.map((item) => (
              <article key={item.slug} className="folio-card">
                <Link to={item.to} className="folio-card__art" aria-label={`Open ${item.title}`}>
                  <div className="folio-card__badge">{item.badge}</div>
                  <span className="folio-card__tags">
                    {item.tags.map((entry) => (
                      <Pill key={entry} tone={entry === 'REELS' ? 'yellow' : entry === 'ACID' ? 'mint' : entry === 'GLASS' ? 'lilac' : 'pink'}>
                        {entry}
                      </Pill>
                    ))}
                  </span>
                </Link>
                <div className="folio-card__body">
                  <div className="folio-card__head">
                    <h2 className="folio-card__title">
                      <Link to={item.to}>{item.title}</Link>
                    </h2>
                    <span className="folio-card__remixes">
                      <ArrowRight size={13} aria-hidden="true" /> OPEN CREATOR
                    </span>
                  </div>
                  <p className="folio-card__tagline">{item.tagline}</p>
                </div>
              </article>
            ))}
          </div>
        </section>

        <div className="filter-bar">
          <div className="chip-row" role="group" aria-label="Filter by tag">
            {SHOWCASE_TAGS.map((option) => (
              <button
                key={option}
                type="button"
                className={cn('chip', tag === option && 'is-active')}
                aria-pressed={tag === option}
                onClick={() => setTag(option)}
              >
                {option}
              </button>
            ))}
          </div>
          <div className="filter-bar__right">
            <label className="filter-bar__label" htmlFor="showcase-sort">
              SORT
            </label>
            <select
              id="showcase-sort"
              className="select select--sm"
              value={sort}
              onChange={(event) => setSort(event.target.value as SortKey)}
            >
              {SORTS.map((option) => (
                <option key={option.id} value={option.id}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <p className="filter-count" role="status">
          Showing <strong>{items.length}</strong> of {SHOWCASE_ITEMS.length} works
          {tag !== 'ALL' ? ` tagged ${tag}` : ''}
        </p>

        {items.length === 0 ? (
          <div className="empty-state">
            <Sparkles size={26} aria-hidden="true" />
            <span className="empty-state__title">Nothing tagged {tag} yet</span>
            <p className="empty-state__desc">Be the first — make something with that look and submit it.</p>
            <Link to="/submit" className="btn btn--primary btn--sm">
              SUBMIT WORK
            </Link>
          </div>
        ) : (
          <div className="folio-grid">
            {items.map((item) => (
              <article key={item.slug} className="folio-card">
                <Link to={`/showcase/${item.slug}`} className="folio-card__art" aria-label={`Open ${item.title}`}>
                  <ShowcaseCardArt item={item} />
                  <span className="folio-card__tags">
                    {item.tags.map((entry) => (
                      <Pill key={entry} tone={entry === 'REELS' ? 'yellow' : entry === 'ACID' ? 'mint' : entry === 'GLASS' ? 'lilac' : 'pink'}>
                        {entry}
                      </Pill>
                    ))}
                  </span>
                  {item.featured && <span className="folio-card__featured">★ FEATURED</span>}
                </Link>
                <div className="folio-card__body">
                  <div className="folio-card__head">
                    <h2 className="folio-card__title">
                      <Link to={`/showcase/${item.slug}`}>{item.title}</Link>
                    </h2>
                    <span className="folio-card__likes">♥ {item.likes.toLocaleString('en-US')}</span>
                  </div>
                  <p className="folio-card__tagline">{item.tagline}</p>
                  <div className="folio-card__foot">
                    <Link to={`/u/${item.creator.handle}`} className="folio-card__creator">
                      <span className="folio-card__avatar" aria-hidden="true">
                        {creatorInitials(item.creator.name)}
                      </span>
                      @{item.creator.handle}
                    </Link>
                    <span className="folio-card__remixes">
                      <Repeat2 size={13} aria-hidden="true" /> {item.remixes} remixes
                    </span>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}

        <section className="community-cta" aria-labelledby="showcase-cta-title">
          <div>
            <span className="eyebrow">YOUR TURN</span>
            <h2 id="showcase-cta-title" className="display display--md">
              Made something you actually like?
            </h2>
            <p>Send it in. Submissions are reviewed by a human (demo review) and featured work gets the big poster slot.</p>
          </div>
          <div className="community-cta__actions">
            <Link to="/submit" className="btn btn--primary btn--lg">
              SUBMIT WORK <ArrowRight size={15} aria-hidden="true" />
            </Link>
            <Link to="/presets" className="btn btn--ghost btn--lg">
              BROWSE 32 LOOKS
            </Link>
          </div>
        </section>
      </Container>
    </PageShell>
  );
}

/* ─────────────────────────────────────────────────────────────
   /showcase/:slug
   ───────────────────────────────────────────────────────────── */

export function ShowcaseDetailPage() {
  const { slug } = useParams();
  const item = slug ? SHOWCASE_MAP[slug] : undefined;
  usePageTitle(item ? item.title : 'Work not found');
  const [liked, setLiked] = useState(false);

  useEffect(() => {
    if (!item) return;
    try {
      setLiked(localStorage.getItem(`nihcas.like.${item.slug}`) === '1');
    } catch {
      setLiked(false);
    }
  }, [item]);

  if (!item) {
    return (
      <PageShell className="page--showcase">
        <Container narrow>
          <div className="empty-state empty-state--window">
            <span className="eyebrow">404 / SHOWCASE</span>
            <span className="empty-state__title">That piece is not in the gallery</span>
            <p className="empty-state__desc">
              The work may have been renamed, or the link has a typo. The gallery has {SHOWCASE_ITEMS.length} live pieces
              waiting.
            </p>
            <Link to="/showcase" className="btn btn--primary">
              <ArrowLeft size={14} aria-hidden="true" /> BACK TO SHOWCASE
            </Link>
          </div>
        </Container>
      </PageShell>
    );
  }

  const preset = getPreset(item.presetId);
  const look = lookFromPreset(item.presetId);
  const art = showcaseSvg(item);
  const motion = { ...DEFAULT_MOTION, ...preset.motion, playing: true };
  const more = itemsByCreator(item.creator.handle).filter((entry) => entry.slug !== item.slug);
  const related = SHOWCASE_ITEMS.filter(
    (entry) => entry.slug !== item.slug && entry.tags.some((tag) => item.tags.includes(tag)),
  ).slice(0, 3);
  const likeTotal = item.likes + (liked ? 1 : 0);

  const toggleLike = () => {
    const next = !liked;
    setLiked(next);
    try {
      if (next) localStorage.setItem(`nihcas.like.${item.slug}`, '1');
      else localStorage.removeItem(`nihcas.like.${item.slug}`);
    } catch {
      // ignore storage failures
    }
    toast(next ? `Liked ${item.title}.` : 'Like removed.', next ? 'success' : 'info');
  };

  const remix = async () => {
    const studio = useStudio.getState();
    studio.applySnapshot(snapshotFromPreset(item.presetId, art.svg, art.name), item.presetId);
    studio.setProjectName(`${item.title} — remix`);
    studio.setProjectId(null);

    // Track local remix count in a project row so the Projects tab reflects it.
    try {
      const projects = await dbGetAll<ProjectRecord>('projects');
      const existing = projects.find((project) => project.name === `${item.title} — remix`);
      if (existing) {
        studio.setProjectId(existing.id);
      }
    } catch {
      // non-blocking
    }
    toast(`Remix of “${item.title}” loaded. It’s yours now.`, 'success');
  };

  const copyLook = async () => {
    const url = `${window.location.origin}/studio?look=${encodeLook(look)}`;
    const ok = await copyText(url);
    toast(ok ? 'Look link copied.' : 'Clipboard blocked — copy from the address bar after opening the studio.', ok ? 'success' : 'error');
  };

  return (
    <PageShell className="page--showcase">
      <Container>
        <nav className="crumb" aria-label="Breadcrumb">
          <Link to="/showcase">Showcase</Link> <span aria-hidden="true">/</span> <span>{item.title}</span>
        </nav>

        <header className="work-head">
          <div className="work-head__main">
            <div className="work-head__pills">
              {item.featured && <Pill tone="yellow">★ FEATURED</Pill>}
              {item.tags.map((tag) => (
                <Pill key={tag} tone={tag === 'REELS' ? 'yellow' : tag === 'ACID' ? 'mint' : tag === 'GLASS' ? 'lilac' : 'pink'}>
                  {tag}
                </Pill>
              ))}
            </div>
            <h1 className="display display--lg work-head__title">{item.title}</h1>
            <p className="work-head__tagline">{item.tagline}</p>
            <div className="work-head__byline">
              <Link to={`/u/${item.creator.handle}`} className="work-head__creator">
                <span className="work-head__avatar" aria-hidden="true">
                  {creatorInitials(item.creator.name)}
                </span>
                <span>
                  <strong>{item.creator.name}</strong>
                  <small>
                    @{item.creator.handle} · {item.creator.location}
                  </small>
                </span>
              </Link>
              <div className="work-head__stats">
                <button
                  type="button"
                  className={cn('like-btn', liked && 'is-liked')}
                  aria-pressed={liked}
                  onClick={toggleLike}
                >
                  <Heart size={15} fill={liked ? 'currentColor' : 'none'} aria-hidden="true" />
                  {likeTotal.toLocaleString('en-US')}
                </button>
                <span className="work-stat">
                  <Repeat2 size={14} aria-hidden="true" /> {item.remixes + 1} remixes
                </span>
              </div>
            </div>
          </div>
        </header>

        <div className="work-layout">
          <div className="work-stage-col">
            <OSWindow
              title={`${item.slug}.live`}
              titleMeta={`${preset.name.toUpperCase()} · LIVE 3D`}
              tone="pink"
              noPadding
              className="work-stage"
            >
              <div className="work-stage__view">
                <Svg3DViewport
                  svg={art.svg}
                  geometry={fullGeometry(item.presetId)}
                  materialId={look.materialId}
                  tuning={look.tuning}
                  lighting={look.lighting}
                  motion={motion}
                  camera={{ ...DEFAULT_CAMERA, preset: 'hero' }}
                  stage="violet"
                  className="work-stage__viewport"
                  ariaLabel={`${item.title} in 3D — drag to orbit`}
                />
                <div className="work-stage__badges">
                  <span className="stage-chip stage-chip--live">
                    <span className="stage-chip__dot" aria-hidden="true" /> LIVE WEBGL2
                  </span>
                  <span className="stage-chip">{art.name.toUpperCase()}</span>
                </div>
                <span className="work-stage__hint">DRAG TO ORBIT · SCROLL TO ZOOM</span>
              </div>
            </OSWindow>

            <div className="work-actions">
              <Link to="/studio?panel=materials" className="btn btn--primary btn--lg" onClick={() => void remix()}>
                <Repeat2 size={16} aria-hidden="true" /> REMIX IN STUDIO
              </Link>
              <button type="button" className="btn btn--ghost" onClick={() => void copyLook()}>
                <Link2 size={15} aria-hidden="true" /> COPY LOOK LINK
              </button>
              <Link to={`/studio?preset=${preset.id}`} className="btn btn--ghost">
                <Palette size={15} aria-hidden="true" /> OPEN PRESET
              </Link>
            </div>
            <p className="work-actions__note">
              Remixing loads this piece and its finish into your studio. Nothing is overwritten until you save.
            </p>
          </div>

          <aside className="work-side">
            <OSWindow title="about-this-work.txt" titleMeta="MAKER NOTES" tone="cream">
              <p className="work-desc">{item.description}</p>
              <div className="work-look">
                <div className="work-look__head">
                  <span className="field__label">THE LOOK</span>
                  <Link to={`/studio?preset=${preset.id}`} className="mini-link">
                    OPEN IN STUDIO <ArrowUpRight size={12} aria-hidden="true" />
                  </Link>
                </div>
                <strong className="work-look__name">{preset.name}</strong>
                <p className="work-look__desc">{preset.description}</p>
                <div className="work-look__specs">
                  <span className="pill pill--pink">{preset.category.toUpperCase()}</span>
                  <span className="pill pill--lilac">{preset.geometry.depth ?? DEFAULT_GEOMETRY.depth} DEPTH</span>
                  <span className="pill pill--mint">{preset.geometry.bevel ?? DEFAULT_GEOMETRY.bevel} BEVEL</span>
                  <span className="pill pill--yellow">{preset.lighting.tone === 'agx' ? 'AgX' : 'NEUTRAL'}</span>
                </div>
              </div>
            </OSWindow>

            <OSWindow title="creator.card" titleMeta="PROFILE" tone="lilac">
              <div className="creator-mini">
                <span className="creator-mini__avatar" aria-hidden="true">
                  <PixelPeahen size={30} />
                </span>
                <div>
                  <strong>{item.creator.name}</strong>
                  <span className="creator-mini__handle">
                    <MapPin size={11} aria-hidden="true" /> @{item.creator.handle} · {item.creator.location}
                  </span>
                </div>
              </div>
              <p className="creator-mini__bio">{item.creator.bio}</p>
              <Link to={`/u/${item.creator.handle}`} className="btn btn--ghost btn--sm btn--block">
                VIEW PROFILE <ArrowRight size={13} aria-hidden="true" />
              </Link>
              {more.length > 0 && (
                <div className="creator-mini__more">
                  <span className="field__label">MORE FROM @{item.creator.handle.toUpperCase()}</span>
                  {more.map((entry) => (
                    <Link key={entry.slug} to={`/showcase/${entry.slug}`} className="creator-mini__link">
                      <span>{entry.title}</span>
                      <ArrowUpRight size={13} aria-hidden="true" />
                    </Link>
                  ))}
                </div>
              )}
            </OSWindow>
          </aside>
        </div>

        {related.length > 0 && (
          <section className="section section--tight" aria-labelledby="related-title">
            <div className="section-head">
              <div>
                <span className="eyebrow">KEEP LOOKING</span>
                <h2 id="related-title" className="section-head__title">
                  Same energy, different object
                </h2>
              </div>
              <Link to="/showcase" className="link-arrow">
                ALL SHOWCASE <ArrowRight size={14} aria-hidden="true" />
              </Link>
            </div>
            <div className="folio-grid folio-grid--three">
              {related.map((entry) => (
                <article key={entry.slug} className="folio-card">
                  <Link to={`/showcase/${entry.slug}`} className="folio-card__art" aria-label={`Open ${entry.title}`}>
                    <ShowcaseCardArt item={entry} />
                  </Link>
                  <div className="folio-card__body">
                    <div className="folio-card__head">
                      <h3 className="folio-card__title">
                        <Link to={`/showcase/${entry.slug}`}>{entry.title}</Link>
                      </h3>
                      <span className="folio-card__likes">♥ {entry.likes.toLocaleString('en-US')}</span>
                    </div>
                    <div className="folio-card__foot">
                      <Link to={`/u/${entry.creator.handle}`} className="folio-card__creator">
                        <span className="folio-card__avatar" aria-hidden="true">
                          {creatorInitials(entry.creator.name)}
                        </span>
                        @{entry.creator.handle}
                      </Link>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </section>
        )}
      </Container>
    </PageShell>
  );
}

/* ─────────────────────────────────────────────────────────────
   /u/:handle
   ───────────────────────────────────────────────────────────── */

export function CreatorPage() {
  const { handle } = useParams();
  const cleanHandle = (handle ?? '').replace(/^@/, '');
  const creator = CREATOR_LIST.find((entry) => entry.handle === cleanHandle);
  usePageTitle(creator ? creator.name : `@${cleanHandle || 'creator'}`);

  if (!creator) {
    return (
      <PageShell className="page--showcase">
        <Container narrow>
          <div className="empty-state empty-state--window">
            <PixelPeahen size={44} />
            <span className="eyebrow">CREATOR / NOT FOUND</span>
            <span className="empty-state__title">@{cleanHandle || 'unknown'} hasn’t posted here</span>
            <p className="empty-state__desc">
              Creator profiles live on this demo site, not on a server. Try one of the featured makers from the showcase —
              or claim a handle of your own in onboarding.
            </p>
            <div className="empty-state__actions">
              <Link to="/showcase" className="btn btn--primary">
                BACK TO SHOWCASE
              </Link>
              <Link to="/signup" className="btn btn--ghost">
                CLAIM A HANDLE
              </Link>
            </div>
          </div>
        </Container>
      </PageShell>
    );
  }

  const works = itemsByCreator(creator.handle);
  const totalLikes = works.reduce((sum, entry) => sum + entry.likes, 0);
  const totalRemixes = works.reduce((sum, entry) => sum + entry.remixes, 0);

  return (
    <PageShell className="page--showcase">
      <Container>
        <nav className="crumb" aria-label="Breadcrumb">
          <Link to="/showcase">Showcase</Link> <span aria-hidden="true">/</span> <span>@{creator.handle}</span>
        </nav>

        <header className="creator-hero">
          <div className="creator-hero__card">
            <span className="creator-hero__avatar" aria-hidden="true">
              <PixelPeahen size={58} />
            </span>
            <div className="creator-hero__text">
              <span className="eyebrow">CREATOR PROFILE</span>
              <h1 className="display display--lg">{creator.name}</h1>
              <p className="creator-hero__handle">
                @{creator.handle} <span aria-hidden="true">·</span> <MapPin size={13} aria-hidden="true" /> {creator.location}
              </p>
              <p className="creator-hero__bio">{creator.bio}</p>
              {creator.links.length > 0 && (
                <div className="creator-hero__links">
                  {creator.links.map((link) => (
                    <a key={link.href} href={link.href} target="_blank" rel="noreferrer noopener" className="btn btn--ghost btn--sm">
                      {link.label} <ArrowUpRight size={13} aria-hidden="true" />
                    </a>
                  ))}
                </div>
              )}
            </div>
            <Sticker tone="mint" rotate={5} className="creator-hero__sticker">
              {works.length} {works.length === 1 ? 'WORK' : 'WORKS'} · {totalLikes.toLocaleString('en-US')} LIKES
            </Sticker>
          </div>
          <div className="creator-stats">
            <div className="stat">
              <span className="stat__value">{works.length}</span>
              <span className="stat__label">Showcase works</span>
            </div>
            <div className="stat">
              <span className="stat__value">{totalLikes.toLocaleString('en-US')}</span>
              <span className="stat__label">Total likes</span>
            </div>
            <div className="stat">
              <span className="stat__value">{totalRemixes.toLocaleString('en-US')}</span>
              <span className="stat__label">Remixes by others</span>
            </div>
          </div>
        </header>

        <section className="section section--tight" aria-labelledby="creator-works-title">
          <div className="section-head">
            <div>
              <span className="eyebrow">PORTFOLIO</span>
              <h2 id="creator-works-title" className="section-head__title">
                Works by {creator.name.split(' ')[0]}
              </h2>
            </div>
            <p className="section-head__copy">Every piece opens live and remixes into your own studio draft.</p>
          </div>

          {works.length === 0 ? (
            <div className="empty-state">
              <Copy size={26} aria-hidden="true" />
              <span className="empty-state__title">No published works yet</span>
              <p className="empty-state__desc">This creator is still cooking. Check back after the next drop.</p>
            </div>
          ) : (
            <div className="folio-grid">
              {works.map((entry) => (
                <article key={entry.slug} className="folio-card">
                  <Link to={`/showcase/${entry.slug}`} className="folio-card__art" aria-label={`Open ${entry.title}`}>
                    <ShowcaseCardArt item={entry} />
                    {entry.featured && <span className="folio-card__featured">★ FEATURED</span>}
                  </Link>
                  <div className="folio-card__body">
                    <div className="folio-card__head">
                      <h3 className="folio-card__title">
                        <Link to={`/showcase/${entry.slug}`}>{entry.title}</Link>
                      </h3>
                      <span className="folio-card__likes">♥ {entry.likes.toLocaleString('en-US')}</span>
                    </div>
                    <p className="folio-card__tagline">{entry.tagline}</p>
                    <div className="folio-card__foot">
                      <span className="folio-card__remixes">
                        <Repeat2 size={13} aria-hidden="true" /> {entry.remixes} remixes
                      </span>
                      <Link to={`/showcase/${entry.slug}`} className="folio-card__link">
                        OPEN <ArrowUpRight size={13} aria-hidden="true" />
                      </Link>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      </Container>
    </PageShell>
  );
}

/** Used by /submit redirect helpers. */
export function safeStudioRedirect(value: string | null): string {
  return safeRedirect(value, '/studio/new');
}
