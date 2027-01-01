import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { getMaterial, MATERIAL_MAP } from '../lib/materials';
import type { MaterialDef } from '../lib/studioTypes';
import type {
  AspectGuide,
  CameraSettings,
  LightingSettings,
  MaterialTuning,
  MotionSettings,
} from '../lib/studioTypes';
import { clamp } from '../lib/utils';

export interface StageCtx {
  scene: THREE.Scene;
  material: THREE.MeshPhysicalMaterial;
  textures: Map<string, THREE.Texture>;
  add: (mesh: THREE.Mesh) => void;
  lighting: LightingSettings;
}

export type StudioBackdrop = 'violet' | 'obsidian' | 'lilac' | 'mint' | 'transparent';

export interface SharedStageProps {
  /** Increment this (from the tool) whenever geometry/material state changes enough to rebuild the scene. */
  sceneKey: number;
  build: (ctx: StageCtx) => THREE.Group;
  materialId?: string;
  tuning?: MaterialTuning;
  lighting?: LightingSettings;
  motion?: MotionSettings;
  camera?: CameraSettings;
  guide?: AspectGuide;
  /** Rotate the content 180° around Y (front/back flip). */
  flip?: boolean;
  /** Studio backdrop environment. */
  backdrop?: StudioBackdrop;
  baseName?: string;
  onReady?: (api: SharedStageApi) => void;
  className?: string;
  /** Initial rotation [x, y, z] in radians applied on mount (front-facing objects use a slight 3/4 pose). */
  initialRotation?: [number, number, number];
  /** Spin mode: 'turntable' (full 360), 'pendulum' (gentle ±24° sway for front-facing objects), 'gentle-hero' (subtle drift). */
  spinMode?: 'turntable' | 'pendulum' | 'gentle-hero';
}

export interface SharedStageApi {
  exportPng: (opts?: { transparent?: boolean; background?: string; peahenBadge?: boolean }) => Promise<Blob>;
  copyPng: (opts?: { transparent?: boolean; background?: string; peahenBadge?: boolean }) => Promise<boolean>;
  exportMp4: (opts?: { peahenBadge?: boolean }) => Promise<Blob>;
  exportGlb: (compress?: boolean) => Promise<ArrayBuffer>;
  redraw: () => void;
  resize: (width: number, height: number) => void;
  resetCamera: () => void;
  setPlaying: (playing: boolean) => void;
  setBackdrop: (backdrop: StudioBackdrop) => void;
  setSpinMode: (spinMode: SharedStageProps['spinMode']) => void;
  setInitialRotation: (initialRotation: SharedStageProps['initialRotation']) => void;
  readonly canvas: HTMLCanvasElement;
}

const STAGE_BACKDROPS: StudioBackdrop[] = ['violet', 'obsidian', 'lilac', 'mint'];

const VIDEO_FPS = 60;
const VIDEO_SIZE = 1080;
const PNG_SIZE = 3840;

const CAMERA_PRESETS: Record<CameraSettings['preset'], { theta: number; phi: number; zoom: number }> = {
  hero: { theta: -0.58, phi: 1.22, zoom: 1.0 },
  front: { theta: 0, phi: 1.48, zoom: 1.0 },
  top: { theta: 0, phi: 0.2, zoom: 1.06 },
  iso: { theta: 0.78, phi: 1.02, zoom: 1.02 },
};

const FILL_HEX: Record<LightingSettings['temp'], string> = {
  neutral: '#dbe8ff',
  warm: '#ffc47a',
  cool: '#86d4ff',
};
const KEY_HEX: Record<LightingSettings['temp'], string> = {
  neutral: '#fff7ef',
  warm: '#ffe0b0',
  cool: '#e8f4ff',
};
const RIM_HEX: Record<LightingSettings['temp'], string> = {
  neutral: '#ff9bd6',
  warm: '#ff9a5c',
  cool: '#b497ff',
};

export const GUIDE_RATIOS: Record<Exclude<AspectGuide, 'none'>, number> = {
  '16:9': 16 / 9,
  '1:1': 1,
  '9:16': 9 / 16,
  '4:5': 4 / 5,
};

export const BACKDROP_COLORS: Record<StudioBackdrop, { bg: string; glow: string; grid: string }> = {
  violet: { bg: '#1a0d2e', glow: '#4d2c8f', grid: 'rgba(255, 229, 0, 0.10)' },
  obsidian: { bg: '#0b0712', glow: '#2a1450', grid: 'rgba(123, 241, 168, 0.08)' },
  lilac: { bg: '#e9defc', glow: '#c9b2f6', grid: 'rgba(26, 13, 46, 0.12)' },
  mint: { bg: '#d9fbe5', glow: '#7bf1a8', grid: 'rgba(26, 13, 46, 0.10)' },
  transparent: { bg: 'transparent', glow: 'transparent', grid: 'transparent' },
};

/**
 * Normalize a freshly built 3D object so it always frames correctly:
 * 1. Recenters geometry at (0, 0, 0) with the bottom resting just above the contact-shadow plane.
 * 2. Uniformly scales so the largest dimension equals 2.6 world units (keeps huge SVG/text
 *    meshes from exploding the camera).
 * 3. Sets the camera distance from the object's bounding sphere + camera FOV so the object
 *    fills `fill` of the frame, and resets OrbitControls target to the origin.
 *
 * Call this after every mesh build/update so interaction never throws the model out of frame.
 */
export function normalizeAndFitObject(
  root: THREE.Object3D,
  camera: THREE.Camera,
  controls: OrbitControls,
  fill = 0.62,
): boolean {
  root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(root);
  if (box.isEmpty()) return false;

  const size = box.getSize(new THREE.Vector3());
  // Reflexive guard: degenerate meshes (0×0×0) can never be framed.
  if (size.lengthSq() < 1e-6) {
    console.warn('NIHCAS stage: degenerate bounding box — object is not visible.', size);
    return false;
  }

  // Uniformly scale so the largest dimension equals 2.6 world units.
  const center = box.getCenter(new THREE.Vector3());
  const maxDim = Math.max(size.x, size.y, size.z, 0.0001);
  const factor = 2.6 / maxDim;
  const previousPosition = root.position.clone();
  root.scale.multiplyScalar(factor);
  // Translate AFTER scaling so the object's world centre lands exactly on the
  // origin (translating by the pre-scale centre leaves extruded/Z-centred art
  // stranded tens of units in front of the camera).
  root.position.set(
    -(center.x - previousPosition.x) * factor,
    -(center.y - previousPosition.y) * factor,
    -(center.z - previousPosition.z) * factor,
  );

  // Recompute bounding sphere after recentering/scale for the camera distance.
  root.updateMatrixWorld(true);
  box.setFromObject(root);
  const sphere = box.getBoundingSphere(new THREE.Sphere());
  const radius = Math.max(sphere.radius, 0.0001);

  // Exact camera distance from fov so the sphere fills `fill` of the vertical frame.
  const persp = camera as THREE.PerspectiveCamera;
  const fovRad = THREE.MathUtils.degToRad(persp.fov);
  const dist = clamp((radius / Math.sin(fovRad / 2)) * (1 / fill), 4.4, 22);

  controls.target.set(0, 0, 0);
  const current = new THREE.Spherical().setFromVector3(persp.position);
  // If the camera was never positioned yet (Spherical of origin => phi=0), fall
  // back to a pleasant 3/4 hero angle instead of looking straight down.
  const safePhi = current.radius > 1e-4 ? current.phi : 1.2;
  const safeTheta = current.radius > 1e-4 ? current.theta : -0.55;
  persp.position.setFromSpherical(new THREE.Spherical(dist, safePhi, safeTheta));
  persp.lookAt(0, 0, 0);
  controls.update();
  return true;
}

/** Soft grounded contact shadow drawn beneath the model so it feels physically weighted. */
function makeContactShadow(): THREE.Mesh {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(128, 128, 6, 128, 128, 126);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.55)');
  grad.addColorStop(0.45, 'rgba(0, 0, 0, 0.22)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(4.6, 2.6),
    new THREE.MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false, toneMapped: false }),
  );
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = -0.02;
  mesh.renderOrder = -1;
  return mesh;
}

export const STAGE_MATERIALS: Array<{
  id: MaterialDef['id'];
  name: string;
  category: MaterialDef['category'];
  swatch: [string, string, string];
}> = Object.values(MATERIAL_MAP).map((m) => ({
  id: m.id,
  name: m.name,
  category: m.category,
  swatch: m.swatch,
}));

function createPbrMaterial(def: MaterialDef, tuning: MaterialTuning): THREE.MeshPhysicalMaterial {
  const isGlass = def.transmission > 0.02;
  return new THREE.MeshPhysicalMaterial({
    color: def.color,
    metalness: clamp(tuning.metalness, 0, 1),
    roughness: clamp(tuning.roughness, 0.02, 1),
    clearcoat: clamp(tuning.clearcoat, 0, 1),
    clearcoatRoughness: def.clearcoatRoughness,
    iridescence: clamp(tuning.iridescence, 0, 1),
    iridescenceIOR: def.iridescenceIOR,
    transmission: def.transmission,
    thickness: def.thickness,
    ior: def.ior,
    envMapIntensity: def.envMapIntensity,
    emissive: new THREE.Color(def.emissive),
    emissiveIntensity: def.emissiveIntensity,
    sheen: def.sheen,
    sheenColor: new THREE.Color('#ffd7ec'),
    sheenRoughness: 0.55,
    transparent: isGlass,
    opacity: 1,
    side: THREE.DoubleSide,
  });
}

function loadTexture(url: string): Promise<THREE.Texture> {
  return new Promise((resolve, reject) => {
    const loader = new THREE.TextureLoader();
    loader.load(url, (tex) => { tex.colorSpace = THREE.SRGBColorSpace; resolve(tex); }, undefined, reject);
  });
}

function drawPeahenBadge(ctx: CanvasRenderingContext2D, x: number, y: number, size: number): void {
  const rows = [
    '................',
    '.....#.#.#......',
    '......###.......',
    '.....#####......',
    '......###.......',
    '......###.......',
    '.....#####......',
    '....#######.....',
    '...#########....',
    '..###########...',
    '.#############..',
    '..############..',
    '...##########...',
    '....###..###....',
    '.....#....#.....',
    '....##....##....',
  ];
  const cell = size / 16;
  ctx.fillStyle = '#ffe500';
  ctx.strokeStyle = '#000';
  ctx.lineWidth = Math.max(0.5, cell * 0.08);
  rows.forEach((row, ry) => {
    [...row].forEach((ch, cx) => {
      if (ch === '#') {
        const px = x + cx * cell;
        const py = y + ry * cell;
        ctx.fillRect(px, py, cell, cell);
        ctx.strokeRect(px, py, cell, cell);
      }
    });
  });
}

function guideCss(guide: string): CSSProperties {
  const ratio = GUIDE_RATIOS[guide as keyof typeof GUIDE_RATIOS];
  if (!ratio) return {};
  return {
    width: `min(86cqw, calc(80cqh * ${ratio}))`,
    aspectRatio: `${ratio}`,
  };
}

export function SharedStage({
  sceneKey,
  build,
  materialId = 'bubblegum-chrome',
  tuning,
  lighting = {
    key: 1.5,
    fill: 0.8,
    rim: 1.2,
    temp: 'neutral' as const,
    tone: 'agx' as const,
  },
  motion = { type: 'spin', duration: 6, playing: true },
  camera = { lens: 42, projection: 'perspective' as const, preset: 'hero' as const, guide: 'none' as const },
  guide = 'none',
  flip = false,
  backdrop = 'violet' as const,
  baseName = 'nihcas',
  onReady,
  className,
  spinMode,
  initialRotation,
}: SharedStageProps) {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const apiRef = useRef<SharedStageApi | null>(null);
  const rafRef = useRef<number | null>(null);
  const syncRef = useRef<(() => void) | null>(null);
  const buildRef = useRef(build);
  buildRef.current = build;
  const [playing, setPlaying] = useState(motion.playing);
  const [stageBackdrop, setStageBackdrop] = useState<StudioBackdrop>(backdrop);
  const [stageSpinMode, setStageSpinMode] = useState<SharedStageProps['spinMode']>(spinMode);
  const [stageInitialRotation, setStageInitialRotation] = useState<SharedStageProps['initialRotation']>(initialRotation);
  useEffect(() => {
    setPlaying(motion.playing);
  }, [motion.playing]);
  useEffect(() => {
    setStageBackdrop(backdrop);
  }, [backdrop]);
  useEffect(() => {
    setStageSpinMode(spinMode);
  }, [spinMode]);
  useEffect(() => {
    setStageInitialRotation(initialRotation);
  }, [initialRotation]);
  const propsRef = useRef<{
    materialId: string;
    tuning: MaterialTuning | undefined;
    lighting: LightingSettings;
    motion: MotionSettings;
    camera: CameraSettings;
    guide: AspectGuide;
    baseName: string;
    flip: boolean;
    backdrop: StudioBackdrop;
    spinMode: SharedStageProps['spinMode'];
    initialRotation: SharedStageProps['initialRotation'];
  }>({ materialId, tuning, lighting, motion: { ...motion, playing }, camera, guide, baseName, flip: false, backdrop, spinMode, initialRotation });
  propsRef.current = {
    materialId,
    tuning,
    lighting,
    motion: { ...motion, playing },
    camera,
    guide,
    baseName,
    flip,
    backdrop: stageBackdrop,
    spinMode: stageSpinMode,
    initialRotation: stageInitialRotation,
  };

  // ── Scene lifecycle: rebuilt whenever sceneKey changes ───────────────
  useEffect(() => {
    const canvas = canvasRef.current;
    const wrapper = wrapperRef.current;
    if (!canvas || !wrapper) return;

    const def = getMaterial(propsRef.current.materialId);
    const baseTuning = propsRef.current.tuning ?? {
      roughness: 0.14,
      metalness: 1,
      clearcoat: 0.6,
      iridescence: 0.2,
    };
    const material = createPbrMaterial(def, baseTuning);
    const textures = new Map<string, THREE.Texture>();

    const renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: true,
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = propsRef.current.lighting.tone === 'neutral' ? THREE.NeutralToneMapping : THREE.AgXToneMapping;
    renderer.toneMappingExposure = 1.38;
    renderer.setClearColor(0x000000, 0);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(BACKDROP_COLORS[propsRef.current.backdrop].bg);
    const pmrem = new THREE.PMREMGenerator(renderer);
    pmrem.compileEquirectangularShader();

    const fov = (() => {
      const lens = propsRef.current.camera.lens;
      return (2 * Math.atan(36 / (2 * Math.max(12, lens))) * 180) / Math.PI;
    })();
    const perspectiveCamera = new THREE.PerspectiveCamera(fov, 1, 0.1, 80);
    const orthoCamera = new THREE.OrthographicCamera(-3, 3, 3, -3, 0.1, 80);
    let activeCamera: THREE.Camera =
      propsRef.current.camera.projection === 'ortho' ? orthoCamera : perspectiveCamera;

    const controls = new OrbitControls(activeCamera, canvas);
    controls.enableDamping = true;
    controls.dampingFactor = 0.085;
    controls.enablePan = false;
    controls.rotateSpeed = 0.82;
    controls.zoomSpeed = 0.75;
    controls.minDistance = 3.6;
    controls.maxDistance = 22;
    controls.minPolarAngle = 0.06;
    controls.maxPolarAngle = Math.PI - 0.06;
    controls.autoRotateSpeed = 1.1;

    // Idle pointer-parallax: subtle tilt of the model toward the cursor.
    let pointerX = 0;
    let pointerY = 0;
    canvas.addEventListener('pointermove', (event) => {
      const rect = canvas.getBoundingClientRect();
      pointerX = ((event.clientX - rect.left) / rect.width) * 2 - 1;
      pointerY = ((event.clientY - rect.top) / rect.height) * 2 - 1;
      dirty = true;
      startLoop();
    });

    const keyLight = new THREE.DirectionalLight('#ffffff', 3);
    const fillLight = new THREE.DirectionalLight('#ffffff', 1.5);
    const rimLight = new THREE.DirectionalLight('#ff9bd6', 2);
    const hemiLight = new THREE.HemisphereLight('#ffffff', '#3a235c', 0.55);
    keyLight.position.set(-4.5, 5, 6);
    fillLight.position.set(5.5, 1.2, 5);
    rimLight.position.set(0.5, 3.6, -6);
    scene.add(keyLight, fillLight, rimLight, hemiLight);

    // Soft grounded contact shadow beneath the model.
    const contactShadow = makeContactShadow();
    scene.add(contactShadow);

    const modelRoot = new THREE.Group();
    const motionGroup = new THREE.Group();
    const meshGroup = new THREE.Group();
    motionGroup.add(meshGroup);
    modelRoot.add(motionGroup);
    scene.add(modelRoot);

    let envTarget: THREE.WebGLRenderTarget | null = null;
    let meshes: THREE.Mesh[] = [];
    let lastFrame = 0;
    let motionTime = 0;
    let interacting = false;
    let interactionSettleAt = 0;
    let cameraTween: { elapsed: number; duration: number; from: any; to: any } | null = null;
    let dirty = true;
    let exporting = false;
    let visible = true;
    let cssWidth = 1;
    let cssHeight = 1;

    const ctx: StageCtx = {
      scene,
      material,
      textures,
      add: (mesh) => {
        // Preserve the builder's group hierarchy (spools, particles, etc. animate
        // their groups). Only attach stray parentless meshes directly.
        if (!mesh.parent) meshGroup.add(mesh);
        if (!meshes.includes(mesh)) meshes.push(mesh);
      },
      lighting: propsRef.current.lighting,
    };

    // Build tool geometry.
    let root: THREE.Group | null = null;
    try {
      root = buildRef.current(ctx);
      if (root && root.parent !== meshGroup) meshGroup.add(root);
    } catch (err) {
      console.warn('NIHCAS stage build failed:', err);
    }

    // Collect every mesh (including builders that never call ctx.add) so
    // export and cleanup work for all 13 tools.
    meshGroup.traverse((object) => {
      if (object instanceof THREE.Mesh && !meshes.includes(object)) meshes.push(object);
    });

    // Guard: a 3D stage can never render an empty scene.
    const rawBox = new THREE.Box3().setFromObject(meshGroup);
    const rawSize = rawBox.getSize(new THREE.Vector3());
    if (rawBox.isEmpty() || rawSize.lengthSq() < 1e-6) {
      console.warn('NIHCAS stage: builder produced an empty/degenerate mesh — adding fallback geometry.');
      const fallback = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 1), material);
      meshGroup.add(fallback);
      meshes.push(fallback);
    }

    function applyLighting() {
      const p = propsRef.current;
      const light = p.lighting;
      keyLight.color.set(KEY_HEX[light.temp]);
      fillLight.color.set(FILL_HEX[light.temp]);
      rimLight.color.set(RIM_HEX[light.temp]);
      // Always-on studio floors so SwiftShader / headless meshes never render black.
      keyLight.intensity = Math.max(3.4, 0.25 + light.key * 2.2);
      fillLight.intensity = Math.max(1.9, 0.15 + light.fill * 1.45);
      rimLight.intensity = Math.max(2.2, 0.2 + light.rim * 2.6);
      hemiLight.intensity = Math.max(1.25, 0.35 + light.fill * 0.4);
      hemiLight.color.set(light.temp === 'warm' ? '#ffe4c4' : light.temp === 'cool' ? '#cfe8ff' : '#ffffff');
      hemiLight.groundColor.set(light.temp === 'warm' ? '#4a2a3a' : light.temp === 'cool' ? '#203050' : '#2a1848');
      renderer.toneMapping = light.tone === 'neutral' ? THREE.NeutralToneMapping : THREE.AgXToneMapping;
      scene.background = new THREE.Color(BACKDROP_COLORS[p.backdrop].bg);
      scene.environmentIntensity = 1.45;
      dirty = true;
    }

    function bakeEnvironment() {
      const light = propsRef.current.lighting;
      const envScene = new THREE.Scene();
      envScene.background = new THREE.Color('#30204c');
      const panels: Array<{ hex: string; intensity: number; w: number; h: number; x: number; y: number; z: number }> = [
        { hex: KEY_HEX[light.temp], intensity: 3.4 * light.key + 0.8, w: 5.5, h: 4.2, x: -4.6, y: 4.2, z: 5.6 },
        { hex: FILL_HEX[light.temp], intensity: 2.4 * light.fill + 0.5, w: 4.8, h: 4.6, x: 5.6, y: 1.3, z: 4.4 },
        { hex: RIM_HEX[light.temp], intensity: 2.8 * light.rim + 0.5, w: 6.4, h: 1.8, x: 0.4, y: 3.3, z: -5.6 },
        { hex: '#ffffff', intensity: 3.2 + light.key * 1.0, w: 0.7, h: 4.4, x: -5.0, y: 2.4, z: 1.6 },
        { hex: RIM_HEX[light.temp], intensity: 2.4 * light.rim, w: 0.8, h: 3.8, x: 5.2, y: 2.2, z: -2.0 },
        { hex: '#7f5cc4', intensity: 0.9 + light.fill * 0.5, w: 12, h: 12, x: 0, y: -4.8, z: 0 },
        { hex: '#ffe500', intensity: 0.85 + light.key * 0.5, w: 1.4, h: 1.4, x: 3.2, y: -1.8, z: 4.8 },
      ];
      for (const panel of panels) {
        const mesh = new THREE.Mesh(
          new THREE.PlaneGeometry(panel.w, panel.h),
          new THREE.MeshBasicMaterial({
            color: new THREE.Color(panel.hex).multiplyScalar(panel.intensity),
            side: THREE.DoubleSide,
            toneMapped: false,
          }),
        );
        mesh.position.set(panel.x, panel.y, panel.z);
        mesh.lookAt(0, 0, 0);
        envScene.add(mesh);
      }
      const nextTarget = pmrem.fromScene(envScene, 0.035, 0.1, 60);
      if (envTarget) envTarget.dispose();
      envTarget = nextTarget;
      scene.environment = nextTarget.texture;
      envScene.traverse((object) => {
        if (object instanceof THREE.Mesh) {
          object.geometry.dispose();
          (object.material as THREE.Material).dispose();
        }
      });
      dirty = true;
    }

    function baseDistance(): number {
      const lens = propsRef.current.camera.lens;
      const fov = THREE.MathUtils.degToRad((2 * Math.atan(36 / (2 * Math.max(12, lens))) * 180) / Math.PI);
      return clamp((2.3 / Math.sin(fov / 2)) * 1.14, 4.4, 17);
    }

    function updateCameraProjection() {
      const lens = propsRef.current.camera.lens;
      const fov = (2 * Math.atan(36 / (2 * Math.max(12, lens))) * 180) / Math.PI;
      const aspect = cssWidth / Math.max(1, cssHeight);
      if (perspectiveCamera) {
        (perspectiveCamera as THREE.PerspectiveCamera).fov = fov;
        perspectiveCamera.aspect = aspect;
        perspectiveCamera.updateProjectionMatrix();
      }
      const frustumHeight = 2 * baseDistance() * Math.tan(THREE.MathUtils.degToRad(fov / 2)) * 0.92;
      orthoCamera.top = frustumHeight / 2;
      orthoCamera.bottom = -frustumHeight / 2;
      orthoCamera.left = (-frustumHeight / 2) * aspect;
      orthoCamera.right = (frustumHeight / 2) * aspect;
      orthoCamera.updateProjectionMatrix();
    }

    function applyCamera() {
      const p = propsRef.current;
      const nextCamera = p.camera.projection === 'ortho' ? orthoCamera : perspectiveCamera;
      const angles = CAMERA_PRESETS[p.camera.preset];
      const targetRadius = baseDistance() * angles.zoom;
      const current = new THREE.Spherical().setFromVector3(activeCamera.position);
      if (current.radius < 1e-4) {
        current.set(targetRadius, angles.phi, angles.theta);
        activeCamera.position.setFromSpherical(current).add(controls.target);
      }
      let toTheta = angles.theta;
      while (toTheta - current.theta > Math.PI) toTheta -= Math.PI * 2;
      while (toTheta - current.theta < -Math.PI) toTheta += Math.PI * 2;
      cameraTween = {
        elapsed: 0,
        duration: 0.42,
        from: { radius: current.radius, phi: current.phi, theta: current.theta },
        to: { radius: targetRadius, phi: angles.phi, theta: toTheta },
      };
      if (nextCamera instanceof THREE.OrthographicCamera) (nextCamera as THREE.OrthographicCamera).zoom = 1;
      activeCamera = nextCamera;
      controls.object = nextCamera;
      updateCameraProjection();
      dirty = true;
    }

    function applyMotion(progress: number) {
      const p = ((progress % 1) + 1) % 1;
      const twoPi = Math.PI * 2;
      motionGroup.position.set(0, 0, 0);
      motionGroup.rotation.set(0, 0, 0);

      // Initial front-biased 3/4 pose applied on mount (before animation).
      const ir = propsRef.current.initialRotation;
      if (ir) {
        motionGroup.rotation.x = ir[0];
        motionGroup.rotation.y = ir[1];
        motionGroup.rotation.z = ir[2];
      }

      switch (propsRef.current.spinMode) {
        case 'pendulum': {
          // Gentle ±24° sway around Y so front-facing objects never turn
          // edge-on, plus a subtle breathing float.
          const sway = Math.sin(p * twoPi) * 0.42;
          const breath = Math.sin(p * twoPi * 1.4) * 0.05;
          motionGroup.rotation.y = (ir ? ir[1] : 0) + sway;
          motionGroup.rotation.x = (ir ? ir[0] : 0) + breath;
          motionGroup.rotation.z = (ir ? ir[2] : 0);
          break;
        }
        case 'gentle-hero': {
          const drift = Math.sin(p * twoPi) * 0.12;
          motionGroup.rotation.y = (ir ? ir[1] : 0) + drift;
          motionGroup.rotation.x = (ir ? ir[0] : 0) + Math.sin(p * twoPi * 0.7) * 0.04;
          motionGroup.rotation.z = (ir ? ir[2] : 0);
          break;
        }
        case 'turntable':
        default: {
          switch (propsRef.current.motion.type) {
            case 'spin':
              motionGroup.rotation.y = (ir ? ir[1] : 0) + p * twoPi;
              break;
            case 'bob':
              motionGroup.position.y = Math.sin(p * twoPi) * 0.18;
              break;
            case 'pendulum':
              motionGroup.rotation.z = Math.sin(p * twoPi) * 0.3;
              break;
            case 'spinBob':
              motionGroup.rotation.y = (ir ? ir[1] : 0) + p * twoPi;
              motionGroup.position.y = Math.sin(p * twoPi * 2) * 0.12;
              break;
            default:
              break;
          }
          break;
        }
      }
      if (propsRef.current.flip) motionGroup.rotation.y += Math.PI;
      // Idle pointer-parallax tilt (subtle, only when not orbiting).
      if (!interacting) {
        motionGroup.rotation.x += pointerY * 0.06;
        motionGroup.rotation.y += pointerX * 0.06;
      }
    }

    function renderOnce(now: number, advance: boolean) {
      const p = propsRef.current;
      const dt = lastFrame ? Math.min(0.06, (now - lastFrame) / 1000) : 0;
      lastFrame = now;
      if (cameraTween) {
        cameraTween.elapsed += dt;
        const progress = clamp(cameraTween.elapsed / Math.max(0.001, cameraTween.duration), 0, 1);
        const f = 1 - Math.pow(1 - progress, 3);
        const sph = new THREE.Spherical(
          THREE.MathUtils.lerp(cameraTween.from.radius, cameraTween.to.radius, f),
          THREE.MathUtils.lerp(cameraTween.from.phi, cameraTween.to.phi, f),
          THREE.MathUtils.lerp(cameraTween.from.theta, cameraTween.to.theta, f),
        );
        activeCamera.position.setFromSpherical(sph).add(controls.target);
        activeCamera.lookAt(controls.target);
        if (progress >= 1) {
          cameraTween = null;
          controls.update();
        }
      } else {
        controls.update();
      }
      if (advance && p.motion.playing && !exporting) {
        motionTime = (motionTime + dt) % Math.max(0.1, p.motion.duration);
      }
      applyMotion(motionTime / Math.max(0.1, p.motion.duration));
      renderer.render(scene, activeCamera);
      dirty = false;
      lastFrame = now;
    }

    function tick(now: number) {
      rafRef.current = null;
      if (!visible) return;
      renderOnce(now, true);
      const spinning = !exporting && propsRef.current.motion.playing && propsRef.current.motion.type !== 'none';
      const settling = performance.now() < interactionSettleAt;
      const tweening = cameraTween !== null;
      if (!exporting && (spinning || interacting || settling || tweening || dirty)) {
        rafRef.current = requestAnimationFrame(tick);
      } else {
        lastFrame = 0;
      }
    }

    function startLoop() {
      if (rafRef.current !== null || !visible || exporting) return;
      lastFrame = 0;
      rafRef.current = requestAnimationFrame(tick);
    }

    function resize(width: number, height: number) {
      cssWidth = Math.max(1, Math.floor(width));
      cssHeight = Math.max(1, Math.floor(height));
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.setSize(cssWidth, cssHeight, false);
      updateCameraProjection();
      dirty = true;
      startLoop();
    }

    // ── Export ─────────────────────────────────────────────────────────
    function beginExport(width: number, height: number, opaque: boolean, background: string) {
      exporting = true;
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      renderer.setPixelRatio(1);
      renderer.setSize(width, height, false);
      updateCameraProjection();
      scene.background = opaque ? new THREE.Color(background) : null;
      renderer.setClearColor(opaque ? new THREE.Color(background) : 0x000000, opaque ? 1 : 0);
      renderer.render(scene, activeCamera);
    }

    function endExport() {
      scene.background = null;
      renderer.setClearColor(0x000000, 0);
      exporting = false;
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.setSize(cssWidth, cssHeight, false);
      updateCameraProjection();
      dirty = true;
      lastFrame = 0;
      startLoop();
    }

    async function exportPng(opts: { transparent?: boolean; background?: string; peahenBadge?: boolean } = {}) {
      const transparent = opts.transparent ?? false;
      const background = opts.background ?? '#1a0d2e';
      const badge = opts.peahenBadge ?? false;
      const w = PNG_SIZE;
      const h = PNG_SIZE;
      beginExport(w, h, !transparent, background);
      try {
        applyMotion(motionTime / Math.max(0.1, propsRef.current.motion.duration));
        renderer.render(scene, activeCamera);
        if (badge) {
          const ctx2d = canvas!.getContext('2d');
          if (ctx2d) {
            ctx2d.save();
            drawPeahenBadge(ctx2d, w - 70, h - 70, 60);
            ctx2d.restore();
          }
        }
        const blob = await new Promise<Blob | null>((resolve) => canvas!.toBlob(resolve, 'image/png'));
        if (!blob) throw new Error('The browser could not encode this PNG.');
        return blob;
      } finally {
        endExport();
      }
    }

    async function copyPng(opts: { transparent?: boolean; background?: string; peahenBadge?: boolean } = {}) {
      try {
        const blob = await exportPng(opts);
        await navigator.clipboard.write([new ClipboardItem({ [blob.type]: blob })]);
        return true;
      } catch {
        return false;
      }
    }

    async function exportGlb(compress = false) {
      exporting = true;
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      const exporter = new GLTFExporter();
      try {
        const visibleMeshes = meshes.filter((m) => m.visible);
        if (visibleMeshes.length === 0) throw new Error('Add at least one visible shape before exporting.');
        const result = await exporter.parseAsync(meshGroup, {
          binary: true,
          onlyVisible: true,
          truncateDrawRange: true,
        });
        if (!(result instanceof ArrayBuffer)) throw new Error('GLB export failed.');
        let buffer = result;
        if (compress) {
          try {
            const { compressGlb } = await import('../lib/glb');
            const compressed = await compressGlb(buffer);
            if (compressed.byteLength > 0 && compressed.byteLength < buffer.byteLength) buffer = compressed;
          } catch {
            // keep uncompressed
          }
        }
        return buffer;
      } finally {
        exporting = false;
        dirty = true;
        lastFrame = 0;
        startLoop();
      }
    }

    async function exportMp4(opts: { peahenBadge?: boolean } = {}) {
      const badge = opts.peahenBadge ?? false;
      beginExport(VIDEO_SIZE, VIDEO_SIZE, true, '#1a0d2e');
      const duration = Math.max(0.1, propsRef.current.motion.duration);
      const totalFrames = Math.max(1, Math.round(duration * VIDEO_FPS));
      try {
        const hasWebCodecs = typeof window !== 'undefined' && 'VideoEncoder' in window && 'VideoFrame' in window;
        if (hasWebCodecs) {
          const { Output, Mp4OutputFormat, BufferTarget, CanvasSource, Quality } = await import('mediabunny');
          const target = new BufferTarget();
          const output = new Output({ format: new Mp4OutputFormat({ fastStart: 'in-memory' }), target });
          const source = new CanvasSource(canvas!, {
            codec: 'avc',
            quality: new Quality({ bitrate: 9_000_000 }),
            keyFrameInterval: 2,
          });
          output.addVideoTrack(source, { frameRate: VIDEO_FPS });
          await output.start();
          for (let frame = 0; frame < totalFrames; frame += 1) {
            const time = frame / VIDEO_FPS;
            const normalized = ((time / duration) % 1 + 1) % 1;
            applyMotion(normalized);
            renderer.render(scene, activeCamera);
            if (badge && frame === 0) {
              const ctx2d = canvas!.getContext('2d');
              if (ctx2d) {
                ctx2d.save();
                drawPeahenBadge(ctx2d, VIDEO_SIZE - 70, VIDEO_SIZE - 70, 60);
                ctx2d.restore();
              }
            }
            await source.add(time, 1 / VIDEO_FPS);
          }
          source.close();
          await output.finalize();
          const buffer = target.buffer;
          if (!buffer) throw new Error('The video encoder returned an empty file.');
          return new Blob([buffer], { type: 'video/mp4' });
        }
        const mime = ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'].find((t) =>
          typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(t),
        );
        if (!mime || typeof canvas!.captureStream !== 'function') {
          throw new Error('This browser cannot record video.');
        }
        const stream = canvas!.captureStream(0);
        const track = stream.getVideoTracks()[0] as CanvasCaptureMediaStreamTrack | undefined;
        if (!track) throw new Error('The browser refused to capture the viewport for video.');
        const recorder = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 9_000_000 });
        const chunks: Blob[] = [];
        recorder.ondataavailable = (event) => {
          if (event.data && event.data.size > 0) chunks.push(event.data);
        };
        const finished = new Promise<Blob>((resolve, reject) => {
          recorder.onstop = () => resolve(new Blob(chunks, { type: mime.split(';')[0] || 'video/webm' }));
          recorder.onerror = () => reject(new Error('The browser recorder failed while capturing the loop.'));
        });
        recorder.start();
        for (let frame = 0; frame < totalFrames; frame += 1) {
          const time = frame / VIDEO_FPS;
          const normalized = ((time / duration) % 1 + 1) % 1;
          applyMotion(normalized);
          renderer.render(scene, activeCamera);
          track.requestFrame?.();
          await new Promise((resolve) => setTimeout(resolve, 1000 / VIDEO_FPS));
        }
        recorder.stop();
        return await finished;
      } finally {
        endExport();
      }
    }

    const rect = wrapper.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) resize(rect.width, rect.height);

    applyLighting();
    // Bake the studio softbox env synchronously — metallic meshes must never
    // wait for an async environment or render pure black.
    bakeEnvironment();

    // Prime the camera at the preset angles BEFORE fitting so the fit preserves
    // a three-quarter hero view instead of looking straight down from phi=0.
    {
      const angles = CAMERA_PRESETS[propsRef.current.camera.preset];
      const framed = baseDistance() * angles.zoom;
      activeCamera.position
        .setFromSpherical(new THREE.Spherical(framed, angles.phi, angles.theta))
        .add(controls.target);
      activeCamera.lookAt(controls.target);
      updateCameraProjection();
      controls.update();
    }

    // Fit the camera to the built mesh so it never vanishes off-screen after interaction.
    motionGroup.position.set(0, 0, 0);
    motionGroup.rotation.set(0, 0, 0);
    meshGroup.position.set(0, 0, 0);
    meshGroup.scale.set(1, 1, 1);
    const fitted = normalizeAndFitObject(meshGroup, activeCamera, controls, 0.7);
    cameraTween = null; // hold the fitted framing; don't let the preset tween pull it away
    dirty = true;
    if (!fitted) {
      // Last-resort framing so the canvas is never blank.
      const angles = CAMERA_PRESETS[propsRef.current.camera.preset];
      activeCamera.position
        .setFromSpherical(new THREE.Spherical(baseDistance(), angles.phi, angles.theta))
        .add(controls.target);
      activeCamera.lookAt(controls.target);
      controls.update();
    }

    const fittedPosition = activeCamera.position.clone();
    const fittedTarget = controls.target.clone();

    // Synchronous first frame + two follow-up frames so even idle/paused stages
    // always paint after layout/resize has settled.
    renderOnce(performance.now(), false);
    requestAnimationFrame(() => renderOnce(performance.now(), false));
    requestAnimationFrame(() => renderOnce(performance.now(), false));

    const resizeObserver = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const { width, height } = entry.contentRect;
      if (width > 0 && height > 0) resize(width, height);
    });
    resizeObserver.observe(wrapper);

    controls.addEventListener('change', () => {
      interacting = true;
      interactionSettleAt = performance.now() + 700;
      dirty = true;
      startLoop();
    });
    controls.addEventListener('start', () => {
      interacting = true;
      startLoop();
    });

    startLoop();

    let lastCameraSig = JSON.stringify(propsRef.current.camera);
    syncRef.current = () => {
      const p = propsRef.current;
      applyLighting();
      bakeEnvironment();
      const nextCameraSig = JSON.stringify(p.camera);
      if (nextCameraSig !== lastCameraSig) {
        lastCameraSig = nextCameraSig;
        applyCamera();
      }
      dirty = true;
      startLoop();
    };

    const api: SharedStageApi = {
      exportPng,
      copyPng,
      exportMp4,
      exportGlb,
      redraw: () => {
        dirty = true;
        startLoop();
      },
      resize,
      resetCamera: () => {
        cameraTween = null;
        activeCamera.position.copy(fittedPosition);
        controls.target.copy(fittedTarget);
        activeCamera.lookAt(fittedTarget);
        controls.update();
        interacting = false;
        dirty = true;
        lastFrame = 0;
        startLoop();
      },
      setPlaying: (next: boolean) => {
        propsRef.current = {
          ...propsRef.current,
          motion: { ...propsRef.current.motion, playing: next },
        };
        dirty = true;
        lastFrame = 0;
        startLoop();
      },
      setBackdrop: (next: StudioBackdrop) => {
        propsRef.current = { ...propsRef.current, backdrop: next };
        applyLighting();
        startLoop();
      },
      setSpinMode: (next: SharedStageProps['spinMode']) => {
        propsRef.current = { ...propsRef.current, spinMode: next };
        dirty = true;
        startLoop();
      },
      setInitialRotation: (next: SharedStageProps['initialRotation']) => {
        propsRef.current = { ...propsRef.current, initialRotation: next };
        dirty = true;
        startLoop();
      },
      get canvas() {
        return canvas;
      },
    };
    apiRef.current = api;
    onReady?.(api);

    return () => {
      resizeObserver.disconnect();
      controls.dispose();
      const disposedGeometries = new Set<THREE.BufferGeometry>();
      const disposedMaterials = new Set<THREE.Material>();
      meshGroup.traverse((object) => {
        if (object instanceof THREE.Mesh) {
          if (object.geometry && !disposedGeometries.has(object.geometry)) {
            disposedGeometries.add(object.geometry);
            object.geometry.dispose();
          }
          const mats = Array.isArray(object.material) ? object.material : [object.material];
          for (const mat of mats) {
            if (mat && !disposedMaterials.has(mat)) {
              disposedMaterials.add(mat);
              mat.dispose();
            }
          }
        }
      });
      meshes.forEach((m) => {
        if (m.geometry && !disposedGeometries.has(m.geometry)) {
          disposedGeometries.add(m.geometry);
          m.geometry.dispose();
        }
      });
      if (!disposedMaterials.has(material)) material.dispose();
      envTarget?.dispose();
      pmrem.dispose();
      renderer.dispose();
      textures.forEach((t) => t.dispose());
      syncRef.current = null;
      rafRef.current !== null && cancelAnimationFrame(rafRef.current);
    };
  }, [sceneKey]);

  // Non-geometry prop changes just flag a redraw.
  useEffect(() => {
    if (syncRef.current) syncRef.current();
    else apiRef.current?.redraw();
  }, [materialId, tuning, lighting, motion, camera, guide, flip, backdrop, spinMode, initialRotation]);

  const togglePlaying = useCallback(() => {
    setPlaying((prev) => {
      const next = !prev;
      apiRef.current?.setPlaying(next);
      return next;
    });
  }, []);

  const resetCamera = useCallback(() => {
    apiRef.current?.resetCamera();
  }, []);

  const changeBackdrop = useCallback((next: StudioBackdrop) => {
    setStageBackdrop(next);
    apiRef.current?.setBackdrop(next);
  }, []);

  const changeSpinMode = useCallback((next: SharedStageProps['spinMode']) => {
    setStageSpinMode(next);
    apiRef.current?.setSpinMode(next);
  }, []);

  const changeInitialRotation = useCallback((next: SharedStageProps['initialRotation']) => {
    setStageInitialRotation(next);
    apiRef.current?.setInitialRotation(next);
  }, []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.tagName === 'BUTTON' ||
          target.tagName === 'A' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      if (event.key.toLowerCase() === 'r') {
        event.preventDefault();
        resetCamera();
      } else if (event.code === 'Space' || event.key === ' ') {
        event.preventDefault();
        togglePlaying();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [resetCamera, togglePlaying]);

  const css = guideCss(guide);
  return (
    <div
      ref={wrapperRef}
      className={className ? `shared-stage ${className}` : 'shared-stage'}
      style={{ position: 'relative', width: '100%', height: '100%', minHeight: 260, ...css } as CSSProperties }
    >
      <canvas ref={canvasRef} className="shared-stage__canvas" aria-label="3D stage" />
      {guide !== 'none' && (
        <div className="shared-stage__guide" style={css} aria-hidden="true">
          <span className="stage-safe-pill bg-[#140a24]/85 text-[#7BF1A8] border border-[#7BF1A8]/60 font-bold px-2.5 py-0.5 font-mono text-[11px]">
            {guide.toUpperCase()} SAFE FRAME
          </span>
        </div>
      )}
      <div className="stage-microbar" role="toolbar" aria-label="Stage controls">
        <button type="button" className="stage-microbar__btn" title="Reset camera (R)" onClick={resetCamera}>
          <svg viewBox="0 0 16 16" width="13" height="13" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
            <path d="M3.2 8a4.8 4.8 0 1 0 1.4-3.4" />
            <path d="M2.4 2.8v2.9h2.9" />
          </svg>
          <span>Reset Cam (R)</span>
        </button>
        <button
          type="button"
          className="stage-microbar__btn"
          title="Pause / play loop (Space)"
          aria-pressed={!playing}
          onClick={togglePlaying}
        >
          {playing ? (
            <svg viewBox="0 0 16 16" width="13" height="13" aria-hidden="true" fill="currentColor">
              <rect x="3.5" y="3" width="3.2" height="10" rx="0.6" />
              <rect x="9.3" y="3" width="3.2" height="10" rx="0.6" />
            </svg>
          ) : (
            <svg viewBox="0 0 16 16" width="13" height="13" aria-hidden="true" fill="currentColor">
              <path d="M4.5 3.2 12.5 8l-8 4.8z" />
            </svg>
          )}
          <span>{playing ? 'Pause' : 'Play'} (Space)</span>
        </button>
        <div className="stage-microbar__dots" role="group" aria-label="Stage backdrop">
          {STAGE_BACKDROPS.map((option) => {
            const colors = BACKDROP_COLORS[option];
            return (
              <button
                key={option}
                type="button"
                className={`stage-microbar__dot${stageBackdrop === option ? ' is-active' : ''}`}
                style={{ background: `linear-gradient(135deg, ${colors.glow}, ${colors.bg})` }}
                aria-label={`Backdrop ${option}`}
                aria-pressed={stageBackdrop === option}
                title={`Backdrop: ${option}`}
                onClick={() => changeBackdrop(option)}
              />
            );
          })}
        </div>
        <span className="stage-microbar__live">
          <span className="stage-microbar__live-dot" aria-hidden="true" />
          LIVE WEBGL2 · 60FPS
        </span>
      </div>
    </div>
  );
}

