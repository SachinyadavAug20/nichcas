import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Copy, Download, Image as ImageIcon } from 'lucide-react';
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
   Tool 04 — Shots & Mockup Stage (real Canvas2D mockups)
   ───────────────────────────────────────────────────────────── */

const SAMPLES: Array<{ id: string; name: string; svg: string }> = [
  {
    id: 'nihcas-home',
    name: 'NIHCAS Dashboard',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" width="900" height="600"><rect width="900" height="600" fill="#e6dcfa"/><rect x="40" y="40" width="220" height="40" rx="4" fill="#ffe500" stroke="#000" stroke-width="3"/><rect x="290" y="40" width="150" height="40" rx="4" fill="#7bf1a8" stroke="#000" stroke-width="3"/><rect x="470" y="40" width="160" height="40" rx="4" fill="#ff7eb6" stroke="#000" stroke-width="3"/><rect x="40" y="110" width="320" height="450" fill="#fff" stroke="#000" stroke-width="4"/><circle cx="200" cy="340" r="110" fill="#ff7eb6" stroke="#000" stroke-width="5"/><text x="560" y="180" font-family="Archivo Black, sans-serif" font-size="40" fill="#1a0d2e">NIHCAS</text><text x="560" y="230" font-family="Space Grotesk, sans-serif" font-size="22" fill="#7b4dff">Make it pop.</text><rect x="560" y="280" width="260" height="120" fill="#b8c0ff" stroke="#000" stroke-width="3"/><rect x="560" y="430" width="260" height="100" fill="#ffe500" stroke="#000" stroke-width="3"/></svg>`,
  },
  {
    id: 'brutalist',
    name: 'Brutalist Poster',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" width="900" height="600"><rect width="900" height="600" fill="#1a0d2e"/><rect x="60" y="60" width="300" height="480" fill="#ffe500" stroke="#000" stroke-width="8"/><rect x="390" y="60" width="450" height="480" fill="#ff7eb6" stroke="#000" stroke-width="8"/><text x="210" y="200" font-family="Archivo Black, sans-serif" font-size="64" fill="#000" text-anchor="middle">NIH</text><text x="210" y="320" font-family="Archivo Black, sans-serif" font-size="64" fill="#000" text-anchor="middle">CAS</text><circle cx="615" cy="200" r="90" fill="#7bf1a8" stroke="#000" stroke-width="6"/><circle cx="615" cy="420" r="90" fill="#7b4dff" stroke="#000" stroke-width="6"/></svg>`,
  },
  {
    id: 'gradient-card',
    name: 'Gradient Product Card',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" width="900" height="600"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#ff7eb6"/><stop offset="50%" stop-color="#7b4dff"/><stop offset="100%" stop-color="#7bf1a8"/></linearGradient></defs><rect width="900" height="600" fill="#f9f8f4"/><rect x="60" y="120" width="780" height="360" fill="url(#g)" stroke="#000" stroke-width="6"/><rect x="60" y="60" width="200" height="44" rx="4" fill="#1a0d2e"/><rect x="60" y="500" width="260" height="40" rx="4" fill="#ffe500" stroke="#000" stroke-width="3"/><text x="360" y="300" font-family="Archivo Black, sans-serif" font-size="48" fill="#fff" text-anchor="middle">LAUNCH</text><text x="360" y="350" font-family="Space Grotesk, sans-serif" font-size="24" fill="#fff" text-anchor="middle">Something incredible</text></svg>`,
  },
];

const FRAMES: Array<{ id: string; label: string }> = [
  { id: 'window', label: 'OS 9 Mint Window' },
  { id: 'browser', label: 'Clean Browser' },
  { id: 'phone', label: 'Phone Bezel' },
  { id: 'tilt', label: '3D Perspective Tilt' },
] as const;

const BACKDROPS: Array<{ id: string; label: string; css: string }> = [
  { id: 'lilac', label: 'Lilac Dot-Grid', css: 'radial-gradient(circle, #f4efff 1px, transparent 1.3px) 0 0 / 24px 24px, #e6dcfa' },
  { id: 'mesh', label: 'Sunset Mesh', css: 'linear-gradient(135deg, #ff7eb6 0%, #ff8c61 35%, #7b4dff 70%, #1a0d2e 100%)' },
  { id: 'midnight', label: 'Midnight Violet', css: 'radial-gradient(circle at 50% 50%, #3a2a8c 0%, #1a0d2e 60%, #0b0712 100%)' },
  { id: 'mint', label: 'Mint Grid', css: 'linear-gradient(90deg, #7bf1a8 1px, transparent 1px) 0 0 / 30px 30px, linear-gradient(#7bf1a8 1px, transparent 1px) 0 0 / 30px 30px, #d9fbe5' },
] as const;

export function MockupStagePage() {
  usePageTitle('Mockup Stage');
  const [frameId, setFrameId] = useState<string>('window');
  const [backdropId, setBackdropId] = useState<string>('lilac');
  const [sampleId, setSampleId] = useState<string>('nihcas-home');
  const [padding, setPadding] = useState(40);
  const [radius, setRadius] = useState(12);
  const [tiltX, setTiltX] = useState(8);
  const [tiltY, setTiltY] = useState(-6);
  const [shadow, setShadow] = useState<'none' | 'hard' | 'soft'>('hard');
  const [aspect, setAspect] = useState<'16:9' | '4:3' | '1:1' | '9:16'>('16:9');
  const [dropped, setDropped] = useState<File | null>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const sourceRef = useRef<HTMLImageElement | null>(null);
  const rafRef = useRef(0);

  const sample = SAMPLES.find((item) => item.id === sampleId) ?? SAMPLES[0];
  const frame = FRAMES.find((item) => item.id === frameId) ?? FRAMES[0];
  const backdrop = BACKDROPS.find((item) => item.id === backdropId) ?? BACKDROPS[0];

  // Responsive full-bleed canvas.
  const { containerRef, canvasRef: responsiveCanvasRef, width, height, dpr } = useResponsiveCanvas(
    (w, h, d) => {
      const cssW = w / d;
      const cssH = h / d;
      draw(cssW, cssH);
    },
  );

  const activeCanvasRef = responsiveCanvasRef.current ?? canvasRef.current;

  const baseName = useMemo(() => 'mockup-stage', []);

  const [, forceUpdate] = useState(0);
  const draw = useCallback(
    (cssW: number, cssH: number) => {
      const canvas = activeCanvasRef;
      if (!canvas) return;
      const ctx = canvas.getContext('2d')!;
      const d = window.devicePixelRatio || 1;
      canvas.width = Math.max(200, Math.round(cssW * d));
      canvas.height = Math.max(200, Math.round(cssH * d));
      ctx.setTransform(d, 0, 0, d, 0, 0);
      ctx.clearRect(0, 0, cssW, cssH);

      // Backdrop
      ctx.fillStyle = backdrop.css;
      ctx.fillRect(0, 0, cssW, cssH);

      // Dot grid extra for lilac
      if (backdropId === 'lilac') {
        ctx.strokeStyle = 'rgba(26, 13, 46, 0.15)';
        ctx.lineWidth = 1;
        for (let x = 0; x < cssW; x += 24) {
          ctx.beginPath();
          ctx.moveTo(x, 0);
          ctx.lineTo(x, cssH);
          ctx.stroke();
        }
        for (let y = 0; y < cssH; y += 24) {
          ctx.beginPath();
          ctx.moveTo(0, y);
          ctx.lineTo(cssW, y);
          ctx.stroke();
        }
      }

      const source = sourceRef.current;
      if (!source) {
        forceUpdate(f => f + 1);
        return;
      }

      // Compute mockup area
      const [arW, arH] = aspect.split(':').map(Number);
      const ar = arW / arH;
      const maxW = cssW - padding * 2;
      const maxH = cssH - padding * 2;
      let boxW = maxW;
      let boxH = maxW / ar;
      if (boxH > maxH) {
        boxH = maxH;
        boxW = maxH * ar;
      }
      const bx = (cssW - boxW) / 2;
      const by = (cssH - boxH) / 2;

      // Shadow
      if (shadow === 'hard') {
        ctx.fillStyle = 'rgba(0,0,0,0.45)';
        ctx.beginPath();
        ctx.roundRect(bx + 6, by + 6, boxW, boxH, radius);
        ctx.fill();
      } else if (shadow === 'soft') {
        const grad = ctx.createRadialGradient(bx + boxW / 2, by + boxH / 2, 0, bx + boxW / 2, by + boxH / 2, boxW);
        grad.addColorStop(0, 'rgba(0,0,0,0.35)');
        grad.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = grad;
        ctx.fillRect(bx - boxW * 0.5, by - boxH * 0.5, boxW * 2, boxH * 2);
      }

      // Frame
      ctx.save();
      ctx.translate(bx, by);
      if (frameId === 'tilt') {
        ctx.translate(boxW / 2, boxH / 2);
        ctx.rotate((tiltX * Math.PI) / 180);
        ctx.rotate((tiltY * Math.PI) / 180);
        ctx.translate(-boxW / 2, -boxH / 2);
      }

      // Window frame
      if (frameId === 'window') {
        ctx.fillStyle = '#f9f8f4';
        ctx.fillRect(0, 0, boxW, boxH);
        ctx.strokeStyle = '#000';
        ctx.lineWidth = 3;
        ctx.strokeRect(0, 0, boxW, boxH);
        // title bar
        ctx.fillStyle = '#7bf1a8';
        ctx.fillRect(0, 0, boxW, 36);
        ctx.fillStyle = '#000';
        ctx.font = 'bold 14px monospace';
        ctx.fillText('mockup.app', 14, 24);
        // Traffic lights.
        const tl = ['#ff5f56', '#ffbd2e', '#27c93f'];
        tl.forEach((c, i) => {
          ctx.fillStyle = c;
          ctx.beginPath();
          ctx.arc(16 + i * 22, 18, 7, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#000';
          ctx.lineWidth = 1.5;
          ctx.stroke();
        });
        ctx.lineWidth = 2;
        ctx.strokeRect(0, 36, boxW, boxH - 36);
      } else if (frameId === 'browser') {
        ctx.fillStyle = '#f4efff';
        ctx.fillRect(0, 0, boxW, boxH);
        ctx.strokeStyle = '#000';
        ctx.lineWidth = 3;
        ctx.strokeRect(0, 0, boxW, boxH);
        ctx.fillStyle = '#7b4dff';
        ctx.fillRect(0, 0, boxW, 38);
        ctx.fillStyle = '#000';
        ctx.font = 'bold 13px monospace';
        ctx.fillText('nihcas.app', 14, 25);
        // URL pill.
        ctx.fillStyle = '#fff';
        ctx.beginPath();
        ctx.roundRect(60, 10, 220, 20, 10);
        ctx.fill();
        ctx.strokeStyle = '#000';
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.fillStyle = '#666';
        ctx.font = '11px monospace';
        ctx.fillText('nihcas.app/mockup', 70, 26);
      } else if (frameId === 'phone') {
        const bezel = 42;
        ctx.fillStyle = '#1a1a1a';
        ctx.beginPath();
        ctx.roundRect(0, 0, boxW, boxH, radius + 10);
        ctx.fill();
        ctx.fillStyle = '#fff';
        ctx.beginPath();
        ctx.roundRect(bezel, bezel, boxW - bezel * 2, boxH - bezel * 2, radius);
        ctx.fill();
        ctx.drawImage(source, bezel, bezel, boxW - bezel * 2, boxH - bezel * 2);
        ctx.restore();
        forceUpdate(f => f + 1);
        return;
      } else {
        ctx.fillStyle = '#fff';
        ctx.fillRect(0, 0, boxW, boxH);
        ctx.strokeStyle = '#000';
        ctx.lineWidth = 3;
        ctx.strokeRect(0, 0, boxW, boxH);
      }

      // Content image — occupy most of the frame below the title bar.
      const titleH = frameId === 'window' || frameId === 'browser' ? 36 : 0;
      ctx.drawImage(source, 34, 34 + titleH, boxW - 68, boxH - 68 - titleH);

      // Glossy reflection sheen on the isometric tilt card.
      if (frameId === 'tilt') {
        const sheen = ctx.createLinearGradient(0, 0, boxW, boxH * 0.6);
        sheen.addColorStop(0, 'rgba(255,255,255,0.55)');
        sheen.addColorStop(0.35, 'rgba(255,255,255,0)');
        sheen.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = sheen;
        ctx.fillRect(0, 0, boxW, boxH * 0.5);
      }

      ctx.restore();
      forceUpdate(f => f + 1);
    },
    [frameId, backdropId, sampleId, padding, radius, tiltX, tiltY, shadow, aspect, sourceRef.current, activeCanvasRef, backdrop.css],
  );

  // Load sample or dropped image.
  useEffect(() => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      sourceRef.current = img;
      const canvas = responsiveCanvasRef.current;
      if (!canvas) return;
      const d = window.devicePixelRatio || 1;
      const cssW = canvas.clientWidth;
      const cssH = canvas.clientHeight;
      draw(cssW, cssH);
    };
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(sample.svg)}`;
    return () => {};
  }, [sample.svg, draw, responsiveCanvasRef]);

  const handleDrop = useCallback((file: File) => {
    if (!file.type.startsWith('image/')) return;
    setDropped(file);
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      sourceRef.current = img;
      const canvas = responsiveCanvasRef.current;
      if (!canvas) return;
      const d = window.devicePixelRatio || 1;
      const cssW = canvas.clientWidth;
      const cssH = canvas.clientHeight;
      draw(cssW, cssH);
    };
    img.src = url;
  }, [draw, responsiveCanvasRef]);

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
    sourceRef.current = null;
    // reload sample
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      sourceRef.current = img;
      const canvas = responsiveCanvasRef.current;
      if (!canvas) return;
      const d = window.devicePixelRatio || 1;
      const cssW = canvas.clientWidth;
      const cssH = canvas.clientHeight;
      draw(cssW, cssH);
    };
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(sample.svg)}`;
  };

  useEffect(() => {
    const canvas = responsiveCanvasRef.current;
    if (!canvas || !sourceRef.current) return;
    const d = window.devicePixelRatio || 1;
    const cssW = canvas.clientWidth;
    const cssH = canvas.clientHeight;
    draw(cssW, cssH);
  }, [width, height, dpr, draw, responsiveCanvasRef, sourceRef.current]);

  const exportPng = () => {
    const canvas = responsiveCanvasRef.current;
    if (!canvas) return;
    canvas.toBlob((b) => {
      if (b) downloadBlob(b, `nihcas-mockup-${frameId}.png`);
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

  return (
    <PageShell className="page--tool">
      <Container>
        <nav className="crumb" aria-label="Breadcrumb">
          <Link to="/tools">Tools</Link> <span aria-hidden="true">/</span> <span>Mockup Stage</span>
        </nav>
        <header className="subhero tool-hero">
          <div>
            <span className="eyebrow">TOOL 04 · MOCKUP STAGE</span>
            <h1 className="subhero__title">Frame it like a product</h1>
            <p className="subhero__copy">
              Drop any screenshot or image and frame it inside an OS 9 Mint Window, a clean browser, a phone bezel, or a
              floating 3D perspective tilt over lilac dot-grid, mesh gradient, or solid backdrops.
            </p>
          </div>
        </header>

        <div className="tool-playground">
          <OSWindow title="mockup.stage" titleMeta="CANVAS2D · 4K PNG" tone="yellow" className="tool-stage" noPadding>
            <div className="mockup-stage" onDrop={handleDropEvent} onDragOver={handleDragOver}>
              <div ref={containerRef} className="mockup-canvas-wrap">
                <canvas ref={responsiveCanvasRef} className="mockup-canvas" aria-label="Mockup preview" />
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
              {dropped && (
                <button
                  type="button"
                  className="mockup-stage__clear"
                  title="Remove uploaded image"
                  onClick={clearImage}
                >
                  ✕
                </button>
              )}
            </div>
          </OSWindow>

          <OSWindow title="controls.app" titleMeta="FRAME · BACKDROP · EXPORT" tone="mint" className="tool-controls">
            <div className="panel-section">
              <h3 className="panel-section__title">
                <span>SAMPLE</span>
                <small>BUILT-IN ARTWORKS + DROP YOUR OWN</small>
              </h3>
              <div className="chip-row" role="group" aria-label="Samples">
                {SAMPLES.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    className={cn('chip', sampleId === item.id && 'is-active')}
                    aria-pressed={sampleId === item.id}
                    onClick={() => {
                      setSampleId(item.id);
                      setDropped(null);
                    }}
                  >
                    {item.name}
                  </button>
                ))}
              </div>
              <p className="panel-note">Drag any PNG/JPG/WebP straight onto the stage — processed 100% locally.</p>
            </div>
            <div className="panel-section">
              <h3 className="panel-section__title">
                <span>FRAME</span>
                <small>OS 9 · BROWSER · PHONE · 3D</small>
              </h3>
              <Segmented
                ariaLabel="Frame"
                value={frameId}
                onChange={setFrameId}
                options={FRAMES.map((f) => ({ value: f.id, label: f.label }))}
              />
            </div>
            <div className="panel-section">
              <h3 className="panel-section__title">
                <span>BACKDROP</span>
                <small>STAGE</small>
              </h3>
              <Segmented
                ariaLabel="Backdrop"
                value={backdropId}
                onChange={setBackdropId}
                options={BACKDROPS.map((b) => ({ value: b.id, label: b.label }))}
              />
            </div>
            <div className="panel-section">
              <h3 className="panel-section__title">
                <span>GEOMETRY</span>
                <small>FRAME &amp; TILT</small>
              </h3>
              <div className="field">
                <div className="range-field__head">
                  <label className="range-field__label" htmlFor="mockup-padding">Padding</label>
                  <output className="range-field__value" htmlFor="mockup-padding">
                    {padding}px
                  </output>
                </div>
                <input
                  id="mockup-padding"
                  type="range"
                  className="range range--yellow"
                  min={0}
                  max={120}
                  step={4}
                  value={padding}
                  onChange={(event) => setPadding(Number(event.target.value))}
                />
              </div>
              <div className="field">
                <div className="range-field__head">
                  <label className="range-field__label" htmlFor="mockup-radius">Corner radius</label>
                  <output className="range-field__value" htmlFor="mockup-radius">
                    {radius}px
                  </output>
                </div>
                <input
                  id="mockup-radius"
                  type="range"
                  className="range range--lilac"
                  min={0}
                  max={48}
                  step={2}
                  value={radius}
                  onChange={(event) => setRadius(Number(event.target.value))}
                />
              </div>
              {frameId === 'tilt' && (
                <>
                  <div className="field">
                    <div className="range-field__head">
                      <label className="range-field__label" htmlFor="mockup-tiltx">Tilt X</label>
                      <output className="range-field__value" htmlFor="mockup-tiltx">
                        {tiltX}°
                      </output>
                    </div>
                    <input
                      id="mockup-tiltx"
                      type="range"
                      className="range range--pink"
                      min={-30}
                      max={30}
                      step={1}
                      value={tiltX}
                      onChange={(event) => setTiltX(Number(event.target.value))}
                    />
                  </div>
                  <div className="field">
                    <div className="range-field__head">
                      <label className="range-field__label" htmlFor="mockup-tilty">Tilt Y</label>
                      <output className="range-field__value" htmlFor="mockup-tilty">
                        {tiltY}°
                      </output>
                    </div>
                    <input
                      id="mockup-tilty"
                      type="range"
                      className="range range--pink"
                      min={-30}
                      max={30}
                      step={1}
                      value={tiltY}
                      onChange={(event) => setTiltY(Number(event.target.value))}
                    />
                  </div>
                </>
              )}
            </div>
            <div className="panel-section">
              <h3 className="panel-section__title">
                <span>SHADOW</span>
                <small>HARD / SOFT</small>
              </h3>
              <div className="seg seg--block" role="group" aria-label="Shadow">
                {(['none', 'hard', 'soft'] as const).map((s) => (
                  <button
                    key={s}
                    type="button"
                    className={cn('seg__btn', shadow === s && 'is-active')}
                    aria-pressed={shadow === s}
                    onClick={() => setShadow(s)}
                  >
                    {s.toUpperCase()}
                  </button>
                ))}
              </div>
            </div>
            <div className="panel-section">
              <h3 className="panel-section__title">
                <span>EXPORT</span>
                <small>4K PNG · ASPECT</small>
              </h3>
              <Segmented
                ariaLabel="Aspect ratio"
                value={aspect}
                onChange={setAspect}
                options={[
                  { value: '16:9', label: '16:9' },
                  { value: '4:3', label: '4:3' },
                  { value: '1:1', label: '1:1' },
                  { value: '9:16', label: '9:16' },
                ]}
              />
              <button type="button" className="btn btn--primary btn--block" onClick={exportPng}>
                <ImageIcon size={14} aria-hidden="true" /> EXPORT 4K PNG
              </button>
              <button type="button" className="btn btn--mint btn--block" onClick={copyPng}>
                <Copy size={14} aria-hidden="true" /> COPY PNG
              </button>
            </div>
          </OSWindow>
        </div>
        <GlobalDropOverlay onDrop={handleDrop} />
      </Container>
    </PageShell>
  );
}
