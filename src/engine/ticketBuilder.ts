/**
 * Builds a 3D holographic ticket or a curled thermal receipt. All geometry is
 * deterministic Three.js primitives with canvas-drawn textures — no external
 * assets. The tool toggles between the two modes.
 */
import * as THREE from 'three';

export interface TicketArt {
  eventName: string;
  date: string;
  seat: string;
  row: string;
  // Receipt fields
  items: Array<{ name: string; price: string }>;
  total: string;
  vendor: string;
}

interface TicketGeometry {
  mode: 'ticket' | 'receipt';
  foilColor: string;
}

const ticketMat = new THREE.MeshPhysicalMaterial({
  color: '#ffffff',
  metalness: 1,
  roughness: 0.15,
  clearcoat: 1,
  clearcoatRoughness: 0.03,
  iridescence: 1.0,
  iridescenceIOR: 1.9,
  envMapIntensity: 1.6,
  side: THREE.DoubleSide,
});

const receiptPaperMat = new THREE.MeshStandardMaterial({ color: '#fffef0', roughness: 0.7, metalness: 0 });

/** Draw a holographic concert ticket onto a canvas. */
function ticketTexture({ eventName, date, seat, row }: TicketArt, foilColor: string): HTMLCanvasElement {
  const s = 4;
  const w = 1200 * s;
  const h = 700 * s;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;

  // Dark ticket base.
  ctx.fillStyle = '#2a1650';
  ctx.fillRect(0, 0, w, h);
  // Bright holo sheen sweep so the ticket reads as iridescent foil.
  const sweep = ctx.createLinearGradient(0, 0, w, h);
  sweep.addColorStop(0, 'rgba(255,126,199,0.42)');
  sweep.addColorStop(0.45, 'rgba(123,241,168,0.30)');
  sweep.addColorStop(1, 'rgba(255,229,0,0.35)');
  ctx.fillStyle = sweep;
  ctx.fillRect(0, 0, w, h);

  // Perforated notched edges: black triangles at each corner + edge ticks.
  ctx.fillStyle = '#000000';
  const notch = 40 * s;
  // Corners
  ctx.beginPath();
  ctx.moveTo(notch, 0); ctx.lineTo(0, notch); ctx.lineTo(0, 0); ctx.closePath(); ctx.fill(); // top-left
  ctx.beginPath();
  ctx.moveTo(w - notch, 0); ctx.lineTo(w, notch); ctx.lineTo(w, 0); ctx.closePath(); ctx.fill(); // top-right
  ctx.beginPath();
  ctx.moveTo(notch, h); ctx.lineTo(0, h - notch); ctx.lineTo(0, h); ctx.closePath(); ctx.fill(); // bottom-left
  ctx.beginPath();
  ctx.moveTo(w - notch, h); ctx.lineTo(w, h - notch); ctx.lineTo(w, h); ctx.closePath(); ctx.fill(); // bottom-right

  // Foil stamp (top right).
  const foilGrad = ctx.createRadialGradient(w * 0.72, h * 0.3, 0, w * 0.72, h * 0.3, 110 * s);
  foilGrad.addColorStop(0, foilColor);
  foilGrad.addColorStop(0.45, '#ffffff');
  foilGrad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = foilGrad;
  ctx.beginPath();
  ctx.arc(w * 0.72, h * 0.3, 90 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#000000';
  ctx.lineWidth = 6 * s;
  ctx.stroke();

  // Foil shimmer lines.
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 3 * s;
  for (let i = 0; i < 6; i += 1) {
    const y = h * 0.3 - 70 * s + i * 24 * s;
    ctx.beginPath();
    ctx.moveTo(w * 0.62, y);
    ctx.quadraticCurveTo(w * 0.72, y - 8 * s, w * 0.82, y);
    ctx.stroke();
  }

  // Event name.
  ctx.fillStyle = '#ffffff';
  ctx.font = `bold ${62 * s}px 'Archivo Black', 'Arial Black', Impact, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(eventName.toUpperCase(), w / 2, h * 0.34);

  // Divider line.
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 5 * s;
  ctx.beginPath();
  ctx.moveTo(w * 0.12, h * 0.44);
  ctx.lineTo(w * 0.88, h * 0.44);
  ctx.stroke();

  // Details.
  const detailX = w * 0.14;
  let dy = h * 0.55;
  const line = (label: string, value: string) => {
    ctx.fillStyle = '#b8c0ff';
    ctx.font = `${26 * s}px 'JetBrains Mono', Consolas, monospace`;
    ctx.textAlign = 'left';
    ctx.fillText(label, detailX, dy);
    ctx.fillStyle = '#ffe500';
    ctx.fillText(value, detailX + 340 * s, dy);
    dy += 52 * s;
  };
  line('DATE', date);
  line('ROW', row);
  line('SEAT', seat);
  line('VENUE', 'THE PEAHEN HALL · NIHCAS');

  // Barcode bottom.
  ctx.fillStyle = '#000000';
  let bx = w * 0.12;
  for (let i = 0; i < 200; i += 1) {
    const wd = Math.random() > 0.5 ? 6 * s : 12 * s;
    ctx.fillRect(bx, h * 0.88, wd, 34 * s);
    bx += wd + 4 * s;
  }
  ctx.fillStyle = '#e8e4ff';
  ctx.font = `bold ${22 * s}px 'JetBrains Mono', Consolas, monospace`;
  ctx.textAlign = 'center';
  ctx.fillText(`*${eventName.toUpperCase().replace(/ /g, '')}*`, w / 2, h * 0.94);

  return c;
}

/** Draw a thermal indie receipt onto a canvas. */
function receiptTexture({ vendor, items, total }: TicketArt): HTMLCanvasElement {
  const s = 4;
  const w = 700 * s;
  const h = 1300 * s;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#fffef0';
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = '#d8d0c0';
  ctx.lineWidth = 6 * s;
  ctx.strokeRect(4 * s, 4 * s, w - 8 * s, h - 8 * s);

  // Header.
  ctx.fillStyle = '#1a121c';
  ctx.font = `bold ${34 * s}px 'Archivo Black', 'Arial Black', Impact, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(vendor.toUpperCase(), w / 2, 70 * s);
  ctx.font = `${18 * s}px 'JetBrains Mono', Consolas, monospace`;
  ctx.fillStyle = '#6b6075';
  ctx.fillText('NIHCAS · INDIE THERMAL RECEIPT', w / 2, 114 * s);
  ctx.strokeStyle = '#d8d0c0';
  ctx.lineWidth = 3 * s;
  ctx.beginPath();
  ctx.moveTo(40 * s, 145 * s);
  ctx.lineTo(w - 40 * s, 145 * s);
  ctx.stroke();

  // Items.
  ctx.fillStyle = '#1a121c';
  ctx.font = `bold ${26 * s}px 'JetBrains Mono', Consolas, monospace`;
  ctx.textAlign = 'left';
  ctx.fillText('ITEM', 50 * s, 190 * s);
  ctx.textAlign = 'right';
  ctx.fillText('PRICE', w - 50 * s, 190 * s);
  ctx.strokeStyle = '#d8d0c0';
  ctx.lineWidth = 2 * s;
  ctx.beginPath();
  ctx.moveTo(50 * s, 212 * s);
  ctx.lineTo(w - 50 * s, 212 * s);
  ctx.stroke();

  let ty = 260 * s;
  (items || []).forEach((item) => {
    ctx.fillStyle = '#1a121c';
    ctx.font = `${24 * s}px 'Space Grotesk', Arial, sans-serif`;
    ctx.textAlign = 'left';
    ctx.fillText(item.name, 50 * s, ty);
    ctx.textAlign = 'right';
    ctx.fillText(item.price, w - 50 * s, ty);
    ty += 46 * s;
  });

  ctx.strokeStyle = '#d8d0c0';
  ctx.lineWidth = 3 * s;
  ctx.beginPath();
  ctx.moveTo(50 * s, ty + 10 * s);
  ctx.lineTo(w - 50 * s, ty + 10 * s);
  ctx.stroke();

  ty += 55 * s;
  ctx.fillStyle = '#ffe500';
  ctx.font = `bold ${34 * s}px 'Archivo Black', 'Arial Black', Impact, sans-serif`;
  ctx.textAlign = 'right';
  ctx.fillText('TOTAL', w - 140 * s, ty);
  ctx.fillText(total, w - 50 * s, ty);

  // Footer.
  ty += 90 * s;
  ctx.fillStyle = '#9a90a5';
  ctx.font = `${20 * s}px 'JetBrains Mono', Consolas, monospace`;
  ctx.textAlign = 'center';
  ctx.fillText('THANKS FOR SUPPORTING INDIE.', w / 2, ty);
  ctx.fillText('NO CLOUD. NO AI SLOP.', w / 2, ty + 34 * s);

  // Barcode.
  ty += 90 * s;
  let bx = 50 * s;
  for (let i = 0; i < 120; i += 1) {
    const wd = Math.random() > 0.5 ? 3 * s : 7 * s;
    ctx.fillRect(bx, ty, wd, 44 * s);
    bx += wd + 3 * s;
  }

  return c;
}

export function buildTicket({
  art,
  geometry,
}: { art: TicketArt; geometry: TicketGeometry }): THREE.Group {
  const root = new THREE.Group();

  if (geometry.mode === 'ticket') {
    const tex = new THREE.CanvasTexture(ticketTexture(art, geometry.foilColor));
    tex.colorSpace = THREE.SRGBColorSpace;
    const mat = new THREE.MeshPhysicalMaterial({
      map: tex,
      color: '#ffffff',
      metalness: 0.0,
      roughness: 0.55,
      clearcoat: 0.35,
      clearcoatRoughness: 0.08,
      iridescence: 0.3,
      iridescenceIOR: 1.5,
      envMapIntensity: 0.4,
      emissive: new THREE.Color('#2a1650'),
      emissiveIntensity: 0.1,
      side: THREE.DoubleSide,
    });
    const w = 1.9;
    const h = 1.1;
    const d = 0.05;
    const ticket = new THREE.Mesh(new THREE.BoxGeometry(w, h, d, 4, 4, 4), mat);
    ticket.castShadow = true;
    ticket.receiveShadow = true;
    root.add(ticket);
    // Back face plain — offset just behind the box to avoid z-fighting.
    const back = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: '#1a0d2e' }));
    back.position.z = -d / 2 - 0.003;
    back.rotation.y = Math.PI;
    root.add(back);
  } else {
    // Curled receipt: bend a plane into a gentle arc.
    const w = 0.95;
    const h = 2.4;
    const geo = new THREE.PlaneGeometry(w, h, 1, 24);
    const pos = geo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i += 1) {
      const y = pos.getY(i);
      // Curl along the length: x offset grows with |y|.
      const curl = Math.sin((y / h + 0.5) * Math.PI) * 0.14;
      pos.setX(i, pos.getX(i) + curl);
    }
    geo.computeVertexNormals();
    const tex = new THREE.CanvasTexture(receiptTexture(art));
    tex.colorSpace = THREE.SRGBColorSpace;
    const mat = new THREE.MeshStandardMaterial({
      map: tex,
      color: '#ffffff',
      roughness: 0.75,
      metalness: 0,
      side: THREE.DoubleSide,
    });
    const receipt = new THREE.Mesh(geo, mat);
    receipt.castShadow = true;
    receipt.receiveShadow = true;
    root.add(receipt);
  }

  const box = new THREE.Box3().setFromObject(root);
  const center = box.getCenter(new THREE.Vector3());
  root.position.set(-center.x, -center.y, -center.z);
  return root;
}
