import * as THREE from 'three';
import { std, mesh, G, canvasTexture, mergeStatic } from './toon.js';
import { limb } from './sculpt.js';
import { heading } from './studio.js';

// L'orto di Pietro a bordo campo: si vede solo quando ci si va dal salottino, non durante le interviste.
const WOOD = 0x8a5a38;
const PATCH = { x: 2.55, z: 0.55, w: 4, d: 2.3 };
const RIPE = Array.from({ length: 10 }, (_, i) => [1 + (i % 5) * 0.5, i < 5 ? 0.05 : 0.95]);
const PULL_SECONDS = 0.7;
const REGROW_SECONDS = 7; // le cipolle ricrescono quando sono state colte tutte

const label = (w, h, text, { bg, fg, size }) => canvasTexture(w, h, (g) => {
  g.fillStyle = bg;
  g.fillRect(0, 0, w, h);
  g.fillStyle = fg;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const lines = text.split('\n');
  g.font = heading(size);
  lines.forEach((l, i) => g.fillText(l, w / 2, h / 2 + (i - (lines.length - 1) / 2) * size * 1.05, w - 30));
});
export const plate = (parent, map, w, h, pos, rot) => mesh(parent, new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map, toneMapped: false }), { pos, rot, shadow: false });
export { label };

export function onion(parent, [x, z], i) {
  const g = new THREE.Group();
  g.position.set(x, 0.1, z);
  g.rotation.y = i * 1.7;
  const skin = std(i % 3 ? 0xd9963c : 0x9a3b62, 0.45);
  const bulb = [[0, -0.15], [0.07, -0.14], [0.145, -0.04], [0.14, 0.05], [0.06, 0.13], [0.03, 0.2]].map((p) => new THREE.Vector2(...p));
  mesh(g, new THREE.LatheGeometry(bulb, 20), skin);
  for (let k = 0; k < 5; k++) {
    const a = (k / 5) * Math.PI * 2;
    const lean = 0.1 + (k % 2) * 0.08;
    mesh(g, limb([[0, 0.17, 0], [Math.sin(a) * lean * 0.6, 0.38, Math.cos(a) * lean * 0.6], [Math.sin(a) * lean * 1.7, 0.56 + (k % 3) * 0.05, Math.cos(a) * lean * 1.7]], [0.024, 0.02, 0.006], { sides: 7, rings: 8 }), std(0x5fae4e, 0.7));
  }
  mergeStatic(g);
  parent.add(g);
  return g;
}

export function scarecrow(parent, x, z) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = 0.12;
  parent.add(g);
  const straw = std(0xe3bd5a, 0.95);
  mesh(g, G.cyl(0.05, 0.06, 1.9, 12), std(WOOD, 0.9), { pos: [0, 0.95, 0] });
  mesh(g, G.cyl(0.045, 0.045, 1.8, 12), std(WOOD, 0.9), { pos: [0, 1.4, 0], rot: [0, 0, Math.PI / 2] });
  mesh(g, G.rbox(0.72, 0.85, 0.34, 0.12), std(0x1d3a8c, 0.85), { pos: [0, 1.17, 0] });
  for (const s of [-1, 1]) {
    mesh(g, G.cyl(0.17, 0.12, 0.46, 20), std(0x1d3a8c, 0.85), { pos: [s * 0.52, 1.4, 0], rot: [0, 0, s * Math.PI / 2] });
    for (let k = 0; k < 6; k++) mesh(g, limb([[s * 0.72, 1.4, 0], [s * 0.95, 1.4 + (k - 2.5) * 0.04, ((k % 3) - 1) * 0.07]], [0.018, 0.006], { sides: 6, rings: 4 }), straw);
  }
  for (let k = 0; k < 9; k++) mesh(g, limb([[(k - 4) * 0.07, 0.78, 0.05], [(k - 4) * 0.085, 0.55 + (k % 3) * 0.04, 0.08]], [0.024, 0.008], { sides: 6, rings: 4 }), straw);
  mesh(g, G.sphere(0.3, 28, 20), std(0xe9cf9a, 0.95), { pos: [0, 1.88, 0] });
  for (const s of [-1, 1]) for (const turn of [-1, 1]) mesh(g, G.rbox(0.12, 0.025, 0.02, 0.008), std(0x2b2320, 0.9), { pos: [s * 0.11, 1.93, 0.28], rot: [0, s * 0.35, turn * Math.PI / 4], shadow: false });
  mesh(g, limb([[-0.12, 1.79, 0.27], [0, 1.755, 0.295], [0.12, 1.79, 0.27]], [0.014, 0.014, 0.014], { sides: 6 }), std(0x2b2320, 0.9), { shadow: false });
  mesh(g, G.cyl(0.52, 0.55, 0.04, 36), straw, { pos: [0, 2.06, 0] });
  mesh(g, G.cyl(0.2, 0.3, 0.3, 32), straw, { pos: [0, 2.2, 0] });
  mesh(g, G.cyl(0.298, 0.308, 0.07, 32), std(0xb8322a, 0.8), { pos: [0, 2.1, 0] });
  const ten = canvasTexture(128, 128, (c) => {
    c.fillStyle = '#ffcf5c';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.font = heading(120);
    c.fillText('10', 60, 70);
  });
  mesh(g, new THREE.PlaneGeometry(0.46, 0.46), new THREE.MeshBasicMaterial({ map: ten, transparent: true, depthWrite: false, toneMapped: false }), { pos: [0, 1.16, 0.176], shadow: false });
}

/** Costruisce l'orto. Ritorna { group, spots, pull(i), update(t) }: pull coglie una cipolla e dice quante ne restano (null = non c'era). */
export function buildGarden() {
  const group = new THREE.Group();
  const still = new THREE.Group();
  group.add(still);
  const wood = std(WOOD, 0.85);
  const soil = std(0x5b3a26, 1);
  const { x, z, w, d } = PATCH;
  mesh(still, G.rbox(w, 0.12, d, 0.05), std(0x4a2f1f, 1), { pos: [x, 0.03, z] });
  for (const rz of [0.05, 0.95]) mesh(still, limb([[x - w / 2 + 0.25, 0.06, rz], [x, 0.07, rz], [x + w / 2 - 0.25, 0.06, rz]], [0.17, 0.2, 0.17], { sides: 14, rings: 30 }), soil);
  for (const s of [-1, 1]) {
    mesh(still, G.rbox(w + 0.16, 0.2, 0.09, 0.03), wood, { pos: [x, 0.1, z + (s * d) / 2] });
    mesh(still, G.rbox(0.09, 0.2, d, 0.03), wood, { pos: [x + (s * w) / 2, 0.1, z] });
  }
  scarecrow(still, 1.9, -1.15);

  // cartello, cassetta piena, annaffiatoio
  mesh(still, G.cyl(0.035, 0.035, 0.8, 10), wood, { pos: [0.05, 0.4, 1.5] });
  mesh(still, G.rbox(1.12, 0.56, 0.06, 0.03), wood, { pos: [0.05, 0.86, 1.5], rot: [-0.1, 0.15, 0] });
  plate(still, label(512, 246, 'VIETATO PESTARE\nLE CIPOLLE', { bg: '#f6ecd2', fg: '#7a2f1c', size: 72 }), 1.02, 0.47, [0.055, 0.863, 1.538], [-0.1, 0.15, 0]);
  const crate = new THREE.Group();
  crate.position.set(5.15, 0, 1.55);
  crate.rotation.y = -0.3;
  still.add(crate);
  mesh(crate, G.rbox(0.9, 0.06, 0.6, 0.02), wood, { pos: [0, 0.05, 0] });
  for (const y of [0.14, 0.3]) for (const s of [-1, 1]) {
    mesh(crate, G.rbox(0.92, 0.12, 0.04, 0.02), wood, { pos: [0, y, s * 0.3] });
    mesh(crate, G.rbox(0.04, 0.12, 0.6, 0.02), wood, { pos: [s * 0.45, y, 0] });
  }
  for (let i = 0; i < 11; i++) mesh(crate, G.sphere(0.13, 18, 12), std(i % 3 ? 0xd9963c : 0x9a3b62, 0.45), { pos: [((i % 4) - 1.5) * 0.21, 0.3 + (i > 7 ? 0.14 : 0), (Math.floor(i / 4) % 2 ? 0.13 : -0.13)] });
  const tin = std(0x3f8f7a, 0.4, 0.3);
  mesh(still, G.cyl(0.2, 0.22, 0.4, 28), tin, { pos: [-2.35, 0.2, 1.75] });
  mesh(still, limb([[-2.52, 0.12, 1.75], [-2.72, 0.3, 1.75], [-2.84, 0.5, 1.75]], [0.045, 0.035, 0.05]), tin);
  mesh(still, limb([[-2.15, 0.12, 1.75], [-1.94, 0.3, 1.75], [-2.15, 0.42, 1.75]], [0.025, 0.025, 0.025]), tin);

  // tabellone dei risultati, dietro i cartelloni
  const board = new THREE.Vector3(6.6, 5.2, -17.6);
  for (const s of [-1, 1]) mesh(still, G.cyl(0.14, 0.14, 5, 12), std(0x1b2a5c, 0.6), { pos: [board.x + s * 2.4, 2.4, board.z - 0.1] });
  mesh(still, G.rbox(7.2, 2.9, 0.3, 0.1), std(0x0c1638, 0.5), { pos: board.toArray() });
  plate(still, label(1024, 390, 'RISULTATI', { bg: '#0f1b3d', fg: '#ffffff', size: 230 }), 6.8, 2.55, [board.x, board.y, board.z + 0.17]);
  mergeStatic(still, { deep: true });

  const onions = RIPE.map((at, i) => ({ g: onion(group, at, i), at, pulled: null }));
  let now = 0;
  let empty = null; // da quando l'orto è vuoto

  function pull(i) {
    if (onions[i].pulled !== null) return null;
    onions[i].pulled = now;
    const left = onions.filter((o) => o.pulled === null).length;
    if (!left) empty = now;
    return left;
  }

  function update(t) {
    now = t;
    if (empty !== null && t - empty > REGROW_SECONDS) {
      for (const o of onions) Object.assign(o, { pulled: null, born: t });
      empty = null;
    }
    onions.forEach((o, i) => {
      const k = o.pulled === null ? 0 : (t - o.pulled) / PULL_SECONDS;
      o.g.visible = k < 1;
      o.g.position.y = 0.1 + Math.sin(Math.min(1, k) * Math.PI * 0.6) * 1.1;
      o.g.rotation.y = i * 1.7 + k * 7;
      o.g.scale.setScalar(o.pulled === null ? THREE.MathUtils.smoothstep(t - (o.born ?? -9), 0, 0.8) : 1 - THREE.MathUtils.smoothstep(k, 0.7, 1));
    });
  }

  /** [id, centro, mezza larghezza, mezza altezza, indice] */
  const fixed = [['board', board, 3.6, 1.45], ['scarecrow', new THREE.Vector3(1.9, 1.35, -1.15), 0.6, 0.95]];
  const spots = () => [...fixed, ...onions.flatMap((o, i) => (o.pulled === null ? [['onion', new THREE.Vector3(o.at[0], 0.3, o.at[1]), 0.24, 0.36, i]] : []))];
  return { group, spots, pull, update };
}
