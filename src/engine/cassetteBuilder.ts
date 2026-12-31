/**
 * Builds a detailed 3D retro cassette tape with dual spinning spools, dark
 * magnetic ribbon, and a crisp printed J-card label. All geometry is
 * deterministic Three.js primitives — no external assets required.
 *
 * Shell presets:
 *   clear-frost   - translucent frosted acrylic
 *   mint          - translucent mint plastic
 *   hot-pink      - translucent hot pink plastic
 *   smoked        - dark smoked obsidian plastic
 *   chrome        - polished chrome metal
 */
import * as THREE from 'three';

interface CassetteArt {
  title: string;      // mixtape title on the label
  side: string;       // 'A' | 'B'
  sideLabel: string;  // 'SIDE A' / 'SIDE B' copy
  tracks: string[];   // up to 4 track names
}

interface CassetteGeometry {
  shell: string; // shell preset id
}

const SHELLS: Record<string, {
  label: string;
  color: string;
  transmission: number;
  metalness: number;
  roughness: number;
  clearcoat: number;
  iridescence: number;
}> = {
  'clear-frost': {
    label: 'Clear Frost',
    color: '#e8f5ff',
    transmission: 0.55,
    metalness: 0,
    roughness: 0.28,
    clearcoat: 0.9,
    iridescence: 0.05,
  },
  mint: {
    label: 'Mint Translucent',
    color: '#c3ffdb',
    transmission: 0.6,
    metalness: 0,
    roughness: 0.22,
    clearcoat: 1,
    iridescence: 0.1,
  },
  'hot-pink': {
    label: 'Hot Pink',
    color: '#ff7ec7',
    transmission: 0.5,
    metalness: 0,
    roughness: 0.2,
    clearcoat: 1,
    iridescence: 0.15,
  },
  smoked: {
    label: 'Smoked Obsidian',
    color: '#2a1f33',
    transmission: 0.35,
    metalness: 0.05,
    roughness: 0.18,
    clearcoat: 1,
    iridescence: 0.05,
  },
  chrome: {
    label: 'Chrome Metal',
    color: '#eef1f7',
    transmission: 0,
    metalness: 1,
    roughness: 0.1,
    clearcoat: 1,
    iridescence: 0,
  },
};

function shellMaterial(shell: string): THREE.MeshPhysicalMaterial {
  const s = SHELLS[shell] ?? SHELLS['clear-frost'];
  return new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(s.color),
    metalness: s.metalness,
    roughness: s.roughness,
    clearcoat: s.clearcoat,
    clearcoatRoughness: 0.04,
    transmission: s.transmission,
    thickness: 0.6,
    ior: 1.3,
    iridescence: s.iridescence,
    iridescenceIOR: 1.35,
    envMapIntensity: 1.5,
    side: THREE.DoubleSide,
    transparent: s.transmission > 0.02,
    opacity: 1,
  });
}

const labelMat = new THREE.MeshBasicMaterial({ color: '#ffffff', side: THREE.DoubleSide });
const tapeMat = new THREE.MeshStandardMaterial({ color: '#1a121c', roughness: 0.4, metalness: 0.05 });
const spoolMat = new THREE.MeshStandardMaterial({ color: '#231b26', roughness: 0.55, metalness: 0.1 });
const spoolHubMat = new THREE.MeshStandardMaterial({ color: '#4a3a4a', roughness: 0.6, metalness: 0.15 });
const edgeMat = new THREE.MeshStandardMaterial({ color: '#111111', roughness: 0.7 });

/** Draw the J-card label (title + side + tracks) onto a canvas texture. */
function labelTexture({ title, side, sideLabel, tracks }: CassetteArt): HTMLCanvasElement {
  const s = 4;
  const w = 1024 * s;
  const h = 640 * s;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;

  // Black label background with a thin white border (classic J-card look).
  ctx.fillStyle = '#0b0a10';
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = '#ffe500';
  ctx.lineWidth = 10 * s;
  ctx.strokeRect(8 * s, 8 * s, w - 16 * s, h - 16 * s);

  // Mixtape title (large, top).
  ctx.fillStyle = '#ffe500';
  ctx.font = `bold ${48 * s}px 'Archivo Black', 'Arial Black', Impact, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title.toUpperCase(), w / 2, 120 * s);

  // Divider.
  ctx.strokeStyle = '#ffe500';
  ctx.lineWidth = 6 * s;
  ctx.beginPath();
  ctx.moveTo(120 * s, 210 * s);
  ctx.lineTo(w - 120 * s, 210 * s);
  ctx.stroke();

  // Side badge (top-left).
  ctx.fillStyle = '#ffe500';
  ctx.fillRect(60 * s, 250 * s, 260 * s, 70 * s);
  ctx.fillStyle = '#0b0a10';
  ctx.font = `bold ${34 * s}px 'Archivo Black', 'Arial Black', Impact, sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillText(`SIDE ${side}`, 190 * s, 294 * s);

  // Side label copy (top-right).
  ctx.fillStyle = '#c7c3ff';
  ctx.font = `${24 * s}px 'Space Grotesk', Arial, sans-serif`;
  ctx.textAlign = 'left';
  ctx.fillText(sideLabel, 360 * s, 288 * s);

  // Track list (bottom half).
  ctx.fillStyle = '#e8e4ff';
  ctx.font = `bold ${30 * s}px 'JetBrains Mono', Consolas, monospace`;
  ctx.textAlign = 'left';
  const trackX = 120 * s;
  let ty = 390 * s;
  const labels = ['01', '02', '03', '04'];
  tracks.forEach((track, i) => {
    ctx.fillStyle = '#ffe500';
    ctx.fillText(labels[i] ?? '--', trackX, ty);
    ctx.fillStyle = '#e8e4ff';
    ctx.fillText(track || `Track ${i + 1}`, trackX + 90 * s, ty);
    ty += 62 * s;
  });

  // NIHCAS stamp bottom-right.
  ctx.fillStyle = '#3a3250';
  ctx.font = `bold ${22 * s}px 'Silkscreen', monospace`;
  ctx.textAlign = 'right';
  ctx.fillText('NIHCAS · 2027', w - 60 * s, h - 60 * s);

  return c;
}


// Expose spool references so the page can animate them. We attach them to the
// root's userData so the tool can find them after build.
export interface CassetteBuildResult {
  group: THREE.Group;
  leftSpool: THREE.Group;
  rightSpool: THREE.Group;
  tapeGroup: THREE.Group;
}

export function buildCassetteWithRefs({
  art,
  geometry,
}: { art: CassetteArt; geometry: CassetteGeometry }): CassetteBuildResult {
  const root = new THREE.Group();
  const shell = shellMaterial(geometry.shell);

  const caseW = 2.15;
  const caseH = 1.25;
  const caseD = 0.34;

  const bodyGeo = new THREE.BoxGeometry(caseW, caseH, caseD, 4, 4, 4);
  const body = new THREE.Mesh(bodyGeo, shell);
  body.castShadow = true;
  body.receiveShadow = true;
  root.add(body);

  // Thin perimeter frame (a solid box here would occlude the J-card label).
  const frameD = caseD + 0.06;
  const barH = 0.055;
  const barY = new THREE.BoxGeometry(caseW + 0.06, barH, frameD);
  const topBar = new THREE.Mesh(barY, edgeMat);
  topBar.position.y = caseH / 2 + barH * 0.2;
  const botBar = topBar.clone();
  botBar.position.y = -caseH / 2 - barH * 0.2;
  const barX = new THREE.BoxGeometry(barH, caseH + 0.06, frameD);
  const leftBar = new THREE.Mesh(barX, edgeMat);
  leftBar.position.x = -caseW / 2 - barH * 0.2;
  const rightBar = leftBar.clone();
  rightBar.position.x = caseW / 2 + barH * 0.2;
  root.add(topBar, botBar, leftBar, rightBar);

  const labelTex = new THREE.CanvasTexture(labelTexture(art));
  labelTex.colorSpace = THREE.SRGBColorSpace;
  const labelMat2 = new THREE.MeshBasicMaterial({ map: labelTex, side: THREE.DoubleSide });
  const labelPanel = new THREE.Mesh(new THREE.BoxGeometry(caseW * 0.94, caseH * 0.94, 0.02), labelMat2);
  labelPanel.position.z = caseD / 2 + 0.011;
  root.add(labelPanel);

  const windowR = 0.27;
  const windowGeo = new THREE.RingGeometry(windowR - 0.02, windowR + 0.02, 32);
  const windowMat = new THREE.MeshBasicMaterial({ color: '#000000', side: THREE.DoubleSide, transparent: true, opacity: 0.85 });
  const leftWindow = new THREE.Mesh(windowGeo, windowMat);
  leftWindow.position.set(-0.62, 0, caseD / 2 + 0.012);
  const rightWindow = leftWindow.clone();
  rightWindow.position.x = 0.62;
  root.add(leftWindow, rightWindow);

  const spoolR = 0.24;
  const spoolH = 0.26;
  const makeSpool = (x: number) => {
    const g = new THREE.Group();
    const cylinder = new THREE.Mesh(new THREE.CylinderGeometry(spoolR, spoolR, spoolH, 32), spoolMat);
    cylinder.rotation.x = Math.PI / 2;
    g.add(cylinder);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(spoolR * 0.45, spoolR * 0.45, spoolH + 0.02, 24), spoolHubMat);
    hub.rotation.x = Math.PI / 2;
    g.add(hub);
    const slotGeo = new THREE.BoxGeometry(0.02, spoolR * 0.9, 0.02);
    for (let i = 0; i < 8; i += 1) {
      const ang = (i / 8) * Math.PI * 2;
      const slot = new THREE.Mesh(slotGeo, edgeMat);
      slot.rotation.x = Math.PI / 2;
      slot.rotation.z = ang;
      slot.position.set(Math.cos(ang) * spoolR * 0.5, Math.sin(ang) * spoolR * 0.5, 0);
      g.add(slot);
    }
    g.position.set(x, 0, caseD / 2 + 0.015);
    return g;
  };
  const leftSpool = makeSpool(-0.62);
  const rightSpool = makeSpool(0.62);
  root.add(leftSpool, rightSpool);

  const tapeGroup = new THREE.Group();
  const tapeThick = 0.018;
  const tapeLen = 0.75;
  const tapeY = 0;
  const t1 = new THREE.Mesh(new THREE.BoxGeometry(tapeThick, tapeLen, tapeThick), tapeMat);
  t1.position.set(-0.62 + windowR + tapeThick / 2, tapeY, caseD / 2 + 0.02);
  tapeGroup.add(t1);
  const t2 = t1.clone();
  t2.position.set(0.62 - windowR - tapeThick / 2, tapeY, caseD / 2 + 0.02);
  tapeGroup.add(t2);
  const connGeo = new THREE.BoxGeometry(1.28, tapeThick, tapeThick);
  const topConn = new THREE.Mesh(connGeo, tapeMat);
  topConn.position.set(0, tapeY + tapeLen / 2 + tapeThick / 2, caseD / 2 + 0.02);
  const botConn = topConn.clone();
  botConn.position.set(0, tapeY - tapeLen / 2 - tapeThick / 2, caseD / 2 + 0.02);
  tapeGroup.add(topConn, botConn);
  const wrapGeo = new THREE.CylinderGeometry(spoolR * 0.92, spoolR * 0.92, tapeThick, 24);
  const leftWrap = new THREE.Mesh(wrapGeo, tapeMat);
  leftWrap.rotation.x = Math.PI / 2;
  leftWrap.position.set(-0.62, tapeY, caseD / 2 + 0.022);
  const rightWrap = leftWrap.clone();
  rightWrap.position.set(0.62, tapeY, caseD / 2 + 0.022);
  tapeGroup.add(leftWrap, rightWrap);
  root.add(tapeGroup);

  const box = new THREE.Box3().setFromObject(root);
  const center = box.getCenter(new THREE.Vector3());
  root.position.set(-center.x, -center.y, -center.z);

  return { group: root, leftSpool, rightSpool, tapeGroup };
}
