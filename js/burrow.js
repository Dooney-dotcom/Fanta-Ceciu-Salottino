import * as THREE from 'three';
import { std, flat, soft, mesh, G, canvasTexture, mergeStatic, roundRect } from './toon.js';
import { label, plate } from './garden.js';
import { limb } from './sculpt.js';
import { heading, trophy } from './studio.js';
import { at, noise, seasonScreen } from './village.js';

// La tana: una città di topi dentro il muro di una casa, di notte. Tutto è fatto con le cose perse dagli umani, in scala: un topo è alto due metri,
// un cartone del latte dodici, uno stivale quindici. In fondo, dal buco nel battiscopa, si vede la cucina col gatto.
// Sotto il tombino c'è la cantina dei giochi truccati: ci si scende in volo da un pozzo.
export const HATCH = { x: 5.6, z: 2.7, r: 1.75 };
export const CELLAR = { x: HATCH.x, y: -34, z: HATCH.z - 9.8 }; // il centro della cantina: il pozzo ci sbuca davanti
const HALL = { w: 29, d: 21, h: 10.5 }; // la cantina
const END = -36; // la parete in fondo, col buco
const PHONE = matchMedia('(pointer: coarse)').matches; // meno memoria
const SHOP = { x: -8.7, z: -4.6 };
const BOARD = { x: -3.9, y: 2.5, z: -4.6 };
const TELLY = { x: 9.4, y: 4.3, z: -5.6, w: 6, h: 4.11, turn: -0.22 };
const WHEEL = { x: 8.6, y: 3.5, z: -5.6, r: 2.35 };
const DIE = { x: 3.6, y: 0.95, z: -0.6 };
const RING = { z: -0.7, count: 18 }; // le caselle, attorno al tabellone

const v = (...p) => new THREE.Vector3(...p);
const WOOD = std(0x8a5a38, 0.8);
const DARK = std(0x3c2a2c, 0.9);
const TIN = std(0xb9c0c6, 0.35, 0.6);
const BRASS = std(0xd9a63f, 0.35, 0.65);
const PAPER = std(0xf4ead2, 0.9);
const LIT = flat(0xffd27a);
const RED = std(0xc3402f, 0.7);
const TEAL = std(0x1f7f78, 0.7);

/** La casella i del tabellone, rispetto al centro della cantina. */
const LOOP = [...[-2, -1, 0, 1, 2, 3].map((x) => [x, 1.5]), [3, 0.5], [3, -0.5], ...[3, 2, 1, 0, -1, -2, -3].map((x) => [x, -1.5]), [-3, -0.5], [-3, 0.5], [-3, 1.5]]; // si parte davanti a sinistra
const square = (i) => { const [x, z] = LOOP[i % RING.count]; return [x * 2.15, RING.z + z * 1.75]; };
export const START = square(0);

// --- cosa si muove a comando: il dado con la pedina, la ruota ------------------
const now = () => performance.now() / 1000;
const HOP = 0.42; // secondi per casella
const game = { n: 0, since: -99 };
const wheel = { from: 0, to: 0, since: -99 };
/** Tira il dado: la pedina avanza e poi torna al via. Ritorna i secondi che ci mette, o 0 se sta già giocando. */
export function rollDie() {
  if (now() - game.since < pawnTime()) return 0;
  Object.assign(game, { n: 2 + Math.floor(Math.random() * 5), since: now() });
  return pawnTime();
}
const pawnTime = () => 0.9 + game.n * HOP + 0.7 + 1.1; // dado, saltelli, pausa sulla casella, ritorno
/** Gira la ruota a count spicchi: { index, seconds }, o null se sta ancora girando. */
export function spinWheel(count) {
  if (now() - wheel.since < 3) return null;
  const index = Math.floor(Math.random() * count);
  const step = (Math.PI * 2) / count;
  const turns = Math.ceil(wheel.to / (Math.PI * 2)) + 3;
  Object.assign(wheel, { from: wheel.to, to: turns * Math.PI * 2 + (index + 0.5) * step, since: now() });
  return { index, seconds: 3 };
}

// --- disegni -------------------------------------------------------------------
const print = (w, h, draw, opts) => new THREE.MeshStandardMaterial({ map: canvasTexture(w, h, draw, opts), roughness: 0.85 });
const write = (g, text, x, y, px, color, width) => {
  g.fillStyle = color;
  g.font = heading(px);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(text, x, y, width);
};
const planks = (a, b, repeat) => print(1024, 1024, (g, w) => {
  for (let i = 0; i < 4; i++) {
    g.fillStyle = i % 2 ? a : b;
    g.fillRect(i * 256, 0, 256, w);
    g.strokeStyle = 'rgba(30,14,20,.2)';
    g.lineWidth = 3;
    for (let k = 0; k < 9; k++) {
      const x = i * 256 + 16 + k * 27;
      g.beginPath();
      g.moveTo(x, 0);
      g.bezierCurveTo(x + (noise(k + i * 9) - 0.5) * 60, w * 0.3, x + (noise(k + i * 5) - 0.5) * 60, w * 0.7, x, w);
      g.stroke();
    }
    g.fillStyle = 'rgba(18,8,16,.75)';
    g.fillRect(i * 256, 0, 6, w);
  }
}, { repeat });
/** Muro di mattoni e calce, visto dal di dentro. */
const bricks = (tones, repeat) => print(1024, 1024, (g, w) => {
  g.fillStyle = tones[0];
  g.fillRect(0, 0, w, w);
  for (let r = 0; r < 8; r++) for (let i = -1; i < 4; i++) {
    g.fillStyle = tones[1 + Math.floor(noise(r * 5 + ((i + 4) % 4)) * (tones.length - 1))];
    roundRect(g, i * 256 + (r % 2) * 128 + 7, r * 128 + 7, 242, 114, 12);
    g.fill();
  }
}, { repeat });
const glow = () => canvasTexture(128, 128, (g, w) => {
  const r = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
  r.addColorStop(0, 'rgba(255,255,255,1)');
  r.addColorStop(0.25, 'rgba(255,255,255,.45)');
  r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r;
  g.fillRect(0, 0, w, w);
});

// --- le case, tutte con la facciata verso +z e la base a terra -------------------
/** Finestre accese qua e là su una facciata larga w e alta h, da y in su. */
function panes(parent, w, h, z, cols, rows, seed, y = 0) {
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const on = noise(seed + r * 7 + c * 3) > 0.32;
    const pos = [((c + 0.5) / cols - 0.5) * w, y + ((r + 0.5) / rows) * h, z];
    mesh(parent, G.rbox((w / cols) * 0.56, (h / rows) * 0.62, 0.08, 0.02), DARK, { pos, shadow: false });
    mesh(parent, new THREE.PlaneGeometry((w / cols) * 0.42, (h / rows) * 0.48), on ? LIT : std(0x33406b, 0.4), { pos: [pos[0], pos[1], z + 0.05], shadow: false });
  }
}
const door = (parent, x, z, h = 2.4) => {
  mesh(parent, G.rbox(h * 0.62, h, 0.16, 0.2), DARK, { pos: [x, h / 2, z] });
  mesh(parent, G.rbox(h * 0.5, h * 0.9, 0.2, 0.18), RED, { pos: [x, h * 0.45, z + 0.02] });
  mesh(parent, G.sphere(0.08, 10, 8), BRASS, { pos: [x + h * 0.15, h * 0.45, z + 0.15], shadow: false });
};

function milkCarton(p, seed, color) {
  const [w, h] = [4.6, 9.4];
  const side = std(0xf1eee4, 0.8);
  mesh(p, G.rbox(w, h, w, 0.08), side, { pos: [0, h / 2, 0] });
  const roof = new THREE.Shape([[-w / 2, 0], [w / 2, 0], [0.12, 2.1], [-0.12, 2.1]].map((q) => new THREE.Vector2(...q)));
  mesh(p, new THREE.ExtrudeGeometry(roof, { depth: w, bevelEnabled: false }), std(color, 0.8), { pos: [w / 2, h, 0], rot: [0, -Math.PI / 2, 0] });
  mesh(p, G.rbox(w, 1, 0.2, 0.04), side, { pos: [0, h + 2.5, 0] });
  mesh(p, G.rbox(w + 0.04, 2.3, w + 0.04, 0.08), std(color, 0.8), { pos: [0, 1.5, 0] });
  panes(p, w * 0.9, 6, w / 2, 3, 4, seed, 2.9);
  door(p, 0, w / 2);
}
function bookHouse(p, seed, colors) { // libri in pila: ogni volume un piano, le finestre sul dorso
  let y = 0;
  colors.forEach((color, i) => {
    const [w, h, d] = [6.2 - i * 0.35 + noise(seed + i) * 0.7, 1.75 + noise(seed + i + 9) * 0.5, 4.4];
    const f = at(p, (noise(seed + i * 3) - 0.5) * 0.7, y, 0, (noise(seed + i * 5) - 0.5) * 0.22);
    mesh(f, G.rbox(w, h, 0.3, 0.12), std(color, 0.75), { pos: [0, h / 2, d / 2] });
    for (const top of [0.09, h - 0.09]) mesh(f, G.rbox(w, 0.18, d, 0.05), std(color, 0.75), { pos: [0, top, 0] });
    mesh(f, G.rbox(w - 0.35, h - 0.34, d - 0.3, 0.03), PAPER, { pos: [0, h / 2, -0.1] });
    for (const s of [-1, 1]) mesh(f, G.rbox(0.16, h + 0.02, 0.34, 0.03), BRASS, { pos: [s * (w / 2 - 0.45), h / 2, d / 2], shadow: false });
    if (i) panes(f, w * 0.72, h * 0.86, d / 2 + 0.14, 4, 1, seed + i * 11, h * 0.07);
    else door(f, 0, d / 2 + 0.12, 1.55);
    y += h;
  });
  return y;
}
function matchboxes(p, seed, n) { // scatole di fiammiferi: i cassetti tirati fuori sono i balconi
  for (let i = 0; i < n; i++) {
    const f = at(p, (noise(seed + i) - 0.5) * 0.5, i * 1.72, 0, (noise(seed + i * 7) - 0.5) * 0.14);
    mesh(f, G.rbox(4.2, 1.7, 3, 0.05), std([0xc3402f, 0x2f6fa0, 0xd99a2b, 0x4a8a5a][Math.floor(noise(seed + i * 2) * 4)], 0.85), { pos: [0, 0.86, 0] });
    mesh(f, G.rbox(3.8, 1.36, 0.1, 0.03), DARK, { pos: [0, 0.86, 1.5] });
    const out = 0.35 + noise(seed + i * 4) * 0.9;
    mesh(f, G.rbox(3.7, 0.6, out, 0.04), PAPER, { pos: [0, 0.5, 1.5 + out / 2] });
    panes(f, 3.4, 0.8, 1.56, 3, 1, seed + i * 5, 0.75);
  }
}
function teapot(p) {
  const china = soft(0x3f8f9a);
  mesh(p, G.sphere(3.1, 40, 28), china, { pos: [0, 2.9, 0], scale: [1, 0.93, 1] });
  mesh(p, G.cyl(1.7, 2, 0.4), china, { pos: [0, 0.2, 0] });
  mesh(p, G.sphere(1.75, 32, 18), china, { pos: [0, 5.45, 0], scale: [1, 0.42, 1] });
  mesh(p, G.torus(1.72, 0.12), BRASS, { pos: [0, 5.4, 0], rot: [Math.PI / 2, 0, 0] });
  mesh(p, G.sphere(0.42), BRASS, { pos: [0, 6.5, 0] });
  mesh(p, limb([[-2.6, 2.2, 0], [-3.8, 3, 0], [-4.3, 4.6, 0], [-5, 5.2, 0]], [0.75, 0.55, 0.4, 0.42]), china);
  mesh(p, limb([[2.6, 4.2, 0], [4, 4.6, 0], [4.4, 3, 0], [2.8, 1.6, 0]], [0.3, 0.32, 0.32, 0.28]), china);
  for (const [a, y] of [[-0.55, 3.2], [0.55, 3.2], [0, 4.3], [-0.95, 4.2], [0.95, 4.2]]) {
    const r = Math.sqrt(Math.max(0, 1 - ((y - 2.9) / 2.88) ** 2)) * 3.1;
    const f = at(p, Math.sin(a) * r, y, Math.cos(a) * r, a);
    mesh(f, G.cyl(0.48, 0.48, 0.14, 24), BRASS, { rot: [Math.PI / 2, 0, 0] });
    mesh(f, new THREE.CircleGeometry(0.37, 24), LIT, { pos: [0, 0, 0.09], shadow: false });
  }
  door(p, 0, 2.62, 2.1);
}
function boot(p) { // il condominio nello stivale
  const leather = std(0x8a4f2e, 0.65);
  mesh(p, limb([[0, 2, -1], [0, 6, -1.1], [0, 11, -1.1], [0, 13.6, -1]], [2.7, 2.5, 2.8, 3.1], { sides: 30, rings: 26 }), leather);
  mesh(p, limb([[0, 2.1, -1], [0, 2.1, 1.6], [0, 1.7, 4.4]], [2.35, 2.3, 1.7], { sides: 28 }), leather);
  mesh(p, G.rbox(4.9, 0.7, 8.6, 0.3), DARK, { pos: [0, 0.35, 1.5] });
  mesh(p, G.rbox(4.6, 1.2, 2.6, 0.2), DARK, { pos: [0, 0.6, -1.6] });
  mesh(p, G.torus(3.05, 0.35), std(0x5e321c, 0.8), { pos: [0, 14.4, -1], rot: [Math.PI / 2, 0, 0] });
  for (let i = 0; i < 5; i++) mesh(p, limb([[-1.1, 4.7 + i * 1.7, 1.3], [0, 4.9 + i * 1.7, 1.75], [1.1, 5.2 + i * 1.7, 1.3]], [0.13, 0.13, 0.13], { sides: 8, rings: 8 }), PAPER);
  for (let i = 0; i < 4; i++) for (const s of [-1, 1]) {
    const f = at(p, s * 1.95, 5.6 + i * 1.95, 0.72, s * 0.9);
    mesh(f, G.rbox(1.05, 1.2, 0.3, 0.06), DARK);
    mesh(f, new THREE.PlaneGeometry(0.75, 0.9), noise(i * 3 + s) > 0.3 ? LIT : std(0x33406b, 0.4), { pos: [0, 0, 0.17], shadow: false });
  }
  door(p, 0, 5.95, 1.9);
  mesh(p, G.cyl(0.35, 0.42, 2.4, 18), RED, { pos: [1.2, 15.4, -1.6] }); // il comignolo è un tappo
}
function spool(p, h, r, color) {
  for (const y of [0.15, h - 0.15]) mesh(p, G.cyl(r, r, 0.3, 32), WOOD, { pos: [0, y, 0] });
  mesh(p, G.cyl(r * 0.8, r * 0.8, h - 0.5, 28), std(color, 0.9), { pos: [0, h / 2, 0] });
  for (let i = 1; i < h * 4; i++) mesh(p, G.torus(r * 0.8, 0.045), std(color, 0.9), { pos: [0, 0.25 + i * 0.25 * ((h - 0.5) / h), 0], rot: [Math.PI / 2, 0, 0], shadow: false });
}
function clockTower(p) {
  spool(p, 4.2, 2.1, 0xc3402f);
  const top = at(p, 0, 4.2, 0);
  spool(top, 3.4, 1.7, 0x3f7fb0);
  const c = at(p, 0, 10.4, 0.2);
  mesh(c, G.cyl(2.7, 2.7, 1.7, 48), TEAL, { rot: [Math.PI / 2, 0, 0] });
  mesh(c, G.torus(2.7, 0.2), BRASS, { pos: [0, 0, 0.85] });
  for (const s of [-1, 1]) {
    mesh(c, G.sphere(1, 24, 12), BRASS, { pos: [s * 1.6, 2.6, 0], scale: [1, 0.62, 1], rot: [0, 0, -s * 0.6] });
    mesh(c, limb([[s * 1.4, -2.2, 0], [s * 1.9, -3, 0]], [0.2, 0.24], { sides: 10, rings: 4 }), BRASS);
  }
  mesh(c, G.torus(0.6, 0.12, Math.PI), BRASS, { pos: [0, 3, 0] });
  const face = canvasTexture(512, 512, (g, w) => {
    g.fillStyle = '#fff0c8';
    g.fillRect(0, 0, w, w);
    for (let i = 1; i <= 12; i++) write(g, i, w / 2 + Math.sin(i * Math.PI / 6) * 196, w / 2 - Math.cos(i * Math.PI / 6) * 196, 64, '#3c2a2c');
  });
  mesh(c, new THREE.CircleGeometry(2.5, 48), new THREE.MeshBasicMaterial({ map: face, toneMapped: false }), { pos: [0, 0, 0.87], shadow: false });
}

/** Il viale: un metro da sarto srotolato fino in cucina. */
function tape(parent) {
  const map = canvasTexture(512, 2048, (g, w, h) => {
    g.fillStyle = '#eebb3d';
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 40; i++) {
      g.fillStyle = '#3c2a2c';
      const long = i % 4 ? 60 : 130;
      for (const x of [0, w - long]) g.fillRect(x, i * (h / 40), long, 7);
    }
    for (let i = 0; i < 10; i++) write(g, 100 - i * 10, w / 2, (i + 0.5) * (h / 10), 118, i % 5 ? '#3c2a2c' : '#b3301f');
  });
  mesh(parent, G.rbox(4.6, 0.09, 74, 0.03), std(0xb98a26, 0.8), { pos: [0, 0.03, -23], shadow: false, receive: true });
  mesh(parent, new THREE.PlaneGeometry(4.5, 74), new THREE.MeshStandardMaterial({ map, roughness: 0.7 }), { pos: [0, 0.085, -23], rot: [-Math.PI / 2, 0, 0], shadow: false, receive: true });
}

function city(p, { insegna, bar, cartello, cantina }) {
  // il pavimento, col buco del tombino, e le pareti del muro
  const floor = new THREE.Shape([[-34, -16], [34, -16], [34, -END], [-34, -END]].map((q) => new THREE.Vector2(...q)));
  floor.holes.push(new THREE.Path().absarc(HATCH.x, -HATCH.z, HATCH.r, 0, Math.PI * 2));
  mesh(p, new THREE.ShapeGeometry(floor, 40), planks('#6d4a4c', '#7a5550', [0.07, 0.07]), { rot: [-Math.PI / 2, 0, 0], shadow: false, receive: true });
  const wall = bricks(['#4a3a50', '#6d4853', '#7a5058', '#5f4152'], [0.09, 0.09]);
  // la parete in fondo, col buco che parte da terra
  const arch = new THREE.Shape();
  arch.moveTo(-40, 0).lineTo(-6.5, 0).lineTo(-6.5, 8.5).absarc(0, 8.5, 6.5, Math.PI, 0, true).lineTo(6.5, 0).lineTo(40, 0).lineTo(40, 44).lineTo(-40, 44).lineTo(-40, 0);
  mesh(p, new THREE.ExtrudeGeometry(arch, { depth: 2.4, bevelEnabled: false, curveSegments: 40 }), wall, { pos: [0, 0, END - 2.4], shadow: false });
  mesh(p, limb([[-6.6, 0, 0], [-6.6, 8.5, 0], [-4.6, 13.1, 0], [0, 15.1, 0], [4.6, 13.1, 0], [6.6, 8.5, 0], [6.6, 0, 0]], Array(7).fill(0.42), { rings: 60 }), std(0xd8c39a, 0.9), { pos: [0, 0, END + 0.1], shadow: false }); // il bordo rosicchiato
  for (const s of [-1, 1]) {
    mesh(p, new THREE.PlaneGeometry(62, 44), wall, { pos: [s * 24, 22, -10], rot: [0, -s * Math.PI / 2, 0], shadow: false });
    for (let i = 0; i < 3; i++) mesh(p, G.rbox(2.6, 44, 3, 0.1), WOOD, { pos: [s * 22.6, 22, 2 - i * 14], shadow: false }); // i travetti
    mesh(p, limb([[s * 20.6, 0, -9], [s * 20.6, 20, -9], [s * 20.6, 40, -9]], [0.9, 0.9, 0.9]), std(0xb5714a, 0.4, 0.5), { shadow: false }); // tubi di rame
    for (const y of [5, 17]) mesh(p, G.cyl(1.15, 1.15, 0.8, 24), BRASS, { pos: [s * 20.6, y, -9], shadow: false });
  }
  tape(p);

  // primo piano a sinistra: il caseificio, una forma intera con lo spicchio tolto
  const shop = at(p, SHOP.x, 0, SHOP.z, 0.16);
  const [cheese, rind] = [soft(0xf6c84c), std(0xd98a2b, 0.7)];
  mesh(shop, G.cyl(3.1, 3.1, 3.3, 56), rind, { pos: [0, 1.75, -0.6] });
  mesh(shop, G.cyl(2.95, 2.95, 0.1, 56), cheese, { pos: [0, 3.42, -0.6] });
  mesh(shop, G.rbox(4.1, 2.9, 0.5, 0.08), cheese, { pos: [0, 1.75, 2] });
  for (let i = 0; i < 11; i++) mesh(shop, G.sphere(0.13 + noise(i) * 0.22, 16, 10), rind, { pos: [(noise(i + 3) - 0.5) * 3.7, 0.7 + noise(i + 8) * 2.2, 2.25], scale: [1, 1, 0.2], shadow: false });
  mesh(shop, G.rbox(2.5, 1.35, 0.1, 0.05), DARK, { pos: [0, 1.95, 2.25] });
  mesh(shop, new THREE.PlaneGeometry(2.3, 1.15), LIT, { pos: [0, 1.95, 2.31], shadow: false });
  mesh(shop, G.rbox(3.1, 0.16, 0.9, 0.05), WOOD, { pos: [0, 1.15, 2.65] });
  for (let i = 0; i < 4; i++) {
    const x = -1.1 + i * 0.75;
    mesh(shop, G.cyl(0.3, 0.3, 0.3, 24), [cheese, RED, PAPER, rind][i], { pos: [x, 1.38, 2.7] });
    if (i % 2) mesh(shop, G.cyl(0.2, 0.2, 0.2, 24), cheese, { pos: [x, 1.63, 2.7] });
  }
  for (let i = 0; i < 9; i++) mesh(shop, G.rbox(0.42, 0.06, 1.35, 0.02), i % 2 ? PAPER : RED, { pos: [-1.68 + i * 0.42, 3, 2.75], rot: [0.42, 0, 0] });
  plate(shop, label(1024, 180, bar.toUpperCase(), { size: 104, fg: '#fff3d0', bg: '#7a2f22' }), 3.9, 0.69, [0, 3.72, 2.35]);
  const stick = at(shop, 1.6, 3.4, -0.6); // l'ombrellino da cocktail sul tetto
  mesh(stick, G.cyl(0.06, 0.06, 3, 10), WOOD, { pos: [0, 1.5, 0] });
  for (let i = 0; i < 10; i++) mesh(stick, new THREE.ConeGeometry(2, 0.95, 4, 1, true, (i * Math.PI) / 5, Math.PI / 5), new THREE.MeshStandardMaterial({ color: i % 2 ? 0xf28fa0 : 0xfff0d8, side: THREE.DoubleSide }), { pos: [0, 2.7, 0] });

  // la bacheca: un biglietto appeso con due mollette fra due matite
  const board = at(p, BOARD.x, 0, BOARD.z, 0.05);
  for (const s of [-1, 1]) {
    mesh(board, G.cyl(0.15, 0.15, 4, 6), s < 0 ? RED : TEAL, { pos: [s * 1.45, 2, 0] });
    mesh(board, new THREE.ConeGeometry(0.15, 0.45, 6), std(0xe8c79a, 0.9), { pos: [s * 1.45, 4.2, 0] });
    mesh(board, G.rbox(0.24, 0.6, 0.2, 0.04), WOOD, { pos: [s * 0.8, 3.72, 0.1] });
  }
  mesh(board, limb([[-1.5, 3.75, 0], [0, 3.62, 0], [1.5, 3.75, 0]], [0.03, 0.03, 0.03], { sides: 6 }), PAPER);
  plate(board, canvasTexture(512, 512, (g, w) => {
    g.fillStyle = '#fbf2dc';
    g.fillRect(0, 0, w, w);
    g.fillStyle = '#1f7f78';
    g.fillRect(0, 0, w, 120);
    write(g, 'IN CITTÀ SI DICE', w / 2, 82, 56, '#fff', 460);
    g.fillStyle = '#b9a98c';
    for (let i = 0; i < 9; i++) g.fillRect(44, 160 + i * 37, 424 - noise(i) * 150, 13);
  }), 2.3, 2.3, [0, 2.4, 0.06]);

  // il maxischermo: un telefono dimenticato, appoggiato a un tappo
  const phone = at(p, TELLY.x, TELLY.y, TELLY.z, TELLY.turn);
  mesh(phone, G.rbox(TELLY.w + 0.5, TELLY.h + 0.5, 0.4, 0.2), std(0x20222b, 0.25, 0.4), { pos: [0, 0, -0.24] });
  for (const s of [-1, 1]) mesh(phone, G.cyl(0.6, 0.7, 2.3, 20), std(0xc99a68, 0.95), { pos: [s * 2, -TELLY.h / 2 - 1.2, -0.3] });
  mesh(phone, G.cyl(0.95, 1.1, 4.3, 24), std(0xc99a68, 0.95), { pos: [0, -2.15, -1.8] });

  // il tombino: un tappo a corona ribaltato; il pozzo coi pioli di graffette
  const h = at(p, HATCH.x, 0, HATCH.z);
  mesh(h, G.torus(HATCH.r + 0.12, 0.16), BRASS, { pos: [0, 0.06, 0], rot: [Math.PI / 2, 0, 0] });
  const cap = at(h, 0.2, 1.05, -2.1, -0.12);
  cap.scale.setScalar(0.72);
  mesh(cap, G.cyl(1.55, 1.75, 0.35, 42), TEAL, { rot: [Math.PI / 2 - 0.25, 0, 0] });
  for (let i = 0; i < 21; i++) mesh(cap, G.sphere(0.16, 8, 6), TEAL, { pos: [Math.cos(i * 0.299) * 1.68, Math.sin(i * 0.299) * 1.63, -0.12 - Math.sin(i * 0.299) * 0.42] });
  plate(cap, label(512, 256, cantina, { size: 72, fg: '#ffe3a0', bg: '#1f7f78' }), 2.2, 1.1, [0, 0.05, 0.24], [-0.25, 0, 0]);
  const deep = -CELLAR.y - HALL.h;
  mesh(h, new THREE.CylinderGeometry(HATCH.r + 0.25, HATCH.r + 0.25, deep, 36, 1, true), new THREE.MeshStandardMaterial({ map: bricks(['#33253a', '#5a3d4a', '#4d3444'], [3, 5]).map, side: THREE.BackSide, roughness: 0.95 }), { pos: [0, -deep / 2, 0], shadow: false });
  for (let i = 0; i < 11; i++) {
    mesh(h, G.rbox(1, 0.1, 0.1, 0.03), TIN, { pos: [0, -1 - i * 2, -HATCH.r], shadow: false });
    if (i % 2) for (const s of [-1, 1]) mesh(h, G.sphere(0.16, 12, 8), flat([0xffb347, 0xff6f59, 0x7fe0c8][i % 3]), { pos: [s * HATCH.r, -1 - i * 2, 0], shadow: false });
  }

  // la pedana del mister: un rocchetto; un cavalletto per il pittore; la porta da calcetto
  mesh(p, G.cyl(1.35, 1.35, 0.25, 36), WOOD, { pos: [0, 0.98, -0.6] });
  mesh(p, G.cyl(1.35, 1.35, 0.25, 36), WOOD, { pos: [0, 0.2, -0.6] });
  mesh(p, G.cyl(1.05, 1.05, 0.7, 32), TEAL, { pos: [0, 0.6, -0.6] });
  const easel = at(p, -12.6, 0, 0.2, 0.5);
  for (const [x, z] of [[-0.75, 0.2], [0.75, 0.2], [0, -0.8]]) mesh(easel, limb([[x, 0, z], [x * 0.2, 3.3, 0]], [0.07, 0.06], { sides: 8, rings: 3 }), WOOD);
  plate(easel, canvasTexture(320, 384, (g, w, k) => { // un francobollo col ritratto del mister
    g.fillStyle = '#fff6e0';
    g.fillRect(0, 0, w, k);
    g.fillStyle = '#e0a03a';
    g.fillRect(28, 28, w - 56, k - 56);
    g.fillStyle = '#a8643a';
    for (const s of [-1, 1]) { g.beginPath(); g.ellipse(w / 2 + s * 74, 128, 26, 56, s * 0.7, 0, 7); g.fill(); }
    g.beginPath(); g.ellipse(w / 2, 196, 74, 66, 0, 0, 7); g.fill();
    g.fillStyle = '#f3dcb8'; g.beginPath(); g.ellipse(w / 2, 226, 36, 30, 0, 0, 7); g.fill();
    g.fillStyle = '#22335f'; g.beginPath(); g.ellipse(w / 2, 142, 78, 30, 0, 0, 7); g.fill();
    write(g, '10 c', w - 78, k - 58, 44, '#7a2f22');
  }), 1.75, 2.1, [0, 2.3, 0.14], [-0.08, 0, 0]);

  // le quinte: due file di palazzi che salgono verso il fondo
  const row = (x, z, turn, k = 1) => { const g = at(p, x, 0, z, turn); g.scale.setScalar(k); return g; };
  boot(row(-16.6, -13.5, 0.45));
  milkCarton(row(-9.4, -14.6, 0.12), 3, 0x3f7fb0);
  bookHouse(row(-17.4, -3.4, 0.55), 5, [0x7a2f3a, 0x2f6f6a, 0xd99a2b]);
  teapot(row(15.8, -11.6, -0.4));
  clockTower(row(7.6, -16.2, -0.18));
  matchboxes(row(17.8, -1.8, -0.6), 4, 3);
  matchboxes(row(-13.6, -23.5, 0.25), 8, 6);
  bookHouse(row(-7.6, -26, 0.1, 1.05), 12, [0x3a4f8a, 0xc3402f, 0xe0b04a, 0x4a7a5a, 0x7a4a7a]);
  milkCarton(row(14.6, -22.5, -0.25, 1.15), 17, 0xc3402f);
  bookHouse(row(8.4, -28.5, -0.1, 1.1), 21, [0x2f6f6a, 0xe0b04a, 0x7a2f3a, 0x3a4f8a]);
  milkCarton(row(-18, -31, 0.2, 1.3), 30, 0x4a8a5a);
  matchboxes(row(19, -31, -0.2, 1.3), 40, 8);
  // l'insegna tesa sopra il viale
  for (const s of [-1, 1]) mesh(p, G.cyl(0.2, 0.2, 13, 6), s < 0 ? RED : BRASS, { pos: [s * 5.1, 6.5, -10.4] });
  plate(p, label(1024, 200, insegna, { size: 150, fg: '#ffe08a', bg: '#3a2342' }), 8.6, 1.68, [0, 12.1, -10.2]);
  plate(p, label(512, 128, cartello, { size: 80, fg: '#fff', bg: '#b3301f' }), 3.4, 0.85, [0, 10.75, -10.15]);
}

/** La cucina degli umani, oltre il buco: tutto enorme, in controluce, con la luna alla finestra. */
function kitchen(p) {
  const night = std(0x35406f, 0.9);
  const shade = std(0x1d2346, 0.95);
  mesh(p, new THREE.PlaneGeometry(320, 220), planks('#39426f', '#424c7c', [5, 3]), { pos: [0, -0.05, -148], rot: [-Math.PI / 2, 0, 0], shadow: false });
  mesh(p, new THREE.PlaneGeometry(360, 200), new THREE.MeshBasicMaterial({ map: canvasTexture(1024, 568, (g, w, h) => {
    g.fillStyle = '#262e5c';
    g.fillRect(0, 0, w, h);
    const sky = g.createLinearGradient(0, h * 0.2, 0, h * 0.86);
    sky.addColorStop(0, '#4560a8');
    sky.addColorStop(1, '#a9c4ea');
    g.fillStyle = sky;
    g.fillRect(w * 0.385, h * 0.33, w * 0.23, h * 0.52);
    g.fillStyle = '#fff6d8';
    g.beginPath(); g.arc(w * 0.545, h * 0.62, 26, 0, 7); g.fill();
    g.fillStyle = '#262e5c';
    g.fillRect(w * 0.497, h * 0.33, w * 0.007, h * 0.52);
    g.fillRect(w * 0.385, h * 0.7, w * 0.23, 5);
  }), toneMapped: false, fog: false }), { pos: [0, 82, -250], shadow: false });
  for (const [x, z] of [[-34, -96], [30, -96], [-34, -150], [30, -150]]) mesh(p, G.cyl(2.4, 1.7, 62, 20), shade, { pos: [x, 31, z], shadow: false });
  mesh(p, G.rbox(80, 4, 66, 1), shade, { pos: [-2, 64, -123], shadow: false });
  for (const x of [-16, -3]) mesh(p, G.cyl(1.2, 0.9, 38, 16), night, { pos: [x, 19, -170], shadow: false }); // la sedia
  mesh(p, G.rbox(17, 2, 16, 0.8), night, { pos: [-9.5, 38, -172], shadow: false });
}

/** Il gatto, accovacciato: si vedono la sagoma e, ogni tanto, gli occhi. */
function cat(scene) {
  const g = at(scene, 1.6, 0, -84, -0.08);
  const fur = std(0x141735, 0.95);
  mesh(g, G.sphere(1, 36, 24), fur, { pos: [1, 7, -7], scale: [10.5, 8.2, 11], shadow: false });
  mesh(g, G.sphere(1, 36, 24), fur, { pos: [0, 10.4, 3], scale: [6.3, 5.3, 5], shadow: false });
  for (const s of [-1, 1]) {
    mesh(g, new THREE.ConeGeometry(2.3, 5, 4), fur, { pos: [s * 3.9, 16, 2.6], rot: [0, 0, -s * 0.25], shadow: false });
    mesh(g, G.sphere(1, 20, 14), fur, { pos: [s * 3.4, 1.3, 6], scale: [2.2, 1.4, 4], shadow: false });
    for (const k of [-1, 0, 1]) mesh(g, limb([[s * 2, 8.6 + k * 0.3, 7.6], [s * 7.4, 8.8 + k * 1.1, 8.2]], [0.08, 0.03], { sides: 5, rings: 4 }), std(0x7f8cc8, 0.8), { shadow: false });
  }
  mergeStatic(g);
  const eyes = [-1, 1].map((s) => {
    const e = at(g, s * 2.5, 11.2, 7.75, s * 0.2);
    mesh(e, G.sphere(1.25, 24, 16), flat(0xd8f25a), { scale: [1, 0.85, 0.25], shadow: false });
    mesh(e, G.sphere(0.4, 16, 12), flat(0x10122a), { pos: [0, 0, 0.3], scale: [0.7, 2.3, 0.2], shadow: false });
    return e;
  });
  const tail = at(g, 9, 2, -4);
  mesh(tail, limb([[0, 0, 0], [6, 1, 3], [9, 6, 4], [7, 11, 4]], [1.5, 1.4, 1.2, 0.7]), fur, { shadow: false });
  return { eyes, tail };
}

// --- la cantina ------------------------------------------------------------------
const PIECES = [0xc3402f, 0xe0b04a, 0x1f7f78, 0x7a4a8a, 0x3f7fb0, 0xe8dcc0];

function knight(p, material) { // il cavallo degli scacchi
  mesh(p, G.cyl(1.05, 1.25, 0.4, 32), material, { pos: [0, 0.2, 0] });
  mesh(p, G.cyl(0.62, 0.95, 0.6, 32), material, { pos: [0, 0.65, 0] });
  mesh(p, limb([[0, 0.8, -0.15], [0, 2, -0.3], [0, 3, -0.05], [0, 3.25, 0.3]], [0.72, 0.62, 0.55, 0.42], { sides: 20, flat: 1.15 }), material);
  mesh(p, limb([[0, 3.15, 0.1], [0, 2.95, 0.75], [0, 2.6, 1.25]], [0.5, 0.4, 0.28], { sides: 18 }), material);
  for (const s of [-1, 1]) {
    mesh(p, new THREE.ConeGeometry(0.17, 0.55, 12), material, { pos: [s * 0.25, 3.8, 0], rot: [0, 0, -s * 0.15] });
    mesh(p, G.sphere(0.09, 10, 8), DARK, { pos: [s * 0.4, 3.12, 0.62], shadow: false });
  }
  for (let i = 0; i < 6; i++) mesh(p, G.sphere(0.24, 12, 8), material, { pos: [0, 3.55 - i * 0.42, -0.5 - Math.sin(i * 0.6) * 0.3] });
}
function pawn(p, material, k = 1) {
  const g = at(p, 0, 0, 0);
  g.scale.setScalar(k);
  mesh(g, G.cyl(0.62, 0.75, 0.3, 28), material, { pos: [0, 0.15, 0] });
  mesh(g, limb([[0, 0.3, 0], [0, 0.8, 0], [0, 1.4, 0]], [0.5, 0.3, 0.24], { sides: 20 }), material);
  mesh(g, G.sphere(0.42, 24, 16), material, { pos: [0, 1.75, 0] });
}

function hall(p, { giochi = [], castighi = [] }) {
  const { w, d, h } = HALL;
  const wall = bricks(['#2f2236', '#5f3c4c', '#6b4450', '#523444'], [4, 1.6]);
  mesh(p, new THREE.PlaneGeometry(w, d + 6), planks('#8a5b43', '#7c503d', [4, 3]), { pos: [0, 0, 3], rot: [-Math.PI / 2, 0, 0], shadow: false, receive: true });
  mesh(p, new THREE.PlaneGeometry(w, h), wall, { pos: [0, h / 2, -d / 2], shadow: false, receive: true });
  for (const s of [-1, 1]) mesh(p, new THREE.PlaneGeometry(d + 6, h), wall, { pos: [s * w / 2, h / 2, 3], rot: [0, -s * Math.PI / 2, 0], shadow: false, receive: true });
  const lid = new THREE.Shape([[-w / 2, -d / 2 - 6], [w / 2, -d / 2 - 6], [w / 2, d / 2], [-w / 2, d / 2]].map((q) => new THREE.Vector2(...q)));
  lid.holes.push(new THREE.Path().absarc(HATCH.x - CELLAR.x, -(HATCH.z - CELLAR.z), HATCH.r + 0.2, 0, Math.PI * 2));
  mesh(p, new THREE.ShapeGeometry(lid, 32), std(0x4a3038, 0.95), { pos: [0, h, 0], rot: [Math.PI / 2, 0, 0], shadow: false });
  for (let i = 0; i < 5; i++) mesh(p, G.rbox(0.7, 0.6, d, 0.06), DARK, { pos: [-11.6 + i * 5.8 + (i === 2 ? -2.9 : 0), h - 0.3, -2], shadow: false });

  // il tabellone: si gira in tondo e ogni casella rimanda al via
  const size = [17.4, 8.7];
  const map = canvasTexture(PHONE ? 1024 : 2048, PHONE ? 512 : 1024, (g, cw, ch) => {
    const k = cw / size[0];
    g.fillStyle = '#17605a';
    roundRect(g, 0, 0, cw, ch, k * 0.5);
    g.fill();
    g.strokeStyle = '#e0b04a';
    g.lineWidth = k * 0.12;
    roundRect(g, k * 0.2, k * 0.2, cw - k * 0.4, ch - k * 0.4, k * 0.4);
    g.stroke();
    g.fillStyle = '#1f7f78';
    g.beginPath();
    g.ellipse(cw / 2, ch / 2, k * 5.2, k * 1.75, 0, 0, 7);
    g.fill();
    const words = ['VIA', 'INDIETRO', 'AL VIA!', 'NO', 'RIPROVA', 'QUASI', 'TORNA AL VIA', 'PECCATO', 'AH AH', 'FERMO', 'AL VIA', 'BOTOLA', 'DI NUOVO', 'NIENTE', 'AL VIA?', 'AL VIA', 'UFFA', 'C\'ERI QUASI'];
    for (let i = 0; i < RING.count; i++) {
      const [x, z] = square(i);
      g.save();
      g.translate(cw / 2 + x * k, ch / 2 + (z - RING.z) * k);
      g.fillStyle = i ? ['#f4e3b8', '#e98a5a', '#f0c04a', '#9fd0c0'][i % 4] : '#c3402f';
      roundRect(g, -k * 0.92, -k * 0.62, k * 1.84, k * 1.24, k * 0.2);
      g.fill();
      g.lineWidth = k * 0.06;
      g.strokeStyle = '#2f2236';
      g.stroke();
      const ink = i ? '#2f2236' : '#fff';
      write(g, i || '★', 0, -k * 0.2, k * 0.5, ink);
      write(g, words[i], 0, k * 0.32, k * 0.34, ink, k * 1.65);
      g.restore();
    }
  });
  mesh(p, G.rbox(size[0] + 0.3, 0.2, size[1] + 0.3, 0.08), WOOD, { pos: [0, 0.1, RING.z] });
  mesh(p, new THREE.PlaneGeometry(...size), new THREE.MeshStandardMaterial({ map, roughness: 0.6 }), { pos: [0, 0.215, RING.z], rot: [-Math.PI / 2, 0, 0], shadow: false, receive: true });
  // l'arrivo, che non si raggiunge: la coppa sotto vetro
  const goal = at(p, 0, 0.2, RING.z - 0.2);
  mesh(goal, G.cyl(1.3, 1.45, 0.45, 40), WOOD, { pos: [0, 0.22, 0] });
  trophy(goal, 0, 0.45, 0, 1.15);
  mesh(goal, G.sphere(0.13, 12, 8), BRASS, { pos: [0, 3.32, 0] });

  // in fondo, le scatole dei giochi
  const names = [...giochi.map((g) => g.titolo), 'Pedine sciolte', 'Gatto matto', 'Memoria corta', 'Tira e molla', 'Dadi tristi', 'Istruzioni', 'Paga e taci', 'Sette su dieci', 'Giro a vuoto', 'Mazzo segnato'];
  let n = 0;
  for (const [x, count] of [[-10.6, 5], [-6.2, 4], [-1.9, 5], [2.6, 3]]) {
    let y = 0;
    for (let i = 0; i < count; i++, n++) {
      const [bw, bh] = [3.5 + noise(n) * 0.7, 1.05 + noise(n + 5) * 0.4];
      const b = at(p, x + (noise(n + 2) - 0.5) * 0.4, y, -8.7, (noise(n + 7) - 0.5) * 0.18);
      const color = PIECES[n % 5];
      mesh(b, G.rbox(bw, bh, 2.6, 0.05), std(color, 0.8), { pos: [0, bh / 2, 0] });
      mesh(b, G.rbox(bw + 0.08, 0.12, 2.68, 0.03), PAPER, { pos: [0, bh * 0.28, 0], shadow: false });
      plate(b, label(512, 128, names[n % names.length].toUpperCase(), { size: 74, fg: '#fff6dc', bg: `#${color.toString(16).padStart(6, '0')}` }), bw * 0.86, bw * 0.215, [0, bh * 0.65, 1.325]);
      y += bh;
    }
  }
  const horse = at(p, -11.3, 0, -3.8, 0.65);
  horse.scale.setScalar(1.15);
  knight(horse, soft(0xe8dcc0));
  [[-9, -5.6, 0x3a2c3c, 1.1], [-12.4, -0.6, 0xe8dcc0, 0.95], [5.2, -6.6, 0x3a2c3c, 1.25], [12.6, -2.2, 0xc3402f, 1]].forEach(([x, z, color, k]) => pawn(at(p, x, 0, z), soft(color), k));
  // il castello di carte
  const cards = at(p, 12.2, 0, -7.4, -0.5);
  const card = (x, y, lean, i) => {
    const c = at(cards, x, y, 0);
    c.rotation.z = lean;
    mesh(c, G.rbox(0.05, 1.9, 1.25, 0.02), i % 2 ? PAPER : RED, { pos: [0, 0, 0] });
  };
  for (let r = 0; r < 3; r++) for (let i = 0; i < 3 - r; i++) {
    for (const s of [-1, 1]) card((i - (2 - r) / 2) * 1.2 + s * 0.3, 0.92 + r * 1.86, s * 0.3, i + r);
    if (r < 2 && i < 2 - r) mesh(cards, G.rbox(1.25, 0.04, 1.25, 0.02), PAPER, { pos: [(i - (1 - r) / 2) * 1.2, 1.84 + r * 1.86, 0] });
  }
  // la ruota: piantana e freccia (il disco gira, sta a parte)
  for (const s of [-1, 1]) mesh(p, limb([[WHEEL.x + s * 1.7, 0, WHEEL.z - 0.5], [WHEEL.x, WHEEL.y, WHEEL.z - 0.35]], [0.17, 0.14], { sides: 10, rings: 4 }), WOOD);
  mesh(p, new THREE.ConeGeometry(0.28, 0.7, 4), BRASS, { pos: [WHEEL.x, WHEEL.y + WHEEL.r + 0.28, WHEEL.z + 0.2], rot: [Math.PI, 0, 0] });
  plate(p, label(1024, 180, 'RUOTA DEL CASTIGO', { size: 118, fg: '#ffe3a0', bg: '#7a2f22' }), 4, 0.7, [WHEEL.x, WHEEL.y + WHEEL.r + 1.05, WHEEL.z]);
}

/** Il disco della ruota: uno spicchio per castigo; lo spicchio i si ferma in alto con la rotazione (i + ½) spicchi. */
function disc(p, castighi) {
  const g = at(p, WHEEL.x, WHEEL.y, WHEEL.z);
  const step = (Math.PI * 2) / Math.max(1, castighi.length);
  const map = canvasTexture(1024, 1024, (c, w) => {
    c.translate(w / 2, w / 2);
    castighi.forEach(({ titolo }, i) => {
      c.fillStyle = ['#c3402f', '#f0c04a', '#1f7f78', '#f4e3b8'][i % 4];
      c.beginPath();
      c.moveTo(0, 0);
      c.arc(0, 0, w / 2, -Math.PI / 2 + i * step, -Math.PI / 2 + (i + 1) * step);
      c.fill();
      c.save();
      c.rotate(-Math.PI / 2 + (i + 0.5) * step);
      write(c, titolo.toUpperCase(), w * 0.3, 0, 52, i % 2 ? '#2f2236' : '#fff', w * 0.32);
      c.restore();
    });
  });
  mesh(g, G.cyl(WHEEL.r + 0.12, WHEEL.r + 0.12, 0.24, 48), BRASS, { pos: [0, 0, -0.14], rot: [Math.PI / 2, 0, 0] });
  mesh(g, new THREE.CircleGeometry(WHEEL.r, 48), new THREE.MeshStandardMaterial({ map, roughness: 0.6 }), { shadow: false });
  mesh(g, G.sphere(0.28, 18, 12), BRASS);
  for (let i = 0; i < 24; i++) mesh(g, G.sphere(0.07, 8, 6), PAPER, { pos: [Math.cos(i * Math.PI / 12) * WHEEL.r, Math.sin(i * Math.PI / 12) * WHEEL.r, 0.05], shadow: false });
  mergeStatic(g);
  return g;
}

/** Costruisce città e cantina; ritorna spots, shots (come in hq.js) e update(t, camera, actors). */
export function buildBurrow(scene, data, sun) {
  scene.fog = new THREE.Fog(0x2a2f5e, 45, 330);
  Object.assign(sun.shadow.camera, { left: -21, right: 21, top: 20, bottom: -14, far: 80 });
  if (!PHONE) sun.shadow.mapSize.setScalar(4096);
  scene.add(sun.target);

  const still = new THREE.Group();
  city(still, data);
  hall(at(still, CELLAR.x, CELLAR.y, CELLAR.z), data);
  mergeStatic(still, { deep: true });
  scene.add(still);
  kitchen(scene);
  const { eyes, tail } = cat(scene);
  const low = at(scene, CELLAR.x, CELLAR.y, CELLAR.z);
  const lamp = (parent, color, power, reach, x, y, z) => {
    const l = new THREE.PointLight(color, power, reach, 1.6);
    l.position.set(x, y, z);
    parent.add(l);
    return l;
  };
  lamp(scene, 0xffb45a, 60, 15, SHOP.x + 1, 4.6, SHOP.z + 5.5);
  lamp(scene, 0xffc27a, 90, 24, 0, 9, -13);
  lamp(scene, 0xffa24a, 26, 9, HATCH.x, 0.4, HATCH.z - 0.4);
  const bulbLight = lamp(low, 0xffc070, 120, 26, 0, 7, 0);
  lamp(low, 0xff7a5a, 34, 12, WHEEL.x, 6.6, WHEEL.z + 3);

  const halo = glow();
  const shine = (parent, color, x, y, z, w, h = w, opacity = 0.8) => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: halo, color, transparent: true, opacity, depthWrite: false, toneMapped: false, fog: false, blending: THREE.AdditiveBlending }));
    s.position.set(x, y, z);
    s.scale.set(w, h, 1);
    parent.add(s);
    return s;
  };
  shine(scene, 0x7f9ae8, 0, 8, END + 1, 25, 25, 0.42); // la luna che entra dal buco
  shine(scene, 0xffa24a, HATCH.x, 0.7, HATCH.z, 7, 4, 0.5);

  // luminarie: file di lampadine di Natale da un tetto all'altro
  const colors = [0xffcf5a, 0xff6f59, 0x7fe0c8, 0xff9fc0].map((c) => new THREE.MeshBasicMaterial({ color: c, toneMapped: false }));
  const lights = new THREE.Group();
  for (const [z, x, y, dip] of [[-6.8, 12.5, 11, 2], [-13.5, 12, 11.4, 2.6], [-20.5, 13, 13.4, 3], [-28, 13, 14.6, 3]]) {
    const wire = Array.from({ length: 21 }, (_, i) => { const k = i / 10 - 1; return [k * x, y - dip * (1 - k * k), z]; });
    mesh(lights, limb(wire.filter((_, i) => i % 4 === 0), Array(6).fill(0.035), { sides: 5, rings: 30 }), DARK, { shadow: false });
    wire.forEach(([a, b, c], i) => mesh(lights, G.sphere(0.17, 10, 8), colors[i % 4], { pos: [a, b - 0.2, c], scale: [1, 1.5, 1], shadow: false }));
  }
  mergeStatic(lights);
  scene.add(lights);

  // le lancette della sveglia dicono l'ora vera
  const clock = at(scene, 7.6 + Math.sin(-0.18) * 1.12, 10.4, -16.2 + Math.cos(0.18) * 1.12, -0.18);
  const hands = [[1.35, 0.2], [1.95, 0.13]].map(([len, wide]) => {
    const g = at(clock, 0, 0, 0);
    mesh(g, G.rbox(wide, len, 0.05, 0.02), DARK, { pos: [0, len / 2 - 0.15, 0], shadow: false });
    return g;
  });

  // la funivia: un guscio di noce appeso allo spago
  const rope = new THREE.CatmullRomCurve3([v(-15.2, 15.4, -13.2), v(-4, 14.6, -15), v(7.4, 13.9, -15.6)]);
  mesh(scene, new THREE.TubeGeometry(rope, 40, 0.05, 6), PAPER, { shadow: false });
  const gondola = at(scene, 0, 0, 0);
  mesh(gondola, new THREE.SphereGeometry(1, 28, 16, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xa8713f, side: THREE.DoubleSide }), { pos: [0, -1.5, 0], scale: [1.3, 0.85, 0.9] });
  for (const s of [-1, 1]) mesh(gondola, limb([[s * 1.1, -1.5, 0], [0, 0, 0]], [0.04, 0.04], { sides: 6, rings: 3 }), PAPER, { shadow: false });
  mesh(gondola, G.sphere(0.36, 16, 12), soft(0xb8794a), { pos: [0.1, -1.15, 0] });
  for (const s of [-1, 1]) mesh(gondola, limb([[0.1 + s * 0.2, -0.95, 0], [0.1 + s * 0.42, -0.62, 0]], [0.13, 0.03], { sides: 10, flat: 0.4 }), soft(0xb8794a));
  mergeStatic(gondola);

  // il telefono: la stagione della squadra
  const screen = at(scene, TELLY.x, TELLY.y, TELLY.z, TELLY.turn);
  plate(screen, seasonScreen(data.tv, data.risultati, ['#12333a', '#1f7f78', '#ffcf5a']), TELLY.w, TELLY.h, [0, 0, 0]);

  // cantina: ruota, dado, palla al piede, lampadina, stecche del calcio balilla, domino, pista delle biglie, pupazzo a molla
  const rim = disc(low, data.castighi ?? []);
  const die = at(low, DIE.x, DIE.y, DIE.z);
  // truccato: tutte e sei le facce fanno uno
  mesh(die, G.rbox(1.45, 1.45, 1.45, 0.24), soft(0xfff6e2));
  for (const [x, y, z] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) mesh(die, G.sphere(0.2, 16, 12), RED, { pos: [x * 0.7, y * 0.7, z * 0.7], scale: [x ? 0.25 : 1, y ? 0.25 : 1, z ? 0.25 : 1], shadow: false });
  mergeStatic(die);
  const weight = at(low, START[0] - 1.1, 0.45, START[1] + 0.2); // un bottone di piombo legato alla zampa
  mesh(weight, G.sphere(0.42, 24, 16), std(0x3a3d48, 0.35, 0.6));
  mesh(weight, G.torus(0.12, 0.04), BRASS, { pos: [0, 0.45, 0] });
  const string = mesh(low, new THREE.CylinderGeometry(0.03, 0.03, 1, 6).rotateX(Math.PI / 2), PAPER, { shadow: false });
  const glass = mesh(low, new THREE.CylinderGeometry(1.1, 1.15, 2.4, 40, 1, true), new THREE.MeshStandardMaterial({ color: 0xcfeef0, transparent: true, opacity: 0.2, roughness: 0.05, depthWrite: false, side: THREE.DoubleSide }), { pos: [0, 1.85, RING.z - 0.2], shadow: false });
  mesh(low, new THREE.SphereGeometry(1.1, 32, 12, 0, Math.PI * 2, 0, Math.PI / 2), glass.material, { pos: [0, 3.05, RING.z - 0.2], scale: [1, 0.35, 1], shadow: false });

  const swing = at(low, 0, HALL.h, 0);
  mesh(swing, G.cyl(0.04, 0.04, 2.7, 6), DARK, { pos: [0, -1.35, 0], shadow: false });
  mesh(swing, G.cyl(0.2, 0.2, 0.4, 16), BRASS, { pos: [0, -2.8, 0], shadow: false });
  mesh(swing, G.sphere(0.38, 20, 14), flat(0xffe2a0), { pos: [0, -3.25, 0], shadow: false });
  shine(swing, 0xffb050, 0, -3.25, 0, 5, 5, 0.55);

  const rods = [-2.4, -5].map((z, r) => {
    const rod = at(low, 0, 8.3, z);
    mesh(rod, G.cyl(0.09, 0.09, HALL.w, 12), TIN, { rot: [0, 0, Math.PI / 2] });
    for (let i = 0; i < 5; i++) {
      const x = -9.6 + i * 4.8 + r * 1.2;
      const kit = soft(r ? 0x3f7fb0 : 0xc3402f);
      mesh(rod, G.rbox(0.62, 1, 0.42, 0.14), kit, { pos: [x, 0, 0] });
      mesh(rod, G.sphere(0.27, 16, 12), soft(0xe8c39a), { pos: [x, 0.78, 0] });
      mesh(rod, G.rbox(0.5, 0.75, 0.3, 0.08), soft(0x2f2236), { pos: [x, -0.8, 0] });
      mesh(rod, G.rbox(0.52, 0.25, 0.5, 0.08), kit, { pos: [x, -1.2, 0.08] });
    }
    mergeStatic(rod);
    return rod;
  });
  const tiles = Array.from({ length: 13 }, (_, i) => {
    const g = at(low, -4.6 + i * 0.66, 0, -5.6);
    mesh(g, G.rbox(0.18, 1.5, 0.78, 0.04), i % 2 ? PAPER : DARK, { pos: [0, 0.75, 0] });
    return g;
  });
  const run = new THREE.CatmullRomCurve3([[-13, 9.4], [-7, 8.7], [-1, 8.1], [1.2, 7.7], [-1.5, 7.2], [-6, 6.8], [-8, 6.4], [-3, 5.9], [3, 5.3], [5.5, 4.8]].map(([x, y]) => v(x, y, -10)), false, 'catmullrom', 0.35);
  for (const s of [-1, 1]) mesh(low, new THREE.TubeGeometry(run, 120, 0.05, 6), BRASS, { pos: [0, 0, s * 0.17], shadow: false });
  const marbles = [0xff6f59, 0x7fe0c8, 0xffcf5a].map((c) => mesh(low, G.sphere(0.24, 20, 14), new THREE.MeshStandardMaterial({ color: c, roughness: 0.1 }), {}));
  const jack = at(low, -8.4, 0, -1.6 - 3.2, 0.35);
  mesh(jack, G.rbox(1.7, 1.5, 1.7, 0.08), std(0x7a4a8a, 0.8), { pos: [0, 0.75, 0] });
  const lid = at(jack, 0, 1.52, -0.85);
  mesh(lid, G.rbox(1.7, 0.1, 1.7, 0.04), BRASS, { pos: [0, 0, 0.85] });
  const spring = at(jack, 0, 1.4, 0);
  mesh(spring, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 50 }, (_, i) => v(Math.cos(i * 0.9) * 0.3, i * 0.03, Math.sin(i * 0.9) * 0.3))), 160, 0.05, 6), TIN, { shadow: false });
  mesh(spring, G.sphere(0.5, 24, 16), soft(0xb8643a), { pos: [0, 1.85, 0] });
  mesh(spring, limb([[0, 1.8, 0.4], [0, 1.72, 0.85]], [0.2, 0.06], { sides: 12, rings: 6 }), soft(0xf3dcb8));
  for (const s of [-1, 1]) {
    mesh(spring, limb([[s * 0.35, 2.05, 0], [s * 0.75, 2.55, 0]], [0.22, 0.02], { sides: 12, flat: 0.35 }), soft(0xb8643a));
    mesh(spring, G.sphere(0.07, 10, 8), DARK, { pos: [s * 0.2, 1.98, 0.42], shadow: false });
  }

  const dust = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(Array.from({ length: 160 * 3 }, (_, i) => [(noise(i) - 0.5) * 30, noise(i) * 10, (noise(i) - 0.5) * 22][i % 3]), 3)),
    new THREE.PointsMaterial({ map: halo, color: 0xffe0a8, size: 0.14, transparent: true, opacity: 0.6, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
  scene.add(dust);

  const inHall = (x, y, z) => v(CELLAR.x + x, CELLAR.y + y, CELLAR.z + z);
  const a = v(0, 0, 0);
  const b = v(0, 0, 0);
  const clamp = THREE.MathUtils.clamp;

  /** Dove sta la pedina e quanto è girato il dado. still = animazioni ridotte: sempre al via. */
  function play(still, duck) {
    const time = still ? 99 : now() - game.since;
    const roll = clamp(time / 0.9, 0, 1);
    die.position.y = DIE.y + Math.sin(roll * Math.PI) * 2.6;
    die.rotation.set((1 - roll) * 9, 0.4 + (1 - roll) * 7, 0);
    const walked = clamp((time - 0.9) / HOP, 0, game.n);
    const back = THREE.MathUtils.smoothstep(time - 0.9 - game.n * HOP - 0.7, 0, 1.1);
    const step = Math.floor(walked);
    const [x0, z0] = square(step);
    const [x1, z1] = square(step + 1);
    const k = walked - step;
    a.set(THREE.MathUtils.lerp(x0 + (x1 - x0) * k, START[0], back), 0.22 + Math.sin(k * Math.PI) * 0.7 * (back ? 0 : 1) + Math.sin(back * Math.PI) * 2.6, THREE.MathUtils.lerp(z0 + (z1 - z0) * k, START[1], back));
    duck?.group.position.set(CELLAR.x + a.x, CELLAR.y + a.y, CELLAR.z + a.z);
    weight.position.lerp(b.set(a.x - 1.15, 0.63, a.z + 0.1), still ? 1 : 0.12);
    b.copy(weight.position).setY(weight.position.y + 0.45);
    a.y += 0.12;
    string.position.copy(a).add(b).multiplyScalar(0.5);
    string.scale.z = Math.max(0.01, a.distanceTo(b));
    string.lookAt(low.localToWorld(b));
  }

  return {
    spots: [
      ['dispensa', v(SHOP.x + 0.2, 2, SHOP.z + 2), 2.4, 2],
      ['bacheca', v(BOARD.x, BOARD.y, BOARD.z), 1.4, 1.5],
      ['telefono', v(TELLY.x, TELLY.y, TELLY.z), TELLY.w / 2, TELLY.h / 2],
      ['tombino', v(HATCH.x, 1, HATCH.z - 1), 1.9, 1.6],
      ['gatto', v(0, 9, -80), 9, 9],
      ['ruota', inHall(WHEEL.x, WHEEL.y, WHEEL.z), WHEEL.r, WHEEL.r],
      ['dado', inHall(DIE.x, DIE.y, DIE.z), 0.9, 0.9],
      ['scatole', inHall(-4, 3.2, -7.4), 7.8, 3],
    ],
    shots: {
      dispensa: { pos: v(SHOP.x + 1.6, 3.4, 5), look: v(SHOP.x + 0.3, 2.1, SHOP.z), half: 2.9 },
      bacheca: { pos: v(BOARD.x + 0.6, 2.9, 1.4), look: v(BOARD.x, BOARD.y, BOARD.z), half: 1.8 },
      telefono: { pos: v(TELLY.x - 1.6, 3.6, 3), look: v(TELLY.x, TELLY.y, TELLY.z), half: 3.6 },
      gatto: { pos: v(0, 9, -26), look: v(1, 9.5, -84), half: 14 },
      ruota: { pos: inHall(WHEEL.x - 1.4, 4, 2.6), look: inHall(WHEEL.x, WHEEL.y + 0.3, WHEEL.z), half: 3 },
      scatole: { pos: inHall(-3.6, 4, 2.6), look: inHall(-4.4, 3.1, -8), half: 5.6 },
    },
    update(t, camera, actors) {
      // luce e ombre seguono il luogo in cui si è: fredda in città, calda di lampadina in cantina
      const down = camera && camera.position.y < -4;
      sun.color.setHex(down ? 0xffc88a : 0xb9c6ff);
      sun.target.position.set(down ? CELLAR.x : 0, down ? CELLAR.y : 0, down ? CELLAR.z : -4);
      sun.position.copy(sun.target.position).add(down ? v(-3, 9.6, 5) : v(-10, 24, 16));
      dust.position.set(down ? CELLAR.x : 0, (down ? CELLAR.y : 0) + Math.sin(t * 0.3) * 0.5, down ? CELLAR.z : 0);
      dust.rotation.y = Math.sin(t * 0.05) * 0.4;

      const date = new Date();
      const minutes = date.getHours() * 60 + date.getMinutes();
      hands[0].rotation.z = (-minutes / 720) * Math.PI * 2;
      hands[1].rotation.z = (-minutes / 60) * Math.PI * 2;
      const nap = (t % 19) / 19; // il gatto dorme, poi sbircia
      const open = Math.max(0.05, THREE.MathUtils.smoothstep(nap, 0.55, 0.6) - THREE.MathUtils.smoothstep(nap, 0.94, 0.97)) * (Math.abs(nap - 0.78) < 0.006 ? 0.05 : 1);
      eyes.forEach((e) => { e.scale.y = t ? open : 1; e.position.x = Math.sign(e.position.x) * 2.5; });
      tail.rotation.z = Math.sin(t * 0.7) * 0.18;
      colors.forEach((m, i) => m.color.setHex([0xffcf5a, 0xff6f59, 0x7fe0c8, 0xff9fc0][i]).multiplyScalar(0.8 + 0.2 * Math.sin(t * 1.8 + i * 1.6)));
      rope.getPoint(0.5 - Math.cos(t * 0.17) * 0.44, gondola.position);
      gondola.rotation.z = Math.sin(t * 1.3) * 0.06;

      play(!t, actors?.find((x) => x.id === 'castigato'));
      const turn = t ? clamp((now() - wheel.since) / 2.8, 0, 1) : 1;
      rim.rotation.z = wheel.from + (wheel.to - wheel.from) * (1 - (1 - turn) ** 3);
      swing.rotation.z = Math.sin(t * 0.9) * 0.07;
      bulbLight.position.x = Math.sin(swing.rotation.z) * 3.2;
      rods.forEach((rod, i) => { rod.rotation.x = Math.sin(t * (0.7 + i * 0.25) + i) ** 3 * 1.2; });
      const wave = (t % 9) * 5; // il domino cade e si rialza
      tiles.forEach((g, i) => { g.rotation.z = -1.12 * (THREE.MathUtils.smoothstep(wave - i, 4, 5.4) - THREE.MathUtils.smoothstep(wave - i, 26, 29)); });
      marbles.forEach((m, i) => {
        run.getPoint(((t * 0.075 + i / 3) % 1), m.position);
        m.position.y += 0.2;
      });
      const pop = Math.max(0, Math.sin(t * 0.55)) ** 8; // il pupazzo salta fuori
      spring.scale.set(0.3 + 0.7 * Math.min(1, pop * 3), 0.05 + pop * (1 + Math.sin(t * 13) * 0.05), 0.3 + 0.7 * Math.min(1, pop * 3));
      spring.visible = pop > 0.03;
      lid.rotation.x = -Math.min(1, pop * 4) * 2.1;
    },
  };
}
