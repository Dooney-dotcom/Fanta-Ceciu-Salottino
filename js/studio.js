import * as THREE from 'three';
import { std, toon, flat, mesh, G, canvasTexture, roundRect, mergeStatic, FONT } from './toon.js';

// Il "salottino": stanza calda con parquet, tappeto, poltrone ad arco, TV e mensole.
const WALL_Z = -4.6;

function parquet() {
  return canvasTexture(1024, 1024, (g, w, h) => {
    const rows = 16;
    const rh = h / rows;
    const tones = ['#c98f5c', '#c08654', '#d29a66', '#b97f4e', '#cc935f'];
    for (let r = 0; r < rows; r++) {
      let x = -((r * 173) % 260);
      while (x < w) {
        const len = 220 + ((x * 7 + r * 31) % 180);
        g.fillStyle = tones[Math.abs(r * 3 + Math.floor(x / 97)) % tones.length];
        g.fillRect(x, r * rh, len, rh);
        g.fillStyle = 'rgba(70,40,20,.35)';
        g.fillRect(x, r * rh, 3, rh);
        x += len;
      }
      g.fillStyle = 'rgba(70,40,20,.4)';
      g.fillRect(0, r * rh, w, 3);
    }
  }, { repeat: [3, 2] });
}

function rug() {
  return canvasTexture(1024, 1024, (g, w) => {
    const c = w / 2;
    const rings = ['#2f6f73', '#f1e3c6', '#e07a4f', '#f1e3c6', '#2f6f73', '#3d8a8e', '#f1e3c6', '#2f6f73'];
    rings.forEach((col, i) => {
      g.fillStyle = col;
      g.beginPath();
      g.arc(c, c, c * (1 - i * 0.11), 0, Math.PI * 2);
      g.fill();
    });
    g.fillStyle = '#e07a4f';
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      g.beginPath();
      g.arc(c + Math.cos(a) * c * 0.835, c + Math.sin(a) * c * 0.835, 14, 0, Math.PI * 2);
      g.fill();
    }
  });
}

function armchair(parent, color, x, z, rotY) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = rotY;
  parent.add(g);
  const body = std(color, 0.85);
  mesh(g, G.rbox(1.4, 0.3, 1.15, 0.1), body, { pos: [0, 0.22, 0] });
  mesh(g, G.rbox(1.12, 0.16, 1.0, 0.07), std(0xfdf6ea, 0.9), { pos: [0, 0.43, 0.04] });
  mesh(g, G.rbox(1.4, 1.05, 0.3, 0.13), body, { pos: [0, 0.82, -0.48] });
  for (const s of [-1, 1]) mesh(g, G.rbox(0.24, 0.62, 1.15, 0.1), body, { pos: [s * 0.7, 0.5, 0] });
  for (const [lx, lz] of [[-0.55, -0.45], [0.55, -0.45], [-0.55, 0.45], [0.55, 0.45]])
    mesh(g, G.cyl(0.05, 0.04, 0.12, 12), std(0x5a3a24), { pos: [lx, 0.06, lz] });
  return g;
}

function plant(parent, x, z, size = 1) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.scale.setScalar(size);
  parent.add(g);
  mesh(g, G.cyl(0.5, 0.38, 0.85), std(0xd9774a, 0.8), { pos: [0, 0.425, 0] });
  mesh(g, G.cyl(0.52, 0.52, 0.1), std(0xc56a40, 0.8), { pos: [0, 0.82, 0] });
  mesh(g, G.cyl(0.45, 0.45, 0.04), std(0x4a3222, 1), { pos: [0, 0.85, 0] });
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2;
    const tilt = 0.45 + (i % 3) * 0.2;
    const len = 0.75 + (i % 2) * 0.25;
    const leaf = new THREE.Group();
    leaf.position.set(0, 0.85, 0);
    leaf.rotation.set(0, a, tilt);
    g.add(leaf);
    mesh(leaf, G.sphere(1, 16, 10), toon(i % 2 ? 0x3f9b4f : 0x2f8442), { pos: [0, len, 0], scale: [0.2, len, 0.42] });
  }
  return g;
}

function floorLamp(parent, x, z) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  parent.add(g);
  mesh(g, G.cyl(0.32, 0.36, 0.08), std(0x3a3340, 0.5, 0.3), { pos: [0, 0.04, 0] });
  mesh(g, G.cyl(0.035, 0.035, 2.5, 12), std(0x3a3340, 0.5, 0.3), { pos: [0, 1.3, 0] });
  const shade = new THREE.MeshStandardMaterial({ color: 0xfff1d6, emissive: 0xffc875, emissiveIntensity: 0.9, side: THREE.DoubleSide });
  mesh(g, G.cyl(0.32, 0.48, 0.55, 32), shade, { pos: [0, 2.6, 0], shadow: false });
  const light = new THREE.PointLight(0xffc98a, 6, 7, 2);
  light.position.set(0, 2.5, 0);
  g.add(light);
}

function trophy(parent, x, y, z) {
  const pts = [[0, 0], [0.18, 0], [0.18, 0.05], [0.06, 0.08], [0.05, 0.22], [0.16, 0.3], [0.2, 0.5], [0.19, 0.52]].map(([a, b]) => new THREE.Vector2(a, b));
  const gold = std(0xf2c14e, 0.3, 0.8);
  const cup = new THREE.Group();
  cup.position.set(x, y, z);
  parent.add(cup);
  mesh(cup, new THREE.LatheGeometry(pts, 32), gold);
  for (const s of [-1, 1]) mesh(cup, G.torus(0.08, 0.018), gold, { pos: [s * 0.2, 0.4, 0], rot: [0, 0, 0] });
}

function football(parent, x, y, z, r = 0.2) {
  const tex = canvasTexture(256, 128, (g, w, h) => {
    g.fillStyle = '#fafafa';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#2b2233';
    for (let i = 0; i < 10; i++) {
      const cx = (i % 5) * (w / 5) + (i > 4 ? w / 10 : 0) + 20;
      const cy = i > 4 ? h * 0.72 : h * 0.3;
      g.beginPath();
      for (let k = 0; k < 5; k++) {
        const a = (k / 5) * Math.PI * 2 - Math.PI / 2;
        g.lineTo(cx + Math.cos(a) * 14, cy + Math.sin(a) * 14);
      }
      g.fill();
    }
  });
  mesh(parent, G.sphere(r), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.5 }), { pos: [x, y, z], rot: [0.4, 0.8, 0] });
}

function shelf(parent, x) {
  const wood = std(0x9a6440, 0.7);
  for (const y of [1.7, 2.75, 3.8]) mesh(parent, G.rbox(2.6, 0.1, 0.5, 0.03), wood, { pos: [x, y, WALL_Z + 0.3] });
  const colors = [0xd8453b, 0x3a6fd8, 0xf2c14e, 0x22a35a, 0x8a63d2, 0xf08a5d];
  let bx = x - 1.15;
  for (let i = 0; i < 7; i++) {
    const w = 0.13 + (i % 3) * 0.04;
    const h = 0.45 + ((i * 7) % 4) * 0.05;
    mesh(parent, G.rbox(w, h, 0.36, 0.02), std(colors[i % colors.length], 0.8), { pos: [bx + w / 2, 1.75 + h / 2, WALL_Z + 0.3], rot: [0, 0, i === 6 ? 0.25 : 0] });
    bx += w + 0.02;
  }
  trophy(parent, x + 0.65, 1.75, WALL_Z + 0.3);
  return wood;
}

function tvCamera(parent, x, z, rotY) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = rotY;
  parent.add(g);
  const dark = std(0x34303d, 0.5, 0.2);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    mesh(g, G.cyl(0.03, 0.03, 1.8, 8), dark, { pos: [Math.cos(a) * 0.35, 0.85, Math.sin(a) * 0.35], rot: [Math.sin(a) * 0.38, 0, -Math.cos(a) * 0.38] });
  }
  mesh(g, G.rbox(0.7, 0.6, 1.2, 0.1), std(0x4a4656, 0.5, 0.2), { pos: [0, 2, 0] });
  mesh(g, G.cyl(0.24, 0.28, 0.4), dark, { pos: [0, 2, 0.75], rot: [Math.PI / 2, 0, 0] });
  mesh(g, G.sphere(0.06), flat(0xff3b3b), { pos: [0.25, 2.34, 0.45] });
}

/** Schermo della TV: titolo grande e sottotitolo (il tema in corso). */
function drawScreen(g, w, h, title, subtitle) {
  const grad = g.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, '#2f9e55');
  grad.addColorStop(1, '#1f7a40');
  g.fillStyle = grad;
  g.fillRect(0, 0, w, h);
  g.fillStyle = 'rgba(255,255,255,.06)';
  for (let i = 0; i < 8; i += 2) g.fillRect((i * w) / 8, 0, w / 8, h);
  g.strokeStyle = 'rgba(255,255,255,.35)';
  g.lineWidth = 6;
  g.strokeRect(24, 24, w - 48, h - 48);
  g.beginPath();
  g.moveTo(w / 2, 24);
  g.lineTo(w / 2, h - 24);
  g.stroke();
  g.beginPath();
  g.arc(w / 2, h / 2, 90, 0, Math.PI * 2);
  g.stroke();

  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillStyle = 'rgba(0,0,0,.35)';
  roundRect(g, 70, h / 2 - 150, w - 140, 300, 36);
  g.fill();
  g.fillStyle = '#ffffff';
  g.font = `bold 110px ${FONT}`;
  g.fillText(title, w / 2, h / 2 - 50, w - 180);
  g.fillStyle = '#ffd84a';
  let size = 54;
  g.font = `bold ${size}px ${FONT}`;
  while (g.measureText(subtitle).width > w - 200 && size > 26) g.font = `bold ${(size -= 2)}px ${FONT}`;
  g.fillText(subtitle, w / 2, h / 2 + 65, w - 200);
}

/** Costruisce lo studio. Restituisce le posizioni delle poltrone e setScreen(title, subtitle). */
export function buildStudio(scene, chairColors) {
  const room = new THREE.Group();
  const floor = mesh(room, new THREE.PlaneGeometry(30, 22), new THREE.MeshStandardMaterial({ map: parquet(), roughness: 0.6 }), { rot: [-Math.PI / 2, 0, 0], pos: [0, 0, 4] });
  floor.castShadow = false;
  mesh(room, G.cyl(5.4, 5.4, 0.04, 64), new THREE.MeshStandardMaterial({ map: rug(), roughness: 1 }), { pos: [0, 0.02, 0.2] }).castShadow = false;

  // pareti: carta da parati calda + boiserie in legno
  const wallTex = canvasTexture(256, 256, (g, w, h) => {
    g.fillStyle = '#f4e4c8';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#ecd7b4';
    for (let x = 0; x < w; x += 64) g.fillRect(x, 0, 28, h);
  }, { repeat: [12, 3] });
  mesh(room, new THREE.BoxGeometry(30, 9, 0.3), new THREE.MeshStandardMaterial({ map: wallTex, roughness: 0.95 }), { pos: [0, 4.5, WALL_Z - 0.15] });
  for (const s of [-1, 1]) mesh(room, new THREE.BoxGeometry(0.3, 9, 16), std(0xe9d4b0, 0.95), { pos: [s * 11, 4.5, 3.2] });
  const wood = std(0x8a5636, 0.7);
  mesh(room, new THREE.BoxGeometry(30, 1.3, 0.14), wood, { pos: [0, 0.65, WALL_Z + 0.07] });
  mesh(room, new THREE.BoxGeometry(30, 0.12, 0.22), std(0x6e4128, 0.6), { pos: [0, 1.36, WALL_Z + 0.1] });
  for (const s of [-1, 1]) {
    mesh(room, new THREE.BoxGeometry(0.14, 1.3, 16), wood, { pos: [s * 10.78, 0.65, 3.2] });
  }

  // TV con cornice
  mesh(room, G.rbox(6.5, 3.8, 0.24, 0.14), std(0x24222b, 0.4, 0.3), { pos: [0, 3.35, WALL_Z + 0.14] });
  const screenCanvas = document.createElement('canvas');
  screenCanvas.width = 1280;
  screenCanvas.height = 704;
  const screenTex = new THREE.CanvasTexture(screenCanvas);
  screenTex.colorSpace = THREE.SRGBColorSpace;
  screenTex.anisotropy = 8;
  const screenMat = new THREE.MeshBasicMaterial({ map: screenTex, toneMapped: false });
  mesh(room, new THREE.PlaneGeometry(6.1, 3.4), screenMat, { pos: [0, 3.35, WALL_Z + 0.27], shadow: false });
  function setScreen(title, subtitle) {
    drawScreen(screenCanvas.getContext('2d'), screenCanvas.width, screenCanvas.height, title, subtitle);
    screenTex.needsUpdate = true;
  }

  // insegna
  const sign = canvasTexture(1024, 220, (g, w, h) => {
    g.fillStyle = '#2b2233';
    roundRect(g, 0, 0, w, h, 70);
    g.fill();
    g.fillStyle = '#ffd84a';
    roundRect(g, 10, 10, w - 20, h - 20, 62);
    g.fill();
    g.fillStyle = '#2b2233';
    g.font = `bold 128px ${FONT}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('IL SALOTTINO', w / 2, h / 2 + 8, w - 120);
  });
  mesh(room, new THREE.PlaneGeometry(5, 1.07), new THREE.MeshBasicMaterial({ map: sign, alphaTest: 0.5, toneMapped: false }), { pos: [0, 5.9, WALL_Z + 0.02], shadow: false });

  shelf(room, -6.4);
  shelf(room, 6.4);
  football(room, 6.0, 3.05, WALL_Z + 0.3, 0.2);
  plant(room, -6.9, WALL_Z + 0.3, 0.38).position.y = 3.85;
  plant(room, -9.3, -3.3, 1.15);
  plant(room, 9.3, -3.3, 1.15);
  floorLamp(room, -8.3, -1.2);
  floorLamp(room, 8.3, -1.2);
  tvCamera(room, -9, 6.5, 0.7);
  tvCamera(room, 9, 6.5, -0.7);

  // tavolino con tazze, fogli e pallone
  const table = new THREE.Group();
  table.position.set(0, 0, 1.6);
  room.add(table);
  mesh(table, G.cyl(1.15, 1.15, 0.12, 48), std(0x9a6440, 0.55), { pos: [0, 0.6, 0] });
  mesh(table, G.cyl(0.14, 0.2, 0.55, 16), std(0x6e4128, 0.6), { pos: [0, 0.3, 0] });
  mesh(table, G.cyl(0.55, 0.6, 0.06, 32), std(0x6e4128, 0.6), { pos: [0, 0.03, 0] });
  for (const [mx, mz, col] of [[-0.5, -0.2, 0xffffff], [0.45, 0.25, 0xd8453b]]) {
    mesh(table, G.cyl(0.11, 0.1, 0.22, 20), std(col, 0.4), { pos: [mx, 0.77, mz] });
    mesh(table, G.torus(0.06, 0.018), std(col, 0.4), { pos: [mx + 0.12, 0.78, mz] });
  }
  mesh(table, G.rbox(0.5, 0.04, 0.65, 0.01), std(0xffffff, 0.9), { pos: [0.1, 0.68, -0.35], rot: [0, 0.3, 0] });
  football(table, -0.1, 0.86, 0.45, 0.2);

  // poltrone ad arco, rivolte verso la camera
  const seats = chairColors.map((color, i) => {
    const xs = [-4.3, -1.5, 1.5, 4.3];
    const zs = [-0.5, -1.25, -1.25, -0.5];
    const x = xs[i];
    const z = zs[i];
    const rotY = Math.atan2(-x, 7 - z) * 0.8;
    armchair(room, color, x, z, rotY);
    return { x, z, rotY };
  });

  // tutto l'arredo è fermo: una mesh per materiale
  mergeStatic(room, { deep: true });
  scene.add(room);
  return { seats, setScreen };
}
