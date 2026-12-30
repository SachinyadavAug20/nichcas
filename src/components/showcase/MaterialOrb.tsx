import type { CSSProperties } from 'react';

/**
 * Deterministic Canvas2D material orb.
 *
 * Renders a shaded sphere from a single base color plus material metadata
 * (roughness, metalness, clearcoat, iridescence). No WebGL, no external
 * assets — just a lit circle with a specular highlight, a rim gradient, and
 * a subtle metallic gradient when metalness is high. Colours match the
 * studio's PBR definitions so preset thumbnails are honest.
 */

export interface MaterialOrbProps {
  /** Base colour (hex). */
  color: string;
  /** Optional preset name shown inside the orb (uppercased, truncated). */
  label?: string;
  /** Roughness 0..1 — higher = softer, broader highlight. */
  roughness?: number;
  /** Metalness 0..1 — higher = tinted specular, less diffuse. */
  metalness?: number;
  /** Clearcoat 0..1 — adds a sharp secondary rim highlight. */
  clearcoat?: number;
  /** Iridescence 0..1 — adds a subtle sheen shift. */
  iridescence?: number;
  size?: number;
  className?: string;
}

const DEFAULT_COLOR = '#7bf1a8';

function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const m = hex.slice(1).match(/[\da-f]{2}/gi);
  if (!m) return { r: 123, g: 241, b: 168 };
  return {
    r: parseInt(m[0], 16),
    g: parseInt(m[1], 16),
    b: parseInt(m[2], 16),
  };
}

function shade(rgb: { r: number; g: number; b: number }, factor: number): string {
  const r = Math.round(Math.min(255, Math.max(0, rgb.r * factor)));
  const g = Math.round(Math.min(255, Math.max(0, rgb.g * factor)));
  const b = Math.round(Math.min(255, Math.max(0, rgb.b * factor)));
  return `rgb(${r},${g},${b})`;
}

export function MaterialOrb({
  color = DEFAULT_COLOR,
  label,
  roughness = 0.35,
  metalness = 0.3,
  clearcoat = 0.5,
  iridescence = 0,
  size = 140,
  className,
}: MaterialOrbProps) {
  const uid = Math.random().toString(36).slice(2, 8);
  const rgb = hexToRgb(color);
  const style = {
    '--orb-size': `${size}px`,
  } as React.CSSProperties;

  const word = label ? label.split(' ')[0].toUpperCase() : '';
  const showLabel = Boolean(label) && word.length > 0;

  return (
    <div
      className={className}
      style={style}
      aria-label={showLabel ? `${label} material` : 'Material orb'}
      role="img"
    >
      <canvas
        className="material-orb"
        width={Math.round(size * 2)}
        height={Math.round(size * 2)}
        style={{ width: `${size}px`, height: `${size}px`, display: 'block' }}
        id={`material-orb-${uid}`}
        aria-hidden="true"
      />
      {showLabel && <span className="material-orb__label">{word}</span>}
    </div>
  );
}

/**
 * Draw the orb onto an existing canvas element by id. Call once on mount.
 */
export function drawMaterialOrb(canvas: HTMLCanvasElement, props: MaterialOrbProps): void {
  const {
    color = DEFAULT_COLOR,
    roughness = 0.35,
    metalness = 0.3,
    clearcoat = 0.5,
    iridescence = 0,
    size = 140,
  } = props;
  const dpr = window.devicePixelRatio || 1;
  const drawSize = Math.round(size * dpr);
  canvas.width = drawSize;
  canvas.height = drawSize;
  canvas.style.width = `${size}px`;
  canvas.style.height = `${size}px`;

  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.save();

  const cx = drawSize / 2;
  const cy = drawSize / 2;
  const radius = drawSize / 2;

  const rgb = hexToRgb(color);

  // Base body colour — metalness tints the diffuse toward black (metals have
  // little diffuse colour).
  const diffuseFactor = 1 - metalness * 0.6;
  const body = `rgb(${Math.round(rgb.r * diffuseFactor)},${Math.round(rgb.g * diffuseFactor)},${Math.round(
    rgb.b * diffuseFactor,
  )})`;

  // Body gradient — lighter at top-left, darker at bottom-right for volume.
  const bodyGrad = ctx.createRadialGradient(cx * 0.45, cy * 0.45, radius * 0.15, cx, cy, radius);
  bodyGrad.addColorStop(0, shade(rgb, 1.18));
  bodyGrad.addColorStop(0.42, body);
  bodyGrad.addColorStop(0.85, shade(rgb, 0.55));
  bodyGrad.addColorStop(1, shade(rgb, 0.35));

  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.fill();

  // Iridescence sheen — subtle diagonal tint.
  if (iridescence > 0.05) {
    const sheen = ctx.createLinearGradient(0, 0, drawSize, drawSize);
    sheen.addColorStop(0, `rgba(255,255,255,${0.12 * iridescence})`);
    sheen.addColorStop(0.45, `rgba(255,255,255,0)`);
    sheen.addColorStop(0.55, `rgba(255,255,255,0)`);
    sheen.addColorStop(1, `rgba(120,120,160,${0.1 * iridescence})`);
    ctx.fillStyle = sheen;
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.fill();
  }

  // Main specular highlight — sharper when roughness is low.
  const highlightSize = radius * (0.28 + 0.5 * roughness);
  const highlightGrad = ctx.createRadialGradient(
    cx * 0.62,
    cy * 0.62,
    0,
    cx * 0.62,
    cy * 0.62,
    highlightSize,
  );
  const metalTint = metalness > 0.5 ? `rgb(${rgb.r},${rgb.g},${rgb.b})` : 'rgba(255,255,255,0.95)';
  highlightGrad.addColorStop(0, metalTint);
  highlightGrad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = highlightGrad;
  ctx.beginPath();
  ctx.arc(cx * 0.62, cy * 0.62, highlightSize, 0, Math.PI * 2);
  ctx.fill();

  // Clearcoat rim — sharp thin highlight at top edge.
  if (clearcoat > 0.15) {
    const rimGrad = ctx.createLinearGradient(0, cy * 0.55, 0, cy * 1.15);
    rimGrad.addColorStop(0, `rgba(255,255,255,${0.5 * clearcoat})`);
    rimGrad.addColorStop(0.25, `rgba(255,255,255,${0.15 * clearcoat})`);
    rimGrad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = rimGrad;
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.fill();
  }

  // Soft ambient shadow at bottom.
  const shadow = ctx.createRadialGradient(cx, cy * 1.05, radius * 0.6, cx, cy * 1.05, radius * 1.6);
  shadow.addColorStop(0, 'rgba(0,0,0,0.25)');
  shadow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = shadow;
  ctx.beginPath();
  ctx.ellipse(cx, cy * 1.22, radius * 0.85, radius * 0.35, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}
