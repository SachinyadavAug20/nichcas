type Glyph = readonly string[];

const GLYPHS: Record<string, Glyph> = {
  A: ['01110', '10001', '10001', '11111', '10001', '10001', '10001'],
  B: ['11110', '10001', '10001', '11110', '10001', '10001', '11110'],
  C: ['01111', '10000', '10000', '10000', '10000', '10000', '01111'],
  D: ['11110', '10001', '10001', '10001', '10001', '10001', '11110'],
  E: ['11111', '10000', '10000', '11110', '10000', '10000', '11111'],
  F: ['11111', '10000', '10000', '11110', '10000', '10000', '10000'],
  G: ['01111', '10000', '10000', '10111', '10001', '10001', '01111'],
  H: ['10001', '10001', '10001', '11111', '10001', '10001', '10001'],
  I: ['11111', '00100', '00100', '00100', '00100', '00100', '11111'],
  J: ['00111', '00010', '00010', '00010', '00010', '10010', '01100'],
  K: ['10001', '10010', '10100', '11000', '10100', '10010', '10001'],
  L: ['10000', '10000', '10000', '10000', '10000', '10000', '11111'],
  M: ['10001', '11011', '10101', '10101', '10001', '10001', '10001'],
  N: ['10001', '11001', '10101', '10011', '10001', '10001', '10001'],
  O: ['01110', '10001', '10001', '10001', '10001', '10001', '01110'],
  P: ['11110', '10001', '10001', '11110', '10000', '10000', '10000'],
  Q: ['01110', '10001', '10001', '10001', '10101', '10010', '01101'],
  R: ['11110', '10001', '10001', '11110', '10100', '10010', '10001'],
  S: ['01111', '10000', '10000', '01110', '00001', '00001', '11110'],
  T: ['11111', '00100', '00100', '00100', '00100', '00100', '00100'],
  U: ['10001', '10001', '10001', '10001', '10001', '10001', '01110'],
  V: ['10001', '10001', '10001', '10001', '10001', '01010', '00100'],
  W: ['10001', '10001', '10001', '10101', '10101', '11011', '10001'],
  X: ['10001', '10001', '01010', '00100', '01010', '10001', '10001'],
  Y: ['10001', '10001', '01010', '00100', '00100', '00100', '00100'],
  Z: ['11111', '00001', '00010', '00100', '01000', '10000', '11111'],
  '0': ['01110', '10001', '10011', '10101', '11001', '10001', '01110'],
  '1': ['00100', '01100', '00100', '00100', '00100', '00100', '01110'],
  '2': ['01110', '10001', '00001', '00010', '00100', '01000', '11111'],
  '3': ['11110', '00001', '00001', '01110', '00001', '00001', '11110'],
  '4': ['00010', '00110', '01010', '10010', '11111', '00010', '00010'],
  '5': ['11111', '10000', '11110', '00001', '00001', '10001', '01110'],
  '6': ['01110', '10000', '10000', '11110', '10001', '10001', '01110'],
  '7': ['11111', '00001', '00010', '00100', '01000', '01000', '01000'],
  '8': ['01110', '10001', '10001', '01110', '10001', '10001', '01110'],
  '9': ['01110', '10001', '10001', '01111', '00001', '00001', '01110'],
  '!': ['00100', '00100', '00100', '00100', '00100', '00000', '00100'],
  '.': ['00000', '00000', '00000', '00000', '00000', '00000', '00100'],
  '-': ['00000', '00000', '00000', '01110', '00000', '00000', '00000'],
  '?': ['01110', '10001', '00001', '00010', '00100', '00000', '00100'],
};

/**
 * Turns a short string into a chunky pixel-letter SVG built from a 5×7 bitmap font.
 * Every horizontal run becomes its own filled path, so SVGLoader can extrude it.
 */
export function textToPixelSvg(text: string, options?: { cell?: number; pad?: number }): string {
  const cell = options?.cell ?? 10;
  const pad = options?.pad ?? 18;
  const upper = text.toUpperCase().slice(0, 18);
  const chars = [...upper];
  const cols: Array<{ rows: string[]; x: number; width: number }> = [];
  let cursor = 0;

  for (const char of chars) {
    if (char === ' ') {
      cursor += 3;
      continue;
    }
    const glyph = GLYPHS[char] ?? GLYPHS['?'];
    cols.push({ rows: [...glyph], x: cursor, width: 5 });
    cursor += 6;
  }

  const gridWidth = Math.max(1, cursor - 1);
  const width = gridWidth * cell + pad * 2;
  const height = 7 * cell + pad * 2;
  const paths: string[] = [];

  for (const col of cols) {
    col.rows.forEach((row, rowIndex) => {
      let runStart = -1;
      for (let c = 0; c <= row.length; c += 1) {
        const filled = c < row.length && row[c] === '1';
        if (filled && runStart < 0) runStart = c;
        if (!filled && runStart >= 0) {
          const runLength = c - runStart;
          const x = pad + (col.x + runStart) * cell;
          const y = pad + rowIndex * cell;
          const w = runLength * cell;
          paths.push(`M${x} ${y}h${w}v${cell}h-${w}Z`);
          runStart = -1;
        }
      }
    });
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}"><g fill="#000">${paths
    .map((d) => `<path d="${d}"/>`)
    .join('')}</g></svg>`;
}

export const N_MARK_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <g fill="#000">
    <path d="M128 424 L128 104 L214 104 L300 266 L300 104 L384 104 L384 424 L302 424 L212 250 L212 424 Z"/>
    <path d="M436 54 C441 92 455 106 493 111 C455 116 441 130 436 168 C431 130 417 116 379 111 C417 106 431 92 436 54 Z"/>
    <path d="M78 414 C83 442 94 453 122 458 C94 463 83 474 78 502 C73 474 62 463 34 458 C62 453 73 442 78 414 Z"/>
    <path d="M442 380 a18 18 0 1 0 36 0 a18 18 0 1 0 -36 0 Z"/>
  </g>
</svg>`;

export const PEAHEN_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <g fill="#000">
    <path d="M158 120 C128 98 120 62 126 34 C150 54 162 86 164 120 Z"/>
    <path d="M172 118 C160 84 170 48 190 28 C200 58 192 94 180 120 Z"/>
    <path d="M186 122 C196 96 218 76 244 66 C238 94 216 116 190 128 Z"/>
    <path d="M132 152 a42 42 0 1 0 84 0 a42 42 0 1 0 -84 0 Z"/>
    <path d="M134 144 L88 158 L134 172 Z"/>
    <path d="M148 180 C144 216 164 252 196 286 L262 262 C224 238 206 208 202 174 Z"/>
    <path d="M188 326 C188 268 236 232 296 232 C364 232 412 274 412 326 C412 380 364 414 300 414 C236 414 188 380 188 326 Z"/>
    <path d="M378 292 C424 254 456 196 472 126 C438 170 402 202 360 236 Z"/>
    <path d="M396 328 C446 322 486 296 506 260 C470 274 430 286 394 292 Z"/>
    <path d="M380 362 C426 374 466 364 496 346 C458 350 422 350 386 344 Z"/>
    <path d="M250 306 C286 280 344 286 370 316 C342 354 288 366 250 338 Z"/>
    <path d="M260 408 L246 462 L204 472 L206 486 L262 472 L278 410 Z"/>
    <path d="M310 410 L306 460 L348 474 L350 462 L326 452 L338 412 Z"/>
    <path d="M194 140 a9 9 0 1 0 18 0 a9 9 0 1 0 -18 0 Z"/>
  </g>
</svg>`;

export const BOLT_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <g fill="#000">
    <path d="M300 22 L92 292 L224 292 L188 492 L420 204 L282 204 Z"/>
  </g>
</svg>`;

function buildStarburst(): string {
  const points = 12;
  const outer = 218;
  const inner = 138;
  const cx = 256;
  const cy = 256;
  const coords: string[] = [];
  for (let i = 0; i < points * 2; i += 1) {
    const radius = i % 2 === 0 ? outer : inner;
    const angle = (Math.PI * i) / points - Math.PI / 2;
    coords.push(`${(cx + Math.cos(angle) * radius).toFixed(1)} ${(cy + Math.sin(angle) * radius).toFixed(1)}`);
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><path fill="#000" d="M${coords.join(' L')} Z"/></svg>`;
}

export const STARBURST_SVG = buildStarburst();

export const RING_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <path fill="#000" fill-rule="evenodd" d="M256 32 a224 224 0 1 0 0 448 a224 224 0 1 0 0 -448 Z M256 118 a138 138 0 1 1 0 276 a138 138 0 1 1 0 -276 Z"/>
  <path fill="#000" d="M430 72 C434 98 444 108 470 112 C444 116 434 126 430 152 C426 126 416 116 390 112 C416 108 426 98 430 72 Z"/>
</svg>`;

export const STARTER_SVGS = [
  { id: 'peahen', name: 'NIHCAS Peahen', hint: 'Mascot mark', svg: PEAHEN_SVG, preset: 'brushed-gold' },
  { id: 'wordmark', name: 'NIHCAS Wordmark', hint: 'Pixel lettering', svg: textToPixelSvg('NIHCAS'), preset: 'bubblegum-chrome' },
  { id: 'bolt', name: 'Bolt', hint: 'One clean path', svg: BOLT_SVG, preset: 'acid-slime' },
  { id: 'starburst', name: 'Starburst', hint: 'Sticker energy', svg: STARBURST_SVG, preset: 'hologram-foil' },
] as const;
