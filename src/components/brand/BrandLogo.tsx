import type { AnchorHTMLAttributes } from 'react';
import { forwardRef } from 'react';
import { Link } from 'react-router-dom';
import { PixelPeahen } from './PixelPeahen';
import { cn } from '../../lib/utils';

interface BrandLogoProps extends Omit<AnchorHTMLAttributes<HTMLAnchorElement>, 'ref'> {
  className?: string;
  size?: number;
  framed?: boolean;
  onClick?: () => void;
}

export const BrandLogo = forwardRef<HTMLAnchorElement, BrandLogoProps>(
  function BrandLogo({ className, size = 18, framed = false, onClick, ...rest }, ref) {
    return (
      <Link
        ref={ref}
        to="/"
        className={cn('brand-logo', className)}
        aria-label="NIHCAS home"
        onClick={(event) => {
          onClick?.();
        }}
        {...rest}
      >
        <PixelPeahen size={size} framed={framed} />
        <span className="brand-logo__word">NIHCAS</span>
      </Link>
    );
  },
);
