import * as THREE from 'three';
import { std, soft, flat, vinyl, mesh, G, canvasTexture, mergeStatic } from './toon.js';
import { limb } from './sculpt.js';
import { ballTexture, heading } from './studio.js';
import { glowMap } from './luminarie.js';
import { AREAS, blocker, plate, sign, rnd } from './tower.js';

// Il piazzale del cantiere: muro della difesa, campetto, scuderia con l'idromassaggio, banco del mister; e gli oggetti da raccogliere.

const WOOD = 0xb98246;
const BRICK = 0xb9553a;
const CONCRETE = 0xb4b2ab;
const STEEL = 0x8b929a;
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

/** Murale sul muro di fondo: il cavallo che esce dal sole. */
const mural = () => canvasTexture(1300, 560, (g, w, h) => {
  g.fillStyle = '#c8202f';
  g.fillRect(0, 0, w, h);
  g.save();
  g.translate(w / 2, h * 0.86);
  for (let i = 0; i < 24; i++) { // raggi
    g.rotate((Math.PI * 2) / 24);
    g.fillStyle = i % 2 ? '#d93a3f' : '#a81826';
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(1000, -130);
    g.lineTo(1000, 130);
    g.fill();
  }
  g.restore();
  g.fillStyle = '#ffc62e';
  g.beginPath();
  g.arc(w / 2, h * 0.86, 230, 0, 7);
  g.fill();
  g.fillStyle = '#1c1b20';
  g.translate(w / 2 - 190, h * 0.1);
  g.scale(3.6, 3.6);
  g.fill(new Path2D('M8 128 C6 96 14 74 30 58 C40 47 48 40 54 28 L52 10 L62 20 L70 6 L74 22 C84 30 90 42 97 55 C101 62 103 68 97 73 C92 77 87 74 82 70 C76 67 70 68 65 71 C70 86 72 104 66 128 Z')); // testa di cavallo
  g.fillStyle = '#c8202f';
  for (let i = 0; i < 6; i++) g.fill(new Path2D(`M${44 - i * 7} ${34 + i * 13} q-20 -4 -26 8 q16 -2 22 6 z`)); // la criniera è fuoco
  g.fillStyle = '#fff3da';
  g.beginPath();
  g.arc(72, 38, 4, 0, 7);
  g.fill();
});

/** Doghe di legno della tinozza. */
const staves = () => canvasTexture(512, 64, (g, w, h) => {
  for (let i = 0; i < 16; i++) {
    g.fillStyle = ['#a8703c', '#b98246', '#9c6534'][i % 3];
    g.fillRect(i * 32, 0, 32, h);
    g.fillStyle = 'rgba(60,30,12,.5)';
    g.fillRect(i * 32, 0, 3, h);
  }
}, { repeat: [2, 1] });

/** Escavatore giallo; ritorna il braccio, che dondola. */
function digger(parent, still, x, z) {
  const yellow = std(0xffb52e, 0.45);
  const black = std(0x2b2b30, 0.8);
  for (const s of [-1, 1]) {
    mesh(still, limb([[x - 1.5, 0.42, z + s], [x, 0.42, z + s], [x + 1.5, 0.42, z + s]], [0.42, 0.42, 0.42], { sides: 16 }), black);
    for (const d of [-1.2, -0.4, 0.4, 1.2]) mesh(still, G.cyl(0.26, 0.26, 0.86, 18), std(STEEL, 0.5, 0.3), { pos: [x + d, 0.42, z + s], rot: [Math.PI / 2, 0, 0] });
  }
  mesh(still, G.rbox(3.1, 1.1, 2.1, 0.25), yellow, { pos: [x - 0.2, 1.5, z] });
  mesh(still, G.rbox(1.35, 1.5, 1.3, 0.16), yellow, { pos: [x + 0.3, 2.7, z + 0.3] });
  mesh(still, G.rbox(1.05, 0.95, 1.34, 0.08), std(0x9fd4ee, 0.12, 0.2), { pos: [x + 0.34, 2.8, z + 0.31] });
  mesh(still, G.cyl(0.1, 0.1, 0.8, 12), black, { pos: [x - 1.3, 2.4, z - 0.5] });
  const arm = new THREE.Group();
  arm.position.set(x + 1.3, 1.6, z);
  parent.add(arm);
  mesh(arm, limb([[0, 0, 0], [1.3, 1.9, 0], [2.7, 2, 0]], [0.24, 0.22, 0.17]), yellow);
  mesh(arm, limb([[2.7, 2, 0], [3.1, 1, 0], [3.2, 0.2, 0]], [0.17, 0.15, 0.13]), yellow);
  mesh(arm, limb([[0.6, 0.4, 0.3], [1.6, 1.6, 0.3]], [0.06, 0.06]), std(STEEL, 0.3, 0.6));
  mesh(arm, new THREE.CylinderGeometry(0.62, 0.62, 1.1, 20, 1, false, 0, Math.PI), std(0x6a7078, 0.6, 0.3), { pos: [3.1, 0, 0], rot: [Math.PI / 2, 0.6, 0] });
  mergeStatic(arm);
  return arm;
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
export function toilet(parent, x, z) {
  const white = std(0xf3f5f7, 0.6);
  mesh(parent, G.rbox(1.2, 2.3, 1.2, 0.08), std(0x2c8fc4, 0.6), { pos: [x, 1.15, z] });
  mesh(parent, G.rbox(1.3, 0.18, 1.3, 0.06), white, { pos: [x, 2.36, z] });
  mesh(parent, G.rbox(0.06, 1.8, 0.85, 0.03), white, { pos: [x + 0.6, 1.05, z] });
}

/** Tabellone su due gambe. */
export function makeSign(text) {
  const g = new THREE.Group();
  for (const s of [-1, 1]) mesh(g, G.rbox(0.12, 2.2, 0.12, 0.03), std(WOOD, 0.8), { pos: [s * 0.8, 1.1, 0] });
  mesh(g, G.rbox(2.1, 1.3, 0.12, 0.05), std(WOOD, 0.8), { pos: [0, 1.6, 0.05] });
  plate(g, sign(480, 280, text, { bg: '#1f5136', fg: '#f6fff8', size: 92 }), 1.92, 1.12, [0, 1.6, 0.13]);
  return g;
}

/** Ritorna g (il gruppo), patches (le toppe del muro), ball (il pallone dei rigori) e update(t). */
export function buildYard(scene) {
  const yard = new THREE.Group();
  scene.add(yard);
  const still = new THREE.Group();
  yard.add(still);
  const block = blocker(AREAS.piazzale);
  const wood = std(WOOD, 0.8);

  mesh(still, new THREE.PlaneGeometry(38, 30.6), new THREE.MeshStandardMaterial({ map: dirt(), roughness: 1 }), { rot: [-Math.PI / 2, 0, 0], pos: [0, 0, -4.9] }).castShadow = false;

  // sotto la torre: muro di fondo col murale, bancali, tubi e la scala che non arriva
  mesh(still, G.rbox(25, 7.4, 0.4, 0.04), std(CONCRETE, 0.95), { pos: [0, 3.7, -18.6] });
  plate(still, mural(), 13, 5.6, [0, 3.4, -18.36]);
  for (let i = 0; i < 9; i++) mesh(still, G.rbox(2.6, 0.3, 0.62, 0.03), std(0xc8c5bc, 0.9), { pos: [-9.6, 0.2 + i * 0.36, -11.6 - i * 0.6] });
  for (let i = 0; i < 6; i++) mesh(still, G.cyl(0.34, 0.34, 3.4, 20), std(i % 2 ? 0xe8743a : 0xf08a4a, 0.7), { pos: [5.6 + (i % 3) * 0.72 + (i > 2 ? 0.36 : 0), 0.36 + (i > 2 ? 0.62 : 0), -14], rot: [Math.PI / 2, 0, 0] });
  const scoop = digger(yard, still, -3.6, -11.2);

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

  // l'idromassaggio: una tinozza di legno con l'acqua che bolle
  const TUB = { x: 12, z: -6.4, r: 1.5 };
  mesh(still, new THREE.CylinderGeometry(TUB.r, TUB.r * 0.94, 1.02, 40, 1, true), new THREE.MeshStandardMaterial({ map: staves(), roughness: 0.8, side: THREE.DoubleSide }), { pos: [TUB.x, 0.51, TUB.z] });
  for (const h of [0.2, 0.82]) mesh(still, G.torus(TUB.r + 0.01, 0.04), std(0xd9ab45, 0.3, 0.7), { pos: [TUB.x, h, TUB.z], rot: [Math.PI / 2, 0, 0] });
  mesh(still, G.torus(TUB.r, 0.09), wood, { pos: [TUB.x, 1.03, TUB.z], rot: [Math.PI / 2, 0, 0] });
  const water = mesh(yard, new THREE.CircleGeometry(TUB.r - 0.03, 40), new THREE.MeshStandardMaterial({ color: 0x4fd6e0, emissive: 0x1f8fa0, emissiveIntensity: 0.5, roughness: 0.15, transparent: true, opacity: 0.86 }), { pos: [TUB.x, 0.86, TUB.z], rot: [-Math.PI / 2, 0, 0], shadow: false });
  const foam = new THREE.InstancedMesh(G.sphere(0.13, 12, 8), std(0xffffff, 0.3), 26);
  yard.add(foam);
  const duck = new THREE.Group();
  yard.add(duck);
  mesh(duck, G.sphere(0.15, 18, 12), soft(0xffd23a), { scale: [1, 0.8, 1.25] });
  mesh(duck, G.sphere(0.1, 18, 12), soft(0xffd23a), { pos: [0, 0.17, 0.09] });
  mesh(duck, new THREE.ConeGeometry(0.04, 0.1, 10), soft(0xff7a2a), { pos: [0, 0.16, 0.21], rot: [Math.PI / 2, 0, 0] });
  const steam = Array.from({ length: 5 }, () => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowMap(), transparent: true, depthWrite: false }));
    yard.add(s);
    return s;
  });

  // campetto con la porta
  mesh(still, new THREE.PlaneGeometry(9.6, 8), new THREE.MeshStandardMaterial({ map: turf(), roughness: 1 }), { rot: [-Math.PI / 2, 0, 0], pos: [11.6, 0.015, 3.6] }).castShadow = false;
  goal(still, 11.6, 0.2);
  block(11.6, -0.2, 4.4, 0.7);
  const ball = new THREE.MeshStandardMaterial({ map: ballTexture(), roughness: 0.45 });
  const penalty = mesh(yard, G.sphere(0.24), ball, { pos: [11.6, 0.24, 5.4] });
  for (const [x, z] of [[8.2, 6.6], [14.6, 6.2]]) mesh(still, G.sphere(0.24), ball, { pos: [x, 0.24, z], rot: [x, z, 0] });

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
  for (const s of [-1, 1]) for (let i = 0; i < 5; i++) { // alberi ai lati
    const [x, z] = [s * (19 + (i % 2) * 1.2), -17 + i * 5.6];
    mesh(still, G.cyl(0.2, 0.28, 1.4, 12), std(0x7a4e33, 0.9), { pos: [x, 0.7, z] });
    for (const [dx, y, r] of [[0, 2.4, 1.3], [0.7, 1.9, 0.9], [-0.7, 2, 0.95]]) mesh(still, G.sphere(r, 20, 14), soft(i % 2 ? 0x4fa35a : 0x3f8f50), { pos: [x + dx * 0.8, y, z] });
  }

  mergeStatic(still, { deep: true });
  mergeStatic(patches);
  mergeStatic(duck);
  const o = new THREE.Object3D();
  return { g: yard, patches, ball: penalty, update(t) {
    scoop.rotation.z = -0.1 + Math.sin(t * 0.5) * 0.16;
    for (let i = 0; i < 26; i++) { // le bolle salgono, si gonfiano e scoppiano
      const [a, r, k] = [rnd(i) * 6.28, Math.sqrt(rnd(i + 30)) * 1.3, (t * (0.5 + rnd(i + 60)) + rnd(i + 90)) % 1];
      o.position.set(TUB.x + Math.cos(a) * r, 0.84 + k * 0.1, TUB.z + Math.sin(a) * r);
      o.scale.setScalar(Math.sin(k * Math.PI) * (0.5 + rnd(i + 5)));
      o.updateMatrix();
      foam.setMatrixAt(i, o.matrix);
    }
    foam.instanceMatrix.needsUpdate = true;
    water.position.y = 0.86 + Math.sin(t * 3) * 0.012;
    duck.position.set(TUB.x + Math.cos(t * 0.35) * 1.12, 0.93 + Math.sin(t * 3) * 0.03, TUB.z + Math.sin(t * 0.35) * 1.12);
    duck.rotation.y = -t * 0.35;
    steam.forEach((s, i) => {
      const k = (t * 0.22 + i / 5) % 1;
      s.position.set(TUB.x + Math.sin(i * 2.4 + k * 2) * 0.8, 1.1 + k * 2.6, TUB.z + 0.4);
      s.scale.setScalar(0.8 + k * 1.6);
      s.material.opacity = Math.sin(k * Math.PI) * 0.4;
    });
  } };
}
