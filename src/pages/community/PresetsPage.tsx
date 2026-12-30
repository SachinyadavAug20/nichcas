import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Search, Sparkles, X } from 'lucide-react';
import { PageShell, Container } from '../../components/chrome/PageShell';
import { Sticker } from '../../components/ui/Sticker';
import { PresetCard } from '../../components/showcase/PresetCard';
import { usePageTitle } from '../../lib/hooks';
import { PRESETS, PRESET_CATEGORIES } from '../../lib/presets';
import { cn } from '../../lib/utils';
import type { MaterialCategory } from '../../lib/studioTypes';

type CategoryFilter = 'all' | MaterialCategory;

const COUNTS = PRESETS.reduce<Record<string, number>>((acc, preset) => {
  acc[preset.category] = (acc[preset.category] ?? 0) + 1;
  return acc;
}, {});

export default function PresetsPage() {
  usePageTitle('Preset library');
  const [category, setCategory] = useState<CategoryFilter>('all');
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return PRESETS.filter((preset) => {
      if (category !== 'all' && preset.category !== category) return false;
      if (!needle) return true;
      return [preset.name, preset.category, preset.description, ...preset.tags].some((value) =>
        value.toLowerCase().includes(needle),
      );
    });
  }, [category, query]);

  const reset = () => {
    setCategory('all');
    setQuery('');
  };

  return (
    <PageShell className="page--presets">
      <Container>
        <header className="subhero presets-hero">
          <div>
            <span className="eyebrow">LIBRARY / 32 CURATED LOOKS</span>
            <h1 className="subhero__title">
              Thirty-two finishes.
              <br />
              <span className="hl-lilac">Zero guesswork.</span>
            </h1>
            <p className="subhero__copy">
              Each look is a complete recipe — material, surface tuning, three-lamp rig, bevel, depth, and motion — tuned by
              hand so you can start at “good” and push from there. All of them are free to apply in the studio.
            </p>
            <div className="presets-hero__pills">
              <span className="pill pill--pink">CHROME</span>
              <span className="pill pill--mint">GLASS</span>
              <span className="pill pill--yellow">METAL</span>
              <span className="pill pill--lilac">CLAY</span>
              <span className="pill pill--orange">ACID</span>
              <span className="pill pill--cream">FOIL</span>
            </div>
          </div>
          <Sticker tone="pink" rotate={5} className="presets-hero__sticker">
            <Sparkles size={13} aria-hidden="true" /> FREE TO APPLY
          </Sticker>
        </header>

        <div className="preset-toolbar">
          <div className="preset-search">
            <Search size={16} aria-hidden="true" />
            <label className="sr-only" htmlFor="preset-search-input">
              Search looks
            </label>
            <input
              id="preset-search-input"
              type="search"
              className="input preset-search__input"
              placeholder="Search “chrome”, “glass”, “soft”…"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
            {query && (
              <button type="button" className="preset-search__clear" aria-label="Clear search" onClick={() => setQuery('')}>
                <X size={14} aria-hidden="true" />
              </button>
            )}
          </div>
          <div className="chip-row preset-cats" role="group" aria-label="Filter by material family">
            {PRESET_CATEGORIES.map((entry) => (
              <button
                key={entry.id}
                type="button"
                className={cn('chip', category === entry.id && 'is-active')}
                aria-pressed={category === entry.id}
                onClick={() => setCategory(entry.id)}
              >
                {entry.label}
                <span className="chip__count">
                  {entry.id === 'all' ? PRESETS.length : COUNTS[entry.id] ?? 0}
                </span>
              </button>
            ))}
          </div>
        </div>

        <p className="filter-count" role="status">
          Showing <strong>{filtered.length}</strong> of {PRESETS.length} looks
          {query.trim() ? <> for “{query.trim()}”</> : null}
        </p>

        {filtered.length === 0 ? (
          <div className="empty-state">
            <Search size={26} aria-hidden="true" />
            <span className="empty-state__title">No look matches that search</span>
            <p className="empty-state__desc">
              Try a broader word like “chrome”, “matte”, or “gold” — or clear the filters and browse all {PRESETS.length}.
            </p>
            <button type="button" className="btn btn--primary btn--sm" onClick={reset}>
              CLEAR FILTERS
            </button>
          </div>
        ) : (
          <div className="preset-grid">
            {filtered.map((preset) => (
              <PresetCard key={preset.id} preset={preset} />
            ))}
          </div>
        )}

        <section className="community-cta" aria-labelledby="presets-cta-title">
          <div>
            <span className="eyebrow">SAVE YOUR OWN</span>
            <h2 id="presets-cta-title" className="display display--md">
              Tweak one until it’s yours, then keep it.
            </h2>
            <p>
              The Finish panel lets you save the current material, tuning, lighting, and form as a custom look — stored on
              this device and ready in your next project.
            </p>
          </div>
          <div className="community-cta__actions">
            <Link to="/studio/new" className="btn btn--primary btn--lg">
              TRY A LOOK LIVE <ArrowRight size={15} aria-hidden="true" />
            </Link>
            <Link to="/projects/presets" className="btn btn--ghost btn--lg">
              MY SAVED LOOKS
            </Link>
          </div>
        </section>
      </Container>
    </PageShell>
  );
}
