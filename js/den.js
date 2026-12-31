import * as THREE from 'three';
import { std, flat, soft, mesh, G, canvasTexture, mergeStatic } from './toon.js';
import { label, plate } from './garden.js';
import { glowMap } from './luminarie.js';
import { limb, grid } from './sculpt.js';
import { armchair, heading } from './studio.js';
import { at, noise, seasonScreen } from './village.js';

// La casa: una casetta in sezione, come quelle delle bambole, di sera e sotto la neve. Da sinistra: l'ingresso coi portieri,
// la camera del coinquilino, la dispensa sopra la panchina, il tappeto davanti alla finestra sullo stadio, il tavolo dell'asta col proiettore, la cucina.
const HALF = 12; // mezza larghezza
const [BACK, FRONT] = [-5, 3.6];
const [EAVE, RIDGE] = [4.8, 8.4];
const roof = (x) => RIDGE - (Math.abs(x) * (RIDGE - EAVE)) / HALF;
const SNOW_Y = -0.75; // il giardino
const DOOR = { x: -10.3, w: 1.9, h: 3.1 };
const ROOM = { x: -7.35, w: 1.6, h: 2.95 }; // la porta del coinquilino
const LARDER = { x: -4.6, w: 2.3 };
const WINDOW = { w: 5.2, y0: 0.5, y1: 5.2 };
const SCREEN = { x: 6.1, y: 4, w: 3.1, h: 2.13 };
const TABLE = { x: 6, z: -1.7, w: 3.1, y: 0.98 };
const COUNTER = { x: 9.35, w: 2.2, y: 1.12 };
const FRIDGE = { x: 11.18, w: 1.3, h: 2.95 };
export const SOFA = { x: 2.75, z: -1.7, turn: -0.3 }; // dove siede chi ha la poltrona
export const BENCH = { x: LARDER.x, z: -3.75 };

const WALL = std(0x5f8587, 0.95);
const PANEL = std(0x3d5f66, 0.85);
const WOOD = std(0xb9824f, 0.7);
const DARKWOOD = std(0x7c5232, 0.75);
const WHITE = std(0xf4efe4, 0.75);
const IRON = std(0x2b2e36, 0.5, 0.4);
const BRASS = std(0xd9ab45, 0.3, 0.7);
const BLUE = std(0x3f7fb5, 0.75);
const SNOW = std(0xe9f1fb, 0.95);
const AMBER = 0xffb45e;

const v = (...p) => new THREE.Vector3(...p);
const box = (parent, w, h, d, material, x, y, z, r = 0.04) => mesh(parent, G.rbox(w, h, d, r), material, { pos: [x, y, z] });

/** Assi di legno; repeat = quante volte si ripete il disegno. */
const planks = (repeat, tones) => canvasTexture(512, 512, (g, w) => {
  for (let r = 0; r < 4; r++) for (let i = 0; i < 2; i++) {
    const [x, y] = [((i + (r % 2) / 2) * w) / 2, (r * w) / 4];
    g.fillStyle = tones[(r * 2 + i * 3) % tones.length];
    for (const dx of [0, -w]) g.fillRect(x + dx, y, w / 2, w / 4);
    g.strokeStyle = 'rgba(70,38,16,.16)';
    g.lineWidth = 3;
    for (let k = 0; k < 4; k++) for (const dx of [0, -w]) { g.beginPath(); g.moveTo(x + dx + 12, y + 20 + k * 28); g.quadraticCurveTo(x + dx + w / 4, y + 12 + k * 28 + noise(r + i + k) * 16, x + dx + w / 2 - 12, y + 20 + k * 28); g.stroke(); }
    g.fillStyle = 'rgba(60,30,12,.5)';
    for (const dx of [0, -w]) { g.fillRect(x + dx, y, 4, w / 4); g.fillRect(x + dx, y, w / 2, 4); }
  }
}, { repeat });

/** Lo stadio di notte: gli archi di mattoni, la torre, i fari (uno è rimasto acceso), la neve sul tetto. */
const stadium = () => canvasTexture(2048, 1024, (g, w, h) => {
  const ground = h - 40;
  const arch = (x, y, aw, ah, color) => { g.fillStyle = color; g.beginPath(); g.moveTo(x, y); g.lineTo(x, y - ah + aw / 2); g.arc(x + aw / 2, y - ah + aw / 2, aw / 2, Math.PI, 0); g.lineTo(x + aw, y); g.fill(); };
  g.fillStyle = '#6b3f4a';
  g.fillRect(130, ground - 330, w - 260, 330);
  g.fillStyle = '#7d4b52';
  g.fillRect(130, ground - 330, w - 260, 26);
  g.fillRect(130, ground - 178, w - 260, 16);
  for (let i = 0; i < 20; i++) {
    const x = 160 + i * 88;
    arch(x, ground, 58, 138, i % 5 === 2 ? '#ffc468' : '#3a2a44');
    arch(x + 6, ground - 184, 46, 104, noise(i) > 0.72 ? '#ffd892' : '#33263f');
  }
  // la torre
  g.fillStyle = '#8d5759';
  g.fillRect(930, ground - 700, 190, 700);
  for (let r = 0; r < 4; r++) for (const x of [956, 1040]) arch(x, ground - 380 + 0 - r * 78, 54, 62, r === 3 ? '#ffd892' : '#3a2a44');
  arch(975, ground, 100, 220, '#ffcf80');
  g.fillStyle = '#eef4fd';
  g.beginPath(); g.roundRect(915, ground - 722, 220, 34, 16); g.fill();
  g.beginPath(); g.moveTo(130, ground - 326); // neve sul bordo delle tribune
  for (let x = 130; x <= w - 130; x += 44) g.quadraticCurveTo(x + 22, ground - 352 - noise(x) * 16, Math.min(x + 44, w - 130), ground - 326);
  g.fill();
  g.strokeStyle = '#4a4a66'; // i pali dei fari
  g.lineWidth = 12;
  [250, 640, 1400, 1790].forEach((x, i) => {
    g.beginPath(); g.moveTo(x, ground - 330); g.lineTo(x, 150); g.stroke();
    g.fillStyle = '#3b3b58';
    g.fillRect(x - 74, 92, 148, 74);
    for (let k = 0; k < 8; k++) { g.fillStyle = i === 1 ? '#fffbe2' : '#6d6f92'; g.beginPath(); g.arc(x - 54 + (k % 4) * 36, 112 + Math.floor(k / 4) * 34, 13, 0, 7); g.fill(); }
  });
});

/** La sera: blu in alto, viola dove finisce, i colli innevati col santuario e il portico acceso. */
const evening = () => canvasTexture(2048, 1024, (g, w, h) => {
  const air = g.createLinearGradient(0, 0, 0, h);
  [[0, '#0d1534'], [0.5, '#24305f'], [0.8, '#4d4a80'], [1, '#76608f']].forEach(([k, c]) => air.addColorStop(k, c));
  g.fillStyle = air;
  g.fillRect(0, 0, w, h);
  for (let i = 0; i < 160; i++) { g.fillStyle = `rgba(255,255,255,${0.25 + noise(i) * 0.6})`; g.beginPath(); g.arc(noise(i + 200) * w, noise(i + 400) * h * 0.6, 1 + noise(i + 600) * 1.6, 0, 7); g.fill(); }
  const hill = (color, base, bumps) => { g.fillStyle = color; g.beginPath(); g.moveTo(0, h); for (let x = 0; x <= w; x += 16) g.lineTo(x, base - bumps.reduce((s, [c, r, a]) => s + a * Math.exp(-(((x - c) / r) ** 2)), 0)); g.lineTo(w, h); g.fill(); };
  hill('#5b6596', h - 130, [[330, 260, 210], [900, 300, 60], [1500, 420, 120], [1950, 200, 80]]);
  hill('#8794c0', h - 70, [[120, 220, 90], [760, 300, 60], [1250, 260, 70], [1800, 300, 110]]);
  g.fillStyle = '#e9a86a'; // il santuario
  g.fillRect(296, h - 368, 68, 36);
  g.beginPath(); g.arc(330, h - 366, 24, Math.PI, 0); g.fill();
  g.fillRect(327, h - 408, 6, 20);
  g.fillStyle = '#ffd38a';
  for (let i = 0; i < 26; i++) g.fillRect(372 + i * 13, h - 336 + (i / 26) ** 1.3 * 190 + Math.sin(i) * 4, 6, 7);
});

function shell(parent) {
  // muro di fondo, col buco della finestra
  const s = new THREE.Shape([[-HALF, 0], [HALF, 0], [HALF, EAVE + 0.2], [0, RIDGE + 0.2], [-HALF, EAVE + 0.2]].map((p) => new THREE.Vector2(...p)));
  s.holes.push(new THREE.Path([[-WINDOW.w / 2, WINDOW.y0], [-WINDOW.w / 2, WINDOW.y1], [WINDOW.w / 2, WINDOW.y1], [WINDOW.w / 2, WINDOW.y0]].map((p) => new THREE.Vector2(...p))));
  mesh(parent, new THREE.ExtrudeGeometry(s, { depth: 0.3, bevelEnabled: false }), WALL, { pos: [0, 0, BACK - 0.3] });
  for (const k of [-1, 1]) {
    const w = HALF - WINDOW.w / 2;
    box(parent, w, 1.15, 0.08, PANEL, k * (WINDOW.w / 2 + w / 2), 0.57, BACK + 0.03, 0.01);
    box(parent, w, 0.08, 0.14, DARKWOOD, k * (WINDOW.w / 2 + w / 2), 1.18, BACK + 0.05, 0.02);
    for (let i = 0; i < 14; i++) box(parent, 0.04, 1.1, 0.1, DARKWOOD, k * (WINDOW.w / 2 + 0.35 + i * 0.68), 0.57, BACK + 0.04, 0.01);
    mesh(parent, G.rbox(0.3, EAVE, FRONT - BACK + 0.3, 0.03), WALL, { pos: [k * (HALF + 0.15), EAVE / 2, (FRONT + BACK) / 2 - 0.15], shadow: false, receive: true });
    box(parent, 0.34, EAVE, 0.3, DARKWOOD, k * (HALF + 0.15), EAVE / 2, FRONT + 0.05);
    // tetto: assi, travi, neve sopra e ghiaccioli davanti. Non fa ombra, o dentro sarebbe buio
    const slope = at(parent, k * (HALF / 2 + 0.35), (EAVE + RIDGE) / 2 - 0.1, 0);
    slope.rotation.z = -k * Math.atan2(RIDGE - EAVE, HALF);
    const len = Math.hypot(HALF, RIDGE - EAVE) + 0.95;
    const depth = FRONT - BACK + 0.9;
    const cut = (w, h, d, material, x, y, z, r = 0.04) => mesh(slope, G.rbox(w, h, d, r), material, { pos: [x, y, z], shadow: false, receive: true });
    cut(len, 0.2, depth, WOOD, 0, 0.2, (FRONT + BACK) / 2);
    cut(len + 0.1, 0.5, depth - 0.1, SNOW, 0, 0.5, (FRONT + BACK) / 2, 0.22);
    cut(len, 0.34, 0.16, DARKWOOD, 0, 0.14, FRONT + 0.45);
    for (const z of [-3.6, -1.4, 0.8]) cut(len, 0.22, 0.24, DARKWOOD, 0, 0.02, z);
    for (let i = 0; i < 22; i++) mesh(slope, new THREE.ConeGeometry(0.05, 0.16 + noise(i + k) * 0.3, 8), SNOW, { pos: [-len / 2 + 0.3 + i * 0.6, -0.1 - noise(i + k) * 0.14, FRONT + 0.47], rot: [Math.PI, 0, -k * 0.29], shadow: false });
  }
  mesh(parent, G.rbox(0.3, 0.36, FRONT - BACK + 0.7, 0.04), DARKWOOD, { pos: [0, RIDGE - 0.1, (FRONT + BACK) / 2], shadow: false, receive: true });
  mesh(parent, G.rbox(1.4, 1.9, 1.2, 0.05), std(0x8a4a3c, 0.95), { pos: [-6.4, 7.9, -3], shadow: false }); // comignolo
  mesh(parent, G.rbox(1.6, 0.35, 1.4, 0.14), SNOW, { pos: [-6.4, 8.95, -3], shadow: false });
  // pavimento e basamento
  const floor = new THREE.MeshStandardMaterial({ map: planks([7, 5], ['#c08a55', '#b57d49', '#c99462', '#ab7341']), roughness: 0.6 });
  mesh(parent, new THREE.PlaneGeometry(HALF * 2, FRONT - BACK + 0.3), floor, { rot: [-Math.PI / 2, 0, 0], pos: [0, 0, (FRONT + BACK) / 2 + 0.15] }).castShadow = false;
  box(parent, HALF * 2 + 0.6, 0.3, 0.3, DARKWOOD, 0, -0.16, FRONT + 0.25);
  box(parent, HALF * 2 + 0.4, 0.6, 0.3, std(0x77727c, 0.95), 0, -0.55, FRONT + 0.15);
}

function outside(parent) {
  mesh(parent, new THREE.PlaneGeometry(170, 85), new THREE.MeshBasicMaterial({ map: evening(), toneMapped: false }), { pos: [0, 26, -75], shadow: false });
  plate(parent, stadium(), 19, 9.5, [0.2, 3.6, -44]).material.transparent = true;
  mesh(parent, new THREE.PlaneGeometry(200, 100), SNOW, { rot: [-Math.PI / 2, 0, 0], pos: [0, SNOW_Y, -38], shadow: false, receive: true });
  for (let i = 0; i < 16; i++) mesh(parent, G.sphere(1, 20, 12), SNOW, { pos: [-13 + i * 1.75, SNOW_Y - 0.1, FRONT + 0.7 + noise(i) * 0.5], scale: [1.4, 0.3 + noise(i + 4) * 0.25, 0.7], shadow: false });
  const fir = (x, z, k) => {
    const g = at(parent, x, SNOW_Y, z);
    g.scale.setScalar(k);
    mesh(g, G.cyl(0.16, 0.2, 0.7, 10), DARKWOOD, { pos: [0, 0.35, 0], shadow: false });
    for (let i = 0; i < 4; i++) {
      mesh(g, new THREE.ConeGeometry(1.35 - i * 0.28, 1.4, 18), std(0x2f5a57, 0.95), { pos: [0, 1.2 + i * 0.75, 0], shadow: false });
      mesh(g, new THREE.ConeGeometry(0.95 - i * 0.2, 0.75, 18), SNOW, { pos: [0, 1.56 + i * 0.75, 0], shadow: false });
    }
  };
  [[-15.2, -3, 1.35], [-17.6, -8, 1.8], [15.2, -4, 1.5], [18, -9, 1.9], [-6.5, -19, 1.2], [7.2, -22, 1.4]].forEach((p) => fir(...p));
  // il terrazzino: ringhiera con la neve, due sedie, un posacenere
  box(parent, WINDOW.w + 1.6, 0.2, 2.6, std(0x8b8790, 0.95), 0, -0.1, BACK - 1.7);
  box(parent, WINDOW.w + 1.5, 0.1, 2.4, SNOW, 0, 0.03, BACK - 1.75, 0.05);
  for (let i = 0; i <= 20; i++) mesh(parent, G.cyl(0.03, 0.03, 1.2, 6), IRON, { pos: [-3.3 + i * 0.33, 0.6, BACK - 2.85], shadow: false });
  box(parent, 6.8, 0.07, 0.1, IRON, 0, 1.2, BACK - 2.85, 0.02);
  box(parent, 6.75, 0.12, 0.16, SNOW, 0, 1.28, BACK - 2.85, 0.06);
  for (const s of [-1, 1]) {
    const c = at(parent, s * 1.5, 0, BACK - 1.6, -s * 0.5);
    for (const [x, z] of [[-0.3, -0.3], [0.3, -0.3], [-0.3, 0.3], [0.3, 0.3]]) mesh(c, G.cyl(0.03, 0.03, z < 0 ? 1.5 : 0.7, 6), WHITE, { pos: [x, z < 0 ? 0.75 : 0.35, z] });
    box(c, 0.72, 0.06, 0.7, WHITE, 0, 0.7, 0);
    box(c, 0.66, 0.16, 0.62, SNOW, 0, 0.79, 0, 0.08);
    box(c, 0.68, 0.4, 0.05, WHITE, 0, 1.3, -0.3);
  }
}

/** Una porta di legno nella sua cornice; ritorna il gruppo. */
function door(parent, { x, w, h }, material) {
  const g = at(parent, x, 0, BACK + 0.06);
  box(g, w + 0.3, h + 0.16, 0.12, DARKWOOD, 0, h / 2 + 0.08, 0);
  box(g, w, h, 0.16, material, 0, h / 2, 0.02);
  mesh(g, G.sphere(0.08), BRASS, { pos: [w / 2 - 0.2, 1.35, 0.16] });
  return g;
}

function hall(parent, { insegna, zerbino }) {
  const g = door(parent, DOOR, BLUE);
  mesh(g, G.cyl(0.42, 0.42, 0.06, 36), WHITE, { pos: [0, 2.3, 0.11], rot: [Math.PI / 2, 0, 0] });
  mesh(g, G.cyl(0.35, 0.35, 0.07, 36), flat(0x35457c), { pos: [0, 2.3, 0.115], rot: [Math.PI / 2, 0, 0], shadow: false });
  box(g, 0.05, 0.72, 0.08, WHITE, 0, 2.3, 0.13, 0.01);
  box(g, 0.72, 0.05, 0.08, WHITE, 0, 2.3, 0.13, 0.01);
  box(g, 2.7, 0.62, 0.1, DARKWOOD, 0, 3.72, 0.02);
  plate(g, label(1000, 200, insegna, { bg: '#7c5232', fg: '#ffe9c2', size: 128 }), 2.55, 0.51, [0, 3.72, 0.075]);
  box(parent, 2.3, 0.05, 1.05, std(0x8a5a3a, 1), DOOR.x, 0.03, -3.2, 0.02);
  plate(parent, label(900, 380, zerbino, { bg: '#a9744a', fg: '#4a2c18', size: 118 }), 2.15, 0.92, [DOOR.x, 0.062, -3.2], [-Math.PI / 2, 0, 0]);
  // appendiabiti coi cappotti, e le pantofole per gli ospiti
  const rail = at(parent, HALF - 24 + 0.12, 0, -1.6, Math.PI / 2);
  box(rail, 3.2, 0.14, 0.1, DARKWOOD, 0, 2.95, 0);
  [0x8c3b32, 0x3f7fb5, 0xd8a13c, 0x4a525c].forEach((c, i) => mesh(rail, limb([[-1.15 + i * 0.77, 2.85, 0.16], [-1.15 + i * 0.77, 2.3, 0.2], [-1.15 + i * 0.77, 1.35, 0.2]], [0.13, 0.3, 0.36], { sides: 16, flat: 0.55 }), std(c, 0.9)));
  const felt = [0xc9563c, 0x3f7fb5, 0xe0a93c, 0x5f8f62, 0x8a5a9a, 0xd98aa0, 0x4a525c];
  felt.forEach((c, i) => [-0.1, 0.1].forEach((d) => {
    const [x, z] = [-8.95 + i * 0.44 + d, -4.25 + (i % 2) * 0.09];
    mesh(parent, limb([[x, 0.07, z - 0.14], [x, 0.09, z + 0.04], [x, 0.07, z + 0.2]], [0.075, 0.09, 0.075], { sides: 12, rings: 8 }), std(c, 0.95));
  }));
}

/** La dispensa: i vasetti coi gol di chi stava in panchina. E sotto, la panchina. */
function larder(parent) {
  const g = at(parent, LARDER.x, 0, BACK + 0.35);
  for (const s of [-1, 1]) box(g, 0.1, 3, 0.55, DARKWOOD, s * (LARDER.w / 2), 4.15, 0);
  for (let r = 0; r < 3; r++) {
    box(g, LARDER.w, 0.08, 0.6, WOOD, 0, 2.85 + r * 0.9, 0);
    for (let i = 0; i < 5; i++) {
      const [x, big] = [-0.88 + i * 0.44, r === 0 && i === 4];
      const [w, h] = big ? [0.21, 0.62] : [0.15, 0.36 + noise(i + r * 5) * 0.1];
      mesh(g, G.cyl(w, w, h, 20), std([0xd9803c, 0xb8433a, 0xe2b04a, 0x7f9a4c][(i + r) % 4], 0.2), { pos: [x, 2.89 + r * 0.9 + h / 2, 0.05] });
      mesh(g, G.cyl(w * 0.95, w * 1.02, 0.08, 20), [WHITE, BLUE, BRASS][(i + r) % 3], { pos: [x, 2.93 + r * 0.9 + h, 0.05] });
      mesh(g, G.sphere(0.07, 12, 8), WHITE, { pos: [x, 2.89 + r * 0.9 + h / 2, 0.05 + w * 0.8], scale: [1, 1, 0.4], shadow: false }); // un palloncino sott'olio
    }
  }
  const b = at(parent, BENCH.x, 0, BENCH.z);
  for (const z of [-0.2, 0.06, 0.32]) box(b, 2.5, 0.08, 0.22, WOOD, 0, 0.42, z);
  for (const y of [0.85, 1.15]) box(b, 2.5, 0.2, 0.07, WOOD, 0, y, -0.36);
  for (const x of [-1, 1]) { box(b, 0.1, 0.42, 0.6, IRON, x, 0.2, 0.05); box(b, 0.08, 1, 0.08, IRON, x, 0.8, -0.42); }
  mesh(b, G.sphere(0.3, 20, 14), std(0xd8a13c, 0.95), { pos: [0.75, 0.72, -0.08], scale: [1, 0.9, 0.45], rot: [-0.3, 0, 0.2] });
}

function lounge(parent) {
  const { w, y0, y1 } = WINDOW;
  const h = y1 - y0;
  // finestra: telaio, montanti, davanzale con un cuscino, tende
  for (const s of [-1, 1]) box(parent, 0.2, h + 0.4, 0.46, WHITE, s * (w / 2), (y0 + y1) / 2, BACK - 0.05);
  box(parent, w + 0.4, 0.2, 0.46, WHITE, 0, y1 + 0.05, BACK - 0.05);
  for (const x of [-w / 6, w / 6]) box(parent, 0.1, h, 0.12, WHITE, x, (y0 + y1) / 2, BACK - 0.1, 0.02);
  box(parent, w, 0.09, 0.12, WHITE, 0, y1 - 1.25, BACK - 0.1, 0.02);
  box(parent, w + 0.5, 0.5, 0.95, WOOD, 0, 0.25, BACK + 0.4);
  box(parent, w + 0.1, 0.2, 0.85, std(0xc9563c, 0.95), 0, 0.58, BACK + 0.4, 0.09);
  [[-2, 0x3f7fb5], [2.05, 0xe0a93c]].forEach(([x, c]) => mesh(parent, G.sphere(0.42, 22, 14), std(c, 0.95), { pos: [x, 0.98, BACK + 0.25], scale: [1, 0.85, 0.42], rot: [-0.25, 0, x * 0.08] }));
  mesh(parent, G.cyl(0.05, 0.05, w + 2.1, 12), BRASS, { pos: [0, y1 + 0.42, BACK + 0.28], rot: [0, 0, Math.PI / 2] });
  const cloth = new THREE.MeshStandardMaterial({ color: 0xd89a3a, roughness: 0.95, side: THREE.DoubleSide });
  for (const s of [-1, 1]) mesh(parent, grid(40, 12, (a, b) => {
    const pinch = 1 - 0.42 * Math.exp(-(((b - 0.62) / 0.2) ** 2)); // legate a metà
    return [s * (w / 2 + 0.75 - (1 - a) * 1.05 * pinch), y1 + 0.4 - b * (h + 0.35), BACK + 0.3 + Math.sin(a * 26) * 0.06];
  }), cloth);
  // tappeto a cerchi
  mesh(parent, G.cyl(2.75, 2.75, 0.05, 72), new THREE.MeshStandardMaterial({ roughness: 1, map: canvasTexture(512, 512, (g, c) => {
    ['#a8452f', '#efe3cb', '#3f6f86', '#efe3cb', '#d89a3a', '#a8452f', '#efe3cb', '#3f6f86'].forEach((color, i) => { g.fillStyle = color; g.beginPath(); g.arc(c / 2, c / 2, (c / 2) * (1 - [0, 0.07, 0.12, 0.3, 0.35, 0.52, 0.72, 0.77][i]), 0, 7); g.fill(); });
  }) }), { pos: [0.1, 0.03, -0.3], scale: [1, 1, 0.72] });
  // stufa di ghisa col tubo che esce dal tetto
  const f = at(parent, 3.85, 0, -4.05, -0.12);
  box(f, 1.25, 1.35, 0.9, IRON, 0, 0.95, 0, 0.12);
  box(f, 1.4, 0.12, 1.02, IRON, 0, 1.66, 0);
  for (const x of [-0.45, 0.45]) mesh(f, G.cyl(0.07, 0.05, 0.3, 10), IRON, { pos: [x, 0.15, 0.25] });
  box(f, 0.92, 0.75, 0.06, BRASS, 0, 0.98, 0.45, 0.06);
  mesh(f, G.cyl(0.16, 0.16, 6, 20), IRON, { pos: [0, 4.6, -0.15] });
  for (let i = 0; i < 5; i++) mesh(parent, G.cyl(0.13, 0.13, 0.75, 12), i % 2 ? WOOD : DARKWOOD, { pos: [2.95 - (i % 3) * 0.02, 0.62 + (i > 2 ? 0.24 : 0) - 0.48, -3.6 + (i % 3) * 0.27 + (i > 2 ? 0.13 : 0)], rot: [0, 0, Math.PI / 2] });
  armchair(at(parent, SOFA.x, 0, SOFA.z, SOFA.turn), { color: 0x2f6a94, soft: 0x4a8fbf });
  // lampada a stelo e pianta, accanto a chi sta zitto
  const l = at(parent, -3, 0, -3.5);
  mesh(l, G.cyl(0.3, 0.34, 0.06, 28), BRASS, { pos: [0, 0.03, 0] });
  mesh(l, G.cyl(0.03, 0.03, 2.9, 10), BRASS, { pos: [0, 1.5, 0] });
  mesh(l, new THREE.CylinderGeometry(0.3, 0.55, 0.62, 32, 1, true), new THREE.MeshBasicMaterial({ color: 0xffd793, side: THREE.DoubleSide, toneMapped: false }), { pos: [0, 3.05, 0], shadow: false });
}

/** Il tavolo rimasto come la sera dell'asta: cartoni, carta e penna, tazze, il computer ancora in chiamata, il proiettore. */
function auction(parent, chiamata) {
  const { x, z, w, y } = TABLE;
  const g = at(parent, x, 0, z);
  box(g, w, 0.12, 1.5, WOOD, 0, y - 0.06, 0);
  for (const a of [-1, 1]) for (const b of [-0.55, 0.55]) box(g, 0.13, y - 0.1, 0.13, DARKWOOD, a * (w / 2 - 0.2), (y - 0.1) / 2, b);
  for (const [a, b] of [[-0.85, 1.15], [0.75, 1.2]]) { // sgabelli
    mesh(g, G.cyl(0.32, 0.32, 0.09, 28), WOOD, { pos: [a, 0.6, b] });
    for (let i = 0; i < 3; i++) mesh(g, G.cyl(0.035, 0.045, 0.6, 8), DARKWOOD, { pos: [a + Math.sin(i * 2.1) * 0.2, 0.3, b + Math.cos(i * 2.1) * 0.2] });
  }
  const card = std(0xc9a273, 0.95); // cartoni della pizza
  for (let i = 0; i < 3; i++) mesh(g, G.rbox(0.82, 0.08, 0.82, 0.015), card, { pos: [-1.02, y + 0.045 + i * 0.085, -0.12], rot: [0, 0.1 - i * 0.13, 0] });
  mesh(g, new THREE.CylinderGeometry(0.34, 0.34, 0.03, 24, 1, false, 0.4, 0.75), std(0xe9b04a, 0.7), { pos: [-1.05, y + 0.27, -0.2], rot: [0, 0.6, 0] });
  // computer aperto, girato verso di noi
  box(g, 0.86, 0.04, 0.56, std(0xb9c0c6, 0.4, 0.5), 0.1, y + 0.02, 0.02, 0.01);
  mesh(g, G.rbox(0.86, 0.58, 0.04, 0.01), std(0xb9c0c6, 0.4, 0.5), { pos: [0.1, y + 0.33, -0.3], rot: [-0.18, 0, 0] });
  plate(g, canvasTexture(480, 320, (c, cw, ch) => {
    c.fillStyle = '#1b2745';
    c.fillRect(0, 0, cw, ch);
    c.fillStyle = '#4a8fbf';
    c.beginPath(); c.arc(cw / 2, 116, 62, 0, 7); c.fill();
    c.fillStyle = '#fff';
    c.textAlign = 'center';
    c.font = heading(78);
    c.fillText(chiamata[0], cw / 2, 144);
    c.font = heading(44);
    c.fillText(chiamata, cw / 2, 232);
    c.fillStyle = '#8fe0a0';
    c.font = heading(30);
    c.fillText('in chiamata', cw / 2, 276);
  }), 0.79, 0.52, [0.1, y + 0.33, -0.275], [-0.18, 0, 0]);
  for (let i = 0; i < 3; i++) mesh(g, G.rbox(0.36, 0.008, 0.48, 0.002), WHITE, { pos: [0.72 + i * 0.07, y + 0.01 + i * 0.008, 0.38], rot: [0, 0.3 - i * 0.24, 0] });
  mesh(g, limb([[0.72, y + 0.05, 0.3], [0.98, y + 0.05, 0.48]], [0.018, 0.018], { sides: 8, rings: 2 }), BLUE);
  for (const [a, b, c] of [[-0.42, 0.42, BLUE], [1.3, 0.02, std(0xc9563c, 0.8)]]) mesh(g, G.cyl(0.1, 0.09, 0.2, 20), c, { pos: [a, y + 0.1, b] });
  box(g, 0.46, 0.2, 0.42, IRON, 1.15, y + 0.12, -0.45, 0.05); // proiettore
  mesh(g, G.cyl(0.09, 0.09, 0.1, 20), BRASS, { pos: [1.15, y + 0.13, -0.68], rot: [Math.PI / 2, 0, 0] });
  // il telo
  box(parent, SCREEN.w + 0.3, 0.14, 0.14, IRON, SCREEN.x, SCREEN.y + SCREEN.h / 2 + 0.12, BACK + 0.14);
  box(parent, SCREEN.w + 0.16, SCREEN.h + 0.16, 0.04, WHITE, SCREEN.x, SCREEN.y, BACK + 0.1, 0.01);
}

function cornetto(parent, x, y, z, turn, material) {
  const g = at(parent, x, y, z, turn);
  mesh(g, limb([[-0.17, 0, 0.07], [-0.1, 0.02, -0.02], [0, 0.03, -0.05], [0.1, 0.02, -0.02], [0.17, 0, 0.07]], [0.025, 0.06, 0.08, 0.06, 0.025], { sides: 10, rings: 14 }), material);
}

function kitchen(parent, comunicati) {
  const { x, w, y } = COUNTER;
  const g = at(parent, x, 0, BACK + 0.65);
  box(g, w, y - 0.1, 1.1, WHITE, 0, (y - 0.1) / 2, 0);
  box(g, w + 0.1, 0.1, 1.2, WOOD, 0, y - 0.05, 0);
  for (const a of [-0.55, 0.55]) { box(g, 0.94, 0.78, 0.04, PANEL, a, 0.52, 0.56); mesh(g, G.sphere(0.04), BRASS, { pos: [a - Math.sign(a) * 0.36, 0.75, 0.6] }); }
  // vassoio dei cornetti
  box(g, 1.15, 0.04, 0.7, BRASS, -0.45, y + 0.03, 0.15, 0.02);
  const [baked, pale] = [std(0xd08a3a, 0.6), std(0xefcf9a, 0.8)];
  for (let i = 0; i < 6; i++) cornetto(g, -0.8 + (i % 3) * 0.35, y + 0.1, i < 3 ? 0.02 : 0.32, i, i === 4 ? pale : baked);
  // fornello e moka
  box(g, 0.68, 0.05, 0.7, IRON, 0.68, y + 0.02, 0.05, 0.02);
  mesh(g, G.torus(0.13, 0.02), flat(0x5fa8ff), { pos: [0.68, y + 0.07, 0.1], rot: [Math.PI / 2, 0, 0], shadow: false });
  const steel = std(0xc3cad0, 0.3, 0.7);
  mesh(g, new THREE.CylinderGeometry(0.12, 0.16, 0.2, 8), steel, { pos: [0.68, y + 0.2, 0.1] });
  mesh(g, new THREE.CylinderGeometry(0.17, 0.11, 0.24, 8), steel, { pos: [0.68, y + 0.42, 0.1] });
  mesh(g, new THREE.ConeGeometry(0.17, 0.1, 8), steel, { pos: [0.68, y + 0.59, 0.1] });
  mesh(g, limb([[0.84, y + 0.5, 0.1], [0.98, y + 0.46, 0.1], [0.96, y + 0.3, 0.1]], [0.025, 0.03, 0.025], { sides: 8 }), IRON);
  // mensola con le tazze: una per squadra
  box(g, w, 0.08, 0.4, WOOD, 0, 2.6, -0.35);
  [0xc9563c, 0x3f7fb5, 0xe0a93c, 0x5f8f62, 0x8a5a9a, 0xf4efe4, 0xd98aa0, 0x4a525c].forEach((c, i) => mesh(g, G.cyl(0.095, 0.085, 0.2, 18), std(c, 0.5), { pos: [-0.94 + i * 0.27, 2.74, -0.33] }));
  // frigo coi biglietti
  const f = at(parent, FRIDGE.x, 0, BACK + 0.7);
  box(f, FRIDGE.w, FRIDGE.h, 1.2, std(0xe6d9b8, 0.45), 0, FRIDGE.h / 2, 0, 0.16);
  box(f, FRIDGE.w - 0.04, 0.03, 0.05, IRON, 0, 2.05, 0.6, 0.01);
  for (const [a, b] of [[2.35, 0.4], [1.5, 0.7]]) box(f, 0.07, b, 0.1, BRASS, -FRIDGE.w / 2 + 0.16, a, 0.64, 0.03);
  comunicati.slice(0, 4).forEach((c, i) => {
    const [px, py] = [[0.08, 1.62], [0.32, 1.12], [-0.14, 1.02], [0.2, 2.45]][i];
    plate(f, canvasTexture(256, 256, (q, s) => {
      q.fillStyle = ['#fff3c4', '#dcebf6', '#fbdccf', '#fffdf6'][i];
      q.fillRect(0, 0, s, s);
      q.fillStyle = '#2f3a46';
      q.font = heading(38);
      c.titolo.split(' ').forEach((word, n) => q.fillText(word, 22, 62 + n * 42, s - 40));
    }), 0.44, 0.44, [px, py, 0.612 + i * 0.002], [0, 0, [-0.07, 0.08, 0.05, -0.05][i]]);
    mesh(f, G.sphere(0.035, 12, 8), std([0xc9563c, 0x3f7fb5, 0xe0a93c, 0x5f8f62][i], 0.4), { pos: [px, py + 0.19, 0.63], scale: [1, 1, 0.5], shadow: false });
  });
}

/** Costruisce la casa; ritorna spots, shots (come in hq.js), update(t), calm(sì) per la modalità silenzio e knock() per chi bussa. */
export function buildDen(scene, data, sun) {
  scene.fog = new THREE.Fog(0x39406f, 45, 190);
  Object.assign(sun.shadow.camera, { left: -15, right: 15, top: 13, bottom: -9 });
  const still = new THREE.Group();
  outside(still);
  shell(still);
  hall(still, data);
  larder(still);
  lounge(still);
  auction(still, data.chiamata);
  kitchen(still, data.comunicati);
  const bedroom = door(still, ROOM, std(0x8f6a4a, 0.8));
  plate(bedroom, label(420, 170, 'NON C\'È', { bg: '#fff3c4', fg: '#4a2c18', size: 96 }), 0.7, 0.28, [0, 2.1, 0.11], [0, 0, -0.06]);
  mergeStatic(still, { deep: true });
  scene.add(still);
  plate(scene, seasonScreen(data.tv, data.risultati, ['#22345c', '#3f7fb5', '#ffffff']), SCREEN.w, SCREEN.h, [SCREEN.x, SCREEN.y, BACK + 0.13]);

  // luci calde: ognuna col suo alone
  const halo = glowMap();
  const shine = (color, x, y, z, size, opacity) => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: halo, color, transparent: true, opacity, depthWrite: false, toneMapped: false, fog: false, blending: THREE.AdditiveBlending }));
    s.position.set(x, y, z);
    s.scale.setScalar(size);
    scene.add(s);
    return s;
  };
  const lamps = [[-3, 3, -2.9, 34, 11], [3.8, 1.2, -2.9, 26, 9], [9.3, 4, -2.6, 30, 10], [-9.2, 4, -2.4, 30, 11]].map(([x, y, z, power, reach]) => {
    const l = new THREE.PointLight(AMBER, power, reach, 1.6);
    l.position.set(x, y, z);
    scene.add(l);
    return { l, power };
  });
  shine(AMBER, -3, 3.05, -3.4, 3.4, 0.5);
  const fireGlow = shine(0xff8a3a, 3.8, 1, -3.45, 2.8, 0.6);
  shine(0xfffbe2, -3.36, 7.1, -43, 6, 0.75); // il faro rimasto acceso
  for (const [x, z] of [[9.3, -2.9], [-9.2, -2.7]]) { // lampadari
    const g = at(scene, x, 0, z);
    mesh(g, G.cyl(0.02, 0.02, roof(x) - 4.3, 6), IRON, { pos: [0, (roof(x) + 4.3) / 2, 0], shadow: false });
    mesh(g, new THREE.ConeGeometry(0.5, 0.36, 28, 1, true), new THREE.MeshStandardMaterial({ color: 0xc9563c, roughness: 0.7, side: THREE.DoubleSide }), { pos: [0, 4.3, 0], shadow: false });
    mesh(g, G.sphere(0.13, 16, 12), flat(0xffe6b0), { pos: [0, 4.14, 0], shadow: false });
    mergeStatic(g);
    shine(AMBER, x, 4.1, z + 0.1, 2.2, 0.45);
  }
  // lucine lungo il bordo del tetto
  const bulbs = new THREE.Group();
  for (let i = -17; i <= 17; i++) mesh(bulbs, G.sphere(0.06, 10, 8), flat([0xffd27a, 0xff9d6a, 0xffeec2][Math.abs(i) % 3]), { pos: [i * 0.7, roof(i * 0.7) - 0.32 - Math.abs(Math.sin(i * 1.57)) * 0.1, FRONT + 0.6], shadow: false });
  mergeStatic(bulbs);
  scene.add(bulbs);

  // il fuoco nella stufa, la luce sotto la porta del coinquilino, il fascio del proiettore, il vapore della moka
  const fire = mesh(scene, new THREE.PlaneGeometry(0.76, 0.58), new THREE.MeshBasicMaterial({ color: 0xff9a3c, toneMapped: false }), { pos: [3.79, 0.98, -3.56], rot: [0, -0.12, 0], shadow: false });
  const flames = [0, 1, 2].map((i) => mesh(scene, new THREE.ConeGeometry(0.11, 0.4, 12), flat([0xffe08a, 0xffc04a, 0xfff0b8][i]), { pos: [3.6 + i * 0.19, 0.9, -3.52 + (i - 1) * 0.02], shadow: false }));
  const crack = mesh(scene, new THREE.PlaneGeometry(ROOM.w - 0.1, 0.09), new THREE.MeshBasicMaterial({ color: 0xffdf9a, toneMapped: false }), { pos: [ROOM.x, 0.05, BACK + 0.16], shadow: false });
  const spill = mesh(scene, new THREE.PlaneGeometry(ROOM.w + 0.5, 1.5), new THREE.MeshBasicMaterial({ map: halo, color: 0xffcf7a, transparent: true, opacity: 0.55, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending }), { pos: [ROOM.x, 0.02, BACK + 0.4], rot: [-Math.PI / 2, 0, 0], shadow: false });
  const lens = v(TABLE.x + 1.15, TABLE.y + 0.13, TABLE.z - 0.74);
  const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => v(SCREEN.x + (a * SCREEN.w) / 2, SCREEN.y + (b * SCREEN.h) / 2, BACK + 0.15));
  const beam = new THREE.BufferGeometry().setFromPoints(corners.flatMap((c, i) => [lens, c, corners[(i + 1) % 4]]));
  mesh(scene, beam, new THREE.MeshBasicMaterial({ color: 0xbfe0ff, transparent: true, opacity: 0.05, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, blending: THREE.AdditiveBlending }), { shadow: false });
  const steam = [0, 1, 2].map(() => shine(0xdfe8ee, 0, 0, 0, 0.5, 0.2));

  // la neve: fuori, dietro la casa e davanti al tetto
  const N = 700;
  const flakes = Array.from({ length: N }, (_, i) => [(noise(i) - 0.5) * 52, noise(i + 900) * 18, i % 7 ? -9 - noise(i + 1800) * 26 : 5.2 + noise(i + 1800) * 2, 0.5 + noise(i + 2700) * 0.6]);
  const positions = new THREE.BufferAttribute(new Float32Array(N * 3), 3);
  const snow = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', positions), new THREE.PointsMaterial({ map: halo, color: 0xffffff, size: 0.3, transparent: true, opacity: 0.9, depthWrite: false, toneMapped: false, fog: false }));
  snow.frustumCulled = false;
  scene.add(snow);

  const sky = scene.children.find((o) => o.isHemisphereLight);
  const full = { sun: sun.intensity, sky: sky.intensity, env: scene.environmentIntensity };
  let quiet = false;
  let dark = 0; // 0 = luci accese, 1 = si guarda nevicare
  let knocked = -99;
  let now = 0;
  let last = 0;

  return {
    calm: (on) => { quiet = on; },
    knock: () => { knocked = now; },
    spots: [
      ['porta', v(ROOM.x, ROOM.h / 2, BACK + 0.2), ROOM.w / 2 + 0.1, ROOM.h / 2],
      ['dispensa', v(LARDER.x, 4.1, BACK + 0.5), LARDER.w / 2 + 0.1, 1.45],
      ['finestra', v(0, 3.3, BACK), WINDOW.w / 2, 1.9],
      ['tv', v(SCREEN.x, SCREEN.y, BACK + 0.15), SCREEN.w / 2, SCREEN.h / 2],
      ['asta', v(TABLE.x, 0.95, TABLE.z + 0.4), TABLE.w / 2 + 0.1, 0.65],
      ['colazione', v(COUNTER.x, 1.2, BACK + 1.1), COUNTER.w / 2, 0.75],
      ['frigo', v(FRIDGE.x, FRIDGE.h / 2, BACK + 1.2), FRIDGE.w / 2, FRIDGE.h / 2],
    ],
    shots: {
      porta: { pos: v(ROOM.x + 0.5, 2.6, 3.4), look: v(ROOM.x, 1.7, BACK), half: 1.7 },
      dispensa: { pos: v(LARDER.x + 0.5, 4.2, 3.2), look: v(LARDER.x, 3.8, BACK), half: 1.8 },
      finestra: { pos: v(0, 3.3, 4.6), look: v(0, 3.15, BACK), half: 2.9 },
      tv: { pos: v(SCREEN.x - 0.4, 4, 4), look: v(SCREEN.x, SCREEN.y, BACK), half: 2.1 },
      asta: { pos: v(TABLE.x - 0.3, 4, 6), look: v(TABLE.x, 1.2, TABLE.z), half: 2.1 },
      colazione: { pos: v(COUNTER.x - 0.6, 3.6, 3.4), look: v(COUNTER.x, 1.5, BACK + 0.8), half: 1.8 },
      frigo: { pos: v(FRIDGE.x - 1.2, 2.8, 3.4), look: v(FRIDGE.x, 1.7, BACK + 1.2), half: 1.4 },
    },
    update(t, camera, actors) {
      const host = actors?.find((a) => a.id === 'padrone'); // a guardare nevicare si gira anche lui
      if (host) host.turn = quiet ? Math.PI : 0.2;
      const dt = Math.min(0.1, Math.max(0, t - last));
      last = now = t;
      dark = t ? dark + ((quiet ? 1 : 0) - dark) * (1 - Math.exp(-dt * 1.6)) : Number(quiet);
      const k = 1 - dark * 0.72;
      sun.intensity = full.sun * k;
      sky.intensity = full.sky * k;
      scene.environmentIntensity = full.env * k;
      const flicker = 0.85 + Math.sin(t * 9) * 0.07 + Math.sin(t * 23 + 1) * 0.08;
      lamps.forEach(({ l, power }, i) => { l.intensity = i === 1 ? power * flicker : power * (1 - dark * 0.8); });
      fireGlow.material.opacity = 0.6 * flicker;
      fire.material.color.setRGB(1, 0.42 + flicker * 0.12, 0.14);
      flames.forEach((m, i) => { m.scale.y = 0.8 + Math.sin(t * (8 + i * 3) + i * 2) * 0.28; m.position.y = 0.72 + m.scale.y * 0.2; });
      const lit = t - knocked > 6; // si bussa e la luce si spegne
      crack.visible = spill.visible = lit;
      steam.forEach((s, i) => {
        const u = (t * 0.28 + i / 3) % 1;
        s.position.set(COUNTER.x + 0.62 + Math.sin(u * 5 + i) * 0.08, COUNTER.y + 0.6 + u * 1.1, BACK + 0.75);
        s.scale.setScalar(0.25 + u * 0.5);
        s.material.opacity = 0.32 * Math.sin(u * Math.PI);
      });
      flakes.forEach(([x, y, z, speed], i) => positions.setXYZ(i, x + Math.sin(t * 0.5 + i) * 0.5, ((((y - t * speed) % 18) + 18) % 18) + SNOW_Y, z));
      positions.needsUpdate = true;
    },
  };
}
