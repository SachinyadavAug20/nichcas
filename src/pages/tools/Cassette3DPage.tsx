import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { PageShell, Container } from '../../components/chrome/PageShell';
import { OSWindow } from '../../components/ui/OSWindow';
import { Sticker } from '../../components/ui/Sticker';
import { RangeField, Segmented, Toggle, FieldShell } from '../../components/ui/Field';
import { SharedStage } from '../../engine/sharedStage';
import { buildCassetteWithRefs } from '../../engine/cassetteBuilder';
import { ViralControls } from '../../components/share/ViralControls';
import { usePageTitle } from '../../lib/hooks';
import { cn, downloadBlob } from '../../lib/utils';
import { decodeRemix, remixUrl, type RemixState } from '../../lib/shareRemix';
import { StageShareBar } from '../../components/chrome/StageShareBar';
import { toast } from '../../store/useToast';
import type { LightingSettings, MotionSettings, MaterialTuning } from '../../lib/studioTypes';

/* ─────────────────────────────────────────────────────────────
   Tool 15 — 3D Cassette & Mixtape
   ───────────────────────────────────────────────────────────── */

const SHELLS: Array<{
  id: string;
  label: string;
  color: string;
  tone: 'mint' | 'pink' | 'lilac' | 'yellow' | 'ink';
  copy: string;
}> = [
  {
    id: 'clear-frost',
    label: 'Clear Frost',
    color: '#e8f5ff',
    tone: 'mint',
    copy: 'Frosted acrylic shell — watch the spools spin inside.',
  },
  {
    id: 'mint',
    label: 'Mint Translucent',
    color: '#c3ffdb',
    tone: 'mint',
    copy: 'Pastel mint translucent plastic with a glossy rim.',
  },
  {
    id: 'hot-pink',
    label: 'Hot Pink',
    color: '#ff7ec7',
    tone: 'pink',
    copy: 'Loud hot pink cassette. Mall energy, 1987.',
  },
  {
    id: 'smoked',
    label: 'Smoked Obsidian',
    color: '#2a1f33',
    tone: 'ink',
    copy: 'Dark smoked plastic with a deep violet rim.',
  },
  {
    id: 'chrome',
    label: 'Chrome Metal',
    color: '#eef1f7',
    tone: 'yellow',
    copy: 'Polished chrome shell. Studio-grade metallic reflect.',
  },
];

const DEFAULTS = {
  title: 'SUMMER MIX 2027',
  side: 'A' as const,
  sideLabel: 'FOR THE OPEN ROAD',
  tracks: ['Midnight Drive', 'Neon Nights', 'Cassette Dreams', 'Rewind & Repeat'],
  shell: 'clear-frost' as const,
  motion: { type: 'none' as const, duration: 6, playing: true },
};

function defaultLighting(): LightingSettings {
  return { key: 1.7, fill: 0.7, rim: 1.6, temp: 'neutral', tone: 'agx' };
}

export function Cassette3DPage() {
  usePageTitle('3D Cassette & Mixtape');
  const [searchParams, setSearchParams] = useSearchParams();
  const remix = decodeRemix(searchParams.get('remix') ?? undefined);

  const [title, setTitle] = useState(remix?.text ?? DEFAULTS.title);
  const [side, setSide] = useState<'A' | 'B'>(
    (remix?.params?.side as 'A' | 'B') ?? DEFAULTS.side,
  );
  const [sideLabel, setSideLabel] = useState(String(remix?.params?.sideLabel ?? DEFAULTS.sideLabel));
  const [shell, setShell] = useState(remix?.preset ?? DEFAULTS.shell);
  const [tracks, setTracks] = useState(
    remix?.params?.tracks ? String(remix.params.tracks).split('|') : [...DEFAULTS.tracks],
  );
  const [peahenBadge, setPeahenBadge] = useState(false);
  const [mode, setMode] = useState<'simple' | 'pro'>('simple');
  const [guide, setGuide] = useState<'1:1' | '9:16' | '16:9' | '4:5' | 'none'>('1:1');
  const [sceneKey, setSceneKey] = useState(0);

  const shellDef = useMemo(() => SHELLS.find((s) => s.id === shell) ?? SHELLS[0], [shell]);
  const tuning = useMemo<MaterialTuning>(() => ({ roughness: 0.14, metalness: 1, clearcoat: 0.6, iridescence: 0.2 }), []);
  const lighting = useMemo<LightingSettings>(() => defaultLighting(), []);
  const motion = useMemo<MotionSettings>(() => ({ ...DEFAULTS.motion }), []);
  const camera = { lens: 46, projection: 'perspective' as const, preset: 'front' as const, guide: guide as any };
  const base = useMemo(() => `cassette-${shell}`, [shell]);

  const apiRef = useRef<any>(null);
  const spoolsRef = useRef<{ left: THREE.Group; right: THREE.Group; tape: THREE.Group } | null>(null);
  const animRef = useRef<number | null>(null);
  const spoolAngle = useRef(0);

  const handleReady = useCallback((api: any) => {
    apiRef.current = api;
  }, []);

  /* ── Spool animation (spins inside the shell) ──────────────── */
  const startSpoolAnim = useCallback(() => {
    if (animRef.current !== null) return;
    const tick = () => {
      spoolAngle.current = (spoolAngle.current + 0.05) % (Math.PI * 2);
      const s = spoolsRef.current;
      if (s) {
        s.left.rotation.z = spoolAngle.current;
        s.right.rotation.z = -spoolAngle.current;
      }
      apiRef.current?.redraw();
      animRef.current = requestAnimationFrame(tick);
    };
    animRef.current = requestAnimationFrame(tick);
  }, []);

  const stopSpoolAnim = useCallback(() => {
    if (animRef.current !== null) {
      cancelAnimationFrame(animRef.current);
      animRef.current = null;
    }
  }, []);

  // Rebuild the stage when content changes.
  const contentKey = useMemo(() => `${title}|${side}|${sideLabel}|${tracks.join('|')}|${shell}`, [
    title, side, sideLabel, tracks, shell,
  ]);
  const prevKey = useRef(contentKey);
  useEffect(() => {
    if (prevKey.current !== contentKey) {
      prevKey.current = contentKey;
      setSceneKey((k) => k + 1);
    }
  }, [contentKey]);

  // Start/stop spool animation when the stage mounts/unmounts.
  useEffect(() => {
    startSpoolAnim();
    return () => stopSpoolAnim();
  }, [startSpoolAnim, stopSpoolAnim]);

  /* ── Sharing ────────────────────────────────────────────────────── */
  const remixState: RemixState = {
    v: 1,
    t: 'cassette',
    text: title,
    preset: shell,
    color: shellDef.color,
    params: { side, sideLabel, tracks: tracks.join('|') },
  };

  const remixLink = useMemo(() => remixUrl(remixState), [remixState]);

  const onSurpriseMe = useCallback(() => {
    const random = SHELLS[Math.floor(Math.random() * SHELLS.length)];
    const randomTitle = ['SUMMER MIX 2027', 'NIGHT DRIVE', 'PEAHEN JAMS', 'LO-FI BEATS', 'OS 9 MIX'][
      Math.floor(Math.random() * 5)
    ];
    setShell(random.id);
    setTitle(randomTitle);
    setSide(Math.random() > 0.5 ? 'A' : 'B');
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
          <Link to="/tools">Tools</Link> <span aria-hidden="true">/</span> <span>3D Cassette &amp; Mixtape</span>
        </nav>

        <header className="subhero tool-hero">
          <div>
            <span className="eyebrow">TOOL 15 · 3D CASSETTE & MIXTAPE</span>
            <h1 className="subhero__title">Type a mixtape. <span className="hl-yellow">Spin it in 3D.</span></h1>
            <p className="subhero__copy">
              Pick a translucent shell, write the title, side, and up to four tracks, and render a detailed retro cassette
              with dual spinning spools and dark magnetic ribbon inside a clear acrylic case. Export PNG, MP4, or .GLB.
            </p>
          </div>
          <Sticker tone="pink" rotate={3} className="tool-hero__sticker">
            MIXTAPE
          </Sticker>
        </header>

        <div className="tool-playground">
          <OSWindow
            title="cassette.stage"
            titleMeta="WEBGL2 · SPINNING SPOOLS"
            tone="mint"
            noPadding
            className="tool-stage"
          >
            <div className="stage-wrap">
              <SharedStage
                sceneKey={sceneKey}
                build={(ctx) => {
                  const { group, leftSpool, rightSpool, tapeGroup } = buildCassetteWithRefs({
                    art: { title, side, sideLabel, tracks },
                    geometry: { shell },
                  });
                  spoolsRef.current = { left: leftSpool, right: rightSpool, tape: tapeGroup };
                  group.traverse((object) => {
                    if (object instanceof THREE.Mesh) {
                      ctx.add(object);
                    }
                  });
                  return group;
                }}
                materialId={shellDef.id}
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

          <OSWindow title="tape-controls.app" titleMeta="SHELL · LABEL · TRACKS" tone="pink" className="tool-controls">
            <div className="panel-section">
              <h3 className="panel-section__title">
                <span>MIXTAPE</span>
                <small>TITLE · SIDE · SHELL</small>
              </h3>
              <FieldShell label="TITLE">
                <input className="input input--mono" value={title} onChange={(e) => setTitle(e.target.value)} />
              </FieldShell>
              <Segmented
                options={[
                  { value: 'A', label: 'SIDE A' },
                  { value: 'B', label: 'SIDE B' },
                ]}
                value={side}
                onChange={setSide}
                ariaLabel="Cassette side"
              />
              <div className="chip-row" role="group" aria-label="Shell presets">
                {SHELLS.map((s) => {
                  const active = shell === s.id;
                  return (
                    <button
                      key={s.id}
                      type="button"
                      className={cn('chip', active && 'is-active')}
                      aria-pressed={active}
                      onClick={() => setShell(s.id)}
                    >
                      {s.label}
                    </button>
                  );
                })}
              </div>
              <p className="panel-note">{shellDef.copy}</p>
            </div>

            <div className="panel-section">
              <h3 className="panel-section__title">
                <span>SIDE LABEL</span>
                <small>PRINTED J-CARD</small>
              </h3>
              <FieldShell label="SIDE COPY">
                <input className="input" value={sideLabel} onChange={(e) => setSideLabel(e.target.value)} />
              </FieldShell>
              <div className="panel-section__track-list">
                <span className="mono">TRACKS</span>
                {tracks.map((track, i) => (
                  <FieldShell key={i} label={`TRACK ${i + 1}`}>
                    <input className="input input--mono" value={track} onChange={(e) => {
                      const next = [...tracks];
                      next[i] = e.target.value;
                      setTracks(next);
                    }} />
                  </FieldShell>
                ))}
              </div>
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
      </Container>
    </PageShell>
  );
}
