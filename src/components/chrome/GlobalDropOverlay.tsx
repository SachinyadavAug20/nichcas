import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Download } from 'lucide-react';
import { cn } from '../../lib/utils';

/**
 * GlobalDropOverlay
 *
 * A full-window drag-and-drop overlay that appears when the user drags an image
 * or SVG anywhere over the page. Mount once per tool (e.g. in the tool shell)
 * and pass an onDrop handler that loads the dropped file into the active tool.
 *
 * All processing happens 100% locally — nothing is uploaded.
 */
interface GlobalDropOverlayProps {
  /** Accepted MIME types (default: image/svg+xml, image/png, image/jpeg, image/webp). */
  accept?: string[];
  /** Called when a file is dropped onto the page. */
  onDrop?: (file: File) => void;
  /** Whether the overlay is currently active (drag over the page). */
  active?: boolean;
}

export function GlobalDropOverlay({ accept = ['image/svg+xml', 'image/png', 'image/jpeg', 'image/webp'], onDrop, active = true }: GlobalDropOverlayProps) {
  const [dragging, setDragging] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const prevent = useCallback((event: Event) => {
    event.preventDefault();
  }, []);

  const handleDragEnter = useCallback((event: DragEvent) => {
    if (!active) return;
    event.preventDefault();
    const types = Array.from(event.dataTransfer!.types);
    const accepts = types.some((t) => accept.some((a) => t.includes(a) || t === 'Files'));
    if (accepts) {
      if (timerRef.current) clearTimeout(timerRef.current);
      setDragging(true);
    }
  }, [active, accept]);

  const handleDragLeave = useCallback((event: DragEvent) => {
    if (!active) return;
    event.preventDefault();
    // Only hide when leaving the whole document, not moving between children.
    timerRef.current = setTimeout(() => setDragging(false), 150);
  }, [active]);

  const handleDrop = useCallback((event: DragEvent) => {
    event.preventDefault();
    setDragging(false);
    if (timerRef.current) clearTimeout(timerRef.current);
    const file = event.dataTransfer!.files[0];
    if (!file) return;
    if (!accept.some((a) => file.type.includes(a) || file.type === a)) return;
    onDrop?.(file);
  }, [active, accept, onDrop]);

  useEffect(() => {
    if (!active) return;
    document.addEventListener('dragover', prevent, { passive: false });
    document.addEventListener('drop', prevent, { passive: false });
    document.addEventListener('dragenter', handleDragEnter);
    document.addEventListener('dragleave', handleDragLeave);
    document.addEventListener('drop', handleDrop);
    return () => {
      document.removeEventListener('dragover', prevent);
      document.removeEventListener('drop', prevent);
      document.removeEventListener('dragenter', handleDragEnter);
      document.removeEventListener('dragleave', handleDragLeave);
      document.removeEventListener('drop', handleDrop);
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [active, prevent, handleDragEnter, handleDragLeave, handleDrop]);

  if (!active || !dragging) return null;

  return createPortal(
    <div className="global-drop-overlay">
      <div className="global-drop-overlay__card">
        <Download size={40} aria-hidden="true" />
        <h2 className="global-drop-overlay__title">DROP YOUR IMAGE OR SVG</h2>
        <p className="global-drop-overlay__copy">
          Processed 100% locally · zero uploads · nothing leaves this tab
        </p>
      </div>
    </div>,
    document.body,
  );
}
