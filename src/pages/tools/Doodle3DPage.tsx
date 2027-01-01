import * as React from 'react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import * as THREE from 'three';
import { SVGLoader } from 'three/addons/loaders/SVGLoader.js';
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { ArrowRight, Trash2, Type, Undo } from 'lucide-react';
import { PageShell, Container } from '../../components/chrome/PageShell';
import { OSWindow } from '../../components/ui/OSWindow';
import { Pill } from '../../components/ui/Pill';
import { Sticker } from '../../components/ui/Sticker';
import { RangeField, Segmented, Toggle } from '../../components/ui/Field';
import { SharedStage, STAGE_MATERIALS } from '../../engine/sharedStage';
import { ViralControls } from '../../components/share/ViralControls';
import { StageShareBar } from '../../components/chrome/StageShareBar';
import { usePageTitle } from '../../lib/hooks';
import { cn, downloadBlob } from '../../lib/utils';
import { decodeRemix, remixUrl, type RemixState } from '../../lib/shareRemix';
import { toast } from '../../store/useToast';
import type { LightingSettings, MotionSettings, MaterialTuning } from '../../lib/studioTypes';

/* ─────────────────────────────────────────────────────────────
   Tool 11 — Doodle → 3D Inflate
   ───────────────────────────────────────────────────────────── */

const DOODLES: Array<{ id: string; label: string; svg: string }> = [
  {
    id: 'peahen',
    label: 'Peahen',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><g fill="#000"><path d="M158 120 C128 98 120 62 126 34 C150 54 162 86 164 120 Z"/><path d="M172 118 C160 84 170 48 190 28 C200 58 192 94 180 120 Z"/><path d="M186 122 C196 96 218 76 244 66 C238 94 216 116 190 128 Z"/><path d="M132 152 a42 42 0 1 0 84 0 a42 42 0 1 0 -84 0 Z"/><path d="M134 144 L88 158 L134 172 Z"/><path d="M148 180 C144 216 164 252 196 286 L262 262 C224 238 206 208 202 174 Z"/><path d="M188 326 C188 268 236 232 296 232 C364 232 412 274 412 326 C412 380 364 414 300 414 C236 414 188 380 188 326 Z"/><path d="M378 292 C424 254 456 196 472 126 C438 170 402 202 360 236 Z"/><path d="M396 328 C446 322 486 296 506 260 C470 274 430 286 394 292 Z"/><path d="M380 362 C426 374 466 364 496 346 C458 350 422 350 386 344 Z"/><path d="M250 306 C286 280 344 286 370 316 C342 354 288 366 250 338 Z"/><path d="M260 408 L246 462 L204 472 L206 486 L262 472 L278 410 Z"/><path d="M310 410 L306 460 L348 474 L350 462 L326 452 L338 412 Z"/><path d="M194 140 a9 9 0 1 0 18 0 a9 9 0 1 0 -18 0 Z"/></g></svg>`,
  },
  {
    id: 'heart',
    label: 'Heart',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><path fill="#000" d="M256 150 C180 150 120 210 120 290 C120 370 200 470 256 470 C312 470 392 370 392 290 C392 210 332 150 256 150 Z"/></svg>`,
  },
  {
    id: 'star',
    label: 'Star',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><path fill="#000" d="M256 48 L290 170 L420 190 L315 280 L345 400 L256 330 L167 400 L197 280 L32 190 L222 170 Z"/></svg>`,
  },
  {
    id: 'lightning',
    label: 'Lightning',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><path fill="#000" d="M220 60 L290 60 L250 180 L320 180 L260 300 L190 300 L230 180 L160 180 Z"/></svg>`,
  },
  {
    id: 'crown',
    label: 'Crown',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><path fill="#000" d="M40 300 L90 180 L130 260 L170 140 L210 260 L256 110 L302 260 L342 140 L382 260 L422 180 L472 300 Z"/></svg>`,
  },
];

const DEFAULTS = {
  materialId: 'bubblegum-chrome' as const,
  puff: 8,
  bevel: 10,
  depth: 40,
  brush: 12,
  motion: { type: 'bob' as const, duration: 4, playing: true },
};

function defaultLighting(): LightingSettings {
  return { key: 1.7, fill: 0.9, rim: 1.5, temp: 'neutral', tone: 'agx' };
}

type Stroke = { id: string; points: Array<{ x: number; y: number }>; width: number };

/** Chaikin subdivision: smooth a stroke by cutting corners. */
function chaikin(points: Array<{ x: number; y: number }>, iterations = 2): Array<{ x: number; y: number }> {
  let pts = points;
  for (let it = 0; it < iterations; it += 1) {
    const next: Array<{ x: number; y: number }> = [];
    for (let i = 0; i < pts.length - 1; i += 1) {
      const a = pts[i];
      const b = pts[i + 1];
      next.push({ x: 0.75 * a.x + 0.25 * b.x, y: 0.75 * a.y + 0.25 * b.y });
      next.push({ x: 0.25 * a.x + 0.75 * b.x, y: 0.25 * a.y + 0.75 * b.y });
    }
    next.push(pts[pts.length - 1]);
    pts = next;
  }
  return pts;
}

function strokesToSvg(strokes: Stroke[]): string {
  const paths: string[] = [];
  for (const stroke of strokes) {
    const pts = chaikin(stroke.points, 2);
    if (pts.length < 2) continue;
    const w = Math.max(2, stroke.width);
    const d: string[] = [];
    const left: Array<{ x: number; y: number }> = [];
    const right: Array<{ x: number; y: number }> = [];
    for (let i = 0; i < pts.length; i += 1) {
      const p = pts[i];
      const prev = pts[Math.max(0, i - 1)];
      const next = pts[Math.min(pts.length - 1, i + 1)];
      const dx = next.x - prev.x;
      const dy = next.y - prev.y;
      const len = Math.hypot(dx, dy) || 1;
      const nx = -dy / len;
      const ny = dx / len;
      left.push({ x: p.x + nx * w / 2, y: p.y + ny * w / 2 });
      right.push({ x: p.x - nx * w / 2, y: p.y - ny * w / 2 });
    }
    const closed = pts[0].x === pts[pts.length - 1].x && pts[0].y === pts[pts.length - 1].y;
    if (closed && left.length > 2) {
      d.push(`M${left[0].x} ${left[0].y}`);
      for (let i = 1; i < left.length; i += 1) d.push(`L${left[i].x} ${left[i].y}`);
      for (let i = right.length - 1; i >= 0; i -= 1) d.push(`L${right[i].x} ${right[i].y}`);
      d.push('Z');
    } else {
      d.push(`M${left[0].x} ${left[0].y}`);
      for (let i = 1; i < left.length; i += 1) d.push(`L${left[i].x} ${left[i].y}`);
      // round end cap
      const end = left[left.length - 1];
      const endR = right[right.length - 1];
      d.push(`L${endR.x} ${endR.y}`);
      for (let i = right.length - 2; i >= 0; i -= 1) d.push(`L${right[i].x} ${right[i].y}`);
      d.push(`L${left[0].x} ${left[0].y} Z`);
    }
    paths.push(d.join(' '));
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 600"><g fill="#000">${paths.map((d) => `<path d="${d}"/>`).join('')}</g></svg>`;
}

/** Parse an SVG path's move/line commands into a list of (x, y) points. */
function svgPathToPoints(d: string): Array<{ x: number; y: number }> {
  const pts: Array<{ x: number; y: number }> = [];
  const tokens = d.match(/[MLCSQTAZmlcsqtaz][^MLCSQTAZmlcsqtaz]*/g) ?? [];
  let cx = 0, cy = 0;
  for (const token of tokens) {
    const cmd = token[0];
    const nums = token.slice(1).trim().split(/[\s,]+/).filter(Boolean).map(Number);
    if (cmd === 'M' || cmd === 'L') {
      for (let i = 0; i < nums.length; i += 2) {
        cx = nums[i]; cy = nums[i + 1];
        pts.push({ x: cx, y: cy });
      }
    } else if (cmd === 'C') {
      for (let i = 0; i < nums.length; i += 6) {
        cx = nums[i + 4]; cy = nums[i + 5];
        pts.push({ x: cx, y: cy });
      }
    } else if (cmd === 'Q') {
      for (let i = 0; i < nums.length; i += 4) {
        cx = nums[i + 2]; cy = nums[i + 3];
        pts.push({ x: cx, y: cy });
      }
    }
  }
  return pts;
}

/** Convert a starter SVG into drawable strokes on the sketchpad. */
function svgToStrokes(svg: string, brush: number): Stroke[] {
  const strokes: Stroke[] = [];
  const pathMatches = svg.match(/<path[^>]*d="([^"]*)"/g);
  if (!pathMatches) return strokes;
  let id = 0;
  for (const match of pathMatches) {
    const dMatch = match.match(/d="([^"]*)"/);
    if (!dMatch) continue;
    const pts = svgPathToPoints(dMatch[1]);
    if (pts.length < 2) continue;
    strokes.push({ id: String(++id), points: pts, width: brush });
  }
  return strokes;
}


function inflateSvg(svg: string, geometry: { depth: number; bevel: number; puff: number }): THREE.Group {
  const root = new THREE.Group();
  const loader = new SVGLoader();
  let data;
  try {
    data = loader.parse(svg);
  } catch {
    return root;
  }
  const { depth, bevel, puff } = geometry;
  const effectiveBevel = Math.max(0, bevel);
  data.paths.forEach((path) => {
    try {
      const shapes = path.toShapes();
      shapes.forEach((shape) => {
        const geo = new THREE.ExtrudeGeometry(shape, {
          depth,
          steps: 1,
          curveSegments: 12,
          bevelEnabled: effectiveBevel > 0.2,
          bevelThickness: effectiveBevel,
          bevelSize: effectiveBevel,
          bevelOffset: 0,
          bevelSegments: effectiveBevel > 8 ? 4 : 3,
        });
        if (!geo.attributes.position || geo.attributes.position.count === 0) return;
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
        root.add(mesh);
      });
    } catch {
      // ignore malformed path
    }
  });
  const box = new THREE.Box3().setFromObject(root);
  if (!box.isEmpty()) {
    const center = box.getCenter(new THREE.Vector3());
    root.position.set(-center.x, -center.y, 0);
  }
  return root;
}

export function Doodle3DPage() {
  usePageTitle('Doodle → 3D');
  const [searchParams, setSearchParams] = useSearchParams();
  const remix = decodeRemix(searchParams.get('remix') ?? undefined);

  const [materialId, setMaterialId] = useState(remix?.preset ?? DEFAULTS.materialId);
  const [puff, setPuff] = useState(remix?.params?.puff == null ? DEFAULTS.puff : Number(remix.params.puff));
  const [bevel, setBevel] = useState(remix?.params?.bevel == null ? DEFAULTS.bevel : Number(remix.params.bevel));
  const [depth, setDepth] = useState(remix?.params?.depth == null ? DEFAULTS.depth : Number(remix.params.depth));
  const [brush, setBrush] = useState(DEFAULTS.brush);
  const [strokes, setStrokes] = useState<Stroke[]>([]);
  const [peahenBadge, setPeahenBadge] = useState(false);
  const [mode, setMode] = useState<'simple' | 'pro'>('simple');
  const [guide, setGuide] = useState<'1:1' | '9:16' | '16:9' | '4:5' | 'none'>('1:1');
  const [sceneKey, setSceneKey] = useState(0);
  const [drawing, setDrawing] = useState(false);
  const [overrideSvg, setOverrideSvg] = useState<string | null>(DOODLES[0].svg);

  const material = useMemo(() => STAGE_MATERIALS.find((m) => m.id === materialId) ?? STAGE_MATERIALS[0], [materialId]);

  const tuning = useMemo<MaterialTuning>(() => ({ roughness: 0.14, metalness: 1, clearcoat: 0.6, iridescence: 0.2 }), []);
  const lighting = useMemo<LightingSettings>(() => defaultLighting(), []);
  const motion = useMemo<MotionSettings>(() => ({ ...DEFAULTS.motion }), []);
  const camera = { lens: 46, projection: 'perspective' as const, preset: 'hero' as const, guide: guide as any };
  const base = useMemo(() => 'doodle-3d', []);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const apiRef = useRef<any>(null);

  // Rebuild when geometry-relevant state changes.
  const contentKey = useMemo(() => `${materialId}|${puff}|${bevel}|${depth}|${JSON.stringify(strokes)}`, [
    materialId,
    puff,
    bevel,
    depth,
    strokes,
  ]);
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

  const svg = useMemo(() => overrideSvg ?? strokesToSvg(strokes), [overrideSvg, strokes]);

  const build = useCallback(
    (ctx: { material: THREE.Material }) => {
      const root = inflateSvg(svg, { depth, bevel, puff });
      root.traverse((object) => {
        if (object instanceof THREE.Mesh) object.material = ctx.material as THREE.MeshPhysicalMaterial;
      });
      return root;
    },
    [svg, depth, bevel, puff],
  );

  /* ── Sketchpad ─────────────────────────────────────────────────── */
  const padSize = 560;

  const startDraw = useCallback(
    (event: React.PointerEvent<HTMLCanvasElement>) => {
      const rect = event.currentTarget.getBoundingClientRect();
      setDrawing(true);
      setStrokes([
        ...strokes,
        {
          id: String(Date.now()),
          points: [{ x: event.clientX - rect.left, y: event.clientY - rect.top }],
          width: brush,
        },
      ]);
    },
    [strokes, brush],
  );

  const moveDraw = useCallback(
    (event: React.PointerEvent<HTMLCanvasElement>) => {
      if (!drawing) return;
      const rect = event.currentTarget.getBoundingClientRect();
      const pt = { x: event.clientX - rect.left, y: event.clientY - rect.top };
      setStrokes((prev) => {
        const last = prev[prev.length - 1];
        if (!last) return prev;
        const next = { ...last, points: [...last.points, pt] };
        return [...prev.slice(0, -1), next];
      });
    },
    [drawing],
  );

  const endDraw = useCallback(() => setDrawing(false), []);

  const clearStrokes = useCallback(() => {
    setStrokes([]);
    setOverrideSvg(null);
    setSceneKey((k) => k + 1);
  }, []);

  const undoStroke = useCallback(() => {
    setStrokes((prev) => (prev.length > 1 ? prev.slice(0, -1) : []));
    setSceneKey((k) => k + 1);
  }, []);

  const loadDoodle = useCallback((svgText: string) => {
    setStrokes(svgToStrokes(svgText, brush));
    setSceneKey((k) => k + 1);
  }, [brush]);

  /* ── Sharing ────────────────────────────────────────────────────── */
  const remixState: RemixState = {
    v: 1,
    t: 'doodle',
    preset: materialId,
    params: { puff, bevel, depth, brush },
  };

  const remixLink = useMemo(() => remixUrl(remixState), [remixState]);

  const onSurpriseMe = useCallback(() => {
    const random = DOODLES[Math.floor(Math.random() * DOODLES.length)];
    setOverrideSvg(random.svg);
    setStrokes([]);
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
          downloadBlob(blob, `${base}_bounce.mp4`);
          toast('60fps Bounce MP4 downloaded.', 'success');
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
          <Link to="/tools">Tools</Link> <span aria-hidden="true">/</span> <span>Doodle → 3D</span>
        </nav>

        <header className="subhero tool-hero">
          <div>
            <span className="eyebrow">TOOL 11 · DOODLE → 3D</span>
            <h1 className="subhero__title">Draw it. <span className="hl-yellow">Inflate it.</span></h1>
            <p className="subhero__copy">
              Sketch anything with your mouse or finger — smooth Chaikin-subdivided strokes inflate into pillow-soft 3D
              forms with glossy balloon, clay, or chrome materials. Pick a starter doodle if you need ideas.
            </p>
          </div>
          <Sticker tone="mint" rotate={-3} className="tool-hero__sticker">
            INFLATE TO 3D
          </Sticker>
        </header>

        <div className="tool-playground">
          <OSWindow
            title="doodle.stage"
            titleMeta="WEBGL2 · INFLATED STROKES"
            tone="mint"
            noPadding
            className="tool-stage"
          >
            <div className="stage-wrap">
              <SharedStage
                sceneKey={sceneKey}
                build={build}
                materialId={materialId}
                tuning={tuning}
                lighting={lighting}
                motion={motion}
                camera={camera}
                guide={guide}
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

          <OSWindow title="sketchpad.app" titleMeta="DRAW · INFLATE · SHARE" tone="pink" className="tool-controls">
            <div className="panel-section">
              <h3 className="panel-section__title">
                <span>SKETCHPAD</span>
                <small>DRAW WITH MOUSE OR FINGER</small>
              </h3>
              <div className="sketchpad-wrap">
                <canvas
                  ref={canvasRef}
                  className="sketchpad"
                  width={padSize}
                  height={padSize}
                  onPointerDown={startDraw}
                  onPointerMove={moveDraw}
                  onPointerUp={endDraw}
                  onPointerLeave={endDraw}
                  onPointerCancel={endDraw}
                  style={{
                    width: '100%',
                    height: '100%',
                    touchAction: 'none',
                    cursor: 'crosshair',
                  }}
                />
                <span className="sketchpad-prompt">DRAW WITH MOUSE OR FINGER</span>
              </div>
              <div className="chip-row" style={{ marginTop: 8 }}>
                <span className="brush-label mono">BRUSH</span>
                {[4, 10, 20].map((b) => (
                  <button
                    key={b}
                    type="button"
                    className={cn('brush-pill', brush === b && 'is-active')}
                    aria-pressed={brush === b}
                    onClick={() => setBrush(b)}
                  >
                    {b}px
                  </button>
                ))}
                <button type="button" className="btn btn--ghost" onClick={clearStrokes}>
                  <Trash2 size={14} aria-hidden="true" /> CLEAR
                </button>
                <button type="button" className="btn btn--ghost" onClick={undoStroke}>
                  <Undo size={14} aria-hidden="true" /> UNDO
                </button>
              </div>
            </div>

            <div className="panel-section">
              <h3 className="panel-section__title">
                <span>STARTERS</span>
                <small>ONE-CLICK DOODLES</small>
              </h3>
              <div className="chip-row" role="group" aria-label="Starter doodles">
                {DOODLES.map((d) => (
                  <button
                    key={d.id}
                    type="button"
                    className="chip"
                    onClick={() => {
                      setOverrideSvg(null);
                      loadDoodle(d.svg);
                    }}
                  >
                    {d.label}
                  </button>
                ))}
              </div>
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
                hint="Pillowy inflation along the surface normals."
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
                min={16}
                max={120}
                step={2}
                onChange={setDepth}
                format={(v) => `${v}u`}
                hint="Extrusion thickness."
              />
            </div>

            <div className="panel-section panel-section--actions">
              <RangeField
                label="BRUSH"
                value={brush}
                min={2}
                max={40}
                step={1}
                onChange={setBrush}
                format={(v) => `${v}px`}
                hint="Stroke width before inflation."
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
      </Container>
    </PageShell>
  );
}
