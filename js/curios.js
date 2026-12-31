import * as THREE from 'three';
import { std, soft, flat, vinyl, mesh, G, canvasTexture, mergeStatic } from './toon.js';
import { limb } from './sculpt.js';
import { ballTexture, heading } from './studio.js';
import { glowMap } from './luminarie.js';
import { plate, sign } from './tower.js';
import { toilet } from './yard.js';
import { HIDDEN } from './archive.js';

// Le curiosità del cantiere: tutto quello che si può guardare, bussare o azionare in giro per i piani.
// Ognuna è { group, block, update(t, close, since) }: close = 0 lontano … 1 vicinissimo, since = secondi da quando la si è usata, block = ingombro [w, d].
// front = [distanza, altezza dello sguardo], se va guardata di fronte. swap(on), se c'è, cambia aspetto quando è successo il segno "after" dei contenuti.
const STEEL = std(0x8b929a, 0.4, 0.5);
const GOLD = std(0xd9ab45, 0.3, 0.7);
const WOOD = std(0x8a5a34, 0.8);
const INK = std(0x26232b, 0.7);
const TAU = Math.PI * 2;

/** Lampadina che si può accendere: ritorna set(quanto). */
function lamp(parent, color, r, pos) {
  const m = new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.1, roughness: 0.3 });
  mesh(parent, G.sphere(r, 20, 14), m, { pos, shadow: false });
  return (k) => { m.emissiveIntensity = 0.1 + k * 1.6; };
}

/** Foglio disegnato, trasparente dove non c'è niente. */
const drawing = (w, h, draw) => new THREE.MeshBasicMaterial({ map: canvasTexture(w, h, draw), transparent: true, toneMapped: false, depthWrite: false });

const KINDS = {
  ...HIDDEN,
  /** Idolo di pietra con il punteggio inciso in fronte. */
  idolo({ text, alt }) {
    const group = new THREE.Group();
    const body = new THREE.Group();
    group.add(body);
    const stone = std(0x6f8a86, 0.95);
    const dark = std(0x4c6463, 0.95);
    mesh(group, G.rbox(4.4, 0.7, 2.6, 0.12), dark, { pos: [0, 0.35, 0] });
    mesh(body, G.rbox(3.2, 4, 2, 0.5), stone, { pos: [0, 2.7, 0] });
    mesh(body, G.rbox(3.6, 1.35, 2.2, 0.25), stone, { pos: [0, 4.55, 0.05] });
    mesh(body, limb([[0, 3.7, 1], [0, 3, 1.35], [0, 2.4, 1.2]], [0.24, 0.32, 0.4]), stone);
    for (const s of [-1, 1]) {
      mesh(body, G.rbox(0.45, 2.6, 1, 0.2), dark, { pos: [s * 1.78, 2.9, 0] });
      mesh(body, G.torus(0.34, 0.1), GOLD, { pos: [s * 1.95, 1.7, 0.2] });
      mesh(body, G.sphere(0.42), INK, { pos: [s * 0.78, 3.35, 0.92], scale: [1.1, 0.7, 0.4] });
      mesh(body, limb([[s * 0.2, 3.75, 1.06], [s * 0.8, 3.95, 1.1], [s * 1.4, 3.7, 0.95]], [0.15, 0.17, 0.12]), dark);
    }
    mesh(body, G.rbox(1.7, 0.5, 0.3, 0.12), INK, { pos: [0, 1.75, 0.95] });
    for (let i = 0; i < 6; i++) mesh(body, G.rbox(0.2, 0.2, 0.2, 0.04), GOLD, { pos: [-0.62 + i * 0.25, i % 2 ? 1.62 : 1.88, 1.05] });
    for (const x of [-1.5, 0, 1.5]) { // tre palle di pietra: i gol subiti, sempre quelli
      mesh(group, G.cyl(0.42, 0.52, 0.5, 20), dark, { pos: [x, 0.25, 1.95] });
      mesh(group, G.sphere(0.42, 28, 18), new THREE.MeshStandardMaterial({ map: ballTexture(), color: 0xa9bdb8, roughness: 0.9 }), { pos: [x, 0.86, 1.95] });
    }
    mergeStatic(body);
    mergeStatic(group);
    const eyes = [-1, 1].map((s) => lamp(body, 0xff5a3a, 0.24, [s * 0.78, 3.35, 1.02]));
    const scores = [[text, '#ff7a4a'], [alt, '#7dffb0']].map(([label, color]) => plate(body, canvasTexture(512, 200, (g, w, h) => {
      g.fillStyle = '#22302f';
      g.fillRect(0, 0, w, h);
      g.fillStyle = g.shadowColor = color;
      g.shadowBlur = 22;
      g.font = heading(170);
      g.textAlign = 'center';
      g.fillText(label, w / 2, 160);
    }), 2.6, 1, [0, 4.55, 1.17]));
    let calm = false;
    return { group, front: [12, 1.9], block: [4.6, 3.6], swap(on) { calm = on; scores.forEach((p, i) => { p.visible = i === +on; }); }, update(t, close, since) {
      eyes.forEach((set) => set(calm ? 0.15 : 0.45 + close * 0.6 + 0.25 * Math.sin(t * 2)));
      body.rotation.z = since < 1.6 ? Math.sin(t * 34) * 0.012 * (1.6 - since) : 0;
      body.position.y = calm ? Math.abs(Math.sin(t * 3)) * 0.06 : 0; // sollevato, saltella
    } };
  },

  /** Bacchetta magica sotto vetro, con il martelletto. */
  bacchetta({ text }) {
    const group = new THREE.Group();
    const red = std(0xc8202f, 0.5);
    mesh(group, G.cyl(0.1, 0.1, 1.2, 14), STEEL, { pos: [0, 0.6, 0] });
    mesh(group, G.cyl(0.4, 0.46, 0.1, 24), STEEL, { pos: [0, 0.05, 0] });
    for (const [x, y, w, h] of [[0, 1.17, 1.3, 0.1], [0, 2.23, 1.3, 0.1], [-0.6, 1.7, 0.1, 1.1], [0.6, 1.7, 0.1, 1.1]]) mesh(group, G.rbox(w, h, 0.36, 0.03), red, { pos: [x, y, 0] });
    mesh(group, G.rbox(1.2, 1, 0.05, 0.02), std(0xfff3da, 0.9), { pos: [0, 1.7, -0.14] });
    plate(group, sign(512, 90, text, { bg: '#c8202f', frame: false }), 1.3, 0.23, [0, 2.42, 0.1]);
    mesh(group, limb([[0.85, 1.2, 0.05], [0.9, 1.6, 0.05]], [0.035, 0.035]), WOOD);
    mesh(group, G.rbox(0.28, 0.12, 0.12, 0.03), STEEL, { pos: [0.9, 1.64, 0.05] });
    mergeStatic(group);
    const wand = new THREE.Group();
    wand.position.set(0, 1.68, 0.02);
    group.add(wand);
    mesh(wand, limb([[-0.36, -0.28, 0], [0.24, 0.2, 0]], [0.035, 0.022]), INK);
    const star = new THREE.Shape();
    for (let i = 0; i < 10; i++) star[i ? 'lineTo' : 'moveTo'](Math.sin((i / 10) * TAU) * (i % 2 ? 0.09 : 0.2), Math.cos((i / 10) * TAU) * (i % 2 ? 0.09 : 0.2));
    mesh(wand, new THREE.ExtrudeGeometry(star, { depth: 0.05, bevelEnabled: false }), flat(0xffe37a), { pos: [0.3, 0.26, -0.02], shadow: false });
    mesh(group, new THREE.PlaneGeometry(1.1, 0.96), new THREE.MeshStandardMaterial({ color: 0xcfeaff, transparent: true, opacity: 0.2, roughness: 0.05 }), { pos: [0, 1.7, 0.17], shadow: false });
    return { group, block: [1.2, 0.8], update(t, close) { wand.rotation.z = Math.sin(t * 2) * 0.06 + close * Math.sin(t * 18) * 0.05; } };
  },

  /** Quadro elettrico rattoppato, il secchio della corrente sfusa e la bobina a cui hanno rubato il rame. */
  quadro({ text }) {
    const group = new THREE.Group();
    const copper = std(0xc8703a, 0.3, 0.7);
    for (const x of [-0.75, 0.75]) mesh(group, G.rbox(0.12, 2.7, 0.12, 0.02), WOOD, { pos: [x, 1.35, -0.1] });
    mesh(group, G.rbox(1.9, 1.6, 0.08, 0.02), WOOD, { pos: [0, 1.75, -0.02] });
    mesh(group, G.rbox(1, 1.15, 0.26, 0.05), std(0xb9c0c6, 0.5, 0.3), { pos: [-0.3, 1.75, 0.13] });
    for (let i = 0; i < 6; i++) mesh(group, G.rbox(0.2, 0.26, 0.08, 0.02), i === 4 ? std(0xc8202f, 0.5) : INK, { pos: [-0.58 + (i % 3) * 0.28, i > 2 ? 1.5 : 1.95, 0.28] });
    plate(group, sign(128, 128, 'ϟ', { bg: '#ffc62e', fg: '#26232b', size: 100 }), 0.42, 0.42, [0.55, 2.1, 0.04]);
    [0xc8202f, 0x2f6fb8, 0x3fae6a, 0xffc62e].forEach((c, i) => mesh(group, limb([[-0.6 + i * 0.2, 1.2, 0.16], [-0.5 + i * 0.3, 0.6 - (i % 2) * 0.25, 0.4], [0.3 + i * 0.1, 0.5 + i * 0.06, 0.62]], [0.035, 0.035, 0.03], { sides: 8 }), std(c, 0.6)));
    mesh(group, new THREE.CylinderGeometry(0.36, 0.28, 0.56, 24, 1, true), new THREE.MeshStandardMaterial({ color: 0x3a3a44, roughness: 0.7, side: THREE.DoubleSide }), { pos: [0.5, 0.28, 0.72] });
    plate(group, sign(420, 150, text, { bg: '#fff3da', fg: '#26232b', size: 62 }), 0.86, 0.31, [0.5, 0.3, 1.08], [-0.12, 0, 0]);
    for (const x of [-1, 1]) mesh(group, G.cyl(0.55, 0.55, 0.08, 28), WOOD, { pos: [-1.55 + x * 0.3, 0.55, 0.5], rot: [0, 0, Math.PI / 2] });
    mesh(group, G.cyl(0.2, 0.2, 0.6, 20), WOOD, { pos: [-1.55, 0.55, 0.5], rot: [0, 0, Math.PI / 2] });
    for (const x of [-1.62, -1.54]) mesh(group, G.torus(0.22, 0.035), copper, { pos: [x, 0.55, 0.5], rot: [0, Math.PI / 2, 0] });
    mesh(group, limb([[-1.5, 0.34, 0.6], [-1.2, 0.04, 0.95], [-0.8, 0.05, 1.05]], [0.035, 0.035, 0.03], { sides: 8 }), copper);
    mergeStatic(group);
    const bulb = lamp(group, 0xffd890, 0.16, [0.5, 2.72, 0.2]);
    const charge = new THREE.MeshBasicMaterial({ color: 0x8ff0ff, toneMapped: false });
    mesh(group, new THREE.CircleGeometry(0.34, 24), charge, { pos: [0.5, 0.5, 0.72], rot: [-Math.PI / 2, 0, 0], shadow: false });
    const sparks = Array.from({ length: 5 }, () => mesh(group, new THREE.OctahedronGeometry(0.07, 0), charge, { shadow: false }));
    return { group, front: [8.5, 0.7], block: [3.6, 1.6], update(t, close) {
      bulb(Math.sin(t * 1.7) > 0.95 ? 0.1 : 1);
      sparks.forEach((s, i) => { const k = (t * (0.7 + close) + i / 5) % 1; s.position.set(0.5 + Math.sin(i * 2.4 + Math.floor(t + i)) * 0.24, 0.5 + k * 0.7, 0.72 + Math.cos(i * 1.7) * 0.2); s.scale.setScalar(Math.sin(k * Math.PI)); s.rotation.y = t * 6; });
    } };
  },

  /** Carrello da miniera pieno dei gol subiti, sulle rotaie. */
  carrello({ text }) {
    const group = new THREE.Group();
    const cart = new THREE.Group();
    group.add(cart);
    for (const z of [-0.5, 0.5]) mesh(group, G.rbox(6, 0.09, 0.1, 0.02), STEEL, { pos: [0, 0.1, z] });
    for (let i = 0; i < 8; i++) mesh(group, G.rbox(0.28, 0.08, 1.5, 0.02), WOOD, { pos: [-2.7 + i * 0.77, 0.04, 0] });
    const iron = std(0x7a4a3a, 0.8, 0.2);
    mesh(cart, new THREE.CylinderGeometry(1.12, 0.78, 1, 4, 1).rotateY(Math.PI / 4).scale(1.25, 1, 0.9), iron, { pos: [0, 0.95, 0] });
    for (const x of [-0.6, 0.6]) for (const z of [-0.5, 0.5]) mesh(cart, G.cyl(0.24, 0.24, 0.12, 20), INK, { pos: [x, 0.32, z], rot: [Math.PI / 2, 0, 0] });
    const ball = new THREE.MeshStandardMaterial({ map: ballTexture(), roughness: 0.5 });
    for (let i = 0; i < 11; i++) mesh(cart, G.sphere(0.27, 20, 14), ball, { pos: [-0.66 + (i % 4) * 0.42 + (i > 7 ? 0.24 : 0), 1.48 + (i > 7 ? 0.32 : 0), i > 7 ? 0 : i > 3 ? -0.24 : 0.24], rot: [i, i * 2, 0] });
    plate(cart, sign(420, 110, text, { bg: '#ffc62e', fg: '#26232b' }), 1.1, 0.29, [0, 1, 0.65], [0.21, 0, 0]);
    mergeStatic(cart);
    mergeStatic(group);
    return { group, block: [3, 1.5], update(t, close, since) { cart.position.x = Math.sin(t * 0.5) * 0.7 + (since < 2 ? Math.sin(since * 9) * 0.3 * (2 - since) : 0); } };
  },

  /** Pacco regalo grande come una persona, che si muove da solo. */
  pacco({ text }) {
    const group = new THREE.Group();
    const box = new THREE.Group();
    group.add(box);
    mesh(box, G.rbox(1.7, 2, 1.5, 0.08), std(0x7a5ae0, 0.7), { pos: [0, 1, 0] });
    mesh(box, G.rbox(1.82, 0.3, 1.62, 0.06), std(0x8f70f0, 0.7), { pos: [0, 2.05, 0] });
    mesh(box, G.rbox(0.28, 2.24, 1.66, 0.03), std(0xffc93a, 0.5), { pos: [0, 1.12, 0] });
    for (const s of [-1, 1]) mesh(box, limb([[0, 2.2, 0], [s * 0.45, 2.75, 0], [s * 0.62, 2.35, 0], [0, 2.22, 0]], [0.08, 0.13, 0.12, 0.07], { flat: 1.6 }), std(0xffc93a, 0.5));
    plate(box, sign(512, 190, text, { bg: '#fff3da', fg: '#5b3aa0', size: 66 }), 1.3, 0.48, [0, 1.35, 0.85]);
    for (const s of [-1, 1]) mesh(box, G.sphere(0.07, 14, 10), INK, { pos: [s * 0.4, 0.62, 0.75] }); // i buchi per respirare
    mergeStatic(box);
    return { group, block: [1.8, 1.6], update(t, close, since) {
      const shake = Math.max(close * (t % 2.2 < 0.8 ? 1 : 0), since < 1.5 ? 1.6 : 0);
      box.rotation.z = Math.sin(t * 27) * 0.035 * shake;
      box.position.y = Math.abs(Math.sin(t * 13)) * 0.09 * shake;
    } };
  },

  /** Pigiama steso ad asciugare, con il ricamo. */
  pigiama({ text }) {
    const group = new THREE.Group();
    for (const s of [-1, 1]) mesh(group, limb([[s * 1.7, 0, 0], [s * 1.7, 2.7, 0]], [0.07, 0.05]), WOOD);
    mesh(group, limb([[-1.7, 2.6, 0], [0, 2.42, 0], [1.7, 2.6, 0]], [0.018, 0.018, 0.018], { sides: 6 }), flat(0xffffff));
    mergeStatic(group);
    const cloth = vinyl({ roughness: 0.9, map: canvasTexture(128, 128, (g, w, h) => {
      g.fillStyle = '#8fc4ff';
      g.fillRect(0, 0, w, h);
      g.fillStyle = '#ffffff';
      for (let x = 0; x < w; x += 32) g.fillRect(x, 0, 9, h);
    }) });
    const top = new THREE.Group();
    top.position.set(-0.6, 2.46, 0);
    mesh(top, G.rbox(0.95, 1.1, 0.16, 0.07), cloth, { pos: [0, -0.6, 0] });
    for (const s of [-1, 1]) mesh(top, limb([[s * 0.42, -0.18, 0], [s * 0.72, -0.5, 0], [s * 0.78, -0.9, 0]], [0.15, 0.14, 0.13]), cloth);
    plate(top, sign(420, 200, text, { bg: '#fff3f6', fg: '#d8396a', size: 84 }), 0.74, 0.35, [0, -0.48, 0.09]);
    const legs = new THREE.Group();
    legs.position.set(0.75, 2.44, 0);
    for (const s of [-1, 1]) mesh(legs, limb([[s * 0.13, -0.05, 0], [s * 0.2, -0.7, 0], [s * 0.22, -1.3, 0]], [0.2, 0.19, 0.17]), cloth);
    for (const g of [top, legs]) { mergeStatic(g); group.add(g); }
    return { group, block: [3.6, 0.4], update(t, close) { top.rotation.x = Math.sin(t * 1.6) * 0.1; legs.rotation.x = Math.sin(t * 1.6 + 0.8) * 0.12; top.rotation.z = close * Math.sin(t * 6) * 0.05; } };
  },

  /** Flacone gigante di pastiglie per dormire. */
  flacone({ text }) {
    const group = new THREE.Group();
    mesh(group, G.cyl(0.85, 0.85, 1.9, 40), new THREE.MeshStandardMaterial({ color: 0x7a5af0, transparent: true, opacity: 0.55, roughness: 0.1 }), { pos: [0, 1, 0] });
    mesh(group, G.cyl(0.62, 0.7, 0.45, 36), std(0xffffff, 0.5), { pos: [0, 2.2, 0] });
    mesh(group, new THREE.CylinderGeometry(0.87, 0.87, 0.95, 40, 1, true, -0.95, 1.9), new THREE.MeshBasicMaterial({ map: sign(700, 390, text, { bg: '#fff3da', fg: '#5b3aa0', size: 104 }) }), { pos: [0, 1.05, 0], shadow: false });
    const pills = Array.from({ length: 9 }, (_, i) => mesh(group, G.sphere(0.13, 16, 12), soft([0xffd36a, 0xff9ac8, 0x9ad8ff][i % 3]), { shadow: false }));
    return { group, block: [1.9, 1.9], update(t, close, since) {
      pills.forEach((p, i) => { // evaporano dal tappo e girano, come pecore
        const a = t * 0.7 + (i / 9) * TAU;
        p.position.set(Math.cos(a) * (1.15 + 0.2 * Math.sin(i)), 2.5 + Math.sin(t * 1.3 + i * 2) * 0.25 + (since < 2 ? Math.sin((since / 2) * Math.PI) * 1.2 : 0), Math.sin(a) * 0.9);
      });
    } };
  },

  /** Timbro gigante che cala da solo sul progetto. */
  timbro({ text }) {
    const group = new THREE.Group();
    const stamp = new THREE.Group();
    group.add(stamp);
    mesh(stamp, G.rbox(3, 0.5, 1.5, 0.1), std(0xc8202f, 0.6), { pos: [0, 0.35, 0] });
    mesh(stamp, G.rbox(3.1, 0.18, 1.6, 0.04), INK, { pos: [0, 0.09, 0] });
    mesh(stamp, limb([[0, 0.6, 0], [0, 1.1, 0], [0, 1.6, 0], [0, 2.1, 0]], [0.42, 0.2, 0.24, 0.42]), std(0xb98246, 0.6));
    mergeStatic(stamp);
    const ink = drawing(768, 384, (g, w, h) => {
      g.translate(w / 2, h / 2);
      g.rotate(-0.06);
      g.strokeStyle = g.fillStyle = '#ff5a5a';
      g.lineWidth = 16;
      g.strokeRect(-w * 0.45, -h * 0.34, w * 0.9, h * 0.68);
      g.font = heading(118);
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(text, 0, 8, w * 0.84);
    });
    const mark = mesh(group, new THREE.PlaneGeometry(3, 1.5), ink, { pos: [0, 0.03, 1.75], rot: [-Math.PI / 2, 0, 0], shadow: false });
    return { group, front: [10, 0.9], block: [3.1, 1.6], update(t, close, since) {
      const k = since < 1.4 ? since / 1.4 : (t * 0.22) % 1;
      const down = k < 0.7 ? 0 : k < 0.76 ? (k - 0.7) / 0.06 : k < 0.86 ? 1 : 1 - (k - 0.86) / 0.14;
      stamp.position.set(0, 1.25 - down * 1.2, down * 1.75);
      stamp.rotation.x = (1 - down) * 0.12;
      mark.material.opacity = k > 0.75 ? 1 : 0.92 - k * 0.5;
    } };
  },

  /** Sagoma tratteggiata di qualcuno che deve ancora arrivare. */
  sagoma({ text }) {
    const group = new THREE.Group();
    const m = drawing(512, 640, (g, w) => {
      g.strokeStyle = '#ffffff';
      g.fillStyle = 'rgba(255,255,255,.1)';
      g.lineWidth = 9;
      g.setLineDash([24, 16]);
      const shape = new Path2D('M256 52 a112 104 0 0 1 60 196 q74 14 84 92 l10 96 h-52 l-6 -40 v176 h-84 v-96 h-24 v96 h-84 v-176 l-6 40 h-52 l10 -96 q10 -78 84 -92 a112 104 0 0 1 60 -196z');
      g.fill(shape);
      g.stroke(shape);
      g.fillStyle = '#ffffff';
      g.font = heading(150);
      g.textAlign = 'center';
      g.fillText('?', w / 2, 206);
      g.font = heading(56);
      g.fillText(text, w / 2, 372, 250);
    });
    m.side = THREE.DoubleSide;
    mesh(group, new THREE.PlaneGeometry(2.3, 2.9), m, { pos: [0, 1.46, 0], shadow: false });
    return { group, block: [1.6, 0.5], update(t, close) { group.rotation.y = Math.sin(t * 0.8) * 0.18 * (1 - close); m.opacity = 0.75 + 0.25 * Math.sin(t * 2.4); } };
  },

  /** Macchina per votare: fessura, leva e tre spie che alla fine danno sempre lo stesso esito. */
  urna({ text }) {
    const group = new THREE.Group();
    mesh(group, G.rbox(2.1, 2.5, 1.2, 0.14), std(0x2f4a8c, 0.6), { pos: [0, 1.25, 0] });
    mesh(group, G.rbox(2.3, 0.2, 1.4, 0.06), GOLD, { pos: [0, 0.1, 0] });
    mesh(group, G.rbox(2.3, 0.2, 1.4, 0.06), GOLD, { pos: [0, 2.5, 0] });
    mesh(group, G.rbox(1, 0.08, 0.2, 0.02), INK, { pos: [0, 0.95, 0.58] });
    mesh(group, G.rbox(1.3, 0.34, 0.12, 0.04), GOLD, { pos: [0, 0.95, 0.56] });
    mesh(group, G.rbox(0.5, 0.4, 0.02, 0.01), std(0xffffff, 0.9), { pos: [0, 1.14, 0.66], rot: [-0.3, 0, 0.1] });
    plate(group, sign(700, 200, text, { bg: '#fff3da', fg: '#2f4a8c', size: 88 }), 1.9, 0.54, [0, 2.95, 0.2]);
    mesh(group, G.rbox(2, 0.64, 0.1, 0.04), GOLD, { pos: [0, 2.95, 0.14] });
    mergeStatic(group);
    const lights = [0x4fd07a, 0xffc93a, 0xff5a4a].map((c, i) => lamp(group, c, 0.17, [-0.55 + i * 0.55, 1.85, 0.62]));
    const lever = new THREE.Group();
    lever.position.set(1.12, 1.5, 0);
    group.add(lever);
    mesh(lever, limb([[0, 0, 0], [0.1, 0.8, 0]], [0.05, 0.045]), STEEL);
    mesh(lever, G.sphere(0.15, 20, 14), std(0xc8202f, 0.3), { pos: [0.1, 0.9, 0] });
    return { group, front: [9, 1.1], block: [2.4, 1.5], update(t, close, since) {
      lever.rotation.x = since < 0.9 ? Math.sin((since / 0.9) * Math.PI) * 1.3 : 0;
      const spin = since < 2.4;
      lights.forEach((set, i) => set(spin ? +(Math.floor(t * 12) % 3 === i) : i === 0 ? 1 : 0));
    } };
  },

  /** Trittico di specchi: tre riflessi, e nessuno uguale. text = i tre nomi. */
  specchio({ names }) {
    const group = new THREE.Group();
    const faces = [
      (g) => { // il presidente
        g.fillStyle = '#f4c9a4'; g.beginPath(); g.ellipse(128, 190, 70, 76, 0, 0, 7); g.fill();
        g.fillStyle = '#6b472f'; g.beginPath(); g.moveTo(54, 180); g.quadraticCurveTo(48, 92, 128, 92); g.quadraticCurveTo(208, 92, 202, 180); g.quadraticCurveTo(178, 134, 128, 140); g.quadraticCurveTo(80, 134, 54, 180); g.fill();
        g.fillStyle = '#2a2a2c'; g.fillRect(44, 276, 168, 120); g.fillStyle = '#74302c'; g.beginPath(); g.moveTo(100, 276); g.lineTo(156, 276); g.lineTo(128, 330); g.fill();
      },
      (g) => { // il puma
        g.fillStyle = '#17171d'; for (const s of [-1, 1]) { g.beginPath(); g.ellipse(128 + s * 58, 122, 28, 34, s * 0.5, 0, 7); g.fill(); }
        g.beginPath(); g.ellipse(128, 194, 84, 78, 0, 0, 7); g.fill(); g.fillRect(64, 260, 128, 140);
        g.fillStyle = '#3a3a46'; g.beginPath(); g.ellipse(128, 226, 40, 28, 0, 0, 7); g.fill(); g.fillStyle = '#ff9ab0'; g.beginPath(); g.ellipse(128, 210, 12, 8, 0, 0, 7); g.fill();
      },
      (g) => { // il mister
        g.fillStyle = '#8d5a34'; for (let i = 0; i < 15; i++) { g.beginPath(); g.arc(128 + Math.cos(i * 0.42 + 3.3) * 74, 168 + Math.sin(i * 0.42 + 3.3) * 62, 26, 0, 7); g.fill(); }
        g.fillStyle = '#eebd96'; g.beginPath(); g.ellipse(128, 200, 66, 72, 0, 0, 7); g.fill();
        g.fillStyle = '#1c1c22'; g.fillRect(44, 280, 168, 120); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(104, 280); g.lineTo(152, 280); g.lineTo(128, 330); g.fill();
      },
    ];
    const glass = names.map((name, i) => {
      const wing = new THREE.Group();
      const a = (i - 1) * -0.5;
      wing.position.set((i - 1) * 1.62, 0, Math.abs(i - 1) * 0.42);
      wing.rotation.y = a;
      group.add(wing);
      mesh(wing, G.rbox(1.6, 3.1, 0.16, 0.06), GOLD, { pos: [0, 1.75, 0] });
      if (i === 1) mesh(wing, G.sphere(0.24, 24, 16), GOLD, { pos: [0, 3.4, 0] });
      const map = canvasTexture(256, 480, (g, w, h) => {
        const sky = g.createLinearGradient(0, 0, w, h);
        [[0, '#a9d4ec'], [0.5, '#dff2fb'], [1, '#86b4d6']].forEach((s) => sky.addColorStop(...s));
        g.fillStyle = sky;
        g.fillRect(0, 0, w, h);
        faces[i](g);
        for (const s of [-1, 1]) { g.fillStyle = i === 1 ? '#ffc62e' : '#26232b'; g.beginPath(); g.ellipse(128 + s * 28, 190, i === 1 ? 14 : 9, 13, 0, 0, 7); g.fill(); if (i === 1) { g.fillStyle = '#000'; g.fillRect(126 + s * 28, 180, 5, 20); } }
        g.fillStyle = '#0f1b3d';
        g.fillRect(0, h - 78, w, 78);
        g.fillStyle = '#fff';
        g.font = heading(46);
        g.textAlign = 'center';
        g.fillText(name, w / 2, h - 24, w - 20);
      });
      mergeStatic(wing);
      return mesh(wing, new THREE.PlaneGeometry(1.36, 2.76), new THREE.MeshBasicMaterial({ map, toneMapped: false }), { pos: [0, 1.75, 0.09], shadow: false });
    });
    return { group, front: [10, 1.2], block: [4.6, 1.1], update(t, close, since) {
      const who = Math.floor(t / (since < 4 ? 0.18 : 1.6)) % 3; // si danno il cambio
      glass.forEach((p, i) => p.material.color.setScalar(i === who ? 1.05 : 0.5));
    } };
  },

  /** Macchina del ricalcolo: ingranaggi, stantuffi, e lo scontrino che non finisce mai. */
  calcolatrice({ text }) {
    const group = new THREE.Group();
    const green = std(0x2f6b56, 0.6);
    mesh(group, G.rbox(3, 2.4, 1.3, 0.16), green, { pos: [0, 1.35, 0] });
    for (const s of [-1, 1]) mesh(group, G.rbox(0.36, 0.3, 1.2, 0.05), INK, { pos: [s * 1.1, 0.12, 0] });
    mesh(group, G.rbox(1.9, 0.7, 0.1, 0.04), INK, { pos: [-0.35, 2.05, 0.64] });
    for (let i = 0; i < 12; i++) mesh(group, G.cyl(0.11, 0.12, 0.1, 18), std([0xfff3da, 0xffc93a, 0xe8574a][i % 5 === 4 ? 2 : i % 4 === 3 ? 1 : 0], 0.5), { pos: [-1.1 + (i % 4) * 0.42, 1.42 - Math.floor(i / 4) * 0.34, 0.68], rot: [Math.PI / 2, 0, 0] });
    mesh(group, G.cyl(0.18, 0.24, 0.9, 20), GOLD, { pos: [-1, 2.95, 0] });
    mergeStatic(group);
    const show = [text, '...'].map((s) => plate(group, sign(420, 150, s, { bg: '#0d1a14', fg: '#7dffa8', size: 110, frame: false }), 1.7, 0.56, [-0.35, 2.05, 0.7]));
    const gears = [[1.05, 2.35, 0.5, 10], [1.3, 1.6, 0.36, 8], [0.72, 1.62, 0.28, 7]].map(([x, y, r, n]) => {
      const g = new THREE.Group();
      g.position.set(x, y, 0.72);
      group.add(g);
      mesh(g, G.cyl(r * 0.82, r * 0.82, 0.14, 28), GOLD, { rot: [Math.PI / 2, 0, 0] });
      for (let i = 0; i < n; i++) mesh(g, G.rbox(r * 0.26, r * 0.34, 0.14, 0.02), GOLD, { pos: [Math.cos((i / n) * TAU) * r * 0.9, Math.sin((i / n) * TAU) * r * 0.9, 0], rot: [0, 0, (i / n) * TAU - Math.PI / 2] });
      mesh(g, G.cyl(r * 0.2, r * 0.2, 0.2, 14), INK, { rot: [Math.PI / 2, 0, 0] });
      mergeStatic(g);
      return [g, 0.5 / r];
    });
    const tape = canvasTexture(128, 512, (g, w, h) => {
      g.fillStyle = '#fffdf5';
      g.fillRect(0, 0, w, h);
      g.fillStyle = '#5b6470';
      for (let y = 10; y < h; y += 26) g.fillRect(14, y, 40 + ((y * 7) % 60), 9);
    }, { repeat: [1, 1] });
    mesh(group, new THREE.PlaneGeometry(0.5, 1.9), new THREE.MeshStandardMaterial({ map: tape, side: THREE.DoubleSide, roughness: 1 }), { pos: [-1.05, 0.75, 1.05], rot: [-0.36, 0, 0] });
    return { group, block: [3.1, 1.8], update(t, close, since) {
      const busy = since < 3;
      gears.forEach(([g, w], i) => { g.rotation.z = (i % 2 ? -1 : 1) * w * t * (busy ? 7 : 1); });
      tape.offset.y = t * (busy ? 1.2 : 0.06);
      show[0].visible = !busy || t % 0.3 < 0.15;
      show[1].visible = !show[0].visible;
      group.position.y = busy ? Math.abs(Math.sin(t * 22)) * 0.04 : 0;
    } };
  },

  /** Altarino con una maglia incorniciata e le candele. */
  altare({ text, name }) {
    const group = new THREE.Group();
    mesh(group, G.rbox(1.9, 0.9, 0.9, 0.06), std(0x7a2b34, 0.8), { pos: [0, 0.45, 0] });
    mesh(group, G.rbox(2, 0.1, 1, 0.03), GOLD, { pos: [0, 0.95, 0] });
    mesh(group, G.rbox(1.7, 1.9, 0.12, 0.05), GOLD, { pos: [0, 2.1, -0.3] });
    plate(group, canvasTexture(384, 430, (g, w, h) => {
      g.fillStyle = '#fff3da';
      g.fillRect(0, 0, w, h);
      const shirt = new Path2D('M130 60 L40 112 L74 190 L110 172 V380 H274 V172 L310 190 L344 112 L254 60 Q192 104 130 60z');
      g.save();
      g.clip(shirt);
      for (let i = 0; i < 9; i++) { g.fillStyle = i % 2 ? '#1c1b20' : '#c8202f'; g.fillRect(i * 43, 0, 43, h); }
      g.restore();
      g.fillStyle = '#fff';
      g.textAlign = 'center';
      g.font = heading(42);
      g.fillText(name, w / 2, 158, 150);
      g.font = heading(150);
      g.fillText(text, w / 2, 302);
    }), 1.5, 1.68, [0, 2.1, -0.23]);
    const flames = [-0.8, -0.5, 0.5, 0.8].map((x, i) => {
      const h = 0.3 + (i % 3) * 0.1;
      mesh(group, G.cyl(0.07, 0.08, h, 14), std(0xfffaf0, 0.7), { pos: [x, 1 + h / 2, 0.15] });
      return [x, 1.1 + h];
    });
    mergeStatic(group);
    const fire = flames.map(([x, y]) => mesh(group, G.sphere(0.055, 12, 10), flat(0xffb84a), { pos: [x, y, 0.15], shadow: false }));
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowMap(), color: 0xffa04a, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    glow.position.set(0, 1.8, 0.3);
    glow.scale.setScalar(4);
    group.add(glow);
    return { group, block: [2, 1.1], update(t, close) {
      fire.forEach((f, i) => f.scale.set(1, 1.8 + Math.sin(t * 9 + i * 2) * 0.35, 1));
      glow.material.opacity = 0.25 + close * 0.3 + Math.sin(t * 7) * 0.03;
    } };
  },

  /** Elenco dietro il cordone di velluto. */
  cordone({ text, rows }) {
    const group = new THREE.Group();
    mesh(group, G.rbox(1.7, 2.2, 0.12, 0.05), GOLD, { pos: [0, 1.9, -0.4] });
    plate(group, canvasTexture(512, 660, (g, w, h) => {
      g.fillStyle = '#fff8e6';
      g.fillRect(0, 0, w, h);
      g.fillStyle = '#7a2b34';
      g.textAlign = 'center';
      g.font = heading(64);
      g.fillText(text, w / 2, 90, w - 50);
      g.fillRect(60, 116, w - 120, 5);
      g.fillStyle = '#26232b';
      g.font = heading(58);
      rows.forEach((r, i) => g.fillText(r, w / 2, 200 + i * 78, w - 60));
    }), 1.54, 1.98, [0, 1.9, -0.33]);
    for (const s of [-1, 1]) {
      mesh(group, G.cyl(0.05, 0.05, 1, 14), GOLD, { pos: [s * 1, 0.5, 0.4] });
      mesh(group, G.sphere(0.1, 18, 12), GOLD, { pos: [s * 1, 1.05, 0.4] });
      mesh(group, G.cyl(0.26, 0.28, 0.06, 24), GOLD, { pos: [s * 1, 0.03, 0.4] });
      mesh(group, limb([[s * 0.7, 0, -0.42], [s * 0.7, 0.9, -0.42]], [0.05, 0.05]), GOLD);
    }
    mesh(group, limb([[-1, 0.95, 0.4], [0, 0.6, 0.4], [1, 0.95, 0.4]], [0.06, 0.07, 0.06]), soft(0xb3202e));
    mergeStatic(group);
    return { group, block: [2.2, 1.1], update() {} };
  },

  /** Un uovo bianco, che ogni tanto si muove. */
  uovo() {
    const group = new THREE.Group();
    const egg = new THREE.Group();
    group.add(egg);
    mesh(egg, G.sphere(0.42, 36, 26), vinyl({ color: 0xffffff, roughness: 0.3 }), { pos: [0, 0.5, 0], scale: [1, 1.24, 1] });
    for (const [a, y, r] of [[0.1, 0.62, 0.13], [-0.7, 0.4, 0.1], [0.85, 0.42, 0.11], [0.35, 0.24, 0.07]]) mesh(egg, G.sphere(r, 16, 12), soft(0xe8e4da), { pos: [Math.sin(a) * 0.37, y, Math.cos(a) * 0.37], scale: [1, 1, 0.35], rot: [0, a, 0], shadow: false });
    mergeStatic(egg);
    return { group, front: [8, 0.4], update(t, close, since) { egg.rotation.z = (t % 3 < 0.7 || since < 1.2 ? Math.sin(t * 20) * 0.09 : 0) * (0.4 + close); } };
  },

  /** Cannocchiale su treppiede, puntato sulle isole degli altri. */
  cannocchiale() {
    const group = new THREE.Group();
    for (let i = 0; i < 3; i++) mesh(group, limb([[0, 1.35, 0], [Math.cos(i * 2.1 + 0.5) * 0.6, 0, Math.sin(i * 2.1 + 0.5) * 0.6]], [0.05, 0.035]), WOOD);
    mergeStatic(group);
    const tube = new THREE.Group();
    tube.position.y = 1.5;
    group.add(tube);
    for (const [z, r, l, c] of [[-0.55, 0.22, 0.8, GOLD], [0.05, 0.17, 0.6, std(0x7a2b34, 0.5)], [0.45, 0.12, 0.4, GOLD]]) mesh(tube, G.cyl(r, r * 0.9, l, 28), c, { pos: [0, 0, z], rot: [Math.PI / 2, 0, 0] });
    mesh(tube, G.sphere(0.19, 20, 12), std(0x9fd8ff, 0.05, 0.3), { pos: [0, 0, -0.93], scale: [1, 1, 0.3] });
    mergeStatic(tube);
    return { group, block: [0.9, 0.9], update(t) { tube.rotation.set(0.12, Math.sin(t * 0.3) * 0.7, 0); } };
  },

  /** Megafono enorme, tappato. */
  megafono({ text }) {
    const group = new THREE.Group();
    const horn = new THREE.Group();
    horn.position.set(0, 1.7, 0);
    horn.rotation.set(0.1, 0.3, 0);
    group.add(horn);
    mesh(horn, new THREE.CylinderGeometry(1.05, 0.25, 1.9, 40, 1, true), std(0xff7a3a, 0.5), { pos: [0, 0, 0.3], rot: [Math.PI / 2, 0, 0] });
    mesh(horn, G.torus(1.05, 0.07), std(0xffffff, 0.5), { pos: [0, 0, 1.25] });
    mesh(horn, new THREE.CircleGeometry(1.02, 40), std(0x5b2a1c, 0.9), { pos: [0, 0, 1.18] });
    for (const a of [0.6, -0.6]) mesh(horn, G.rbox(2.2, 0.34, 0.03, 0.01), std(0xd8d2c0, 0.9), { pos: [0, 0, 1.3 + a * 0.02], rot: [0, 0, a] }); // nastro
    plate(horn, sign(460, 100, text, { bg: '#d8d2c0', fg: '#26232b', frame: false, size: 76 }), 1.36, 0.3, [0, 0, 1.34], [0, 0, 0.6]);
    mesh(horn, G.rbox(0.6, 0.7, 0.6, 0.1), std(0xffffff, 0.5), { pos: [0, 0, -0.85] });
    mesh(group, limb([[0, 0, 0], [0, 1.4, -0.1]], [0.1, 0.08]), STEEL);
    mesh(group, G.cyl(0.5, 0.56, 0.1, 24), STEEL, { pos: [0, 0.05, 0] });
    mergeStatic(horn);
    mergeStatic(group);
    return { group, block: [1.5, 1.6], update(t, close, since) { horn.scale.setScalar(1 + (since < 1.2 ? Math.sin(since * 30) * 0.05 * (1.2 - since) : 0)); } };
  },

  /** Quadro comandi della gru. */
  leva({ text }) {
    const group = new THREE.Group();
    mesh(group, G.rbox(1.3, 0.95, 0.8, 0.08), std(0xffc62e, 0.5), { pos: [0, 0.48, 0] });
    mesh(group, G.rbox(1.3, 0.1, 0.85, 0.03), INK, { pos: [0, 1, 0.02], rot: [0.3, 0, 0] });
    for (const s of [-1, 1]) mesh(group, G.cyl(0.04, 0.04, 1.6, 10), STEEL, { pos: [s * 0.6, 1.7, -0.3] });
    mesh(group, G.rbox(1.5, 0.55, 0.08, 0.03), INK, { pos: [0, 2.35, -0.3] });
    plate(group, sign(480, 160, text, { bg: '#ffc62e', fg: '#26232b' }), 1.44, 0.48, [0, 2.35, -0.25]);
    mergeStatic(group);
    const stick = new THREE.Group();
    stick.position.set(-0.3, 1.02, 0.05);
    group.add(stick);
    mesh(stick, G.cyl(0.03, 0.04, 0.45, 12), STEEL, { pos: [0, 0.22, 0] });
    mesh(stick, G.sphere(0.1, 18, 12), std(0xc8202f, 0.3), { pos: [0, 0.48, 0] });
    const button = lamp(group, 0xff4a3a, 0.12, [0.3, 1.06, 0.1]);
    return { group, block: [1.4, 1], update(t, close) { stick.rotation.z = Math.sin(t * 1.4) * 0.25; button(0.3 + close * (0.5 + 0.5 * Math.sin(t * 6))); } };
  },

  /** Bagno chimico con il lucchetto: dentro c'è qualcuno. */
  bagno() {
    const group = new THREE.Group();
    toilet(group, 0, 0);
    // catena e lucchetto: da fuori
    for (const a of [0.35, -0.35]) mesh(group, G.cyl(0.035, 0.035, 1.15, 8), STEEL, { pos: [0.66, 1.2, 0], rot: [Math.PI / 2 + a, 0, 0] });
    mesh(group, G.rbox(0.08, 0.2, 0.18, 0.03), std(0xd9ab45, 0.3, 0.7), { pos: [0.7, 1.15, 0] });
    mergeStatic(group);
    return { group, block: [1.3, 1.4], update(t, close) {
      const knock = close > 0.15 && t % 1.6 < 0.7 ? close : 0; // colpi a intervalli
      group.rotation.z = Math.sin(t * 38) * 0.05 * knock;
      group.rotation.x = Math.sin(t * 31) * 0.03 * knock;
    } };
  },

  /** Fantasma: appare solo da vicino. hat = lume (passato), cappuccio (futuro), altrimenti il berretto. */
  fantasma({ hat }) {
    const group = new THREE.Group();
    const sheet = new THREE.MeshStandardMaterial({ color: hat === 'cappuccio' ? 0x3a3560 : 0xe8f3ff, emissive: { cappuccio: 0x4a3aa8, lume: 0xffc27a }[hat] ?? 0x9cc8ff, emissiveIntensity: 0.35, transparent: true, opacity: 0, roughness: 0.6 });
    const black = new THREE.MeshBasicMaterial({ color: 0x1c2440, transparent: true, opacity: 0 });
    const red = new THREE.MeshStandardMaterial({ color: 0xc8202f, transparent: true, opacity: 0 });
    mesh(group, limb([[0, 0.45, 0], [0, 1, 0], [0, 1.55, 0]], [0.62, 0.5, 0.46], { sides: 28 }), sheet, { shadow: false });
    for (const s of [-1, 1]) {
      mesh(group, G.sphere(0.08), black, { pos: [s * 0.17, 1.65, 0.43], scale: [1, 1.5, 0.5], shadow: false });
      mesh(group, limb([[s * 0.45, 1.15, 0.1], [s * 0.72, 1.1, 0.28], [s * 0.8, 1.25, 0.42]], [0.14, 0.12, 0.05]), sheet, { shadow: false });
    }
    mesh(group, G.sphere(0.1), black, { pos: [0, 1.38, 0.45], scale: [1, 1.2, 0.4], shadow: false });
    if (hat === 'lume') { // candela accesa in testa
      mesh(group, G.cyl(0.11, 0.13, 0.5, 18), sheet, { pos: [0, 2.15, 0], shadow: false });
      mesh(group, limb([[0, 2.42, 0], [0.02, 2.58, 0], [0, 2.8, 0]], [0.06, 0.09, 0.01]), red, { shadow: false });
    } else if (hat === 'cappuccio') { // cappuccio e ventiquattrore
      mesh(group, limb([[0, 1.5, -0.12], [0, 2.05, -0.05], [0, 2.3, -0.3]], [0.56, 0.42, 0.06]), sheet, { shadow: false });
      mesh(group, G.rbox(0.62, 0.42, 0.16, 0.05), red, { pos: [0.92, 0.95, 0.4], shadow: false });
      mesh(group, G.torus(0.1, 0.025), black, { pos: [0.92, 1.2, 0.4], shadow: false });
    } else { // berretto di Natale
      mesh(group, limb([[0, 1.95, 0], [0.08, 2.3, 0], [0.4, 2.35, 0]], [0.36, 0.2, 0.04]), red, { shadow: false });
      mesh(group, G.torus(0.36, 0.09), sheet, { pos: [0, 1.95, 0], rot: [Math.PI / 2, 0, 0], shadow: false });
      mesh(group, G.sphere(0.11), sheet, { pos: [0.46, 2.33, 0], shadow: false });
    }
    mergeStatic(group);
    return { group, update(t, close) {
      group.visible = close > 0.01;
      group.position.y = 0.2 + Math.sin(t * 1.8) * 0.12;
      sheet.opacity = close * 0.8;
      black.opacity = red.opacity = close * 0.9;
    } };
  },

  /** Una grotta con due occhi al buio. */
  grotta() {
    const group = new THREE.Group();
    const rock = std(0x84868f, 1);
    for (const [x, y, z, q] of [[0, 0.75, -0.5, 1.25], [-0.95, 0.5, -0.1, 0.75], [0.95, 0.5, -0.1, 0.75], [0, 1.45, 0, 0.62], [-0.5, 1.25, 0, 0.55], [0.5, 1.25, 0, 0.55]]) mesh(group, new THREE.DodecahedronGeometry(q, 0), rock, { pos: [x, y, z], rot: [x * 3, y * 2, z] });
    for (const [x, y, z, q] of [[0, 1.98, 0, 0.45], [-0.6, 1.72, 0.05, 0.35], [0.6, 1.72, 0.05, 0.35]]) mesh(group, G.sphere(q), std(0xffffff, 1), { pos: [x, y, z], scale: [1.2, 0.4, 1] }); // neve
    mesh(group, G.sphere(0.62), flat(0x0b0d16), { pos: [0, 0.6, 0.36], scale: [0.95, 1, 0.5], shadow: false });
    const eyes = new THREE.Group();
    eyes.position.set(0, 0.72, 0.68);
    group.add(eyes);
    for (const s of [-1, 1]) {
      mesh(eyes, G.sphere(0.11), flat(0xffe14a), { pos: [s * 0.17, 0, 0], scale: [1.15, 0.8, 0.4], shadow: false });
      mesh(eyes, G.sphere(0.045), flat(0xb3202a), { pos: [s * 0.16, 0, 0.045], scale: [1, 1, 0.4], shadow: false });
    }
    // dita verdi e pelose sul bordo
    for (const x of [-0.42, -0.32, -0.22]) mesh(group, limb([[x, 0.14, 0.55], [x, 0.17, 0.78], [x, 0.06, 0.9]], [0.05, 0.06, 0.04], { sides: 10, rings: 8 }), soft(0x6cae3a));
    mergeStatic(group);
    return { group, block: [2.6, 1.5], update(t) { eyes.scale.y = t % 3.4 < 0.14 ? 0.08 : 1; } };
  },

  /** Sfera di cristallo, nella tenda a strisce della cartomante. */
  sfera() {
    const group = new THREE.Group();
    const stripes = canvasTexture(256, 32, (g, w, h) => { for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#5b2a86' : '#e8b13a'; g.fillRect(i * 32, 0, 32, h); } }, { repeat: [2, 1] });
    const cloth = new THREE.MeshStandardMaterial({ map: stripes, roughness: 0.9, side: THREE.DoubleSide });
    mesh(group, new THREE.ConeGeometry(2.1, 1.5, 24, 1, true), cloth, { pos: [0, 3.6, -0.5] });
    mesh(group, new THREE.CylinderGeometry(1.8, 1.9, 2.9, 24, 1, true, 1.25, TAU - 2.5), cloth, { pos: [0, 1.45, -0.5] });
    mesh(group, G.sphere(0.16, 18, 12), GOLD, { pos: [0, 4.4, -0.5] });
    mesh(group, G.cyl(0.62, 0.75, 0.8, 32), std(0x5b2a86, 0.9), { pos: [0, 0.4, 0] });
    mesh(group, G.cyl(0.66, 0.66, 0.06, 32), std(0xd9ab45, 0.4, 0.5), { pos: [0, 0.81, 0] });
    mesh(group, G.cyl(0.16, 0.22, 0.12, 24), GOLD, { pos: [0, 0.89, 0] });
    for (const [x, a] of [[-0.4, 0.4], [0.4, -0.3], [0.3, 0.5]]) mesh(group, G.rbox(0.2, 0.012, 0.3, 0.004), std(0xfbf3dc, 0.8), { pos: [x, 0.85, x > 0.35 ? 0.1 : 0.35], rot: [0, a, 0] });
    mergeStatic(group);
    const glass = new THREE.MeshStandardMaterial({ color: 0xb79cff, emissive: 0x7a4dff, roughness: 0.1 });
    mesh(group, G.sphere(0.32), glass, { pos: [0, 1.2, 0] });
    return { group, block: [3.4, 1.6], update(t, close) { glass.emissiveIntensity = 0.3 + close * (0.7 + 0.4 * Math.sin(t * 5)); } };
  },

  /** Insegna al neon gigante, su un traliccio. */
  neon({ text }) {
    const group = new THREE.Group();
    const glow = new THREE.MeshBasicMaterial({ transparent: true, toneMapped: false, map: canvasTexture(1024, 200, (g, w, h) => {
      g.font = heading(150);
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.lineJoin = 'round';
      g.shadowColor = '#ff2fa0';
      g.shadowBlur = 34;
      g.strokeStyle = '#ff5cb8';
      g.lineWidth = 12;
      g.strokeText(text, w / 2, h / 2 + 6, w - 90);
      g.shadowBlur = 0;
      g.strokeStyle = '#fff0f8';
      g.lineWidth = 4;
      g.strokeText(text, w / 2, h / 2 + 6, w - 90);
    }) });
    for (const s of [-1, 1]) for (const [a, b] of [[2.6, 0], [2.6, -0.9]]) mesh(group, limb([[s * a, 0, b], [s * a, 4.6, -0.1]], [0.07, 0.06]), STEEL);
    mesh(group, G.rbox(6.3, 1.4, 0.12, 0.05), std(0x1c1b26, 0.6), { pos: [0, 4.3, 0] });
    mesh(group, new THREE.PlaneGeometry(6.1, 1.2), glow, { pos: [0, 4.3, 0.09], shadow: false });
    return { group, front: [13.5, 2.4], block: [5.6, 0.5], update(t) { glow.opacity = Math.sin(t * 2.1) > 0.93 ? 0.35 + 0.5 * Math.abs(Math.sin(t * 40)) : 1; } }; // ogni tanto sfarfalla
  },
};

/** Una curiosità: kind sceglie quale, il resto sono i suoi testi. */
export const makeCurio = (what) => KINDS[what.kind](what);
