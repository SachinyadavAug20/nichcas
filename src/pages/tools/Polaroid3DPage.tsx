import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { PageShell, Container } from '../../components/chrome/PageShell';
import { OSWindow } from '../../components/ui/OSWindow';
import { Sticker } from '../../components/ui/Sticker';
import { Segmented, Toggle, FieldShell } from '../../components/ui/Field';
import { SharedStage } from '../../engine/sharedStage';
import { buildPolaroidStack, STARTER_PHOTOS } from '../../engine/polaroidBuilder';
import { ViralControls } from '../../components/share/ViralControls';
import { StageShareBar } from '../../components/chrome/StageShareBar';
import { usePageTitle } from '../../lib/hooks';
import { cn, downloadBlob } from '../../lib/utils';
import { decodeRemix, remixUrl, type RemixState } from '../../lib/shareRemix';
import { toast } from '../../store/useToast';
import { GlobalDropOverlay } from '../../components/chrome/GlobalDropOverlay';
import type { LightingSettings, MotionSettings, MaterialTuning } from '../../lib/studioTypes';

/* ─────────────────────────────────────────────────────────────
   Tool 18 — 3D Polaroid Stack
   ───────────────────────────────────────────────────────────── */

const DEFAULTS = {
  caption: 'NIHCAS INSTANT',
  date: '2027-06-14',
  stickers: true,
  fanOut: false,
  motion: { type: 'bob' as const, duration: 5, playing: true },
};

function defaultLighting(): LightingSettings {
  return { key: 1.8, fill: 0.6, rim: 1.6, temp: 'neutral', tone: 'agx' };
}

export function Polaroid3DPage() {
  usePageTitle('3D Polaroid Stack');
  const [searchParams, setSearchParams] = useSearchParams();
  const remix = decodeRemix(searchParams.get('remix') ?? undefined);

  // Photos: each {id, url}. Default to the three starter prints.
  const defaultPhotos = STARTER_PHOTOS.map((p: (typeof STARTER_PHOTOS)[number]) => ({ id: p.id, url: null as string | null }));
  const remixPhotos = remix?.params?.photos ? (() => {
    try { return JSON.parse(String(remix.params.photos)); } catch { return defaultPhotos; }
  })() : defaultPhotos;
  const [photos, setPhotos] = useState<Array<{ id: string; url: string | null }>>(remixPhotos);
  const [droppedPhoto, setDroppedPhoto] = useState<string | null>(null);
  const [caption, setCaption] = useState(remix?.text ?? DEFAULTS.caption);
  const [date, setDate] = useState(String(remix?.params?.date ?? DEFAULTS.date));
  const [stickers, setStickers] = useState<boolean>((remix?.params?.stickers as any) ?? DEFAULTS.stickers);
  const [fanOut, setFanOut] = useState<boolean>((remix?.params?.fanOut as any) ?? DEFAULTS.fanOut);
  const [peahenBadge, setPeahenBadge] = useState(false);
  const [mode, setMode] = useState<'simple' | 'pro'>('simple');
  const [guide, setGuide] = useState<'1:1' | '9:16' | '16:9' | '4:5' | 'none'>('1:1');
  const [sceneKey, setSceneKey] = useState(0);

  const tuning = useMemo<MaterialTuning>(() => ({ roughness: 0.14, metalness: 1, clearcoat: 0.6, iridescence: 0.2 }), []);
  const lighting = useMemo<LightingSettings>(() => defaultLighting(), []);
  const motion = useMemo<MotionSettings>(() => ({ ...DEFAULTS.motion }), []);
  const camera = { lens: 46, projection: 'perspective' as const, preset: 'front' as const, guide: guide as any };
  const base = useMemo(() => 'polaroid-stack', []);

  const apiRef = useRef<any>(null);
  const stacksRef = useRef<Array<{ mesh: THREE.Group; index: number }>>([]);
  const animRef = useRef<number | null>(null);
  const fanAnim = useRef<{ start: number; target: number; startTime: number } | null>(null);

  const handleReady = useCallback((api: any) => {
    apiRef.current = api;
  }, []);

  // Rebuild when content changes.
  const contentKey = useMemo(() => `${JSON.stringify(photos)}|${caption}|${date}|${stickers}|${fanOut}`, [
    photos, caption, date, stickers, fanOut,
  ]);
  const prevKey = useRef(contentKey);
  useEffect(() => {
    if (prevKey.current !== contentKey) {
      prevKey.current = contentKey;
      setSceneKey((k) => k + 1);
    }
  }, [contentKey]);

  /* ── Fan-out / shuffle animation ──────────────────────────── */
  const startFanAnim = useCallback(() => {
    if (animRef.current !== null) return;
    const tick = (now: number) => {
      const fa = fanAnim.current;
      if (!fa) { animRef.current = null; return; }
      const elapsed = now - fa.startTime;
      const t = Math.min(1, elapsed / 600);
      // Ease out quad.
      const ease = 1 - (1 - t) * (1 - t);
      const cur = fa.start + (fa.target - fa.start) * ease;
      const count = stacksRef.current.length;
      stacksRef.current.forEach(({ mesh, index }) => {
        const mid = (count - 1) / 2;
        if (cur > 0.5) {
          const yOffset = (index - mid) * 0.42;
          const zOffset = (index - mid) * 0.03;
          mesh.position.y = yOffset;
          mesh.position.z = zOffset;
          mesh.rotation.z = (index - mid) * 0.28;
        } else {
          const yOffset = (index - mid) * 0.12;
          const zOffset = (index - mid) * 0.03;
          mesh.position.y = yOffset;
          mesh.position.z = zOffset;
          mesh.rotation.z = (index - mid) * 0.015;
        }
      });
      apiRef.current?.redraw();
      if (t < 1) {
        animRef.current = requestAnimationFrame(tick);
      } else {
        fanAnim.current = null;
        animRef.current = null;
      }
    };
    animRef.current = requestAnimationFrame(tick);
  }, []);

  const toggleFan = useCallback(() => {
    const count = stacksRef.current.length;
    const mid = (count - 1) / 2;
    const start = fanOut ? 1 : 0;
    const target = fanOut ? 0 : 1;
    fanAnim.current = { start, target, startTime: performance.now() };
    setFanOut((prev) => !prev);
    startFanAnim();
  }, [fanOut, startFanAnim]);

  // Wire stack refs after each build.
  const updateRefs = useCallback((refs: Array<{ mesh: THREE.Group; index: number }>) => {
    stacksRef.current = refs;
  }, []);

  // Apply current fan state immediately on rebuild.
  useEffect(() => {
    const count = stacksRef.current.length;
    const mid = (count - 1) / 2;
    stacksRef.current.forEach(({ mesh, index }) => {
      if (fanOut) {
        mesh.position.y = (index - mid) * 0.42;
        mesh.position.z = (index - mid) * 0.03;
        mesh.rotation.z = (index - mid) * 0.28;
      } else {
        mesh.position.y = (index - mid) * 0.12;
        mesh.position.z = (index - mid) * 0.03;
        mesh.rotation.z = (index - mid) * 0.015;
      }
    });
    apiRef.current?.redraw();
  }, [fanOut]);

  const stopAnim = useCallback(() => {
    if (animRef.current !== null) {
      cancelAnimationFrame(animRef.current);
      animRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => stopAnim();
  }, [stopAnim]);

  /* ── Sharing ────────────────────────────────────────────────────── */
  const remixState: RemixState = {
    v: 1,
    t: 'polaroid',
    text: caption,
    preset: 'polaroid',
    color: '#ffe57f',
    params: { photos: JSON.stringify(photos), caption, date, stickers: String(stickers), fanOut: String(fanOut) },
  };

  const remixLink = useMemo(() => remixUrl(remixState), [remixState]);

  const onSurpriseMe = useCallback(() => {
    const random = STARTER_PHOTOS[Math.floor(Math.random() * STARTER_PHOTOS.length)];
    setPhotos([{ id: random.id, url: null }]);
    setCaption(['NIHCAS INSTANT', 'PEAHEN MOMENT', 'SUMMER 2027', 'OS 9 VIBES'][Math.floor(Math.random() * 4)]);
    setDate('2027-0' + Math.floor(Math.random() * 9) + '-' + Math.floor(Math.random() * 28 + 1));
    setStickers(Math.random() > 0.5);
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
          downloadBlob(blob, `${base}_fanout.mp4`);
          toast('60fps Fan-Out MP4 downloaded.', 'success');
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

  const handleImportPhoto = useCallback((index: number) => {
    const input = document.getElementById(`polaroid-photo-${index}`);
    if (input) (input as HTMLInputElement).click();
  }, []);

  const handleImportAny = useCallback((file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      setDroppedPhoto(reader.result as string);
    };
    reader.readAsDataURL(file);
  }, []);

  return (
    <PageShell className="page--tool">
      <Container>
        <nav className="crumb" aria-label="Breadcrumb">
          <Link to="/tools">Tools</Link> <span aria-hidden="true">/</span> <span>3D Polaroid Stack</span>
        </nav>

        <header className="subhero tool-hero">
          <div>
            <span className="eyebrow">TOOL 18 · 3D POLAROID STACK</span>
            <h1 className="subhero__title">Drop 1–3 photos. <span className="hl-yellow">Fan them out.</span></h1>
            <p className="subhero__copy">
              Drop up to three photos (or use the vibrant starter prints), add a handwritten caption and date stamp, and
              render a tactile 3D thick-cardstock Polaroid stack with glossy emulsion, masking-tape corners, and optional
              die-cut vinyl stickers. Trigger the 3D fan-out / shuffle. Export PNG, MP4, or .GLB.
            </p>
          </div>
          <Sticker tone="pink" rotate={-3} className="tool-hero__sticker">
            INSTANT
          </Sticker>
        </header>

        <div className="tool-playground">
          <OSWindow
            title="polaroid.stage"
            titleMeta="WEBGL2 · THICK CARDSTOCK"
            tone="mint"
            noPadding
            className="tool-stage"
          >
            <div className="stage-wrap">
              <SharedStage
                sceneKey={sceneKey}
                build={(ctx) => {
                  const result = buildPolaroidStack({
                    art: { photos, caption, date, stickers },
                    geometry: { fanOut },
                  });
                  result.group.traverse((object) => {
                    if (object instanceof THREE.Mesh) ctx.add(object);
                  });
                  updateRefs(result.photos);
                  return result.group;
                }}
                materialId='polaroid'
                tuning={tuning}
                lighting={lighting}
                motion={motion}
                camera={camera}
                guide={guide as any}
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

          <OSWindow title="photo-controls.app" titleMeta="PHOTOS · CAPTION · STICKERS" tone="pink" className="tool-controls">
            <div className="panel-section">
              <h3 className="panel-section__title">
                <span>PHOTOS</span>
                <small>1–3 INSTANTS</small>
              </h3>
              {photos.map((photo, i) => (
                <div key={i} className="panel-section__photo-row" style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 8 }}>
                  <button
                    type="button"
                    className="btn btn--ghost"
                    onClick={() => handleImportPhoto(i)}
                  >
                    {i + 1}
                  </button>
                  <input
                    id={`polaroid-photo-${i}`}
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    className="sr-only"
                    tabIndex={-1}
                    aria-hidden="true"
                    onChange={(event) => {
                      const file = event.target.files?.[0];
                      if (!file) return;
                      const reader = new FileReader();
                      reader.onload = () => {
                        const next = [...photos];
                        next[i] = { ...next[i], url: reader.result as string };
                        setPhotos(next);
                        setSceneKey((k) => k + 1);
                      };
                      reader.readAsDataURL(file);
                    }}
                  />
                  <Segmented
                    options={STARTER_PHOTOS.map((p: (typeof STARTER_PHOTOS)[number]) => ({ value: p.id, label: p.label }))}
                    value={photo.id}
                    onChange={(value) => {
                      const next = [...photos];
                      next[i] = { ...next[i], id: value as string, url: null };
                      setPhotos(next);
                      setSceneKey((k) => k + 1);
                    }}
                    ariaLabel={`Photo ${i + 1} print`}
                  />
                </div>
              ))}
              <p className="panel-note">Pick starter prints or upload your own photos.</p>
            </div>

            <div className="panel-section">
              <h3 className="panel-section__title">
                <span>CAPTION</span>
                <small>HANDWRITTEN + DATE STAMP</small>
              </h3>
              <FieldShell label="CAPTION">
                <input className="input input--mono" value={caption} onChange={(e) => setCaption(e.target.value)} />
              </FieldShell>
              <FieldShell label="DATE">
                <input className="input input--mono" value={date} onChange={(e) => setDate(e.target.value)} />
              </FieldShell>
              <Toggle
                checked={stickers}
                onChange={setStickers}
                label="Die-cut vinyl stickers"
                description="Small stickers on the white border."
              />
            </div>

            <div className="panel-section panel-section--actions">
              <button
                type="button"
                className={`btn btn--primary btn--block ${fanOut ? 'is-active' : ''}`}
                onClick={toggleFan}
              >
                <span aria-hidden="true">🌀</span> {fanOut ? 'RESTACK' : 'FAN OUT'}
              </button>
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
        <GlobalDropOverlay onDrop={handleImportAny} />
      </Container>
    </PageShell>
  );
}
