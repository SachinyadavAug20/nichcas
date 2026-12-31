import { useCallback, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { cn } from '../../lib/utils';
import { playSfx } from '../../lib/soundFx';

type StickerTone = 'yellow' | 'mint' | 'pink' | 'lilac' | 'cream' | 'ink' | 'orange';
type StickerShape = 'pill' | 'burst' | 'tag';

interface StickerProps {
  children: ReactNode;
  tone?: StickerTone;
  shape?: StickerShape;
  rotate?: number;
  className?: string;
  style?: CSSProperties;
  /** When true, the sticker can be dragged around with a tilt, springy drop, and double-click reset. */
  draggable?: boolean;
}

/** Die-cut vinyl stickers: tilted pills, starbursts, and tag labels. Optionally draggable for desktop joy. */
export function Sticker({
  children,
  tone = 'yellow',
  shape = 'pill',
  rotate = -4,
  className,
  style,
  draggable = false,
}: StickerProps) {
  const [pos, setPos] = useState({ x: 0, y: 0 });
  const [dragRotate, setDragRotate] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const startRef = useRef({ x: 0, y: 0, clientX: 0, clientY: 0 });
  const rafRef = useRef<number | null>(null);
  const velocityRef = useRef({ vx: 0, vy: 0 });
  const lastRef = useRef({ x: 0, y: 0, time: 0 });

  const stopDrag = useCallback(() => {
    if (!rafRef.current) return;
    cancelAnimationFrame(rafRef.current);
    rafRef.current = null;
    setIsDragging(false);
    // Springy drop: decay the tracked velocity.
    const now = performance.now();
    const elapsed = Math.max(1, now - lastRef.current.time);
    const vx = velocityRef.current.vx;
    const vy = velocityRef.current.vy;
    let cx = pos.x + vx * 0.35;
    let cy = pos.y + vy * 0.35;
    const spring = () => {
      const t = performance.now();
      const k = 0.22;
      cx += (0 - cx) * k;
      cy += (0 - cy) * k;
      setPos({ x: cx, y: cy });
      if (Math.abs(cx) > 0.5 || Math.abs(cy) > 0.5) {
        rafRef.current = requestAnimationFrame(spring);
      } else {
        setPos({ x: 0, y: 0 });
        rafRef.current = null;
      }
    };
    rafRef.current = requestAnimationFrame(spring);
  }, [pos.x, pos.y]);

  const onPointerDown = useCallback(
    (event: React.PointerEvent) => {
      if (!draggable || event.button !== 0) return;
      playSfx('click');
      setIsDragging(true);
      const rect = event.currentTarget.getBoundingClientRect();
      startRef.current = { x: pos.x, y: pos.y, clientX: event.clientX, clientY: event.clientY };
      lastRef.current = { x: pos.x, y: pos.y, time: performance.now() };
      velocityRef.current = { vx: 0, vy: 0 };
      event.currentTarget.setPointerCapture(event.pointerId);
    },
    [draggable, pos.x, pos.y],
  );

  const onPointerMove = useCallback(
    (event: React.PointerEvent) => {
      if (!isDragging) return;
      const dx = event.clientX - startRef.current.clientX;
      const dy = event.clientY - startRef.current.clientY;
      const now = performance.now();
      const dt = Math.max(1, now - lastRef.current.time);
      velocityRef.current = { vx: dx / dt, vy: dy / dt };
      lastRef.current = { x: pos.x, y: pos.y, time: now };
      // Dynamic rotation tilt while dragging.
      setDragRotate((dx * 0.05) % 30);
      setPos({ x: startRef.current.x + dx, y: startRef.current.y + dy });
    },
    [isDragging, pos.x, pos.y],
  );

  const onPointerUp = useCallback(
    (event: React.PointerEvent) => {
      if (!isDragging) return;
      try {
        event.currentTarget.releasePointerCapture(event.pointerId);
      } catch {
        // no-op
      }
      stopDrag();
      setDragRotate(0);
    },
    [isDragging, stopDrag],
  );

  const onDoubleClick = useCallback(() => {
    playSfx('pop');
    setPos({ x: 0, y: 0 });
    setDragRotate(0);
  }, []);

  const totalRotate = rotate + dragRotate;

  const combinedStyle = {
    ...(draggable ? { transform: `translate(${pos.x}px, ${pos.y}px)` } : {}),
    ...style,
    '--sticker-rotate': `${totalRotate}deg`,
  } as CSSProperties;

  return (
    <span
      className={cn('sticker', `sticker--${shape}`, `sticker--${tone}`, className, draggable && 'sticker--draggable')}
      style={combinedStyle}
      onPointerDown={draggable ? onPointerDown : undefined}
      onPointerMove={draggable ? onPointerMove : undefined}
      onPointerUp={draggable ? onPointerUp : undefined}
      onPointerCancel={draggable ? onPointerUp : undefined}
      onDoubleClick={draggable ? onDoubleClick : undefined}
    >
      <span className="sticker__inner">{children}</span>
    </span>
  );
}
