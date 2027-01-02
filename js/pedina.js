import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { G, vinyl } from './toon.js';

// Le miniature da calcio a colpo di dito: un calciatore col testone su una base tonda. Ognuna è una mesh sola, colorata a vertici: in campo ce ne stanno 22.
// faccia = "pelle taglio capelli barba [h]": pelle 0-6 dalla più chiara, taglio (short, quiff, fade, curly, long, braids, bald),
// colore dei capelli (n, c, s, b, r, g, p), barba (0 no, 1 corta, 2 piena, 3 pizzetto, 4 baffi), h = fascia in testa.
const SKINS = [0xf9dcc8, 0xf1c6a2, 0xdba67c, 0xc08a5e, 0x9a6844, 0x7a4f34, 0x56382a];
const HAIRS = { n: 0x1d1a1c, c: 0x3d2a20, s: 0x7a5635, b: 0xd2a962, r: 0xb8602e, g: 0x8f9095, p: 0xefe6cf };
const PLAIN = '1 short c 0';
const WHITE = 0xffffff;
const material = vinyl({ vertexColors: true, roughness: 0.45 });
export const MINI_H = 2.05; // quanto è alta, base compresa

const tint = new THREE.Color();
/** Una parte: geometria messa al suo posto e colorata; color può essere una funzione (x, y, z) → colore, per le righe. */
function part(list, geometry, color, { pos = [0, 0, 0], rot = [0, 0, 0], scale = [1, 1, 1] } = {}) {
  const g = geometry.index ? geometry.toNonIndexed() : geometry;
  const p = g.attributes.position;
  const colors = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i += 3) {
    const at = (get) => (p[get](i) + p[get](i + 1) + p[get](i + 2)) / 3;
    tint.set(typeof color === 'function' ? color(at('getX'), at('getY'), at('getZ')) : color);
    for (let k = 0; k < 3; k++) tint.toArray(colors, (i + k) * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  g.deleteAttribute('uv');
  g.clearGroups();
  list.push(g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...pos), new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)), new THREE.Vector3(...scale))));
}

const R = 0.34; // la testa
const HEAD = 1.62;
const cap = (k, open) => new THREE.SphereGeometry(R * k, 24, 12, 0, Math.PI * 2, 0, open);
const chin = (k, wide, from, to) => new THREE.SphereGeometry(R * k, 20, 10, Math.PI / 2 - wide, wide * 2, from, to - from);

function hairdo(list, cut, color) {
  if (cut === 'bald') return;
  const shave = cut === 'fade';
  part(list, cap(shave ? 1.035 : 1.09, shave ? 1.3 : 1.5), color, { pos: [0, HEAD + 0.01, -0.01], rot: [-0.42, 0, 0] });
  if (cut === 'quiff') [-0.17, -0.06, 0.06, 0.17].forEach((x, i) => part(list, G.sphere(0.11, 10, 8), color, { pos: [x, HEAD + 0.31 - Math.abs(x) * 0.5, 0.17 - i * 0.02], scale: [1, 0.95, 1.25] }));
  if (cut === 'curly') for (let i = 0; i < 26; i++) {
    const [a, up] = [i * 2.4, 1 - (i / 26) * 1.15];
    const r = Math.sqrt(1 - up * up) * R * 1.02;
    const z = Math.cos(a) * r;
    if (up < 0.45 && z > 0.06) continue; // la fronte resta libera
    part(list, G.sphere(0.1, 8, 6), color, { pos: [Math.sin(a) * r, HEAD + up * R * 1.05 + 0.02, z - 0.02] });
  }
  if (cut === 'long') for (let i = 0; i < 9; i++) { const a = Math.PI + (i - 4) * 0.36; part(list, G.capsule(0.085, 0.3), color, { pos: [Math.sin(a) * 0.32, HEAD - 0.16, Math.cos(a) * 0.3] }); }
  if (cut === 'braids') for (let i = 0; i < 13; i++) { const a = Math.PI + (i - 6) * 0.3; part(list, G.capsule(0.042, 0.26), color, { pos: [Math.sin(a) * 0.35, HEAD - 0.08, Math.cos(a) * 0.33], rot: [0, 0, Math.sin(a) * 0.22] }); }
}

function head(list, faccia) {
  const [skinId, cut, hairId, beard, band] = faccia.split(' ');
  const skin = SKINS[skinId];
  const hair = HAIRS[hairId];
  part(list, G.sphere(R, 26, 18), skin, { pos: [0, HEAD, 0], scale: [1, 1.04, 0.98] });
  part(list, G.sphere(0.055, 10, 8), tint.set(skin).multiplyScalar(0.9).getHex(), { pos: [0, HEAD - 0.03, R + 0.005] });
  const brow = hairId === 'p' || hairId === 'b' ? HAIRS.s : hair;
  for (const s of [-1, 1]) {
    part(list, G.sphere(0.075, 10, 8), skin, { pos: [s * R, HEAD - 0.02, 0], scale: [0.5, 1, 0.8] });
    part(list, G.sphere(0.072, 12, 8), WHITE, { pos: [s * 0.125, HEAD + 0.055, 0.292], scale: [0.95, 1.1, 0.4] });
    part(list, G.sphere(0.045, 10, 8), 0x221d20, { pos: [s * 0.118, HEAD + 0.05, 0.315], scale: [1, 1.15, 0.5] });
    part(list, G.rbox(0.13, 0.032, 0.04, 0.012), brow, { pos: [s * 0.13, HEAD + 0.155, 0.298], rot: [-0.25, s * 0.35, s * -0.12] });
  }
  if (beard === '1') part(list, chin(1.012, 1.35, 1.95, 2.75), tint.set(skin).lerp(new THREE.Color(hair), 0.42).getHex(), { pos: [0, HEAD, 0], scale: [1, 1.04, 0.98] });
  if (beard === '2') part(list, chin(1.1, 1.5, 1.85, 2.9), hair, { pos: [0, HEAD, 0], scale: [1, 1.05, 0.98] });
  if (beard === '3') part(list, G.sphere(0.1, 12, 8), hair, { pos: [0, HEAD - 0.275, 0.2], scale: [1, 0.85, 0.8] });
  if (beard === '2' || beard === '4') part(list, G.capsule(0.03, 0.14), hair, { pos: [0, HEAD - 0.1, 0.33], rot: [0, 0, Math.PI / 2] });
  part(list, G.capsule(0.016, 0.09), 0x8a3f3a, { pos: [0, HEAD - 0.16, beard === '2' ? 0.345 : 0.315], rot: [0, 0, Math.PI / 2] });
  hairdo(list, cut, hair);
  if (band) part(list, G.torus(R * 1.06, 0.03), WHITE, { pos: [0, HEAD + 0.15, 0], rot: [Math.PI / 2 - 0.2, 0, 0] });
}

/**
 * La geometria di una miniatura. maglia = [colore, secondo colore a righe?]; base = [colore, bordo], senza base è un passante.
 * Guarda verso +z, coi piedi (o la base) a terra.
 */
export function miniGeometry({ faccia, maglia, base, portiere = false }) {
  const list = [];
  const look = /^[0-6] (short|quiff|fade|curly|long|braids|bald) [ncsbrgp] [0-4]( h)?$/.test(faccia ?? '') ? faccia : PLAIN;
  const skin = SKINS[look[0]];
  const shirt = portiere ? 0x35c07a : maglia[0];
  const second = portiere ? null : maglia[1];
  const fabric = second ? (x, y, z) => (Math.floor(((Math.atan2(x, z) / Math.PI + 1) * 5.5)) % 2 ? shirt : second) : shirt;
  const shorts = portiere ? 0x1d7a4c : second ?? tint.set(maglia[0]).multiplyScalar(0.55).getHex();
  for (const s of [-1, 1]) {
    part(list, G.capsule(0.078, 0.3), skin, { pos: [s * 0.125, 0.56, 0] });
    part(list, G.capsule(0.092, 0.13), shirt, { pos: [s * 0.125, 0.47, 0] });
    part(list, G.sphere(0.1, 12, 8), 0x24222a, { pos: [s * 0.13, 0.38, 0.05], scale: [0.9, 0.62, 1.5] });
    part(list, G.capsule(0.085, 0.12), fabric, { pos: [s * 0.29, 1.15, 0], rot: [0, 0, s * 0.5] });
    part(list, G.capsule(0.062, 0.2), portiere ? shirt : skin, { pos: [s * 0.385, 0.96, 0.03], rot: [-0.15, 0, s * 0.28] });
    part(list, G.sphere(portiere ? 0.1 : 0.075, 12, 8), portiere ? WHITE : skin, { pos: [s * 0.42, 0.81, 0.05] });
  }
  part(list, G.cyl(0.22, 0.27, 0.2, 22), shorts, { pos: [0, 0.76, 0], scale: [1, 1, 0.8] });
  part(list, new THREE.LatheGeometry([[0, 0], [0.21, 0], [0.23, 0.14], [0.27, 0.34], [0.2, 0.44], [0.09, 0.48], [0, 0.48]].map((p) => new THREE.Vector2(...p)), 33), fabric, { pos: [0, 0.83, 0], scale: [1, 1, 0.76] });
  head(list, look);
  if (base) {
    part(list, new THREE.LatheGeometry([[0, 0], [0.56, 0], [0.63, 0.09], [0.55, 0.2], [0.3, 0.29], [0, 0.31]].map((p) => new THREE.Vector2(...p)), 40), base[0]);
    part(list, G.torus(0.6, 0.045), base[1], { pos: [0, 0.1, 0], rot: [Math.PI / 2, 0, 0] });
    part(list, G.cyl(0.27, 0.27, 0.03, 30), base[1], { pos: [0, 0.3, 0] });
  } else list.forEach((g) => g.translate(0, -0.32, 0));
  const merged = mergeGeometries(list);
  list.forEach((g) => g.dispose());
  return merged;
}

export function makeMini(spec) {
  const m = new THREE.Mesh(miniGeometry(spec), material);
  m.castShadow = m.receiveShadow = true;
  return m;
}

/** Dove stanno gli undici su mezzo campo: [x da 0 (porta) a 1 (centrocampo), z da -1 a 1], nell'ordine portiere, difesa, centrocampo, attacco. modulo = "4-3-3". */
export function lineup(modulo) {
  const lines = [1, ...modulo.split('-').map(Number)];
  return lines.flatMap((n, k) => Array.from({ length: n }, (_, i) => {
    const z = n === 1 ? 0 : (i / (n - 1)) * 2 - 1;
    const wide = [0, 0.92, 0.88, 0.62][k] * (n < 3 ? 0.55 : 1);
    return [[0.07, 0.34, 0.62, 0.87][k] + (k === 1 || k === 2 ? Math.abs(z) * 0.07 : -Math.abs(z) * 0.05), z * wide];
  }));
}
