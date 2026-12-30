import { useEffect, useRef } from 'react';
import { getMaterial } from '../../lib/materials';
import { drawMaterialOrb } from './MaterialOrb';

interface ShowcaseCardArtProps {
  item: {
    presetId: string;
    title: string;
    tags: string[];
  };
  className?: string;
}

export function ShowcaseCardArt({ item, className }: ShowcaseCardArtProps) {
  const material = getMaterial(item.presetId);
  const orbRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (!orbRef.current) return;
    drawMaterialOrb(orbRef.current, {
      color: material.color,
      label: item.title,
      roughness: material.roughness,
      metalness: material.metalness,
      clearcoat: material.clearcoat,
      iridescence: material.iridescence,
      size: 160,
    });
  }, [item.presetId, item.title, material.color, material.roughness, material.metalness, material.clearcoat, material.iridescence]);

  return (
    <div className={`showcase-card__art ${className ?? ''}`}>
      <canvas ref={orbRef} className="material-orb" aria-hidden="true" />
    </div>
  );
}
