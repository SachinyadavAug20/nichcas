import type { CSSProperties, ReactNode } from 'react';
import { cn } from '../../lib/utils';

type StickerTone = 'yellow' | 'mint' | 'pink' | 'lilac' | 'cream' | 'ink' | 'orange';
type StickerShape = 'pill' | 'burst' | 'tag';

interface StickerProps {
  children: ReactNode;
  tone?: StickerTone;
  shape?: StickerShape;
  rotate?: number;
  className?: string;
  style?: CSSProperties;
}

/** Die-cut vinyl stickers: tilted pills, starbursts, and tag labels. */
export function Sticker({ children, tone = 'yellow', shape = 'pill', rotate = -4, className, style }: StickerProps) {
  return (
    <span
      className={cn('sticker', `sticker--${shape}`, `sticker--${tone}`, className)}
      style={{ '--sticker-rotate': `${rotate}deg`, ...style } as CSSProperties}
    >
      <span className="sticker__inner">{children}</span>
    </span>
  );
}
