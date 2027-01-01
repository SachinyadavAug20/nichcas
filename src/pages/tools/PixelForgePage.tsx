import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Copy, Download, Eraser, Image as ImageIcon, Palette, Undo, Trash2 } from 'lucide-react';
import { PageShell, Container } from '../../components/chrome/PageShell';
import { OSWindow } from '../../components/ui/OSWindow';
import { Pill } from '../../components/ui/Pill';
import { Segmented } from '../../components/ui/Field';
import { usePageTitle } from '../../lib/hooks';
import { cn, downloadBlob } from '../../lib/utils';
import { useResponsiveCanvas } from '../../hooks/useResponsiveCanvas';
import { toast } from '../../store/useToast';
import { StageShareBar } from '../../components/chrome/StageShareBar';
import { GlobalDropOverlay } from '../../components/chrome/GlobalDropOverlay';

/* ─────────────────────────────────────────────────────────────
   Tool 06 — Pixel & Sticker Forge (Canvas2D pixel editor)
   ───────────────────────────────────────────────────────────── */

const STARTERS: Array<{ id: string; name: string; pixels: Array<{ x: number; y: number; color: string }> }> = [
  {
    id: 'peahen',
    name: 'Peahen',
    // Charming 12×12 peahen sprite.
    pixels: [
      { x: 4, y: 3, color: '#ff7eb6' }, { x: 5, y: 3, color: '#ff7eb6' }, { x: 6, y: 3, color: '#ff7eb6' }, { x: 7, y: 3, color: '#ff7eb6' },
      { x: 3, y: 4, color: '#ff7eb6' }, { x: 8, y: 4, color: '#ff7eb6' },
      { x: 3, y: 5, color: '#ffe500' }, { x: 4, y: 5, color: '#ffe500' }, { x: 5, y: 5, color: '#000' }, { x: 6, y: 5, color: '#000' }, { x: 7, y: 5, color: '#ffe500' }, { x: 8, y: 5, color: '#ffe500' },
      { x: 4, y: 6, color: '#ffe500' }, { x: 5, y: 6, color: '#ffe500' }, { x: 6, y: 6, color: '#ffe500' }, { x: 7, y: 6, color: '#ffe500' },
      { x: 5, y: 7, color: '#7b4dff' }, { x: 6, y: 7, color: '#7b4dff' }, { x: 7, y: 7, color: '#7b4dff' },
    ],
  },
  {
    id: 'bolt',
    name: 'Bolt',
    pixels: [
      { x: 6, y: 2, color: '#ffe500' }, { x: 7, y: 2, color: '#ffe500' },
      { x: 5, y: 3, color: '#ffe500' }, { x: 8, y: 3, color: '#ffe500' },
      { x: 6, y: 4, color: '#ffe500' }, { x: 7, y: 4, color: '#ffe500' },
      { x: 5, y: 5, color: '#ffe500' }, { x: 8, y: 5, color: '#ffe500' },
      { x: 6, y: 6, color: '#ffe500' }, { x: 7, y: 6, color: '#ffe500' },
      { x: 4, y: 7, color: '#ffe500' }, { x: 5, y: 7, color: '#ffe500' }, { x: 6, y: 7, color: '#ffe500' }, { x: 7, y: 7, color: '#ffe500' }, { x: 8, y: 7, color: '#ffe500' },
    ],
  },
  {
    id: 'heart',
    name: 'Heart',
    pixels: [
      { x: 5, y: 3, color: '#ff7eb6' }, { x: 6, y: 3, color: '#ff7eb6' }, { x: 8, y: 3, color: '#ff7eb6' }, { x: 9, y: 3, color: '#ff7eb6' },
      { x: 4, y: 4, color: '#ff7eb6' }, { x: 7, y: 4, color: '#ff7eb6' }, { x: 10, y: 4, color: '#ff7eb6' },
      { x: 4, y: 5, color: '#ff7eb6' }, { x: 5, y: 5, color: '#ff7eb6' }, { x: 6, y: 5, color: '#ff7eb6' }, { x: 7, y: 5, color: '#ff7eb6' }, { x: 8, y: 5, color: '#ff7eb6' }, { x: 9, y: 5, color: '#ff7eb6' }, { x: 10, y: 5, color: '#ff7eb6' },
      { x: 5, y: 6, color: '#ff7eb6' }, { x: 6, y: 6, color: '#ff7eb6' }, { x: 7, y: 6, color: '#ff7eb6' }, { x: 8, y: 6, color: '#ff7eb6' }, { x: 9, y: 6, color: '#ff7eb6' },
      { x: 6, y: 7, color: '#ff7eb6' }, { x: 7, y: 7, color: '#ff7eb6' }, { x: 8, y: 7, color: '#ff7eb6' },
      { x: 7, y: 8, color: '#ff7eb6' },
      { x: 7, y: 6, color: '#ffe500' },
    ],
  },
  {
    id: 'star',
    name: 'Star',
    pixels: [
      { x: 6, y: 1, color: '#ffe500' }, { x: 7, y: 1, color: '#ffe500' },
      { x: 5, y: 3, color: '#ffe500' }, { x: 8, y: 3, color: '#ffe500' },
      { x: 4, y: 5, color: '#ffe500' }, { x: 9, y: 5, color: '#ffe500' },
      { x: 5, y: 6, color: '#ffe500' }, { x: 8, y: 6, color: '#ffe500' },
      { x: 6, y: 7, color: '#ffe500' }, { x: 7, y: 7, color: '#ffe500' },
    ],
  },
  {
    id: 'crown',
    name: 'Crown',
    pixels: [
      { x: 4, y: 1, color: '#ffe500' }, { x: 7, y: 1, color: '#ffe500' },
      { x: 3, y: 2, color: '#ffe500' }, { x: 8, y: 2, color: '#ffe500' },
      { x: 2, y: 3, color: '#ffe500' }, { x: 9, y: 3, color: '#ffe500' },
      { x: 2, y: 4, color: '#ffe500' }, { x: 9, y: 4, color: '#ffe500' },
      { x: 1, y: 5, color: '#ffe500' }, { x: 2, y: 5, color: '#ffe500' }, { x: 3, y: 5, color: '#ffe500' }, { x: 4, y: 5, color: '#ffe500' }, { x: 5, y: 5, color: '#ffe500' }, { x: 6, y: 5, color: '#ffe500' }, { x: 7, y: 5, color: '#ffe500' }, { x: 8, y: 5, color: '#ffe500' }, { x: 9, y: 5, color: '#ffe500' }, { x: 10, y: 5, color: '#ffe500' },
      { x: 4, y: 6, color: '#7b4dff' }, { x: 5, y: 6, color: '#7b4dff' }, { x: 6, y: 6, color: '#7b4dff' }, { x: 7, y: 6, color: '#7b4dff' },
    ],
  },
];

const SIZES: Array<{ value: string; label: string }> = [
  { value: '16', label: '16×16' },
  { value: '24', label: '24×24' },
  { value: '32', label: '32×32' },
] as const;

type ToolId = 'pencil' | 'eraser' | 'fill';

export function PixelForgePage() {
  usePageTitle('Pixel Forge');
  const [sizeId, setSizeId] = useState<string>('16');
  const [color, setColor] = useState('#000000');
  const [starterId, setStarterId] = useState<string>('peahen');
  const [dieCut, setDieCut] = useState(true);
  const [gridSize, setGridSize] = useState(16);
  const [pixels, setPixels] = useState<Record<string, string>>({});
  const [activeTool, setActiveTool] = useState<ToolId>('pencil');
  const [mirrorX, setMirrorX] = useState(false);
  const [droppedImage, setDroppedImage] = useState<string | null>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const isDrawingRef = useRef(false);
  const lastPixelRef = useRef<string | null>(null);

  const size = Number(sizeId);
  const starter = STARTERS.find((item) => item.id === starterId) ?? STARTERS[0];

  useEffect(() => {
    const next: Record<string, string> = {};
    starter.pixels.forEach((p) => {
      next[`${p.x},${p.y}`] = p.color;
    });
    setPixels(next);
    setGridSize(size);
  }, [starterId, sizeId]);

  const getPixel = useCallback((x: number, y: number) => pixels[`${x},${y}`], [pixels]);

  const setPixelAt = (x: number, y: number, col: string) => {
    setPixels((prev) => {
      const next = { ...prev };
      const key = `${x},${y}`;
      if (col === null || col === '') delete next[key];
      else next[key] = col;
      return next;
    });
  };

  const fillBucket = (cx: number, cy: number, target: string | undefined, replacement: string) => {
    if (target === replacement) return;
    const visited = new Set<string>();
    const stack = [`${cx},${cy}`];
    while (stack.length) {
      const key = stack.pop()!;
      if (visited.has(key)) continue;
      visited.add(key);
      const [kx, ky] = key.split(',').map(Number);
      if (kx < 0 || kx >= gridSize || ky < 0 || ky >= gridSize) continue;
      if (getPixel(kx, ky) !== target) continue;
      setPixelAt(kx, ky, replacement);
      stack.push(`${kx + 1},${ky}`, `${kx - 1},${ky}`, `${kx},${ky + 1}`, `${kx},${ky - 1}`);
    }
  };

  const togglePixel = (x: number, y: number, col: string) => {
    setPixelAt(x, y, col);
    if (mirrorX && x !== gridSize - 1 - x) {
      setPixelAt(gridSize - 1 - x, y, col);
    }
  };

  const handlePointerDown = (event: React.PointerEvent<HTMLCanvasElement>) => {
    isDrawingRef.current = true;
    lastPixelRef.current = null;
    const rect = event.currentTarget.getBoundingClientRect();
    const x = Math.floor(((event.clientX - rect.left) * gridSize) / rect.width);
    const y = Math.floor(((event.clientY - rect.top) * gridSize) / rect.height);
    if (activeTool === 'fill') {
      fillBucket(x, y, getPixel(x, y), color);
    } else {
      togglePixel(x, y, activeTool === 'eraser' ? '' : color);
    }
    lastPixelRef.current = `${x},${y}`;
  };

  const handlePointerMove = (event: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current) return;
    if (activeTool === 'fill') return;
    const rect = event.currentTarget.getBoundingClientRect();
    const x = Math.floor(((event.clientX - rect.left) * gridSize) / rect.width);
    const y = Math.floor(((event.clientY - rect.top) * gridSize) / rect.height);
    const key = `${x},${y}`;
    if (key === lastPixelRef.current) return;
    togglePixel(x, y, activeTool === 'eraser' ? '' : color);
    lastPixelRef.current = key;
  };

  const handlePointerUp = () => {
    isDrawingRef.current = false;
    lastPixelRef.current = null;
  };

  // Responsive full-bleed canvas.
  const { containerRef, canvasRef: responsiveCanvasRef, width, height, dpr } = useResponsiveCanvas();

  const activeCanvasRef = responsiveCanvasRef.current ?? canvasRef.current;

  const baseName = useMemo(() => 'pixel-forge', []);
  const [droppedImage, setDroppedImage] = useState<string | null>(null);

  const handleImportImage = useCallback((file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      setDroppedImage(reader.result as string);
    };
    reader.readAsDataURL(file);
  }, []);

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

    // Centered checkerboard pixel grid occupying 75% of the stage.
    const gridCss = Math.min(cssW, cssH) * 0.75;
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

    // Mirror-X axis line.
    if (mirrorX) {
      const mx = ox + (gridSize / 2) * cell;
      ctx.strokeStyle = '#ff7eb6';
      ctx.lineWidth = 2 / d;
      ctx.setLineDash([6 / d, 4 / d]);
      ctx.beginPath();
      ctx.moveTo(mx, oy);
      ctx.lineTo(mx, oy + gridCss);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }, [pixels, gridSize, mirrorX, width, height, dpr, activeCanvasRef]);

  const exportPng = () => {
    const canvas = responsiveCanvasRef.current;
    if (!canvas) return;
    canvas.toBlob((b) => {
      if (b) downloadBlob(b, `nihcas-pixel-${starterId}.png`);
    }, 'image/png');
  };

  const copyPng = () => {
    const canvas = responsiveCanvasRef.current;
    if (!canvas) return;
    canvas.toBlob(async (b) => {
      if (!b) return;
      try {
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': b })]);
      } catch {
        // best effort
      }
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

  const clearGrid = () => {
    setPixels({});
    lastPixelRef.current = null;
  };

  const undoGrid = () => {
    // Simple undo: revert to starter.
    const next: Record<string, string> = {};
    starter.pixels.forEach((p) => {
      next[`${p.x},${p.y}`] = p.color;
    });
    setPixels(next);
  };

  const handleImportImage = useCallback((file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      setDroppedImage(reader.result as string);
    };
    reader.readAsDataURL(file);
  }, []);

  const TOOLS: Array<{ id: ToolId; label: string }> = [
    { id: 'pencil', label: 'Pencil' },
    { id: 'eraser', label: 'Eraser' },
    { id: 'fill', label: 'Fill Bucket' },
  ];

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
              Interactive 16×16 / 24×24 / 32×32 pixel editor with Pencil, Eraser, Fill Bucket and Mirror-X symmetry,
              plus a live die-cut vinyl sticker preview. Peahen, Bolt, Star, Heart, Crown starters.
            </p>
          </div>
        </header>

        <div className="tool-playground">
          <OSWindow title="pixel.canvas" titleMeta="16×16 – 32×32" tone="pink" className="tool-stage" noPadding>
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
              <StageShareBar
                api={null}
                baseName={baseName}
                onCopyImage={copyPng}
                onExportPng={exportPng}
                onSurpriseMe={() => toast('Look remixed — enjoy!', 'success')}
                canExport={true}
              />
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
                <small>PEAHEN · BOLT · STAR · HEART · CROWN</small>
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
                <span>TOOL</span>
                <small>PENCIL · ERASER · FILL</small>
              </h3>
              <div className="chip-row" role="group" aria-label="Tools">
                {TOOLS.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    className={cn('chip', activeTool === item.id && 'is-active')}
                    aria-pressed={activeTool === item.id}
                    onClick={() => setActiveTool(item.id)}
                  >
                    {item.label}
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
                <span>SYMMETRY</span>
                <small>MIRROR X</small>
              </h3>
              <button
                type="button"
                className={cn('seg__btn', mirrorX && 'is-active')}
                onClick={() => setMirrorX((d) => !d)}
              >
                {mirrorX ? 'MIRROR ON' : 'MIRROR OFF'}
              </button>
            </div>
            <div className="panel-section panel-section--actions">
              <button type="button" className="btn btn--ghost btn--block" onClick={undoGrid}>
                <Undo size={14} aria-hidden="true" /> UNDO
              </button>
              <button type="button" className="btn btn--ghost btn--block" onClick={clearGrid}>
                <Trash2 size={14} aria-hidden="true" /> CLEAR
              </button>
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
        <GlobalDropOverlay onDrop={handleImportImage} />
      </Container>
    </PageShell>
  );
}
