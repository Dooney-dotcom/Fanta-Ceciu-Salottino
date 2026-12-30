import * as THREE from 'three';
import { std, flat, mesh, G, canvasTexture, mergeStatic, vinyl } from './toon.js';
import { lostArm } from './barroom.js';
import { label, plate } from './garden.js';
import { CAVE, buildCave } from './cave.js';
import { fireworks, glowMap, luminarie, pizzica, stopPizzica } from './luminarie.js';
import { limb } from './sculpt.js';
import { heading, trophy } from './studio.js';

// Il borgo: la sera della festa patronale. Si entra dal portico di mattoni, sotto una galleria di luminarie che si accendono al passaggio.
// In piazza: pasticceria, panchina del mister, coppa in processione, pozzo, Ape elettorale, cassa armonica col televisore.
// Dietro, la scalinata sale fra le case bianche fino al palazzo; sopra i tetti il rosone di luci e la basilica vera. Sotto il pozzo c'è la grotta (cave.js).
const HILL = 4; // quanto è alto il sagrato
const PALACE = { z: -17.2, w: 9.4, h: 7.6 };
export const BALCONY = { y: HILL + 3.9, z: PALACE.z + 1.05 }; // dove sta chi si affaccia
export const WELL = { x: 3.1, z: 0.3, r: 0.95 };
export const BENCH = { x: -4.7, z: -2, turn: 0.24, seat: 0.18 }; // la panchina, e quanto è alta la pedana
export const APE = { x: 7, z: -1.9, turn: 0.34, bed: 0.92 }; // il pianale su cui si fa il comizio
const SHOP = { x: -11.3, z: -4.4, turn: 0.42 };
const STAND = { x: 12.6, z: -6.6 }; // la cassa armonica
const TV = { y: 2.72, w: 3.1, h: 2.12, turn: -0.42 };
const POSTER = { y: 4.75, w: 3.7, h: 2.5 };
const ENTRANCE = 47; // il portico da cui si entra
const STILL = matchMedia('(prefers-reduced-motion: reduce)').matches;

const STONE = std(0xf3e3c3, 0.95);
const TRIM = std(0xe0c997, 0.9);
const IRON = std(0x2b2a2c, 0.5, 0.4);
const WOOD = std(0x2f7a5a, 0.7);
const YELLOW = std(0xf2c21a, 0.7);
const RED = std(0xb81f2d, 0.75);
const WHITE = std(0xfbf7ee, 0.7);
const DARK = std(0x3a2a24, 0.9);
const BRICK = std(0xb5573a, 0.95);
const BRASS = std(0xd0a04c, 0.3, 0.7);
const LIT = flat(0xffd27a);
const GLASS = new THREE.MeshStandardMaterial({ color: 0xdff1f2, roughness: 0.08, transparent: true, opacity: 0.2, depthWrite: false, side: THREE.DoubleSide });

const v = (...p) => new THREE.Vector3(...p);
export const noise = (i) => ((Math.sin(i * 127.1) * 43758.5453) % 1 + 1) % 1;
export const at = (parent, x, y, z, turn = 0) => {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = turn;
  parent.add(g);
  return g;
};
/** Un punto in coordinate locali a un gruppo messo in (x, z) e girato di turn. */
const from = ({ x, z, turn }, u, y, w) => v(x + u * Math.cos(turn) + w * Math.sin(turn), y, z + w * Math.cos(turn) - u * Math.sin(turn));
const box = (parent, w, h, d, material, x, y, z, turn = 0) => mesh(parent, new THREE.BoxGeometry(w, h, d), material, { pos: [x, y, z], rot: [0, turn, 0] });
/** Porta o finestra ad arco. */
function arched(w, h, depth) {
  const s = new THREE.Shape();
  s.moveTo(-w / 2, 0); s.lineTo(-w / 2, h - w / 2); s.absarc(0, h - w / 2, w / 2, Math.PI, 0, true); s.lineTo(w / 2, 0);
  return new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false, curveSegments: 14 });
}

/** Il cielo dell'ora blu, ancora rosa all'orizzonte, con stelle e luna. */
const evening = () => canvasTexture(2048, 1024, (g, w, h) => {
  const sky = g.createLinearGradient(0, 0, 0, h);
  [[0, '#141a45'], [0.35, '#2a2d6b'], [0.6, '#5b4488'], [0.78, '#a85f8c'], [0.9, '#e58a7c'], [1, '#ffb27f']].forEach(([k, c]) => sky.addColorStop(k, c));
  g.fillStyle = sky;
  g.fillRect(0, 0, w, h);
  for (let i = 0; i < 420; i++) {
    const y = noise(i + 11) ** 1.4 * h * 0.7;
    g.fillStyle = `rgba(255,246,224,${(0.25 + noise(i + 5) * 0.75) * (1 - y / h / 0.75)})`;
    g.beginPath(); g.arc(noise(i) * w, y, 0.6 + noise(i + 77) ** 3 * 2, 0, 7); g.fill();
  }
  for (let i = 0; i < 22; i++) { // nuvole sottili, accese da sotto
    g.fillStyle = `rgba(${i % 2 ? '255,170,150' : '120,90,160'},.16)`;
    g.beginPath(); g.ellipse(noise(i + 60) * w, h * (0.5 + noise(i + 90) * 0.34), 150 + noise(i) * 220, 5 + noise(i + 3) * 11, 0, 0, 7); g.fill();
  }
});

/** Chianche: lastre di pietra chiara. La texture copre 8 metri. */
const paving = () => canvasTexture(1024, 1024, (g, w) => {
  g.fillStyle = '#a98f70';
  g.fillRect(0, 0, w, w);
  for (let row = 0; row < 8; row++) for (let i = -1; i < 5; i++) {
    const n = row * 7 + ((i + 5) % 5);
    g.fillStyle = ['#ead8b8', '#e0caa4', '#f0e2c6', '#d8c19a'][Math.floor(noise(n) * 4)];
    g.beginPath(); g.roundRect(i * 204.8 + (row % 2) * 102.4 + 3, row * 128 + 3, 198, 122, 9); g.fill();
  }
}, { repeat: [1 / 8, 1 / 8] });

const bricks = () => canvasTexture(256, 256, (g, w) => {
  g.fillStyle = '#b98a6c';
  g.fillRect(0, 0, w, w);
  for (let r = 0; r < 16; r++) for (let i = -1; i < 8; i++) {
    g.fillStyle = ['#b5573a', '#a94d33', '#bf6343'][Math.floor(noise(r * 9 + ((i + 8) % 8)) * 3)];
    g.fillRect(i * 32 + (r % 2) * 16 + 1, r * 16 + 1, 30, 14);
  }
}, { repeat: [0.4, 0.4] });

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

/** La basilica dietro il paese: facciata a capanna di mattoni, rosoni, due campanili. */
function basilica(parent, x, y, z) {
  const g = at(parent, x, y, z, 0.3);
  const brick = new THREE.MeshStandardMaterial({ map: bricks(), roughness: 0.95 });
  const front = new THREE.Shape([[-6, -9], [-6, 8], [-3, 9.4], [-3, 10.4], [0, 12.6], [3, 10.4], [3, 9.4], [6, 8], [6, -9]].map((p) => new THREE.Vector2(...p)));
  mesh(g, new THREE.ExtrudeGeometry(front, { depth: 9, bevelEnabled: false }), brick, { pos: [0, 0, -8.4] });
  for (const [px, py] of [[-6, 8.4], [-3, 10.6], [0, 12.9], [3, 10.6], [6, 8.4]]) {
    box(g, 0.7, 1.3, 0.8, BRICK, px, py, 0.3);
    mesh(g, new THREE.ConeGeometry(0.5, 0.9, 4), TRIM, { pos: [px, py + 1.05, 0.3], rot: [0, Math.PI / 4, 0] });
  }
  for (const [px, py, r] of [[0, 10, 0.75], [-1.5, 7.9, 0.5], [1.5, 7.9, 0.5]]) {
    mesh(g, G.cyl(r, r, 0.1, 28), LIT, { pos: [px, py, 0.62], rot: [Math.PI / 2, 0, 0], shadow: false });
    mesh(g, G.torus(r, 0.12), TRIM, { pos: [px, py, 0.66] });
  }
  for (const px of [-4.5, 4.5]) box(g, 0.8, 2.4, 0.1, LIT, px, 6, 0.62);
  for (const [px, h] of [[-7.8, 15], [8.4, 11]]) {
    box(g, 1.8, h + 9, 1.8, brick, px, (h - 9) / 2, -3);
    box(g, 0.7, 1.4, 0.1, LIT, px, h - 1.5, -2.06);
    mesh(g, new THREE.ConeGeometry(1.45, 2.4, 4), std(0x9e4a35, 0.9), { pos: [px, h + 1.2, -3], rot: [0, Math.PI / 4, 0] });
  }
}

/** Una casa di pietra: porta, finestre, tetto a terrazza o a cupola, panni stesi. y = dove poggia; sotto continua, per il pendio. */
const WALLS = [0xf6ead2, 0xf3dfc0, 0xf2cfae, 0xe9bfa6, 0xf7f1e4, 0xe6d3b0, 0xcfd6dc].map((c) => std(c, 0.95));
const SHUTTERS = [WOOD, std(0x2f6f9a, 0.7), std(0xa33a2c, 0.75)];
const PANES = [LIT, flat(0xffb65c), std(0x3b3a55, 0.4)];
const LAUNDRY = [YELLOW, RED, WHITE, std(0x6f9fc4, 0.8)];
function house(parent, x, y, z, w, h, d, turn, n) {
  const g = at(parent, x, y, z, turn);
  const wall = WALLS[Math.floor(noise(n) * WALLS.length)];
  const shutter = SHUTTERS[n % 3];
  box(g, w, h + 8, d, wall, 0, h / 2 - 4, -d / 2);
  box(g, w + 0.24, 0.2, d + 0.24, TRIM, 0, h, -d / 2);
  mesh(g, arched(1.15, 2, 0.1), TRIM, { pos: [-w * 0.24, 0, 0] });
  mesh(g, arched(0.85, 1.82, 0.14), shutter, { pos: [-w * 0.24, 0, 0] });
  const floors = Math.max(1, Math.floor((h - 1.2) / 1.75));
  for (let f = 0; f < floors; f++) for (const s of [-1, 1]) {
    if (!f && s < 0) continue; // lì c'è la porta
    const [px, py] = [s * w * 0.24, 1.45 + f * 1.8];
    box(g, 0.86, 1.16, 0.1, TRIM, px, py, 0.02);
    box(g, 0.64, 0.94, 0.12, PANES[Math.floor(noise(n * 7 + f * 3 + s) * 2.6)], px, py, 0.03);
    for (const e of [-1, 1]) box(g, 0.34, 0.98, 0.06, shutter, px + e * 0.56, py, 0.07, e * -0.25);
  }
  const roof = noise(n + 40);
  if (roof < 0.24) mesh(g, new THREE.SphereGeometry(Math.min(w, d) * 0.36, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), WALLS[4], { pos: [0, h, -d / 2] });
  else if (roof < 0.46) { // la terrazza coi panni stesi
    for (const s of [-1, 1]) box(g, 0.07, 1.3, 0.07, IRON, s * w * 0.4, h + 0.7, -d * 0.35);
    box(g, w * 0.8, 0.02, 0.02, WHITE, 0, h + 1.3, -d * 0.35);
    for (let i = 0; i < 4; i++) box(g, w * 0.13, 0.5 + noise(n + i) * 0.35, 0.02, LAUNDRY[(n + i) % 4], (i - 1.5) * w * 0.18, h + 1.02, -d * 0.35);
  } else {
    box(g, w * 0.45, 1.5, d * 0.5, wall, w * 0.16, h + 0.75, -d * 0.55);
    box(g, 0.5, 0.75, 0.1, PANES[n % 2], w * 0.16, h + 0.75, -d * 0.3);
    box(g, 0.34, 1.1, 0.34, TRIM, -w * 0.3, h + 0.5, -d * 0.6);
  }
}

/** Il paese che sale: file di case una sopra l'altra, ai lati della scalinata e dietro il palazzo. */
function town(parent) {
  let n = 0;
  for (const [z, y, x0, x1, h] of [[-8.6, 0, 5.9, 30, 4.3], [-13.4, 3, 6.2, 33, 4.4], [-19.5, 5.6, 6.8, 38, 4.6], [-26, 8.6, 5, 42, 4.6], [-33, 11.6, 2.5, 46, 5]]) for (const s of [-1, 1]) {
    for (let x = x0; x < x1;) {
      const w = 3.1 + noise(++n) * 1.6;
      const px = x + w / 2;
      const slope = y * (1 - (px / 50) ** 2 * 0.9);
      if (!(z > -9 && px > 7.5 && px < 17)) house(parent, s * px, slope + noise(n + 3) * 0.8, z - noise(n + 9) * 1.1, w, h + noise(n + 21) * 1.5, 4.5, s * -0.05 * (px / 10), n);
      x += w + 0.12;
    }
  }
  for (const [x, y, z, h, lean] of [[24, 8, -52, 27, 0.012], [28.4, 8, -50, 15, -0.075]]) { // le due torri della città, una dritta e una no
    const t = at(parent, x, y, z);
    t.rotation.z = lean;
    box(t, 2.7, h, 2.7, BRICK, 0, h / 2, 0);
    box(t, 2.1, 1.7, 2.1, BRICK, 0, h + 0.8, 0);
    for (let i = 0; i < 5; i++) box(t, 0.4, 0.7, 0.1, i % 2 ? LIT : DARK, 0, h - 1.6 - i * 4.4, 1.37);
  }
}

/** La scalinata, coi muretti e i lumi, e il sagrato in cima. */
function stairs(parent) {
  const [n, w, z0, z1] = [20, 7, -6.4, -14.6];
  for (let i = 0; i < n; i++) {
    const y = ((i + 1) * HILL) / n;
    const d = (z0 - z1) / n;
    box(parent, w, y, d + 0.02, i % 2 ? STONE : TRIM, 0, y / 2, z0 - d * (i + 0.5));
  }
  box(parent, 14, HILL, 16, STONE, 0, HILL / 2, z1 - 8);
  for (const s of [-1, 1]) for (let i = 0; i < 5; i++) {
    const [y, z] = [(i * HILL) / 5, z0 - ((i + 0.5) * (z0 - z1)) / 5];
    box(parent, 0.7, y + 1.5, 1.66, STONE, s * (w / 2 + 0.35), (y + 1.5) / 2, z);
    box(parent, 0.84, 0.14, 1.66, TRIM, s * (w / 2 + 0.35), y + 1.55, z);
    for (const q of [0.4, -0.4]) mesh(parent, G.cyl(0.13, 0.1, 0.26, 12), flat(q > 0 ? 0xffb040 : 0xff6a4a), { pos: [s * (w / 2 + 0.35), y + 1.75, z + q], shadow: false });
  }
}

/** Colonna tortile, come nelle facciate del barocco leccese. */
function twisted(parent, x, y, z, h) {
  const geo = new THREE.CylinderGeometry(0.24, 0.27, h, 18, 40);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) { const a = p.getY(i) * 4.6; p.setX(i, p.getX(i) + Math.cos(a) * 0.09); p.setZ(i, p.getZ(i) + Math.sin(a) * 0.09); }
  geo.computeVertexNormals();
  mesh(parent, geo, WHITE, { pos: [x, y + h / 2, z] });
  for (const q of [0.12, h - 0.12]) mesh(parent, G.rbox(0.76, 0.3, 0.76, 0.05), TRIM, { pos: [x, y + q, z] });
}

/** Il palazzo in cima alla scalinata: colonne tortili, balcone, rosone di pietra, guglie. */
function palace(parent, { motto }) {
  const { w, h } = PALACE;
  const g = at(parent, 0, HILL, PALACE.z);
  mesh(g, G.rbox(w, h, 5, 0.05), STONE, { pos: [0, h / 2, -2.5] });
  for (const [y, k] of [[3.35, 0.3], [h, 0.7]]) {
    mesh(g, G.rbox(w + k, 0.32, 5 + k, 0.06), TRIM, { pos: [0, y, -2.5] });
    for (let i = 0; i < 23; i++) box(g, 0.2, 0.24, 0.2, TRIM, (i - 11) * 0.41, y - 0.27, 0.08);
  }
  for (const s of [-1, 1]) for (const x of [2.7, 4.15]) {
    twisted(g, s * x, 0.1, 0.4, 3.1);
    twisted(g, s * x, 3.55, 0.4, h - 3.75);
  }
  // il frontone con volute e rosone, le guglie
  const crest = new THREE.Shape();
  crest.moveTo(-4.4, 0);
  crest.bezierCurveTo(-3.6, 1.5, -2.9, 0.3, -2.3, 1.9);
  crest.bezierCurveTo(-1.5, 3.7, 1.5, 3.7, 2.3, 1.9);
  crest.bezierCurveTo(2.9, 0.3, 3.6, 1.5, 4.4, 0);
  mesh(g, new THREE.ExtrudeGeometry(crest, { depth: 0.5, bevelSize: 0.06, bevelThickness: 0.06 }), STONE, { pos: [0, h + 0.14, -0.5] });
  mesh(g, G.cyl(0.95, 0.95, 0.1, 40), LIT, { pos: [0, h + 1.6, 0.05], rot: [Math.PI / 2, 0, 0], shadow: false });
  for (const r of [0.98, 0.36]) mesh(g, G.torus(r, 0.12), TRIM, { pos: [0, h + 1.6, 0.12] });
  for (let i = 0; i < 12; i++) mesh(g, G.cyl(0.045, 0.045, 0.6, 8), TRIM, { pos: [Math.sin(i * 0.5236) * 0.67, h + 1.6 + Math.cos(i * 0.5236) * 0.67, 0.12], rot: [0, 0, -i * 0.5236] });
  for (const s of [-1, 1]) {
    mesh(g, G.rbox(0.8, 0.8, 0.8, 0.05), TRIM, { pos: [s * 4.5, h + 0.5, -0.2] });
    mesh(g, new THREE.ConeGeometry(0.36, 1.7, 8), STONE, { pos: [s * 4.5, h + 1.7, -0.2] });
    mesh(g, G.sphere(0.2, 16, 12), BRASS, { pos: [s * 4.5, h + 2.65, -0.2] });
  }
  // portone
  mesh(g, arched(2.4, 3.05, 0.16), TRIM);
  mesh(g, arched(1.8, 2.74, 0.1), WOOD, { pos: [0, 0, 0.12] });
  box(g, 0.04, 2.7, 0.03, DARK, 0, 1.35, 0.235);
  for (const s of [-1, 1]) {
    for (const y of [0.6, 1.5]) mesh(g, G.rbox(0.62, 0.7, 0.05, 0.02), std(0x256349, 0.7), { pos: [s * 0.45, y, 0.235] });
    mesh(g, G.torus(0.1, 0.025), BRASS, { pos: [s * 0.17, 1.3, 0.28] });
  }
  // balcone su mensole, con la ringhiera panciuta
  const floor = BALCONY.y - HILL - 0.1;
  mesh(g, G.rbox(4.4, 0.2, 1.9, 0.05), TRIM, { pos: [0, floor, 0.95] });
  for (const x of [-1.8, -0.6, 0.6, 1.8]) mesh(g, limb([[x, floor - 0.8, 0.1], [x, floor - 0.6, 0.5], [x, floor - 0.12, 1.5]], [0.13, 0.2, 0.17], { sides: 10, rings: 10 }), TRIM);
  const rail = (x0, z0, x1, z1, n) => {
    for (let i = 0; i <= n; i++) {
      const [x, z] = [x0 + ((x1 - x0) * i) / n, z0 + ((z1 - z0) * i) / n];
      const [ox, oz] = z0 === z1 ? [0, 0.14] : [Math.sign(x0) * 0.14, 0];
      mesh(g, limb([[x, floor + 0.1, z], [x + ox, floor + 0.32, z + oz], [x, floor + 0.62, z], [x, floor + 0.82, z]], Array(4).fill(0.024), { sides: 5, rings: 7 }), IRON);
    }
    mesh(g, limb([[x0, floor + 0.84, z0], [x1, floor + 0.84, z1]], [0.045, 0.045], { sides: 8, rings: 2 }), IRON);
  };
  rail(-2.1, 1.8, 2.1, 1.8, 14);
  for (const s of [-1, 1]) rail(s * 2.1, 0.15, s * 2.1, 1.8, 5);
  mesh(g, arched(1.9, 2.75, 0.1), TRIM, { pos: [0, floor + 0.1, 0] });
  mesh(g, arched(1.5, 2.52, 0.14), flat(0xffdf9c), { pos: [0, floor + 0.1, 0], shadow: false });
  box(g, 1.7, 1.25, 0.05, YELLOW, 0, floor - 0.15, 2.05);
  box(g, 0.56, 1.26, 0.06, RED, 0, floor - 0.15, 2.05);
  for (const s of [-1, 1]) {
    mesh(g, arched(0.9, 1.7, 0.1), TRIM, { pos: [s * 3.42, 4.6, 0] });
    mesh(g, arched(0.64, 1.45, 0.14), LIT, { pos: [s * 3.42, 4.7, 0], shadow: false });
    mesh(g, arched(0.9, 1.9, 0.1), TRIM, { pos: [s * 3.42, 0.7, 0] });
    mesh(g, arched(0.64, 1.65, 0.14), LIT, { pos: [s * 3.42, 0.8, 0], shadow: false });
  }
  plate(g, label(900, 110, motto, { bg: '#e0c997', fg: '#7a2a1a', size: 62 }), 4.6, 0.5, [0, h - 0.62, 0.02]);
}

/** La pasticceria: una bottega vera, col forno acceso in fondo. */
function shop(parent, name) {
  const g = at(parent, SHOP.x, 0, SHOP.z, SHOP.turn);
  const warm = std(0xf7cf8a, 0.9);
  const wood = std(0x8a5a38, 0.8);
  for (const s of [-1, 1]) box(g, 0.75, 5.4, 4.4, STONE, s * 3.05, 2.7, -2.2);
  box(g, 6.85, 2.3, 4.4, STONE, 0, 4.25, -2.2);
  mesh(g, G.rbox(7.2, 0.3, 4.8, 0.05), TRIM, { pos: [0, 5.45, -2.2] });
  box(g, 5.4, 3.2, 0.1, warm, 0, 1.6, -4.1);
  for (const s of [-1, 1]) box(g, 0.06, 3.2, 4, warm, s * 2.66, 1.6, -2.1);
  box(g, 5.4, 0.05, 4.2, std(0xc98a5a, 0.8), 0, 0.03, -2.1);
  // il forno, a cupola, e gli scaffali
  mesh(g, new THREE.SphereGeometry(1.15, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2), STONE, { pos: [-1.35, 0.95, -3.4] });
  mesh(g, G.cyl(1.15, 1.2, 0.95, 28), BRICK, { pos: [-1.35, 0.47, -3.4] });
  mesh(g, arched(0.95, 0.72, 0.1), DARK, { pos: [-1.35, 0.98, -2.42] });
  mesh(g, arched(0.7, 0.55, 0.1), flat(0xff8a2a), { pos: [-1.35, 1, -2.38], shadow: false });
  for (let r = 0; r < 3; r++) {
    mesh(g, G.rbox(2.3, 0.07, 0.5, 0.01), wood, { pos: [1.35, 1.15 + r * 0.62, -3.8] });
    for (let i = 0; i < 6; i++) pastry(g, 0.42 + i * 0.37, 1.31 + r * 0.62, -3.75, i + r, 0.8);
  }
  mesh(g, G.rbox(5.2, 1, 0.14, 0.05), RED, { pos: [0, 4.55, 0.06] });
  plate(g, label(1000, 180, name, { bg: '#b81f2d', fg: '#ffe7a3', size: 140 }), 5, 0.86, [0, 4.55, 0.14]);
  awning(g, 0, 3.75, 0, 5.6);
  // il banco con la vetrina, fuori
  const c = at(g, 0, 0, 0.7);
  mesh(c, G.rbox(4.6, 0.8, 1, 0.04), WHITE, { pos: [0, 0.4, 0] });
  for (let i = 0; i < 9; i++) mesh(c, G.rbox(0.26, 0.6, 0.04, 0.01), i % 2 ? RED : YELLOW, { pos: [(i - 4) * 0.5, 0.42, 0.5] });
  mesh(c, G.rbox(4.7, 0.06, 1.08, 0.02), wood, { pos: [0, 0.83, 0] });
  [[1, 0.28], [1.32, 0]].forEach(([y, z], r) => {
    if (r) mesh(c, G.rbox(4.4, 0.04, 0.42, 0.01), WHITE, { pos: [0, y - 0.13, z] });
    for (let i = 0; i < 11; i++) for (const dz of [-0.1, 0.12]) pastry(c, (i - 5) * 0.4, y, z + dz, i + r, 0.95);
  });
  mesh(c, G.rbox(4.6, 0.95, 0.95, 0.03), GLASS, { pos: [0, 1.32, 0], shadow: false });
  mesh(c, G.rbox(4.7, 0.05, 1, 0.02), BRASS, { pos: [0, 1.81, 0] });
  // sul tetto, il piatto del pasticciotto gigante
  mesh(g, G.cyl(0.18, 0.3, 0.7, 16), IRON, { pos: [0, 5.9, -1.4] });
}

/** La panchina di una squadra, col tetto di plexiglas: qui c'è chi allena. Sopra, i giorni dall'ultimo esonero; accanto, la macchinetta del caffè. */
function bench(parent, { zerbino, esonero }) {
  const g = at(parent, BENCH.x, 0, BENCH.z, BENCH.turn);
  mesh(g, G.rbox(3.7, BENCH.seat, 1.9, 0.04), std(0x8a5a38, 0.85), { pos: [0, BENCH.seat / 2, 0] });
  const roof = new THREE.CylinderGeometry(1.7, 1.7, 3.6, 28, 1, true, Math.PI * 0.86, Math.PI * 0.62);
  mesh(g, roof.rotateZ(Math.PI / 2), GLASS, { pos: [0, 1, 0.55], shadow: false });
  for (const x of [-1.8, 0, 1.8]) mesh(g, limb(Array.from({ length: 7 }, (_, i) => { const a = 0.1 + i * 0.29; return [x, 1 + Math.sin(a) * 1.7 - 0.18, 0.55 - Math.cos(a) * 1.7]; }), Array(7).fill(0.05), { sides: 8, rings: 18 }), WHITE);
  for (let i = 0; i < 4; i++) {
    const [x, c] = [(i - 1.5) * 0.86, i % 2 ? YELLOW : RED];
    mesh(g, G.rbox(0.74, 0.14, 0.62, 0.05), c, { pos: [x, BENCH.seat + 0.34, -0.2] });
    mesh(g, G.rbox(0.74, 0.95, 0.14, 0.05), c, { pos: [x, BENCH.seat + 0.9, -0.56], rot: [-0.12, 0, 0] });
    box(g, 0.5, 0.3, 0.4, IRON, x, BENCH.seat + 0.14, -0.25);
  }
  // il tabellone: si conta da solo
  const days = Math.max(0, Math.floor((Date.now() - new Date(esonero)) / 864e5));
  mesh(g, G.rbox(3.1, 0.92, 0.16, 0.04), IRON, { pos: [0, 3.22, 0.3] });
  for (const x of [-1.2, 1.2]) box(g, 0.08, 0.4, 0.08, IRON, x, 2.7, 0.25);
  plate(g, canvasTexture(1000, 290, (c, w, h) => {
    c.fillStyle = '#1f7a45';
    c.fillRect(0, 0, w, h);
    c.fillStyle = '#fff';
    c.font = heading(78);
    c.fillText('GIORNI', 40, 92);
    c.fillText('DALL’ULTIMO', 40, 172, 560);
    c.fillText('ESONERO', 40, 252);
    c.fillRect(640, 28, 324, 234);
    c.fillStyle = '#b81f2d';
    c.textAlign = 'center';
    c.font = heading(220);
    c.fillText(days, 802, 224, 290);
  }), 3, 0.84, [0, 3.22, 0.39]);
  mesh(g, new THREE.PlaneGeometry(2.1, 0.92), new THREE.MeshStandardMaterial({ map: label(600, 262, zerbino ?? '', { bg: '#8a6a44', fg: '#2b1c12', size: 82 }), roughness: 1 }), { pos: [0, 0.03, 1.55], rot: [-Math.PI / 2, 0, 0], shadow: false, receive: true });

  const m = at(g, -2.75, 0, -0.2, 0.1);
  mesh(m, G.rbox(1.35, 2.5, 0.95, 0.07), RED, { pos: [0, 1.25, 0] });
  plate(m, canvasTexture(560, 1000, (c, w, h) => {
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
  }), 1.2, 2.22, [0, 1.29, 0.482]);
  mesh(m, G.cyl(0.09, 0.07, 0.17, 18), WHITE, { pos: [0, 0.6, 0.52] });
}

/** Il pozzo da cui si scende dagli stregoni. */
function well(parent) {
  const g = at(parent, WELL.x, 0, WELL.z);
  const { r } = WELL;
  const wall = new THREE.LatheGeometry([[r, -0.2], [r, 0.8], [r + 0.34, 0.8], [r + 0.28, 0.66], [r + 0.26, 0.1], [r + 0.36, 0]].map((p) => new THREE.Vector2(...p)), 36);
  mesh(g, wall, new THREE.MeshStandardMaterial({ color: 0xf3e3c3, roughness: 0.95, side: THREE.DoubleSide }));
  for (let i = 0; i < 10; i++) mesh(g, G.sphere(0.1, 10, 8), TRIM, { pos: [Math.sin(i * 0.628) * (r + 0.27), 0.42, Math.cos(i * 0.628) * (r + 0.27)] });
  mesh(g, limb([[-r - 0.15, 0.7, 0], [-r - 0.1, 2.1, 0], [0, 2.75, 0], [r + 0.1, 2.1, 0], [r + 0.15, 0.7, 0]], Array(5).fill(0.045), { sides: 8, rings: 30 }), IRON);
  for (const s of [-1, 1]) mesh(g, limb(Array.from({ length: 9 }, (_, i) => [s * (0.42 + Math.cos(i * 0.75) * (0.3 - i * 0.03)), 2.3 + Math.sin(i * 0.75) * (0.3 - i * 0.03), 0]), Array(9).fill(0.025), { sides: 6, rings: 24 }), IRON);
  mesh(g, G.torus(0.17, 0.04), IRON, { pos: [0, 2.5, 0] });
}

/** La coppa portata in processione, al posto del santo: portantina, fiori, ceri. */
function float(parent) {
  const wood = std(0x7d5232, 0.7);
  mesh(parent, G.rbox(2.5, 0.22, 1.7, 0.05), wood, { pos: [0, 0.95, 0] });
  mesh(parent, G.rbox(2.6, 0.42, 1.8, 0.05), RED, { pos: [0, 0.68, 0] });
  for (let i = 0; i < 11; i++) mesh(parent, G.sphere(0.12, 12, 8), BRASS, { pos: [(i - 5) * 0.24, 0.47, 0.9] });
  for (const s of [-1, 1]) {
    mesh(parent, G.cyl(0.07, 0.07, 4.6, 10), wood, { pos: [s * 0.85, 0.85, 0], rot: [Math.PI / 2, 0, 0] });
    for (const z of [-0.7, 0.7]) box(parent, 0.12, 0.7, 0.12, wood, s * 1.05, 0.35, z);
  }
  mesh(parent, G.cyl(0.42, 0.6, 0.5, 28), WHITE, { pos: [0, 1.3, 0] });
  mesh(parent, G.cyl(0.52, 0.45, 0.1, 28), BRASS, { pos: [0, 1.58, 0] });
  trophy(parent, 0, 1.62, 0, 2.7);
  const petals = [std(0xffffff, 0.8), std(0xf2c21a, 0.8), std(0xe2445a, 0.8)];
  const leaf = std(0x4f8a4a, 0.9);
  for (let i = 0; i < 46; i++) {
    const a = i * 2.4;
    const q = 0.62 + noise(i) * 0.38;
    mesh(parent, new THREE.IcosahedronGeometry(0.1 + noise(i + 4) * 0.05, 1), i % 4 ? petals[i % 3] : leaf, { pos: [Math.cos(a) * q * 1.12, 1.14 + noise(i + 8) * 0.12, Math.sin(a) * q * 0.72] });
  }
  for (const [x, z] of [[-1.08, 0.68], [1.08, 0.68], [-1.08, -0.68], [1.08, -0.68]]) {
    mesh(parent, G.cyl(0.07, 0.08, 0.85, 12), WHITE, { pos: [x, 1.45, z] });
    mesh(parent, G.sphere(0.09, 10, 8), flat(0xffc65a), { pos: [x, 1.98, z], scale: [0.7, 1.6, 0.7], shadow: false });
  }
}

/** L'Ape del comizio: tre ruote, megafoni sulla cabina e il manifestone sul pianale. Guarda verso -x. */
function ape(parent, { nome, slogan }) {
  const paint = std(0x79c2a4, 0.4);
  const glass = std(0x26324a, 0.15, 0.3);
  const cab = new THREE.Shape();
  cab.moveTo(-1.55, 0.42); cab.quadraticCurveTo(-1.75, 1.25, -1.3, 1.45); cab.lineTo(-0.98, 2.2); cab.quadraticCurveTo(-0.9, 2.42, -0.6, 2.42); cab.lineTo(0.15, 2.42); cab.lineTo(0.15, 0.42);
  mesh(parent, new THREE.ExtrudeGeometry(cab, { depth: 1.7, bevelSize: 0.08, bevelThickness: 0.08, bevelSegments: 3 }), paint, { pos: [-1.1, 0, -0.85] });
  const door = new THREE.Shape([[-1.08, 1.5], [-0.82, 2.15], [-0.08, 2.15], [-0.08, 1.5]].map((p) => new THREE.Vector2(...p)));
  for (const s of [-1, 1]) mesh(parent, new THREE.ExtrudeGeometry(door, { depth: 0.02, bevelEnabled: false }), glass, { pos: [-1.1, 0, s > 0 ? 0.92 : -0.94] });
  mesh(parent, G.rbox(0.05, 0.78, 1.4, 0.02), glass, { pos: [-2.33, 1.84, 0], rot: [0, 0, -0.41] });
  mesh(parent, G.sphere(0.2, 20, 14), flat(0xfff0b8), { pos: [-2.72, 1.1, 0], shadow: false });
  mesh(parent, G.torus(0.21, 0.04), BRASS, { pos: [-2.74, 1.1, 0], rot: [0, Math.PI / 2, 0] });
  mesh(parent, G.rbox(0.5, 0.2, 0.7, 0.09), paint, { pos: [-2.55, 0.62, 0] });
  const tyre = std(0x232228, 0.9);
  for (const [x, z, r] of [[-2.45, 0, 0.36], [1.1, 0.85, 0.42], [1.1, -0.85, 0.42]]) {
    mesh(parent, G.cyl(r, r, 0.26, 28), tyre, { pos: [x, r, z], rot: [Math.PI / 2, 0, 0] });
    mesh(parent, G.cyl(r * 0.5, r * 0.5, 0.29, 20), WHITE, { pos: [x, r, z], rot: [Math.PI / 2, 0, 0] });
  }
  // il pianale coi drappi tricolori
  mesh(parent, G.rbox(3.7, 0.14, 2, 0.03), std(0xa87048, 0.8), { pos: [0.85, APE.bed - 0.07, 0] });
  mesh(parent, G.rbox(3.5, 0.3, 1.5, 0.04), DARK, { pos: [0.85, APE.bed - 0.28, 0] });
  for (let i = 0; i < 9; i++) mesh(parent, G.sphere(0.21, 14, 10), [std(0x3fae4f, 0.7), WHITE, RED][i % 3], { pos: [0.85 + (i - 4) * 0.42, APE.bed - 0.16, 1.02], scale: [1, 1.4, 0.25] });
  for (const s of [-1, 1]) { // i megafoni e le casse
    mesh(parent, G.cyl(0.34, 0.07, 0.55, 24), WHITE, { pos: [-1.6, 2.86, s * 0.42], rot: [0, 0, Math.PI / 2 - 0.1] });
    mesh(parent, G.cyl(0.06, 0.06, 0.3, 8), IRON, { pos: [-1.35, 2.6, s * 0.42] });
  }
  mesh(parent, G.rbox(0.6, 1.05, 0.5, 0.04), IRON, { pos: [2.3, APE.bed + 0.53, 0.55] });
  for (const [y, r] of [[0.33, 0.19], [0.78, 0.11]]) mesh(parent, G.cyl(r, r, 0.03, 24), std(0x6b6b70, 0.5), { pos: [2.3, APE.bed + y, 0.81], rot: [Math.PI / 2, 0, 0] });
  // il manifestone
  for (const s of [-1, 1]) mesh(parent, G.cyl(0.06, 0.06, POSTER.y + POSTER.h / 2 - APE.bed, 10), IRON, { pos: [0.85 + s * 1.5, (POSTER.y + POSTER.h / 2 + APE.bed) / 2, -0.75] });
  mesh(parent, G.rbox(POSTER.w + 0.16, POSTER.h + 0.16, 0.1, 0.03), WHITE, { pos: [0.85, POSTER.y, -0.64] });
  plate(parent, canvasTexture(1050, 710, (g, cw, ch) => {
    g.fillStyle = '#3fae4f';
    g.fillRect(0, 0, cw, ch);
    ['#e2342b', '#f58a1f', '#f7d92e', '#37a34a', '#2f62c9', '#7a3f9d'].forEach((c, i) => { // la cravatta come simbolo
      g.fillStyle = c;
      g.beginPath(); g.moveTo(cw, i * 60 - 40); g.lineTo(cw, i * 60 + 20); g.lineTo(cw - 420 + i * 60, 0); g.lineTo(cw - 480 + i * 60, 0); g.fill();
    });
    g.fillStyle = '#7a2440';
    g.fillRect(0, ch - 190, cw, 190);
    g.fillStyle = '#fff';
    g.font = heading(128);
    slogan.split('\n').forEach((l, i) => g.fillText(l, 50, 240 + i * 130, cw - 100));
    g.fillStyle = '#ffd23f';
    g.font = heading(96);
    g.fillText(nome, 50, ch - 62, 640);
    g.fillStyle = '#fff';
    g.beginPath(); g.arc(cw - 150, ch - 130, 100, 0, 7); g.fill();
    g.strokeStyle = '#b81f2d';
    g.lineWidth = 26;
    g.beginPath(); g.moveTo(cw - 205, ch - 185); g.lineTo(cw - 95, ch - 75); g.moveTo(cw - 95, ch - 185); g.lineTo(cw - 205, ch - 75); g.stroke();
  }), POSTER.w, POSTER.h, [0.85, POSTER.y, -0.57]);
}

/** La cassa armonica, il palco tondo della banda: ci suona il televisore. */
function bandstand(parent, name, risultati) {
  const g = at(parent, STAND.x, 0, STAND.z);
  mesh(g, G.cyl(3.1, 3.3, 0.9, 8), STONE, { pos: [0, 0.45, 0] });
  mesh(g, G.cyl(3.25, 3.25, 0.14, 8), TRIM, { pos: [0, 0.95, 0] });
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const [x, z] = [Math.sin(a) * 2.75, Math.cos(a) * 2.75];
    if (i && i < 7) mesh(g, G.cyl(0.09, 0.11, 4, 12), WHITE, { pos: [x, 3, z] }); // davanti no: coprirebbero lo schermo
    mesh(g, G.sphere(0.16, 12, 10), BRASS, { pos: [x, 5, z] });
    const b = a + Math.PI / 8;
    const arch = at(g, Math.sin(b) * 2.55, 4.75, Math.cos(b) * 2.55, b);
    mesh(arch, G.torus(0.95, 0.07, Math.PI), i % 2 ? YELLOW : RED, { pos: [0, -0.75, 0] });
    if (i === 0 || i === 7 || i === 6) continue; // aperta verso la piazza
    for (let k = 0; k < 6; k++) box(arch, 0.05, 0.8, 0.05, WHITE, (k - 2.5) * 0.34, -3.35, 0);
    box(arch, 2, 0.08, 0.1, WHITE, 0, -2.95, 0);
  }
  mesh(g, G.cyl(3.05, 3.05, 0.35, 8), WHITE, { pos: [0, 5.2, 0] });
  const dome = [[2.95, 0], [3, 0.35], [2.4, 1.25], [1.2, 1.95], [0.45, 2.5], [0.12, 3.3], [0, 3.4]];
  for (let i = 0; i < 16; i++) mesh(g, new THREE.LatheGeometry(dome.map((p) => new THREE.Vector2(...p)), 3, (i / 16) * Math.PI * 2, Math.PI / 8), i % 2 ? YELLOW : RED, { pos: [0, 5.35, 0] });
  mesh(g, G.sphere(0.24, 16, 12), BRASS, { pos: [0, 8.85, 0] });
  // il televisore a tubo, con le antenne
  const t = at(g, 0, 0, 1.2, TV.turn);
  mesh(t, G.rbox(2.6, 0.75, 1.2, 0.05), std(0x7d5232, 0.7), { pos: [0, 1.36, -0.3] });
  mesh(t, G.rbox(TV.w + 0.5, TV.h + 0.45, 1.3, 0.16), std(0x9c3b2a, 0.5), { pos: [0, TV.y, -0.5] });
  mesh(t, G.rbox(TV.w + 0.16, TV.h + 0.16, 0.1, 0.05), IRON, { pos: [0, TV.y, 0.15] });
  plate(t, seasonScreen(name, risultati), TV.w, TV.h, [0, TV.y, 0.21]);
  for (const s of [-1, 1]) mesh(t, limb([[0, TV.y + 1.3, -0.5], [s * 0.7, TV.y + 1.95, -0.5]], [0.03, 0.02], { sides: 6, rings: 2 }), BRASS);
}

/** Il portico di mattoni della città vera: da lì si entra. */
function portico(parent) {
  const front = new THREE.Shape([[-16, 0], [16, 0], [16, 9], [-16, 9]].map((p) => new THREE.Vector2(...p)));
  for (const x of [-10, -5, 0, 5, 10]) {
    const hole = new THREE.Path();
    hole.moveTo(x - 1.95, 0.01); hole.lineTo(x - 1.95, 3.4); hole.absarc(x, 3.4, 1.95, Math.PI, 0, true); hole.lineTo(x + 1.95, 0.01);
    front.holes.push(hole);
  }
  mesh(parent, new THREE.ExtrudeGeometry(front, { depth: 1, bevelEnabled: false }), new THREE.MeshStandardMaterial({ map: bricks(), roughness: 0.95 }), { pos: [0, 0, ENTRANCE - 4] });
  for (const s of [-1, 1]) for (let i = 0; i < 6; i++) house(parent, s * 8.6, 0, 40 - i * 4.4, 4.3, 5 + noise(i + s) * 2, 4, s * -Math.PI / 2, 300 + i * 2 + s);
}

/** Costruisce borgo e grotta; ritorna spots, shots (come in hq.js) e update(t, camera, actors). */
export function buildVillage(scene, data, sun) {
  Object.assign(sun.shadow.camera, { left: -20, right: 20, top: 18, bottom: -14, far: 60 });
  sun.shadow.mapSize.setScalar(matchMedia('(pointer: coarse)').matches ? 2048 : 4096); // meno memoria sui telefoni
  scene.add(sun.target);
  const sky = scene.children.find((o) => o.isHemisphereLight);
  scene.fog = new THREE.Fog(0x4f3f86, 24, 95);

  const square = new THREE.Group(); // fuori; la grotta sta in un altro gruppo, e se ne vede uno alla volta
  scene.add(square);
  const still = new THREE.Group();
  const floor = new THREE.Shape([[-60, 24], [60, 24], [60, -70], [-60, -70]].map((p) => new THREE.Vector2(...p)));
  floor.holes.push(new THREE.Path().absarc(WELL.x, -WELL.z, WELL.r, 0, Math.PI * 2));
  mesh(still, new THREE.ShapeGeometry(floor, 32), new THREE.MeshStandardMaterial({ map: paving(), roughness: 0.6 }), { rot: [-Math.PI / 2, 0, 0] }).castShadow = false;
  mesh(square, new THREE.PlaneGeometry(420, 170), new THREE.MeshBasicMaterial({ map: evening(), toneMapped: false, fog: false }), { pos: [0, 58, -130], shadow: false });
  basilica(still, -19, 13, -43);
  town(still);
  stairs(still);
  palace(still, data);
  shop(still, data.bar);
  bench(still, data);
  well(still);
  bandstand(still, data.tv, data.risultati);
  portico(still);
  table(still, -11.4, 1.3);
  cactus(still, -14.6, -0.6, 1.2);
  cactus(still, 5.2, -5.2, 0.7);
  cactus(still, -5.1, -5.4, 0.8);
  olive(still, 15.6, -0.4);
  mergeStatic(still, { deep: true });
  square.add(still);

  // le luminarie: la galleria d'ingresso, i portali sulla scalinata, il rosone sopra i tetti, la scritta, i fili da un tetto all'altro
  const art = luminarie();
  const { oro, rosso, blu, verde } = art.PALETTE;
  for (const z of [38, 32, 26]) art.gate(0, 0, z, { r: 4.6, spring: 4.6, crown: 0, colors: z === 32 ? blu : oro, accent: z === 32 ? oro : rosso });
  art.gate(0, 0, -6.1, { r: 4.35, spring: 5, crown: 0, foot: 0.3 });
  art.gate(0, 1, -8.7, { r: 4.1, spring: 4.8, crown: 0, lace: false, colors: blu, accent: oro });
  art.gate(0, 3.6, -14.3, { r: 3.85, spring: 3.9, crown: 0, lace: false, colors: rosso, accent: oro });
  art.rose(0, 20, -29, 5.4);
  art.word(data.insegna, 0, 16.4, PALACE.z + 0.4, 1.6, 4.4);
  const s = art.sheet(STAND.x, 5.25, STAND.z);
  for (let i = 0; i < 16; i++) { // i costoloni della cupola
    const a = (i / 16) * Math.PI * 2;
    if (Math.cos(a) > -0.3) s.stroke([[3, 0.2], [2.45, 1.42], [1.25, 2.14], [0.5, 2.7], [0.16, 3.4]].map(([r, y]) => [Math.sin(a) * r, y]), i % 2 ? oro : rosso, { step: 0.34, width: 0.01, size: 0.3 });
  }
  art.wire([-14.5, 5.8, -2.4], [-5.6, 7.2, -6.1], 0.9);
  art.wire([5.6, 7.2, -6.1], [STAND.x - 1, 8.6, STAND.z + 1], 1.1);
  art.wire([-13, 5.8, 0], [STAND.x + 1, 7.4, STAND.z + 2.6], 1.5);
  const lights = art.build(square);

  // la luce delle luminarie sul selciato
  const halo = glowMap();
  const pools = [[0, -4, 13, 0xffb648], [-9, -1, 12, 0xff8a4a], [11, -2.5, 12, 0xff6a5a], [0, 4.5, 15, 0xff9a5a], [7, 2.5, 9, 0x6a8aff], [-4, 1.5, 9, 0xff6fb0], [0, 26, 22, 0xffb648], [0, 14, 22, 0xff8a6a]].map(([x, z, d, color]) =>
    mesh(square, new THREE.PlaneGeometry(d, d * 0.8), new THREE.MeshBasicMaterial({ map: halo, color, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }), { pos: [x, 0.02, z], rot: [-Math.PI / 2, 0, 0], shadow: false }));
  const air = [[0, 8, -8, 24, 0xff9a4a, 0.3], [0, 20, -28, 24, 0xff7a6a, 0.34], [-11, 4, -2, 13, 0xffa04a, 0.24], [STAND.x, 6, STAND.z + 2, 14, 0xff6a5a, 0.24]].map(([x, y, z, size, color, opacity]) => { // il chiarore nell'aria
    const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: halo, color, transparent: true, opacity: 0, depthWrite: false, fog: false, blending: THREE.AdditiveBlending }));
    m.position.set(x, y, z);
    m.scale.setScalar(size);
    square.add(m);
    return { m, opacity };
  });
  const boom = fireworks(square, [[-15, 30, -52], [13, 33, -56], [-4, 37, -60], [24, 27, -50], [-28, 34, -58]]);

  const cup = at(square, 0, 0, -3.6);
  float(cup);
  mergeStatic(cup);
  const van = at(square, APE.x, 0, APE.z, APE.turn);
  ape(van, data.candidato);
  mergeStatic(van);
  const roof = from(SHOP, 0, 6.6, -1.4);
  const giant = at(square, roof.x, roof.y, roof.z, SHOP.turn);
  mesh(giant, G.cyl(1.7, 1.3, 0.12, 40), WHITE, { pos: [0, -0.28, 0] });
  mesh(giant, G.sphere(1, 40, 24), CRUST[1], { pos: [0, 0.18, 0], scale: [1.5, 0.62, 1.05] });
  mesh(giant, G.sphere(0.42, 20, 12), std(0xffe08a, 0.4), { pos: [1.22, 0.24, 0.1], scale: [0.7, 0.55, 0.9] }); // la crema che esce
  const arm = lostArm(square, { x: WELL.x, y: 0.75, z: WELL.z }, 0x4b2a7a, 0xd0a04c);

  const puffs = (parent, list) => list.flatMap(([x, y, z, size, rise, color, n]) => Array.from({ length: n }, (_, i) => {
    const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: halo, color, transparent: true, depthWrite: false }));
    parent.add(m);
    return { m, x, y, z, size, rise, k0: i / n };
  }));
  const pipe = from(APE, 2.9, 0.4, 0.5);
  const oven = from(SHOP, -1.9, 5.6, -3.4);
  const smoke = [...puffs(square, [[WELL.x, 0.6, WELL.z, 1.1, 1.9, 0x9dff7a, 5], [pipe.x, pipe.y, pipe.z, 0.5, 1, 0xd8d4e0, 4], [oven.x, oven.y, oven.z, 1, 3.2, 0xf0dccb, 4]])];

  const cave = buildCave(scene, data, { halo, puffs });

  // sei luci in tutto: si spostano fra piazza e grotta, così il numero non cambia mai
  const LAMPS = [[[0xffb050, 60, 0, 4.4, -2.4, 17], [0xffc070, 34, -10.4, 2.6, -3.2, 9], [0xff8a5a, 40, 11.5, 4.4, -2.2, 13], [0xffc878, 70, 0, 9.5, -12.5, 19], [0x7dff6a, 12, WELL.x, 0.9, WELL.z, 5], [0xffb878, 95, 0, 6.5, 7, 24]], cave.lamps];
  const lamps = LAMPS[0].map(() => { const l = new THREE.PointLight(0xffffff, 1, 10, 1.7); scene.add(l); return l; });
  let below = null;
  function move(down) { // luce, ombre e nebbia del luogo in cui si è
    below = down;
    lamps.forEach((l, i) => { const [color, , x, y, z, far] = LAMPS[+down][i]; l.color.setHex(color); l.position.set(x, y, z); l.distance = far; });
    sun.color.setHex(down ? 0xffc890 : 0xd6ccff);
    sun.target.position.set(down ? CAVE.x : 0, down ? CAVE.y : 0, down ? CAVE.z : -4);
    sun.position.copy(sun.target.position).add(down ? v(-4, 13, 11) : v(-9, 17, 15));
    sun.intensity = down ? 0.75 : 0.62;
    sky.intensity = down ? 0.42 : 0.44;
    scene.environmentIntensity = down ? 0.16 : 0.2;
    sky.color.setHex(down ? 0xffd9b0 : 0x8a96ff);
    sky.groundColor.setHex(down ? 0x5a3550 : 0xa0604f);
    scene.fog.color.setHex(down ? 0x1c1220 : 0x4f3f86);
    scene.fog.near = down ? 18 : 24;
    scene.fog.far = down ? 46 : 95;
  }

  let begun = null;
  return {
    spots: [
      ['pozzo', v(WELL.x, 1.1, WELL.z), 1.35, 1.3],
      ['pastries', from(SHOP, 0, 1.6, 0.9), 2.4, 1.4],
      ['palace', v(0, HILL + 1.4, PALACE.z + 0.3), 1.3, 1.4],
      ['posters', from(APE, 0.85, POSTER.y, -0.6), POSTER.w / 2, POSTER.h / 2],
      ['tv', v(STAND.x, TV.y, STAND.z + 1.4), TV.w / 2, TV.h / 2],
      ['festa', v(0, 2.3, -3.6), 1.1, 0.9],
      ...cave.spots,
    ],
    shots: {
      pastries: { pos: from(SHOP, 0.6, 2.7, 6.4), look: from(SHOP, 0, 1.7, 0), half: 2.8 },
      palace: { pos: v(0, HILL + 3.6, -7), look: v(0, HILL + 2.9, PALACE.z), half: 3.4 },
      posters: { pos: from(APE, -0.4, 4.6, 6.2), look: from(APE, 0.7, POSTER.y - 0.7, -0.6), half: 2.6 },
      tv: { pos: v(STAND.x - 3, 3.6, STAND.z + 7.4), look: v(STAND.x, TV.y + 0.1, STAND.z + 1.4), half: 2.5 },
      ...cave.shots,
    },
    update(t, camera, actors) {
      const y = camera?.position.y ?? 0;
      if ((y < -10) !== below) move(y < -10);
      square.visible = y > -22;
      cave.root.visible = y < 0.7;
      const { talking, k, beat } = dance(actors);

      begun ??= t;
      const on = STILL ? 1 : THREE.MathUtils.smootherstep((t - begun) / 4.6, 0, 1); // si accendono mentre si arriva
      lights({ time: t, festa: STILL ? 0 : k, wave: STILL ? -999 : ENTRANCE - 3 - on * 92 });
      const power = STILL ? 1 : THREE.MathUtils.smoothstep(t - begun, 1.4, 4.6);
      const flash = 1 + k * 0.5 * Math.cos(beat * Math.PI * 2);
      pools.forEach((m, i) => { m.material.opacity = 0.24 * power * flash * (1 + 0.12 * Math.sin(t * 1.3 + i * 2)); });
      air.forEach(({ m, opacity }) => { m.material.opacity = opacity * power * flash; });
      lamps.forEach((l, i) => { l.intensity = LAMPS[+below][i][1] * (below ? 1 + 0.1 * Math.sin(t * (5 + i) + i) : (0.25 + 0.75 * power) * flash); });
      if (y > -10) boom(t, k > 0.5);
      arm(t);
      cup.position.y = Math.abs(Math.sin(t * 1.2)) * 0.05 + k * Math.abs(Math.sin(beat * Math.PI)) * 0.16;
      cup.rotation.z = Math.sin(t * 1.2) * 0.012 + k * Math.sin(beat * Math.PI) * 0.05;
      van.position.y = Math.abs(Math.sin(t * 17)) * 0.014 + k * Math.abs(Math.sin(beat * Math.PI)) * 0.1; // il motore acceso
      giant.rotation.y = t * 0.45;
      smoke.concat(cave.smoke).forEach(({ m, x, y: y0, z, size, rise, k0 }, i) => {
        const q = (t * 0.16 + k0) % 1;
        m.position.set(x + Math.sin(q * 5 + i * 2) * size * 0.35, y0 + q * rise, z);
        m.scale.setScalar(size * (0.6 + q * 1.3));
        m.material.opacity = 0.42 * Math.sin(q * Math.PI);
      });
      cave.update(t, actors, { talking, k, beat });
    },
  };
}

/** Chi balla quando suona la pizzica: saltelli a tempo, un giro ogni quattro passi. Se qualcuno parla la festa si ferma. */
function dance(actors = []) {
  const talking = document.body.classList.contains('talking');
  if (talking) stopPizzica();
  const { k, beat } = pizzica();
  actors.forEach((a, i) => {
    a.floor ??= a.group.position.y;
    a.act = 0;
    if (STILL) return;
    a.group.position.y = a.floor + (a.look.standing ? 0.24 : 0.06) * k * Math.abs(Math.sin(beat * Math.PI));
    if (!k || !a.look.standing || a.busy) return;
    a.act = k;
    const spin = THREE.MathUtils.smoothstep((beat + i) % 4, 2.6, 4) * Math.PI * 2 * (i % 2 ? 1 : -1);
    a.group.rotation.y = (a.turn ?? 0) + spin + Math.sin(beat * Math.PI) * 0.3 * k;
  });
  return { talking, k: STILL ? 0 : k, beat };
}
