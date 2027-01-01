import { Suspense, lazy, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Check } from 'lucide-react';
import { PageShell, Container } from '../components/chrome/PageShell';
import { OSWindow } from '../components/ui/OSWindow';
import { Sticker } from '../components/ui/Sticker';
import { usePageTitle } from '../lib/hooks';
import { getPreset } from '../lib/presets';
import { PEAHEN_SVG } from '../lib/sampleSvgs';
import { DEFAULT_CAMERA } from '../lib/studioTypes';
import type { NihcasScene } from '../lib/three/NihcasScene';
import { cn } from '../lib/utils';
import { playSfx } from '../lib/soundFx';
import { HomeRest } from './HomeRest';

const Svg3DViewportLazy = lazy(() => import('../components/three/Svg3DViewport').then((m) => ({ default: m.Svg3DViewport })));
const HomeRestLazy = lazy(() => import('./HomeRest').then((m) => ({ default: m.HomeRest })));

const HERO_TABS = [
  { id: 'bubblegum-chrome', label: 'PEAHEN 3D' },
  { id: 'acid-slime', label: 'ACID SLIME' },
  { id: 'brushed-gold', label: 'BRUSHED GOLD' },
  { id: 'optical-glass', label: 'OPTICAL GLASS' },
] as const;

const HERO_BACKDROPS = [
  { id: 'violet', bg: '#1a0d2e', glow: '#4d2c8f' },
  { id: 'obsidian', bg: '#0b0712', glow: '#2a1450' },
  { id: 'lilac', bg: '#e9defc', glow: '#c9b2f6' },
  { id: 'light', bg: '#ffffff', glow: '#f1ecff' },
] as const;

type HeroBackdrop = (typeof HERO_BACKDROPS)[number]['id'];

export function HomePage() {
  usePageTitle('NIHCAS');
  const navigate = useNavigate();
  const [activeLookId, setActiveLookId] = useState<string>('bubblegum-chrome');
  const activeLook = getPreset(activeLookId);
  const [heroPlaying, setHeroPlaying] = useState(true);
  const [heroBackdrop, setHeroBackdrop] = useState<HeroBackdrop>('violet');
  const heroSceneRef = useRef<NihcasScene | null>(null);

  const openSurpriseTool = () => {
    playSfx('chime');
    navigate('/tools/svg-to-3d');
  };

  const openCommandPalette = () => {
    playSfx('click');
    window.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'k', metaKey: true, ctrlKey: true, bubbles: true, cancelable: true }),
    );
  };

  const resetHeroCamera = () => {
    heroSceneRef.current?.resetCamera();
    playSfx('pop');
  };

  const applyLook = (id: string) => {
    setActiveLookId(id);
    playSfx('pop');
  };

  return (
    <PageShell>
      {/* ── Hero ─────────────────────────────────────────────── */}
      <section className="home-hero">
        <Container>
          <div className="home-hero__grid">
            <div className="home-hero__copy">
              <div className="home-hero__eyebrow-row">
                <span className="eyebrow">STICKER-PACK OS 9</span>
                <span className="home-hero__eyebrow-chip mono">LOCAL GPU · NO UPLOADS</span>
              </div>
              <h1 className="home-hero__title display">
                <span className="line">
                  <span className="home-hero__hl home-hero__hl--mint">20 CREATIVE TOOLS.</span>
                </span>
                <span className="line">
                  <span className="home-hero__hl home-hero__hl--pink">ZERO CLOUD.</span>
                </span>
              </h1>
              <p className="home-hero__lead lead">
                <span className="home-hero__lead-line">Extrude SVGs, spin 3D toys, dither pixels, and export real files.</span>
                <span className="home-hero__lead-line">Everything renders on your GPU — nothing ever leaves this tab.</span>
              </p>
              <div className="home-hero__ctas">
                <Link to="/studio" className="btn btn--primary btn--lg home-hero__cta-primary">
                  OPEN WORKBENCH →
                </Link>
                <button type="button" className="btn btn--ghost btn--lg" onClick={openSurpriseTool}>
                  <svg viewBox="0 0 16 16" width="15" height="15" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round">
                    <rect x="2.2" y="2.2" width="11.6" height="11.6" rx="2.4" />
                    <circle cx="5.4" cy="5.4" r="1" fill="currentColor" stroke="none" />
                    <circle cx="10.6" cy="10.6" r="1" fill="currentColor" stroke="none" />
                    <circle cx="8" cy="8" r="1" fill="currentColor" stroke="none" />
                  </svg>
                  SURPRISE TOOL
                </button>
                <button
                  type="button"
                  className="home-hero__cmdk"
                  onClick={openCommandPalette}
                  aria-label="Open quick jump palette (⌘K)"
                >
                  <span className="kbd">⌘K</span>
                  <span className="home-hero__cmdk-label">QUICK JUMP</span>
                </button>
              </div>
              <ul className="home-hero__meta">
                <li>
                  <Check size={13} strokeWidth={3} aria-hidden="true" /> No account needed
                </li>
                <li>
                  <Check size={13} strokeWidth={3} aria-hidden="true" /> 1 free export
                </li>
                <li>
                  <Check size={13} strokeWidth={3} aria-hidden="true" /> Files never leave your device
                </li>
              </ul>
            </div>

            <div className="home-hero__stage">
              <Sticker className="home-hero__float home-hero__float--a" tone="yellow" shape="pill" rotate={6} draggable>
                60 FPS LOOP
              </Sticker>
              <Sticker className="home-hero__float home-hero__float--b" tone="lilac" shape="pill" rotate={-5} draggable>
                SVG → 3D
              </Sticker>
              <div className="home-hero__badge" aria-hidden="true">
                <span>
                  1 FREE
                  <br />
                  EXPORT
                </span>
              </div>
              <OSWindow
                className="home-hero__window"
                title="studio.app"
                titleMeta={`peahen / ${activeLook.id}`}
                tone="mint"
                tape="tl"
                noPadding
                bodyClassName="home-hero__window-body"
                footer={
                  <>
                    <span className="mono">● LIVE WEBGL 2 · DRAG TO ORBIT</span>
                    <span className="mono">GLB · PNG · MP4</span>
                  </>
                }
              >
                <div className="home-hero__tabs" role="tablist" aria-label="Hero 3D Peahen looks">
                  {HERO_TABS.map((tab) => {
                    const active = activeLookId === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        className={cn('home-hero__tab', active && 'is-active')}
                        onClick={() => applyLook(tab.id)}
                      >
                        {tab.label}
                      </button>
                    );
                  })}
                  <span className="home-hero__tabs-meta mono">LIVE 3D</span>
                </div>
                <Suspense fallback={<div className="home-hero__viewport" style={{ minHeight: 300 }} />}>
                  <Svg3DViewportLazy
                    className="home-hero__viewport"
                    svg={PEAHEN_SVG}
                    materialId={activeLook.materialId}
                    tuning={activeLook.tuning}
                    lighting={activeLook.lighting}
                    geometry={activeLook.geometry}
                    motion={{ type: 'spin', duration: 10, playing: heroPlaying }}
                    camera={{ ...DEFAULT_CAMERA, preset: 'hero' }}
                    guide="1:1"
                    stage={heroBackdrop}
                    onReady={(scene) => {
                      heroSceneRef.current = scene;
                    }}
                    ariaLabel="Live 3D preview of the NIHCAS peahen"
                  >
                    <div className="stage-microbar home-hero__microbar" role="toolbar" aria-label="Hero stage controls">
                      <button type="button" className="stage-microbar__btn" title="Reset camera (R)" onClick={resetHeroCamera}>
                        <svg viewBox="0 0 16 16" width="13" height="13" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M3.2 8a4.8 4.8 0 1 0 1.4-3.4" />
                          <path d="M2.4 2.8v2.9h2.9" />
                        </svg>
                        <span>Reset Cam (R)</span>
                      </button>
                      <button
                        type="button"
                        className="stage-microbar__btn"
                        title="Pause / play loop (Space)"
                        aria-pressed={!heroPlaying}
                        onClick={() => setHeroPlaying((value) => !value)}
                      >
                        {heroPlaying ? (
                          <svg viewBox="0 0 16 16" width="13" height="13" aria-hidden="true" fill="currentColor">
                            <rect x="3.5" y="3" width="3.2" height="10" rx="0.6" />
                            <rect x="9.3" y="3" width="3.2" height="10" rx="0.6" />
                          </svg>
                        ) : (
                          <svg viewBox="0 0 16 16" width="13" height="13" aria-hidden="true" fill="currentColor">
                            <path d="M4.5 3.2 12.5 8l-8 4.8z" />
                          </svg>
                        )}
                        <span>{heroPlaying ? 'Pause' : 'Play'} (Space)</span>
                      </button>
                      <div className="stage-microbar__dots" role="group" aria-label="Stage backdrop">
                        {HERO_BACKDROPS.map((option) => (
                          <button
                            key={option.id}
                            type="button"
                            className={cn('stage-microbar__dot', heroBackdrop === option.id && 'is-active')}
                            style={{ background: `linear-gradient(135deg, ${option.glow}, ${option.bg})` }}
                            aria-label={`Backdrop ${option.id}`}
                            aria-pressed={heroBackdrop === option.id}
                            title={`Backdrop: ${option.id}`}
                            onClick={() => setHeroBackdrop(option.id)}
                          />
                        ))}
                      </div>
                      <span className="stage-microbar__live">
                        <span className="stage-microbar__live-dot" aria-hidden="true" />
                        LIVE WEBGL2 · 60FPS
                      </span>
                    </div>
                  </Svg3DViewportLazy>
                </Suspense>
                <div className="home-hero__tool-switch">
                  <span className="mono home-hero__tool-label">TOOLS</span>
                  <Link to="/tools/svg-to-3d" className="home-hero__tool-chip">SVG → 3D</Link>
                  <Link to="/tools/shader-lab" className="home-hero__tool-chip">SHADER</Link>
                  <Link to="/tools/dither-lab" className="home-hero__tool-chip">DITHER</Link>
                  <Link to="/tools/kinetic-type" className="home-hero__tool-chip">KINETIC</Link>
                </div>
              </OSWindow>
            </div>
          </div>
        </Container>
      </section>

      <Suspense fallback={null}>
        <HomeRestLazy
          activeLookId={activeLookId}
          applyLook={applyLook}
          heroPlaying={heroPlaying}
          setHeroPlaying={setHeroPlaying}
          heroBackdrop={heroBackdrop}
          setHeroBackdrop={(v) => setHeroBackdrop(v as HeroBackdrop)}
          heroSceneRef={heroSceneRef}
        />
      </Suspense>
    </PageShell>
  );
}
