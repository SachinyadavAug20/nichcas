import type { ReactNode } from 'react';
import { Footer } from './Footer';
import { cn } from '../../lib/utils';

interface PageShellProps {
  children: ReactNode;
  className?: string;
  footer?: boolean;
}

export function PageShell({ children, className, footer = true }: PageShellProps) {
  return (
    <main id="main" className={cn('page', className)}>
      {children}
      {footer && <Footer />}
    </main>
  );
}

interface ContainerProps {
  children: ReactNode;
  className?: string;
  narrow?: boolean;
}

export function Container({ children, className, narrow = false }: ContainerProps) {
  return <div className={cn('container', narrow && 'container--narrow', className)}>{children}</div>;
}
