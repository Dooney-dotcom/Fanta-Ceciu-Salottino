import * as THREE from 'three';
import { flat, mesh, G, mergeStatic } from './toon.js';
import { grid, limb, smooth } from './sculpt.js';

// Il puma nero: cammina lungo un percorso chiuso. Le zampe a terra restano ferme dove si posano, il corpo ci passa sopra.
const REACH = 0.3; // di quanto ogni zampa va avanti e indietro
const DOWN = 0.62; // parte del passo in cui la zampa è a terra
const STRIDE = (2 * REACH) / DOWN;
const BONE = 0.385;
const TAIL = 14;

// pelo nero lucido: il riflesso bluastro sul bordo stacca la sagoma anche sul pavimento scuro
const FUR = new THREE.MeshPhysicalMaterial({ color: 0x121216, roughness: 0.58, sheen: 1, sheenColor: 0x596078, sheenRoughness: 0.45 });
const NOSE = new THREE.MeshStandardMaterial({ color: 0x3a2c33, roughness: 0.3 });

/** Angolo attorno a x che porta un osso appeso (verso -y) da (y0, z0) a (y1, z1). */
const hang = (y0, z0, y1, z1) => Math.atan2(z0 - z1, y0 - y1);

function makeBody(parent) {
  const line = (...p) => smooth(p);
  const y = line([-0.9, 0.9], [-0.6, 0.87], [-0.1, 0.87], [0.3, 0.82], [0.6, 0.83], [0.9, 0.93]);
  const w = line([-0.9, 0.06], [-0.8, 0.17], [-0.55, 0.245], [-0.1, 0.225], [0.3, 0.27], [0.6, 0.26], [0.82, 0.19], [0.9, 0.1]);
  const h = line([-0.9, 0.07], [-0.8, 0.18], [-0.55, 0.255], [-0.1, 0.235], [0.3, 0.295], [0.6, 0.285], [0.82, 0.21], [0.9, 0.12]);
  mesh(parent, grid(32, 40, (u, v) => {
    const a = u * Math.PI * 2;
    const z = -0.9 + 1.8 * v;
    const open = v === 0 || v === 1 ? 0.001 : 1;
    return [Math.cos(a) * w(z) * open, y(z) + Math.sin(a) * h(z) * open, z];
  }, true), FUR);
  mesh(parent, limb([[0, 0.84, 0.3], [0, 0.95, 0.72], [0, 1.09, 1.04]], [0.2, 0.25, 0.2], { sides: 24 }), FUR);
}

function makeHead(parent) {
  const head = new THREE.Group();
  head.position.set(0, 1.12, 1.08);
  head.scale.setScalar(1.32); // un po' da cartone, come gli altri
  parent.add(head);
  mesh(head, G.sphere(0.19), FUR, { pos: [0, 0.03, 0.05], scale: [1, 0.9, 1.08] });
  mesh(head, limb([[0, 0.055, 0.06], [0, 0.03, 0.2], [0, -0.01, 0.31]], [0.09, 0.076, 0.064], { sides: 20 }), FUR); // canna del naso
  mesh(head, G.sphere(0.085), FUR, { pos: [0, -0.085, 0.24], scale: [0.9, 0.6, 1.1] }); // mento
  mesh(head, G.sphere(0.034, 16, 12), NOSE, { pos: [0, 0.018, 0.375], scale: [1.15, 0.75, 0.7] });
  const eyes = new THREE.Group();
  eyes.position.set(0, 0.075, 0);
  head.add(eyes);
  for (const s of [-1, 1]) {
    mesh(head, G.sphere(0.062, 20, 14), FUR, { pos: [s * 0.045, -0.035, 0.31], scale: [1, 0.8, 1] }); // guance dei baffi
    mesh(head, G.sphere(0.066, 20, 14), FUR, { pos: [s * 0.122, 0.155, -0.01], rot: [0.1, 0, -s * 0.55], scale: [0.95, 1.05, 0.5] });
    mesh(head, G.sphere(0.04, 16, 12), NOSE, { pos: [s * 0.126, 0.16, 0.018], rot: [0.1, 0, -s * 0.55], scale: [0.9, 1.05, 0.35], shadow: false });
    const eye = new THREE.Group(); // iride, pupilla, e la palpebra che la taglia di sbieco
    eye.position.set(s * 0.108, 0.006, 0.183);
    eye.rotation.set(0, s * 0.42, s * 0.22);
    eyes.add(eye);
    mesh(eye, G.sphere(0.042, 20, 14), flat(0xf0b92e), { scale: [1.1, 0.85, 0.7], shadow: false });
    mesh(eye, G.sphere(0.02, 14, 10), flat(0x07070a), { pos: [0, -0.006, 0.019], scale: [0.75, 1.3, 0.7], shadow: false });
    mesh(eye, G.sphere(0.051, 20, 14), FUR, { pos: [0, 0.034, -0.007], scale: [1.15, 0.6, 0.85], shadow: false });
    for (const k of [-1, 0, 1]) mesh(head, limb([[s * 0.09, -0.03 + k * 0.014, 0.33], [s * 0.19, -0.025 + k * 0.04, 0.34], [s * 0.27, -0.05 + k * 0.07, 0.31]], [0.0035, 0.003, 0.001], { sides: 5, rings: 8 }), flat(0x8d93a6), { shadow: false });
  }
  mergeStatic(eyes, { deep: true });
  mergeStatic(head);
  return { head, eyes };
}

/** Una zampa: coscia, stinco, piede, mossi ognuno per conto suo. front: il gomito piega indietro; dietro è il ginocchio che piega avanti. */
function makeLeg(parent, x, front) {
  const part = (points, radii, options) => {
    const g = new THREE.Group();
    parent.add(g);
    mesh(g, limb(points, radii, { sides: 18, ...options }), FUR);
    return g;
  };
  const upper = part([[0, 0.08, 0], [0, -0.14, front ? 0.02 : 0.03], [0, -BONE, 0]], front ? [0.15, 0.165, 0.105] : [0.19, 0.205, 0.11]);
  const lower = part([[0, 0, 0], [0, -0.16, front ? 0 : -0.012], [0, -BONE, 0]], front ? [0.105, 0.095, 0.075] : [0.11, 0.095, 0.066]);
  const rise = front ? 0.15 : 0.27; // altezza di polso e garretto
  const back = front ? 0.03 : 0.13;
  const shank = Math.hypot(rise - 0.05, back);
  const foot = part([[0, 0, 0], [0, -shank / 2, 0], [0, -shank, 0]], [0.07, 0.064, 0.072]);
  const paw = part([[0, 0.012, -0.03], [0, 0.012, 0.05], [0, 0, 0.1]], [0.074, 0.09, 0.07], { flat: 0.78 });
  for (const s of [-1, 0, 1]) mesh(paw, G.sphere(0.042, 14, 10), FUR, { pos: [s * 0.05, -0.01, 0.15 - Math.abs(s) * 0.015] });
  mergeStatic(paw);
  const hip = front ? [0.84, 0.56] : [0.86, -0.58];
  const bend = front ? 1 : -1;

  /** p = a che punto è il passo (0-1), bob = quanto si è alzato il corpo. */
  return (p, bob) => {
    const swing = Math.max(0, (p - DOWN) / (1 - DOWN));
    const reach = swing ? -Math.cos(swing * Math.PI) * REACH : REACH * (1 - (2 * p) / DOWN);
    const lift = Math.sin(swing * Math.PI) * 0.12;
    const curl = Math.sin(swing * Math.PI) * (1 - swing) * 1.3; // appena si stacca, la zampa penzola
    const [py, pz] = [0.055 + lift, hip[1] + reach + (front ? 0.02 : 0.06)];
    const ky = py + (rise - 0.05) * Math.cos(curl * 0.5);
    const kz = pz - back - shank * Math.sin(curl * 0.5) * 0.3;
    const hy = hip[0] + bob + (front ? 0.025 * Math.cos((p / DOWN - 0.5) * Math.PI * 2 * DOWN) : 0); // la scapola sale quando regge il peso
    const d = Math.min(Math.hypot(hy - ky, hip[1] - kz), BONE * 1.995);
    const a = hang(hy, hip[1], ky, kz) + bend * Math.acos(d / (2 * BONE));
    const [ey, ez] = [hy - Math.cos(a) * BONE, hip[1] - Math.sin(a) * BONE];
    upper.position.set(x, hy, hip[1]);
    upper.rotation.x = a;
    lower.position.set(x, ey, ez);
    lower.rotation.x = hang(ey, ez, ky, kz);
    foot.position.set(x, ky, kz);
    foot.rotation.x = hang(ky, kz, py, pz);
    paw.position.set(x, py, pz);
    paw.rotation.x = curl;
  };
}

function makeTail(parent) {
  const joints = [];
  let at = parent;
  for (let i = 0; i < TAIL; i++) {
    const g = new THREE.Group();
    g.position.set(...(i ? [0, 0, -0.1] : [0, 0.94, -0.82]));
    mesh(g, G.capsule(0.066 - i * 0.0012, 0.1), FUR, { pos: [0, 0, -0.05], rot: [Math.PI / 2, 0, 0] });
    at.add(g);
    joints.push(at = g);
  }
  return joints;
}

/**
 * Puma che percorre in tondo i punti [x, z]. update(s, t, yaw): s = metri camminati in tutto, t = secondi, yaw = dove gira la testa.
 * Fermo s, resta fermo: respira, muove la coda e si guarda intorno. Ritorna anche heading, la direzione in cui cammina.
 */
export function makePuma(points) {
  const path = new THREE.CatmullRomCurve3(points.map(([x, z]) => new THREE.Vector3(x, 0, z)), true, 'centripetal');
  path.arcLengthDivisions = 400;
  const length = path.getLength();
  const group = new THREE.Group();
  const trunk = new THREE.Group();
  group.add(trunk);
  makeBody(trunk);
  const { head, eyes } = makeHead(trunk);
  const tail = makeTail(trunk);
  // passo felino: dietro a sinistra, davanti a sinistra, dietro a destra, davanti a destra
  const legs = [[0.14, false, 0], [0.155, true, 0.75], [-0.14, false, 0.5], [-0.155, true, 0.25]].map(([x, front, phase]) => [makeLeg(group, x, front), phase]);
  const heading = new THREE.Vector3();

  function update(s, t, yaw = 0) {
    const u = (s / length) % 1;
    path.getPointAt(u, group.position);
    path.getTangentAt(u, heading);
    group.rotation.y = Math.atan2(heading.x, heading.z);
    const step = (s / STRIDE) % 1;
    const beat = step * Math.PI * 2;
    const bob = Math.sin(beat * 2) * 0.01;
    trunk.position.y = bob + Math.sin(t * 1.7) * 0.004;
    trunk.rotation.set(0, Math.sin(beat) * 0.025, Math.sin(beat) * 0.03);
    for (const [move, phase] of legs) move((step + phase) % 1, bob);
    head.rotation.set(0.12 - Math.sin(beat * 2) * 0.025, yaw + Math.sin(t * 0.45) * 0.22, 0);
    eyes.scale.y = t % 4.7 > 4.57 ? 0.08 : 1;
    tail.forEach((g, i) => g.rotation.set(i ? 0.015 + 0.16 * (i / TAIL) ** 1.3 : -0.95, Math.sin(t * 1.3 - i * 0.42) * 0.075, 0));
  }
  update(0, 1);
  return { group, heading, update };
}
