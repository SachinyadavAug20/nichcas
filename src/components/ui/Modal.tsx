import { useEffect, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { cn } from '../../lib/utils';
import type { WindowTone } from './OSWindow';

export interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  meta?: ReactNode;
  tone?: WindowTone;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  children: ReactNode;
  footer?: ReactNode;
  /** When false, Escape and backdrop clicks will not dismiss (e.g. while exporting). */
  dismissible?: boolean;
}

export function Modal({ open, onClose, title, meta, tone = 'mint', size = 'md', children, footer, dismissible = true }: ModalProps) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const restoreRef = useRef<Element | null>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!open) return;
    restoreRef.current = document.activeElement;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const focusTimer = window.setTimeout(() => {
      const node = dialogRef.current;
      if (!node) return;
      const first = node.querySelector<HTMLElement>(
        'input:not([type="hidden"]), textarea, select, button:not([data-modal-skip]), [href], [tabindex]:not([tabindex="-1"])',
      );
      (first ?? node).focus();
    }, 30);

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        if (dismissible) {
          event.preventDefault();
          onCloseRef.current();
        }
        return;
      }
      if (event.key !== 'Tab') return;
      const node = dialogRef.current;
      if (!node) return;
      const focusables = Array.from(
        node.querySelectorAll<HTMLElement>(
          'input:not([type="hidden"]):not([disabled]), textarea:not([disabled]), select:not([disabled]), button:not([disabled]), [href], [tabindex]:not([tabindex="-1"])',
        ),
      ).filter((el) => el.offsetParent !== null);
      if (focusables.length === 0) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', onKeyDown);

    return () => {
      window.clearTimeout(focusTimer);
      document.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = previousOverflow;
      const restore = restoreRef.current;
      if (restore instanceof HTMLElement && document.contains(restore)) restore.focus();
    };
  }, [open, dismissible]);

  if (!open) return null;

  return createPortal(
    <div className={cn('modal', `modal--${size}`)} role="presentation">
      <div
        className="modal__backdrop"
        aria-hidden="true"
        onClick={() => {
          if (dismissible) onClose();
        }}
      />
      <div ref={dialogRef} className="modal__window os-window" role="dialog" aria-modal="true" tabIndex={-1}>
        <header className={cn('os-window__bar', `os-window__bar--${tone}`)}>
          <div className="os-window__title">
            <span className="os-window__title-text">{title}</span>
            {meta && <span className="os-window__meta">{meta}</span>}
          </div>
          <div className="os-window__controls">
            {dismissible ? (
              <button type="button" className="win-ctrl win-ctrl--close" aria-label="Close dialog" onClick={onClose}>
                <svg viewBox="0 0 8 8" width="8" height="8" aria-hidden="true">
                  <path d="M1 1 L7 7 M7 1 L1 7" stroke="currentColor" strokeWidth="1.6" strokeLinecap="square" />
                </svg>
              </button>
            ) : (
              <span className="win-ctrl win-ctrl--close is-locked" aria-hidden="true">
                <X size={9} />
              </span>
            )}
          </div>
        </header>
        <div className="modal__body">{children}</div>
        {footer && <footer className="modal__footer">{footer}</footer>}
      </div>
    </div>,
    document.body,
  );
}
