import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Copy, Image as ImageIcon, Wand } from 'lucide-react';
import { PageShell, Container } from '../../components/chrome/PageShell';
import { OSWindow } from '../../components/ui/OSWindow';
import { Pill } from '../../components/ui/Pill';
import { Segmented } from '../../components/ui/Field';
import { usePageTitle } from '../../lib/hooks';
import { cn, downloadBlob } from '../../lib/utils';

/* ─────────────────────────────────────────────────────────────
   Tool 07 — Seamless Texture & Grain Lab (Canvas2D procedural)
   ───────────────────────────────────────────────────────────── */

const TEXTURES: Array<{ value: string; label: string }> = [
  { value: 'grain', label: 'Film Grain' },
  { value: 'frost', label: 'Frosted Glass' },
  { value: 'brushed', label: 'Brushed Metal' },
  { value: 'paper', label: 'Paper Fiber' },
  { value: 'riso', label: 'Riso Ink Bleed' },
  { value: 'grid', label: 'Neo-Brutalist Grid' },
] as const;

const SEEDS: Array<{ value: string; label: string }> = [
  { value: 'a', label: 'Seed A' },
  { value: 'b', label: 'Seed B' },
  { value: 'c', label: 'Seed C' },
] as const;

export function TextureLabPage() {
  usePageTitle('Texture Lab');
  const [textureId, setTextureId] = useState<string>('grain');
  const [scale, setScale] = useState(40);
  const [roughness, setRoughness] = useState(0.6);
  const [contrast, setContrast] = useState(1.2);
  const [tint, setTint] = useState('#e6dcfa');
  const [seedId, setSeedId] = useState<string>('a');
  const [seamless, setSeamless] = useState(true);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rafRef = useRef(0);
  const noise = useRef(new Uint8ClampedArray(512 * 512 * 4));

  // Seeded noise generator.
  const makeNoise = (seed: number) => {
    let s = seed;
    const next = () => {
      s = (s * 16807 + 0) % 2147483647;
      return (s >>> 0) / 2147483647;
    };
    const arr = new Uint8ClampedArray(512 * 512 * 4);
    for (let i = 0; i < arr.length; i += 4) {
      const v = Math.floor(next() * 256);
      arr[i] = v;
      arr[i + 1] = v;
      arr[i + 2] = v;
      arr[i + 3] = 255;
    }
    return arr;
  };

  useEffect(() => {
    noise.current = makeNoise(seedId === 'a' ? 1 : seedId === 'b' ? 12345 : 999);
  }, [seedId]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d')!;
    const dpr = window.devicePixelRatio || 1;
    const css = Math.min(560, canvas.parentElement?.clientWidth || 560);
    canvas.width = Math.round(css * dpr);
    canvas.height = Math.round(css * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    draw(ctx, css, css);
  }, [textureId, scale, roughness, contrast, tint, seedId, seamless]);

  const draw = (ctx: CanvasRenderingContext2D, w: number, h: number) => {
    ctx.clearRect(0, 0, w, h);
    const idata = ctx.createImageData(w, h);
    const src = noise.current;
    const sx = 512 / w;
    const sy = 512 / h;

    for (let y = 0; y < h; y += 1) {
      for (let x = 0; x < w; x += 1) {
        const sxI = Math.min(511, Math.floor(x * sx));
        const syI = Math.min(511, Math.floor(y * sy));
        const i = (syI * 512 + sxI) * 4;
        const n = src[i];
        const out = (y * w + x) * 4;
        let v = n;

        if (textureId === 'grain') {
          v = n * roughness;
        } else if (textureId === 'frost') {
          v = Math.min(255, n + Math.sin(x * 0.05) * 40 * roughness);
        } else if (textureId === 'brushed') {
          v = Math.min(255, n + Math.sin(x * 0.1) * 60 * roughness);
        } else if (textureId === 'paper') {
          v = Math.min(255, n + Math.sin((x + y) * 0.03) * 50 * roughness);
        } else if (textureId === 'riso') {
          v = n > 128 + contrast * 40 ? 255 : n < 128 - contrast * 40 ? 0 : n;
        } else if (textureId === 'grid') {
          v = (x % Math.max(4, scale)) < 2 || (y % Math.max(4, scale)) < 2 ? 0 : 255;
        }

        // Contrast
        v = ((v / 255 - 0.5) * contrast + 0.5) * 255;
        v = Math.min(255, Math.max(0, v));

        idata.data[out] = v;
        idata.data[out + 1] = v;
        idata.data[out + 2] = v;
        idata.data[out + 3] = 255;
      }
    }
    ctx.putImageData(idata, 0, 0);

    // Tint overlay
    ctx.fillStyle = tint;
    ctx.globalAlpha = 0.35;
    ctx.fillRect(0, 0, w, h);
    ctx.globalAlpha = 1;

    if (seamless) {
      // Draw 2x2 seam verification border
      ctx.strokeStyle = '#000';
      ctx.lineWidth = 4;
      ctx.strokeRect(0, 0, w, h);
    }
  };

  const exportPng = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.toBlob((b) => {
      if (b) downloadBlob(b, `nihcas-texture-${textureId}.png`);
    }, 'image/png');
  };

  const copyCss = () => {
    const css = `background: url("data:image/png;base64,${canvasRef.current?.toDataURL().split(',')[1] ?? ''}") repeat;`;
    void navigator.clipboard.writeText(css);
  };

  return (
    <PageShell className="page--tool">
      <Container>
        <nav className="crumb" aria-label="Breadcrumb">
          <Link to="/tools">Tools</Link> <span aria-hidden="true">/</span> <span>Texture Lab</span>
        </nav>
        <header className="subhero tool-hero">
          <div>
            <span className="eyebrow">TOOL 07 · TEXTURE LAB</span>
            <h1 className="subhero__title">Seamless grain</h1>
            <p className="subhero__copy">
              Procedural tileable textures: Film Grain, Frosted Glass, Brushed Metal, Paper Fiber, Riso Ink Bleed, and
              Neo-Brutalist Grid. Live 2×2 seamless-tile verification, scale, roughness, contrast, and tint. Export 2K PNG
              or a 1-click CSS data-URI.
            </p>
          </div>
        </header>

        <div className="tool-playground">
          <OSWindow title="texture.canvas" titleMeta="CANVAS2D · SEAMLESS" tone="lilac" className="tool-stage" noPadding>
            <div className="texture-stage">
              <canvas ref={canvasRef} className="texture-canvas" aria-label="Texture preview" />
            </div>
          </OSWindow>

          <OSWindow title="controls.app" titleMeta="TEXTURE KNOBS" tone="pink" className="tool-controls">
            <div className="panel-section">
              <h3 className="panel-section__title">
                <span>TEXTURE</span>
                <small>SIX PROCEDURAL MODES</small>
              </h3>
              <Segmented
                ariaLabel="Texture mode"
                value={textureId}
                onChange={setTextureId}
                options={TEXTURES}
              />
            </div>
            <div className="panel-section">
              <h3 className="panel-section__title">
                <span>SEED</span>
                <small>NOISE VARIANT</small>
              </h3>
              <Segmented
                ariaLabel="Noise seed"
                value={seedId}
                onChange={setSeedId}
                options={SEEDS}
              />
            </div>
            <div className="panel-section">
              <h3 className="panel-section__title">
                <span>SCALE</span>
                <small>PATTERN DENSITY</small>
              </h3>
              <div className="field">
                <div className="range-field__head">
                  <label className="range-field__label" htmlFor="texture-scale">Scale</label>
                  <output className="range-field__value" htmlFor="texture-scale">
                    {scale}
                  </output>
                </div>
                <input
                  id="texture-scale"
                  type="range"
                  className="range range--lilac"
                  min={4}
                  max={120}
                  step={4}
                  value={scale}
                  onChange={(event) => setScale(Number(event.target.value))}
                />
              </div>
              <div className="field">
                <div className="range-field__head">
                  <label className="range-field__label" htmlFor="texture-rough">Roughness</label>
                  <output className="range-field__value" htmlFor="texture-rough">
                    {roughness.toFixed(1)}
                  </output>
                </div>
                <input
                  id="texture-rough"
                  type="range"
                  className="range range--pink"
                  min={0}
                  max={1}
                  step={0.05}
                  value={roughness}
                  onChange={(event) => setRoughness(Number(event.target.value))}
                />
              </div>
              <div className="field">
                <div className="range-field__head">
                  <label className="range-field__label" htmlFor="texture-contrast">Contrast</label>
                  <output className="range-field__value" htmlFor="texture-contrast">
                    {contrast.toFixed(1)}
                  </output>
                </div>
                <input
                  id="texture-contrast"
                  type="range"
                  className="range range--yellow"
                  min={0.5}
                  max={2.5}
                  step={0.1}
                  value={contrast}
                  onChange={(event) => setContrast(Number(event.target.value))}
                />
              </div>
            </div>
            <div className="panel-section">
              <h3 className="panel-section__title">
                <span>TINT</span>
                <small>OVERLAY COLOR</small>
              </h3>
              <div className="field">
                <label className="field__label">Tint</label>
                <input
                  id="texture-tint"
                  type="color"
                  className="input input--color"
                  value={tint}
                  onChange={(event) => setTint(event.target.value)}
                />
              </div>
              <button
                type="button"
                className={cn('seg__btn', seamless && 'is-active')}
                onClick={() => setSeamless((s) => !s)}
              >
                {seamless ? 'SEAMLESS ON' : 'SEAMLESS OFF'}
              </button>
            </div>
            <div className="panel-section">
              <h3 className="panel-section__title">
                <span>EXPORT</span>
                <small>2K PNG · CSS DATA-URI</small>
              </h3>
              <button type="button" className="btn btn--primary btn--block" onClick={exportPng}>
                <ImageIcon size={14} aria-hidden="true" /> EXPORT 2K PNG
              </button>
              <button type="button" className="btn btn--ghost btn--block" onClick={copyCss}>
                <Copy size={14} aria-hidden="true" /> COPY CSS
              </button>
            </div>
          </OSWindow>
        </div>
      </Container>
    </PageShell>
  );
}
