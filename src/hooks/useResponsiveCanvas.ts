import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * useResponsiveCanvas
 *
 * A lightweight, reusable hook for all 2D / WebGL lab stages.
 *
 * - Attaches a ResizeObserver to the stage container div.
 *   Computes dpr = Math.min(window.devicePixelRatio || 1, 2).
 *   Syncs canvas.width = Math.max(1, Math.floor(rect.width * dpr)) and
 *   canvas.height = Math.max(1, Math.floor(rect.height * dpr)) while
 *   enforcing CSS width: 100%; height: 100%; display: block;.
 * - Returns { containerRef, canvasRef, width, height, dpr } and triggers
 *   an onResize(w, h, dpr) callback so canvases redraw immediately on mount
 *   and resize — zero 300×150 collapse.
 */
export interface UseResponsiveCanvasResult {
  containerRef: React.RefObject<HTMLDivElement | null>;
  canvasRef: React.RefObject<HTMLCanvasElement | null>;
  width: number;
  height: number;
  dpr: number;
}

export function useResponsiveCanvas(
  onResize?: (width: number, height: number, dpr: number) => void,
): UseResponsiveCanvasResult {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [size, setSize] = useState({ width: 1, height: 1, dpr: 1 });

  // Keep the latest callback in a ref so the ResizeObserver effect only mounts
  // once and never tears down / re-initializes on every React state update.
  const onResizeRef = useRef(onResize);
  onResizeRef.current = onResize;

  const handleResize = useCallback(
    (entries: ResizeObserverEntry[]) => {
      const entry = entries[0];
      if (!entry) return;
      const { width, height } = entry.contentRect;
      if (width <= 0 || height <= 0) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const nextWidth = Math.max(1, Math.floor(width * dpr));
      const nextHeight = Math.max(1, Math.floor(height * dpr));
      const canvas = canvasRef.current;
      if (canvas) {
        canvas.width = nextWidth;
        canvas.height = nextHeight;
        canvas.style.width = '100%';
        canvas.style.height = '100%';
        canvas.style.display = 'block';
      }
      setSize({ width: nextWidth, height: nextHeight, dpr });
      onResizeRef.current?.(nextWidth, nextHeight, dpr);
    },
    [],
  );

  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = container.getBoundingClientRect();
    const initWidth = Math.max(1, Math.floor(rect.width * dpr));
    const initHeight = Math.max(1, Math.floor(rect.height * dpr));
    canvas.width = initWidth;
    canvas.height = initHeight;
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.style.display = 'block';
    setSize({ width: initWidth, height: initHeight, dpr });
    onResizeRef.current?.(initWidth, initHeight, dpr);

    const observer = new ResizeObserver(handleResize);
    observer.observe(container);
    return () => observer.disconnect();
  }, [handleResize]);

  return {
    containerRef,
    canvasRef,
    width: size.width,
    height: size.height,
    dpr: size.dpr,
  };
}
