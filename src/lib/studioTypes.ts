export type MaterialCategory = 'chrome' | 'glass' | 'clay' | 'acid' | 'foil' | 'metal';

export interface MaterialDef {
  id: string;
  name: string;
  tagline: string;
  category: MaterialCategory;
  color: string;
  metalness: number;
  roughness: number;
  clearcoat: number;
  clearcoatRoughness: number;
  iridescence: number;
  iridescenceIOR: number;
  transmission: number;
  thickness: number;
  ior: number;
  envMapIntensity: number;
  emissive: string;
  emissiveIntensity: number;
  sheen: number;
  swatch: [string, string, string];
}

export interface MaterialTuning {
  roughness: number;
  metalness: number;
  clearcoat: number;
  iridescence: number;
}

export interface GeometryOptions {
  /** Extrusion depth, in SVG units. */
  depth: number;
  /** Bevel size/thickness, in SVG units. */
  bevel: number;
  /** Pushes geometry out along its smooth normals for a softer, inflated form. */
  puff: number;
  /** Curve subdivision used while sampling SVG curves. */
  curveSegments: number;
}

export type LightTemperature = 'neutral' | 'warm' | 'cool';
export type ToneMappingChoice = 'agx' | 'neutral';

export interface LightingSettings {
  /** 0 – 2 */
  key: number;
  /** 0 – 2 */
  fill: number;
  /** 0 – 2 */
  rim: number;
  temp: LightTemperature;
  tone: ToneMappingChoice;
}

export type CameraProjection = 'perspective' | 'ortho';
export type CameraPreset = 'hero' | 'front' | 'top' | 'iso';
export type AspectGuide = 'none' | '16:9' | '1:1' | '9:16' | '4:5';

export interface CameraSettings {
  /** Focal length in millimetres, 24 – 85. */
  lens: number;
  projection: CameraProjection;
  preset: CameraPreset;
  guide: AspectGuide;
}

export type MotionType = 'none' | 'spin' | 'bob' | 'pendulum' | 'spinBob';

export interface MotionSettings {
  type: MotionType;
  /** Loop duration in seconds, 2 – 10. */
  duration: number;
  playing: boolean;
}

export type PanelKey = 'layers' | 'materials' | 'lighting' | 'camera' | 'motion' | 'ai';
export type ModalKey = 'export' | 'export-progress' | 'paywall' | 'svg-repair' | 'shortcuts';
export type StudioTool = 'select' | 'extrude' | 'bevel' | 'inflate' | 'camera';

export interface LayerOverride {
  visible: boolean;
  offset: number;
}

export interface LayerInfo {
  index: number;
  label: string;
  points: number;
  closed: boolean;
  fill: string;
  kind: 'fill' | 'stroke';
}

export interface ModelStats {
  layers: LayerInfo[];
  vertices: number;
  triangles: number;
  bounds: { width: number; height: number; depth: number };
}

export interface PresetDef {
  id: string;
  name: string;
  description: string;
  materialId: string;
  category: MaterialCategory;
  tags: string[];
  premium: boolean;
  tuning: MaterialTuning;
  lighting: LightingSettings;
  geometry: GeometryOptions;
  motion: MotionSettings;
  /** Seed for deterministic CSS poster art. */
  seed: number;
}

export interface LookSnapshot {
  materialId: string;
  tuning: MaterialTuning;
  lighting: LightingSettings;
  geometry: GeometryOptions;
}

export interface StudioSnapshot extends LookSnapshot {
  svg: string;
  svgName: string;
}

export const DEFAULT_GEOMETRY: GeometryOptions = {
  depth: 48,
  bevel: 8,
  puff: 0,
  curveSegments: 12,
};

export const DEFAULT_LIGHTING: LightingSettings = {
  key: 1.5,
  fill: 0.8,
  rim: 1.2,
  temp: 'neutral',
  tone: 'agx',
};

export const DEFAULT_CAMERA: CameraSettings = {
  lens: 42,
  projection: 'perspective',
  preset: 'hero',
  guide: 'none',
};

export const DEFAULT_MOTION: MotionSettings = {
  type: 'spin',
  duration: 6,
  playing: true,
};

export const DEFAULT_TUNING: MaterialTuning = {
  roughness: 0.14,
  metalness: 1,
  clearcoat: 0.6,
  iridescence: 0.2,
};
