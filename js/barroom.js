import * as THREE from 'three';
import { std, flat, mesh, G, canvasTexture, mergeStatic } from './toon.js';
import { pint } from './characters.js';
import { plate } from './garden.js';
import { limb } from './sculpt.js';
import { heading } from './studio.js';

// Il bar: pareti crema, bancone di legno rosso, mensole piene di bottiglie, specchio storto e quadri con le cornici rosse.
// Davanti c'è il portico: pilastri rosso mattone, pavimento alla veneziana, lucine e il tombino.
const WALL_Z = -6;
const SIDE = 12.6; // le pareti laterali
const DOORSTEP = 2.1; // dove finisce il bar e comincia il portico
const COUNTER = { x: 0.3, z: -2.3, w: 8.6, h: 1.25 };
const MENU = { x: -7.3, y: 4.75, w: 2.7, h: 3.5 };
const MIRROR = { x: 8, y: 6.3, w: 5.6, h: 2.5 };
const TABLE = { x: 8.1, z: 0.9 };
const VIP = { x: -6.6, z: -0.9 };
const TILL = { x: 3.5, z: -2.2 };
export const HOLE = { x: -1.7, z: 3.05 };
const ARM_EVERY = 11; // secondi fra una comparsa del braccio e l'altra

const SCRIPT = '"Snell Roundhand", "Brush Script MT", "Segoe Script", "Dancing Script", cursive';
const BORDEAUX = '#8e1b2e';
const CREAM = std(0xf3dfa4, 0.95);
const REDWOOD = std(0x8e3b22, 0.55);
const OAK = std(0x9a6a40, 0.65);
const DARKWOOD = std(0x4c2a1c, 0.6);
const BRICK = std(0xc9502f, 0.9);
const STONE = std(0xd8cbb8, 0.9);
const IRON = std(0x2b2a2c, 0.5, 0.4);
const STEEL = std(0xbfc4c9, 0.25, 0.8);
const BRASS = std(0xd0a04c, 0.3, 0.75);
const BULB = flat(0xffe3a0);

const noise = (i) => ((Math.sin(i * 127.1) * 43758.5453) % 1 + 1) % 1;
const lit = (map, roughness = 0.9) => new THREE.MeshStandardMaterial({ map, roughness });
const sheet = (parent, map, w, h, pos, rot) => mesh(parent, new THREE.PlaneGeometry(w, h), lit(map), { pos, rot, shadow: false, receive: true });

/** Veneziana: scaglie di marmo sparse. */
const terrazzo = () => canvasTexture(512, 512, (g, w, h) => {
  g.fillStyle = '#a9684a';
  g.fillRect(0, 0, w, h);
  const chips = ['#e9d3b4', '#7c4630', '#d9a27a', '#f4e8d6', '#5e3626'];
  for (let i = 0; i < 1500; i++) {
    g.fillStyle = chips[i % chips.length];
    g.beginPath();
    g.ellipse(noise(i) * w, noise(i + 3000) * h, 3 + noise(i + 70) * 6, 2 + noise(i + 90) * 4, noise(i + 11) * 3, 0, 7);
    g.fill();
  }
}, { repeat: [9, 4] });

const tiles = (base, line, n, repeat) => canvasTexture(512, 512, (g, w) => {
  const s = w / n;
  for (let i = 0; i < n * n; i++) {
    g.fillStyle = base[Math.floor(noise(i * 3) * base.length)];
    g.fillRect((i % n) * s, Math.floor(i / n) * s, s, s);
  }
  g.strokeStyle = line;
  g.lineWidth = 4;
  for (let i = 0; i <= n; i++) { g.strokeRect(i * s, -9, 0, w + 18); g.strokeRect(-9, i * s, w + 18, 0); }
}, { repeat });

/** Chitarrista di spalle larghe, la sagoma dell'insegna. */
function guitarist(g, x, y, k, color) {
  g.save();
  g.translate(x, y);
  g.scale(k, k);
  g.fillStyle = g.strokeStyle = color;
  const oval = (cx, cy, rx, ry, a = 0) => { g.beginPath(); g.ellipse(cx, cy, rx, ry, a, 0, 7); g.fill(); };
  oval(0, -82, 13, 15);
  g.fillRect(-19, -96, 38, 6);
  oval(0, -38, 23, 34);
  g.lineCap = 'round';
  g.lineWidth = 14;
  for (const s of [-1, 1]) { g.beginPath(); g.moveTo(s * 9, -10); g.lineTo(s * 13, 40); g.lineTo(s * 17, 84); g.stroke(); }
  g.lineWidth = 10;
  g.beginPath(); g.moveTo(-20, -58); g.lineTo(-34, -28); g.lineTo(-8, -20); g.moveTo(20, -58); g.lineTo(38, -40); g.lineTo(44, -46); g.stroke();
  oval(-8, -20, 19, 15, -0.3);
  g.lineWidth = 6;
  g.beginPath(); g.moveTo(-8, -20); g.lineTo(58, -52); g.stroke();
  g.restore();
}

const sign = (text) => canvasTexture(1600, 400, (g, w, h) => {
  g.fillStyle = '#fbf2dc';
  g.fillRect(0, 0, w, h);
  g.strokeStyle = BORDEAUX;
  g.lineWidth = 8;
  g.strokeRect(22, 22, w - 44, h - 44);
  guitarist(g, 220, 220, 1.6, BORDEAUX);
  g.fillStyle = BORDEAUX;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = `700 250px ${SCRIPT}`;
  g.fillText(text, w / 2 + 130, h / 2 + 8, w - 480);
});

const chalkboard = (menu) => canvasTexture(700, 900, (g, w, h) => {
  g.fillStyle = '#26302c';
  g.fillRect(0, 0, w, h);
  for (let i = 0; i < 30; i++) { g.fillStyle = 'rgba(255,255,255,.02)'; g.fillRect(noise(i) * w - 100, noise(i + 9) * h, 260, 30); }
  g.fillStyle = '#ffd98a';
  g.textBaseline = 'middle';
  g.textAlign = 'center';
  g.font = `700 104px ${SCRIPT}`;
  g.fillText('Menù', w / 2, 92);
  g.fillStyle = '#f4f1e6';
  menu.slice(0, 7).forEach(({ nome, prezzo }, i) => {
    const y = 210 + i * 98;
    g.font = heading(52);
    g.textAlign = 'left';
    g.fillText(nome, 48, y, w - 290);
    g.textAlign = 'right';
    g.fillStyle = '#ff9d7a';
    g.fillText(prezzo, w - 48, y, 170);
    g.fillStyle = '#f4f1e6';
  });
});

/** Il finto riflesso della sala: bottiglie, lampade e la porta sul portico. */
const reflection = () => canvasTexture(1120, 500, (g, w, h) => {
  const glow = g.createLinearGradient(0, 0, w, h);
  glow.addColorStop(0, '#fff0c4');
  glow.addColorStop(0.6, '#e9bd72');
  glow.addColorStop(1, '#a8663a');
  g.fillStyle = glow;
  g.fillRect(0, 0, w, h);
  for (const y of [190, 290]) {
    g.fillStyle = '#7a4426';
    g.fillRect(0, y, 470, 9);
    for (let i = 0; i < 20; i++) { g.fillStyle = ['#2f7a4a', '#7c2f2a', '#d99b3a', '#e8e0cc'][i % 4]; g.fillRect(12 + i * 23, y - 58 + noise(i + y) * 14, 13, 58 - noise(i + y) * 14); }
  }
  g.fillStyle = '#1f2d4a';
  g.fillRect(610, 130, 330, 370);
  g.fillStyle = '#c9502f';
  g.fillRect(760, 130, 34, 370);
  g.fillStyle = '#ffe3a0';
  for (let i = 0; i < 12; i++) { g.beginPath(); g.arc(622 + i * 28, 158 + Math.sin(i) * 9, 6, 0, 7); g.fill(); }
  for (const x of [240, 540, 1010]) { g.beginPath(); g.ellipse(x, 88, 22, 34, 0, 0, 7); g.fill(); g.fillRect(x - 2, 0, 4, 60); }
  g.fillStyle = '#8e3b22';
  g.fillRect(0, 380, 500, 120);
  g.fillStyle = 'rgba(255,255,255,.16)';
  for (const x of [120, 700]) { g.beginPath(); g.moveTo(x, h); g.lineTo(x + 250, 0); g.lineTo(x + 340, 0); g.lineTo(x + 90, h); g.fill(); }
});

/** Quadretti: una band, un ritratto cubista, il bar disegnato da un bambino, una prima pagina ingiallita. */
const painting = (n) => canvasTexture(300, 300, (g, w) => {
  g.fillStyle = ['#f7ecd2', '#f2c14e', '#bfe0ee', '#e6d9b8'][n];
  g.fillRect(0, 0, w, w);
  if (n === 0) for (const x of [70, 150, 230]) guitarist(g, x, 190, 0.95, x === 150 ? '#8e1b2e' : '#3b2a24');
  if (n === 1) [['#c9302c', 40, 40, 110, 150], ['#23407a', 140, 30, 120, 110], ['#1f1d1c', 90, 160, 150, 100], ['#fbf2dc', 120, 90, 70, 90]].forEach(([c, ...r]) => { g.fillStyle = c; g.fillRect(...r); });
  if (n === 2) {
    g.fillStyle = '#c9502f'; g.fillRect(40, 110, 220, 150);
    g.fillStyle = '#ffe9a8'; g.fillRect(66, 160, 66, 100); g.fillRect(160, 150, 74, 60);
    g.fillStyle = '#ffd23f'; g.beginPath(); g.arc(245, 50, 30, 0, 7); g.fill();
    g.fillStyle = BORDEAUX; g.fillRect(60, 122, 180, 20);
  }
  if (n === 3) {
    g.fillStyle = '#3a332c'; g.fillRect(24, 24, 252, 40); g.fillRect(24, 80, 252, 110);
    for (let i = 0; i < 6; i++) g.fillRect(24, 206 + i * 13, 252 * (0.7 + noise(i) * 0.3), 5);
  }
});

function place(parent, x, z, turn = 0) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = turn;
  parent.add(g);
  return g;
}

function framed(parent, map, w, h, [x, y, z], tilt, wood) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.z = tilt;
  parent.add(g);
  mesh(g, G.rbox(w + 0.22, h + 0.22, 0.12, 0.03), wood);
  plate(g, map, w, h, [0, 0, 0.07]);
}

const GLASS = [0x2f6b3f, 0x7b3a22, 0xd9e4e2, 0xc98a2c, 0x2b3f66, 0x8a1f2c];
function bottle(parent, x, y, z, i) {
  const [k, c] = [0.85 + noise(i) * 0.35, std(GLASS[i % GLASS.length], 0.18, 0.05)];
  mesh(parent, G.cyl(0.09, 0.09, 0.42 * k, 14), c, { pos: [x, y + 0.21 * k, z] });
  mesh(parent, G.cyl(0.035, 0.085, 0.13, 14), c, { pos: [x, y + 0.42 * k + 0.06, z] });
  mesh(parent, G.cyl(0.034, 0.034, 0.14, 12), std(i % 3 ? 0x2b2320 : 0xd0a04c, 0.5), { pos: [x, y + 0.42 * k + 0.18, z] });
  mesh(parent, G.cyl(0.092, 0.092, 0.16 * k, 14), std(i % 2 ? 0xf4ead2 : 0xd9b45c, 0.9), { pos: [x, y + 0.2 * k, z], shadow: false });
}

function shelves(parent) {
  sheet(parent, tiles(['#b98a5a', '#a87848', '#c59a6c', '#94663c'], '#e6d5b4', 8, [5, 1.6]), 8.8, 2.6, [COUNTER.x, 2, WALL_Z + 0.06]);
  [3.05, 4, 4.95].forEach((y, row) => {
    mesh(parent, G.rbox(8.9, 0.1, 0.6, 0.02), OAK, { pos: [COUNTER.x, y, WALL_Z + 0.36] });
    for (let i = 0; i < 25; i++) if (noise(i * 7 + row * 31) > 0.1) bottle(parent, COUNTER.x - 4.2 + i * 0.35, y + 0.05, WALL_Z + 0.3 + noise(i + row) * 0.14, i * 5 + row * 3 + Math.floor(noise(i + row * 9) * 6));
  });
  for (const x of [-4.5, 0, 4.5]) mesh(parent, G.rbox(0.12, 3.2, 0.62, 0.02), DARKWOOD, { pos: [COUNTER.x + x, 4, WALL_Z + 0.36] });
}

function counter(parent) {
  const g = place(parent, COUNTER.x, COUNTER.z);
  const { w, h } = COUNTER;
  mesh(g, G.rbox(w, h - 0.1, 0.95, 0.03), REDWOOD, { pos: [0, (h - 0.1) / 2, 0] });
  for (let i = 0; i < 7; i++) mesh(g, G.rbox(1.02, 0.82, 0.06, 0.02), std(0x7a2f1a, 0.6), { pos: [(i - 3) * 1.2, 0.6, 0.47] });
  mesh(g, G.rbox(w + 0.3, 0.12, 1.25, 0.04), DARKWOOD, { pos: [0, h, 0.05] });
  mesh(g, G.cyl(0.035, 0.035, w, 12), BRASS, { pos: [0, 0.22, 0.72], rot: [0, 0, Math.PI / 2] });
  for (const x of [-4, -1.3, 1.3, 4]) mesh(g, G.cyl(0.025, 0.025, 0.3, 10), BRASS, { pos: [x, 0.22, 0.6], rot: [Math.PI / 2, 0, 0] });
  // spine
  mesh(g, G.cyl(0.07, 0.09, 0.62, 20), BRASS, { pos: [-2.7, h + 0.35, -0.1] });
  mesh(g, G.rbox(1.15, 0.17, 0.2, 0.08), BRASS, { pos: [-2.7, h + 0.72, -0.1] });
  [0xc9302c, 0xf2c14e, 0x2f6b3f].forEach((c, i) => {
    const x = -3.05 + i * 0.35;
    mesh(g, limb([[x, h + 0.66, 0], [x, h + 0.62, 0.14], [x, h + 0.5, 0.15]], [0.03, 0.028, 0.024], { sides: 8, rings: 8 }), STEEL);
    mesh(g, limb([[x, h + 0.78, -0.08], [x, h + 1.12, -0.02]], [0.03, 0.055], { sides: 10, rings: 6 }), std(c, 0.4));
  });
  pint(g, [-1.75, h + 0.19, 0.25], 1.05);
  pint(g, [-1.45, h + 0.19, 0.08], 1.05);
  // macchina del caffè, sul retro
  const m = place(parent, 2.7, WALL_Z + 0.95);
  mesh(m, G.rbox(2.4, 1.2, 0.8, 0.03), OAK, { pos: [0, 0.6, 0] });
  mesh(m, G.rbox(1.8, 0.75, 0.62, 0.08), STEEL, { pos: [0, 1.75, 0] });
  mesh(m, G.rbox(1.84, 0.2, 0.66, 0.05), std(0x8e1b2e, 0.35), { pos: [0, 2.05, 0] });
  for (const x of [-0.45, 0.45]) mesh(m, limb([[x, 1.5, 0.34], [x, 1.47, 0.62]], [0.05, 0.04], { sides: 10, rings: 4 }), IRON);
  // cassa e quaderno dei debiti
  const t = TILL.x - COUNTER.x;
  mesh(g, G.rbox(0.72, 0.34, 0.5, 0.05), IRON, { pos: [t + 0.35, h + 0.22, -0.2] });
  mesh(g, G.rbox(0.62, 0.34, 0.06, 0.03), std(0x9ad2b2, 0.3), { pos: [t + 0.35, h + 0.52, -0.26], rot: [-0.3, 0, 0] });
  const book = new THREE.Group();
  book.position.set(t - 0.55, h + 0.24, 0.3);
  book.rotation.set(0.62, 0.1, 0);
  g.add(book);
  mesh(book, G.rbox(0.92, 0.05, 0.66, 0.02), std(0x23407a, 0.7));
  plate(book, canvasTexture(420, 300, (c, w2, h2) => {
    c.fillStyle = '#fbf6e6';
    c.fillRect(0, 0, w2, h2);
    c.fillStyle = BORDEAUX;
    c.font = heading(44);
    c.textAlign = 'center';
    c.fillText('IL CONTO', w2 / 2, 48);
    c.strokeStyle = '#2b2a2c';
    c.lineWidth = 4;
    for (let r = 0; r < 4; r++) for (let i = 0; i < 9 - r * 2; i++) { c.beginPath(); c.moveTo(40 + i * 38, 82 + r * 52); c.lineTo(36 + i * 38, 118 + r * 52); c.stroke(); }
  }), 0.86, 0.6, [0, 0.031, 0], [-Math.PI / 2, 0, 0]);
}

function stool(parent, x, z) {
  mesh(parent, G.cyl(0.3, 0.3, 0.09, 28), std(0x8e1b2e, 0.6), { pos: [x, 0.95, z] });
  for (let i = 0; i < 4; i++) { const a = Math.PI / 4 + i * Math.PI / 2; mesh(parent, limb([[x + Math.cos(a) * 0.17, 0.92, z + Math.sin(a) * 0.17], [x + Math.cos(a) * 0.3, 0.02, z + Math.sin(a) * 0.3]], [0.03, 0.028], { sides: 8, rings: 4 }), DARKWOOD); }
}

function table(parent, { x, z }, top) {
  mesh(parent, G.cyl(0.95, 0.95, 0.08, 48), top, { pos: [x, 0.98, z] });
  mesh(parent, G.cyl(0.07, 0.07, 0.95, 16), IRON, { pos: [x, 0.5, z] });
  mesh(parent, G.cyl(0.42, 0.48, 0.06, 32), IRON, { pos: [x, 0.03, z] });
}

function lamp(parent, x, y, z, drop = 2) {
  mesh(parent, G.cyl(0.012, 0.012, drop, 6), IRON, { pos: [x, y + drop / 2 + 0.3, z] });
  mesh(parent, G.sphere(0.24, 24, 18), flat(0xffedbe), { pos: [x, y, z], scale: [1, 1.45, 1], shadow: false });
}

/** Il tombino davanti alla porta: bordo, coperchio spostato, buio dentro. */
function manhole(parent) {
  const { x, z } = HOLE;
  mesh(parent, G.cyl(0.78, 0.78, 0.04, 48), STONE, { pos: [x, 0.02, z] });
  mesh(parent, G.torus(0.62, 0.055), IRON, { pos: [x, 0.05, z], rot: [Math.PI / 2, 0, 0] });
  mesh(parent, G.cyl(0.6, 0.6, 0.012, 48), flat(0x0b1210), { pos: [x, 0.05, z], shadow: false });
  const lid = place(parent, x + 1.02, z + 0.12, 0.4);
  lid.rotation.z = -0.1;
  lid.position.y = 0.12;
  mesh(lid, G.cyl(0.6, 0.6, 0.08, 48), IRON);
  for (let i = -3; i <= 3; i++) mesh(lid, G.rbox(1.05 - Math.abs(i) * 0.12, 0.03, 0.06, 0.01), std(0x4a4a4d, 0.4, 0.5), { pos: [0, 0.05, i * 0.14] });
}

/** Un braccio che ogni tanto esce da un buco e saluta. y = l'altezza del bordo. */
export function lostArm(scene, { x, y = 0, z }, cloth = 0x28365c, cuff = 0x1d2846) {
  const g = new THREE.Group();
  g.position.set(x, y - 1.6, z);
  scene.add(g);
  const [sleeve, skin] = [std(cloth, 0.8), std(0xe9b48c, 0.7)];
  mesh(g, limb([[0, -0.2, 0], [0.03, 0.4, 0], [0, 0.86, 0]], [0.19, 0.17, 0.15], { sides: 18 }), sleeve);
  mesh(g, G.torus(0.145, 0.03), std(cuff, 0.8), { pos: [0, 0.88, 0], rot: [Math.PI / 2, 0, 0] });
  mesh(g, limb([[0, 0.88, 0], [0, 1.05, 0]], [0.115, 0.13], { sides: 16, rings: 4 }), skin);
  mesh(g, G.sphere(0.17, 20, 14), skin, { pos: [0, 1.15, 0], scale: [1, 1.05, 0.6] });
  [-0.11, -0.037, 0.037, 0.11].forEach((x, i) => mesh(g, limb([[x, 1.24, 0], [x * 1.4, 1.45 - Math.abs(i - 1.5) * 0.03, 0.02]], [0.045, 0.036], { sides: 10, rings: 5 }), skin));
  mesh(g, limb([[0.13, 1.1, 0], [0.24, 1.22, 0.02], [0.27, 1.32, 0.03]], [0.05, 0.045, 0.035], { sides: 10, rings: 6 }), skin);
  mergeStatic(g);
  g.visible = false;
  return (t) => {
    const s = (t % ARM_EVERY) - (ARM_EVERY - 4.5); // gli ultimi 4,5 secondi di ogni giro
    g.visible = s > 0;
    const out = THREE.MathUtils.smoothstep(s, 0, 0.7) * (1 - THREE.MathUtils.smoothstep(s, 3.7, 4.4));
    g.position.y = y - 1.6 + out * 1.75;
    g.rotation.z = Math.sin(t * 7) * 0.22 * out;
  };
}

/** Il portico: pilastri, arco di lucine, bandiera, sedia da esterno. */
function porch(parent) {
  for (const s of [-1, 1]) {
    const g = place(parent, s * 11.6, DOORSTEP + 0.2);
    mesh(g, G.rbox(1.5, 13, 1.5, 0.04), BRICK, { pos: [0, 6.5, 0] });
    mesh(g, G.rbox(1.75, 0.9, 1.75, 0.04), STONE, { pos: [0, 0.45, 0] });
    mesh(g, G.rbox(14, 13, 0.3, 0.02), BRICK, { pos: [s * 7, 6.5, -0.4] }); // la facciata continua di lato
  }
  mesh(parent, G.rbox(24, 5, 0.7, 0.04), BRICK, { pos: [0, 10.55, DOORSTEP] }); // l'architrave
  mesh(parent, G.rbox(24, 0.06, 0.35, 0.02), STONE, { pos: [0, 0.03, DOORSTEP] });
  const n = 26;
  const at = (i) => [-11 + (22 * i) / n, 8 - 0.42 * Math.abs(Math.sin((i / n) * Math.PI * 4)), DOORSTEP + 0.6];
  mesh(parent, limb(Array.from({ length: n + 1 }, (_, i) => at(i)), Array(n + 1).fill(0.018), { sides: 6, rings: 120 }), IRON, { shadow: false });
  for (let i = 1; i < n; i++) { const [x, y, z] = at(i); mesh(parent, G.sphere(0.085, 14, 10), BULB, { pos: [x, y - 0.12, z], shadow: false }); }
}

const flag = () => canvasTexture(480, 320, (g, w, h) => {
  ['#2f8a4c', '#fbf7ea', '#c9302c'].forEach((c, i) => { g.fillStyle = c; g.fillRect((i * w) / 3, 0, w / 3 + 1, h); });
  g.fillStyle = '#23407a';
  g.textAlign = 'center';
  g.font = heading(54);
  g.fillText('W', w / 2, 130);
  g.fillText('LA RESISTENZA', w / 2, 200, 300);
});

/** Costruisce il bar; ritorna spots, shots (come in hq.js) e update(t). */
export function buildBar(scene, { insegna, menu, scambi }) {
  const room = new THREE.Group();
  mesh(room, new THREE.PlaneGeometry(SIDE * 2, 9), lit(tiles(['#8a4a30', '#9a5638', '#7c4029', '#a7613f'], '#5a2f20', 6, [7, 2.5])), { rot: [-Math.PI / 2, 0, 0], pos: [0, 0, DOORSTEP - 4.5] }).castShadow = false;
  mesh(room, new THREE.PlaneGeometry(54, 22), lit(terrazzo(), 0.45), { rot: [-Math.PI / 2, 0, 0], pos: [0, 0, DOORSTEP + 11] }).castShadow = false;
  mesh(room, new THREE.PlaneGeometry(SIDE * 2, 14), CREAM, { pos: [0, 7, WALL_Z] }).castShadow = false;
  for (const s of [-1, 1]) {
    const depth = DOORSTEP - WALL_Z;
    mesh(room, new THREE.PlaneGeometry(depth, 14), CREAM, { pos: [s * SIDE, 7, WALL_Z + depth / 2], rot: [0, s * -Math.PI / 2, 0] }).castShadow = false;
    mesh(room, G.rbox(0.12, 1.5, depth, 0.02), REDWOOD, { pos: [s * (SIDE - 0.06), 0.75, WALL_Z + depth / 2] });
  }
  mesh(room, G.rbox(SIDE * 2, 1.5, 0.1, 0.02), REDWOOD, { pos: [0, 0.75, WALL_Z + 0.05] });
  mesh(room, G.rbox(SIDE * 2, 0.1, 0.18, 0.03), DARKWOOD, { pos: [0, 1.53, WALL_Z + 0.09] });

  shelves(room);
  counter(room);
  mesh(room, G.rbox(7.6, 0.4, 1.5, 0.03), DARKWOOD, { pos: [COUNTER.x - 0.4, 0.2, -3.75] }); // pedana: si vede chi sta dietro al bancone
  mesh(room, G.rbox(6.5, 1.75, 0.2, 0.05), DARKWOOD, { pos: [COUNTER.x, 6.85, WALL_Z + 0.12] });
  plate(room, sign(insegna), 6.2, 1.55, [COUNTER.x, 6.85, WALL_Z + 0.24]);

  framed(room, chalkboard(menu), MENU.w, MENU.h, [MENU.x, MENU.y, WALL_Z + 0.1], -0.015, OAK);
  framed(room, reflection(), MIRROR.w, MIRROR.h, [MIRROR.x, MIRROR.y, WALL_Z + 0.16], 0.045, DARKWOOD);
  [0, 1, 2, 3].forEach((n) => framed(room, painting(n), 1.05, 1.05, [6 + n * 1.38, 3.75 + noise(n) * 0.18, WALL_Z + 0.08], (noise(n + 4) - 0.5) * 0.09, std(0xa3242c, 0.5)));
  sheet(room, flag(), 2.4, 1.6, [-10.75, 5.3, WALL_Z + 0.05], [0, 0, 0.03]);
  // orologio
  mesh(room, G.cyl(0.55, 0.55, 0.1, 40), DARKWOOD, { pos: [-10.7, 7.4, WALL_Z + 0.08], rot: [Math.PI / 2, 0, 0] });
  mesh(room, G.cyl(0.47, 0.47, 0.02, 40), std(0xfbf6e6, 0.8), { pos: [-10.7, 7.4, WALL_Z + 0.14], rot: [Math.PI / 2, 0, 0], shadow: false });
  mesh(room, G.rbox(0.05, 0.34, 0.02, 0.01), IRON, { pos: [-10.7, 7.55, WALL_Z + 0.17], shadow: false });
  mesh(room, G.rbox(0.05, 0.26, 0.02, 0.01), IRON, { pos: [-10.6, 7.36, WALL_Z + 0.17], rot: [0, 0, 1], shadow: false });

  for (const x of [-2.6, 3.2]) lamp(room, x, 6.1, -1.4, 5);
  for (const x of [-0.6, 0.9]) stool(room, x, -0.95);

  // il tavolo di riguardo: tovaglia bordeaux, bordo d'oro, targhetta
  table(room, VIP, BRASS);
  mesh(room, G.cyl(0.88, 0.9, 0.05, 48), std(0x8e1b2e, 0.9), { pos: [VIP.x, 1.02, VIP.z] });
  mesh(room, G.cyl(0.05, 0.12, 0.3, 20), std(0xd9e4e2, 0.1, 0.1), { pos: [VIP.x + 0.35, 1.2, VIP.z + 0.1] });
  mesh(room, G.rbox(0.62, 0.22, 0.05, 0.02), BRASS, { pos: [VIP.x - 0.2, 1.17, VIP.z + 0.5], rot: [-0.2, 0, 0] });
  plate(room, canvasTexture(280, 90, (g, w, h) => { g.fillStyle = '#1d1a18'; g.fillRect(0, 0, w, h); g.fillStyle = '#f2c14e'; g.font = heading(56); g.textAlign = 'center'; g.fillText('RISERVATO', w / 2, 64, w - 20); }), 0.56, 0.18, [VIP.x - 0.2, 1.175, VIP.z + 0.53], [-0.2, 0, 0]);

  // il tavolino delle trattative: registro e due bicchierini di grappa con la bottiglia
  table(room, TABLE, OAK);
  if (scambi?.length) {
    mesh(room, G.rbox(0.82, 0.09, 0.6, 0.02), std(0x2f6b3f, 0.7), { pos: [TABLE.x - 0.15, 1.08, TABLE.z + 0.35], rot: [0.12, 0.12, 0] });
    plate(room, canvasTexture(360, 260, (g, w, h) => { g.fillStyle = '#2f6b3f'; g.fillRect(0, 0, w, h); g.fillStyle = '#f2c14e'; g.font = heading(64); g.textAlign = 'center'; g.fillText('SCAMBI', w / 2, h / 2 + 22); g.strokeStyle = '#f2c14e'; g.lineWidth = 6; g.strokeRect(18, 18, w - 36, h - 36); }), 0.78, 0.56, [TABLE.x - 0.15, 1.13, TABLE.z + 0.35], [-Math.PI / 2 + 0.12, 0, 0.12]);
  }
  bottle(room, TABLE.x + 0.55, 1.02, TABLE.z - 0.1, 2);
  for (const [dx, dz] of [[0.42, 0.32], [0.66, 0.24]]) mesh(room, G.cyl(0.055, 0.04, 0.13, 16), std(0xf0e6c0, 0.1), { pos: [TABLE.x + dx, 1.09, TABLE.z + dz] });

  porch(room);
  manhole(room);
  mergeStatic(room, { deep: true });
  scene.add(room);
  const arm = lostArm(scene, HOLE);

  for (const [x, z, power] of [[0.3, -1.2, 46], [8, 0.8, 26], [-7, 0.6, 26]]) {
    const glow = new THREE.PointLight(0xffc878, power, 13, 1.7);
    glow.position.set(x, 5.2, z);
    scene.add(glow);
  }

  const v = (...p) => new THREE.Vector3(...p);
  return {
    spots: [
      ['menu', v(MENU.x, MENU.y, WALL_Z + 0.1), MENU.w / 2, MENU.h / 2],
      ['tab', v(TILL.x - 0.3, 1.6, TILL.z), 0.75, 0.45],
      ['trades', v(TABLE.x - 0.1, 1.1, TABLE.z + 0.6), 0.75, 0.32],
      ['hole', v(HOLE.x + 0.3, 0.1, HOLE.z), 1.2, 0.55],
    ],
    shots: {
      menu: { pos: v(MENU.x + 0.6, MENU.y + 0.2, 2), look: v(MENU.x, MENU.y, WALL_Z), half: 1.9 },
      tab: { pos: v(TILL.x - 1.3, 3.7, 0.9), look: v(TILL.x - 0.3, 1.5, TILL.z), half: 1.2 },
      trades: { pos: v(TABLE.x - 0.3, 3, 4.4), look: v(TABLE.x, 1.1, TABLE.z), half: 1.2 },
      hole: { pos: v(HOLE.x, 1.9, HOLE.z + 0.5), look: v(HOLE.x, 0, HOLE.z), half: 0.3 },
    },
    update: arm,
  };
}
