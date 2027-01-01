import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import * as THREE from 'three';
import { ArrowRight, Image as ImageIcon } from 'lucide-react';
import { PageShell, Container } from '../../components/chrome/PageShell';
import { OSWindow } from '../../components/ui/OSWindow';
import { Pill } from '../../components/ui/Pill';
import { Sticker } from '../../components/ui/Sticker';
import { RangeField, Segmented, Toggle } from '../../components/ui/Field';
import { SharedStage } from '../../engine/sharedStage';
import { ViralControls } from '../../components/share/ViralControls';
import { usePageTitle } from '../../lib/hooks';
import { cn, downloadBlob } from '../../lib/utils';
import { decodeRemix, remixUrl, type RemixState } from '../../lib/shareRemix';
import { StageShareBar } from '../../components/chrome/StageShareBar';
import { toast } from '../../store/useToast';
import { GlobalDropOverlay } from '../../components/chrome/GlobalDropOverlay';
import type { LightingSettings, MotionSettings, MaterialTuning } from '../../lib/studioTypes';

/* ─────────────────────────────────────────────────────────────
   Tool 14 — 3D Puffy Sticker & Keychain
   ───────────────────────────────────────────────────────────── */

const PRESETS: Array<{ id: string; label: string; svg: string }> = [
  { id: 'heart', label: 'Heart', svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><path fill="#000" d="M256 150 C180 150 120 210 120 290 C120 370 200 470 256 470 C312 470 392 370 392 290 C392 210 332 150 256 150 Z"/>` },
  { id: 'star', label: 'Star', svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><path fill="#000" d="M256 48 L290 170 L420 190 L315 280 L345 400 L256 330 L167 400 L197 280 L32 190 L222 170 Z"/>` },
  { id: 'crown', label: 'Crown', svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><path fill="#000" d="M40 300 L90 180 L130 260 L170 140 L210 260 L256 110 L302 260 L342 140 L382 260 L422 180 L472 300 Z"/>` },
  { id: 'lightning', label: 'Lightning', svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><path fill="#000" d="M220 60 L290 60 L250 180 L320 180 L260 300 L190 300 L230 180 L160 180 Z"/>` },
  { id: 'peahen', label: 'Peahen', svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><circle cx="256" cy="200" r="60" fill="#000"/><path d="M196 320 C196 260 244 220 256 220 C268 220 316 260 316 320 C316 380 256 420 256 420 C256 420 196 380 196 320 Z" fill="#000"/><circle cx="236" cy="185" r="14" fill="#000"/><circle cx="276" cy="185" r="14" fill="#000"/></svg>` },
  { id: 'cloud', label: 'Cloud', svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><path fill="#000" d="M160 200 C120 200 90 240 90 280 C90 320 130 350 170 350 C210 350 240 310 260 280 C280 250 300 220 340 220 C380 220 410 250 410 290 C410 330 370 360 330 360 C290 360 250 330 250 290 C250 250 210 200 160 200 Z"/>` },
  { id: 'music', label: 'Music Note', svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><path fill="#000" d="M140 100 L140 320 L170 320 L170 140 L210 140 L210 60 L180 60 L180 100 Z"/><ellipse cx="230" cy="130" rx="50" ry="30" fill="#000"/><line x1="230" y1="160" x2="230" y2="300" stroke="#000" stroke-width="14"/></svg>` },
  { id: 'smiley', label: 'Smiley', svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><circle cx="256" cy="256" r="110" fill="#000"/><circle cx="220" cy="225" r="16" fill="none" stroke="#000" stroke-width="10"/><circle cx="292" cy="225" r="16" fill="none" stroke="#000" stroke-width="10"/><path d="M210 295 C230 315 256 315 276 295" fill="none" stroke="#000" stroke-width="14" stroke-linecap="round"/></svg>` },
];

const DEFAULTS = {
  preset: 'heart' as const,
  puff: 5,
  depth: 22,
};

function defaultLighting(): LightingSettings {
  return { key: 1.7, fill: 0.8, rim: 1.4, temp: 'neutral', tone: 'agx' };
}

/** Draw a charm face: image clipped to a circle with white die-cut border. */
function charmTexture({
  photo,
  presetSvg,
  onReady,
}: {
  photo: string | null;
  presetSvg: string | null;
  onReady?: () => void;
}): HTMLCanvasElement {
  const s = 4;
  const size = 1024 * s;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;

  const drawFace = (img?: HTMLImageElement | null) => {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, size, size);
    const cx = size / 2;
    const cy = size / 2;
    const r = size * 0.42;
    const border = 42 * s;

    // Pastel disc.
    ctx.fillStyle = '#ffe57f';
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();

    if (img) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.clip();
      ctx.fillStyle = '#ff9ad5';
      ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
      ctx.drawImage(img, cx - r * 0.74, cy - r * 0.74, r * 1.48, r * 1.48);
      ctx.restore();
    } else {
      // Immediate dark heart silhouette so the charm is never blank.
      ctx.fillStyle = '#1a0d2e';
      ctx.beginPath();
      ctx.moveTo(cx, cy + r * 0.62);
      ctx.bezierCurveTo(cx - r * 0.95, cy + r * 0.1, cx - r * 0.62, cy - r * 0.62, cx, cy - r * 0.22);
      ctx.bezierCurveTo(cx + r * 0.62, cy - r * 0.62, cx + r * 0.95, cy + r * 0.1, cx, cy + r * 0.62);
      ctx.fill();
    }

    // White die-cut border ring + ink outline.
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = border * 1.4;
    ctx.beginPath();
    ctx.arc(cx, cy, r + border * 0.55, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#000000';
    ctx.lineWidth = 10 * s;
    ctx.beginPath();
    ctx.arc(cx, cy, r + border, 0, Math.PI * 2);
    ctx.stroke();
    ctx.lineWidth = 8 * s;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
  };

  drawFace(null);

  const src = photo ?? presetSvg;
  if (src) {
    const img = new Image();
    img.onload = () => {
      try {
        drawFace(img);
        onReady?.();
      } catch {
        // keep the immediate silhouette
      }
    };
    img.onerror = () => {};
    if (src.trim().startsWith('<svg')) {
      const sized = src.replace('<svg ', '<svg width="512" height="512" ');
      img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(sized)}`;
    } else {
      img.src = src;
    }
  }
  return c;
}

export function Charm3DPage() {
  usePageTitle('3D Puffy Keychain');
  const [searchParams, setSearchParams] = useSearchParams();
  const remix = decodeRemix(searchParams.get('remix') ?? undefined);

  const [presetId, setPresetId] = useState(remix?.preset ?? DEFAULTS.preset);
  const [photo, setPhoto] = useState<string | null>(null);
  const [puff, setPuff] = useState(remix?.params?.puff == null ? DEFAULTS.puff : Number(remix.params.puff));
  const [depth, setDepth] = useState(remix?.params?.depth == null ? DEFAULTS.depth : Number(remix.params.depth));
  const [peahenBadge, setPeahenBadge] = useState(false);
  const [mode, setMode] = useState<'simple' | 'pro'>('simple');
  const [guide, setGuide] = useState<'1:1' | '9:16' | '16:9' | '4:5' | 'none'>('1:1');
  const [sceneKey, setSceneKey] = useState(0);

  const preset = useMemo(() => PRESETS.find((p) => p.id === presetId) ?? PRESETS[0], [presetId]);
  const tuning = useMemo<MaterialTuning>(() => ({ roughness: 0.14, metalness: 1, clearcoat: 0.6, iridescence: 0.2 }), []);
  const lighting = useMemo<LightingSettings>(() => defaultLighting(), []);
  const motion = useMemo<MotionSettings>(() => ({ type: 'pendulum', duration: 4, playing: true }), []);
  const camera = { lens: 46, projection: 'perspective' as const, preset: 'front' as const, guide: guide as any };
  const base = useMemo(() => 'charm-3d', []);

  const apiRef = useRef<any>(null);
  const photoInputRef = useRef<HTMLInputElement>(null);

  const contentKey = useMemo(() => `${presetId}|${String(photo)}|${puff}|${depth}`, [presetId, photo, puff, depth]);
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
    let tex: THREE.CanvasTexture | null = null;
    const canvas = charmTexture({
      photo,
      presetSvg: preset?.svg ?? null,
      onReady: () => {
        if (tex) tex.needsUpdate = true;
      },
    });
    tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;

    // Depth slider is in 0-60 "u" units; scale into world space so the
    // silhouette is never stretched into a 22-unit rod.
    const d = THREE.MathUtils.clamp(depth / 120, 0.08, 0.6);

    // Charm face (glossy acrylic/epoxy).
    const faceMat = new THREE.MeshPhysicalMaterial({
      map: tex,
      color: '#ffffff',
      metalness: 0,
      roughness: 0.12,
      clearcoat: 1,
      clearcoatRoughness: 0.02,
      envMapIntensity: 1.3,
      emissive: new THREE.Color('#3a1b45'),
      emissiveIntensity: 0.12,
    });
    const charmR = 1.0;
    const face = new THREE.Mesh(new THREE.CylinderGeometry(charmR, charmR, d, 64), faceMat);
    face.rotation.x = Math.PI / 2;
    root.add(face);

    // White die-cut border: open tube around the edge (a capped cylinder
    // would hide the printed face).
    const borderMat = new THREE.MeshBasicMaterial({ color: '#ffffff', side: THREE.DoubleSide });
    const border = new THREE.Mesh(
      new THREE.CylinderGeometry(charmR + 0.16, charmR + 0.16, d + 0.04, 64, 1, true),
      borderMat,
    );
    border.rotation.x = Math.PI / 2;
    root.add(border);

    // Jump ring (torus lies in XY, matching the face plane).
    const ringMat = new THREE.MeshPhysicalMaterial({
      color: '#e8b04a',
      metalness: 0.85,
      roughness: 0.2,
      clearcoat: 1,
      envMapIntensity: 1.4,
    });
    const ringY = charmR + 0.16 + 0.24;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.04, 16, 32), ringMat);
    ring.position.set(0, ringY, 0);
    root.add(ring);

    // Lobster clasp hint (small loop).
    const clasp = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.025, 12, 24), ringMat);
    clasp.position.set(0, ringY + 0.28 + 0.07, 0);
    root.add(clasp);

    const box = new THREE.Box3().setFromObject(root);
    const center = box.getCenter(new THREE.Vector3());
    root.position.set(-center.x, -center.y, -center.z);
    return root;
  }, [photo, preset, puff, depth]);

  /* ── Sharing ────────────────────────────────────────────────────── */
  const remixState: RemixState = {
    v: 1,
    t: 'charm',
    preset: presetId,
    color: '#ffe500',
    params: { puff, depth },
  };

  const remixLink = useMemo(() => remixUrl(remixState), [remixState]);

  const onSurpriseMe = useCallback(() => {
    const random = PRESETS[Math.floor(Math.random() * PRESETS.length)];
    setPresetId(random.id);
    setPhoto(null);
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
          const blob = await api.exportPng({ peahenBadge, transparent: true });
          downloadBlob(blob, `${base}_4k.png`);
          toast('4K Transparent PNG downloaded.', 'success');
        } else if (format === 'MP4') {
          const blob = await api.exportMp4({ peahenBadge });
          downloadBlob(blob, `${base}_swing.mp4`);
          toast('60fps Swing MP4 downloaded.', 'success');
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
          <Link to="/tools">Tools</Link> <span aria-hidden="true">/</span> <span>3D Puffy Keychain</span>
        </nav>

        <header className="subhero tool-hero">
          <div>
            <span className="eyebrow">TOOL 14 · 3D PUFFY KEYCHAIN</span>
            <h1 className="subhero__title">Drop an icon. <span className="hl-yellow">Make a charm.</span></h1>
            <p className="subhero__copy">
              Wrap any image or emoji into a chunky glossy acrylic keychain with a thick white die-cut border, a metallic
              jump-ring and lobster clasp, and gentle pendulum swing. Export transparent PNG, MP4, or .GLB.
            </p>
          </div>
          <Sticker tone="mint" rotate={-3} className="tool-hero__sticker">
            KEYCHARM
          </Sticker>
        </header>

        <div className="tool-playground">
          <OSWindow
            title="charm.stage"
            titleMeta="WEBGL2 · PENDULUM SWING"
            tone="mint"
            noPadding
            className="tool-stage"
          >
            <div className="stage-wrap">
              <SharedStage
                sceneKey={sceneKey}
                build={build}
                materialId="gummy-berry"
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

          <OSWindow title="charm-controls.app" titleMeta="ICON · PUFF · DEPTH" tone="pink" className="tool-controls">
            <div className="panel-section">
              <h3 className="panel-section__title">
                <span>ICON</span>
                <small>PHOTO OR PRESET</small>
              </h3>
              <div className="field">
                <label className="field__label">UPLOAD ICON</label>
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
              <div className="chip-row" role="group" aria-label="Cute presets">
                {PRESETS.map((p) => {
                  const active = presetId === p.id;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      className={cn('chip', active && 'is-active')}
                      aria-pressed={active}
                      onClick={() => {
                        setPresetId(p.id);
                        setPhoto(null);
                        setSceneKey((k) => k + 1);
                      }}
                    >
                      {p.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="panel-section">
              <h3 className="panel-section__title">
                <span>FORM</span>
                <small>PUFF · DEPTH</small>
              </h3>
              <RangeField
                label="PUFF"
                value={puff}
                min={0}
                max={24}
                step={1}
                onChange={setPuff}
                format={(v) => `${v}u`}
                hint="Pillowy inflation of the charm face."
              />
              <RangeField
                label="DEPTH"
                value={depth}
                min={8}
                max={60}
                step={2}
                onChange={setDepth}
                format={(v) => `${v}u`}
                hint="How thick the charm is."
              />
            </div>

            <div className="panel-section panel-section--actions">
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
        <GlobalDropOverlay onDrop={handleImportPhoto} />
      </Container>
    </PageShell>
  );
}
