import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { PageShell, Container } from '../../components/chrome/PageShell';
import { OSWindow } from '../../components/ui/OSWindow';
import { Sticker } from '../../components/ui/Sticker';
import { RangeField, Segmented, Toggle, FieldShell } from '../../components/ui/Field';
import { SharedStage } from '../../engine/sharedStage';
import { buildQrSculpture, PRESETS } from '../../engine/qrBuilder';
import { ViralControls } from '../../components/share/ViralControls';
import { StageShareBar } from '../../components/chrome/StageShareBar';
import { usePageTitle } from '../../lib/hooks';
import { cn, downloadBlob } from '../../lib/utils';
import { decodeRemix, remixUrl, type RemixState } from '../../lib/shareRemix';
import { toast } from '../../store/useToast';
import type { LightingSettings, MotionSettings, MaterialTuning } from '../../lib/studioTypes';

/* ─────────────────────────────────────────────────────────────
   Tool 20 — 3D Scannable QR Sculpture
   ───────────────────────────────────────────────────────────── */

const DEFAULTS = {
  text: 'https://nihcas.example',
  handle: 'SCAN ME',
  preset: 'gold-obsidian' as const,
  blockSize: 0.09,
  slabDepth: 0.18,
  motion: { type: 'spin' as const, duration: 7, playing: true },
};

function defaultLighting(): LightingSettings {
  return { key: 1.9, fill: 0.5, rim: 2.0, temp: 'neutral', tone: 'agx' };
}

export function Qr3DPage() {
  type QrPreset = 'gold-obsidian' | 'chrome-violet' | 'ink-mint' | 'bubblegum-foil';
  usePageTitle('3D Scannable QR Sculpture');
  const [searchParams, setSearchParams] = useSearchParams();
  const remix = decodeRemix(searchParams.get('remix') ?? undefined);

  const [text, setText] = useState(remix?.text ?? DEFAULTS.text);
  const [handle, setHandle] = useState(String(remix?.params?.handle ?? DEFAULTS.handle));
  const [preset, setPreset] = useState((remix?.preset as QrPreset) ?? DEFAULTS.preset);
  const [blockSize, setBlockSize] = useState(remix?.params?.blockSize == null ? DEFAULTS.blockSize : Number(remix.params.blockSize));
  const [slabDepth, setSlabDepth] = useState(remix?.params?.slabDepth == null ? DEFAULTS.slabDepth : Number(remix.params.slabDepth));
  const [peahenBadge, setPeahenBadge] = useState(false);
  const [mode, setMode] = useState<'simple' | 'pro'>('simple');
  const [guide, setGuide] = useState<'1:1' | '9:16' | '16:9' | '4:5' | 'none'>('1:1');
  const [sceneKey, setSceneKey] = useState(0);

  const presetDef = useMemo(() => PRESETS.find((p) => p.id === preset) ?? PRESETS[0], [preset]);
  const tuning = useMemo<MaterialTuning>(() => ({ roughness: 0.14, metalness: 1, clearcoat: 0.6, iridescence: 0.2 }), []);  const lighting = useMemo<LightingSettings>(() => defaultLighting(), []);
  const motion = useMemo<MotionSettings>(() => ({ ...DEFAULTS.motion }), []);
  const camera = { lens: 46, projection: 'perspective' as const, preset: 'front' as const, guide: guide as any };
  const base = useMemo(() => `qr-${preset}`, [preset]);

  const apiRef = useRef<any>(null);

  const handleReady = useCallback((api: any) => {
    apiRef.current = api;
  }, []);

  const contentKey = useMemo(() => `${text}|${handle}|${preset}|${blockSize}|${slabDepth}`, [
    text, handle, preset, blockSize, slabDepth,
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
    t: 'qr',
    text,
    preset,
    color: presetDef.light,
    params: { handle, preset, blockSize, slabDepth },
  };

  const remixLink = useMemo(() => remixUrl(remixState), [remixState]);

  const onSurpriseMe = useCallback(() => {
    const random = PRESETS[Math.floor(Math.random() * PRESETS.length)];
    setPreset(random.id);
    setText(['https://nihcas.example', 'https://x.com/nihcas', 'github.com/nihcas', 'nihcas.link/peahen'][Math.floor(Math.random() * 4)]);
    setHandle(['SCAN ME', 'PEAHEN LINK', 'OPEN THIS', 'NIHCAS 2027'][Math.floor(Math.random() * 4)]);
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
          toast('60fps Spin MP4 downloaded.', 'success');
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
          <Link to="/tools">Tools</Link> <span aria-hidden="true">/</span> <span>3D Scannable QR Sculpture</span>
        </nav>

        <header className="subhero tool-hero">
          <div>
            <span className="eyebrow">TOOL 20 · 3D SCANNABLE QR SCULPTURE</span>
            <h1 className="subhero__title">Paste any URL. <span className="hl-yellow">Extrude it in 3D.</span></h1>
            <p className="subhero__copy">
              Paste a URL, X handle, GitHub, or portfolio and NIHCAS encodes a real QR matrix deterministically (nothing
              leaves your device). Every module becomes a crisp beveled 3D block on a high-contrast slab so phone cameras
              actually scan it. Material presets: Gold on Obsidian, Chrome on Violet, Ink on Mint, Bubblegum Foil.
              Export PNG, MP4, or .GLB.
            </p>
          </div>
          <Sticker tone="yellow" rotate={3} className="tool-hero__sticker">
            SCANNABLE
          </Sticker>
        </header>

        <div className="tool-playground">
          <OSWindow
            title="qr.stage"
            titleMeta="WEBGL2 · QR MATRIX EXTRUDED"
            tone="mint"
            noPadding
            className="tool-stage"
          >
            <div className="stage-wrap">
              <SharedStage
                sceneKey={sceneKey}
                build={(ctx) => {
                  const group = buildQrSculpture({
                    art: { text, handle },
                    geometry: { preset, blockSize, slabDepth },
                  });
                  group.traverse((object) => {
                    if (object instanceof THREE.Mesh) ctx.add(object);
                  });
                  return group;
                }}
                materialId={preset}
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

          <OSWindow title="qr-controls.app" titleMeta="URL · PRESET · DEPTH" tone="pink" className="tool-controls">
            <div className="panel-section">
              <h3 className="panel-section__title">
                <span>ENCODE</span>
                <span>URL / HANDLE</span>
              </h3>
              <FieldShell label="URL / HANDLE">
                <input className="input input--mono" value={text} onChange={(e) => setText(e.target.value)} />
              </FieldShell>
              <FieldShell label="BOTTOM HANDLE">
                <input className="input input--mono" value={handle} onChange={(e) => setHandle(e.target.value)} />
              </FieldShell>
            </div>

            <div className="panel-section">
              <h3 className="panel-section__title">
                <span>MATERIAL</span>
                <span>PRESET</span>
              </h3>
              <div className="chip-row" role="group" aria-label="QR material presets">
                {PRESETS.map((p: (typeof PRESETS)[number]) => {
                  const active = preset === p.id;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      className={cn('chip', active && 'is-active')}
                      aria-pressed={active}
                      onClick={() => setPreset(p.id)}
                    >
                      {p.label}
                    </button>
                  );
                })}
              </div>
              <p className="panel-note">{presetDef.copy}</p>
            </div>

            {mode === 'pro' && (
              <div className="panel-section">
                <h3 className="panel-section__title">
                  <span>FORM</span>
                  <span>BLOCK · SLAB</span>
                </h3>
                <RangeField
                  label="BLOCK SIZE"
                  value={blockSize}
                  min={0.04}
                  max={0.16}
                  step={0.01}
                  onChange={setBlockSize}
                  format={(v) => `${v}u`}
                  hint="Size of each extruded QR module."
                />
                <RangeField
                  label="SLAB DEPTH"
                  value={slabDepth}
                  min={0.05}
                  max={0.5}
                  step={0.05}
                  onChange={setSlabDepth}
                  format={(v) => `${v}u`}
                  hint="Thickness of the base slab."
                />
              </div>
            )}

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
      </Container>
    </PageShell>
  );
}
