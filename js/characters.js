import * as THREE from 'three';
import { soft, softMap, vinyl, flat, mesh, G, canvasTexture, mergeStatic } from './toon.js';
import { ballTexture } from './studio.js';
import { grid, smooth, limb, headShell, lock, onHead, skull, skinPatch, body } from './sculpt.js';
import { paintEye, paintMouth, paintSkin } from './faces.js';

// Personaggi chibi originali, come giocattoli in vinile: testone, corpo piccolo, viso dipinto, vestiti presi dai ritratti.
// Seduti o in piedi (look.standing).
// Coordinate locali: il personaggio guarda verso +z, i fianchi sono a HIP_Y dal pavimento (STAND_Y se in piedi).
const HIP_Y = 0.55;
const STAND_Y = 0.64;
const BUST = [0.86, 0.8, 0.92]; // il busto è modellato a misura d'uomo e poi rimpicciolito
const HEAD_Y = 1.25; // centro testa, relativo ai fianchi
const HEAD_SIZE = 1.08;
const WHITE = 0xffffff;
const BLACK = 0x26232b;
const SIDES = [-1, 1];

/** Colore più scuro (k < 1) o più chiaro (k > 1). */
const shade = (color, k) => new THREE.Color(color).multiplyScalar(k).getHex();
/** Casuale ma sempre uguale: i capelli non cambiano a ogni caricamento. */
const jitter = (i) => ((Math.sin(i * 127.1) * 43758.5453) % 1 + 1) % 1;

/** Disegno steso sulla pelle, trasparente dove non si dipinge. */
function decal(head, [phi, elev, w, h], k, px, draw, mono) {
  const map = canvasTexture(px, Math.round((px * h) / w), (g, cw, ch) => {
    draw(g, cw, ch);
    if (!mono) return;
    const img = g.getImageData(0, 0, cw, ch); // g.filter su Safari non c'è
    for (let i = 0; i < img.data.length; i += 4) img.data.fill(img.data[i] * 0.3 + img.data[i + 1] * 0.59 + img.data[i + 2] * 0.11, i, i + 3);
    g.putImageData(img, 0, 0);
  });
  const m = mesh(head, skinPatch(phi, elev, w, h, k), new THREE.MeshStandardMaterial({ map, transparent: true, depthWrite: false, roughness: 0.5 }), { shadow: false, receive: false });
  m.userData.keep = true;
  return m;
}

function face(head, look) {
  const skin = soft(look.skin);
  mesh(head, skull(), skin, { receive: false });
  if (!look.earless) for (const s of SIDES) {
    mesh(head, G.sphere(0.12, 20, 14), skin, { pos: [s * 0.575, -0.07, -0.02], rot: [0, s * -0.35, s * -0.12], scale: [0.5, 1, 0.8], receive: false });
    mesh(head, G.sphere(0.07, 14, 10), soft(shade(look.skin, 0.8)), { pos: [s * 0.612, -0.065, 0.02], scale: [0.4, 1, 0.75], shadow: false });
  }
  mesh(head, G.sphere(0.042, 16, 12), skin, { pos: onHead(0, Math.PI / 2 + 0.24, 1.0), scale: [1.1, 0.8, 0.8], receive: false });
  decal(head, [0, -0.1, 2.7, 2], 1.007, 1024, (g, w, h) => paintSkin(g, w, h, look), look.mono);

  // occhi aperti/chiusi e bocca chiusa/socchiusa/aperta: disegni diversi, se ne vede uno alla volta
  const eyes = SIDES.map((s) => [true, false].map((open) => decal(head, [s * 0.4, -0.06, 0.5, 0.64], 1.012, 256, (g, w, h) => paintEye(g, w, h, { ...look, side: s, open }), look.mono)));
  const mouths = [0, 0.55, 1].map((open) => decal(head, [0, -0.47, 0.54, 0.4], 1.014, 256, (g, w, h) => paintMouth(g, w, h, { ...look, open }), look.mono));
  return { eyes, mouths };
}

// --- capelli e barba ---------------------------------------------------------

/** Attaccatura: fronte, tempie, basetta davanti all'orecchio, giro dell'orecchio, nuca. */
const hairline = (front = 0.92, nape = 2.35) => smooth([[0, front], [0.55, front + 0.08], [0.95, 1.2], [1.25, 1.62], [1.45, 1.55], [1.65, 1.45], [1.95, 2.0], [2.4, nape], [Math.PI, nape + 0.05]]);

function hair(head, color, { front, nape, volume = 0.09, strands = 17 } = {}) {
  const lift = (phi, v) => volume * (0.75 + 0.45 * Math.sin(Math.min(1, v * 1.4) * Math.PI * 0.75)) + 0.01 * Math.sin(phi * strands + v * 2.5) * Math.min(1, v * 3);
  mesh(head, headShell(() => 0, hairline(front, nape), lift), soft(color));
}

/** Testa di riccioli, sopra ai capelli di base. */
function curls(head, color, nape) {
  const line = hairline(0.84, nape);
  for (let i = 0; i < 62; i++) { // riccioli mossi: ogni ciocca gira su se stessa (sparse a spirale di Fibonacci)
    const theta = Math.acos(1 - (2 * (i + 0.5)) / 82);
    const phi = ((i * 2.39996) % (Math.PI * 2)) - Math.PI;
    if (theta > line(Math.abs(phi)) - (Math.abs(phi) < 1 ? 0.24 : 0.08)) continue;
    const turn = jitter(i) * Math.PI * 2;
    const at = (a, r, k) => onHead(phi + (Math.cos(turn + a) * r) / Math.max(0.45, Math.sin(theta)), theta + Math.sin(turn + a) * r, k);
    mesh(head, limb([at(0, 0.2, 1), at(1.5, 0.19, 1.12), at(3, 0.17, 1.17), at(4.5, 0.12, 1.16), at(5.8, 0.05, 1.2)], [0.05, 0.085, 0.09, 0.075, 0.03], { sides: 10, rings: 16 }), soft(i % 3 ? color : shade(color, 1.1)));
  }
}

/** Capelli lunghi dietro alle orecchie, sopra a quelli di base. */
function longHair(head, color) {
  for (const s of SIDES) for (let k = 0; k < 4; k++) {
    const [x, , z] = onHead(s * (1.4 + k * 0.42), 1.5, 1.08);
    mesh(head, limb([onHead(s * (1.4 + k * 0.42), 1.1, 1.05), [x * 1.05, -0.2, z * 1.05], [x * 1.02, -0.5, z], [x * 1.12, -0.72, z * 1.08]], [0.12, 0.14, 0.12, 0.015], { sides: 12, rings: 16 }), soft(color));
  }
}

const locks = (head, color, list) => list.forEach((l) => mesh(head, lock(...l), soft(color)));

const moustache = (head, color, r = [0.03, 0.036, 0.012]) => {
  for (const s of SIDES) mesh(head, limb([onHead(0, 1.86, 1.02), onHead(s * 0.17, 1.86, 1.03), onHead(s * 0.36, 1.98, 1.02)], r, { sides: 10, rings: 10 }), soft(color), { shadow: false });
};

/** Barba piena dalle basette al mento, con i baffi. */
function beard(head, color) {
  const top = smooth([[0, 2.28], [0.18, 2.25], [0.42, 2.0], [0.8, 1.88], [1.2, 1.66], [1.4, 1.5]]);
  mesh(head, headShell(top, () => 2.9, (phi, v) => 0.05 + 0.04 * Math.sin(v * Math.PI), { reach: 1.42, open: true }), soft(color), { receive: false });
  moustache(head, color);
}

// --- vestiti -----------------------------------------------------------------

/** Profilo del busto [raggio, y]: orlo, vita, petto, spalle, collo. belly allarga la vita. */
const profile = (belly = 0) => [[0.345 + belly * 0.6, -0.06], [0.35 + belly, 0.12], [0.335 + belly, 0.3], [0.355 + belly * 0.4, 0.5], [0.375, 0.67], [0.345, 0.79], [0.22, 0.88], [0.135, 0.94]];

/** Giacca aperta a V su camicia o maglietta, con baveri, colletto, bottoni e taschino. */
function jacket({ torso, chest, look }, { shirt = WHITE, vest, tie, stripes, bottom = 0.3, open = 0, collar = true, lapel = look.shirt, buttons = true }) {
  const top = 0.9;
  const gap = (y) => open + (0.17 - open) * THREE.MathUtils.clamp((y - bottom) / (0.8 - bottom), 0, 1);
  const cloth = (y0, y1, l, r, lift, material) => mesh(torso, chest.patch(y0, y1, l, r, lift), material, { shadow: false, receive: true });
  const ink = soft(shade(look.shirt, 0.45));
  cloth(bottom, top, (y) => -gap(y), gap, 0.008, soft(shirt));
  if (vest) { // maglioncino con lo scollo a V
    const neck = (y) => Math.max(0, (y - 0.56) * 0.62);
    for (const s of SIDES) cloth(bottom, 0.84, (y) => (s < 0 ? -gap(y) : neck(y)), (y) => (s < 0 ? -neck(y) : gap(y)), 0.016, soft(vest));
  }
  if (tie) {
    const w = smooth([[bottom, 0.012], [bottom + 0.07, 0.055], [0.7, 0.034], [0.8, 0.03]]);
    cloth(Math.max(bottom, 0.2), 0.8, (y) => -w(y), w, 0.022, soft(tie));
    if (stripes) for (let y = bottom + 0.1, i = 0; y < 0.78; y += 0.085, i++) cloth(y, y + (stripes.length ? 0.085 : 0.028), (v) => -w(v), w, 0.026, soft(stripes[i % stripes.length] ?? stripes)); // più colori = arcobaleno
    mesh(torso, G.sphere(0.045, 14, 10), soft(tie), { pos: [0, 0.82, chest.front(0, 0.82) + 0.025], scale: [1, 0.85, 0.6] });
  }
  // baveri: larghi in alto, con la tacca, si chiudono sul primo bottone
  const width = smooth([[bottom, 0.012], [0.5, 0.075], [0.7, 0.12], [0.71, 0.085], [0.86, 0.06]]);
  for (const s of SIDES) {
    const band = (grow, lift, material) => cloth(bottom, 0.87, (y) => (s > 0 ? gap(y) - grow : -gap(y) - width(y) - grow), (y) => (s > 0 ? gap(y) + width(y) + grow : -gap(y) + grow), lift, material);
    band(0.01, 0.018, ink);
    band(0, 0.026, soft(lapel));
  }
  if (collar) for (const s of SIDES) {
    const flap = [[s * 0.015, 0.875], [s * 0.15, 0.91], [s * 0.125, 0.765]];
    const at = (x, y) => [x, y, chest.front(x, Math.min(y, 0.87)) + 0.04];
    mesh(torso, limb([at(...flap[0]), at((flap[0][0] + flap[1][0]) / 2 + s * 0.012, 0.84), at(...flap[2])], [0.03, 0.05, 0.008], { sides: 8, rings: 8, flat: 0.45 }), soft(shirt));
    mesh(torso, limb([at(s * 0.03, 0.885), at(s * 0.13, 0.9), [s * 0.175, 0.92, -0.02]], [0.035, 0.04, 0.03], { sides: 8, rings: 8, flat: 0.6 }), soft(shirt));
  }
  // sotto la V la giacca si chiude: riga e bottoni
  if (!open) cloth(-0.05, bottom, () => -0.004, () => 0.004, 0.006, ink);
  if (buttons) for (const y of [bottom - 0.05, bottom - 0.17]) mesh(torso, G.sphere(0.02, 12, 8), ink, { pos: [open ? open + 0.03 : 0.02, y, chest.front(0, y) + 0.008], scale: [1, 1, 0.5], shadow: false });
  for (const s of SIDES) cloth(0.1, 0.14, () => (s > 0 ? 0.17 : -0.29), () => (s > 0 ? 0.29 : -0.17), 0.008, ink);
  cloth(0.55, 0.572, () => 0.215, () => 0.3, 0.012, ink);
}

/** Maniche corte: sotto c'è il braccio nudo, o tatuato. */
const shortSleeves = (arms, bare, cloth) => arms.forEach((arm, i) => {
  const s = SIDES[i];
  mesh(arm, limb([[s * 0.017, -0.16, -0.01], [s * 0.01, -0.27, -0.005], [0, -0.42, 0.02]], [0.128, 0.122, 0.098], { sides: 18 }), bare);
  mesh(arm, limb([[-s * 0.05, 0.01, 0], [s * 0.02, -0.08, -0.005], [s * 0.016, -0.21, -0.013]], [0.12, 0.135, 0.15], { sides: 18 }), cloth);
});

const cuffs = (arms, color) => arms.forEach((arm) => mesh(arm, G.cyl(0.108, 0.103, 0.05, 24), soft(color), { pos: [0, -0.385, 0.02], rot: [-0.12, 0, 0] }));

function hand(parent, s, color) {
  const arm = new THREE.Group(); // ingrandita dal polso
  arm.scale.setScalar(1.28);
  arm.position.y = 0.112;
  parent.add(arm);
  const skin = soft(color);
  const opt = { sides: 8, rings: 6 };
  mesh(arm, G.sphere(0.092, 18, 12), skin, { pos: [0, -0.455, 0.035], scale: [0.98, 1.05, 0.72] });
  for (const i of [-1.5, -0.5, 0.5, 1.5])
    mesh(arm, limb([[i * 0.042, -0.5, 0.035], [i * 0.047, -0.565, 0.05], [i * 0.044, -0.605 + Math.abs(i) * 0.012, 0.085]], [0.031, 0.03, 0.025], opt), skin);
  mesh(arm, limb([[-s * 0.06, -0.43, 0.05], [-s * 0.115, -0.475, 0.09], [-s * 0.105, -0.52, 0.125]], [0.034, 0.032, 0.027], opt), skin);
}

/** Zampa: palmo tondo, quattro dita corte, cuscinetti scuri dal lato del palmo. */
function paw(arm, s, look) {
  const fur = soft(look.skin);
  const pad = soft(0x6e4a3c);
  mesh(arm, G.sphere(0.125, 20, 14), fur, { pos: [0, -0.485, 0.04], scale: [1.05, 1, 0.8] });
  mesh(arm, G.sphere(0.06, 16, 12), pad, { pos: [0, -0.5, 0.12], scale: [1.15, 0.9, 0.55], shadow: false });
  for (const i of [-1.5, -0.5, 0.5, 1.5]) {
    const [x, y] = [i * 0.066, -0.595 + Math.abs(i) * 0.022];
    mesh(arm, G.sphere(0.052, 14, 10), fur, { pos: [x, y, 0.065], scale: [0.95, 1.25, 1] });
    mesh(arm, G.sphere(0.024, 10, 8), pad, { pos: [x, y - 0.01, 0.11], scale: [1, 1.25, 0.6], shadow: false });
    mesh(arm, new THREE.ConeGeometry(0.013, 0.045, 8), soft(0x4a3328), { pos: [x, y - 0.075, 0.07], rot: [Math.PI, 0, 0], shadow: false });
  }
  mesh(arm, G.sphere(0.045, 14, 10), fur, { pos: [-s * 0.12, -0.46, 0.08], scale: [1, 1.2, 1] });
}

function shoe(group, look, x, y, z) {
  const leather = soft(look.shoes);
  mesh(group, G.rbox(0.235, 0.05, 0.4, 0.024), soft(shade(look.shoes, 0.55)), { pos: [x, y + 0.025, z + 0.03] });
  mesh(group, limb([[x, y + 0.1, z - 0.1], [x, y + 0.105, z + 0.02], [x, y + 0.075, z + 0.16]], [0.115, 0.13, 0.1], { rings: 12 }), leather);
}

let ball;
/** Pallone vero (la texture si calcola una volta sola). */
function football(parent, r, pos) {
  ball ??= vinyl({ map: ballTexture(), roughness: 0.4 });
  mesh(parent, G.sphere(r, 28, 20), ball, { pos, rot: [0.4, 0.5, 0] });
}

function microphone(arm) {
  mesh(arm, limb([[0, -0.51, 0.02], [0, -0.51, 0.14], [0, -0.51, 0.24]], [0.028, 0.036, 0.042], { rings: 6 }), soft(BLACK));
  mesh(arm, G.rbox(0.17, 0.17, 0.13, 0.025), soft(WHITE), { pos: [0, -0.51, 0.27] });
  for (const s of SIDES) mesh(arm, G.cyl(0.05, 0.05, 0.004, 20), flat(0x2c55c4), { pos: [s * 0.087, -0.51, 0.27], rot: [0, 0, Math.PI / 2], shadow: false });
  mesh(arm, G.cyl(0.05, 0.05, 0.004, 20), flat(0x2c55c4), { pos: [0, -0.423, 0.27], shadow: false });
  mesh(arm, G.sphere(0.098, 22, 16), soft(0x5c5966), { pos: [0, -0.51, 0.41] });
  mesh(arm, G.torus(0.096, 0.011), soft(0x9a98a3), { pos: [0, -0.51, 0.4], shadow: false });
}

/** Zappa, allungata nel verso del braccio: con le braccia avanti la lama tocca terra. */
function hoe(arm) {
  mesh(arm, limb([[0, -0.2, 0.06], [0, -0.9, 0.05], [0, -1.62, 0.04]], [0.026, 0.028, 0.028], { sides: 8 }), soft(0x9a6a40));
  mesh(arm, G.rbox(0.24, 0.04, 0.3, 0.012), soft(0x8d939c), { pos: [0, -1.62, -0.1], rot: [0.35, 0, 0] });
}

/** Foglio (o cartellina) con righe finte: nessun testo leggibile. */
function sheet(arm, { pos, rot, w = 0.3, h = 0.4, board }) {
  const g = new THREE.Group();
  g.position.set(...pos);
  g.rotation.set(...rot);
  g.name = 'held';
  arm.add(g);
  if (board) mesh(g, G.rbox(w + 0.05, h + 0.06, 0.025, 0.01), soft(board), { pos: [0, 0, -0.018] });
  mesh(g, G.rbox(w, h, 0.012, 0.005), soft(0xfbfaf5));
  for (let i = 0; i < 6; i++) mesh(g, new THREE.BoxGeometry(w * (0.75 - 0.2 * jitter(i)), 0.012, 0.004), flat(0x7d7a86), { pos: [-w * 0.05, h * (0.34 - i * 0.13), 0.009], shadow: false });
  if (board) mesh(g, G.rbox(0.12, 0.035, 0.03, 0.01), soft(0x9aa0a6), { pos: [0, h / 2 + 0.005, 0.01] });
}

/** Boccale di birra: vetro ambrato, schiuma e manico. */
export function pint(parent, [x, y, z], k = 1) {
  mesh(parent, G.cyl(0.1 * k, 0.085 * k, 0.25 * k, 24), soft(0xf0a21e), { pos: [x, y, z] });
  mesh(parent, G.cyl(0.108 * k, 0.102 * k, 0.07 * k, 24), soft(0xfff6e2), { pos: [x, y + 0.15 * k, z] });
  mesh(parent, G.sphere(0.1 * k, 20, 12), soft(0xfff6e2), { pos: [x, y + 0.18 * k, z], scale: [1, 0.45, 1] });
  mesh(parent, G.torus(0.075 * k, 0.018 * k), soft(0xffd98a), { pos: [x + 0.12 * k, y, z], scale: [0.8, 1.1, 1] });
}

const tweed = (repeat) => softMap('tweed', repeat, (g, w) => {
  g.fillStyle = '#8b7a3c';
  g.fillRect(0, 0, w, w);
  g.fillStyle = '#5d4f26';
  const c = w / 4;
  for (const [x, y] of [[0, 0], [2, 2]]) {
    g.fillRect(x * c, y * c, c * 1.35, c * 1.35);
    g.beginPath(); // i dentini del pied de poule
    g.moveTo((x + 1.35) * c, (y + 0.1) * c);
    g.lineTo((x + 2) * c, (y - 0.5) * c + c * 0.1);
    g.lineTo((x + 1.35) * c, (y + 0.8) * c);
    g.fill();
  }
});

/** Maglia a righe verticali larghe. */
const stripes = (a, b) => softMap(`righe${a}-${b}`, [7, 1], (g, w, h) => [a, b].forEach((c, i) => {
  g.fillStyle = `#${c.toString(16).padStart(6, '0')}`;
  g.fillRect((i * w) / 2, 0, w / 2, h);
}));
const tattoo = () => softMap('tattoo', [3, 2], (g, w) => {
  g.fillStyle = '#d9a98a';
  g.fillRect(0, 0, w, w);
  g.strokeStyle = '#57504f';
  g.lineWidth = 3;
  for (let i = 0; i < 7; i++) {
    g.beginPath();
    g.arc(jitter(i) * w, jitter(i + 20) * w, 6 + jitter(i + 40) * 10, i, i + 4.6);
    g.stroke();
  }
});

/** Stampe delle magliette: una maschera coi baffi all'insù e un pagliaccio dai capelli verdi, disegnati qui. */
function paintFace(g, w, { hair, ink, lips, collar }) {
  const c = w / 2;
  const oval = (x, y, rx, ry, color) => { g.fillStyle = color; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, 7); g.fill(); };
  if (collar) { g.fillStyle = collar; g.beginPath(); g.moveTo(w * 0.1, w); g.lineTo(w * 0.32, w * 0.7); g.lineTo(w * 0.68, w * 0.7); g.lineTo(w * 0.9, w); g.fill(); }
  oval(c, w * 0.3, w * 0.29, w * 0.27, hair);
  oval(c, w * 0.5, w * 0.24, w * 0.35, '#f4f1ea');
  for (const s of [-1, 1]) {
    oval(c + s * w * 0.1, w * 0.45, w * 0.065, w * 0.05, ink);
    oval(c + s * w * 0.1, w * 0.45, w * 0.025, w * 0.025, '#ffffff');
    g.strokeStyle = '#1d1a1e';
    g.lineWidth = w * 0.025;
    g.beginPath();
    g.moveTo(c + s * w * 0.04, w * 0.37);
    g.lineTo(c + s * w * 0.18, w * 0.31);
    g.stroke();
    if (lips) continue;
    g.beginPath(); // i baffi
    g.moveTo(c, w * 0.62);
    g.quadraticCurveTo(c + s * w * 0.16, w * 0.66, c + s * w * 0.17, w * 0.5);
    g.stroke();
  }
  if (!lips) return oval(c, w * 0.72, w * 0.06, w * 0.015, '#1d1a1e');
  g.fillStyle = '#ffffff';
  g.strokeStyle = lips;
  g.lineWidth = w * 0.03;
  g.beginPath();
  g.moveTo(c - w * 0.17, w * 0.6);
  g.quadraticCurveTo(c, w * 0.7, c + w * 0.17, w * 0.6);
  g.quadraticCurveTo(c, w * 0.88, c - w * 0.17, w * 0.6);
  g.fill();
  g.stroke();
}
const paintMask = (g, w) => paintFace(g, w, { hair: '#2a282c', ink: '#4a474d' });
const paintClown = (g, w) => paintFace(g, w, { hair: '#3f9a45', ink: '#6b3f8f', lips: '#c3202f', collar: '#6a3a94' });

/** Abito lungo di corte: corpetto bordato d'oro, gonna ampia, collana di perle, ventaglio. */
function gown(c) {
  const { group, torso, chest, arms, look } = c;
  const gold = soft(look.gown);
  jacket(c, { shirt: 0xf3ece4, bottom: 0.5, collar: false, buttons: false, lapel: look.gown });
  mesh(torso, body([[0.36, 0], [0.374, 0.05], [0.36, 0.1]], 0.8).shape, gold);
  mesh(group, limb([[0, 0.72, 0], [0, 0.45, 0], [0, 0.2, 0], [0, 0.06, 0]], [0.29, 0.44, 0.55, 0.6], { sides: 40, flat: 0.85 }), soft(look.shirt));
  mesh(group, G.torus(0.585, 0.03), gold, { pos: [0, 0.07, 0], rot: [Math.PI / 2, 0, 0], scale: [1, 0.87, 1] });
  for (let i = -4; i <= 4; i++) mesh(torso, G.sphere(0.026, 12, 8), soft(0xfffaf0), { pos: [i * 0.036, 0.77 + Math.abs(i) * 0.022, chest.front(i * 0.036, 0.77 + Math.abs(i) * 0.02) + 0.045], shadow: false });
  cuffs(arms, look.gown);
  const fan = new THREE.Group();
  fan.name = 'held';
  fan.position.set(0, -0.5, 0.12);
  fan.rotation.x = 0.35;
  arms[1].add(fan);
  for (let i = -4; i <= 4; i++) {
    const a = i * 0.24;
    mesh(fan, G.rbox(0.115, 0.38, 0.012, 0.01), i % 2 ? gold : soft(look.shirt), { pos: [Math.sin(a) * 0.24, Math.cos(a) * 0.24, i * 0.004], rot: [0, 0, -a] });
  }
}

const OUTFITS = {
  // Il presidente in ritiro: accappatoio di spugna con la cintura, e un aperitivo in mano
  robe(c) {
    const { group, torso, head, arms, look } = c;
    hair(head, look.hair, { front: 0.8, volume: 0.09, strands: 11 });
    locks(head, look.hair, [[-0.55, 0.76, 0.4, -0.3, 0.13, 0.17], [-0.15, 0.7, 0.45, -0.32, 0.18, 0.19], [0.25, 0.7, 0.4, -0.32, 0.18, 0.19], [0.6, 0.78, 0.3, -0.28, 0.12, 0.17]]);
    jacket(c, { shirt: look.skin, bottom: 0.3, collar: false, buttons: false, lapel: look.trim });
    mesh(torso, body([[0.362, 0.06], [0.378, 0.11], [0.362, 0.17]], 0.8).shape, soft(look.belt));
    for (const s of SIDES) mesh(torso, limb([[0, 0.11, 0.33], [s * 0.08, -0.05, 0.35], [s * 0.1, -0.24, 0.33]], [0.03, 0.028, 0.03], { sides: 8, rings: 10 }), soft(look.belt), { shadow: false });
    mesh(group, limb([[0, 0.68, 0], [0, 0.45, 0.01], [0, 0.24, 0.01]], [0.3, 0.34, 0.36], { sides: 28, flat: 0.8 }), soft(look.shirt));
    cuffs(arms, look.trim);
    mesh(arms[1], G.cyl(0.085, 0.02, 0.13, 24), soft(0xf08a3c), { pos: [0, -0.4, 0.17] });
    mesh(arms[1], G.cyl(0.012, 0.012, 0.16, 8), soft(0xf4f7f8), { pos: [0, -0.52, 0.17] });
  },

  // L'imperatore, come nel ritratto: ricci, occhiali tondi scuri, cappotto nero lungo, sigaretta; in più l'alloro d'oro
  emperor(c) {
    const { group, head, arms, look } = c;
    hair(head, look.hair, { front: 0.78, nape: 2.3, volume: 0.09, strands: 12 });
    curls(head, look.hair, 2.2);
    const [gold, steel, dark] = [soft(0xe5b53c), soft(0xc9ced4), vinyl({ color: 0x17181c, roughness: 0.15 })];
    for (const s of SIDES) { // occhiali ovali piccoli, orecchini
      mesh(head, G.sphere(1, 24, 16), dark, { pos: [s * 0.235, -0.02, 0.585], scale: [0.18, 0.125, 0.045], rot: [0, s * 0.3, 0] });
      mesh(head, G.torus(0.18, 0.014), steel, { pos: [s * 0.235, -0.02, 0.6], scale: [1, 0.7, 1], rot: [0, s * 0.3, 0], shadow: false });
      mesh(head, limb([[s * 0.41, 0, 0.53], [s * 0.6, 0.02, 0.2]], [0.014, 0.014], { sides: 6, rings: 3 }), steel, { shadow: false });
      mesh(head, limb([[s * 0.65, -0.2, 0.03], [s * 0.66, -0.36, 0.04]], [0.018, 0.03], { sides: 6, rings: 4 }), steel, { shadow: false });
    }
    mesh(head, limb([[-0.07, 0, 0.62], [0, 0.02, 0.635], [0.07, 0, 0.62]], [0.014, 0.014, 0.014], { sides: 6 }), steel, { shadow: false });
    // corona d'alloro: due rami di foglie che partono dalla fronte e girano dietro
    for (const s of SIDES) for (let i = 0; i < 9; i++) for (const up of [-1, 1]) {
      const [phi, e] = [s * (0.1 + i * 0.27), 0.86 + i * 0.03];
      mesh(head, limb([onHead(phi, e, 1.24), onHead(phi + s * 0.13, e + up * 0.09, 1.29), onHead(phi + s * 0.27, e + up * 0.13, 1.25)], [0.012, 0.042, 0.005], { sides: 8, rings: 7, flat: 0.45 }), gold, { shadow: false });
    }
    jacket(c, { shirt: look.tee, bottom: -0.05, open: 0.12, collar: false, buttons: false, lapel: shade(look.shirt, 1.5) });
    const coat = vinyl({ color: look.shirt, side: THREE.DoubleSide });
    mesh(group, grid(48, 10, (u, v) => { // le falde, aperte davanti
      const a = Math.PI + (u - 0.5) * 2 * (Math.PI - 0.42 - v * 0.12);
      const r = 0.31 + v * 0.13 + 0.012 * v * Math.sin(a * 9);
      return [Math.sin(a) * r, 0.72 - v * 0.52, Math.cos(a) * r * 0.86];
    }), coat);
    cuffs(arms, shade(look.shirt, 1.5));
    mesh(arms[1], limb([[-0.02, -0.55, 0.12], [-0.05, -0.53, 0.32]], [0.018, 0.018], { sides: 8, rings: 2 }), soft(0xf6efe0), { shadow: false });
    mesh(arms[1], G.sphere(0.022, 10, 8), flat(0xff7a2a), { pos: [-0.052, -0.53, 0.33], shadow: false });
  },

  // Il regista, come nel ritratto: ricci grigi, baffi, gilet con le tasche sulla camicia, sciarpa a strisce; in più il megafono
  director(c) {
    const { torso, chest, head, arms, look } = c;
    hair(head, look.hair, { front: 0.74, nape: 2.4, volume: 0.1, strands: 12 });
    curls(head, look.hair, 2.2);
    moustache(head, look.browColor);
    const cloth = (y0, y1, l, r, lift, color) => mesh(torso, chest.patch(y0, y1, () => l, () => r, lift), soft(color), { shadow: false, receive: true });
    mesh(torso, body([[0.375, -0.06], [0.385 + look.belly, 0.12], [0.37 + look.belly, 0.3], [0.385, 0.5], [0.395, 0.67], [0.36, 0.79], [0.24, 0.88], [0.2, 0.9]], 0.79).shape, soft(look.vest));
    cloth(-0.05, 0.86, -0.12, 0.12, 0.05, look.shirt);
    for (const y of [0.1, 0.28, 0.46]) mesh(torso, G.sphere(0.018, 10, 8), soft(shade(look.shirt, 0.5)), { pos: [0, y, chest.front(0, y) + 0.055], scale: [1, 1, 0.5], shadow: false });
    for (const s of SIDES) {
      cloth(0.02, 0.16, s * 0.23 - 0.07, s * 0.23 + 0.07, 0.056, shade(look.vest, 0.7)); // tasche
      for (let i = 0; i < 6; i++) cloth(0.24 + i * 0.1, 0.34 + i * 0.1, s * 0.15 - 0.055, s * 0.15 + 0.055, 0.075, look.scarf[i % 2]);
    }
    mesh(torso, G.torus(0.19, 0.055), soft(look.scarf[0]), { pos: [0, 0.89, 0.02], rot: [Math.PI / 2 + 0.12, 0, 0] });
    cuffs(arms, shade(look.shirt, 0.85));
    const horn = new THREE.Group();
    horn.name = 'held';
    horn.position.set(0, -0.52, 0.12);
    arms[1].add(horn);
    mesh(horn, G.cyl(0.17, 0.05, 0.36, 28), soft(0xf4f1ea), { pos: [0, 0, 0.16], rot: [Math.PI / 2, 0, 0] });
    mesh(horn, G.torus(0.165, 0.02), soft(0xc3202f), { pos: [0, 0, 0.34], shadow: false });
  },

  // Massimo: riccioli, pizzetto, completo nero
  suit(c) {
    const { head, arms, look } = c;
    hair(head, look.hair, { front: 0.86, volume: 0.07, strands: 9 });
    curls(head, look.hair, 2.2);
    jacket(c, { tie: 0x1d1d22, bottom: 0.26 });
    cuffs(arms, WHITE);
  },

  // Agente dei servizi segreti della lega: completo nero, occhiali scuri, auricolare
  agent(c) {
    const { head, arms, look } = c;
    if (!look.bald) hair(head, look.hair, { front: 0.8, volume: 0.05, strands: 5 });
    glasses(head, { dark: true });
    mesh(head, limb([[0.62, -0.06, 0.06], [0.68, -0.2, 0.02], [0.6, -0.34, -0.02], [0.63, -0.46, -0.08], [0.5, -0.6, -0.14]], Array(5).fill(0.018), { sides: 8, rings: 24 }), soft(0xe8edf2), { shadow: false });
    jacket(c, { tie: 0x0c0d10, bottom: 0.26 });
    cuffs(arms, WHITE);
  },

  // Direttore e vicedirettore della Gazzetta, come nei ritratti: berretto con la lettera, salopette, guanti bianchi
  plumber(c) {
    const { torso, chest, head, arms, look } = c;
    hair(head, look.hair, { front: 0.84, nape: 2.45, volume: 0.09, strands: 12 });
    if (look.curly) curls(head, look.hair, 2.4);
    beard(head, look.beard);
    if (look.earrings) for (const s of SIDES) mesh(head, G.torus(0.05, 0.014), soft(0xd3d3d6), { pos: [s * 0.65, -0.23, 0.03], rot: [0, 0.6, 0], shadow: false });
    const felt = vinyl({ color: look.shirt, side: THREE.DoubleSide });
    mesh(head, G.sphere(0.7, 40, 26), felt, { pos: [0, 0.45, -0.04], rot: [-0.12, 0, 0], scale: [1, 0.64, 1], receive: false });
    mesh(head, grid(40, 4, (u, v) => onHead((0.5 - u) * 2.2, 1.08 + v * 0.14 * Math.cos((u - 0.5) * 2.6), 1.12 + v * 0.34 * Math.cos((u - 0.5) * 2.6))), felt, { receive: false });
    const badge = canvasTexture(128, 128, (g, w) => {
      g.fillStyle = '#ffffff';
      g.beginPath();
      g.arc(w / 2, w / 2, w / 2, 0, 7);
      g.fill();
      g.fillStyle = `#${look.shirt.toString(16).padStart(6, '0')}`;
      g.font = '900 96px "Arial Black", Arial, sans-serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(look.badge, w / 2, w / 2 + 6);
    });
    mesh(head, new THREE.CircleGeometry(0.17, 32), new THREE.MeshStandardMaterial({ map: badge, roughness: 0.6 }), { pos: [0, 0.66, 0.635], rot: [-0.5, 0, 0], shadow: false });
    // salopette: pettorina, bretelle, bottoni, tasca
    const denim = soft(look.pants);
    mesh(torso, body([[0.352, -0.07], [0.36, 0.12], [0.347, 0.3], [0.36, 0.4]], 0.79).shape, denim);
    const cloth = (y0, y1, l, r, lift, m) => mesh(torso, chest.patch(y0, y1, l, r, lift), m, { shadow: false, receive: true });
    cloth(0.36, 0.64, () => -0.21, () => 0.21, 0.02, denim);
    cloth(0.4, 0.54, () => -0.1, () => 0.1, 0.028, soft(shade(look.pants, 0.8)));
    for (const s of SIDES) {
      cloth(0.6, 0.87, () => s * 0.185 - 0.045, () => s * 0.185 + 0.045, 0.026, denim);
      mesh(torso, G.sphere(0.042, 16, 12), soft(0xf2c14e), { pos: [s * 0.185, 0.61, chest.front(s * 0.185, 0.61) + 0.03], scale: [1, 1, 0.5], shadow: false });
    }
    cuffs(arms, WHITE);
  },

  // Il presidente di lega, come nel ritratto: capelli mossi, occhiali, giubbotto aperto sulla maglietta
  bomber(c) {
    const { torso, chest, head, look } = c;
    hair(head, look.hair, { front: 0.8, volume: 0.1, strands: 11 });
    locks(head, look.hair, [[-0.75, 0.74, -0.3, -0.3, 0.12, 0.18], [-0.35, 0.66, -0.45, -0.32, 0.17, 0.2], [0.05, 0.62, 0.4, -0.32, 0.18, 0.2], [0.45, 0.68, 0.45, -0.32, 0.16, 0.2], [0.8, 0.78, 0.3, -0.28, 0.12, 0.18], [-0.4, 0.3, 0.6, 0.1, 0.18, 0.2], [0.5, 0.32, 0.6, 0.12, 0.18, 0.2]]);
    glasses(head);
    jacket(c, { shirt: look.tee, bottom: -0.05, open: 0.11, collar: false, buttons: false });
    for (const s of SIDES) mesh(torso, chest.patch(-0.04, 0.5, () => s * 0.125 - 0.007, () => s * 0.125 + 0.007, 0.032), soft(0x9aa0a6), { shadow: false }); // cerniera
  },

  // Il tuttofare: un robot. Antenna, bulloni, pannello sul petto, cintura e chiave inglese
  robot(c) {
    const { torso, chest, head, arms, look } = c;
    const steel = soft(0xc9c5c3);
    const dark = soft(look.hair);
    mesh(head, headShell(() => 0, () => 1.02, () => 0.06), steel, { receive: false });
    mesh(head, G.cyl(0.03, 0.04, 0.3, 14), dark, { pos: [0, 0.76, 0] });
    mesh(head, G.sphere(0.1), flat(0xffd76a), { pos: [0, 0.95, 0], shadow: false });
    for (const s of SIDES) {
      mesh(head, G.cyl(0.17, 0.19, 0.12, 28), steel, { pos: [s * 0.64, -0.05, 0], rot: [0, 0, s * -Math.PI / 2] });
      mesh(head, G.cyl(0.08, 0.08, 0.05, 6), dark, { pos: [s * 0.72, -0.05, 0], rot: [0, 0, s * -Math.PI / 2] });
    }
    const front = (x, y, lift = 0.02) => [x, y, chest.front(x, y) + lift];
    mesh(torso, G.rbox(0.36, 0.26, 0.05, 0.03), dark, { pos: front(0, 0.55) });
    [0xff5a4f, 0xffd76a, 0x6fd38a].forEach((color, i) => mesh(torso, G.sphere(0.032, 14, 10), flat(color), { pos: front(-0.1 + i * 0.1, 0.6, 0.05), shadow: false }));
    mesh(torso, G.rbox(0.26, 0.05, 0.02, 0.01), soft(0xf6c6d0), { pos: front(0, 0.49, 0.045), shadow: false });
    mesh(torso, body([[0.372, 0.04], [0.38, 0.09], [0.372, 0.14]], 0.8).shape, soft(0x7a4b2c));
    for (const s of SIDES) mesh(torso, G.rbox(0.13, 0.17, 0.08, 0.03), soft(0x94603a), { pos: [s * 0.24, 0.03, 0.25], rot: [0, s * 0.6, 0] });
    for (const arm of arms) mesh(arm, G.torus(0.105, 0.03), steel, { pos: [0, -0.37, 0.02], rot: [Math.PI / 2, 0, 0] });
    mesh(arms[1], G.rbox(0.07, 0.5, 0.045, 0.02), steel, { pos: [0, -0.56, 0.22], rot: [1.1, 0, 0] });
    mesh(arms[1], G.torus(0.085, 0.034, Math.PI * 1.5), steel, { pos: [0, -0.42, 0.5], rot: [1.1, 0, -0.8] });
  },

  // L'illustratore: basco, camiciotto e pennello
  artist(c) {
    const { torso, chest, head, arms, look } = c;
    hair(head, look.hair, { nape: 2.4, volume: 0.09, strands: 13 });
    const felt = soft(0xd7102f);
    mesh(head, G.sphere(0.62, 36, 22), felt, { pos: [0.1, 0.56, -0.05], rot: [0, 0, -0.22], scale: [1.12, 0.36, 1.08], receive: false });
    mesh(head, limb([[0.17, 0.74, -0.05], [0.2, 0.88, -0.05]], [0.035, 0.025], { sides: 8, rings: 6 }), felt);
    mesh(torso, limb([[-0.17, 0.88, 0.12], [0, 0.82, 0.3], [0.17, 0.88, 0.12]], [0.05, 0.075, 0.05], { sides: 12 }), felt);
    [[-0.18, 0.55, 0xffd76a], [0.14, 0.42, 0xff7a59], [0.2, 0.66, 0xffffff], [-0.08, 0.26, 0x6fd38a]].forEach(([x, y, color]) => mesh(torso, G.sphere(0.045, 14, 10), soft(color), { pos: [x, y, chest.front(x, y)], scale: [1.2, 0.9, 0.35], shadow: false })); // schizzi
    mesh(arms[1], limb([[0, -0.52, -0.08], [0, -0.52, 0.42]], [0.018, 0.026], { sides: 8, rings: 6 }), soft(0x9a6a3e));
    mesh(arms[1], limb([[0, -0.52, 0.42], [0, -0.52, 0.52], [0, -0.52, 0.62]], [0.04, 0.05, 0.008], { sides: 10, rings: 8 }), soft(0x3b82c4));
  },

  // L'inviata: capelli lunghi, impermeabile, cappello con il tesserino e macchina fotografica al collo
  reporter(c) {
    const { torso, chest, head, arms, look } = c;
    hair(head, look.hair, { nape: 2.55, volume: 0.11, strands: 12 });
    longHair(head, look.hair);
    const felt = soft(0x3a302c);
    mesh(head, G.cyl(0.92, 0.95, 0.045, 48), felt, { pos: [0, 0.4, -0.06], rot: [-0.14, 0, 0], receive: false });
    mesh(head, G.cyl(0.47, 0.62, 0.42, 40), felt, { pos: [0, 0.62, -0.09], rot: [-0.14, 0, 0], receive: false });
    mesh(head, G.cyl(0.6, 0.632, 0.12, 40), soft(0xd7102f), { pos: [0, 0.48, -0.07], rot: [-0.14, 0, 0], shadow: false });
    mesh(head, G.rbox(0.26, 0.18, 0.02, 0.01), soft(WHITE), { pos: [0.24, 0.6, 0.47], rot: [-0.45, 0.4, -0.12], shadow: false });
    jacket(c, { shirt: 0xf6c6d0, bottom: 0.2 });
    cuffs(arms, shade(look.shirt, 0.82));
    const strap = (x, y) => [x, y, chest.front(x, Math.min(y, 0.87)) + 0.05];
    mesh(torso, limb([strap(-0.08, 0.42), strap(-0.16, 0.65), [-0.17, 0.95, 0], [0, 0.98, -0.14], [0.17, 0.95, 0], strap(0.16, 0.65), strap(0.08, 0.42)], Array(7).fill(0.018), { sides: 8, rings: 36 }), soft(BLACK));
    mesh(torso, G.rbox(0.3, 0.2, 0.12, 0.03), soft(0x2b2726), { pos: strap(0, 0.38) });
    mesh(torso, G.cyl(0.075, 0.075, 0.1, 24), soft(0x9a98a3), { pos: [0, 0.37, chest.front(0, 0.38) + 0.14], rot: [Math.PI / 2, 0, 0] });
  },

  // I due streamer a bordo campo: maglietta con la stampa, pizzetto, orecchino; uno sfumato corto, l'altro col cappellino al contrario
  streamer(c) {
    const { torso, chest, head, arms, look } = c;
    hair(head, look.hair, { front: 0.74, nape: 2.05, volume: look.cap ? 0.02 : 0.08, strands: 9 });
    moustache(head, look.hair);
    mesh(head, G.torus(0.05, 0.014), soft(0xe2b64a), { pos: [0.65, -0.22, 0.03], rot: [0, 0.6, 0], shadow: false });
    if (look.cap) {
      const felt = vinyl({ color: look.cap, side: THREE.DoubleSide });
      mesh(head, headShell((phi) => 1.0 + 0.3 * Math.min(1, Math.abs(phi) / 1.4), () => 0.02, () => 0.1, { reach: Math.PI }), felt, { receive: false });
      mesh(head, limb([onHead(0, 1.02, 1.12), onHead(0.32, 0.86, 1.125), onHead(0, 0.66, 1.125), onHead(-0.32, 0.86, 1.125), onHead(0, 1.02, 1.12)], Array(5).fill(0.02), { sides: 8, rings: 32 }), soft(shade(look.cap, 0.6)), { shadow: false }); // l'apertura sulla fronte
      mesh(head, G.cyl(0.36, 0.36, 0.05, 36), felt, { pos: [0, 0.1, -0.74], rot: [0.3, 0, 0], scale: [1.1, 1, 0.9] }); // visiera dietro
    }
    const print = canvasTexture(256, 256, (g, w) => (look.print === 'clown' ? paintClown : paintMask)(g, w));
    const m = mesh(torso, chest.patch(0.2, 0.68, () => -0.24, () => 0.24, 0.012), new THREE.MeshStandardMaterial({ map: print, transparent: true, roughness: 0.8 }), { shadow: false, receive: true });
    m.userData.keep = true;
    shortSleeves(arms, look.tattoo ? tattoo() : soft(look.skin), soft(look.shirt));
  },

  // Il padrone di casa: riccioli mossi, occhiali neri, orecchini a cerchio, maglietta bianca con la spirale
  homebody(c) {
    const { torso, chest, head, arms, look } = c;
    hair(head, look.hair, { front: 0.8, nape: 2.5, volume: 0.1, strands: 12 });
    curls(head, look.hair, 2.5);
    locks(head, look.hair, [[-0.62, 0.72, -0.12, 0.36, 0.1, 0.15], [-0.3, 0.64, -0.12, 0.42, 0.11, 0.16], [0.02, 0.62, 0.1, 0.42, 0.11, 0.16], [0.34, 0.64, 0.14, 0.4, 0.11, 0.16], [0.66, 0.72, 0.12, 0.36, 0.1, 0.15]]);
    glasses(head);
    for (const s of SIDES) mesh(head, G.torus(0.058, 0.014), soft(0xc3c9d0), { pos: [s * 0.65, -0.24, 0.05], rot: [0, s * 0.6, 0], shadow: false });
    mesh(torso, G.torus(0.15, 0.026), soft(look.shirt), { pos: [0, 0.9, 0.01], rot: [Math.PI / 2 + 0.12, 0, 0], shadow: false });
    const spiral = canvasTexture(256, 160, (g, w, h) => {
      g.fillStyle = '#3f7fb5';
      g.fillRect(0, 0, w, h);
      g.strokeStyle = '#ffffff';
      g.lineCap = 'round';
      g.translate(w / 2, h / 2);
      g.rotate(-0.35);
      g.scale(1.75, 1);
      for (const start of [0, Math.PI]) {
        g.beginPath();
        for (let a = 0.4; a < 7.6; a += 0.1) g.lineTo(Math.cos(a + start) * (5 + a * 9.5), Math.sin(a + start) * (5 + a * 9.5));
        g.lineWidth = 11;
        g.stroke();
      }
    });
    mesh(torso, chest.patch(0.44, 0.62, () => -0.135, () => 0.135, 0.012), new THREE.MeshStandardMaterial({ map: spiral, roughness: 0.8 }), { shadow: false, receive: true }).userData.keep = true;
    shortSleeves(arms, soft(look.skin), soft(look.shirt));
  },

  // Il presidente di montagna: ricci folti, occhiali di metallo a goccia, orecchino, giacca di pelle aperta sulla felpa col cappuccio
  biker(c) {
    const { torso, chest, head, arms, look } = c;
    hair(head, look.hair, { front: 0.78, nape: 2.45, volume: 0.11, strands: 12 });
    curls(head, look.hair, 2.4);
    locks(head, look.hair, [[-0.6, 0.72, -0.14, 0.3, 0.12, 0.16], [-0.25, 0.64, -0.1, 0.34, 0.14, 0.16], [0.1, 0.62, 0.12, 0.34, 0.14, 0.16], [0.45, 0.68, 0.14, 0.32, 0.12, 0.16]]);
    const steel = soft(0xb9b5ab);
    glasses(head, { frame: steel, thick: 0.011 });
    mesh(head, limb([[-0.34, 0.13, 0.6], [0, 0.15, 0.665], [0.34, 0.13, 0.6]], [0.01, 0.01, 0.01], { sides: 6, rings: 12 }), steel, { shadow: false }); // la barra sopra il naso
    mesh(head, G.torus(0.05, 0.014), steel, { pos: [-0.65, -0.24, 0.05], rot: [0, -0.6, 0], shadow: false });
    jacket(c, { shirt: look.tee, bottom: -0.05, open: 0.13, collar: false, buttons: false, lapel: shade(look.shirt, 1.5) });
    for (const s of SIDES) {
      mesh(torso, chest.patch(-0.05, 0.84, () => s * 0.135 - 0.008, () => s * 0.135 + 0.008, 0.03), steel, { shadow: false }); // la cerniera
      const cord = (y) => [s * 0.07, y, chest.front(0.07, y) + 0.035];
      mesh(torso, limb([cord(0.8), cord(0.62), cord(0.5)], [0.013, 0.013, 0.017], { sides: 8, rings: 8 }), soft(look.trim), { shadow: false });
    }
    mesh(torso, G.torus(0.2, 0.062), soft(look.tee), { pos: [0, 0.89, -0.02], rot: [Math.PI / 2 + 0.2, 0, 0] }); // il cappuccio, con la fodera
    mesh(torso, G.torus(0.165, 0.035), soft(look.trim), { pos: [0, 0.915, 0], rot: [Math.PI / 2 + 0.2, 0, 0], shadow: false });
    mesh(torso, limb([[-0.17, 0.86, -0.24], [0, 0.76, -0.33], [0.17, 0.86, -0.24]], [0.07, 0.13, 0.07], { sides: 14 }), soft(look.tee));
    cuffs(arms, shade(look.shirt, 1.5));
  },

  // Consulente: camicia, gilet imbottito, tesserino al collo
  analyst(c) {
    const { torso, chest, head, arms, look } = c;
    hair(head, look.hair, { front: 0.82, nape: look.cut === 'long' ? 2.55 : 2.15, volume: look.cut === 'fade' ? 0.04 : 0.08, strands: 11 });
    if (look.cut === 'long') longHair(head, look.hair);
    if (look.cut !== 'fade') locks(head, look.hair, [[-0.6, 0.78, 0.4, -0.3, 0.09, 0.16], [-0.25, 0.74, 0.45, -0.3, 0.14, 0.18], [0.15, 0.72, 0.45, -0.26, 0.15, 0.18], [0.5, 0.76, 0.35, -0.2, 0.11, 0.16]]);
    if (look.beard) beard(head, look.hair);
    if (look.glasses) glasses(head);
    const puffs = Array.from({ length: 15 }, (_, i) => { const y = -0.04 + i * 0.056; return [(y < 0.66 ? 0.385 : 0.385 - (y - 0.66) * 0.75) + (i % 2 ? 0.016 : -0.004), y]; });
    mesh(torso, body(puffs, 0.79).shape, soft(look.vest));
    mesh(torso, chest.patch(0.3, 0.88, (y) => -(y - 0.3) * 0.3, (y) => (y - 0.3) * 0.3, 0.05), soft(look.shirt), { shadow: false, receive: true });
    mesh(torso, chest.patch(-0.04, 0.3, () => -0.008, () => 0.008, 0.055), soft(0xd7dbe0), { shadow: false });
    const at = (x, y) => [x, y, chest.front(x, Math.min(y, 0.87)) + 0.075];
    for (const s of SIDES) mesh(torso, limb([at(s * 0.14, 0.86), at(s * 0.08, 0.66), at(0, 0.5)], [0.013, 0.013, 0.013], { sides: 6, rings: 12 }), soft(look.badge), { shadow: false });
    mesh(torso, G.rbox(0.15, 0.19, 0.015, 0.012), soft(WHITE), { pos: at(0, 0.4) });
    mesh(torso, G.rbox(0.15, 0.06, 0.018, 0.008), flat(look.badge), { pos: at(0, 0.46), shadow: false });
    cuffs(arms, shade(look.shirt, 0.86));
  },

  // Il consulente esterno, fra il profeta e il fatturato: capelli lunghi, barba, tunica con la cravatta, mantello di stelle, aureola
  guru(c) {
    const { group, torso, chest, head, arms, look } = c;
    hair(head, look.hair, { front: 0.72, nape: 2.55, volume: 0.09, strands: 14 });
    longHair(head, look.hair);
    beard(head, look.hair);
    mesh(head, limb([onHead(0, 2.5, 1.02), [0, -0.74, 0.42], [0, -0.92, 0.36]], [0.16, 0.12, 0.02], { sides: 12, rings: 12 }), soft(look.hair));
    mesh(head, G.torus(0.46, 0.035), flat(0xffdf7a), { pos: [0, 0.92, -0.06], rot: [Math.PI / 2 - 0.16, 0, 0], shadow: false });
    jacket(c, { shirt: look.shirt, tie: look.tie, bottom: 0.1, collar: true, buttons: false, lapel: look.shirt });
    mesh(group, limb([[0, 0.72, 0], [0, 0.42, 0.02], [0, 0.1, 0.02]], [0.29, 0.38, 0.46], { sides: 32, flat: 0.86 }), soft(look.shirt));
    const stars = canvasTexture(256, 256, (g, w) => {
      g.fillStyle = '#263a86';
      g.fillRect(0, 0, w, w);
      g.fillStyle = '#ffd766';
      for (let i = 0; i < 9; i++) {
        const [x, y, r] = [(i % 3) * 85 + 42 + jitter(i) * 24 - 12, Math.floor(i / 3) * 85 + 42 + jitter(i + 9) * 24 - 12, 9 + jitter(i + 20) * 10];
        g.beginPath();
        for (let k = 0; k < 10; k++) { const [a, d] = [(k / 10) * Math.PI * 2, k % 2 ? r * 0.42 : r]; g.lineTo(x + Math.sin(a) * d, y - Math.cos(a) * d); }
        g.fill();
      }
    }, { repeat: [5, 2] });
    mesh(group, grid(48, 12, (u, v) => { // il mantello, aperto davanti
      const a = Math.PI + (u - 0.5) * 2 * (Math.PI - 0.75 - v * 0.1);
      const r = 0.26 + Math.min(1, v * 3.2) * 0.14 + v * 0.16 + 0.016 * v * Math.sin(a * 9);
      return [Math.sin(a) * r, 1.42 - v * 1.32, Math.cos(a) * r * 0.86];
    }), vinyl({ map: stars, side: THREE.DoubleSide, roughness: 0.8 }));
    mesh(torso, G.rbox(0.17, 0.12, 0.015, 0.01), soft(WHITE), { pos: [0.2, 0.5, chest.front(0.2, 0.5) + 0.05], rot: [0, 0.45, 0] });
    mesh(torso, G.rbox(0.17, 0.04, 0.018, 0.006), flat(0xe4572e), { pos: [0.2, 0.545, chest.front(0.2, 0.5) + 0.051], rot: [0, 0.45, 0], shadow: false });
    cuffs(arms, 0xe0b64a);
  },

  // Quella dei pronostici: capelli lunghi con la frangia, completo nero su una maglia chiara, microfonino e cannocchiale
  oracle(c) {
    const { torso, chest, head, arms, look } = c;
    hair(head, look.hair, { front: 0.8, nape: 2.55, volume: 0.09, strands: 14 });
    longHair(head, look.hair);
    locks(head, look.hair, [[-0.7, 0.74, -0.18, 0.42, 0.08, 0.17], [-0.38, 0.66, -0.16, 0.4, 0.09, 0.17], [-0.08, 0.62, -0.12, 0.38, 0.09, 0.16], [0.2, 0.62, 0.14, 0.4, 0.09, 0.16], [0.48, 0.68, 0.18, 0.42, 0.09, 0.17], [0.76, 0.76, 0.2, 0.44, 0.08, 0.16]]);
    if (look.gown) return gown(c);
    jacket(c, { shirt: 0xf3ece4, bottom: 0.34, collar: false });
    mesh(torso, G.sphere(0.04, 14, 10), soft(0x16161a), { pos: [-0.17, 0.62, chest.front(-0.17, 0.62) + 0.06], shadow: false });
    const scope = new THREE.Group();
    scope.name = 'held';
    scope.position.set(0, -0.5, 0.06);
    arms[1].add(scope);
    for (const [r, y, h, color] of [[0.085, 0.02, 0.2, 0x1f1f24], [0.105, 0.2, 0.2, 0x2a2a30], [0.112, 0.29, 0.03, 0xd9ab45], [0.092, -0.08, 0.03, 0xd9ab45]])
      mesh(scope, G.cyl(r, r, h, 28), soft(color), { pos: [0, y, 0.05] });
    mesh(scope, G.cyl(0.085, 0.085, 0.01, 28), flat(0x8fc7e8), { pos: [0, 0.31, 0.05], shadow: false });
  },

  // Il barista: capelli brizzolati ai lati, barba folta, cardigan aperto e lo straccio sulla spalla
  barman(c) {
    const { torso, head, arms, look } = c;
    hair(head, look.temples, { front: 0.86, volume: 0.05, strands: 9 });
    mesh(head, headShell(() => 0, smooth([[0, 0.8], [0.5, 0.86], [0.95, 1.02], [1.6, 1.12], [Math.PI, 1.5]]), (phi, v) => 0.1 + 0.012 * Math.sin(phi * 13 + v * 3)), soft(look.hair));
    locks(head, look.hair, [[-0.6, 0.78, 0.2, -0.34, 0.1, 0.16], [-0.25, 0.76, 0.24, -0.38, 0.14, 0.18], [0.12, 0.76, 0.24, -0.38, 0.15, 0.18], [0.5, 0.78, 0.2, -0.34, 0.12, 0.16]]);
    beard(head, look.temples);
    mesh(head, headShell((a) => 2.27 + a * a * 0.3, () => 2.95, (phi, v) => 0.11 + 0.015 * Math.sin(v * Math.PI), { reach: 0.62, open: true }), soft(look.hair), { shadow: false });
    moustache(head, look.hair, [0.046, 0.052, 0.03]);
    jacket(c, { shirt: look.tee, bottom: -0.05, open: 0.12, collar: false, buttons: false });
    for (const y of [0.04, 0.17, 0.3]) mesh(torso, G.sphere(0.024, 12, 8), soft(BLACK), { pos: [-0.16, y, c.chest.front(-0.16, y) + 0.03], scale: [1, 1, 0.5], shadow: false });
    cuffs(arms, shade(look.shirt, 0.8));
    const rag = vinyl({ color: 0xf1ece0, side: THREE.DoubleSide });
    const drape = smooth([[0, 0.42], [0.42, 0.885], [0.6, 0.885], [1, 0.5]]);
    mesh(torso, grid(10, 24, (u, v) => [0.15 + u * 0.19 + 0.012 * Math.sin(v * 9), drape(v) - u * 0.05, 0.34 - v * 0.7 + 0.02 * Math.sin(u * 9 + v * 4)]), rag);
  },

  // Il mister: capelli con la riga, completo, camicia chiara e cravatta
  manager(c) {
    const { head, arms, look } = c;
    const long = look.cut === 'long'; // stempiato, tirati indietro e lunghi sul collo
    hair(head, look.hair, { front: long ? 0.66 : 0.82, nape: long ? 2.55 : 2.35, volume: 0.07, strands: 11 });
    if (long) for (const s of SIDES) for (let k = 0; k < 4; k++) mesh(head, limb([onHead(s * (1.85 + k * 0.36), 1.3, 1.02), onHead(s * (1.8 + k * 0.36), 1.95, 1.06), onHead(s * (1.72 + k * 0.38), 2.35, 1.24)], [0.08, 0.11, 0.015], { sides: 10, rings: 12 }), soft(look.hair));
    else locks(head, look.hair, [[-0.62, 0.78, 0.5, -0.3, 0.09, 0.16], [-0.3, 0.72, 0.6, -0.28, 0.14, 0.19], [0.1, 0.7, 0.6, -0.24, 0.16, 0.2], [0.48, 0.74, 0.42, -0.16, 0.12, 0.17]]);
    if (look.beard) beard(head, look.beard);
    jacket(c, { shirt: look.tee, tie: look.tie, stripes: look.tieStripes, bottom: 0.12, open: 0.05 });
    cuffs(arms, look.tee);
  },

  // Calciatore in divisa: maglia col numero, maniche corte, pantaloncini, calzettoni; look.pants = colore della pelle. Seduto (senza standing) porta i pantaloni della tuta. cut = taglio di capelli
  player(c) {
    const { group, torso, chest, head, arms, look } = c;
    const long = look.cut === 'long';
    if (look.cut !== 'bald') hair(head, look.hair, { front: 0.78, nape: long ? 2.55 : 2.1, volume: look.cut === 'fade' ? 0.035 : 0.075, strands: 11 });
    if (long) longHair(head, look.hair);
    if (look.cut === 'curly') curls(head, look.hair, 2.1);
    if (look.cut === 'quiff') locks(head, look.hair, [[-0.55, 0.78, 0.22, -0.32, 0.14, 0.17], [-0.2, 0.74, 0.22, -0.36, 0.2, 0.19], [0.15, 0.74, 0.18, -0.36, 0.2, 0.19], [0.5, 0.78, 0.14, -0.32, 0.14, 0.17]]);
    if (look.beard) beard(head, look.beard);
    const trim = soft(look.trim);
    mesh(torso, G.torus(0.15, 0.03), trim, { pos: [0, 0.9, 0.01], rot: [Math.PI / 2 + 0.12, 0, 0], shadow: false });
    const number = look.number && canvasTexture(256, 256, (g, w) => {
      g.fillStyle = `#${look.trim.toString(16).padStart(6, '0')}`;
      g.font = '900 190px "Arial Black", Arial, sans-serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(look.number, w / 2, w / 2 + 10, w - 20);
    });
    if (number) mesh(torso, chest.patch(0.26, 0.68, () => -0.2, () => 0.2, 0.012), new THREE.MeshStandardMaterial({ map: number, transparent: true, roughness: 0.8 }), { shadow: false, receive: true }).userData.keep = true;
    arms.forEach((arm, i) => {
      const s = SIDES[i];
      mesh(arm, limb([[s * 0.017, -0.16, -0.01], [s * 0.01, -0.27, -0.005], [0, -0.43, 0.02]], [0.13, 0.126, 0.11], { sides: 18 }), soft(look.skin));
      mesh(arm, limb([[-s * 0.05, 0.01, 0], [s * 0.02, -0.08, -0.005], [s * 0.016, -0.21, -0.013]], [0.12, 0.135, 0.15], { sides: 18 }), soft(look.shirt));
      mesh(arm, G.torus(0.142, 0.02), trim, { pos: [s * 0.016, -0.24, -0.013], rot: [Math.PI / 2, 0, 0], shadow: false });
    });
    if (look.armband) mesh(arms[1], limb([[0.017, -0.1, -0.007], [0.016, -0.17, -0.012]], [0.153, 0.158], { sides: 18, rings: 4 }), soft(0xffffff));
    if (look.standing) for (const s of SIDES) {
      mesh(group, limb([[s * 0.12, 0.68, 0], [s * 0.15, 0.54, 0.01], [s * 0.165, 0.42, 0.015]], [0.17, 0.185, 0.19], { sides: 18 }), trim);
      mesh(group, limb([[s * 0.165, 0.28, 0.005], [s * 0.17, 0.14, 0]], [0.162, 0.158], { sides: 18, rings: 6 }), soft(look.socks ?? look.shirt));
    }
    if (look.beer) pint(arms[1], [0, -0.53, 0.12]);
    if (look.crown) {
      const gold = vinyl({ color: look.crown, roughness: 0.3, metalness: 0.5, side: THREE.DoubleSide });
      mesh(head, grid(60, 4, (u, v) => { // cinque punte
        const a = u * Math.PI * 2;
        const r = 0.4 + v * 0.07;
        return [Math.sin(a) * r, 0.46 + v * (0.2 + 0.17 * Math.abs(((u * 5) % 1) * 2 - 1)), Math.cos(a) * r - 0.04];
      }, true), gold);
      mesh(head, G.torus(0.41, 0.04), gold, { pos: [0, 0.48, -0.04], rot: [Math.PI / 2, 0, 0] });
      for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2; mesh(head, G.sphere(0.045, 12, 8), soft(i % 2 ? 0x2f62c9 : 0xc3202f), { pos: [Math.sin(a) * 0.48, 0.87, Math.cos(a) * 0.48 - 0.04], shadow: false }); }
    }
    if (look.mug) { // una tazza di tisana
      mesh(arms[1], G.cyl(0.1, 0.09, 0.2, 24), soft(look.mug), { pos: [0, -0.52, 0.13] });
      mesh(arms[1], G.cyl(0.085, 0.085, 0.01, 24), soft(0xb98a3a), { pos: [0, -0.418, 0.13], shadow: false });
    }
    if (look.suitcase) {
      const leather = soft(0x8a4f2a);
      mesh(arms[0], G.rbox(0.62, 0.44, 0.2, 0.05), leather, { pos: [0, -0.83, 0.05] });
      mesh(arms[0], G.torus(0.09, 0.022, Math.PI), leather, { pos: [0, -0.6, 0.05] });
      for (const x of [-0.2, 0.2]) mesh(arms[0], G.rbox(0.06, 0.46, 0.215, 0.01), soft(0x5a321c), { pos: [x, -0.83, 0.05], shadow: false });
    }
  },

  // Tartaruga ninja: benda colorata, guscio, piastrone, cintura e la sua arma
  turtle(c) {
    const { torso, chest, head, arms, look } = c;
    const band = soft(look.band);
    const strap = soft(0x6a4326);
    mesh(head, headShell(() => 1.3, () => 1.88, () => 0.0085, { open: true }), band, { shadow: false, receive: false });
    for (const s of SIDES) mesh(head, limb([[0, 0.05, -0.56], [s * 0.12, -0.08, -0.72], [s * 0.2, -0.3, -0.78]], [0.05, 0.065, 0.02], { sides: 10, flat: 0.5 }), band);
    mesh(torso, G.sphere(0.5, 36, 24), soft(0x5d4a26), { pos: [0, 0.42, -0.2], scale: [0.98, 1.08, 0.62] });
    mesh(torso, G.torus(0.47, 0.06), soft(0xc9a55a), { pos: [0, 0.42, -0.12], scale: [1, 1.1, 0.8] });
    const plate = soft(0xe3c778);
    const wide = smooth([[0.05, 0.2], [0.4, 0.27], [0.8, 0.19]]);
    mesh(torso, chest.patch(0.05, 0.82, (y) => -wide(y), wide, 0.016), plate, { shadow: false, receive: true });
    const seam = soft(0xb4934a);
    for (const y of [0.3, 0.52]) mesh(torso, chest.patch(y, y + 0.014, () => -wide(y), () => wide(y), 0.02), seam, { shadow: false });
    mesh(torso, chest.patch(0.12, 0.8, () => -0.006, () => 0.006, 0.02), seam, { shadow: false });
    mesh(torso, body([[0.372, 0.03], [0.385, 0.08], [0.372, 0.13]], 0.8).shape, strap);
    mesh(torso, G.cyl(0.08, 0.08, 0.04, 24), band, { pos: [0, 0.08, 0.32], rot: [Math.PI / 2, 0, 0] });
    for (const arm of arms) mesh(arm, limb([[0, -0.31, 0.01], [0, -0.4, 0.02]], [0.118, 0.113], { sides: 18, rings: 4 }), band);
    const steel = soft(0xc4ccd4);
    if (look.weapon === 'katana') for (const s of SIDES) {
      mesh(torso, limb([[s * 0.1, 0.55, -0.5], [s * 0.42, 1.12, -0.44]], [0.035, 0.035], { sides: 8, rings: 4 }), strap);
      mesh(torso, G.cyl(0.075, 0.075, 0.02, 20), steel, { pos: [s * 0.4, 1.09, -0.44], rot: [0, 0, s * -0.5] });
      mesh(torso, limb([[s * 0.42, 1.12, -0.44], [s * 0.56, 1.38, -0.42]], [0.032, 0.032], { sides: 8, rings: 4 }), band);
    }
    if (look.weapon === 'sai') for (const arm of arms) {
      mesh(arm, limb([[0, -0.52, -0.1], [0, -0.52, 0.12]], [0.03, 0.03], { sides: 8, rings: 4 }), band);
      mesh(arm, limb([[0, -0.52, 0.12], [0, -0.52, 0.6]], [0.024, 0.006], { sides: 8, rings: 6 }), steel);
      for (const s of SIDES) mesh(arm, limb([[0, -0.52, 0.13], [s * 0.1, -0.52, 0.16], [s * 0.11, -0.52, 0.32]], [0.018, 0.018, 0.006], { sides: 8, rings: 10 }), steel);
    }
    if (look.weapon === 'staff') mesh(arms[1], limb([[0, 0.75, 0.13], [0, -0.52, 0.1], [0, -1.12, 0.09]], [0.036, 0.036, 0.036], { sides: 10 }), soft(0x9a6a3e));
    if (look.weapon === 'nunchaku') {
      mesh(arms[1], limb([[0, -0.52, -0.06], [0, -0.52, 0.34]], [0.036, 0.036], { sides: 10, rings: 4 }), soft(0x9a6a3e));
      mesh(arms[1], limb([[0, -0.52, 0.34], [0.06, -0.58, 0.42], [0.08, -0.68, 0.42]], [0.012, 0.012, 0.012], { sides: 6 }), steel);
      mesh(arms[1], limb([[0.08, -0.68, 0.42], [0.1, -1.04, 0.42]], [0.036, 0.036], { sides: 10, rings: 4 }), soft(0x9a6a3e));
    }
    if (look.pizza) {
      const slice = new THREE.Shape();
      slice.moveTo(0, -0.24);
      slice.lineTo(0.15, 0.12);
      slice.quadraticCurveTo(0, 0.19, -0.15, 0.12);
      const at = [0, -0.55, 0.24];
      mesh(arms[0], new THREE.ExtrudeGeometry(slice, { depth: 0.03, bevelEnabled: false }), soft(0xf0b93c), { pos: at, rot: [-0.5, 0, 0] });
      for (const [x, y] of [[-0.05, 0.03], [0.06, 0.06], [0, -0.09]]) mesh(arms[0], G.cyl(0.034, 0.034, 0.02, 16), soft(0xb3302a), { pos: [at[0] + x, at[1] + y + 0.02, at[2] + 0.04 - y * 0.5], rot: [Math.PI / 2 - 0.5, 0, 0], shadow: false });
    }
  },

  // Il maestro delle fogne: un vecchio topo in kimono, col bastone
  rat(c) {
    const { group, head, arms, look } = c;
    const fur = soft(look.skin);
    for (const s of SIDES) {
      mesh(head, G.sphere(0.23, 24, 18), fur, { pos: [s * 0.47, 0.48, -0.06], rot: [0, s * 0.3, 0], scale: [1, 1.1, 0.35] });
      mesh(head, G.sphere(0.16, 20, 14), soft(0xd99a8c), { pos: [s * 0.475, 0.475, 0], rot: [0, s * 0.3, 0], scale: [1, 1.1, 0.25], shadow: false });
      for (const k of [-1, 0, 1]) mesh(head, limb([[s * 0.08, -0.17 + k * 0.02, 0.76], [s * 0.44, -0.15 + k * 0.1, 0.7]], [0.008, 0.003], { sides: 5, rings: 4 }), soft(0xe9e4da), { shadow: false });
      mesh(head, limb([onHead(s * 0.3, 2.45, 1), [s * 0.2, -0.62, 0.46], [s * 0.16, -0.86, 0.44]], [0.06, 0.05, 0.006], { sides: 8, rings: 10 }), soft(look.hair));
    }
    mesh(head, limb([[0, -0.12, 0.46], [0, -0.16, 0.64], [0, -0.17, 0.78]], [0.2, 0.15, 0.09], { sides: 20 }), soft(shade(look.skin, 1.12)));
    mesh(head, G.sphere(0.06, 18, 12), soft(BLACK), { pos: [0, -0.14, 0.87], shadow: false });
    jacket(c, { shirt: look.tee, bottom: 0.16, collar: false, buttons: false, lapel: shade(look.shirt, 0.7) });
    mesh(c.torso, body([[0.36, 0.04], [0.374, 0.1], [0.36, 0.16]], 0.8).shape, soft(BLACK));
    mesh(group, limb([[0, 0.66, 0], [0, 0.42, 0.01], [0, 0.2, 0.01]], [0.29, 0.33, 0.35], { sides: 28, flat: 0.8 }), soft(look.shirt));
    mesh(group, limb([[0, 0.5, -0.26], [0.25, 0.2, -0.5], [0.62, 0.07, -0.3], [0.95, 0.12, -0.05], [1.05, 0.34, 0]], [0.07, 0.06, 0.05, 0.035, 0.012], { sides: 10, rings: 30 }), soft(0xd99a8c));
    mesh(arms[1], limb([[0, -0.38, 0.1], [0.02, -0.7, 0.08], [0, -1.12, 0.09]], [0.045, 0.035, 0.03], { sides: 10 }), soft(0x7a5232));
  },

  // Il mister della tana: topo di campagna rossiccio, muso lungo, un orecchio morsicato, coppola, tuta blu con le righe bianche (come nel ritratto), fischietto e ramazza
  sweeper(c) {
    const { group, torso, chest, head, arms, look } = c;
    const [fur, pale, pink, felt] = [soft(look.skin), soft(0xf3dcb8), soft(0xe59a8e), soft(look.cap)];
    /** Orecchio tondo, spesso e morbido; bite = con la morsicata sul bordo. */
    const ear = (r, depth, bite) => {
      const edge = new THREE.Shape();
      if (bite) edge.absarc(0, 0, r, 0.75, 0.15 + Math.PI * 2).lineTo(r * 0.66, r * 0.32);
      else edge.absarc(0, 0, r, 0, Math.PI * 2);
      return new THREE.ExtrudeGeometry(edge, { depth, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 4, curveSegments: 28 });
    };
    for (const s of SIDES) { // orecchie da topo di campagna, larghe ai lati della testa
      const pinna = new THREE.Group();
      pinna.position.set(s * 0.74, 0.2, -0.1);
      pinna.rotation.set(0, s * 0.35, 0);
      head.add(pinna);
      mesh(pinna, ear(0.29, 0.05, s > 0), fur);
      mesh(pinna, ear(0.19, 0.01, false), pink, { pos: [-s * 0.03, -0.02, 0.07], shadow: false });
      for (const k of [-1, 0, 1]) mesh(head, limb([[s * 0.1, -0.24 + k * 0.03, 0.86], [s * 0.4, -0.2 + k * 0.09, 0.86], [s * 0.62, -0.22 + k * 0.17, 0.74]], [0.009, 0.007, 0.003], { sides: 5, rings: 6 }), soft(0x4a3428), { shadow: false });
      mesh(head, G.rbox(0.062, 0.1, 0.03, 0.012), soft(0xfff6df), { pos: [s * 0.034, -0.36, 0.8], shadow: false }); // incisivi
    }
    mesh(head, limb([[0, -0.14, 0.42], [0, -0.19, 0.68], [0, -0.2, 0.92]], [0.23, 0.17, 0.085], { sides: 22 }), pale);
    mesh(head, G.sphere(0.07, 18, 12), pink, { pos: [0, -0.17, 1.02], shadow: false });
    // coppola a spicchi, di traverso
    mesh(head, G.sphere(0.6, 36, 22), felt, { pos: [0.05, 0.5, -0.02], rot: [0.12, 0, -0.14], scale: [1.02, 0.42, 1.08], receive: false });
    mesh(head, limb([[-0.34, 0.45, 0.44], [0.03, 0.42, 0.72], [0.4, 0.38, 0.44]], [0.06, 0.13, 0.06], { sides: 14, flat: 0.35 }), felt);
    mesh(head, G.sphere(0.05, 12, 8), soft(look.trim), { pos: [0.1, 0.75, -0.02], shadow: false });
    // tuta: cerniera, righe lungo maniche e gambe, scudetto sulla coscia, fischietto
    mesh(torso, chest.patch(-0.04, 0.84, () => -0.012, () => 0.012, 0.012), soft(look.trim), { shadow: false });
    mesh(torso, G.torus(0.17, 0.05), soft(look.trim), { pos: [0, 0.89, 0.01], rot: [Math.PI / 2 + 0.12, 0, 0] });
    for (const [i, side] of SIDES.entries()) for (const z of [-0.035, 0.035]) {
      mesh(arms[i], limb([[side * 0.075, 0.07, z], [side * 0.142, -0.08, z], [side * 0.125, -0.22, z - 0.01], [side * 0.1, -0.34, z + 0.02]], [0.013, 0.013, 0.013, 0.013], { sides: 6, rings: 14 }), soft(look.trim), { shadow: false });
      mesh(group, limb([[side * 0.29, 0.64, z], [side * 0.312, 0.4, z + 0.015], [side * 0.322, 0.16, z]], [0.013, 0.013, 0.013], { sides: 6, rings: 10 }), soft(look.trim), { shadow: false });
    }
    mesh(group, new THREE.PlaneGeometry(0.13, 0.16), crest(), { pos: [-0.19, 0.46, 0.185], rot: [-0.05, -0.15, 0], shadow: false }).userData.keep = true;
    const steel = soft(0xd3d8dc);
    for (const s of SIDES) mesh(torso, limb([[s * 0.15, 0.88, 0.14], [s * 0.1, 0.66, chest.front(s * 0.1, 0.66) + 0.03], [0, 0.5, chest.front(0, 0.5) + 0.04]], [0.012, 0.012, 0.012], { sides: 6, rings: 10 }), soft(BLACK), { shadow: false });
    mesh(torso, G.cyl(0.055, 0.055, 0.06, 20), steel, { pos: [0, 0.45, chest.front(0, 0.45) + 0.06], rot: [0, 0, Math.PI / 2] });
    mesh(torso, G.rbox(0.05, 0.04, 0.12, 0.012), steel, { pos: [0, 0.48, chest.front(0, 0.45) + 0.12] });
    mesh(group, limb([[0, 0.55, -0.26], [-0.3, 0.2, -0.55], [-0.75, 0.1, -0.4], [-1.05, 0.35, -0.2], [-0.95, 0.72, -0.15]], [0.06, 0.055, 0.045, 0.032, 0.01], { sides: 10, rings: 34 }), pink);
    // la ramazza: manico e saggina
    mesh(arms[1], limb([[0, 0.75, 0.12], [0, -0.5, 0.1], [0, -0.92, 0.09]], [0.03, 0.032, 0.034], { sides: 10 }), soft(0x9a6a3e));
    mesh(arms[1], G.torus(0.075, 0.025), soft(0xc3402f), { pos: [0, -0.9, 0.09], rot: [Math.PI / 2, 0, 0], shadow: false });
    for (let i = -3; i <= 3; i++) mesh(arms[1], limb([[i * 0.018, -0.88, 0.09], [i * 0.045, -1.02, 0.1], [i * 0.072, -1.17, 0.1 + 0.03 * (i % 2)]], [0.03, 0.045, 0.02], { sides: 8, rings: 6 }), soft(i % 2 ? 0xd8a848 : 0xc79436));
  },

  // Il castigato: un'anatra bianca col ciuffo, in divisa azzurra e scarpini (come nel ritratto), e il cappello da asino
  mallard(c) {
    const { group, torso, chest, head, arms, look } = c;
    const [bill, paper, feather, trim] = [soft(look.bill), soft(0xf7f1df), soft(look.skin), soft(look.trim)];
    mesh(head, limb([[0, -0.17, 0.46], [0, -0.25, 0.72], [0, -0.22, 1.0]], [0.25, 0.25, 0.19], { sides: 24, flat: 0.42 }), bill);
    mesh(head, limb([[0, -0.36, 0.42], [0, -0.38, 0.64], [0, -0.35, 0.82]], [0.2, 0.2, 0.13], { sides: 22, flat: 0.32 }), soft(shade(look.bill, 0.78)));
    for (const s of SIDES) mesh(head, G.sphere(0.022, 10, 8), soft(0x5a3a12), { pos: [s * 0.075, -0.115, 0.66], scale: [0.8, 0.5, 1.4], shadow: false });
    mesh(head, new THREE.ConeGeometry(0.42, 1.05, 32), paper, { pos: [0.07, 0.98, -0.06], rot: [-0.06, 0, -0.12], receive: false }); // il cappello, un foglio arrotolato
    mesh(head, G.torus(0.415, 0.025), soft(0xc3402f), { pos: [0.01, 0.47, -0.03], rot: [Math.PI / 2 - 0.06, -0.12, 0], shadow: false });
    for (const [x, y] of [[-0.02, 0.98], [0.06, 0.8], [0.0, 0.64]]) mesh(head, G.rbox(0.2, 0.03, 0.02, 0.008), soft(0xc3402f), { pos: [x + 0.05, y, 0.36 - (y - 0.47) * 0.4], rot: [-0.4, 0, y * 3], shadow: false }); // segnacci di matita rossa
    for (const [x, y, z] of [[-0.24, 0.72, 0.6], [-0.06, 0.8, 0.68], [0.14, 0.74, 0.64]]) mesh(head, limb([[x * 0.5, 0.44, 0.5], [x * 0.8, 0.58, 0.6], [x, y, z]], [0.06, 0.05, 0.01], { sides: 10, rings: 10 }), feather); // il ciuffo esce da sotto
    // maglia: colletto, scudetto, maniche corte
    mesh(torso, G.torus(0.155, 0.04), trim, { pos: [0, 0.91, 0.01], rot: [Math.PI / 2 + 0.12, 0, 0], shadow: false });
    for (const s of SIDES) mesh(torso, limb([[s * 0.13, 0.88, 0.13], [s * 0.07, 0.78, chest.front(s * 0.07, 0.78) + 0.01], [s * 0.015, 0.7, chest.front(0, 0.7) + 0.01]], [0.045, 0.04, 0.012], { sides: 10, rings: 10, flat: 0.5 }), trim, { shadow: false });
    mesh(torso, chest.patch(0.42, 0.62, () => 0.08, () => 0.24, 0.014), crest(), { shadow: false, receive: true }).userData.keep = true;
    arms.forEach((arm, i) => {
      const s = SIDES[i];
      mesh(arm, limb([[s * 0.017, -0.16, -0.01], [s * 0.01, -0.27, -0.005], [0, -0.43, 0.02]], [0.13, 0.126, 0.11], { sides: 18 }), feather);
      mesh(arm, limb([[-s * 0.05, 0.01, 0], [s * 0.02, -0.08, -0.005], [s * 0.016, -0.21, -0.013]], [0.12, 0.135, 0.15], { sides: 18 }), soft(look.shirt));
      mesh(arm, G.torus(0.142, 0.024), trim, { pos: [s * 0.016, -0.24, -0.013], rot: [Math.PI / 2, 0, 0], shadow: false });
    });
    for (const s of SIDES) { // pantaloncini con la riga, calzettoni con l'anello
      mesh(group, limb([[s * 0.12, 0.68, 0], [s * 0.15, 0.54, 0.01], [s * 0.165, 0.42, 0.015]], [0.17, 0.185, 0.19], { sides: 18 }), trim);
      mesh(group, limb([[s * 0.29, 0.66, 0], [s * 0.335, 0.54, 0.01], [s * 0.355, 0.42, 0.015]], [0.022, 0.022, 0.022], { sides: 8, rings: 8 }), soft(look.shirt), { shadow: false });
      mesh(group, limb([[s * 0.165, 0.29, 0.005], [s * 0.17, 0.14, 0]], [0.165, 0.16], { sides: 18, rings: 6 }), trim);
      mesh(group, G.torus(0.158, 0.018), soft(look.shirt), { pos: [s * 0.167, 0.24, 0.004], rot: [Math.PI / 2, 0, 0], shadow: false });
    }
    for (const [x, y] of [[-0.08, 0.85], [0.08, 0.85], [0, 0.95]]) mesh(group, limb([[x, 0.68, -0.24], [x * 1.4, 0.74, -0.45], [x * 1.2, y, -0.55]], [0.11, 0.09, 0.015], { sides: 10, rings: 10 }), feather); // coda arricciata
  },

  // Carpentiere (il cantiere): caschetto, gilet ad alta visibilità sulla maglia
  worker(c) {
    const { torso, head, arms, look } = c;
    hair(head, look.hair, { nape: 1.95, volume: 0.05, strands: 11 });
    if (look.beard) beard(head, look.hair);
    helmet(head, look.helmet ?? 0xffc62e);
    const wide = (points) => mesh(torso, body(points, 0.79).shape, soft(points.color));
    wide(Object.assign([[0.36, -0.02], [0.375, 0.12], [0.36, 0.3], [0.38, 0.5], [0.395, 0.66], [0.365, 0.77], [0.25, 0.86], [0.2, 0.875]], { color: look.vest ?? 0xff7a1a }));
    for (const y of [0.12, 0.34]) wide(Object.assign([[0.374, y], [0.386, y + 0.035], [0.374, y + 0.07]], { color: 0xf2f4d8 }));
    cuffs(arms, look.vest ?? 0xff7a1a);
    if (look.shovel) {
      mesh(arms[1], G.cyl(0.028, 0.028, 1.3, 12), soft(0x9a6a3e), { pos: [0, -0.52, 0.08] });
      mesh(arms[1], G.rbox(0.3, 0.36, 0.04, 0.03), soft(0x8b929a), { pos: [0, -1.02, 0.08] });
    }
  },

  // Enrico: ciuffo, barba, occhiali, giacca blu aperta sulla maglietta bianca
  host(c) {
    const { head, arms, torso, chest, look } = c;
    hair(head, look.hair, { volume: 0.1, strands: 9 });
    locks(head, look.hair, [
      [-0.62, 0.86, 0.3, -0.42, 0.16, 0.19], [-0.25, 0.84, 0.38, -0.45, 0.25, 0.22], [0.15, 0.84, 0.4, -0.42, 0.28, 0.22], [0.55, 0.88, 0.35, -0.36, 0.2, 0.19],
      [-0.5, 0.45, 0.7, -0.2, 0.2, 0.2], [0.5, 0.4, 0.6, 0.1, 0.18, 0.2],
    ]);
    beard(head, look.hair);
    glasses(head);
    jacket(c, { bottom: -0.05, open: 0.12, collar: false, buttons: false });
    mesh(torso, G.torus(0.145, 0.018), soft(0xe9e7e2), { pos: [0, 0.905, 0.01], rot: [Math.PI / 2 + 0.12, 0, 0], shadow: false });
    mesh(torso, G.sphere(0.03, 14, 10), soft(0xd9ab45), { pos: [0.26, 0.64, chest.front(0.26, 0.64) + 0.02], scale: [1, 1.2, 0.5] }); // spilla
    sheet(arms[1], { pos: [0.02, -0.55, 0.17], rot: [-0.75, 0.15, 0.1], board: 0x9a6a3e, w: 0.27, h: 0.36 });
  },

  // Anto&Lele: cane a due teste in giacca e cravatta
  dog(c) {
    const { group, torso, heads, arms, chest, look } = c;
    const [lele, anto] = heads;
    const fur = soft(look.skin);
    const pale = soft(look.paleFur);
    const claw = soft(0x4a3328);
    const [longHair, spikyHair] = look.heads;
    /** Ciuffo di pelo a punta da from verso to. */
    const tuft = (parent, from, to, r, color) => {
      const bow = from.map((v, k) => (v + to[k]) / 2 + (k === 1 ? 0.02 : 0));
      mesh(parent, limb([from, bow, to], [r, r * 0.8, 0.008], { sides: 10, rings: 8 }), color);
    };

    // Lele: capelli lunghi e mossi con la riga in mezzo, dietro le guance; barba brizzolata
    const brown = soft(longHair.hair);
    const light = soft(shade(longHair.hair, 1.18));
    hair(lele, longHair.hair, { front: 0.66, nape: 2.4, volume: 0.1, strands: 12 });
    for (const s of SIDES) {
      // le due bande che partono dalla riga e scendono ai lati del viso
      mesh(lele, limb([onHead(s * 0.12, 0.5, 1.08), onHead(s * 0.75, 0.72, 1.13), onHead(s * 1.12, 1.15, 1.12), onHead(s * 1.3, 1.62, 1.13), onHead(s * 1.42, 2.0, 1.2)], [0.07, 0.14, 0.13, 0.11, 0.02], { sides: 14, rings: 20 }), light);
      for (let k = 0; k < 6; k++) {
        const phi = s * (1.38 + k * 0.33);
        const inner = s > 0 && k < 3 ? 0.86 : 1; // dal lato di Anto stanno più corti
        const drop = (-0.7 - 0.08 * jitter(k + (s > 0 ? 9 : 0))) * inner;
        const [x, , z] = onHead(phi, 1.5, 1.08);
        const flick = 1.12 + 0.12 * jitter(k + 20); // la punta gira in fuori
        mesh(lele, limb([onHead(phi, 0.8, 1.02), onHead(phi, 1.3, 1.1), [x * 1.05, -0.2, z * 1.05], [x * 0.95, drop * 0.72, z * 0.98], [x * flick, drop, z * flick]], [0.12, 0.15, 0.145, 0.12, 0.012], { sides: 12, rings: 18 }), k % 2 ? brown : light);
      }
    }
    beard(lele, 0x6b5a50);
    // mento e baffi brizzolati: due strati sempre più chiari e più piccoli
    for (const [reach, from, lift, color] of [[0.95, 2.29, 0.12, 0x8f857c], [0.6, 2.36, 0.145, 0xb5ada4]])
      mesh(lele, headShell((a) => from + a * a * 0.25, () => 2.95, (phi, v) => lift + 0.015 * Math.sin(v * Math.PI), { reach, open: true }), soft(color), { shadow: false });

    // Anto: taglio corto, sfumato ai lati e a punta sopra; barba di un giorno, orecchini
    hair(anto, shade(spikyHair.hair, 0.85), { volume: 0.03, nape: 2.2, strands: 0 });
    for (let k = 0; k < 46; k++) {
      const theta = 0.05 + 0.92 * Math.sqrt(k / 46);
      const phi = ((k * 2.39996) % (Math.PI * 2)) - Math.PI;
      const up = 0.2 + 0.1 * Math.max(0, Math.cos(phi)) + 0.05 * jitter(k); // davanti più alti
      mesh(anto, lock(phi, theta, 0.05, -0.2 * theta - 0.06, up, 0.11), soft(k % 3 ? spikyHair.hair : shade(spikyHair.hair, 1.15)));
    }
    for (const s of SIDES) mesh(anto, G.sphere(0.034, 12, 8), flat(WHITE), { pos: [s * 0.625, -0.18, 0.02], shadow: false });

    // due colli con il pelo che esce dal colletto, giacca, camicia, cravatta a righe, spilla col pallone
    for (const s of SIDES) {
      mesh(torso, limb([[s * 0.06, 0.78, 0], [s * 0.2, 0.93, 0], [s * 0.38, 1.1, 0]], [0.17, 0.15, 0.15]), fur);
      for (let k = 0; k < 3; k++) tuft(torso, [s * (0.17 + 0.07 * k), 0.95, 0.1], [s * (0.2 + 0.1 * k), 0.845, 0.2 - 0.04 * k], 0.075, fur);
    }
    jacket(c, { tie: 0xb3303a, stripes: 0x35508f, bottom: 0.28 });
    cuffs(arms, WHITE);
    football(torso, 0.042, [0.26, 0.66, chest.front(0.26, 0.66) + 0.03]);

    for (const s of SIDES) {
      // zampone chiaro con tre dita e unghie, ciuffi su coscia, ginocchio e caviglia
      mesh(group, G.sphere(0.135, 22, 16), pale, { pos: [s * 0.2, HIP_Y - 0.435, 0.54], scale: [1.02, 0.68, 1.25] });
      for (const x of [-0.085, 0, 0.085]) {
        mesh(group, G.sphere(0.064, 16, 12), pale, { pos: [s * 0.2 + x, HIP_Y - 0.455, 0.675 - Math.abs(x) * 0.35], scale: [0.95, 0.95, 1.15] });
        mesh(group, new THREE.ConeGeometry(0.018, 0.06, 10), claw, { pos: [s * 0.2 + x, HIP_Y - 0.468, 0.755 - Math.abs(x) * 0.35], rot: [Math.PI / 2, 0, 0], shadow: false });
      }
      for (const a of [-1.15, -0.1, 0.95]) { // pelo del ginocchio: tre ciuffi larghi che scendono
        const [dx, dz] = [Math.sin(a) * 0.085, Math.cos(a) * 0.075];
        tuft(group, [s * 0.19 + dx, HIP_Y - 0.12, 0.43 + dz], [s * 0.19 + dx * 1.5, HIP_Y - 0.3, 0.44 + dz * 1.45], 0.1, fur);
      }
      for (let k = 0; k < 2; k++) tuft(group, [s * 0.24, HIP_Y + 0.03 - k * 0.05, 0.14 + k * 0.17], [s * 0.38, HIP_Y - 0.06 - k * 0.06, 0.1 + k * 0.17], 0.1, fur);
    }

    // coda folta che scavalca il bracciolo e gira in fuori, con la punta chiara
    const tail = new THREE.Group();
    torso.add(tail);
    const path = [[0.25, 0.1, -0.15], [0.7, 0.26, 0], [1.1, 0.34, 0.12], [1.4, 0.58, 0.16], [1.42, 0.9, 0.14], [1.58, 1.08, 0.12]];
    const thick = [0.08, 0.13, 0.19, 0.2, 0.14, 0.012];
    mesh(tail, limb(path, thick, { rings: 36, sides: 20 }), fur);
    const curve = new THREE.CatmullRomCurve3(path.map((q) => new THREE.Vector3(...q)), false, 'centripetal');
    const width = smooth(thick.map((r, k) => [k / (thick.length - 1), r]));
    const ends = [0.68, 0.76, 0.84, 0.92, 1];
    mesh(tail, limb(ends.map((u) => curve.getPoint(u).toArray()), ends.map((u) => width(u) + 0.012), { rings: 20, sides: 20 }), pale);
    // pochi ciuffi grandi lungo il bordo esterno, tutti nel verso del pelo
    for (const [u, turn, size] of [[0.36, -1, 0.1], [0.5, -1, 0.12], [0.62, -1, 0.12], [0.5, 1, 0.09], [0.66, 1, 0.1], [0.76, -1, 0.1], [0.82, 1, 0.085]]) {
      const q = curve.getPoint(u);
      const along = curve.getTangent(u);
      const out = new THREE.Vector3(-along.y, along.x, 0).normalize().multiplyScalar(turn * width(u));
      tuft(tail, q.clone().addScaledVector(out, 0.45).toArray(), q.clone().addScaledVector(out, 1.35).addScaledVector(along, 0.3).toArray(), size, u > 0.72 ? pale : fur);
    }
    football(arms[0], 0.2, [-0.03, -0.56, 0.22]);
    return { tail };
  },

  // Noomeri: nerd travestito da tiranno, corazza e mantello
  villain(c) {
    const { torso, head, arms, look } = c;
    const steel = soft(0xa3aab1);
    const bright = soft(0xcfd5da);
    const seam = soft(0x5d646c);
    const leather = soft(look.gloves);
    const cape = vinyl({ color: 0x2f8a4c, side: THREE.DoubleSide, roughness: 0.8 });
    hair(head, look.hair, { volume: 0.08, strands: 13 });
    for (let i = 0; i < 20; i++) { // arruffati: ogni ciocca va un po' per conto suo
      const theta = 0.12 + 1.35 * Math.sqrt(i / 20);
      const phi = ((i * 2.39996) % (Math.PI * 2)) - Math.PI;
      if (Math.abs(phi) < 1 && theta > 0.6) continue;
      mesh(head, lock(phi, theta, (jitter(i) - 0.5) * 0.8, 0.3 + jitter(i + 7) * 0.3, 0.3 + jitter(i + 3) * 0.14, 0.2), soft(look.hair));
    }
    locks(head, look.hair, [[-0.75, 0.72, -0.2, 0.42, 0.06, 0.17], [-0.3, 0.66, -0.22, 0.46, 0.08, 0.18], [0.12, 0.66, 0.14, 0.5, 0.08, 0.17], [0.5, 0.7, 0.22, 0.42, 0.07, 0.17], [0.9, 0.8, 0.2, 0.4, 0.06, 0.15]]);
    glasses(head);
    // corazza a petto, fascia sull'addome, cintura con borse
    const plate = body([[0.3, 0.33], [0.345, 0.36], [0.375, 0.5], [0.4, 0.66], [0.36, 0.79], [0.25, 0.87], [0.2, 0.885]], 0.8);
    mesh(torso, plate.shape, steel);
    const on = (y0, y1, l, r, lift, m) => mesh(torso, plate.patch(y0, y1, l, r, lift), m, { shadow: false, receive: true });
    on(0.37, 0.84, () => -0.006, () => 0.006, 0.006, seam);
    for (const s of SIDES) {
      const arc = (y) => s * (0.06 + 0.24 * Math.sqrt(Math.max(0, (y - 0.47) / 0.2)));
      on(0.47, 0.66, (y) => arc(y) - 0.007, (y) => arc(y) + 0.007, 0.006, seam); // pettorali
      on(0.7, 0.76, () => s * 0.2 - 0.05, () => s * 0.2 + 0.05, 0.008, bright); // riflesso
    }
    const belly = body([[0.352, 0.2], [0.362, 0.24], [0.352, 0.3], [0.36, 0.34], [0.345, 0.38]], 0.8);
    mesh(torso, belly.shape, soft(0x8b929a));
    mesh(torso, body([[0.372, 0.1], [0.378, 0.14], [0.372, 0.18]], 0.8).shape, leather);
    mesh(torso, G.rbox(0.13, 0.11, 0.03, 0.015), soft(0xc9a24a), { pos: [0, 0.14, 0.305] });
    mesh(torso, G.rbox(0.075, 0.055, 0.035, 0.01), leather, { pos: [0, 0.14, 0.31], shadow: false });
    for (const s of SIDES) {
      mesh(torso, G.rbox(0.13, 0.14, 0.08, 0.03), leather, { pos: [s * 0.25, 0.05, 0.245], rot: [0, s * 0.6, 0] });
      mesh(torso, G.rbox(0.135, 0.06, 0.09, 0.025), soft(shade(look.gloves, 0.75)), { pos: [s * 0.25, 0.1, 0.247], rot: [0, s * 0.6, 0], shadow: false });
      mesh(torso, G.sphere(0.045, 16, 12), bright, { pos: [s * 0.2, 0.82, 0.24], scale: [1, 1, 0.6] }); // fibbie del mantello
    }
    // mantello a pieghe con il colletto alto, aperto davanti
    const wrap = (open, at) => grid(72, 14, (u, v) => {
      const a = Math.PI + (u - 0.5) * 2 * (Math.PI - open(v));
      const [r, y] = at(a, v);
      return [Math.sin(a) * r, y, Math.cos(a) * r * 0.86];
    });
    mesh(torso, wrap((v) => 0.75 + v * 0.75, (a, v) => [0.3 + 0.2 * v ** 0.35 + 0.03 * v + 0.022 * v * Math.sin(a * 11), 0.89 - v * 0.95 + 0.04 * Math.sin(v * Math.PI)]), cape);
    mesh(torso, wrap((v) => 0.62 + v * 0.16, (a, v) => [0.3 + 0.42 * v ** 0.9, 0.8 + v * (0.34 + 0.08 * Math.cos(a * 2))]), cape);
    for (const [i, s] of SIDES.entries()) {
      const arm = arms[i];
      // spallaccio a lamelle, bracciale
      [[0.165, 0.02], [0.155, -0.045], [0.14, -0.105]].forEach(([r, y], k) => mesh(arm, new THREE.SphereGeometry(r, 24, 12, 0, Math.PI * 2, 0, Math.PI * 0.52), k % 2 ? soft(0x8b929a) : steel, { pos: [s * 0.015, y - 0.02, 0], rot: [0, 0, s * -0.18] }));
      mesh(arm, limb([[0, -0.27, 0.005], [0, -0.33, 0.01], [0, -0.4, 0.02]], [0.118, 0.112, 0.1], { rings: 8 }), steel);
      mesh(arm, G.torus(0.112, 0.012), bright, { pos: [0, -0.27, 0.005], rot: [Math.PI / 2, 0, 0], shadow: false });
    }
    abacus(arms[1]);
  },

  // Stanis: divo in bianco e nero, trench aperto sul cardigan, baffi e stetoscopio di scena
  star(c) {
    const { group, torso, chest, head, arms, look } = c;
    const coat = soft(look.shirt);
    const tube = soft(BLACK);
    hair(head, look.hair, { front: 0.74, volume: 0.075, strands: 15 });
    locks(head, look.hair, [[-0.62, 0.74, 0.25, -0.24, 0.1, 0.16], [-0.3, 0.7, 0.2, -0.26, 0.13, 0.17], [0.02, 0.7, 0.16, -0.27, 0.14, 0.17], [0.34, 0.72, 0.12, -0.25, 0.13, 0.17], [0.64, 0.78, 0.1, -0.22, 0.1, 0.15]]);
    moustache(head, look.hair, [0.045, 0.052, 0.014]);
    jacket(c, { shirt: 0xf0eeec, vest: 0x3d3b3d, tie: 0x232124, stripes: 0x4b484b, bottom: -0.05, open: 0.15, buttons: false });
    cuffs(arms, shade(look.shirt, 0.82));
    for (const y of [0.1, 0.24, 0.38]) mesh(torso, G.sphere(0.02, 12, 8), tube, { pos: [0.02, y, chest.front(0, y) + 0.026], scale: [1, 1, 0.5], shadow: false });
    // falde del trench, che da seduto scendono ai lati delle gambe
    for (const s of SIDES) mesh(group, limb([[s * 0.27, HIP_Y + 0.1, 0.02], [s * 0.34, HIP_Y - 0.02, 0.2], [s * 0.35, HIP_Y - 0.16, 0.34]], [0.1, 0.13, 0.11], { sides: 14, rings: 16, flat: 0.5 }), coat);
    // stetoscopio al collo
    const at = (x, y) => [x, y, chest.front(x, Math.min(y, 0.87)) + 0.06];
    mesh(torso, limb([at(-0.2, 0.42), at(-0.22, 0.6), at(-0.19, 0.8), [-0.17, 0.95, 0], [0, 0.98, -0.14], [0.17, 0.95, 0], at(0.19, 0.8), at(0.22, 0.6), at(0.2, 0.46)], Array(9).fill(0.02), { sides: 8, rings: 40 }), tube);
    mesh(torso, G.cyl(0.058, 0.05, 0.035, 24), soft(0xd3d3d6), { pos: at(0.2, 0.42), rot: [Math.PI / 2, 0, 0] });
    mesh(torso, G.torus(0.05, 0.011), tube, { pos: [0.2, 0.42, chest.front(0.2, 0.42) + 0.08], shadow: false });
  },

  // Pietro: capelli bianchi, cuffie, giacca di tweed sul maglioncino
  polemic(c) {
    const { torso, chest, head, arms, look } = c;
    const black = soft(BLACK);
    const steel = soft(0x7d7a86);
    hair(head, look.hair, { front: 0.74, volume: 0.075, strands: 15 });
    locks(head, look.hair, [[-0.6, 0.76, -0.3, -0.25, 0.1, 0.18], [-0.2, 0.74, -0.45, -0.34, 0.16, 0.21], [0.2, 0.74, -0.45, -0.34, 0.18, 0.21], [0.6, 0.78, -0.4, -0.28, 0.12, 0.18]]);
    // cuffie da telecronista con microfono
    mesh(head, limb(Array.from({ length: 9 }, (_, i) => { const a = (i / 8) * Math.PI; return [Math.cos(a) * 0.67, Math.sin(a) * 0.7 + 0.02, 0]; }), Array(9).fill(0.042), { rings: 30, flat: 1.6 }), black);
    for (const s of SIDES) {
      mesh(head, G.cyl(0.17, 0.19, 0.1, 28), black, { pos: [s * 0.67, -0.04, 0.01], rot: [0, 0, s * -Math.PI / 2] });
      mesh(head, G.torus(0.14, 0.045), soft(0x3d3945), { pos: [s * 0.61, -0.04, 0.01], rot: [0, Math.PI / 2, 0], shadow: false });
      mesh(head, G.cyl(0.09, 0.1, 0.03, 24), steel, { pos: [s * 0.73, -0.04, 0.01], rot: [0, 0, s * -Math.PI / 2] });
    }
    mesh(head, limb([[0.68, -0.12, 0.08], [0.62, -0.32, 0.38], [0.3, -0.38, 0.6]], [0.016, 0.014, 0.014], { sides: 8 }), black, { shadow: false });
    mesh(head, limb([[0.33, -0.375, 0.58], [0.25, -0.375, 0.62]], [0.05, 0.055], { rings: 5 }), black);

    jacket(c, { vest: BLACK, bottom: 0.2, lapel: 0x75652f });
    cuffs(arms, WHITE);
    // tesserino
    mesh(torso, G.rbox(0.11, 0.14, 0.012, 0.01), soft(WHITE), { pos: [0.25, 0.47, chest.front(0.25, 0.47) + 0.03], rot: [0, 0.55, 0] });
    mesh(torso, G.rbox(0.085, 0.035, 0.014, 0.005), flat(0x2c55c4), { pos: [0.25, 0.5, chest.front(0.25, 0.47) + 0.032], rot: [0, 0.55, 0], shadow: false });
    if (!look.mic) mesh(torso, G.rbox(0.03, 0.05, 0.02, 0.005), steel, { pos: [0.25, 0.555, chest.front(0.25, 0.555) + 0.03], rot: [0, 0.55, 0], shadow: false });
    // il foglietto con le prove
    if (look.hoe) hoe(arms[1]);
    else sheet(arms[1], { pos: [0, -0.55, 0.15], rot: [-0.8, 0, 0.08] });
  },
};

/** Caschetto da cantiere: calotta, costa centrale, visiera più lunga davanti. */
function helmet(head, color) {
  const shell = vinyl({ color, roughness: 0.35, side: THREE.DoubleSide });
  mesh(head, headShell(() => 0, () => 1.13, () => 0.16), shell, { receive: false });
  mesh(head, grid(56, 3, (u, v) => {
    const phi = (0.5 - u) * 2 * Math.PI;
    return onHead(phi, 1.1 + v * 0.03, 1.1 + v * (0.12 + 0.2 * Math.max(0, Math.cos(phi)) ** 2));
  }, true), shell, { receive: false });
  mesh(head, limb([-1, -0.5, 0, 0.5, 1].map((a) => onHead(a < 0 ? Math.PI : 0, Math.abs(a), 1.17)), Array(5).fill(0.05), { sides: 10, rings: 24 }), shell, { receive: false });
}

/** Occhialoni neri squadrati; dark = lenti scure che nascondono gli occhi; frame e thick = un'altra montatura. */
function glasses(head, { dark = false, frame = soft(0x1f1d22), thick = 0.02 } = {}) {
  for (const s of SIDES) {
    const lens = new THREE.Group();
    lens.position.set(s * 0.232, -0.03, 0.6);
    lens.rotation.y = s * 0.34;
    head.add(lens);
    const w = 0.185;
    const h = 0.185;
    const ring = Array.from({ length: 16 }, (_, i) => { // rettangolo stondato (superellisse)
      const a = (i / 16) * Math.PI * 2;
      const p = (v) => Math.sign(v) * Math.abs(v) ** 0.5;
      return new THREE.Vector3(p(Math.cos(a)) * w, p(Math.sin(a)) * h, 0);
    });
    mesh(lens, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(ring, true), 48, thick, 8, true), frame, { shadow: false });
    if (dark) mesh(lens, G.sphere(0.19, 28, 18), vinyl({ color: 0x08090c, roughness: 0.12 }), { scale: [1.02, 1.02, 0.3], shadow: false });
    mesh(head, limb([[s * 0.4, 0.03, 0.53], [s * 0.54, 0.02, 0.3], [s * 0.6, -0.02, 0.02]], [0.018, 0.016, 0.014], { sides: 8, rings: 10 }), frame, { shadow: false });
  }
  mesh(head, limb([[-0.06, 0.0, 0.65], [0, 0.02, 0.66], [0.06, 0.0, 0.65]], [0.016, 0.016, 0.016], { sides: 8, rings: 6 }), frame, { shadow: false });
}

function abacus(arm) {
  const g = new THREE.Group();
  g.position.set(0, -0.54, 0.2);
  g.rotation.x = 0.55;
  g.name = 'held';
  arm.add(g);
  const wood = soft(0x8a5a34);
  const brass = soft(0xc9a24a);
  for (const y of [-0.19, 0.08, 0.19]) mesh(g, G.rbox(0.56, y === 0.08 ? 0.025 : 0.05, 0.06, 0.012), wood, { pos: [0, y, 0] });
  for (const x of [-0.26, 0.26]) {
    mesh(g, G.rbox(0.05, 0.42, 0.06, 0.015), wood, { pos: [x, 0, 0] });
    for (const y of [-0.19, 0.19]) mesh(g, G.rbox(0.07, 0.07, 0.07, 0.012), brass, { pos: [x, y, 0], shadow: false });
  }
  [-0.18, -0.09, 0, 0.09, 0.18].forEach((x, i) => {
    mesh(g, G.cyl(0.007, 0.007, 0.36, 8), soft(0x3b2a20), { pos: [x, 0, 0], shadow: false });
    for (let b = 0; b < 4; b++) mesh(g, G.sphere(0.036, 14, 8), soft(0xe0a045), { pos: [x, -0.145 + b * 0.047 + (b >= i % 4 ? 0.045 : 0), 0], scale: [1, 0.62, 1], shadow: false });
    mesh(g, G.sphere(0.036, 14, 8), soft(0xb3303a), { pos: [x, i % 2 ? 0.115 : 0.145, 0], scale: [1, 0.62, 1], shadow: false });
  });
}

/** Scudetto tricolore, da cucire su maglie e tute. */
const crest = () => {
  const map = canvasTexture(128, 160, (g, w, h) => {
    const shield = (m) => { g.beginPath(); g.moveTo(m, m); g.lineTo(w - m, m); g.lineTo(w - m, h * 0.6); g.quadraticCurveTo(w - m, h * 0.84, w / 2, h - m); g.quadraticCurveTo(m, h * 0.84, m, h * 0.6); g.closePath(); };
    shield(4);
    g.fillStyle = '#d9b45a';
    g.fill();
    shield(13);
    g.clip();
    ['#1f8a4c', '#ffffff', '#cf2f36'].forEach((c, i) => { g.fillStyle = c; g.fillRect((w * i) / 3, 0, w / 3 + 1, h); });
  });
  return new THREE.MeshStandardMaterial({ map, transparent: true, roughness: 0.8 });
};

/** Personaggio animato. update(t, dt, { talking, speaking, yaw, offering, act, walk, dig }) a ogni frame. walk (0–1) = cammina (solo look.standing). dig = zappa (solo look.hoe). act (0–1) = in posa per la sigla. */
export function makeCharacter(look) {
  if (look.pair) return makePair(look);
  const group = new THREE.Group();
  const hipY = look.standing ? STAND_Y : HIP_Y;
  const torso = new THREE.Group();
  torso.position.y = hipY;
  group.add(torso);

  const bust = new THREE.Group(); // tronco, braccia e costume; la testa no
  bust.scale.set(...BUST);
  torso.add(bust);

  const cloth = (repeat) => (look.fabric === 'tweed' ? tweed(repeat) : look.stripes ? stripes(look.shirt, look.stripes) : soft(look.shirt));
  const chest = body(profile(look.belly));
  mesh(bust, chest.shape, cloth([26, 11]));
  if (!look.heads) mesh(bust, G.cyl(0.125, 0.14, 0.2, 24), soft(shade(look.skin, 0.9)), { pos: [0, 0.94, 0] });

  const pants = soft(look.pants);
  const legs = []; // solo in piedi: girano sull'anca quando cammina
  for (const s of SIDES) {
    if (look.standing) {
      const leg = new THREE.Group();
      leg.position.y = STAND_Y;
      group.add(leg);
      mesh(leg, limb([[s * 0.13, 0.04, 0], [s * 0.155, 0.4 - STAND_Y, 0.015], [s * 0.17, 0.15 - STAND_Y, 0]], [0.16, 0.155, 0.15], { sides: 18 }), pants);
      shoe(leg, look, s * 0.17, 0.012 - STAND_Y, 0.03);
      mergeStatic(leg);
      legs.push(leg);
      continue;
    }
    mesh(group, limb([[s * 0.13, HIP_Y + 0.03, -0.02], [s * 0.17, HIP_Y + 0.03, 0.24], [s * 0.18, HIP_Y - 0.05, 0.43], [s * 0.18, HIP_Y - 0.2, 0.455], [s * 0.18, HIP_Y - 0.36, 0.44]], look.heads ? [0.14, 0.195, 0.175, 0.12, 0.095] : [0.165, 0.158, 0.145, 0.122, 0.112], { sides: 18, rings: 26 }), pants);
    if (!look.heads) shoe(group, look, s * 0.18, HIP_Y - 0.515, 0.46);
  }

  const arms = SIDES.map((s) => {
    const pivot = new THREE.Group();
    pivot.position.set(s * 0.37, 0.75, 0);
    bust.add(pivot);
    mesh(pivot, limb([[-s * 0.05, 0.0, 0], [s * 0.02, -0.08, -0.005], [s * 0.015, -0.22, -0.015], [0, -0.355, 0.02]], [0.115, 0.122, 0.11, 0.098], { sides: 18 }), cloth([8, 6]));
    if (look.heads) paw(pivot, s, look);
    else hand(pivot, s, look.gloves ?? look.skin);
    return pivot;
  });

  // di solito una testa sola; con look.heads ce ne stanno due, più piccole e affiancate
  const heads = (look.heads ?? [look]).map((own, i, { length }) => {
    const head = new THREE.Group();
    head.position.y = HEAD_Y;
    head.scale.setScalar(HEAD_SIZE);
    if (length > 1) {
      head.position.x = i ? 0.51 : -0.51;
      head.scale.setScalar(0.84);
    }
    torso.add(head);
    return { head, rest: own.grin ? 1 : 0, lean: -head.position.x * 0.2, ...face(head, { ...look, ...own }) };
  });
  if (look.mic) microphone(arms[0]);
  const { tail } = OUTFITS[look.outfit]?.({ group, torso: bust, chest, head: heads[0].head, heads: heads.map((h) => h.head), arms, look }) ?? {};
  const held = arms[1].children.find((o) => o.name === 'held'); // pallottoliere, foglietto, cartellina
  const heldTilt = held?.rotation.x;
  // ogni parte rigida diventa poche mesh (una per materiale): meno draw call, stesso aspetto
  for (const part of [...arms, ...heads.map((h) => h.head)]) {
    part.children.filter((c) => c.isGroup).forEach((c) => mergeStatic(c)); // occhi, lenti, oggetti in mano
    mergeStatic(part);
  }
  if (tail) mergeStatic(tail);
  mergeStatic(bust);
  mergeStatic(group);
  if (look.ghost) { // un fantasma: pallido e trasparente. Prima si scrive solo la profondità, o si vedrebbero le parti interne
    const depth = new THREE.MeshBasicMaterial({ colorWrite: false, transparent: true });
    const parts = [];
    group.traverse((o) => { if (o.isMesh) parts.push(o); });
    for (const o of parts) {
      const skin = !o.material.map && !o.material.transparent;
      if (skin) o.add(Object.assign(new THREE.Mesh(o.geometry, depth), { renderOrder: 1 }));
      o.renderOrder = 2;
      o.castShadow = false;
      o.material = o.material.clone();
      Object.assign(o.material, { transparent: true, opacity: skin ? 0.55 : 0.85 });
      if (skin) o.material.color.lerp(new THREE.Color(0xd8ecff), 0.6);
    }
  }

  const phase = Math.random() * 10;
  let blinkAt = 1 + Math.random() * 3;
  let gesture = 0; // 0..1, sale quando il personaggio ha la parola
  let offer = 0; // 0..1, quanto porge il microfono all'altro

  function update(t, dt, { talking = false, speaking = false, yaw, offering = false, act = 0, walk = 0, dig = false }) {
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

    if (look.hoe) { // due mani sulla zappa: su piano, giù di colpo; quando parla la tiene ferma e gesticola con l'altra
      const beat = (tt * 0.55) % 1;
      const lift = dig ? (beat < 0.65 ? Math.sin((beat / 0.65) * Math.PI / 2) : Math.max(0, 1 - (beat - 0.65) / 0.12)) : 0;
      arms[1].rotation.set(-0.95 - lift * 1.05, 0, -0.3);
      if (dig) arms[0].rotation.set(-0.95 - lift * 1.05, 0, 0.42);
      torso.rotation.x += ((dig ? 0.24 - lift * 0.3 : 0) - torso.rotation.x) * (1 - Math.exp(-dt * 20));
    }

    if (walk) {
      const step = Math.sin(t * 11) * walk;
      legs.forEach((leg, i) => (leg.rotation.x = (i ? -step : step) * 0.75));
      arms.forEach((arm, i) => (arm.rotation.x = (i ? step : -step) * 0.8));
      torso.position.y += Math.abs(Math.cos(t * 11)) * 0.05 * walk;
    } else for (const leg of legs) leg.rotation.x = 0;

    // la coda scodinzola piano, di più quando parla o è in posa
    if (tail) tail.rotation.y = Math.sin(tt * (3 + 9 * act)) * (0.04 + 0.08 * gesture + 0.16 * act);
    // posa della sigla: saltello, braccio sinistro aperto, il destro alza quello che ha in mano e lo agita
    torso.position.y += act * Math.abs(Math.sin(t * Math.PI * 2.2)) * 0.09;
    const pose = (part, axis, to) => (part.rotation[axis] += (to - part.rotation[axis]) * act);
    const shake = Math.sin(t * 14) * 0.14;
    pose(arms[0], 'x', look.mic ? -1.45 : -0.9);
    pose(arms[0], 'z', look.mic ? 0.12 : -0.75);
    pose(arms[1], 'x', -1.75 + shake);
    pose(arms[1], 'z', 0.5);
    if (held) held.rotation.x = heldTilt + act * 1.35;

    const closed = t > blinkAt && t < blinkAt + 0.12;
    const turn = Math.floor(tt / 1.6) % heads.length; // con due teste si rubano la parola a vicenda
    heads.forEach(({ head, rest, lean, eyes, mouths }, i) => {
      head.rotation.y += (yaw * 0.65 - head.rotation.y) * k;
      head.rotation.x = gesture * Math.sin(tt * 5.5 + i) * 0.07;
      head.rotation.z = lean + Math.sin(tt * 1.1 + i) * 0.03 + gesture * Math.sin(tt * 3 + i) * 0.05;
      // bocca solo mentre il testo si scrive
      const open = speaking && i === turn ? [1, 2, 1, 0][Math.floor(tt * 11) % 4] : act > 0.5 ? 2 : rest;
      mouths.forEach((m, n) => (m.visible = n === open));
      eyes.forEach(([opened, shut]) => {
        opened.visible = !closed;
        shut.visible = closed;
      });
    });
    if (t > blinkAt + 0.12) blinkAt = t + 2 + Math.random() * 3.5;
  }

  return { group, update };
}

/** Due personaggi che si muovono come uno: si dividono le battute, il microfono ce l'ha il primo. */
function makePair({ pair, mic, ...shared }) {
  const group = new THREE.Group();
  const both = pair.map((own, i) => {
    const c = makeCharacter({ ...shared, ...own, mic: mic && !i });
    c.group.position.x = i ? 0.68 : -0.68;
    group.add(c.group);
    return c;
  });
  return { group, update(t, dt, moves) {
    // among = si parlano fra loro: 0 o 1 è chi dei due ha la parola, -1 nessuno
    const { among = null } = moves;
    const turn = among ?? Math.floor(t / 1.8) % 2;
    both.forEach((c, i) => {
      const mine = i === turn;
      c.update(t, dt, { ...moves, talking: mine && (among !== null || moves.talking), speaking: mine && (among !== null || moves.speaking), yaw: among === null ? moves.yaw : i ? -0.8 : 0.8 });
    });
  } };
}
