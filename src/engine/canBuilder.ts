/**
 * Builds a photorealistic beveled 3D aluminum beverage can with a wrapped
 * canvas label, metallic lid, pull-tab geometry, and procedural water
 * condensation droplets. All geometry is Three.js primitives with canvas
 * textures — no external assets.
 */
import * as THREE from 'three';

interface CanArt {
  brand: string;
  flavor: string;
  tagline: string;
  icon: string | null; // data URL or null
}

interface CanGeometry {
  finish: 'matte-mint' | 'chrome-silver' | 'acid-yellow' | 'bubblegum-metallic' | 'obsidian';
}

export const FINISHES: Array<{ id: CanGeometry['finish']; label: string; color: string; tone: 'mint' | 'yellow' | 'pink' | 'ink' }> = [
  { id: 'matte-mint', label: 'Matte Mint', color: '#c3ffdb', tone: 'mint' },
  { id: 'chrome-silver', label: 'Chrome Silver', color: '#eef1f7', tone: 'yellow' },
  { id: 'acid-yellow', label: 'Acid Yellow', color: '#b6ff2e', tone: 'yellow' },
  { id: 'bubblegum-metallic', label: 'Bubblegum Metallic', color: '#ff7ec7', tone: 'pink' },
  { id: 'obsidian', label: 'Obsidian', color: '#1a0d2e', tone: 'ink' },
];

const lidMat = new THREE.MeshPhysicalMaterial({ color: '#eef1f7', metalness: 0.95, roughness: 0.1, clearcoat: 1 });
const tabMat = new THREE.MeshPhysicalMaterial({ color: '#e8b04a', metalness: 0.95, roughness: 0.1, clearcoat: 1 });
const dropletMat = new THREE.MeshStandardMaterial({ color: '#bdefff', metalness: 0, roughness: 0.05, transparent: true, opacity: 0.85 });

function bodyMaterial(finish: CanGeometry['finish'], color: string): THREE.MeshPhysicalMaterial {
  const f = FINISHES.find((p) => p.id === finish) ?? FINISHES[0];
  const isChrome = finish === 'chrome-silver';
  return new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(f.color),
    metalness: isChrome ? 1 : 0.15,
    roughness: isChrome ? 0.08 : 0.55,
    clearcoat: isChrome ? 1 : 0.4,
    clearcoatRoughness: 0.04,
    iridescence: finish === 'bubblegum-metallic' ? 0.4 : 0,
    iridescenceIOR: 1.35,
    envMapIntensity: 1.5,
  });
}

/** Draw the can label onto a canvas. */
function labelTexture({ brand, flavor, tagline, icon }: CanArt): HTMLCanvasElement {
  const s = 4;
  const w = 1024 * s;
  const h = 768 * s;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;

  // Base finish color with subtle gradient.
  const grad = ctx.createLinearGradient(0, 0, w, h);
  grad.addColorStop(0, '#ffffff');
  grad.addColorStop(1, '#d8d8d8');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Icon (top center).
  const iconSize = 220 * s;
  if (icon) {
    const img = new Image();
    img.src = icon;
    img.decode?.().then(() => {});
    ctx.drawImage(img, w / 2 - iconSize / 2, 60 * s, iconSize, iconSize);
  } else {
    ctx.fillStyle = '#b8c0ff';
    ctx.beginPath();
    ctx.arc(w / 2, 170 * s, iconSize / 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#000';
    ctx.lineWidth = 6 * s;
    ctx.stroke();
  }

  // Brand name.
  ctx.fillStyle = '#1a0d2e';
  ctx.font = `bold ${90 * s}px 'Archivo Black', 'Arial Black', Impact, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(brand.toUpperCase(), w / 2, 330 * s);

  // Flavor.
  ctx.fillStyle = '#ff7ec7';
  ctx.font = `bold ${56 * s}px 'Archivo Black', 'Arial Black', Impact, sans-serif`;
  ctx.fillText(flavor.toUpperCase(), w / 2, 420 * s);

  // Tagline.
  ctx.fillStyle = '#6b6075';
  ctx.font = `italic ${30 * s}px 'Space Grotesk', Arial, sans-serif`;
  ctx.fillText(tagline, w / 2, 520 * s);

  // Bottom barcode stripe.
  ctx.fillStyle = '#1a0d2e';
  ctx.fillRect(80 * s, 660 * s, w - 160 * s, 70 * s);
  let bx = 100 * s;
  for (let i = 0; i < 140; i += 1) {
    const wd = Math.random() > 0.5 ? 5 * s : 11 * s;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(bx, 668 * s, wd, 54 * s);
    bx += wd + 4 * s;
  }

  return c;
}

export function buildCan({
  art,
  geometry,
}: { art: CanArt; geometry: CanGeometry }): THREE.Group {
  const root = new THREE.Group();
  const f = FINISHES.find((p) => p.id === geometry.finish) ?? FINISHES[0];
  const bodyMat = bodyMaterial(geometry.finish, f.color);

  // Authentic sleek 330ml/355ml soda can proportions: R = 0.44, H = 1.88
  // (diameter : height ≈ 1 : 2.13).
  const canR = 0.44;
  const canH = 1.88;
  const bottomY = -canH / 2; // -0.94
  const topY = canH / 2; // +0.94

  // ── Body shell: lathe a real can silhouette ──
  // Bottom rim → tapered heel → straight label wall → tapered shoulder
  // → recessed lid well → rolled lip at the rim.
  const lathePoints = [
    new THREE.Vector2(0.36, bottomY), // bottom rim
    new THREE.Vector2(0.44, bottomY + 0.12), // tapered heel (-0.82)
    new THREE.Vector2(0.44, topY - 0.18), // straight label wall (+0.70)
    new THREE.Vector2(0.35, topY - 0.06), // tapered shoulder (+0.88)
    new THREE.Vector2(0.33, topY - 0.03), // recessed lid well (+0.91)
    new THREE.Vector2(0.37, topY), // rolled lip (+0.94)
  ];
  const bodyGeo = new THREE.LatheGeometry(lathePoints, 64, 0, Math.PI * 2);
  const body = new THREE.Mesh(bodyGeo, bodyMat);
  body.castShadow = true;
  body.receiveShadow = true;
  root.add(body);

  // ── Label: printed sleeve on the straight wall, open-ended so it never
  // stretches across the top/bottom caps ──
  const tex = new THREE.CanvasTexture(labelTexture(art));
  tex.colorSpace = THREE.SRGBColorSpace;
  const labelMat = new THREE.MeshStandardMaterial({ map: tex, color: '#ffffff', roughness: 0.3, metalness: 0.1 });
  const label = new THREE.Mesh(
    new THREE.CylinderGeometry(canR + 0.003, canR + 0.003, 1.48, 64, 1, true),
    labelMat,
  );
  label.position.y = -0.06; // centered on the straight wall
  label.rotation.x = Math.PI / 2;
  root.add(label);

  // ── Bottom base disk ──
  const base = new THREE.Mesh(new THREE.CylinderGeometry(canR + 0.03, canR + 0.03, 0.06, 64), lidMat);
  base.position.y = bottomY - 0.03;
  base.castShadow = true;
  base.receiveShadow = true;
  root.add(base);

  // ── Top lid: recessed lid well disk ──
  const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.33, 0.33, 0.04, 64), lidMat);
  lid.position.y = topY + 0.02;
  lid.castShadow = true;
  lid.receiveShadow = true;
  root.add(lid);

  // ── Pull-tab sitting in the recessed lid well ──
  const tab = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.02, 32), tabMat);
  tab.position.set(0, topY + 0.031, 0);
  root.add(tab);
  const tabLever = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.012, 0.03), tabMat);
  tabLever.position.set(0.13, topY + 0.031, 0);
  root.add(tabLever);

  // ── Condensation droplets on the body ──
  const dropletCount = 24;
  for (let i = 0; i < dropletCount; i += 1) {
    const ang = Math.random() * Math.PI * 2;
    const height = bottomY + 0.2 + Math.random() * (canH - 0.6);
    const r = canR + 0.012;
    const drop = new THREE.Mesh(new THREE.SphereGeometry(0.028 + Math.random() * 0.018, 12, 12), dropletMat);
    drop.position.set(Math.cos(ang) * r, height, Math.sin(ang) * r);
    drop.castShadow = true;
    root.add(drop);
  }

  const box = new THREE.Box3().setFromObject(root);
  const center = box.getCenter(new THREE.Vector3());
  root.position.set(-center.x, -center.y, -center.z);

  return root;
}
