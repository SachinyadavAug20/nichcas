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
import { buildCoin } from '../../engine/coinBuilder';
import { usePageTitle } from '../../lib/hooks';
import { cn, downloadBlob } from '../../lib/utils';
import { copyRemixLink, pushRemixLink, encodeRemix, decodeRemix, type RemixState } from '../../lib/shareRemix';
import { toast } from '../../store/useToast';
import type { LightingSettings, MotionSettings, MaterialTuning } from '../../lib/studioTypes';

/* ─────────────────────────────────────────────────────────────
   Tool 12 — 3D Spinning Coin & Medal
   ───────────────────────────────────────────────────────────── */

const METALS: Array<{
  id: string;
  label: string;
  color: string;
  tone: 'mint' | 'pink' | 'lilac' | 'yellow';
  copy: string;
}> = [
  {
    id: 'gold',
    label: '24K Gold',
    color: '#e8b04a',
    tone: 'yellow',
    copy: 'Warm gold medal. Reeded edge, curved rim, 360° turntable.',
  },
  {
    id: 'silver',
    label: 'Liquid Silver',
    color: '#eef1f7',
    tone: 'mint',
    copy: 'Cool silver with a mirror polish and sharp edge highlights.',
  },
  {
    id: 'copper',
    label: 'Rose Copper',
    color: '#b86a5a',
    tone: 'pink',
    copy: 'Warm rose copper. Bold, artisanal, hand-struck feel.',
  },
  {
    id: 'titanium',
    label: 'Holo Titanium',
    color: '#c8ccd8',
    tone: 'lilac',
    copy: 'Titanium with an iridescent oil-slick sheen.',
  },
];

const DEFAULTS = {
  symbol: '★',
  topText: 'CERTIFIED LEGEND',
  bottomText: '2027',
  metal: 'gold' as const,
  radius: 1.0,
  thickness: 0.22,
  reeds: 64,
};

function defaultLighting(): LightingSettings {
  return { key: 1.8, fill: 0.5, rim: 1.9, temp: 'neutral', tone: 'agx' };
}

export function Coin3DPage() {
  usePageTitle('3D Spinning Coin');
  const [searchParams, setSearchParams] = useSearchParams();
  const remix = decodeRemix(searchParams.get('remix') ?? undefined);

  const [symbol, setSymbol] = useState(String(remix?.text ?? DEFAULTS.symbol));
  const [topText, setTopText] = useState(String(remix?.params?.topText ?? DEFAULTS.topText));
  const [bottomText, setBottomText] = useState(String(remix?.params?.bottomText ?? DEFAULTS.bottomText));
  const [metalId, setMetalId] = useState(remix?.preset ?? DEFAULTS.metal);
  const [photo, setPhoto] = useState<string | null>(null);
  const [radius, setRadius] = useState(remix?.params?.radius == null ? DEFAULTS.radius : Number(remix.params.radius));
  const [thickness, setThickness] = useState(
    remix?.params?.thickness == null ? DEFAULTS.thickness : Number(remix.params.thickness),
  );
  const [reeds, setReeds] = useState(remix?.params?.reeds == null ? DEFAULTS.reeds : Number(remix.params.reeds));
  const [peahenBadge, setPeahenBadge] = useState(false);
  const [sceneKey, setSceneKey] = useState(0);

  const metal = useMemo(() => METALS.find((m) => m.id === metalId) ?? METALS[0], [metalId]);
  const tuning = useMemo<MaterialTuning>(
    () => ({ roughness: 0.14, metalness: 1, clearcoat: 0.6, iridescence: 0.2 }),
    [],
  );
  const lighting = useMemo<LightingSettings>(() => defaultLighting(), []);
  const motion = useMemo<MotionSettings>(() => ({ type: 'spin', duration: 5, playing: true }), []);
  const camera = { lens: 46, projection: 'perspective' as const, preset: 'hero' as const, guide: '1:1' as const };
  const base = useMemo(() => `coin-${metalId}`, [metalId]);

  const apiRef = useRef<any>(null);
  const photoInputRef = useRef<HTMLInputElement>(null);

  const contentKey = useMemo(
    () => `${symbol}|${topText}|${bottomText}|${metalId}|${String(photo)}|${radius}|${thickness}|${reeds}`,
    [symbol, topText, bottomText, metalId, photo, radius, thickness, reeds],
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
    return buildCoin({
      art: { photo, symbol, topText, bottomText },
      geometry: { radius, thickness, reeds },
      metalColor: metal.color,
    });
  }, [photo, symbol, topText, bottomText, radius, thickness, reeds, metal.color]);

  const handleImportPhoto = useCallback((file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      setPhoto(reader.result as string);
      setSceneKey((k) => k + 1);
    };
    reader.readAsDataURL(file);
  }, []);

  /* ── Sharing ────────────────────────────────────────────────────── */
  const remixState: RemixState = {
    v: 1,
    t: 'coin',
    text: symbol,
    preset: metalId,
    color: metal.color,
    params: { topText, bottomText, radius, thickness, reeds },
  };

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
          toast('60fps Seamless Spin MP4 downloaded.', 'success');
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

  return (
    <PageShell className="page--tool">
      <Container>
        <nav className="crumb" aria-label="Breadcrumb">
          <Link to="/tools">Tools</Link> <span aria-hidden="true">/</span> <span>3D Spinning Coin</span>
        </nav>

        <header className="subhero tool-hero">
          <div>
            <span className="eyebrow">TOOL 12 · 3D SPINNING COIN</span>
            <h1 className="subhero__title">Drop an emblem. <span className="hl-yellow">Mint a medal.</span></h1>
            <p className="subhero__copy">
              Pick a symbol or photo, add curved top and bottom rim text (“CERTIFIED LEGEND”, “2027”), choose a metallic
              finish, and watch it spin 360° on a reeded edge. Export PNG, MP4, or .GLB — all local.
            </p>
          </div>
          <Sticker tone="yellow" rotate={3} className="tool-hero__sticker">
            MINT COIN
          </Sticker>
        </header>

        <div className="tool-playground">
          <OSWindow
            title="coin.stage"
            titleMeta="WEBGL2 · REED EDGE · TURNTABLE"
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
                guide="1:1"
                baseName={base}
                onReady={handleReady}
              />
            </div>
          </OSWindow>

          <OSWindow title="mint-controls.app" titleMeta="EMBLEM · RIM · METAL" tone="pink" className="tool-controls">
            <div className="panel-section">
              <h3 className="panel-section__title">
                <span>EMBLEM</span>
                <small>PHOTO OR SYMBOL</small>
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
                    if (file) void handleImportPhoto(file);
                    event.target.value = '';
                  }}
                />
                <p className="field__hint">PNG / JPG / WebP · stays on your device · nothing is uploaded</p>
              </div>
              <FieldShell label="SYMBOL / EMOJI">
                <input className="input input--mono" value={symbol} onChange={(e) => setSymbol(e.target.value)} />
              </FieldShell>
            </div>

            <div className="panel-section">
              <h3 className="panel-section__title">
                <span>RIM TEXT</span>
                <small>CURVED TOP &amp; BOTTOM</small>
              </h3>
              <FieldShell label="TOP RIM">
                <input className="input input--mono" value={topText} onChange={(e) => setTopText(e.target.value)} />
              </FieldShell>
              <FieldShell label="BOTTOM RIM">
                <input className="input input--mono" value={bottomText} onChange={(e) => setBottomText(e.target.value)} />
              </FieldShell>
            </div>

            <div className="panel-section">
              <h3 className="panel-section__title">
                <span>METAL</span>
                <small>PBR FINISH</small>
              </h3>
              <Segmented
                options={METALS.map((m) => ({ value: m.id, label: m.label }))}
                value={metalId}
                onChange={setMetalId}
                ariaLabel="Metal finish"
              />
              <p className="panel-note">{metal.copy}</p>
            </div>

            <div className="panel-section">
              <h3 className="panel-section__title">
                <span>FORM</span>
                <small>RADIUS · THICKNESS · REEDS</small>
              </h3>
              <RangeField
                label="RADIUS"
                value={radius}
                min={0.6}
                max={1.6}
                step={0.1}
                onChange={setRadius}
                format={(v) => `${v}u`}
              />
              <RangeField
                label="THICKNESS"
                value={thickness}
                min={0.08}
                max={0.5}
                step={0.02}
                onChange={setThickness}
                format={(v) => `${v}u`}
              />
              <RangeField
                label="REEDS"
                value={reeds}
                min={24}
                max={120}
                step={4}
                onChange={setReeds}
                format={(v) => `${v}`}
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
      </Container>
    </PageShell>
  );
}
