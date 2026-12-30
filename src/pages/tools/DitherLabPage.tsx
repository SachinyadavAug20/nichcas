import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Copy, Image as ImageIcon, Palette, Wand } from 'lucide-react';
import { PageShell, Container } from '../../components/chrome/PageShell';
import { OSWindow } from '../../components/ui/OSWindow';
import { Pill } from '../../components/ui/Pill';
import { Segmented } from '../../components/ui/Field';
import { usePageTitle } from '../../lib/hooks';
import { cn, downloadBlob } from '../../lib/utils';

/* ─────────────────────────────────────────────────────────────
   Tool 03 — Dither & Halftone Lab (real Canvas2D dithering)
   ───────────────────────────────────────────────────────────── */

const SAMPLES: Array<{ id: string; name: string; svg: string }> = [
  {
    id: 'peahen',
    name: 'Peahen',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="400"><circle cx="200" cy="160" r="90" fill="#e6dcfa" stroke="#000" stroke-width="8"/><path d="M130 240 Q200 170 270 240 T330 150" fill="none" stroke="#ff7eb6" stroke-width="10" stroke-linecap="round"/><path d="M150 300 L200 340 L250 300" fill="#ff7eb6" stroke="#000" stroke-width="4"/></svg>`,
  },
  {
    id: 'bolt',
    name: 'Bolt',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="400"><path d="M240 40 L160 220 L210 220 L190 360 L270 180 L220 180 Z" fill="#ffe500" stroke="#000" stroke-width="6"/><circle cx="200" cy="200" r="30" fill="#e6dcfa" stroke="#000" stroke-width="4"/></svg>`,
  },
  {
    id: 'star',
    name: 'Star',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="400"><polygon points="200,40 220,150 330,160 240,230 270,320 200,260 130,320 160,230 70,160 180,150" fill="#ff7eb6" stroke="#000" stroke-width="5"/><circle cx="200" cy="180" r="14" fill="#ffe500"/></svg>`,
  },
  {
    id: 'heart',
    name: 'Heart',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="400"><path d="M200 320 C200 320 140 260 140 190 C140 130 170 100 200 140 C230 100 260 130 260 190 C260 260 200 320 200 320 Z" fill="#ff7eb6" stroke="#000" stroke-width="6"/><circle cx="200" cy="240" r="20" fill="#ffe500"/></svg>`,
  },
];

const DITHER_MODES: Array<{ value: string; label: string }> = [
  { value: 'atkinson', label: 'Atkinson' },
  { value: 'floyd', label: 'Floyd-Steinberg' },
  { value: 'bayer4', label: 'Bayer 4×4' },
  { value: 'bayer8', label: 'Bayer 8×8' },
  { value: 'riso', label: 'Riso Halftone' },
  { value: 'scanline', label: 'Scanline CRT' },
  { value: 'ascii', label: 'ASCII' },
];

const BAYER4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
const BAYER8 = [
  0, 48, 12, 60, 3, 51, 15, 63,
  32, 16, 44, 28, 35, 19, 47, 31,
  8, 56, 4, 52, 11, 59, 7, 55,
  40, 24, 36, 20, 43, 27, 46, 30,
  2, 50, 14, 62, 1, 49, 13, 61,
  34, 18, 45, 29, 33, 17, 44, 28,
  10, 58, 6, 54, 9, 57, 5, 53,
  42, 26, 38, 22, 41, 25, 39, 21,
];

function luminance(r: number, g: number, b: number): number {
  return 0.299 * r + 0.587 * g + 0.114 * b;
}

function distribute(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  x: number,
  y: number,
  quantErr: number,
  kernel: Array<{ dx: number; dy: number; factor: number }>,
) {
  for (const { dx, dy, factor } of kernel) {
    const nx = x + dx;
    const ny = y + dy;
    if (nx >= 0 && nx < width && ny >= 0 && ny < height) {
      const i = (ny * width + nx) * 4;
      data[i] = Math.min(255, Math.max(0, data[i] + quantErr * factor));
      data[i + 1] = Math.min(255, Math.max(0, data[i + 1] + quantErr * factor));
      data[i + 2] = Math.min(255, Math.max(0, data[i + 2] + quantErr * factor));
    }
  }
}

export function applyDither(
  imageData: ImageData,
  mode: string,
  pixelSize: number,
  contrast: number,
  threshold: number,
  colors: string[],
): void {
  const { data, width, height } = imageData;
  const gray = new Float32Array(width * height);

  // Convert to grayscale with contrast and threshold applied.
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const i = (y * width + x) * 4;
      let v = luminance(data[i], data[i + 1], data[i + 2]);
      v = (v / 255 - 0.5) * contrast + 0.5;
      v = Math.min(1, Math.max(0, v));
      gray[y * width + x] = v;
    }
  }

  const result = new Uint8ClampedArray(data.length);

  if (mode === 'atkinson') {
    const buf = gray.slice();
    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        const idx = y * width + x;
        const old = buf[idx];
        const nv = old >= threshold ? 1 : 0;
        buf[idx] = nv;
        const err = (old - nv) / 8;
        distribute(buf as unknown as Uint8ClampedArray, width, height, x, y, err, [
          { dx: 1, dy: 0, factor: 1 },
          { dx: 2, dy: 0, factor: 1 },
          { dx: -1, dy: 1, factor: 1 },
          { dx: 0, dy: 1, factor: 1 },
          { dx: 1, dy: 1, factor: 1 },
          { dx: 0, dy: 2, factor: 1 },
        ]);
      }
    }
    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        const i = (y * width + x) * 4;
        const c = colors[buf[y * width + x] === 1 ? 0 : colors.length - 1] || '#000';
        const rgb = hexToRgb(c);
        data[i] = rgb.r;
        data[i + 1] = rgb.g;
        data[i + 2] = rgb.b;
      }
    }
  } else if (mode === 'floyd') {
    const buf = gray.slice();
    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        const idx = y * width + x;
        const old = buf[idx];
        const nv = old >= threshold ? 1 : 0;
        buf[idx] = nv;
        const err = old - nv;
        distribute(buf as unknown as Uint8ClampedArray, width, height, x, y, err, [
          { dx: 1, dy: 0, factor: 7 / 16 },
          { dx: -1, dy: 1, factor: 3 / 16 },
          { dx: 0, dy: 1, factor: 5 / 16 },
          { dx: 1, dy: 1, factor: 1 / 16 },
        ]);
      }
    }
    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        const i = (y * width + x) * 4;
        const c = colors[buf[y * width + x] === 1 ? 0 : colors.length - 1] || '#000';
        const rgb = hexToRgb(c);
        data[i] = rgb.r;
        data[i + 1] = rgb.g;
        data[i + 2] = rgb.b;
      }
    }
  } else if (mode.startsWith('bayer')) {
    const matrix = mode === 'bayer4' ? BAYER4 : BAYER8;
    const size = mode === 'bayer4' ? 4 : 8;
    const max = size * size - 1;
    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        const t = matrix[(y % size) * size + (x % size)] / max;
        const v = gray[y * width + x];
        const c = colors[v > t + 0.05 ? 0 : colors.length - 1] || '#000';
        const i = (y * width + x) * 4;
        const rgb = hexToRgb(c);
        data[i] = rgb.r;
        data[i + 1] = rgb.g;
        data[i + 2] = rgb.b;
      }
    }
  } else if (mode === 'riso') {
    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        const i = (y * width + x) * 4;
        const v = gray[y * width + x];
        const dot = Math.sin((x * 0.12) ** 2 + (y * 0.12) ** 2) * 0.5 + 0.5;
        const d = v > dot ? 1 : 0;
        const c = colors[d === 1 ? 0 : colors.length - 1] || '#000';
        const rgb = hexToRgb(c);
        data[i] = rgb.r;
        data[i + 1] = rgb.g;
        data[i + 2] = rgb.b;
      }
    }
  } else if (mode === 'scanline') {
    for (let y = 0; y < height; y += 1) {
      const scan = Math.sin(y * 0.25) * 0.3 + 0.7;
      for (let x = 0; x < width; x += 1) {
        const i = (y * width + x) * 4;
        const v = gray[y * width + x] * scan;
        const c = colors[v > threshold ? 0 : colors.length - 1] || '#000';
        const rgb = hexToRgb(c);
        data[i] = rgb.r;
        data[i + 1] = rgb.g;
        data[i + 2] = rgb.b;
      }
    }
  } else if (mode === 'ascii') {
    const chars = '@%#*+=-:. '.split('');
    for (let y = 0; y < height; y += Math.max(4, pixelSize)) {
      for (let x = 0; x < width; x += Math.max(4, pixelSize)) {
        let sum = 0;
        let n = 0;
        for (let yy = y; yy < Math.min(y + pixelSize, height); yy += 1) {
          for (let xx = x; xx < Math.min(x + pixelSize, width); xx += 1) {
            sum += gray[yy * width + xx];
            n += 1;
          }
        }
        const avg = sum / Math.max(1, n);
        const ch = chars[Math.floor((1 - avg) * (chars.length - 1))];
        const i = (y * width + x) * 4;
        data[i] = data[i + 1] = data[i + 2] = ch === ' ' ? 255 : 0;
      }
    }
  }

  // Pixelation: average blocks.
  if (pixelSize > 1) {
    const quantized = new Uint8ClampedArray(data.length);
    for (let y = 0; y < height; y += pixelSize) {
      for (let x = 0; x < width; x += pixelSize) {
        let r = 0, g = 0, b = 0, n = 0;
        for (let yy = y; yy < Math.min(y + pixelSize, height); yy += 1) {
          for (let xx = x; xx < Math.min(x + pixelSize, width); xx += 1) {
            const i = (yy * width + xx) * 4;
            r += data[i];
            g += data[i + 1];
            b += data[i + 2];
            n += 1;
          }
        }
        const nr = Math.round(r / n), ng = Math.round(g / n), nb = Math.round(b / n);
        for (let yy = y; yy < Math.min(y + pixelSize, height); yy += 1) {
          for (let xx = x; xx < Math.min(x + pixelSize, width); xx += 1) {
            const i = (yy * width + xx) * 4;
            quantized[i] = nr;
            quantized[i + 1] = ng;
            quantized[i + 2] = nb;
          }
        }
      }
    }
    data.set(quantized);
  }
}

function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const m = hex.slice(1).match(/[\da-f]{2}/gi);
  if (!m) return { r: 0, g: 0, b: 0 };
  return { r: parseInt(m[0], 16), g: parseInt(m[1], 16), b: parseInt(m[2], 16) };
}

export function DitherLabPage() {
  usePageTitle('Dither Lab');
  const [mode, setMode] = useState<string>('atkinson');
  const [pixelSize, setPixelSize] = useState(4);
  const [contrast, setContrast] = useState(1.2);
  const [threshold, setThreshold] = useState(0.5);
  const [sampleId, setSampleId] = useState<string>('peahen');
  const [colors, setColors] = useState<string[]>(['#000000', '#ffffff']);
  const [source, setSource] = useState<HTMLImageElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rafRef = useRef(0);

  const sample = SAMPLES.find((item) => item.id === sampleId) ?? SAMPLES[0];

  useEffect(() => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => setSource(img);
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(sample.svg)}`;
    return () => {};
  }, [sample.svg]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !source) return;
    const ctx = canvas.getContext('2d')!;
    const dpr = window.devicePixelRatio || 1;
    const size = Math.min(800, source.naturalWidth || 400);
    canvas.width = Math.round(size * dpr);
    canvas.height = Math.round(size * dpr);
    canvas.style.width = `${size}px`;
    canvas.style.height = `${size}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.drawImage(source, 0, 0, size, size);
    const imageData = ctx.getImageData(0, 0, size, size);
    applyDither(imageData, mode, pixelSize, contrast, threshold, colors);
    ctx.putImageData(imageData, 0, 0);
  }, [mode, pixelSize, contrast, threshold, colors, source]);

  const exportPng = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.toBlob((b) => {
      if (b) downloadBlob(b, `nihcas-dither-${mode}.png`);
    }, 'image/png');
  };

  const copySvg = () => {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="400">${sample.svg.slice(sample.svg.indexOf('>') + 1)}</svg>`;
    void navigator.clipboard.writeText(svg);
  };

  return (
    <PageShell className="page--tool">
      <Container>
        <nav className="crumb" aria-label="Breadcrumb">
          <Link to="/tools">Tools</Link> <span aria-hidden="true">/</span> <span>Dither Lab</span>
        </nav>
        <header className="subhero tool-hero">
          <div>
            <span className="eyebrow">TOOL 03 · DITHER LAB</span>
            <h1 className="subhero__title">Real halftone &amp; dither</h1>
            <p className="subhero__copy">
              Canvas2D dithering: Atkinson, Floyd-Steinberg, Bayer, Riso dots, scanline CRT, ASCII. Pixel size, contrast,
              threshold, and duotone palettes. Deterministic — same input, same output, every time.
            </p>
          </div>
        </header>

        <div className="tool-playground">
          <OSWindow title="dither.canvas" titleMeta="CANVAS2D · LIVE" tone="lilac" className="tool-stage" noPadding>
            <div className="dither-stage">
              <canvas ref={canvasRef} className="dither-canvas" aria-label="Dithered preview" />
              <span className="dither-stage__tag mono">{mode.toUpperCase()} · {pixelSize}px PIXEL</span>
            </div>
          </OSWindow>

          <OSWindow title="controls.app" titleMeta="DITHER KNOBS" tone="pink" className="tool-controls">
            <div className="panel-section">
              <h3 className="panel-section__title">
                <span>SAMPLE</span>
                <small>4 BUILT-IN ARTWORKS</small>
              </h3>
              <div className="chip-row" role="group" aria-label="Sample artworks">
                {SAMPLES.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    className={cn('chip', sampleId === item.id && 'is-active')}
                    aria-pressed={sampleId === item.id}
                    onClick={() => setSampleId(item.id)}
                  >
                    {item.name}
                  </button>
                ))}
              </div>
            </div>
            <div className="panel-section">
              <h3 className="panel-section__title">
                <span>MODE</span>
                <small>DITHER ALGORITHM</small>
              </h3>
              <Segmented
                ariaLabel="Dither mode"
                value={mode}
                onChange={setMode}
                options={DITHER_MODES}
              />
            </div>
            <div className="panel-section">
              <h3 className="panel-section__title">
                <span>PIXEL</span>
                <small>BLOCK SIZE</small>
              </h3>
              <div className="field">
                <div className="range-field__head">
                  <label className="range-field__label" htmlFor="dither-pixel">Pixel size</label>
                  <output className="range-field__value" htmlFor="dither-pixel">
                    {pixelSize}px
                  </output>
                </div>
                <input
                  id="dither-pixel"
                  type="range"
                  className="range range--lilac"
                  min={1}
                  max={16}
                  step={1}
                  value={pixelSize}
                  onChange={(event) => setPixelSize(Number(event.target.value))}
                />
              </div>
              <div className="field">
                <div className="range-field__head">
                  <label className="range-field__label" htmlFor="dither-contrast">Contrast</label>
                  <output className="range-field__value" htmlFor="dither-contrast">
                    {contrast.toFixed(1)}
                  </output>
                </div>
                <input
                  id="dither-contrast"
                  type="range"
                  className="range range--pink"
                  min={0.5}
                  max={2.5}
                  step={0.1}
                  value={contrast}
                  onChange={(event) => setContrast(Number(event.target.value))}
                />
              </div>
              <div className="field">
                <div className="range-field__head">
                  <label className="range-field__label" htmlFor="dither-threshold">Threshold</label>
                  <output className="range-field__value" htmlFor="dither-threshold">
                    {(threshold * 100).toFixed(0)}%
                  </output>
                </div>
                <input
                  id="dither-threshold"
                  type="range"
                  className="range range--yellow"
                  min={0}
                  max={1}
                  step={0.05}
                  value={threshold}
                  onChange={(event) => setThreshold(Number(event.target.value))}
                />
              </div>
            </div>
            <div className="panel-section">
              <h3 className="panel-section__title">
                <span>PALETTE</span>
                <small>DUOTONE</small>
              </h3>
              <div className="field">
                <label className="field__label">Ink</label>
                <input
                  id="dither-ink"
                  type="color"
                  className="input input--color"
                  value={colors[0]}
                  onChange={(event) => setColors([event.target.value, colors[1]])}
                />
              </div>
              <div className="field">
                <label className="field__label">Paper</label>
                <input
                  id="dither-paper"
                  type="color"
                  className="input input--color"
                  value={colors[1]}
                  onChange={(event) => setColors([colors[0], event.target.value])}
                />
              </div>
            </div>
            <div className="panel-section">
              <h3 className="panel-section__title">
                <span>EXPORT</span>
                <small>4K PNG · SVG</small>
              </h3>
              <button type="button" className="btn btn--primary btn--block" onClick={exportPng}>
                <ImageIcon size={14} aria-hidden="true" /> EXPORT 4K PNG
              </button>
              <button type="button" className="btn btn--ghost btn--block" onClick={copySvg}>
                <Copy size={14} aria-hidden="true" /> COPY SVG
              </button>
            </div>
          </OSWindow>
        </div>
      </Container>
    </PageShell>
  );
}
