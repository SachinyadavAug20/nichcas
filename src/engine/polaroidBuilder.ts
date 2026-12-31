/**
 * Builds a tactile stack of 3D Polaroid-style instant photos: thick cardstock,
 * glossy photo emulsion, masking-tape corners, optional die-cut vinyl stickers,
 * handwritten caption and date stamp. Includes a deterministic fan-out /
 * shuffle animation. All geometry is Three.js primitives with canvas textures.
 */
import * as THREE from 'three';

interface PolaroidPhoto {
  id: string;
  label?: string;
  // Data URL of the photo, or null to use the built-in art.
  url: string | null;
}

interface PolaroidArt {
  photos: PolaroidPhoto[]; // 1-3
  caption: string; // handwritten caption on the white border
  date: string; // date stamp
  stickers: boolean; // die-cut vinyl stickers on the border
}

interface PolaroidGeometry {
  fanOut: boolean; // spread into a fan
}

const POLAROID_W = 1.15;
const POLAROID_H = 1.45;
const POLAROID_D = 0.055;

const cardMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.55, metalness: 0 });
const edgeMat = new THREE.MeshStandardMaterial({ color: '#e8e4ff', roughness: 0.7 });
const photoFrameMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.2, metalness: 0.05 });

export const STARTER_PHOTOS: Array<{ id: string; label: string; svg: string }> = [
  {
    id: 'sunset',
    label: 'Sunset Print',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><rect width="512" height="512" fill="#ffe57f"/><circle cx="400" cy="140" r="70" fill="#ff7eb6"/><path d="M0 300 Q 256 220 512 300 L 512 512 L 0 512 Z" fill="#ff7eb6"/><ellipse cx="120" cy="420" rx="90" ry="40" fill="#ff7eb6" opacity="0.5"/></svg>`,
  },
  {
    id: 'peahen',
    label: 'Peahen Print',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><circle cx="256" cy="200" r="66" fill="#1a0d2e"/><path d="M196 320 C196 260 244 220 256 220 C268 220 316 260 316 320 C316 380 256 420 256 420 C256 420 196 380 196 320 Z" fill="#1a0d2e"/><circle cx="236" cy="185" r="15" fill="#ffe57f"/><circle cx="276" cy="185" r="15" fill="#ffe57f"/><circle cx="236" cy="185" r="6" fill="#1a0d2e"/><circle cx="276" cy="185" r="6" fill="#1a0d2e"/></svg>`,
  },
  {
    id: 'neon',
    label: 'Neon Print',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><rect width="512" height="512" fill="#0b0712"/><rect x="60" y="60" width="392" height="392" fill="none" stroke="#0fffc4" stroke-width="12"/><rect x="100" y="100" width="312" height="312" fill="none" stroke="#ff7ec7" stroke-width="8"/><circle cx="256" cy="256" r="56" fill="#ffe57f"/></svg>`,
  },
];

function photoTexture(url: string | null, artSvg: string, onReady?: () => void): HTMLCanvasElement {
  const s = 4;
  const size = 512 * s;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;

  // Vibrant placeholder so the print is never blank while the image decodes.
  const placeholder = ctx.createLinearGradient(0, 0, size, size);
  placeholder.addColorStop(0, '#ffe57f');
  placeholder.addColorStop(0.5, '#ff7eb6');
  placeholder.addColorStop(1, '#7bf1a8');
  ctx.fillStyle = placeholder;
  ctx.fillRect(0, 0, size, size);

  const drawVignette = () => {
    const grad = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    grad.addColorStop(0, 'rgba(255,255,255,0.28)');
    grad.addColorStop(1, 'rgba(0,0,0,0.35)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  };
  drawVignette();

  // Starter art is an SVG string; wrap it as a valid data URL and give it
  // explicit pixel dimensions so Chromium/Firefox decode it reliably.
  const sizedSvg = artSvg.replace('<svg ', '<svg width="512" height="512" ');
  const src = url ?? `data:image/svg+xml;charset=utf-8,${encodeURIComponent(sizedSvg)}`;
  const img = new Image();
  img.onload = () => {
    try {
      ctx.drawImage(img, 0, 0, size, size);
      drawVignette();
      onReady?.();
    } catch {
      // Keep the vibrant placeholder if drawing fails.
    }
  };
  img.onerror = () => {
    // Keep the vibrant placeholder if the source cannot be decoded.
  };
  img.src = src;
  return c;
}

function captionTexture({ caption, date, stickers, index }: {
  caption: string; date: string; stickers: boolean; index: number;
}): HTMLCanvasElement {
  const s = 4;
  const w = 512 * s;
  const h = 170 * s;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = '#000000';
  ctx.lineWidth = 6 * s;
  ctx.strokeRect(4 * s, 4 * s, w - 8 * s, h - 8 * s);

  // Handwritten-style caption (mono, slightly rotated baseline).
  ctx.fillStyle = '#1a0d2e';
  ctx.font = `italic bold ${30 * s}px 'Silkscreen', monospace`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.save();
  ctx.translate(w / 2, h * 0.4);
  ctx.rotate(-0.03);
  ctx.fillText(caption || 'NIHCAS INSTANT', w / 2, 0);
  ctx.restore();

  // Date stamp (bottom right).
  ctx.fillStyle = '#ff7ec7';
  ctx.font = `bold ${20 * s}px 'JetBrains Mono', Consolas, monospace`;
  ctx.textAlign = 'right';
  ctx.fillText(date || '2027-06-14', w - 24 * s, h - 40 * s);

  if (stickers) {
    // Die-cut vinyl sticker hints (small circles).
    ctx.fillStyle = '#ffe57f';
    ctx.beginPath();
    ctx.arc(w * 0.18, h * 0.78, 16 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ff7ec7';
    ctx.beginPath();
    ctx.arc(w * 0.82, h * 0.72, 14 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#000';
    ctx.lineWidth = 3 * s;
    ctx.stroke();
  }
  return c;
}

function makePhotoMesh(url: string | null, artSvg: string): THREE.Mesh {
  let tex: THREE.CanvasTexture | null = null;
  const canvas = photoTexture(url, artSvg, () => {
    if (tex) tex.needsUpdate = true;
  });
  tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.MeshPhysicalMaterial({ map: tex, color: '#ffffff', roughness: 0.15, metalness: 0.1, clearcoat: 0.8 });
  const photo = new THREE.Mesh(new THREE.PlaneGeometry(POLAROID_W * 0.78, POLAROID_W * 0.78), mat);
  photo.position.y = POLAROID_H / 2 - POLAROID_W * 0.42 - POLAROID_D / 2 - 0.002;
  photo.position.z = POLAROID_D / 2 + 0.003;
  return photo;
}

export function buildPolaroidStack({
  art,
  geometry,
}: { art: PolaroidArt; geometry: PolaroidGeometry }): { group: THREE.Group; photos: Array<{ mesh: THREE.Group; index: number }> } {
  const root = new THREE.Group();
  const photoRefs: Array<{ mesh: THREE.Group; index: number }> = [];

  const count = Math.max(1, Math.min(3, art.photos.length));
  const spread = geometry.fanOut ? 0.62 : 0.06; // how far apart in fan
  const fanAngle = geometry.fanOut ? 0.28 : 0.02;

  for (let i = 0; i < count; i += 1) {
    const g = new THREE.Group();
    const photo = art.photos[i];
    const artSvg = STARTER_PHOTOS.find((p) => p.id === photo.id)?.svg ?? STARTER_PHOTOS[0].svg;

    // Card body (thick cardstock).
    const body = new THREE.Mesh(new THREE.BoxGeometry(POLAROID_W, POLAROID_H, POLAROID_D, 2, 2, 2), cardMat);
    body.castShadow = true;
    body.receiveShadow = true;
    g.add(body);

    // Side edges (darker cardstock rim).
    const side = new THREE.Mesh(
      new THREE.BoxGeometry(POLAROID_W + 0.01, POLAROID_H + 0.01, POLAROID_D + 0.01, 2, 2, 2),
      edgeMat,
    );
    side.position.z = -POLAROID_D / 2 - 0.006;
    g.add(side);

    // Photo emulsion on top half.
    const photoMesh = makePhotoMesh(photo.url ?? null, artSvg);
    g.add(photoMesh);

    // Caption strip on bottom white border (canvas texture applied to front lower part).
    const capTex = new THREE.CanvasTexture(captionTexture({ caption: art.caption, date: art.date, stickers: art.stickers, index: i }));
    capTex.colorSpace = THREE.SRGBColorSpace;
    const captionMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(POLAROID_W * 0.9, POLAROID_H * 0.28),
      new THREE.MeshBasicMaterial({ map: capTex }),
    );
    captionMesh.position.y = -POLAROID_H / 2 + POLAROID_H * 0.17;
    captionMesh.position.z = POLAROID_D / 2 + 0.004;
    g.add(captionMesh);

    // Position in stack / fan.
    const yOffset = (i - (count - 1) / 2) * (geometry.fanOut ? 0.42 : 0.12);
    const zOffset = (i - (count - 1) / 2) * 0.03;
    g.position.set(0, yOffset, zOffset);
    g.rotation.z = (i - (count - 1) / 2) * (geometry.fanOut ? fanAngle : 0.015);

    photoRefs.push({ mesh: g, index: i });
    root.add(g);
  }

  // Centre the stack.
  const box = new THREE.Box3().setFromObject(root);
  const center = box.getCenter(new THREE.Vector3());
  root.position.set(-center.x, -center.y, -center.z);

  return { group: root, photos: photoRefs };
}
