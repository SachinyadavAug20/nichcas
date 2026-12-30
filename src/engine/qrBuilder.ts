/**
 * Extrudes a QR module matrix into crisp 3D blocks on a high-contrast slab,
 * plus a surrounding quiet-zone border so phone cameras can scan it.
 * All deterministic Three.js primitives — no external assets.
 */
import * as THREE from 'three';
import { encodeQR } from '../lib/qrEncoder';

interface QrArt {
  text: string; // any URL / handle
  handle: string; // bottom handle text
}

interface QrGeometry {
  preset: 'gold-obsidian' | 'chrome-violet' | 'ink-mint' | 'bubblegum-foil';
  blockSize: number; // 0.04 - 0.14
  slabDepth: number; // 0.05 - 0.4
}

export const PRESETS: Array<{ id: QrGeometry['preset']; label: string; dark: string; light: string; slab: string; copy: string }> = [
  { id: 'gold-obsidian', label: 'Gold on Obsidian', dark: '#1a0d2e', light: '#e8b04a', slab: '#0a0614', copy: 'Polished gold modules on black obsidian.' },
  { id: 'chrome-violet', label: 'Chrome on Violet', dark: '#4d2c8f', light: '#eef1f7', slab: '#2a1450', copy: 'Mirror chrome on deep violet.' },
  { id: 'ink-mint', label: 'Ink on Mint', dark: '#1a0d2e', light: '#7bf1a8', slab: '#0b0712', copy: 'Deep ink on NIHCAS mint.' },
  { id: 'bubblegum-foil', label: 'Bubblegum Foil', dark: '#ff8fc4', light: '#ffe500', slab: '#120a20', copy: 'Hot pink foil on gold.' },
];

function moduleMaterial(light: string, dark: string, isLight: boolean): THREE.MeshPhysicalMaterial {
  return new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(isLight ? light : dark),
    metalness: isLight ? 0.9 : 0.1,
    roughness: isLight ? 0.15 : 0.55,
    clearcoat: isLight ? 1 : 0.2,
    clearcoatRoughness: 0.04,
    iridescence: isLight ? 0.25 : 0,
    iridescenceIOR: 1.35,
    envMapIntensity: 1.4,
  });
}

export function buildQrSculpture({
  art,
  geometry,
}: { art: QrArt; geometry: QrGeometry }): THREE.Group {
  const root = new THREE.Group();
  const preset = PRESETS.find((p) => p.id === geometry.preset) ?? PRESETS[0];

  // Encode QR matrix.
  const matrix = encodeQR(art.text || 'https://nihcas.example');
  const n = matrix.length;
  const quiet = 4; // quiet zone modules around the matrix
  const total = n + quiet * 2;
  const bs = geometry.blockSize;
  const slabD = geometry.slabDepth;

  // Slab (high-contrast base).
  const slabW = total * bs + 0.12;
  const slabH = total * bs + 0.12;
  const slab = new THREE.Mesh(
    new THREE.BoxGeometry(slabW, slabH, slabD * 0.6, 4, 4, 2),
    new THREE.MeshStandardMaterial({ color: preset.slab, roughness: 0.5, metalness: 0.1 }),
  );
  slab.position.z = -slabD * 0.4;
  slab.receiveShadow = true;
  slab.castShadow = true;
  root.add(slab);

  // Quiet-zone border (light ring around matrix).
  const borderGeo = new THREE.BoxGeometry(slabW, slabH, slabD * 0.5, 4, 4, 2);
  const border = new THREE.Mesh(borderGeo, moduleMaterial(preset.light, preset.dark, true));
  border.position.z = -slabD * 0.28;
  root.add(border);

  // QR modules: extruded dark blocks on light background.
  const moduleGeo = new THREE.BoxGeometry(bs * 0.92, bs * 0.92, slabD, 2, 2, 2);
  const lightGeo = new THREE.BoxGeometry(bs * 0.92, bs * 0.92, 0.02, 2, 2, 2);
  const lightMat = moduleMaterial(preset.light, preset.dark, true);
  const darkMat = moduleMaterial(preset.light, preset.dark, false);

  const offset = -(total * bs) / 2 + bs / 2;
  for (let y = 0; y < total; y += 1) {
    for (let x = 0; x < total; x += 1) {
      const mx = x - quiet;
      const my = y - quiet;
      const isDark = mx >= 0 && mx < n && my >= 0 && my < n && matrix[my][mx];
      const px = offset + x * bs;
      const py = offset + y * bs;
      if (isDark) {
        const m = new THREE.Mesh(moduleGeo, darkMat);
        m.position.set(px, py, slabD / 2);
        m.castShadow = true;
        m.receiveShadow = true;
        root.add(m);
      } else {
        // Light module flush with slab for clean scanning surface.
        const l = new THREE.Mesh(lightGeo, lightMat);
        l.position.set(px, py, slabD / 2 - 0.01);
        root.add(l);
      }
    }
  }

  // Position handle text is handled by the page via canvas texture overlay (not in GLB).
  // Centre the group.
  const box = new THREE.Box3().setFromObject(root);
  const center = box.getCenter(new THREE.Vector3());
  root.position.set(-center.x, -center.y, -center.z);

  return root;
}
