import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import * as THREE from 'three';
import { ArrowRight, Copy, Download, Film, Image as ImageIcon, RefreshCw, Zap } from 'lucide-react';
import { PageShell, Container } from '../../components/chrome/PageShell';
import { OSWindow } from '../../components/ui/OSWindow';
import { Pill } from '../../components/ui/Pill';
import { Sticker } from '../../components/ui/Sticker';
import { RangeField, Segmented, Toggle, FieldShell } from '../../components/ui/Field';
import { SharedStage } from '../../engine/sharedStage';
import { StageShareBar } from '../../components/chrome/StageShareBar';
import { GlobalDropOverlay } from '../../components/chrome/GlobalDropOverlay';
import { ViralControls } from '../../components/share/ViralControls';
import { usePageTitle } from '../../lib/hooks';
import { cn, downloadBlob } from '../../lib/utils';
import {
  copyRemixLink,
  pushRemixLink,
  encodeRemix,
  decodeRemix,
  remixUrl,
  type RemixState,
} from '../../lib/shareRemix';
import { toast } from '../../store/useToast';
import type { LightingSettings, MotionSettings, MaterialTuning } from '../../lib/studioTypes';

/* ─────────────────────────────────────────────────────────────
   Tool 10 — 3D Holo Card & Maker Badge
   ───────────────────────────────────────────────────────────── */

const PRESETS: Array<{
  id: string;
  label: string;
  base: string;
  tone: 'mint' | 'pink' | 'lilac' | 'yellow';
  copy: string;
}> = [
  {
    id: 'cyber-holo',
    label: 'Cyber Holo',
    base: '#0fffc4',
    tone: 'mint',
    copy: 'Iridescent foil with a cyan magenta sweep — trading-card energy.',
  },
  {
    id: 'gold-vip',
    label: 'Gold VIP',
    base: '#ffe500',
    tone: 'yellow',
    copy: 'Luxury gold foil with a warm rainbow glint.',
  },
  {
    id: 'mint-os9',
    label: 'Mint OS 9',
    base: '#7bf1a8',
    tone: 'mint',
    copy: 'NIHCAS mint on cream — the classic maker badge.',
  },
  {
    id: 'obsidian-dev',
    label: 'Obsidian Dev',
    base: '#1a0d2e',
    tone: 'lilac',
    copy: 'Dark glass with a violet rim. Late-night launch energy.',
  },
];

const AVATARS: Array<{ id: string; label: string; svg: string }> = [
  { id: 'a', label: 'Ava', svg: avatarSvg('#ff7eb6', '#7b4dff') },
  { id: 'b', label: 'Kai', svg: avatarSvg('#7bf1a8', '#1a0d2e') },
  { id: 'c', label: 'Juno', svg: avatarSvg('#ffe500', '#000') },
  { id: 'd', label: 'Rex', svg: avatarSvg('#ff7a3d', '#1a0d2e') },
];

function avatarSvg(fg: string, bg: string): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128"><rect width="128" height="128" fill="${bg}"/><circle cx="64" cy="46" r="26" fill="${fg}"/><path d="M38 90 L64 116 L90 90 L64 104 Z" fill="${fg}"/><rect x="44" y="74" width="40" height="6" rx="3" fill="${bg}"/><rect x="56" y="84" width="16" height="6" rx="3" fill="${bg}"/></svg>`;
}

const DEFAULTS = {
  name: 'ALEX MAKER',
  title: 'CREATIVE DIRECTOR',
  handle: '@alex.makes',
  stat1: '100% INDIE',
  stat2: 'NO CLOUD',
  stat3: 'LOCAL GPU',
  preset: 'cyber-holo' as const,
};

function defaultLighting(): LightingSettings {
  return { key: 1.7, fill: 0.6, rim: 1.8, temp: 'cool', tone: 'agx' };
}

/** Draw the card front onto a canvas and return a texture. */
function cardFrontTexture({
  name,
  title,
  handle,
  stats,
  photo,
  baseColor,
}: {
  name: string;
  title: string;
  handle: string;
  stats: string[];
  photo: string | null;
  baseColor: string;
}): HTMLCanvasElement {
  const s = 4; // supersample
  const w = 720 * s;
  const h = 480 * s;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;

  // Dark holo-foil body with a bright accent corner so white type pops.
  const grad = ctx.createLinearGradient(0, 0, w, h);
  grad.addColorStop(0, '#1a0d2e');
  grad.addColorStop(0.55, '#2a1650');
  grad.addColorStop(1, baseColor);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);
  // Subtle diagonal foil sheen.
  const sheen = ctx.createLinearGradient(0, 0, w, h * 0.6);
  sheen.addColorStop(0, 'rgba(255,255,255,0.14)');
  sheen.addColorStop(0.45, 'rgba(255,126,199,0.12)');
  sheen.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = sheen;
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = '#000';
  ctx.lineWidth = 8 * s;
  ctx.strokeRect(4 * s, 4 * s, w - 8 * s, h - 8 * s);

  // Photo (circle) top-left.
  const photoSize = 150 * s;
  const px = 40 * s;
  const py = 40 * s;
  if (photo) {
    const img = new Image();
    img.src = photo;
    // drawImage is sync if already loaded; we handle async via onload setting texture later.
    // For now draw a placeholder if not loaded.
    ctx.save();
    ctx.beginPath();
    ctx.arc(px + photoSize / 2, py + photoSize / 2, photoSize / 2, 0, Math.PI * 2);
    ctx.clip();
    ctx.drawImage(img, px, py, photoSize, photoSize);
    ctx.restore();
    ctx.strokeStyle = '#000';
    ctx.lineWidth = 6 * s;
    ctx.stroke();
  }

  const tx = photo ? px + photoSize + 40 * s : 40 * s;
  const ty = py;

  ctx.fillStyle = '#fff';
  ctx.font = `bold ${56 * s}px 'Archivo Black', 'Arial Black', Impact, sans-serif`;
  ctx.fillText(name, tx, ty + 70 * s);

  ctx.fillStyle = '#ffe500';
  ctx.font = `${26 * s}px 'Space Grotesk', Arial, sans-serif`;
  ctx.fillText(title, tx, ty + 120 * s);

  ctx.fillStyle = '#e8e4ff';
  ctx.font = `${22 * s}px 'JetBrains Mono', Consolas, monospace`;
  ctx.fillText(handle, tx, ty + 168 * s);

  // Stat pills.
  const pillH = 44 * s;
  let sx = tx;
  stats.forEach((stat, i) => {
    const pad = 24 * s;
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.strokeStyle = '#000';
    ctx.lineWidth = 5 * s;
    ctx.roundRect(sx, ty + 210 * s, ctx.measureText(stat).width + pad * 2, pillH, 12 * s);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#000';
    ctx.font = `bold ${20 * s}px 'JetBrains Mono', Consolas, monospace`;
    ctx.fillText(stat, sx + pad, ty + 210 * s + 28 * s);
    sx += ctx.measureText(stat).width + pad * 2 + 16 * s;
  });

  return c;
}

/** Draw the card back onto a canvas (handle stamp + mark). */
function cardBackTexture({ handle, baseColor }: { handle: string; baseColor: string }): HTMLCanvasElement {
  const s = 4;
  const w = 720 * s;
  const h = 480 * s;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#0b0712';
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = baseColor;
  ctx.lineWidth = 8 * s;
  ctx.strokeRect(4 * s, 4 * s, w - 8 * s, h - 8 * s);
  ctx.fillStyle = baseColor;
  ctx.font = `bold ${110 * s}px 'Silkscreen', monospace`;
  ctx.textAlign = 'center';
  ctx.fillText(handle, w / 2, h / 2 + 40 * s);
  ctx.font = `bold ${30 * s}px 'JetBrains Mono', Consolas, monospace`;
  ctx.fillText('NIHCAS · MAKER STAMP', w / 2, h / 2 + 110 * s);
  return c;
}

export function HoloCardPage() {
  usePageTitle('3D Holo Card');
  const [searchParams, setSearchParams] = useSearchParams();
  const remix = decodeRemix(searchParams.get('remix') ?? undefined);

  const [name, setName] = useState(remix?.text ?? DEFAULTS.name);
  const [title, setTitle] = useState(String(remix?.params?.title ?? DEFAULTS.title));
  const [handle, setHandle] = useState(String(remix?.params?.handle ?? DEFAULTS.handle));
  const [stat1, setStat1] = useState(String(remix?.params?.stat1 ?? DEFAULTS.stat1));
  const [stat2, setStat2] = useState(String(remix?.params?.stat2 ?? DEFAULTS.stat2));
  const [stat3, setStat3] = useState(String(remix?.params?.stat3 ?? DEFAULTS.stat3));
  const [presetId, setPresetId] = useState(remix?.preset ?? DEFAULTS.preset);
  const [photo, setPhoto] = useState<string | null>(null);
  const [avatarId, setAvatarId] = useState<string | null>(remix?.photo ?? null);
  const [flipped, setFlipped] = useState(false);
  const [peahenBadge, setPeahenBadge] = useState(false);
  const [mode, setMode] = useState<'simple' | 'pro'>('simple');
  const [guide, setGuide] = useState<'1:1' | '9:16' | '16:9' | '4:5' | 'none'>('1:1');
  const [sceneKey, setSceneKey] = useState(0);

  const preset = useMemo(() => PRESETS.find((p) => p.id === presetId) ?? PRESETS[0], [presetId]);
  const activePhoto = useMemo(() => photo ?? (avatarId ? AVATARS.find((a) => a.id === avatarId)?.svg ?? null : null), [
    photo,
    avatarId,
  ]);

  // Rebuild stage when content changes.
  const contentKey = useMemo(
    () => `${name}|${title}|${handle}|${stat1}|${stat2}|${stat3}|${presetId}|${String(activePhoto)}`,
    [name, title, handle, stat1, stat2, stat3, presetId, activePhoto],
  );
  const prevKey = useRef(contentKey);
  useEffect(() => {
    if (prevKey.current !== contentKey) {
      prevKey.current = contentKey;
      setSceneKey((k) => k + 1);
    }
  }, [contentKey]);

  const tuning = useMemo<MaterialTuning>(() => ({ roughness: 0.14, metalness: 1, clearcoat: 0.6, iridescence: 0.2 }), []);
  const lighting = useMemo<LightingSettings>(() => defaultLighting(), []);
  const motion = useMemo<MotionSettings>(() => ({ type: 'spin', duration: 7, playing: true }), []);

  const camera = { lens: 46, projection: 'perspective' as const, preset: 'hero' as const, guide: '1:1' as const };
  const base = useMemo(() => `${handle.replace(/[^a-z0-9_-]+/gi, '_') || 'holo-card'}`.toLowerCase(), [handle]);

  const apiRef = useRef<any>(null);
  const photoInputRef = useRef<HTMLInputElement>(null);

  const handleReady = useCallback((api: any) => {
    apiRef.current = api;
  }, []);

  const build = useCallback(() => {
    const front = cardFrontTexture({
      name, title, handle, stats: [stat1, stat2, stat3], photo: activePhoto, baseColor: preset.base,
    });
    const back = cardBackTexture({ handle, baseColor: preset.base });

    const frontTex = new THREE.CanvasTexture(front);
    frontTex.colorSpace = THREE.SRGBColorSpace;
    frontTex.needsUpdate = true;
    const backTex = new THREE.CanvasTexture(back);
    backTex.colorSpace = THREE.SRGBColorSpace;
    backTex.needsUpdate = true;

    const root = new THREE.Group();
    const cardW = 1.7;
    const cardH = 1.13;
    const cardD = 0.14;

    // Iridescent holo-foil front: photo + text canvas with a foil sheen.
    const frontMat = new THREE.MeshPhysicalMaterial({
      map: frontTex,
      color: '#ffffff',
      metalness: 0.0,
      roughness: 0.52,
      clearcoat: 0.35,
      clearcoatRoughness: 0.08,
      iridescence: 0.35,
      iridescenceIOR: 1.5,
      envMapIntensity: 0.4,
      emissive: new THREE.Color('#1a0d2e'),
      emissiveIntensity: 0.08,
      side: THREE.DoubleSide,
    });
    const backMat = new THREE.MeshBasicMaterial({ map: backTex, side: THREE.DoubleSide });
    const edgeMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(preset.base),
      metalness: 0.4,
      roughness: 0.3,
      clearcoat: 0.8,
    });

    const geo = new THREE.BoxGeometry(cardW, cardH, cardD);
    // BoxGeometry material order: right, left, top, bottom, front, back
    const mats = [edgeMat, edgeMat, edgeMat, edgeMat, frontMat, backMat];
    const body = new THREE.Mesh(geo, mats);
    root.add(body);
    return root;
  }, [name, title, handle, stat1, stat2, stat3, presetId, activePhoto, preset]);

  /* ── Sharing ────────────────────────────────────────────────────── */
  const remixState: RemixState = {
    v: 1,
    t: 'card',
    text: name,
    preset: presetId,
    color: preset.base,
    params: { title, handle, stat1, stat2, stat3 },
    photo: avatarId ?? undefined,
  };

  const remixLink = useMemo(() => remixUrl(remixState), [remixState]);

  const onSurpriseMe = useCallback(() => {
    const random = PRESETS[Math.floor(Math.random() * PRESETS.length)];
    setPresetId(random.id);
    setSceneKey((k) => k + 1);
  }, []);

  /* ── Exports ────────────────────────────────────────────────────── */
  const handleExport = useCallback(
    async (format: 'PNG' | 'MP4' | 'GLB') => {
      const api = apiRef.current;
      if (!api) {
        toast('The stage is still waking up. Try again in a second.', 'info');
        return;
      }
      try {
        if (format === 'PNG') {
          const blob = await api.exportPng({ peahenBadge });
          downloadBlob(blob, `${base}_4k.png`);
          toast('4K PNG downloaded.', 'success');
        } else if (format === 'MP4') {
          const blob = await api.exportMp4({ peahenBadge });
          downloadBlob(blob, `${base}_loop.mp4`);
          toast('60fps 3D Flip MP4 downloaded.', 'success');
        } else {
          const buffer = await api.exportGlb();
          downloadBlob(new Blob([buffer], { type: 'model/gltf-binary' }), `${base}.glb`);
          toast('GLB downloaded.', 'success');
        }
      } catch {
        toast('Export did not finish. Try again.', 'error');
      }
    },
    [apiRef, base, peahenBadge],
  );

  const handleImport = useCallback((file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      setPhoto(reader.result as string);
      setAvatarId(null);
      setSceneKey((k) => k + 1);
    };
    reader.readAsDataURL(file);
  }, []);

  return (
    <PageShell className="page--tool">
      <Container>
        <nav className="crumb" aria-label="Breadcrumb">
          <Link to="/tools">Tools</Link> <span aria-hidden="true">/</span> <span>3D Holo Card</span>
        </nav>

        <header className="subhero tool-hero">
          <div>
            <span className="eyebrow">TOOL 10 · 3D HOLO CARD</span>
            <h1 className="subhero__title">Drop a photo. <span className="hl-yellow">Stamp it in foil.</span></h1>
            <p className="subhero__copy">
              Turn any avatar into a thick beveled 3D trading card with a real iridescent holo-rainbow shader that shimmers
              as you orbit. Flip it to reveal the back stamp. Export PNG, MP4, or .GLB — all local, no uploads.
            </p>
          </div>
          <Sticker tone="pink" rotate={3} className="tool-hero__sticker">
            HOLO FOIL
          </Sticker>
        </header>

        <div className="tool-playground">
          <OSWindow
            title="holo-card.stage"
            titleMeta="WEBGL2 · IRIDESCENT FOIL"
            tone="mint"
            noPadding
            className="tool-stage"
          >
            <div className="stage-wrap">
              <SharedStage
                sceneKey={sceneKey}
                build={build}
                materialId="hologram-foil"
                tuning={tuning}
                lighting={lighting}
                motion={motion}
                camera={camera}
                guide={guide}
                flip={flipped}
                baseName={base}
                spinMode="pendulum"
                initialRotation={[0.12, -0.26, 0]}
                onReady={handleReady}
              />
              <StageShareBar
                api={apiRef.current}
                baseName={base}
                guide={guide}
                onSetGuide={(value) => setGuide(value as any)}
                peahenBadge={peahenBadge}
                onSetPeahenBadge={setPeahenBadge}
                canExport={true}
                onExport={handleExport}
                remixState={remixState}
                onSurpriseMe={onSurpriseMe}
              />
            </div>
          </OSWindow>

          <OSWindow title="card-controls.app" titleMeta="PHOTO · TEXT · FOIL" tone="pink" className="tool-controls">
            <div className="panel-section">
              <h3 className="panel-section__title">
                <span>PHOTO</span>
                <small>AVATAR OR UPLOAD</small>
              </h3>
              <div className="field">
                <label className="field__label">UPLOAD PHOTO</label>
                <button
                  type="button"
                  className="btn btn--ghost btn--block"
                  onClick={() => photoInputRef.current?.click()}
                >
                  <ImageIcon size={15} aria-hidden="true" /> CHOOSE IMAGE
                </button>
                <input
                  ref={photoInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="sr-only"
                  tabIndex={-1}
                  aria-hidden="true"
                  onChange={(event) => {
                    const file = event.target.files?.[0];
                    if (file) void handleImport(file);
                    event.target.value = '';
                  }}
                />
                <p className="field__hint">PNG / JPG / WebP · stays on your device · nothing is uploaded</p>
              </div>
              <div className="chip-row" role="group" aria-label="Built-in avatars">
                {AVATARS.map((a) => {
                  const active = avatarId === a.id;
                  return (
                    <button
                      key={a.id}
                      type="button"
                      className={cn('chip', active && 'is-active')}
                      aria-pressed={active}
                      onClick={() => {
                        setAvatarId(a.id);
                        setPhoto(null);
                        setSceneKey((k) => k + 1);
                      }}
                    >
                      {a.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="panel-section">
              <h3 className="panel-section__title">
                <span>TEXT</span>
                <small>NAME · TITLE · HANDLE</small>
              </h3>
              <FieldShell label="NAME">
                <input className="input" value={name} onChange={(e) => setName(e.target.value)} />
              </FieldShell>
              <FieldShell label="TITLE / ROLE">
                <input className="input" value={title} onChange={(e) => setTitle(e.target.value)} />
              </FieldShell>
              <FieldShell label="HANDLE">
                <input className="input input--mono" value={handle} onChange={(e) => setHandle(e.target.value)} />
              </FieldShell>
            </div>

            <div className="panel-section">
              <h3 className="panel-section__title">
                <span>STATS</span>
                <small>3 PILLS</small>
              </h3>
              <FieldShell label="STAT 1">
                <input className="input input--mono" value={stat1} onChange={(e) => setStat1(e.target.value)} />
              </FieldShell>
              <FieldShell label="STAT 2">
                <input className="input input--mono" value={stat2} onChange={(e) => setStat2(e.target.value)} />
              </FieldShell>
              <FieldShell label="STAT 3">
                <input className="input input--mono" value={stat3} onChange={(e) => setStat3(e.target.value)} />
              </FieldShell>
            </div>

            <div className="panel-section">
              <h3 className="panel-section__title">
                <span>FOIL</span>
                <small>HOLO PRESET</small>
              </h3>
              <Segmented
                options={PRESETS.map((p) => ({ value: p.id, label: p.label }))}
                value={presetId}
                onChange={setPresetId}
                ariaLabel="Holo preset"
              />
              <p className="panel-note">{preset.copy}</p>
            </div>

            <div className="panel-section panel-section--actions">
              <Toggle
                checked={flipped}
                onChange={setFlipped}
                label="Flip card"
                description="Show the back stamp (handle + NIHCAS maker mark)."
              />
              <Toggle
                checked={peahenBadge}
                onChange={setPeahenBadge}
                label="Peahen corner badge"
                description="Tiny crisp pixel-peahen on exports."
              />
              <ViralControls
                api={apiRef.current}
                baseName={base}
                guide={guide}
                onSetGuide={(value) => setGuide(value as any)}
                peahenBadge={peahenBadge}
                onSetPeahenBadge={setPeahenBadge}
                canExport={true}
                onExport={handleExport}
                remixUrl={remixLink}
                onSurpriseMe={onSurpriseMe}
                mode={mode}
                onSetMode={setMode}
              />
            </div>
          </OSWindow>
        </div>

        {remix && (
          <div className="remix-banner">
            <span className="remix-banner__dot" aria-hidden="true">★</span>
            <strong>Remixing a NIHCAS look —</strong> edit anything and export yours.{' '}
            <button type="button" className="remix-banner__clear" onClick={() => {
              setSearchParams((prev) => {
                prev.delete('remix');
                return prev;
              }, { replace: true });
            }}>
              Close
            </button>
          </div>
        )}
        <GlobalDropOverlay onDrop={handleImport} />
      </Container>
    </PageShell>
  );
}
