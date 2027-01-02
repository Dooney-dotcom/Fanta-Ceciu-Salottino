import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { std, flat, soft, mesh, G, canvasTexture, mergeStatic, vinyl, roundRect } from './toon.js';
import { label, plate } from './garden.js';
import { limb } from './sculpt.js';
import { slideTextures } from './slides.js';
import { heading } from './studio.js';
import { PEAK, buildSummit, cloud, glow, makeCabin, skyDome } from './summit.js';
import { at, noise, seasonScreen } from './village.js';

// La montagna. Quattro zone in fila: la terrazza dei consulenti, il rifugio col tabellone a palette, la radura con la scacchiera gigante, la pista con la porta e la funivia.
// La funivia sale fra le nuvole fino alla vetta (summit.js). Qualche pezzo di paesaggio è ancora un segnaposto: lo si "consegna" col pulsante rosso.
const PHONE = matchMedia('(pointer: coarse)').matches; // meno memoria
const STILL = matchMedia('(prefers-reduced-motion: reduce)').matches;
/** Le zone della piazzola, una accanto all'altra: a che x sta il centro di ognuna. Le misure qui sotto sono rispetto al centro della propria zona. */
export const ZONES = { rifugio: 0, terrazza: -38, scacchi: 38, pista: 78 };
export const TABLE = { x: 0, z: 1.15, y: 0.98, w: 11.4, seats: [-4.35, -1.45, 1.45, 4.35] }; // dove siedono i consulenti
export const BOARD = { x: 0.6, z: -0.6, cell: 0.92 }; // la scacchiera
export const THRONE = { x: -9.2, y: 0.42, z: -1.4, turn: 0.25 };
export const STUCK = { x: 2, z: 1.4 }; // dov'è sprofondato
const DECK = 0.12;
const SCREEN = { x: 0, y: 4.35, z: -3.3, w: 6.4, h: 3.6 };
const CHALET = { x: 0, z: -5.4, w: 7, d: 4.6, h: 3.5 };
const FLAP = { x: CHALET.x, y: 3.72, z: CHALET.z + 0.16, w: 5.6, cells: 16 };
const NEWS = { x: -10.6, y: 2, z: -3 };
const SKIS = { x: 7, z: -4.4 };
const SOUP = { x: 12.3, z: -1.2 };
const GOAL = { x: -2.9, z: -2.4, w: 4.8, h: 2.5 };
const STATION = { x: 9.4, z: -7.6 };
const CABIN = { x: STATION.x - 2, y: 2.55, z: STATION.z + 3.7 };
const METER = { x: 8.7, y: 2.9, z: -1.6 };
const BUTTON = { x: 4.9, z: 1.2 };
const SIGN = { x: -5.5, z: 1.1 };
const MOUSE = { x: -2.3, y: 4.05, z: -7 }; // sul tetto
const SCORE = { x: 0.6, y: 3.3, z: -7.2 };

const v = (...p) => new THREE.Vector3(...p);
const { smoothstep, lerp } = THREE.MathUtils;
const SNOW = vinyl({ color: 0xf7fbff, roughness: 0.9 });
const ICE = vinyl({ color: 0xa9dcf2, roughness: 0.12, metalness: 0.1 });
const WOOD = std(0xa86f42, 0.8);
const PLANK = std(0xc08d5c, 0.85);
const DARK = std(0x4a3226, 0.9);
const STONE = std(0x8d929b, 0.95);
const STEEL = std(0x6d7681, 0.4, 0.6);
const RED = vinyl({ color: 0xd93a2b, roughness: 0.4 });
const LIT = flat(0xffd58a);
const ACCENT = 0xe4572e;
const box = (parent, w, h, d, material, x, y, z, turn = 0) => mesh(parent, new THREE.BoxGeometry(w, h, d), material, { pos: [x, y, z], rot: [0, turn, 0] });

// --- il paesaggio ---
const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
function value(x, y) { // rumore morbido fra i punti di una griglia
  const [i, j] = [Math.floor(x), Math.floor(y)];
  const [u, w] = [x - i, y - j].map((k) => k * k * (3 - 2 * k));
  return lerp(lerp(hash(i, j), hash(i + 1, j), u), lerp(hash(i, j + 1), hash(i + 1, j + 1), u), w);
}
const ridge = (x, z) => [1, 0.45, 0.18].reduce((s, k, i) => s + k * (1 - Math.abs(value(x / 2 ** -i / 46 + i * 7.3, z / 2 ** -i / 46 + i * 3.1) * 2 - 1)) ** 1.6, 0) / 1.63;
const PEAKS = [[-62, -165, 58, 46], [-14, -186, 44, 50], [30, -172, 50, 60], [92, -170, 56, 46], [-118, -160, 60, 48], [150, -155, 62, 58], [205, -160, 56, 46], [-175, -165, 60, 44]]; // x, z, larghezza, altezza
/** Altezza del terreno: piano davanti al rifugio, poi il bosco che sale e le montagne. */
export function ground(x, z) {
  const back = smoothstep(-z, 9, 30);
  const side = smoothstep(Math.max(-56 - x, x - 98), 0, 30) * smoothstep(-z, -12, 8);
  const hills = (back * 4 + side * 5) * (0.5 + value(x / 15, z / 15)) + Math.sin(x * 0.4) * 0.05;
  const range = smoothstep(-z, 42, 130) * (3 + ridge(x, z) * 17);
  const tops = Math.max(...PEAKS.map(([px, pz, r, h]) => { const d = Math.hypot(x - px, (z - pz) * 0.85) / r; return d > 1 ? 0 : h * (1 - d) ** 1.25 * (0.72 + 0.5 * ridge(x * 1.3, z * 1.3)); }));
  return hills + Math.max(range, tops + range * 0.35);
}

function land(parent) {
  const geo = new THREE.PlaneGeometry(520, 250, PHONE ? 210 : 300, PHONE ? 105 : 150).rotateX(-Math.PI / 2).translate(20, 0, -95);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, ground(p.getX(i), p.getZ(i)));
  const facets = geo.toNonIndexed(); // a sfaccettature: ogni triangolo ha il suo colore, neve o roccia
  facets.computeVertexNormals();
  const [pos, n] = [facets.attributes.position, facets.attributes.normal];
  const colors = new Float32Array(pos.count * 3);
  const [c, stone, snow, shade, rock, warm] = [new THREE.Color(), new THREE.Color(), new THREE.Color(0xf8fbff), new THREE.Color(0xcfe1f5), new THREE.Color(0x6f7c92), new THREE.Color(0x8d8f9c)];
  for (let i = 0; i < pos.count; i += 3) {
    const [x, y, z] = [pos.getX(i), pos.getY(i), pos.getZ(i)];
    const steep = 1 - n.getY(i);
    const bare = smoothstep(steep - value(x / 14, z / 14) * 0.3, 0.16, 0.34) * smoothstep(y, 7, 13);
    stone.copy(rock).lerp(warm, value(x / 6, y / 4)).multiplyScalar(0.95 + noise(i + 3) * 0.1);
    c.copy(snow).lerp(shade, value(x / 9, z / 9) * 0.7).lerp(stone, bare);
    for (let k = 0; k < 3; k++) c.toArray(colors, (i + k) * 3);
  }
  facets.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  mesh(parent, facets, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }), { shadow: false, receive: true });
}

/** Un abete carico di neve, in una geometria sola coi colori dentro. */
function firGeometry() {
  const parts = [];
  const add = (geo, color, y) => {
    const g = geo.toNonIndexed().translate(0, y, 0);
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(Array.from({ length: g.attributes.position.count }, () => new THREE.Color(color).toArray()).flat()), 3));
    parts.push(g);
  };
  add(new THREE.CylinderGeometry(0.16, 0.22, 0.9, 8), 0x5a3d2c, 0.4);
  for (let i = 0; i < 4; i++) {
    const [r, y] = [1.25 - i * 0.27, 1.25 + i * 0.78];
    add(new THREE.ConeGeometry(r, 1.35, 11), [0x1f5a4a, 0x24634f, 0x296c55, 0x2f755b][i], y);
    add(new THREE.ConeGeometry(r * 0.8, 0.95, 11), 0xf6fbff, y + 0.3);
  }
  return mergeGeometries(parts);
}
function forest(parent) {
  const spots = [];
  for (let i = 0; spots.length < (PHONE ? 250 : 460) && i < 4000; i++) {
    const [x, z] = [20 + (noise(i) - 0.5) * 290, -10 - noise(i + 0.5) ** 1.5 * 76];
    if (z > -13.5 && (Math.abs(x) < 7 || Math.abs(x - ZONES.pista - STATION.x) < 7)) continue; // lì ci sono il rifugio e la funivia
    if (Math.abs(x - ROPE[0].x - ((ROPE[0].z - z) * (ROPE[1].x - ROPE[0].x)) / (ROPE[0].z - ROPE[1].z)) < 4) continue; // la traccia della funivia
    if (Math.hypot(x + 24, z + 88) > 24 && ground(x, z) < 26) spots.push([x, z, 0.75 + noise(i + 9) * 0.85]);
  }
  for (const gap of [-57, -19, 19, 57.5, 97]) for (const [x, z, k] of [[-2.6, -6.5, 1.15], [0.6, -3.6, 1.4], [3, -7, 1.1], [-1.2, 1, 1.2], [2.2, 2.6, 1]]) spots.push([gap + x, z, k]); // macchie di abeti fra una zona e l'altra
  const trees = new THREE.InstancedMesh(firGeometry(), vinyl({ vertexColors: true, roughness: 0.9 }), spots.length);
  const m = new THREE.Matrix4();
  spots.forEach(([x, z, k], i) => trees.setMatrixAt(i, m.compose(v(x, ground(x, z) - 0.1, z), new THREE.Quaternion().setFromAxisAngle(v(0, 1, 0), i), v(k, k * (0.9 + noise(i) * 0.4), k))));
  trees.castShadow = trees.receiveShadow = true;
  trees.frustumCulled = false;
  parent.add(trees);
}

/** La neve calpestata: impronte di scarponi e di gatto, lungo i punti [x, z]. */
const tracks = (boots, paws) => canvasTexture(1536, 768, (g, w, h) => {
  const k = w / 32; // 32 metri per 16
  g.clearRect(0, 0, w, h);
  g.scale(k, k);
  const step = (x, z, a, draw) => { g.save(); g.translate(x + 16, z + 8); g.rotate(a); draw(); g.restore(); };
  const path = (points, every, draw) => {
    const curve = new THREE.CatmullRomCurve3(points.map(([x, z]) => v(x, 0, z)));
    const n = Math.round(curve.getLength() / every);
    for (let i = 0; i < n; i++) {
      const [p, t] = [curve.getPointAt(i / n), curve.getTangentAt(i / n)];
      step(p.x, p.z, Math.atan2(t.z, t.x), () => draw(i % 2 ? 1 : -1));
    }
  };
  g.fillStyle = 'rgba(120,160,205,.38)';
  const boot = (s) => { g.beginPath(); g.ellipse(0, s * 0.13, 0.15, 0.07, 0, 0, 7); g.fill(); };
  const paw = (s) => { g.beginPath(); g.arc(0, s * 0.06, 0.045, 0, 7); g.fill(); for (const a of [-1, 0, 1]) { g.beginPath(); g.arc(0.065, s * 0.06 + a * 0.04, 0.02, 0, 7); g.fill(); } };
  for (const p of boots) path(p, 0.38, boot);
  for (const p of paws) path(p, 0.22, paw);
});

// --- il rifugio ---
const logs = () => canvasTexture(256, 256, (g, w) => {
  for (let i = 0; i < 8; i++) {
    const s = g.createLinearGradient(0, i * 32, 0, i * 32 + 32);
    [[0, '#7c4a2a'], [0.35, '#b3763f'], [0.7, '#9a6034'], [1, '#55301c']].forEach(([k, c]) => s.addColorStop(k, c));
    g.fillStyle = s;
    g.fillRect(0, i * 32, w, 32);
    g.strokeStyle = 'rgba(70,38,20,.28)';
    for (let j = 0; j < 3; j++) { g.beginPath(); g.moveTo(0, i * 32 + 9 + j * 7); g.bezierCurveTo(80, i * 32 + 6 + j * 8, 170, i * 32 + 12 + j * 6, w, i * 32 + 9 + j * 7); g.stroke(); }
  }
}, { repeat: [0.45, 0.45] });

function chalet(parent, { insegna }) {
  const { w, d, h } = CHALET;
  const g = at(parent, CHALET.x, 0, CHALET.z);
  const wall = new THREE.MeshStandardMaterial({ map: logs(), roughness: 0.9 });
  const front = new THREE.Shape([[-w / 2, 0.5], [-w / 2, h], [0, h + 2.55], [w / 2, h], [w / 2, 0.5]].map((p) => new THREE.Vector2(...p)));
  mesh(g, new THREE.ExtrudeGeometry(front, { depth: d, bevelEnabled: false }), wall, { pos: [0, 0, -d] });
  box(g, w + 0.3, 0.8, d + 0.3, STONE, 0, 0.3, -d / 2);
  for (const s of [-1, 1]) {
    for (let i = 0; i < 9; i++) mesh(g, G.cyl(0.19, 0.19, 0.55, 14), WOOD, { pos: [s * (w / 2), 0.75 + i * 0.36, 0.06], rot: [Math.PI / 2, 0, 0] }); // le teste dei tronchi
    const roof = at(g, 0, h + 2.75, -d / 2 + 0.25);
    roof.rotation.z = -s * 0.63;
    box(roof, 5.3, 0.16, d + 1.9, DARK, s * 2.55, 0, 0);
    mesh(roof, G.rbox(5.2, 0.5, d + 1.95, 0.22), SNOW, { pos: [s * 2.55, 0.3, 0] });
    for (let i = 0; i < 12; i++) { // i ghiaccioli, sullo spiovente davanti
      const k = 0.6 + i * 0.4;
      const len = 0.22 + noise(i + s) * 0.5;
      mesh(g, new THREE.ConeGeometry(0.05, len, 8), ICE, { pos: [s * k * 0.81, h + 2.62 - k * 0.59 - len / 2, 1.2], rot: [Math.PI, 0, 0] });
    }
    // finestre accese, con gli scuri e la neve sul davanzale
    const x = s * 2.35;
    box(g, 1.25, 1.2, 0.1, PLANK, x, 1.95, 0.04);
    box(g, 1.02, 0.97, 0.1, LIT, x, 1.95, 0.06);
    box(g, 0.07, 0.97, 0.06, PLANK, x, 1.95, 0.12);
    box(g, 1.02, 0.07, 0.06, PLANK, x, 1.95, 0.12);
    for (const q of [-1, 1]) {
      box(g, 0.5, 1.2, 0.07, RED, x + q * 0.9, 1.95, 0.08, q * -0.12);
      mesh(g, G.sphere(0.09, 12, 8), SNOW, { pos: [x + q * 0.9, 1.95, 0.13], scale: [1, 1, 0.3] });
    }
    mesh(g, G.rbox(1.5, 0.17, 0.34, 0.07), SNOW, { pos: [x, 1.32, 0.2] });
  }
  box(g, 1.3, 2.25, 0.12, PLANK, 0, 1.6, 0.04);
  box(g, 1.06, 2, 0.1, std(0x2f6b56, 0.7), 0, 1.5, 0.09);
  mesh(g, new THREE.CircleGeometry(0.26, 28), LIT, { pos: [0, 2, 0.15], shadow: false });
  mesh(g, G.sphere(0.06, 12, 10), std(0xe0ac3c, 0.3, 0.7), { pos: [0.4, 1.45, 0.17] });
  for (let i = 0; i < 2; i++) box(g, 1.9, 0.26 * (2 - i), 0.45, STONE, 0, 0.13 * (2 - i), 0.45 + i * 0.4);
  plate(g, label(1100, 150, insegna, { bg: '#5a3823', fg: '#ffe9c4', size: 92 }), 3.7, 0.5, [0, 3.02, 0.13]);
  box(g, 1, 2.4, 1, STONE, 2, h + 1.9, -3); // il camino
  mesh(g, G.rbox(1.15, 0.25, 1.15, 0.1), SNOW, { pos: [2, h + 3.2, -3] });
  for (let r = 0; r < 4; r++) for (let i = 0; i < 6 - r; i++) mesh(g, G.cyl(0.17, 0.17, 1.1, 14), r % 2 ? WOOD : PLANK, { pos: [-w / 2 - 0.5, 0.18 + r * 0.29, -0.5 - r * 0.17 - i * 0.34], rot: [0, 0, Math.PI / 2] });
}

/** Il tabellone a palette: gira le lettere una alla volta fino alla scritta richiesta. */
function flapBoard(parent) {
  const LETTERS = " ABCDEFGHIJKLMNOPQRSTUVWXYZÀÈÌÒÙ0123456789.'?![]";
  const [cw, ch] = [128, 190];
  const c = Object.assign(document.createElement('canvas'), { width: cw * FLAP.cells, height: ch });
  const g = c.getContext('2d');
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  const h = (FLAP.w * ch) / (cw * FLAP.cells);
  mesh(parent, G.rbox(FLAP.w + 0.24, h + 0.22, 0.16, 0.05), std(0x1b2029, 0.5), { pos: [FLAP.x, FLAP.y, FLAP.z] });
  plate(parent, tex, FLAP.w, h, [FLAP.x, FLAP.y, FLAP.z + 0.09]);
  const now = Array(FLAP.cells).fill(0);
  let goal = now;
  let last = 0;
  const draw = () => now.forEach((k, i) => {
    g.fillStyle = '#1b2029';
    g.fillRect(i * cw, 0, cw, ch);
    g.fillStyle = '#323a47';
    roundRect(g, i * cw + 6, 6, cw - 12, ch - 12, 14);
    g.fill();
    g.fillStyle = '#fff3d6';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = heading(138);
    g.fillText(LETTERS[k], (i + 0.5) * cw, ch / 2 + 8, cw - 22);
    g.fillStyle = 'rgba(10,13,20,.75)';
    g.fillRect(i * cw + 6, ch / 2 - 2, cw - 12, 4);
  });
  const show = (text) => {
    const line = text.toUpperCase().slice(0, FLAP.cells);
    const pad = Math.floor((FLAP.cells - line.length) / 2);
    goal = now.map((_, i) => Math.max(0, LETTERS.indexOf(line[i - pad] ?? ' ')));
  };
  return { show, update(t) {
    if (t - last < 0.035 && !STILL) return;
    last = t;
    if (now.every((k, i) => k === goal[i])) return;
    now.forEach((k, i) => { if (k !== goal[i]) now[i] = STILL ? goal[i] : (k + 1) % LETTERS.length; });
    draw();
    tex.needsUpdate = true;
  } };
}

// --- la terrazza dei consulenti ---
const FIRMS = [0xf2c21a, 0x6fae2f, 0xe8762c, 0x2b5cb8]; // un colore per studio
function terrace(parent) {
  for (let i = 0; i < 48; i++) box(parent, 0.305, DECK, 7.4, i % 2 ? PLANK : std(0xb58152, 0.85), -7.17 + i * 0.305, DECK / 2, -0.25);
  for (const x of [-7.2, 7.2]) { // la ringhiera di fianco, con la neve sopra
    for (let i = 0; i < 4; i++) box(parent, 0.14, 1.05, 0.14, WOOD, x, 0.6, -3.7 + i * 1.5);
    mesh(parent, G.rbox(0.22, 0.14, 4.9, 0.06), SNOW, { pos: [x, 1.16, -1.45] });
    box(parent, 0.1, 0.09, 4.7, WOOD, x, 0.66, -1.45);
  }
  const { x, y, z, w } = TABLE;
  mesh(parent, G.rbox(w, 0.1, 1.15, 0.04), PLANK, { pos: [x, y - 0.05, z] });
  for (const s of [-1, 0, 1]) { box(parent, 0.12, y - 0.1, 0.9, WOOD, x + s * (w / 2 - 0.5), y / 2, z); }
  TABLE.seats.forEach((sx, i) => {
    mesh(parent, G.cyl(0.36, 0.38, 0.42, 24), WOOD, { pos: [sx, DECK + 0.2, z - 1.28] }); // il ceppo su cui si siede
    const lap = at(parent, sx + 0.02, y, z + 0.02, (i - 1.5) * 0.05);
    mesh(lap, G.rbox(0.86, 0.035, 0.56, 0.015), std(0xb9c0c9, 0.35, 0.6), { pos: [0, 0.02, 0] });
    const lid = at(lap, 0, 0.03, 0.27);
    lid.rotation.x = 0.28;
    mesh(lid, G.rbox(0.86, 0.56, 0.03, 0.015), std(0xc9cfd6, 0.35, 0.6), { pos: [0, 0.28, 0] });
    mesh(lid, new THREE.CircleGeometry(0.085, 26), flat(FIRMS[i]), { pos: [0, 0.3, 0.02], shadow: false });
    mesh(parent, G.cyl(0.075, 0.055, 0.17, 18), soft(0xffffff), { pos: [sx + 0.68, y + 0.085, z + 0.25] });
    mesh(parent, G.cyl(0.08, 0.08, 0.03, 18), soft(FIRMS[i]), { pos: [sx + 0.68, y + 0.18, z + 0.25] });
  });
  for (let i = 0; i < 3; i++) for (let k = 0; k < 4 + i * 3; k++) mesh(parent, G.rbox(0.42, 0.018, 0.3, 0.004), soft(k % 4 ? 0xffffff : 0xdfe4ea), { pos: [[-5.3, 0, 5.35][i], y + 0.01 + k * 0.018, z - 0.2], rot: [0, noise(k + i * 9) * 0.5 - 0.25, 0] }); // le stampe, da ristampare
  mesh(parent, limb([[-5.5, y, z + 0.4], [-6, 0.3, z + 0.8], [-7, 0.14, z + 1.6], [-10, 0.05, z + 1]], [0.02, 0.02, 0.02, 0.02], { sides: 6 }), DARK); // la prolunga
  // lo schermo, fra due sci piantati
  for (const s of [-1, 1]) mesh(parent, G.rbox(0.22, 6.6, 0.07, 0.03), s < 0 ? RED : soft(0x2b5cb8), { pos: [SCREEN.x + s * (SCREEN.w / 2 + 0.22), 3.3, SCREEN.z - 0.05] });
  mesh(parent, G.rbox(SCREEN.w + 0.16, SCREEN.h + 0.16, 0.06, 0.03), std(0x2a2f38, 0.5), { pos: [SCREEN.x, SCREEN.y, SCREEN.z - 0.05] });
  // il fungo che scalda la montagna
  const f = at(parent, -6.7, DECK, -2);
  mesh(f, G.cyl(0.32, 0.36, 0.6, 24), STEEL, { pos: [0, 0.3, 0] });
  mesh(f, G.cyl(0.05, 0.05, 2.2, 10), STEEL, { pos: [0, 1.5, 0] });
  mesh(f, G.cyl(0.2, 0.16, 0.34, 20), flat(0xff8a3c), { pos: [0, 2.62, 0], shadow: false });
  mesh(f, new THREE.ConeGeometry(0.85, 0.24, 30), STEEL, { pos: [0, 2.94, 0] });
}

/** Il tassametro: euro che corrono. Ritorna show(euro). */
function taximeter(parent) {
  const c = Object.assign(document.createElement('canvas'), { width: 640, height: 400 });
  const g = c.getContext('2d');
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const m = at(parent, METER.x, METER.y, METER.z, -0.2);
  m.scale.setScalar(1.25);
  mesh(m, G.rbox(1.9, 1.24, 0.3, 0.1), vinyl({ color: 0xf2c21a, roughness: 0.4 }));
  plate(m, tex, 1.68, 1.05, [0, 0, 0.16]);
  mesh(m, G.cyl(0.07, 0.07, 2.3, 12), STEEL, { pos: [0, -1.5, -0.05] });
  mesh(m, G.rbox(0.7, 0.26, 0.24, 0.06), flat(0xfff2c4), { pos: [0, 0.76, 0], shadow: false });
  let shown;
  return (euro) => {
    if (euro === shown) return;
    shown = euro;
    g.fillStyle = '#14171d';
    g.fillRect(0, 0, 640, 400);
    g.textAlign = 'center';
    g.fillStyle = '#fff3d6';
    g.font = heading(62);
    g.fillText('LA PARCELLA', 320, 90);
    g.fillStyle = '#ff6a3d';
    g.font = heading(132);
    g.fillText(`€ ${euro.toLocaleString('it-IT', { useGrouping: 'always' })}`, 320, 245, 600);
    g.fillStyle = '#9aa4b2';
    g.font = heading(42);
    g.fillText('IVA e neve escluse', 320, 340);
    tex.needsUpdate = true;
  };
}

// --- gli scacchi ---
const PROFILES = { // metà sagoma, tornita: [raggio, altezza]
  p: [[0.2, 0], [0.2, 0.06], [0.13, 0.12], [0.08, 0.32], [0.13, 0.36], [0.07, 0.4], [0.12, 0.5], [0.1, 0.6], [0, 0.64]],
  r: [[0.23, 0], [0.23, 0.07], [0.16, 0.14], [0.13, 0.48], [0.19, 0.54], [0.19, 0.74], [0.12, 0.74], [0.12, 0.66], [0, 0.66]],
  n: [[0.23, 0], [0.23, 0.07], [0.16, 0.14], [0.14, 0.24], [0, 0.26]],
  b: [[0.22, 0], [0.22, 0.07], [0.14, 0.14], [0.08, 0.5], [0.15, 0.55], [0.08, 0.6], [0.13, 0.74], [0.08, 0.88], [0.03, 0.93], [0.04, 0.98], [0, 1]],
  q: [[0.25, 0], [0.25, 0.08], [0.16, 0.16], [0.09, 0.66], [0.18, 0.71], [0.1, 0.77], [0.2, 1.05], [0.12, 1.02], [0.07, 1.1], [0, 1.16]],
  k: [[0.25, 0], [0.25, 0.08], [0.17, 0.16], [0.1, 0.72], [0.19, 0.77], [0.11, 0.83], [0.18, 1.08], [0.06, 1.14], [0, 1.15]],
};
function pieceGeometry(kind) {
  const parts = [new THREE.LatheGeometry(PROFILES[kind].map((p) => new THREE.Vector2(...p)), 24)];
  if (kind === 'k') parts.push(new THREE.BoxGeometry(0.06, 0.24, 0.06).translate(0, 1.24, 0), new THREE.BoxGeometry(0.17, 0.06, 0.06).translate(0, 1.27, 0));
  if (kind === 'n') {
    const head = new THREE.Shape([[-0.15, 0.2], [0.13, 0.2], [0.11, 0.32], [0.03, 0.44], [0.13, 0.45], [0.22, 0.4], [0.28, 0.47], [0.22, 0.62], [0.11, 0.75], [0.07, 0.88], [0, 0.8], [-0.1, 0.73], [-0.18, 0.56], [-0.2, 0.36]].map((p) => new THREE.Vector2(...p)));
    parts.push(new THREE.ExtrudeGeometry(head, { depth: 0.12, bevelThickness: 0.035, bevelSize: 0.025, bevelSegments: 3 }).translate(0, 0, -0.06));
  }
  return mergeGeometries(parts.map((g) => (g.index ? g.toNonIndexed() : g)));
}
function chessSet(parent) {
  const { x, z, cell } = BOARD;
  const size = cell * 8;
  mesh(parent, G.rbox(size + 0.4, 0.16, size + 0.4, 0.06), DARK, { pos: [x, 0.05, z] });
  const map = canvasTexture(512, 512, (g, w) => { for (let i = 0; i < 64; i++) { g.fillStyle = (i + (i >> 3)) % 2 ? '#5f86ad' : '#f4f9ff'; g.fillRect((i % 8) * (w / 8), (i >> 3) * (w / 8), w / 8, w / 8); } });
  mesh(parent, new THREE.PlaneGeometry(size, size), new THREE.MeshStandardMaterial({ map, roughness: 0.5 }), { pos: [x, 0.135, z], rot: [-Math.PI / 2, 0, 0], shadow: false, receive: true });
  const shapes = Object.fromEntries(Object.keys(PROFILES).map((k) => [k, pieceGeometry(k)]));
  const [white, black] = [vinyl({ color: 0xfff1d8, roughness: 0.35 }), vinyl({ color: 0x3a3340, roughness: 0.35 })];
  const pieces = at(parent, 0, 0.14, 0);
  return (board) => { // la posizione della partita, anche nella neve
    pieces.clear();
    board.forEach((p, sq) => {
      if (p === '.') return;
      const mine = p < 'a';
      mesh(pieces, shapes[p.toLowerCase()], mine ? white : black, { pos: [x + ((sq & 7) - 3.5) * cell, 0, z + ((sq >> 3) - 3.5) * cell], rot: [0, (sq & 7) < 4 ? 0 : Math.PI, 0], scale: [1.5, 1.5, 1.5] });
    });
  };
}

/** La radura attorno alla scacchiera: il segnapunti, la panchina col plaid, le lanterne di neve. Ritorna score(quante ne ha vinte lui). */
function clearing(parent, still, name) {
  for (const s of [-1, 1]) mesh(still, G.cyl(0.11, 0.13, 4.2, 12), WOOD, { pos: [SCORE.x + s * 2.5, 2, SCORE.z - 0.2] });
  mesh(still, G.rbox(6, 1.7, 0.16, 0.06), DARK, { pos: [SCORE.x, SCORE.y, SCORE.z] });
  mesh(still, G.rbox(6.3, 0.22, 0.5, 0.1), SNOW, { pos: [SCORE.x, SCORE.y + 0.95, SCORE.z] });
  const bench = at(still, 8.2, 0, -0.4, -0.5);
  for (const y of [0.55, 1.05]) mesh(bench, G.rbox(2.6, 0.12, y < 1 ? 0.7 : 0.12, 0.04), WOOD, { pos: [0, y, y < 1 ? 0 : -0.36] });
  for (const s of [-1, 1]) box(bench, 0.14, 1.1, 0.7, DARK, s * 1.05, 0.5, -0.05);
  mesh(bench, G.rbox(1, 0.09, 0.76, 0.04), soft(ACCENT), { pos: [-0.7, 0.63, 0] });
  mesh(bench, G.cyl(0.1, 0.1, 0.42, 16), soft(0x2f6b56), { pos: [0.75, 0.82, 0] });
  for (const [x, z] of [[-4.2, -5], [5.4, -5], [-7.6, 3.4], [6.6, 3.6]]) { // palle di neve impilate, con una candela dentro
    mesh(still, G.cyl(0.14, 0.17, 0.3, 14), flat(0xffb84d), { pos: [x, 0.35, z], shadow: false });
    for (let r = 0; r < 4; r++) for (let i = 0; i < 7 - r * 2; i++) { const q = (i / (7 - r * 2)) * Math.PI * 2 + r * 0.5; mesh(still, G.sphere(0.17, 14, 10), SNOW, { pos: [x + Math.cos(q) * (0.45 - r * 0.14), 0.14 + r * 0.26, z + Math.sin(q) * (0.45 - r * 0.14)] }); }
  }
  const face = plate(parent, null, 5.7, 1.43, [SCORE.x, SCORE.y, SCORE.z + 0.1]);
  return (wins) => {
    face.material.map?.dispose();
    face.material.map = label(1140, 286, `${name}  ${wins} – 0  TU`, { bg: '#26303d', fg: '#ffd23f', size: 150 });
    face.material.needsUpdate = true;
  };
}

// --- il resto della piazzola ---
function throne(parent) {
  const g = at(parent, THRONE.x, 0, THRONE.z, THRONE.turn);
  mesh(g, G.rbox(1.9, 0.42, 1.9, 0.08), SNOW, { pos: [0, 0.16, 0.25] });
  mesh(g, G.rbox(1.05, 0.5, 0.95, 0.06), ICE, { pos: [0, 0.6, -0.02] });
  for (const s of [-1, 1]) mesh(g, G.rbox(0.2, 0.75, 0.9, 0.05), ICE, { pos: [s * 0.6, 0.85, 0] });
  for (let i = -4; i <= 4; i++) { const len = 4.3 - Math.abs(i) * 0.5; mesh(g, new THREE.ConeGeometry(0.26, len, 5), ICE, { pos: [i * 0.36, 0.2 + len / 2, -0.6 - Math.abs(i % 2) * 0.12], rot: [0, i, -i * 0.085] }); }
}

function soup(parent, x, z) { // il paiolo della polenta
  const g = at(parent, x, 0, z);
  for (let i = 0; i < 5; i++) mesh(g, G.cyl(0.07, 0.07, 0.8, 10), DARK, { pos: [0, 0.1, 0], rot: [Math.PI / 2, 0, i * 1.26] });
  for (let i = 0; i < 3; i++) mesh(g, new THREE.ConeGeometry(0.16, 0.42, 8), flat([0xff7a22, 0xffa833, 0xffe07a][i]), { pos: [(i - 1) * 0.13, 0.26, 0.1], shadow: false });
  for (let i = 0; i < 3; i++) mesh(g, limb([[Math.sin(i * 2.1) * 0.8, 0, Math.cos(i * 2.1) * 0.8], [0, 2.1, 0]], [0.04, 0.04], { sides: 6, rings: 2 }), WOOD);
  mesh(g, new THREE.SphereGeometry(0.46, 28, 14, 0, Math.PI * 2, Math.PI * 0.42, Math.PI * 0.58), std(0x2f2c2e, 0.5, 0.5), { pos: [0, 0.95, 0] });
  mesh(g, G.cyl(0.43, 0.43, 0.05, 28), soft(0xf2c230), { pos: [0, 1.03, 0] });
  mesh(g, G.cyl(0.015, 0.015, 1, 6), STEEL, { pos: [0, 1.6, 0] });
}

function skiRack(parent) {
  const g = at(parent, SKIS.x, 0, SKIS.z, -0.1);
  for (const s of [-1, 1]) box(g, 0.12, 1.7, 0.12, WOOD, s * 1.15, 0.85, 0);
  for (const y of [0.55, 1.4]) box(g, 2.5, 0.12, 0.12, WOOD, 0, y, 0);
  [0xe4572e, 0x2b5cb8, 0xf2c21a, 0x2f9e6e, 0x8a5a9a].forEach((c, i) => {
    for (const s of [-1, 1]) {
      const ski = at(g, -0.9 + i * 0.45 + s * 0.075, 0, 0.14);
      ski.rotation.x = -0.1;
      mesh(ski, limb([[0, 0, 0], [0, 1.9, 0], [0, 2.15, 0.05], [0, 2.3, 0.16]], [0.06, 0.06, 0.055, 0.03], { sides: 8, flat: 0.35 }), soft(c));
    }
  });
  plate(g, label(420, 110, 'NOLEGGIO', { bg: '#e4572e', fg: '#ffffff', size: 76 }), 1.5, 0.39, [0, 2.62, 0.1]);
  box(g, 1.6, 0.48, 0.08, DARK, 0, 2.62, 0.04);
}

const ARROWS = [['CONSULENTI', -1], ['SCACCHI', 1], ['PISTA', 1], ['VETTA', 1]]; // nell'ordine delle zone, tolto il rifugio
const arrowAt = (i) => [ARROWS[i][1] * 0.35, 3.35 - i * 0.62];
function signpost(parent) {
  const g = at(parent, SIGN.x, 0, SIGN.z, 0.1);
  mesh(g, G.cyl(0.09, 0.11, 3.7, 12), WOOD, { pos: [0, 1.8, 0] });
  mesh(g, G.sphere(0.2, 16, 10), SNOW, { pos: [0, 3.72, 0], scale: [1, 0.7, 1] });
  ARROWS.forEach(([text, s], i) => {
    const [x, y] = arrowAt(i);
    const shape = new THREE.Shape([[-1, -0.24], [0.85, -0.24], [1.15, 0], [0.85, 0.24], [-1, 0.24]].map(([px, py]) => new THREE.Vector2(px * s, py)));
    const p = at(g, x, y, 0.12, s * -0.08);
    const color = ['#f2c21a', '#a9d8f0', '#b5e0b4', '#ff9d80'][i];
    mesh(p, new THREE.ExtrudeGeometry(shape, { depth: 0.07, bevelEnabled: false }), vinyl({ color }));
    plate(p, label(620, 130, text, { bg: color, fg: '#2a2f38', size: 88 }), 1.7, 0.36, [-s * 0.06, 0, 0.076]);
  });
}

function goal(parent) {
  const g = at(parent, GOAL.x, 0, GOAL.z, 0.08);
  const { w, h } = GOAL;
  for (const s of [-1, 1]) {
    mesh(g, G.cyl(0.07, 0.07, h, 14), soft(0xffffff), { pos: [(s * w) / 2, h / 2, 0] });
    mesh(g, limb([[(s * w) / 2, h, 0], [(s * w) / 2, h * 0.8, -0.8], [(s * w) / 2, 0, -1.1]], [0.03, 0.03, 0.03], { sides: 6 }), soft(0xffffff));
  }
  mesh(g, G.cyl(0.07, 0.07, w + 0.14, 14), soft(0xffffff), { pos: [0, h, 0], rot: [0, 0, Math.PI / 2] });
  const net = canvasTexture(64, 64, (c, n) => { c.strokeStyle = 'rgba(80,100,125,.75)'; c.lineWidth = 5; c.strokeRect(0, 0, n, n); }, { repeat: [14, 9] });
  mesh(g, new THREE.PlaneGeometry(w, h * 1.1), new THREE.MeshBasicMaterial({ map: net, transparent: true, side: THREE.DoubleSide }), { pos: [0, h * 0.48, -0.92], rot: [-0.2, 0, 0], shadow: false });
  return g;
}
/** Il portiere: un pupazzo di neve col naso rosso. */
function snowman(parent) {
  const g = at(parent, 0, 0, 0.25);
  g.scale.setScalar(1.25);
  mesh(g, G.sphere(0.5), SNOW, { pos: [0, 0.42, 0], scale: [1, 0.9, 1] });
  mesh(g, G.sphere(0.37), SNOW, { pos: [0, 1.03, 0] });
  mesh(g, G.sphere(0.27), SNOW, { pos: [0, 1.52, 0] });
  mesh(g, G.sphere(0.075, 14, 10), soft(0xd8262c), { pos: [0, 1.5, 0.27] });
  for (const s of [-1, 1]) {
    mesh(g, G.sphere(0.032, 10, 8), DARK, { pos: [s * 0.1, 1.6, 0.235] });
    mesh(g, limb([[s * 0.3, 1.1, 0], [s * 0.7, 1.35, 0.05], [s * 0.95, 1.6, 0.05]], [0.035, 0.03, 0.025], { sides: 6 }), DARK);
    mesh(g, G.sphere(0.15, 14, 10), soft(0xf2c21a), { pos: [s * 0.98, 1.66, 0.05] }); // i guantoni
  }
  mesh(g, G.torus(0.24, 0.07), soft(ACCENT), { pos: [0, 1.3, 0], rot: [Math.PI / 2, 0, 0] });
  for (let i = 0; i < 3; i++) mesh(g, G.sphere(0.1, 12, 8), soft([0xe4572e, 0xf2c21a, 0x2b5cb8][i]), { pos: [(i - 1) * 0.18, 1.72 + (i === 1 ? 0.07 : 0), 0] }); // i ricci da pagliaccio
  mergeStatic(g);
  return g;
}

const ROPE = [v(ZONES.pista + CABIN.x, 4.75, CABIN.z), v(ZONES.pista + 66, 62, -118)]; // la fune, dalla stazione alle nuvole (qui le misure sono del mondo)
function station(parent, data) {
  const g = at(parent, STATION.x, 0, STATION.z);
  const wall = std(0xe6e9ee, 0.9);
  box(g, 5.6, 3.6, 3.4, wall, 0.9, 1.8, 0);
  box(g, 5.7, 0.7, 3.5, STONE, 0.9, 0.3, 0);
  box(g, 6.4, 0.24, 4.8, DARK, 0.9, 3.8, 0.4);
  mesh(g, G.rbox(6.4, 0.5, 4.8, 0.2), SNOW, { pos: [0.9, 4.1, 0.4] });
  box(g, 2.9, 0.5, 2, std(0x59616c, 0.8), -2, 0.25, 3.5); // la banchina
  plate(g, label(900, 150, 'FUNIVIA', { bg: '#d93a2b', fg: '#ffffff', size: 118 }), 3.1, 0.52, [1.5, 3.3, 1.72]);
  const screen = at(g, 1.6, 1.85, 1.74);
  mesh(screen, G.rbox(2.96, 2.06, 0.1, 0.05), std(0x20242c, 0.5), { pos: [0, 0, 0] });
  plate(screen, seasonScreen(data.squadra, data.risultati, ['#26303d', '#e4572e', '#ffd23f']), 2.8, 1.92, [0, 0, 0.06]);
}
function ropeway(parent) {
  for (const [k, top] of [[0.2, 13], [0.46, 20]]) { // i piloni
    const p = ROPE[0].clone().lerp(ROPE[1], k);
    mesh(parent, limb([[p.x + 0.7, ground(p.x, p.z) - 1, p.z], [p.x + 0.7, p.y + 0.4, p.z]], [0.3 + top * 0.01, 0.16], { sides: 10, rings: 2 }), STEEL);
    box(parent, 2, 0.18, 0.3, STEEL, p.x, p.y + 0.3, p.z);
  }
  for (const o of [0, 0.9]) mesh(parent, limb([ROPE[0].clone().add(v(o, 0, 0)).toArray(), ROPE[1].clone().add(v(o, 0, 0)).toArray()], [0.03, 0.05], { sides: 5, rings: 2 }), STEEL, { shadow: false });
}

// --- i pezzi ancora da consegnare ---
const checker = (w, h, text, [down, turns, most] = [0.5, 1, 84], peak = false) => canvasTexture(w, h, (g) => {
  for (let i = 0; i * 32 < w; i++) for (let j = 0; j * 32 < h; j++) { g.fillStyle = (i + j) % 2 ? '#d3d9e1' : '#ffffff'; g.fillRect(i * 32, j * 32, 32, 32); }
  g.strokeStyle = '#e4572e';
  g.lineWidth = 10;
  g.setLineDash([34, 20]);
  if (peak) { g.beginPath(); g.moveTo(14, h - 8); g.lineTo(w - 14, h - 8); g.lineTo(w / 2, 14); g.closePath(); g.stroke(); } else g.strokeRect(8, 8, w - 16, h - 16);
  g.fillStyle = '#e4572e';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const size = Math.min(most, (w * 1.5) / text.length);
  g.font = heading(size);
  g.fillText(text, w / 2, h * down, w - 40);
}, { repeat: [turns, 1] });
const mockup = (parent, w, h, d, text) => mesh(parent, new THREE.BoxGeometry(w, h, d).translate(0, h / 2, 0), new THREE.MeshStandardMaterial({ map: checker(256, Math.round((256 * h) / w), text, [h > w ? 0.13 : 0.5, 1, 84]), roughness: 0.9 }));
function cow(parent) {
  const g = at(parent, 0, 0, 0);
  const [white, brown, pink] = [soft(0xfbf6ec), soft(0x7a4a30), soft(0xeeb0a2)];
  mesh(g, limb([[-0.85, 1.1, 0], [-0.3, 1.15, 0], [0.5, 1.15, 0], [0.8, 1.2, 0]], [0.42, 0.52, 0.5, 0.38], { sides: 20 }), white);
  for (const [x, y, z, r] of [[-0.45, 1.4, 0.34, 0.27], [0.3, 1.2, 0.44, 0.22], [-0.1, 1.55, 0.1, 0.25]]) mesh(g, G.sphere(r, 18, 12), brown, { pos: [x, y, z], scale: [1, 0.8, 0.55] });
  for (const x of [-0.7, 0.55]) for (const z of [-0.24, 0.24]) { mesh(g, G.cyl(0.11, 0.1, 0.85, 14), white, { pos: [x, 0.5, z] }); mesh(g, G.cyl(0.115, 0.12, 0.14, 14), DARK, { pos: [x, 0.07, z] }); }
  const head = at(g, 1.15, 1.55, 0.1, 0.5);
  mesh(head, G.sphere(0.3), white, { scale: [1, 1.1, 1] });
  mesh(head, G.sphere(0.22, 20, 14), pink, { pos: [0.14, -0.15, 0.16], scale: [1, 0.75, 1] });
  for (const s of [-1, 1]) {
    mesh(head, G.sphere(0.13, 14, 10), brown, { pos: [-0.05 + s * 0.24, 0.1, -s * 0.24], scale: [1.3, 0.6, 1] });
    mesh(head, limb([[s * 0.13, 0.25, -s * 0.13], [s * 0.2, 0.42, -s * 0.2]], [0.05, 0.02], { sides: 8, rings: 4 }), soft(0xe9ddc2));
    mesh(head, G.sphere(0.04, 10, 8), DARK, { pos: [0.08 + s * 0.11, 0.1, 0.27 - s * 0.03] });
  }
  mesh(g, G.torus(0.3, 0.045), RED, { pos: [0.92, 1.28, 0.03], rot: [0, 1.3, 0] });
  mesh(g, G.cyl(0.07, 0.14, 0.2, 16), std(0xe0ac3c, 0.3, 0.7), { pos: [1, 0.96, 0.1] });
}
function ibex(parent) {
  const g = at(parent, 0, 0, 0);
  const [fur, horn] = [soft(0x9a7350), soft(0x5b4636)];
  mesh(g, limb([[-0.55, 0.95, 0], [0, 1, 0], [0.45, 1.05, 0], [0.7, 1.45, 0]], [0.28, 0.34, 0.32, 0.17], { sides: 18 }), fur);
  for (const x of [-0.45, 0.4]) for (const z of [-0.15, 0.15]) mesh(g, limb([[x, 0.85, z], [x + 0.03, 0.4, z], [x, 0, z]], [0.1, 0.055, 0.06], { sides: 10 }), fur);
  mesh(g, limb([[0.66, 1.55, 0], [0.85, 1.52, 0.12], [0.98, 1.44, 0.2]], [0.17, 0.13, 0.08], { sides: 14 }), fur);
  mesh(g, limb([[0.9, 1.38, 0.15], [0.88, 1.16, 0.15]], [0.05, 0.01], { sides: 8, rings: 5 }), horn);
  for (const s of [-1, 1]) mesh(g, limb([[0.64, 1.68, s * 0.08], [0.45, 2.15, s * 0.16], [0.05, 2.3, s * 0.24], [-0.25, 2.05, s * 0.27]], [0.07, 0.06, 0.045, 0.015], { sides: 10 }), horn);
  for (const s of [0, 1]) mesh(g, G.sphere(0.03, 8, 6), DARK, { pos: [0.8 + s * 0.02, 1.6, 0.16 - s * 0.2] });
}
/** Alberi, mucca, stambecco, montagna e sole: prima segnaposto, poi veri. Ritorna { toggle, update }. */
function drafts(parent) {
  const all = [];
  const pair = (x, y, z, turn, fake, real) => {
    const [a, b] = [at(parent, x, y, z, turn), at(parent, x, y, z, turn)];
    fake(a);
    real(b);
    mergeStatic(b, { deep: true });
    all.push({ a, b });
  };
  const tree = firGeometry();
  const green = vinyl({ vertexColors: true, roughness: 0.9 });
  const fir = (k) => (g) => { mesh(g, tree, green, { scale: [k, k, k] }).userData.keep = true; };
  const box4 = (w, h, d, text) => (g) => mockup(g, w, h, d, text);
  pair(-16.8, 0, -6, 0.15, box4(2.2, 4.6, 1.7, 'ALBERO'), fir(1.3));
  pair(ZONES.terrazza - 11.6, 0, -4.6, 0.3, box4(2.2, 4.6, 1.7, 'ALBERO'), fir(1.3));
  pair(ZONES.pista - 14, 0, -5, 0.2, box4(2.2, 4.6, 1.7, 'ALBERO'), fir(1.3));
  pair(-9.4, 0, 3.3, 0.3, box4(2.6, 1.9, 1.1, 'MUCCA'), cow);
  box(parent, 2.2, 1.1, 1.7, STONE, ZONES.scacchi + 12.6, 0.4, -5.2, 0.4);
  pair(ZONES.scacchi + 12.6, 0.95, -5.2, Math.PI + 0.3, (g) => mockup(at(g, 0, 0, 0, Math.PI), 1.9, 2, 0.9, 'STAMBECCO'), ibex);
  pair(-24, 11, -88, 0.25, (g) => {
    const face = new THREE.BufferGeometry();
    const corner = (i) => [Math.sin(Math.PI / 4 + (i * Math.PI) / 2) * 20, -2.5, Math.cos(Math.PI / 4 + (i * Math.PI) / 2) * 20];
    face.setAttribute('position', new THREE.Float32BufferAttribute([0, 1, 2, 3].flatMap((i) => [...corner(i), ...corner(i + 1), 0, 24.5, 0]), 3));
    face.setAttribute('uv', new THREE.Float32BufferAttribute([0, 1, 2, 3].flatMap(() => [0, 0, 1, 0, 0.5, 1]), 2));
    face.computeVertexNormals();
    mesh(g, face, new THREE.MeshStandardMaterial({ map: checker(1024, 1024, 'MONTAGNA', [0.6, 1, 84], true), roughness: 0.9, side: THREE.DoubleSide }), { shadow: false });
  }, (g) => {
    const geo = new THREE.ConeGeometry(20, 30, 22, 14).translate(0, 12, 0);
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) { const k = 1 + (value(p.getX(i) * 0.35 + 9, p.getY(i) * 0.25 + p.getZ(i) * 0.3) - 0.5) * 0.55; p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); }
    const f = geo.toNonIndexed();
    f.computeVertexNormals();
    const color = new Float32Array(f.attributes.position.count * 3);
    for (let i = 0; i < color.length / 3; i += 3) { const [x, y, z] = ['getX', 'getY', 'getZ'].map((get) => f.attributes.position[get](i)); const c = new THREE.Color(0x77839a).lerp(new THREE.Color(0xf8fbff), smoothstep(y + value(x / 4 + 20, z / 4 + 20) * 14, 17, 21)).multiplyScalar(0.96 + noise(i + 1) * 0.06); for (let k = 0; k < 3; k++) c.toArray(color, (i + k) * 3); }
    f.setAttribute('color', new THREE.BufferAttribute(color, 3));
    mesh(g, f, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }), { shadow: false }).userData.keep = true;
  });
  const sky = (map) => new THREE.MeshBasicMaterial({ map, transparent: true, fog: false, toneMapped: false, depthWrite: false });
  pair(75, 56, -232, 0, (g) => mesh(g, new THREE.CircleGeometry(11, 48), sky(checker(512, 512, 'SOLE', [0.5, 1, 110])), { shadow: false }), (g) => {
    mesh(g, new THREE.PlaneGeometry(130, 130), sky(glow([[0, 'rgba(255,255,255,1)'], [0.12, 'rgba(255,250,224,1)'], [0.16, 'rgba(255,240,180,.6)'], [0.5, 'rgba(255,240,190,.16)'], [1, 'rgba(255,240,190,0)']])), { shadow: false }).userData.keep = true;
  });
  let done = false;
  let since = -99;
  return {
    get done() { return done; },
    toggle(t) { done = !done; since = t; },
    update(t) {
      all.forEach(({ a, b }, i) => {
        const k = STILL ? 1 : THREE.MathUtils.clamp((t - since - i * 0.13) * 2, 0, 1);
        const pop = k === 1 ? 1 : 1 - Math.cos(k * Math.PI * 2.5) * (1 - k) ** 1.5; // arriva rimbalzando
        const [show, hide] = done ? [b, a] : [a, b];
        show.visible = k > 0;
        hide.visible = k === 0;
        show.scale.setScalar(Math.max(0.01, pop));
      });
    },
  };
}
function bigButton(parent) {
  const g = at(parent, BUTTON.x, 0, BUTTON.z, 0.15);
  mesh(g, G.rbox(1.3, 0.75, 0.95, 0.1), vinyl({ color: 0xe9edf2 }), { pos: [0, 0.36, 0] });
  plate(g, label(420, 200, 'CONSEGNA\nFASE 2', { bg: '#e9edf2', fg: '#2a2f38', size: 74 }), 1.08, 0.5, [0, 0.36, 0.485]);
  mesh(g, G.cyl(0.42, 0.42, 0.08, 32), STEEL, { pos: [0, 0.77, 0] });
  return mesh(g, G.cyl(0.32, 0.34, 0.2, 32), RED, { pos: [0, 0.88, 0] });
}

/** Costruisce rifugio e vetta; ritorna quello che serve a room.js, più i comandi della stanza (nome, parcella, scacchiera...). */
export function buildAlps(scene, data, sun) {
  const BLUE = new THREE.Color(0xd6e8f7);
  const ROSE = new THREE.Color(0xffc9b4);
  scene.fog = new THREE.Fog(0xd6e8f7, 70, 330);
  Object.assign(sun.shadow.camera, { left: -20, right: 20, top: 17, bottom: -14, far: 70 });
  if (!PHONE) sun.shadow.mapSize.setScalar(4096);
  scene.add(sun.target);

  const valley = at(scene, 0, 0, 0);
  const sky = skyDome(valley, 0, 0, 0, [[0, '#0f4fb0'], [0.3, '#2f7fd6'], [0.43, '#79b8ee'], [0.5, '#d9ecfa'], [1, '#e8f3fb']]);
  land(valley);
  forest(valley);
  const still = new THREE.Group();
  const [hut, deck, glade, slope] = ['rifugio', 'terrazza', 'scacchi', 'pista'].map((zone) => at(valley, ZONES[zone], 0, 0)); // quello che si muove
  const [hutS, deckS, gladeS, slopeS] = ['rifugio', 'terrazza', 'scacchi', 'pista'].map((zone) => at(still, ZONES[zone], 0, 0)); // quello che sta fermo
  for (const [zone, boots, paws] of [
    [hut, [[[-12, 4], [-5, 2.8], [-0.6, -1], [0, -4.2]], [[14, 3.4], [7, 2.6], [1.4, -1], [0.4, -4.2]], [[-9.2, -2], [-5, -1.6], [-0.6, -3.6]]], [[[-7.4, 3.2], [-3, 3.5], [2, 2.6], [8, 3.2]]]],
    [deck, [[[7.6, 2.4], [11, 1.6], [15, 2.8]]], [[[-14, 2], [-10, 3.4], [-7.6, 2.8]]]],
    [glade, [[[-15, 2.4], [-9, 2.2], [-5.8, 1.6]], [[-5.6, 0.4], [-5.2, -3], [-1, -5.6], [5, -5.4], [7.8, -2]]], [[[-6.4, 3], [-2, 4.9], [3, 4.6], [8, 2.4]]]],
    [slope, [[[-15, 3], [-9, 2], [-4, 2.8], [3, 4], [8, 0], [7.8, -3]]], [[[-4, 3.2], [-0.6, 3.4], [0.2, 0.3], [3.8, 0.2], [4.6, 3.2]]]],
  ]) mesh(zone, new THREE.PlaneGeometry(32, 16), new THREE.MeshBasicMaterial({ map: tracks(boots, paws), transparent: true, depthWrite: false, toneMapped: false }), { pos: [0, 0.07, 0], rot: [-Math.PI / 2, 0, 0], shadow: false });
  chalet(hutS, data);
  soup(hutS, SOUP.x, SOUP.z);
  skiRack(hutS);
  signpost(hutS);
  terrace(deckS);
  throne(slopeS);
  station(slopeS, data);
  ropeway(still);
  const frame = at(hutS, NEWS.x, NEWS.y, NEWS.z, 0.2);
  frame.scale.setScalar(1.35); // la bacheca
  for (const s of [-1, 1]) box(frame, 0.1, 2.9, 0.1, WOOD, s * 0.95, -0.3, 0);
  box(frame, 1.9, 1.4, 0.08, std(0xc9a06c, 0.95), 0, 0.2, 0);
  mesh(frame, G.rbox(2.3, 0.2, 0.5, 0.08), SNOW, { pos: [0, 1.15, 0.05] });
  data.comunicati.slice(0, 6).forEach((c, i) => plate(frame, label(360, 260, c.titolo.split(' ').reduce((lines, w) => { if ((lines.at(-1) + w).length > 12) lines.push(''); lines[lines.length - 1] += `${w} `; return lines; }, ['']).slice(0, 4).join('\n'), { bg: ['#ffffff', '#fff2b8', '#dff0ff'][i % 3], fg: '#2a2f38', size: 50 }), 0.56, 0.4, [-0.6 + (i % 3) * 0.6, 0.5 - Math.floor(i / 3) * 0.56, 0.05], [0, 0, (noise(i) - 0.5) * 0.16]));
  for (const [zone, x, z, r] of [[slopeS, STUCK.x, STUCK.z + 0.05, 1.3], [slopeS, 12.5, 2.4, 1.1], [hutS, SIGN.x, SIGN.z, 0.8], [hutS, BUTTON.x, BUTTON.z, 1.1], [hutS, 12, 3, 1.2], [deckS, 10.6, 2, 1.1], [deckS, -10, 1, 1], [gladeS, -9.5, -2.4, 1.3]]) mesh(zone, G.sphere(r, 26, 16), SNOW, { pos: [x, -0.08, z], scale: [1, 0.3, 0.72] });
  const score = clearing(glade, gladeS, data.gente.presidente.nome);
  mergeStatic(still, { deep: true });
  valley.add(still);

  const board = flapBoard(hut);
  board.show(data.squadra);
  const meter = taximeter(deck);
  const setBoard = chessSet(glade);
  const draft = drafts(valley);
  const button = bigButton(hut);
  const net = goal(slope);
  const keeper = snowman(net);
  const balls = Array.from({ length: 5 }, () => ({ m: mesh(net, G.sphere(0.15, 16, 12), SNOW), t0: -9, to: v(0, 0, 0) }));
  balls.forEach(({ m }) => { m.visible = false; });
  const splats = Array.from({ length: 12 }, () => mesh(net, G.sphere(0.07, 8, 6), SNOW, { shadow: false }));
  let splat = { t0: -9, at: v(0, 0, 0) };
  let conceded = 0;
  const tally = at(net, 0, GOAL.h + 0.5, 0);
  mesh(tally, G.rbox(2, 0.62, 0.1, 0.06), std(0x26303d, 0.6));
  const tallyPlate = plate(tally, null, 1.84, 0.5, [0, 0, 0.06]);
  const count = () => { tallyPlate.material.map?.dispose(); tallyPlate.material.map = label(736, 200, `GOL SUBITI  ${conceded}`, { bg: '#26303d', fg: '#ffd23f', size: 104 }); tallyPlate.material.needsUpdate = true; };
  count();

  const slides = slideTextures(data);
  const screen = plate(deck, slides[0], SCREEN.w, SCREEN.h, [SCREEN.x, SCREEN.y, SCREEN.z]);

  // il topo, dietro il tetto: si vedono solo le orecchie
  const mouse = at(hut, MOUSE.x, 0, MOUSE.z);
  for (const s of [-1, 1]) {
    mesh(mouse, G.sphere(0.34, 24, 16), soft(0x2a2628), { pos: [s * 0.4, 1.62, 0], scale: [1, 1, 0.35] });
    mesh(mouse, G.sphere(0.06, 10, 8), flat(0xffffff), { pos: [s * 0.14, 1.2, 0.36], shadow: false });
  }
  mesh(mouse, G.sphere(0.42), soft(0x2a2628), { pos: [0, 1.15, 0] });

  const [idle, riding] = [makeCabin(slope, CABIN.x, CABIN.y, CABIN.z), makeCabin(valley, 0, 0, 0)];
  const puffy = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, emissive: 0xbcd6ee, emissiveIntensity: 0.35 });
  const clouds = [[-70, 66, -170, 7], [-20, 78, -200, 9], [60, 62, -170, 6], [104, 82, -200, 10], [-120, 78, -190, 9], [24, 56, -150, 4], [150, 72, -180, 8], [200, 80, -200, 9]].map(([x, y, z, k], i) => ({ g: cloud(valley, puffy, x, y, z, k, i * 11), x }));

  const puff = glow([[0, 'rgba(255,255,255,.9)'], [1, 'rgba(255,255,255,0)']]);
  const smoke = [[v(CHALET.x + 2, CHALET.h + 3.3, CHALET.z - 3), 1.1, 3.6, 6], [v(SOUP.x, 1.1, SOUP.z), 0.4, 1.3, 4]].flatMap(([from, size, rise, n]) => Array.from({ length: n }, (_, i) => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: puff, transparent: true, depthWrite: false, toneMapped: false }));
    valley.add(s);
    return { s, from, size, rise, k0: i / n };
  }));
  const dust = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(Array.from({ length: 220 * 3 }, (_, i) => [(noise(i) - 0.5) * 34, noise(i) * 10, (noise(i) - 0.5) * 20][i % 3]), 3)), // la neve che luccica nell'aria
    new THREE.PointsMaterial({ map: puff, color: 0xffffff, size: 0.12, transparent: true, opacity: 0.85, depthWrite: false, fog: false }));
  scene.add(dust);

  const [hutAt, deckAt, gladeAt, slopeAt] = ['rifugio', 'terrazza', 'scacchi', 'pista'].map((zone) => (x, y, z) => v(ZONES[zone] + x, y, z));
  const summit = buildSummit(scene, data);
  let now = 0;
  let pressed = -9;
  return {
    spots: [
      ['nome', hutAt(FLAP.x, FLAP.y, FLAP.z + 0.1), FLAP.w / 2, 0.55],
      ['bacheca', hutAt(NEWS.x, NEWS.y + 0.3, NEWS.z), 1.35, 1.2],
      ['sci', hutAt(SKIS.x, 1.45, SKIS.z), 1.3, 1.4],
      ['consegna', hutAt(BUTTON.x, 0.55, BUTTON.z), 0.8, 0.65],
      ['topo', hutAt(MOUSE.x, MOUSE.y + 1.5, MOUSE.z), 0.8, 0.5],
      ...ARROWS.map((_, i) => ['vai', hutAt(SIGN.x + arrowAt(i)[0], arrowAt(i)[1], SIGN.z + 0.1), 1.1, 0.28, i + 1]),
      ['slides', deckAt(SCREEN.x, SCREEN.y + 0.1, SCREEN.z), SCREEN.w / 2, SCREEN.h / 2],
      ['parcella', deckAt(METER.x, METER.y, METER.z + 0.2), 1.2, 0.95],
      ['scacchi', gladeAt(BOARD.x, 0.5, BOARD.z + 0.6), 3.8, 1.9],
      ['scacchi', gladeAt(SCORE.x, SCORE.y, SCORE.z), 3, 0.85],
      ['porta', slopeAt(GOAL.x, 1.5, GOAL.z), GOAL.w / 2, 1.8],
      ['stagione', slopeAt(STATION.x + 1.6, 1.85, STATION.z + 1.8), 1.4, 1],
      ['funivia', slopeAt(CABIN.x, CABIN.y, CABIN.z + 0.5), 1.15, 1.05],
      ['funivia', slopeAt(STATION.x + 1.5, 3.3, STATION.z + 1.8), 1.6, 0.35],
      ...summit.spots,
    ],
    shots: {
      nome: { pos: hutAt(FLAP.x, 3.2, 4), look: hutAt(FLAP.x, 3.2, FLAP.z), half: 3.2 },
      bacheca: { pos: hutAt(NEWS.x + 1, 2.7, 3), look: hutAt(NEWS.x, NEWS.y + 0.1, NEWS.z), half: 2 },
      sci: { pos: hutAt(SKIS.x - 0.3, 2, 1.4), look: hutAt(SKIS.x, 1.4, SKIS.z), half: 1.9 },
      topo: { pos: hutAt(MOUSE.x + 0.4, MOUSE.y + 1.9, 1), look: hutAt(MOUSE.x, MOUSE.y + 0.9, MOUSE.z), half: 1.8 },
      slides: { pos: deckAt(SCREEN.x + 0.6, 4, 6.5), look: deckAt(SCREEN.x, 3.9, SCREEN.z), half: 3.6 },
      parcella: { pos: deckAt(METER.x - 0.8, 3.1, 4.4), look: deckAt(METER.x, METER.y - 0.1, METER.z), half: 1.7 },
      scacchi: { pos: gladeAt(BOARD.x, 8.6, 9), look: gladeAt(BOARD.x, 0.2, BOARD.z), half: 4.4 },
      stagione: { pos: slopeAt(STATION.x + 1, 2.3, -0.6), look: slopeAt(STATION.x + 1.6, 1.85, STATION.z + 1.7), half: 1.9 },
      ...summit.shots,
    },
    score,
    name: board.show,
    meter,
    setBoard,
    horn: () => summit.horn(now),
    dip: () => summit.dip(now),
    /** Consegna (o si riprende) i pezzi mancanti; ritorna true se adesso ci sono. */
    deliver() { pressed = now; draft.toggle(now); return draft.done; },
    shoot() {
      if (STILL) { conceded++; count(); return; } // senza animazioni si vede solo il conto
      const ball = balls.reduce((a, b) => (a.t0 < b.t0 ? a : b));
      ball.t0 = now;
      ball.to.set((Math.random() - 0.5) * (GOAL.w - 0.5), 0.3 + Math.random() * (GOAL.h - 0.6), -0.7);
      ball.counted = false;
    },
    update(t, camera, actors) {
      now = t;
      const y = camera.position.y;
      const white = smoothstep(y, 24, 62) * (1 - smoothstep(y, PEAK.y - 13, PEAK.y + 1)); // dentro le nuvole
      const up = y > 95;
      valley.visible = !up;
      summit.group.visible = y > 60;
      sky.opacity = summit.sky.opacity = 1 - white;
      scene.fog.color.copy(up ? ROSE : BLUE).lerp(new THREE.Color(0xffffff), white);
      scene.background.copy(scene.fog.color);
      scene.fog.near = lerp(up ? 95 : 70, 0.5, white);
      scene.fog.far = lerp(up ? 480 : 330, 9, white);
      sun.target.position.set(up ? PEAK.x : camera.position.x, up ? PEAK.y : 0, up ? PEAK.z : -2); // l'ombra segue la zona in cui si è
      sun.position.copy(sun.target.position).add(up ? v(11, 9, 9) : v(-9, 13, 10));
      sun.color.set(up ? 0xffdcb8 : 0xfff1dc);
      dust.position.set(sun.target.position.x, sun.target.position.y + Math.sin(t * 0.2) * 0.6, sun.target.position.z + 4);
      dust.rotation.y = Math.sin(t * 0.06) * 0.5;
      cats(t, actors);
      summit.update(t, up, actors);
      if (up) return;

      board.update(t);
      draft.update(t);
      button.position.y = 0.88 - Math.max(0, 0.14 - Math.abs(t - pressed - 0.1)) * 0.8;
      screen.material.map = slides[Math.floor(t / 7) % slides.length];
      mouse.position.y = MOUSE.y - 1.5 + smoothstep(Math.sin(t * 0.55), 0, 0.4) * 1.5;
      mouse.rotation.z = Math.sin(t * 1.7) * 0.06;
      const k = (t * 0.018) % 1;
      riding.position.lerpVectors(ROPE[0], ROPE[1], 0.06 + k * 0.9).add({ x: 0.9, y: -2.15, z: 0 });
      idle.rotation.z = Math.sin(t * 0.9) * 0.015;
      clouds.forEach(({ g, x }, i) => { g.position.x = x + Math.sin(t * 0.02 + i) * 9; });
      smoke.forEach(({ s, from, size, rise, k0 }) => {
        const q = (t * 0.16 + k0) % 1;
        s.position.set(from.x + q * size * 0.9 + Math.sin(q * 5 + k0 * 9) * size * 0.3, from.y + q * rise, from.z);
        s.scale.setScalar(size * (0.5 + q * 1.5));
        s.material.opacity = 0.6 * Math.sin(q * Math.PI);
      });
      let dive = Math.sin(t * 1.4) * 0.35; // il portiere si tuffa, di solito dall'altra parte
      for (const b of balls) {
        const q = (t - b.t0) / 0.75;
        b.m.visible = q < 2.4;
        if (!b.m.visible) continue;
        const f = Math.min(1, q);
        b.m.position.set(lerp(1, b.to.x, f), lerp(0.6, b.to.y, f) + Math.sin(f * Math.PI) * 0.9, lerp(7, b.to.z, f));
        if (q > 1) b.m.visible = false;
        if (q < 1.6) dive = -Math.sign(b.to.x) * Math.sin(Math.min(1, q / 1.6) * Math.PI) * 1.5;
        if (q >= 1 && !b.counted) { b.counted = true; conceded++; count(); splat = { t0: t, at: b.to.clone() }; }
      }
      const s = t - splat.t0;
      splats.forEach((m, i) => { // gli schizzi: partono a raggiera e cadono
        m.visible = s < 0.9;
        const a = i * 2.4;
        m.position.set(splat.at.x + Math.cos(a) * s * 1.3, Math.max(0.05, splat.at.y + Math.sin(a) * s * 1.1 - s * s * 3.2), splat.at.z + s * (0.5 + (i % 3) * 0.4));
        m.scale.setScalar(Math.max(0.01, 1 - s));
      });
      tally.scale.setScalar(1 + Math.max(0, 0.3 - s) * 0.7);
      keeper.position.x = dive;
      keeper.rotation.z = -dive * 0.5;
    },
  };
}

// --- i gatti ---
const WALKS = { // da dove a dove passeggiano, [x, z] nella loro zona: un punto alla volta, poi si siedono un po'
  pedone: [ZONES.rifugio, 0, [[-7, 3.6], [-2.4, 2.9], [1.2, 1.2], [2.8, 3], [7, 3.4]]],
  arrocco: [ZONES.scacchi, 0, [[-5, 4], [-1.6, 4.4], [3, 4.4], [5.6, 4.6]]],
  alfiere: [ZONES.pista, 0, [[-6.4, 2.6], [-3, 1], [-0.4, 3.2], [2.4, 3.6], [6.4, 2.6]]],
  stallo: [PEAK.x, PEAK.z, [[-2.4, 3], [1.4, 3.4], [5.4, 2.6], [9.2, 2.8]]],
};
function cats(t, actors) {
  for (const a of actors) {
    if (!WALKS[a.id] || STILL) continue;
    const [x0, z0, walk] = WALKS[a.id];
    const dt = Math.min(0.1, t - (a.last ?? t));
    a.last = t;
    a.goal ??= 0;
    const [x, z] = [x0 + walk[a.goal][0], z0 + walk[a.goal][1]];
    const p = a.group.position;
    const d = Math.hypot(x - p.x, z - p.z);
    a.walk = 0;
    if (a.talking || t < (a.rest ?? 0)) { a.turn = Math.sin(t * 0.2 + a.goal) * 0.5; continue; }
    if (d < 0.1) {
      a.way = a.goal === 0 ? 1 : a.goal === walk.length - 1 ? -1 : Math.random() < 0.25 ? -(a.way ?? 1) : a.way ?? 1; // solo alla tappa accanto: in linea retta passerebbe attraverso le cose
      a.goal += a.way;
      a.rest = t + 3 + Math.random() * 6;
      continue;
    }
    a.walk = 1;
    a.turn = Math.atan2(x - p.x, z - p.z);
    p.x += ((x - p.x) / d) * dt * 0.85;
    p.z += ((z - p.z) / d) * dt * 0.85;
  }
}
