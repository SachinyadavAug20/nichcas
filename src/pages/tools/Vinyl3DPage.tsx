import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import * as THREE from 'three';
import { ArrowRight, Copy, Download, Film, Image as ImageIcon, Music, RefreshCw, Zap } from 'lucide-react';
import { PageShell, Container } from '../../components/chrome/PageShell';
import { OSWindow } from '../../components/ui/OSWindow';
import { Pill } from '../../components/ui/Pill';
import { Sticker } from '../../components/ui/Sticker';
import { RangeField, Segmented, Toggle, FieldShell } from '../../components/ui/Field';
import { SharedStage } from '../../engine/sharedStage';
import { GlobalDropOverlay } from '../../components/chrome/GlobalDropOverlay';
import { usePageTitle } from '../../lib/hooks';
import { cn, downloadBlob } from '../../lib/utils';
import { copyRemixLink, pushRemixLink, encodeRemix, decodeRemix, type RemixState } from '../../lib/shareRemix';
import { StageShareBar } from '../../components/chrome/StageShareBar';
import { toast } from '../../store/useToast';
import type { LightingSettings, MotionSettings, MaterialTuning } from '../../lib/studioTypes';

/* ─────────────────────────────────────────────────────────────
   Tool 13 — 3D Vinyl & Y2K CD Case
   ───────────────────────────────────────────────────────────── */

const COVERS: Array<{ id: string; label: string; svg: string }> = [
  {
    id: 'neon',
    label: 'Neon Nights',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><rect width="512" height="512" fill="#0b0712"/><circle cx="256" cy="256" r="170" fill="none" stroke="#ffe500" stroke-width="14"/><circle cx="256" cy="256" r="110" fill="none" stroke="#ff7eb6" stroke-width="10"/><circle cx="256" cy="256" r="50" fill="none" stroke="#7bf1a8" stroke-width="8"/><rect x="210" y="242" width="92" height="10" rx="5" fill="#ffe500"/><rect x="210" y="260" width="92" height="10" rx="5" fill="#ff7eb6"/><rect x="210" y="278" width="56" height="10" rx="5" fill="#7bf1a8"/></svg>`,
  },
  {
    id: 'lofi',
    label: 'Lo-Fi Tapes',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><rect width="512" height="512" fill="#1a0d2e"/><rect x="80" y="80" width="120" height="160" fill="#e8b04a" stroke="#000" stroke-width="6"/><rect x="80" y="80" width="10" height="160" fill="#000"/><rect x="312" y="80" width="120" height="160" fill="#ff7eb6" stroke="#000" stroke-width="6"/><rect x="312" y="80" width="10" height="160" fill="#000"/><rect x="180" y="320" width="152" height="30" rx="8" fill="#7bf1a8" stroke="#000" stroke-width="6"/></svg>`,
  },
  {
    id: 'synth',
    label: 'Synthwave',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><rect width="512" height="512" fill="#1a0d2e"/><path d="M40 420 L140 220 L360 220 L460 420 Z" fill="none" stroke="#ff7eb6" stroke-width="12"/><path d="M60 400 L340 400" fill="none" stroke="#7bf1a8" stroke-width="10"/><rect x="226" y="130" width="60" height="14" rx="7" fill="#ffe500"/><circle cx="140" cy="300" r="20" fill="#ff7eb6"/><circle cx="372" cy="300" r="20" fill="#7bf1a8"/></svg>`,
  },
  {
    id: 'mint',
    label: 'Mint OS 9',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><rect width="512" height="512" fill="#f9f8f4"/><rect x="60" y="60" width="120" height="120" fill="#ffe500" stroke="#000" stroke-width="6"/><rect x="332" y="60" width="120" height="120" fill="#7bf1a8" stroke="#000" stroke-width="6"/><rect x="60" y="332" width="120" height="120" fill="#ff7eb6" stroke="#000" stroke-width="6"/><rect x="332" y="332" width="120" height="120" fill="#1a0d2e" stroke="#000" stroke-width="6"/><circle cx="256" cy="256" r="40" fill="#7b4dff" stroke="#000" stroke-width="6"/></svg>`,
  },
];

const DEFAULTS = {
  artist: 'NIHCAS',
  track: 'PEAHEN JAZZ',
  mode: 'vinyl' as const,
  cover: 'neon' as const,
  color: '#1a0d2e' as const,
};

function defaultLighting(): LightingSettings {
  return { key: 1.6, fill: 0.6, rim: 1.7, temp: 'cool', tone: 'agx' };
}

/** Draw concentric grooves onto a canvas for the vinyl disc. */
function vinylDiscTexture(color: string): HTMLCanvasElement {
  const s = 4;
  const size = 1024 * s;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, size, size);
  // Grooves: concentric rings.
  ctx.strokeStyle = '#0d0816';
  ctx.lineWidth = 6 * s;
  for (let r = 60 * s; r < size / 2 - 20 * s; r += 14 * s) {
    ctx.beginPath();
    ctx.arc(size / 2, size / 2, r, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Center label.
  ctx.fillStyle = '#000';
  ctx.beginPath();
  ctx.arc(size / 2, size / 2, 90 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = color;
  ctx.lineWidth = 8 * s;
  ctx.beginPath();
  ctx.arc(size / 2, size / 2, 90 * s, 0, Math.PI * 2);
  ctx.stroke();
  return c;
}

/** Draw the square jacket cover with artist + track. */
function jacketTexture({
  coverSvg,
  artist,
  track,
  mode,
  onReady,
}: {
  coverSvg: string | null;
  artist: string;
  track: string;
  mode: string;
  onReady?: () => void;
}): HTMLCanvasElement {
  const s = 4;
  const size = 1024 * s;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const draw = (img?: HTMLImageElement | null) => {
    ctx.fillStyle = '#f9f8f4';
    ctx.fillRect(0, 0, size, size);

    // Immediate vibrant cover placeholder (never a blank card).
    const g = ctx.createLinearGradient(0, 0, size, size);
    g.addColorStop(0, '#3a1f66');
    g.addColorStop(0.5, '#ff7eb6');
    g.addColorStop(1, '#ffe500');
    ctx.fillStyle = g;
    ctx.fillRect(size * 0.12, size * 0.12, size * 0.76, size * 0.76);
    ctx.fillStyle = '#1a0d2e';
    ctx.beginPath();
    ctx.arc(size / 2, size * 0.5, size * 0.19, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#7bf1a8';
    ctx.lineWidth = 14 * s;
    ctx.beginPath();
    ctx.arc(size / 2, size * 0.5, size * 0.29, 0, Math.PI * 2);
    ctx.stroke();

    if (img) {
      try {
        ctx.drawImage(img, size * 0.12, size * 0.12, size * 0.76, size * 0.76);
      } catch {
        // keep gradient placeholder
      }
    }

    ctx.strokeStyle = '#000';
    ctx.lineWidth = 14 * s;
    ctx.strokeRect(6 * s, 6 * s, size - 12 * s, size - 12 * s);
    ctx.fillStyle = '#000';
    ctx.font = `bold ${52 * s}px 'Archivo Black', 'Arial Black', Impact, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText(artist.toUpperCase(), size / 2, size * 0.88);
    ctx.font = `${32 * s}px 'Space Grotesk', Arial, sans-serif`;
    ctx.fillStyle = '#33204a';
    ctx.fillText(track.toUpperCase(), size / 2, size * 0.945);
  };
  draw(null);
  if (coverSvg) {
    const img = new Image();
    img.onload = () => {
      draw(img);
      onReady?.();
    };
    img.onerror = () => {};
    if (coverSvg.trim().startsWith('<svg')) {
      const sized = coverSvg.replace('<svg ', '<svg width="512" height="512" ');
      img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(sized)}`;
    } else {
      img.src = coverSvg;
    }
  }
  void mode;
  return c;
}

export function Vinyl3DPage() {
  usePageTitle('3D Vinyl & CD');
  const [searchParams, setSearchParams] = useSearchParams();
  const remix = decodeRemix(searchParams.get('remix') ?? undefined);

  const [artist, setArtist] = useState(String(remix?.text ?? DEFAULTS.artist));
  const [track, setTrack] = useState(String(remix?.params?.track ?? DEFAULTS.track));
  const [mode, setMode] = useState<string>(remix?.params?.mode == null ? DEFAULTS.mode : String(remix.params.mode));
  const [coverId, setCoverId] = useState(remix?.preset ?? DEFAULTS.cover);
  const [photo, setPhoto] = useState<string | null>(null);
  const [peahenBadge, setPeahenBadge] = useState(false);
  const [guide, setGuide] = useState<'1:1' | '9:16' | '16:9' | '4:5' | 'none'>('1:1');
  const [sceneKey, setSceneKey] = useState(0);

  const cover = useMemo(() => COVERS.find((c) => c.id === coverId) ?? COVERS[0], [coverId]);
  const tuning = useMemo<MaterialTuning>(() => ({ roughness: 0.14, metalness: 1, clearcoat: 0.6, iridescence: 0.2 }), []);
  const lighting = useMemo<LightingSettings>(() => defaultLighting(), []);
  const motion = useMemo<MotionSettings>(() => ({ type: mode === 'vinyl' ? 'spin' : 'bob', duration: 5, playing: true }), [mode]);
  const camera = { lens: 46, projection: 'perspective' as const, preset: 'hero' as const, guide: guide as any };
  const base = useMemo(() => `vinyl-${mode}`, [mode]);

  const apiRef = useRef<any>(null);
  const photoInputRef = useRef<HTMLInputElement>(null);

  const contentKey = useMemo(
    () => `${artist}|${track}|${mode}|${coverId}|${String(photo)}`,
    [artist, track, mode, coverId, photo],
  );
  const prevKey = useRef(contentKey);
  useEffect(() => {
    if (prevKey.current !== contentKey) {
      prevKey.current = contentKey;
      setSceneKey((k) => k + 1);
    }
  }, [contentKey]);

  const handleReady = useCallback((api: any) => {
    apiRef.current = api;
  }, []);

  const build = useCallback(() => {
    const root = new THREE.Group();
    const coverImg = photo ?? cover?.svg ?? null;
    let jacketTex: THREE.CanvasTexture | null = null;
    const jacketCanvas = jacketTexture({
      coverSvg: coverImg,
      artist,
      track,
      mode,
      onReady: () => {
        if (jacketTex) jacketTex.needsUpdate = true;
      },
    });
    jacketTex = new THREE.CanvasTexture(jacketCanvas);
    jacketTex.colorSpace = THREE.SRGBColorSpace;
    const jacketMat = new THREE.MeshBasicMaterial({ map: jacketTex, side: THREE.DoubleSide });

    if (mode === 'vinyl') {
      // Jacket standing on the left, cover art facing the camera.
      const jacket = new THREE.Mesh(new THREE.BoxGeometry(1.55, 1.55, 0.06), jacketMat);
      jacket.position.set(-0.34, 0, -0.02);
      jacket.castShadow = true;
      jacket.receiveShadow = true;
      root.add(jacket);

      // Vinyl disc peeking out of the right side of the jacket.
      const discTex = new THREE.CanvasTexture(vinylDiscTexture('#14121c'));
      discTex.colorSpace = THREE.SRGBColorSpace;
      const discMat = new THREE.MeshPhysicalMaterial({
        map: discTex,
        color: '#ffffff',
        metalness: 0.35,
        roughness: 0.2,
        clearcoat: 1,
        envMapIntensity: 1.1,
        emissive: new THREE.Color('#1a0d2e'),
        emissiveIntensity: 0.35,
      });
      const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.72, 0.025, 128), discMat);
      disc.rotation.x = Math.PI / 2;
      disc.position.set(0.36, 0, 0.005);
      disc.castShadow = true;
      disc.receiveShadow = true;
      root.add(disc);

      // Center label (pink/yellow printed).
      const labelMat = new THREE.MeshBasicMaterial({ color: '#ff7eb6' });
      const label = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.035, 32), labelMat);
      label.rotation.x = Math.PI / 2;
      label.position.set(0.36, 0, 0.005 + 0.02);
      root.add(label);
    } else {
      // CD jewel case (crystal-clear acrylic, never opaque transmission).
      const caseMat = new THREE.MeshPhysicalMaterial({
        color: '#ffffff',
        metalness: 0,
        roughness: 0.08,
        clearcoat: 1,
        clearcoatRoughness: 0.05,
        envMapIntensity: 1.4,
        transparent: true,
        opacity: 0.22,
        depthWrite: false,
      });
      const jewel = new THREE.Mesh(new THREE.BoxGeometry(1.04, 1.04, 0.16), caseMat);
      root.add(jewel);

      // Cover booklet clearly visible inside the case.
      const booklet = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.96, 0.02), jacketMat);
      booklet.position.z = -0.06;
      root.add(booklet);

      // CD disc (iridescent) peeking out to the right.
      const cdMat = new THREE.MeshPhysicalMaterial({
        color: '#bfe6ff',
        metalness: 1,
        roughness: 0.05,
        clearcoat: 1,
        iridescence: 1.0,
        iridescenceIOR: 1.9,
        envMapIntensity: 1.6,
      });
      const cd = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 0.012, 128), cdMat);
      cd.rotation.x = Math.PI / 2;
      cd.position.set(0.3, 0, 0.02);
      root.add(cd);
    }

    const box = new THREE.Box3().setFromObject(root);
    const center = box.getCenter(new THREE.Vector3());
    root.position.set(-center.x, -center.y, 0);
    return root;
  }, [artist, track, mode, coverId, photo]);

  /* ── Sharing ────────────────────────────────────────────────────── */
  const remixState: RemixState = {
    v: 1,
    t: 'disc',
    text: artist,
    preset: coverId,
    color: '#1a0d2e',
    params: { track, mode },
  };

  const onSurpriseMe = useCallback(() => {
    const random = COVERS[Math.floor(Math.random() * COVERS.length)];
    setCoverId(random.id);
    setPhoto(null);
    setSceneKey((k) => k + 1);
  }, []);

  const handleCopyLink = useCallback(async () => {
    const ok = await copyRemixLink(remixState);
    toast(ok ? 'Remix link copied.' : 'Clipboard blocked — copy from the address bar.', ok ? 'success' : 'error');
  }, [remixState]);

  const handleUpdateUrl = useCallback(() => {
    pushRemixLink(remixState);
    setSearchParams({ remix: encodeRemix(remixState) }, { replace: true });
  }, [remixState, setSearchParams]);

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
          downloadBlob(blob, `${base}_spin.mp4`);
          toast('60fps Spin Reel MP4 downloaded.', 'success');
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

  const handleCopyPng = useCallback(async () => {
    const api = apiRef.current;
    if (!api) return;
    try {
      const ok = await api.copyPng({ peahenBadge });
      toast(ok ? 'PNG copied to clipboard.' : 'Clipboard blocked.', ok ? 'success' : 'error');
    } catch {
      toast('Could not copy PNG.', 'error');
    }
  }, [apiRef, peahenBadge]);

  const handleImportPhoto = useCallback((file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      setPhoto(reader.result as string);
      setSceneKey((k) => k + 1);
    };
    reader.readAsDataURL(file);
  }, []);

  return (
    <PageShell className="page--tool">
      <Container>
        <nav className="crumb" aria-label="Breadcrumb">
          <Link to="/tools">Tools</Link> <span aria-hidden="true">/</span> <span>3D Vinyl &amp; CD</span>
        </nav>

        <header className="subhero tool-hero">
          <div>
            <span className="eyebrow">TOOL 13 · 3D VINYL &amp; CD CASE</span>
            <h1 className="subhero__title">Drop a cover. <span className="hl-yellow">Spin the record.</span></h1>
            <p className="subhero__copy">
              Toggle between Vinyl Record Mode (cardboard jacket + grooved spinning vinyl) and Y2K CD Jewel Case Mode
              (transparent acrylic case + iridescent CD disc). Add artist and track, pick a cover, and export.
            </p>
          </div>
          <Sticker tone="pink" rotate={-3} className="tool-hero__sticker">
            VINYL OR CD
          </Sticker>
        </header>

        <div className="tool-playground">
          <OSWindow
            title="vinyl.stage"
            titleMeta="WEBGL2 · SPIN LOOP"
            tone="mint"
            noPadding
            className="tool-stage"
          >
            <div className="stage-wrap">
              <SharedStage
                sceneKey={sceneKey}
                build={build}
                materialId="optical-glass"
                tuning={tuning}
                lighting={lighting}
                motion={motion}
                camera={camera}
                guide="1:1"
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

          <OSWindow title="vinyl-controls.app" titleMeta="COVER · ARTIST · MODE" tone="pink" className="tool-controls">
            <div className="panel-section">
              <h3 className="panel-section__title">
                <span>COVER</span>
                <small>ALBUM ART</small>
              </h3>
              <div className="field">
                <label className="field__label">UPLOAD COVER</label>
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
                    if (file) void handleImportPhoto(file);
                    event.target.value = '';
                  }}
                />
                <p className="field__hint">PNG / JPG / WebP · stays on your device</p>
              </div>
              <div className="chip-row" role="group" aria-label="Built-in covers">
                {COVERS.map((c) => {
                  const active = coverId === c.id;
                  return (
                    <button
                      key={c.id}
                      type="button"
                      className={cn('chip', active && 'is-active')}
                      aria-pressed={active}
                      onClick={() => {
                        setCoverId(c.id);
                        setPhoto(null);
                        setSceneKey((k) => k + 1);
                      }}
                    >
                      {c.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="panel-section">
              <h3 className="panel-section__title">
                <span>TEXT</span>
                <small>ARTIST · TRACK</small>
              </h3>
              <FieldShell label="ARTIST">
                <input className="input input--mono" value={artist} onChange={(e) => setArtist(e.target.value)} />
              </FieldShell>
              <FieldShell label="TRACK TITLE">
                <input className="input input--mono" value={track} onChange={(e) => setTrack(e.target.value)} />
              </FieldShell>
            </div>

            <div className="panel-section">
              <h3 className="panel-section__title">
                <span>MODE</span>
                <small>VINYL OR CD</small>
              </h3>
              <Segmented
                options={[
                  { value: 'vinyl', label: 'Vinyl Record' },
                  { value: 'cd', label: 'Y2K CD Jewel Case' },
                ]}
                value={mode}
                onChange={setMode}
                ariaLabel="Format"
              />
            </div>

            <div className="panel-section panel-section--actions">
              <Toggle
                checked={peahenBadge}
                onChange={setPeahenBadge}
                label="Peahen corner badge"
                description="Tiny crisp pixel-peahen on exports."
              />
              <div className="chip-row chip-row--block">
                <button type="button" className="btn btn--primary btn--block" onClick={() => handleExport('PNG')}>
                  <Download size={14} aria-hidden="true" /> DOWNLOAD 4K PNG
                </button>
                <button type="button" className="btn btn--ghost btn--block" onClick={() => handleExport('MP4')}>
                  <Film size={14} aria-hidden="true" /> DOWNLOAD 60FPS MP4
                </button>
                <button type="button" className="btn btn--ghost btn--block" onClick={() => handleExport('GLB')}>
                  <Zap size={14} aria-hidden="true" /> DOWNLOAD .GLB
                </button>
              </div>
              <div className="chip-row chip-row--block" style={{ marginTop: 8 }}>
                <button
                  type="button"
                  className="btn btn--ghost btn--block btn--mint"
                  onClick={handleCopyPng}
                >
                  <Copy size={14} aria-hidden="true" /> COPY PNG
                </button>
                <button
                  type="button"
                  className="btn btn--mint btn--block"
                  onClick={() => {
                    void handleCopyLink();
                    void handleUpdateUrl();
                  }}
                >
                  <Copy size={14} aria-hidden="true" /> COPY REMIX LINK
                </button>
              </div>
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
        <GlobalDropOverlay onDrop={handleImportPhoto} />
      </Container>
    </PageShell>
  );
}
