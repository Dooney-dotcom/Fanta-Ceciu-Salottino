import * as THREE from 'three';
import { std, mesh, G, canvasTexture, mergeStatic } from './toon.js';
import { limb } from './sculpt.js';
import { heading } from './studio.js';

import { label, plate } from './garden.js';

// Quello che nello studio cambia da solo: addobbi di Natale e i cornetti di chi è ultimo in classifica.

/** Dall'8 dicembre all'Epifania. */
export const isChristmas = (d = new Date()) => (d.getMonth() === 11 && d.getDate() >= 8) || (d.getMonth() === 0 && d.getDate() <= 6);

/** Albero in (x, z) e lucine attorno allo schermo. Ritorna twinkle(t), che le fa lampeggiare. */
export function addChristmas(scene, { x, z }, screen) {
  const set = new THREE.Group();
  const colors = [0xff5a4a, 0xffd45c, 0x5fd0ff, 0x7be07b].map((c) => new THREE.Color(c));
  const bulbs = colors.map((color) => new THREE.MeshBasicMaterial({ color, toneMapped: false }));
  let n = 0;
  const bulb = (parent, pos, r = 0.075) => mesh(parent, G.sphere(r, 12, 8), bulbs[n++ % bulbs.length], { pos, shadow: false });

  const tree = new THREE.Group();
  tree.position.set(x, 0, z);
  set.add(tree);
  mesh(tree, G.cyl(0.5, 0.4, 0.55, 32), std(0xb8322a, 0.6), { pos: [0, 0.28, 0] });
  mesh(tree, G.cyl(0.13, 0.16, 0.6, 16), std(0x7a4e33, 0.8), { pos: [0, 0.7, 0] });
  [[1.35, 1.5, 1.6], [1.08, 1.35, 2.5], [0.78, 1.15, 3.3], [0.48, 0.9, 4.0]].forEach(([r, h, y], i) => {
    mesh(tree, new THREE.ConeGeometry(r, h, 40), std(i % 2 ? 0x2f8049 : 0x276f3e, 0.85), { pos: [0, y, 0] });
    for (let k = 0; k < 9 - i; k++) {
      const a = (k / (9 - i)) * Math.PI * 2 + i;
      bulb(tree, [Math.sin(a) * r * 0.86, y - h * 0.36, Math.cos(a) * r * 0.86], 0.09);
    }
  });
  const star = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const [r, a] = [i % 2 ? 0.14 : 0.32, (i / 10) * Math.PI * 2];
    star[i ? 'lineTo' : 'moveTo'](Math.sin(a) * r, Math.cos(a) * r);
  }
  mesh(tree, new THREE.ExtrudeGeometry(star, { depth: 0.06, bevelSize: 0.02, bevelThickness: 0.02 }), std(0xffcf5c, 0.3, 0.5), { pos: [0, 4.65, -0.03] });
  for (const [px, pz, w, color] of [[0.75, 0.95, 0.55, 0x2c55c4], [1.15, 0.45, 0.42, 0xd9ab45], [-0.6, 1.05, 0.46, 0xb8322a]]) {
    mesh(tree, G.rbox(w, w * 0.8, w, 0.03), std(color, 0.6), { pos: [px, w * 0.4, pz], rot: [0, px, 0] });
    mesh(tree, G.rbox(w * 0.18, w * 0.83, w * 1.02, 0.01), std(0xffffff, 0.6), { pos: [px, w * 0.41, pz], rot: [0, px, 0] });
  }

  // filo di lucine sul bordo alto della cornice, a festoni
  const [half, top, front] = [screen.w / 2 + 0.4, screen.y + screen.h / 2 + 0.36, screen.z + 0.12];
  const drop = (u) => top - 0.28 * Math.abs(Math.sin(u * Math.PI * 5));
  const wire = Array.from({ length: 61 }, (_, i) => [-half + (i / 60) * half * 2, drop(i / 60), front]);
  mesh(set, limb(wire, wire.map(() => 0.014), { sides: 6, rings: 120 }), std(0x1c3a26, 0.9), { shadow: false });
  for (let i = 0; i <= 30; i++) bulb(set, [-half + (i / 30) * half * 2, drop(i / 30) - 0.07, front + 0.02]);

  mergeStatic(set, { deep: true });
  scene.add(set);
  return (t) => bulbs.forEach((b, i) => b.color.copy(colors[i]).multiplyScalar(0.5 + 0.5 * THREE.MathUtils.smoothstep(Math.sin(t * 2 + i * 1.6), -0.4, 0.4)));
}

/** Freccia di legno "Vai a Bordo Campo". La posizione la decide chi la usa. */
export function makePitchSign() {
  const g = new THREE.Group();
  const wood = std(0x8a5a38, 0.85);
  mesh(g, G.cyl(0.07, 0.09, 3.4, 16), wood, { pos: [0, 1.7, -0.06] });
  mesh(g, G.cyl(0.42, 0.48, 0.1, 32), std(0x2d9a50, 1), { pos: [0, 0.05, -0.06] });
  const s = new THREE.Shape();
  [[-1, -0.38], [0.72, -0.38], [1.15, 0], [0.72, 0.38], [-1, 0.38]].forEach(([x, y], i) => s[i ? 'lineTo' : 'moveTo'](x, y));
  mesh(g, new THREE.ExtrudeGeometry(s, { depth: 0.08, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 3 }), std(0x1f7a41, 0.7), { pos: [0, 2.95, 0] });
  plate(g, label(512, 220, 'VAI A\nBORDO CAMPO', { bg: '#1f7a41', fg: '#ffffff', size: 92 }), 1.6, 0.68, [-0.13, 2.95, 0.125]);
  mergeStatic(g);
  return g;
}

/** Vassoio di cornetti in (x, y, z) col cartellino di chi offre. */
export function addBreakfast(scene, { x, y, z }, name) {
  const tray = new THREE.Group();
  tray.position.set(x, y, z);
  mesh(tray, G.cyl(0.4, 0.36, 0.04, 40), std(0xe9edf5, 0.3, 0.5), { pos: [0, 0.02, 0] });
  const crust = std(0xd88a3a, 0.7);
  for (const [cx, cy, cz, turn] of [[-0.17, 0.09, -0.08, 0.3], [0.17, 0.09, -0.08, -0.4], [0, 0.2, -0.1, 0.1]]) {
    const arc = Array.from({ length: 9 }, (_, i) => {
      const a = (i / 8) * Math.PI * 1.1 - 0.15;
      return [Math.cos(a) * 0.13, 0, -Math.sin(a) * 0.13];
    });
    mesh(tray, limb(arc, arc.map((_, i) => 0.022 + 0.055 * Math.sin((i / 8) * Math.PI) + (i % 2) * 0.008), { sides: 12, rings: 40 }), crust, { pos: [cx, cy, cz], rot: [0, turn, 0] });
  }
  const card = canvasTexture(320, 112, (g, w, h) => {
    g.fillStyle = '#ffffff';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#0c1638';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = heading(26);
    g.fillText('OFFRE', w / 2, 22);
    g.font = heading(74);
    g.fillText(name, w / 2, 70, w - 24);
  });
  mesh(tray, new THREE.PlaneGeometry(0.66, 0.23), new THREE.MeshBasicMaterial({ map: card, toneMapped: false }), { pos: [0, 0.13, 0.3], rot: [-0.25, 0, 0], shadow: false });
  mergeStatic(tray);
  scene.add(tray);
}
