import * as THREE from 'three';
import { std, soft, flat, vinyl, mesh, G, canvasTexture, mergeStatic } from './toon.js';
import { grid, limb } from './sculpt.js';
import { heading } from './studio.js';
import { glowMap } from './luminarie.js';
import { AREAS, blocker, plate, rnd, sign } from './tower.js';

// La stanza nascosta del cantiere: l'archivio, le sue curiosità (stesse regole di js/curios) e la talpa che ci abita.
// Non è nel quadro del montacarichi: ci si entra solo dalla curiosità dei contenuti che ha "to": "archivio".
const GOLD = std(0xd9ab45, 0.3, 0.7);
const STEEL = std(0x8b929a, 0.4, 0.5);
const WOOD = std(0x7a4e33, 0.7);
const DARKWOOD = std(0x4f3226, 0.8);
const INK = std(0x26232b, 0.7);
const PAPER = std(0xfbf3dc, 0.9);
const RED = std(0xc8202f, 0.6);
const TAU = Math.PI * 2;

const halo = (parent, color, size, pos, opacity = 0.5) => {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowMap(), color, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending }));
  s.position.set(...pos);
  s.scale.setScalar(size);
  parent.add(s);
  return s;
};

/** Mattoni sporchi, più scuri verso l'alto: a destra ricominciano da sinistra. */
const bricks = () => canvasTexture(1024, 512, (g, w, h) => {
  g.fillStyle = '#4a2f2c';
  g.fillRect(0, 0, w, h);
  for (let y = 0; y < 20; y++) for (let x = -1; x < 16; x++) {
    const id = (x + 16) % 16;
    const n = rnd(id * 31 + y * 7);
    g.fillStyle = `hsl(${8 + n * 10} ${32 + n * 12}% ${26 + rnd(id + y * 53) * 11}%)`;
    g.beginPath();
    g.roundRect(x * 64 + (y % 2) * 32 + 2, y * 25.6 + 2, 60, 21.6, 4);
    g.fill();
  }
  const shade = g.createLinearGradient(0, 0, 0, h);
  shade.addColorStop(0, 'rgba(18,8,12,.75)');
  shade.addColorStop(0.5, 'rgba(18,8,12,0)');
  g.fillStyle = shade;
  g.fillRect(0, 0, w, h);
}, { repeat: [4, 1] });

// La stanza è una scatola: pareti a x = ±HALF e z = BACK. AREAS.archivio tiene chi cammina a più di un metro dai muri,
// e davanti le pareti continuano fin dietro la camera.
const HALF = 20;
const BACK = -8;
const FRONT = 24;
const HIGH = 8.8;
const ROUND = 1.4; // raggio degli angoli

/** Parete unica: fianco sinistro, fondo, fianco destro, con gli angoli tondi. */
function walls() {
  const [side, turn, back] = [FRONT - BACK - ROUND, (ROUND * Math.PI) / 2, 2 * (HALF - ROUND)];
  const total = 2 * side + 2 * turn + back;
  const at = (d) => {
    if (d < side) return [-HALF, FRONT - d];
    if (d < side + turn) { const a = (d - side) / ROUND; return [-HALF + ROUND - Math.cos(a) * ROUND, BACK + ROUND - Math.sin(a) * ROUND]; }
    if (d < side + turn + back) return [-HALF + ROUND + d - side - turn, BACK];
    const [x, z] = at(total - d);
    return [-x, z];
  };
  return grid(240, 1, (u, v) => { const [x, z] = at(u * total); return [x, v * HIGH, z]; });
}

/** Uno scaffale di faldoni lungo len, con le etichette [testo, x]. Guarda verso +z. */
function shelf(parent, len, seed, tags = []) {
  const files = [0x8f1c2a, 0x1c1b20, 0x2f4a6c, 0xb98246, 0x3f6b4a, 0xd8cdb4].map((c) => std(c, 0.85));
  mesh(parent, G.rbox(len, 0.14, 0.9, 0.03), DARKWOOD, { pos: [0, 0, 0.45], shadow: false });
  for (let x = -len / 2 + 0.3; x <= len / 2; x += (len - 0.6) / Math.round(len / 3)) mesh(parent, G.rbox(0.12, 0.6, 0.7, 0.03), DARKWOOD, { pos: [x, -0.3, 0.38], shadow: false });
  for (let x = -len / 2 + 0.2, i = seed; x < len / 2 - 0.4; i++) {
    const w = 0.17 + rnd(i) * 0.15;
    const tall = 0.72 + rnd(i + 30) * 0.32;
    if (rnd(i + 60) > 0.1) {
      mesh(parent, G.rbox(w, tall, 0.6, 0.02), files[Math.floor(rnd(i + 90) * files.length)], { pos: [x + w / 2, 0.07 + tall / 2, 0.5], rot: [0, 0, rnd(i + 120) > 0.88 ? -0.16 : 0], shadow: false });
      mesh(parent, G.rbox(w * 0.6, 0.26, 0.02, 0.01), PAPER, { pos: [x + w / 2, 0.07 + tall * 0.6, 0.81], shadow: false });
    }
    x += w + 0.03;
  }
  for (const [text, x] of tags) plate(parent, sign(420, 110, text, { bg: '#d9ab45', fg: '#26232b', size: 84 }), 1.5, 0.4, [x, -0.23, 0.93]);
}

/** La stanza. title = la scritta sopra la bacheca, years = le etichette degli scaffali. Ritorna { g, update } come gli altri piani. */
export function buildArchive({ g, still }, { title = '', years = [] } = {}) {
  const block = blocker(AREAS.archivio);
  const [DEEP, MID] = [FRONT - BACK, (FRONT + BACK) / 2];
  mesh(still, walls(), new THREE.MeshStandardMaterial({ map: bricks(), roughness: 1 }), { shadow: false, receive: true });
  mesh(still, new THREE.PlaneGeometry(HALF * 2, DEEP), new THREE.MeshStandardMaterial({ roughness: 0.8, map: canvasTexture(1024, 896, (c, w, h) => {
    for (let y = 0; y < 28; y++) for (let x = -1; x < 6; x++) { // assi di legno
      c.fillStyle = `hsl(22 34% ${19 + rnd(x * 5 + y * 13) * 9}%)`;
      c.fillRect(x * 200 + (y % 3) * 66, y * 32, 198, 30);
    }
  }) }), { rot: [-Math.PI / 2, 0, 0], pos: [0, 0, MID], shadow: false, receive: true });
  mesh(still, new THREE.PlaneGeometry(30, 3), new THREE.MeshStandardMaterial({ roughness: 1, map: canvasTexture(1024, 102, (c, w, h) => { // la guida rossa e nera
    c.fillStyle = '#1c1b20';
    c.fillRect(0, 0, w, h);
    c.fillStyle = '#8f1c2a';
    c.fillRect(0, 11, w, h - 22);
    c.fillStyle = '#d9ab45';
    for (const y of [15, h - 18]) c.fillRect(0, y, w, 3);
  }) }), { rot: [-Math.PI / 2, 0, 0], pos: [0, 0.012, -2.6], shadow: false, receive: true });
  for (const [r, c, y] of [[2.7, 0xd9ab45, 0.02], [2.58, 0x1c1b20, 0.024], [2.2, 0x8f1c2a, 0.028]]) mesh(still, new THREE.CircleGeometry(r, 56), std(c, 1), { rot: [-Math.PI / 2, 0, 0], pos: [0, y, -2.6], shadow: false, receive: true });
  mesh(still, new THREE.PlaneGeometry(HALF * 2, DEEP), std(0x2a1a1a, 1), { rot: [Math.PI / 2, 0, 0], pos: [0, HIGH, MID], shadow: false });
  for (let x = -16; x <= 16; x += 4) mesh(still, G.rbox(0.42, 0.5, DEEP, 0.06), DARKWOOD, { pos: [x, HIGH - 0.3, MID], shadow: false });
  mesh(still, G.rbox(HALF * 2 - 0.4, 0.34, 0.16, 0.04), DARKWOOD, { pos: [0, 0.17, BACK + 0.06], shadow: false });
  for (const s of [-1, 1]) mesh(still, G.rbox(0.16, 0.34, DEEP - 2, 0.04), DARKWOOD, { pos: [s * (HALF - 0.06), 0.17, MID + 1], shadow: false });

  // i faldoni delle stagioni, sul fondo e sui fianchi
  for (const [len, x, z, turn, tags] of [[34, 0, BACK, 0, years.map((y, i) => [y, i ? 9 : -9])], [10, -HALF, -1, Math.PI / 2, []], [10, HALF, -1, -Math.PI / 2, []]]) {
    const s = new THREE.Group();
    s.position.set(x, 5.05, z);
    s.rotation.y = turn;
    still.add(s);
    shelf(s, len, Math.round(x) + 40, tags);
  }
  if (title) {
    mesh(still, G.rbox(6.9, 0.9, 0.1, 0.04), INK, { pos: [0, 7.1, BACK + 0.1], shadow: false });
    plate(still, sign(1024, 124, title, { bg: '#c8202f', size: 80 }), 6.7, 0.8, [0, 7.1, BACK + 0.17]);
  }
  // schedari contro la parete destra, scatoloni negli angoli
  for (const [z, h] of [[-5.4, 2.5], [-4.2, 2], [-3, 2.5]]) {
    mesh(still, G.rbox(1, h, 1.1, 0.05), std(0x5f6f62, 0.6, 0.25), { pos: [HALF - 0.55, h / 2, z] });
    for (let y = 0.45; y < h - 0.1; y += 0.62) {
      mesh(still, G.rbox(0.05, 0.54, 0.96, 0.02), std(0x738677, 0.6, 0.25), { pos: [HALF - 1.06, y, z] });
      mesh(still, G.rbox(0.06, 0.06, 0.3, 0.02), GOLD, { pos: [HALF - 1.11, y + 0.08, z] });
    }
  }
  block(HALF - 0.55, -4.2, 1.1, 3.6);
  for (const [x, y, z, s, a] of [[-18.6, 0, -6.4, 1.2, 0.3], [-18.5, 0.9, -6.4, 0.85, -0.2], [-17.4, 0, -6.9, 0.8, 0.1], [-18.8, 0, 6.6, 1.2, 0.2], [18.7, 0, 6.4, 1.1, -0.3]]) {
    mesh(still, G.rbox(s, s * 0.75, s, 0.04), std(0xb58a5a, 0.95), { pos: [x, y + s * 0.375, z], rot: [0, a, 0] });
    if (!y) block(x, z, s, s);
  }
  // il cunicolo da cui si arriva, con la scaletta
  const [dx, dz] = AREAS.archivio.door;
  mesh(still, new THREE.CircleGeometry(1.15, 36), flat(0x0c0709), { pos: [dx, 1.7, dz], scale: [1, 1.45, 1], shadow: false });
  for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU; if (Math.sin(a) > -0.9) mesh(still, new THREE.DodecahedronGeometry(0.3 + rnd(i) * 0.12, 0), std(0x6f8a86, 1), { pos: [dx + Math.cos(a) * 1.2, 1.7 + Math.sin(a) * 1.72, dz + 0.05], rot: [i, i * 2, 0] }); }
  for (const s of [-0.36, 0.36]) mesh(still, limb([[dx + s, 0, dz + 0.75], [dx + s, 3.3, dz + 0.12]], [0.06, 0.06]), WOOD);
  for (let i = 0; i < 6; i++) mesh(still, G.cyl(0.045, 0.045, 0.74, 10), WOOD, { pos: [dx, 0.4 + i * 0.5, dz + 0.68 - i * 0.095], rot: [0, 0, Math.PI / 2] });
  block(dx, dz, 2.4, 1.4);
  mergeStatic(still, { deep: true });

  // le lampadine appese ai fili
  const bulbs = [-15, -7.5, 0, 7.5, 15].map((x) => {
    const b = new THREE.Group();
    b.position.set(x, HIGH - 0.6, -2.2);
    g.add(b);
    mesh(b, G.cyl(0.02, 0.02, 1.8, 6), INK, { pos: [0, -0.9, 0], shadow: false });
    mesh(b, new THREE.CylinderGeometry(0.12, 0.62, 0.4, 28, 1, true), new THREE.MeshStandardMaterial({ color: 0x7a1c28, roughness: 0.5, side: THREE.DoubleSide }), { pos: [0, -1.85, 0], shadow: false });
    mesh(b, G.sphere(0.17, 18, 12), flat(0xffe2a0), { pos: [0, -2.05, 0], shadow: false });
    halo(b, 0xffc070, 3.4, [0, -2.05, 0], 0.4);
    return b;
  });
  // la polvere nella luce
  const DUST = 110;
  const dust = new THREE.InstancedMesh(G.sphere(0.018, 6, 4), flat(0xffdca0), DUST);
  dust.frustumCulled = false;
  g.add(dust);
  const o = new THREE.Object3D();
  return { g, update(t) {
    bulbs.forEach((b, i) => { b.rotation.z = Math.sin(t * 0.9 + i * 2) * 0.05; });
    for (let i = 0; i < DUST; i++) {
      o.position.set((rnd(i) - 0.5) * 38 + Math.sin(t * 0.3 + i) * 0.5, 0.6 + ((rnd(i + 9) * 5 + t * 0.08) % 5), -7 + rnd(i + 5) * 13);
      o.updateMatrix();
      dust.setMatrixAt(i, o.matrix);
    }
    dust.instanceMatrix.needsUpdate = true;
  } };
}

/** La talpa: caschetto con la lampada, occhiali spessi, mezza fuori dal suo buco. */
export function makeMole() {
  const group = new THREE.Group();
  const fur = soft(0x5a4a4c);
  const pink = soft(0xf0a0a0);
  const earth = std(0x6a4a34, 1);
  for (let i = 0; i < 15; i++) { const a = (i / 15) * TAU; mesh(group, new THREE.DodecahedronGeometry(0.26 + rnd(i) * 0.16, 0), earth, { pos: [Math.cos(a) * 0.86, 0.1, Math.sin(a) * 0.7], rot: [i, i, 0] }); }
  mesh(group, new THREE.CircleGeometry(0.8, 28), flat(0x120a08), { pos: [0, 0.05, 0], rot: [-Math.PI / 2, 0, 0], scale: [1, 0.82, 1], shadow: false });
  mergeStatic(group);
  const body = new THREE.Group();
  group.add(body);
  mesh(body, limb([[0, 0, 0], [0, 0.55, 0], [0, 1.05, 0.04], [0, 1.4, 0.06]], [0.56, 0.6, 0.52, 0.4], { sides: 28 }), fur);
  mesh(body, limb([[0, 0.3, 0.3], [0, 0.65, 0.36], [0, 0.9, 0.3]], [0.26, 0.32, 0.2], { sides: 20 }), soft(0x7d6a68));
  const head = new THREE.Group();
  head.position.set(0, 1.3, 0.12);
  body.add(head);
  mesh(head, limb([[0, 0.05, 0.2], [0, 0, 0.5], [0, 0.03, 0.72]], [0.3, 0.2, 0.1], { sides: 20 }), fur);
  mesh(head, G.sphere(0.13), pink, { pos: [0, 0.06, 0.82] });
  for (const s of [-1, 1]) {
    mesh(head, G.torus(0.14, 0.035), INK, { pos: [s * 0.17, 0.22, 0.45], rot: [-0.15, s * 0.25, 0], shadow: false });
    mesh(head, new THREE.CircleGeometry(0.135, 24), flat(0xe6f4ff), { pos: [s * 0.17, 0.22, 0.455], rot: [-0.15, s * 0.25, 0], shadow: false });
    mesh(head, G.sphere(0.035, 10, 8), flat(0x160f18), { pos: [s * 0.15, 0.21, 0.475], shadow: false });
    for (const a of [-0.2, 0.1]) mesh(head, limb([[s * 0.1, 0.02, 0.68], [s * 0.34, 0.04 + a * 0.5, 0.66]], [0.012, 0.004], { sides: 6 }), INK, { shadow: false }); // baffi
  }
  mesh(head, new THREE.SphereGeometry(0.43, 28, 14, 0, TAU, 0, Math.PI / 2), std(0xffc62e, 0.4), { pos: [0, 0.2, 0], rot: [-0.12, 0, 0] });
  mesh(head, G.torus(0.43, 0.04), std(0xffc62e, 0.4), { pos: [0, 0.21, 0], rot: [Math.PI / 2 - 0.12, 0, 0] });
  mesh(head, G.cyl(0.1, 0.1, 0.1, 18), flat(0xfff2b0), { pos: [0, 0.47, 0.34], rot: [Math.PI / 2 - 0.4, 0, 0], shadow: false });
  const jaw = mesh(head, G.sphere(0.1), soft(0x7c2433), { pos: [0, -0.13, 0.6], scale: [1, 0.3, 0.8] });
  jaw.userData.keep = true;
  halo(head, 0xffe9a0, 1.5, [0, 0.5, 0.45], 0.55);
  const arms = [-1, 1].map((s) => {
    const arm = new THREE.Group();
    arm.position.set(s * 0.5, 0.85, 0.12);
    body.add(arm);
    mesh(arm, limb([[0, 0, 0], [s * 0.18, -0.12, 0.2], [s * 0.12, -0.18, 0.42]], [0.16, 0.14, 0.14]), fur);
    for (let i = 0; i < 4; i++) mesh(arm, limb([[s * 0.12 + (i - 1.5) * 0.1, -0.18, 0.44], [s * 0.12 + (i - 1.5) * 0.13, -0.22, 0.68]], [0.075, 0.02]), pink); // mani da scavo
    mergeStatic(arm);
    return arm;
  });
  mergeStatic(head);
  mergeStatic(body);
  return { group, update(t, dt, { speaking = false, yaw = 0 }) {
    head.rotation.y += (yaw * 0.7 - head.rotation.y) * (1 - Math.exp(-dt * 6));
    head.rotation.x = Math.sin(t * 1.7) * 0.05;
    body.position.y = -0.05 + Math.sin(t * 1.3) * 0.05;
    jaw.scale.y = speaking ? 0.7 + 0.5 * Math.sin(t * 17) : 0.3;
    arms.forEach((a, i) => { a.rotation.x = Math.sin(t * (speaking ? 7 : 1.5) + i * 2) * (speaking ? 0.35 : 0.08); });
  } };
}

export const HIDDEN = {
  /** Camicia appesa a un chiodo nella roccia: la manica è una leva, e il masso scorre. swap(true) = passaggio aperto. */
  camicia() {
    const group = new THREE.Group();
    const rock = std(0x557f80, 1);
    for (let i = 0; i < 13; i++) { // il bordo del passaggio
      const a = -0.25 + (i / 12) * (Math.PI + 0.5);
      mesh(group, new THREE.DodecahedronGeometry(0.42 + rnd(i) * 0.18, 0), rock, { pos: [Math.cos(a) * 1.5, 1.45 + Math.sin(a) * 1.75, -0.1], rot: [i, i * 2, 0] });
    }
    mesh(group, new THREE.CircleGeometry(1.4, 32), flat(0x1a0d08), { pos: [0, 1.5, -0.12], scale: [1, 1.25, 1], shadow: false });
    mergeStatic(group);
    const light = halo(group, 0xffb060, 4.4, [0, 1.4, 0.05], 0);
    const door = new THREE.Group();
    group.add(door);
    mesh(door, new THREE.DodecahedronGeometry(1.62, 1), rock, { pos: [0, 1.5, 0], scale: [0.92, 1.08, 0.24] });
    mesh(door, G.cyl(0.035, 0.035, 0.3, 8), STEEL, { pos: [0, 2.5, 0.5], rot: [Math.PI / 2 - 0.2, 0, 0] });
    mesh(door, G.torus(0.09, 0.02, Math.PI * 1.4), STEEL, { pos: [0, 2.44, 0.6], rot: [0, 0, -0.6] });
    mesh(door, limb([[-0.46, 2.12, 0.55], [0, 2.32, 0.58], [0.46, 2.12, 0.55]], [0.035, 0.04, 0.035]), WOOD);
    const cloth = vinyl({ color: 0x1b1a20, roughness: 0.85 });
    mesh(door, G.rbox(0.96, 1.25, 0.2, 0.09), cloth, { pos: [0, 1.6, 0.54] });
    for (const s of [-1, 1]) mesh(door, limb([[s * 0.04, 2.26, 0.62], [s * 0.2, 2.12, 0.68], [s * 0.12, 1.98, 0.69]], [0.05, 0.07, 0.015], { flat: 0.6 }), soft(0x33323c)); // il colletto
    for (let i = 0; i < 5; i++) mesh(door, G.sphere(0.028, 10, 8), flat(0xf4ead2), { pos: [0, 1.95 - i * 0.2, 0.65], shadow: false });
    mesh(door, limb([[-0.42, 2.08, 0.54], [-0.66, 1.75, 0.56], [-0.7, 1.2, 0.58]], [0.14, 0.13, 0.11]), cloth);
    mergeStatic(door);
    const sleeve = new THREE.Group();
    sleeve.position.set(0.42, 2.08, 0.54);
    door.add(sleeve);
    mesh(sleeve, limb([[0, 0, 0], [0.24, -0.33, 0.02], [0.28, -0.88, 0.04]], [0.14, 0.13, 0.11]), cloth);
    mesh(sleeve, G.torus(0.105, 0.025), flat(0xf4ead2), { pos: [0.28, -0.86, 0.04], rot: [Math.PI / 2, 0, 0], shadow: false });
    mergeStatic(sleeve);
    let open = false;
    let k = 0;
    let last = 0;
    return { group, block: [2.6, 1], swap(on) { open = on; }, update(t, close, since) {
      k = THREE.MathUtils.clamp(k + (open ? 1 : -1) * Math.min(t - last, 0.1) / 1.6, 0, 1);
      last = t;
      const e = THREE.MathUtils.smootherstep(k, 0, 1);
      door.position.x = e * 2.3;
      door.position.y = k > 0 && k < 1 ? Math.sin(t * 50) * 0.02 : 0;
      door.rotation.z = -e * 0.25;
      light.material.opacity = e * 0.65;
      sleeve.rotation.x = open ? -0.5 : Math.sin(t * 1.6) * 0.06 + close * Math.sin(t * 5) * 0.05;
    } };
  },

  /** Valigia pronta per una vacanza mai fatta: cappello, pinne, sabbia di cantiere. */
  valigia({ text }) {
    const group = new THREE.Group();
    const skin = std(0x2f8f86, 0.6);
    mesh(group, G.rbox(2.2, 0.6, 1.3, 0.12), skin, { pos: [0, 0.3, 0] });
    mesh(group, G.rbox(2.2, 1.25, 0.3, 0.12), skin, { pos: [0, 1.15, -0.85], rot: [-0.25, 0, 0] });
    mesh(group, G.rbox(1.96, 1.02, 0.06, 0.04), std(0xf2d7a8, 0.9), { pos: [0, 1.17, -0.68], rot: [-0.25, 0, 0] });
    plate(group, sign(420, 200, text, { bg: '#fff3da', fg: '#d8396a', size: 130 }), 1.2, 0.56, [0, 1.24, -0.62], [-0.25, 0, 0]);
    mesh(group, G.sphere(1, 28, 12), std(0xe8cf94, 1), { pos: [0, 0.55, 0], scale: [0.98, 0.16, 0.54] }); // sabbia
    for (const s of [-0.7, 0.7]) mesh(group, G.rbox(0.16, 0.2, 0.06, 0.02), GOLD, { pos: [s, 0.46, 0.66] });
    // cappello di paglia, pinne, cazzuola
    const straw = std(0xe6bd62, 0.95);
    mesh(group, G.cyl(0.56, 0.58, 0.05, 36), straw, { pos: [-0.5, 0.76, 0.05], rot: [0.22, 0, 0.1] });
    mesh(group, G.sphere(0.33, 24, 14), straw, { pos: [-0.5, 0.84, 0.04], scale: [1, 0.8, 1] });
    mesh(group, G.torus(0.32, 0.045), RED, { pos: [-0.5, 0.83, 0.04], rot: [Math.PI / 2 + 0.2, 0, 0] });
    for (const [x, a] of [[0.35, 0.3], [0.62, 0.05]]) mesh(group, limb([[x, 0.62, 0.35], [x + a * 0.3, 0.9, 0.05], [x + a, 1.35, -0.2]], [0.1, 0.17, 0.26], { flat: 0.25 }), std(0xff7a3a, 0.5));
    mesh(group, new THREE.ConeGeometry(0.2, 0.5, 3), STEEL, { pos: [0.95, 0.72, 0.3], rot: [Math.PI / 2, 0.5, 0], scale: [1, 1, 0.12] });
    mesh(group, G.cyl(0.05, 0.05, 0.3, 12), WOOD, { pos: [0.8, 0.86, 0.12], rot: [1, 0, 0.6] });
    // ombrellone, piantato in un secchio di calce
    mesh(group, G.cyl(0.34, 0.26, 0.5, 24), INK, { pos: [-1.75, 0.25, -0.3] });
    mesh(group, G.cyl(0.04, 0.04, 2.7, 10), PAPER, { pos: [-1.75, 1.5, -0.3] });
    mergeStatic(group);
    const shade = new THREE.Group();
    shade.position.set(-1.75, 2.8, -0.3);
    group.add(shade);
    const stripes = canvasTexture(256, 16, (g, w, h) => { for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#fff3da' : '#c8202f'; g.fillRect(i * 32, 0, 32, h); } }, { repeat: [1, 1] });
    mesh(shade, new THREE.ConeGeometry(1.25, 0.55, 32, 1, true), new THREE.MeshStandardMaterial({ map: stripes, roughness: 0.9, side: THREE.DoubleSide }));
    return { group, block: [2.6, 1.8], update(t, close) { shade.rotation.set(0.12, t * (0.1 + close * 0.7), 0); } };
  },

  /** Cornici in fila: rows = [nome, pelle, capelli]. */
  ritratti({ rows }) {
    const group = new THREE.Group();
    const swings = rows.map(([name, skin, hair], i) => {
      const f = new THREE.Group();
      f.position.set((i - (rows.length - 1) / 2) * 1.02, 3.75 + (i % 2) * 0.12, 0);
      group.add(f);
      mesh(f, G.rbox(0.94, 1.3, 0.1, 0.04), GOLD, { pos: [0, -0.75, 0] });
      mesh(f, G.sphere(0.04, 10, 8), STEEL, { pos: [0, 0.02, 0.02] });
      plate(f, canvasTexture(256, 372, (g, w, h) => {
        const sky = g.createLinearGradient(0, 0, 0, h);
        sky.addColorStop(0, '#e9d9b4');
        sky.addColorStop(1, '#b08e60');
        g.fillStyle = sky;
        g.fillRect(0, 0, w, h);
        g.save();
        g.beginPath();
        g.roundRect(40, 210, 176, 130, 44);
        g.clip();
        for (let x = 0; x < 6; x++) { g.fillStyle = x % 2 ? '#1c1b20' : '#b3303a'; g.fillRect(40 + x * 30, 200, 30, 140); }
        g.restore();
        g.fillStyle = skin;
        g.fillRect(108, 180, 40, 48);
        g.beginPath(); g.ellipse(128, 138, 56, 64, 0, 0, 7); g.fill();
        g.fillStyle = hair;
        g.beginPath(); g.ellipse(128, 100, 62, 42, 0, Math.PI * 0.95, Math.PI * 2.05); g.fill();
        g.fillStyle = '#22201f';
        for (const s of [-22, 22]) { g.beginPath(); g.ellipse(128 + s, 138, 6, 8, 0, 0, 7); g.fill(); }
        g.strokeStyle = '#22201f';
        g.lineWidth = 5;
        g.beginPath(); g.arc(128, 160, 16, 0.3, 2.8); g.stroke();
        if (i === 3) { g.lineWidth = 7; g.beginPath(); g.moveTo(84, 146); g.quadraticCurveTo(106, 172, 128, 156); g.quadraticCurveTo(150, 172, 172, 146); g.stroke(); } // qualcuno ha disegnato i baffi
        g.fillStyle = '#26232b';
        g.fillRect(0, h - 52, w, 52);
        g.fillStyle = '#ffe1a0';
        g.font = heading(38);
        g.textAlign = 'center';
        g.fillText(name.toUpperCase(), w / 2, h - 14, w - 18);
      }), 0.8, 1.16, [0, -0.75, 0.06]);
      return f;
    });
    // il lumino sotto
    mesh(group, G.rbox(4.6, 0.1, 0.4, 0.03), DARKWOOD, { pos: [0, 2.05, 0.12] });
    for (const x of [-1.6, 0.1, 1.9]) mesh(group, G.cyl(0.08, 0.09, 0.22, 14), RED, { pos: [x, 2.21, 0.16] });
    mergeStatic(group);
    const fire = [-1.6, 0.1, 1.9].map((x) => mesh(group, G.sphere(0.045, 10, 8), flat(0xffc060), { pos: [x, 2.4, 0.16], shadow: false }));
    const glow = halo(group, 0xffa04a, 4.5, [0, 2.6, 0.3], 0.25);
    return { group, front: [8.6, 2.7], update(t, close) {
      swings.forEach((f, i) => { f.rotation.z = Math.sin(t * 0.8 + i * 1.7) * 0.015 + (i === 1 ? 0.06 : 0); });
      fire.forEach((f, i) => f.scale.set(1, 1.7 + Math.sin(t * 9 + i * 2) * 0.4, 1));
      glow.material.opacity = 0.18 + close * 0.2 + Math.sin(t * 7) * 0.02;
    } };
  },

  /** Una panchina da museo: una pettorina per ogni gol rimasto fuori. */
  panchina({ text, rows }) {
    const group = new THREE.Group();
    const W = 4.4;
    mesh(group, G.rbox(W + 0.5, 0.16, 1.5, 0.05), DARKWOOD, { pos: [0, 0.08, 0] });
    for (const x of [-1.8, 0, 1.8]) { mesh(group, G.rbox(0.12, 0.5, 0.7, 0.03), STEEL, { pos: [x, 0.4, -0.15] }); mesh(group, G.rbox(0.1, 1.5, 0.1, 0.03), STEEL, { pos: [x, 0.95, -0.5] }); }
    for (const z of [-0.36, -0.12, 0.12]) mesh(group, G.rbox(W, 0.08, 0.2, 0.03), WOOD, { pos: [0, 0.68, z] });
    for (const y of [1.05, 1.6]) mesh(group, G.rbox(W, 0.2, 0.08, 0.03), WOOD, { pos: [0, y, -0.44] });
    plate(group, sign(900, 120, text, { bg: '#d9ab45', fg: '#26232b', size: 82 }), 3, 0.4, [0, 0.4, 0.56]);
    mesh(group, G.rbox(3.1, 0.5, 0.06, 0.02), INK, { pos: [0, 0.4, 0.52] });
    mergeStatic(group);
    const bibs = rows.map((name, i) => {
      const b = new THREE.Group();
      b.position.set((i - (rows.length - 1) / 2) * 0.72, 1.72, -0.36);
      group.add(b);
      mesh(b, G.rbox(0.62, 0.86, 0.09, 0.04), std(i % 2 ? 0xffc62e : 0xc8f04a, 0.8), { pos: [0, -0.42, 0] });
      plate(b, sign(256, 120, name, { bg: '#26232b', fg: '#ffffff', size: 58, frame: false }), 0.56, 0.25, [0, -0.4, 0.05]);
      return b;
    });
    return { group, front: [8.6, 0.9], block: [W + 0.5, 1.5], update(t, close, since) {
      bibs.forEach((b, i) => { b.position.y = 1.72 + Math.max(0, Math.sin(t * 5 - i * 0.7)) * 0.16 * (since < 4 ? 1 : close * 0.35); }); // si scaldano per entrare
    } };
  },

  /** Lo studio del podcast: tavolino, microfoni e il conduttore, un uovo con le cuffie. text = insegna, poster = manifesto elettorale. */
  podcast({ text, poster }) {
    const group = new THREE.Group();
    mesh(group, G.cyl(0.85, 0.85, 0.09, 40), WOOD, { pos: [0, 0.86, 0.1] });
    mesh(group, G.cyl(0.09, 0.4, 0.84, 24), INK, { pos: [0, 0.42, 0.1] });
    for (const s of [-1, 1]) {
      mesh(group, limb([[s * 0.5, 0.9, 0.2], [s * 0.72, 1.35, 0.15], [s * 0.42, 1.55, 0.1]], [0.03, 0.03, 0.03], { sides: 8 }), STEEL);
      mesh(group, G.capsule(0.09, 0.14), INK, { pos: [s * 0.36, 1.5, 0.1], rot: [0, 0, s * 0.8] });
    }
    // la poltrona a guscio
    mesh(group, new THREE.SphereGeometry(0.95, 32, 20, 0, TAU, 0.75, Math.PI - 0.75), std(0x8f1c2a, 0.8), { pos: [-1.35, 1, -0.1], rot: [0.9, 0.35, 0] }).material.side = THREE.DoubleSide;
    mesh(group, G.cyl(0.07, 0.45, 0.3, 24), GOLD, { pos: [-1.35, 0.12, -0.2] });
    // lo sgabello per l'ospite
    mesh(group, G.cyl(0.4, 0.4, 0.12, 28), RED, { pos: [1.4, 0.72, 0.1] });
    mesh(group, G.cyl(0.05, 0.3, 0.68, 18), STEEL, { pos: [1.4, 0.34, 0.1] });
    // manifesto e insegna
    for (const s of [-1, 1]) mesh(group, limb([[s * 1.15, 0, -0.95], [s * 1.15, 3, -0.95]], [0.05, 0.05]), STEEL);
    mesh(group, G.rbox(2.7, 0.62, 0.12, 0.05), INK, { pos: [0, 2.85, -0.92] });
    plate(group, canvasTexture(380, 330, (g, w, h) => {
      g.fillStyle = '#7ec8ee'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#ffffff'; g.beginPath(); g.ellipse(w / 2, 130, 72, 92, 0, 0, 7); g.fill();
      g.fillStyle = '#26232b'; for (const s of [-1, 1]) { g.beginPath(); g.ellipse(w / 2 + s * 22, 112, 8, 13, 0, 0, 7); g.fill(); }
      g.fillStyle = '#c8202f'; g.fillRect(0, 230, w, 100);
      g.fillStyle = '#fff'; g.textAlign = 'center'; g.font = heading(42);
      poster.split('\n').forEach((l, i) => g.fillText(l, w / 2, 272 + i * 42, w - 20));
    }), 1.5, 1.3, [0.35, 1.86, -0.9]);
    mergeStatic(group);
    const onAir = new THREE.MeshBasicMaterial({ map: sign(700, 150, text, { bg: '#c8202f', size: 96 }), toneMapped: false });
    mesh(group, new THREE.PlaneGeometry(2.5, 0.54), onAir, { pos: [0, 2.85, -0.85], shadow: false });
    const egg = new THREE.Group();
    egg.position.set(-1.35, 0.62, 0);
    egg.rotation.y = 0.45;
    group.add(egg);
    mesh(egg, G.sphere(0.5, 36, 26), vinyl({ color: 0xffffff, roughness: 0.3 }), { pos: [0, 0.6, 0], scale: [1, 1.26, 1] });
    for (const [a, y, r] of [[0.8, 0.45, 0.13], [-0.75, 0.32, 0.12], [1.5, 0.75, 0.12]]) mesh(egg, G.sphere(r, 16, 12), soft(0xe4dfd2), { pos: [Math.sin(a) * 0.44, y, Math.cos(a) * 0.44], scale: [1, 1, 0.35], rot: [0, a, 0], shadow: false });
    mesh(egg, G.torus(0.52, 0.045, Math.PI), INK, { pos: [0, 0.78, 0] });
    for (const s of [-1, 1]) {
      mesh(egg, G.cyl(0.17, 0.17, 0.14, 22), RED, { pos: [s * 0.5, 0.74, 0], rot: [0, 0, Math.PI / 2] });
      mesh(egg, limb([[s * 0.2, 0.02, 0.1], [s * 0.24, -0.06, 0.42]], [0.1, 0.13]), std(0xff8a3a, 0.6)); // stivaletti
    }
    mergeStatic(egg);
    const eyes = new THREE.Group();
    eyes.position.set(0, 0.8, 0.45);
    egg.add(eyes);
    for (const s of [-1, 1]) mesh(eyes, G.sphere(0.075, 14, 10), flat(0x1b1a20), { pos: [s * 0.15, 0, 0], scale: [0.8, 1.5, 0.5], shadow: false });
    mergeStatic(eyes);
    return { group, front: [8.4, 1.2], block: [3.6, 1.7], update(t, close, since) {
      eyes.scale.y = t % 3.1 < 0.13 ? 0.08 : 1;
      egg.rotation.z = Math.sin(t * 2.2) * 0.05 + close * Math.sin(t * 9) * 0.04;
      egg.position.y = 0.62 + (since < 1.6 ? Math.abs(Math.sin(since * 9)) * 0.16 : 0);
      onAir.color.setScalar(close > 0.2 || Math.sin(t * 1.4) > 0 ? 1 : 0.35);
    } };
  },

  /** La bacheca delle indagini: ritagli, puntine e filo rosso. */
  bacheca({ text, rows }) {
    const group = new THREE.Group();
    const [W, H] = [5.2, 2.7];
    const at = [[0.14, 0.38], [0.36, 0.3], [0.61, 0.36], [0.86, 0.3], [0.12, 0.76], [0.37, 0.72], [0.62, 0.78], [0.87, 0.72]];
    mesh(group, G.rbox(W + 0.24, H + 0.24, 0.14, 0.05), WOOD, { pos: [0, 2.75, 0] });
    plate(group, canvasTexture(1400, 727, (g, w, h) => {
      g.fillStyle = '#b98a58';
      g.fillRect(0, 0, w, h);
      for (let i = 0; i < 1600; i++) { g.fillStyle = i % 2 ? 'rgba(90,55,30,.35)' : 'rgba(240,205,150,.3)'; g.fillRect(rnd(i) * w, rnd(i + 2000) * h, 3 + rnd(i + 5) * 5, 3); }
      g.textAlign = 'center';
      g.fillStyle = '#26232b';
      g.font = heading(76);
      g.fillText(text, w / 2, 82, w - 80);
      rows.forEach((r, i) => {
        const [x, y] = [at[i][0] * w, at[i][1] * h];
        g.save();
        g.translate(x, y + 28);
        g.rotate((rnd(i + 3) - 0.5) * 0.16);
        g.shadowColor = 'rgba(40,20,10,.5)';
        g.shadowBlur = 12;
        g.fillStyle = ['#fff8e6', '#ffd9dc', '#fff39a', '#dff0ff'][i % 4];
        g.fillRect(-128, -66, 256, 146);
        g.shadowBlur = 0;
        g.fillStyle = 'rgba(38,35,43,.35)';
        for (let k = 0; k < 3; k++) g.fillRect(-106, 28 + k * 15, 212 - k * 46, 6);
        g.fillStyle = i % 3 ? '#26232b' : '#c8202f';
        g.font = heading(48);
        g.fillText(r, 0, 8, 236);
        g.restore();
      });
    }), W, H, [0, 2.75, 0.08]);
    const pin = at.slice(0, rows.length).map(([x, y]) => [(x - 0.5) * W, 2.75 + (0.5 - y) * H + 0.14, 0.16]);
    for (const p of pin) mesh(group, G.sphere(0.07, 14, 10), RED, { pos: p });
    for (const [a, b] of [[0, 1], [1, 2], [2, 3], [3, 6], [6, 5], [5, 0], [4, 5], [6, 7], [2, 7], [4, 1]]) if (pin[a] && pin[b]) mesh(group, limb([pin[a], pin[a].map((v, i) => (v + pin[b][i]) / 2 - (i === 1 ? 0.05 : 0)), pin[b]], [0.016, 0.016, 0.016], { sides: 6 }), flat(0xe02a3a), { shadow: false });
    mergeStatic(group);
    // la lampada che gira da sola per la bacheca
    const spot = halo(group, 0xffe0a0, 2.2, [0, 2.75, 0.3], 0.4);
    return { group, front: [9.6, 2.5], update(t) {
      const k = (t * 0.35) % pin.length;
      const [a, b] = [pin[Math.floor(k)], pin[(Math.floor(k) + 1) % pin.length]];
      const e = THREE.MathUtils.smoothstep(k % 1, 0.5, 1);
      spot.position.set(a[0] + (b[0] - a[0]) * e, a[1] + (b[1] - a[1]) * e - 0.1, 0.3);
    } };
  },

  /** Cassaforte con la combinazione attaccata sopra: usandola si apre. */
  cassaforte({ text }) {
    const group = new THREE.Group();
    const iron = std(0x3f5a4e, 0.45, 0.4);
    for (const [x, y, w, h, z, d] of [[0, 0.17, 2, 0.24, 0, 1.4], [0, 2.17, 2, 0.24, 0, 1.4], [-0.88, 1.17, 0.24, 1.8, 0, 1.4], [0.88, 1.17, 0.24, 1.8, 0, 1.4], [0, 1.17, 1.6, 1.8, -0.6, 0.2]]) mesh(group, G.rbox(w, h, d, 0.05), iron, { pos: [x, y, z] });
    mesh(group, G.rbox(1.56, 0.07, 1.1, 0.02), STEEL, { pos: [0, 1.1, 0] });
    for (let i = 0; i < 3; i++) mesh(group, G.rbox(0.24, 0.62, 0.5, 0.03), [RED, INK, PAPER][i], { pos: [-0.5 + i * 0.27, 0.62, 0.05], rot: [0, 0, i === 2 ? -0.12 : 0] });
    mesh(group, G.rbox(0.8, 0.05, 0.5, 0.01), PAPER, { pos: [0.1, 1.17, 0.1], rot: [0, 0.3, 0] });
    mergeStatic(group);
    const inside = halo(group, 0xffd890, 2, [0, 1.3, 0.2], 0);
    const door = new THREE.Group();
    door.position.set(-0.8, 1.17, 0.68);
    group.add(door);
    mesh(door, G.rbox(1.62, 1.82, 0.2, 0.06), iron, { pos: [0.8, 0, 0] });
    mesh(door, G.cyl(0.26, 0.28, 0.14, 32), STEEL, { pos: [0.8, 0.1, 0.14], rot: [Math.PI / 2, 0, 0] });
    for (let i = 0; i < 3; i++) mesh(door, G.rbox(0.9, 0.07, 0.07, 0.03), GOLD, { pos: [0.8, 0.1, 0.25], rot: [0, 0, (i / 3) * Math.PI] });
    plate(door, sign(200, 190, text, { bg: '#fff39a', fg: '#26232b', size: 80, frame: false }), 0.42, 0.4, [1.28, 0.62, 0.115], [0, 0, 0.12]);
    mergeStatic(door);
    let k = 0;
    return { group, front: [8, 1], block: [2.1, 1.6], update(t, close, since) {
      k += ((since < 60 && close > 0.1 ? 1 : 0) - k) * 0.06;
      door.rotation.y = -k * 1.9;
      inside.material.opacity = k * 0.5;
    } };
  },

  /** Una macchina enorme sotto un telo. */
  telo({ text }) {
    const group = new THREE.Group();
    for (const x of [-1.25, 1.25]) for (const z of [-0.8, 0.9]) mesh(group, G.cyl(0.42, 0.42, 0.34, 28), INK, { pos: [x, 0.42, z], rot: [Math.PI / 2, 0, 0] });
    for (const x of [-1.25, 1.25]) mesh(group, G.cyl(0.16, 0.16, 0.36, 18), GOLD, { pos: [x, 0.42, 0.91], rot: [Math.PI / 2, 0, 0] });
    mesh(group, limb([[1.3, 2.1, 0], [2.05, 2.7, 0.1], [2.35, 2.2, 0.2]], [0.13, 0.12, 0.1]), STEEL);
    mesh(group, G.cyl(0.02, 0.02, 0.8, 6), STEEL, { pos: [2.35, 1.8, 0.2] });
    mesh(group, G.sphere(0.42, 28, 20), std(0xf4f0e4, 0.4), { pos: [2.35, 1.1, 0.2], scale: [1, 1.25, 1] }); // la palla da demolizione è un uovo
    mesh(group, G.cyl(0.04, 0.04, 1.1, 8), WOOD, { pos: [-0.5, 0.55, 1.75] });
    plate(group, sign(420, 210, text, { bg: '#fff3da', fg: '#c8202f', size: 76 }), 1.3, 0.65, [-0.5, 1.15, 1.8], [-0.08, 0, 0.04]);
    mergeStatic(group);
    const cover = mesh(group, grid(60, 44, (u, v) => {
      const [x, z] = [(u - 0.5) * 2, (v - 0.5) * 2];
      const r = (Math.abs(x) ** 5 + Math.abs(z) ** 5) ** 0.2;
      const drop = THREE.MathUtils.smoothstep(r, 0.62, 1);
      const top = 2.5 + (x > 0 ? 0.35 : 0) * THREE.MathUtils.smoothstep(x, 0, 0.35) + Math.sin(x * 9 + z * 4) * 0.05;
      const fold = drop * Math.sin(Math.atan2(z, x) * 22) * 0.1;
      return [x * (1.95 + fold), top - drop * (top - 0.42), z * (1.35 + fold)];
    }), new THREE.MeshStandardMaterial({ color: 0x5f7a52, roughness: 0.95, side: THREE.DoubleSide }));
    return { group, front: [10, 1.3], block: [4, 2.8], update(t, close, since) {
      cover.position.y = since < 5 ? Math.sin((since / 5) * Math.PI) * 0.45 : 0;
      cover.rotation.x = since < 5 ? -Math.sin((since / 5) * Math.PI) * 0.16 : 0;
    } };
  },

  /** Scrivania con la lampada, la lettera e il cestino dei tentativi. */
  scrivania() {
    const group = new THREE.Group();
    mesh(group, G.rbox(2.6, 0.12, 1.2, 0.04), WOOD, { pos: [0, 1.02, 0] });
    for (const s of [-1, 1]) mesh(group, G.rbox(0.62, 0.98, 1.05, 0.04), DARKWOOD, { pos: [s * 0.92, 0.49, 0] });
    for (const s of [-1, 1]) for (const y of [0.28, 0.68]) mesh(group, G.sphere(0.045, 12, 8), GOLD, { pos: [s * 0.92, y, 0.55] });
    const lines = canvasTexture(200, 280, (g, w, h) => {
      g.fillStyle = '#fffaf0'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#4d5a7a'; for (let y = 34; y < 230; y += 19) g.fillRect(20, y, 90 + rnd(y) * 70, 5);
      g.fillStyle = '#c8202f'; g.font = '60px serif'; g.fillText('♥', 128, 266);
    });
    mesh(group, new THREE.PlaneGeometry(0.62, 0.86), new THREE.MeshStandardMaterial({ map: lines, roughness: 1 }), { pos: [-0.1, 1.1, 0.1], rot: [-Math.PI / 2, 0, 0.18], shadow: false });
    for (const [x, z, a] of [[0.55, -0.1, 0.5], [0.72, 0.2, -0.3], [-0.85, 0.2, 0.2]]) mesh(group, G.rbox(0.5, 0.02, 0.68, 0.005), PAPER, { pos: [x, 1.09, z], rot: [0, a, 0] });
    mesh(group, limb([[0.34, 1.12, 0.32], [0.62, 1.16, 0.05]], [0.035, 0.03]), std(0xffc62e, 0.5)); // matita da muratore
    mesh(group, G.cyl(0.2, 0.24, 0.05, 24), GOLD, { pos: [-0.95, 1.1, -0.3] });
    mesh(group, limb([[-0.95, 1.1, -0.3], [-1.05, 1.6, -0.35], [-0.75, 1.85, -0.2]], [0.03, 0.03, 0.03], { sides: 8 }), GOLD);
    mesh(group, new THREE.CylinderGeometry(0.1, 0.32, 0.3, 28, 1, true), new THREE.MeshStandardMaterial({ color: 0x2f7a56, roughness: 0.4, side: THREE.DoubleSide }), { pos: [-0.66, 1.78, -0.15], rot: [0.1, 0, 0.35] });
    // il cestino, stracolmo
    mesh(group, new THREE.CylinderGeometry(0.36, 0.28, 0.72, 20, 1, true), new THREE.MeshStandardMaterial({ color: 0x33343c, roughness: 0.6, side: THREE.DoubleSide }), { pos: [1.85, 0.36, 0.35] });
    for (let i = 0; i < 17; i++) {
      const out = i > 8;
      mesh(group, new THREE.IcosahedronGeometry(0.13 + rnd(i) * 0.04, 0), PAPER, { pos: out ? [1.4 + rnd(i + 3) * 1.4, 0.12, 0.75 + rnd(i + 6) * 0.6] : [1.85 + (rnd(i) - 0.5) * 0.44, 0.66 + (i % 3) * 0.12, 0.35 + (rnd(i + 9) - 0.5) * 0.4], rot: [i, i * 2, 0] });
    }
    mergeStatic(group);
    const glow = halo(group, 0xffd080, 2.6, [-0.62, 1.6, -0.05], 0.5);
    return { group, block: [4, 1.4], update(t, close) { glow.material.opacity = 0.4 + close * 0.2 + (Math.sin(t * 3) > 0.985 ? -0.3 : 0); } };
  },

  /** Grammofono a tromba: gira sempre, e usandolo soffia fuori le note. */
  grammofono({ text }) {
    const group = new THREE.Group();
    mesh(group, G.rbox(1.3, 1, 1.1, 0.06), DARKWOOD, { pos: [0, 0.5, 0] });
    mesh(group, G.rbox(1.4, 0.1, 1.2, 0.03), WOOD, { pos: [0, 1.04, 0] });
    plate(group, sign(420, 140, text, { bg: '#d9ab45', fg: '#26232b', size: 92 }), 0.9, 0.3, [0, 0.55, 0.56]);
    mesh(group, limb([[0.45, 1.08, -0.4], [0.5, 1.7, -0.5], [0.3, 1.95, -0.35], [0.12, 1.98, -0.1]], [0.05, 0.05, 0.06, 0.07]), GOLD);
    mesh(group, limb([[0.72, 0.7, 0], [0.95, 0.7, 0], [0.95, 0.48, 0]], [0.03, 0.03, 0.04]), STEEL);
    const horn = new THREE.LatheGeometry([[0.07, 0], [0.1, 0.35], [0.2, 0.7], [0.45, 1], [0.86, 1.18]].map(([x, y]) => new THREE.Vector2(x, y)), 40);
    mesh(group, horn, new THREE.MeshStandardMaterial({ color: 0xe0b04a, roughness: 0.3, metalness: 0.65, side: THREE.DoubleSide }), { pos: [0.12, 1.98, -0.12], rot: [0.95, 0, 0.12] });
    mergeStatic(group);
    const disc = new THREE.Group();
    disc.position.set(-0.08, 1.12, 0.05);
    group.add(disc);
    mesh(disc, G.cyl(0.48, 0.48, 0.03, 40), std(0x17161b, 0.25));
    mesh(disc, G.cyl(0.17, 0.17, 0.035, 28), RED);
    mesh(disc, G.rbox(0.09, 0.04, 0.05, 0.01), PAPER, { pos: [0.1, 0.005, 0] });
    const notes = Array.from({ length: 6 }, (_, i) => {
      const n = new THREE.Group();
      group.add(n);
      const c = flat([0xffd36a, 0xff7a5a, 0xfff3da][i % 3]);
      mesh(n, G.sphere(0.09, 14, 10), c, { scale: [1.25, 0.85, 0.6], shadow: false });
      mesh(n, G.rbox(0.03, 0.34, 0.03, 0.01), c, { pos: [0.09, 0.18, 0], shadow: false });
      mesh(n, G.rbox(0.14, 0.05, 0.03, 0.01), c, { pos: [0.15, 0.32, 0], rot: [0, 0, -0.5], shadow: false });
      return n;
    });
    return { group, block: [1.5, 1.3], update(t, close, since) {
      disc.rotation.y = -t * 3;
      const loud = since < 9 ? 1 : 0.35 + close * 0.4;
      notes.forEach((n, i) => {
        const k = (t * 0.28 + i / 6) % 1;
        n.position.set(0.1 + Math.sin(k * 7 + i * 2) * 0.4, 2.8 + k * 1.5, 0.7 + k * 0.4);
        n.rotation.z = Math.sin(t * 3 + i) * 0.3;
        n.scale.setScalar(Math.sin(k * Math.PI) * loud);
      });
    } };
  },
};
