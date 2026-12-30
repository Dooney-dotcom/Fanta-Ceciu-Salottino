import * as THREE from 'three';
import { std, flat, soft, mesh, G, canvasTexture, mergeStatic, vinyl } from './toon.js';
import { label, onion, plate, scarecrow } from './garden.js';
import { limb } from './sculpt.js';
import { heading } from './studio.js';
import { at, noise, seasonScreen } from './village.js';

// Il castello: un paesaggio vero, non un palco. Davanti l'aia col contadino, poi la valle con la nebbia, la strada coi cipressi che sale
// a zigzag, e in cima al colle il castello, a grandezza naturale: dentro le mura c'è la corte, dove ci si sposta volando.
export const COURT = { x: 8, y: 9, z: -56 }; // il centro della corte
const YARD = { w: 26, d: 24, wall: 5.6 }; // le mura
const LAND = { x0: -135, x1: 135, z0: -195, z1: 32 };
const PHONE = matchMedia('(pointer: coarse)').matches; // meno memoria
const CELLAR = { x: -11.1, z: -1.9 };
const NOTES = { x: -2.2, y: 1.5, z: -1.6 };
const SIGN = { x: 3, z: -2.2 };
const EDICTS = { x: -9.3, y: 2, z: -5.6 }; // da qui in giù: rispetto al centro della corte
const TAPESTRY = { x: 4.05, y: 5.4, w: 3.1, h: 2.13 };
const VAULT = { x: 8.6, z: -8.9 };
const PALACE = { x: -0.4, z: -10.2, w: 13, h: 9.2, d: 5 };

const v = (...p) => new THREE.Vector3(...p);
const { smoothstep, lerp } = THREE.MathUtils;
const TRIM = std(0xe4d0a8, 0.9);
const TILE = std(0xb5603f, 0.9);
const WOOD = std(0x7d5232, 0.8);
const DARK = std(0x3d2a20, 0.9);
const IRON = std(0x2f2c2e, 0.5, 0.5);
const GOLD = std(0xe0ac3c, 0.3, 0.7);
const CRIMSON = std(0x7a1f3a, 0.85);
const CREAM = std(0xf6eedc, 0.85);

/** Altezza del terreno: piano nell'aia, una valle, il colle del castello con la cima spianata, poi colline a perdita d'occhio. */
function ground(x, z) {
  const away = smoothstep(-z, 5, 26);
  const side = smoothstep(Math.abs(x), 18, 60);
  const waves = 1.7 * Math.sin(x * 0.075 + 1.2) * Math.cos(z * 0.06) + 1.5 * Math.sin(x * 0.034 - z * 0.05 + 2);
  const far = smoothstep(-z, 80, 150) * (7 + 5 * Math.sin(x * 0.04 + 0.7) + 4 * Math.sin(x * 0.021 - z * 0.03));
  const low = (waves - 4.2 * smoothstep(-z, 7, 21) * (1 - smoothstep(-z, 60, 100))) * away + side * away * 4.5 + far;
  const hill = 1 - smoothstep(Math.hypot(x - COURT.x, z - COURT.z), 18.5, 45);
  return lerp(low, COURT.y, hill);
}

const ROAD = new THREE.CatmullRomCurve3([[2.6, 14], [1.8, 1], [-1.5, -8], [-8, -15], [-4, -21.5], [7, -24], [15.5, -28], [13.5, -33.5], [8.6, -38], [8, -45]].map(([x, z]) => v(x, 0, z)), false, 'centripetal');
const ROAD_POINTS = ROAD.getSpacedPoints(160);
const offRoad = (x, z) => Math.min(...ROAD_POINTS.map((p) => Math.hypot(p.x - x, p.z - z)));

/** La campagna vista dall'alto, da stendere sul terreno: campi pettinati, siepi, la strada bianca. */
const chart = () => canvasTexture(PHONE ? 2048 : 4096, PHONE ? 1722 : 3444, (g, w) => {
  const k = w / (LAND.x1 - LAND.x0);
  g.scale(k, k);
  g.translate(-LAND.x0, -LAND.z0);
  g.fillStyle = '#a9b25e';
  g.fillRect(-140, -200, 280, 240);
  const crops = [['#d9b95c', '#c9a549'], ['#9db35a', '#8aa24d'], ['#e2c977', '#d2b662'], ['#7f9a4c', '#6f8b42'], ['#b98d58', '#a67b49'], ['#c2bd63', '#b0ad54']];
  g.save();
  g.rotate(0.22);
  for (let i = -13; i < 12; i++) for (let j = -20; j < 6; j++) {
    const n = i * 31 + j * 7 + 500;
    const [a, b] = crops[Math.floor(noise(n) * crops.length)];
    const [x, z] = [i * 14 + (j % 2) * 5, j * 11];
    g.save();
    g.beginPath();
    g.roundRect(x + 0.4, z + 0.4, 13.2, 10.2, 2.4);
    g.clip();
    g.fillStyle = a;
    g.fillRect(x, z, 14, 11);
    g.strokeStyle = b;
    g.lineWidth = 0.34;
    const slant = (noise(n + 3) - 0.5) * 16;
    for (let r = -16; r < 30; r += 0.95) { g.beginPath(); g.moveTo(x + r, z); g.quadraticCurveTo(x + r + slant * 0.7, z + 5, x + r + slant, z + 11); g.stroke(); }
    g.restore();
    g.strokeStyle = '#74884a';
    g.lineWidth = 0.5;
    g.beginPath(); g.roundRect(x + 0.4, z + 0.4, 13.2, 10.2, 2.4); g.stroke();
  }
  g.restore();
  const blob = (x, z, rx, rz, color) => { g.fillStyle = color; g.beginPath(); g.ellipse(x, z, rx, rz, 0, 0, 7); g.fill(); };
  blob(COURT.x, COURT.z, 25, 23, '#9fab5a'); // il prato attorno alle mura
  blob(0, 7, 46, 14.5, '#a6b25c'); // e quello davanti alla casa
  for (let i = 0; i < 500; i++) blob(-44 + noise(i) * 88, -7 + noise(i + 900) * 27, 0.3 + noise(i + 70) * 0.7, 0.18 + noise(i + 30) * 0.3, ['#b5bf69', '#98a652', '#bfc277'][i % 3]);
  blob(-7, 1, 9.5, 5.2, '#d9bd8a'); // l'aia, di terra battuta
  blob(-8, 0.6, 7.6, 3.8, '#e2c998');
  g.lineCap = g.lineJoin = 'round';
  for (const [color, width] of [['#c9ad78', 3], ['#efdfb8', 2.3], ['#f7ecd0', 1.1]]) {
    g.strokeStyle = color;
    g.lineWidth = width;
    g.beginPath();
    ROAD_POINTS.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](p.x, p.z));
    g.stroke();
  }
});

function land(scene) {
  const [w, d] = [LAND.x1 - LAND.x0, LAND.z1 - LAND.z0];
  const geo = new THREE.PlaneGeometry(w, d, 230, 195).rotateX(-Math.PI / 2).translate((LAND.x0 + LAND.x1) / 2, 0, (LAND.z0 + LAND.z1) / 2);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, ground(p.getX(i), p.getZ(i)));
  geo.computeVertexNormals();
  mesh(scene, geo, new THREE.MeshStandardMaterial({ map: chart(), roughness: 1 })).castShadow = false;
}

/** Cielo dell'alba: azzurro in alto, oro all'orizzonte, il sole a sinistra. */
const dawn = () => canvasTexture(2048, 1024, (g, w, h) => {
  const air = g.createLinearGradient(0, 0, 0, h);
  [[0, '#6f9fc4'], [0.4, '#a8c4d0'], [0.62, '#f0d9b8'], [0.76, '#fbd08e'], [0.86, '#ffe3ab'], [1, '#ffe9bf']].forEach(([k, c]) => air.addColorStop(k, c));
  g.fillStyle = air;
  g.fillRect(0, 0, w, h);
  for (let i = 0; i < 34; i++) { // nuvole lunghe, accese da sotto
    const [x, y, s] = [noise(i) * w, h * (0.3 + noise(i + 30) * 0.4), 0.5 + noise(i + 60)];
    for (const [color, dy] of [['rgba(255,196,140,.5)', 5], ['rgba(255,246,228,.6)', 0]]) {
      g.fillStyle = color;
      for (let k = 0; k < 4; k++) { g.beginPath(); g.ellipse(x + (k - 1.5) * 56 * s, y + dy + noise(i * 5 + k) * 10, 70 * s, (4 + noise(i + k) * 7) * s, 0, 0, 7); g.fill(); }
    }
  }
});

const glowMap = (stops) => canvasTexture(256, 256, (g, w) => {
  const r = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
  stops.forEach(([k, c]) => r.addColorStop(k, c));
  g.fillStyle = r;
  g.fillRect(0, 0, w, w);
});

/** Le creste lontane: una dietro l'altra, sempre più chiare. Con i cipressi in cima si capisce quanto sono distanti. */
function ridges(parent) {
  [['#7f9477', -150, 12, 1], ['#9aa88f', -172, 21, 2], ['#b9b8a4', -196, 31, 3], ['#dcc9ac', -222, 42, 4]].forEach(([color, z, h, n]) => {
    const top = (x) => h + Math.sin(x * 0.016 * (1 + n * 0.13) + n * 2.1) * h * 0.24 + Math.sin(x * 0.041 + n) * h * 0.1;
    const shape = new THREE.Shape();
    shape.moveTo(-720, -40);
    for (let x = -720; x <= 720; x += 6) shape.lineTo(x, top(x));
    shape.lineTo(720, -40);
    const paint = new THREE.MeshBasicMaterial({ color, toneMapped: false, fog: false });
    mesh(parent, new THREE.ShapeGeometry(shape), paint, { pos: [0, 0, z], shadow: false });
    if (n < 4) for (let i = 0; i < 46; i++) {
      const x = -210 + noise(i + n * 50) * 420;
      mesh(parent, new THREE.ConeGeometry(0.75, 5 + noise(i) * 3, 6), paint, { pos: [x, top(x) + 1.6, z], shadow: false });
    }
  });
}

/** Molte copie della stessa forma. spots: [x, z, larghezza, altezza, giro]; y aggiunta all'altezza del terreno. */
function many(scene, geometry, material, spots, { y = 0, tint = 0.16 } = {}) {
  const m = new THREE.InstancedMesh(geometry, material, spots.length);
  const o = new THREE.Object3D();
  const c = new THREE.Color();
  spots.forEach(([x, z, w, h, turn = 0], i) => {
    o.position.set(x, ground(x, z) + y * h, z);
    o.rotation.set(0, turn, 0);
    o.scale.set(w, h, w);
    o.updateMatrix();
    m.setMatrixAt(i, o.matrix);
    m.setColorAt(i, c.setScalar(1 - tint + noise(i * 3 + 1) * tint * 2));
  });
  m.castShadow = m.receiveShadow = true;
  scene.add(m);
}

function greenery(scene) {
  // cipressi: ai lati della strada, e a gruppetti sulle colline
  const flame = new THREE.LatheGeometry([[0, 0], [0.16, 0.02], [0.4, 0.12], [0.5, 0.3], [0.44, 0.55], [0.26, 0.8], [0.07, 0.97], [0, 1]].map((p) => new THREE.Vector2(...p)), 11);
  const p = flame.attributes.position;
  for (let i = 0; i < p.count; i++) { const k = 1 + 0.13 * Math.sin(p.getY(i) * 34 + Math.atan2(p.getZ(i), p.getX(i)) * 5); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); }
  flame.computeVertexNormals();
  const cypress = [];
  const tangent = v(0, 0, 0);
  for (let u = 0.37; u < 0.9; u += 0.043) {
    const i = u * 100;
    const q = ROAD.getPointAt(u);
    ROAD.getTangentAt(u, tangent);
    for (const s of [-1, 1]) {
      const [x, z] = [q.x - tangent.z * s * 2.4, q.z + tangent.x * s * 2.4];
      if (offRoad(x, z) > 1.9 && (z > -33 || x > 14)) cypress.push([x, z, 1.05 + noise(i + s) * 0.3, 3.3 + noise(i * 2 + s) * 1.2, i]); // non davanti al portone
    }
  }
  for (const [x, z, n] of [[-30, -44, 7], [36, -44, 6], [-52, -70, 9], [58, -78, 8], [-22, -86, 6], [30, -92, 7], [-13, -53, 4], [29, -62, 5], [-74, -52, 6], [76, -50, 6]])
    for (let i = 0; i < n; i++) cypress.push([x + (i - n / 2) * 1.9, z + noise(i + x) * 3, 1.3 + noise(i) * 0.5, 5 + noise(i + n) * 3, i]);
  many(scene, flame, vinyl({ color: 0x46683f, roughness: 0.95 }), cypress);

  // la vigna: filari che scendono verso la valle, davanti e sul fianco del colle
  const vine = new THREE.IcosahedronGeometry(0.5, 1).scale(1.35, 1, 0.62);
  const vines = [];
  const poles = [];
  const row = (x0, z0, dx, dz, n, turn) => {
    for (let i = 0; i < n; i++) {
      const [x, z] = [x0 + dx * i, z0 + dz * i];
      if (offRoad(x, z) < 2.6) continue;
      vines.push([x, z, 0.95 + noise(i + z0) * 0.25, 0.85 + noise(i * 2 + x0) * 0.35, turn]);
      if (i % 4 === 0) poles.push([x, z, 1, 1]);
    }
  };
  for (let r = 0; r < 9; r++) row(-34 + r * 0.6, -9.5 - r * 2.1, 1.1, 0.12, 24 - r, -0.1);
  for (let r = 0; r < 10; r++) row(20 + r * 2.1, -20 - r * 0.5, 0.16, -1.1, 22, 1.42);
  many(scene, vine, vinyl({ color: 0x7f9a45, roughness: 0.95 }), vines, { y: 0.95, tint: 0.24 });
  many(scene, G.cyl(0.05, 0.06, 1.7, 6), WOOD, poles, { y: 0.8 });

  // olivi: argentati, sparsi
  const crown = new THREE.IcosahedronGeometry(1, 2);
  const c = crown.attributes.position;
  for (let i = 0; i < c.count; i++) { const k = 1 + 0.16 * Math.sin(c.getX(i) * 7 + c.getY(i) * 5) * Math.cos(c.getZ(i) * 6); c.setXYZ(i, c.getX(i) * k, c.getY(i) * k * 0.78, c.getZ(i) * k); }
  crown.attributes.normal.copy(c); // tonda, non sfaccettata
  crown.normalizeNormals();
  const olives = Array.from({ length: 60 }, (_, i) => [-62 + noise(i + 11) * 124, -16 - noise(i + 77) * 62, 1.1 + noise(i) * 0.7, 1.1 + noise(i + 5) * 0.6, i])
    .filter(([x, z]) => offRoad(x, z) > 4 && Math.hypot(x - COURT.x, z - COURT.z) > 24 && !(x < -8 && z > -30) && !(x > 18 && x < 42 && z > -48));
  many(scene, crown, vinyl({ color: 0x9aa97a, roughness: 0.95 }), olives, { y: 1.75 });
  many(scene, G.cyl(0.16, 0.26, 1.7, 8), std(0x7d6a55, 1), olives, { y: 0.6 });

  // papaveri e fili d'erba in primo piano
  const tufts = Array.from({ length: 230 }, (_, i) => [-19 + noise(i + 200) * 38, 4.4 + noise(i + 400) * 5.4, 0.8 + noise(i) * 0.5, 0.18 + noise(i + 8) * 0.3, i]).filter(([x, z]) => offRoad(x, z) > 1.5);
  many(scene, new THREE.ConeGeometry(0.05, 1, 5), vinyl({ color: 0x8fa04c }), tufts, { y: 0.45, tint: 0.25 });
  many(scene, new THREE.SphereGeometry(0.11, 10, 6, 0, 7, 0, 1.7), vinyl({ color: 0xe0452f }), tufts.filter((_, i) => i % 4 === 0), { y: 1.05 });
}

/** Casa colonica: pietra, tetto di coppi, colombaia. */
function farmhouse(parent, x, z, k, turn = 0) {
  const g = at(parent, x, ground(x, z) - 0.2, z, turn);
  g.scale.setScalar(k);
  mesh(g, G.rbox(6, 3.6, 4, 0.05), std(0xe6c28c, 0.95), { pos: [0, 1.8, 0] });
  mesh(g, new THREE.CylinderGeometry(0.1, 3.05, 1.3, 4).rotateY(Math.PI / 4), TILE, { pos: [0, 4.2, 0], scale: [1.55, 1, 1.05] });
  mesh(g, G.rbox(1.7, 2, 1.7, 0.04), std(0xe6c28c, 0.95), { pos: [0.6, 4.8, 0] });
  mesh(g, new THREE.CylinderGeometry(0.05, 1.45, 0.7, 4).rotateY(Math.PI / 4), TILE, { pos: [0.6, 6.1, 0] });
  for (const wx of [-2, -0.7, 1.9]) mesh(g, G.rbox(0.6, 0.9, 0.1, 0.02), DARK, { pos: [wx, 2.4, 2] });
  mesh(g, G.rbox(0.9, 1.7, 0.1, 0.02), WOOD, { pos: [0.6, 0.85, 2] });
}

/** L'aia: la casa con la cantina, le botti, l'orto, la bacheca del foglietto, il cartello, la tavola sotto la quercia. */
function farmyard(parent, { bar, cartello }) {
  const h = at(parent, -13.4, 0, -6.4, 0.3);
  mesh(h, stoneBox(8.4, 5.6, 5), STONEWORK, { pos: [0, 2.8, 0] });
  mesh(h, G.rbox(9.2, 0.22, 5.8, 0.04), TRIM, { pos: [0, 5.65, 0] });
  mesh(h, new THREE.CylinderGeometry(0.2, 4.2, 1.7, 4).rotateY(Math.PI / 4), TILE, { pos: [0, 6.6, 0], scale: [1.6, 1, 1] });
  mesh(h, G.rbox(0.7, 1.7, 0.7, 0.03), std(0xc98a5e, 0.95), { pos: [2.4, 7.2, -0.4] });
  const arch = new THREE.Shape();
  arch.moveTo(-1.15, 0); arch.lineTo(-1.15, 1.7); arch.absarc(0, 1.7, 1.15, Math.PI, 0, true); arch.lineTo(1.15, 0);
  mesh(h, new THREE.ExtrudeGeometry(arch, { depth: 0.1, bevelEnabled: false }), TRIM, { pos: [1.5, 0, 2.48], scale: [1.15, 1.08, 1] });
  mesh(h, new THREE.ExtrudeGeometry(arch, { depth: 0.1, bevelEnabled: false }), DARK, { pos: [1.5, 0, 2.54] });
  plate(h, label(800, 130, bar.toUpperCase(), { bg: '#7a1f3a', fg: '#ffe9bd', size: 92 }), 3.2, 0.52, [1.5, 3.55, 2.56]);
  for (const x of [-2.6, 1.5]) {
    mesh(h, G.rbox(0.9, 1.1, 0.12, 0.02), flat(0xffd98f), { pos: [x, 4.55, 2.5], shadow: false });
    for (const s of [-1, 1]) mesh(h, G.rbox(0.45, 1.15, 0.07, 0.02), std(0x5f7a4a, 0.8), { pos: [x + s * 0.7, 4.55, 2.55] });
  }
  for (let i = 0; i < 26; i++) mesh(h, new THREE.IcosahedronGeometry(0.24 + noise(i) * 0.16, 1), soft(i % 3 ? 0x6f8a44 : 0xb5533c), { pos: [-3.9 + noise(i + 4) * 0.9, 0.3 + i * 0.19, 2.5] }); // la vite sul muro

  const b = at(parent, CELLAR.x, 0, CELLAR.z, 0.18);
  const barrel = (x, y, z, r = 0.62) => {
    const g = at(b, x, y, z);
    g.rotation.x = Math.PI / 2;
    mesh(g, new THREE.LatheGeometry([[0, -0.75], [r * 0.82, -0.75], [r, -0.3], [r, 0.3], [r * 0.82, 0.75], [0, 0.75]].map((q) => new THREE.Vector2(...q)), 28), WOOD);
    for (const y2 of [-0.55, 0.55]) mesh(g, G.torus(r * 0.93, 0.03), IRON, { pos: [0, y2, 0], rot: [Math.PI / 2, 0, 0] });
    mesh(g, G.cyl(r * 0.7, r * 0.7, 0.02, 28), std(0x9a6a42, 0.8), { pos: [0, 0.755, 0] });
    mesh(g, G.cyl(0.05, 0.05, 0.16, 10), GOLD, { pos: [0, 0.8, r * 0.45] });
  };
  for (const x of [-1.35, 0, 1.35]) barrel(x, 0.64, 0);
  for (const x of [-0.68, 0.68]) barrel(x, 1.76, -0.05);
  for (let i = 0; i < 5; i++) { // fiaschi impagliati
    const [x, z] = [-1.4 + i * 0.4, 1.15 + (i % 2) * 0.2];
    mesh(b, G.sphere(0.17, 18, 12), std(0xd9b364, 0.95), { pos: [x, 0.17, z] });
    mesh(b, G.cyl(0.035, 0.09, 0.32, 12), std(0x3f5a34, 0.2), { pos: [x, 0.44, z] });
  }

  const soil = std(0x6b4630, 1);
  mesh(parent, G.rbox(4.2, 0.14, 2.5, 0.06), soil, { pos: [-5.4, 0.03, -0.35] });
  for (const z of [-1.1, -0.35, 0.4]) {
    mesh(parent, limb([[-7.3, 0.08, z], [-5.4, 0.1, z], [-3.5, 0.08, z]], [0.17, 0.21, 0.17], { sides: 12, rings: 20 }), soil);
    for (let i = 0; i < 6; i++) onion(parent, [-7 + i * 0.64, z], i + z * 10);
  }
  scarecrow(parent, -7.7, -1.9);

  const n = at(parent, NOTES.x, 0, NOTES.z, -0.08); // la bacheca delle prove
  for (const s of [-1, 1]) mesh(n, G.cyl(0.06, 0.07, 2.3, 10), WOOD, { pos: [s * 0.82, 1.15, 0] });
  mesh(n, G.rbox(1.8, 1.25, 0.08, 0.03), std(0xb98a58, 0.9), { pos: [0, NOTES.y, 0.05] });
  mesh(n, G.rbox(2.05, 0.1, 0.4, 0.03), TILE, { pos: [0, 2.32, 0.05] });
  plate(n, canvasTexture(860, 580, (g, w, h2) => {
    g.fillStyle = '#c39a68';
    g.fillRect(0, 0, w, h2);
    const pins = [];
    [[150, 160, -0.08], [430, 130, 0.05], [700, 180, -0.04], [210, 420, 0.07], [560, 430, -0.06]].forEach(([x, y, a], i) => {
      g.save();
      g.translate(x, y);
      g.rotate(a);
      g.fillStyle = '#fffaf0';
      g.fillRect(-95, -80, 190, 170);
      if (i === 1 || i === 3) { // la prova regina: un panino
        for (const [c, y2, hh] of [['#d99a4e', -30, 34], ['#8fae4a', 4, 12], ['#e58f94', 16, 16], ['#d99a4e', 32, 30]]) { g.fillStyle = c; g.beginPath(); g.roundRect(-72, y2, 144, hh, 12); g.fill(); }
      } else { g.fillStyle = '#6f5648'; for (let l = 0; l < 6; l++) g.fillRect(-74, -50 + l * 22, 90 + noise(i * 9 + l) * 58, 8); }
      g.restore();
      pins.push([x, y - 66]);
    });
    g.strokeStyle = '#c3202f';
    g.lineWidth = 6;
    g.beginPath(); pins.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](...p)); g.stroke();
    for (const [x, y] of pins) { g.fillStyle = '#c3202f'; g.beginPath(); g.arc(x, y, 13, 0, 7); g.fill(); }
  }), 1.7, 1.15, [0, NOTES.y, 0.1]);

  const s = at(parent, SIGN.x, 0, SIGN.z, -0.12); // il cartello per il castello
  mesh(s, G.cyl(0.07, 0.09, 2.5, 10), WOOD, { pos: [0, 1.25, 0] });
  const arrow = new THREE.Shape([[-1.25, -0.42], [0.95, -0.42], [1.4, 0], [0.95, 0.42], [-1.25, 0.42]].map((q) => new THREE.Vector2(...q)));
  mesh(s, new THREE.ExtrudeGeometry(arrow, { depth: 0.08, bevelEnabled: false }), WOOD, { pos: [0.2, 2, 0.05] });
  const [first, second] = cartello.split('\n');
  plate(s, canvasTexture(840, 280, (g, w, h2) => {
    g.fillStyle = '#7d5232';
    g.fillRect(0, 0, w, h2);
    g.fillStyle = '#fff0cf';
    g.textAlign = 'center';
    g.font = heading(118);
    g.fillText(first, w / 2, 138, w - 40);
    g.font = heading(54);
    g.fillText(second, w / 2, 224, w - 40);
  }), 2.1, 0.7, [0.05, 2, 0.14]);

  // la quercia incornicia la vista, con la tavola sotto
  const o = at(parent, 14.2, 0, -3.2);
  const bark = std(0x6d5240, 1);
  mesh(o, limb([[0, -0.2, 0], [0.15, 1.6, 0], [-0.1, 3.4, 0.1], [-0.3, 5.6, 0]], [0.85, 0.55, 0.45, 0.25]), bark);
  mesh(o, limb([[0, 3, 0], [-1.6, 4.6, 0.3], [-3.2, 5.6, 0.5]], [0.34, 0.24, 0.1]), bark);
  mesh(o, limb([[0, 3.4, 0], [1.5, 5, 0.2], [2.6, 6.2, 0]], [0.32, 0.22, 0.1]), bark);
  const leaves = [vinyl({ color: 0x7d9a48, roughness: 0.95 }), vinyl({ color: 0x92aa52, roughness: 0.95 }), vinyl({ color: 0x67863f, roughness: 0.95 })];
  for (let i = 0; i < 44; i++) {
    const a = i * 2.4;
    const r = Math.sqrt(noise(i)) * 4;
    mesh(o, new THREE.IcosahedronGeometry(0.75 + noise(i + 6) * 0.7, 2), leaves[i % 3], { pos: [Math.cos(a) * r - 0.4, 6.7 + (1 - r / 4.6) * 2 * noise(i + 9) - r * 0.2, Math.sin(a) * r * 0.7] });
  }
  const t = at(parent, 11.3, 0, -1.6, -0.12);
  mesh(t, G.rbox(3.6, 0.09, 1.2, 0.03), CREAM, { pos: [0, 0.98, 0] });
  for (let i = 0; i < 9; i++) mesh(t, G.rbox(0.2, 0.3, 0.02, 0.01), i % 2 ? std(0xc3202f, 0.9) : CREAM, { pos: [(i - 4) * 0.4, 0.84, 0.6] });
  for (const x of [-1.5, 1.5]) for (const z of [-0.45, 0.45]) mesh(t, G.cyl(0.05, 0.05, 0.95, 8), WOOD, { pos: [x, 0.48, z] });
  mesh(t, G.rbox(3.4, 0.08, 0.36, 0.02), WOOD, { pos: [0, 0.5, 1.05] });
  for (const x of [-1.3, 1.3]) mesh(t, G.rbox(0.09, 0.48, 0.3, 0.02), WOOD, { pos: [x, 0.24, 1.05] });
  for (const [x, z] of [[-1.2, 0.1], [0.9, -0.2]]) {
    mesh(t, G.sphere(0.17, 18, 12), std(0xd9b364, 0.95), { pos: [x, 1.18, z] });
    mesh(t, G.cyl(0.035, 0.09, 0.32, 12), std(0x3f5a34, 0.2), { pos: [x, 1.45, z] });
  }
  mesh(t, G.cyl(0.32, 0.32, 0.17, 28), std(0xf0d488, 0.7), { pos: [0.25, 1.11, 0.1] }); // pecorino
  for (let i = 0; i < 4; i++) mesh(t, G.rbox(0.44, 0.08, 0.3, 0.03), [std(0xdca052, 0.8), std(0xe58f94, 0.7), std(0x8fae4a, 0.8), std(0xdca052, 0.8)][i], { pos: [-0.5, 1.06 + i * 0.075, 0.12], rot: [0, 0.2, 0] });

  // balle di fieno e pecore nei prati
  for (const [x, z, a] of [[17, -9.5, 0.4], [21, -13, 1.2], [13.5, -13.5, 0.9], [-12, -31, 0.2], [27, -11, 0.1], [-20, -36, 1]]) {
    const g = at(parent, x, ground(x, z) + 0.85, z, a);
    mesh(g, G.cyl(0.95, 0.95, 1.4, 28), std(0xe0b955, 1), { rot: [0, 0, Math.PI / 2] });
    for (const e of [-1, 1]) for (const r of [0.3, 0.6]) mesh(g, G.torus(r, 0.03), std(0xc79c3e, 1), { pos: [e * 0.7, 0, 0], rot: [0, Math.PI / 2, 0] });
  }
  for (let i = 0; i < 9; i++) {
    const [x, z] = [5.5 + noise(i + 3) * 9.5, -9 - noise(i + 21) * 7];
    if (offRoad(x, z) < 2) continue;
    const g = at(parent, x, ground(x, z), z, noise(i) * 6);
    for (let k = 0; k < 6; k++) mesh(g, G.sphere(0.27, 12, 9), CREAM, { pos: [(k % 3 - 1) * 0.24, 0.62 + (k % 2) * 0.12, k < 3 ? 0.1 : -0.1] });
    mesh(g, G.sphere(0.16, 12, 9), DARK, { pos: [0.56, 0.72, 0], scale: [1.25, 1, 0.85] });
    for (const a of [-0.22, 0.22]) for (const c of [-0.12, 0.12]) mesh(g, G.cyl(0.04, 0.04, 0.4, 6), DARK, { pos: [a, 0.2, c] });
  }
  for (const [x, z, k, turn] of [[-33, -47, 1.1, 0.4], [40, -50, 1.2, -0.5], [-54, -76, 1.5, 0.3], [62, -84, 1.6, -0.3], [-12, -96, 1.6, 0.1]]) farmhouse(parent, x, z, k, turn);
}

/** Pietra a conci: la stessa per tutto, con le coordinate in metri (così i blocchi sono grandi uguali ovunque). */
const STONEWORK = new THREE.MeshStandardMaterial({ roughness: 0.95, map: canvasTexture(1024, 1024, (g, w) => {
  g.fillStyle = '#b8925f';
  g.fillRect(0, 0, w, w);
  const rows = 9;
  for (let r = 0; r < rows; r++) {
    let x = -noise(r) * 150;
    for (let i = 0; x < w; i++) {
      const l = 110 + noise(r * 13 + i) * 130;
      const tone = noise(r * 7 + i * 3);
      g.fillStyle = tone < 0.12 ? '#c79a62' : tone < 0.5 ? '#dfbf8c' : tone < 0.85 ? '#e8cc9c' : '#d3ae78';
      g.beginPath();
      g.roundRect(x + 4, (r * w) / rows + 4, l - 8, w / rows - 8, 10);
      g.fill();
      x += l;
    }
  }
}, { repeat: [1 / 4.5, 1 / 4.5] }) });
function stoneBox(w, h, d) {
  const geo = new THREE.BoxGeometry(w, h, d);
  const uv = geo.attributes.uv;
  const size = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let i = 0; i < uv.count; i++) { const [a, b] = size[Math.floor(i / 4)]; uv.setXY(i, uv.getX(i) * a, uv.getY(i) * b); }
  return geo;
}
function stoneTower(r0, r1, h, seg = 28) {
  const geo = new THREE.CylinderGeometry(r0, r1, h, seg);
  const uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * Math.round((r1 * 6.28) / 4.5) * 4.5, uv.getY(i) * h);
  return geo;
}

/** Merlo ghibellino, a coda di rondine. */
const merlon = () => new THREE.ExtrudeGeometry(new THREE.Shape([[-0.38, 0], [0.38, 0], [0.38, 1.15], [0.19, 1.02], [0, 0.72], [-0.19, 1.02], [-0.38, 1.15]].map((p) => new THREE.Vector2(...p))), { depth: 0.36, bevelEnabled: false });
function battlement(parent, x0, z0, x1, z1, y) {
  const len = Math.hypot(x1 - x0, z1 - z0);
  const n = Math.max(2, Math.round(len / 1.25));
  const turn = Math.atan2(-(z1 - z0), x1 - x0);
  for (let i = 0; i < n; i++) {
    const k = (i + 0.5) / n;
    mesh(parent, merlon(), STONEWORK, { pos: [lerp(x0, x1, k), y, lerp(z0, z1, k)], rot: [0, turn, 0] });
  }
}

/** Il blasone: scudo porpora con la corona e il pallone. */
const crest = (motto) => canvasTexture(560, 900, (g, w, h) => {
  g.fillStyle = '#7a1f3a';
  g.fillRect(0, 0, w, h);
  g.strokeStyle = '#e0ac3c';
  g.lineWidth = 16;
  g.strokeRect(24, 24, w - 48, h - 48);
  g.fillStyle = '#f6eedc';
  g.beginPath(); g.moveTo(120, 250); g.lineTo(440, 250); g.lineTo(440, 450); g.quadraticCurveTo(430, 600, 280, 670); g.quadraticCurveTo(130, 600, 120, 450); g.fill();
  g.fillStyle = '#e0ac3c';
  g.beginPath(); g.moveTo(150, 210); g.lineTo(130, 90); g.lineTo(210, 150); g.lineTo(280, 60); g.lineTo(350, 150); g.lineTo(430, 90); g.lineTo(410, 210); g.fill();
  g.fillStyle = '#7a1f3a';
  g.beginPath(); g.arc(280, 440, 112, 0, 7); g.fill();
  g.fillStyle = '#f6eedc';
  g.beginPath(); g.arc(280, 440, 96, 0, 7); g.fill();
  g.fillStyle = '#7a1f3a';
  for (let i = -1; i < 5; i++) { // le toppe del pallone
    const [x, y, r] = i < 0 ? [280, 440, 36] : [280 + Math.sin(i * 1.257) * 84, 440 - Math.cos(i * 1.257) * 84, 24];
    g.beginPath();
    for (let k = 0; k < 5; k++) g[k ? 'lineTo' : 'moveTo'](x + Math.sin(k * 1.257) * r, y - Math.cos(k * 1.257) * r);
    g.fill();
  }
  if (!motto) return;
  g.fillStyle = '#ffe9bd';
  g.textAlign = 'center';
  g.font = heading(62);
  motto.split(', ').forEach((l, i) => g.fillText(l.toUpperCase(), w / 2, 756 + i * 72, w - 90));
});

/** Finestra a bifora. */
function bifora(parent, x, y, z) {
  mesh(parent, G.rbox(1.7, 2, 0.14, 0.04), TRIM, { pos: [x, y, z] });
  for (const s of [-1, 1]) {
    mesh(parent, G.rbox(0.6, 1.2, 0.16, 0.01), flat(0xffcf86), { pos: [x + s * 0.38, y - 0.2, z + 0.01], shadow: false });
    mesh(parent, G.cyl(0.3, 0.3, 0.16, 24), flat(0xffcf86), { pos: [x + s * 0.38, y + 0.4, z + 0.01], rot: [Math.PI / 2, 0, 0], shadow: false });
  }
  mesh(parent, G.cyl(0.06, 0.06, 1.3, 12), CREAM, { pos: [x, y - 0.15, z + 0.14] });
}

/** Il castello, attorno al centro della corte. */
function castle(parent, { insegna, motto, tv, risultati }) {
  const c = at(parent, COURT.x, COURT.y, COURT.z);
  const [hx, hz, wh] = [YARD.w / 2, YARD.d / 2, YARD.wall];
  // pavimento: lastre, e il tappeto fino al trono
  const slabs = canvasTexture(1024, 1024, (g, w) => {
    g.fillStyle = '#b39468';
    g.fillRect(0, 0, w, w);
    for (let r = 0; r < 10; r++) for (let i = -1; i < 7; i++) {
      g.fillStyle = ['#d8bd8d', '#cfb180', '#e0c89b', '#c9a976'][Math.floor(noise(r * 11 + ((i + 7) % 7)) * 4)];
      g.beginPath(); g.roundRect(i * 146.3 + (r % 2) * 73 + 3, r * 102.4 + 3, 140, 96, 12); g.fill();
    }
  }, { repeat: [4, 4] });
  mesh(c, new THREE.PlaneGeometry(YARD.w, YARD.d), new THREE.MeshStandardMaterial({ map: slabs, roughness: 0.9 }), { rot: [-Math.PI / 2, 0, 0], pos: [0, 0.03, 0] }).castShadow = false;
  mesh(c, G.rbox(2.5, 0.05, 16.5, 0.02), CRIMSON, { pos: [0, 0.05, 3.6] });
  for (const s of [-1, 1]) mesh(c, G.rbox(0.12, 0.06, 16.5, 0.01), GOLD, { pos: [s * 1.12, 0.055, 3.6] });

  // mura: davanti col portone, ai lati; dietro a sinistra solo un parapetto, da cui si vede la campagna
  const front = new THREE.Shape([[-hx, -3], [hx, -3], [hx, wh], [-hx, wh]].map((p) => new THREE.Vector2(...p)));
  const door = new THREE.Path();
  door.moveTo(-2, 0.02); door.lineTo(-2, 2.4); door.absarc(0, 2.4, 2, Math.PI, 0, true); door.lineTo(2, 0.02); door.lineTo(-2, 0.02);
  front.holes.push(door);
  mesh(c, new THREE.ExtrudeGeometry(front, { depth: 1, bevelEnabled: false }), STONEWORK, { pos: [0, 0, hz - 0.5] });
  mesh(c, G.torus(2.1, 0.16, Math.PI), TRIM, { pos: [0, 2.4, hz + 0.52] });
  for (let i = -3; i <= 3; i++) mesh(c, G.cyl(0.06, 0.06, 1.3, 8), IRON, { pos: [i * 0.52, 4.1, hz] }); // la grata, alzata
  battlement(c, -hx, hz + 0.1, hx, hz + 0.1, wh);
  for (const s of [-1, 1]) {
    mesh(c, stoneBox(1, wh + 3, YARD.d), STONEWORK, { pos: [s * hx, wh / 2 - 1.5, 0] });
    battlement(c, s * hx - 0.18, -hz, s * hx - 0.18, hz, wh);
    for (const [x, z, r, h] of [[s * 4.2, hz + 0.4, 1.5, 9], [s * hx, hz, 2, 8.4], [s * hx, -hz, 2, 8.4]]) { // torri tonde
      mesh(c, stoneTower(r, r * 1.12, h + 3), STONEWORK, { pos: [x, h / 2 - 1.5, z] });
      mesh(c, G.cyl(r * 1.16, r * 1.02, 0.5, 28), TRIM, { pos: [x, h, z] });
      for (let i = 0; i < 9; i++) mesh(c, G.rbox(0.5, 0.8, 0.3, 0.02), CREAM, { pos: [x + Math.sin(i * 0.698) * r, h + 0.6, z + Math.cos(i * 0.698) * r], rot: [0, i * 0.698, 0] });
      mesh(c, new THREE.ConeGeometry(r * 1.05, 2, 28), TILE, { pos: [x, h + 1.7, z] });
    }
  }
  mesh(c, stoneBox(6.2, 4.2, 0.7), STONEWORK, { pos: [-9.9, -0.95, -hz + 0.6] });
  mesh(c, G.rbox(6.3, 0.16, 0.95, 0.03), TRIM, { pos: [-9.9, 1.2, -hz + 0.6] });
  plate(c, label(1300, 150, insegna, { bg: '#7a1f3a', fg: '#ffe9bd', size: 100 }), 5, 0.58, [0, wh - 0.38, hz + 0.53]);

  // il palazzo, col trono sotto il baldacchino
  const { x, z, w, h, d } = PALACE;
  mesh(c, stoneBox(w, h + 3, d), STONEWORK, { pos: [x, h / 2 - 1.5, z - d / 2] });
  mesh(c, G.rbox(w + 0.5, 0.35, d + 0.5, 0.04), TRIM, { pos: [x, h, z - d / 2] });
  mesh(c, G.rbox(w + 0.1, 0.18, 0.3, 0.03), TRIM, { pos: [x, 3.6, z + 0.08] });
  battlement(c, x - w / 2, z - 0.1, x + w / 2, z - 0.1, h + 0.15);
  mesh(c, new THREE.CylinderGeometry(0.6, 3.6, 2, 4).rotateY(Math.PI / 4), TILE, { pos: [x, h + 1.1, z - d / 2 - 0.3], scale: [2.2, 1, 0.75] });
  bifora(c, -4.4, 6.1, z + 0.05);
  for (const s of [-1, 1]) {
    const px = x + s * 4.4; // due archi ciechi, con le porte
    mesh(c, G.rbox(1.7, 2.6, 0.12, 0.04), TRIM, { pos: [px, 1.3, z + 0.04] });
    mesh(c, G.rbox(1.35, 2.4, 0.14, 0.02), WOOD, { pos: [px, 1.2, z + 0.06] });
  }
  for (const [y, sw, sd] of [[0.17, 5.4, 4.4], [0.52, 4.6, 3.7], [0.87, 3.8, 3]]) mesh(c, G.rbox(sw, 0.35, sd, 0.04), TRIM, { pos: [0, y, z + sd / 2 + 0.6] });
  mesh(c, G.rbox(2, 0.04, 3.02, 0.01), CRIMSON, { pos: [0, 1.06, z + 2.12] });
  const T = at(c, 0, 1.05, z + 2.1);
  mesh(T, G.rbox(1.6, 0.6, 1.1, 0.06), GOLD, { pos: [0, 0.3, 0] });
  mesh(T, G.rbox(1.3, 0.18, 0.95, 0.08), CRIMSON, { pos: [0, 0.66, 0.05] });
  mesh(T, G.rbox(1.6, 3, 0.22, 0.08), GOLD, { pos: [0, 1.5, -0.5] });
  mesh(T, G.rbox(1.25, 2.1, 0.1, 0.06), CRIMSON, { pos: [0, 1.75, -0.38] });
  for (const s of [-1, 1]) {
    mesh(T, G.rbox(0.22, 0.6, 1.1, 0.06), GOLD, { pos: [s * 0.8, 0.85, 0.02] });
    mesh(T, G.sphere(0.17), GOLD, { pos: [s * 0.8, 3.1, -0.5] });
    mesh(T, G.sphere(0.15), GOLD, { pos: [s * 0.8, 1.22, 0.5] });
  }
  for (let i = -2; i <= 2; i++) mesh(T, new THREE.ConeGeometry(0.13, 0.5 - Math.abs(i) * 0.08, 10), GOLD, { pos: [i * 0.28, 3.2, -0.5] });
  plate(c, crest(motto), 2.6, 4.2, [0, 6.35, z + 0.1]);
  mesh(c, G.cyl(0.07, 0.07, 3.1, 10), GOLD, { pos: [0, 8.5, z + 0.15], rot: [0, 0, Math.PI / 2] });

  // l'arazzo con la stagione
  mesh(c, G.cyl(0.07, 0.07, TAPESTRY.w + 0.5, 10), GOLD, { pos: [TAPESTRY.x, TAPESTRY.y + TAPESTRY.h / 2 + 0.16, z + 0.15], rot: [0, 0, Math.PI / 2] });
  mesh(c, G.rbox(TAPESTRY.w + 0.24, TAPESTRY.h + 0.24, 0.05, 0.01), GOLD, { pos: [TAPESTRY.x, TAPESTRY.y, z + 0.06] });
  plate(c, seasonScreen(tv.replace(/^L'/, '').toUpperCase(), risultati, ['#3d2430', '#7a1f3a', '#f2c14e']), TAPESTRY.w, TAPESTRY.h, [TAPESTRY.x, TAPESTRY.y, z + 0.1]);
  for (let i = 0; i < 13; i++) mesh(c, G.cyl(0.035, 0.05, 0.26, 6), GOLD, { pos: [TAPESTRY.x + (i - 6) * 0.26, TAPESTRY.y - TAPESTRY.h / 2 - 0.22, z + 0.08] });

  // il mastio, con le segrete alla base
  const tower = at(c, 9.1, 0, z - 1.6);
  mesh(tower, stoneBox(5, 21, 5), STONEWORK, { pos: [0, 7.5, 0] });
  mesh(tower, stoneBox(6.3, 2.2, 6.3), STONEWORK, { pos: [0, 18.6, 0] });
  for (let i = 0; i < 6; i++) for (const s of [-1, 1]) { // i beccatelli
    mesh(tower, G.rbox(0.42, 0.9, 0.7, 0.05), TRIM, { pos: [(i - 2.5) * 1.05, 17.2, s * 2.7] });
    mesh(tower, G.rbox(0.7, 0.9, 0.42, 0.05), TRIM, { pos: [s * 2.7, 17.2, (i - 2.5) * 1.05] });
  }
  for (const s of [-1, 1]) { battlement(tower, -3.1, s * 3 - 0.18, 3.1, s * 3 - 0.18, 19.7); battlement(tower, s * 3 - 0.18, -3.1, s * 3 - 0.18, 3.1, 19.7); }
  mesh(tower, stoneBox(2.6, 3.4, 2.6), STONEWORK, { pos: [0, 21.4, 0] });
  mesh(tower, new THREE.CylinderGeometry(0.05, 2.3, 2, 4).rotateY(Math.PI / 4), TILE, { pos: [0, 24.1, 0] });
  for (const y of [7.5, 12]) mesh(tower, G.rbox(0.5, 1.5, 0.1, 0.04), DARK, { pos: [0, y, 2.52] });
  const cave = new THREE.Shape();
  cave.moveTo(-1.25, 0); cave.lineTo(-1.25, 1.6); cave.absarc(0, 1.6, 1.25, Math.PI, 0, true); cave.lineTo(1.25, 0);
  const q = at(c, VAULT.x, 0, VAULT.z - 0.3);
  mesh(q, new THREE.ExtrudeGeometry(cave, { depth: 0.12, bevelEnabled: false }), TRIM, { scale: [1.18, 1.1, 1] });
  mesh(q, new THREE.ExtrudeGeometry(cave, { depth: 0.12, bevelEnabled: false }), std(0x1d1518, 1), { pos: [0, 0, 0.05] });
  for (let i = -3; i <= 3; i++) mesh(q, G.cyl(0.045, 0.045, 2.8, 8), IRON, { pos: [i * 0.34, 1.35, 0.22] });
  for (const y of [0.7, 1.7]) mesh(q, G.rbox(2.4, 0.09, 0.09, 0.02), IRON, { pos: [0, y, 0.22] });
  const chest = at(c, VAULT.x - 0.3, 0, VAULT.z + 1.1, -0.2); // il forziere del toner
  mesh(chest, G.rbox(1.3, 0.62, 0.8, 0.05), WOOD, { pos: [0, 0.31, 0] });
  mesh(chest, new THREE.CylinderGeometry(0.4, 0.4, 1.3, 24, 1, false, 0, Math.PI).rotateZ(Math.PI / 2), WOOD, { pos: [0, 0.62, -0.34], rot: [-0.9, 0, 0] });
  for (const s of [-0.45, 0.45]) mesh(chest, G.rbox(0.1, 0.65, 0.84, 0.02), GOLD, { pos: [s, 0.32, 0] });
  for (let i = 0; i < 4; i++) mesh(chest, G.rbox(0.24, 0.28, 0.3, 0.03), [IRON, std(0x2f9fc0, 0.5), std(0xc3367a, 0.5), std(0xf2c62a, 0.5)][i], { pos: [(i - 1.5) * 0.28, 0.72, 0.1] }); // le cartucce

  // lo scrittoio del presidente e la bacheca degli editti
  const s = at(c, -7.6, 0, -4.5, 0.4);
  mesh(s, G.rbox(2, 0.1, 1, 0.03), WOOD, { pos: [0, 1, 0] });
  for (const a of [-0.85, 0.85]) mesh(s, G.rbox(0.12, 0.98, 0.85, 0.03), WOOD, { pos: [a, 0.5, 0] });
  mesh(s, G.rbox(0.85, 0.03, 0.6, 0.01), CREAM, { pos: [-0.2, 1.07, 0.05], rot: [0, 0.1, 0] });
  mesh(s, G.cyl(0.09, 0.11, 0.14, 16), IRON, { pos: [0.55, 1.12, 0.1] });
  mesh(s, limb([[0.55, 1.15, 0.1], [0.62, 1.5, 0.05], [0.78, 1.82, 0]], [0.012, 0.06, 0.01], { sides: 8, flat: 0.4 }), CREAM);
  for (let i = 0; i < 4; i++) mesh(s, G.rbox(0.5, 0.1, 0.38, 0.02), [CRIMSON, std(0x3f6b8f, 0.8), GOLD, std(0x5f7a4a, 0.8)][i], { pos: [-0.72, 1.1 + i * 0.1, -0.22], rot: [0, i * 0.2, 0] });
  const e = at(c, EDICTS.x, 0, EDICTS.z, 0.3);
  for (const a of [-1.05, 1.05]) mesh(e, G.cyl(0.07, 0.09, 3.1, 10), WOOD, { pos: [a, 1.55, 0] });
  for (const y of [1.02, 2.98]) mesh(e, G.cyl(0.13, 0.13, 2.4, 16), WOOD, { pos: [0, y, 0.08], rot: [0, 0, Math.PI / 2] });
  plate(e, canvasTexture(780, 720, (g, cw, ch) => {
    g.fillStyle = '#f6e7c4';
    g.fillRect(0, 0, cw, ch);
    g.fillStyle = '#7a1f3a';
    g.textAlign = 'center';
    g.font = heading(150);
    g.fillText('EDITTI', cw / 2, 170);
    g.fillStyle = '#6f5648';
    for (let i = 0; i < 9; i++) g.fillRect(80, 232 + i * 36, 420 + noise(i) * 200, 12);
    g.fillStyle = '#c3202f';
    g.beginPath(); g.arc(cw - 150, ch - 130, 74, 0, 7); g.fill();
    g.fillStyle = '#e0ac3c';
    g.font = heading(80);
    g.fillText('D·I', cw - 150, ch - 104);
  }), 1.95, 1.85, [0, EDICTS.y, 0.12]);

  // il pozzo, i bracieri, i cipressi in vaso
  const well = at(c, 9.8, 0, -3);
  mesh(well, stoneTower(0.95, 1, 0.95, 24), STONEWORK, { pos: [0, 0.47, 0] });
  mesh(well, G.torus(0.92, 0.12), TRIM, { pos: [0, 0.97, 0], rot: [Math.PI / 2, 0, 0] });
  mesh(well, G.cyl(0.8, 0.8, 0.02, 24), std(0x24414a, 0.1, 0.2), { pos: [0, 0.8, 0] });
  for (const a of [-1, 1]) mesh(well, G.cyl(0.06, 0.07, 2.2, 8), WOOD, { pos: [a * 0.95, 1.6, 0] });
  mesh(well, G.cyl(0.05, 0.05, 2.1, 8), WOOD, { pos: [0, 2.3, 0], rot: [0, 0, Math.PI / 2] });
  mesh(well, new THREE.CylinderGeometry(0.05, 1.3, 0.75, 4).rotateY(Math.PI / 4), TILE, { pos: [0, 3, 0], scale: [1.25, 1, 0.9] });
  mesh(well, G.cyl(0.02, 0.02, 0.8, 6), CREAM, { pos: [0, 1.9, 0] });
  mesh(well, G.cyl(0.2, 0.15, 0.3, 16), WOOD, { pos: [0, 1.45, 0] });
  for (const a of [-1, 1]) {
    mesh(c, G.cyl(0.42, 0.2, 0.35, 20), IRON, { pos: [a * 3.4, 1.35, -5] });
    for (let i = 0; i < 3; i++) mesh(c, limb([[a * 3.4 + Math.sin(i * 2.1) * 0.45, 0, -5 + Math.cos(i * 2.1) * 0.45], [a * 3.4, 1.25, -5]], [0.04, 0.04], { sides: 6, rings: 2 }), IRON);
    for (const pz of [-7.6, 3.5]) {
      mesh(c, G.cyl(0.55, 0.4, 0.75, 24), std(0xc2683f, 0.85), { pos: [a * 11.4, 0.38, pz] });
      mesh(c, G.sphere(1, 18, 16), vinyl({ color: 0x46683f }), { pos: [a * 11.4, 2.4, pz], scale: [0.55, 1.9, 0.55] });
    }
  }
}

/** Una bandiera che sventola: attaccata a sinistra, l'onda cresce verso l'altro lato. Ritorna wave(t). */
function banner(parent, map, w, h, pos, turn = 0) {
  const geo = new THREE.PlaneGeometry(w, h, 14, 4).translate(w / 2, 0, 0);
  const p = geo.attributes.position;
  mesh(parent, geo, new THREE.MeshStandardMaterial({ map, side: THREE.DoubleSide, roughness: 0.85 }), { pos, rot: [0, turn, 0] });
  return (t) => {
    for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(t * 3.4 - p.getX(i) * (5 / w) + pos[0]) * 0.13 * p.getX(i));
    p.needsUpdate = true;
    geo.computeVertexNormals();
  };
}

/** Costruisce campagna e castello; ritorna spots, shots (come in hq.js) e update(t, camera). */
export function buildCastle(scene, data, sun) {
  scene.fog = new THREE.Fog(0xf3d6a6, 45, 260);
  sun.position.set(-9, 11, 10);
  Object.assign(sun.shadow.camera, { left: -20, right: 20, top: 17, bottom: -14, far: 70 });
  if (!PHONE) sun.shadow.mapSize.setScalar(4096);
  scene.add(sun.target);
  const lamp = new THREE.DirectionalLight(0xffb562, 1.5); // il sole basso, che disegna i bordi
  lamp.position.set(-60, 26, -90);
  scene.add(lamp);

  mesh(scene, new THREE.PlaneGeometry(1500, 330), new THREE.MeshBasicMaterial({ map: dawn(), toneMapped: false, fog: false }), { pos: [0, 118, -250], shadow: false });
  const halo = (map, x, y, z, w, h, opacity, blending = THREE.NormalBlending) => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, opacity, depthWrite: false, toneMapped: false, fog: false, blending }));
    s.position.set(x, y, z);
    s.scale.set(w, h, 1);
    scene.add(s);
    return s;
  };
  halo(glowMap([[0, 'rgba(255,250,225,1)'], [0.09, 'rgba(255,242,196,1)'], [0.13, 'rgba(255,214,130,.55)'], [0.45, 'rgba(255,190,100,.18)'], [1, 'rgba(255,180,90,0)']]), -62, 54, -246, 150, 150, 1, THREE.AdditiveBlending);
  ridges(scene);
  land(scene);
  greenery(scene);
  const still = new THREE.Group();
  farmyard(still, data);
  castle(still, data);
  mergeStatic(still, { deep: true });
  scene.add(still);

  // la nebbia nella valle, a banchi che scivolano
  const fog = glowMap([[0, 'rgba(255,240,214,.95)'], [0.4, 'rgba(255,236,206,.5)'], [1, 'rgba(255,232,200,0)']]);
  const banks = [[-30, -30, 46, 7], [-10, -25, 34, 5], [20, -21, 34, 5], [44, -34, 44, 8], [-48, -58, 60, 11], [-16, -72, 52, 10], [46, -72, 60, 12], [10, -100, 110, 15], [-70, -110, 100, 18], [80, -112, 100, 18]]
    .map(([x, z, w, h], i) => ({ s: halo(fog, x, ground(x, z) + h * 0.22, z, w, h, 0.5), x, i }));

  const [flagMap, bigMap] = [crest(), crest()];
  flagMap.center.set(0.5, 0.5);
  flagMap.rotation = Math.PI / 2;
  const court = at(scene, COURT.x, COURT.y, COURT.z);
  const flags = [banner(court, flagMap, 4.4, 2.6, [9.1, 28.4, PALACE.z - 1.6])];
  mesh(court, G.cyl(0.08, 0.08, 5.4, 8), GOLD, { pos: [9.1, 27.2, PALACE.z - 1.6] });
  for (const s of [-1, 1]) {
    mesh(court, G.cyl(0.06, 0.06, 3.4, 8), GOLD, { pos: [s * 4.2, 13.1, YARD.d / 2 + 0.4] });
    flags.push(banner(court, flagMap, 2.4, 1.4, [s * 4.2, 14, YARD.d / 2 + 0.4]));
    mesh(court, new THREE.PlaneGeometry(1.8, 2.9), new THREE.MeshStandardMaterial({ map: bigMap, roughness: 0.9, side: THREE.DoubleSide }), { pos: [s * 12.44, 3.5, -3.2], rot: [0, -s * Math.PI / 2, 0] });
  }

  // fuoco dei bracieri
  const flames = [-1, 1].flatMap((s) => [0, 1, 2].map((i) => ({ s, i, m: mesh(court, new THREE.ConeGeometry(0.24 - i * 0.05, 0.85 - i * 0.12, 10), flat([0xff7a22, 0xffa833, 0xffe07a][i]), { pos: [s * 3.4, 1.9, -5 + i * 0.05], shadow: false }) })));
  const fires = [-1, 1].map((s) => {
    const l = new THREE.PointLight(0xff9a3c, 14, 9, 1.7);
    l.position.set(s * 3.4, 2.4, -4.4);
    court.add(l);
    return l;
  });

  // fumo: il camino della casa e la sigaretta di Sua Maestà
  const puff = canvasTexture(64, 64, (g, w) => {
    const r = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
    r.addColorStop(0, 'rgba(255,255,255,.9)');
    r.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = r;
    g.fillRect(0, 0, w, w);
  });
  const chimney = v(-13.4 + 2.4 * Math.cos(0.3) - 0.4 * Math.sin(0.3), 8.2, -6.4 - 2.4 * Math.sin(0.3) - 0.4 * Math.cos(0.3));
  const smoke = [[chimney, 1.5, 3.4, 5], [v(COURT.x + 0.42, COURT.y + 2, COURT.z - 5.2), 0.22, 1.1, 4]].flatMap(([from, size, rise, n]) => Array.from({ length: n }, (_, i) => ({ s: halo(puff, from.x, from.y, from.z, size, size, 0), from, size, rise, k0: i / n })));

  // rondini, e il pulviscolo d'oro nell'aria
  const wing = std(0x3a3440, 0.9);
  const swallows = Array.from({ length: 9 }, () => {
    const g = at(scene, 0, 0, 0);
    mesh(g, G.sphere(0.09, 10, 8), wing, { scale: [0.8, 0.8, 2.6], shadow: false });
    return { g, wings: [-1, 1].map((s) => {
      const w = at(g, 0, 0, 0);
      mesh(w, limb([[0, 0, 0], [s * 0.32, 0.05, 0.05], [s * 0.78, 0, -0.24]], [0.07, 0.08, 0.01], { sides: 6, rings: 6, flat: 0.25 }), wing, { shadow: false });
      return w;
    }) };
  });
  const motes = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(Array.from({ length: 170 * 3 }, (_, i) => [(noise(i) - 0.5) * 32, noise(i) * 9, (noise(i) - 0.5) * 24][i % 3]), 3)),
    new THREE.PointsMaterial({ map: puff, color: 0xffe2a0, size: 0.13, transparent: true, opacity: 0.8, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
  scene.add(motes);

  const inCourt = (x, y, z) => v(COURT.x + x, COURT.y + y, COURT.z + z);
  return {
    spots: [
      ['gate', v(COURT.x, COURT.y + 7, COURT.z), 15, 11],
      ['gate', v(SIGN.x + 0.2, 1.7, SIGN.z), 1.4, 0.95],
      ['cellar', v(CELLAR.x, 1.2, CELLAR.z + 0.6), 2, 1.25],
      ['notes', v(NOTES.x, NOTES.y, NOTES.z + 0.1), 0.95, 0.8],
      ['edicts', inCourt(EDICTS.x, EDICTS.y, EDICTS.z), 1.15, 1.1],
      ['vault', inCourt(VAULT.x, 1.5, VAULT.z), 1.5, 1.5],
      ['tapestry', inCourt(TAPESTRY.x, TAPESTRY.y, PALACE.z + 0.1), TAPESTRY.w / 2, TAPESTRY.h / 2],
    ],
    shots: {
      cellar: { pos: v(CELLAR.x + 1.2, 2.7, 4.6), look: v(CELLAR.x, 1.4, CELLAR.z), half: 2.3 },
      notes: { pos: v(NOTES.x + 0.3, 2, 2.2), look: v(NOTES.x, NOTES.y, NOTES.z), half: 1.3 },
      edicts: { pos: inCourt(EDICTS.x + 1.6, 2.6, -1), look: inCourt(EDICTS.x, EDICTS.y, EDICTS.z), half: 1.6 },
      vault: { pos: inCourt(VAULT.x - 1, 2.6, -3), look: inCourt(VAULT.x - 0.1, 1.3, VAULT.z), half: 1.9 },
      tapestry: { pos: inCourt(TAPESTRY.x - 0.3, 5.2, -4), look: inCourt(TAPESTRY.x, TAPESTRY.y, PALACE.z), half: 1.9 },
    },
    update(t, camera) {
      // l'ombra segue il luogo in cui si è: una mappa sola non basterebbe per tutto il paesaggio
      const up = camera && camera.position.z < -30;
      sun.target.position.set(up ? COURT.x : 0, up ? COURT.y : 0, up ? COURT.z : -2);
      sun.position.copy(sun.target.position).add(up ? v(-8, 15, 11) : v(-9, 11, 10));
      motes.position.set(up ? COURT.x : 0, (up ? COURT.y : 0) + Math.sin(t * 0.3) * 0.5, up ? COURT.z : 4);
      motes.rotation.y = Math.sin(t * 0.05) * 0.4;
      flags.forEach((wave) => wave(t));
      banks.forEach(({ s, x, i }) => { s.position.x = x + Math.sin(t * 0.05 + i * 1.9) * 7; s.material.opacity = 0.46 + Math.sin(t * 0.11 + i) * 0.12; });
      flames.forEach(({ m, i, s }) => { m.scale.set(1, 1 + Math.sin(t * (9 + i * 2) + i + s) * 0.22, 1); m.rotation.z = Math.sin(t * 6 + i * 2 + s) * 0.12; });
      fires.forEach((l, i) => { l.intensity = 14 + Math.sin(t * 8.3 + i * 2) * 2.5 + Math.sin(t * 13 + i) * 1.5; });
      smoke.forEach(({ s, from, size, rise, k0 }) => {
        const k = (t * 0.14 + k0) % 1;
        s.position.set(from.x + Math.sin(k * 5 + k0 * 9) * size * 0.5 + k * size, from.y + k * rise, from.z);
        s.scale.setScalar(size * (0.5 + k * 1.6));
        s.material.opacity = 0.55 * Math.sin(k * Math.PI);
      });
      swallows.forEach(({ g, wings }, i) => {
        const a = t * (0.3 + (i % 3) * 0.05) + i * 0.7;
        const r = 8 + (i % 4) * 2.4;
        g.position.set(-22 + Math.cos(a) * r, 14.5 + (i % 5) * 0.8 + Math.sin(a * 2 + i) * 1.1, -30 + Math.sin(a) * r * 0.6);
        g.rotation.y = Math.atan2(-Math.sin(a) * r, Math.cos(a) * r * 0.6);
        wings.forEach((w, k) => { w.rotation.z = (k ? 1 : -1) * (0.15 + Math.sin(t * 9 + i * 2) * 0.5); });
      });
    },
  };
}
