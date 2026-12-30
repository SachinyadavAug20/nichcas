const BIRD_ROWS = [
  '................',
  '.....#.#.#......',
  '......###.......',
  '.....#####......',
  '......###.......',
  '......###.......',
  '.....#####......',
  '....#######.....',
  '...#########....',
  '..###########...',
  '.#############..',
  '..############..',
  '...##########...',
  '....###..###....',
  '.....#....#.....',
  '....##....##....',
];

interface PixelPeahenProps {
  size?: number;
  framed?: boolean;
  className?: string;
  title?: string;
}

/** The 16×16 1-bit peahen that sits in the OS menu bar. */
export function PixelPeahen({ size = 16, framed = false, className, title }: PixelPeahenProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      shapeRendering="crispEdges"
      className={className}
      role={title ? 'img' : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
    >
      {framed && <rect x="0" y="0" width="16" height="16" rx="2" fill="var(--mint-bar)" />}
      <g fill={framed ? 'var(--ink-black)' : 'currentColor'}>
        {BIRD_ROWS.flatMap((row, y) =>
          [...row].map((cell, x) =>
            cell === '#' ? <rect key={`${x}-${y}`} x={x} y={y} width="1" height="1" /> : null,
          ),
        )}
      </g>
    </svg>
  );
}
