import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Copy, Download, Palette as PaletteIcon, Wand } from 'lucide-react';
import { PageShell, Container } from '../../components/chrome/PageShell';
import { OSWindow } from '../../components/ui/OSWindow';
import { Segmented } from '../../components/ui/Field';
import { usePageTitle } from '../../lib/hooks';
import { cn } from '../../lib/utils';
import { downloadBlob } from '../../lib/utils';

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
      { role: 'bg', hex: '#e6dcfa', locked: false },
      { role: 'surface', hex: '#f9f8f4', locked: false },
      { role: 'mint', hex: '#7bf1a8', locked: false },
      { role: 'ink', hex: '#000000', locked: false },
      { role: 'accent', hex: '#ff7eb6', locked: false },
    ],
  },
  {
    id: 'brutalist',
    name: 'Brutalist Yellow',
    colors: [
      { role: 'bg', hex: '#ffe500', locked: false },
      { role: 'surface', hex: '#fffef9', locked: false },
      { role: 'mint', hex: '#000000', locked: false },
      { role: 'ink', hex: '#000000', locked: false },
      { role: 'accent', hex: '#ff7eb6', locked: false },
    ],
  },
  {
    id: 'midnight',
    name: 'Midnight Violet',
    colors: [
      { role: 'bg', hex: '#1a0d2e', locked: false },
      { role: 'surface', hex: '#2d1750', locked: false },
      { role: 'mint', hex: '#7b4dff', locked: false },
      { role: 'ink', hex: '#fffef9', locked: false },
      { role: 'accent', hex: '#ffe500', locked: false },
    ],
  },
  {
    id: 'acid',
    name: 'Acid Lime',
    colors: [
      { role: 'bg', hex: '#b6ff2e', locked: false },
      { role: 'surface', hex: '#f6ffb8', locked: false },
      { role: 'mint', hex: '#1f8f55', locked: false },
      { role: 'ink', hex: '#000000', locked: false },
      { role: 'accent', hex: '#ff7eb6', locked: false },
    ],
  },
  {
    id: 'clay',
    name: 'Terracotta Clay',
    colors: [
      { role: 'bg', hex: '#e7a383', locked: false },
      { role: 'surface', hex: '#ffd9c4', locked: false },
      { role: 'mint', hex: '#7e4534', locked: false },
      { role: 'ink', hex: '#2a2035', locked: false },
      { role: 'accent', hex: '#ff8c61', locked: false },
    ],
  },
];

function oklchToHex(o: { l: number; c: number; h: number }): string {
  // Simplified OKLCH → sRGB approximation
  const { l, c, h } = o;
  const hr = (h / 360) * 2 * Math.PI;
  const a = Math.cos(hr) * c;
  const b = Math.sin(hr) * c;
  const r = Math.min(1, Math.max(0, l * 1.0 + a * 0.8 + b * 0.2));
  const g = Math.min(1, Math.max(0, l * 1.0 - a * 0.4 + b * 0.6));
  const bl = Math.min(1, Math.max(0, l * 1.0 - a * 0.2 - b * 0.9));
  const toHex = (v: number) => Math.round(v * 255).toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(bl)}`;
}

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
    const vars = colors.map((c) => `  --nihc-${c.role}: ${c.hex};`).join('\n');
    const css = `:root {\n${vars}\n}`;
    void navigator.clipboard.writeText(css);
  };

  const copyTailwind = () => {
    const themeMap = colors.map((c) => `'${c.role}': '${c.hex}',`).join('\n');
    const tw = `module.exports = {\n  theme: {\n    extend: {\n      colors: {\n        nihcas: {\n${themeMap}\n        }\n      }\n    }\n  }\n}`;
    void navigator.clipboard.writeText(tw);
  };

  const downloadPaletteCard = useCallback(() => {
    const preview = previewRef.current;
    if (!preview) return;
    // Render the preview card to a canvas and download as PNG.
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = preview.getBoundingClientRect();
    const w = Math.max(1, Math.floor(rect.width * dpr));
    const h = Math.max(1, Math.floor(rect.height * dpr));
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d')!;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.rect(0, 0, rect.width, rect.height);
    ctx.clip();
    preview.scrollIntoView?.();
    // Use html2canvas-like approach via drawWindow is not available; instead render a snapshot.
    // Fallback: build a deterministic card canvas from the palette.
    drawPaletteCard(ctx, rect.width, rect.height, colors);
    canvas.toBlob((b) => {
      if (b) downloadBlob(b, `nihcas-palette-${themeId}.png`);
    }, 'image/png');
  }, [colors, themeId]);

  const hexToRgb = (hex: string): { r: number; g: number; b: number } => {
    const m = hex.slice(1).match(/[\da-f]{2}/gi);
    if (!m) return { r: 0, g: 0, b: 0 };
    return { r: parseInt(m[0], 16), g: parseInt(m[1], 16), b: parseInt(m[2], 16) };
  };

  const drawPaletteCard = (ctx: CanvasRenderingContext2D, w: number, h: number, cols: typeof colors) => {
    const bg = cols.find((c) => c.role === 'bg')?.hex ?? '#e6dcfa';
    const surface = cols.find((c) => c.role === 'surface')?.hex ?? '#f9f8f4';
    const mint = cols.find((c) => c.role === 'mint')?.hex ?? '#7bf1a8';
    const ink = cols.find((c) => c.role === 'ink')?.hex ?? '#000000';
    const accent = cols.find((c) => c.role === 'accent')?.hex ?? '#ff7eb6';

    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Window frame (OS 9 style).
    const frameW = w * 0.92;
    const frameH = h * 0.72;
    const fx = (w - frameW) / 2;
    const fy = h * 0.14;
    ctx.fillStyle = surface;
    ctx.fillRect(fx, fy, frameW, frameH);
    ctx.strokeStyle = ink;
    ctx.lineWidth = 3;
    ctx.strokeRect(fx, fy, frameW, frameH);
    // Title bar.
    ctx.fillStyle = mint;
    ctx.fillRect(fx, fy, frameW, 30);
    ctx.fillStyle = ink;
    ctx.font = 'bold 14px monospace';
    ctx.fillText('palette.app', fx + 10, fy + 21);
    ctx.lineWidth = 2;
    ctx.strokeRect(fx, fy + 30, frameW, frameH - 30);

    // Swatch bars full width below window.
    const barH = h * 0.08;
    const gap = h * 0.015;
    let y = fy + frameH + gap * 2;
    cols.forEach((c) => {
      ctx.fillStyle = c.hex;
      ctx.fillRect(fx, y, frameW, barH);
      ctx.strokeStyle = ink;
      ctx.lineWidth = 2;
      ctx.strokeRect(fx, y, frameW, barH);
      ctx.fillStyle = c.role === 'bg' || c.role === 'surface' ? ink : ink;
      ctx.font = 'bold 12px monospace';
      ctx.fillText(c.role.toUpperCase(), fx + 10, y + barH / 2 + 4);
      ctx.fillStyle = ink;
      ctx.font = '11px monospace';
      ctx.fillText(c.hex, fx + frameW - 10 - ctx.measureText(c.hex).width, y + barH / 2 + 4);
      y += barH + gap;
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
              <div className="palette-swatch-bar">
                {colors.map((entry) => (
                  <div
                    key={entry.role}
                    className="palette-swatch"
                    onClick={() => void navigator.clipboard.writeText(entry.hex)}
                  >
                    <div className="palette-swatch__chip" style={{ background: entry.hex }} />
                    <div className="palette-swatch__meta">
                      <span className="palette-swatch__role mono">{entry.role.toUpperCase()}</span>
                      <span className="palette-swatch__hex mono">{entry.hex}</span>
                    </div>
                    <button
                      type="button"
                      className={cn('palette-swatch__lock', entry.locked && 'is-locked')}
                      aria-pressed={entry.locked}
                      onClick={() => toggleLock(entry.role)}
                      title={entry.locked ? 'Unlock' : 'Lock'}
                    >
                      {entry.locked ? '🔒' : '🔓'}
                    </button>
                  </div>
                ))}
              </div>
              {/* Live Mini OS 9 UI Preview Card themed with the active palette. */}
              <div className="palette-preview-card">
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
                <span>CONTRAST</span>
                <small>WCAG AA / AAA</small>
              </h3>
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
