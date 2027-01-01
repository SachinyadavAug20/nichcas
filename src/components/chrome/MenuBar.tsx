import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  Box,
  ChevronDown,
  Film,
  Image as ImageIcon,
  Menu,
  Music2,
  Palette,
  Sparkles,
  Ticket,
  Type,
  Zap,
  X,
  Link2,
} from 'lucide-react';
import { BrandLogo } from '../brand/BrandLogo';
import { Pill } from '../ui/Pill';
import { useSession } from '../../store/useSession';
import { cn } from '../../lib/utils';
import { isSfxEnabled, playSfx, setSfxEnabled } from '../../lib/soundFx';

function SpeakerIcon({ on }: { on: boolean }) {
  return (
    <svg viewBox="0 0 16 16" width="15" height="15" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M2.2 5.8h2.1L7 3.4v9.2l-2.7-2.4H2.2z" fill="currentColor" stroke="currentColor" />
      {on ? (
        <>
          <path d="M9.3 5.3a3.6 3.6 0 0 1 0 5.4" />
          <path d="M11.4 3.4a6.2 6.2 0 0 1 0 9.2" />
        </>
      ) : (
        <>
          <path d="M9.6 6.1 13.4 9.9" />
          <path d="M13.4 6.1 9.6 9.9" />
        </>
      )}
    </svg>
  );
}

function DiceIcon() {
  return (
    <svg viewBox="0 0 16 16" width="15" height="15" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round">
      <rect x="2.2" y="2.2" width="11.6" height="11.6" rx="2.4" />
      <circle cx="5.4" cy="5.4" r="1" fill="currentColor" stroke="none" />
      <circle cx="10.6" cy="10.6" r="1" fill="currentColor" stroke="none" />
      <circle cx="8" cy="8" r="1" fill="currentColor" stroke="none" />
      <circle cx="10.6" cy="5.4" r="1" fill="currentColor" stroke="none" />
      <circle cx="5.4" cy="10.6" r="1" fill="currentColor" stroke="none" />
    </svg>
  );
}

const TOOL_ICONS: Record<string, typeof Box> = {
  '/tools/svg-to-3d': Box,
  '/tools/shader-lab': Sparkles,
  '/tools/dither-lab': Film,
  '/tools/mockup-stage': ImageIcon,
  '/tools/kinetic-type': Type,
  '/tools/pixel-forge': Zap,
  '/tools/texture-lab': Palette,
  '/tools/palette-lab': Sparkles,
  '/tools/3d-text': Type,
  '/tools/holo-card': ImageIcon,
  '/tools/doodle-3d': Zap,
  '/tools/3d-coin': Box,
  '/tools/3d-disc': Film,
  '/tools/3d-charm': Palette,
  '/tools/3d-cassette': Music2,
  '/tools/3d-capsule': Box,
  '/tools/3d-ticket': Ticket,
  '/tools/3d-polaroid': ImageIcon,
  '/tools/3d-can': Zap,
  '/tools/3d-qr': Link2,
};

const TOOL_LINKS = [
  { to: '/tools/svg-to-3d', title: 'SVG → 3D', note: 'LIVE · Tool 01', live: true },
  { to: '/tools/shader-lab', title: 'Shader Lab', note: 'LIVE · Tool 02', live: true },
  { to: '/tools/dither-lab', title: 'Dither Lab', note: 'LIVE · Tool 03', live: true },
  { to: '/tools/mockup-stage', title: 'Mockup Stage', note: 'LIVE · Tool 04', live: true },
  { to: '/tools/kinetic-type', title: 'Kinetic Type', note: 'LIVE · Tool 05', live: true },
  { to: '/tools/pixel-forge', title: 'Pixel Forge', note: 'LIVE · Tool 06', live: true },
  { to: '/tools/texture-lab', title: 'Texture Lab', note: 'LIVE · Tool 07', live: true },
  { to: '/tools/palette-lab', title: 'Palette Lab', note: 'LIVE · Tool 08', live: true },
  { to: '/tools/3d-text', title: '3D Balloon Text', note: 'LIVE · Tool 09', live: true },
  { to: '/tools/holo-card', title: '3D Holo Card', note: 'LIVE · Tool 10', live: true },
  { to: '/tools/doodle-3d', title: 'Doodle → 3D', note: 'LIVE · Tool 11', live: true },
  { to: '/tools/3d-coin', title: '3D Spinning Coin', note: 'LIVE · Tool 12', live: true },
  { to: '/tools/3d-disc', title: '3D Vinyl & CD', note: 'LIVE · Tool 13', live: true },
  { to: '/tools/3d-charm', title: '3D Puffy Keychain', note: 'LIVE · Tool 14', live: true },
  { to: '/tools/3d-cassette', title: '3D Cassette & Mixtape', note: 'LIVE · Tool 15', live: true },
  { to: '/tools/3d-capsule', title: '3D Snowglobe & Gachapon', note: 'LIVE · Tool 16', live: true },
  { to: '/tools/3d-ticket', title: '3D Holo Ticket & Receipt', note: 'LIVE · Tool 17', live: true },
  { to: '/tools/3d-polaroid', title: '3D Polaroid Stack', note: 'LIVE · Tool 18', live: true },
  { to: '/tools/3d-can', title: '3D Soda & Energy Can', note: 'LIVE · Tool 19', live: true },
  { to: '/tools/3d-qr', title: '3D Scannable QR Sculpture', note: 'LIVE · Tool 20', live: true },
];

const NAV_LINKS = [
  { to: '/showcase', label: 'Showcase' },
  { to: '/pricing', label: 'Pricing' },
  { to: '/docs', label: 'Docs' },
];

export function MenuBar() {
  const [toolsOpen, setToolsOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [sfxOn, setSfxOn] = useState(() => isSfxEnabled());
  const toolsRef = useRef<HTMLDivElement>(null);
  const brandRef = useRef<HTMLAnchorElement>(null);
  const location = useLocation();
  const navigate = useNavigate();
  const handle = useSession((state) => state.handle);
  const plan = useSession((state) => state.plan);

  const clickBrand = useCallback(() => {
    playSfx('click');
    setToolsOpen(false);
    // Bounce micro-interaction handled via CSS on the brand element.
    const el = brandRef.current;
    if (el) {
      el.style.animation = 'none';
      el.offsetHeight; // force reflow
      el.style.animation = 'brand-bounce 520ms var(--ease-snap)';
    }
    navigate('/');
  }, [navigate]);

  const toggleSfx = useCallback(() => {
    const next = !sfxOn;
    setSfxOn(next);
    setSfxEnabled(next);
    if (next) playSfx('pop');
  }, [sfxOn]);

  const openRandomTool = useCallback(() => {
    playSfx('click');
    const tools = TOOL_LINKS.map((tool) => tool.to);
    const pick = tools[Math.floor(Math.random() * tools.length)];
    setToolsOpen(false);
    navigate(pick);
  }, [navigate]);

  useEffect(() => {
    setToolsOpen(false);
    setMobileOpen(false);
  }, [location.pathname, location.search]);

  useEffect(() => {
    if (!toolsOpen) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!toolsRef.current?.contains(event.target as Node)) setToolsOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setToolsOpen(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [toolsOpen]);

  useEffect(() => {
    if (!mobileOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMobileOpen(false);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [mobileOpen]);

  const handleSignIn = () => {
    playSfx('click');
    setMobileOpen(false);
    const redirect = encodeURIComponent(location.pathname + location.search);
    navigate(`/login?redirect=${redirect}`);
  };

  const openSearch = () => {
    playSfx('click');
    const event = new KeyboardEvent('keydown', { key: 'k', metaKey: true, ctrlKey: true, bubbles: true, cancelable: true });
    window.dispatchEvent(event);
  };

  return (
    <header className="menubar">
      <div className="menubar__left">
        <BrandLogo
          className={cn('menubar__brand', 'brand-clickable')}
          ref={brandRef}
          size={22}
          framed
          onClick={clickBrand}
        />
        <nav className="menubar__nav" aria-label="Primary">
          <div className="menubar__dropdown" ref={toolsRef}>
            <button
              type="button"
              className={cn('menubar__item menubar__tools-btn', toolsOpen && 'is-open')}
              aria-expanded={toolsOpen}
              aria-haspopup="menu"
              onClick={() => {
                playSfx('click');
                setToolsOpen((open) => !open);
              }}
            >
              Tools
              <ChevronDown size={11} strokeWidth={2.6} aria-hidden="true" />
            </button>
            {toolsOpen && (
              <div className="tools-menu" role="menu" aria-label="NIHCAS tools">
                <div className="tools-menu__head">
                  <span>THE SUITE</span>
                  <span className="tools-menu__count">{TOOL_LINKS.length} TOOLS</span>
                </div>
                {TOOL_LINKS.map((tool) => {
                  const Icon = TOOL_ICONS[tool.to] ?? Box;
                  return (
                    <Link key={tool.to} to={tool.to} className="tools-menu__item" role="menuitem" onClick={() => playSfx('click')}>
                      <span className={cn('tools-menu__icon', tool.live && 'tools-menu__icon--live')}>
                        <Icon size={16} aria-hidden="true" />
                      </span>
                      <span className="tools-menu__text">
                        <strong>{tool.title}</strong>
                        <small>{tool.note}</small>
                      </span>
                      <span className={cn('tools-menu__status', tool.live ? 'is-live' : '')}>
                        {tool.live ? 'OPEN' : 'SOON'}
                      </span>
                    </Link>
                  );
                })}
                <Link to="/tools" className="tools-menu__all" role="menuitem" onClick={() => playSfx('click')}>
                  SEE ALL TOOLS <span aria-hidden="true">→</span>
                </Link>
              </div>
            )}
          </div>
          {NAV_LINKS.map((link) => (
            <NavLink
              key={link.to}
              to={link.to}
              className={({ isActive }) => cn('menubar__item', isActive && 'is-active')}
              onClick={() => playSfx('click')}
            >
              {link.label}
            </NavLink>
          ))}
        </nav>
        <button
          type="button"
          className="menubar__mobile-toggle"
          aria-expanded={mobileOpen}
          aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
          onClick={() => {
            playSfx('click');
            setMobileOpen((open) => !open);
          }}
        >
          {mobileOpen ? <X size={14} aria-hidden="true" /> : <Menu size={14} aria-hidden="true" />}
          <span>MENU</span>
        </button>
      </div>

      <div className="menubar__center">
        <button
          type="button"
          className="menubar__search"
          aria-label="Open tool search (⌘K)"
          onClick={openSearch}
        >
          <span className="menubar__search-label">Search 20 tools…</span>
          <span className="menubar__search-kbd">⌘K</span>
        </button>
        <button
          type="button"
          className={cn('menubar__sfx', sfxOn && 'menubar__sfx--on')}
          aria-label={sfxOn ? 'Sound effects on' : 'Sound effects off'}
          aria-pressed={sfxOn}
          title={sfxOn ? 'SFX On' : 'SFX Off'}
          onClick={toggleSfx}
        >
          <SpeakerIcon on={sfxOn} />
        </button>
        <button
          type="button"
          className="menubar__sfx menubar__dice"
          aria-label="Surprise tool — open a random tool"
          title="Surprise tool"
          onClick={openRandomTool}
        >
          <DiceIcon />
        </button>
      </div>

      <div className="menubar__right">
        <div className="menubar__telemetry" aria-label="Runtime status">
          <Pill tone="lilac" className="menubar__pill menubar__pill--v">
            v1.0
          </Pill>
          <Pill tone="yellow" className="menubar__pill">
            60FPS
          </Pill>
          <Pill tone="mint" className="menubar__pill">
            LOCAL GPU
          </Pill>
        </div>
        {handle ? (
          <Link to="/settings" className="menubar__user" aria-label={`Signed in as @${handle}. Open settings`} onClick={() => playSfx('click')}>
            <span className="menubar__avatar" aria-hidden="true">
              {handle.slice(0, 1).toUpperCase()}
            </span>
            <span className="menubar__handle">@{handle}</span>
            {plan !== 'free' && <span className="menubar__plan">PRO</span>}
          </Link>
        ) : (
          <button type="button" className="menubar__signin" onClick={handleSignIn}>
            Sign In
          </button>
        )}
      </div>

      {mobileOpen && (
        <>
          <button
            type="button"
            className="menubar__scrim"
            aria-label="Close menu"
            tabIndex={-1}
            onClick={() => setMobileOpen(false)}
          />
          <div className="mobile-menu" aria-label="Mobile navigation">
            <div className="mobile-menu__section">
              <span className="mobile-menu__label">EXPLORE</span>
              <Link to="/showcase" onClick={() => playSfx('click')}>Showcase</Link>
              <Link to="/pricing" onClick={() => playSfx('click')}>Pricing</Link>
              <Link to="/docs" onClick={() => playSfx('click')}>Docs</Link>
              <Link to="/tools" onClick={() => playSfx('click')}>All tools</Link>
              <Link to="/desktop" onClick={() => playSfx('click')}>Desktop mode</Link>
            </div>
            <div className="mobile-menu__section">
              <span className="mobile-menu__label">TOOLS</span>
              {TOOL_LINKS.map((tool) => (
                <Link key={tool.to} to={tool.to} className="mobile-menu__tool" onClick={() => playSfx('click')}>
                  <span>{tool.title}</span>
                  <span className={cn('mobile-menu__tag', tool.live && 'is-live')}>{tool.live ? 'LIVE' : 'SOON'}</span>
                </Link>
              ))}
            </div>
            {handle ? (
              <div className="mobile-menu__account">
                <Link to="/projects" className="btn btn--ghost btn--sm" onClick={() => playSfx('click')}>
                  MY PROJECTS
                </Link>
                <Link to="/settings" className="btn btn--primary btn--sm" onClick={() => playSfx('click')}>
                  SETTINGS
                </Link>
              </div>
            ) : (
              <button type="button" className="btn btn--primary mobile-menu__cta" onClick={handleSignIn}>
                SIGN IN TO NIHCAS
              </button>
            )}
          </div>
        </>
      )}
    </header>
  );
}
