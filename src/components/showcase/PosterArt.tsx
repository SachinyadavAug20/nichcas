import { useId, type CSSProperties } from 'react';
import { PeahenMark } from '../brand/PeahenMark';
import { cn } from '../../lib/utils';

export interface PosterTheme {
  from: string;
  to: string;
  a: string;
  b: string;
  glow: string;
  text: string;
}

export const POSTER_THEMES: PosterTheme[] = [
  { from: '#34115c', to: '#10061c', a: '#ff9bd2', b: '#7b5cff', glow: '#ff5fb2', text: '#fff0f8' },
  { from: '#3d145f', to: '#120621', a: '#ffb7dd', b: '#b6ff2e', glow: '#ff5fb2', text: '#fff4fa' },
  { from: '#1f2f0b', to: '#0a1004', a: '#c9ff4a', b: '#7bffb2', glow: '#9dff00', text: '#f4ffd6' },
  { from: '#0d3150', to: '#07111e', a: '#a9e7ff', b: '#6e8cff', glow: '#3ec6ff', text: '#effbff' },
  { from: '#5a2f22', to: '#1c0e0a', a: '#ffb38e', b: '#ff6d5a', glow: '#ff8c61', text: '#fff0e6' },
  { from: '#0d3e74', to: '#061626', a: '#7de3ff', b: '#ffbd59', glow: '#24b6ff', text: '#eefaff' },
  { from: '#4a3411', to: '#1a1004', a: '#ffd36e', b: '#ff8a3d', glow: '#ffb02e', text: '#fff6dd' },
  { from: '#30333f', to: '#0c0d12', a: '#f4f6ff', b: '#9ca9ff', glow: '#ffffff', text: '#ffffff' },
  { from: '#4b0e2f', to: '#18040e', a: '#ff87b6', b: '#ffcc3d', glow: '#ff2e86', text: '#fff0f6' },
  { from: '#0c3e40', to: '#041416', a: '#a4fff2', b: '#4dd4ff', glow: '#3fffe0', text: '#efffff' },
  { from: '#3b216e', to: '#0e0720', a: '#d8c4ff', b: '#7ef6ff', glow: '#b18cff', text: '#f6f1ff' },
  { from: '#5a1f12', to: '#1b0804', a: '#ffa06e', b: '#ffd56e', glow: '#ff6b35', text: '#fff3e8' },
  { from: '#130d1e', to: '#050308', a: '#ff8fd0', b: '#6f7dff', glow: '#b744ff', text: '#f4eaff' },
];

interface PosterArtProps {
  kind: 'word' | 'burst' | 'ring' | 'peahen' | 'bolt';
  label: string;
  sub: string;
  theme: number;
  className?: string;
  showSticker?: boolean;
}

function starPath(points: number, outer: number, inner: number): string {
  const coords: string[] = [];
  for (let i = 0; i < points * 2; i += 1) {
    const radius = i % 2 === 0 ? outer : inner;
    const angle = (Math.PI * i) / points - Math.PI / 2;
    coords.push(`${(50 + Math.cos(angle) * radius).toFixed(2)} ${(50 + Math.sin(angle) * radius).toFixed(2)}`);
  }
  return `M${coords.join(' L')} Z`;
}

/**
 * Deterministic, dependency-free poster art for showcase cards, project
 * thumbnails, and preset previews. The live 3D scene appears on detail pages.
 */
export function PosterArt({ kind, label, sub, theme, className, showSticker = true }: PosterArtProps) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const palette = POSTER_THEMES[theme % POSTER_THEMES.length];
  const wordSize = Math.min(43, Math.max(17, Math.round(150 / Math.max(3, label.length))));
  const style = {
    '--p-from': palette.from,
    '--p-to': palette.to,
    '--p-a': palette.a,
    '--p-b': palette.b,
    '--p-glow': palette.glow,
    '--p-text': palette.text,
    '--poster-fs': `${wordSize}cqw`,
    '--mint-bar': palette.b,
    '--cta-yellow': palette.a,
    '--accent-bubblegum': palette.text,
    '--ink-black': '#0b0712',
  } as CSSProperties;

  return (
    <div
      className={cn('poster', `poster--${kind}`, className)}
      style={style}
      role="img"
      aria-label={`${label} — ${sub}`}
    >
      <div className="poster__glow" aria-hidden="true" />
      <div className="poster__floor" aria-hidden="true" />
      <div className="poster__streak" aria-hidden="true" />
      <div className="poster__object" aria-hidden="true">
        {kind === 'word' && (
          <span className="poster__word" data-text={label}>
            {label}
          </span>
        )}
        {kind === 'burst' && (
          <svg className="poster__burst" viewBox="0 0 100 100">
            <defs>
              <linearGradient id={`${uid}-burst`} x1="10%" y1="0%" x2="90%" y2="100%">
                <stop offset="0%" stopColor={palette.a} />
                <stop offset="52%" stopColor="#ffffff" />
                <stop offset="100%" stopColor={palette.b} />
              </linearGradient>
            </defs>
            <path d={starPath(12, 43, 29)} fill={`url(#${uid}-burst)`} stroke="#0b0712" strokeWidth="2.4" strokeLinejoin="round" />
            <path d="M34 34 C40 31 46 31 52 34" fill="none" stroke="#ffffff" strokeOpacity=".7" strokeWidth="2.2" strokeLinecap="round" />
          </svg>
        )}
        {kind === 'ring' && (
          <div className="poster__ring">
            <div className="poster__ring-face" />
          </div>
        )}
        {kind === 'peahen' && (
          <div className="poster__peahen">
            <PeahenMark size={220} className="poster__peahen-svg" strokeWidth={2.8} />
          </div>
        )}
        {kind === 'bolt' && (
          <svg className="poster__bolt" viewBox="0 0 100 100">
            <defs>
              <linearGradient id={`${uid}-bolt`} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor={palette.a} />
                <stop offset="60%" stopColor={palette.glow} />
                <stop offset="100%" stopColor={palette.b} />
              </linearGradient>
            </defs>
            <path
              d="M61 4 L19 55 L44 55 L35 96 L82 39 L55 39 Z"
              fill={`url(#${uid}-bolt)`}
              stroke="#0b0712"
              strokeWidth="2.8"
              strokeLinejoin="round"
            />
          </svg>
        )}
      </div>
      <span className="poster__label">{sub}</span>
      {showSticker && <span className="poster__sticker">MADE WITH NIHCAS</span>}
    </div>
  );
}
