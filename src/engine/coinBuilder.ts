/**
 * Builds a reeded-edge 3D coin with embossed artwork on both faces and curved
 * rim text. All geometry is deterministic Three.js primitives — no assets
 * required beyond an optional photo/emoji canvas texture.
 */

import * as THREE from 'three';

interface CoinArt {
  /** Data URL or null. */
  photo: string | null;
  symbol: string; // emoji or single glyph
  topText: string;  // curved top rim text
  bottomText: string; // curved bottom rim text
}

interface CoinGeometry {
  radius: number;
  thickness: number;
  reeds: number;
}

export function buildCoin({
  art,
  geometry,
  metalColor = '#e8b04a',
}: { art: CoinArt; geometry: CoinGeometry; metalColor?: string }): THREE.Group {
  const root = new THREE.Group();
  const { radius, thickness, reeds } = geometry;

  // ── Reeded edge: a ring of thin radial slats around the circumference ──
  const reedGeo = new THREE.BoxGeometry(0.025, 0.10, thickness * 1.02);
  const reedMat = new THREE.MeshPhysicalMaterial({
    color: metalColor,
    metalness: 0.9,
    roughness: 0.3,
    clearcoat: 0.5,
  });
  for (let i = 0; i < reeds; i += 1) {
    const angle = (i / reeds) * Math.PI * 2;
    const reed = new THREE.Mesh(reedGeo, reedMat);
    reed.position.set(Math.cos(angle) * (radius + 0.04), Math.sin(angle) * (radius + 0.04), 0);
    reed.rotation.z = angle - Math.PI / 2;
    root.add(reed);
  }

  // ── Coin body ──
  const bodyGeo = new THREE.CylinderGeometry(radius, radius, thickness, 64);
  const bodyMat = new THREE.MeshPhysicalMaterial({
    color: metalColor,
    metalness: 0.95,
    roughness: 0.15,
    clearcoat: 1,
    iridescence: 0.15,
    iridescenceIOR: 1.9,
    envMapIntensity: 1.5,
  });
  const body = new THREE.Mesh(bodyGeo, bodyMat);
  // Stand the coin upright facing the camera (cylinder axis defaults to Y).
  body.rotation.x = Math.PI / 2;
  root.add(body);

  // ── Face decals (front & back) ──
  const faceGeo = new THREE.CircleGeometry(radius * 0.92, 64);
  const frontTex = new THREE.CanvasTexture(coinFaceTexture({ ...art, radius, side: 'front' }));
  frontTex.colorSpace = THREE.SRGBColorSpace;
  const backTex = new THREE.CanvasTexture(coinFaceTexture({ ...art, radius, side: 'back' }));
  backTex.colorSpace = THREE.SRGBColorSpace;
  const frontMat = new THREE.MeshBasicMaterial({ map: frontTex, side: THREE.DoubleSide });
  const backMat = new THREE.MeshBasicMaterial({ map: backTex, side: THREE.DoubleSide });

  const front = new THREE.Mesh(faceGeo, frontMat);
  front.position.z = thickness / 2 + 0.001;
  root.add(front);

  const back = new THREE.Mesh(faceGeo, backMat);
  back.position.z = -(thickness / 2 + 0.001);
  back.rotation.y = Math.PI;
  root.add(back);

  // Center everything.
  const box = new THREE.Box3().setFromObject(root);
  const center = box.getCenter(new THREE.Vector3());
  root.position.set(-center.x, -center.y, -center.z);

  return root;
}

/** Draw one coin face onto a canvas: symbol + curved rim text. */
function coinFaceTexture({
  photo,
  symbol,
  topText,
  bottomText,
  radius,
  side,
}: CoinArt & { radius: number; side: 'front' | 'back' }): HTMLCanvasElement {
  const s = 4;
  const size = 1024 * s;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;

  // Metallic face base.
  const grad = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grad.addColorStop(0, '#fff3c4');
  grad.addColorStop(0.55, '#e8b04a');
  grad.addColorStop(1, '#8a5a00');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  ctx.strokeStyle = '#000';
  ctx.lineWidth = 12 * s;
  ctx.beginPath();
  ctx.arc(size / 2, size / 2, size / 2 - 6 * s, 0, Math.PI * 2);
  ctx.stroke();

  // Symbol / photo in the center.
  const symSize = size * 0.5;
  const cx = size / 2;
  const cy = size / 2;
  if (photo) {
    const img = new Image();
    img.src = photo;
    img.decode?.().then(() => {
      // best-effort; texture updates async
    });
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, symSize / 2, 0, Math.PI * 2);
    ctx.clip();
    ctx.drawImage(img, cx - symSize / 2, cy - symSize / 2, symSize, symSize);
    ctx.restore();
    ctx.strokeStyle = '#000';
    ctx.lineWidth = 8 * s;
    ctx.beginPath();
    ctx.arc(cx, cy, symSize / 2, 0, Math.PI * 2);
    ctx.stroke();
  } else if (symbol) {
    ctx.fillStyle = '#6d3c0a';
    ctx.font = `bold ${symSize}px serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(symbol, cx, cy);
  }

  // Curved rim text helper.
  const drawArcText = (text: string, yOffset: number, startAngle: number, sweep: number) => {
    if (!text) return;
    const radiusText = size * 0.42;
    const cyc = size / 2;
    ctx.save();
    ctx.translate(cyc, cyc + yOffset);
    ctx.rotate(startAngle);
    const step = sweep / Math.max(1, text.length - 1);
    ctx.fillStyle = '#4a2a00';
    ctx.font = `bold ${size * 0.07}px 'Archivo Black', 'Arial Black', Impact, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let i = 0; i < text.length; i += 1) {
      ctx.save();
      const ang = startAngle + i * step;
      ctx.rotate(ang);
      ctx.translate(0, -radiusText);
      // rotate letter to stay upright relative to radius
      ctx.rotate(-ang);
      ctx.fillText(text[i], 0, 0);
      ctx.restore();
    }
    ctx.restore();
  };

  const arcSweep = (Math.PI * 2) * 0.62;
  drawArcText(topText, -size * 0.28, -Math.PI / 2 - arcSweep / 2, arcSweep);
  drawArcText(bottomText, size * 0.28, Math.PI / 2 - arcSweep / 2, arcSweep);

  return c;
}
