import * as THREE from 'three';
import { soft, flat, mesh, G, mergeStatic } from './toon.js';
import { limb } from './sculpt.js';

// Il lupo di casa: sta accucciato sul tappeto e dorme. Se gli si parla alza la testa, apre gli occhi e risponde; poi si rimette giù.
const FUR = soft(0x7b858f);
const DARK = soft(0x4a525c);
const PALE = soft(0xdfe1de);
const NOSE = soft(0x24222a);
const LYING = 0.75; // di quanto è girato: si vede il fianco, la testa guarda verso di noi
const clamp = THREE.MathUtils.clamp;

function makeBody(parent) {
  mesh(parent, limb([[0.12, 0.4, -1.15], [0.05, 0.5, -0.7], [0, 0.52, -0.1], [0, 0.58, 0.42]], [0.36, 0.5, 0.47, 0.45], { sides: 26, rings: 28 }), FUR);
  mesh(parent, limb([[0.12, 0.72, -1.05], [0.04, 0.86, -0.5], [0, 0.9, 0.2]], [0.16, 0.2, 0.2], { sides: 16 }), DARK); // la schiena più scura
  mesh(parent, G.sphere(0.42, 28, 20), PALE, { pos: [0, 0.55, 0.56], scale: [0.95, 1, 0.8] }); // pettorina chiara
  for (const s of [-1, 1]) {
    mesh(parent, limb([[s * 0.3, 0.42, 0.35], [s * 0.34, 0.16, 0.6], [s * 0.27, 0.13, 1.18]], [0.2, 0.15, 0.13], { sides: 16 }), FUR); // zampe davanti, distese
    mesh(parent, G.sphere(0.16, 18, 12), PALE, { pos: [s * 0.26, 0.13, 1.24], scale: [1, 0.75, 1.25] });
    mesh(parent, G.sphere(0.4, 24, 16), FUR, { pos: [s * 0.4 + 0.06, 0.36, -0.86], scale: [0.62, 0.9, 1.15] }); // cosce
    mesh(parent, G.sphere(0.15, 16, 12), PALE, { pos: [s * 0.52 + 0.06, 0.11, -0.42], scale: [0.9, 0.7, 1.6] });
  }
}

function makeHead(parent) {
  mesh(parent, G.sphere(0.46, 32, 22), FUR, { scale: [1.08, 0.94, 0.95] });
  mesh(parent, G.sphere(0.3, 24, 16), DARK, { pos: [0, 0.24, -0.02], scale: [1.05, 0.72, 0.95] });
  mesh(parent, limb([[0, -0.05, 0.3], [0, -0.09, 0.55], [0, -0.1, 0.76]], [0.25, 0.185, 0.14], { sides: 22 }), PALE); // muso
  mesh(parent, limb([[0, 0.17, 0.36], [0, 0.07, 0.58], [0, 0.0, 0.8]], [0.12, 0.09, 0.07], { sides: 16 }), FUR);
  mesh(parent, G.sphere(0.085, 18, 12), NOSE, { pos: [0, -0.01, 0.9], scale: [1.15, 0.85, 0.8] });
  for (const s of [-1, 1]) {
    mesh(parent, limb([[s * 0.27, 0.28, -0.05], [s * 0.34, 0.55, -0.06], [s * 0.36, 0.76, -0.04]], [0.17, 0.125, 0.015], { sides: 14, flat: 0.55 }), DARK);
    mesh(parent, limb([[s * 0.27, 0.3, 0.02], [s * 0.335, 0.52, 0.01], [s * 0.35, 0.67, 0.01]], [0.1, 0.07, 0.01], { sides: 12, flat: 0.5 }), soft(0xc99a92), { shadow: false });
    for (let i = 0; i < 3; i++) mesh(parent, limb([[s * 0.38, 0 - i * 0.1, 0.14 - i * 0.03], [s * 0.47, -0.1 - i * 0.12, 0.08 - i * 0.04], [s * (0.56 - i * 0.05), -0.27 - i * 0.12, -0.02 - i * 0.04]], [0.13, 0.1, 0.01], { sides: 12, rings: 10, flat: 0.7 }), i === 1 ? PALE : FUR); // ciuffi sulle guance
    mesh(parent, G.sphere(0.1, 16, 12), PALE, { pos: [s * 0.2, 0.2, 0.34], scale: [1.15, 0.6, 0.6], rot: [0, s * 0.4, s * 0.3], shadow: false }); // sopracciglia
  }
}

/** Stesso contratto di makeCharacter: { group, update(t, dt, { talking, speaking, yaw }) }. */
export function makeWolf() {
  const group = new THREE.Group();
  const inner = new THREE.Group();
  inner.rotation.y = LYING;
  group.add(inner);
  const chest = new THREE.Group();
  makeBody(chest);
  mergeStatic(chest);
  inner.add(chest);

  const ruff = new THREE.Group(); // i ciuffi del petto: si vedono solo a testa alta
  for (let i = 0; i < 9; i++) mesh(ruff, limb([[Math.sin(i * 0.7 - 2.8) * 0.28, 0.56, 0.66], [Math.sin(i * 0.7 - 2.8) * 0.36, 0.45, 0.82], [Math.sin(i * 0.7 - 2.8) * 0.3, 0.24, 0.84]], [0.1, 0.11, 0.015], { sides: 8, rings: 8 }), PALE);
  mergeStatic(ruff);
  chest.add(ruff);

  const tail = new THREE.Group();
  tail.position.set(0.14, 0.3, -1.35);
  mesh(tail, limb([[0, 0, 0], [0.45, -0.06, -0.12], [0.85, -0.1, 0.25], [0.95, -0.12, 0.75]], [0.15, 0.22, 0.24, 0.05], { sides: 18, rings: 24 }), FUR);
  mesh(tail, limb([[0.9, -0.11, 0.42], [0.97, -0.12, 0.68], [0.96, -0.13, 0.95]], [0.215, 0.18, 0.02], { sides: 16 }), PALE);
  mergeStatic(tail);
  inner.add(tail);

  // il collo gira attorno al petto: giù quando dorme, su quando parla; la testa si raddrizza da sola
  const neck = new THREE.Group();
  neck.position.set(0, 0.62, 0.32);
  inner.add(neck);
  mesh(neck, limb([[0, -0.05, 0], [0, 0.28, 0.12], [0, 0.6, 0.22]], [0.38, 0.33, 0.3], { sides: 22 }), FUR);
  const head = new THREE.Group();
  head.position.set(0, 0.72, 0.3);
  head.rotation.order = 'YXZ';
  neck.add(head);
  const still = new THREE.Group();
  makeHead(still);
  mergeStatic(still);
  head.add(still);
  const jaw = new THREE.Group();
  jaw.position.set(0, -0.16, 0.3);
  mesh(jaw, limb([[0, -0.03, 0], [0, -0.05, 0.22], [0, -0.05, 0.38]], [0.13, 0.11, 0.08], { sides: 14, flat: 0.6 }), PALE);
  mesh(jaw, limb([[0, 0.02, 0.05], [0, 0.025, 0.3]], [0.07, 0.055], { sides: 10, flat: 0.4 }), soft(0xc9606a), { shadow: false });
  mergeStatic(jaw);
  head.add(jaw);
  const [open, shut] = [new THREE.Group(), new THREE.Group()];
  for (const s of [-1, 1]) {
    mesh(open, G.sphere(0.088, 20, 14), flat(0xf3b83a), { pos: [s * 0.2, 0.09, 0.385], scale: [1, 1, 0.6], rot: [0, s * 0.42, 0], shadow: false });
    mesh(open, G.sphere(0.048, 16, 12), flat(0x17151b), { pos: [s * 0.202, 0.088, 0.43], scale: [0.9, 1.15, 0.5], shadow: false });
    mesh(open, G.sphere(0.016, 10, 8), flat(0xffffff), { pos: [s * 0.202 + 0.018, 0.118, 0.455], shadow: false });
    mesh(shut, limb([[s * 0.12, 0.1, 0.43], [s * 0.2, 0.06, 0.435], [s * 0.29, 0.09, 0.375]], [0.014, 0.02, 0.012], { sides: 8, rings: 10 }), NOSE, { shadow: false });
  }
  for (const eyes of [open, shut]) {
    mergeStatic(eyes);
    head.add(eyes);
  }

  let up = 0; // 0 = dorme, 1 = testa alta
  let turn = 0;
  function update(t, dt, { talking = false, speaking = false, yaw = 0 }) {
    up += ((talking ? 1 : 0) - up) * (1 - Math.exp(-dt * 5));
    turn += ((talking ? yaw : 0) - turn) * (1 - Math.exp(-dt * 6));
    const breath = Math.sin(t * 1.3);
    chest.scale.set(1 + breath * 0.012, 1 + breath * 0.02, 1);
    neck.rotation.x = 1.12 - up * 1.05 + breath * 0.012 * (1 - up);
    head.rotation.x = -neck.rotation.x + 0.1 + up * (0.02 + Math.sin(t * 5) * 0.03 * speaking);
    head.rotation.y = -LYING * (0.35 + up * 0.6) + turn;
    head.rotation.z = up * Math.sin(t * 1.6) * 0.06;
    jaw.rotation.x = 0.04 + (speaking ? Math.abs(Math.sin(t * 13)) * 0.32 : 0);
    tail.rotation.y = up * Math.sin(t * 4) * 0.1;
    ruff.visible = up > 0.2;
    const blink = t % 4.3 < 0.13;
    open.visible = up > 0.45 && !blink;
    shut.visible = !open.visible;
    open.scale.y = clamp(up * 1.2, 0.5, 1);
  }
  update(0, 0, {});
  return { group, update };
}
