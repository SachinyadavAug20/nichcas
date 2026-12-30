import { cn } from '../../lib/utils';

const ART = {
  folder: [
    '................',
    '..#####.........',
    '.#yyyyy#........',
    '#yyyyyyy########',
    '#yyyyyyyyyyyyyy#',
    '#yyy##########y#',
    '#yyy#cccccccc#y#',
    '#yyy#cccccccc#y#',
    '#yyy#cccccccc#y#',
    '#yyy#cccccccc#y#',
    '#yyy##########y#',
    '#yyyyyyyyyyyyyy#',
    '.##############.',
  ],
  envelope: [
    '..############..',
    '.#cccccccccccc#.',
    '#c#cccccccccc#c#',
    '#cc#cccccccc#cc#',
    '#ccc#cccccc#ccc#',
    '#cccc#cccc#cccc#',
    '#ccccc#cc#ccccc#',
    '#cccccc##cccccc#',
    '#cccccccccccccc#',
    '#cccccccccccccc#',
    '.#cccccccccccc#.',
    '..############..',
  ],
  trash: [
    '.....#....#.....',
    '......####......',
    '..############..',
    '..#pppppppppp#..',
    '..#p#p#p#p#pp#..',
    '..#pppppppppp#..',
    '...#pppppppp#...',
    '...#p#p#p#pp#...',
    '...#pppppppp#...',
    '...#p#p#p#pp#...',
    '...#pppppppp#...',
    '...#pppppppp#...',
    '....########....',
    '....#pppppp#....',
    '.....######.....',
  ],
  lock: [
    '.....######.....',
    '....##....##....',
    '...##......##...',
    '...#........#...',
    '...#........#...',
    '..############..',
    '..#yyyyyyyyyy#..',
    '..#yy#yyyy#yy#..',
    '..#yy#yyyy#yy#..',
    '..#yyyyyyyyyy#..',
    '..#yyyy##yyyy#..',
    '..#yyyy##yyyy#..',
    '..#yyyyyyyyyy#..',
    '..############..',
  ],
  file: [
    '..#######.....',
    '..#ccccc##....',
    '..#cccccc##...',
    '..#cccccccc#..',
    '..#cccccccc#..',
    '..#cpcccccc#..',
    '..#cccccccc#..',
    '..#cpccpccc#..',
    '..#cccccccc#..',
    '..#cpccpccc#..',
    '..#cccccccc#..',
    '..##########..',
  ],
  monitor: [
    '..############..',
    '..#llllllllll#..',
    '..#l#llllll#l#..',
    '..#llllllllll#..',
    '..#llll##llll#..',
    '..#llllllllll#..',
    '..#llllllllll#..',
    '..############..',
    '......####......',
    '.....######.....',
    '..############..',
  ],
  sparkle: [
    '.......##.......',
    '.......##.......',
    '......####......',
    '..##..####..##..',
    '..###.####.###..',
    '...##########...',
    '....########....',
    '..##############',
    '..##############',
    '....########....',
    '...##########...',
    '..###.####.###..',
    '..##..####..##..',
    '......####......',
    '.......##.......',
    '.......##.......',
  ],
  cassette: [
    '..############..',
    '..#yyyyyyyyyy#..',
    '..#yy##....##yy#..',
    '..#yy##....##yy#..',
    '..#yy##....##yy#..',
    '..#yyyyyyyyyy#..',
    '..##......##....',
    '..##......##....',
    '..#yy##....##yy#..',
    '..#yy##....##yy#..',
    '..#yy##....##yy#..',
    '..#yyyyyyyyyy#..',
    '..############..',
  ],
  capsule: [
    '....####......',
    '..############..',
    '.##############.',
    '.##############.',
    '.##############.',
    '.##############.',
    '..############..',
    '....####......',
  ],
  ticket: [
    '..############..',
    '.##############.',
    '##..##......##..',
    '##..##......##..',
    '.##############.',
    '..##..##..##....',
    '..##..##..##....',
    '.##############.',
    '.##############.',
    '..############..',
  ],
  polaroid: [
    '..############..',
    '..############..',
    '..##....##......',
    '..##....##......',
    '..##....##......',
    '..##....##......',
    '..##....##......',
    '..############..',
    '..############..',
  ],
  can: [
    '..############..',
    '..#yyyyyyyyyy#..',
    '..#yyyyyyyyyyy#..',
    '..#yyyyyyyyyy#..',
    '..#yyyyyyyyyy#..',
    '..#yyyyyyyyyy#..',
    '..#yyyyyyyyyy#..',
    '..############..',
  ],
  qr: [
    '..############..',
    '..##..##..##....',
    '..##........##..',
    '..##..##..##....',
    '..##........##..',
    '..##..##..##....',
    '..##........##..',
    '..############..',
  ],
} as const;

export type PixelIconKind = keyof typeof ART;

const PALETTE: Record<string, string> = {
  '#': 'var(--ink-black)',
  y: 'var(--cta-yellow)',
  p: 'var(--accent-bubblegum)',
  c: 'var(--window-cream)',
  l: 'var(--canvas-lilac)',
  m: 'var(--mint-bar)',
  w: '#ffffff',
};

interface PixelIconProps {
  kind: PixelIconKind;
  size?: number;
  className?: string;
  title?: string;
}

/** Crisp pixel-art icons for folders, envelopes, trash, and other OS ephemera. */
export function PixelIcon({ kind, size = 32, className, title }: PixelIconProps) {
  const rows = ART[kind];
  const width = Math.max(...rows.map((row) => row.length));
  const height = rows.length;
  return (
    <svg
      width={size}
      height={(size * height) / width}
      viewBox={`0 0 ${width} ${height}`}
      shapeRendering="crispEdges"
      className={cn('pixel-icon', className)}
      role={title ? 'img' : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
    >
      {rows.flatMap((row, y) =>
        [...row].map((cell, x) => {
          const fill = PALETTE[cell];
          return fill ? <rect key={`${x}-${y}`} x={x} y={y} width="1" height="1" fill={fill} /> : null;
        }),
      )}
    </svg>
  );
}
