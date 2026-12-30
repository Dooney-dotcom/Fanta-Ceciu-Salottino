import * as THREE from 'three';
import { std, soft, flat, vinyl, mesh, G, canvasTexture, mergeStatic } from './toon.js';
import { limb } from './sculpt.js';
import { ballTexture, heading, trophy } from './studio.js';
import { makePuma } from './puma.js';

// Il cantiere: piazzale, campetto, scuderia, muro della difesa, e la sala trofei (una stanza a parte, lontana dal piazzale).
export const HALL_X = 80;
export const YARD = { x0: -17, x1: 17, z0: -7.2, z1: 9 };
export const HALL = { x0: HALL_X - 8, x1: HALL_X + 8, z0: -3.2, z1: 4.2 };
export const DOOR = { x: -11, z: -7 };
export const EXIT = { x: HALL_X, z: 4 };

const PROWL = [[-6.4, 0.6], [-3.5, 2.1], [0, 0.9], [3.2, 2.7], [6.4, 1], [3.2, -0.9], [0, -0.6], [-3.5, -0.9]]; // il giro del puma nella sala: largo da chi entra

const WOOD = 0xb98246;
const BRICK = 0xb9553a;
const CONCRETE = 0xb4b2ab;
const STEEL = 0x8b929a;
const YELLOW = 0xffc62e;

const sign = (w, h, text, { bg = '#0f1b3d', fg = '#ffffff', size = h * 0.62 } = {}) => canvasTexture(w, h, (g) => {
  g.fillStyle = bg;
  g.fillRect(0, 0, w, h);
  g.strokeStyle = fg;
  g.lineWidth = h * 0.05;
  g.strokeRect(h * 0.07, h * 0.07, w - h * 0.14, h - h * 0.14);
  g.fillStyle = fg;
  g.font = heading(size);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(text, w / 2, h * 0.54, w - h * 0.4);
});
const plate = (parent, tex, w, h, pos) => mesh(parent, new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }), { pos, shadow: false });

/** Terra battuta con chiazze, sassi e segni di gomme. */
const dirt = () => canvasTexture(1024, 1024, (g, w, h) => {
  g.fillStyle = '#c4a57e';
  g.fillRect(0, 0, w, h);
  const rnd = (i) => ((Math.sin(i * 127.1) * 43758.5453) % 1 + 1) % 1;
  for (let i = 0; i < 60; i++) {
    g.fillStyle = i % 2 ? 'rgba(168,122,76,.22)' : 'rgba(226,186,134,.25)';
    g.beginPath();
    g.ellipse(rnd(i) * w, rnd(i + 99) * h, 30 + rnd(i + 5) * 80, 16 + rnd(i + 8) * 34, 0, 0, 7);
    g.fill();
  }
  for (let i = 0; i < 220; i++) {
    g.fillStyle = i % 3 ? '#a98a63' : '#d9c4a4';
    g.fillRect(rnd(i + 300) * w, rnd(i + 700) * h, 4, 3);
  }
  g.strokeStyle = 'rgba(120,82,48,.3)';
  g.lineWidth = 13;
  g.setLineDash([9, 8]);
  for (const o of [0, 58]) {
    g.beginPath();
    g.moveTo(w * 0.47 + o, h);
    g.bezierCurveTo(w * 0.47 + o, h * 0.6, w * 0.2 + o, h * 0.6, w * 0.24 + o, h * 0.1);
    g.stroke();
  }
});

const turf = () => canvasTexture(512, 512, (g, w, h) => {
  for (let i = 0; i < 8; i++) {
    g.fillStyle = i % 2 ? '#2a9d5f' : '#239155';
    g.fillRect(0, (i * h) / 8, w, h / 8 + 1);
  }
  g.strokeStyle = '#f6fff8';
  g.lineWidth = 9;
  g.strokeRect(14, 14, w - 28, h - 28);
  g.strokeRect(w * 0.25, 14, w * 0.5, h * 0.36);
});

const bricks = () => canvasTexture(256, 128, (g, w, h) => {
  g.fillStyle = '#d8c7b0';
  g.fillRect(0, 0, w, h);
  for (let r = 0; r < 4; r++) for (let i = -1; i < 4; i++) {
    g.fillStyle = ['#b9553a', '#c4603f', '#ad4c34'][(r + i + 3) % 3];
    g.fillRect(i * 64 + (r % 2) * 32 + 2, r * 32 + 2, 60, 28);
  }
}, { repeat: [2, 2] });

function goal(parent, x, z) {
  const white = std(0xffffff, 0.6);
  for (const s of [-1, 1]) {
    mesh(parent, G.cyl(0.07, 0.07, 2, 14), white, { pos: [x + s * 2, 1, z] });
    mesh(parent, limb([[x + s * 2, 2, z], [x + s * 2, 1, z - 0.6], [x + s * 2, 0.05, z - 0.9]], [0.03, 0.03, 0.03], { sides: 8 }), white);
  }
  mesh(parent, G.cyl(0.07, 0.07, 4.14, 14), white, { pos: [x, 2, z], rot: [0, 0, Math.PI / 2] });
  const net = canvasTexture(256, 128, (g, w, h) => {
    g.strokeStyle = 'rgba(255,255,255,.8)';
    g.lineWidth = 2.5;
    for (let i = 0; i <= w; i += 16) g.strokeRect(i, -4, 16, h + 8);
    for (let j = 0; j <= h; j += 16) g.strokeRect(-4, j, w + 8, 16);
  });
  mesh(parent, new THREE.PlaneGeometry(4, 2.2), new THREE.MeshBasicMaterial({ map: net, transparent: true, depthWrite: false }), { pos: [x, 1, z - 0.45], rot: [0.42, 0, 0], shadow: false });
}

/** Palazzina in costruzione: solette, pilastri, ponteggio e telo. */
function building(parent, x, z) {
  const concrete = std(CONCRETE, 0.9);
  const steel = std(0xd8dde2, 0.5, 0.3);
  const plank = std(WOOD, 0.8);
  for (let f = 0; f < 3; f++) {
    mesh(parent, G.rbox(9, 0.3, 4, 0.04), concrete, { pos: [x, f * 2.4 + 0.15, z] });
    if (f === 2) continue;
    for (const px of [-4, -1.4, 1.4, 4]) for (const pz of [-1.5, 1.5]) mesh(parent, G.rbox(0.36, 2.4, 0.36, 0.04), concrete, { pos: [x + px, f * 2.4 + 1.35, z + pz] });
    mesh(parent, new THREE.BoxGeometry(5.2, 1.5 + (1 - f) * 0.9, 0.24), std(BRICK, 0.9), { pos: [x - 1.4, f * 2.4 + 1.05 + (1 - f) * 0.45, z - 0.6] });
  }
  for (let i = 0; i < 5; i++) mesh(parent, G.cyl(0.05, 0.05, 6.4, 10), steel, { pos: [x - 4.4 + i * 2.2, 3.2, z + 2.7] });
  for (const y of [2, 4]) {
    mesh(parent, G.rbox(9.2, 0.09, 0.8, 0.02), plank, { pos: [x, y, z + 2.5] });
    for (const up of [0.5, 0.95]) mesh(parent, G.cyl(0.035, 0.035, 9, 8), steel, { pos: [x, y + up, z + 2.7], rot: [0, 0, Math.PI / 2] });
  }
  for (let i = 0; i < 9; i++) mesh(parent, G.cyl(0.03, 0.03, 0.9, 6), std(0x8a4a30, 0.9), { pos: [x - 4 + i, 5.4, z + (i % 2 ? 1.5 : -1.5)] });
}

/** Gru a torre; ritorna il braccio, che gira piano. */
function crane(parent, still, x, z) {
  const yellow = std(YELLOW, 0.5);
  const truss = (to, len, vertical) => {
    for (const a of [-0.3, 0.3]) for (const b of [-0.3, 0.3]) mesh(to, G.rbox(vertical ? 0.1 : len, vertical ? len : 0.1, 0.1, 0.02), yellow, { pos: vertical ? [a, len / 2, b] : [len / 2, a, b] });
    for (let i = 0; i < len / 0.8; i++) for (const b of [-0.3, 0.3])
      mesh(to, G.rbox(0.07, 0.95, 0.06, 0.02), yellow, { pos: vertical ? [0, i * 0.8 + 0.4, b] : [i * 0.8 + 0.4, 0, b], rot: [0, 0, (i % 2 ? 1 : -1) * 0.7] });
  };
  const tower = new THREE.Group();
  tower.position.set(x, 0, z);
  still.add(tower);
  mesh(tower, G.rbox(2, 0.5, 2, 0.05), std(CONCRETE, 0.9), { pos: [0, 0.25, 0] });
  truss(tower, 9.6, true);
  const jib = new THREE.Group();
  jib.position.set(x, 10, z);
  parent.add(jib);
  mesh(jib, G.rbox(1, 1.1, 1, 0.1), std(0xffffff, 0.5), { pos: [0, -0.1, 0.7] });
  truss(jib, 9, false);
  mesh(jib, G.rbox(2.6, 0.3, 0.5, 0.05), yellow, { pos: [-1.5, 0, 0] });
  mesh(jib, G.rbox(0.9, 1.1, 0.9, 0.08), std(CONCRETE, 0.9), { pos: [-2.6, -0.3, 0] });
  mesh(jib, G.cyl(0.02, 0.02, 3, 6), std(0x33343c), { pos: [7, -1.6, 0] });
  mesh(jib, G.sphere(0.5, 32, 22), new THREE.MeshStandardMaterial({ map: ballTexture(), roughness: 0.45 }), { pos: [7, -3.5, 0] }); // al gancio c'è un pallone
  mergeStatic(jib, { deep: true });
  return jib;
}

function mixer(parent, x, z) {
  const orange = std(0xf07a24, 0.5);
  for (const s of [-1, 1]) mesh(parent, G.cyl(0.32, 0.32, 0.16, 28), std(0x2b2b30, 0.9), { pos: [x + s * 0.6, 0.32, z - 0.2], rot: [0, 0, Math.PI / 2] });
  mesh(parent, G.rbox(1.1, 0.14, 1.1, 0.04), std(STEEL, 0.5), { pos: [x, 0.5, z] });
  for (const s of [-1, 1]) mesh(parent, G.rbox(0.1, 0.9, 0.14, 0.03), orange, { pos: [x + s * 0.62, 0.95, z] });
  const pts = [[0.02, -0.6], [0.4, -0.55], [0.58, -0.15], [0.56, 0.2], [0.34, 0.62], [0.3, 0.62], [0.5, 0.2]].map(([a, b]) => new THREE.Vector2(a, b));
  mesh(parent, new THREE.LatheGeometry(pts, 36), vinyl({ color: 0xf07a24, side: THREE.DoubleSide }), { pos: [x, 1.25, z], rot: [0.75, 0, 0.15] });
}

/** Cavallo da vinile: guarda verso +z, coperta rossonera. Stessa interfaccia dei personaggi. */
export function makeHorse() {
  const group = new THREE.Group();
  const coat = soft(0x9a5c34);
  const dark = soft(0x3a231a);
  const pale = soft(0xf0dcc2);
  const trunk = new THREE.Group();
  group.add(trunk);
  mesh(trunk, limb([[0, 1.15, -0.75], [0, 1.12, -0.1], [0, 1.2, 0.5]], [0.44, 0.45, 0.42], { sides: 26 }), coat);
  for (const [k, z] of [-0.62, -0.38, -0.14, 0.1].entries()) mesh(trunk, limb([[0, 1.14, z], [0, 1.13, z + 0.12], [0, 1.13, z + 0.24]], [0.47, 0.485, 0.475], { sides: 28, rings: 6 }), soft(k % 2 ? 0x1c1b20 : 0xc8202f));
  for (const [x, z] of [[-0.24, 0.55], [0.24, 0.55], [-0.24, -0.8], [0.24, -0.8]]) {
    mesh(trunk, limb([[x, 1, z], [x, 0.55, z], [x, 0.16, z]], [0.17, 0.12, 0.13]), coat);
    mesh(trunk, G.cyl(0.13, 0.16, 0.16, 20), dark, { pos: [x, 0.08, z] });
  }
  const tail = new THREE.Group();
  tail.position.set(0, 1.35, -1.12);
  trunk.add(tail);
  mesh(tail, limb([[0, 0, 0], [0, 0.05, -0.25], [0, -0.4, -0.42], [0, -0.85, -0.35]], [0.06, 0.13, 0.15, 0.02]), dark);
  const head = new THREE.Group();
  head.position.set(0, 1.45, 0.7);
  trunk.add(head);
  mesh(head, limb([[0, -0.25, -0.15], [0, 0.2, 0.1], [0, 0.65, 0.25]], [0.33, 0.25, 0.27]), coat);
  mesh(head, limb([[0, 0.78, 0.2], [0, 0.66, 0.5], [0, 0.45, 0.82]], [0.35, 0.3, 0.26], { sides: 22 }), coat);
  mesh(head, G.sphere(0.27), pale, { pos: [0, 0.42, 0.88], scale: [1.05, 0.85, 0.8] });
  const jaw = mesh(head, G.sphere(0.16), soft(0x7c2433), { pos: [0, 0.27, 0.98], scale: [1, 0.35, 0.7] });
  jaw.userData.keep = true;
  for (const s of [-1, 1]) {
    mesh(head, G.sphere(0.03, 10, 8), dark, { pos: [s * 0.1, 0.5, 1.09], shadow: false });
    mesh(head, G.sphere(0.13), flat(0xffffff), { pos: [s * 0.24, 0.8, 0.46], shadow: false });
    mesh(head, G.sphere(0.085), flat(0x160f18), { pos: [s * 0.27 + (s > 0 ? -0.02 : 0.05), 0.8 + s * 0.02, 0.55], shadow: false }); // un occhio di qua, uno di là: è pazzo
    mesh(head, limb([[s * 0.2, 1.02, 0.15], [s * 0.27, 1.22, 0.14], [s * 0.26, 1.38, 0.18]], [0.09, 0.09, 0.015]), coat);
  }
  for (let i = 0; i < 8; i++) mesh(head, limb([[0, 1.1 - i * 0.16, 0.16 - i * 0.045], [0.12 * (i % 2 ? 1 : -1), 1.16 - i * 0.16, -0.06 - i * 0.045], [0.2 * (i % 2 ? 1 : -1), 0.95 - i * 0.16, -0.18 - i * 0.045]], [0.13, 0.12, 0.012]), dark);
  mesh(head, limb([[0, 1.12, 0.2], [0.05, 1.12, 0.45], [0.1, 0.92, 0.6]], [0.14, 0.12, 0.012]), dark);
  mergeStatic(head);
  mergeStatic(tail);
  mergeStatic(trunk);
  function update(t, dt, { speaking = false, yaw = 0 }) {
    head.rotation.y += (yaw * 0.6 - head.rotation.y) * (1 - Math.exp(-dt * 6));
    head.rotation.x = Math.sin(t * 1.3) * 0.05 + (speaking ? Math.sin(t * 12) * 0.1 : 0);
    jaw.scale.y = speaking ? 0.5 + 0.4 * Math.sin(t * 16) : 0.2;
    tail.rotation.z = Math.sin(t * 2.4) * 0.25;
  }
  return { group, update };
}

/** Oggetto da raccogliere: sacco di cemento o carota. */
export function makeItem(kind) {
  const g = new THREE.Group();
  if (kind === 'carota') {
    mesh(g, limb([[0, 0.75, 0], [0, 0.45, 0], [0, 0.1, 0]], [0.15, 0.12, 0.015]), soft(0xff8126));
    for (const a of [-0.5, 0, 0.5]) mesh(g, limb([[0, 0.8, 0], [a * 0.2, 1, 0], [a * 0.5, 1.15, 0]], [0.04, 0.05, 0.01]), soft(0x3f9b5a));
  } else {
    mesh(g, G.rbox(0.8, 0.95, 0.42, 0.16), soft(0xe4ddcc), { pos: [0, 0.55, 0] });
    mesh(g, G.rbox(0.82, 0.3, 0.44, 0.1), soft(0x2c55c4), { pos: [0, 0.55, 0] });
  }
  mergeStatic(g);
  return g;
}

/** Bagno chimico, con la porta verso +x. */
function toilet(parent, x, z) {
  const white = std(0xf3f5f7, 0.6);
  mesh(parent, G.rbox(1.2, 2.3, 1.2, 0.08), std(0x2c8fc4, 0.6), { pos: [x, 1.15, z] });
  mesh(parent, G.rbox(1.3, 0.18, 1.3, 0.06), white, { pos: [x, 2.36, z] });
  mesh(parent, G.rbox(0.06, 1.8, 0.85, 0.03), white, { pos: [x + 0.6, 1.05, z] });
}

/**
 * Easter egg: { group, block, update(t, close) }. close = 0 lontano … 1 vicinissimo; block = ingombro [w, d] se ferma chi cammina.
 * bagno (si scuote, dentro c'è qualcuno), fantasma (appare da vicino), grotta (due occhi al buio), sfera (di cristallo), neon (insegna gigante, text).
 */
export function makeSecret({ kind, text }) {
  const group = new THREE.Group();
  if (kind === 'bagno') {
    toilet(group, 0, 0);
    // catena e lucchetto: da fuori
    for (const a of [0.35, -0.35]) mesh(group, G.cyl(0.035, 0.035, 1.15, 8), std(STEEL, 0.4, 0.5), { pos: [0.66, 1.2, 0], rot: [Math.PI / 2 + a, 0, 0] });
    mesh(group, G.rbox(0.08, 0.2, 0.18, 0.03), std(0xd9ab45, 0.3, 0.7), { pos: [0.7, 1.15, 0] });
    mergeStatic(group);
    return { group, block: [1.3, 1.4], update(t, close) {
      const knock = close > 0.15 && t % 1.6 < 0.7 ? close : 0; // colpi a intervalli
      group.rotation.z = Math.sin(t * 38) * 0.05 * knock;
      group.rotation.x = Math.sin(t * 31) * 0.03 * knock;
    } };
  }
  if (kind === 'fantasma') {
    const sheet = new THREE.MeshStandardMaterial({ color: 0xe8f3ff, emissive: 0x9cc8ff, emissiveIntensity: 0.35, transparent: true, opacity: 0, roughness: 0.6 });
    const black = new THREE.MeshBasicMaterial({ color: 0x1c2440, transparent: true, opacity: 0 });
    const red = new THREE.MeshStandardMaterial({ color: 0xc8202f, transparent: true, opacity: 0 });
    mesh(group, limb([[0, 0.45, 0], [0, 1, 0], [0, 1.55, 0]], [0.62, 0.5, 0.46], { sides: 28 }), sheet, { shadow: false });
    for (const s of [-1, 1]) {
      mesh(group, G.sphere(0.08), black, { pos: [s * 0.17, 1.65, 0.43], scale: [1, 1.5, 0.5], shadow: false });
      mesh(group, limb([[s * 0.45, 1.15, 0.1], [s * 0.72, 1.1, 0.28], [s * 0.8, 1.25, 0.42]], [0.14, 0.12, 0.05]), sheet, { shadow: false });
    }
    mesh(group, G.sphere(0.1), black, { pos: [0, 1.38, 0.45], scale: [1, 1.2, 0.4], shadow: false });
    mesh(group, limb([[0, 1.95, 0], [0.08, 2.3, 0], [0.4, 2.35, 0]], [0.36, 0.2, 0.04]), red, { shadow: false }); // berretto di Natale
    mesh(group, G.torus(0.36, 0.09), sheet, { pos: [0, 1.95, 0], rot: [Math.PI / 2, 0, 0], shadow: false });
    mesh(group, G.sphere(0.11), sheet, { pos: [0.46, 2.33, 0], shadow: false });
    mergeStatic(group);
    return { group, update(t, close) {
      group.visible = close > 0.01;
      group.position.y = 0.2 + Math.sin(t * 1.8) * 0.12;
      sheet.opacity = close * 0.8;
      black.opacity = red.opacity = close * 0.9;
    } };
  }
  if (kind === 'grotta') {
    const rock = std(0x84868f, 1);
    for (const [x, y, z, q] of [[0, 0.75, -0.5, 1.25], [-0.95, 0.5, -0.1, 0.75], [0.95, 0.5, -0.1, 0.75], [0, 1.45, 0, 0.62], [-0.5, 1.25, 0, 0.55], [0.5, 1.25, 0, 0.55]]) mesh(group, new THREE.DodecahedronGeometry(q, 0), rock, { pos: [x, y, z], rot: [x * 3, y * 2, z] });
    for (const [x, y, z, q] of [[0, 1.98, 0, 0.45], [-0.6, 1.72, 0.05, 0.35], [0.6, 1.72, 0.05, 0.35]]) mesh(group, G.sphere(q), std(0xffffff, 1), { pos: [x, y, z], scale: [1.2, 0.4, 1] }); // neve
    mesh(group, G.sphere(0.62), flat(0x0b0d16), { pos: [0, 0.6, 0.36], scale: [0.95, 1, 0.5], shadow: false });
    const eyes = new THREE.Group();
    eyes.position.set(0, 0.72, 0.68);
    group.add(eyes);
    for (const s of [-1, 1]) {
      mesh(eyes, G.sphere(0.11), flat(0xffe14a), { pos: [s * 0.17, 0, 0], scale: [1.15, 0.8, 0.4], shadow: false });
      mesh(eyes, G.sphere(0.045), flat(0xb3202a), { pos: [s * 0.16, 0, 0.045], scale: [1, 1, 0.4], shadow: false });
    }
    // dita verdi e pelose sul bordo
    for (const x of [-0.42, -0.32, -0.22]) mesh(group, limb([[x, 0.14, 0.55], [x, 0.17, 0.78], [x, 0.06, 0.9]], [0.05, 0.06, 0.04], { sides: 10, rings: 8 }), soft(0x6cae3a));
    mergeStatic(group);
    return { group, block: [2.6, 1.5], update(t) { eyes.scale.y = t % 3.4 < 0.14 ? 0.08 : 1; } };
  }
  if (kind === 'sfera') {
    mesh(group, G.cyl(0.62, 0.75, 0.8, 32), std(0x5b2a86, 0.9), { pos: [0, 0.4, 0] });
    mesh(group, G.cyl(0.66, 0.66, 0.06, 32), std(0xd9ab45, 0.4, 0.5), { pos: [0, 0.81, 0] });
    mesh(group, G.cyl(0.16, 0.22, 0.12, 24), std(0xd9ab45, 0.3, 0.7), { pos: [0, 0.89, 0] });
    for (const [x, a] of [[-0.4, 0.4], [0.4, -0.3], [0.3, 0.5]]) mesh(group, G.rbox(0.2, 0.012, 0.3, 0.004), std(0xfbf3dc, 0.8), { pos: [x, 0.85, x > 0.35 ? 0.1 : 0.35], rot: [0, a, 0] });
    mergeStatic(group);
    const glass = new THREE.MeshStandardMaterial({ color: 0xb79cff, emissive: 0x7a4dff, roughness: 0.1 });
    mesh(group, G.sphere(0.32), glass, { pos: [0, 1.2, 0] });
    return { group, block: [1.4, 1.4], update(t, close) { glass.emissiveIntensity = 0.3 + close * (0.7 + 0.4 * Math.sin(t * 5)); } };
  }
  // neon: insegna appesa in alto, sulla palazzina
  const glow = new THREE.MeshBasicMaterial({ transparent: true, toneMapped: false, map: canvasTexture(1024, 200, (g, w, h) => {
    g.font = heading(150);
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.lineJoin = 'round';
    g.shadowColor = '#ff2fa0';
    g.shadowBlur = 34;
    g.strokeStyle = '#ff5cb8';
    g.lineWidth = 12;
    g.strokeText(text, w / 2, h / 2 + 6, w - 90);
    g.shadowBlur = 0;
    g.strokeStyle = '#fff0f8';
    g.lineWidth = 4;
    g.strokeText(text, w / 2, h / 2 + 6, w - 90);
  }) });
  mesh(group, G.rbox(6.3, 1.4, 0.12, 0.05), std(0x1c1b26, 0.6), { pos: [0, 3.05, -2.05] });
  mesh(group, new THREE.PlaneGeometry(6.1, 1.2), glow, { pos: [0, 3.05, -1.97], shadow: false });
  return { group, update(t) { glow.opacity = Math.sin(t * 2.1) > 0.93 ? 0.35 + 0.5 * Math.abs(Math.sin(t * 40)) : 1; } }; // ogni tanto sfarfalla
}

/** Tabellone su due gambe. */
export function makeSign(text) {
  const g = new THREE.Group();
  for (const s of [-1, 1]) mesh(g, G.rbox(0.12, 2.2, 0.12, 0.03), std(WOOD, 0.8), { pos: [s * 0.8, 1.1, 0] });
  mesh(g, G.rbox(2.1, 1.3, 0.12, 0.05), std(WOOD, 0.8), { pos: [0, 1.6, 0.05] });
  plate(g, sign(480, 280, text, { bg: '#1f5136', fg: '#f6fff8', size: 92 }), 1.92, 1.12, [0, 1.6, 0.13]);
  return g;
}

function buildYard(blocks) {
  const yard = new THREE.Group();
  const still = new THREE.Group();
  yard.add(still);
  const block = (x, z, w, d) => blocks.push({ x, z, w, d });
  const wood = std(WOOD, 0.8);

  mesh(still, new THREE.PlaneGeometry(160, 110), std(0x7fb765, 1), { rot: [-Math.PI / 2, 0, 0], pos: [0, -0.03, -20] }).castShadow = false;
  mesh(still, new THREE.PlaneGeometry(38, 28), new THREE.MeshStandardMaterial({ map: dirt(), roughness: 1 }), { rot: [-Math.PI / 2, 0, 0], pos: [0, 0, -2.5] }).castShadow = false;

  // colline e montagne con la neve
  for (const [x, z, r, c] of [[-34, -44, 20, 0x5f9f63], [-8, -50, 24, 0x6cab69], [24, -46, 21, 0x5a9a62], [48, -50, 24, 0x68a868]]) mesh(still, G.sphere(r, 40, 20), std(c, 1), { pos: [x, -r * 0.62, z], scale: [1.3, 1, 1], shadow: false });
  for (const [x, h] of [[-46, 24], [-26, 31], [-4, 25], [16, 33], [40, 27]]) {
    mesh(still, new THREE.ConeGeometry(h * 0.75, h, 7), std(0x8296b8, 1), { pos: [x, h / 2 - 3, -72], shadow: false });
    mesh(still, new THREE.ConeGeometry(h * 0.235, h * 0.31, 7), std(0xffffff, 1), { pos: [x, h * 0.85 - 2.9, -71.8], shadow: false });
  }

  building(still, 0, -12);
  const jib = crane(yard, still, 7.5, -13);

  // sala trofei, da fuori
  mesh(still, G.rbox(8, 4, 3.6, 0.1), std(0xf1e3c4, 0.9), { pos: [-11, 2, -9.9] });
  mesh(still, G.rbox(8.6, 0.35, 4.2, 0.08), std(0x14265c, 0.6), { pos: [-11, 4.1, -9.9] });
  for (const x of [-14.3, -12.6, -9.4, -7.7]) mesh(still, G.cyl(0.2, 0.24, 3.4, 20), std(0xffffff, 0.7), { pos: [x, 1.7, -7.95] });
  mesh(still, G.rbox(8, 0.5, 0.7, 0.05), std(0xffffff, 0.7), { pos: [-11, 3.6, -7.95] });
  mesh(still, G.rbox(1.8, 2.7, 0.16, 0.05), std(0xd9ab45, 0.3, 0.6), { pos: [-11, 1.35, -8.08] });
  for (const s of [-1, 1]) {
    mesh(still, G.rbox(0.76, 2.4, 0.16, 0.05), std(0x7a4e33, 0.6), { pos: [-11 + s * 0.41, 1.25, -8.02] });
    mesh(still, G.sphere(0.06, 12, 8), std(0xd9ab45, 0.3, 0.7), { pos: [-11 + s * 0.12, 1.25, -7.9] });
  }
  plate(still, sign(1024, 120, 'SALA TROFEI'), 4.6, 0.54, [-11, 4.62, -7.75]);
  mesh(still, G.rbox(4.7, 0.62, 0.1, 0.03), std(0xd9ab45, 0.3, 0.6), { pos: [-11, 4.62, -7.82] });
  trophy(still, -11, 4.25, -9, 3);

  // scuderia
  for (const x of [9.6, 14.4]) for (const z of [-10.6, -7.8]) mesh(still, G.rbox(0.3, 3.1, 0.3, 0.04), wood, { pos: [x, 1.55, z] });
  mesh(still, G.rbox(5, 3, 0.16, 0.03), std(0x8f4a34, 0.9), { pos: [12, 1.5, -10.7] });
  for (const s of [-1, 1]) {
    mesh(still, G.rbox(0.14, 3, 3, 0.03), std(0x8f4a34, 0.9), { pos: [12 + s * 2.45, 1.5, -9.2] });
    mesh(still, G.rbox(3.1, 0.18, 4, 0.05), std(0xc94f38, 0.8), { pos: [12 + s * 1.4, 3.55, -9.2], rot: [0, 0, s * -0.42] });
  }
  plate(still, sign(640, 110, 'SCUDERIA', { bg: '#7a2b1e', fg: '#fff3da' }), 2.8, 0.48, [12, 2.85, -7.6]);
  mesh(still, G.rbox(2.9, 0.58, 0.08, 0.03), wood, { pos: [12, 2.85, -7.66] });
  for (const [x, z] of [[10.4, -9.6], [13.7, -9.9]]) mesh(still, G.cyl(0.55, 0.55, 0.9, 24), std(0xe8c55f, 1), { pos: [x, 0.55, z], rot: [0, 0, Math.PI / 2] });

  // campetto con la porta
  mesh(still, new THREE.PlaneGeometry(9.6, 8), new THREE.MeshStandardMaterial({ map: turf(), roughness: 1 }), { rot: [-Math.PI / 2, 0, 0], pos: [11.6, 0.015, 3.6] }).castShadow = false;
  goal(still, 11.6, 0.2);
  block(11.6, -0.2, 4.4, 0.7);
  const ball = new THREE.MeshStandardMaterial({ map: ballTexture(), roughness: 0.45 });
  for (const [x, z] of [[11, 4.8], [14.6, 6.2]]) mesh(still, G.sphere(0.24), ball, { pos: [x, 0.24, z], rot: [x, z, 0] });

  // muro della difesa: le toppe compaiono quando è finito
  const wallMat = new THREE.MeshStandardMaterial({ map: bricks(), roughness: 0.95 });
  const patches = new THREE.Group();
  yard.add(patches);
  for (let r = 0; r < 4; r++) for (let i = 0; i < 6; i++) {
    const hole = [7, 10, 16].includes(r * 6 + i);
    mesh(hole ? patches : still, G.rbox(0.92, 0.46, 0.44, 0.02), hole ? std(0xd2d0c8, 1) : wallMat, { pos: [-13.3 + i * 0.92, 0.23 + r * 0.46, -0.6] });
  }
  block(-11, -0.6, 5.5, 0.45);
  plate(still, sign(640, 90, 'DIFESA: LAVORI IN CORSO', { bg: '#ffc62e', fg: '#26232b' }), 2.6, 0.37, [-11, 0.24, -0.36]);

  // attrezzi e materiali
  mixer(still, -4.6, -5.8);
  block(-4.6, -5.8, 1.4, 1.2);
  mesh(still, new THREE.ConeGeometry(1.25, 1.1, 28), std(0xe6c78d, 1), { pos: [-7.4, 0.5, -5.6] });
  block(-7.4, -5.6, 1.9, 1.7);
  for (const [x, z] of [[6.2, -2.6], [-6.4, 6.4]]) {
    mesh(still, G.rbox(1.6, 0.16, 1.2, 0.02), wood, { pos: [x, 0.08, z] });
    for (let k = 0; k < 3; k++) mesh(still, G.rbox(1.4 - k * 0.25, 0.3, 1, 0.02), wallMat, { pos: [x, 0.32 + k * 0.31, z] });
    block(x, z, 1.6, 1.2);
  }
  // banco del mister con i disegni
  mesh(still, G.rbox(2, 0.1, 1, 0.03), wood, { pos: [2.1, 0.95, -4.9] });
  for (const s of [-1, 1]) for (const d of [-0.35, 0.35]) mesh(still, G.rbox(0.09, 0.95, 0.09, 0.02), wood, { pos: [2.1 + s * 0.85, 0.47, -4.9 + d] });
  mesh(still, G.rbox(1.3, 0.015, 0.7, 0.005), std(0x3a6fd8, 0.9), { pos: [2.05, 1.01, -4.9], rot: [0, 0.12, 0] });
  mesh(still, G.cyl(0.06, 0.06, 0.8, 14), std(0xf7f6f2, 0.9), { pos: [2.6, 1.06, -4.65], rot: [Math.PI / 2, 0, 0.9] });
  block(2.1, -4.9, 2, 1);
  toilet(still, -16.6, -5.6);
  block(-16.6, -5.6, 1.3, 1.4);
  // coni e transenne
  for (const [x, z] of [[-3, 7.6], [3.8, 5.6], [6.3, 1], [-8, 3.8], [6.4, 7.8], [-14.6, 3]]) {
    mesh(still, G.rbox(0.46, 0.06, 0.46, 0.02), std(0xf0602a, 0.7), { pos: [x, 0.03, z] });
    mesh(still, new THREE.ConeGeometry(0.17, 0.62, 20), std(0xf0602a, 0.7), { pos: [x, 0.34, z] });
    mesh(still, G.cyl(0.075, 0.115, 0.14, 20), std(0xffffff, 0.7), { pos: [x, 0.36, z] });
  }
  for (let i = 0; i < 13; i++) { // recinzione davanti, bassa: non copre la vista
    const x = -18 + i * 3;
    mesh(still, G.rbox(0.12, 0.9, 0.12, 0.03), wood, { pos: [x - 1.4, 0.45, 9.9] });
    if (i !== 6) mesh(still, G.rbox(2.8, 0.2, 0.06, 0.02), std(i % 2 ? 0xd8392e : 0xffffff, 0.7), { pos: [x, 0.68, 9.9] });
  }
  for (const s of [-1, 1]) for (let i = 0; i < 6; i++) { // alberi ai lati
    const [x, z] = [s * (20.5 + (i % 2) * 2), -9 + i * 3.6];
    mesh(still, G.cyl(0.2, 0.28, 1.4, 12), std(0x7a4e33, 0.9), { pos: [x, 0.7, z] });
    for (const [dx, y, r] of [[0, 2.4, 1.3], [0.7, 1.9, 0.9], [-0.7, 2, 0.95]]) mesh(still, G.sphere(r, 20, 14), soft(i % 2 ? 0x4fa35a : 0x3f8f50), { pos: [x + dx, y, z] });
  }

  mergeStatic(still, { deep: true });
  mergeStatic(patches);
  return { yard, jib, patches };
}

/** Sala trofei: una teca per ogni voce di trophies. Ritorna i punti dove stanno. */
/** Fa camminare il puma: si ferma e guarda chi gli si mette davanti. Ritorna update(t, dt, pos). */
function prowl(puma, blocks) {
  const block = { x: 0, z: 0, w: 0, d: 0 };
  blocks.push(block);
  let walked = 0;
  let speed = 0;
  return (t, dt, pos) => {
    const { group: { position: p }, heading: h } = puma;
    const [dx, dz] = [pos.x - HALL_X - p.x, pos.z - p.z];
    const blocked = Math.hypot(dx - h.x * 1.2, dz - h.z * 1.2) < 1.3;
    speed += ((blocked ? 0 : 0.8) - speed) * (1 - Math.exp(-dt * (blocked ? 9 : 3)));
    walked += speed * dt;
    const side = Math.atan2(dx * h.z - dz * h.x, dx * h.x + dz * h.z);
    puma.update(walked, t, Math.hypot(dx, dz) < 3.5 ? THREE.MathUtils.clamp(side, -0.8, 0.8) * (1 - speed / 1.6) : 0);
    Object.assign(block, { x: HALL_X + p.x, z: p.z, w: 0.5 + Math.abs(h.x) * 1.7, d: 0.5 + Math.abs(h.z) * 1.7 });
  };
}

function buildHall(trophies, blocks) {
  const hall = new THREE.Group();
  hall.position.x = HALL_X;
  const gold = std(0xd9ab45, 0.3, 0.7);
  const wood = std(0xf3f1ec, 0.5);
  mesh(hall, new THREE.PlaneGeometry(40, 30), std(0x0f1b3d, 0.9), { rot: [-Math.PI / 2, 0, 0], pos: [0, -0.02, 0] }).castShadow = false;
  mesh(hall, new THREE.PlaneGeometry(17.4, 9.4), std(0xcdc5ba, 0.7), { rot: [-Math.PI / 2, 0, 0], pos: [0, 0, 0.6] }).castShadow = false;
  mesh(hall, G.rbox(3, 0.03, 9, 0.01), std(0xc93a20, 1), { pos: [0, 0.01, 0.6] });
  mesh(hall, G.rbox(17, 0.03, 1.8, 0.01), std(0xc93a20, 1), { pos: [0, 0.01, -1.3] });
  mesh(hall, G.rbox(17.6, 7, 0.3, 0.03), std(0x2f80d0, 0.9), { pos: [0, 3.5, -4.3] });
  for (const s of [-1, 1]) mesh(hall, G.rbox(0.3, 7, 9.4, 0.03), std(0x2f80d0, 0.9), { pos: [s * 8.85, 3.5, 0.4] });
  mesh(hall, G.rbox(17.4, 1.1, 0.1, 0.03), wood, { pos: [0, 0.55, -4.1] });
  mesh(hall, G.rbox(17.4, 0.08, 0.14, 0.02), gold, { pos: [0, 1.14, -4.08] });
  plate(hall, sign(1400, 170, 'SALA TROFEI'), 6, 0.73, [0, 3.75, -4.1]);

  const places = trophies.map((t, i) => {
    const n = trophies.length;
    const x = n < 2 ? 0 : -6.8 + (13.6 * i) / (n - 1);
    const z = -3.1;
    mesh(hall, G.rbox(1.3, 1, 0.9, 0.05), std(0x0f1b3d, 0.5), { pos: [x, 0.5, z] });
    mesh(hall, G.rbox(1.4, 0.1, 1, 0.03), gold, { pos: [x, 1.05, z] });
    plate(hall, sign(420, 130, t.plaque, { bg: '#ffc933', fg: '#0f1b3d' }), 1.1, 0.34, [x, 0.62, z + 0.46]);
    const color = { oro: 0xf2c14e, argento: 0xc9d2da, bronzo: 0xb87333 }[t.color] ?? 0xf2c14e;
    if (t.kind === 'coppa') trophy(hall, x, 1.1, z, 2.1, color);
    else if (t.kind === 'pallone') {
      mesh(hall, G.torus(0.2, 0.05), std(color, 0.25, 0.8), { pos: [x, 1.15, z], rot: [Math.PI / 2, 0, 0] });
      mesh(hall, G.sphere(0.4), new THREE.MeshStandardMaterial({ map: ballTexture(), color, roughness: 0.3, metalness: 0.4 }), { pos: [x, 1.55, z] });
    } else for (const a of [0, 2, 4]) mesh(hall, limb([[x, 1.55, z], [x + Math.cos(a) * 0.25, 1.52, z + Math.sin(a) * 0.2], [x + Math.cos(a) * 0.55, 1.12, z + Math.sin(a) * 0.4]], [0.012, 0.01, 0.01], { sides: 6 }), std(0xe9e7e2)); // vuota: un ragno
    mesh(hall, G.rbox(1.3, 1.5, 0.9, 0.03), new THREE.MeshStandardMaterial({ color: 0xcfe6ff, transparent: true, opacity: 0.14, roughness: 0.1, depthWrite: false }), { pos: [x, 1.85, z], shadow: false });
    blocks.push({ x: HALL_X + x, z, w: 1.3, d: 0.9 });
    return { x: HALL_X + x, z };
  });
  mergeStatic(hall, { deep: true });
  const puma = makePuma(PROWL);
  hall.add(puma.group);
  return { hall, places, puma: prowl(puma, blocks) };
}

/** Tutta la scenografia. blocks = ingombri { x, z, w, d } che fermano chi cammina. */
export function buildWorld(scene, trophies) {
  const blocks = [];
  const { yard, jib, patches } = buildYard(blocks);
  const { hall, places, puma } = buildHall(trophies, blocks);
  scene.add(yard, hall);
  return { yard, hall, jib, patches, places, blocks, puma };
}
