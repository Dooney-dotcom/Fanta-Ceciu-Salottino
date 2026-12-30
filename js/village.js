import * as THREE from 'three';
import { std, flat, mesh, G, canvasTexture, mergeStatic, vinyl } from './toon.js';
import { lostArm } from './barroom.js';
import { label, plate } from './garden.js';
import { limb } from './sculpt.js';
import { heading, trophy } from './studio.js';

// Il borgo: una piazza di pietra bianca al tramonto, con le luminarie. Da sinistra: pasticceria, macchinetta del caffè, palazzo col balcone,
// vicolo degli stregoni, palco del comizio, maxischermo. Dietro spuntano la basilica e l'arca col tetto verde della piazza vera.
const WALL_Z = -5;
const SHOP = { x: -10.2, w: 7, h: 5.7 };
const CASE = { x: -10, z: -3, w: 4.6 };
const COFFEE = { x: -5.55, z: -3.5 };
const PALACE = { w: 7.4, h: 7.9 };
export const BALCONY = { y: 3.95, z: -3.95 }; // dove sta chi si affaccia
export const STAGE = { x: 7.7, z: -2.7, h: 0.8, w: 3.9, d: 2.5 };
const ALLEY = { x: 4.75, w: 2.1 };
const POT = { x: 4.7, y: 1.05, z: -4 };
const POSTER = { x: 7.7, y: 5, w: 3.5, h: 2.5 };
const TV = { x: 11.5, y: 4.9, z: -3.9, w: 3.5, h: 2.4, turn: -0.3 };

const STONE = std(0xf3e3c3, 0.95);
const TRIM = std(0xe0c997, 0.9);
const IRON = std(0x2b2a2c, 0.5, 0.4);
const WOOD = std(0x2f7a5a, 0.7);
const YELLOW = std(0xf2c21a, 0.7);
const RED = std(0xb81f2d, 0.75);
const WHITE = std(0xfbf7ee, 0.7);
const DARK = std(0x3a2a24, 0.9);
const GLASS = new THREE.MeshStandardMaterial({ color: 0xdff1f2, roughness: 0.08, transparent: true, opacity: 0.22, depthWrite: false });
const BULBS = ['#ff4a3a', '#ffd23f', '#3fc46a', '#4aa8ff', '#ff8adf'];

const v = (...p) => new THREE.Vector3(...p);
export const noise = (i) => ((Math.sin(i * 127.1) * 43758.5453) % 1 + 1) % 1;
export const at = (parent, x, y, z, turn = 0) => {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = turn;
  parent.add(g);
  return g;
};

/** Cielo del tramonto con i tetti e le torri della città in controluce. */
const sunset = () => canvasTexture(2048, 1024, (g, w, h) => {
  const sky = g.createLinearGradient(0, 0, 0, h);
  [[0, '#4d5f9e'], [0.35, '#a27fa8'], [0.62, '#f0a27e'], [0.82, '#ffd79a'], [1, '#ffe9c0']].forEach(([k, c]) => sky.addColorStop(k, c));
  g.fillStyle = sky;
  g.fillRect(0, 0, w, h);
  g.fillStyle = 'rgba(255,226,196,.35)';
  for (let i = 0; i < 16; i++) { g.beginPath(); g.ellipse(noise(i) * w, 260 + noise(i + 40) * 380, 130 + noise(i + 7) * 170, 7 + noise(i + 3) * 10, 0, 0, 7); g.fill(); }
  g.fillStyle = '#b0705f';
  for (let i = 0; i < 46; i++) {
    const [x, top] = [i * 46 - 20, h - 150 - noise(i + 5) * 70];
    g.beginPath(); g.moveTo(x, h); g.lineTo(x, top); g.lineTo(x + 30, top - 20); g.lineTo(x + 60, top); g.lineTo(x + 60, h); g.fill();
  }
  g.fillRect(610, h - 430, 26, 430); // le due torri, una dritta e una no
  g.beginPath(); g.moveTo(666, h); g.lineTo(684, h - 280); g.lineTo(714, h - 278); g.lineTo(700, h); g.fill();
});

/** Lastre di pietra chiara, a corsi sfalsati. */
const paving = () => canvasTexture(1024, 1024, (g, w) => {
  g.fillStyle = '#c4ab80';
  g.fillRect(0, 0, w, w);
  for (let row = 0; row < 8; row++) for (let i = -1; i < 5; i++) {
    const n = row * 7 + ((i + 5) % 5);
    g.fillStyle = ['#ead8b3', '#e2cda3', '#f0e0bf', '#dcc698'][Math.floor(noise(n) * 4)];
    g.fillRect(i * 204.8 + (row % 2) * 102.4 + 2, row * 128 + 2, 200, 124);
  }
}, { repeat: [7, 4] });

const bricks = () => canvasTexture(256, 256, (g, w) => {
  g.fillStyle = '#b98a6c';
  g.fillRect(0, 0, w, w);
  for (let r = 0; r < 16; r++) for (let i = -1; i < 8; i++) {
    g.fillStyle = ['#b5573a', '#a94d33', '#bf6343'][Math.floor(noise(r * 9 + ((i + 8) % 8)) * 3)];
    g.fillRect(i * 32 + (r % 2) * 16 + 1, r * 16 + 1, 30, 14);
  }
}, { repeat: [0.4, 0.4] });

/** La basilica dietro la piazza: facciata a capanna di mattoni, rosoni, bifore, due campanili. */
function basilica(parent) {
  const g = at(parent, 9.2, 0, -17);
  const brick = new THREE.MeshStandardMaterial({ map: bricks(), roughness: 0.95 });
  const wall = std(0xb5573a, 0.95);
  const front = new THREE.Shape();
  [[-6, 0], [-6, 8], [-3, 9.4], [-3, 10.4], [0, 12.6], [3, 10.4], [3, 9.4], [6, 8], [6, 0]].forEach(([x, y], i) => front[i ? 'lineTo' : 'moveTo'](x, y));
  mesh(g, new THREE.ExtrudeGeometry(front, { depth: 0.6, bevelEnabled: false }), brick);
  for (const [x, y] of [[-6, 8.4], [-3, 10.6], [0, 12.9], [3, 10.6], [6, 8.4]]) {
    mesh(g, G.rbox(0.7, 1.3, 0.8, 0.03), wall, { pos: [x, y, 0.3] });
    mesh(g, new THREE.ConeGeometry(0.5, 0.9, 4), TRIM, { pos: [x, y + 1.05, 0.3], rot: [0, Math.PI / 4, 0] });
  }
  for (const [x, y, r] of [[0, 10, 0.75], [-1.5, 7.9, 0.5], [1.5, 7.9, 0.5]]) {
    mesh(g, G.cyl(r, r, 0.1, 40), DARK, { pos: [x, y, 0.62], rot: [Math.PI / 2, 0, 0] });
    mesh(g, G.torus(r, 0.12), TRIM, { pos: [x, y, 0.66] });
  }
  for (const x of [-4.5, 4.5]) mesh(g, G.rbox(0.8, 2.4, 0.1, 0.05), DARK, { pos: [x, 6, 0.62] });
  for (const [x, h] of [[-7.8, 13], [-9.6, 9.6]]) {
    mesh(g, G.rbox(1.5, h, 1.5, 0.03), brick, { pos: [x, h / 2, -3] });
    mesh(g, G.rbox(0.6, 1.2, 0.1, 0.05), DARK, { pos: [x, h - 1.2, -2.22] });
    mesh(g, new THREE.ConeGeometry(1.2, 2, 4), std(0x9e4a35, 0.9), { pos: [x, h + 1, -3], rot: [0, Math.PI / 4, 0] });
  }
}

/** L'arca di un antico maestro di diritto: colonnine su un basamento e piramide di tegole verdi. */
function ark(parent, x, z) {
  const g = at(parent, x, 0, z);
  mesh(g, G.rbox(2.3, 3, 2.3, 0.05), std(0xb5573a, 0.95), { pos: [0, 1.5, 0] });
  mesh(g, G.rbox(2.5, 0.2, 2.5, 0.04), TRIM, { pos: [0, 3.1, 0] });
  for (const px of [-0.95, -0.32, 0.32, 0.95]) for (const pz of [-0.95, 0.95]) mesh(g, G.cyl(0.09, 0.1, 1.7, 14), WHITE, { pos: [px, 4.05, pz] });
  mesh(g, G.rbox(2.5, 0.25, 2.5, 0.04), TRIM, { pos: [0, 5, 0] });
  mesh(g, new THREE.ConeGeometry(1.75, 2.1, 4), std(0x3f9a62, 0.45), { pos: [0, 6.15, 0], rot: [0, Math.PI / 4, 0] });
  mesh(g, G.sphere(0.16), TRIM, { pos: [0, 7.25, 0] });
}

/** Finestra con persiane verdi. */
function window_(parent, x, y, z, k = 1) {
  mesh(parent, G.rbox(1.25 * k, 1.75 * k, 0.12, 0.03), TRIM, { pos: [x, y, z] });
  mesh(parent, G.rbox(0.95 * k, 1.45 * k, 0.14, 0.02), flat(0xffd98a), { pos: [x, y, z + 0.01], shadow: false });
  mesh(parent, G.rbox(0.06, 1.45 * k, 0.17, 0.01), WOOD, { pos: [x, y, z + 0.01] });
  for (const s of [-1, 1]) {
    mesh(parent, G.rbox(0.52 * k, 1.5 * k, 0.08, 0.02), WOOD, { pos: [x + s * 0.84 * k, y, z + 0.06], rot: [0, s * -0.2, 0] });
    for (let i = 0; i < 6; i++) mesh(parent, G.rbox(0.4 * k, 0.04, 0.1, 0.01), std(0x256349, 0.7), { pos: [x + s * 0.84 * k, y + (i - 2.5) * 0.23 * k, z + 0.08], rot: [0, s * -0.2, 0] });
  }
}

function awning(parent, x, y, z, w) {
  const n = Math.round(w / 0.45);
  for (let i = 0; i < n; i++) {
    const px = x + (i - (n - 1) / 2) * (w / n);
    const c = i % 2 ? RED : YELLOW;
    mesh(parent, G.rbox(w / n, 0.05, 1.7, 0.01), c, { pos: [px, y, z + 0.8], rot: [0.42, 0, 0] });
    mesh(parent, G.cyl(w / n / 2, w / n / 2, 0.05, 20), c, { pos: [px, y - 0.42, z + 1.58], rot: [Math.PI / 2, 0, 0] });
  }
}

/** Un pasticciotto: ovale, dorato, lucido. */
const CRUST = [std(0xd9913a, 0.35), std(0xe3a24a, 0.35), std(0xc97f2e, 0.35)];
const pastry = (parent, x, y, z, i, k = 1) => mesh(parent, G.sphere(0.17 * k, 18, 12), CRUST[i % 3], { pos: [x, y, z], scale: [1.35, 0.62, 0.95] });

function shop(parent, name) {
  const { x, w, h } = SHOP;
  mesh(parent, G.rbox(w, h, 4, 0.05), STONE, { pos: [x, h / 2, WALL_Z - 2] });
  mesh(parent, G.rbox(w + 0.3, 0.3, 4.3, 0.05), TRIM, { pos: [x, h, WALL_Z - 2] });
  mesh(parent, G.rbox(4.7, 2.5, 0.12, 0.04), TRIM, { pos: [x, 1.75, WALL_Z] });
  mesh(parent, G.rbox(4.4, 2.2, 0.14, 0.03), flat(0xffd48a), { pos: [x, 1.75, WALL_Z + 0.01], shadow: false });
  for (let r = 0; r < 2; r++) { // gli scaffali dentro
    mesh(parent, G.rbox(4.3, 0.06, 0.2, 0.01), std(0x8a5a38, 0.8), { pos: [x, 1.9 + r * 0.5, WALL_Z + 0.12] });
    for (let i = 0; i < 11; i++) pastry(parent, x - 2 + i * 0.4, 2.03 + r * 0.5, WALL_Z + 0.16, i + r, 0.8);
  }
  mesh(parent, G.rbox(5, 0.95, 0.14, 0.05), RED, { pos: [x, 4.55, WALL_Z + 0.06] });
  plate(parent, label(1000, 180, name, { bg: '#b81f2d', fg: '#ffe7a3', size: 140 }), 4.8, 0.82, [x, 4.55, WALL_Z + 0.14]);
  awning(parent, x, 3.75, WALL_Z, 5);
  // il banco con la vetrina
  const c = at(parent, CASE.x, 0, CASE.z);
  mesh(c, G.rbox(CASE.w, 0.8, 1, 0.04), WHITE, { pos: [0, 0.4, 0] });
  for (let i = 0; i < 9; i++) mesh(c, G.rbox(0.26, 0.6, 0.04, 0.01), i % 2 ? RED : YELLOW, { pos: [(i - 4) * 0.5, 0.42, 0.5] });
  mesh(c, G.rbox(CASE.w + 0.1, 0.06, 1.08, 0.02), std(0x8a5a38, 0.7), { pos: [0, 0.83, 0] });
  [[1, 0.28], [1.32, 0]].forEach(([y, z], r) => {
    if (r) mesh(c, G.rbox(CASE.w - 0.2, 0.04, 0.42, 0.01), WHITE, { pos: [0, y - 0.13, z] });
    for (let i = 0; i < 11; i++) for (const dz of [-0.1, 0.12]) pastry(c, (i - 5) * 0.4, y, z + dz, i + r, 0.95);
  });
  mesh(c, G.rbox(CASE.w, 0.95, 0.95, 0.03), GLASS, { pos: [0, 1.32, 0], shadow: false });
  mesh(c, G.rbox(CASE.w + 0.1, 0.05, 1, 0.02), std(0xd0a04c, 0.3, 0.7), { pos: [0, 1.81, 0] });
}

function coffee(parent) {
  const g = at(parent, COFFEE.x, 0, COFFEE.z, 0.12);
  mesh(g, G.rbox(1.45, 2.6, 0.95, 0.07), RED, { pos: [0, 1.3, 0] });
  plate(g, canvasTexture(560, 1000, (c, w, h) => {
    c.fillStyle = '#8e1520';
    c.fillRect(0, 0, w, h);
    c.fillStyle = '#ffe7a3';
    c.fillRect(24, 24, w - 48, 330);
    c.fillStyle = '#5a2a18';
    c.beginPath(); c.roundRect(170, 150, 180, 130, [6, 6, 60, 60]); c.fill();
    c.lineWidth = 18; c.strokeStyle = '#5a2a18';
    c.beginPath(); c.arc(360, 200, 34, -1.4, 1.4); c.stroke();
    c.lineWidth = 9;
    for (const x of [215, 260, 305]) { c.beginPath(); c.moveTo(x, 130); c.bezierCurveTo(x - 22, 105, x + 22, 85, x, 58); c.stroke(); }
    c.font = heading(38);
    ['RISTRETTO', 'LUNGO', 'IN GHIACCIO', 'LATTE DI MANDORLA', 'ESONERO'].forEach((t, i) => {
      c.fillStyle = i === 4 ? '#ffd23f' : '#fff6e0';
      c.fillText(t, 40, 440 + i * 54, 330);
      c.beginPath(); c.arc(480, 428 + i * 54, 17, 0, 7); c.fill();
    });
    c.fillStyle = '#1d1412';
    c.fillRect(130, 730, 300, 200);
  }), 1.3, 2.32, [0, 1.34, 0.482]);
  mesh(g, G.cyl(0.09, 0.07, 0.17, 18), WHITE, { pos: [0, 0.62, 0.52] });
}

function palace(parent, { insegna, motto, zerbino, esonero }) {
  const { w, h } = PALACE;
  const z = WALL_Z;
  mesh(parent, G.rbox(w, h, 4, 0.05), STONE, { pos: [0, h / 2, z - 2] });
  for (const s of [-1, 1]) for (let i = 0; i < 11; i++) mesh(parent, G.rbox(i % 2 ? 0.55 : 0.8, 0.62, 0.16, 0.04), TRIM, { pos: [s * (w / 2 - (i % 2 ? 0.27 : 0.4)), 0.34 + i * 0.66, z + 0.03] }); // bugnato
  mesh(parent, G.rbox(w + 0.6, 0.35, 4.6, 0.06), TRIM, { pos: [0, h, z - 2] });
  mesh(parent, G.rbox(w + 0.2, 0.2, 4.3, 0.04), STONE, { pos: [0, h - 0.28, z - 2] });
  // fastigio con volute e insegna
  const crest = new THREE.Shape();
  crest.moveTo(-2.6, 0);
  crest.bezierCurveTo(-2.3, 0.9, -1.9, 0.2, -1.6, 0.95);
  crest.bezierCurveTo(-1, 1.5, 1, 1.5, 1.6, 0.95);
  crest.bezierCurveTo(1.9, 0.2, 2.3, 0.9, 2.6, 0);
  mesh(parent, new THREE.ExtrudeGeometry(crest, { depth: 0.4, bevelSize: 0.05, bevelThickness: 0.05 }), TRIM, { pos: [0, h + 0.15, z - 0.35] });
  plate(parent, label(760, 210, insegna, { bg: '#e0c997', fg: '#8e1520', size: 180 }), 2.6, 0.72, [0, h + 0.72, z + 0.12]);
  // portone
  const arch = new THREE.Shape();
  arch.moveTo(-1.15, 0); arch.lineTo(-1.15, 2); arch.absarc(0, 2, 1.15, Math.PI, 0, true); arch.lineTo(1.15, 0);
  mesh(parent, new THREE.ExtrudeGeometry(arch, { depth: 0.14, bevelEnabled: false }), TRIM, { pos: [0, 0, z] });
  const leaf = new THREE.Shape();
  leaf.moveTo(-0.88, 0); leaf.lineTo(-0.88, 2); leaf.absarc(0, 2, 0.88, Math.PI, 0, true); leaf.lineTo(0.88, 0);
  mesh(parent, new THREE.ExtrudeGeometry(leaf, { depth: 0.06, bevelEnabled: false }), WOOD, { pos: [0, 0, z + 0.12] });
  mesh(parent, G.rbox(0.04, 2.85, 0.03, 0.01), DARK, { pos: [0, 1.43, z + 0.19] });
  for (const s of [-1, 1]) {
    for (const y of [0.65, 1.6]) mesh(parent, G.rbox(0.62, 0.72, 0.05, 0.02), std(0x256349, 0.7), { pos: [s * 0.45, y, z + 0.19] });
    mesh(parent, G.torus(0.1, 0.025), std(0xd0a04c, 0.3, 0.75), { pos: [s * 0.17, 1.35, z + 0.25] });
  }
  mesh(parent, G.rbox(2.9, 0.12, 0.7, 0.03), TRIM, { pos: [0, 0.06, z + 0.35] });
  mesh(parent, G.rbox(1.9, 0.04, 0.9, 0.01), std(0x7a5a3a, 1), { pos: [0, 0.03, z + 1.25] });
  mesh(parent, new THREE.PlaneGeometry(1.84, 0.84), new THREE.MeshStandardMaterial({ map: label(560, 256, zerbino ?? '', { bg: '#8a6a44', fg: '#2b1c12', size: 74 }), roughness: 1 }), { pos: [0, 0.056, z + 1.25], rot: [-Math.PI / 2, 0, 0], shadow: false, receive: true });
  // balcone su mensole, con la ringhiera panciuta
  const floor = BALCONY.y - 0.1;
  mesh(parent, G.rbox(4.4, 0.2, 1.9, 0.05), TRIM, { pos: [0, floor, z + 0.9] });
  for (const x of [-1.8, -0.6, 0.6, 1.8]) mesh(parent, limb([[x, floor - 0.85, z + 0.05], [x, floor - 0.6, z + 0.45], [x, floor - 0.12, z + 1.45]], [0.13, 0.2, 0.17], { sides: 12 }), TRIM);
  const rail = (x0, z0, x1, z1, n) => {
    for (let i = 0; i <= n; i++) {
      const [x, pz] = [x0 + ((x1 - x0) * i) / n, z0 + ((z1 - z0) * i) / n];
      const [ox, oz] = z0 === z1 ? [0, 0.14] : [Math.sign(x0) * 0.14, 0];
      mesh(parent, limb([[x, floor + 0.1, pz], [x + ox, floor + 0.32, pz + oz], [x, floor + 0.62, pz], [x, floor + 0.82, pz]], Array(4).fill(0.022), { sides: 6, rings: 10 }), IRON);
    }
    mesh(parent, limb([[x0, floor + 0.84, z0], [x1, floor + 0.84, z1]], [0.045, 0.045], { sides: 8, rings: 2 }), IRON);
  };
  rail(-2.1, z + 1.75, 2.1, z + 1.75, 16);
  for (const s of [-1, 1]) rail(s * 2.1, z + 0.1, s * 2.1, z + 1.75, 6);
  mesh(parent, G.rbox(1.9, 2.7, 0.14, 0.05), TRIM, { pos: [0, floor + 1.45, z] });
  mesh(parent, G.rbox(1.5, 2.45, 0.16, 0.02), flat(0xffdf9c), { pos: [0, floor + 1.33, z + 0.01], shadow: false });
  for (const s of [-1, 1]) mesh(parent, G.rbox(0.72, 2.5, 0.08, 0.02), WOOD, { pos: [s * 1.25, floor + 1.35, z + 0.12], rot: [0, s * -0.25, 0] });
  // drappo coi colori, coppa sul piedistallo
  mesh(parent, G.rbox(1.5, 1.15, 0.05, 0.02), YELLOW, { pos: [0, floor - 0.02, z + 1.98] });
  mesh(parent, G.rbox(0.5, 1.16, 0.06, 0.02), RED, { pos: [0, floor - 0.02, z + 1.98] });
  mesh(parent, G.cyl(0.24, 0.28, 0.75, 20), WHITE, { pos: [1.5, floor + 0.47, z + 1.05] });
  trophy(parent, 1.5, floor + 0.84, z + 1.05, 1.7);
  for (const s of [-1, 1]) window_(parent, s * 2.85, 5.3, z + 0.02, 0.62);
  plate(parent, label(900, 130, motto, { bg: '#f3e3c3', fg: '#7a4a2a', size: 62 }), 4, 0.54, [0, h - 0.72, z + 0.02]);
  // il cartello dei giorni: si conta da solo
  const days = Math.max(0, Math.floor((Date.now() - new Date(esonero)) / 864e5));
  mesh(parent, G.rbox(1.62, 1.72, 0.1, 0.04), IRON, { pos: [-2.35, 2.05, z + 0.12] });
  plate(parent, canvasTexture(480, 512, (g, cw, ch) => {
    g.fillStyle = '#1f7a45';
    g.fillRect(0, 0, cw, ch);
    g.fillStyle = '#fff';
    g.textAlign = 'center';
    g.font = heading(58);
    g.fillText('GIORNI DALL’ULTIMO', cw / 2, 82, cw - 40);
    g.fillText('ESONERO', cw / 2, 146, cw - 40);
    g.fillRect(50, 186, cw - 100, 270);
    g.fillStyle = '#b81f2d';
    g.font = heading(230);
    g.fillText(days, cw / 2, 402, cw - 130);
  }), 1.5, 1.6, [-2.35, 2.05, z + 0.175]);
}

/** Il vicolo: arco, buio viola e il calderone. */
function alley(parent) {
  const { x, w } = ALLEY;
  mesh(parent, G.rbox(w + 0.4, 1.8, 1.2, 0.04), STONE, { pos: [x, 4.9, WALL_Z - 0.6] });
  mesh(parent, G.torus(w / 2 - 0.05, 0.16, Math.PI), TRIM, { pos: [x, 3.1, WALL_Z + 0.02] });
  mesh(parent, G.rbox(w + 0.6, 0.2, 1.4, 0.03), TRIM, { pos: [x, 5.85, WALL_Z - 0.6] });
  plate(parent, canvasTexture(256, 512, (g, cw, ch) => {
    const glow = g.createRadialGradient(cw / 2, ch * 0.7, 10, cw / 2, ch * 0.7, ch * 0.75);
    [[0, '#b45cff'], [0.35, '#5a2496'], [1, '#160a26']].forEach(([k, c]) => glow.addColorStop(k, c));
    g.fillStyle = glow;
    g.fillRect(0, 0, cw, ch);
    g.fillStyle = 'rgba(16,6,28,.75)';
    for (let i = 0; i < 5; i++) g.fillRect(0, ch - 60 + i * 12, cw, 5); // gradini
    g.fillStyle = '#c8ff8a';
    for (const [ex, ey] of [[70, 210], [178, 170], [120, 120]]) for (const s of [-9, 9]) { g.beginPath(); g.ellipse(ex + s, ey, 5, 7, 0, 0, 7); g.fill(); }
  }), w + 0.2, 4.4, [x, 2.1, WALL_Z - 0.9]);
  const pot = [[0.34, 0], [0.62, 0.22], [0.68, 0.5], [0.52, 0.82], [0.6, 0.9]].map((p) => new THREE.Vector2(...p));
  const black = std(0x26232b, 0.45, 0.4);
  mesh(parent, new THREE.LatheGeometry(pot, 36), black, { pos: [POT.x, 0.15, POT.z] });
  mesh(parent, G.torus(0.58, 0.06), black, { pos: [POT.x, POT.y, POT.z], rot: [Math.PI / 2, 0, 0] });
  mesh(parent, G.cyl(0.56, 0.56, 0.03, 32), flat(0x8dff6a), { pos: [POT.x, POT.y - 0.03, POT.z], shadow: false });
  for (let i = 0; i < 3; i++) mesh(parent, G.cyl(0.06, 0.05, 0.3, 8), black, { pos: [POT.x + Math.cos(i * 2.1 + 0.5) * 0.4, 0.15, POT.z + Math.sin(i * 2.1 + 0.5) * 0.4] });
  for (const [bx, c] of [[-0.75, 0xc23b4e], [0.8, 0x4aa8ff]]) {
    mesh(parent, G.sphere(0.13), std(c, 0.15), { pos: [POT.x + bx, 0.14, POT.z + 0.45] });
    mesh(parent, G.cyl(0.04, 0.05, 0.16, 12), std(c, 0.15), { pos: [POT.x + bx, 0.3, POT.z + 0.45] });
  }
}

/** Il palco del comizio: drappi, casse, il manifestone dietro. */
function rally(parent, { nome, slogan }) {
  const { x, z, w, d, h } = STAGE;
  const house = { x: 9.9, w: 8 };
  mesh(parent, G.rbox(house.w, 6.7, 4, 0.05), std(0xf6dfc0, 0.95), { pos: [house.x, 3.35, WALL_Z - 2] });
  mesh(parent, G.rbox(house.w + 0.3, 0.3, 4.3, 0.05), TRIM, { pos: [house.x, 6.7, WALL_Z - 2] });
  mesh(parent, G.rbox(w, h - 0.08, d, 0.03), DARK, { pos: [x, (h - 0.08) / 2, z] });
  mesh(parent, G.rbox(w + 0.1, 0.1, d + 0.1, 0.02), std(0xa87048, 0.8), { pos: [x, h - 0.04, z] });
  for (let i = 0; i < 9; i++) mesh(parent, G.sphere(0.23, 18, 12), [std(0x3fae4f, 0.7), WHITE, RED][i % 3], { pos: [x + (i - 4) * 0.42, h - 0.14, z + d / 2 + 0.03], scale: [1, 1.5, 0.25] });
  for (const s of [-1, 1]) { // casse e megafoni
    const px = x + s * (w / 2 - 0.3);
    mesh(parent, G.rbox(0.5, 0.95, 0.45, 0.04), IRON, { pos: [px, h + 0.48, z - 0.55] });
    for (const [y, r] of [[0.3, 0.17], [0.7, 0.1]]) mesh(parent, G.cyl(r, r, 0.03, 24), std(0x6b6b70, 0.5), { pos: [px, h + y, z - 0.32], rot: [Math.PI / 2, 0, 0] });
    mesh(parent, G.cyl(0.25, 0.06, 0.42, 24), WHITE, { pos: [px, h + 1.2, z - 0.45], rot: [Math.PI / 2, 0, 0] });
  }
  for (const s of [-1, 1]) mesh(parent, G.cyl(0.05, 0.05, POSTER.y + POSTER.h / 2, 10), IRON, { pos: [x + s * (POSTER.w / 2 - 0.1), (POSTER.y + POSTER.h / 2) / 2, WALL_Z + 0.2] });
  mesh(parent, G.rbox(POSTER.w + 0.16, POSTER.h + 0.16, 0.1, 0.03), WHITE, { pos: [POSTER.x, POSTER.y, WALL_Z + 0.3] });
  plate(parent, canvasTexture(1050, 750, (g, cw, ch) => {
    g.fillStyle = '#3fae4f';
    g.fillRect(0, 0, cw, ch);
    ['#e2342b', '#f58a1f', '#f7d92e', '#37a34a', '#2f62c9', '#7a3f9d'].forEach((c, i) => { // la cravatta come simbolo
      g.fillStyle = c;
      g.beginPath(); g.moveTo(cw, i * 60 - 40); g.lineTo(cw, i * 60 + 20); g.lineTo(cw - 420 + i * 60, 0); g.lineTo(cw - 480 + i * 60, 0); g.fill();
    });
    g.textAlign = 'left';
    g.fillStyle = '#7a2440';
    g.fillRect(0, ch - 190, cw, 190);
    g.fillStyle = '#fff';
    g.font = heading(128);
    slogan.split('\n').forEach((l, i) => g.fillText(l, 50, 270 + i * 130, cw - 100));
    g.fillStyle = '#ffd23f';
    g.font = heading(96);
    g.fillText(nome, 50, ch - 62, 640);
    g.fillStyle = '#fff';
    g.beginPath(); g.arc(cw - 150, ch - 130, 100, 0, 7); g.fill();
    g.strokeStyle = '#b81f2d';
    g.lineWidth = 26;
    g.beginPath(); g.moveTo(cw - 205, ch - 185); g.lineTo(cw - 95, ch - 75); g.moveTo(cw - 95, ch - 185); g.lineTo(cw - 205, ch - 75); g.stroke();
  }), POSTER.w, POSTER.h, [POSTER.x, POSTER.y, WALL_Z + 0.36]);
}

/** Lo schermo di una squadra: l'ultima partita e la posizione giornata per giornata. colors = sfondo, fascia, accento. */
export const seasonScreen = (name, risultati = [], [back, band, accent] = ['#10204a', '#b81f2d', '#ffd23f']) => canvasTexture(1050, 720, (c, w, h) => {
  c.fillStyle = back;
  c.fillRect(0, 0, w, h);
  c.fillStyle = band;
  c.fillRect(0, 0, w, 120);
  c.fillStyle = accent;
  c.font = heading(88);
  c.fillText(name, 36, 92, 600);
  c.fillStyle = '#fff';
  c.font = heading(44);
  c.textAlign = 'right';
  c.fillText('● IN DIRETTA', w - 36, 78);
  const story = [...risultati].reverse();
  if (!story.length) return;
  const last = story.at(-1);
  c.textAlign = 'left';
  c.font = heading(56);
  c.fillText(`${last.gf}-${last.gs}  ${last.avversario}`, 36, 196, w - 72);
  const low = Math.max(8, ...story.map((r) => r.posizione));
  const px = (i) => (story.length > 1 ? 90 + (i * (w - 170)) / (story.length - 1) : w / 2);
  const py = (p) => 260 + ((p - 1) * (h - 340)) / (low - 1);
  c.font = heading(34);
  for (let p = 1; p <= low; p++) {
    c.fillStyle = 'rgba(255,255,255,.16)';
    c.fillRect(70, py(p) - 1, w - 110, 2);
    c.fillStyle = '#c6d2f0';
    c.fillText(`${p}°`, 16, py(p) + 12);
  }
  c.strokeStyle = accent;
  c.lineWidth = 12;
  c.lineJoin = 'round';
  c.beginPath();
  story.forEach((r, i) => c[i ? 'lineTo' : 'moveTo'](px(i), py(r.posizione)));
  c.stroke();
  c.textAlign = 'center';
  story.forEach((r, i) => {
    c.fillStyle = r.gf > r.gs ? '#3fc46a' : r.gf < r.gs ? '#ff5a4a' : '#ffffff';
    c.beginPath(); c.arc(px(i), py(r.posizione), 17, 0, 7); c.fill();
    c.fillStyle = '#c6d2f0';
    c.fillText(r.giornata, px(i), h - 24);
  });
});

/** Il maxischermo. */
function television(parent, name, risultati) {
  const g = at(parent, TV.x, 0, TV.z, TV.turn);
  for (const s of [-1, 1]) for (const dz of [0, -0.4]) mesh(g, G.cyl(0.05, 0.05, 6.3, 8), std(0xbfc4c9, 0.3, 0.7), { pos: [s * 1.6, 3.15, dz - 0.2] });
  for (let i = 0; i < 7; i++) for (const s of [-1, 1]) mesh(g, limb([[s * 1.6, i * 0.9, -0.2], [s * 1.6, i * 0.9 + 0.9, -0.6]], [0.025, 0.025], { sides: 6, rings: 2 }), std(0xbfc4c9, 0.3, 0.7));
  mesh(g, G.rbox(TV.w + 0.25, TV.h + 0.25, 0.25, 0.05), IRON, { pos: [0, TV.y, 0] });
  plate(g, seasonScreen(name, risultati), TV.w, TV.h, [0, TV.y, 0.14]);
}

/** Luminaria da festa patronale: archi di legno bianco traforato, tempestati di lampadine. phase sceglie quali sono accese. */
const lights = (w, h, phase) => canvasTexture(w, h, (g) => {
  const n = 3;
  const s = w / n;
  g.lineCap = 'round';
  const bulb = (x, y, i, r) => {
    const on = phase === undefined || (i + phase) % 2 === 0;
    if (phase === undefined || !on) return;
    const c = BULBS[i % BULBS.length];
    const halo = g.createRadialGradient(x, y, 0, x, y, r * 2.4);
    halo.addColorStop(0, c);
    halo.addColorStop(1, `${c}00`);
    g.fillStyle = halo;
    g.fillRect(x - r * 3, y - r * 3, r * 6, r * 6);
    g.fillStyle = '#fff';
    g.beginPath(); g.arc(x, y, r * 0.45, 0, 7); g.fill();
    g.fillStyle = c;
    g.beginPath(); g.arc(x, y, r * 0.8, 0, 7); g.globalAlpha = 0.75; g.fill(); g.globalAlpha = 1;
  };
  for (let a = 0; a < n; a++) {
    const cx = s * (a + 0.5);
    [[0.485, 0.9], [0.4, 0.7]].forEach(([rx, ry], ring) => {
      const count = 27 - ring * 6;
      const p = (k) => [cx - Math.cos(k * Math.PI) * rx * s, h - 26 - Math.sin(k * Math.PI) * ry * h];
      if (phase === undefined) {
        g.strokeStyle = '#fffaf0';
        g.lineWidth = 9;
        g.beginPath();
        for (let i = 0; i <= 60; i++) g[i ? 'lineTo' : 'moveTo'](...p(i / 60));
        g.stroke();
      }
      for (let i = 0; i <= count; i++) bulb(...p(i / count), i, 13);
    });
    for (let i = 0; i <= 12; i++) { // rosette fra i due archi
      const k = i / 12;
      const [x, y] = [cx - Math.cos(k * Math.PI) * 0.4425 * s, h - 26 - Math.sin(k * Math.PI) * 0.8 * h];
      if (phase === undefined) { g.lineWidth = 5; g.beginPath(); g.arc(x, y, 0.036 * s, 0, 7); g.stroke(); }
      bulb(x, y, i * 2 + a, 9);
    }
  }
});

/** Fico d'India in vaso. */
function cactus(parent, x, z, k = 1) {
  const g = at(parent, x, 0, z, x);
  g.scale.setScalar(k);
  mesh(g, G.cyl(0.42, 0.3, 0.6, 28), std(0xc7683f, 0.85), { pos: [0, 0.3, 0] });
  mesh(g, G.torus(0.42, 0.05), std(0xc7683f, 0.85), { pos: [0, 0.6, 0], rot: [Math.PI / 2, 0, 0] });
  const green = std(0x5d9a55, 0.75);
  [[0, 1, 0, 0.42, 0], [-0.34, 1.62, 0.02, 0.34, 0.5], [0.33, 1.68, -0.03, 0.36, -0.45], [-0.62, 2.15, 0, 0.26, 0.7], [0.12, 2.25, 0, 0.28, -0.1], [0.7, 2.2, 0, 0.24, -0.7]].forEach(([px, py, pz, r, a], i) => {
    mesh(g, G.sphere(r, 24, 16), green, { pos: [px, py, pz], scale: [0.8, 1.15, 0.3], rot: [0, 0, a] });
    if (i > 1) for (const s of [-1, 0, 1]) mesh(g, G.sphere(0.08, 12, 10), std(s ? 0xd9443a : 0xf0a03a, 0.6), { pos: [px + s * r * 0.45 - Math.sin(a) * r, py + r * 1.1 - Math.abs(s) * 0.08, pz], scale: [0.8, 1.2, 0.8] });
  });
}

function olive(parent, x, z) {
  const g = at(parent, x, 0, z);
  const bark = std(0x8a7560, 1);
  mesh(g, limb([[0, -0.1, 0], [0.18, 0.7, 0], [-0.1, 1.5, 0.05], [0.15, 2.5, 0]], [0.42, 0.28, 0.24, 0.13]), bark);
  mesh(g, limb([[0, 1.2, 0], [-0.5, 1.9, 0.1], [-0.8, 2.6, 0]], [0.2, 0.15, 0.08]), bark);
  const leaves = [vinyl({ color: 0x8ba577, roughness: 0.95 }), vinyl({ color: 0x748f63, roughness: 0.95 })];
  for (let i = 0; i < 17; i++) mesh(g, new THREE.IcosahedronGeometry(0.38 + noise(i) * 0.28, 2), leaves[i % 2], { pos: [Math.sin(i * 2.4) * (0.35 + noise(i + 5) * 0.95) - 0.15, 2.8 + noise(i + 9) * 1.1, Math.cos(i * 2.4) * 0.7] });
  mesh(g, G.cyl(0.95, 1.05, 0.35, 32), TRIM, { pos: [0, 0.17, 0] });
}

/** Tavolino da bar con due sedie, tazzine e pasticciotti. */
function table(parent, x, z) {
  const g = at(parent, x, 0, z);
  mesh(g, G.cyl(0.68, 0.68, 0.07, 40), WHITE, { pos: [0, 0.98, 0] });
  mesh(g, G.cyl(0.05, 0.05, 0.95, 12), IRON, { pos: [0, 0.5, 0] });
  mesh(g, G.cyl(0.34, 0.38, 0.05, 28), IRON, { pos: [0, 0.03, 0] });
  mesh(g, G.cyl(0.3, 0.26, 0.03, 28), YELLOW, { pos: [-0.1, 1.03, 0.1] });
  for (let i = 0; i < 3; i++) pastry(g, -0.22 + i * 0.13, 1.1 + (i % 2) * 0.07, 0.1, i, 0.75);
  mesh(g, G.cyl(0.075, 0.05, 0.12, 18), WHITE, { pos: [0.35, 1.08, 0.15] });
  for (const s of [-1, 1]) {
    const c = at(g, s * 1.15, 0, -0.15, s * -1.35);
    mesh(c, G.rbox(0.62, 0.07, 0.6, 0.03), RED, { pos: [0, 0.6, 0] });
    mesh(c, G.rbox(0.62, 0.55, 0.06, 0.03), RED, { pos: [0, 1.05, -0.3], rot: [-0.12, 0, 0] });
    for (const a of [-1, 1]) for (const b of [-1, 1]) mesh(c, G.cyl(0.025, 0.025, 0.6, 8), IRON, { pos: [a * 0.26, 0.3, b * 0.25] });
  }
}

/** Costruisce la piazza; ritorna spots, shots (come in hq.js) e update(t). */
export function buildVillage(scene, data) {
  const still = new THREE.Group();
  mesh(still, new THREE.PlaneGeometry(70, 40), new THREE.MeshStandardMaterial({ map: paving(), roughness: 0.85 }), { rot: [-Math.PI / 2, 0, 0], pos: [0, 0, -4] }).castShadow = false;
  mesh(still, new THREE.PlaneGeometry(110, 55), new THREE.MeshBasicMaterial({ map: sunset(), toneMapped: false }), { pos: [0, 21, -34], shadow: false });
  basilica(still);
  ark(still, -5.2, -10.5);
  shop(still, data.bar);
  coffee(still);
  palace(still, data);
  alley(still);
  rally(still, data.candidato);
  television(still, data.tv, data.risultati);
  table(still, -10.7, 0.6);
  cactus(still, -12.9, -1.7, 1.1);
  cactus(still, 3.35, -4.1, 0.75);
  olive(still, 13.2, -0.6);
  mergeStatic(still, { deep: true });
  scene.add(still);

  // le luminarie davanti ai tetti: il legno sempre, le lampadine a turno
  const frame = { w: 27, h: 2.3, y: 8.75, z: 0.4 };
  const sheet = (phase, z) => {
    const m = mesh(scene, new THREE.PlaneGeometry(frame.w, frame.h), new THREE.MeshBasicMaterial({ map: lights(2400, 410, phase), transparent: true, depthWrite: false, toneMapped: false }), { pos: [0, frame.y, frame.z + z], shadow: false });
    m.renderOrder = 2 + z * 10;
    return m.material;
  };
  sheet(undefined, 0);
  const bulbs = [sheet(0, 0.02), sheet(1, 0.04)];
  for (const s of [-1, 1]) mesh(scene, G.cyl(0.09, 0.11, frame.y + 1, 14), WHITE, { pos: [s * (frame.w / 2), (frame.y + 1) / 2, frame.z] });

  const arm = lostArm(scene, POT, 0x4b2a7a, 0xd0a04c);
  const smoke = [0, 1, 2, 3].map(() => mesh(scene, G.sphere(0.2, 14, 10), new THREE.MeshStandardMaterial({ color: 0xb98cff, emissive: 0x5a2496, transparent: true, depthWrite: false }), { shadow: false }));
  const glow = (color, power, x, y, z, far) => {
    const l = new THREE.PointLight(color, power, far, 1.7);
    l.position.set(x, y, z);
    scene.add(l);
    return l;
  };
  const magic = glow(0xa050ff, 26, ALLEY.x, 1.9, WALL_Z + 1.3, 6);
  glow(0xffc878, 18, CASE.x, 3.1, CASE.z + 1.4, 9);
  glow(0xffd49a, 16, STAGE.x, 4.6, 1, 10);

  return {
    spots: [
      ['pastries', v(CASE.x, 1.1, CASE.z + 0.4), CASE.w / 2, 0.9],
      ['palace', v(0, 1.45, WALL_Z + 0.2), 1.1, 1.45],
      ['spells', v(POT.x, 1.4, POT.z), 0.95, 1.4],
      ['posters', v(POSTER.x, POSTER.y, WALL_Z + 0.36), POSTER.w / 2, POSTER.h / 2],
      ['tv', v(TV.x, TV.y, TV.z), TV.w / 2, TV.h / 2],
    ],
    shots: {
      pastries: { pos: v(CASE.x, 2.9, 1.6), look: v(CASE.x, 1.2, CASE.z), half: 2.6 },
      palace: { pos: v(0, 2.4, 2.6), look: v(0, 1.8, WALL_Z), half: 2 },
      spells: { pos: v(POT.x, 2.6, 0.6), look: v(POT.x, 1.6, POT.z), half: 1.5 },
      posters: { pos: v(POSTER.x - 0.4, 4.8, 2.2), look: v(POSTER.x, POSTER.y - 0.3, WALL_Z), half: 2.1 },
      tv: { pos: v(TV.x - 1.8, 4.9, 1.9), look: v(TV.x, TV.y, TV.z), half: 2.1 },
    },
    update(t) {
      arm(t);
      bulbs.forEach((m, i) => { m.opacity = 0.62 + 0.38 * Math.sin(t * 1.8 + i * Math.PI); });
      magic.intensity = 26 + Math.sin(t * 5.3) * 4 + Math.sin(t * 8.1) * 3;
      smoke.forEach((m, i) => {
        const k = (t * 0.2 + i / smoke.length) % 1;
        m.position.set(POT.x + Math.sin(i * 2 + k * 3) * 0.25, POT.y + 0.1 + k * 2.3, POT.z);
        m.scale.setScalar(0.6 + k * 1.7);
        m.material.opacity = 0.5 * (1 - k);
      });
    },
  };
}
