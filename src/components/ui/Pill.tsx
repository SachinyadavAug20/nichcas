import type { ReactNode } from 'react';
import { cn } from '../../lib/utils';

export type PillTone = 'mint' | 'yellow' | 'pink' | 'lilac' | 'ink' | 'cream' | 'red' | 'orange';

interface PillProps {
  children: ReactNode;
  tone?: PillTone;
  className?: string;
  dot?: boolean;
}

export function Pill({ children, tone = 'cream', className, dot = false }: PillProps) {
  return (
    <span className={cn('pill', `pill--${tone}`, className)}>
      {dot && <span className="pill__dot" aria-hidden="true" />}
      {children}
    </span>
  );
}
