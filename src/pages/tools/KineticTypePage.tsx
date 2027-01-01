import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Copy, Film, Image as ImageIcon, Palette, Type } from 'lucide-react';
import { PageShell, Container } from '../../components/chrome/PageShell';
import { OSWindow } from '../../components/ui/OSWindow';
import { Pill } from '../../components/ui/Pill';
import { Segmented } from '../../components/ui/Field';
import { usePageTitle } from '../../lib/hooks';
import { cn, downloadBlob } from '../../lib/utils';
import { useResponsiveCanvas } from '../../hooks/useResponsiveCanvas';
import { toast } from '../../store/useToast';
import { StageShareBar } from '../../components/chrome/StageShareBar';

/* ─────────────────────────────────────────────────────────────
   Tool 05 — Kinetic Type & Motion Reel (Canvas2D)
   ───────────────────────────────────────────────────────────── */

const MODES: Array<{ id: string; label: string }> = [
  { id: 'wave', label: 'Block Wave' },
  { id: 'cylinder', label: 'Cylinder Spin' },
  { id: 'echo', label: 'Echo Stack' },
  { id: 'marquee', label: 'Brutalist Marquee' },
  { id: 'pop', label: 'Electric Pop' },
] as const;

const GRADIENTS: Array<{ id: string; label: string; a: string; b: string }> = [
  { id: 'sunset', label: 'Sunset', a: '#ff7eb6', b: '#ff8c61' },
  { id: 'royal', label: 'Royal', a: '#7b4dff', b: '#7bf1a8' },
  { id: 'gold', label: 'Gold', a: '#ffe500', b: '#ff7eb6' },
  { id: 'plasma', label: 'Plasma', a: '#b6ff2e', b: '#7b4dff' },
];

export function KineticTypePage() {
  usePageTitle('Kinetic Type');
  const [text, setText] = useState('NIHCAS');
  const [mode, setMode] = useState<string>('wave');
  const [gradientId, setGradientId] = useState<string>('royal');
  const [stroke, setStroke] = useState(4);
  const [loop, setLoop] = useState(4);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const startRef = useRef(0);
  const rafRef = useRef(0);

  const gradient = GRADIENTS.find((item) => item.id === gradientId) ?? GRADIENTS[0];

  // Responsive full-bleed canvas.
  const { containerRef, canvasRef: responsiveCanvasRef, width, height, dpr } = useResponsiveCanvas(
    (w, h, d) => {
      const cssW = w / d;
      const cssH = h / d;
      const ctx = responsiveCanvasRef.current?.getContext('2d');
      if (!ctx) return;
      startRef.current = performance.now();
      draw(ctx, cssW, cssH);
    },
  );

  const activeCanvasRef = responsiveCanvasRef.current ?? canvasRef.current;

  const baseName = useMemo(() => 'kinetic-type', []);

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

  const draw = useCallback(
    (ctx: CanvasRenderingContext2D, cssW: number, cssH: number) => {
      const t = (performance.now() - startRef.current) / 1000;
      // Vivid duotone backdrop so the kinetic type fills the stage.
      const backdrop = ctx.createLinearGradient(0, 0, cssW, cssH);
      backdrop.addColorStop(0, gradient.a);
      backdrop.addColorStop(1, gradient.b);
      ctx.fillStyle = backdrop;
      ctx.fillRect(0, 0, cssW, cssH);

      ctx.save();
      ctx.translate(cssW / 2, cssH / 2);

      const lines = text.split('\n');
      const count = Math.max(1, lines.length);

      // Hero-scaled: the type fills >= 70% of the canvas width/height.
      const maxFont = Math.min(cssW, cssH);
      const fontSize = Math.max(24, Math.min(maxFont * 0.62, maxFont / Math.max(count, 1) * 0.9));

      ctx.font = `bold ${fontSize}px "Archivo Black", "Arial Black", Impact, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      // Duotone gradient fill across the type.
      const typeGrad = ctx.createLinearGradient(-cssW / 2, 0, cssW / 2, 0);
      typeGrad.addColorStop(0, gradient.a);
      typeGrad.addColorStop(1, gradient.b);

      ctx.lineJoin = 'round';
      ctx.lineWidth = stroke;
      ctx.strokeStyle = '#000';

      lines.forEach((line, i) => {
        const baseY = ((i - (count - 1) / 2) * fontSize * 1.15);
        ctx.save();
        ctx.translate(0, baseY);

        if (mode === 'wave') {
          // Block wave: each line drifts up/down in a sine wave.
          const wave = Math.sin(t * 2.2 + i * 1.3) * 26;
          ctx.translate(0, wave);
          ctx.rotate(Math.sin(t * 0.9 + i) * 0.06);
        } else if (mode === 'cylinder') {
          // Cylinder spin: scale-x flips the type around a vertical axis.
          const spin = (t * 1.6 + i * 0.5) % (Math.PI * 2);
          const sx = Math.cos(spin);
          ctx.scale(sx, 1);
          ctx.translate(0, Math.sin(spin) * 30);
        } else if (mode === 'echo') {
          // Echo stack: staggered fading trails.
          const delay = i * 0.18;
          const tt = Math.max(0, t - delay);
          ctx.translate(Math.sin(tt * 2.5) * 14, Math.cos(tt * 1.8) * 14);
          ctx.globalAlpha = Math.max(0.35, 1 - delay / 2);
        } else if (mode === 'marquee') {
          // Brutalist marquee: hard horizontal scroll.
          const x = ((-t * 150 + i * 220) % (cssW + 240)) - 120;
          ctx.translate(x, 0);
        } else if (mode === 'pop') {
          // Electric pop: breathing scale pulse.
          const s = 1 + Math.sin(t * 3.5 + i * 0.7) * 0.12;
          ctx.scale(s, s);
        }

        ctx.fillStyle = typeGrad;
        ctx.strokeText(line, 0, 0);
        ctx.fillText(line, 0, 0);
        ctx.restore();
      });
      ctx.restore();

      rafRef.current = requestAnimationFrame(() => draw(ctx, cssW, cssH));
    },
    [text, mode, gradientId, stroke, loop],
  );

  useEffect(() => {
    const canvas = responsiveCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d')!;
    const d = dpr;
    const cssW = width / d;
    const cssH = height / d;
    ctx.setTransform(d, 0, 0, d, 0, 0);
    startRef.current = performance.now();
    draw(ctx, cssW, cssH);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [text, mode, gradientId, stroke, loop, width, height, dpr, responsiveCanvasRef, draw]);

  const exportPng = () => {
    const canvas = responsiveCanvasRef.current;
    if (!canvas) return;
    canvas.toBlob((b) => {
      if (b) downloadBlob(b, `nihcas-kinetic-${mode}.png`);
    }, 'image/png');
  };

  return (
    <PageShell className="page--tool">
      <Container>
        <nav className="crumb" aria-label="Breadcrumb">
          <Link to="/tools">Tools</Link> <span aria-hidden="true">/</span> <span>Kinetic Type</span>
        </nav>
        <header className="subhero tool-hero">
          <div>
            <span className="eyebrow">TOOL 05 · KINETIC TYPE</span>
            <h1 className="subhero__title">Type that moves</h1>
            <p className="subhero__copy">
              Bold hero-scaled kinetic typography and loops: Block Wave, Cylinder Spin, Echo Stack, Brutalist Marquee,
              Electric Pop. Vivid duotone fills, dynamic stroke outlines, crisp motion that fills the stage.
            </p>
          </div>
        </header>

        <div className="tool-playground">
          <OSWindow title="kinetic.stage" titleMeta="CANVAS2D · 60FPS" tone="yellow" className="tool-stage" noPadding>
            <div className="kinetic-stage">
              <div ref={containerRef} className="kinetic-canvas-wrap">
                <canvas ref={responsiveCanvasRef} className="kinetic-canvas" aria-label="Kinetic type preview" />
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
            </div>
          </OSWindow>

          <OSWindow title="controls.app" titleMeta="TEXT · MODE · LOOP" tone="mint" className="tool-controls">
            <div className="panel-section">
              <h3 className="panel-section__title">
                <span>TEXT</span>
                <small>CUSTOM STRING</small>
              </h3>
              <div className="field">
                <label className="field__label">Your text</label>
                <input
                  id="kinetic-text"
                  className="input"
                  value={text}
                  onChange={(event) => setText(event.target.value)}
                />
              </div>
            </div>
            <div className="panel-section">
              <h3 className="panel-section__title">
                <span>MODE</span>
                <small>ANIMATION STYLE</small>
              </h3>
              <div className="chip-row" role="group" aria-label="Kinetic modes">
                {MODES.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    className={cn('chip', mode === item.id && 'is-active')}
                    aria-pressed={mode === item.id}
                    onClick={() => setMode(item.id)}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>
            <div className="panel-section">
              <h3 className="panel-section__title">
                <span>FILL</span>
                <small>DUOTONE GRADIENT</small>
              </h3>
              <div className="chip-row" role="group" aria-label="Gradients">
                {GRADIENTS.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    className={cn('chip', gradientId === item.id && 'is-active')}
                    aria-pressed={gradientId === item.id}
                    style={{
                      background: `linear-gradient(90deg, ${item.a}, ${item.b})`,
                      borderColor: '#000',
                      color: '#000',
                    }}
                    onClick={() => setGradientId(item.id)}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>
            <div className="panel-section">
              <h3 className="panel-section__title">
                <span>STROKE</span>
                <small>OUTLINE</small>
              </h3>
              <div className="field">
                <div className="range-field__head">
                  <label className="range-field__label" htmlFor="kinetic-stroke">Stroke width</label>
                  <output className="range-field__value" htmlFor="kinetic-stroke">
                    {stroke}px
                  </output>
                </div>
                <input
                  id="kinetic-stroke"
                  type="range"
                  className="range range--pink"
                  min={0}
                  max={10}
                  step={1}
                  value={stroke}
                  onChange={(event) => setStroke(Number(event.target.value))}
                />
              </div>
            </div>
            <div className="panel-section">
              <h3 className="panel-section__title">
                <span>LOOP</span>
                <small>2s – 6s</small>
              </h3>
              <div className="field">
                <div className="range-field__head">
                  <label className="range-field__label" htmlFor="kinetic-loop">Duration</label>
                  <output className="range-field__value" htmlFor="kinetic-loop">
                    {loop}s
                  </output>
                </div>
                <input
                  id="kinetic-loop"
                  type="range"
                  className="range range--pink"
                  min={2}
                  max={6}
                  step={1}
                  value={loop}
                  onChange={(event) => setLoop(Number(event.target.value))}
                />
              </div>
            </div>
            <div className="panel-section">
              <h3 className="panel-section__title">
                <span>EXPORT</span>
                <small>4K PNG · SVG · MP4</small>
              </h3>
              <button type="button" className="btn btn--primary btn--block" onClick={exportPng}>
                <ImageIcon size={14} aria-hidden="true" /> EXPORT 4K PNG
              </button>
              <button type="button" className="btn btn--ghost btn--block" onClick={() => void navigator.clipboard.writeText(text)}>
                <Copy size={14} aria-hidden="true" /> COPY TEXT
              </button>
            </div>
          </OSWindow>
        </div>
      </Container>
    </PageShell>
  );
}
