import * as THREE from 'three';
import { vinyl, soft, std, mesh, G, mergeStatic } from './toon.js';
import { BLOCKS, EMILIA, GATES, HIGHWAY, OUTER, PIAZZA, RAIL, SIGHTS, SPOKES, ground, inSuburbs, inset, noise, sides } from './plan.js';
import { DECK, PHONE, shell } from './quarters.js';

// Quello che si muove per la città: treni, autobus, macchine, gente a piedi, cavalli.
const v = (x, y, z) => new THREE.Vector3(x, y, z);
const line = (points, closed = false) => new THREE.CatmullRomCurve3(points.map(([x, z]) => v(x, 0, z)), closed, 'catmullrom', closed ? 0.12 : 0.05);
const p = v(0, 0, 0);
const d = v(0, 0, 0);

/** Un treno di cars vagoni lunghi len; side = su che binario. */
function train(parent, path, { cars, len, color, speed, start = 0, side, stripe }) {
  const total = path.getLength();
  const [W, H] = [0.24, 0.3];
  const wagons = Array.from({ length: cars }, () => {
    const g = new THREE.Group();
    mesh(g, G.rbox(len, H, W, 0.06), soft(color), { pos: [0, H / 2 + 0.04, 0] });
    mesh(g, G.rbox(len * 0.86, H * 0.3, W + 0.012, 0.01), std(0x2b3a4e, 0.3), { pos: [0, H * 0.72 + 0.04, 0], shadow: false });
    mesh(g, G.rbox(len * 1.005, H * 0.13, W + 0.01, 0.01), std(stripe, 0.6), { pos: [0, H * 0.34 + 0.04, 0], shadow: false });
    mergeStatic(g);
    parent.add(g);
    return g;
  });
  return (t) => wagons.forEach((g, i) => {
    const u = THREE.MathUtils.euclideanModulo(start + (t * speed - Math.sign(speed) * i * (len + 0.04)) / total, 1);
    path.getPointAt(u, p);
    path.getTangentAt(u, d);
    g.position.set(p.x, 0, p.z + side);
    g.rotation.y = Math.atan2(-d.z, d.x);
  });
}

const CARS = [0xd8433a, 0x3f7fd0, 0xf3f1ec, 0x4a8f5a, 0xffc933, 0x5b626b, 0x9fb4c4];
const KINDS = { // size = [lunghezza, altezza, larghezza]; glass, in proporzione = [lunghezza, altezza, larghezza, a che altezza, quanto avanti]
  car: { size: [0.34, 0.11, 0.17], glass: [0.55, 0.75, 0.86, 1.2, -0.06] },
  van: { size: [0.42, 0.22, 0.19], glass: [0.5, 0.36, 1.03, 0.72, 0.24] },
  bus: { size: [0.78, 0.27, 0.22], glass: [0.9, 0.34, 1.03, 0.68, 0] },
  truck: { size: [0.95, 0.34, 0.25], glass: [0.2, 0.5, 1.04, 0.55, 0.38] },
};
/** Tutte le macchine, in due InstancedMesh: carrozzerie e vetri. */
function fleet(parent) {
  const all = [];
  const add = (path, count, { side, speed, y = 0, kinds = ['car', 'car', 'van', 'car'] }) => {
    const total = path.getLength();
    for (let i = 0; i < count; i++) {
      const n = all.length;
      const kind = kinds[Math.floor(noise(n + 3) * kinds.length)];
      const way = i % 2 ? 1 : -1; // ognuno tiene la destra
      all.push({ path, total, kind: KINDS[kind], color: kind === 'bus' ? 0xcf2f2a : CARS[Math.floor(noise(n + 9) * CARS.length)], side, way, y, speed: speed * (kind === 'bus' ? 0.8 : 0.92 + noise(n) * 0.16), start: (i + noise(n + 5) * 0.5) / count });
    }
  };
  const few = PHONE ? 0.6 : 1;
  add(line(GATES, true), Math.round(34 * few), { side: 0.32, speed: 0.95, kinds: ['car', 'bus', 'car', 'van', 'car'] });
  add(line(EMILIA), Math.round(40 * few), { side: 0.15, speed: 0.85, kinds: ['car', 'car', 'bus', 'car', 'van'] });
  add(line(HIGHWAY), Math.round(64 * few), { side: 0.44, speed: 2.4, y: DECK, kinds: ['car', 'truck', 'car', 'car', 'van', 'truck'] });
  for (const road of OUTER) add(line(road), Math.round(14 * few), { side: 0.13, speed: 0.9 });
  for (const [from, to] of SPOKES) add(line([from.map((c, i) => c + (to[i] - c) * 0.3), to]), 3, { side: 0.1, speed: 0.55, kinds: ['car', 'van'] });

  const make = (geometry, material) => {
    const m = new THREE.InstancedMesh(geometry, material, all.length);
    m.castShadow = m.receiveShadow = true;
    m.frustumCulled = false;
    parent.add(m);
    return m;
  };
  const bodies = make(shell(), vinyl({ roughness: 0.45 }));
  const glass = make(shell(), std(0x2b3a4e, 0.3));
  all.forEach(({ color }, i) => bodies.setColorAt(i, new THREE.Color(color)));
  const at = new THREE.Object3D();
  return (t) => {
    all.forEach(({ path, total, kind: { size: [l, h, w], glass: [gl, gh, gw, gy, gx] }, side, way, y, speed, start }, i) => {
      const u = THREE.MathUtils.euclideanModulo(start + (way * t * speed) / total, 1);
      path.getPointAt(u, p);
      path.getTangentAt(u, d).multiplyScalar(way);
      const show = path.closed ? 1 : Math.min(1, u * total, (1 - u) * total) || 0.001; // in fondo alla strada si rimpicciolisce e sparisce
      const base = y || ground(p.x, p.z);
      at.position.set(p.x - d.z * side, base + 0.03 + (h / 2) * show, p.z + d.x * side);
      at.rotation.y = Math.atan2(-d.z, d.x);
      at.scale.set(l, h, w).multiplyScalar(show);
      at.updateMatrix();
      bodies.setMatrixAt(i, at.matrix);
      at.position.set(at.position.x + d.x * l * gx * show, base + 0.03 + h * gy * show, at.position.z + d.z * l * gx * show);
      at.scale.set(l * gl, h * gh, w * gw).multiplyScalar(show);
      at.updateMatrix();
      glass.setMatrixAt(i, at.matrix);
    });
    bodies.instanceMatrix.needsUpdate = glass.instanceMatrix.needsUpdate = true;
  };
}

/** Gente a piedi: girano attorno agli isolati e per la piazza. */
function walkers(parent) {
  const { x0, x1, z0, z1 } = PIAZZA;
  const loop = (cx, cz, rx, rz) => Array.from({ length: 10 }, (_, i) => [cx + Math.cos(i * 0.628) * rx, cz + Math.sin(i * 0.628) * rz]);
  const { park, races } = SIGHTS;
  const loops = [
    ...[[1, 1], [0.8, 0.7], [0.55, 0.5], [0.9, 0.3], [0.3, 0.8]].map(([a, b]) => loop((x0 + x1) / 2, (z0 + z1) / 2 + 0.3, (x1 - x0) * 0.44 * a, (z1 - z0) * 0.4 * b)),
    ...[0.5, 0.8].map((s) => loop(park.x, park.z, 4.6 * s, 3.2 * s)),
    ...BLOCKS.filter(({ kind, x, z }) => kind === 'corte' || kind === 'piazzetta' || (inSuburbs(x * 1.3, z * 1.3) && kind !== 'capannoni')).map(({ poly }) => inset(poly, -0.1)),
  ].map((poly) => {
    const edges = sides(poly);
    return { edges, total: edges.reduce((s, e) => s + e.len, 0) };
  });
  const COATS = [0xd8433a, 0x3f6fae, 0xe8b93a, 0x4a8f5a, 0xf3f1ec, 0x7a4f8a, 0x2f3f5f, 0xe58a4a];
  const all = Array.from({ length: PHONE ? 160 : 420 }, (_, i) => ({
    loop: i < 70 ? loops[i % 7] : loops[7 + Math.floor(noise(i + 2) * (loops.length - 7))],
    start: noise(i + 60) * 100, speed: (i % 2 ? 1 : -1) * (0.16 + noise(i + 5) * 0.12), tall: 0.85 + noise(i + 7) * 0.3, coat: COATS[Math.floor(noise(i + 11) * 8)], hair: [0x3a2a22, 0x8a5a3a, 0xd9b36a, 0x26201f][i % 4],
  }));
  const make = (geometry) => {
    const m = new THREE.InstancedMesh(geometry, vinyl({ roughness: 0.8 }), all.length);
    m.castShadow = true;
    m.frustumCulled = false;
    parent.add(m);
    return m;
  };
  const coats = make(new THREE.CylinderGeometry(0.022, 0.05, 0.15, 8).translate(0, 0.085, 0));
  const heads = make(new THREE.SphereGeometry(0.038, 10, 8).translate(0, 0.19, 0));
  const hair = make(new THREE.SphereGeometry(0.041, 10, 5, 0, 7, 0, 1.5).translate(0, 0.196, -0.004));
  const color = new THREE.Color();
  all.forEach((w, i) => { coats.setColorAt(i, color.set(w.coat)); heads.setColorAt(i, color.set(0xf0c49c)); hair.setColorAt(i, color.set(w.hair)); });
  const at = new THREE.Object3D();
  return (t) => {
    if (!parent.visible) return;
    all.forEach(({ loop: { edges, total }, start, speed, tall }, i) => {
      let s = THREE.MathUtils.euclideanModulo(start + t * speed, total);
      let e = 0;
      while (e < edges.length - 1 && s > edges[e].len) s -= edges[e++].len;
      const { x, z, dx, dz } = edges[e];
      const way = Math.sign(speed);
      at.position.set(x + dx * s, Math.abs(Math.sin(t * 7 + i)) * 0.012, z + dz * s);
      at.rotation.y = Math.atan2(dx * way, dz * way);
      at.scale.setScalar(tall);
      at.updateMatrix();
      for (const m of [coats, heads, hair]) m.setMatrixAt(i, at.matrix);
    });
    for (const m of [coats, heads, hair]) m.instanceMatrix.needsUpdate = true;
  };
}

/** I trottatori dell'ippodromo. */
function horses(parent) {
  const { x, z } = SIGHTS.races;
  const all = [0x6a4028, 0x33241c, 0xa8703e, 0xe9e2d6].map((coat, i) => {
    const g = new THREE.Group();
    const hide = std(coat, 0.8);
    mesh(g, G.capsule(0.05, 0.16), hide, { pos: [0, 0.19, 0], rot: [0, 0, Math.PI / 2] });
    mesh(g, G.capsule(0.03, 0.11), hide, { pos: [0.15, 0.27, 0], rot: [0, 0, -0.7] });
    mesh(g, G.capsule(0.025, 0.06), hide, { pos: [0.22, 0.32, 0], rot: [0, 0, 1.1] });
    for (const [a, b] of [[-0.09, 0.03], [-0.07, -0.03], [0.09, 0.03], [0.07, -0.03]]) mesh(g, G.cyl(0.013, 0.01, 0.15, 6), hide, { pos: [a, 0.08, b] });
    mesh(g, G.capsule(0.032, 0.05), soft([0xd8433a, 0x3f7fd0, 0xffc933, 0x4a8f5a][i]), { pos: [-0.01, 0.32, 0] });
    mesh(g, G.sphere(0.034, 12, 8), soft(0xf0c49c), { pos: [0.01, 0.4, 0] });
    mergeStatic(g);
    g.scale.setScalar(1.4);
    parent.add(g);
    return g;
  });
  return (t) => all.forEach((g, i) => {
    const a = -(t * (0.36 + Math.sin(t * 0.1 + i * 2) * 0.012) + i * 0.13);
    const r = 0.92 - i * 0.05;
    g.position.set(x + Math.cos(a) * 3.7 * r, Math.abs(Math.sin(t * 8 + i)) * 0.03, z + Math.sin(a) * 2.1 * r);
    g.rotation.y = Math.atan2(Math.cos(a) * 2.1, Math.sin(a) * 3.7);
  });
}

/** Mette in moto la città: ritorna le funzioni da chiamare a ogni istante. */
export function traffic(far, fine) {
  const rail = line(RAIL);
  return [
    train(far, rail, { cars: 7, len: 0.95, color: 0xd8262c, speed: 3.2, start: 0.45, side: -0.3, stripe: 0xf4f3ee }),
    train(far, rail, { cars: 4, len: 0.9, color: 0xf3f1ec, speed: -2.2, start: 0.62, side: 0.3, stripe: 0x2f8f6a }),
    train(far, rail, { cars: 11, len: 0.7, color: 0x8a6a50, speed: -2.2, start: 0.2, side: 0.3, stripe: 0x3a3a3a }),
    fleet(far), walkers(fine), horses(far),
  ];
}
