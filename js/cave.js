import * as THREE from 'three';
import { std, flat, soft, mesh, G, canvasTexture, mergeStatic, vinyl } from './toon.js';
import { lostArm } from './barroom.js';
import { plate } from './garden.js';
import { heading } from './studio.js';
import { grid, limb } from './sculpt.js';
import { at, noise } from './village.js';

// La grotta degli stregoni: un frantoio ipogeo scavato nel tufo, sotto la piazza. Al posto delle olive la macina pesta pozioni.
// Ci si scende dal pozzo. Tutto è rispetto al centro della grotta, CAVE.
export const CAVE = { x: 3.1, y: -27, z: -6.6 };
const HALL = { w: 14.5, h: 9, front: 17, back: -9.5 };
const SHAFT = { x: 0, z: 6.9, r: 0.95 }; // il pozzo: stessa verticale di WELL in village.js
const MILL = { x: 0, z: -2.6, r: 2.5 };
const BOOK = { x: -8.3, z: -2.2, turn: 0.45 };
const PITCH = { x: -5.7, z: 2.5, turn: 0.2 };
const POT = { x: 7.9, z: -0.7 };
const SPIDER = { x: 4.7, y: 5.3, z: -3.4 };
const PUSH = 3.3; // a che distanza dal centro cammina chi spinge
const SPIN = 2.4; // secondi di giri veloci

const v = (...p) => new THREE.Vector3(...p);
const TUFA = std(0xd8a968, 0.95);
const PALE = std(0xecc78c, 0.95);
const WOOD = std(0x6f4a30, 0.85);
const IRON = std(0x2b2a2c, 0.5, 0.5);
const BRASS = std(0xd0a04c, 0.3, 0.7);
const DARK = std(0x20141c, 1);
const BONE = std(0xf6eedc, 0.8);
const SACK = std(0xc9a26c, 1);
const FLAME = flat(0xffb84a);
const BREWS = [0x8dff6a, 0xc06bff, 0xff6fb0, 0x5fd0ff, 0xffb03a];

const now = () => performance.now() / 1000;
let spun = -99;
/** Fa girare forte la macina; ritorna i secondi che ci mette, o 0 se sta già girando. */
export function spinMill() {
  if (now() - spun < SPIN) return 0;
  spun = now();
  return SPIN;
}

/** Pareti e volta: una galleria scavata a mano che si chiude in fondo. */
function rock(parent) {
  const map = canvasTexture(1024, 1024, (g, w) => {
    g.fillStyle = '#c9975a';
    g.fillRect(0, 0, w, w);
    for (let i = 0; i < 1500; i++) { // i segni del piccone
      const [x, y, a] = [noise(i) * w, noise(i + 2000) * w, 0.7 + (noise(i + 4000) - 0.5) * 0.7];
      g.strokeStyle = ['rgba(122,74,40,.15)', 'rgba(246,212,154,.17)', 'rgba(156,98,54,.14)'][i % 3];
      g.lineWidth = 3 + noise(i + 90) * 6;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * 46, y + Math.sin(a) * 46); g.stroke();
    }
  }, { repeat: [7, 5] });
  const bump = (a, z) => 0.42 * Math.sin(a * 9 + z * 0.8) * Math.cos(z * 0.7 + a * 3) + 0.26 * Math.sin(a * 21 + z * 1.9) + 0.16 * Math.cos(a * 33 - z * 2.7);
  const shell = grid(90, 60, (u, t) => {
    const z = HALL.front + (HALL.back - HALL.front) * t;
    const close = Math.sqrt(Math.max(0, 1 - Math.max(0, (t - 0.72) / 0.28) ** 2.6)); // in fondo si stringe
    const a = Math.PI * u;
    const q = 1 + (bump(a, z) * 0.9) / 9;
    const pow = (n) => Math.sign(n) * Math.abs(n) ** 0.62;
    return [pow(Math.cos(a)) * HALL.w * (0.45 + 0.55 * close) * q * (close ? 1 : 0), pow(Math.sin(a)) * HALL.h * (0.25 + 0.75 * close) * q * (close ? 1 : 0) - 0.15, z];
  });
  mesh(parent, shell, new THREE.MeshStandardMaterial({ map, roughness: 1, side: THREE.FrontSide }), { receive: true }).castShadow = false;
  const slabs = canvasTexture(1024, 1024, (g, w) => {
    g.fillStyle = '#7a5236';
    g.fillRect(0, 0, w, w);
    for (let r = 0; r < 7; r++) for (let i = -1; i < 6; i++) {
      g.fillStyle = ['#b98a58', '#ad7d4d', '#c59866', '#a57548'][Math.floor(noise(r * 13 + ((i + 6) % 6)) * 4)];
      g.beginPath(); g.roundRect(i * 170.7 + (r % 2) * 85 + 5, r * 146.3 + 5, 160, 136, 22); g.fill();
    }
  }, { repeat: [5, 4.4] });
  mesh(parent, new THREE.PlaneGeometry(34, 30), new THREE.MeshStandardMaterial({ map: slabs, roughness: 0.8 }), { pos: [0, 0, 3], rot: [-Math.PI / 2, 0, 0] }).castShadow = false;
  // pilastri lasciati nella roccia e una galleria che va chissà dove
  for (const [x, z, r] of [[-11.6, -5.4, 1.2], [11.2, -5.6, 1.3], [-4.4, -8, 0.9], [4.2, -8.1, 0.9]]) mesh(parent, limb([[x, -0.3, z], [x, 1.6, z], [x + 0.1, 5, z], [x, 9, z]], [r * 1.35, r * 0.85, r * 0.8, r * 1.9], { sides: 14, rings: 16 }), TUFA);
  const arch = (w, h, depth) => {
    const s = new THREE.Shape();
    s.moveTo(-w / 2, 0); s.lineTo(-w / 2, h - w / 2); s.absarc(0, h - w / 2, w / 2, Math.PI, 0, true); s.lineTo(w / 2, 0);
    return new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false });
  };
  const tunnel = at(parent, 0, 0, -7.6);
  mesh(tunnel, arch(3.5, 4.3, 0.3), PALE);
  plate(tunnel, canvasTexture(256, 320, (g, w, h) => {
    const r = g.createRadialGradient(w / 2, h * 0.62, 6, w / 2, h * 0.62, h * 0.6);
    [[0, '#9b4dff'], [0.35, '#4a1f86'], [1, '#160a26']].forEach(([k, c]) => r.addColorStop(k, c));
    g.beginPath(); g.moveTo(0, h); g.lineTo(0, w / 2); g.arc(w / 2, w / 2, w / 2, Math.PI, 0); g.lineTo(w, h); g.clip();
    g.fillStyle = r;
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#c8ff8a';
    for (const [x, y] of [[70, 150], [186, 120], [130, 210], [60, 236]]) for (const s of [-9, 9]) { g.beginPath(); g.ellipse(x + s, y, 5, 7, 0, 0, 7); g.fill(); }
  }), 2.9, 3.7, [0, 1.85, 0.32]);
  tunnel.children.at(-1).material.transparent = true;
  for (const [x, turn] of [[-9.6, 0.62], [9.2, -0.62]]) { // le nicchie, con barattoli e bottiglie
    const n = at(parent, x, 0.9, -5.9, turn);
    mesh(n, arch(4, 4.2, 0.3), PALE);
    mesh(n, arch(3.5, 3.9, 0.1), DARK, { pos: [0, 0.05, 0.26] });
    for (let r = 0; r < 3; r++) {
      mesh(n, G.rbox(3.4, 0.09, 0.6, 0.02), WOOD, { pos: [0, 0.35 + r * 1.05, 0.55] });
      for (let i = 0; i < 7; i++) {
        const k = i + r * 7 + (x > 0 ? 40 : 0);
        const [px, py, h] = [(i - 3) * 0.46, 0.4 + r * 1.05, 0.34 + noise(k) * 0.3];
        if (r === 2 && Math.abs(i - 3) > 2) continue; // lassù si stringe
        const brew = BREWS[Math.floor(noise(k + 7) * 5)];
        if (k % 5 === 3) { mesh(n, G.sphere(0.16, 14, 10), BONE, { pos: [px, py + 0.17, 0.55] }); for (const s of [-1, 1]) mesh(n, G.sphere(0.045, 8, 6), DARK, { pos: [px + s * 0.06, py + 0.18, 0.69] }); continue; }
        mesh(n, k % 2 ? G.cyl(0.15, 0.17, h, 14) : G.sphere(0.19, 14, 10), flat(new THREE.Color(brew).multiplyScalar(0.72).getHex()), { pos: [px, py + (k % 2 ? h / 2 : 0.18), 0.55], shadow: false });
        mesh(n, G.cyl(0.06, 0.07, 0.2, 10), std(0x9a7a52, 0.9), { pos: [px, py + (k % 2 ? h : 0.36) + 0.06, 0.55] });
      }
    }
  }
}

/** La bambolina di pezza: maglia di una squadra qualunque, bottoni per occhi, spilloni. */
function doll(parent, kit, i) {
  mesh(parent, G.sphere(0.3, 16, 12), SACK, { pos: [0, 0.62, 0], scale: [1, 0.92, 0.8] });
  mesh(parent, limb([[0, 0.4, 0], [0, 0.15, 0], [0, -0.12, 0]], [0.13, 0.22, 0.2], { sides: 12, rings: 8 }), kit);
  for (const s of [-1, 1]) {
    mesh(parent, limb([[s * 0.12, 0.3, 0], [s * 0.42, 0.18, 0]], [0.09, 0.08], { sides: 8, rings: 4 }), SACK);
    mesh(parent, limb([[s * 0.1, -0.15, 0], [s * 0.15, -0.5, 0]], [0.1, 0.09], { sides: 8, rings: 4 }), SACK);
    mesh(parent, G.cyl(0.055, 0.055, 0.03, 12), DARK, { pos: [s * 0.11, 0.66, 0.235], rot: [Math.PI / 2, 0, 0] });
  }
  for (let k = 0; k < 3; k++) {
    const a = noise(i * 5 + k) * 2.4 - 1.2;
    const y = 0.5 + noise(i + k * 9) * 0.35 - (k === 2 ? 0.55 : 0);
    mesh(parent, limb([[Math.sin(a) * 0.15, y, 0.14], [Math.sin(a) * 0.62, y + 0.16, 0.42]], [0.012, 0.012], { sides: 5, rings: 2 }), IRON);
    mesh(parent, G.sphere(0.055, 10, 8), std([0xe23b30, 0xffc93a, 0x4aa8ff][k], 0.4), { pos: [Math.sin(a) * 0.62, y + 0.16, 0.42] });
  }
}
const KITS = [0x3f6fc4, 0xb3202c, 0x2f8f56, 0xf0ece0, 0x7a2f6a, 0xe58a2a, 0x2a2a30].map((c) => std(c, 0.85));

/** Il campetto su cui si spostano rigori e pali: candele agli angoli, bamboline in campo. */
function pitch(parent) {
  const g = at(parent, PITCH.x, 0, PITCH.z, PITCH.turn);
  mesh(g, G.rbox(3.4, 0.16, 2.2, 0.04), WOOD, { pos: [0, 1, 0] });
  for (const x of [-1.4, 1.4]) for (const z of [-0.8, 0.8]) mesh(g, G.cyl(0.08, 0.1, 0.95, 10), WOOD, { pos: [x, 0.48, z] });
  mesh(g, new THREE.PlaneGeometry(3.05, 1.9), new THREE.MeshStandardMaterial({ roughness: 1, map: canvasTexture(610, 380, (c, w, h) => {
    for (let i = 0; i < 8; i++) { c.fillStyle = i % 2 ? '#3f9a4c' : '#4fae58'; c.fillRect((i * w) / 8, 0, w / 8, h); }
    c.strokeStyle = '#f4f8ec';
    c.lineWidth = 7;
    c.strokeRect(14, 14, w - 28, h - 28);
    c.beginPath(); c.moveTo(w / 2, 14); c.lineTo(w / 2, h - 14); c.stroke();
    c.beginPath(); c.arc(w / 2, h / 2, 56, 0, 7); c.stroke();
    for (const x of [14, w - 114]) c.strokeRect(x, h / 2 - 92, 100, 184);
    c.fillStyle = '#c9252f'; // il dischetto vero e quello spostato
    c.beginPath(); c.arc(w - 82, h / 2 - 46, 11, 0, 7); c.fill();
    c.fillStyle = 'rgba(255,255,255,.7)';
    c.beginPath(); c.arc(w - 82, h / 2, 8, 0, 7); c.fill();
    c.strokeStyle = '#c9252f';
    c.lineWidth = 5;
    c.setLineDash([9, 8]);
    c.beginPath(); c.moveTo(w - 82, h / 2 - 10); c.lineTo(w - 82, h / 2 - 34); c.stroke();
  }) }), { pos: [0, 1.085, 0], rot: [-Math.PI / 2, 0, 0], shadow: false, receive: true });
  for (const s of [-1, 1]) mesh(g, limb([[s * 1.46, 1.08, -0.3], [s * 1.46, 1.42, -0.3], [s * 1.46, 1.42, 0.3], [s * 1.46, 1.08, 0.3]], Array(4).fill(0.022), { sides: 6, rings: 20 }), BONE);
  for (const x of [-1.55, 1.55]) for (const z of [-0.95, 0.95]) {
    mesh(g, G.cyl(0.07, 0.09, 0.34, 10), BONE, { pos: [x, 1.24, z] });
    mesh(g, G.sphere(0.055, 8, 6), FLAME, { pos: [x, 1.49, z], scale: [0.7, 1.6, 0.7], shadow: false });
  }
  for (const [x, z, i, a] of [[-0.95, -0.2, 0, 0.2], [-0.3, 0.45, 1, -0.3], [0.25, -0.5, 1, 0.4], [0.72, 0.4, 0, -0.2]]) {
    const d = at(g, x, 1.36, z, a);
    d.scale.setScalar(0.5);
    doll(d, KITS[i], i + x);
  }
  mesh(g, G.sphere(0.075, 14, 10), BONE, { pos: [1.05, 1.16, -0.23] });
}

/** Leggio di pietra col librone delle ricette. */
function book(parent) {
  const g = at(parent, BOOK.x, 0, BOOK.z, BOOK.turn);
  mesh(g, limb([[0, -0.1, 0], [0, 0.5, 0], [0, 1.15, 0]], [0.55, 0.32, 0.46], { sides: 14 }), TUFA);
  const top = at(g, 0, 1.45, 0);
  top.rotation.x = 0.62;
  mesh(top, G.rbox(2.25, 0.12, 1.5, 0.04), std(0x5a2130, 0.8));
  for (const s of [-1, 1]) {
    mesh(top, G.rbox(1.02, 0.16, 1.32, 0.05), BONE, { pos: [s * 0.52, 0.12, 0], rot: [0, 0, s * 0.06] });
    const page = at(top, s * 0.52, 0.21, 0);
    page.rotation.z = s * 0.06;
    mesh(page, new THREE.PlaneGeometry(0.94, 1.22), new THREE.MeshStandardMaterial({ roughness: 1, map: canvasTexture(376, 488, (c, w, h) => {
      c.fillStyle = '#f3e4c0';
      c.fillRect(0, 0, w, h);
      c.fillStyle = '#6a2f8a';
      c.font = heading(58);
      c.fillText(s < 0 ? 'RICETTE' : 'RIMEDI', 34, 80, w - 68);
      c.fillStyle = 'rgba(80,50,40,.65)';
      for (let i = 0; i < 9; i++) c.fillRect(34, 118 + i * 25, (0.55 + noise(i + s * 7 + 9) * 0.45) * (w - 68), 9);
      c.fillStyle = s < 0 ? '#6fbf4a' : '#b3202c';
      c.beginPath(); c.arc(w / 2, h - 74, 46, 0, 7); c.fill();
      c.fillStyle = '#f3e4c0';
      for (const e of [-1, 1]) { c.beginPath(); c.arc(w / 2 + e * 17, h - 80, 9, 0, 7); c.fill(); }
    }) }), { rot: [-Math.PI / 2, 0, 0], shadow: false, receive: true });
  }
  for (const s of [-1, 1]) { mesh(g, G.cyl(0.1, 0.12, 0.6, 12), BONE, { pos: [s * 1.3, 1.45, -0.35] }); mesh(g, G.cyl(0.2, 0.14, 1.15, 12), TUFA, { pos: [s * 1.3, 0.58, -0.35] }); mesh(g, G.sphere(0.08, 10, 8), FLAME, { pos: [s * 1.3, 1.86, -0.35], scale: [0.7, 1.6, 0.7], shadow: false }); }
}

/** La vasca della macina, il calderone, le giare, le radici dell'ulivo di sopra. */
function furniture(parent) {
  const m = at(parent, MILL.x, 0, MILL.z);
  mesh(m, new THREE.LatheGeometry([[0, 0], [MILL.r + 0.22, 0], [MILL.r + 0.1, 0.9], [MILL.r - 0.2, 1.02], [MILL.r - 0.36, 0.76], [0, 0.72]].map((p) => new THREE.Vector2(...p)), 48), PALE);
  for (let i = 0; i < 18; i++) mesh(m, G.rbox(0.62, 0.3, 0.12, 0.04), TUFA, { pos: [Math.sin(i * 0.349) * (MILL.r + 0.14), 0.42, Math.cos(i * 0.349) * (MILL.r + 0.14)], rot: [0, i * 0.349, 0] });
  mesh(m, G.cyl(0.17, 0.2, 8.6, 14), WOOD, { pos: [0, 4.3, 0] });
  const black = std(0x26232b, 0.45, 0.4);
  const pot = at(parent, POT.x, 0, POT.z);
  mesh(pot, new THREE.LatheGeometry([[0.4, 0], [0.78, 0.26], [0.88, 0.62], [0.68, 1.02], [0.78, 1.14]].map((p) => new THREE.Vector2(...p)), 36), black, { pos: [0, 0.25, 0] });
  mesh(pot, G.torus(0.76, 0.08), black, { pos: [0, 1.39, 0], rot: [Math.PI / 2, 0, 0] });
  mesh(pot, G.cyl(0.73, 0.73, 0.03, 32), flat(0xb45cff), { pos: [0, 1.33, 0], shadow: false });
  for (let i = 0; i < 7; i++) mesh(pot, G.rbox(0.16, 0.16, 0.85, 0.06), WOOD, { pos: [Math.sin(i * 0.9) * 0.6, 0.1, Math.cos(i * 0.9) * 0.6], rot: [0, i * 0.9, 0] });
  for (let i = 0; i < 5; i++) mesh(pot, new THREE.ConeGeometry(0.13, 0.42, 8), i % 2 ? FLAME : flat(0xff6a2a), { pos: [Math.sin(i * 1.26) * 0.42, 0.28, Math.cos(i * 1.26) * 0.42 + 0.12], shadow: false });
  for (const [x, z, k, c] of [[10.6, 0.7, 1, 0xc7683f], [11.4, 2, 0.8, 0xd98a54], [10.2, 2.3, 0.62, 0xb85a38], [-10.9, 0.6, 1.05, 0xc7683f], [-11.2, 2.4, 0.75, 0xd98a54]]) {
    const g = at(parent, x, 0, z);
    g.scale.setScalar(k);
    mesh(g, new THREE.LatheGeometry([[0, 0], [0.3, 0], [0.72, 0.8], [0.62, 1.45], [0.3, 1.75], [0.38, 1.95]].map((p) => new THREE.Vector2(...p)), 28), std(c, 0.85));
    mesh(g, G.cyl(0.32, 0.32, 0.03, 20), DARK, { pos: [0, 1.85, 0] });
    for (const s of [-1, 1]) mesh(g, G.torus(0.2, 0.05), std(c, 0.85), { pos: [s * 0.55, 1.5, 0] });
  }
  const root = std(0x7d6148, 1);
  for (let i = 0; i < 9; i++) {
    const [x, z] = [-9 + i * 2.35, -4.2 - noise(i) * 3];
    mesh(parent, limb([[x, 9.4, z], [x + (noise(i + 2) - 0.5) * 1.6, 7.6, z + 0.4], [x + (noise(i + 5) - 0.5) * 2.4, 6.4 - noise(i + 6), z + 0.2]], [0.26, 0.14, 0.02], { sides: 8, rings: 14 }), root);
  }
  // la corda con le bamboline
  mesh(parent, limb([[-11, 6.5, -4.6], [-7.6, 5.7, -4.4], [-4, 6.5, -5]], [0.035, 0.035, 0.035], { sides: 5, rings: 20 }), SACK);
  // il fascio di luce del pozzo cade sul pavimento, dentro un cerchio di sassi
  for (let i = 0; i < 12; i++) mesh(parent, G.sphere(0.2, 10, 8), PALE, { pos: [SHAFT.x + Math.sin(i * 0.5236) * 1.25, 0.05, SHAFT.z + Math.cos(i * 0.5236) * 1.25], scale: [1.2, 0.6, 1] });
}

/** La taranta: ragnone peloso e contento, appeso a testa in su col tamburello. Ritorna gambe, e il gruppo da far dondolare. */
function spider(parent) {
  const g = at(parent, SPIDER.x, SPIDER.y, SPIDER.z, -0.25);
  const fur = vinyl({ color: 0x4a2b3a, roughness: 0.95 });
  const dark = vinyl({ color: 0x341d2b, roughness: 0.95 });
  const core = at(g, 0, 0, 0);
  mesh(core, G.sphere(1.05, 32, 22), fur, { pos: [0, 0.75, -0.75], scale: [1, 1.05, 1.1] });
  for (let i = 0; i < 4; i++) mesh(core, G.torus(0.98 - Math.abs(i - 1.2) * 0.13, 0.08), i % 2 ? soft(0xf2c21a) : soft(0xd8322e), { pos: [0, 0.35 + i * 0.36, -0.75], rot: [Math.PI / 2, 0, 0], shadow: false });
  mesh(core, G.sphere(0.72, 30, 20), fur, { pos: [0, 0, 0.15] });
  for (let i = 0; i < 40; i++) { // il pelo
    const [a, b] = [i * 2.4, Math.acos(1 - (2 * (i + 0.5)) / 40)];
    const d = [Math.sin(b) * Math.cos(a), Math.cos(b), Math.sin(b) * Math.sin(a)];
    mesh(core, limb([[d[0] * 0.95, 0.75 + d[1] * 1, -0.75 + d[2] * 1.05], [d[0] * 1.22, 0.75 + d[1] * 1.26, -0.75 + d[2] * 1.32]], [0.07, 0.004], { sides: 5, rings: 3 }), dark);
  }
  for (const s of [-1, 1]) {
    mesh(core, G.sphere(0.25, 20, 14), flat(0xffffff), { pos: [s * 0.27, 0.14, 0.72], shadow: false });
    mesh(core, G.sphere(0.14, 16, 12), flat(0x1d1218), { pos: [s * 0.24, 0.13, 0.88], shadow: false });
    mesh(core, G.sphere(0.045, 8, 6), flat(0xffffff), { pos: [s * 0.24 + 0.06, 0.2, 1], shadow: false });
    mesh(core, G.sphere(0.1, 12, 8), flat(0xffffff), { pos: [s * 0.5, 0.38, 0.52], shadow: false });
    mesh(core, G.sphere(0.055, 10, 8), flat(0x1d1218), { pos: [s * 0.51, 0.39, 0.6], shadow: false });
    mesh(core, new THREE.ConeGeometry(0.07, 0.2, 8), BONE, { pos: [s * 0.14, -0.42, 0.72], rot: [Math.PI, 0, 0] });
  }
  mesh(core, G.torus(0.26, 0.035, Math.PI), flat(0x1d1218), { pos: [0, -0.16, 0.8], rot: [0.25, 0, Math.PI], shadow: false });
  mergeStatic(core);
  const legs = [-1, 1].flatMap((s) => [0, 1, 2, 3].map((i) => {
    const p = at(g, s * 0.5, 0.05, 0.3 - i * 0.24);
    const [out, z, knee] = [0.8 + i * 0.24, 0.75 - i * 0.55, 0.35 + i * 0.42];
    mesh(p, limb([[0, 0, 0], [s * 0.85 * out, knee, z * 0.5], [s * 1.5 * out, knee * 0.2 - 0.15, z], [s * 1.75 * out, knee - 1.7, z * 1.1]], [0.16, 0.13, 0.1, 0.03], { sides: 10, rings: 20 }), fur);
    mesh(p, G.torus(0.13, 0.035), soft(0xf2c21a), { pos: [s * 0.85 * out, knee, z * 0.5], rot: [0, Math.PI / 2, 0.6], shadow: false });
    mergeStatic(p);
    return { p, s, i };
  }));
  const drum = at(g, 0, -0.95, 0.95);
  drum.rotation.x = -0.25;
  mesh(drum, G.cyl(0.52, 0.52, 0.16, 32), soft(0xd8322e), { rot: [Math.PI / 2, 0, 0] });
  mesh(drum, G.cyl(0.48, 0.48, 0.18, 32), BONE, { rot: [Math.PI / 2, 0, 0] });
  for (let i = 0; i < 10; i++) mesh(drum, G.cyl(0.075, 0.075, 0.05, 10), BRASS, { pos: [Math.sin(i * 0.628) * 0.54, Math.cos(i * 0.628) * 0.54, 0], rot: [0, 0, -i * 0.628] });
  mergeStatic(drum);
  mesh(g, G.cyl(0.02, 0.02, 6, 5), BONE, { pos: [0, 4.6, -0.75], shadow: false });
  return { g, legs, drum };
}

/** Costruisce la grotta; halo e puffs vengono da village.js, che la accende, la spegne e ne muove il fumo. */
export function buildCave(scene, data, { halo, puffs }) {
  const root = at(scene, CAVE.x, CAVE.y, CAVE.z);
  const still = new THREE.Group();
  rock(still);
  furniture(still);
  book(still);
  pitch(still);
  mergeStatic(still, { deep: true });
  root.add(still);

  // la canna del pozzo, coi lumi lungo la discesa
  const deep = -CAVE.y - HALL.h + 1;
  const shaft = at(root, SHAFT.x, 0, SHAFT.z);
  mesh(shaft, new THREE.CylinderGeometry(SHAFT.r, SHAFT.r, deep, 32, 1, true), new THREE.MeshStandardMaterial({ side: THREE.BackSide, roughness: 1, map: canvasTexture(512, 512, (g, w) => {
    g.fillStyle = '#5a3d2c';
    g.fillRect(0, 0, w, w);
    for (let r = 0; r < 8; r++) for (let i = -1; i < 6; i++) { g.fillStyle = ['#c79a62', '#b98a55', '#d3aa72'][Math.floor(noise(r * 7 + i + 3) * 3)]; g.beginPath(); g.roundRect(i * 102 + (r % 2) * 51 + 3, r * 64 + 3, 96, 58, 9); g.fill(); }
  }, { repeat: [1, 4] }) }), { pos: [0, -CAVE.y - deep / 2, 0], shadow: false });
  for (let i = 0; i < 6; i++) mesh(shaft, G.sphere(0.1, 10, 8), flat(BREWS[i % 5]), { pos: [Math.sin(i * 2) * 0.88, -CAVE.y - 2 - i * 2.8, Math.cos(i * 2) * 0.88], shadow: false });

  // la macina che gira nella pozione
  const brew = mesh(root, G.cyl(MILL.r - 0.3, MILL.r - 0.3, 0.02, 48), new THREE.MeshBasicMaterial({ color: 0x8dff6a, toneMapped: false }), { pos: [MILL.x, 0.86, MILL.z], shadow: false });
  const mill = at(root, MILL.x, 0, MILL.z);
  const beam = at(mill, 0, 0, 0);
  mesh(beam, limb([[-0.5, 1.95, 0], [1.6, 1.95, 0], [2.75, 1.75, 0], [PUSH + 0.45, 1.32, 0]], [0.12, 0.12, 0.1, 0.09], { sides: 10 }), WOOD);
  mesh(beam, G.cyl(0.32, 0.32, 0.5, 18), IRON, { pos: [0, 1.95, 0] });
  mergeStatic(beam);
  const wheel = at(mill, 1.42, 1.95, 0);
  mesh(wheel, G.cyl(1.1, 1.1, 0.52, 40), PALE, { rot: [0, 0, Math.PI / 2] });
  for (const s of [-1, 1]) for (let i = 0; i < 10; i++) mesh(wheel, G.rbox(0.03, 0.1, 0.62, 0.01), TUFA, { pos: [s * 0.265, Math.cos(i * 0.628) * 0.68, Math.sin(i * 0.628) * 0.68], rot: [-i * 0.628 + Math.PI / 2, 0, 0] });
  mesh(wheel, G.cyl(0.24, 0.24, 0.62, 18), IRON, { rot: [0, 0, Math.PI / 2] });
  mergeStatic(wheel);
  const bubbles = Array.from({ length: 16 }, (_, i) => mesh(root, G.sphere(0.1 + noise(i) * 0.12, 12, 8), new THREE.MeshBasicMaterial({ color: BREWS[i % 5], transparent: true, opacity: 0.85, toneMapped: false }), { shadow: false }));

  const arm = lostArm(root, { x: POT.x, y: 1.35, z: POT.z }, 0xb81f2d, 0xf2c21a);
  const taranta = spider(root);
  const dolls = KITS.slice(0, 6).map((kit, i) => {
    const t = i / 5;
    const g = at(root, -10.6 + t * 6.2, 6.4 - Math.sin(t * Math.PI) * 0.75, -4.5 + 0.15, 0.25);
    const d = at(g, 0, -1.5, 0);
    d.scale.setScalar(0.92);
    doll(d, kit, i + 11);
    mesh(d, G.cyl(0.015, 0.015, 0.75, 5), SACK, { pos: [0, 1.25, 0], shadow: false });
    mergeStatic(d);
    return g;
  });
  const glow = [[MILL.x, 1.2, MILL.z + 0.4, 8.5, 0x7dff6a, 0.32], [POT.x, 1.6, POT.z, 4.6, 0xb45cff, 0.5], [-9.4, 3, -4.6, 6, 0xffa040, 0.26], [9, 3, -4.6, 6, 0xc06bff, 0.3], [0, 2.2, -6.9, 6.5, 0x9b4dff, 0.4], [BOOK.x, 1.9, BOOK.z, 3.4, 0xffb050, 0.4], [PITCH.x, 1.4, PITCH.z, 4, 0xffb050, 0.3]].map(([x, y, z, size, color, opacity]) => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: halo, color, transparent: true, opacity, depthWrite: false, fog: false, blending: THREE.AdditiveBlending }));
    s.position.set(x, y, z);
    s.scale.setScalar(size);
    root.add(s);
    return s;
  });

  const inside = (x, y, z) => v(CAVE.x + x, CAVE.y + y, CAVE.z + z);
  const web = inside(SPIDER.x, SPIDER.y, SPIDER.z);
  const tint = new THREE.Color();
  let angle = 0.6;
  let last = null;
  return {
    root,
    lamps: [[0x8dff6a, 30, MILL.x, 1.9, MILL.z + 0.3, 9], [0xffb060, 42, BOOK.x + 0.6, 3.2, BOOK.z + 1.4, 12], [0xb45cff, 44, POT.x - 0.4, 2.7, POT.z + 0.9, 9], [0xffc890, 46, 0, 6, 4.6, 18], [0x9b4dff, 40, 0, 2.4, -6.1, 8], [0xffa860, 34, PITCH.x, 2.8, PITCH.z + 0.6, 8]]
      .map(([color, power, x, y, z, far]) => [color, power, CAVE.x + x, CAVE.y + y, CAVE.z + z, far]),
    smoke: puffs(root, [[MILL.x - 0.8, 0.9, MILL.z + 0.6, 1.3, 2.6, 0x9dff7a, 5], [POT.x, 1.4, POT.z, 1, 2.8, 0xc48cff, 5]]),
    spots: [
      ['macina', inside(MILL.x, 1.5, MILL.z + 0.6), 2.5, 1.4],
      ['spells', inside(BOOK.x, 1.7, BOOK.z + 0.4), 1.5, 1],
      ['taranta', web, 1.9, 1.5],
    ],
    shots: {
      macina: { pos: inside(0.6, 5, 5.6), look: inside(0, 1.5, MILL.z), half: 3.4 },
      spells: { pos: inside(BOOK.x + 1.9, 3.7, BOOK.z + 4.4), look: inside(BOOK.x, 1.7, BOOK.z), half: 1.9 },
    },
    update(t, actors, { talking, k, beat }) {
      if (!root.visible) { last = t; return; }
      const dt = Math.min(0.1, t - (last ?? t));
      last = t;
      const rush = t ? Math.max(0, 1 - (now() - spun) / SPIN) : 0;
      const speed = talking ? 0 : 0.42 + k * 0.7 + 4.2 * Math.sin(rush * Math.PI);
      angle += dt * speed;
      mill.rotation.y = angle;
      wheel.rotation.x = -angle * 1.3;
      const pusher = actors?.find((a) => a.id === 'paziente');
      if (pusher) { // cammina in tondo dietro la stanga
        const a = angle - 0.17;
        pusher.busy = true;
        pusher.group.position.x = CAVE.x + MILL.x + Math.cos(a) * PUSH;
        pusher.group.position.z = CAVE.z + MILL.z - Math.sin(a) * PUSH;
        pusher.walk = dt && speed ? Math.min(1, 0.4 + speed * 0.2) : 0;
        if (!talking) pusher.group.rotation.y = a + Math.PI;
      }
      tint.setHex(0x8dff6a).lerp(new THREE.Color(BREWS[Math.floor(now() * 6) % 5]), rush > 0 ? 0.8 : 0);
      brew.material.color.lerp(tint, 0.12);
      bubbles.forEach((m, i) => {
        const q = (t * (0.35 + rush) + i * 0.137) % 1;
        const a = i * 2.4;
        const r = 0.5 + noise(i + 4) * 1.5;
        m.position.set(MILL.x + Math.cos(a) * r, 0.86 + q * q * (0.7 + rush * 3), MILL.z + Math.sin(a) * r);
        m.scale.setScalar(Math.sin(Math.min(1, q * 1.15) * Math.PI) + 0.01);
      });
      glow.forEach((s, i) => { s.scale.setScalar(s.userData.size ??= s.scale.x); s.scale.multiplyScalar(1 + 0.06 * Math.sin(t * (3 + i) + i) + k * 0.12 * Math.cos(beat * Math.PI * 2)); });
      const hop = k * Math.abs(Math.sin(beat * Math.PI));
      taranta.g.position.y = SPIDER.y + Math.sin(t * 0.9) * 0.28 - hop * 0.5;
      taranta.g.rotation.z = Math.sin(t * 0.7) * 0.07 + k * Math.sin(beat * Math.PI) * 0.25;
      taranta.legs.forEach(({ p, s, i }) => { p.rotation.z = s * (Math.sin(t * 1.6 + i * 1.3) * 0.07 + k * Math.sin(beat * Math.PI * 2 + i * 1.6) * 0.32); });
      taranta.drum.rotation.z = Math.sin(t * 1.3) * 0.12 + k * Math.sin(beat * Math.PI * 6) * 0.35;
      web.set(CAVE.x + SPIDER.x, CAVE.y + taranta.g.position.y, CAVE.z + SPIDER.z);
      dolls.forEach((g, i) => { g.rotation.z = Math.sin(t * 1.2 + i * 1.7) * 0.09 + k * Math.sin(beat * Math.PI + i) * 0.4; });
      arm(t + 4);
    },
  };
}
