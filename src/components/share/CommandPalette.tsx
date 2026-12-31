import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Search, Sparkles, X, Zap } from 'lucide-react';
import { cn } from '../../lib/utils';

// CSS for this component lives in src/styles/components.css (`.command-palette`).

/* ─────────────────────────────────────────────────────────────
   ⌘K / Ctrl+K Quick Tool Launcher
   Opens a retro OS 9 search window to fuzzy-jump across all tools,
   Showcase, Projects, or a random tool.
   ───────────────────────────────────────────────────────────── */

interface CommandItem {
  id: string;
  label: string;
  hint: string;
  to: string;
  icon: React.ReactNode;
  kicker?: string;
}

const COMMANDS: CommandItem[] = [
  {
    id: '3d-text',
    label: '3D Balloon Text',
    hint: 'Type a word, puff it into 3D',
    to: '/tools/3d-text',
    icon: <span className="command-icon command-icon--text">T</span>,
    kicker: 'TOOL 09',
  },
  {
    id: 'holo-card',
    label: '3D Holo Card',
    hint: 'Drop a photo, mint a foil card',
    to: '/tools/holo-card',
    icon: (
      <span className="command-icon command-icon--card" aria-hidden="true">
        <svg width="14" height="14" viewBox="0 0 24 24"><rect x="2" y="4" width="12" height="16" rx="2" fill="currentColor" stroke="currentColor" strokeWidth="2" strokeLinejoin="round"/><circle cx="5" cy="8" r="1.5" fill="#ffe500"/><circle cx="9" cy="14" r="1.5" fill="#ff7eb6"/></svg>
      </span>
    ),
    kicker: 'TOOL 10',
  },
  {
    id: 'doodle-3d',
    label: 'Doodle → 3D',
    hint: 'Draw and inflate your strokes',
    to: '/tools/doodle-3d',
    icon: (
      <span className="command-icon command-icon--doodle" aria-hidden="true">
        <svg width="14" height="14" viewBox="0 0 24 24"><path d="M3 19.5 L16.5 3" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/><path d="M21 15 L16.5 10.5 L18 9" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/></svg>
      </span>
    ),
    kicker: 'TOOL 11',
  },
  {
    id: '3d-coin',
    label: '3D Spinning Coin',
    hint: 'Mint a reeded-edge medal',
    to: '/tools/3d-coin',
    icon: (
      <span className="command-icon command-icon--coin" aria-hidden="true">
        <svg width="14" height="14" viewBox="0 0 24 24"><circle cx="12" cy="12" r="8" fill="currentColor" stroke="currentColor" strokeWidth="2"/><path d="M8 12 L16 12 M9.5 12 L14.5 12" fill="none" stroke="currentColor" strokeWidth="1.5" opacity="0.6"/></svg>
      </span>
    ),
    kicker: 'TOOL 12',
  },
  {
    id: '3d-disc',
    label: '3D Vinyl & CD',
    hint: 'Spin a record or Y2K jewel case',
    to: '/tools/3d-disc',
    icon: (
      <span className="command-icon command-icon--disc" aria-hidden="true">
        <svg width="14" height="14" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" strokeWidth="2"/><circle cx="12" cy="12" r="4" fill="none" stroke="currentColor" strokeWidth="1" opacity="0.5"/><path d="M12 3 L12 21 M3 12 L21 12" fill="none" stroke="currentColor" strokeWidth="1" opacity="0.4"/></svg>
      </span>
    ),
    kicker: 'TOOL 13',
  },
  {
    id: '3d-charm',
    label: '3D Puffy Keychain',
    hint: 'Wrap an icon in acrylic',
    to: '/tools/3d-charm',
    icon: (
      <span className="command-icon command-icon--charm" aria-hidden="true">
        <svg width="14" height="14" viewBox="0 0 24 24"><path d="M13 7 L18 12 L13 17" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"/><path d="M13 7 L17 7 L17 11" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"/><path d="M13 17 L17 17 L17 13" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"/></svg>
      </span>
    ),
    kicker: 'TOOL 14',
  },
  {
    id: 'svg-to-3d',
    label: 'SVG → 3D Studio',
    hint: 'Drop an SVG, extrude & export',
    to: '/tools/svg-to-3d',
    icon: <span className="command-icon command-icon--svg">S</span>,
    kicker: 'TOOL 01',
  },
  {
    id: 'showcase',
    label: 'Showcase',
    hint: 'Community works & remixes',
    to: '/showcase',
    icon: <Sparkles size={14} aria-hidden="true" />,
    kicker: 'COMMUNITY',
  },
  {
    id: 'projects',
    label: 'Projects',
    hint: 'Your saved drafts',
    to: '/projects',
    icon: <Zap size={14} aria-hidden="true" />,
    kicker: 'LIBRARY',
  },
];

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  onRandomTool?: () => void;
}

export function CommandPalette({ open, onClose, onRandomTool }: CommandPaletteProps) {
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);
  const [highlighted, setHighlighted] = useState(0);

  // Close with Escape.
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  useEffect(() => {
    if (inputRef.current) inputRef.current.focus();
  }, [open]);

  const filtered = useMemo(() => {
    const q = query.toLowerCase().trim();
    if (!q) return COMMANDS.slice(0, 6);
    return COMMANDS.filter(
      (item) =>
        item.label.toLowerCase().includes(q) || item.hint.toLowerCase().includes(q) || item.kicker?.toLowerCase().includes(q),
    );
  }, [query]);

  useEffect(() => {
    setHighlighted(0);
  }, [filtered]);

  const navigateTo = (to: string) => {
    onClose();
    navigate(to);
  };

  const handleKey = (event: React.KeyboardEvent) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      const target = filtered[highlighted] ?? filtered[0];
      if (target) navigateTo(target.to);
      return;
    }
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setHighlighted((prev) => Math.min(filtered.length - 1, prev + 1));
      return;
    }
    if (event.key === 'ArrowUp') {
      event.preventDefault();
      setHighlighted((prev) => Math.max(0, prev - 1));
      return;
    }
  };

  const openRandom = () => {
    onClose();
    onRandomTool?.();
  };

  return (
    <div
      className={cn('command-palette', open && 'is-open')}
      role="dialog"
      aria-modal="true"
      aria-label="Quick tool launcher"
    >
      <div className="command-palette__backdrop" onClick={onClose} />
      <div className="command-palette__window os-window os-window__bar--mint" aria-hidden="true">
        <div className="os-window__title">
          <div className="os-window__title-text">QUICK JUMP</div>
        </div>
        <div className="os-window__body" style={{ padding: 0 }}>
          <div className="command-palette__inner">
            <div className="command-palette__search">
              <Search size={14} aria-hidden="true" />
              <input
                ref={inputRef}
                className="command-palette__input"
                placeholder="Type a tool… (coin, can, qr, cassette, doodle)"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                onKeyDown={handleKey}
                autoFocus
              />
              {onRandomTool && (
                <button type="button" className="command-palette__random" title="Random tool" onClick={openRandom}>
                  <Sparkles size={13} aria-hidden="true" />
                </button>
              )}
              <button type="button" className="command-palette__close" title="Close" onClick={onClose}>
                <X size={13} aria-hidden="true" />
              </button>
            </div>

            <div className="command-palette__list">
              {filtered.length === 0 ? (
                <div className="command-palette__empty">No tools match “{query}”</div>
              ) : (
                filtered.map((item, index) => {
                  const active = index === highlighted;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      className={cn('command-palette__item', active && 'is-active')}
                      onClick={() => navigateTo(item.to)}
                      onMouseMove={() => setHighlighted(index)}
                    >
                      <span className="command-palette__item-icon">{item.icon}</span>
                      <div className="command-palette__item-text">
                        <div className="command-palette__item-label">{item.label}</div>
                        <div className="command-palette__item-hint">{item.hint}</div>
                      </div>
                      {item.kicker && (
                        <span className="command-palette__item-kicker">{item.kicker}</span>
                      )}
                      <ArrowRight size={12} aria-hidden="true" />
                    </button>
                  );
                })
              )}
              {query.trim() === '' && onRandomTool && (
                <button type="button" className="command-palette__random-item" onClick={openRandom}>
                  <svg width="13" height="13" viewBox="0 0 24 24" aria-hidden="true" style={{ display: 'block', marginRight: '6px' }}>
                    <rect x="2" y="2" width="20" height="20" rx="4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
                    <circle cx="7" cy="7" r="1.1" fill="currentColor" />
                    <circle cx="17" cy="17" r="1.1" fill="currentColor" />
                    <circle cx="12" cy="12" r="1.1" fill="currentColor" />
                  </svg>
                  OPEN RANDOM TOOL
                </button>
              )}
            </div>
            <div className="command-palette__footer" aria-hidden="true">
              ↑↓ Navigate · ↵ Open · Esc Close
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
