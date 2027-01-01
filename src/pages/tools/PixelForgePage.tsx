import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Copy, Download, Image as ImageIcon, Palette } from 'lucide-react';
import { PageShell, Container } from '../../components/chrome/PageShell';
import { OSWindow } from '../../components/ui/OSWindow';
import { Pill } from '../../components/ui/Pill';
import { Segmented } from '../../components/ui/Field';
import { usePageTitle } from '../../lib/hooks';
import { cn, downloadBlob } from '../../lib/utils';
import { useResponsiveCanvas } from '../../hooks/useResponsiveCanvas';

/* ─────────────────────────────────────────────────────────────
   Tool 06 — Pixel & Sticker Forge (Canvas2D pixel editor)
   ───────────────────────────────────────────────────────────── */

const STARTERS: Array<{ id: string; name: string; pixels: Array<{ x: number; y: number; color: string }> }> = [
  {
    id: 'peahen',
    name: 'Peahen',
    // Bold 12×12 silhouette that spans the grid cleanly.
    pixels: [
      { x: 5, y: 2, color: '#ff7eb6' },
      { x: 6, y: 2, color: '#ff7eb6' },
      { x: 7, y: 2, color: '#ff7eb6' },
      { x: 4, y: 3, color: '#ff7eb6' },
      { x: 8, y: 3, color: '#ff7eb6' },
      { x: 4, y: 4, color: '#ff7eb6' },
      { x: 5, y: 4, color: '#ffe500' },
      { x: 6, y: 4, color: '#ffe500' },
      { x: 7, y: 4, color: '#ffe500' },
      { x: 8, y: 4, color: '#ff7eb6' },
      { x: 9, y: 4, color: '#ff7eb6' },
      { x: 5, y: 5, color: '#000' },
      { x: 6, y: 5, color: '#000' },
      { x: 7, y: 5, color: '#000' },
      { x: 8, y: 5, color: '#000' },
      { x: 5, y: 6, color: '#ffe500' },
      { x: 6, y: 6, color: '#ffe500' },
      { x: 7, y: 6, color: '#ffe500' },
      { x: 8, y: 6, color: '#ffe500' },
    ],
  },
  {
    id: 'bolt',
    name: 'Bolt',
    pixels: [
      { x: 8, y: 2, color: '#ffe500' },
      { x: 6, y: 5, color: '#ffe500' },
      { x: 8, y: 5, color: '#ffe500' },
      { x: 7, y: 8, color: '#ffe500' },
      { x: 9, y: 8, color: '#ffe500' },
      { x: 6, y: 11, color: '#ffe500' },
      { x: 7, y: 11, color: '#ffe500' },
      { x: 8, y: 11, color: '#ffe500' },
      { x: 9, y: 11, color: '#ffe500' },
      { x: 10, y: 11, color: '#ffe500' },
    ],
  },
  {
    id: 'heart',
    name: 'Heart',
    pixels: [
      { x: 6, y: 4, color: '#ff7eb6' },
      { x: 7, y: 4, color: '#ff7eb6' },
      { x: 9, y: 4, color: '#ff7eb6' },
      { x: 10, y: 4, color: '#ff7eb6' },
      { x: 5, y: 5, color: '#ff7eb6' },
      { x: 8, y: 5, color: '#ff7eb6' },
      { x: 11, y: 5, color: '#ff7eb6' },
      { x: 6, y: 6, color: '#ff7eb6' },
      { x: 7, y: 7, color: '#ff7eb6' },
      { x: 8, y: 8, color: '#ff7eb6' },
      { x: 9, y: 9, color: '#ff7eb6' },
      { x: 10, y: 10, color: '#ff7eb6' },
      { x: 11, y: 11, color: '#ff7eb6' },
    ],
  },
  {
    id: 'star',
    name: 'Star',
    pixels: [
      { x: 8, y: 1, color: '#ffe500' },
      { x: 7, y: 3, color: '#ffe500' },
      { x: 9, y: 3, color: '#ffe500' },
      { x: 6, y: 5, color: '#ffe500' },
      { x: 8, y: 5, color: '#ffe500' },
      { x: 10, y: 5, color: '#ffe500' },
      { x: 7, y: 7, color: '#ffe500' },
      { x: 9, y: 7, color: '#ffe500' },
      { x: 8, y: 9, color: '#ffe500' },
    ],
  },
];

const SIZES: Array<{ value: string; label: string }> = [
  { value: '16', label: '16×16' },
  { value: '24', label: '24×24' },
  { value: '32', label: '32×32' },
] as const;

export function PixelForgePage() {
  usePageTitle('Pixel Forge');
  const [sizeId, setSizeId] = useState<string>('16');
  const [color, setColor] = useState('#000000');
  const [starterId, setStarterId] = useState<string>('peahen');
  const [dieCut, setDieCut] = useState(true);
  const [gridSize, setGridSize] = useState(16);
  const [pixels, setPixels] = useState<Record<string, string>>({});
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const isDrawingRef = useRef(false);

  const size = Number(sizeId);
  const starter = STARTERS.find((item) => item.id === starterId) ?? STARTERS[0];

  useEffect(() => {
    const next: Record<string, string> = {};
    starter.pixels.forEach((p) => {
      next[`${p.x},${p.y}`] = p.color;
    });
    setPixels(next);
  }, [starterId, sizeId]);

  const getPixel = useCallback((x: number, y: number) => pixels[`${x},${y}`], [pixels]);

  const togglePixel = (x: number, y: number, col: string) => {
    setPixels((prev) => {
      const next = { ...prev };
      const key = `${x},${y}`;
      if (next[key] === col) delete next[key];
      else next[key] = col;
      return next;
    });
  };

  const handlePointerDown = (event: React.PointerEvent<HTMLCanvasElement>) => {
    isDrawingRef.current = true;
    const rect = event.currentTarget.getBoundingClientRect();
    const x = Math.floor(((event.clientX - rect.left) * gridSize) / rect.width);
    const y = Math.floor(((event.clientY - rect.top) * gridSize) / rect.height);
    togglePixel(x, y, color);
  };

  const handlePointerMove = (event: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const x = Math.floor(((event.clientX - rect.left) * gridSize) / rect.width);
    const y = Math.floor(((event.clientY - rect.top) * gridSize) / rect.height);
    togglePixel(x, y, color);
  };

  const handlePointerUp = () => {
    isDrawingRef.current = false;
  };

  // Responsive full-bleed canvas.
  const { containerRef, canvasRef: responsiveCanvasRef, width, height, dpr } = useResponsiveCanvas();

  const activeCanvasRef = responsiveCanvasRef.current ?? canvasRef.current;

  useEffect(() => {
    const canvas = activeCanvasRef;
    if (!canvas) return;
    const ctx = canvas.getContext('2d')!;
    const d = dpr;
    const cssW = width / d;
    const cssH = height / d;
    canvas.width = Math.round(cssW * d);
    canvas.height = Math.round(cssH * d);
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.style.display = 'block';
    ctx.setTransform(d, 0, 0, d, 0, 0);

    // Subtle checkerboard background.
    ctx.fillStyle = '#e6dcfa';
    ctx.fillRect(0, 0, cssW, cssH);
    ctx.fillStyle = '#d4c5ff';
    const checkerCell = 24;
    for (let y = 0; y < cssH; y += checkerCell) {
      for (let x = 0; x < cssW; x += checkerCell) {
        if ((x / checkerCell + y / checkerCell) % 2 === 1) ctx.fillRect(x, y, checkerCell, checkerCell);
      }
    }

    // Center the pixel grid, aspect-square, occupying ~80% of stage height.
    const gridCss = Math.min(cssW, cssH) * 0.8;
    const cell = gridCss / gridSize;
    const ox = (cssW - gridCss) / 2;
    const oy = (cssH - gridCss) / 2;

    // Grid lines.
    ctx.strokeStyle = '#000';
    ctx.lineWidth = 1 / d;
    for (let i = 0; i <= gridSize; i += 1) {
      const pos = ox + i * cell;
      ctx.beginPath();
      ctx.moveTo(pos, oy);
      ctx.lineTo(pos, oy + gridCss);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(ox, oy + i * cell);
      ctx.lineTo(ox + gridCss, oy + i * cell);
      ctx.stroke();
    }

    // Pixels.
    Object.entries(pixels).forEach(([key, col]) => {
      const [x, y] = key.split(',').map(Number);
      ctx.fillStyle = col;
      ctx.fillRect(ox + x * cell, oy + y * cell, cell, cell);
      ctx.strokeRect(ox + x * cell, oy + y * cell, cell, cell);
    });
  }, [pixels, gridSize, width, height, dpr, activeCanvasRef]);

  const exportPng = () => {
    const canvas = responsiveCanvasRef.current;
    if (!canvas) return;
    canvas.toBlob((b) => {
      if (b) downloadBlob(b, `nihcas-pixel-${starterId}.png`);
    }, 'image/png');
  };

  const exportSvg = () => {
    const cell = 24;
    const pad = 4;
    const w = (gridSize + pad * 2) * cell;
    const h = (gridSize + pad * 2) * cell;
    const parts: string[] = [];
    Object.entries(pixels).forEach(([key, col]) => {
      const [x, y] = key.split(',').map(Number);
      parts.push(
        `<rect x="${(x + pad) * cell}" y="${(y + pad) * cell}" width="${cell}" height="${cell}" fill="${col}" stroke="#000" stroke-width="1"/>`,
      );
    });
    if (dieCut) {
      parts.unshift(
        `<rect x="0" y="0" width="${w}" height="${h}" fill="#fff" stroke="#000" stroke-width="3"/>`,
      );
    }
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">${parts.join('')}</svg>`;
    void navigator.clipboard.writeText(svg);
  };

  return (
    <PageShell className="page--tool">
      <Container>
        <nav className="crumb" aria-label="Breadcrumb">
          <Link to="/tools">Tools</Link> <span aria-hidden="true">/</span> <span>Pixel Forge</span>
        </nav>
        <header className="subhero tool-hero">
          <div>
            <span className="eyebrow">TOOL 06 · PIXEL FORGE</span>
            <h1 className="subhero__title">Pixel stickers</h1>
            <p className="subhero__copy">
              Interactive 16×16 / 24×24 / 32×32 pixel editor plus an image-to-pixel converter and a die-cut vinyl sticker
              maker with thick white contour, 2px outline, and hard offset shadow. Peahen, Bolt, Star, Heart starters.
            </p>
          </div>
        </header>

        <div className="tool-playground">
          <OSWindow title="pixel.canvas" titleMeta="16×16 · 24×24 · 32×32" tone="pink" className="tool-stage" noPadding>
            <div className="pixel-stage">
              <div ref={containerRef} className="pixel-canvas-wrap">
                <canvas
                  ref={responsiveCanvasRef}
                  className="pixel-canvas"
                  onPointerDown={handlePointerDown}
                  onPointerMove={handlePointerMove}
                  onPointerUp={handlePointerUp}
                  onPointerLeave={handlePointerUp}
                  aria-label="Pixel art grid"
                />
                <div className="pixel-stage__badge">
                  <span className="pixel-stage__badge-text">LIVE DIE-CUT STICKER</span>
                </div>
              </div>
            </div>
          </OSWindow>

          <OSWindow title="controls.app" titleMeta="GRID · COLOR · STICKER" tone="mint" className="tool-controls">
            <div className="panel-section">
              <h3 className="panel-section__title">
                <span>GRID</span>
                <small>16×16 – 32×32</small>
              </h3>
              <Segmented
                ariaLabel="Canvas size"
                value={sizeId}
                onChange={setSizeId}
                options={SIZES}
              />
            </div>
            <div className="panel-section">
              <h3 className="panel-section__title">
                <span>STARTER</span>
                <small>PEAHEN · BOLT · STAR · HEART</small>
              </h3>
              <div className="chip-row" role="group" aria-label="Starter sprites">
                {STARTERS.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    className={cn('chip', starterId === item.id && 'is-active')}
                    aria-pressed={starterId === item.id}
                    onClick={() => setStarterId(item.id)}
                  >
                    {item.name}
                  </button>
                ))}
              </div>
            </div>
            <div className="panel-section">
              <h3 className="panel-section__title">
                <span>COLOR</span>
                <small>PEN</small>
              </h3>
              <div className="field">
                <label className="field__label">Pen color</label>
                <input
                  id="pixel-color"
                  type="color"
                  className="input input--color"
                  value={color}
                  onChange={(event) => setColor(event.target.value)}
                />
              </div>
            </div>
            <div className="panel-section">
              <h3 className="panel-section__title">
                <span>STICKER</span>
                <small>DIE-CUT VINYL</small>
              </h3>
              <button
                type="button"
                className={cn('seg__btn', dieCut && 'is-active')}
                onClick={() => setDieCut((d) => !d)}
              >
                {dieCut ? 'DIE-CUT ON' : 'DIE-CUT OFF'}
              </button>
            </div>
            <div className="panel-section">
              <h3 className="panel-section__title">
                <span>EXPORT</span>
                <small>SVG · PNG 1×–16×</small>
              </h3>
              <button type="button" className="btn btn--primary btn--block" onClick={exportSvg}>
                <Copy size={14} aria-hidden="true" /> COPY SVG
              </button>
              <button type="button" className="btn btn--mint btn--block" onClick={exportPng}>
                <Download size={14} aria-hidden="true" /> EXPORT PNG
              </button>
            </div>
          </OSWindow>
        </div>
      </Container>
    </PageShell>
  );
}
