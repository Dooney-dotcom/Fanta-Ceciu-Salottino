import * as THREE from 'three';
import { toon, flat, mesh, G, mergeStatic } from './toon.js';

// Personaggi chibi originali: testa grande, corpo a capsula, seduti o in piedi (look.standing).
// Coordinate locali: il personaggio guarda verso +z, i fianchi sono a HIP_Y dal pavimento (STAND_Y se in piedi).
const HIP_Y = 0.55;
const STAND_Y = 0.92;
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

/** Barba: calotta bassa della testa, appena più larga; sotto la bocca davanti, più alta verso le orecchie. Più i baffi. */
function beard(head, color) {
  const cap = new THREE.SphereGeometry(0.595, 40, 12, 0, Math.PI * 2, Math.PI * 0.64, Math.PI * 0.36);
  mesh(head, cap, toon(color), { rot: [0.12, 0, 0], scale: [1, 0.95, 0.97], shadow: false });
  for (const s of [-1, 1])
    mesh(head, G.capsule(0.022, 0.1), toon(color), { pos: [s * 0.065, -0.135, 0.545], rot: [0, s * 0.15, Math.PI / 2 - s * 0.2], shadow: false });
}

function football(parent, r, pos) {
  const ball = mesh(parent, G.sphere(r), toon(0xffffff), { pos, outline: 0.012 });
  for (const d of [[0, 0, 1], [0.8, 0.45, 0.4], [-0.8, 0.45, 0.4], [0.5, -0.75, 0.45], [-0.5, -0.75, 0.45], [0, 0.95, 0.3]]) {
    const p = new THREE.Vector3(...d).normalize().multiplyScalar(r * 0.8).add(ball.position);
    mesh(parent, G.sphere(r * 0.3, 12, 8), toon(0x2b2733), { pos: p.toArray(), shadow: false });
  }
}

function microphone(arm) {
  mesh(arm, G.capsule(0.045, 0.24), toon(0x2b2733), { pos: [0, -0.5, 0.14], rot: [Math.PI / 2, 0, 0], outline: 0.01 });
  mesh(arm, G.rbox(0.16, 0.16, 0.1, 0.02), toon(0xffffff), { pos: [0, -0.5, 0.27], outline: 0.01 });
  mesh(arm, G.sphere(0.1), toon(0x55525f), { pos: [0, -0.5, 0.39], outline: 0.012 });
}

const OUTFITS = {
  suit({ torso, head, look }) {
    // riccioli: calotta più tante palline
    hairCap(head, look);
    for (const [x, y, z] of [[-0.42, 0.36, 0.22], [-0.24, 0.48, 0.3], [-0.03, 0.53, 0.32], [0.2, 0.49, 0.3], [0.4, 0.37, 0.22], [-0.3, 0.58, 0.02], [0, 0.64, 0.04], [0.3, 0.58, 0.02], [-0.55, 0.16, 0.02], [0.55, 0.16, 0.02]])
      mesh(head, G.sphere(0.15), toon(look.hair), { pos: [x, y, z], outline: 0.014 });
    // pizzetto
    mesh(head, G.sphere(0.1), toon(0x8a5f3f), { pos: [0, -0.37, 0.405], scale: [1, 0.8, 0.6], shadow: false });
    // camicia bianca, cravatta nera
    mesh(torso, G.sphere(0.26), toon(0xffffff), { pos: [0, 0.6, 0.18], scale: [0.7, 1.2, 0.5] });
    mesh(torso, G.capsule(0.045, 0.3), toon(0x1d1d22), { pos: [0, 0.56, 0.305], scale: [1, 1, 0.6], outline: 0.008 });
  },

  host({ torso, head, arms, look }) {
    hairCap(head, look);
    mesh(head, G.sphere(0.24), toon(look.hair), { pos: [0.1, 0.5, 0.3], rot: [0.3, 0, -0.35], scale: [1.5, 0.6, 1.1], outline: 0.015 });
    beard(head, look.hair);
    for (const s of [-1, 1]) {
      for (const [x, y, w, h] of [[0, 0.115, 0.3, 0.035], [0, -0.115, 0.3, 0.025], [-0.14, 0, 0.025, 0.25], [0.14, 0, 0.025, 0.25]])
        mesh(head, G.rbox(w, h, 0.03, 0.01), flat(0x2b2733), {
          pos: [s * (0.21 + x * Math.cos(0.36)), 0.01 + y, 0.575 - x * Math.sin(0.36)], rot: [0, s * 0.36, 0], shadow: false,
        });
    }
    mesh(head, G.capsule(0.015, 0.06), flat(0x2b2733), { pos: [0, 0.04, 0.62], rot: [0, 0, Math.PI / 2], shadow: false });
    // maglietta bianca sotto la giacca
    mesh(torso, G.sphere(0.24), toon(0xffffff), { pos: [0, 0.62, 0.2], scale: [0.6, 1.2, 0.45] });
  },

  dog({ group, torso, heads, arms, look }) {
    const [lele, anto] = heads;
    const fur = toon(look.skin);
    const pale = toon(0xedc88f);
    const white = toon(0xffffff);
    const red = toon(0xb3303a);
    const claw = toon(0x4a3328);
    const cone = (r, h) => new THREE.ConeGeometry(r, h, 12);

    // Lele: capelli lunghi sulle spalle, barba brizzolata
    const [longHair, spikyHair] = look.heads;
    hairCap(lele, longHair);
    beard(lele, 0x6f645e);
    mesh(lele, G.sphere(0.17), toon(0xc4beb7), { pos: [0, -0.42, 0.37], scale: [1.1, 0.8, 0.8], shadow: false });
    mesh(lele, G.sphere(0.45), toon(longHair.hair), { pos: [0, -0.38, -0.25], scale: [1.25, 1.1, 0.7], outline: 0.02 });
    for (const s of [-1, 1])
      mesh(lele, G.capsule(0.12, 0.55), toon(longHair.hair), { pos: [s * 0.56, -0.3, 0.05], rot: [0, 0, s * 0.12], outline: 0.018 });

    // Anto: cresta di capelli a punta, orecchini
    hairCap(anto, spikyHair);
    for (const [x, y, z] of [[-0.3, 0.5, 0.2], [-0.1, 0.57, 0.26], [0.1, 0.57, 0.26], [0.3, 0.5, 0.2], [-0.2, 0.62, 0], [0, 0.66, 0.05], [0.2, 0.62, 0]])
      mesh(anto, cone(0.13, 0.3), toon(spikyHair.hair), { pos: [x, y, z], rot: [z * 1.2, 0, -x * 1.1], outline: 0.012 });
    for (const s of [-1, 1]) mesh(anto, G.sphere(0.035, 12, 8), flat(0xffffff), { pos: [s * 0.61, -0.14, 0.06], shadow: false });

    // due colli pelosi, camicia, cravatta a righe, spilla sul bavero
    for (const s of [-1, 1]) mesh(torso, G.capsule(0.15, 0.3), fur, { pos: [s * 0.2, 0.92, 0], rot: [0, 0, -s * 0.6], outline: 0.015 });
    mesh(torso, G.cyl(0.35, 0.43, 0.32), toon(look.shirt), { pos: [0, 0.2, 0.05], scale: [1, 1, 0.9], outline: 0.018 }); // falde della giacca
    mesh(torso, G.sphere(0.24), white, { pos: [0, 0.68, 0.2], scale: [0.75, 1.1, 0.45] });
    mesh(torso, G.capsule(0.05, 0.26), red, { pos: [0, 0.6, 0.3], rot: [0.05, 0, 0], scale: [1, 1, 0.6], outline: 0.008 });
    for (const y of [0.5, 0.6, 0.7]) mesh(torso, G.rbox(0.1, 0.03, 0.03, 0.01), toon(0x35508f), { pos: [0, y, 0.325], rot: [0, 0, 0.5], shadow: false });
    mesh(torso, G.sphere(0.035, 12, 8), white, { pos: [0.2, 0.72, 0.24], outline: 0.008 });
    for (const arm of arms) {
      mesh(arm, G.torus(0.1, 0.03), white, { pos: [0, -0.37, 0], rot: [Math.PI / 2, 0, 0] });
      for (const x of [-0.06, 0, 0.06]) mesh(arm, cone(0.022, 0.07), claw, { pos: [x, -0.56, 0.05], rot: [Math.PI, 0, 0] });
    }
    // zampe chiare con le unghie
    for (const s of [-1, 1]) for (const x of [-0.08, 0, 0.08]) {
      mesh(group, G.sphere(0.055, 14, 10), pale, { pos: [s * 0.17 + x, HIP_Y - 0.46, 0.65], outline: 0.008 });
      mesh(group, cone(0.022, 0.07), claw, { pos: [s * 0.17 + x, HIP_Y - 0.47, 0.72], rot: [Math.PI / 2, 0, 0] });
    }

    // coda folta che scavalca il bracciolo: sfere fitte, punta chiara; pallone in mano
    const tail = new THREE.CatmullRomCurve3([[0.3, 0.2, -0.1], [0.68, 0.38, 0.06], [1.0, 0.52, 0.18], [1.08, 0.85, 0.2], [1.0, 1.05, 0.2]].map((p) => new THREE.Vector3(...p)));
    for (let i = 0; i <= 28; i++) {
      const u = i / 28;
      const r = 0.05 + 0.11 * Math.sin(Math.PI * u ** 1.2) * (1 - u * 0.25);
      mesh(torso, G.sphere(r, 16, 12), u > 0.72 ? pale : fur, { pos: tail.getPoint(u).toArray(), outline: 0.014 });
    }
    football(arms[0], 0.2, [-0.02, -0.55, 0.2]);
  },

  villain({ torso, head, arms, look }) {
    const steel = toon(0x9aa0a6);
    const leather = toon(0x6b4630);
    const wood = toon(0x8a5a34);
    const black = flat(0x1f1d22);
    const cape = toon(0x2f7d46).clone();
    cape.side = THREE.DoubleSide;
    // capelli arruffati
    hairCap(head, look);
    for (const [x, y, z] of [[-0.42, 0.38, 0.26], [-0.2, 0.5, 0.34], [0.05, 0.53, 0.35], [0.28, 0.46, 0.32], [0.48, 0.3, 0.2], [-0.34, 0.58, 0], [0, 0.66, 0.02], [0.34, 0.58, 0], [-0.58, 0.16, -0.08], [0.58, 0.16, -0.08]])
      mesh(head, new THREE.ConeGeometry(0.13, 0.3, 12), toon(look.hair), { pos: [x, y, z], rot: [z * 1.6, 0, -x * 1.7], outline: 0.012 });
    // occhialoni neri
    for (const s of [-1, 1]) mesh(head, G.torus(0.14, 0.028), black, { pos: [s * 0.21, 0.01, 0.56], rot: [0, s * 0.36, 0], shadow: false });
    mesh(head, G.capsule(0.02, 0.08), black, { pos: [0, 0.03, 0.59], rot: [0, 0, Math.PI / 2], shadow: false });
    // mantello con il colletto alto: due gusci aperti davanti
    const shell = (top, bottom, h, open) => new THREE.CylinderGeometry(top, bottom, h, 40, 1, true, open, Math.PI * 2 - open * 2);
    mesh(torso, shell(0.4, 0.5, 0.8, 1.25), cape, { pos: [0, 0.45, 0], outline: 0.012 });
    mesh(torso, shell(0.66, 0.36, 0.36, 0.85), cape, { pos: [0, 0.98, -0.02], outline: 0.012 });
    // corazza, spallacci, borchie, cintura
    mesh(torso, G.sphere(0.36), steel, { pos: [0, 0.58, 0.05], scale: [0.98, 0.85, 0.92], outline: 0.014 });
    mesh(torso, G.capsule(0.012, 0.3), toon(0x6d737a), { pos: [0, 0.56, 0.375], shadow: false });
    mesh(torso, G.cyl(0.355, 0.355, 0.09), leather, { pos: [0, 0.25, 0], scale: [1, 1, 0.9], outline: 0.01 });
    mesh(torso, G.rbox(0.14, 0.12, 0.04, 0.02), steel, { pos: [0, 0.25, 0.32], outline: 0.008 });
    for (const s of [-1, 1]) mesh(torso, G.sphere(0.045, 14, 10), toon(0xc9ced3), { pos: [s * 0.23, 0.8, 0.24], outline: 0.008 });
    for (const arm of arms) {
      mesh(arm, G.sphere(0.17), steel, { pos: [0, -0.04, 0], scale: [1, 0.8, 1], outline: 0.012 });
      mesh(arm, G.cyl(0.135, 0.125, 0.16), steel, { pos: [0, -0.33, 0], outline: 0.01 });
      mesh(arm, G.sphere(0.13), leather, { pos: [0, -0.46, 0], outline: 0.012 });
    }
    // pallottoliere in mano
    const abacus = new THREE.Group();
    abacus.position.set(0, -0.52, 0.2);
    abacus.rotation.x = 0.55;
    arms[1].add(abacus);
    for (const y of [-0.19, 0.19]) mesh(abacus, G.rbox(0.56, 0.05, 0.06, 0.015), wood, { pos: [0, y, 0], outline: 0.01 });
    for (const x of [-0.26, 0.26]) mesh(abacus, G.rbox(0.05, 0.42, 0.06, 0.015), wood, { pos: [x, 0, 0], outline: 0.01 });
    [-0.16, -0.05, 0.06, 0.17].forEach((x, i) => {
      mesh(abacus, G.capsule(0.008, 0.34), toon(0x3b2a20), { pos: [x, 0, 0], shadow: false });
      for (let b = 0; b < 4; b++) mesh(abacus, G.sphere(0.042, 14, 10), toon(0xd9983f), { pos: [x, -0.13 + b * 0.065 + (b >= i ? 0.06 : 0), 0], shadow: false });
    });
  },

  polemic({ torso, head, arms, look }) {
    const black = toon(0x2b2733);
    hairCap(head, look);
    mesh(head, G.sphere(0.3), toon(look.hair), { pos: [0, 0.5, 0.18], rot: [0.3, 0, 0], scale: [1.4, 0.5, 1.1], outline: 0.014 });
    // cuffie da telecronista con microfono
    mesh(head, G.torus(0.67, 0.04, Math.PI), black, { pos: [0, 0.03, 0.02] });
    for (const s of [-1, 1])
      mesh(head, G.sphere(0.2), black, { pos: [s * 0.63, -0.02, 0.02], scale: [0.55, 1, 0.9], outline: 0.012 });
    const from = new THREE.Vector3(0.64, -0.12, 0.15);
    const to = new THREE.Vector3(0.24, -0.3, 0.6);
    const boom = mesh(head, G.capsule(0.016, from.distanceTo(to)), black, { pos: from.clone().lerp(to, 0.5).toArray(), shadow: false });
    boom.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.clone().sub(from).normalize());
    mesh(head, G.sphere(0.055), black, { pos: to.toArray(), shadow: false });
    // gilet scuro, colletto bianco, tesserino
    mesh(torso, G.sphere(0.26), black, { pos: [0, 0.52, 0.17], scale: [0.65, 1.3, 0.55] });
    mesh(torso, G.sphere(0.2), toon(0xffffff), { pos: [0, 0.79, 0.21], scale: [0.7, 0.6, 0.5] });
    mesh(torso, G.rbox(0.13, 0.1, 0.03, 0.015), toon(0xffffff), { pos: [0.21, 0.62, 0.26], rot: [0.1, 0.4, 0], outline: 0.008 });
    // il foglietto con le prove
    mesh(arms[1], G.rbox(0.32, 0.42, 0.03, 0.01), toon(0xffffff), { pos: [0, -0.5, 0.16], rot: [-1.1, 0, 0], outline: 0.012 });
  },
};

/** Personaggio animato. update(t, dt, { talking, speaking, yaw, offering }) a ogni frame. */
export function makeCharacter(look) {
  const group = new THREE.Group();
  const hipY = look.standing ? STAND_Y : HIP_Y;
  const torso = new THREE.Group();
  torso.position.y = hipY;
  group.add(torso);

  mesh(torso, G.capsule(0.34, 0.3), toon(look.shirt), { pos: [0, 0.48, 0], scale: [1, 1, 0.85], outline: LINE });

  for (const s of [-1, 1]) {
    if (look.standing) {
      mesh(group, G.capsule(0.15, 0.58), toon(look.pants), { pos: [s * 0.18, 0.54, 0], outline: LINE });
      mesh(group, G.rbox(0.27, 0.15, 0.4, 0.07), toon(look.shoes), { pos: [s * 0.18, 0.09, 0.07], outline: 0.015 });
      continue;
    }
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

  // di solito una testa sola; con look.heads ce ne stanno due, più piccole e affiancate
  const heads = (look.heads ?? [look]).map((own, i, { length }) => {
    const head = new THREE.Group();
    head.position.y = HEAD_Y;
    if (length > 1) {
      head.position.x = i ? 0.44 : -0.44;
      head.scale.setScalar(0.76);
    }
    torso.add(head);
    return { head, lean: -head.position.x * 0.2, ...face(head, { ...look, ...own }) };
  });
  if (look.mic) microphone(arms[0]);
  OUTFITS[look.outfit]?.({ group, torso, head: heads[0].head, heads: heads.map((h) => h.head), arms, look });
  // ogni parte rigida diventa poche mesh (una per materiale): meno draw call, stesso aspetto
  [group, torso, ...heads.map((h) => h.head), ...arms].forEach((part) => mergeStatic(part));

  const phase = Math.random() * 10;
  let blinkAt = 1 + Math.random() * 3;
  let gesture = 0; // 0..1, sale quando il personaggio ha la parola
  let offer = 0; // 0..1, quanto porge il microfono all'altro

  function update(t, dt, { talking, speaking, yaw, offering = false }) {
    const tt = t + phase;
    const k = 1 - Math.exp(-dt * 8);
    offer += ((offering ? 1 : 0) - offer) * (1 - Math.exp(-dt * 4));
    gesture += ((talking ? 1 : 0) - gesture) * (1 - Math.exp(-dt * 4));

    // respiro + saltello di chi parla
    torso.position.y = hipY + Math.sin(tt * 2.2) * 0.012 + gesture * Math.abs(Math.sin(tt * 5.5)) * 0.05;
    torso.rotation.y += (yaw * 0.35 - torso.rotation.y) * k;

    // braccia: in grembo a riposo, gesticolano quando parlano
    const swing = (p) => (Math.sin(tt * 4.2 + p) * 0.5 + 0.5) * gesture;
    arms[0].rotation.x = -0.55 - swing(0) * 1.0;
    arms[1].rotation.x = -0.55 - swing(2.2) * 0.8;
    arms[0].rotation.z = -0.12 - swing(1) * 0.35;
    arms[1].rotation.z = 0.12 + swing(3) * 0.35;
    if (look.standing) {
      // in piedi: le braccia pendono lungo i fianchi e gesticolano; il microfono sale alla bocca, o va verso l'altro
      arms[0].rotation.x = look.mic ? -0.7 - Math.max(gesture, offer) * 0.7 : -0.1 - gesture * 0.4 - swing(0) * 0.6;
      if (look.mic) arms[0].rotation.z = 0.1 * gesture - 0.75 * offer;
      arms[1].rotation.x = -0.1 - gesture * 0.5 - swing(2.2) * 0.7;
    }

    const closed = t > blinkAt && t < blinkAt + 0.12;
    const turn = Math.floor(tt / 1.6) % heads.length; // con due teste si rubano la parola a vicenda
    heads.forEach(({ head, lean, eyes, mouth }, i) => {
      head.rotation.y += (yaw * 0.65 - head.rotation.y) * k;
      head.rotation.x = gesture * Math.sin(tt * 5.5 + i) * 0.07;
      head.rotation.z = lean + Math.sin(tt * 1.1 + i) * 0.03 + gesture * Math.sin(tt * 3 + i) * 0.05;
      // bocca solo mentre il testo si scrive
      const open = speaking && i === turn ? 1 + Math.abs(Math.sin(tt * 15)) * 2.6 : 1;
      mouth.scale.y += (0.025 * open - mouth.scale.y) * k;
      eyes.forEach((e) => (e.scale.y = closed ? 0.12 : 1));
    });
    if (t > blinkAt + 0.12) blinkAt = t + 2 + Math.random() * 3.5;
  }

  return { group, update };
}
