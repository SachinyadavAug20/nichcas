import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import * as THREE from 'three';
import { SVGLoader } from 'three/addons/loaders/SVGLoader.js';
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { ArrowRight, Copy, Download, Film, Type, Zap } from 'lucide-react';
import { PageShell, Container } from '../../components/chrome/PageShell';
import { OSWindow } from '../../components/ui/OSWindow';
import { Pill } from '../../components/ui/Pill';
import { Sticker } from '../../components/ui/Sticker';
import { RangeField, Segmented, Toggle, FieldShell } from '../../components/ui/Field';
import { SharedStage, STAGE_MATERIALS } from '../../engine/sharedStage';
import { usePageTitle } from '../../lib/hooks';
import { cn, downloadBlob } from '../../lib/utils';
import { textToSvg } from '../../lib/textToSvg';
import { copyRemixLink, pushRemixLink, encodeRemix, decodeRemix, type RemixState } from '../../lib/shareRemix';
import { toast } from '../../store/useToast';
import type { LightingSettings, MotionSettings, MaterialTuning } from '../../lib/studioTypes';

/* ─────────────────────────────────────────────────────────────
   Tool 09 — 3D Balloon & Chrome Text
   ───────────────────────────────────────────────────────────── */

const VIBES: Array<{
  id: string;
  label: string;
  preset: string;
  tone: 'mint' | 'pink' | 'lilac' | 'yellow';
  copy: string;
}> = [
  {
    id: 'bubblegum-chrome',
    label: 'Mylar Balloon',
    preset: 'bubblegum-chrome',
    tone: 'pink',
    copy: 'Wet pink mirror, soft candy flip — the classic balloon look.',
  },
  {
    id: 'molten-gold',
    label: 'Molten Gold',
    preset: 'brushed-gold',
    tone: 'yellow',
    copy: 'Warm 18k liquid metal. Expensive, sunny, unmissable.',
  },
  {
    id: 'gummy-jelly',
    label: 'Gummy Jelly',
    preset: 'gummy-berry',
    tone: 'pink',
    copy: 'Translucent squishy candy. Big bevel, big puff.',
  },
  {
    id: 'plush-clay',
    label: 'Plush Clay',
    preset: 'matte-clay',
    tone: 'mint',
    copy: 'Soft terracotta clay. Zero shine, all shape.',
  },
  {
    id: 'ice-block',
    label: 'Ice Block',
    preset: 'optical-glass',
    tone: 'mint',
    copy: 'Water-clear glass with real refraction. Cold and crisp.',
  },
  {
    id: 'acid-slime',
    label: 'Acid Slime',
    preset: 'acid-slime',
    tone: 'lilac',
    copy: 'Radioactive lime gel with a wet top coat.',
  },
];

const DEFAULTS = {
  text: 'NIHCAS',
  materialId: 'bubblegum-chrome' as const,
  puff: 6,
  bevel: 10,
  depth: 50,
  curve: 0,
  spacing: 2,
  motion: { type: 'spin' as const, duration: 6, playing: true },
};

function defaultLighting(): LightingSettings {
  return { key: 1.6, fill: 0.9, rim: 1.3, temp: 'neutral', tone: 'agx' };
}

function buildTextMesh(svg: string, geometry: { depth: number; bevel: number; puff: number; curveSegments: number }): THREE.Group {
  const root = new THREE.Group();
  const loader = new SVGLoader();
  const data = loader.parse(svg);

  const { depth, bevel, puff, curveSegments } = geometry;
  const effectiveBevel = Math.max(0, bevel);

  data.paths.forEach((path) => {
    try {
      const shapes = path.toShapes();
      shapes.forEach((shape) => {
        const geo = new THREE.ExtrudeGeometry(shape, {
          depth,
          steps: 1,
          curveSegments: Math.max(3, Math.min(48, curveSegments)),
          bevelEnabled: effectiveBevel > 0.2,
          bevelThickness: effectiveBevel,
          bevelSize: effectiveBevel,
          bevelOffset: 0,
          bevelSegments: effectiveBevel > 8 ? 4 : 3,
        });
        if (!geo.attributes.position || geo.attributes.position.count === 0) return;

        // Inflate along normals for a puffed balloon look.
        if (puff > 0.01) {
          geo.computeVertexNormals();
          const position = geo.attributes.position as THREE.BufferAttribute;
          const normal = geo.attributes.normal as THREE.BufferAttribute;
          for (let i = 0; i < position.count; i += 1) {
            position.setXYZ(
              i,
              position.getX(i) + normal.getX(i) * puff,
              position.getY(i) + normal.getY(i) * puff,
              position.getZ(i) + normal.getZ(i) * puff,
            );
          }
          position.needsUpdate = true;
        }

        geo.rotateX(Math.PI);
        let creased: THREE.BufferGeometry;
        try {
          creased = toCreasedNormals(geo, Math.PI / 3);
          if (creased !== geo) geo.dispose();
        } catch {
          creased = geo;
          creased.computeVertexNormals();
        }
        creased.computeBoundingBox();
        creased.computeBoundingSphere();

        const mesh = new THREE.Mesh(creased, new THREE.MeshPhysicalMaterial({ color: '#000' }));
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        root.add(mesh);
      });
    } catch {
      // ignore malformed path
    }
  });

  // Centre the group on the text bounding box.
  const box = new THREE.Box3().setFromObject(root);
  if (!box.isEmpty()) {
    const center = box.getCenter(new THREE.Vector3());
    root.position.set(-center.x, -center.y, 0);
  }

  return root;
}

export function Text3DPage() {
  usePageTitle('3D Balloon Text');
  const [searchParams, setSearchParams] = useSearchParams();

  const remix = decodeRemix(searchParams.get('remix') ?? undefined);

  const [text, setText] = useState(remix?.text ?? DEFAULTS.text);
  const [vibe, setVibe] = useState(remix?.preset ?? DEFAULTS.materialId);
  const [puff, setPuff] = useState(remix?.params?.puff == null ? DEFAULTS.puff : Number(remix.params.puff));
  const [bevel, setBevel] = useState(remix?.params?.bevel == null ? DEFAULTS.bevel : Number(remix.params.bevel));
  const [depth, setDepth] = useState(remix?.params?.depth == null ? DEFAULTS.depth : Number(remix.params.depth));
  const [curve, setCurve] = useState(remix?.params?.curve == null ? DEFAULTS.curve : Number(remix.params.curve));
  const [spacing, setSpacing] = useState(remix?.params?.spacing == null ? DEFAULTS.spacing : Number(remix.params.spacing));
  const [peahenBadge, setPeahenBadge] = useState(false);
  const [guide, setGuide] = useState<'1:1' | '9:16' | '16:9' | '4:5' | 'none'>('1:1');
  const [sceneKey, setSceneKey] = useState(0);

  const material = useMemo(() => STAGE_MATERIALS.find((m) => m.id === vibe) ?? STAGE_MATERIALS[0], [vibe]);
  const vibeDef = useMemo(() => VIBES.find((item) => item.id === vibe) ?? VIBES[0], [vibe]);

  // Rebuild the stage when geometry-relevant state changes.
  const geometryKey = useMemo(() => `${text}|${vibe}|${puff}|${bevel}|${depth}|${curve}|${spacing}`, [
    text,
    vibe,
    puff,
    bevel,
    depth,
    curve,
    spacing,
  ]);
  const prevGeometryKey = useRef(geometryKey);
  useEffect(() => {
    if (prevGeometryKey.current !== geometryKey) {
      prevGeometryKey.current = geometryKey;
      setSceneKey((k) => k + 1);
    }
  }, [geometryKey]);

  const svg = useMemo(() => textToSvg(text, { cell: 10, pad: 24, lineHeight: 10, letterSpacing: spacing }), [text, spacing]);

  const tuning = useMemo<MaterialTuning>(
    () => ({ roughness: 0.14, metalness: 1, clearcoat: 0.6, iridescence: 0.2 }),
    [],
  );

  const lighting = useMemo<LightingSettings>(() => defaultLighting(), []);
  const motion = useMemo<MotionSettings>(() => ({ ...DEFAULTS.motion }), []);

  const camera = useMemo(() => {
    const guideMap: Record<string, { projection: 'perspective' | 'ortho'; preset: 'hero' | 'front' | 'top' | 'iso'; lens: number }> = {
      '1:1': { projection: 'perspective', preset: 'hero', lens: 42 },
      '9:16': { projection: 'perspective', preset: 'front', lens: 50 },
      '16:9': { projection: 'perspective', preset: 'hero', lens: 42 },
      '4:5': { projection: 'perspective', preset: 'hero', lens: 42 },
      none: { projection: 'perspective', preset: 'hero', lens: 42 },
    };
    const g = guideMap[guide] ?? guideMap['1:1'];
    return { lens: g.lens, projection: g.projection, preset: g.preset, guide: guide as any };
  }, [guide]);

  const base = useMemo(() => `${text.replace(/[^a-z0-9_-]+/gi, '_') || 'nihcas'}`.toLowerCase(), [text]);

  const apiRef = useRef<any>(null);

  const handleReady = useCallback((api: any) => {
    apiRef.current = api;
  }, []);

  const build = useCallback(() => {
    return buildTextMesh(svg, { depth, bevel, puff, curveSegments: 12 });
  }, [svg, depth, bevel, puff]);

  /* ── Sharing ────────────────────────────────────────────────────── */

  const remixState = useMemo<RemixState>(
    () => ({
      v: 1,
      t: 'text',
      text,
      preset: vibe,
      color: material.swatch[1],
      params: { puff, bevel, depth, curve, spacing },
    }),
    [text, vibe, material, puff, bevel, depth, curve, spacing],
  );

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
          downloadBlob(blob, `${base}_loop.mp4`);
          toast('60fps MP4 downloaded.', 'success');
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
          <Link to="/tools">Tools</Link> <span aria-hidden="true">/</span> <span>3D Balloon Text</span>
        </nav>

        <header className="subhero tool-hero">
          <div>
            <span className="eyebrow">TOOL 09 · 3D BALLOON TEXT</span>
            <h1 className="subhero__title">Type a word. <span className="hl-yellow">Pop it into 3D.</span></h1>
            <p className="subhero__copy">
              Any word, name, or quote becomes real-time extruded 3D typography. Pick a vibe, puff the bevel, and export
              a 4K PNG, 60fps MP4 loop, or .GLB — all on your GPU, nothing uploaded.
            </p>
          </div>
          <Sticker tone="mint" rotate={-3} className="tool-hero__sticker">
            NO SVG NEEDED
          </Sticker>
        </header>

        <div className="tool-playground">
          {/* ── Stage ── */}
          <OSWindow
            title="text-stage.app"
            titleMeta="WEBGL2 · 3D TYPE"
            tone="mint"
            noPadding
            className="tool-stage"
          >
            <div className="stage-wrap">
              <SharedStage
                sceneKey={sceneKey}
                build={(ctx) => {
                  const root = buildTextMesh(svg, { depth, bevel, puff, curveSegments: 12 });
                  root.traverse((object) => {
                    if (object instanceof THREE.Mesh) {
                      object.material = ctx.material;
                      ctx.add(object);
                    }
                  });
                  return root;
                }}
                materialId={vibe}
                tuning={tuning}
                lighting={lighting}
                motion={motion}
                camera={camera}
                guide={guide as any}
                baseName={base}
                onReady={handleReady}
              />
            </div>
          </OSWindow>

          {/* ── Controls ── */}
          <OSWindow title="controls.app" titleMeta="VIBE · FORM · SHARE" tone="pink" className="tool-controls">
            <div className="panel-section">
              <h3 className="panel-section__title">
                <span>MESSAGE</span>
                <small>TYPE ANY WORD</small>
              </h3>
              <FieldShell label="TEXT" hint="Supports multiple lines.">
                <input
                  className="input input--mono"
                  value={text}
                  onChange={(event) => setText(event.target.value)}
                />
              </FieldShell>
            </div>

            <div className="panel-section">
              <h3 className="panel-section__title">
                <span>VIBE</span>
                <small>MATERIAL</small>
              </h3>
              <div className="chip-row" role="group" aria-label="Material vibes">
                {VIBES.map((item) => {
                  const active = vibe === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      className={cn('chip', active && 'is-active')}
                      aria-pressed={active}
                      onClick={() => setVibe(item.id)}
                    >
                      {item.label}
                    </button>
                  );
                })}
              </div>
              <p className="panel-note">{vibeDef?.copy}</p>
            </div>

            <div className="panel-section">
              <h3 className="panel-section__title">
                <span>FORM</span>
                <small>PUFF · BEVEL · DEPTH</small>
              </h3>
              <RangeField
                label="PUFF"
                value={puff}
                min={0}
                max={24}
                step={1}
                onChange={setPuff}
                format={(v) => `${v}u`}
                hint="Pushes the surface out for a balloon-pillow look."
              />
              <RangeField
                label="BEVEL"
                value={bevel}
                min={0}
                max={28}
                step={1}
                onChange={setBevel}
                format={(v) => `${v}u`}
                hint="Rounds the extrusion edges."
              />
              <RangeField
                label="DEPTH"
                value={depth}
                min={24}
                max={140}
                step={2}
                onChange={setDepth}
                format={(v) => `${v}u`}
                hint="How far the text extrudes backward."
              />
            </div>

            <div className="panel-section">
              <h3 className="panel-section__title">
                <span>SHAPE</span>
                <small>ARCH · SPACING</small>
              </h3>
              <RangeField
                label="CURVE / ARCH"
                value={curve}
                min={-30}
                max={30}
                step={1}
                onChange={setCurve}
                format={(v) => `${v}°`}
                hint="Bends the text into an arc (negative dips, positive lifts)."
              />
              <RangeField
                label="SPACING"
                value={spacing}
                min={0}
                max={10}
                step={1}
                onChange={setSpacing}
                format={(v) => `${v}u`}
                hint="Gap between letters."
              />
            </div>

            <div className="panel-section">
              <h3 className="panel-section__title">
                <span>FRAME</span>
                <small>ASPECT RATIO</small>
              </h3>
              <Segmented
                options={[
                  { value: '1:1', label: '1:1 Avatar' },
                  { value: '4:5', label: '4:5 IG Post' },
                  { value: '9:16', label: '9:16 Reel' },
                  { value: '16:9', label: '16:9 Banner' },
                ]}
                value={guide}
                onChange={setGuide}
                ariaLabel="Aspect ratio"
              />
            </div>

            <div className="panel-section panel-section--actions">
              <Toggle
                checked={peahenBadge}
                onChange={setPeahenBadge}
                label="Peahen corner badge"
                description="Tiny crisp pixel-peahen on exports (free exports show it by default)."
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
