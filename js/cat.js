import * as THREE from 'three';
import { soft, flat, mesh, G, mergeStatic } from './toon.js';
import { limb } from './sculpt.js';

// Un gatto, come personaggio di room.js: cammina (walk) o sta seduto, muove la coda, sbatte gli occhi. Guarda verso +z, alto circa 0.9.
// look: fur, belly (muso, petto, zampine), stripes (facoltativo), eyes, size, sleepy (acciambellato, dorme)
export function makeCat({ fur, belly = fur, stripes, eyes = 0x7fb84a, size = 1, sleepy = false }) {
  const group = new THREE.Group();
  const all = new THREE.Group();
  all.scale.setScalar(size);
  group.add(all);
  const [coat, pale, pink, dark] = [soft(fur), soft(belly), soft(0xe59a92), soft(0x2a2628)];
  const part = (parent, x, y, z) => { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g; };

  const trunk = part(all, 0, sleepy ? 0.16 : 0.36, 0);
  const ring = [[-0.3, 0, -0.02], [-0.16, 0.01, -0.24], [0.14, 0.01, -0.24], [0.3, 0, 0], [0.16, 0, 0.2]]; // acciambellato
  mesh(trunk, sleepy ? limb(ring, [0.14, 0.18, 0.19, 0.17, 0.12], { sides: 16 }) : limb([[0, 0.02, -0.32], [0, 0.04, -0.1], [0, 0.03, 0.14], [0, 0.07, 0.28]], [0.13, 0.17, 0.155, 0.11], { sides: 18 }), coat);
  if (!sleepy) mesh(trunk, limb([[0, -0.01, 0.1], [0, 0.03, 0.27]], [0.12, 0.115], { sides: 14, rings: 6 }), pale, { pos: [0, -0.015, 0.02] });
  if (stripes && !sleepy) for (const z of [-0.24, -0.12, 0, 0.11]) mesh(trunk, limb([[-0.13, 0.1, z], [0, 0.19, z], [0.13, 0.1, z]], [0.01, 0.03, 0.01], { sides: 8, rings: 10 }), soft(stripes), { shadow: false });
  mergeStatic(trunk);

  const head = part(all, sleepy ? -0.2 : 0, sleepy ? 0.25 : 0.6, sleepy ? 0.2 : 0.36);
  mesh(head, G.sphere(0.2, 26, 18), coat, { scale: [1.08, 0.92, 0.95] });
  mesh(head, G.sphere(0.095, 18, 12), pale, { pos: [0, -0.06, 0.145], scale: [1.15, 0.75, 0.75], shadow: false });
  mesh(head, G.sphere(0.022, 10, 8), pink, { pos: [0, -0.025, 0.215], scale: [1.2, 0.8, 0.8], shadow: false });
  for (const s of [-1, 1]) {
    mesh(head, new THREE.ConeGeometry(0.075, 0.16, 14), coat, { pos: [s * 0.125, 0.2, 0], rot: [-0.1, 0, -s * 0.3], scale: [1, 1, 0.55] });
    mesh(head, new THREE.ConeGeometry(0.045, 0.1, 12), pink, { pos: [s * 0.123, 0.19, 0.028], rot: [-0.1, 0, -s * 0.3], scale: [1, 1, 0.4], shadow: false });
    for (const k of [-1, 0, 1]) mesh(head, limb([[s * 0.07, -0.055 + k * 0.012, 0.2], [s * 0.25, -0.05 + k * 0.045, 0.17]], [0.004, 0.002], { sides: 4, rings: 2 }), soft(0xf5f3ee), { shadow: false });
    if (stripes) mesh(head, limb([[s * 0.05, 0.1, 0.16], [s * 0.045, 0.17, 0.1]], [0.014, 0.012], { sides: 6, rings: 4 }), soft(stripes), { shadow: false });
  }
  mergeStatic(head);
  const lids = [];
  const open = [];
  for (const s of [-1, 1]) {
    const eye = part(head, s * 0.08, 0.025, 0.168);
    mesh(eye, G.sphere(0.04, 16, 12), flat(eyes), { scale: [1, 1.1, 0.5], shadow: false });
    mesh(eye, G.sphere(0.03, 12, 10), dark, { pos: [0, 0, 0.012], scale: [0.5, 1.15, 0.5], shadow: false });
    mesh(eye, G.sphere(0.009, 8, 6), flat(0xffffff), { pos: [0.012, 0.016, 0.026], shadow: false });
    mergeStatic(eye);
    open.push(eye);
    lids.push(mesh(head, limb([[s * 0.045, 0.02, 0.192], [s * 0.08, 0.005, 0.196], [s * 0.115, 0.02, 0.178]], [0.008, 0.01, 0.008], { sides: 6, rings: 8 }), dark, { shadow: false }));
  }

  const legs = sleepy ? [] : [[-0.08, 0.2], [0.08, 0.2], [-0.085, -0.24], [0.085, -0.24]].map(([x, z]) => {
    const leg = part(all, x, 0.34, z);
    mesh(leg, limb([[0, 0, 0], [0, -0.16, 0.005], [0, -0.28, 0.01]], [0.07, 0.052, 0.048], { sides: 12, rings: 10 }), coat);
    mesh(leg, G.sphere(0.055, 14, 10), pale, { pos: [0, -0.3, 0.025], scale: [1, 0.7, 1.25] });
    mergeStatic(leg);
    return leg;
  });
  const tail = part(all, sleepy ? 0.16 : 0, sleepy ? 0.1 : 0.42, sleepy ? 0.2 : -0.34);
  mesh(tail, sleepy ? limb([[0, 0, 0], [-0.14, -0.02, 0.12], [-0.32, -0.02, 0.13]], [0.05, 0.05, 0.035], { sides: 10 }) : limb([[0, 0, 0], [0, 0.1, -0.16], [0, 0.32, -0.2], [0, 0.48, -0.12]], [0.05, 0.045, 0.042, 0.03], { sides: 10 }), coat);
  mergeStatic(tail);

  const phase = Math.random() * 10;
  let sit = 0; // 0 in piedi, 1 seduto
  return { group, update(t, dt, { talking = false, walk = 0, yaw = 0 }) {
    const tt = t + phase;
    sit += ((walk || sleepy ? 0 : 1) - sit) * (1 - Math.exp(-dt * 6));
    const step = tt * 11;
    legs.forEach((leg, i) => {
      const back = i > 1;
      leg.rotation.x = Math.sin(step + [0, Math.PI, Math.PI, 0][i]) * 0.6 * walk - (back ? sit * 1.25 : 0);
      leg.position.y = 0.34 - (back ? sit * 0.24 : 0);
      leg.position.z = (back ? -0.24 : 0.2) + (back ? sit * 0.1 : -sit * 0.02);
    });
    trunk.rotation.x = -sit * 0.62; // da seduto il petto sale e il sedere tocca terra
    trunk.position.y = (sleepy ? 0.16 : 0.36) - sit * 0.06 + Math.sin(tt * (sleepy ? 1.3 : 2.4)) * 0.008;
    if (!sleepy) {
      head.position.set(0, 0.6 + sit * 0.1 + Math.abs(Math.sin(step)) * 0.015 * walk, 0.36 - sit * 0.14);
      head.rotation.y += (yaw * 0.9 - head.rotation.y) * (1 - Math.exp(-dt * 5));
      head.rotation.z = Math.sin(tt * 0.7) * 0.08 + (talking ? Math.sin(tt * 6) * 0.1 : 0);
      tail.position.set(0, 0.42 - sit * 0.28, -0.34 + sit * 0.06);
      tail.rotation.set(-sit * 0.9, 0, Math.sin(tt * 1.8) * (0.25 + sit * 0.3));
    }
    const shut = sleepy ? !talking : (tt % 4.3) < 0.14;
    open.forEach((e) => { e.visible = !shut; });
    lids.forEach((l) => { l.visible = shut; });
  } };
}
