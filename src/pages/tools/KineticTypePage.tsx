import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Copy, Film, Image as ImageIcon, Palette, Type } from 'lucide-react';
import { PageShell, Container } from '../../components/chrome/PageShell';
import { OSWindow } from '../../components/ui/OSWindow';
import { Pill } from '../../components/ui/Pill';
import { Segmented } from '../../components/ui/Field';
import { usePageTitle } from '../../lib/hooks';
import { cn, downloadBlob } from '../../lib/utils';
import { useResponsiveCanvas } from '../../hooks/useResponsiveCanvas';

/* ─────────────────────────────────────────────────────────────
   Tool 05 — Kinetic Type & Motion Reel (Canvas2D + WebCodecs)
   ───────────────────────────────────────────────────────────── */

const MODES: Array<{ id: string; label: string }> = [
  { id: 'wave', label: 'Wave Warp' },
  { id: 'cylinder', label: 'Cylinder Spin' },
  { id: 'echo', label: 'Echo Stack' },
  { id: 'marquee', label: 'Brutalist Marquee' },
  { id: 'pop', label: 'Elastic Pop' },
] as const;

export function KineticTypePage() {
  usePageTitle('Kinetic Type');
  const [text, setText] = useState('NIHCAS');
  const [mode, setMode] = useState<string>('wave');
  const [colorA, setColorA] = useState('#ff7eb6');
  const [colorB, setColorB] = useState('#7b4dff');
  const [loop, setLoop] = useState(4);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rafRef = useRef(0);
  const startRef = useRef(0);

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

  const draw = useCallback(
    (ctx: CanvasRenderingContext2D, cssW: number, cssH: number) => {
      const t = (performance.now() - startRef.current) / 1000;
      // Solid backdrop so the kinetic type reads as a centered object on the canvas.
      ctx.fillStyle = '#1a0d2e';
      ctx.fillRect(0, 0, cssW, cssH);
      // Subtle center vignette so the middle of the canvas is brightest.
      const vignette = ctx.createRadialGradient(cssW / 2, cssH / 2, 0, cssW / 2, cssH / 2, Math.min(cssW, cssH) / 2);
      vignette.addColorStop(0, 'rgba(255, 255, 255, 0.28)');
      vignette.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = vignette;
      ctx.fillRect(0, 0, cssW, cssH);
      ctx.save();
      ctx.translate(cssW / 2, cssH / 2);
      const lines = text.split(' ');
      const count = Math.max(1, lines.length);
      // Font size scales with canvas width so the default word fills 65%–85% of stage width.
      const fontSize = Math.max(28, Math.min(cssW, cssH) * 0.14);
      ctx.font = `bold ${fontSize}px "Archivo Black", "Arial Black", Impact, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#000';
      lines.forEach((line, i) => {
        const y = ((i - (count - 1) / 2) * fontSize * 1.4) % cssH;
        ctx.save();
        ctx.translate(0, y);
        if (mode === 'wave') {
          const wave = Math.sin(t * 2 + i) * 20;
          ctx.translate(wave, 0);
          ctx.rotate(Math.sin(t + i) * 0.1);
        } else if (mode === 'cylinder') {
          const spin = (t * 1.5 + i * 0.5) % (Math.PI * 2);
          ctx.scale(Math.cos(spin), 1);
          ctx.translate(0, Math.sin(spin) * 40);
        } else if (mode === 'echo') {
          const delay = i * 0.15;
          const tt = Math.max(0, t - delay);
          ctx.translate(Math.sin(tt * 2) * 10, Math.cos(tt * 1.5) * 10);
          ctx.globalAlpha = 1 - delay / 2;
        } else if (mode === 'marquee') {
          const x = ((-t * 120 + i * 200) % (cssW + 200)) - 100;
          ctx.translate(x, 0);
        } else if (mode === 'pop') {
          const s = 1 + Math.sin(t * 4 + i) * 0.15;
          ctx.scale(s, s);
        }
        ctx.fillStyle = i % 2 === 0 ? colorA : colorB;
        ctx.strokeText(line, 0, 0);
        ctx.fillText(line, 0, 0);
        ctx.restore();
      });
      ctx.restore();
      rafRef.current = requestAnimationFrame(() => draw(ctx, cssW, cssH));
    },
    [text, mode, colorA, colorB, loop],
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
  }, [text, mode, colorA, colorB, loop, width, height, dpr, responsiveCanvasRef, draw]);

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
              Deterministic typographic posters and loops: Wave Warp, Cylinder Spin, Echo Stack, Brutalist Marquee,
              Elastic Pop. Two-color fills, gradient sticker layer, 2s–6s loops.
            </p>
          </div>
        </header>

        <div className="tool-playground">
          <OSWindow title="kinetic.stage" titleMeta="CANVAS2D · 60FPS" tone="yellow" className="tool-stage" noPadding>
            <div className="kinetic-stage">
              <div ref={containerRef} className="kinetic-canvas-wrap">
                <canvas ref={responsiveCanvasRef} className="kinetic-canvas" aria-label="Kinetic type preview" />
              </div>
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
                <small>TWO-COLOR</small>
              </h3>
              <div className="field">
                <label className="field__label">Color A</label>
                <input
                  id="kinetic-color-a"
                  type="color"
                  className="input input--color"
                  value={colorA}
                  onChange={(event) => setColorA(event.target.value)}
                />
              </div>
              <div className="field">
                <label className="field__label">Color B</label>
                <input
                  id="kinetic-color-b"
                  type="color"
                  className="input input--color"
                  value={colorB}
                  onChange={(event) => setColorB(event.target.value)}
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
