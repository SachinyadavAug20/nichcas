import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { PageShell, Container } from '../../components/chrome/PageShell';
import { OSWindow } from '../../components/ui/OSWindow';
import { Sticker } from '../../components/ui/Sticker';
import { RangeField, Segmented, Toggle, FieldShell } from '../../components/ui/Field';
import { SharedStage } from '../../engine/sharedStage';
import { buildCan, FINISHES } from '../../engine/canBuilder';
import { ViralControls } from '../../components/share/ViralControls';
import { usePageTitle } from '../../lib/hooks';
import { cn, downloadBlob } from '../../lib/utils';
import { decodeRemix, remixUrl, type RemixState } from '../../lib/shareRemix';
import { StageShareBar } from '../../components/chrome/StageShareBar';
import { toast } from '../../store/useToast';
import { GlobalDropOverlay } from '../../components/chrome/GlobalDropOverlay';
import type { LightingSettings, MotionSettings, MaterialTuning } from '../../lib/studioTypes';

/* ─────────────────────────────────────────────────────────────
   Tool 19 — 3D Soda & Energy Can
   ───────────────────────────────────────────────────────────── */

const DEFAULTS = {
  brand: 'NIHCAS FIZZ',
  flavor: 'MINT LIME',
  tagline: '100% INDIE',
  finish: 'matte-mint' as const,
  motion: { type: 'spin' as const, duration: 7, playing: true },
};

function defaultLighting(): LightingSettings {
  return { key: 1.9, fill: 0.5, rim: 2.0, temp: 'cool', tone: 'agx' };
}

export function Can3DPage() {
  type CanFinish = 'matte-mint' | 'chrome-silver' | 'acid-yellow' | 'bubblegum-metallic' | 'obsidian';
  usePageTitle('3D Soda & Energy Can');
  const [searchParams, setSearchParams] = useSearchParams();
  const remix = decodeRemix(searchParams.get('remix') ?? undefined);

  const [brand, setBrand] = useState(remix?.text ?? DEFAULTS.brand);
  const [flavor, setFlavor] = useState(String(remix?.params?.flavor ?? DEFAULTS.flavor));
  const [tagline, setTagline] = useState(String(remix?.params?.tagline ?? DEFAULTS.tagline));
  const [finish, setFinish] = useState((remix?.preset as CanFinish) ?? DEFAULTS.finish);
  const [icon, setIcon] = useState<string | null>(null);
  const [peahenBadge, setPeahenBadge] = useState(false);
  const [mode, setMode] = useState<'simple' | 'pro'>('simple');
  const [guide, setGuide] = useState<'1:1' | '9:16' | '16:9' | '4:5' | 'none'>('1:1');
  const [sceneKey, setSceneKey] = useState(0);

  const finishDef = useMemo(() => FINISHES.find((f) => f.id === finish) ?? FINISHES[0], [finish]);
  const tuning = useMemo<MaterialTuning>(() => ({ roughness: 0.14, metalness: 1, clearcoat: 0.6, iridescence: 0.2 }), []);
  const lighting = useMemo<LightingSettings>(() => defaultLighting(), []);
  const motion = useMemo<MotionSettings>(() => ({ ...DEFAULTS.motion }), []);
  const camera = { lens: 46, projection: 'perspective' as const, preset: 'hero' as const, guide: guide as any };
  const base = useMemo(() => `can-${finish}`, [finish]);

  const apiRef = useRef<any>(null);

  const handleReady = useCallback((api: any) => {
    apiRef.current = api;
  }, []);

  const contentKey = useMemo(() => `${brand}|${flavor}|${tagline}|${finish}|${String(icon)}`, [
    brand, flavor, tagline, finish, icon,
  ]);
  const prevKey = useRef(contentKey);
  useEffect(() => {
    if (prevKey.current !== contentKey) {
      prevKey.current = contentKey;
      setSceneKey((k) => k + 1);
    }
  }, [contentKey]);

  /* ── Sharing ────────────────────────────────────────────────────── */
  const remixState: RemixState = {
    v: 1,
    t: 'can',
    text: brand,
    preset: finish,
    color: finishDef.color,
    params: { flavor, tagline, finish, ...(icon ? { icon } : {}) },
  };

  const remixLink = useMemo(() => remixUrl(remixState), [remixState]);

  const onSurpriseMe = useCallback(() => {
    const random = FINISHES[Math.floor(Math.random() * FINISHES.length)];
    setFinish(random.id);
    setBrand(['NIHCAS FIZZ', 'PEAHEN POP', 'OS 9 COLA', 'ACID ZAP'][Math.floor(Math.random() * 4)]);
    setFlavor(['MINT LIME', 'TROPICAL PUNCH', 'BLUE RASPBERRY', 'CLASSIC'][Math.floor(Math.random() * 4)]);
    setTagline(['100% INDIE', 'NO CLOUD', 'CRISP & COLD', 'PURE VIBES'][Math.floor(Math.random() * 4)]);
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
          downloadBlob(blob, `${base}_spin.mp4`);
          toast('60fps 360° Ad Spin MP4 downloaded.', 'success');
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

  const handleImportIcon = useCallback(() => {
    const input = document.getElementById('can-icon-input');
    if (input) (input as HTMLInputElement).click();
  }, []);

  const handleDropIcon = useCallback((file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      setIcon(reader.result as string);
      setSceneKey((k) => k + 1);
    };
    reader.readAsDataURL(file);
  }, []);

  return (
    <PageShell className="page--tool">
      <Container>
        <nav className="crumb" aria-label="Breadcrumb">
          <Link to="/tools">Tools</Link> <span aria-hidden="true">/</span> <span>3D Soda &amp; Energy Can</span>
        </nav>

        <header className="subhero tool-hero">
          <div>
            <span className="eyebrow">TOOL 19 · 3D SODA &amp; ENERGY CAN</span>
            <h1 className="subhero__title">Type the brand. <span className="hl-yellow">Wrap it on a can.</span></h1>
            <p className="subhero__copy">
              Type a brand name, flavor, and tagline, add an optional icon, and pick an aluminum finish (Matte Mint,
              Chrome Silver, Acid Yellow, Bubblegum Metallic, Obsidian). A photorealistic beveled 3D can with a metallic
              lid, pull-tab, and condensation droplets. Export PNG, MP4, or .GLB.
            </p>
          </div>
          <Sticker tone="yellow" rotate={3} className="tool-hero__sticker">
            SODA CAN
          </Sticker>
        </header>

        <div className="tool-playground">
          <OSWindow
            title="can.stage"
            titleMeta="WEBGL2 · ALUMINUM BEVERAGE CAN"
            tone="mint"
            noPadding
            className="tool-stage"
          >
            <div className="stage-wrap">
              <SharedStage
                sceneKey={sceneKey}
                build={(ctx) => {
                  const group = buildCan({
                    art: { brand, flavor, tagline, icon },
                    geometry: { finish },
                  });
                  group.traverse((object) => {
                    if (object instanceof THREE.Mesh) ctx.add(object);
                  });
                  return group;
                }}
                materialId={finish}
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

          <OSWindow title="can-controls.app" titleMeta="BRAND · FLAVOR · FINISH" tone="pink" className="tool-controls">
            <div className="panel-section">
              <h3 className="panel-section__title">
                <span>LABEL</span>
                <small>BRAND · FLAVOR · TAGLINE</small>
              </h3>
              <FieldShell label="BRAND NAME">
                <input className="input input--mono" value={brand} onChange={(e) => setBrand(e.target.value)} />
              </FieldShell>
              <FieldShell label="FLAVOR">
                <input className="input input--mono" value={flavor} onChange={(e) => setFlavor(e.target.value)} />
              </FieldShell>
              <FieldShell label="TAGLINE">
                <input className="input input--mono" value={tagline} onChange={(e) => setTagline(e.target.value)} />
              </FieldShell>
              <button
                type="button"
                className="btn btn--ghost"
                onClick={handleImportIcon}
              >
                <ArrowRight size={13} aria-hidden="true" /> ADD ICON / PHOTO
              </button>
              <input
                id="can-icon-input"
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
                    setIcon(reader.result as string);
                    setSceneKey((k) => k + 1);
                  };
                  reader.readAsDataURL(file);
                }}
              />
            </div>

            <div className="panel-section">
              <h3 className="panel-section__title">
                <span>FINISH</span>
                <small>ALUMINUM MATERIAL</small>
              </h3>
              <div className="chip-row" role="group" aria-label="Can finishes">
                {FINISHES.map((f: (typeof FINISHES)[number]) => {
                  const active = finish === f.id;
                  return (
                    <button
                      key={f.id}
                      type="button"
                      className={cn('chip', active && 'is-active')}
                      aria-pressed={active}
                      onClick={() => setFinish(f.id)}
                    >
                      {f.label}
                    </button>
                  );
                })}
              </div>
              <p className="panel-note">{finishDef.label}</p>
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
        <GlobalDropOverlay onDrop={handleDropIcon} />
      </Container>
    </PageShell>
  );
}
