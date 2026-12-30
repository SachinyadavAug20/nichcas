import type { HTMLAttributes, ReactNode } from 'react';
import { cn } from '../../lib/utils';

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
  ...rest
}: OSWindowProps) {
  const tapePosition = tape === true ? 'tl' : tape || null;

  return (
    <Tag className={cn('os-window', className)} {...rest}>
      {tapePosition && <span className={cn('os-tape', `os-tape--${tapePosition}`)} aria-hidden="true" />}
      <header className={cn('os-window__bar', `os-window__bar--${tone}`)}>
        <div className="os-window__title">
          <span className="os-window__title-text">{title}</span>
          {titleMeta && <span className="os-window__meta">{titleMeta}</span>}
        </div>
        {controls && (
          <div className="os-window__controls" aria-hidden={!onClose && !onMinimize && !onExpand}>
            {onMinimize ? (
              <button type="button" className="win-ctrl win-ctrl--min" aria-label="Minimize window" onClick={onMinimize}>
                <MinGlyph />
              </button>
            ) : (
              <span className="win-ctrl win-ctrl--min" aria-hidden="true">
                <MinGlyph />
              </span>
            )}
            {onExpand ? (
              <button type="button" className="win-ctrl win-ctrl--max" aria-label="Expand window" onClick={onExpand}>
                <MaxGlyph />
              </button>
            ) : (
              <span className="win-ctrl win-ctrl--max" aria-hidden="true">
                <MaxGlyph />
              </span>
            )}
            {onClose ? (
              <button type="button" className="win-ctrl win-ctrl--close" aria-label="Close window" onClick={onClose}>
                <CloseGlyph />
              </button>
            ) : (
              <span className="win-ctrl win-ctrl--close" aria-hidden="true">
                <CloseGlyph />
              </span>
            )}
          </div>
        )}
      </header>
      <div className={cn('os-window__body', noPadding && 'os-window__body--flush', bodyClassName)}>{children}</div>
      {footer && <footer className="os-window__footer">{footer}</footer>}
    </Tag>
  );
}
