import * as THREE from 'three';
import { toon, flat, mesh, G, mergeStatic } from './toon.js';

// Personaggi chibi originali: testa grande, corpo a capsula, seduti in poltrona.
// Coordinate locali: il personaggio guarda verso +z, i fianchi sono a HIP_Y dal pavimento.
const HIP_Y = 0.55;
const HEAD_Y = 1.39; // centro testa, relativo ai fianchi
const LINE = 0.022; // spessore contorno
const EYE = 0x2b2233;
const MOUTH = 0x8a3443;

function face(head, look) {
  mesh(head, G.sphere(0.58), toon(look.skin), { scale: [1, 0.94, 0.96], outline: 0.028 });
  for (const s of [-1, 1]) {
    mesh(head, G.sphere(0.12), toon(look.skin), { pos: [s * 0.56, -0.03, 0], scale: [0.55, 1, 0.8], outline: 0.012 });
    mesh(head, G.sphere(1, 16, 10), toon(0xf4a5a0), { pos: [s * 0.33, -0.13, 0.43], rot: [0, s * 0.65, 0], scale: [0.085, 0.045, 0.02], shadow: false });
  }

  const eyes = [-1, 1].map((s) => {
    const eye = new THREE.Group();
    eye.position.set(s * 0.2, 0.01, 0.512);
    eye.rotation.y = s * 0.36;
    head.add(eye);
    mesh(eye, G.sphere(1, 20, 14), flat(EYE), { scale: [0.075, 0.115, 0.04], shadow: false });
    mesh(eye, G.sphere(0.028, 10, 8), flat(0xffffff), { pos: [0.022, 0.045, 0.03], shadow: false });
    return eye;
  });

  for (const s of [-1, 1]) {
    const tilt = look.brows ?? 0;
    mesh(head, G.capsule(0.028, 0.11), toon(look.hair), {
      pos: [s * 0.2, 0.2, 0.487], rot: [0, s * 0.36, Math.PI / 2 + s * tilt], shadow: false,
    });
  }

  const mouth = mesh(head, G.sphere(1, 16, 10), flat(MOUTH), { pos: [0, -0.2, 0.505], scale: [0.075, 0.025, 0.03], shadow: false });
  mouth.userData.keep = true; // si anima: non va fusa
  return { eyes, mouth };
}

/** Calotta di capelli: mezza sfera inclinata all'indietro, così fronte e guance restano scoperte. */
function hairCap(head, look) {
  const cap = new THREE.SphereGeometry(0.615, 40, 20, 0, Math.PI * 2, 0, Math.PI * 0.5);
  const mat = toon(look.hair).clone();
  mat.side = THREE.DoubleSide;
  mesh(head, cap, mat, { pos: [0, 0.02, -0.02], rot: [-0.62, 0, 0], scale: [1.02, 0.97, 1], outline: 0.024 });
  mesh(head, G.sphere(0.5), toon(look.hair), { pos: [0, -0.02, -0.17], scale: [1.12, 1, 0.9] }); // nuca
}

const OUTFITS = {
  host({ torso, head, look }) {
    hairCap(head, look);
    mesh(head, G.sphere(0.24), toon(look.hair), { pos: [0.1, 0.5, 0.3], rot: [0.3, 0, -0.35], scale: [1.5, 0.6, 1.1], outline: 0.015 });
    mesh(torso, G.sphere(0.2), toon(0xffffff), { pos: [0, 0.74, 0.22], scale: [0.65, 1, 0.45] });
    mesh(torso, G.capsule(0.05, 0.2), toon(0xd8453b), { pos: [0, 0.62, 0.285], rot: [0.25, 0, 0], outline: 0.01 });
    mesh(torso, G.rbox(0.12, 0.05, 0.04, 0.015), toon(0xffffff), { pos: [0.18, 0.67, 0.27], rot: [0.2, 0, 0] });
  },

  footballer({ torso, head, arms, look }) {
    hairCap(head, look);
    mesh(head, G.sphere(0.38), toon(look.hair), { pos: [0, -0.28, -0.32], scale: [1.15, 0.95, 0.8], outline: 0.02 });
    for (const x of [-0.2, 0, 0.2])
      mesh(head, G.sphere(0.16), toon(look.hair), { pos: [x, 0.5, 0.28], scale: [1, 0.7, 1], outline: 0.012 });
    mesh(torso, G.torus(0.2, 0.045), toon(0xffffff), { pos: [0, 0.95, 0.02], rot: [Math.PI / 2, 0, 0] });
    mesh(torso, G.capsule(0.07, 0.36), toon(0xffffff), { pos: [0, 0.5, 0.27], scale: [1, 1, 0.5] });
    // fascia da capitano
    mesh(arms[0], G.torus(0.115, 0.035), toon(0xf2c14e), { pos: [0, -0.16, 0], rot: [Math.PI / 2, 0, 0] });
  },

  doctor({ torso, head, arms, look }) {
    for (const s of [-1, 1])
      mesh(head, G.sphere(0.22), toon(look.hair), { pos: [s * 0.5, 0.06, -0.12], scale: [0.75, 1, 1.4], outline: 0.015 });
    mesh(head, G.sphere(0.42), toon(look.hair), { pos: [0, -0.05, -0.3], scale: [1.1, 0.6, 0.6], outline: 0.015 });
    for (const s of [-1, 1])
      mesh(head, G.torus(0.125, 0.022), flat(0x3b3346), { pos: [s * 0.21, 0.01, 0.56], rot: [0, s * 0.36, 0], shadow: false });
    mesh(head, G.capsule(0.015, 0.08), flat(0x3b3346), { pos: [0, 0.03, 0.585], rot: [0, 0, Math.PI / 2], shadow: false });
    mesh(torso, G.sphere(0.2), toon(0xa9c8f0), { pos: [0, 0.74, 0.22], scale: [0.6, 1, 0.45] });
    mesh(torso, G.capsule(0.045, 0.18), toon(0x2b3b6e), { pos: [0, 0.63, 0.285], rot: [0.25, 0, 0], outline: 0.01 });
    mesh(torso, G.rbox(0.03, 0.18, 0.03, 0.01), toon(0x3a6fd8), { pos: [-0.2, 0.6, 0.275] }); // penna
    // tablet in mano destra
    mesh(arms[1], G.rbox(0.36, 0.46, 0.05, 0.04), toon(0x34303d), { pos: [0, -0.5, 0.16], rot: [-1.1, 0, 0], outline: 0.012 });
  },

  polemic({ torso, head, look }) {
    hairCap(head, look);
    mesh(head, G.sphere(0.3), toon(look.hair), { pos: [0, 0.6, 0.24], rot: [0.45, 0, 0], scale: [1.45, 0.75, 1.15], outline: 0.016 });
    for (const s of [-1, 1]) {
      mesh(head, G.rbox(0.08, 0.22, 0.1, 0.03), toon(look.hair), { pos: [s * 0.53, -0.05, 0.12] });
      mesh(head, G.capsule(0.045, 0.13), toon(look.hair), { pos: [s * 0.1, -0.11, 0.53], rot: [0, s * 0.2, Math.PI / 2 - s * 0.35], outline: 0.008 });
    }
    mesh(torso, G.sphere(0.2), toon(look.skin), { pos: [0, 0.8, 0.2], scale: [0.6, 0.75, 0.45] });
    mesh(torso, G.torus(0.17, 0.02), toon(0xf2c14e), { pos: [0, 0.78, 0.2], rot: [1.25, 0, 0] });
  },
};

/** Personaggio animato. update(t, { talking, speaking, yaw }) a ogni frame. */
export function makeCharacter(look) {
  const group = new THREE.Group();
  const torso = new THREE.Group();
  torso.position.y = HIP_Y;
  group.add(torso);

  mesh(torso, G.capsule(0.34, 0.3), toon(look.shirt), { pos: [0, 0.48, 0], scale: [1, 1, 0.85], outline: LINE });

  for (const s of [-1, 1]) {
    mesh(group, G.capsule(0.15, 0.25), toon(look.pants), { pos: [s * 0.17, HIP_Y + 0.02, 0.2], rot: [Math.PI / 2, 0, 0], outline: LINE });
    mesh(group, G.capsule(0.13, 0.2), toon(look.socks ?? look.pants), { pos: [s * 0.17, HIP_Y - 0.2, 0.42], outline: LINE });
    mesh(group, G.rbox(0.27, 0.15, 0.38, 0.07), toon(look.shoes), { pos: [s * 0.17, HIP_Y - 0.44, 0.48], outline: 0.015 });
  }

  const arms = [-1, 1].map((s) => {
    const pivot = new THREE.Group();
    pivot.position.set(s * 0.38, 0.78, 0);
    torso.add(pivot);
    mesh(pivot, G.capsule(0.11, 0.26), toon(look.shirt), { pos: [0, -0.22, 0], outline: LINE });
    mesh(pivot, G.sphere(0.12), toon(look.skin), { pos: [0, -0.46, 0], outline: 0.015 });
    return pivot;
  });

  const head = new THREE.Group();
  head.position.y = HEAD_Y;
  torso.add(head);
  const { eyes, mouth } = face(head, look);
  OUTFITS[look.outfit]?.({ torso, head, arms, look });
  // ogni parte rigida diventa poche mesh (una per materiale): meno draw call, stesso aspetto
  [group, torso, head, ...arms].forEach((part) => mergeStatic(part));

  const phase = Math.random() * 10;
  let blinkAt = 1 + Math.random() * 3;
  let gesture = 0; // 0..1, sale quando il personaggio ha la parola

  function update(t, dt, { talking, speaking, yaw }) {
    const tt = t + phase;
    const k = 1 - Math.exp(-dt * 8);
    gesture += ((talking ? 1 : 0) - gesture) * (1 - Math.exp(-dt * 4));

    // respiro + saltello di chi parla
    torso.position.y = HIP_Y + Math.sin(tt * 2.2) * 0.012 + gesture * Math.abs(Math.sin(tt * 5.5)) * 0.05;
    torso.rotation.y += (yaw * 0.35 - torso.rotation.y) * k;
    head.rotation.y += (yaw * 0.65 - head.rotation.y) * k;
    head.rotation.x = gesture * Math.sin(tt * 5.5) * 0.07;
    head.rotation.z = Math.sin(tt * 1.1) * 0.03 + gesture * Math.sin(tt * 3) * 0.05;

    // braccia: in grembo a riposo, gesticolano quando parlano
    const swing = (p) => (Math.sin(tt * 4.2 + p) * 0.5 + 0.5) * gesture;
    arms[0].rotation.x = -0.55 - swing(0) * 1.0;
    arms[1].rotation.x = -0.55 - swing(2.2) * 0.8;
    arms[0].rotation.z = -0.12 - swing(1) * 0.35;
    arms[1].rotation.z = 0.12 + swing(3) * 0.35;

    // bocca solo mentre il testo si scrive
    const open = speaking ? 1 + Math.abs(Math.sin(tt * 15)) * 2.6 : 1;
    mouth.scale.y += (0.025 * open - mouth.scale.y) * k;

    const closed = t > blinkAt && t < blinkAt + 0.12;
    eyes.forEach((e) => (e.scale.y = closed ? 0.12 : 1));
    if (t > blinkAt + 0.12) blinkAt = t + 2 + Math.random() * 3.5;
  }

  return { group, update };
}
