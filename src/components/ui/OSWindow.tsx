import { useCallback, useEffect, useId, useRef, useState, type HTMLAttributes, type ReactNode } from 'react';
import { X, ExternalLink, RotateCcw } from 'lucide-react';
import { cn } from '../../lib/utils';
import { playSfx } from '../../lib/soundFx';
import { useDockStore } from '../../store/useDockStore';

export type WindowTone = 'mint' | 'yellow' | 'lilac' | 'ink' | 'cream' | 'pink';

export interface OSWindowProps extends Omit<HTMLAttributes<HTMLDivElement>, 'title'> {
  title: ReactNode;
  titleMeta?: ReactNode;
  tone?: WindowTone;
  tape?: boolean | 'tl' | 'tr' | 'br' | 'bl';
  bodyClassName?: string;
  noPadding?: boolean;
  controls?: boolean;
  onClose?: () => void;
  onMinimize?: () => void;
  onExpand?: () => void;
  footer?: ReactNode;
  as?: 'div' | 'section' | 'article' | 'aside';
  /** Optional id used to register this window in the global minimized restore dock. */
  dockId?: string;
  /** Label shown on the restore-dock pill when this window is closed. */
  dockLabel?: string;
}

function CloseGlyph() {
  return (
    <svg viewBox="0 0 8 8" width="8" height="8" aria-hidden="true">
      <path d="M1 1 L7 7 M7 1 L1 7" stroke="currentColor" strokeWidth="1.6" strokeLinecap="square" />
    </svg>
  );
}

function MinGlyph() {
  return (
    <svg viewBox="0 0 8 8" width="8" height="8" aria-hidden="true">
      <path d="M1 6.5 H7" stroke="currentColor" strokeWidth="1.6" strokeLinecap="square" />
    </svg>
  );
}

function MaxGlyph() {
  return (
    <svg viewBox="0 0 8 8" width="8" height="8" aria-hidden="true">
      <rect x="1.2" y="1.2" width="5.6" height="5.6" fill="none" stroke="currentColor" strokeWidth="1.5" />
    </svg>
  );
}

/**
 * The OS 9 window primitive: 2px ink border, hard offset shadow, pinstriped
 * title bar, and square window controls.
 *
 * Interactive chrome:
 *  • `—` WindowShade — collapses the body into the pinstriped title bar.
 *  • `□` Theater Maximize — full-viewport focus mode (Esc or □ restores).
 *  • `×` Close — calls onClose and registers the window in the restore dock.
 */
export function OSWindow({
  title,
  titleMeta,
  tone = 'mint',
  tape = false,
  bodyClassName,
  noPadding = false,
  controls = true,
  onClose,
  onMinimize,
  onExpand,
  footer,
  className,
  children,
  as: Tag = 'section',
  dockId,
  dockLabel,
  ...rest
}: OSWindowProps) {
  const tapePosition = tape === true ? 'tl' : tape || null;
  const wrapperRef = useRef<HTMLDivElement>(null);
  const [shaded, setShaded] = useState(false);
  const [maximized, setMaximized] = useState(false);
  const [closed, setClosed] = useState(false);
  const [hovered, setHovered] = useState(false);
  const reactId = useId();
  const fallbackDockId = dockId ?? `os-win-${reactId.replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const windowLabel = dockLabel ?? (typeof title === 'string' ? title : 'Window');

  const toggleShade = useCallback(() => {
    playSfx('pop');
    setShaded((prev) => !prev);
  }, []);

  const toggleMax = useCallback(() => {
    playSfx('pop');
    setMaximized((prev) => !prev);
  }, []);

  const handleClose = useCallback(() => {
    playSfx('click');
    if (onClose) {
      if (dockId) {
        const store = useDockStore.getState();
        if (!store.isMinimized(dockId)) {
          store.minimize({
            id: dockId,
            label: windowLabel,
            tone,
            onRestore: () => {
              setMaximized(false);
              setShaded(false);
              onClose();
            },
          });
        }
      }
      onClose();
      return;
    }
    // Uncontrolled windows close into the OS 9 restore dock and can be popped
    // back open from the bottom pill.
    const store = useDockStore.getState();
    if (!store.isMinimized(fallbackDockId)) {
      store.minimize({
        id: fallbackDockId,
        label: windowLabel,
        tone,
        onRestore: () => {
          setMaximized(false);
          setShaded(false);
          setClosed(false);
        },
      });
    }
    setMaximized(false);
    setClosed(true);
  }, [onClose, dockId, fallbackDockId, windowLabel, tone]);

  // Esc exits theater mode from anywhere on the page.
  useEffect(() => {
    if (!maximized) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        playSfx('pop');
        setMaximized(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [maximized]);

  // Double-click the pinstripe title bar to shade / unshade (classic OS 9 WindowShade).
  const handleTitleDblClick = useCallback(() => {
    toggleShade();
  }, [toggleShade]);

  if (closed) return null;

  const restoreTooltip = shaded ? 'Unshade' : 'Shade';
  const maxTooltip = maximized ? 'Restore' : 'Maximize';

  const isFront = maximized;

  const windowClasses = cn('os-window', className, shaded && 'os-window--shaded', maximized && 'os-window--max');

  const bodyStyle: React.CSSProperties = shaded ? { display: 'none' } : {};

  // Theater mode: render full-viewport overlay outside normal DOM flow.
  if (maximized && controls) {
    return (
      <>
        {tapePosition && <span className={cn('os-tape', `os-tape--${tapePosition}`)} aria-hidden="true" />}
        <div
          ref={wrapperRef}
          className={cn('os-window os-window--max os-window--theater', className)}
          onPointerEnter={() => setHovered(true)}
          onPointerLeave={() => setHovered(false)}
          {...rest}
        >
          <button
            type="button"
            className="os-window__theater-backdrop"
            aria-label="Exit theater mode"
            onClick={toggleMax}
          />
          <header
            className={cn('os-window__bar', `os-window__bar--${tone}`)}
            onDoubleClick={handleTitleDblClick}
            onPointerEnter={() => setHovered(true)}
            onPointerLeave={() => setHovered(false)}
          >
            <div className="os-window__title">
              <span className="os-window__title-text">{title}</span>
              {titleMeta && <span className="os-window__meta">{titleMeta}</span>}
            </div>
            <div className="os-window__controls">
              <button
                type="button"
                className="win-ctrl win-ctrl--min"
                aria-label={restoreTooltip}
                title={restoreTooltip}
                onClick={toggleShade}
              >
                <MinGlyph />
              </button>
              <button
                type="button"
                className="win-ctrl win-ctrl--max"
                aria-label={maxTooltip}
                title={maxTooltip}
                onClick={toggleMax}
              >
                <RotateCcw size={8} aria-hidden="true" />
              </button>
              <button
                type="button"
                className="win-ctrl win-ctrl--close"
                aria-label="Close window"
                title="Close"
                onClick={handleClose}
              >
                <CloseGlyph />
              </button>
            </div>
          </header>
          <div className={cn('os-window__body', noPadding && 'os-window__body--flush', bodyClassName)} style={bodyStyle}>
            {children}
          </div>
          {footer && <footer className="os-window__footer">{footer}</footer>}
          <div className="os-window__theater-hint" aria-hidden={!hovered}>
            <span>Esc to restore · <span className="mono">□ Restore</span></span>
            {dockId && <span className="os-window__dock-tag">DOCKED: {dockId}</span>}
          </div>
        </div>
      </>
    );
  }

  return (
    <Tag
      ref={wrapperRef}
      className={cn('os-window', className)}
      {...rest}
    >
      {tapePosition && <span className={cn('os-tape', `os-tape--${tapePosition}`)} aria-hidden="true" />}

      <header
        className={cn('os-window__bar', `os-window__bar--${tone}`)}
        onDoubleClick={handleTitleDblClick}
        onPointerEnter={() => setHovered(true)}
        onPointerLeave={() => setHovered(false)}
      >
        <div className="os-window__title">
          <span className="os-window__title-text">{title}</span>
          {titleMeta && <span className="os-window__meta">{titleMeta}</span>}
        </div>
        {controls && (
          <div className="os-window__controls">
            <button
              type="button"
              className="win-ctrl win-ctrl--min"
              aria-label={restoreTooltip}
              title={restoreTooltip}
              onClick={toggleShade}
            >
              <MinGlyph />
            </button>
            <button
              type="button"
              className="win-ctrl win-ctrl--max"
              aria-label={maxTooltip}
              title={maxTooltip}
              onClick={toggleMax}
            >
              <MaxGlyph />
            </button>
            <button
              type="button"
              className="win-ctrl win-ctrl--close"
              aria-label="Close window"
              title="Close"
              onClick={handleClose}
            >
              <CloseGlyph />
            </button>
          </div>
        )}
      </header>
      <div className={cn('os-window__body', noPadding && 'os-window__body--flush', bodyClassName)} style={bodyStyle}>
        {children}
      </div>
      {footer && <footer className="os-window__footer">{footer}</footer>}
    </Tag>
  );
}
