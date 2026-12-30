import { Link } from 'react-router-dom';
import { PixelPeahen } from './PixelPeahen';
import { cn } from '../../lib/utils';

interface BrandLogoProps {
  className?: string;
  compact?: boolean;
  framed?: boolean;
}

export function BrandLogo({ className, compact = false, framed = false }: BrandLogoProps) {
  return (
    <Link to="/" className={cn('brand-logo', className)} aria-label="NIHCAS home">
      <PixelPeahen size={18} framed={framed} />
      {!compact && <span className="brand-logo__word">NIHCAS</span>}
    </Link>
  );
}
