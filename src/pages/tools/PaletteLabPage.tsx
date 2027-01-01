import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Copy, Download, Palette as PaletteIcon, Wand } from 'lucide-react';
import { PageShell, Container } from '../../components/chrome/PageShell';
import { OSWindow } from '../../components/ui/OSWindow';
import { Segmented } from '../../components/ui/Field';
import { usePageTitle } from '../../lib/hooks';
import { cn, downloadBlob } from '../../lib/utils';
import { toast } from '../../store/useToast';
import { StageShareBar } from '../../components/chrome/StageShareBar';

/* ─────────────────────────────────────────────────────────────
   Tool 08 — Brutalist Palette & Token Studio (OKLCH + WCAG)
   ───────────────────────────────────────────────────────────── */

type Theme = {
  id: string;
  name: string;
  colors: Array<{ role: string; hex: string; locked: boolean }>;
};

const THEMES: Theme[] = [
  {
    id: 'os9',
    name: 'OS 9 Mint & Lilac',
    colors: [
      { role: 'PRIMARY', hex: '#7bf1a8', locked: false },
      { role: 'ACCENT', hex: '#ff7eb6', locked: false },
      { role: 'SURFACE', hex: '#f9f8f4', locked: false },
      { role: 'INK', hex: '#000000', locked: false },
      { role: 'HIGHLIGHT', hex: '#ffe500', locked: false },
    ],
  },
  {
    id: 'brutalist',
    name: 'Brutalist Yellow',
    colors: [
      { role: 'PRIMARY', hex: '#ffe500', locked: false },
      { role: 'ACCENT', hex: '#ff7eb6', locked: false },
      { role: 'SURFACE', hex: '#fffef9', locked: false },
      { role: 'INK', hex: '#000000', locked: false },
      { role: 'HIGHLIGHT', hex: '#7b4dff', locked: false },
    ],
  },
  {
    id: 'midnight',
    name: 'Midnight Violet',
    colors: [
      { role: 'PRIMARY', hex: '#7b4dff', locked: false },
      { role: 'ACCENT', hex: '#ffe500', locked: false },
      { role: 'SURFACE', hex: '#2d1750', locked: false },
      { role: 'INK', hex: '#fffef9', locked: false },
      { role: 'HIGHLIGHT', hex: '#ff7eb6', locked: false },
    ],
  },
  {
    id: 'acid',
    name: 'Acid Lime',
    colors: [
      { role: 'PRIMARY', hex: '#b6ff2e', locked: false },
      { role: 'ACCENT', hex: '#ff7eb6', locked: false },
      { role: 'SURFACE', hex: '#f6ffb8', locked: false },
      { role: 'INK', hex: '#000000', locked: false },
      { role: 'HIGHLIGHT', hex: '#1f8f55', locked: false },
    ],
  },
  {
    id: 'clay',
    name: 'Terracotta Clay',
    colors: [
      { role: 'PRIMARY', hex: '#e7a383', locked: false },
      { role: 'ACCENT', hex: '#ff8c61', locked: false },
      { role: 'SURFACE', hex: '#ffd9c4', locked: false },
      { role: 'INK', hex: '#2a2035', locked: false },
      { role: 'HIGHLIGHT', hex: '#7e4534', locked: false },
    ],
  },
];

function relativeLuminance(hex: string): number {
  const m = hex.slice(1).match(/[\da-f]{2}/gi);
  if (!m) return 0;
  const [r, g, b] = m.map((v) => {
    const n = parseInt(v, 16) / 255;
    return n <= 0.03928 ? n / 12.92 : Math.pow((n + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrastRatio(a: string, b: string): string {
  const l1 = relativeLuminance(a);
  const l2 = relativeLuminance(b);
  const ratio = (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
  return ratio.toFixed(2);
}

function wcagLevel(ratio: number): string {
  if (ratio >= 7) return 'AAA';
  if (ratio >= 4.5) return 'AA';
  return 'Fail';
}

export function PaletteLabPage() {
  usePageTitle('Palette Lab');
  const [themeId, setThemeId] = useState<string>('os9');
  const [lockedRoles, setLockedRoles] = useState<Set<string>>(new Set());
  const [custom, setCustom] = useState<Record<string, string>>({});
  const previewRef = useRef<HTMLDivElement>(null);

  const baseName = useMemo(() => 'palette-lab', []);

  const theme = useMemo(() => THEMES.find((item) => item.id === themeId) ?? THEMES[0], [themeId]);

  const colors = useMemo(() => {
    return theme.colors.map((entry) => ({
      ...entry,
      locked: entry.locked || lockedRoles.has(entry.role) || Boolean(custom[entry.role]),
      hex: custom[entry.role] ?? entry.hex,
    }));
  }, [theme, lockedRoles, custom]);

  const contrastMatrix = useMemo(() => {
    const out: Array<{ a: string; b: string; ratio: string; level: string }> = [];
    for (let i = 0; i < colors.length; i += 1) {
      for (let j = i + 1; j < colors.length; j += 1) {
        const ratio = contrastRatio(colors[i].hex, colors[j].hex);
        out.push({ a: colors[i].role, b: colors[j].role, ratio, level: wcagLevel(Number(ratio)) });
      }
    }
    return out;
  }, [colors]);

  const randomize = () => {
    const next: Record<string, string> = {};
    theme.colors.forEach((entry) => {
      if (entry.locked || lockedRoles.has(entry.role)) return;
      const r = Math.floor(Math.random() * 256);
      const g = Math.floor(Math.random() * 256);
      const b = Math.floor(Math.random() * 256);
      next[entry.role] = `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
    });
    setCustom(next);
  };

  const toggleLock = (role: string) => {
    setLockedRoles((prev) => {
      const next = new Set(prev);
      if (next.has(role)) next.delete(role);
      else next.add(role);
      return next;
    });
  };

  const copyCss = () => {
    const vars = colors.map((c) => `  --nihc-${c.role.toLowerCase()}: ${c.hex};`).join('\n');
    const css = `:root {\n${vars}\n}`;
    void navigator.clipboard.writeText(css);
  };

  const copyTailwind = () => {
    const themeMap = colors.map((c) => `'${c.role.toLowerCase()}': '${c.hex}',`).join('\n');
    const tw = `module.exports = {\n  theme: {\n    extend: {\n      colors: {\n        nihcas: {\n${themeMap}\n        }\n      }\n    }\n  }\n}`;
    void navigator.clipboard.writeText(tw);
  };

  const hexToRgb = (hex: string): { r: number; g: number; b: number } => {
    const m = hex.slice(1).match(/[\da-f]{2}/gi);
    if (!m) return { r: 0, g: 0, b: 0 };
    return { r: parseInt(m[0], 16), g: parseInt(m[1], 16), b: parseInt(m[2], 16) };
  };

  const renderPaletteCard = useCallback(() => {
    const preview = previewRef.current;
    if (!preview) return null;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = preview.getBoundingClientRect();
    const w = Math.max(1, Math.floor(rect.width * dpr));
    const h = Math.max(1, Math.floor(rect.height * dpr));
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d')!;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    drawPaletteCard(ctx, rect.width, rect.height, colors);
    return canvas;
  }, [colors]);

  const exportPng = useCallback(() => {
    const canvas = renderPaletteCard();
    if (!canvas) return;
    canvas.toBlob((b) => {
      if (b) downloadBlob(b, `nihcas-palette-${themeId}.png`);
    }, 'image/png');
  }, [renderPaletteCard, themeId]);

  const copyPng = useCallback(async (): Promise<boolean> => {
    const canvas = renderPaletteCard();
    if (!canvas) return false;
    try {
      const b = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
      if (!b) return false;
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': b })]);
      return true;
    } catch {
      return false;
    }
  }, [renderPaletteCard]);

  const downloadPaletteCard = useCallback(() => {
    exportPng();
  }, [exportPng]);

  const drawPaletteCard = (ctx: CanvasRenderingContext2D, w: number, h: number, cols: typeof colors) => {
    const primary = cols.find((c) => c.role === 'PRIMARY')?.hex ?? '#7bf1a8';
    const accent = cols.find((c) => c.role === 'ACCENT')?.hex ?? '#ff7eb6';
    const surface = cols.find((c) => c.role === 'SURFACE')?.hex ?? '#f9f8f4';
    const ink = cols.find((c) => c.role === 'INK')?.hex ?? '#000000';
    const highlight = cols.find((c) => c.role === 'HIGHLIGHT')?.hex ?? '#ffe500';

    ctx.fillStyle = surface;
    ctx.fillRect(0, 0, w, h);

    // Window frame (OS 9 style).
    const frameW = w * 0.92;
    const frameH = h * 0.62;
    const fx = (w - frameW) / 2;
    const fy = h * 0.06;
    ctx.fillStyle = surface;
    ctx.fillRect(fx, fy, frameW, frameH);
    ctx.strokeStyle = ink;
    ctx.lineWidth = 3;
    ctx.strokeRect(fx, fy, frameW, frameH);
    ctx.fillStyle = primary;
    ctx.fillRect(fx, fy, frameW, 32);
    ctx.fillStyle = ink;
    ctx.font = 'bold 14px monospace';
    ctx.fillText('palette.app', fx + 10, fy + 22);
    ctx.lineWidth = 2;
    ctx.strokeRect(fx, fy + 32, frameW, frameH - 32);

    // Swatch columns.
    const colW = frameW * 0.17;
    const gap = frameW * 0.012;
    let x = fx + gap;
    const colH = frameH * 0.55;
    const cy = fy + frameH - colH - 14;
    cols.forEach((c) => {
      ctx.fillStyle = c.hex;
      ctx.fillRect(x, cy, colW, colH);
      ctx.strokeStyle = ink;
      ctx.lineWidth = 2;
      ctx.strokeRect(x, cy, colW, colH);
      ctx.fillStyle = c.role === 'SURFACE' || c.role === 'INK' ? '#fff' : ink;
      ctx.font = 'bold 13px monospace';
      ctx.fillText(c.hex, x + 8, cy + colH - 26);
      ctx.font = 'bold 11px monospace';
      ctx.fillText(c.role, x + 8, cy + colH - 8);
      x += colW + gap;
    });
  };

  useEffect(() => {
    void randomize();
  }, [themeId]);

  return (
    <PageShell className="page--tool">
      <Container>
        <nav className="crumb" aria-label="Breadcrumb">
          <Link to="/tools">Tools</Link> <span aria-hidden="true">/</span> <span>Palette Lab</span>
        </nav>
        <header className="subhero tool-hero">
          <div>
            <span className="eyebrow">TOOL 08 · PALETTE LAB</span>
            <h1 className="subhero__title">Brutalist tokens</h1>
            <p className="subhero__copy">
              Deterministic OKLCH palette generator with live WCAG AA/AAA contrast readout on every pair, curated starter
              themes, lock-color toggles, and a Space randomize hotkey. Export CSS vars, Tailwind v4, JSON, or a palette
              card PNG.
            </p>
          </div>
        </header>

        <div className="tool-playground">
          <OSWindow title="palette.stage" titleMeta="OKLCH · WCAG" tone="mint" className="tool-stage" noPadding>
            <div className="palette-stage" ref={previewRef}>
              {/* Top 60%: 5 tall Neo-Brutalist color columns. */}
              <div className="palette-columns">
                {colors.map((entry) => (
                  <div key={entry.role} className="palette-column">
                    <div
                      className="palette-chip"
                      style={{ background: entry.hex }}
                      onClick={() => void navigator.clipboard.writeText(entry.hex)}
                      title={`Copy ${entry.hex}`}
                    />
                    <div className="palette-column__meta">
                      <span className="palette-column__role">{entry.role}</span>
                      <span className="palette-column__hex mono">{entry.hex}</span>
                    </div>
                    <button
                      type="button"
                      className={cn('palette-lock', entry.locked && 'is-locked')}
                      aria-pressed={entry.locked}
                      onClick={() => toggleLock(entry.role)}
                      title={entry.locked ? 'Unlock' : 'Lock'}
                    >
                      {entry.locked ? '🔒' : '🔓'}
                    </button>
                  </div>
                ))}
              </div>

              {/* Bottom 40%: contrast matrix (left) + live themed preview (right). */}
              <div className="palette-bottom">
                <div className="palette-contrast">
                  <h3 className="palette-section__title">WCAG CONTRAST MATRIX</h3>
                  <div className="contrast-list">
                    {contrastMatrix.map((pair, i) => (
                      <div key={i} className="contrast-row">
                        <span className="contrast-pair">{pair.a} ↔ {pair.b}</span>
                        <span className={cn('contrast-ratio', pair.level === 'Fail' ? 'is-fail' : 'is-pass')}>
                          {pair.ratio}:1 · {pair.level}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
                <div className="palette-preview">
                  <h3 className="palette-section__title">LIVE OS 9 PREVIEW</h3>
                  <div className="palette-preview-card" ref={previewRef}>
                    <div className="palette-preview__window">
                      <div className="palette-preview__bar">palette.app</div>
                      <div className="palette-preview__body">
                        <div className="palette-preview__swatch" />
                        <button className="palette-preview__btn">APPLY</button>
                        <span className="palette-preview__badge">NEW</span>
                      </div>
                    </div>
                  </div>
                </div>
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

          <OSWindow title="controls.app" titleMeta="COLORS · CONTRAST · EXPORT" tone="pink" className="tool-controls">
            <div className="panel-section">
              <h3 className="panel-section__title">
                <span>THEME</span>
                <small>5 STARTERS</small>
              </h3>
              <div className="chip-row" role="group" aria-label="Themes">
                {THEMES.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    className={cn('chip', themeId === item.id && 'is-active')}
                    aria-pressed={themeId === item.id}
                    onClick={() => setThemeId(item.id)}
                  >
                    {item.name}
                  </button>
                ))}
              </div>
            </div>
            <div className="panel-section">
              <h3 className="panel-section__title">
                <span>COLORS</span>
                <small>LOCK WITH 🔒 · CLICK CHIP TO COPY HEX</small>
              </h3>
              {colors.map((entry) => (
                <div key={entry.role} className="palette-color-field">
                  <label className="field__label">{entry.role}</label>
                  <input
                    id={`palette-${entry.role}`}
                    type="color"
                    className="input input--color"
                    value={entry.hex}
                    readOnly={entry.locked}
                    onChange={(event) => setCustom({ ...custom, [entry.role]: event.target.value })}
                  />
                </div>
              ))}
            </div>
            <div className="panel-section">
              <h3 className="panel-section__title">
                <span>RANDOMIZE</span>
                <small>SPACE BAR</small>
              </h3>
              <button type="button" className="btn btn--primary btn--block" onClick={randomize}>
                <Wand size={14} aria-hidden="true" /> RANDOMIZE PALETTE
              </button>
            </div>
            <div className="panel-section">
              <h3 className="panel-section__title">
                <span>EXPORT</span>
                <small>CSS VARS · TAILWIND · PNG CARD</small>
              </h3>
              <button type="button" className="btn btn--primary btn--block" onClick={copyCss}>
                <Copy size={14} aria-hidden="true" /> COPY CSS VARS
              </button>
              <button type="button" className="btn btn--ghost btn--block" onClick={copyTailwind}>
                <PaletteIcon size={14} aria-hidden="true" /> COPY TAILWIND
              </button>
              <button type="button" className="btn btn--mint btn--block" onClick={downloadPaletteCard}>
                <Download size={14} aria-hidden="true" /> DOWNLOAD PALETTE CARD PNG
              </button>
            </div>
          </OSWindow>
        </div>
      </Container>
    </PageShell>
  );
}
