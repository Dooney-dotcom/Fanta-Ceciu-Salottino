import * as THREE from 'three';
import { std, flat, soft, mesh, G, canvasTexture, mergeStatic } from './toon.js';
import { label, plate } from './garden.js';
import { limb } from './sculpt.js';
import { heading } from './studio.js';
import { at, noise, seasonScreen } from './village.js';

// La baia: la terrazza di un albergo sul mare. Da sinistra: albergo col balconcino e la reception, il salotto all'aperto,
// il set del mister, la panchina, il banco del bar coi manifesti sopra. Dietro il golfo, l'isola, i due monti e il faro.
const WALL_Z = -5;
const HOTEL = { x: -9.6, w: 9, h: 8.4 };
export const BALCONY = { x: -9.6, y: 3.95, z: -3.95 }; // dove sta chi si affaccia
const DESK = { x: -10.4, z: -2.5, w: 3 };
const TV = { x: -6.35, y: 2.1, w: 2.1, h: 1.44 };
const LAPTOP = { x: -6.1, z: 0.5 };
const SLATE = { x: -1.05, y: 1.45, z: -2.7, w: 1.5, h: 1.15 };
const BAR = { x: 11, w: 7.4, h: 8 };
const COUNTER = { x: 10.6, z: -2.9, w: 4.8 };
const POSTER = { x: 11, y: 6.1, w: 3.6, h: 2.5 };
const LIGHTHOUSE = { x: 17, z: -62 };
const SEA_Y = -1.6;

const [RED, BLUE] = [std(0xc3202f, 0.75), std(0x1f3f8f, 0.75)];
const WHITE = std(0xfaf7f0, 0.75);
const CREAM = std(0xf1e6d2, 0.95);
const TRIM = std(0xd9cbb0, 0.9);
const ROOF = std(0x55677a, 0.6);
const IRON = std(0x2b3038, 0.5, 0.4);
const WOOD = std(0x9a6a42, 0.75);
const GOLD = std(0xd9ab45, 0.3, 0.7);

const v = (...p) => new THREE.Vector3(...p);

/** Cielo dell'Atlantico: nuvoloni, e uno squarcio di sole sul mare. */
const sky = () => canvasTexture(2048, 1024, (g, w, h) => {
  const air = g.createLinearGradient(0, 0, 0, h);
  [[0, '#5f93b5'], [0.55, '#9cc4d0'], [0.85, '#e3ead9'], [1, '#f7edcf']].forEach(([k, c]) => air.addColorStop(k, c));
  g.fillStyle = air;
  g.fillRect(0, 0, w, h);
  for (let i = 0; i < 15; i++) {
    const [x, y, s] = [noise(i) * w, h * (0.42 + noise(i + 30) * 0.4), 0.5 + noise(i + 60) * 0.7];
    for (const [color, dy] of [['#a9bfc8', 12], ['#f4f3ea', 0]]) {
      g.fillStyle = color;
      for (let k = 0; k < 6; k++) { g.beginPath(); g.ellipse(x + (k - 2.5) * 46 * s, y + dy * s - noise(i * 7 + k) * 26 * s, 52 * s, (26 + noise(i + k) * 18) * s, 0, 0, 7); g.fill(); }
    }
  }
});

/** Il mare: increspature chiare, che scorrono. */
const waves = () => canvasTexture(512, 512, (g, w) => {
  g.fillStyle = '#3f8f9f';
  g.fillRect(0, 0, w, w);
  g.lineCap = 'round';
  for (let i = 0; i < 90; i++) {
    g.strokeStyle = ['#5aa9b3', '#357f92', '#8fcbcd'][i % 3];
    g.lineWidth = 3 + noise(i) * 4;
    const [x, y, l] = [noise(i + 9) * (w - 90) + 10, noise(i + 50) * (w - 20) + 10, 26 + noise(i + 80) * 50];
    g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + l / 2, y - 7, x + l, y); g.stroke();
  }
}, { repeat: [16, 11] });

/** Piastrelle della terrazza, a fiori geometrici come sui marciapiedi della città. */
const tiles = () => canvasTexture(512, 512, (g, w) => {
  g.fillStyle = '#dcd3c0';
  g.fillRect(0, 0, w, w);
  const s = w / 4;
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
    g.fillStyle = (i + j) % 2 ? '#e9e1d0' : '#d2c8b3';
    g.fillRect(i * s + 2, j * s + 2, s - 4, s - 4);
    g.fillStyle = (i + j) % 2 ? '#c9d6d6' : '#e2d9c6';
    for (let k = 0; k < 4; k++) { g.beginPath(); g.ellipse((i + 0.5) * s + Math.cos(k * 1.571) * 24, (j + 0.5) * s + Math.sin(k * 1.571) * 24, 20, 10, k * 1.571, 0, 7); g.fill(); }
  }
}, { repeat: [14, 8] });

/** Il golfo: due monti alle estremità, l'isola in mezzo, la spiaggia, la città bianca, il faro. */
function bay(parent) {
  const greens = [std(0x5d8a5a, 1), std(0x4c7a55, 1), std(0x719a62, 1)];
  const rock = std(0x8b8578, 1);
  const mount = (x, z, r, h, i) => {
    mesh(parent, G.sphere(1, 40, 24), greens[i % 3], { pos: [x, SEA_Y, z], scale: [r, h, r * 0.6], shadow: false });
    mesh(parent, G.sphere(1, 32, 16), greens[(i + 1) % 3], { pos: [x + r * 0.45, SEA_Y, z + 2], scale: [r * 0.7, h * 0.62, r * 0.5], shadow: false });
    mesh(parent, G.cyl(r * 1.02, r * 1.08, 1.4, 40), rock, { pos: [x, SEA_Y + 0.2, z], scale: [1, 1, 0.62], shadow: false });
  };
  mount(-31, -84, 20, 17, 0); // a sinistra, con la torre in cima
  mesh(parent, G.rbox(3, 5, 3, 0.1), CREAM, { pos: [-31, 16.6, -84], shadow: false });
  mesh(parent, new THREE.ConeGeometry(2.6, 2.4, 4), ROOF, { pos: [-31, 20.2, -84], rot: [0, Math.PI / 4, 0], shadow: false });
  mount(-3, -72, 8, 6.2, 1); // l'isola
  mount(41, -88, 17, 15, 2);
  // il faro sul suo scoglio
  const f = at(parent, LIGHTHOUSE.x, SEA_Y, LIGHTHOUSE.z);
  mesh(f, G.sphere(1, 28, 16), rock, { scale: [6.5, 3.4, 4], shadow: false });
  mesh(f, G.sphere(1, 28, 16), greens[1], { pos: [-1.4, 0.7, 0], scale: [4.2, 3, 3], shadow: false });
  for (let i = 0; i < 5; i++) mesh(f, G.cyl(1.32 - i * 0.12, 1.44 - i * 0.12, 2, 28), i % 2 ? RED : WHITE, { pos: [0, 4 + i * 2, 0], shadow: false });
  mesh(f, G.cyl(1.35, 1.35, 0.3, 28), IRON, { pos: [0, 13.1, 0], shadow: false });
  mesh(f, G.cyl(0.62, 0.62, 1.4, 20), flat(0xfff2b0), { pos: [0, 13.9, 0], shadow: false });
  mesh(f, new THREE.ConeGeometry(1.05, 1.1, 24), RED, { pos: [0, 15.1, 0], shadow: false });
  // la spiaggia e i palazzi sul lungomare, a sinistra
  mesh(parent, G.cyl(15, 15, 0.3, 60), std(0xefd9a6, 1), { pos: [-22, SEA_Y + 0.05, -45], scale: [1, 1, 0.42], shadow: false });
  for (let i = 0; i < 9; i++) {
    const h = 3.4 + noise(i) * 1.8;
    const [x, z] = [-33 + i * 2.7, -51 + Math.abs(i - 4) * 0.2];
    mesh(parent, G.rbox(2.5, h, 2, 0.05), [CREAM, WHITE, std(0xead2b4, 0.95)][i % 3], { pos: [x, h / 2 - 1, z], shadow: false });
    mesh(parent, new THREE.ConeGeometry(1.75, 1.1, 4), ROOF, { pos: [x, h - 0.5, z], rot: [0, Math.PI / 4, 0], shadow: false });
    for (let r = 0; r < 3; r++) for (const s of [-0.6, 0, 0.6]) mesh(parent, G.rbox(0.32, 0.6, 0.05, 0.01), ROOF, { pos: [x + s, 0.2 + r, z + 1.02], shadow: false });
  }
}

/** La ringhiera della Concha: bianca, a volute, col rosone nel mezzo. */
function railing(parent, x0, x1, z) {
  const n = Math.round((x1 - x0) / 1.55);
  const w = (x1 - x0) / n;
  for (let i = 0; i <= n; i++) {
    mesh(parent, G.rbox(0.13, 1.16, 0.13, 0.03), WHITE, { pos: [x0 + i * w, 0.58, z] });
    mesh(parent, G.sphere(0.1, 14, 10), WHITE, { pos: [x0 + i * w, 1.2, z] });
    if (i === n) continue;
    const cx = x0 + (i + 0.5) * w;
    mesh(parent, G.torus(0.27, 0.035), WHITE, { pos: [cx, 0.6, z] });
    mesh(parent, G.torus(0.12, 0.03), WHITE, { pos: [cx, 0.6, z] });
    for (const s of [-1, 1]) for (const t of [-1, 1]) mesh(parent, limb([[cx + s * 0.2, 0.6 + t * 0.2, z], [cx + s * 0.42, 0.6 + t * 0.34, z], [cx + s * 0.64, 0.6 + t * 0.12, z]], [0.028, 0.028, 0.02], { sides: 6, rings: 8 }), WHITE);
  }
  for (const y of [0.12, 1.06]) mesh(parent, G.rbox(x1 - x0, 0.08, 0.1, 0.02), WHITE, { pos: [(x0 + x1) / 2, y, z] });
}

function window_(parent, x, y, z, k = 1) {
  mesh(parent, G.rbox(1.2 * k, 1.8 * k, 0.12, 0.03), WHITE, { pos: [x, y, z] });
  mesh(parent, G.rbox(0.94 * k, 1.5 * k, 0.14, 0.02), std(0x6f9fb2, 0.2, 0.2), { pos: [x, y, z + 0.01], shadow: false });
  mesh(parent, G.rbox(0.05, 1.5 * k, 0.17, 0.01), WHITE, { pos: [x, y, z + 0.01] });
  mesh(parent, G.rbox(1.4 * k, 0.1, 0.3, 0.02), TRIM, { pos: [x, y - 0.95 * k, z + 0.1] });
}

function hotel(parent, { insegna, motto, striscione, tv, risultati }) {
  const { x, w, h } = HOTEL;
  const z = WALL_Z;
  mesh(parent, G.rbox(w, h, 4, 0.05), CREAM, { pos: [x, h / 2, z - 2] });
  mesh(parent, G.rbox(w + 0.4, 0.3, 4.4, 0.05), TRIM, { pos: [x, h, z - 2] });
  mesh(parent, G.rbox(w + 0.1, 0.14, 4.1, 0.03), TRIM, { pos: [x, 3.55, z - 2] });
  mesh(parent, new THREE.CylinderGeometry(2.9, 3.35, 1.7, 4).rotateY(Math.PI / 4), ROOF, { pos: [x, h + 0.95, z - 2], scale: [1.85, 1, 0.85] }); // mansarda
  mesh(parent, G.rbox(5.2, 0.86, 0.14, 0.04), BLUE, { pos: [x, h - 0.75, z + 0.06] });
  plate(parent, label(1100, 170, insegna, { bg: '#1f3f8f', fg: '#fff6de', size: 128 }), 5, 0.74, [x, h - 0.75, z + 0.14]);
  for (const s of [-1, 1]) window_(parent, x + s * 3.1, 5.6, z + 0.02, 0.95);
  // porta girevole
  mesh(parent, G.rbox(2.3, 2.95, 0.16, 0.05), WHITE, { pos: [x, 1.47, z + 0.02] });
  mesh(parent, G.rbox(1.9, 2.65, 0.18, 0.02), flat(0xffe3a8), { pos: [x, 1.35, z + 0.03], shadow: false });
  for (const s of [-0.95, 0, 0.95]) mesh(parent, G.rbox(0.07, 2.65, 0.22, 0.01), GOLD, { pos: [x + s, 1.35, z + 0.05] });
  // balconcino
  const floor = BALCONY.y - 0.1;
  mesh(parent, G.rbox(3.6, 0.2, 1.9, 0.05), TRIM, { pos: [x, floor, z + 0.9] });
  for (let i = 0; i <= 12; i++) mesh(parent, limb([[x - 1.65 + i * 0.275, floor + 0.1, z + 1.7], [x - 1.65 + i * 0.275, floor + 0.35, z + 1.82], [x - 1.65 + i * 0.275, floor + 0.8, z + 1.7]], [0.025, 0.025, 0.025], { sides: 6, rings: 8 }), IRON);
  for (const s of [-1, 1]) for (let i = 0; i < 6; i++) mesh(parent, G.cyl(0.022, 0.022, 0.72, 6), IRON, { pos: [x + s * 1.68, floor + 0.45, z + 0.15 + i * 0.3] });
  mesh(parent, G.rbox(3.42, 0.07, 0.07, 0.02), IRON, { pos: [x, floor + 0.83, z + 1.7] });
  for (const s of [-1, 1]) mesh(parent, G.rbox(0.07, 0.07, 1.65, 0.02), IRON, { pos: [x + s * 1.68, floor + 0.83, z + 0.9] });
  mesh(parent, G.rbox(1.7, 2.6, 0.14, 0.04), WHITE, { pos: [x, floor + 1.4, z] });
  mesh(parent, G.rbox(1.4, 2.4, 0.16, 0.02), flat(0xffe3a8), { pos: [x, floor + 1.3, z + 0.01], shadow: false });
  plate(parent, canvasTexture(1000, 190, (g, cw, ch) => { // lo striscione
    ['#c3202f', '#1f3f8f'].forEach((c, i) => { g.fillStyle = c; g.fillRect(0, (i * ch) / 2, cw, ch / 2); });
    g.fillStyle = '#fff';
    g.textAlign = 'center';
    g.font = heading(112);
    g.strokeStyle = '#14283a';
    g.lineWidth = 12;
    g.lineJoin = 'round';
    g.strokeText(striscione, cw / 2, 134, cw - 50);
    g.fillText(striscione, cw / 2, 134, cw - 50);
  }), 3.5, 0.66, [x, floor - 0.1, z + 1.9]);
  plate(parent, label(800, 90, motto, { bg: '#f1e6d2', fg: '#4d6474', size: 50 }), 3.2, 0.36, [x, h - 1.42, z + 0.03]);
  // il televisore della hall
  mesh(parent, G.rbox(TV.w + 0.3, TV.h + 0.3, 0.16, 0.05), IRON, { pos: [TV.x, TV.y, z + 0.06] });
  plate(parent, seasonScreen(tv, risultati, ['#132a5c', '#c3202f', '#ffffff']), TV.w, TV.h, [TV.x, TV.y, z + 0.16]);
}

/** Il banco della reception, col campanello, le chiavi, il conto del minibar e la valigia che non è mai partita. */
function reception(parent) {
  const g = at(parent, DESK.x, 0, DESK.z, 0.1);
  mesh(g, G.rbox(DESK.w, 1.05, 0.8, 0.05), WOOD, { pos: [0, 0.52, 0] });
  mesh(g, G.rbox(DESK.w + 0.16, 0.08, 0.95, 0.03), WHITE, { pos: [0, 1.08, 0] });
  for (let i = 0; i < 5; i++) mesh(g, G.rbox(0.46, 0.72, 0.04, 0.02), std(0x7d5230, 0.8), { pos: [(i - 2) * 0.56, 0.54, 0.4] });
  mesh(g, new THREE.SphereGeometry(0.15, 24, 12, 0, 7, 0, 1.57), GOLD, { pos: [-0.2, 1.15, 0.15] });
  mesh(g, G.sphere(0.035), GOLD, { pos: [-0.2, 1.32, 0.15] });
  mesh(g, G.cyl(0.18, 0.18, 0.03, 24), IRON, { pos: [-0.2, 1.13, 0.15] });
  for (let i = 0; i < 3; i++) mesh(g, G.cyl(0.05, 0.05, 0.24 - i * 0.03, 12), [std(0x2f7a5a, 0.2), RED, GOLD][i], { pos: [0.9 + i * 0.16, 1.24, 0] }); // le bottigliette del minibar
  const bill = canvasTexture(180, 620, (c, w, h) => {
    c.fillStyle = '#fffdf6';
    c.fillRect(0, 0, w, h);
    c.fillStyle = '#14283a';
    c.font = heading(34);
    c.fillText('MINIBAR', 24, 50);
    for (let i = 0; i < 17; i++) { c.fillRect(20, 80 + i * 29, 60 + noise(i) * 40, 7); c.fillRect(132, 80 + i * 29, 28, 7); }
    c.fillStyle = '#c3202f';
    c.fillRect(20, h - 34, w - 40, 14);
  });
  plate(g, bill, 0.32, 1.1, [0.55, 0.57, 0.44]);
  const s = at(parent, -8, 0, -2.4, -0.3);
  const leather = std(0x8c1f3d, 0.5);
  mesh(s, G.rbox(1.05, 0.78, 0.36, 0.08), leather, { pos: [0, 0.45, 0] });
  for (const x of [-0.3, 0.3]) mesh(s, G.rbox(0.1, 0.8, 0.38, 0.02), GOLD, { pos: [x, 0.45, 0] });
  mesh(s, G.torus(0.14, 0.03, Math.PI), leather, { pos: [0, 0.84, 0] });
}

/** Il salotto all'aperto: divanetto, tavolino con gli aperitivi, ombrellone. */
function parlour(parent) {
  const g = at(parent, -3.4, 0, -2.5, 0.12);
  const velvet = std(0x8c1f3d, 0.85);
  mesh(g, G.rbox(2.5, 0.36, 0.95, 0.14), velvet, { pos: [0, 0.52, 0] });
  mesh(g, limb([[-1.2, 0.95, -0.42], [-0.6, 1.35, -0.44], [0.2, 1.12, -0.44], [1.2, 0.86, -0.42]], [0.16, 0.24, 0.2, 0.13], { sides: 16 }), velvet);
  mesh(g, limb([[-1.2, 0.9, -0.4], [-1.28, 0.92, 0], [-1.2, 0.78, 0.38]], [0.17, 0.18, 0.15], { sides: 14 }), velvet);
  mesh(g, G.rbox(2.55, 0.08, 1, 0.03), GOLD, { pos: [0, 0.32, 0] });
  for (const a of [-1.1, 1.1]) for (const b of [-0.38, 0.38]) mesh(g, G.cyl(0.05, 0.03, 0.3, 10), GOLD, { pos: [a, 0.15, b] });
  mesh(g, G.sphere(0.24, 18, 12), GOLD, { pos: [-0.85, 0.86, -0.1], scale: [1.2, 0.9, 0.55], rot: [-0.3, 0, 0.3] });
  const t = at(parent, -4.55, 0, -0.75);
  mesh(t, G.cyl(0.5, 0.5, 0.05, 36), WHITE, { pos: [0, 0.82, 0] });
  mesh(t, G.cyl(0.04, 0.04, 0.8, 10), IRON, { pos: [0, 0.4, 0] });
  mesh(t, G.cyl(0.26, 0.3, 0.04, 24), IRON, { pos: [0, 0.03, 0] });
  for (const [x, z] of [[-0.2, 0.12], [0.18, 0.2]]) {
    mesh(t, G.cyl(0.1, 0.03, 0.16, 20), std(0xf08a3c, 0.2), { pos: [x, 1.03, z] });
    mesh(t, G.cyl(0.012, 0.012, 0.1, 8), WHITE, { pos: [x, 0.9, z] });
    mesh(t, G.sphere(0.035), std(0x6f8f3a, 0.5), { pos: [x + 0.05, 1.12, z] });
  }
  mesh(t, G.cyl(0.17, 0.12, 0.06, 20), GOLD, { pos: [0.02, 0.88, -0.14] });
}

/** Il set: ciak sul cavalletto, sedia da regista, macchina da presa puntata sul faro. */
function set(parent, { titolo, regia, scena, ripresa }) {
  const s = at(parent, SLATE.x, 0, SLATE.z, 0.12);
  for (const a of [-0.5, 0.5]) mesh(s, limb([[a, 0, 0.18], [a * 0.35, 2.1, -0.1]], [0.035, 0.03], { sides: 8, rings: 2 }), WOOD);
  mesh(s, limb([[0, 0, -0.6], [0, 2, -0.12]], [0.035, 0.03], { sides: 8, rings: 2 }), WOOD);
  mesh(s, G.rbox(SLATE.w, SLATE.h, 0.06, 0.02), IRON, { pos: [0, SLATE.y, 0.12] });
  plate(s, canvasTexture(780, 600, (g, w, h) => {
    g.fillStyle = '#1d2a36';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#fff';
    g.font = heading(74);
    g.fillText(titolo, 34, 100, w - 68);
    g.fillRect(34, 134, w - 68, 5);
    g.font = heading(46);
    g.fillText('REGIA', 34, 206);
    g.fillText('SCENA', 34, 330);
    g.fillText('CIAK', 420, 330);
    g.fillStyle = '#ffd98a';
    g.font = heading(72);
    g.fillText(regia, 190, 212, w - 224);
    g.font = heading(200);
    g.fillText(scena, 34, 520, 340);
    g.fillText(ripresa, 420, 520, 330);
  }), SLATE.w - 0.06, SLATE.h - 0.06, [0, SLATE.y, 0.155]);
  const bar = at(s, -SLATE.w / 2, SLATE.y + SLATE.h / 2 + 0.05, 0.12);
  bar.rotation.z = 0.24;
  for (let i = 0; i < 8; i++) mesh(bar, G.rbox(SLATE.w / 8, 0.17, 0.07, 0.005), i % 2 ? WHITE : IRON, { pos: [(i + 0.5) * (SLATE.w / 8), 0.06, 0] });

  const c = at(parent, 0.8, 0, -2.75, 0.1);
  for (const x of [-0.42, 0.42]) {
    for (const d of [-1, 1]) mesh(c, limb([[x, 0, d * 0.32], [x, 0.85, -d * 0.32]], [0.035, 0.035], { sides: 8, rings: 2 }), WOOD);
    mesh(c, G.rbox(0.09, 0.06, 0.8, 0.02), WOOD, { pos: [x, 1.16, 0] });
    mesh(c, G.cyl(0.03, 0.03, 0.95, 8), WOOD, { pos: [x, 1.3, -0.34] });
  }
  mesh(c, G.rbox(0.86, 0.05, 0.62, 0.02), BLUE, { pos: [0, 0.83, 0] });
  mesh(c, G.rbox(0.86, 0.42, 0.04, 0.01), BLUE, { pos: [0, 1.56, -0.34] });

  const k = at(parent, 2.15, 0, -3.2, -0.25);
  for (let i = 0; i < 3; i++) mesh(k, limb([[Math.sin(i * 2.1) * 0.62, 0, Math.cos(i * 2.1) * 0.62], [0, 1.5, 0]], [0.035, 0.045], { sides: 8, rings: 2 }), IRON);
  mesh(k, G.rbox(0.42, 0.46, 0.8, 0.05), IRON, { pos: [0, 1.75, 0] });
  mesh(k, G.cyl(0.17, 0.13, 0.35, 24), IRON, { pos: [0, 1.75, -0.55], rot: [Math.PI / 2, 0, 0] });
  for (const z of [-0.22, 0.24]) mesh(k, G.cyl(0.25, 0.25, 0.12, 28), std(0x454c56, 0.5), { pos: [0, 2.18, z], rot: [0, 0, Math.PI / 2] });
  mesh(k, G.sphere(0.04), flat(0xff3a2a), { pos: [0.12, 1.88, 0.41], shadow: false });
}

/** Il tavolino col computer, e il cartello del Wi-Fi. */
function laptop(parent) {
  const g = at(parent, LAPTOP.x, 0, LAPTOP.z, 0.2);
  mesh(g, G.cyl(0.62, 0.62, 0.06, 36), WHITE, { pos: [0, 0.9, 0] });
  mesh(g, G.cyl(0.05, 0.05, 0.88, 10), IRON, { pos: [0, 0.45, 0] });
  mesh(g, G.cyl(0.32, 0.36, 0.05, 24), IRON, { pos: [0, 0.03, 0] });
  mesh(g, G.rbox(0.72, 0.03, 0.48, 0.01), std(0xb9c0c6, 0.4, 0.5), { pos: [0, 0.95, 0.12] });
  mesh(g, G.rbox(0.72, 0.5, 0.03, 0.01), std(0xb9c0c6, 0.4, 0.5), { pos: [0, 1.2, -0.16], rot: [-0.2, 0, 0] });
  plate(g, canvasTexture(420, 290, (c, w, h) => {
    c.fillStyle = '#e6f0f1';
    c.fillRect(0, 0, w, h);
    c.fillStyle = '#1f3f8f';
    c.fillRect(0, 0, w, 52);
    c.fillStyle = '#14283a';
    c.font = heading(44);
    c.textAlign = 'center';
    c.fillText('HAMAIKAKOA?', w / 2, 130);
    [['#ffffff', 60], ['#c3202f', 220]].forEach(([color, x]) => { c.fillStyle = color; c.beginPath(); c.roundRect(x, 176, 140, 66, 14); c.fill(); });
  }), 0.66, 0.44, [0, 1.2, -0.138], [-0.2, 0, 0]);
  const p = at(parent, LAPTOP.x + 1.05, 0, LAPTOP.z - 0.35, -0.1);
  mesh(p, G.cyl(0.035, 0.035, 1.5, 10), IRON, { pos: [0, 0.75, 0] });
  mesh(p, G.cyl(0.24, 0.28, 0.05, 24), IRON, { pos: [0, 0.03, 0] });
  mesh(p, G.rbox(0.78, 0.62, 0.05, 0.03), BLUE, { pos: [0, 1.6, 0] });
  plate(p, canvasTexture(390, 310, (c, w) => {
    c.fillStyle = '#1f3f8f';
    c.fillRect(0, 0, w, 310);
    c.strokeStyle = c.fillStyle = '#fff';
    c.lineWidth = 20;
    c.lineCap = 'round';
    for (const r of [50, 90, 130]) { c.beginPath(); c.arc(w / 2, 184, r, -2.35, -0.79); c.stroke(); }
    c.beginPath(); c.arc(w / 2, 178, 14, 0, 7); c.fill();
    c.font = heading(60);
    c.textAlign = 'center';
    c.fillText('EUSKARAZ', w / 2, 272, w - 50);
  }), 0.72, 0.57, [0, 1.6, 0.032]);
}

/** Un pintxo: pane, qualcosa sopra, lo stecchino. */
const TOPPINGS = [std(0xc3202f, 0.4), std(0xf0a03a, 0.4), std(0x6f8f3a, 0.5), std(0xf3b8a0, 0.4)];
function pintxo(parent, x, y, z, i) {
  mesh(parent, G.cyl(0.13, 0.13, 0.06, 18), std(0xdfa85a, 0.8), { pos: [x, y + 0.03, z], scale: [1.25, 1, 0.85] });
  mesh(parent, G.sphere(0.1, 16, 10), TOPPINGS[i % 4], { pos: [x, y + 0.1, z], scale: [1.2, 0.6, 0.85] });
  mesh(parent, G.sphere(0.045, 12, 8), TOPPINGS[(i + 2) % 4], { pos: [x, y + 0.19, z] });
  mesh(parent, G.cyl(0.007, 0.007, 0.26, 6), WOOD, { pos: [x, y + 0.22, z] });
}

function tapas(parent, name, { nome, slogan }) {
  const { x, w, h } = BAR;
  const z = WALL_Z;
  mesh(parent, G.rbox(w, h, 4, 0.05), std(0xe7d3b8, 0.95), { pos: [x, h / 2, z - 2] });
  mesh(parent, G.rbox(w + 0.4, 0.3, 4.4, 0.05), TRIM, { pos: [x, h, z - 2] });
  mesh(parent, G.rbox(5.4, 2.6, 0.12, 0.04), std(0x2f5a46, 0.7), { pos: [x, 1.5, z] });
  mesh(parent, G.rbox(5, 2.2, 0.14, 0.02), flat(0xffdc9a), { pos: [x, 1.55, z + 0.01], shadow: false });
  for (let r = 0; r < 2; r++) { // le bottiglie dentro
    mesh(parent, G.rbox(4.9, 0.05, 0.2, 0.01), WOOD, { pos: [x, 1.55 + r * 0.55, z + 0.12] });
    for (let i = 0; i < 14; i++) mesh(parent, G.cyl(0.05, 0.065, 0.32, 10), [std(0x2f7a5a, 0.2), std(0x8c1f3d, 0.2), std(0xd9ab45, 0.2)][(i + r) % 3], { pos: [x - 2.2 + i * 0.34, 1.74 + r * 0.55, z + 0.14] });
  }
  mesh(parent, G.rbox(5.4, 0.8, 0.14, 0.04), std(0x2f5a46, 0.7), { pos: [x, 4.25, z + 0.06] });
  plate(parent, label(1000, 160, name.toUpperCase(), { bg: '#2f5a46', fg: '#ffe7b0', size: 130 }), 4.4, 0.7, [x, 4.25, z + 0.14]);
  for (let i = 0; i < 12; i++) { // tenda rossoblù
    const px = x + (i - 5.5) * 0.46;
    mesh(parent, G.rbox(0.46, 0.05, 1.5, 0.01), i % 2 ? RED : BLUE, { pos: [px, 3.45, z + 0.72], rot: [0.4, 0, 0] });
    mesh(parent, G.cyl(0.23, 0.23, 0.05, 20), i % 2 ? RED : BLUE, { pos: [px, 3.1, z + 1.42], rot: [Math.PI / 2, 0, 0] });
  }
  const c = at(parent, COUNTER.x, 0, COUNTER.z);
  mesh(c, G.rbox(COUNTER.w, 0.95, 0.95, 0.04), std(0x2f5a46, 0.7), { pos: [0, 0.48, 0] });
  for (let i = 0; i < 9; i++) mesh(c, G.rbox(0.42, 0.62, 0.04, 0.02), i % 2 ? WHITE : std(0x9cc4d0, 0.5), { pos: [(i - 4) * 0.5, 0.5, 0.48] });
  mesh(c, G.rbox(COUNTER.w + 0.16, 0.08, 1.12, 0.03), WHITE, { pos: [0, 0.99, 0] });
  for (let i = 0; i < 4; i++) {
    const px = (i - 1.5) * 1.12;
    mesh(c, G.cyl(0.5, 0.42, 0.05, 32), i % 2 ? GOLD : BLUE, { pos: [px, 1.06, 0.08], scale: [1, 1, 0.8] });
    for (let k = 0; k < 6; k++) pintxo(c, px + ((k % 3) - 1) * 0.29, 1.08, 0.22 - Math.floor(k / 3) * 0.28, i + k);
  }
  // il manifesto elettorale: il candidato in accappatoio
  mesh(parent, G.rbox(POSTER.w + 0.16, POSTER.h + 0.16, 0.1, 0.03), WHITE, { pos: [POSTER.x, POSTER.y, z + 0.06] });
  plate(parent, canvasTexture(1080, 750, (g, cw, ch) => {
    const oval = (px, py, rx, ry, color) => { g.fillStyle = color; g.beginPath(); g.ellipse(px, py, rx, ry, 0, 0, 7); g.fill(); };
    g.fillStyle = '#c3202f';
    g.fillRect(0, 0, cw / 2, ch);
    g.fillStyle = '#1f3f8f';
    g.fillRect(cw / 2, 0, cw / 2, ch);
    const px = 820;
    g.fillStyle = 'rgba(255,255,255,.14)';
    for (let i = 0; i < 14; i++) { g.beginPath(); g.moveTo(px, 300); g.arc(px, 300, 900, i * 0.449, i * 0.449 + 0.2); g.fill(); }
    oval(px, 800, 250, 330, '#f6f4ee'); // spugna
    g.fillStyle = '#f4c9a4';
    g.beginPath(); g.moveTo(px - 66, 470); g.lineTo(px + 66, 470); g.lineTo(px, 640); g.fill();
    g.strokeStyle = '#c3202f';
    g.lineWidth = 34;
    g.beginPath(); g.moveTo(px - 84, 470); g.lineTo(px, 650); g.lineTo(px + 84, 470); g.stroke();
    oval(px, 300, 150, 172, '#322822');
    oval(px, 330, 134, 156, '#f4c9a4');
    oval(px, 190, 140, 62, '#322822');
    for (const s of [-1, 1]) {
      oval(px + s * 52, 322, 15, 19, '#2b2220');
      g.strokeStyle = '#322822'; g.lineWidth = 12;
      g.beginPath(); g.moveTo(px + s * 28, 282); g.lineTo(px + s * 80, 270); g.stroke();
    }
    g.beginPath(); g.arc(px, 376, 46, 0.3, 2.84); g.stroke();
    g.fillStyle = '#fff';
    g.font = heading(150);
    slogan.split('\n').forEach((l, i) => g.fillText(l, 44, 220 + i * 150, 560));
    g.fillStyle = '#ffd98a';
    g.fillRect(0, ch - 170, 600, 120);
    g.fillStyle = '#14283a';
    g.font = heading(104);
    g.fillText(nome, 44, ch - 74, 530);
  }), POSTER.w, POSTER.h, [POSTER.x, POSTER.y, z + 0.12]);
}

/** La panchina di chi segna senza giocare. */
function bench(parent) {
  const g = at(parent, 7.8, 0, -1.8, -0.05);
  for (const z of [-0.18, 0.05, 0.28]) mesh(g, G.rbox(2.7, 0.07, 0.19, 0.02), RED, { pos: [0, 0.62, z] });
  for (const y of [0.95, 1.2]) mesh(g, G.rbox(2.7, 0.18, 0.06, 0.02), BLUE, { pos: [0, y, -0.34], rot: [-0.12, 0, 0] });
  for (const x of [-1.1, 1.1]) {
    mesh(g, G.rbox(0.09, 0.62, 0.6, 0.02), IRON, { pos: [x, 0.31, 0] });
    mesh(g, G.rbox(0.08, 0.8, 0.07, 0.02), IRON, { pos: [x, 0.95, -0.4], rot: [-0.12, 0, 0] });
  }
}

/** Lettino da spiaggia, ombrellone, ciambella. */
function lounger(parent) {
  const g = at(parent, 12.6, 0, -0.5, -0.5);
  mesh(g, G.rbox(0.95, 0.09, 1.7, 0.03), WHITE, { pos: [0, 0.42, 0.25] });
  mesh(g, G.rbox(0.95, 0.09, 1.05, 0.03), WHITE, { pos: [0, 0.76, -0.92], rot: [0.75, 0, 0] });
  for (let i = 0; i < 4; i++) mesh(g, G.rbox(0.2, 0.03, 1.66, 0.01), i % 2 ? RED : BLUE, { pos: [(i - 1.5) * 0.22, 0.475, 0.25] });
  for (const x of [-0.4, 0.4]) for (const z of [-0.4, 0.95]) mesh(g, G.cyl(0.035, 0.035, 0.42, 8), IRON, { pos: [x, 0.21, z] });
  const u = at(parent, 13.6, 0, -1.6);
  mesh(u, G.cyl(0.05, 0.05, 3.4, 10), WOOD, { pos: [0, 1.7, 0] });
  for (let i = 0; i < 8; i++) mesh(u, new THREE.ConeGeometry(1.7, 0.7, 6, 1, false, (i * Math.PI) / 4, Math.PI / 4), i % 2 ? RED : WHITE, { pos: [0, 3.3, 0] });
  for (let i = 0; i < 8; i++) mesh(parent, new THREE.TorusGeometry(0.42, 0.14, 12, 10, Math.PI / 4), i % 2 ? soft(0xffffff) : soft(0xf08a3c), { pos: [10.4, 0.16, 1.5], rot: [-Math.PI / 2, 0, (i * Math.PI) / 4] });
}

/** Tamerice in vaso, come sul lungomare. */
function tamarisk(parent, x, z, k = 1) {
  const g = at(parent, x, 0, z, x);
  g.scale.setScalar(k);
  mesh(g, G.cyl(0.5, 0.38, 0.62, 28), BLUE, { pos: [0, 0.31, 0] });
  mesh(g, limb([[0, 0.5, 0], [0.1, 1.2, 0], [-0.08, 1.9, 0.05], [0.05, 2.5, 0]], [0.14, 0.11, 0.1, 0.07]), std(0x7a6552, 1));
  for (let i = 0; i < 14; i++) mesh(g, new THREE.IcosahedronGeometry(0.34 + noise(i) * 0.24, 2), soft(i % 2 ? 0x7fa07a : 0x94b288), { pos: [Math.sin(i * 2.4) * (0.2 + noise(i + 5) * 0.65), 2.5 + noise(i + 9) * 0.85, Math.cos(i * 2.4) * 0.5] });
}

/** Costruisce la terrazza; ritorna spots, shots (come in hq.js) e update(t). */
export function buildSeaside(scene, data) {
  const still = new THREE.Group();
  mesh(still, new THREE.PlaneGeometry(60, 26), new THREE.MeshStandardMaterial({ map: tiles(), roughness: 0.85 }), { rot: [-Math.PI / 2, 0, 0], pos: [0, 0, 8.2] }).castShadow = false;
  mesh(still, new THREE.PlaneGeometry(300, 110), new THREE.MeshBasicMaterial({ map: sky(), toneMapped: false }), { pos: [0, 48, -125], shadow: false });
  bay(still);
  hotel(still, data);
  reception(still);
  parlour(still);
  set(still, data.ciak);
  laptop(still);
  tapas(still, data.bar, data.manifesto);
  railing(still, HOTEL.x + HOTEL.w / 2, BAR.x - BAR.w / 2, -4.5);
  bench(still);
  lounger(still);
  tamarisk(still, -13.3, -2.6);
  tamarisk(still, 6.6, -3.9, 0.85);
  mergeStatic(still, { deep: true });
  scene.add(still);

  const water = waves();
  mesh(scene, new THREE.PlaneGeometry(300, 122), new THREE.MeshStandardMaterial({ map: water, roughness: 0.35 }), { rot: [-Math.PI / 2, 0, 0], pos: [0, SEA_Y, -64], shadow: false });

  // festoni rossoblù fra l'albergo e il bar
  const flags = new THREE.Group();
  const rope = (k) => v(-5.1 + k * 12.4, 7.6 - Math.sin(k * Math.PI) * 1.1, WALL_Z + 0.4);
  mesh(flags, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 9 }, (_, i) => rope(i / 8))), 40, 0.02, 6), WHITE);
  const triangle = new THREE.Shape([[-0.24, 0], [0.24, 0], [0, -0.55]].map((p) => new THREE.Vector2(...p)));
  const cloth = [0xc3202f, 0x1f3f8f, 0xfaf7f0].map((color) => new THREE.MeshStandardMaterial({ color, roughness: 0.8, side: THREE.DoubleSide }));
  const pennants = Array.from({ length: 21 }, (_, i) => mesh(flags, new THREE.ShapeGeometry(triangle), cloth[i % 3], { pos: rope((i + 0.5) / 21).toArray() }));
  scene.add(flags);

  // il fascio del faro, le barche, i gabbiani
  const beam = at(scene, LIGHTHOUSE.x, SEA_Y + 13.9, LIGHTHOUSE.z);
  const ray = new THREE.MeshBasicMaterial({ color: 0xfff2b0, transparent: true, opacity: 0.3, depthWrite: false, toneMapped: false });
  for (const s of [-1, 1]) mesh(beam, G.cyl(2.2, 0.35, 20, 20), ray, { pos: [s * 10.4, 0, 0], rot: [0, 0, -s * Math.PI / 2], shadow: false });
  const boats = [[0, -38, 0xc3202f], [14, -50, 0x1f3f8f], [30, -44, 0xf0a03a]].map(([x, z, color]) => {
    const g = at(scene, x, SEA_Y, z);
    mesh(g, limb([[-1.3, 0.3, 0], [0, 0.18, 0], [1.4, 0.42, 0]], [0.28, 0.42, 0.08], { sides: 14, flat: 0.8 }), soft(color), { shadow: false });
    mesh(g, G.cyl(0.04, 0.05, 3.6, 8), WOOD, { pos: [0, 2, 0], shadow: false });
    mesh(g, new THREE.ShapeGeometry(new THREE.Shape([[0.1, 0.8], [1.5, 0.9], [0.1, 3.6]].map((p) => new THREE.Vector2(...p)))), cloth[2], { shadow: false });
    mesh(g, new THREE.ShapeGeometry(new THREE.Shape([[-0.1, 0.8], [-1.1, 0.9], [-0.1, 3.1]].map((p) => new THREE.Vector2(...p)))), cloth[2], { shadow: false });
    return { g, x, z };
  });
  const gulls = [0, 1, 2, 3].map(() => {
    const g = at(scene, 0, 0, 0);
    mesh(g, G.sphere(0.11, 14, 10), soft(0xffffff), { scale: [0.8, 0.8, 2], shadow: false });
    const wings = [-1, 1].map((s) => {
      const w = at(g, 0, 0, 0);
      mesh(w, limb([[0, 0, 0], [s * 0.35, 0.1, 0], [s * 0.72, 0, -0.1]], [0.07, 0.07, 0.015], { sides: 8, rings: 10, flat: 0.3 }), soft(0xe9edf0), { shadow: false });
      return w;
    });
    return { g, wings };
  });

  return {
    spots: [
      ['desk', v(DESK.x, 0.8, DESK.z + 0.3), DESK.w / 2, 0.75],
      ['tv', v(TV.x, TV.y, WALL_Z + 0.16), TV.w / 2, TV.h / 2],
      ['wifi', v(LAPTOP.x + 0.3, 1.05, LAPTOP.z), 0.9, 0.95],
      ['script', v(SLATE.x, SLATE.y, SLATE.z + 0.15), SLATE.w / 2, 0.75],
      ['tapas', v(COUNTER.x, 0.85, COUNTER.z + 0.4), COUNTER.w / 2, 0.75],
      ['posters', v(POSTER.x, POSTER.y, WALL_Z + 0.12), POSTER.w / 2, POSTER.h / 2],
    ],
    shots: {
      desk: { pos: v(DESK.x + 0.4, 2.7, 1.8), look: v(DESK.x + 0.3, 1.2, DESK.z), half: 2.1 },
      tv: { pos: v(TV.x + 0.5, 2.6, 0.2), look: v(TV.x, TV.y, WALL_Z), half: 1.4 },
      wifi: { pos: v(LAPTOP.x + 0.4, 2, 3.4), look: v(LAPTOP.x + 0.3, 1.2, LAPTOP.z), half: 1.1 },
      script: { pos: v(SLATE.x + 0.5, 2, 1), look: v(SLATE.x, SLATE.y, SLATE.z), half: 1.1 },
      tapas: { pos: v(COUNTER.x, 2.9, 1.4), look: v(COUNTER.x, 1.2, COUNTER.z), half: 2.7 },
      posters: { pos: v(POSTER.x - 0.4, 5.6, 1.6), look: v(POSTER.x, POSTER.y - 0.2, WALL_Z), half: 2.1 },
    },
    update(t) {
      water.offset.set(Math.sin(t * 0.12) * 0.05, -t * 0.012);
      beam.rotation.y = t * 0.45;
      pennants.forEach((m, i) => { m.rotation.x = Math.sin(t * 2.2 + i * 0.7) * 0.28; });
      boats.forEach(({ g, x, z }, i) => {
        g.position.set(x + Math.sin(t * 0.07 + i * 2) * 7, SEA_Y + Math.sin(t * 0.9 + i) * 0.1, z);
        g.rotation.z = Math.sin(t * 0.8 + i * 1.7) * 0.05;
      });
      gulls.forEach(({ g, wings }, i) => {
        const a = t * (0.22 + i * 0.03) + i * 1.7;
        g.position.set(1 + Math.cos(a) * (6 + i * 1.6), 8 + i * 0.7 + Math.sin(a * 2) * 0.4, -13 + Math.sin(a) * 4);
        g.rotation.y = Math.atan2(-Math.sin(a) * (6 + i * 1.6), Math.cos(a) * 4);
        wings.forEach((w, k) => { w.rotation.z = (k ? 1 : -1) * Math.sin(t * 5 + i) * 0.4; });
      });
    },
  };
}
