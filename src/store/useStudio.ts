import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { getMaterial, tuningFromMaterial } from '../lib/materials';
import { getPreset } from '../lib/presets';
import { N_MARK_SVG } from '../lib/sampleSvgs';
import {
  DEFAULT_CAMERA,
  DEFAULT_GEOMETRY,
  DEFAULT_LIGHTING,
  DEFAULT_MOTION,
  type CameraSettings,
  type GeometryOptions,
  type LayerOverride,
  type LightingSettings,
  type LookSnapshot,
  type MaterialTuning,
  type MotionSettings,
  type StudioSnapshot,
  type StudioTool,
} from '../lib/studioTypes';

interface StudioState {
  projectName: string;
  projectId: string | null;
  svg: string;
  svgName: string;
  svgSource: 'demo' | 'upload' | 'starter' | 'project' | 'shared';
  materialId: string;
  tuning: MaterialTuning;
  lighting: LightingSettings;
  geometry: GeometryOptions;
  camera: CameraSettings;
  motion: MotionSettings;
  layers: Record<number, LayerOverride>;
  simplifyCurves: boolean;
  repairWinding: boolean;
  activeTool: StudioTool;

  setProjectName: (name: string) => void;
  setProjectId: (id: string | null) => void;
  setSvg: (svg: string, name: string, source?: StudioState['svgSource']) => void;
  setMaterial: (id: string) => void;
  setTuning: (patch: Partial<MaterialTuning>) => void;
  setLighting: (patch: Partial<LightingSettings>) => void;
  setGeometry: (patch: Partial<GeometryOptions>) => void;
  setCamera: (patch: Partial<CameraSettings>) => void;
  setMotion: (patch: Partial<MotionSettings>) => void;
  setLayer: (index: number, patch: Partial<LayerOverride>) => void;
  resetLayers: () => void;
  setSimplifyCurves: (enabled: boolean) => void;
  setRepairWinding: (enabled: boolean) => void;
  setActiveTool: (tool: StudioTool) => void;
  applyPreset: (id: string) => void;
  applyLook: (look: LookSnapshot, source?: StudioState['svgSource']) => void;
  applySnapshot: (snapshot: StudioSnapshot, presetId?: string) => void;
  resetStudio: () => void;
}

function initialLook() {
  const material = getMaterial('bubblegum-chrome');
  return {
    materialId: material.id,
    tuning: tuningFromMaterial(material),
    lighting: { ...DEFAULT_LIGHTING },
    geometry: { ...DEFAULT_GEOMETRY },
    camera: { ...DEFAULT_CAMERA },
    motion: { ...DEFAULT_MOTION },
    layers: {} as Record<number, LayerOverride>,
    simplifyCurves: false,
    repairWinding: true,
    activeTool: 'select' as StudioTool,
  };
}

export const useStudio = create<StudioState>()(
  persist(
    (set, get) => ({
      projectName: 'NIHCAS Mark Study',
      projectId: null,
      svg: N_MARK_SVG,
      svgName: 'nihcas-mark.svg',
      svgSource: 'demo',
      ...initialLook(),

      setProjectName: (projectName) => set({ projectName }),
      setProjectId: (projectId) => set({ projectId }),

      setSvg: (svg, svgName, source = 'upload') =>
        set({
          svg,
          svgName,
          svgSource: source,
          layers: {},
          simplifyCurves: false,
          activeTool: 'select',
        }),

      setMaterial: (id) => {
        const material = getMaterial(id);
        set({ materialId: material.id, tuning: tuningFromMaterial(material) });
      },

      setTuning: (patch) => set({ tuning: { ...get().tuning, ...patch } }),
      setLighting: (patch) => set({ lighting: { ...get().lighting, ...patch } }),
      setGeometry: (patch) => set({ geometry: { ...get().geometry, ...patch } }),
      setCamera: (patch) => set({ camera: { ...get().camera, ...patch } }),
      setMotion: (patch) => set({ motion: { ...get().motion, ...patch } }),

      setLayer: (index, patch) =>
        set({
          layers: {
            ...get().layers,
            [index]: { ...(get().layers[index] ?? { visible: true, offset: 0 }), ...patch },
          },
        }),
      resetLayers: () => set({ layers: {} }),
      setSimplifyCurves: (enabled) => set({ simplifyCurves: enabled }),
      setRepairWinding: (enabled) => set({ repairWinding: enabled }),
      setActiveTool: (activeTool) => set({ activeTool }),

      applyPreset: (id) => {
        const preset = getPreset(id);
        set({
          materialId: preset.materialId,
          tuning: { ...preset.tuning },
          lighting: { ...preset.lighting },
          geometry: { ...preset.geometry },
          motion: { ...DEFAULT_MOTION, ...preset.motion, playing: true },
          simplifyCurves: false,
        });
      },

      applyLook: (look, source) =>
        set({
          materialId: getMaterial(look.materialId).id,
          tuning: { ...look.tuning },
          lighting: { ...look.lighting },
          geometry: { ...look.geometry },
          ...(source ? { svgSource: source } : {}),
        }),

      applySnapshot: (snapshot, presetId) => {
        const material = getMaterial(snapshot.materialId);
        const preset = presetId ? getPreset(presetId) : null;
        set({
          svg: snapshot.svg,
          svgName: snapshot.svgName,
          svgSource: 'project',
          materialId: material.id,
          tuning: { ...snapshot.tuning },
          lighting: { ...snapshot.lighting },
          geometry: { ...snapshot.geometry },
          motion: { ...DEFAULT_MOTION, ...(preset?.motion ?? {}), playing: true },
          camera: { ...DEFAULT_CAMERA },
          layers: {},
          simplifyCurves: false,
          activeTool: 'select',
        });
      },

      resetStudio: () =>
        set({
          projectName: 'NIHCAS Mark Study',
          projectId: null,
          svg: N_MARK_SVG,
          svgName: 'nihcas-mark.svg',
          svgSource: 'demo',
          ...initialLook(),
        }),
    }),
    {
      name: 'nihcas.studio.v1',
      version: 2,
      partialize: (state) => ({
        // Keep drafts small enough for localStorage. Huge SVGs stay in memory for the session.
        projectName: state.projectName,
        projectId: state.projectId,
        svg: state.svg.length <= 160_000 ? state.svg : N_MARK_SVG,
        svgName: state.svg.length <= 160_000 ? state.svgName : 'nihcas-mark.svg',
        svgSource: state.svg.length <= 160_000 ? state.svgSource : 'demo',
        materialId: state.materialId,
        tuning: state.tuning,
        lighting: state.lighting,
        geometry: state.geometry,
        motion: { type: state.motion.type, duration: state.motion.duration },
        simplifyCurves: state.simplifyCurves,
        repairWinding: state.repairWinding,
      }),
      merge: (persisted, current) => {
        const typed = (persisted ?? {}) as Partial<StudioState>;
        return {
          ...current,
          ...typed,
          camera: current.camera,
          layers: {},
          activeTool: 'select',
          motion: { ...current.motion, ...(typed.motion ?? {}), playing: true },
        };
      },
    },
  ),
);
