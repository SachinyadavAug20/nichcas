import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Copy, Download, Image as ImageIcon, Palette, Wand } from 'lucide-react';
import { PageShell, Container } from '../../components/chrome/PageShell';
import { OSWindow } from '../../components/ui/OSWindow';
import { Pill } from '../../components/ui/Pill';
import { Segmented } from '../../components/ui/Field';
import { GlobalDropOverlay } from '../../components/chrome/GlobalDropOverlay';
import { usePageTitle } from '../../lib/hooks';
import { cn, downloadBlob } from '../../lib/utils';
import { useResponsiveCanvas } from '../../hooks/useResponsiveCanvas';
import { toast } from '../../store/useToast';
import { StageShareBar } from '../../components/chrome/StageShareBar';

/* ─────────────────────────────────────────────────────────────
   Tool 03 — Dither & Halftone Lab (real Canvas2D dithering)
   ───────────────────────────────────────────────────────────── */

const SAMPLES: Array<{ id: string; name: string; draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void }> = [
  {
    id: 'peahen',
    name: 'Peahen',
    draw: (ctx, w, h) => {
      const cx = w / 2, cy = h * 0.42, r = w * 0.24;
      // Body.
      ctx.fillStyle = '#e6dcfa';
      ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#000'; ctx.lineWidth = 5; ctx.stroke();
      // Neck + head crest.
      ctx.fillStyle = '#ff7eb6';
      ctx.beginPath();
      ctx.moveTo(cx - r * 0.6, cy + r * 0.55);
      ctx.quadraticCurveTo(cx, cy - r * 0.7, cx + r * 0.6, cy + r * 0.55);
      ctx.quadraticCurveTo(cx + r * 0.9, cy - r * 0.05, cx - r * 0.6, cy + r * 0.55);
      ctx.fill(); ctx.strokeStyle = '#000'; ctx.lineWidth = 3; ctx.stroke();
      // Tail fan.
      ctx.beginPath();
      ctx.moveTo(cx - r * 0.4, cy + r * 0.85);
      ctx.lineTo(cx, cy + r * 1.05);
      ctx.lineTo(cx + r * 0.4, cy + r * 0.85);
      ctx.fill(); ctx.stroke();
      // Eye.
      ctx.fillStyle = '#1a0d2e';
      ctx.beginPath(); ctx.arc(cx + r * 0.25, cy - r * 0.05, r * 0.08, 0, Math.PI * 2); ctx.fill();
    },
  },
  {
    id: 'retro-bust',
    name: 'Retro Bust',
    draw: (ctx, w, h) => {
      const cx = w / 2, cy = h * 0.5, r = w * 0.22;
      // Head.
      ctx.fillStyle = '#ffe500';
      ctx.beginPath(); ctx.arc(cx, cy - r * 0.1, r * 0.85, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#000'; ctx.lineWidth = 5; ctx.stroke();
      // Hair swoop.
      ctx.fillStyle = '#1a0d2e';
      ctx.beginPath();
      ctx.arc(cx, cy - r * 0.55, r * 0.95, Math.PI * 0.15, Math.PI * 0.85);
      ctx.lineTo(cx, cy - r * 0.55);
      ctx.fill();
      // Eyes.
      ctx.fillStyle = '#000';
      ctx.beginPath(); ctx.arc(cx - r * 0.3, cy - r * 0.18, r * 0.1, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(cx + r * 0.3, cy - r * 0.18, r * 0.1, 0, Math.PI * 2); ctx.fill();
      // Smile.
      ctx.strokeStyle = '#000'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(cx, cy + r * 0.1, r * 0.3, 0, Math.PI); ctx.stroke();
      // Shoulders.
      ctx.fillStyle = '#7bf1a8';
      ctx.beginPath(); ctx.roundRect(cx - r * 1.1, cy + r * 0.35, r * 2.2, r * 0.7, r * 0.2); ctx.fill();
      ctx.strokeStyle = '#000'; ctx.lineWidth = 4; ctx.stroke();
    },
  },
  {
    id: 'chrome-sphere',
    name: 'Chrome Sphere',
    draw: (ctx, w, h) => {
      const cx = w / 2, cy = h / 2, r = w * 0.28;
      const grad = ctx.createRadialGradient(cx - r * 0.35, cy - r * 0.35, r * 0.1, cx, cy, r);
      grad.addColorStop(0, '#ffffff');
      grad.addColorStop(0.35, '#b8c0ff');
      grad.addColorStop(0.65, '#1a0d2e');
      grad.addColorStop(1, '#000000');
      ctx.fillStyle = grad;
      ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#000'; ctx.lineWidth = 5; ctx.stroke();
      // Specular highlight.
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.beginPath(); ctx.arc(cx - r * 0.35, cy - r * 0.35, r * 0.18, 0, Math.PI * 2); ctx.fill();
      // Reflection stripe.
      const stripe = ctx.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
      stripe.addColorStop(0, 'rgba(255,255,255,0.35)');
      stripe.addColorStop(0.5, 'rgba(255,255,255,0)');
      stripe.addColorStop(1, 'rgba(0,0,0,0.25)');
      ctx.fillStyle = stripe;
      ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
    },
  },
  {
    id: 'bolt',
    name: 'Bolt',
    draw: (ctx, w, h) => {
      ctx.fillStyle = '#ffe500';
      ctx.beginPath();
      ctx.moveTo(w * 0.55, h * 0.12);
      ctx.lineTo(w * 0.38, h * 0.5);
      ctx.lineTo(w * 0.5, h * 0.5);
      ctx.lineTo(w * 0.45, h * 0.88);
      ctx.lineTo(w * 0.62, h * 0.5);
      ctx.lineTo(w * 0.5, h * 0.5);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#000'; ctx.lineWidth = 5; ctx.stroke();
      ctx.fillStyle = '#e6dcfa';
      ctx.beginPath(); ctx.arc(w / 2, h / 2, w * 0.08, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#000'; ctx.lineWidth = 3; ctx.stroke();
    },
  },
  {
    id: 'checker-wave',
    name: 'Checker Wave',
    draw: (ctx, w, h) => {
      const rows = 9, cols = 11;
      const cw = w / cols, ch = h / rows;
      for (let row = 0; row < rows; row += 1) {
        for (let col = 0; col < cols; col += 1) {
          const x = col * cw, y = row * ch;
          const wave = Math.sin(col * 1.3 + row * 0.9) * 0.5 + 0.5;
          ctx.fillStyle = wave > 0.5 ? '#ffe500' : '#1a0d2e';
          ctx.fillRect(x, y, cw, ch);
          ctx.strokeStyle = '#000'; ctx.lineWidth = 2; ctx.strokeRect(x, y, cw, ch);
        }
      }
    },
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

  // Convert to grayscale with contrast applied (0..1).
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const i = (y * width + x) * 4;
      let v = luminance(data[i], data[i + 1], data[i + 2]);
      v = (v / 255 - 0.5) * contrast + 0.5;
      gray[y * width + x] = Math.min(1, Math.max(0, v));
    }
  }

  const ink = hexToRgb(colors[0] ?? '#000000');
  const paper = hexToRgb(colors[colors.length - 1] ?? '#ffffff');

  const setPx = (i: number, useInk: boolean) => {
    if (useInk) {
      data[i] = ink.r;
      data[i + 1] = ink.g;
      data[i + 2] = ink.b;
    } else {
      data[i] = paper.r;
      data[i + 1] = paper.g;
      data[i + 2] = paper.b;
    }
    data[i + 3] = 255;
  };

  // Error diffusion helper that works in float space on the grayscale buffer.
  const diffuse = (
    buf: Float32Array,
    x: number,
    y: number,
    err: number,
    kernel: Array<{ dx: number; dy: number; factor: number }>,
  ) => {
    for (const { dx, dy, factor } of kernel) {
      const nx = x + dx;
      const ny = y + dy;
      if (nx >= 0 && nx < width && ny >= 0 && ny < height) {
        buf[ny * width + nx] += err * factor;
      }
    }
  };

  if (mode === 'atkinson' || mode === 'floyd') {
    const buf = gray.slice();
    const isAtkinson = mode === 'atkinson';
    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        const idx = y * width + x;
        let old = buf[idx];
        const nv = old >= threshold ? 1 : 0;
        buf[idx] = nv;
        const err = isAtkinson ? (old - nv) / 8 : old - nv;
        const kernel = isAtkinson
          ? [
              { dx: 1, dy: 0, factor: 1 / 8 },
              { dx: 2, dy: 0, factor: 1 / 8 },
              { dx: -1, dy: 1, factor: 1 / 8 },
              { dx: 0, dy: 1, factor: 1 / 8 },
              { dx: 1, dy: 1, factor: 1 / 8 },
              { dx: 0, dy: 2, factor: 1 / 8 },
            ]
          : [
              { dx: 1, dy: 0, factor: 7 / 16 },
              { dx: -1, dy: 1, factor: 3 / 16 },
              { dx: 0, dy: 1, factor: 5 / 16 },
              { dx: 1, dy: 1, factor: 1 / 16 },
            ];
        diffuse(buf, x, y, err, kernel);
      }
    }
    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        const i = (y * width + x) * 4;
        setPx(i, buf[y * width + x] >= threshold);
      }
    }
  } else if (mode.startsWith('bayer')) {
    const matrix = mode === 'bayer4' ? BAYER4 : BAYER8;
    const size = mode === 'bayer4' ? 4 : 8;
    const max = size * size - 1;
    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        const i = (y * width + x) * 4;
        const t = matrix[(y % size) * size + (x % size)] / max;
        setPx(i, gray[y * width + x] > t + 0.05);
      }
    }
  } else if (mode === 'riso') {
    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        const i = (y * width + x) * 4;
        const dot = Math.sin((x * 0.12) ** 2 + (y * 0.12) ** 2) * 0.5 + 0.5;
        setPx(i, gray[y * width + x] > dot);
      }
    }
  } else if (mode === 'scanline') {
    for (let y = 0; y < height; y += 1) {
      const scan = Math.sin(y * 0.25) * 0.3 + 0.7;
      for (let x = 0; x < width; x += 1) {
        const i = (y * width + x) * 4;
        setPx(i, gray[y * width + x] * scan > threshold);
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
        const useInk = ch !== ' ';
        for (let yy = y; yy < Math.min(y + pixelSize, height); yy += 1) {
          for (let xx = x; xx < Math.min(x + pixelSize, width); xx += 1) {
            const i = (yy * width + xx) * 4;
            setPx(i, useInk);
          }
        }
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
            quantized[i + 3] = 255;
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
  const [contrast, setContrast] = useState(0.5);
  const [threshold, setThreshold] = useState(0.7);
  const [sampleId, setSampleId] = useState<string>('peahen');
  const [colors, setColors] = useState<string[]>(['#000000', '#ffffff']);
  const [dropped, setDropped] = useState<File | null>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);

  const sample = SAMPLES.find((item) => item.id === sampleId) ?? SAMPLES[0];

  // Responsive full-bleed canvas.
  const { containerRef, canvasRef: responsiveCanvasRef, width, height, dpr } = useResponsiveCanvas(
    (w, h, d) => {
      const canvas = responsiveCanvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d')!;
      ctx.setTransform(d, 0, 0, d, 0, 0);
      drawFrame(ctx, canvas.clientWidth, canvas.clientHeight);
    },
  );

  const activeCanvasRef = responsiveCanvasRef.current ?? canvasRef.current;

  const baseName = useMemo(() => 'dither-lab', []);

  const drawFrame = useCallback(
    (ctx: CanvasRenderingContext2D, cssW: number, cssH: number) => {
      const canvas = activeCanvasRef;
      if (!canvas) return;
      // Always render at the canvas element's actual CSS size so the stage is
      // fully covered even if the caller passes stale/zero dimensions.
      const w = Math.max(1, Math.floor(canvas.clientWidth));
      const h = Math.max(1, Math.floor(canvas.clientHeight));
      // Checkerboard mat behind the artwork: subtle dark-violet/ink mat.
      ctx.fillStyle = '#231636';
      ctx.fillRect(0, 0, w, h);
      ctx.imageSmoothingEnabled = false;
      ctx.strokeStyle = '#7bf1a8';
      ctx.lineWidth = 1;
      ctx.setLineDash([10, 10]);
      ctx.strokeRect(0.5, 0.5, w - 1, h - 1);
      ctx.setLineDash([]);

      const dpr = window.devicePixelRatio || 1;
      const drawW = Math.max(1, Math.floor(w * dpr));
      const drawH = Math.max(1, Math.floor(h * dpr));

      let source: HTMLImageElement | HTMLCanvasElement | null = null;
      let sw = 0, sh = 0;

      if (imgRef.current) {
        source = imgRef.current;
        sw = imgRef.current.naturalWidth || drawW;
        sh = imgRef.current.naturalHeight || drawH;
      } else {
        // Offscreen sample canvas drawn at buffer resolution.
        const sampleCanvas = document.createElement('canvas');
        sampleCanvas.width = drawW;
        sampleCanvas.height = drawH;
        const sctx = sampleCanvas.getContext('2d')!;
        sctx.fillStyle = '#ffffff';
        sctx.fillRect(0, 0, drawW, drawH);
        sample.draw(sctx, drawW, drawH);
        source = sampleCanvas;
        sw = drawW;
        sh = drawH;
      }

      // Centered object-contain math: occupy 82%–92% of stage.
      const fit = 0.88;
      const scale = Math.min((w * fit) / sw, (h * fit) / sh);
      const dw = sw * scale;
      const dh = sh * scale;
      const dx = (w - dw) / 2;
      const dy = (h - dh) / 2;

      ctx.drawImage(source!, dx, dy, dw, dh);

      const imageData = ctx.getImageData(0, 0, w, h);
      applyDither(imageData, mode, pixelSize, contrast, threshold, colors);
      ctx.putImageData(imageData, 0, 0);
    },
    [mode, pixelSize, contrast, threshold, activeCanvasRef],
  );

  useEffect(() => {
    const canvas = responsiveCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d')!;
    const d = window.devicePixelRatio || 1;
    ctx.setTransform(d, 0, 0, d, 0, 0);
    drawFrame(ctx, canvas.clientWidth, canvas.clientHeight);
  }, [mode, pixelSize, contrast, threshold, colors, sample, width, height, dpr, responsiveCanvasRef, drawFrame]);

  const handleDrop = useCallback((file: File) => {
    if (!file.type.startsWith('image/')) return;
    setDropped(file);
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      imgRef.current = img;
      const canvas = responsiveCanvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d')!;
      const d = window.devicePixelRatio || 1;
      const cssW = canvas.clientWidth;
      const cssH = canvas.clientHeight;
      ctx.setTransform(d, 0, 0, d, 0, 0);
      drawFrame(ctx, cssW, cssH);
    };
    img.src = url;
  }, [responsiveCanvasRef, drawFrame]);

  const handleDragOver = (event: React.DragEvent) => {
    event.preventDefault();
  };

  const handleDropEvent = (event: React.DragEvent) => {
    event.preventDefault();
    const file = event.dataTransfer.files[0];
    if (file) handleDrop(file);
  };

  const clearImage = () => {
    setDropped(null);
    imgRef.current = null;
    const canvas = responsiveCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d')!;
    const d = window.devicePixelRatio || 1;
    const cssW = canvas.clientWidth;
    const cssH = canvas.clientHeight;
    ctx.setTransform(d, 0, 0, d, 0, 0);
    drawFrame(ctx, cssW, cssH);
  };

  const exportPng = () => {
    const canvas = responsiveCanvasRef.current;
    if (!canvas) return;
    canvas.toBlob((b) => {
      if (b) downloadBlob(b, `nihcas-dither-${mode}.png`);
    }, 'image/png');
  };

  const copyPng = async (): Promise<boolean> => {
    const canvas = responsiveCanvasRef.current;
    if (!canvas) return false;
    try {
      const b = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
      if (!b) return false;
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': b })]);
      return true;
    } catch {
      return false;
    }
  };

  const copySvg = () => {
    const code = `// NIHCAS Dither Lab — ${sample.name}\nmode: ${mode}\npixelSize: ${pixelSize}px\ncontrast: ${contrast}\nthreshold: ${threshold}\ncolors: ${colors.join(', ')}\n`;
    void navigator.clipboard.writeText(code);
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
              threshold, and duotone palettes. Drag an image onto the canvas or pick a built-in starter. Deterministic —
              same input, same output, every time.
            </p>
          </div>
        </header>

        <div className="tool-playground">
          <OSWindow title="dither.canvas" titleMeta="CANVAS2D · LIVE" tone="lilac" className="tool-stage" noPadding>
            <div className="dither-stage" onDrop={handleDropEvent} onDragOver={handleDragOver}>
              <div ref={containerRef} className="dither-canvas-wrap">
                <canvas ref={responsiveCanvasRef} className="dither-canvas" aria-label="Dithered preview" />
              </div>
              <StageShareBar
                api={null}
                baseName={baseName}
                guide="1:1"
                peahenBadge={false}
                onCopyImage={copyPng}
                onExportPng={exportPng}
                onSurpriseMe={() => toast('Look remixed — enjoy!', 'success')}
                canExport={true}
              />
              <span className="dither-stage__tag mono">{mode.toUpperCase()} · {pixelSize}px PIXEL</span>
              {dropped && (
                <button
                  type="button"
                  className="dither-stage__clear"
                  title="Remove uploaded image"
                  onClick={clearImage}
                >
                  ✕
                </button>
              )}
            </div>
          </OSWindow>

          <OSWindow title="controls.app" titleMeta="DITHER KNOBS" tone="pink" className="tool-controls">
            <div className="panel-section">
              <h3 className="panel-section__title">
                <span>SAMPLE</span>
                <small>4 BUILT-IN ARTWORKS + DROP YOUR OWN</small>
              </h3>
              <div className="chip-row" role="group" aria-label="Sample artworks">
                {SAMPLES.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    className={cn('chip', sampleId === item.id && 'is-active')}
                    aria-pressed={sampleId === item.id}
                    onClick={() => {
                      setSampleId(item.id);
                      setDropped(null);
                      imgRef.current = null;
                    }}
                  >
                    {item.name}
                  </button>
                ))}
              </div>
              <p className="panel-note">Drag any PNG/JPG/WebP straight onto the canvas above — processed 100% locally.</p>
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
                <small>4K PNG · COPY</small>
              </h3>
              <button type="button" className="btn btn--primary btn--block" onClick={exportPng}>
                <ImageIcon size={14} aria-hidden="true" /> EXPORT 4K PNG
              </button>
              <button type="button" className="btn btn--mint btn--block" onClick={copyPng}>
                <Copy size={14} aria-hidden="true" /> COPY PNG
              </button>
              <button type="button" className="btn btn--ghost btn--block" onClick={copySvg}>
                <Copy size={14} aria-hidden="true" /> COPY SVG
              </button>
            </div>
          </OSWindow>
        </div>
        <GlobalDropOverlay onDrop={handleDrop} />
      </Container>
    </PageShell>
  );
}
