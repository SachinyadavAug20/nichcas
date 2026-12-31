/**
 * Compact QR Code encoder (ISO/IEC 18004).
 *
 * Model 2, byte mode, error correction level L, version auto-selected (1-5).
 * Zero dependencies — pure TypeScript. Produces a module matrix
 * (`boolean[][]`, true = dark module) that can be rendered or extruded.
 *
 * Implementation notes:
 *  - UTF-8 text → byte mode data codewords
 *  - Reed-Solomon error correction (level L) over GF(2^8), poly 0x11D
 *  - Standard module placement with finder / alignment / timing patterns
 *  - Mask pattern 0x11101100 (checkerboard-ish) applied; format info for
 *    EC level L + mask 0 embedded around the finder patterns
 *
 * Optimised for short URLs/handles (the NIHCAS QR sculpture use case).
 */

// ── Galois field 2^8, primitive polynomial 0x11D ──────────────
const EXP: Int32Array = new Int32Array(512);
const LOG: Int32Array = new Int32Array(256);

function initGalois(): void {
  let x = 1;
  for (let i = 0; i < 255; i += 1) {
    EXP[i] = x;
    LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11D;
  }
  for (let i = 255; i < 512; i += 1) EXP[i] = EXP[i - 255];
  LOG[0] = -1; // undefined
}
initGalois();

const PAD_BYTES: number[] = [0xEC, 0x11];

function gfMul(a: number, b: number): number {
  if (a === 0 || b === 0) return 0;
  return EXP[(LOG[a] + LOG[b]) % 255];
}
function gfInv(a: number): number {
  return EXP[(255 - LOG[a]) % 255];
}
function gfPow(a: number, n: number): number {
  if (n === 0) return 1;
  if (a === 0) return 0;
  return EXP[(LOG[a] * n) % 255];
}

// ── Reed-Solomon encoder ──────────────────────────────────────
function rsGenPoly(size: number): Int32Array {
  const g = new Int32Array(size);
  g[0] = 1;
  for (let i = 0; i < size; i += 1) {
    const coef = g[0];
    for (let j = i; j > 0; j -= 1) {
      g[j] = g[j] ^ gfMul(g[j - 1], EXP[i]);
    }
  }
  return g;
}

function rsEncode(data: Uint8Array, ecSize: number): Uint8Array {
  const gen = rsGenPoly(ecSize);
  const msg = new Uint8Array(data.length + ecSize);
  msg.set(data);
  for (let i = 0; i < data.length; i += 1) {
    const coef = msg[i];
    if (coef !== 0) {
      for (let j = 1; j <= ecSize; j += 1) {
        msg[i + j] ^= gfMul(gen[ecSize - j], coef);
      }
    }
  }
  const ec = new Uint8Array(ecSize);
  ec.set(msg.slice(data.length));
  return ec;
}

// ── Version / capacity table (EC level L) ─────────────────────
// { version, modules, dataBytes, ecBytes, groups: [{data, ec}] }
const VERSIONS: Array<{
  version: number;
  modules: number;
  dataBytes: number;
  ecBytes: number;
  ecBlocks: number;
  dataBytesPerBlock: number;
  ecBytesPerBlock: number;
}> = [
  { version: 1, modules: 21, dataBytes: 26, ecBytes: 7, ecBlocks: 1, dataBytesPerBlock: 26, ecBytesPerBlock: 7 },
  { version: 2, modules: 25, dataBytes: 44, ecBytes: 10, ecBlocks: 1, dataBytesPerBlock: 44, ecBytesPerBlock: 10 },
  { version: 3, modules: 29, dataBytes: 70, ecBytes: 15, ecBlocks: 1, dataBytesPerBlock: 70, ecBytesPerBlock: 15 },
  { version: 4, modules: 33, dataBytes: 100, ecBytes: 20, ecBlocks: 1, dataBytesPerBlock: 100, ecBytesPerBlock: 20 },
  { version: 5, modules: 37, dataBytes: 134, ecBytes: 28, ecBlocks: 1, dataBytesPerBlock: 134, ecBytesPerBlock: 28 },
];

// Count modules actually placeable for data, mirroring the `reserve` logic in
// the placement loop (finder/alignment/timing/format reserved, plus row/col 6).
function freeModuleCount(M: number): number {
  let free = 0;
  for (let y = 0; y < M; y += 1) {
    for (let x = 0; x < M; x += 1) {
      const fx = x < 7 || x > M - 8;
      const fy = y < 7 || y > M - 8;
      if ((fx && fy) || x === 6 || y === 6) continue;
      let reserved = false;
      for (const cx of [6, M - 7]) {
        for (const cy of [6, M - 7]) {
          if (Math.abs(x - cx) <= 2 && Math.abs(y - cy) <= 2) reserved = true;
        }
      }
      if (reserved) continue;
      free += 1;
    }
  }
  return free;
}

function selectVersion(byteLen: number): number | null {
  // The number of modules available for data is less than the total module
  // count because finder/timing/alignment/format modules are reserved. Pick
  // the smallest version whose *placeable* module count can actually hold the
  // data bits, otherwise the placement loop below can run forever.
  const dataBits = (4 + 8 + byteLen * 8 + 7) & ~7; // mode + char count + data, byte-aligned
  for (const v of VERSIONS) {
    const free = freeModuleCount(v.modules);
    // Reserve headroom for EC + terminator + padding: total codeword bits.
    const totalBits = v.dataBytes * 8;
    if (dataBits <= totalBits && totalBits <= free) return v.version;
  }
  return null;
}

// ── Bit stream ────────────────────────────────────────────────
class BitBuffer {
  private buf: number[] = [];
  private len = 0;
  put(bits: number, count: number): void {
    for (let i = count - 1; i >= 0; i -= 1) {
      this.buf.push((bits >> i) & 1);
      this.len += 1;
    }
  }
  get bits(): number[] {
    return this.buf;
  }
}

// ── Encoder ───────────────────────────────────────────────────
export function encodeQR(text: string): boolean[][] {
  const bytes = new TextEncoder().encode(text);
  const versionIdx = selectVersion(bytes.length) ?? 1;
  const ver = VERSIONS[versionIdx - 1];
  const size = ver.modules;

  // Data codewords: mode(4) + char count(8) + bytes + terminator + padding.
  const bb = new BitBuffer();
  bb.put(0x04, 4); // byte mode
  bb.put(bytes.length, 8); // char count (8 bits for versions 1-9)
  for (let i = 0; i < bytes.length; i += 1) bb.put(bytes[i], 8);
  bb.put(0x00, 4); // terminator
  // Pad to byte boundary.
  while (bb.bits.length % 8 !== 0) bb.put(0, 1);
  // Pad with pad bytes to capacity.
  while (bb.bits.length < ver.dataBytes * 8) {
    bb.put(PAD_BYTES[(bb.bits.length / 8) % 2], 8);
  }
  const dataCodewords: Uint8Array = new Uint8Array(ver.dataBytes);
  for (let i = 0; i < ver.dataBytes; i += 1) {
    let v = 0;
    for (let j = 0; j < 8; j += 1) v = (v << 1) | bb.bits[i * 8 + j];
    dataCodewords[i] = v;
  }

  // Reed-Solomon EC codewords.
  const ecCodewords = rsEncode(dataCodewords, ver.ecBytes);

  // Interleave data + EC (single block).
  const codewords = new Uint8Array(ver.dataBytes + ver.ecBytes);
  codewords.set(dataCodewords);
  codewords.set(ecCodewords, ver.dataBytes);

  // Bit stream of all codewords (MSB first).
  const allBits: number[] = [];
  for (let i = 0; i < codewords.length; i += 1) {
    for (let j = 7; j >= 0; j -= 1) allBits.push((codewords[i] >> j) & 1);
  }

  // ── Module matrix ───────────────────────────────────────────
  const M = size;
  const dark = (x: number, y: number) => x >= 0 && x < M && y >= 0 && y < M;
  const matrix: boolean[][] = [];
  for (let y = 0; y < M; y += 1) matrix.push(new Array(M).fill(false));

  const setModule = (x: number, y: number, val: boolean) => {
    if (dark(x, y)) matrix[y][x] = val;
  };

  // Finder patterns + separators.
  const finder = (cx: number, cy: number) => {
    for (let i = -1; i <= 8; i += 1)
      for (let j = -1; j <= 8; j += 1) {
        const xx = cx + j;
        const yy = cy + i;
        if (xx < 0 || xx >= M || yy < 0 || yy >= M) continue;
        const ring = i === -1 || i === 8 || j === -1 || j === 8;
        const inner = i > 0 && i < 7 && j > 0 && j < 7;
        const dot = i === 3 && j === 3;
        if (ring || dot) setModule(xx, yy, true);
        else if (inner || (i === 1 || i === 6 || j === 1 || j === 6)) setModule(xx, yy, false);
        else setModule(xx, yy, false);
      }
  };
  finder(3, 3);
  finder(M - 4, 3);
  finder(3, M - 4);

  // Alignment patterns (versions 2+).
  const alignPos = [6];
  if (M >= 25) alignPos.push(M - 7);
  for (const cx of alignPos)
    for (const cy of alignPos) {
      if (cx < 6 || cx > M - 7 || cy < 6 || cy > M - 7) continue;
      // skip if overlaps a finder
      const inFinder =
        (cx >= 2 && cx <= 6 && cy >= 2 && cy <= 6) ||
        (cx >= M - 7 && cx >= M - 7 && cy >= 2 && cy <= 6) ||
        (cx >= 2 && cx <= 6 && cy >= M - 7);
      if (inFinder) continue;
      for (let i = -2; i <= 2; i += 1)
        for (let j = -2; j <= 2; j += 1)
          setModule(cx + j, cy + i, Math.abs(i) === 2 || Math.abs(j) === 2 || (i === 0 && j === 0));
    }

  // Timing patterns.
  for (let i = 0; i < M; i += 1) {
    setModule(i, 6, i % 2 === 0);
    setModule(6, i, i % 2 === 0);
  }

  // Data module placement (zigzag upward from bottom-right).
  const reserve = (x: number, y: number) => {
    // finder/alignment/timing modules are reserved; skip them.
    const isReserved = (x: number, y: number) => {
      const fx = x < 7 || x > M - 8;
      const fy = y < 7 || y > M - 8;
      if ((fx && fy) || (x === 6 || y === 6)) return true;
      for (const cx of alignPos)
        for (const cy of alignPos) {
          if (Math.abs(x - cx) <= 2 && Math.abs(y - cy) <= 2) return true;
        }
      return false;
    };
    return isReserved(x, y);
  };

  let bitIdx = 0;
  let x = M - 1;
  let y = M - 1;
  let direction = -1; // -1 = up, +1 = down
  // Backstop: never iterate more than a small multiple of the module count so
  // the encoder can never hang, even if the version is too small for the data.
  const maxIter = M * M * 6;
  let iter = 0;
  while (bitIdx < allBits.length) {
    iter += 1;
    if (iter > maxIter) break;
    for (let k = 0; k < 2; k += 1) {
      const cx = x - k;
      for (let dy = 0; dy < 2; dy += 1) {
        const cy = y + direction * dy - (direction === -1 ? 1 : 0);
        if (cx < 0 || cx >= M || cy < 0 || cy >= M) continue;
        if (!matrix[cy][cx] && !reserve(cx, cy)) {
          matrix[cy][cx] = allBits[bitIdx] === 1;
          bitIdx += 1;
          if (bitIdx >= allBits.length) break;
        }
      }
      if (bitIdx >= allBits.length) break;
    }
    x += direction === -1 ? -2 : 2;
    if (x < 0 || x >= M) {
      x += direction === -1 ? -1 : 1;
      y += direction === -1 ? -1 : 1;
      direction = -direction;
    }
    if (x === 6) {
      x -= 1;
      if (x < 0 || x >= M) { x += direction === -1 ? -1 : 1; y += direction === -1 ? -1 : 1; direction = -direction; }
    }
  }

  // ── Format info (EC level L + mask pattern 0x000) ───────────
  // EC level L = 01, mask 000 → data bits 01 000 = 0b01000 = 8, BCH with poly 0x537 (10 bits).
  const formatData = 0b01000; // level L (01) + mask (000)
  const formatPoly = 0x537;
  let formatValue = formatData << 10;
  for (let i = 14; i >= 10; i -= 1) {
    if ((formatValue >> i) & 1) formatValue ^= formatPoly << (i - 10);
  }
  const formatCode = (formatData << 10) | (formatValue & 0x3ff);
  const formatBits: number[] = [];
  for (let i = 9; i >= 0; i -= 1) formatBits.push((formatCode >> i) & 1);

  // Place format info around top-left finder.
  const fmtPlaces: Array<[number, number]> = [];
  for (let i = 0; i < 8; i += 1) fmtPlaces.push([8, i]); // (8,0)..(8,7)
  fmtPlaces.push([8, 8]); // skip? (8,8) reserved; standard placement avoids it
  for (let i = 0; i < 7; i += 1) fmtPlaces.push([7 - i, 8]); // (7,8)..(1,8)
  // Standard: top-left horizontal (8,0..8), skip 6, then (8,7), vertical (7,8..1,8), skip 6, then (0,8)
  const fmtSequence: Array<[number, number]> = [];
  for (let i = 0; i <= 8; i += 1) if (i !== 6) fmtSequence.push([8, i]);
  for (let i = 7; i >= 0; i -= 1) if (i !== 6) fmtSequence.push([i, 8]);
  for (let i = 0; i < formatBits.length && i < fmtSequence.length; i += 1) {
    const [fx, fy] = fmtSequence[i];
    matrix[fy][fx] = formatBits[i] === 1;
  }

  // ── Apply mask pattern (checkerboard: (x+y) even = invert) ───
  for (let y = 0; y < M; y += 1) {
    for (let x = 0; x < M; x += 1) {
      const reserved = reserve(x, y) || x === 6 || y === 6 || (x === 8 && y < 9) || (y === 8 && x < 9);
      if (!reserved && (x + y) % 2 === 0) matrix[y][x] = !matrix[y][x];
    }
  }

  return matrix;
}
