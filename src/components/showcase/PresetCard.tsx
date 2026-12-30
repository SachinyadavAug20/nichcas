import { Link } from 'react-router-dom';
import { ArrowUpRight, Lock } from 'lucide-react';
import { useEffect, useRef } from 'react';
import type { PresetDef } from '../../lib/studioTypes';
import { getMaterial } from '../../lib/materials';
import { MaterialOrb, drawMaterialOrb } from './MaterialOrb';
import { cn } from '../../lib/utils';

/** Deterministic poster-art descriptor used by the studio and submit pages. */
export function presetPoster(preset: PresetDef) {
  const word = preset.name.split(' ')[0].toUpperCase();
  return {
    kind: 'word' as const,
    label: word.length > 9 ? word.slice(0, 8) : word,
    sub: preset.name.toUpperCase(),
    theme: preset.seed,
  };
}

interface PresetCardProps {
  preset: PresetDef;
  compact?: boolean;
  className?: string;
}

/** Library card for the 32 built-in looks. The whole card opens it in the studio. */
export function PresetCard({ preset, compact = false, className }: PresetCardProps) {
  const to = `/studio?preset=${preset.id}`;
  const material = getMaterial(preset.materialId);
  const orbRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (!orbRef.current) return;
    drawMaterialOrb(orbRef.current, {
      color: material.color,
      label: preset.name,
      roughness: material.roughness,
      metalness: material.metalness,
      clearcoat: material.clearcoat,
      iridescence: material.iridescence,
      size: 128,
    });
  }, [preset.id, material.color, material.roughness, material.metalness, material.clearcoat, material.iridescence]);

  return (
    <article className={cn('look-card', compact && 'look-card--compact', className)}>
      <Link to={to} className="look-card__art" aria-label={`Open ${preset.name} in the studio`}>
        <div className="poster poster--orb" style={{ aspectRatio: '5/4' }}>
          <canvas ref={orbRef} className="material-orb" aria-hidden="true" />
        </div>
        {preset.premium && (
          <span className="look-card__badge">
            <Lock size={10} aria-hidden="true" /> PRO LOOK
          </span>
        )}
      </Link>
      <div className="look-card__body">
        <div className="look-card__top">
          <h3 className="look-card__name">{preset.name}</h3>
          <span className="look-card__cat">{preset.category}</span>
        </div>
        {!compact && <p className="look-card__desc">{preset.description}</p>}
        <div className="look-card__foot">
          <span className="look-card__tags">{preset.tags.slice(0, 3).map((tag) => `#${tag}`).join(' ')}</span>
          <Link to={to} className="look-card__cta">
            USE <ArrowUpRight size={13} aria-hidden="true" />
          </Link>
        </div>
      </div>
    </article>
  );
}
