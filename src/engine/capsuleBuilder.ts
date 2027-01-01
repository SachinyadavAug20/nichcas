/**
 * Builds a 3D snowglobe / gachapon capsule: a glossy refractive glass sphere
 * on a chunky pastel base, with a 3D centerpiece inside and holographic
 * confetti/snow particles that burst and swirl deterministically when shaken.
 * All geometry is deterministic Three.js primitives — no external assets.
 */
import * as THREE from 'three';
import { SVGLoader } from 'three/addons/loaders/SVGLoader.js';
import { textToSvg } from '../lib/textToSvg';

interface SnowglobeArt {
  centerpiece: 'peahen' | 'heart' | 'star' | 'crown' | 'initials' | 'cutout';
  initials: string; // up to 2 chars when centerpiece === 'initials'
  baseText: string; // engraved on the base, e.g. 'NIHCAS 2027'
}

interface SnowglobeGeometry {
  baseColor: string; // pastel base color
}

export interface SnowglobeRefs {
  group: THREE.Group;
  sphere: THREE.Mesh;
  base: THREE.Mesh;
  centerpiece: THREE.Group;
  particles: THREE.Points;
  resetParticles: () => void;
  shakeParticles: () => void;
  updateParticles: (dt: number) => void;
}

const CENTERPIECES: Array<{ id: SnowglobeArt['centerpiece']; label: string; copy: string }> = [
  { id: 'peahen', label: 'Peahen', copy: 'The NIHCAS peahen floating in the globe.' },
  { id: 'heart', label: 'Heart', copy: 'A glass heart in a winter swirl.' },
  { id: 'star', label: 'Star', copy: 'A five-pointed star, holographic foil.' },
  { id: 'crown', label: 'Crown', copy: 'A crowned jewel, regal and bright.' },
  { id: 'initials', label: '3D Initials', copy: 'Your initials, extruded and sealed inside.' },
  { id: 'cutout', label: 'Uploaded Cutout', copy: 'Your own cutout image, floating in the sphere.' },
];

const glassMat = new THREE.MeshPhysicalMaterial({
  color: '#eef6ff',
  metalness: 0.05,
  roughness: 0.04,
  clearcoat: 1.0,
  clearcoatRoughness: 0.03,
  envMapIntensity: 2.2,
  transparent: true,
  opacity: 0.22,
  depthWrite: false,
  side: THREE.FrontSide,
});

const baseRimMat = new THREE.MeshStandardMaterial({ color: '#111111', roughness: 0.7 });

function baseMaterial(baseColor: string): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color: baseColor, roughness: 0.45, metalness: 0.05 });
}

/** Extrude an SVG string into a centred THREE.Group. */
function extrudeSvg(svg: string, color: string, opts: { depth?: number; bevel?: boolean } = {}): THREE.Group {
  const { depth = 0.06, bevel = true } = opts;
  const loader = new SVGLoader();
  const data = loader.parse(svg);
  const root = new THREE.Group();
  data.paths.forEach((path: any) => {
    const shapes = path.toShapes();
    shapes.forEach((shape: any) => {
      const geo = new THREE.ExtrudeGeometry(shape, {
        depth,
        bevelEnabled: bevel,
        bevelThickness: 0.015,
        bevelSize: 0.015,
        bevelSegments: 4,
      });
      geo.rotateX(Math.PI);
      const mesh = new THREE.Mesh(
        geo,
        new THREE.MeshStandardMaterial({ color, metalness: 0.8, roughness: 0.2 }),
      );
      root.add(mesh);
    });
  });
  const box = new THREE.Box3().setFromObject(root);
  if (!box.isEmpty()) {
    const c = box.getCenter(new THREE.Vector3());
    root.position.set(-c.x, -c.y, 0);
    const size = box.getSize(new THREE.Vector3());
    const scale = 0.5 / Math.max(size.x, size.y, size.z);
    root.scale.set(scale, scale, scale);
  }
  return root;
}

/** Draw engraved base text into a centred THREE.Group lying flat (rotated X). */
function extrudeBaseText(text: string): THREE.Group {
  const svg = textToSvg(text || 'NIHCAS 2027', { cell: 8, pad: 10, lineHeight: 8, letterSpacing: 1 });
  const root = extrudeSvg(svg, '#000000', { depth: 0.02, bevel: false });
  root.rotation.x = Math.PI / 2;
  return root;
}

function centerpieceSvg(kind: SnowglobeArt['centerpiece']): string {
  switch (kind) {
    case 'heart':
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><path fill="#000" d="M256 150 C180 150 120 210 120 290 C120 370 200 470 256 470 C312 470 392 370 392 290 C392 210 332 150 256 150 Z"/>`;
    case 'star':
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><path fill="#000" d="M256 48 L290 170 L420 190 L315 280 L345 400 L256 330 L167 400 L197 280 L32 190 L222 170 Z"/>`;
    case 'crown':
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><path fill="#000" d="M40 300 L90 180 L130 260 L170 140 L210 260 L256 110 L302 260 L342 140 L382 260 L422 180 L472 300 Z"/>`;
    case 'peahen':
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><circle cx="256" cy="200" r="60" fill="#000"/><path d="M196 320 C196 260 244 220 256 220 C268 220 316 260 316 320 C316 380 256 420 256 420 C256 420 196 380 196 320 Z" fill="#000"/><circle cx="236" cy="185" r="14" fill="#000"/><circle cx="276" cy="185" r="14" fill="#000"/></svg>`;
    default:
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><path fill="#000" d="M256 150 C180 150 120 210 120 290 C120 370 200 470 256 470 C312 470 392 370 392 290 C392 210 332 150 256 150 Z"/>`;
  }
}

export function buildSnowglobe({
  art,
  geometry,
}: { art: SnowglobeArt; geometry: SnowglobeGeometry }): SnowglobeRefs {
  const root = new THREE.Group();
  const sphereR = 0.95;

  // ── Glass sphere ──
  const sphere = new THREE.Mesh(new THREE.SphereGeometry(sphereR, 64, 64), glassMat);
  sphere.castShadow = true;
  sphere.receiveShadow = true;
  root.add(sphere);

  // ── Base ──
  const baseW = 1.5;
  const baseH = 0.42;
  const base = new THREE.Mesh(new THREE.CylinderGeometry(baseW / 2, baseW / 2, baseH, 48), baseMaterial(geometry.baseColor));
  base.position.y = -sphereR + baseH / 2 + 0.05;
  base.castShadow = true;
  base.receiveShadow = true;
  root.add(base);

  // Base rim.
  const rim = new THREE.Mesh(
    new THREE.CylinderGeometry(baseW / 2 + 0.03, baseW / 2 + 0.03, baseH + 0.06, 48),
    baseRimMat,
  );
  rim.position.y = base.position.y;
  root.add(rim);

  // ── Centerpiece ──
  const centerpieceGroup = new THREE.Group();
  let centerpiece: THREE.Group;
  const centerpieceColor = '#00ffff'; // cyan enamel default
  if (art.centerpiece === 'initials') {
    centerpiece = extrudeSvg(textToSvg(art.initials.toUpperCase() || 'NI', { cell: 14, pad: 30, lineHeight: 14, letterSpacing: 2 }), '#ffe500');
  } else {
    centerpiece = extrudeSvg(centerpieceSvg(art.centerpiece), centerpieceColor);
  }
  // Scale the centerpiece so its bounding box spans ~1.05 world units (~55% of the
  // globe diameter), centered cleanly at y = 0.08.
  const cpBox = new THREE.Box3().setFromObject(centerpiece);
  if (!cpBox.isEmpty()) {
    const cpSize = cpBox.getSize(new THREE.Vector3());
    const cpCenter = cpBox.getCenter(new THREE.Vector3());
    const scale = 1.05 / Math.max(cpSize.x, cpSize.y, cpSize.z, 0.0001);
    centerpiece.scale.set(scale, scale, scale);
    centerpiece.updateMatrixWorld();
    const cpBox2 = new THREE.Box3().setFromObject(centerpiece);
    const cpCenter2 = cpBox2.getCenter(new THREE.Vector3());
    centerpiece.position.set(-cpCenter2.x, 0.08 - cpCenter2.y, -cpCenter2.z);
  } else {
    centerpiece.position.set(0, 0.08, 0);
  }
  centerpiece.traverse((object) => {
    if (object instanceof THREE.Mesh) {
      object.material = new THREE.MeshPhysicalMaterial({
        color: centerpieceColor,
        metalness: 0.6,
        roughness: 0.18,
        clearcoat: 1.0,
        clearcoatRoughness: 0.1,
        emissive: new THREE.Color(centerpieceColor),
        emissiveIntensity: 0.18,
        envMapIntensity: 2.0,
      });
    }
  });
  centerpieceGroup.add(centerpiece);
  root.add(centerpieceGroup);

  // ── Fresnel rim highlight ring ──
  // A thin inner specular shell so the glass dome reads as curved glass while
  // keeping the interior 100% visible.
  const rimRing = new THREE.Mesh(
    new THREE.SphereGeometry(sphereR - 0.015, 64, 32),
    new THREE.MeshPhysicalMaterial({
      color: '#ffffff',
      metalness: 0.9,
      roughness: 0.15,
      clearcoat: 1.0,
      transparent: true,
      opacity: 0.18,
      side: THREE.BackSide,
      depthWrite: false,
    }),
  );
  rimRing.rotation.x = Math.PI;
  root.add(rimRing);

  // ── Engraved base text plate ──
  const textRoot = extrudeBaseText(art.baseText);
  textRoot.position.set(0, base.position.y + baseH / 2 + 0.02, baseW / 2 - 0.05);
  root.add(textRoot);

  // ── Particles (confetti / snow) ──
  const particleCount = 120;
  const positions = new Float32Array(particleCount * 3);
  const state: Array<{ vel: THREE.Vector3; target: THREE.Vector3 }> = [];
  const sphereInner = sphereR - 0.12;

  for (let i = 0; i < particleCount; i += 1) {
    const phi = Math.acos(1 - 2 * Math.random());
    const theta = Math.random() * Math.PI * 2;
    const r = sphereInner * Math.cbrt(Math.random());
    const x = r * Math.sin(phi) * Math.cos(theta);
    const y = r * Math.cos(phi);
    const z = r * Math.sin(phi) * Math.sin(theta);
    positions[i * 3] = x;
    positions[i * 3 + 1] = y;
    positions[i * 3 + 2] = z;
    state.push({ vel: new THREE.Vector3(), target: new THREE.Vector3(x, y, z) });
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  // Pastel mint / yellow / pink confetti.
  const colors = new Float32Array(particleCount * 3);
  const pastels = ['#7bf1a8', '#ffe500', '#ff7eb6'];
  for (let i = 0; i < particleCount; i += 1) {
    const c = new THREE.Color(pastels[i % pastels.length]);
    colors[i * 3] = c.r;
    colors[i * 3 + 1] = c.g;
    colors[i * 3 + 2] = c.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const particles = new THREE.Points(
    geo,
    new THREE.PointsMaterial({ size: 0.045, transparent: true, opacity: 0.9, vertexColors: true }),
  );
  root.add(particles);

  let shakeTime = 0;
  let shaking = false;

  const resetParticles = () => {
    shaking = false;
    shakeTime = 0;
    for (let i = 0; i < particleCount; i += 1) {
      const st = state[i];
      st.target.set(positions[i * 3], positions[i * 3 + 1], positions[i * 3 + 2]);
      st.vel.set(0, 0, 0);
    }
  };

  const shakeParticles = () => {
    shaking = true;
    shakeTime = 0;
    for (let i = 0; i < particleCount; i += 1) {
      const st = state[i];
      st.vel.set((Math.random() - 0.5) * 0.6, (Math.random() - 0.5) * 0.6, (Math.random() - 0.5) * 0.6);
      st.target.set(
        positions[i * 3] + (Math.random() - 0.5) * 0.4,
        positions[i * 3 + 1] + (Math.random() - 0.5) * 0.4,
        positions[i * 3 + 2] + (Math.random() - 0.5) * 0.4,
      );
    }
  };

  const updateParticles = (dt: number) => {
    if (!shaking) return;
    shakeTime += dt;
    let allSettled = true;
    const pos = geo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < particleCount; i += 1) {
      const st = state[i];
      const swirl = new THREE.Vector3(-st.target.y * 0.5, 0, st.target.x * 0.5).multiplyScalar(dt * 1.5);
      st.vel.add(swirl);
      st.target.sub(new THREE.Vector3(positions[i * 3], positions[i * 3 + 1], positions[i * 3 + 2]));
      st.vel.add(st.target.multiplyScalar(dt * 2.0));
      st.vel.multiplyScalar(0.85);
      positions[i * 3] += st.vel.x;
      positions[i * 3 + 1] += st.vel.y;
      positions[i * 3 + 2] += st.vel.z;
      const len = Math.sqrt(positions[i * 3] ** 2 + positions[i * 3 + 1] ** 2 + positions[i * 3 + 2] ** 2);
      if (len > sphereInner - 0.05) {
        const n = 1 / (len || 1);
        positions[i * 3] *= n * (sphereInner - 0.05);
        positions[i * 3 + 1] *= n * (sphereInner - 0.05);
        positions[i * 3 + 2] *= n * (sphereInner - 0.05);
        st.vel.set(0, 0, 0);
      }
      if (st.vel.length() > 0.005) allSettled = false;
    }
    pos.needsUpdate = true;
    if (shakeTime > 2.2 || allSettled) {
      resetParticles();
    }
  };

  return {
    group: root,
    sphere,
    base,
    centerpiece: centerpieceGroup,
    particles,
    resetParticles,
    shakeParticles,
    updateParticles,
  };
}
