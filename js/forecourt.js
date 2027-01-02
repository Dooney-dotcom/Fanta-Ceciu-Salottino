import * as THREE from 'three';
import { std, flat, vinyl, mesh, G, canvasTexture, mergeStatic } from './toon.js';
import { label, plate } from './garden.js';
import { heading } from './studio.js';
import { makeMini } from './pedina.js';
import { limb } from './sculpt.js';
import { glow } from './summit.js';
import { at, noise } from './village.js';

// Davanti e sotto lo stadio: il piazzale coi portici di mattoni, il furgone dei panini e i tifosi che entrano; poi il tunnel,
// con i due spogliatoi ai lati e in fondo la luce del campo; dalla porta a destra si va in sala stampa.
export const TUNNEL = { z: -37 };
export const PRESS = { x: 32, y: 0.5, z: -33.4 }; // dove stanno gli allenatori, sulla pedana
const DOOR = [-25.5, -32.5]; // il passaggio fra tunnel e sala stampa
export const TRUCK = { x: -10.5, z: -4.6 };
const FRONT = -14; // la facciata
const ROOM = { x: 15, z0: -19, z1: -46, h: 6.3, mouth: 4.4 };
const BRICK = canvasTexture(256, 256, (g, w, h) => {
  g.fillStyle = '#8a4a36';
  g.fillRect(0, 0, w, h);
  for (let y = 0; y < 16; y++) for (let x = -1; x < 8; x++) {
    g.fillStyle = ['#b5654a', '#ab5b42', '#bd6f52', '#a4563f', '#b8694c'][Math.floor(noise(y * 17 + x) * 5)];
    g.fillRect(x * 32 + (y % 2) * 16 + 1, y * 16 + 1, 30, 14);
  }
}, { repeat: [0.25, 0.25] });
const WALL = new THREE.MeshStandardMaterial({ map: BRICK, roughness: 0.95 });
const STONE = std(0xd9cdb8, 0.9);
const WARM = flat(0xffd391);
const STEEL = std(0x8b939f, 0.4, 0.5);
const DARK = std(0x22252f, 0.8);
const WHITE = std(0xf4f2ec, 0.8);
const RED = vinyl({ color: 0xc3302f, roughness: 0.5 });

const hole = (x, y, w, h) => { // un arco: dritto fino a h, poi tondo
  const p = new THREE.Path();
  p.moveTo(x - w / 2, y);
  p.lineTo(x - w / 2, y + h);
  p.absarc(x, y + h, w / 2, Math.PI, 0, true);
  p.lineTo(x + w / 2, y);
  p.closePath();
  return p;
};

function facade(parent, insegna) {
  const g = at(parent, 0, 0, FRONT);
  const wall = new THREE.Shape([[-46, 0], [46, 0], [46, 12.2], [-46, 12.2]].map((p) => new THREE.Vector2(...p)));
  const bays = Array.from({ length: 13 }, (_, i) => (i - 6) * 6.6);
  for (const x of bays) {
    wall.holes.push(hole(x, 0.01, x ? 4.1 : 5, x ? 3.4 : 3.7), hole(x, 8.1, 2.3, 1.4));
  }
  mesh(g, new THREE.ExtrudeGeometry(wall, { depth: 1.1, bevelEnabled: false, curveSegments: 16 }), WALL, { pos: [0, 0, -1.1] });
  mesh(g, G.rbox(92, 0.5, 1.9, 0.08), STONE, { pos: [0, 7.1, -0.3] });
  mesh(g, G.rbox(92, 0.7, 2.1, 0.08), STONE, { pos: [0, 12.5, -0.3] });
  mesh(g, new THREE.PlaneGeometry(92, 3.4), flat(0xe9a65c), { pos: [0, 9.6, -2], shadow: false }); // le finestre sopra, accese
  // sotto i portici: intonaco caldo, volte e lampioni
  const plaster = std(0xe0b27c, 0.95);
  for (const s of [-1, 1]) mesh(g, G.rbox(43, 7, 0.3, 0.02), plaster, { pos: [s * 24.4, 3.5, -5] });
  mesh(g, G.rbox(92, 0.3, 5, 0.02), std(0xc99c6a, 0.95), { pos: [0, 6.7, -2.6] });
  mesh(g, G.rbox(92, 0.12, 5.6, 0.02), std(0x8d7c70, 0.9), { pos: [0, 0.03, -2.4] });
  for (const x of bays) {
    for (const s of [-1, 1]) mesh(g, G.rbox(0.5, 0.45, 1.5, 0.05), STONE, { pos: [x + s * (x ? 2.3 : 2.75), x ? 3.4 : 3.7, -0.45] });
    if (!x) continue;
    mesh(g, G.cyl(0.02, 0.02, 0.9, 6), DARK, { pos: [x, 6.1, -2.4], shadow: false });
    mesh(g, G.sphere(0.24, 16, 12), flat(0xfff0c9), { pos: [x, 5.6, -2.4], shadow: false });
  }
  // i tornelli, nell'arco grande
  for (const x of [-1.6, 0, 1.6]) {
    mesh(g, G.rbox(0.3, 1.1, 1.3, 0.06), STEEL, { pos: [x, 0.55, -1.8] });
    for (let k = 0; k < 3; k++) mesh(g, G.capsule(0.035, 0.7), STEEL, { pos: [x + 0.45, 0.85, -1.5], rot: [(k * Math.PI * 2) / 3, 0, Math.PI / 2 - 0.35] });
  }
  plate(g, label(1500, 190, insegna, { bg: '#16203f', fg: '#ffd45c', size: 138 }), 14.2, 1.8, [0, 8.6, 1.16]);
  mesh(g, G.rbox(14.7, 2.2, 0.24, 0.1), DARK, { pos: [0, 8.6, 1] });
  for (const s of [-1, 1]) for (let i = 0; i < 12; i++) mesh(g, G.sphere(0.09, 8, 6), flat(0xfff2c0), { pos: [(i - 5.5) * 1.25, 8.6 + s * 1.02, 1.17], shadow: false });
  plate(g, label(300, 90, 'INGRESSO', { bg: '#2a7a4b', fg: '#ffffff', size: 62 }), 2.6, 0.78, [0, 6.45, 0.75]);
  mergeStatic(g, { deep: true });
}

/** La torre, dal piazzale: la cima è un posto a parte (torre.js). */
export const TOWER = { x: 17.5, z: -14.5, h: 42, half: 4.2 };
function tower(parent) {
  const g = at(parent, TOWER.x, 0, TOWER.z);
  const { h, half } = TOWER;
  mesh(g, new THREE.BoxGeometry(half * 2, h - 0.4, half * 2), WALL, { pos: [0, h / 2 - 0.2, 0] });
  for (const y of [7.1, 12.5, 22, 32, h - 0.7]) mesh(g, G.rbox(half * 2 + 0.7, 0.6, half * 2 + 0.7, 0.08), STONE, { pos: [0, y, 0] });
  for (const y of [13.6, 23.2, 33.2]) for (const x of [-1.9, 1.9]) mesh(g, new THREE.ShapeGeometry(new THREE.Shape(hole(0, 0, 1.5, 5).getPoints(14))), y > 20 ? WARM : flat(0xffbf70), { pos: [x, y, half + 0.03], shadow: false });
  mesh(g, new THREE.ShapeGeometry(new THREE.Shape(hole(0, 0, 2.3, 3.2).getPoints(14))), std(0x3b2a25, 0.9), { pos: [0, 0.05, half + 0.04], shadow: false });
  plate(g, label(420, 120, 'ALLA TORRE', { bg: '#16203f', fg: '#ffd45c', size: 70 }), 3.4, 0.97, [0, 5.4, half + 0.06]);
  mergeStatic(g);
}

function truck(parent, menu) {
  const g = at(parent, TRUCK.x, 0, TRUCK.z, 0.16);
  const body = vinyl({ color: 0xf2b43a, roughness: 0.5 });
  mesh(g, G.rbox(6.6, 3.3, 2.6, 0.28), body, { pos: [0, 2.25, 0] });
  mesh(g, G.rbox(6.64, 0.7, 2.64, 0.2), RED, { pos: [0, 0.95, 0] });
  mesh(g, G.rbox(1.5, 2.3, 2.4, 0.3), body, { pos: [-3.8, 1.75, 0] });
  mesh(g, G.rbox(0.1, 1, 1.9, 0.04), std(0x9fd0e6, 0.15), { pos: [-4.52, 2.2, 0] });
  for (const x of [-3.4, 2.2]) { mesh(g, G.cyl(0.55, 0.55, 0.35, 28), DARK, { pos: [x, 0.55, 1.25], rot: [Math.PI / 2, 0, 0] }); mesh(g, G.cyl(0.25, 0.25, 0.37, 20), STEEL, { pos: [x, 0.55, 1.26], rot: [Math.PI / 2, 0, 0] }); }
  mesh(g, G.rbox(4.2, 1.45, 0.1, 0.03), flat(0xffe3ab), { pos: [0.6, 2.75, 1.28], shadow: false }); // lo sportello, illuminato
  for (const [x, h] of [[-0.9, 0.5], [-0.5, 0.65], [0.1, 0.4], [1.4, 0.6], [1.8, 0.45]]) mesh(g, G.cyl(0.11, 0.13, h, 14), [RED, flat(0xf0c33a), WHITE][Math.floor(h * 10) % 3], { pos: [x, 2.28 + h / 2, 1.42] });
  mesh(g, G.rbox(4.4, 0.12, 0.7, 0.04), STEEL, { pos: [0.6, 2.05, 1.5] });
  for (let i = 0; i < 8; i++) mesh(g, G.rbox(0.56, 0.08, 1.5, 0.03), i % 2 ? WHITE : RED, { pos: [-1.35 + i * 0.56, 3.72, 1.9], rot: [0.32, 0, 0] });
  for (let i = 0; i < 9; i++) mesh(g, G.sphere(0.09, 10, 8), flat(0xfff2c0), { pos: [-1.35 + i * 0.49, 3.42, 2.64], shadow: false });
  // il panino gigante sul tetto
  for (const [y, k, c] of [[4.25, 1, 0xd99a4a], [4.52, 0.95, 0x7a3a24], [4.66, 1.02, 0x5aa845], [4.86, 1, 0xe0a654]]) mesh(g, G.capsule(0.42 * k, 1.6), std(c, 0.8), { pos: [0.6, y, 0], rot: [0, 0, Math.PI / 2], scale: [y > 4.8 ? 0.75 : 0.42, 1, 1.1] });
  const board = canvasTexture(420, 560, (c, w, h) => {
    c.fillStyle = '#20302a'; c.fillRect(0, 0, w, h);
    c.strokeStyle = '#a8763f'; c.lineWidth = 22; c.strokeRect(0, 0, w, h);
    c.fillStyle = '#ffd45c'; c.font = heading(64); c.textAlign = 'center'; c.fillText('OGGI', w / 2, 90);
    c.fillStyle = '#f4f2ec'; c.textAlign = 'left';
    menu.slice(0, 5).forEach(({ nome, prezzo }, i) => { c.font = heading(32); c.fillText(nome, 40, 165 + i * 78, 250); c.fillText(prezzo, 310, 165 + i * 78, 80); });
  });
  plate(g, board, 1.5, 2, [3.9, 1.25, 1.9], [-0.14, -0.1, 0]);
  mesh(g, G.rbox(1.55, 2.05, 0.08, 0.02), DARK, { pos: [3.9, 1.24, 1.84], rot: [-0.14, -0.1, 0] });
  mergeStatic(g, { deep: true });
  const map = glow([[0, 'rgba(255,250,240,.5)'], [1, 'rgba(255,250,240,0)']]);
  return Array.from({ length: 5 }, (_, i) => { // il fumo della piastra
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false }));
    parent.add(s);
    return (t) => { const k = (t * 0.22 + i / 5) % 1; s.position.set(TRUCK.x + 1.7 + Math.sin(k * 4 + i) * 0.3, 4.2 + k * 3.4, TRUCK.z); s.scale.setScalar(0.7 + k * 2); s.material.opacity = Math.sin(k * Math.PI) * 0.5; };
  });
}

/** Il manifesto della giornata: le sfide una sotto l'altra. */
const poster = (giornata, partite) => canvasTexture(760, 980, (g, w, h) => {
  g.fillStyle = '#f5ecd8'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#16203f'; g.fillRect(0, 0, w, 190);
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillStyle = '#ffd45c'; g.font = heading(108); g.fillText(`GIORNATA ${giornata}`, w / 2, 100, w - 60);
  partite.forEach(({ casa, trasferta }, i) => {
    const y = 290 + i * 182;
    [casa, trasferta].forEach((s, k) => {
      g.fillStyle = s.colori[0]; g.fillRect(k ? w / 2 + 12 : 36, y - 62, w / 2 - 48, 124);
      g.fillStyle = s.colori[1]; g.fillRect(k ? w / 2 + 12 : 36, y + 46, w / 2 - 48, 16);
      g.fillStyle = new THREE.Color(s.colori[0]).getHSL({}).l > 0.5 ? '#111522' : '#fff';
      g.font = heading(64); g.fillText(s.chi.toUpperCase(), k ? w * 0.75 - 12 : w * 0.25 + 12, y - 6, w / 2 - 80);
    });
    g.fillStyle = '#16203f'; g.beginPath(); g.arc(w / 2, y, 34, 0, 7); g.fill();
    g.fillStyle = '#fff'; g.font = heading(32); g.fillText('VS', w / 2, y + 2);
  });
});

function square(parent, data) {
  const paving = canvasTexture(256, 256, (g, w) => { g.fillStyle = '#5e5968'; g.fillRect(0, 0, w, w); for (let y = 0; y < 8; y++) for (let x = -1; x < 5; x++) { g.fillStyle = ['#6d6777', '#67616f', '#736d7e', '#625c6b'][Math.floor(noise(x * 5 + y * 11) * 4)]; g.fillRect(x * 64 + (y % 2) * 32 + 1, y * 32 + 1, 62, 30); } }, { repeat: [26, 14] });
  mesh(parent, new THREE.PlaneGeometry(130, 62), new THREE.MeshStandardMaterial({ map: paving, roughness: 0.75 }), { pos: [0, 0, 12], rot: [-Math.PI / 2, 0, 0] }).castShadow = false;
  const g = at(parent, 0, 0, 0);
  const totem = at(g, 7.6, 0, -6.4, -0.14);
  mesh(totem, G.rbox(4.3, 5.9, 0.35, 0.1), DARK, { pos: [0, 3.3, 0] });
  for (const s of [-1, 1]) mesh(totem, G.cyl(0.1, 0.12, 0.7, 10), STEEL, { pos: [s * 1.6, 0.35, 0] });
  plate(totem, poster(data.giornata, data.partite), 3.9, 5.03, [0, 3.45, 0.19]);
  for (const x of [-1.2, 1.2]) mesh(totem, G.sphere(0.12, 12, 8), flat(0xfff2c0), { pos: [x, 6.35, 0.5], shadow: false });
  for (const [x, z] of [[-17, 1.5], [3.2, -8.6], [13, 2.4], [-3.4, -10.2]]) { // lampioni
    const p = at(g, x, 0, z);
    mesh(p, G.cyl(0.07, 0.12, 5.4, 10), DARK, { pos: [0, 2.7, 0] });
    mesh(p, G.cyl(0.34, 0.2, 0.55, 12), flat(0xfff0c9), { pos: [0, 5.6, 0], shadow: false });
    mesh(p, G.cyl(0.05, 0.42, 0.22, 12), DARK, { pos: [0, 5.98, 0] });
  }
  for (let i = 0; i < 9; i++) { const x = -21 + i * 5.3; if (Math.abs(x) > 3) mesh(g, G.cyl(0.16, 0.2, 0.85, 14), STONE, { pos: [x, 0.42, -11.4] }); }
  // il muro dei manifesti, sotto il portico di destra
  const wall = at(g, 13.2 - 6.6, 0, FRONT - 4.75);
  ['#ffe28a', '#f7f2e6', '#f3b0a4', '#bfe0ea'].forEach((c, i) => plate(wall, canvasTexture(200, 270, (q, w, h) => { q.fillStyle = c; q.fillRect(0, 0, w, h); q.fillStyle = '#33303c'; q.fillRect(20, 24, w - 40, 34); for (let k = 0; k < 6; k++) q.fillRect(20, 84 + k * 26, (w - 40) * (0.6 + noise(i * 9 + k) * 0.4), 9); }), 0.95, 1.28, [-1.5 + i, 2.5 + (i % 2) * 0.35, 0], [0, 0, (i - 1.5) * 0.05]));
  for (const [x, z, c, r] of [[-15.4, -2.5, 0xc3302f, 0.5], [12.6, -4, 0x3f8fc9, -0.5], [14.4, -3.6, 0xf2f2ee, -0.35]]) { // motorini
    const s = at(g, x, 0, z, r);
    for (const q of [-0.62, 0.62]) mesh(s, G.torus(0.27, 0.09), DARK, { pos: [q, 0.34, 0] });
    mesh(s, limb([[-0.75, 0.75, 0], [-0.2, 0.62, 0], [0.25, 0.4, 0], [0.62, 0.95, 0]], [0.24, 0.24, 0.16, 0.1], { sides: 14 }), vinyl({ color: c, roughness: 0.35 }));
    mesh(s, G.rbox(0.72, 0.13, 0.32, 0.06), DARK, { pos: [-0.45, 1, 0] });
    mesh(s, G.capsule(0.035, 0.5), STEEL, { pos: [0.6, 1.15, 0], rot: [Math.PI / 2, 0, 0] });
    mesh(s, G.sphere(0.11, 12, 8), flat(0xfff2c0), { pos: [0.72, 1, 0], shadow: false });
  }
  mergeStatic(g, { deep: true });
}

/** I tifosi che vanno verso i tornelli, coi colori delle squadre. */
function fans(parent, partite) {
  const teams = partite.flatMap(({ casa, trasferta }) => [casa, trasferta]);
  const faces = ['1 short c 1', '2 curly n 0', '1 quiff b 0', '5 fade n 2', '1 long c 0', '0 short r 2', '3 long n 0', '1 bald n 2', '6 braids n 0', '1 quiff s 1'];
  return faces.map((faccia, i) => {
    const m = makeMini({ faccia, maglia: teams[i % teams.length].colori });
    m.scale.setScalar(1.22);
    parent.add(m);
    const from = [(i % 2 ? 1 : -1) * (19 + (i % 3) * 2), 3.5 + noise(i) * 4.5];
    const turn = [(noise(i + 5) - 0.5) * 2 + (i % 2 ? 1.6 : -0.6), -9.6];
    const end = [[-0.8, 0.8][i % 2], FRONT - 3.4];
    return (t) => {
      const k = (t * 0.028 + i / faces.length) % 1;
      const [a, b, q] = k < 0.78 ? [from, turn, k / 0.78] : [turn, end, (k - 0.78) / 0.22];
      m.position.set(a[0] + (b[0] - a[0]) * q, Math.abs(Math.sin(t * 7 + i)) * 0.07, a[1] + (b[1] - a[1]) * q);
      m.rotation.set(0, Math.atan2(b[0] - a[0], b[1] - a[1]), Math.sin(t * 7 + i) * 0.06);
    };
  });
}

// --- il tunnel ---
/** Le maglie appese: nome, numero e colori di una squadra, sei per spogliatoio. */
const shirt = ({ colori: [a, b] }, { nome }, n) => canvasTexture(256, 280, (g, w) => {
  g.beginPath();
  [[78, 12], [178, 12], [250, 66], [214, 118], [194, 102], [194, 268], [62, 268], [62, 102], [42, 118], [6, 66]].forEach(([x, y]) => g.lineTo(x, y));
  g.closePath();
  g.fillStyle = a; g.fill();
  g.lineWidth = 7; g.strokeStyle = b; g.stroke();
  const ink = new THREE.Color(a).getHSL({}).l > 0.5 ? '#14161f' : '#ffffff';
  g.fillStyle = ink; g.textAlign = 'center';
  g.font = heading(30); g.fillText(nome.toUpperCase(), w / 2, 76, 122);
  g.font = heading(112); g.fillText(n, w / 2, 190, 116);
});

const tactics = ({ casa, trasferta }) => canvasTexture(900, 560, (g, w, h) => {
  g.fillStyle = '#f7f8f4'; g.fillRect(0, 0, w, h);
  g.strokeStyle = '#2a7a4b'; g.lineWidth = 6;
  g.strokeRect(30, 30, w - 60, h - 60);
  g.beginPath(); g.moveTo(w / 2, 30); g.lineTo(w / 2, h - 30); g.stroke();
  g.beginPath(); g.arc(w / 2, h / 2, 70, 0, 7); g.stroke();
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = heading(64);
  [casa, trasferta].forEach((s, i) => { g.fillStyle = i ? '#b3202e' : '#1d3a8c'; g.fillText(s.modulo, w * (i ? 0.75 : 0.25), 90); });
  g.lineCap = 'round'; g.lineWidth = 9;
  for (let i = 0; i < 10; i++) { const [x, y] = [90 + noise(i) * (w - 180), 170 + noise(i + 9) * 300]; g.strokeStyle = i % 2 ? '#b3202e' : '#1d3a8c'; g.beginPath(); if (i % 2) { g.moveTo(x - 16, y - 16); g.lineTo(x + 16, y + 16); g.moveTo(x + 16, y - 16); g.lineTo(x - 16, y + 16); } else g.arc(x, y, 18, 0, 7); g.stroke(); }
  g.strokeStyle = '#33303c'; g.setLineDash([16, 16]); g.beginPath(); g.moveTo(210, 400); g.bezierCurveTo(400, 180, 560, 480, 740, 260); g.stroke();
});

function tunnel(parent) {
  const g = at(parent, 0, 0, 0);
  const { x, z0, z1, h, mouth } = ROOM;
  const mid = (z0 + z1) / 2;
  const deep = z0 - z1;
  const paint = std(0xe8e6df, 0.9);
  const blue = std(0x27407f, 0.8);
  mesh(g, new THREE.PlaneGeometry(x * 2, deep), std(0x3c4358, 0.35), { pos: [0, 0.02, mid], rot: [-Math.PI / 2, 0, 0] }).castShadow = false;
  mesh(g, new THREE.PlaneGeometry(mouth * 2 - 1, 42), std(0x2c8a50, 0.95), { pos: [0, 0.035, z0 - 21], rot: [-Math.PI / 2, 0, 0] }).castShadow = false; // la guida verde fino al campo
  mesh(g, G.rbox(x * 2, 0.3, deep, 0.02), flat(0x2b3250), { pos: [0, h + 0.15, mid], receive: false }).castShadow = false;
  for (const s of [-1, 1]) {
    const side = (x + mouth) / 2;
    for (const [a, b] of s < 0 ? [[z0, z1]] : [[z0, DOOR[0]], [DOOR[1], z1]]) mesh(g, G.rbox(0.3, h, a - b, 0.02), paint, { pos: [s * x, h / 2, (a + b) / 2] });
    mesh(g, G.rbox(x - mouth, h, 0.4, 0.02), paint, { pos: [s * side, h / 2, z1] });
    mesh(g, G.rbox(x - mouth, 1.1, 0.44, 0.02), blue, { pos: [s * side, 0.55, z1 + 0.01] });
    mesh(g, G.rbox(0.5, h, 0.7, 0.05), blue, { pos: [s * mouth, h / 2, z1 + 0.1] });
    mesh(g, G.rbox(0.3, 4.6, 5.4, 0.02), paint, { pos: [s * (mouth + 0.15), 2.3, z1 - 2.7] }); // il corridoio sotto la gradinata
    mesh(g, G.rbox(8.6, 0.16, 0.75, 0.05), std(0xa8763f, 0.8), { pos: [s * (side + 0.3), 0.85, z1 + 0.75] }); // le panche
    for (const q of [-3.6, 0, 3.6]) mesh(g, G.rbox(0.14, 0.8, 0.6, 0.03), DARK, { pos: [s * (side + 0.3) + q, 0.42, z1 + 0.75] });
    mesh(g, G.rbox(8.8, 0.14, 0.12, 0.03), STEEL, { pos: [s * (side + 0.3), 4.45, z1 + 0.34] });
    for (let i = 0; i < 6; i += 2) { mesh(g, G.rbox(0.3, 0.17, 0.52, 0.07), [RED, WHITE, flat(0xf0c33a)][(i / 2) % 3], { pos: [s * (side + 0.3) - 3 + i * 1.3, 0.1, z1 + 1.35], rot: [0, 0.3 * s, 0] }); }
    for (const z of [-25, -31, -37, -43]) mesh(g, G.rbox(4.5, 0.08, 0.35, 0.03), flat(0xf2f6ff), { pos: [s * 8, h - 0.06, z], shadow: false });
  }
  mesh(g, G.rbox(mouth * 2, 1.3, 0.5, 0.03), blue, { pos: [0, h - 0.65, z1] });
  mesh(g, G.rbox(mouth * 2 + 0.6, 0.3, 5.4, 0.02), std(0x4b526a, 0.95), { pos: [0, 4.75, z1 - 2.7] });
  // il soffitto: travi, e i tubi che ci sono sotto ogni tribuna
  for (const z of [-22, -28, -34, -40]) mesh(g, G.rbox(x * 2, 0.5, 0.6, 0.04), flat(0x39415e), { pos: [0, h - 0.1, z], shadow: false });
  for (const [px, r, c] of [[-5.6, 0.2, 0xb3402e], [-5.1, 0.13, 0xc9a24a], [5.4, 0.24, 0x7f8aa3]]) mesh(g, G.cyl(r, r, deep, 14), flat(c), { pos: [px, h - 0.55, mid], rot: [Math.PI / 2, 0, 0], shadow: false });
  plate(g, label(980, 130, 'IL MUSETTO SI METTE DOPO', { bg: '#27407f', fg: '#ffd45c', size: 76 }), 7.3, 0.97, [0, h - 0.65, z1 + 0.27]);
  // sulla sinistra la lavagna su ruote, sulla destra il lettino, la borsa dei palloni e la macchinetta
  const desk = at(g, 11.6, 0, -37.4, -0.45);
  mesh(desk, G.rbox(3.1, 0.22, 1.2, 0.09), std(0x2f6cc4, 0.6), { pos: [0, 1.15, 0] });
  for (const q of [-1.3, 1.3]) for (const w of [-0.45, 0.45]) mesh(desk, G.cyl(0.045, 0.045, 1.1, 8), STEEL, { pos: [q, 0.55, w] });
  mesh(desk, G.capsule(0.16, 0.5), WHITE, { pos: [-1.15, 1.38, 0], rot: [Math.PI / 2, 0, 0] });
  for (let i = 0; i < 6; i++) mesh(g, G.sphere(0.34, 18, 12), i % 2 ? WHITE : std(0xf0c33a, 0.5), { pos: [8.2 + (i % 3) * 0.62, 0.34 + Math.floor(i / 3) * 0.55, -41.6 + (i % 2) * 0.3] });
  mergeStatic(g, { deep: true });

  const sign = at(g, 7.3, 5.25, -36);
  plate(sign, label(560, 110, 'SALA STAMPA →', { bg: '#ffd45c', fg: '#16203f', size: 72 }), 4.4, 0.86, [0, 0, 0.07]);
  mesh(sign, G.rbox(4.6, 1.02, 0.1, 0.04), DARK, {});

  const easel = at(parent, -10.6, 0, -37.2, 0.42);
  mesh(easel, G.rbox(4.5, 2.9, 0.14, 0.05), STEEL, { pos: [0, 2.65, 0] });
  for (const s of [-1, 1]) { mesh(easel, G.cyl(0.05, 0.05, 2.6, 8), STEEL, { pos: [s * 1.9, 1.2, -0.08] }); mesh(easel, G.rbox(0.1, 0.1, 1.2, 0.03), STEEL, { pos: [s * 1.9, 0.12, 0] }); }
  const sketch = plate(easel, null, 4.25, 2.65, [0, 2.65, 0.08]);
  const hung = [-1, 1].flatMap((s) => Array.from({ length: 6 }, (_, i) => {
    const m = mesh(parent, new THREE.PlaneGeometry(1.42, 1.55).translate(0, -0.78, 0), new THREE.MeshStandardMaterial({ transparent: true, roughness: 0.9, alphaTest: 0.5 }), { pos: [s * (ROOM.x + ROOM.mouth) / 2 + s * 0.3 + (i - 2.5) * 1.47, 4.4, ROOM.z1 + 0.5], receive: true });
    return { m, side: s < 0 ? 'casa' : 'trasferta', i };
  }));
  return {
    show(partita) {
      const redraw = (m, map) => { m.material.map?.dispose(); m.material.map = map; m.material.needsUpdate = true; };
      redraw(sketch, tactics(partita));
      for (const { m, side, i } of hung) { const n = [10, 9, 8, 7, 5, 0][i]; redraw(m, shirt(partita[side], partita[side].undici[n], n + 1)); }
    },
    update(t) { hung.forEach(({ m, i }) => { m.rotation.z = Math.sin(t * 0.9 + i) * 0.012; }); },
  };
}

/** La sala stampa: la pedana col tavolo e i microfoni, il fondale a scacchi, i giornalisti di spalle. seats = [[x, nome]]. */
function pressRoom(parent, { insegna, giornata }, seats) {
  const root = at(parent, PRESS.x, 0, 0);
  const g = at(root, 0, 0, 0);
  const [half, z0, z1, h] = [12, -19, -37.4, 6.3];
  const wood = std(0x9a6a3c, 0.7);
  const wall = std(0x31406f, 0.9);
  const mid = (z0 + z1) / 2;
  mesh(g, new THREE.PlaneGeometry(half * 2 + 10, z0 - z1), std(0x4a3a52, 0.95), { pos: [-5, 0.025, mid], rot: [-Math.PI / 2, 0, 0] }).castShadow = false; // la moquette arriva alla porta del tunnel
  mesh(g, G.rbox(half * 2, 0.3, z0 - z1, 0.02), flat(0x232a47), { pos: [0, h + 0.15, mid], shadow: false });
  mesh(g, G.rbox(half * 2, h, 0.3, 0.02), wall, { pos: [0, h / 2, z1] });
  mesh(g, G.rbox(0.3, h, z0 - z1, 0.02), wall, { pos: [half, h / 2, mid] });
  for (const [a, b] of [[z0, DOOR[0]], [DOOR[1], z1]]) mesh(g, G.rbox(0.3, h, a - b, 0.02), wall, { pos: [-half, h / 2, (a + b) / 2] });
  for (const z of [-22.5, -27, -31.5]) for (const x of [-6, 6]) mesh(g, G.rbox(4, 0.08, 0.35, 0.03), flat(0xfff6e0), { pos: [x, h - 0.06, z], shadow: false });
  // il fondale degli sponsor
  const board = canvasTexture(1500, 480, (c, w, q) => {
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    const words = [insegna, `GIORNATA ${giornata}`, 'SOLO STIME'];
    for (let y = 0; y < 5; y++) for (let x = 0; x < 6; x++) {
      const dark = (x + y) % 2;
      c.fillStyle = dark ? '#16203f' : '#f4f2ec';
      c.fillRect(x * 250, y * 96, 250, 96);
      c.fillStyle = dark ? '#ffd45c' : '#16203f';
      c.font = heading(30);
      c.fillText(words[(x + y * 2) % 3], x * 250 + 125, y * 96 + 50, 214);
    }
  });
  mesh(g, G.rbox(16, 5.2, 0.16, 0.05), DARK, { pos: [0, 3.2, z1 + 0.3] });
  plate(g, board, 15.7, 4.95, [0, 3.2, z1 + 0.4]);
  // pedana, tavolo col panno, un microfono e un cartellino a testa
  mesh(g, G.rbox(15, PRESS.y, 5.6, 0.05), wood, { pos: [0, PRESS.y / 2, PRESS.z + 0.2] });
  mesh(g, G.rbox(11, 0.72, 1.2, 0.08), std(0x1d3a8c, 0.9), { pos: [0, PRESS.y + 0.36, PRESS.z + 1.55] });
  mesh(g, G.rbox(11.3, 0.1, 1.4, 0.04), wood, { pos: [0, PRESS.y + 0.75, PRESS.z + 1.55] });
  const top = PRESS.y + 0.8;
  for (const [x, name] of seats) {
    const s = at(g, x, top, PRESS.z + 1.6);
    mesh(s, G.rbox(1.5, 0.4, 0.06, 0.02), WHITE, { pos: [0, 0.2, 0.5], rot: [-0.25, 0, 0] });
    plate(s, label(330, 84, name, { bg: '#f4f2ec', fg: '#16203f', size: 54 }), 1.42, 0.35, [0, 0.2, 0.54], [-0.25, 0, 0]);
    mesh(s, limb([[0.55, 0, 0.1], [0.55, 0.3, 0.05], [0.4, 0.5, -0.2]], [0.025, 0.025, 0.025], { sides: 8 }), DARK);
    mesh(s, G.capsule(0.085, 0.14), [RED, std(0x2f6cc4, 0.6), std(0x2a7a4b, 0.6), std(0xf0c33a, 0.6)][Math.round(Math.abs(x * 3)) % 4], { pos: [0.37, 0.53, -0.25], rot: [0.9, 0, 0.5] });
    mesh(s, G.cyl(0.09, 0.09, 0.38, 14), std(0x9fd0e6, 0.15), { pos: [-0.75, 0.19, 0.1] });
    mesh(s, G.cyl(0.05, 0.05, 0.08, 10), std(0x2f6cc4, 0.5), { pos: [-0.75, 0.42, 0.1] });
  }
  // il microfono per le domande, e la telecamera
  mesh(g, G.cyl(0.03, 0.03, 1.7, 8), STEEL, { pos: [0, 0.85, -27.6] });
  mesh(g, G.cyl(0.32, 0.36, 0.08, 20), DARK, { pos: [0, 0.04, -27.6] });
  mesh(g, G.capsule(0.11, 0.2), flat(0xffd45c), { pos: [0, 1.82, -27.6], rot: [-0.6, 0, 0] });
  const cam = at(g, -8.3, 0, -28.6, Math.PI - 0.5);
  for (const a of [0, 2.1, 4.2]) mesh(cam, limb([[0, 1.7, 0], [Math.sin(a) * 0.65, 0, Math.cos(a) * 0.65]], [0.05, 0.04], { sides: 8 }), DARK);
  mesh(cam, G.rbox(0.6, 0.65, 1.2, 0.1), std(0x3a4158, 0.5), { pos: [0, 2.05, 0] });
  mesh(cam, G.cyl(0.24, 0.2, 0.5, 20), DARK, { pos: [0, 2.05, 0.8], rot: [Math.PI / 2, 0, 0] });
  mesh(cam, G.sphere(0.07, 10, 8), flat(0xff3b30), { pos: [0.2, 2.45, 0.5], shadow: false });
  const faces = ['1 short c 0', '2 long n 0', '0 bald g 2', '4 curly n 0', '1 quiff b 0', '3 short n 1', '1 long r 0', '5 fade n 2'];
  const chairs = [[-7.2, -29.4], [-5.5, -29.4], [5.5, -29.4], [7.2, -29.4], [-5.6, -26.9], [-3.6, -26.9], [3.6, -26.9], [5.6, -26.9]];
  const press = chairs.map(([x, z], i) => {
    mesh(g, G.rbox(1.15, 0.12, 0.95, 0.05), std(0x2f6cc4, 0.6), { pos: [x, 0.62, z] });
    mesh(g, G.rbox(1.15, 0.95, 0.12, 0.05), std(0x2f6cc4, 0.6), { pos: [x, 1.15, z + 0.5] });
    for (const a of [-0.48, 0.48]) for (const b of [-0.4, 0.45]) mesh(g, G.cyl(0.035, 0.035, 0.6, 8), STEEL, { pos: [x + a, 0.3, z + b] });
    const m = makeMini({ faccia: faces[i], maglia: [['#3d4a63', '#8a4a36', '#5b6e4f', '#7a5a86'][i % 4]] });
    m.scale.setScalar(1.15);
    m.position.set(x, 0.18, z);
    root.add(m);
    return m;
  });
  mergeStatic(g, { deep: true });
  const light = glow([[0, 'rgba(255,255,255,1)'], [0.3, 'rgba(225,238,255,.5)'], [1, 'rgba(200,220,255,0)']]);
  const flashes = [0, 3, 5, 6].map((i) => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: light, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    s.position.set(chairs[i][0], 2.1, chairs[i][1] - 0.8);
    s.scale.setScalar(2.6);
    root.add(s);
    return s;
  });
  return { root, update(t) {
    press.forEach((m, i) => { m.rotation.set(Math.sin(t * 1.1 + i * 2) * 0.03, Math.PI - chairs[i][0] * 0.07 + Math.sin(t * 0.5 + i * 1.7) * 0.18, 0); });
    flashes.forEach((s, i) => { s.material.opacity = Math.max(0, 1 - ((t + i * 1.37) % (3.1 + i * 0.9)) * 7); });
  } };
}

/** Costruisce piazzale, tunnel e sala stampa (seats: chi c'è al tavolo). show(partita) cambia le maglie appese e la lavagna. */
export function buildForecourt(scene, data, seats) {
  const g = at(scene, 0, 0, 0);
  facade(g, data.insegna);
  tower(g);
  square(g, data);
  const moves = [...truck(g, data.menu), ...fans(g, data.partite)];
  const rooms = tunnel(g);
  const press = pressRoom(g, data, seats);
  return { show: rooms.show, update(t, here) { press.root.visible = here !== 5; if (here === 2) press.update(t); if (here === 0) moves.forEach((m) => m(t)); if (here === 1) rooms.update(t); } };
}
