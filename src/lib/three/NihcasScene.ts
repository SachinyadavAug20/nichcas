import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { SVGLoader } from 'three/addons/loaders/SVGLoader.js';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { getMaterial } from '../materials';
import type {
  AspectGuide,
  CameraPreset,
  CameraSettings,
  GeometryOptions,
  LayerInfo,
  LayerOverride,
  LightingSettings,
  MaterialTuning,
  ModelStats,
  MotionSettings,
} from '../studioTypes';
import { clamp } from '../utils';

const TARGET_EXTENT = 3.4;
const FILL_LIGHT_HEX: Record<LightingSettings['temp'], string> = {
  neutral: '#dbe8ff',
  warm: '#ffc47a',
  cool: '#86d4ff',
};
const KEY_LIGHT_HEX: Record<LightingSettings['temp'], string> = {
  neutral: '#fff7ef',
  warm: '#ffe0b0',
  cool: '#e8f4ff',
};
const RIM_LIGHT_HEX: Record<LightingSettings['temp'], string> = {
  neutral: '#ff9bd6',
  warm: '#ff9a5c',
  cool: '#b497ff',
};

const CAMERA_ANGLES: Record<CameraPreset, { theta: number; phi: number; zoom: number }> = {
  hero: { theta: -0.58, phi: 1.22, zoom: 1.0 },
  front: { theta: 0, phi: 1.48, zoom: 1.0 },
  top: { theta: 0, phi: 0.2, zoom: 1.06 },
  iso: { theta: 0.78, phi: 1.02, zoom: 1.02 },
};

export const GUIDE_RATIOS: Record<Exclude<AspectGuide, 'none'>, number> = {
  '16:9': 16 / 9,
  '1:1': 1,
  '9:16': 9 / 16,
  '4:5': 4 / 5,
};

export interface SceneInitOptions {
  canvas: HTMLCanvasElement;
  svg: string;
  geometry: GeometryOptions;
  materialId: string;
  tuning: MaterialTuning;
  wireframe?: boolean;
  lighting: LightingSettings;
  motion: MotionSettings;
  camera: CameraSettings;
  layers?: Record<number, LayerOverride>;
  interactive?: boolean;
  showGround?: boolean;
  onStats?: (stats: ModelStats) => void;
  onContextLost?: () => void;
}

interface CameraTween {
  elapsed: number;
  duration: number;
  fromRadius: number;
  toRadius: number;
  fromPhi: number;
  toPhi: number;
  fromTheta: number;
  toTheta: number;
}

function focalToFov(lens: number): number {
  return (2 * Math.atan(36 / (2 * Math.max(12, lens))) * 180) / Math.PI;
}

function dedupePoints(points: THREE.Vector2[]): THREE.Vector2[] {
  const out: THREE.Vector2[] = [];
  for (const point of points) {
    const last = out[out.length - 1];
    if (!last || last.distanceToSquared(point) > 1e-8) out.push(point.clone());
  }
  return out;
}

/**
 * Expands the centre line of a stroked sub-path into a closed polygon that
 * ExtrudeGeometry can work with. Open strokes become ribbons; closed strokes
 * become rings with a hole.
 */
function ribbonShapes(points: THREE.Vector2[], width: number, closed: boolean): THREE.Shape[] {
  const clean = dedupePoints(points);
  if (closed && clean.length > 2 && clean[0].distanceToSquared(clean[clean.length - 1]) < 1e-6) clean.pop();
  if (clean.length < 2) return [];

  const half = Math.max(width / 2, 0.6);
  const n = clean.length;
  const left: THREE.Vector2[] = [];
  const right: THREE.Vector2[] = [];

  const dirAt = (index: number): THREE.Vector2 => {
    const a = clean[index];
    const b = clean[(index + 1) % n];
    return new THREE.Vector2().subVectors(b, a).normalize();
  };

  for (let i = 0; i < n; i += 1) {
    const point = clean[i];
    let prevDir: THREE.Vector2 | null = null;
    let nextDir: THREE.Vector2 | null = null;

    if (closed) {
      prevDir = dirAt((i - 1 + n) % n);
      nextDir = dirAt(i);
    } else {
      if (i > 0) prevDir = dirAt(i - 1);
      if (i < n - 1) nextDir = dirAt(i);
    }

    let normal: THREE.Vector2;
    if (prevDir && nextDir) {
      const n1 = new THREE.Vector2(-prevDir.y, prevDir.x);
      const n2 = new THREE.Vector2(-nextDir.y, nextDir.x);
      const sum = new THREE.Vector2().addVectors(n1, n2);
      if (sum.lengthSq() < 1e-8) {
        normal = n1.clone();
      } else {
        normal = sum.normalize();
        const cos = clamp(normal.dot(n1), 0.42, 1);
        normal.multiplyScalar(1 / cos);
      }
    } else {
      const dir = (nextDir ?? prevDir) as THREE.Vector2;
      normal = new THREE.Vector2(-dir.y, dir.x);
    }

    const offset = normal.multiplyScalar(half);
    left.push(new THREE.Vector2(point.x + offset.x, point.y + offset.y));
    right.push(new THREE.Vector2(point.x - offset.x, point.y - offset.y));
  }

  if (closed) {
    const outer = new THREE.Shape(left);
    const hole = new THREE.Path(right.slice().reverse());
    outer.holes.push(hole);
    return [outer];
  }

  const polygon = [...left, ...right.reverse()];
  return polygon.length >= 3 ? [new THREE.Shape(polygon)] : [];
}

export class NihcasScene {
  readonly renderer: THREE.WebGLRenderer;
  private readonly canvas: HTMLCanvasElement;
  private readonly scene: THREE.Scene;
  private readonly perspectiveCamera: THREE.PerspectiveCamera;
  private readonly orthoCamera: THREE.OrthographicCamera;
  private activeCamera: THREE.PerspectiveCamera | THREE.OrthographicCamera;
  private readonly controls: OrbitControls;
  private readonly pmrem: THREE.PMREMGenerator;
  private envTarget: THREE.WebGLRenderTarget | null = null;

  private readonly modelRoot: THREE.Group;
  private readonly motionGroup: THREE.Group;
  private readonly meshGroup: THREE.Group;
  private readonly ground: THREE.Mesh;
  private readonly groundTexture: THREE.CanvasTexture;
  private readonly keyLight: THREE.DirectionalLight;
  private readonly fillLight: THREE.DirectionalLight;
  private readonly rimLight: THREE.DirectionalLight;
  private readonly hemiLight: THREE.HemisphereLight;

  private material: THREE.MeshPhysicalMaterial;
  private meshes: THREE.Mesh[] = [];
  private layerInfos: LayerInfo[] = [];
  private layerState: Record<number, LayerOverride> = {};
  private readonly bounds = new THREE.Vector3(TARGET_EXTENT, TARGET_EXTENT, TARGET_EXTENT);

  private svg: string;
  private geometry: GeometryOptions;
  private materialId: string;
  private tuning: MaterialTuning;
  private wireframe: boolean;
  private lighting: LightingSettings;
  private motion: MotionSettings;
  private cameraSettings: CameraSettings;
  private interactive: boolean;
  private showGround: boolean;
  private autoRotate = false;

  private motionTime = 0;
  private lastFrame = 0;
  private rafId: number | null = null;
  private dirty = true;
  private visible = true;
  private exporting = false;
  private interacting = false;
  private interactionSettleAt = 0;
  private cameraTween: CameraTween | null = null;
  private envTimer: number | null = null;
  private disposed = false;
  private contextLost = false;

  private savedSize = { width: 1, height: 1 };
  private cssWidth = 1;
  private cssHeight = 1;
  private readonly onStats?: (stats: ModelStats) => void;
  private readonly onContextLost?: () => void;

  // Bound event handlers so they can be removed on dispose.
  private readonly handleControlsStart = (): void => {
    this.interacting = true;
    this.cameraTween = null;
    this.dirty = true;
    this.startLoop();
  };
  private readonly handleControlsEnd = (): void => {
    this.interacting = false;
    this.interactionSettleAt = performance.now() + 700;
    this.dirty = true;
    this.startLoop();
  };
  private readonly handleControlsChange = (): void => {
    this.dirty = true;
  };
  private readonly handlePointerDown = (): void => {
    this.cameraTween = null;
  };
  private readonly handleWheel = (): void => {
    this.cameraTween = null;
  };
  private readonly handleContextLost = (event: Event): void => {
    event.preventDefault();
    this.contextLost = true;
    this.stopLoop();
    this.onContextLost?.();
  };
  private readonly handleContextRestored = (): void => {
    this.contextLost = false;
    this.dirty = true;
    this.startLoop();
  };

  constructor(options: SceneInitOptions) {
    this.canvas = options.canvas;
    this.svg = options.svg;
    this.geometry = { ...options.geometry };
    this.materialId = options.materialId;
    this.tuning = { ...options.tuning };
    this.wireframe = Boolean(options.wireframe);
    this.lighting = { ...options.lighting };
    this.motion = { ...options.motion };
    this.cameraSettings = { ...options.camera };
    this.layerState = { ...(options.layers ?? {}) };
    this.interactive = options.interactive ?? true;
    this.showGround = options.showGround ?? true;
    this.onStats = options.onStats;
    this.onContextLost = options.onContextLost;

    this.renderer = new THREE.WebGLRenderer({
      canvas: options.canvas,
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: true,
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = options.lighting.tone === 'neutral' ? THREE.NeutralToneMapping : THREE.AgXToneMapping;
    this.renderer.toneMappingExposure = 1.0;
    this.renderer.setClearColor(0x000000, 0);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));

    this.scene = new THREE.Scene();
    this.pmrem = new THREE.PMREMGenerator(this.renderer);
    this.pmrem.compileEquirectangularShader();

    const fov = focalToFov(this.cameraSettings.lens);
    this.perspectiveCamera = new THREE.PerspectiveCamera(fov, 1, 0.1, 80);
    this.orthoCamera = new THREE.OrthographicCamera(-3, 3, 3, -3, 0.1, 80);
    this.activeCamera = this.cameraSettings.projection === 'ortho' ? this.orthoCamera : this.perspectiveCamera;

    this.controls = new OrbitControls(this.activeCamera, options.canvas);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.085;
    this.controls.enablePan = false;
    this.controls.rotateSpeed = 0.82;
    this.controls.zoomSpeed = 0.75;
    this.controls.minDistance = 3.6;
    this.controls.maxDistance = 22;
    this.controls.minPolarAngle = 0.06;
    this.controls.maxPolarAngle = Math.PI - 0.06;
    this.controls.autoRotateSpeed = 1.1;
    this.controls.enabled = this.interactive;
    this.controls.addEventListener('start', this.handleControlsStart);
    this.controls.addEventListener('end', this.handleControlsEnd);
    this.controls.addEventListener('change', this.handleControlsChange);

    this.keyLight = new THREE.DirectionalLight('#ffffff', 3);
    this.fillLight = new THREE.DirectionalLight('#ffffff', 1.5);
    this.rimLight = new THREE.DirectionalLight('#ff9bd6', 2);
    this.hemiLight = new THREE.HemisphereLight('#ffffff', '#3a235c', 0.55);
    this.keyLight.position.set(-4.5, 5, 6);
    this.fillLight.position.set(5.5, 1.2, 5);
    this.rimLight.position.set(0.5, 3.6, -6);
    this.scene.add(this.keyLight, this.fillLight, this.rimLight, this.hemiLight);

    this.modelRoot = new THREE.Group();
    this.motionGroup = new THREE.Group();
    this.meshGroup = new THREE.Group();
    this.motionGroup.add(this.meshGroup);
    this.modelRoot.add(this.motionGroup);
    this.scene.add(this.modelRoot);

    // Soft contact shadow under the model (never included in transparent exports).
    const shadowCanvas = document.createElement('canvas');
    shadowCanvas.width = 256;
    shadowCanvas.height = 256;
    const ctx = shadowCanvas.getContext('2d');
    if (ctx) {
      const gradient = ctx.createRadialGradient(128, 128, 4, 128, 128, 126);
      gradient.addColorStop(0, 'rgba(0, 0, 0, 0.62)');
      gradient.addColorStop(0.42, 'rgba(0, 0, 0, 0.28)');
      gradient.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, 256, 256);
    }
    this.groundTexture = new THREE.CanvasTexture(shadowCanvas);
    this.groundTexture.colorSpace = THREE.SRGBColorSpace;
    this.ground = new THREE.Mesh(
      new THREE.PlaneGeometry(5.4, 2.6),
      new THREE.MeshBasicMaterial({
        map: this.groundTexture,
        transparent: true,
        depthWrite: false,
        toneMapped: false,
      }),
    );
    this.ground.rotation.x = -Math.PI / 2;
    this.ground.position.set(0, -1.95, -0.25);
    this.ground.visible = this.showGround;
    this.ground.renderOrder = -1;
    this.scene.add(this.ground);

    this.material = this.createMaterial();

    this.canvas.addEventListener('pointerdown', this.handlePointerDown);
    this.canvas.addEventListener('wheel', this.handleWheel, { passive: true });
    this.canvas.addEventListener('webglcontextlost', this.handleContextLost, false);
    this.canvas.addEventListener('webglcontextrestored', this.handleContextRestored, false);

    this.applyLighting(true);
    this.buildModel();
    this.applyCamera(true);

    // Kick one synchronous render so the first paint is never blank if rAF is throttled.
    this.dirty = true;
    this.renderOnce(performance.now(), false);
    this.startLoop();
  }

  // ── Model ────────────────────────────────────────────────────────────────

  private createMaterial(): THREE.MeshPhysicalMaterial {
    const def = getMaterial(this.materialId);
    if (this.wireframe) {
      return new THREE.MeshPhysicalMaterial({
        color: '#ffe500',
        roughness: 0.55,
        metalness: 0,
        wireframe: true,
        emissive: '#5a5000',
        emissiveIntensity: 0.3,
        envMapIntensity: 0.4,
      });
    }
    const tuning = this.tuning;
    const isGlass = def.transmission > 0.02;
    const material = new THREE.MeshPhysicalMaterial({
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
    material.name = def.name;
    return material;
  }

  private disposeMeshes(): void {
    for (const mesh of this.meshes) {
      this.meshGroup.remove(mesh);
      mesh.geometry.dispose();
    }
    this.meshes = [];
  }

  private makeExtrudeGeometry(shapes: THREE.Shape[], bevelLimit?: number): THREE.BufferGeometry | null {
    if (shapes.length === 0) return null;
    const depth = clamp(this.geometry.depth, 4, 180);
    const bevel = clamp(this.geometry.bevel, 0, 28);
    const effectiveBevel = bevelLimit !== undefined ? Math.min(bevel, bevelLimit) : bevel;
    let geo: THREE.ExtrudeGeometry;
    try {
      geo = new THREE.ExtrudeGeometry(shapes, {
        depth,
        steps: 1,
        curveSegments: clamp(Math.round(this.geometry.curveSegments), 3, 48),
        bevelEnabled: effectiveBevel > 0.2,
        bevelThickness: effectiveBevel,
        bevelSize: effectiveBevel,
        bevelOffset: 0,
        bevelSegments: effectiveBevel > 8 ? 4 : 3,
      });
    } catch {
      return null;
    }
    if (!geo.attributes.position || geo.attributes.position.count === 0) {
      geo.dispose();
      return null;
    }

    // Inflate: push vertices along smooth normals before re-creasing the edges.
    const puff = clamp(this.geometry.puff, 0, 30);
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

    // SVG coordinates grow downward, so rotate the artwork upright and centre the extrusion.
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
    return creased;
  }

  private buildModel(): void {
    this.disposeMeshes();
    const loader = new SVGLoader();
    const layerInfos: LayerInfo[] = [];
    const geometries: THREE.BufferGeometry[] = [];

    try {
      const data = loader.parse(this.svg);
      data.paths.forEach((path, index) => {
        const style = (path.userData?.style ?? {}) as {
          fill?: string;
          stroke?: string;
          strokeWidth?: number;
          fillRule?: string;
        };
        const fill = style.fill ?? '#000';
        const hasFill = fill !== 'none' && fill !== 'transparent' && !fill.startsWith('url(');
        const stroke = style.stroke ?? 'none';
        const hasStroke = stroke !== 'none' && stroke !== 'transparent' && !stroke.startsWith('url(');

        let shapes: THREE.Shape[] = [];
        let kind: LayerInfo['kind'] = 'fill';
        let closedCount = 0;
        let openCount = 0;

        for (const subPath of path.subPaths) {
          if (subPath.autoClose) closedCount += 1;
          else openCount += 1;
        }

        if (hasFill) {
          try {
            shapes = path.toShapes();
          } catch {
            shapes = [];
          }
        }

        let bevelLimit: number | undefined;
        if (shapes.length === 0 && hasStroke) {
          kind = 'stroke';
          const strokeWidth = Math.max(style.strokeWidth ?? 3, 2.5);
          bevelLimit = Math.max(0.6, strokeWidth * 0.32);
          for (const subPath of path.subPaths) {
            try {
              const points = subPath.getPoints(14);
              shapes.push(...ribbonShapes(points, strokeWidth, Boolean(subPath.autoClose)));
            } catch {
              // ignore malformed sub-path
            }
          }
        }

        if (shapes.length === 0) return;

        const geometry = this.makeExtrudeGeometry(shapes, bevelLimit);
        if (!geometry) return;

        layerInfos.push({
          index,
          label: kind === 'fill' ? `Fill shape ${String(index + 1).padStart(2, '0')}` : `Stroke ribbon ${String(index + 1).padStart(2, '0')}`,
          points: closedCount + openCount,
          closed: openCount === 0,
          fill: kind === 'fill' ? fill : stroke,
          kind,
        });
        geometries.push(geometry);
      });
    } catch {
      // Leave the model empty if the SVG cannot be parsed by SVGLoader.
    }

    let vertices = 0;
    let triangles = 0;

    if (geometries.length > 0) {
      const box = new THREE.Box3();
      for (const geometry of geometries) {
        if (geometry.boundingBox) box.union(geometry.boundingBox);
      }
      const center = box.getCenter(new THREE.Vector3());
      const size = box.getSize(new THREE.Vector3());
      const maxSize = Math.max(size.x, size.y, size.z * 0.55, 0.0001);
      const scale = TARGET_EXTENT / maxSize;

      this.bounds.copy(size).multiplyScalar(scale);

      geometries.forEach((geometry, index) => {
        geometry.translate(-center.x, -center.y, -center.z);
        geometry.computeBoundingBox();
        geometry.computeBoundingSphere();
        const mesh = new THREE.Mesh(geometry, this.material);
        const info = layerInfos[index];
        const state = this.layerState[info.index];
        mesh.visible = state?.visible !== false;
        mesh.position.z = state?.offset ?? 0;
        mesh.userData.layerIndex = info.index;
        this.meshGroup.add(mesh);
        this.meshes.push(mesh);

        const pos = geometry.attributes.position;
        vertices += pos.count;
        triangles += Math.floor((geometry.index ? geometry.index.count : pos.count) / 3);
      });

      this.meshGroup.scale.setScalar(scale);

      const bottom = -size.y * 0.5 * scale;
      this.ground.position.y = bottom - 0.24;
      const spanRatio = Math.max(0.62, Math.max(size.x, size.y) * scale / 3.4);
      this.ground.scale.set(spanRatio, spanRatio, 1);
      this.ground.visible = this.showGround && !this.exporting;
    } else {
      this.bounds.set(1, 1, 0.5);
      this.ground.visible = false;
    }

    this.layerInfos = layerInfos;
    this.dirty = true;
    if (!this.exporting) {
      this.onStats?.({
        layers: layerInfos,
        vertices,
        triangles,
        bounds: { width: this.bounds.x, height: this.bounds.y, depth: this.bounds.z },
      });
    }
  }

  // ── Lighting & environment ───────────────────────────────────────────────

  private scheduleEnvironment(): void {
    if (this.envTimer !== null) window.clearTimeout(this.envTimer);
    this.envTimer = window.setTimeout(() => {
      this.envTimer = null;
      if (!this.disposed && !this.contextLost) this.bakeEnvironment();
    }, 90);
  }

  private applyLighting(immediate = false): void {
    const light = this.lighting;
    this.keyLight.color.set(KEY_LIGHT_HEX[light.temp]);
    this.fillLight.color.set(FILL_LIGHT_HEX[light.temp]);
    this.rimLight.color.set(RIM_LIGHT_HEX[light.temp]);
    this.rimLight.color.multiplyScalar(1);
    this.keyLight.intensity = 0.25 + light.key * 2.2;
    this.fillLight.intensity = 0.15 + light.fill * 1.45;
    this.rimLight.intensity = 0.2 + light.rim * 2.6;
    this.hemiLight.intensity = 0.35 + light.fill * 0.4;
    this.hemiLight.color.set(light.temp === 'warm' ? '#ffe4c4' : light.temp === 'cool' ? '#cfe8ff' : '#ffffff');
    this.hemiLight.groundColor.set(light.temp === 'warm' ? '#4a2a3a' : '#2d1a4d');

    this.renderer.toneMapping = light.tone === 'neutral' ? THREE.NeutralToneMapping : THREE.AgXToneMapping;

    if (immediate) this.bakeEnvironment();
    else this.scheduleEnvironment();
    this.dirty = true;
    this.startLoop();
  }

  private bakeEnvironment(): void {
    const light = this.lighting;
    const envScene = new THREE.Scene();
    envScene.background = new THREE.Color('#241338');

    const panels: Array<{ hex: string; intensity: number; w: number; h: number; x: number; y: number; z: number }> = [
      { hex: KEY_LIGHT_HEX[light.temp], intensity: 2.4 * light.key + 0.4, w: 5.5, h: 4.2, x: -4.6, y: 4.2, z: 5.6 },
      { hex: FILL_LIGHT_HEX[light.temp], intensity: 1.7 * light.fill + 0.15, w: 4.8, h: 4.6, x: 5.6, y: 1.3, z: 4.4 },
      { hex: RIM_LIGHT_HEX[light.temp], intensity: 2.3 * light.rim + 0.3, w: 6.4, h: 1.8, x: 0.4, y: 3.3, z: -5.6 },
      { hex: '#ffffff', intensity: 2.4 + light.key * 0.8, w: 0.7, h: 4.4, x: -5.0, y: 2.4, z: 1.6 },
      { hex: RIM_LIGHT_HEX[light.temp], intensity: 1.9 * light.rim, w: 0.8, h: 3.8, x: 5.2, y: 2.2, z: -2.0 },
      { hex: '#6f4bb0', intensity: 0.55 + light.fill * 0.35, w: 12, h: 12, x: 0, y: -4.8, z: 0 },
      { hex: '#ffe500', intensity: 0.45 + light.key * 0.35, w: 1.4, h: 1.4, x: 3.2, y: -1.8, z: 4.8 },
    ];

    for (const panel of panels) {
      const material = new THREE.MeshBasicMaterial({
        color: new THREE.Color(panel.hex).multiplyScalar(panel.intensity),
        side: THREE.DoubleSide,
        toneMapped: false,
      });
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(panel.w, panel.h), material);
      mesh.position.set(panel.x, panel.y, panel.z);
      mesh.lookAt(0, 0, 0);
      envScene.add(mesh);
    }

    const nextTarget = this.pmrem.fromScene(envScene, 0.035, 0.1, 60);
    if (this.envTarget) this.envTarget.dispose();
    this.envTarget = nextTarget;
    this.scene.environment = nextTarget.texture;

    envScene.traverse((object) => {
      if (object instanceof THREE.Mesh) {
        object.geometry.dispose();
        (object.material as THREE.Material).dispose();
      }
    });

    this.dirty = true;
    this.startLoop();
  }

  // ── Camera ───────────────────────────────────────────────────────────────

  private baseDistance(): number {
    const fov = THREE.MathUtils.degToRad(focalToFov(this.cameraSettings.lens));
    return clamp((2.3 / Math.sin(fov / 2)) * 1.14, 4.4, 17);
  }

  private updateCameraProjection(): void {
    const fov = focalToFov(this.cameraSettings.lens);
    const aspect = this.cssWidth / Math.max(1, this.cssHeight);
    this.perspectiveCamera.fov = fov;
    this.perspectiveCamera.aspect = aspect;
    this.perspectiveCamera.updateProjectionMatrix();

    const frustumHeight = 2 * this.baseDistance() * Math.tan(THREE.MathUtils.degToRad(fov / 2)) * 0.92;
    this.orthoCamera.top = frustumHeight / 2;
    this.orthoCamera.bottom = -frustumHeight / 2;
    this.orthoCamera.left = (-frustumHeight / 2) * aspect;
    this.orthoCamera.right = (frustumHeight / 2) * aspect;
    this.orthoCamera.updateProjectionMatrix();
  }

  private applyCamera(instant: boolean): void {
    const nextCamera = this.cameraSettings.projection === 'ortho' ? this.orthoCamera : this.perspectiveCamera;
    const projectionChanged = nextCamera !== this.activeCamera;
    if (projectionChanged) {
      const current = new THREE.Spherical().setFromVector3(this.activeCamera.position);
      this.activeCamera = nextCamera;
      this.controls.object = nextCamera;
      const offset = new THREE.Vector3().setFromSpherical(current);
      nextCamera.position.copy(this.controls.target).add(offset);
      nextCamera.lookAt(this.controls.target);
      nextCamera.updateProjectionMatrix();
    }
    this.updateCameraProjection();

    const angles = CAMERA_ANGLES[this.cameraSettings.preset];
    const targetRadius = this.baseDistance() * angles.zoom;
    const current = new THREE.Spherical().setFromVector3(this.activeCamera.position);
    let toTheta = angles.theta;
    while (toTheta - current.theta > Math.PI) toTheta -= Math.PI * 2;
    while (toTheta - current.theta < -Math.PI) toTheta += Math.PI * 2;

    const tween: CameraTween = {
      elapsed: 0,
      duration: instant ? 0 : 0.42,
      fromRadius: current.radius,
      toRadius: targetRadius,
      fromPhi: current.phi,
      toPhi: angles.phi,
      fromTheta: current.theta,
      toTheta,
    };

    if (this.cameraSettings.projection === 'ortho') {
      this.orthoCamera.zoom = 1;
      this.orthoCamera.updateProjectionMatrix();
    }

    if (instant) {
      this.applyCameraTween(tween, 1);
      this.cameraTween = null;
    } else {
      this.cameraTween = tween;
    }
    this.dirty = true;
    this.startLoop();
  }

  /** Re-targets the active camera without resetting to a preset angle. */
  private adjustCameraDistance(instant = false): void {
    this.updateCameraProjection();
    const angles = CAMERA_ANGLES[this.cameraSettings.preset];
    const current = new THREE.Spherical().setFromVector3(this.activeCamera.position);
    const targetRadius = this.baseDistance() * (angles.zoom || 1);
    const tween: CameraTween = {
      elapsed: 0,
      duration: instant ? 0 : 0.32,
      fromRadius: current.radius,
      toRadius: targetRadius,
      fromPhi: current.phi,
      toPhi: current.phi,
      fromTheta: current.theta,
      toTheta: current.theta,
    };
    if (instant) {
      this.applyCameraTween(tween, 1);
      this.cameraTween = null;
    } else {
      this.cameraTween = tween;
    }
    this.dirty = true;
    this.startLoop();
  }

  private applyCameraTween(tween: CameraTween, progress: number): void {
    const eased = 1 - Math.pow(1 - progress, 3);
    const spherical = new THREE.Spherical(
      THREE.MathUtils.lerp(tween.fromRadius, tween.toRadius, eased),
      THREE.MathUtils.lerp(tween.fromPhi, tween.toPhi, eased),
      THREE.MathUtils.lerp(tween.fromTheta, tween.toTheta, eased),
    );
    this.activeCamera.position.setFromSpherical(spherical).add(this.controls.target);
    this.activeCamera.lookAt(this.controls.target);
    if (this.activeCamera instanceof THREE.OrthographicCamera && this.cameraTween === null) {
      // keep zoom as-is when tweening distance
    }
  }

  // ── Motion & render loop ─────────────────────────────────────────────────

  private applyMotion(progress: number): void {
    const p = ((progress % 1) + 1) % 1;
    const twoPi = Math.PI * 2;
    this.motionGroup.position.set(0, 0, 0);
    this.motionGroup.rotation.set(0, 0, 0);
    switch (this.motion.type) {
      case 'spin':
        this.motionGroup.rotation.y = p * twoPi;
        break;
      case 'bob':
        this.motionGroup.position.y = Math.sin(p * twoPi) * 0.18;
        break;
      case 'pendulum':
        this.motionGroup.rotation.z = Math.sin(p * twoPi) * 0.3;
        break;
      case 'spinBob':
        this.motionGroup.rotation.y = p * twoPi;
        this.motionGroup.position.y = Math.sin(p * twoPi * 2) * 0.12;
        break;
      case 'none':
      default:
        break;
    }
  }

  private renderScene(): void {
    if (this.contextLost || this.disposed) return;
    this.renderer.render(this.scene, this.activeCamera);
  }

  private renderOnce(now: number, advance: boolean): void {
    const dt = this.lastFrame ? Math.min(0.06, (now - this.lastFrame) / 1000) : 0;
    this.lastFrame = now;

    if (this.cameraTween) {
      this.cameraTween.elapsed += dt;
      const duration = Math.max(0.001, this.cameraTween.duration);
      const progress = clamp(this.cameraTween.elapsed / duration, 0, 1);
      this.applyCameraTween(this.cameraTween, progress);
      if (progress >= 1) {
        this.cameraTween = null;
        this.controls.update();
      }
    } else {
      this.controls.update();
    }

    if (advance && this.motion.playing && !this.exporting) {
      this.motionTime = (this.motionTime + dt) % Math.max(0.1, this.motion.duration);
    }
    this.applyMotion(this.motionTime / Math.max(0.1, this.motion.duration));
    this.renderScene();
    this.dirty = false;
    this.lastFrame = now;
  }

  private tick = (now: number): void => {
    this.rafId = null;
    if (this.disposed || !this.visible) return;

    this.renderOnce(now, true);

    const spinning = !this.exporting && this.motion.playing && this.motion.type !== 'none';
    const autoRotating = this.autoRotate && !this.exporting;
    const interacting = this.interacting;
    const settling = performance.now() < this.interactionSettleAt;
    const tweening = this.cameraTween !== null;

    if (!this.exporting && (spinning || autoRotating || interacting || settling || tweening || this.dirty)) {
      this.rafId = requestAnimationFrame(this.tick);
    } else {
      this.lastFrame = 0;
    }
  };

  private startLoop(): void {
    if (this.disposed || this.exporting || !this.visible || this.contextLost) return;
    if (this.rafId === null) {
      this.lastFrame = 0;
      this.rafId = requestAnimationFrame(this.tick);
    }
  }

  private stopLoop(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  // ── Public setters ───────────────────────────────────────────────────────

  setVisible(visible: boolean): void {
    this.visible = visible;
    if (visible) {
      this.dirty = true;
      this.startLoop();
    } else {
      this.stopLoop();
    }
  }

  setAutoRotate(enabled: boolean): void {
    this.autoRotate = enabled;
    this.controls.autoRotate = enabled;
    if (enabled) this.startLoop();
  }

  resize(width: number, height: number): void {
    if (this.exporting) return;
    const w = Math.max(1, Math.floor(width));
    const h = Math.max(1, Math.floor(height));
    this.cssWidth = w;
    this.cssHeight = h;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(w, h, false);
    this.updateCameraProjection();
    this.dirty = true;
    this.startLoop();
  }

  setSvg(svg: string): void {
    if (svg === this.svg) return;
    this.svg = svg;
    this.motionTime = 0;
    this.buildModel();
    this.startLoop();
  }

  setGeometry(geometry: GeometryOptions): void {
    const prev = this.geometry;
    if (
      prev.depth === geometry.depth &&
      prev.bevel === geometry.bevel &&
      prev.puff === geometry.puff &&
      prev.curveSegments === geometry.curveSegments
    ) {
      return;
    }
    this.geometry = { ...geometry };
    this.buildModel();
    this.startLoop();
  }

  setMaterial(materialId: string, tuning: MaterialTuning, wireframe: boolean): void {
    const changed =
      materialId !== this.materialId ||
      wireframe !== this.wireframe ||
      tuning.roughness !== this.tuning.roughness ||
      tuning.metalness !== this.tuning.metalness ||
      tuning.clearcoat !== this.tuning.clearcoat ||
      tuning.iridescence !== this.tuning.iridescence;
    if (!changed) return;
    this.materialId = materialId;
    this.tuning = { ...tuning };
    this.wireframe = wireframe;
    const old = this.material;
    this.material = this.createMaterial();
    for (const mesh of this.meshes) mesh.material = this.material;
    old.dispose();
    this.dirty = true;
    this.startLoop();
  }

  setLayers(layers: Record<number, LayerOverride>): void {
    this.layerState = { ...layers };
    for (const mesh of this.meshes) {
      const index = mesh.userData.layerIndex as number;
      const state = this.layerState[index];
      mesh.visible = state?.visible !== false;
      mesh.position.z = state?.offset ?? 0;
    }
    this.dirty = true;
    this.startLoop();
  }

  setLighting(lighting: LightingSettings): void {
    const prev = this.lighting;
    if (
      prev.key === lighting.key &&
      prev.fill === lighting.fill &&
      prev.rim === lighting.rim &&
      prev.temp === lighting.temp &&
      prev.tone === lighting.tone
    ) {
      return;
    }
    this.lighting = { ...lighting };
    this.applyLighting(false);
  }

  setMotion(motion: MotionSettings): void {
    const typeChanged = motion.type !== this.motion.type;
    this.motion = { ...motion };
    if (typeChanged) this.motionTime = 0;
    this.dirty = true;
    this.startLoop();
  }

  setCamera(camera: CameraSettings): void {
    const prev = this.cameraSettings;
    const presetChanged = camera.preset !== prev.preset;
    const lensChanged = camera.lens !== prev.lens;
    const projectionChanged = camera.projection !== prev.projection;
    this.cameraSettings = { ...camera };
    if (presetChanged) this.applyCamera(false);
    else if (lensChanged || projectionChanged) this.adjustCameraDistance(false);
    else this.dirty = true;
  }

  resetCamera(): void {
    this.applyCamera(false);
  }

  /** Snaps the loop to an exact time — used for deterministic exports. */
  seek(seconds: number): void {
    this.motionTime = ((seconds % Math.max(0.1, this.motion.duration)) + Math.max(0.1, this.motion.duration)) % Math.max(0.1, this.motion.duration);
    this.applyMotion(this.motionTime / Math.max(0.1, this.motion.duration));
    this.renderScene();
  }

  // ── Export API ───────────────────────────────────────────────────────────

  private beginExportSize(width: number, height: number, opaque: boolean, background: string): void {
    this.exporting = true;
    this.stopLoop();
    this.cameraTween = null;
    this.savedSize = { width: this.cssWidth, height: this.cssHeight };
    this.cssWidth = width;
    this.cssHeight = height;
    this.renderer.setPixelRatio(1);
    this.renderer.setSize(width, height, false);
    this.updateCameraProjection();
    this.scene.background = opaque ? new THREE.Color(background) : null;
    this.ground.visible = false;
    this.renderer.setClearColor(opaque ? new THREE.Color(background) : 0x000000, opaque ? 1 : 0);
  }

  private endExportSize(): void {
    this.scene.background = null;
    this.renderer.setClearColor(0x000000, 0);
    this.exporting = false;
    this.cssWidth = this.savedSize.width;
    this.cssHeight = this.savedSize.height;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(this.cssWidth, this.cssHeight, false);
    this.updateCameraProjection();
    this.ground.visible = this.showGround;
    this.dirty = true;
    this.lastFrame = 0;
    this.startLoop();
  }

  async exportPng(options: { width: number; height: number; transparent: boolean; background?: string }): Promise<Blob> {
    const { width, height, transparent } = options;
    this.beginExportSize(width, height, !transparent, options.background ?? '#1A0D2E');
    try {
      this.applyMotion(this.motionTime / Math.max(0.1, this.motion.duration));
      this.renderScene();
      const blob = await new Promise<Blob | null>((resolve) => this.canvas.toBlob(resolve, 'image/png'));
      if (!blob) throw new Error('The browser could not encode this PNG.');
      return blob;
    } finally {
      this.endExportSize();
    }
  }

  async exportGlb(): Promise<ArrayBuffer> {
    const exporter = new GLTFExporter();
    this.exporting = true;
    this.stopLoop();
    const prevMotion = { ...this.motion };
    this.motionGroup.position.set(0, 0, 0);
    this.motionGroup.rotation.set(0, 0, 0);
    const visibleMeshes = this.meshes.filter((mesh) => mesh.visible);
    try {
      if (visibleMeshes.length === 0) throw new Error('Add at least one visible shape before exporting.');
      const result = await exporter.parseAsync(this.meshGroup, {
        binary: true,
        onlyVisible: true,
        truncateDrawRange: true,
      });
      if (!(result instanceof ArrayBuffer)) throw new Error('GLB export failed.');
      return result;
    } finally {
      this.motion = prevMotion;
      this.exporting = false;
      this.dirty = true;
      this.lastFrame = 0;
      this.startLoop();
    }
  }

  /** Renders one deterministic frame at the exact video timestamp. */
  videoBegin(width: number, height: number, background: string): void {
    this.beginExportSize(width, height, true, background);
  }

  videoFrameAt(time: number): void {
    const duration = Math.max(0.1, this.motion.duration);
    const normalized = ((time / duration) % 1 + 1) % 1;
    this.applyMotion(normalized);
    this.renderScene();
  }

  videoEnd(): void {
    this.endExportSize();
  }

  getCanvas(): HTMLCanvasElement {
    return this.canvas;
  }

  getMotionDuration(): number {
    return this.motion.duration;
  }

  getStats(): ModelStats {
    return {
      layers: this.layerInfos,
      vertices: this.meshes.reduce((sum, mesh) => sum + (mesh.geometry.attributes.position?.count ?? 0), 0),
      triangles: this.meshes.reduce(
        (sum, mesh) => sum + Math.floor((mesh.geometry.index ? mesh.geometry.index.count : mesh.geometry.attributes.position?.count ?? 0) / 3),
        0,
      ),
      bounds: { width: this.bounds.x, height: this.bounds.y, depth: this.bounds.z },
    };
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.stopLoop();
    if (this.envTimer !== null) window.clearTimeout(this.envTimer);
    this.canvas.removeEventListener('pointerdown', this.handlePointerDown);
    this.canvas.removeEventListener('wheel', this.handleWheel);
    this.canvas.removeEventListener('webglcontextlost', this.handleContextLost);
    this.canvas.removeEventListener('webglcontextrestored', this.handleContextRestored);
    this.controls.removeEventListener('start', this.handleControlsStart);
    this.controls.removeEventListener('end', this.handleControlsEnd);
    this.controls.removeEventListener('change', this.handleControlsChange);
    this.controls.dispose();
    this.disposeMeshes();
    this.material.dispose();
    this.ground.geometry.dispose();
    (this.ground.material as THREE.Material).dispose();
    this.groundTexture.dispose();
    this.envTarget?.dispose();
    this.pmrem.dispose();
    this.renderer.dispose();
  }
}
