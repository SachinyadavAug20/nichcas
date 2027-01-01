import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { PageShell, Container } from '../../components/chrome/PageShell';
import { OSWindow } from '../../components/ui/OSWindow';
import { Sticker } from '../../components/ui/Sticker';
import { RangeField, Segmented, Toggle, FieldShell } from '../../components/ui/Field';
import { SharedStage } from '../../engine/sharedStage';
import { buildSnowglobe, type SnowglobeRefs } from '../../engine/capsuleBuilder';
import { ViralControls } from '../../components/share/ViralControls';
import { usePageTitle } from '../../lib/hooks';
import { cn, downloadBlob } from '../../lib/utils';
import { decodeRemix, remixUrl, type RemixState } from '../../lib/shareRemix';
import { StageShareBar } from '../../components/chrome/StageShareBar';
import { toast } from '../../store/useToast';
import type { LightingSettings, MotionSettings, MaterialTuning } from '../../lib/studioTypes';

/* ─────────────────────────────────────────────────────────────
   Tool 16 — 3D Snowglobe & Gachapon
   ───────────────────────────────────────────────────────────── */

const BASE_COLORS: Array<{ id: string; label: string; color: string; tone: 'mint' | 'pink' | 'lilac' | 'yellow' }> = [
  { id: 'mint-cream', label: 'Mint Cream', color: '#d9fbe5', tone: 'mint' },
  { id: 'lilac-mist', label: 'Lilac Mist', color: '#e9defc', tone: 'lilac' },
  { id: 'sunset-yellow', label: 'Sunset Yellow', color: '#ffe57f', tone: 'yellow' },
  { id: 'bubblegum', label: 'Bubblegum', color: '#ffc1de', tone: 'pink' },
];

const DEFAULTS = {
  centerpiece: 'peahen' as const,
  initials: 'NI',
  baseText: 'NIHCAS 2027',
  baseColor: 'mint-cream' as const,
  motion: { type: 'none' as const, duration: 6, playing: true },
};

const CENTERPIECES: Array<{ id: string; label: string; copy: string }> = [
  { id: 'peahen', label: 'Peahen', copy: 'The NIHCAS peahen floating in the globe.' },
  { id: 'heart', label: 'Heart', copy: 'A glass heart in a winter swirl.' },
  { id: 'star', label: 'Star', copy: 'A five-pointed star, holographic foil.' },
  { id: 'crown', label: 'Crown', copy: 'A crowned jewel, regal and bright.' },
  { id: 'initials', label: '3D Initials', copy: 'Your initials, extruded and sealed inside.' },
  { id: 'cutout', label: 'Uploaded Cutout', copy: 'Your own cutout image, floating in the sphere.' },
];

function defaultLighting(): LightingSettings {
  return { key: 1.8, fill: 0.6, rim: 1.7, temp: 'cool', tone: 'agx' };
}

export function Capsule3DPage() {
  usePageTitle('3D Snowglobe & Gachapon');
  const [searchParams, setSearchParams] = useSearchParams();
  const remix = decodeRemix(searchParams.get('remix') ?? undefined);

  const [centerpiece, setCenterpiece] = useState<'peahen' | 'heart' | 'star' | 'crown' | 'initials' | 'cutout'>(
    (remix?.params?.centerpiece as any) ?? DEFAULTS.centerpiece,
  );
  const [initials, setInitials] = useState(String(remix?.params?.initials ?? DEFAULTS.initials));
  const [baseText, setBaseText] = useState(String(remix?.params?.baseText ?? DEFAULTS.baseText));
  const [baseColor, setBaseColor] = useState<string>((remix?.params?.baseColor as string) ?? DEFAULTS.baseColor);
  const [peahenBadge, setPeahenBadge] = useState(false);
  const [mode, setMode] = useState<'simple' | 'pro'>('simple');
  const [guide, setGuide] = useState<'1:1' | '9:16' | '16:9' | '4:5' | 'none'>('1:1');
  const [sceneKey, setSceneKey] = useState(0);
  const [shaken, setShaken] = useState(false);

  const baseDef = useMemo(() => BASE_COLORS.find((b) => b.id === baseColor) ?? BASE_COLORS[0], [baseColor]);
  const cpDef = useMemo(() => CENTERPIECES.find((c) => c.id === centerpiece) ?? CENTERPIECES[0], [centerpiece]);
  const tuning = useMemo<MaterialTuning>(() => ({ roughness: 0.14, metalness: 1, clearcoat: 0.6, iridescence: 0.2 }), []);
  const lighting = useMemo<LightingSettings>(() => defaultLighting(), []);
  const motion = useMemo<MotionSettings>(() => ({ ...DEFAULTS.motion }), []);
  const camera = { lens: 46, projection: 'perspective' as const, preset: 'front' as const, guide: guide as any };
  const base = useMemo(() => `snowglobe-${centerpiece}`, [centerpiece]);

  const apiRef = useRef<any>(null);
  const refsRef = useRef<SnowglobeRefs | null>(null);
  const animRef = useRef<number | null>(null);
  const lastTime = useRef<number>(0);

  const handleReady = useCallback((api: any) => {
    apiRef.current = api;
  }, []);

  /* ── Particle shake animation ─────────────────────────────── */
  const startParticleAnim = useCallback(() => {
    if (animRef.current !== null) return;
    const tick = (now: number) => {
      const dt = lastTime.current ? Math.min(0.06, (now - lastTime.current) / 1000) : 0;
      lastTime.current = now;
      const r = refsRef.current;
      if (r) r.updateParticles(dt);
      apiRef.current?.redraw();
      animRef.current = requestAnimationFrame(tick);
    };
    animRef.current = requestAnimationFrame(tick);
  }, []);

  const stopParticleAnim = useCallback(() => {
    if (animRef.current !== null) {
      cancelAnimationFrame(animRef.current);
      animRef.current = null;
    }
  }, []);

  const handleShake = useCallback(() => {
    const r = refsRef.current;
    if (r) r.shakeParticles();
    setShaken(true);
    setTimeout(() => setShaken(false), 600);
    toast('Globe shaken — confetti swirl!', 'success');
  }, []);

  // Rebuild the stage when content changes.
  const contentKey = useMemo(() => `${centerpiece}|${initials}|${baseText}|${baseColor}`, [
    centerpiece, initials, baseText, baseColor,
  ]);
  const prevKey = useRef(contentKey);
  useEffect(() => {
    if (prevKey.current !== contentKey) {
      prevKey.current = contentKey;
      setSceneKey((k) => k + 1);
    }
  }, [contentKey]);

  useEffect(() => {
    startParticleAnim();
    return () => stopParticleAnim();
  }, [startParticleAnim, stopParticleAnim]);

  /* ── Sharing ────────────────────────────────────────────────────── */
  const remixState: RemixState = {
    v: 1,
    t: 'capsule',
    text: baseText,
    preset: centerpiece,
    color: baseDef.color,
    params: { centerpiece, initials, baseText, baseColor },
  };

  const remixLink = useMemo(() => remixUrl(remixState), [remixState]);

  const onSurpriseMe = useCallback(() => {
    const random = CENTERPIECES[Math.floor(Math.random() * CENTERPIECES.length)];
    const randomBase = BASE_COLORS[Math.floor(Math.random() * BASE_COLORS.length)];
    setCenterpiece(random.id as 'peahen' | 'heart' | 'star' | 'crown' | 'initials' | 'cutout');
    setBaseColor(randomBase.id);
    setInitials(Math.random() > 0.5 ? 'NI' : 'PY');
    setBaseText(['NIHCAS 2027', 'SHAKE IT', 'PEAHEN LOVE', 'OS 9'][Math.floor(Math.random() * 4)]);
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
          downloadBlob(blob, `${base}_swirl.mp4`);
          toast('60fps Swirl MP4 downloaded.', 'success');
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

  return (
    <PageShell className="page--tool">
      <Container>
        <nav className="crumb" aria-label="Breadcrumb">
          <Link to="/tools">Tools</Link> <span aria-hidden="true">/</span> <span>3D Snowglobe &amp; Gachapon</span>
        </nav>

        <header className="subhero tool-hero">
          <div>
            <span className="eyebrow">TOOL 16 · 3D SNOWGLOBE &amp; GACHAPON</span>
            <h1 className="subhero__title">Pick a centerpiece. <span className="hl-yellow">Seal it in glass.</span></h1>
            <p className="subhero__copy">
              Choose a peahen, heart, star, crown, or your own 3D initials, add engraved base text, and seal it inside a
              glossy refractive glass sphere on a chunky pastel base. Click "SHAKE! ✨" to burst the holographic confetti.
              Export PNG, MP4, or .GLB.
            </p>
          </div>
          <Sticker tone="mint" rotate={-3} className="tool-hero__sticker">
            SHAKE IT
          </Sticker>
        </header>

        <div className="tool-playground">
          <OSWindow
            title="snowglobe.stage"
            titleMeta="WEBGL2 · REFRACTIVE GLASS"
            tone="mint"
            noPadding
            className="tool-stage"
          >
            <div className="stage-wrap">
              <SharedStage
                sceneKey={sceneKey}
                build={(ctx) => {
                  const result = buildSnowglobe({
                    art: { centerpiece, initials, baseText },
                    geometry: { baseColor: baseDef.color },
                  });
                  refsRef.current = result;
                  result.group.traverse((object) => {
                    if (object instanceof THREE.Mesh) {
                      ctx.add(object);
                    }
                  });
                  return result.group;
                }}
                materialId={baseColor}
                tuning={tuning}
                lighting={lighting}
                motion={motion}
                camera={camera}
                guide={guide as any}
                baseName={base}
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

          <OSWindow title="globe-controls.app" titleMeta="CENTERPIECE · BASE · SHAKE" tone="pink" className="tool-controls">
            <div className="panel-section">
              <h3 className="panel-section__title">
                <span>CENTERPIECE</span>
                <small>FLOATING IN THE SPHERE</small>
              </h3>
              <div className="chip-row" role="group" aria-label="Centerpiece presets">
                {CENTERPIECES.map((c) => {
                  const active = centerpiece === c.id;
                  return (
                    <button
                      key={c.id}
                      type="button"
                      className={cn('chip', active && 'is-active')}
                      aria-pressed={active}
                      onClick={() => setCenterpiece(c.id as 'peahen' | 'heart' | 'star' | 'crown' | 'initials' | 'cutout')}
                    >
                      {c.label}
                    </button>
                  );
                })}
              </div>
              {centerpiece === 'initials' && (
                <FieldShell label="INITIALS (1–2 chars)">
                  <input className="input input--mono" value={initials} onChange={(e) => setInitials(e.target.value.toUpperCase().slice(0, 2))} />
                </FieldShell>
              )}
              <p className="panel-note">{cpDef.copy}</p>
            </div>

            <div className="panel-section">
              <h3 className="panel-section__title">
                <span>BASE</span>
                <small>ENGRAVED TEXT &amp; COLOR</small>
              </h3>
              <FieldShell label="BASE TEXT">
                <input className="input input--mono" value={baseText} onChange={(e) => setBaseText(e.target.value)} />
              </FieldShell>
              <div className="chip-row" role="group" aria-label="Base colors">
                {BASE_COLORS.map((b) => {
                  const active = baseColor === b.id;
                  return (
                    <button
                      key={b.id}
                      type="button"
                      className={cn('chip', active && 'is-active')}
                      aria-pressed={active}
                      onClick={() => setBaseColor(b.id)}
                    >
                      {b.label}
                    </button>
                  );
                })}
              </div>
              <p className="panel-note">{baseDef.label}</p>
            </div>

            <div className="panel-section panel-section--actions">
              <button
                type="button"
                className={`btn btn--primary btn--block ${shaken ? 'is-shaken' : ''}`}
                onClick={handleShake}
              >
                <span aria-hidden="true">✨</span> SHAKE!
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
      </Container>
    </PageShell>
  );
}
