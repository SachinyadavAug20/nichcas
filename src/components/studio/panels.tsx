import { useMemo, useState, type FormEvent } from 'react';
import {
  ArrowUpDown,
  Ban,
  Box,
  Check,
  Eye,
  EyeOff,
  Layers as LayersIcon,
  Lock,
  Pause,
  Play,
  RefreshCcw,
  RotateCcw,
  RotateCw,
  Save,
  Sparkles,
  Wand2,
  X,
} from 'lucide-react';
import { RangeField, Segmented } from '../ui/Field';
import { cn } from '../../lib/utils';
import { useStudio } from '../../store/useStudio';
import { useSession } from '../../store/useSession';
import { toast } from '../../store/useToast';
import { getMaterial, MATERIALS, swatchGradient } from '../../lib/materials';
import { PRESETS } from '../../lib/presets';
import type { CameraPreset, MotionType, ModelStats } from '../../lib/studioTypes';
import { dbGetAll, saveCustomPreset, type CustomPresetRecord } from '../../lib/db';
import {
  hasBuiltInAI,
  parseStyleSmart,
  STYLE_SUGGESTIONS,
  type StylePatch,
} from '../../lib/styleParser';

/* ─────────────────────────────────────────────────────────────
   Layers
   ───────────────────────────────────────────────────────────── */

interface LayersPanelProps {
  stats: ModelStats | null;
}

export function LayersPanel({ stats }: LayersPanelProps) {
  const layers = useStudio((state) => state.layers);
  const setLayer = useStudio((state) => state.setLayer);
  const resetLayers = useStudio((state) => state.resetLayers);

  if (!stats || stats.layers.length === 0) {
    return (
      <div className="empty-state">
        <LayersIcon size={26} aria-hidden="true" />
        <span className="empty-state__title">No layers yet</span>
        <p className="empty-state__desc">
          Drop an SVG with filled paths or strokes. Each compound shape becomes a layer you can hide or nudge here.
        </p>
      </div>
    );
  }

  const overridden = Object.keys(layers).length;

  return (
    <div className="stack">
      <div className="panel-head-row">
        <span className="panel-note">
          {stats.layers.length} {stats.layers.length === 1 ? 'layer' : 'layers'} · {stats.triangles.toLocaleString('en-US')} triangles
        </span>
        {overridden > 0 && (
          <button type="button" className="mini-link" onClick={resetLayers}>
            <RotateCcw size={12} aria-hidden="true" /> RESET ALL
          </button>
        )}
      </div>

      <ul className="layer-list">
        {stats.layers.map((layer) => {
          const override = layers[layer.index] ?? { visible: true, offset: 0 };
          const fill = layer.fill && layer.fill !== 'none' ? layer.fill : '#1a0d2e';
          return (
            <li key={layer.index} className={cn('layer-row', !override.visible && 'is-hidden')}>
              <div className="layer-row__top">
                <button
                  type="button"
                  className="layer-row__eye"
                  aria-label={override.visible ? `Hide layer ${layer.index + 1}` : `Show layer ${layer.index + 1}`}
                  aria-pressed={override.visible}
                  onClick={() => setLayer(layer.index, { visible: !override.visible })}
                >
                  {override.visible ? <Eye size={15} aria-hidden="true" /> : <EyeOff size={15} aria-hidden="true" />}
                </button>
                <span className="layer-row__swatch" style={{ background: fill.includes('url(') ? '#cdb9ff' : fill }} aria-hidden="true" />
                <span className="layer-row__name">
                  <strong>{layer.label}</strong>
                  <small>
                    {layer.kind === 'stroke' ? 'outlined stroke' : 'fill'} · {layer.points} pts · {layer.closed ? 'closed' : 'open'}
                  </small>
                </span>
                <span className={cn('pill', layer.closed ? 'pill--mint' : 'pill--yellow')}>{layer.closed ? 'CLOSED' : 'OPEN'}</span>
              </div>
              <RangeField
                label="Nudge forward"
                value={override.offset}
                min={-30}
                max={30}
                step={1}
                accent="mint"
                disabled={!override.visible}
                onChange={(value) => setLayer(layer.index, { offset: value })}
                format={(value) => `${value > 0 ? '+' : ''}${value}`}
              />
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/* ─────────────────────────────────────────────────────────────
   Materials (FORM + FINISH + LOOKS)
   ───────────────────────────────────────────────────────────── */

interface MaterialsPanelProps {
  onRequirePro: () => void;
}

const TOOL_GUIDE: Record<string, { title: string; copy: string; slider: string }> = {
  extrude: { title: 'EXTRUDE TOOL', copy: 'Drag Depth to push the flat shape into a solid.', slider: 'depth' },
  bevel: { title: 'BEVEL TOOL', copy: 'Drag Bevel to round the front and back edges.', slider: 'bevel' },
  inflate: { title: 'INFLATE TOOL', copy: 'Drag Puff to push the surface out along its normals.', slider: 'puff' },
};

export function MaterialsPanel({ onRequirePro }: MaterialsPanelProps) {
  const materialId = useStudio((state) => state.materialId);
  const tuning = useStudio((state) => state.tuning);
  const geometry = useStudio((state) => state.geometry);
  const activeTool = useStudio((state) => state.activeTool);
  const simplifyCurves = useStudio((state) => state.simplifyCurves);
  const setMaterial = useStudio((state) => state.setMaterial);
  const setTuning = useStudio((state) => state.setTuning);
  const setGeometry = useStudio((state) => state.setGeometry);
  const setActiveTool = useStudio((state) => state.setActiveTool);
  const applyPreset = useStudio((state) => state.applyPreset);
  const plan = useSession((state) => state.plan);

  const [saving, setSaving] = useState(false);
  const [presetName, setPresetName] = useState('');
  const [savingBusy, setSavingBusy] = useState(false);

  const material = getMaterial(materialId);
  const guide = TOOL_GUIDE[activeTool];

  const commitSave = async (event: FormEvent) => {
    event.preventDefault();
    const name = presetName.trim();
    if (!name) {
      toast('Give the look a name first.', 'info');
      return;
    }
    setSavingBusy(true);
    try {
      if (plan === 'free') {
        const existing = await dbGetAll<CustomPresetRecord>('presets');
        if (existing.filter((item) => item.id.startsWith('custom_')).length >= 1) {
          setSaving(false);
          onRequirePro();
          return;
        }
      }
      const record = await saveCustomPreset({
        name,
        materialId,
        tuning: { ...tuning },
        lighting: { ...useStudio.getState().lighting },
        geometry: { ...geometry },
      });
      toast(`Saved look “${record.name}” to this device.`, 'success');
      setSaving(false);
      setPresetName('');
    } catch {
      toast('Could not save that preset. Local storage may be full.', 'error');
    } finally {
      setSavingBusy(false);
    }
  };

  const startSaving = async () => {
    if (plan === 'free') {
      try {
        const existing = await dbGetAll<CustomPresetRecord>('presets');
        if (existing.filter((item) => item.id.startsWith('custom_')).length >= 1) {
          onRequirePro();
          return;
        }
      } catch {
        // If listing fails, let the save attempt decide.
      }
    }
    setPresetName(`${material.name} Custom`);
    setSaving(true);
  };

  return (
    <div className="stack">
      {guide && (
        <div className="tool-hint" role="status">
          <div>
            <strong>{guide.title}</strong>
            <p>{guide.copy}</p>
          </div>
          <button type="button" className="mini-link" onClick={() => setActiveTool('select')}>
            DONE
          </button>
        </div>
      )}

      <section className="panel-section">
        <h3 className="panel-section__title">
          <span>FORM</span>
          <small>GEOMETRY</small>
        </h3>
        <RangeField
          label="Depth"
          value={geometry.depth}
          min={0}
          max={120}
          step={1}
          accent="pink"
          onChange={(value) => setGeometry({ depth: value })}
          format={(value) => `${value}`}
        />
        <RangeField
          label="Bevel"
          value={geometry.bevel}
          min={0}
          max={24}
          step={0.5}
          accent="pink"
          onChange={(value) => setGeometry({ bevel: value })}
          format={(value) => `${value}`}
        />
        <RangeField
          label="Puff / inflate"
          value={geometry.puff}
          min={0}
          max={20}
          step={0.5}
          accent="pink"
          onChange={(value) => setGeometry({ puff: value })}
          format={(value) => `${value}`}
        />
        <RangeField
          label="Curve detail"
          value={simplifyCurves ? 5 : geometry.curveSegments}
          min={4}
          max={24}
          step={1}
          accent="lilac"
          disabled={simplifyCurves}
          onChange={(value) => setGeometry({ curveSegments: value })}
          hint={simplifyCurves ? 'Simplify curves is on in Diagnostics — using 5 segments.' : 'Higher is smoother. Lower is faster on heavy files.'}
        />
      </section>

      <section className="panel-section">
        <h3 className="panel-section__title">
          <span>FINISH</span>
          <small>{material.category.toUpperCase()}</small>
        </h3>
        <div className="mat-grid" role="group" aria-label="Materials">
          {MATERIALS.map((item) => (
            <button
              key={item.id}
              type="button"
              className={cn('mat-tile', materialId === item.id && 'is-active')}
              aria-pressed={materialId === item.id}
              title={`${item.name} — ${item.tagline}`}
              onClick={() => setMaterial(item.id)}
            >
              <span className="mat-tile__ball" style={{ background: swatchGradient(item) }} aria-hidden="true" />
              <span className="mat-tile__name">{item.name}</span>
              {materialId === item.id && (
                <span className="mat-tile__check" aria-hidden="true">
                  <Check size={10} strokeWidth={3.4} />
                </span>
              )}
            </button>
          ))}
        </div>
        <p className="panel-note">{material.tagline}</p>
        <RangeField
          label="Roughness"
          value={tuning.roughness}
          min={0}
          max={1}
          step={0.01}
          accent="mint"
          onChange={(value) => setTuning({ roughness: value })}
          format={(value) => value.toFixed(2)}
        />
        <RangeField
          label="Metalness"
          value={tuning.metalness}
          min={0}
          max={1}
          step={0.01}
          accent="mint"
          onChange={(value) => setTuning({ metalness: value })}
          format={(value) => value.toFixed(2)}
        />
        <RangeField
          label="Clearcoat"
          value={tuning.clearcoat}
          min={0}
          max={1}
          step={0.01}
          accent="mint"
          onChange={(value) => setTuning({ clearcoat: value })}
          format={(value) => value.toFixed(2)}
        />
        <RangeField
          label="Iridescence"
          value={tuning.iridescence}
          min={0}
          max={1}
          step={0.01}
          accent="mint"
          onChange={(value) => setTuning({ iridescence: value })}
          format={(value) => value.toFixed(2)}
        />
      </section>

      <section className="panel-section">
        <h3 className="panel-section__title">
          <span>LOOKS</span>
          <small>32 CURATED</small>
        </h3>
        <div className="look-pills" role="group" aria-label="Curated looks">
          {PRESETS.map((preset) => {
            const presetMaterial = getMaterial(preset.materialId);
            return (
              <button
                key={preset.id}
                type="button"
                className="look-pill"
                title={`${preset.name} — ${preset.description}`}
                onClick={() => {
                  applyPreset(preset.id);
                  toast(`Look applied: ${preset.name}`, 'success');
                }}
              >
                <span className="look-pill__dot" style={{ background: swatchGradient(presetMaterial) }} aria-hidden="true" />
                {preset.name}
                {preset.premium && <Lock size={10} aria-label="Pro look" />}
              </button>
            );
          })}
        </div>
        {saving ? (
          <form className="save-look" onSubmit={commitSave}>
            <label className="field__label" htmlFor="preset-name-input">
              Save this look as
            </label>
            <div className="input-group">
              <input
                id="preset-name-input"
                className="input input--mono"
                value={presetName}
                maxLength={40}
                autoFocus
                onChange={(event) => setPresetName(event.target.value)}
              />
              <button type="submit" className="btn btn--mint btn--sm" disabled={savingBusy}>
                <Save size={13} aria-hidden="true" /> SAVE
              </button>
              <button type="button" className="icon-btn" aria-label="Cancel saving look" onClick={() => setSaving(false)}>
                <X size={14} aria-hidden="true" />
              </button>
            </div>
            <p className="field__hint">
              {plan === 'free' ? 'Free includes one saved look on this device.' : 'Saved looks sync to your local library tab.'}
            </p>
          </form>
        ) : (
          <button type="button" className="btn btn--ghost btn--sm btn--block" onClick={() => void startSaving()}>
            <Save size={13} aria-hidden="true" /> SAVE CURRENT LOOK
            {plan === 'free' && <span className="pill pill--yellow">1 FREE</span>}
          </button>
        )}
      </section>
    </div>
  );
}

/* ─────────────────────────────────────────────────────────────
   Lighting
   ───────────────────────────────────────────────────────────── */

export function LightingPanel() {
  const lighting = useStudio((state) => state.lighting);
  const setLighting = useStudio((state) => state.setLighting);
  return (
    <div className="stack">
      <div className="rig-preview" aria-hidden="true">
        <span className="rig-preview__key">KEY {lighting.key.toFixed(2)}</span>
        <span className="rig-preview__fill">FILL {lighting.fill.toFixed(2)}</span>
        <span className="rig-preview__rim">RIM {lighting.rim.toFixed(2)}</span>
        <span className="rig-preview__ball" data-temp={lighting.temp} />
      </div>
      <section className="panel-section">
        <h3 className="panel-section__title">
          <span>SOFTBOXES</span>
          <small>PMREM ENV</small>
        </h3>
        <RangeField
          label="Key light"
          value={lighting.key}
          min={0}
          max={2}
          step={0.05}
          accent="yellow"
          onChange={(value) => setLighting({ key: value })}
          format={(value) => value.toFixed(2)}
          hint="The big lamp front-left. Shapes the main highlight."
        />
        <RangeField
          label="Fill light"
          value={lighting.fill}
          min={0}
          max={2}
          step={0.05}
          accent="mint"
          onChange={(value) => setLighting({ fill: value })}
          format={(value) => value.toFixed(2)}
          hint="Opens up the shadows on the opposite side."
        />
        <RangeField
          label="Rim light"
          value={lighting.rim}
          min={0}
          max={2}
          step={0.05}
          accent="pink"
          onChange={(value) => setLighting({ rim: value })}
          format={(value) => value.toFixed(2)}
          hint="Strips of light from behind that trace the silhouette."
        />
      </section>
      <section className="panel-section">
        <h3 className="panel-section__title">
          <span>COLOR</span>
          <small>LAMP TEMPERATURE</small>
        </h3>
        <div className="field">
          <span className="field__label">Lamp temperature</span>
          <Segmented
            ariaLabel="Lamp temperature"
            className="seg--block"
            value={lighting.temp}
            onChange={(value) => setLighting({ temp: value })}
            options={[
              { value: 'warm', label: 'WARM' },
              { value: 'neutral', label: 'NEUTRAL' },
              { value: 'cool', label: 'COOL' },
            ]}
          />
        </div>
        <div className="field">
          <span className="field__label">Tone mapping</span>
          <Segmented
            ariaLabel="Tone mapping"
            className="seg--block"
            value={lighting.tone}
            onChange={(value) => setLighting({ tone: value })}
            options={[
              { value: 'agx', label: 'AgX' },
              { value: 'neutral', label: 'NEUTRAL' },
            ]}
          />
          <p className="field__hint">
            {lighting.tone === 'agx'
              ? 'AgX rolls off hot chrome highlights filmically.'
              : 'Neutral keeps colors literal and product-shot clean.'}
          </p>
        </div>
      </section>
    </div>
  );
}

/* ─────────────────────────────────────────────────────────────
   Camera
   ───────────────────────────────────────────────────────────── */

const CAMERA_PRESETS: Array<{ id: CameraPreset; label: string; hint: string }> = [
  { id: 'hero', label: 'Hero', hint: 'Three-quarter, slightly low' },
  { id: 'front', label: 'Front', hint: 'Straight on, catalog style' },
  { id: 'top', label: 'Top', hint: 'Looking down from above' },
  { id: 'iso', label: 'Iso', hint: 'Isometric, orthographic-friendly' },
];

export function CameraPanel() {
  const camera = useStudio((state) => state.camera);
  const setCamera = useStudio((state) => state.setCamera);
  return (
    <div className="stack">
      <section className="panel-section">
        <h3 className="panel-section__title">
          <span>ANGLE</span>
          <small>PRESETS</small>
        </h3>
        <div className="camera-grid" role="group" aria-label="Camera presets">
          {CAMERA_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              className={cn('camera-btn', camera.preset === preset.id && 'is-active')}
              aria-pressed={camera.preset === preset.id}
              title={preset.hint}
              onClick={() => setCamera({ preset: preset.id })}
            >
              <span className="camera-btn__cube" data-angle={preset.id} aria-hidden="true">
                <Box size={18} />
              </span>
              {preset.label}
            </button>
          ))}
        </div>
        <p className="panel-note">Tip: drag the stage to orbit freely. Picking a preset glides back.</p>
      </section>

      <section className="panel-section">
        <h3 className="panel-section__title">
          <span>LENS</span>
          <small>{camera.projection === 'ortho' ? 'ORTHOGRAPHIC' : `${camera.lens}MM`}</small>
        </h3>
        <div className="field">
          <span className="field__label">Projection</span>
          <Segmented
            ariaLabel="Camera projection"
            className="seg--block"
            value={camera.projection}
            onChange={(value) => setCamera({ projection: value })}
            options={[
              { value: 'perspective', label: 'PERSPECTIVE' },
              { value: 'ortho', label: 'ORTHOGRAPHIC' },
            ]}
          />
        </div>
        <RangeField
          label="Focal length"
          value={camera.lens}
          min={24}
          max={85}
          step={1}
          accent="lilac"
          disabled={camera.projection === 'ortho'}
          onChange={(value) => setCamera({ lens: value })}
          format={(value) => `${value}mm`}
          hint={camera.projection === 'ortho' ? 'Orthographic cameras ignore focal length.' : '24mm is wide and dramatic. 85mm is compressed and tidy.'}
        />
      </section>

      <section className="panel-section">
        <h3 className="panel-section__title">
          <span>FRAMING</span>
          <small>SAFE GUIDES</small>
        </h3>
        <Segmented
          ariaLabel="Aspect guide"
          className="seg--block"
          value={camera.guide}
          onChange={(value) => setCamera({ guide: value })}
          options={[
            { value: 'none', label: 'OFF' },
            { value: '1:1', label: '1:1' },
            { value: '16:9', label: '16:9' },
            { value: '9:16', label: '9:16' },
          ]}
        />
        <p className="panel-note">
          {camera.guide === 'none'
            ? 'Guides only appear on the stage — they never show up in exports.'
            : `Showing the ${camera.guide} crop for feeds, decks, or stories.`}
        </p>
      </section>
    </div>
  );
}

/* ─────────────────────────────────────────────────────────────
   Motion
   ───────────────────────────────────────────────────────────── */

const MOTIONS: Array<{ id: MotionType; label: string; copy: string; icon: typeof RotateCw }> = [
  { id: 'none', label: 'Still', copy: 'No loop · hero still', icon: Ban },
  { id: 'spin', label: 'Spin', copy: 'One full turn per loop', icon: RotateCw },
  { id: 'bob', label: 'Bob', copy: 'Gentle vertical float', icon: ArrowUpDown },
  { id: 'pendulum', label: 'Pendulum', copy: 'Side-to-side swing', icon: RefreshCcw },
  { id: 'spinBob', label: 'Spin + Bob', copy: 'Turntable with a bounce', icon: Sparkles },
];

export function MotionPanel() {
  const motion = useStudio((state) => state.motion);
  const setMotion = useStudio((state) => state.setMotion);
  const frames = Math.max(1, Math.round(motion.duration * 60));

  return (
    <div className="stack">
      <section className="panel-section">
        <h3 className="panel-section__title">
          <span>LOOP TYPE</span>
          <small>SEAMLESS</small>
        </h3>
        <div className="motion-grid" role="group" aria-label="Motion type">
          {MOTIONS.map((item) => (
            <button
              key={item.id}
              type="button"
              className={cn('motion-btn', motion.type === item.id && 'is-active')}
              aria-pressed={motion.type === item.id}
              onClick={() => setMotion({ type: item.id })}
            >
              <item.icon size={18} aria-hidden="true" />
              <strong>{item.label}</strong>
              <small>{item.copy}</small>
            </button>
          ))}
        </div>
      </section>

      <section className="panel-section">
        <h3 className="panel-section__title">
          <span>TIMING</span>
          <small>60 FPS</small>
        </h3>
        <RangeField
          label="Loop duration"
          value={motion.duration}
          min={2}
          max={10}
          step={0.5}
          accent="yellow"
          disabled={motion.type === 'none'}
          onChange={(value) => setMotion({ duration: value })}
          format={(value) => `${value.toFixed(1)}s`}
        />
        <div className="motion-meta">
          <span className="pill pill--lilac">{frames} FRAMES</span>
          <span className="pill pill--mint">1080 × 1080</span>
          <span className="pill pill--yellow">H.264</span>
        </div>
        <div className="motion-play">
          <button
            type="button"
            className={cn('btn btn--sm', motion.playing ? 'btn--ghost' : 'btn--mint')}
            disabled={motion.type === 'none'}
            onClick={() => setMotion({ playing: !motion.playing })}
          >
            {motion.playing ? <Pause size={14} aria-hidden="true" /> : <Play size={14} aria-hidden="true" />}
            {motion.playing ? 'PAUSE LOOP' : 'PLAY LOOP'}
          </button>
          <span className="panel-note">
            {motion.type === 'none'
              ? 'Pick a loop type to preview motion.'
              : 'Every exported frame is seeked to its exact timestamp.'}
          </span>
        </div>
      </section>
    </div>
  );
}

/* ─────────────────────────────────────────────────────────────
   AI Style Bar
   ───────────────────────────────────────────────────────────── */

export function StyleBarPanel() {
  const setMaterial = useStudio((state) => state.setMaterial);
  const setTuning = useStudio((state) => state.setTuning);
  const setLighting = useStudio((state) => state.setLighting);
  const setGeometry = useStudio((state) => state.setGeometry);
  const setMotion = useStudio((state) => state.setMotion);

  const [prompt, setPrompt] = useState('wet pink chrome, violet rim light, deep bevel, slow spin');
  const [patch, setPatch] = useState<StylePatch | null>(null);
  const [engine, setEngine] = useState<'built-in-ai' | 'deterministic' | null>(null);
  const [busy, setBusy] = useState(false);
  const aiAvailable = useMemo(() => hasBuiltInAI(), []);

  const applyPatch = (next: StylePatch) => {
    if (next.materialId) setMaterial(next.materialId);
    if (next.tuning) setTuning(next.tuning);
    if (next.lighting) setLighting(next.lighting);
    if (next.geometry) setGeometry(next.geometry);
    if (next.motion) {
      setMotion(next.motion);
      if (next.motion.type && next.motion.type !== 'none') setMotion({ playing: true });
    }
  };

  const run = async (text: string) => {
    const value = text.trim();
    if (!value || busy) return;
    setBusy(true);
    try {
      const result = await parseStyleSmart(value);
      setPatch(result.patch);
      setEngine(result.engine);
      if (result.patch.matched.length === 0) {
        toast('No style cues found. Try naming a material, light, or motion.', 'info');
        return;
      }
      applyPatch(result.patch);
      toast(`Style applied — ${result.patch.matched.length} ${result.patch.matched.length === 1 ? 'cue' : 'cues'} read.`, 'success');
    } catch {
      toast('The style parser tripped. Try rephrasing the prompt.', 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="stack">
      <div className="ai-head">
        <span className="pill pill--lilac">
          <Wand2 size={11} aria-hidden="true" /> STYLE BAR
        </span>
        <span className={cn('pill', aiAvailable ? 'pill--mint' : 'pill--cream')}>
          {aiAvailable ? 'BUILT-IN AI READY' : 'OFFLINE PARSER'}
        </span>
      </div>
      <p className="panel-note">
        Describe a finish in plain English. NIHCAS emits a strict, clamped <code>StylePatch</code> — on-device, no upload.
      </p>

      <form
        className="ai-form"
        onSubmit={(event) => {
          event.preventDefault();
          void run(prompt);
        }}
      >
        <label className="field__label" htmlFor="style-prompt">
          Prompt
        </label>
        <textarea
          id="style-prompt"
          className="textarea ai-textarea"
          rows={3}
          maxLength={240}
          value={prompt}
          onChange={(event) => setPrompt(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) {
              event.preventDefault();
              void run(prompt);
            }
          }}
          placeholder="e.g. frosted sea glass, cool soft light, shallow depth, slow bob"
        />
        <div className="ai-form__actions">
          <span className="field__hint">⌘/Ctrl + Enter to apply</span>
          <button type="submit" className="btn btn--primary btn--sm" disabled={busy || !prompt.trim()}>
            {busy ? <span className="spinner" aria-hidden="true" /> : <Sparkles size={13} aria-hidden="true" />}
            {busy ? 'PARSING…' : 'APPLY STYLE'}
          </button>
        </div>
      </form>

      <div className="field">
        <span className="field__label">Try one</span>
        <div className="ai-suggestions">
          {STYLE_SUGGESTIONS.map((suggestion) => (
            <button
              key={suggestion.label}
              type="button"
              className="ai-suggestion"
              onClick={() => {
                setPrompt(suggestion.prompt);
                void run(suggestion.prompt);
              }}
            >
              {suggestion.label}
            </button>
          ))}
        </div>
      </div>

      {patch && (
        <section className="panel-section ai-result" aria-live="polite">
          <h3 className="panel-section__title">
            <span>PATCH</span>
            <small>{engine === 'built-in-ai' ? 'BUILT-IN AI + PARSER' : 'DETERMINISTIC PARSER'}</small>
          </h3>
          {patch.matched.length > 0 ? (
            <div className="chip-row">
              {patch.matched.map((item) => (
                <span key={item} className="ai-chip">
                  {item}
                </span>
              ))}
            </div>
          ) : (
            <p className="panel-note">Nothing matched yet. The patch is empty, so the look was left untouched.</p>
          )}
          <details className="ai-json-wrap" open>
            <summary>StylePatch JSON</summary>
            <pre className="ai-json">{JSON.stringify({ ...patch, summary: undefined }, null, 2)}</pre>
          </details>
        </section>
      )}
    </div>
  );
}
