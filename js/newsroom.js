import * as THREE from 'three';
import { FONT, std, flat, mesh, G, canvasTexture, mergeStatic } from './toon.js';
import { plate } from './garden.js';
import { trophy } from './studio.js';
import { limb } from './sculpt.js';

// La redazione della Gazzetta: una vecchia tipografia di sera. Pareti verde bottiglia, noce, ottone e parquet;
// il rosa è solo della carta, così è lei che si vede. I titoli sono in Bodoni, un carattere da stampa.
// A sinistra l'archivio, la scrivania del direttore e il ricordo della bomba, al centro le prime pagine appese, a destra la rotativa e la vetrina dei premi.
const WALL_Z = -6;
const PAGE = { w: 2.7, h: 3.05, y: 4.7 }; // l'ultima uscita, incorniciata al centro
const CLIP = { w: 1.95, h: 1.42, xs: [-4.85, -2.65, 2.65, 4.85], ys: [5.4, 3.8] }; // le altre, stese ai fili
const PRESS = { x: 9.1, z: -3.6 };
const DESK = { x: -8, z: -1.9, turn: 0.3 };
const BOMB_X = -8.7;
const BENCH_Z = -2.3;
const SIDE = 12.6; // le pareti laterali
const CASE = { x: 9, y: 6.4, w: 4.5, h: 3, cols: 4, rows: 2 };
const INK = '#1d1a18';
const ROSA = '#f8cfd6';
const ROSSO = '#b3122b';
const OTTONE = '#d9b264';

const bodoni = (px) => `800 ${px}px "Bodoni", "Bodoni 72", Didot, serif`;
const BLACK = std(0x24201e, 0.5, 0.25);
const IRON = std(0x3d3835, 0.45, 0.5);
const STEEL = std(0xb4b1b0, 0.3, 0.75);
const BRASS = std(0xcf9f4a, 0.32, 0.75);
const WALNUT = std(0x6e4429, 0.6);
const DARKWOOD = std(0x4c2d1c, 0.65);
const PAPER = std(0xf6c6d0, 0.95);
const CRIMSON = std(0x9e1c2c, 0.5);
const GREEN = std(0x1f6b4c, 0.35);
const GLOW = flat(0xffe2a8);
const SHADE = new THREE.MeshStandardMaterial({ color: 0x1f6b4c, roughness: 0.35, side: THREE.DoubleSide });

const noise = (i) => ((Math.sin(i * 127.1) * 43758.5453) % 1 + 1) % 1;

/** Testo a capo in larghezza, rimpicciolito finché non sta in max righe. */
function wrap(g, text, width, max, size) {
  for (;; size -= 3) {
    g.font = bodoni(size);
    const lines = [''];
    for (const word of text.split(' ')) {
      const longer = `${lines.at(-1)} ${word}`.trim();
      if (lines.at(-1) && g.measureText(longer).width > width) lines.push(word);
      else lines[lines.length - 1] = longer;
    }
    if (lines.length <= max || size < 24) return { lines, size };
  }
}

/** Una riga in Bodoni grande quanto ci sta, con le maiuscole centrate su (x, y). */
function fitted(g, text, x, y, width, size) {
  g.font = bodoni(size);
  const px = Math.min(size, size * width / g.measureText(text).width);
  g.font = bodoni(px);
  g.textAlign = 'center';
  g.textBaseline = 'alphabetic';
  g.fillText(text, x, y + px * 0.35);
  g.textBaseline = 'middle';
}

/** Testo un filo più inchiostrato: da lontano i tratti sottili del Bodoni ("+", "-") sparirebbero. */
function inked(g, text, x, y, size, width) {
  g.strokeStyle = g.fillStyle;
  g.lineWidth = size * 0.03;
  g.lineJoin = 'round';
  g.strokeText(text, x, y, width);
  g.fillText(text, x, y, width);
}

/** Targa o cartello, anche su più righe. */
const sign = (w, h, text, { bg, fg, size }) => canvasTexture(w, h, (g) => {
  g.fillStyle = bg;
  g.fillRect(0, 0, w, h);
  g.fillStyle = fg;
  const lines = text.split('\n');
  lines.forEach((l, i) => fitted(g, l, w / 2, h / 2 + (i - (lines.length - 1) / 2) * size, w - 30, size));
});

/** Carta stampata: prende la luce della stanza (plate no, resterebbe accesa). */
const printed = (map) => new THREE.MeshStandardMaterial({ map, roughness: 0.95 });
const sheet = (parent, material, w, h, pos, rot) => mesh(parent, new THREE.PlaneGeometry(w, h), material, { pos, rot, shadow: false, receive: true });

/** Un gruppo posato sul pavimento e girato: dentro si lavora come se fosse al centro. */
function place(parent, x, z, turn) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = turn;
  parent.add(g);
  return g;
}

/** Colonne di testo finto: righe giustificate, capoversi e filetti fra una colonna e l'altra. */
function columns(g, x, y, w, h, n, line) {
  const gap = line * 1.8;
  const col = (w - gap * (n - 1)) / n;
  for (let c = 0; c < n; c++) {
    const left = x + c * (col + gap);
    g.fillStyle = 'rgba(40,24,24,.62)';
    for (let i = 0; (i + 1) * line <= h; i++) {
      const last = noise(i * 3 + c * 17) > 0.86;
      g.fillRect(left, y + i * line, col * (last ? 0.35 + noise(i + c) * 0.4 : 1), line * 0.42);
    }
    g.fillStyle = 'rgba(40,24,24,.45)';
    if (c) g.fillRect(left - gap / 2 - 0.75, y, 1.5, h);
  }
}

/** Foto a retino, come sui giornali: un pallone in rete, fatto di puntini. */
function halftone(g, x, y, w, h, seed) {
  const step = Math.max(5, w / 74);
  const [cx, cy, r] = [w * (0.32 + noise(seed) * 0.36), h * (0.42 + noise(seed + 5) * 0.12), h * 0.3];
  g.fillStyle = '#eebcc5';
  g.fillRect(x, y, w, h);
  g.fillStyle = INK;
  g.beginPath();
  for (let row = 0; row * step < h; row++) for (let col = 0; col * step < w; col++) {
    const px = (col + (row % 2 ? 0.75 : 0.25)) * step;
    const py = (row + 0.5) * step;
    if (px > w - 2) continue;
    const [u, v] = [(px - cx) / r, (py - cy) / r];
    const d = Math.hypot(u, v);
    const net = Math.min(Math.abs(((px + py) / (h * 0.26)) % 1 - 0.5), Math.abs(((px - py + 9 * h) / (h * 0.26)) % 1 - 0.5));
    let dark = py > h * 0.82 ? 0.3 : net < 0.06 ? 0.12 : 0.8;
    if (d < 1) {
      const a = Math.atan2(v, u) + seed;
      const patch = d < 0.3 || (d > 0.72 && Math.cos(a * 5) > 0.35);
      dark = patch ? 0.95 : 0.04 + 0.35 * Math.max(0, d * 0.8 + (u + v) * 0.3 - 0.3);
    } else if (Math.hypot(u * 0.8, (py - h * 0.87) / (r * 0.18)) < 1) dark = 0.75;
    const dot = step * 0.66 * Math.sqrt(dark);
    g.moveTo(x + px + dot, y + py);
    g.arc(x + px, y + py, dot, 0, Math.PI * 2);
  }
  g.fill();
}

/** Una prima pagina stampata su carta rosa: testata, data, titolo, foto e colonne. */
const cover = (testata, { giornata, data, titolo }, w, h) => printed(canvasTexture(w, h, (g) => {
  const big = h > w;
  const m = w * 0.05;
  const inner = w - m * 2;
  g.fillStyle = ROSA;
  g.fillRect(0, 0, w, h);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillStyle = INK;
  const head = w * 0.1;
  fitted(g, testata, w / 2, m + head * 0.55, inner, head);
  let y = m + head * 1.15;
  g.fillRect(m, y, inner, 5);
  g.fillRect(m, y + 9, inner, 1.5);
  y += 28;
  g.font = `700 ${big ? 24 : 22}px ${FONT}`;
  g.fillText(`Giornata ${giornata}  ·  ${new Date(data).toLocaleDateString('it-IT', { day: 'numeric', month: 'long', year: 'numeric' })}`, w / 2, y, inner);
  y += 17;
  g.fillRect(m, y, inner, 1.5);
  const { lines, size } = wrap(g, titolo, inner, big ? 4 : 3, big ? 112 : 82);
  y += size * 0.75;
  g.fillStyle = big ? ROSSO : INK; // il titolo dell'ultima uscita è in rosso
  lines.forEach((l, i) => inked(g, l, w / 2, y + i * size * 1.04, size));
  y += (lines.length - 1) * size * 1.04 + size * 0.75;
  const left = h - m - y;
  if (big) {
    const photo = left * 0.62;
    halftone(g, m, y, inner, photo, giornata);
    columns(g, m, y + photo + 22, inner, left - photo - 22, 4, 13);
  } else if (left > 40) {
    halftone(g, m, y, inner * 0.36, left, giornata);
    columns(g, m + inner * 0.39, y, inner * 0.61, left, 2, 12);
  }
}));

/** Tappezzeria a righe, tono su tono. */
const wallpaper = () => canvasTexture(256, 256, (g, w, h) => {
  g.fillStyle = '#3f6655';
  g.fillRect(0, 0, w, h);
  g.fillStyle = '#466f5d';
  g.fillRect(0, 0, w / 2, h);
  g.fillStyle = 'rgba(217,178,100,.3)';
  for (const x of [0, w / 2]) g.fillRect(x, 0, 2, h);
  g.fillStyle = 'rgba(217,178,100,.2)';
  for (const [x, y] of [[w / 4, h / 4], [w * 0.75, h * 0.75]]) for (const [dy, r] of [[0, 13], [-24, 5], [24, 5]]) { // losanghe
    g.beginPath();
    g.moveTo(x, y + dy - r * 1.4);
    g.lineTo(x + r, y + dy);
    g.lineTo(x, y + dy + r * 1.4);
    g.lineTo(x - r, y + dy);
    g.fill();
  }
}, { repeat: [1, 10] });

/** Parquet a spina: otto listelli per colonna, poi si ripete. */
const parquet = () => canvasTexture(1024, 1024, (g, w) => {
  const [c, p] = [w / 4, w / 8];
  for (let col = 0; col < 4; col++) for (let row = -2; row < 10; row++) {
    const n = noise(col * 11 + ((row + 8) % 8));
    const [a, b] = col % 2 ? [p, 0] : [0, p];
    const [x, y] = [col * c, row * p];
    g.fillStyle = `hsl(${24 + n * 5} ${44 + n * 6}% ${33 + n * 9}%)`;
    g.beginPath();
    g.moveTo(x, y + a);
    g.lineTo(x + c, y + b);
    g.lineTo(x + c, y + b + p);
    g.lineTo(x, y + a + p);
    g.closePath();
    g.fill();
    g.strokeStyle = 'rgba(50,24,12,.55)';
    g.lineWidth = 3;
    g.stroke();
    g.lineWidth = 2;
    g.strokeStyle = 'rgba(50,24,12,.13)'; // venature
    for (let k = 1; k < 5; k++) {
      const dy = p * (k / 5 + (noise(k + n * 90) - 0.5) * 0.12);
      g.beginPath();
      g.moveTo(x + 3, y + a + dy);
      g.lineTo(x + c - 3, y + b + dy);
      g.stroke();
    }
  }
}, { repeat: [15, 10] });

/** Tappeto persiano, semplificato: bordi e losanghe. */
const carpet = () => canvasTexture(2048, 560, (g, w, h) => {
  g.fillStyle = '#7c2430';
  g.fillRect(0, 0, w, h);
  for (const [inset, line, color] of [[16, 8, '#e3c08a'], [34, 40, '#28493d'], [64, 6, '#e3c08a'], [82, 4, '#a84a4c']]) {
    g.strokeStyle = color;
    g.lineWidth = line;
    g.strokeRect(inset, inset, w - inset * 2, h - inset * 2);
  }
  const diamond = (x, y, a, b, color) => {
    g.fillStyle = color;
    g.beginPath();
    g.moveTo(x - a, y);
    g.lineTo(x, y - b);
    g.lineTo(x + a, y);
    g.lineTo(x, y + b);
    g.fill();
  };
  for (let x = 60; x < w - 40; x += 48.2) for (const y of [34, h - 34]) diamond(x, y, 12, 10, '#e3c08a');
  for (let i = 0; i < 7; i++) {
    const x = w / 2 + (i - 3) * 262;
    [[118, 150, '#28493d'], [100, 128, '#e3c08a'], [92, 118, '#9c3440'], [54, 68, '#28493d'], [26, 32, '#e3c08a']].forEach((d) => diamond(x, h / 2, ...d));
    if (i) for (const y of [150, h - 150]) diamond(x - 131, y, 24, 28, '#e3c08a');
  }
});

/** Alone di luce calda sul muro, sopra il disegno. */
const halo = () => new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, map: canvasTexture(256, 256, (g, w) => {
  const light = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
  light.addColorStop(0, 'rgba(255,196,110,.42)');
  light.addColorStop(0.5, 'rgba(255,180,90,.14)');
  light.addColorStop(1, 'rgba(255,170,80,0)');
  g.fillStyle = light;
  g.fillRect(0, 0, w, w);
}) });

/** Giornale in pila: testata, titolo e colonne finte. */
const newsprint = (testata) => printed(canvasTexture(384, 510, (g, w, h) => {
  g.fillStyle = ROSA;
  g.fillRect(0, 0, w, h);
  g.fillStyle = INK;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  fitted(g, testata, w / 2, 42, w - 40, 60);
  g.fillRect(20, 72, w - 40, 4);
  g.fillRect(20, 90, w - 40, 26);
  g.fillRect(20, 124, (w - 40) * 0.7, 26);
  halftone(g, 20, 168, w - 40, 150, 3);
  columns(g, 20, 334, w - 40, h - 354, 3, 9);
}));

/** Bruciatura della bomba, con le crepe e il nastro sopra. */
const scorch = () => canvasTexture(512, 512, (g, w) => {
  const c = w / 2;
  const burn = g.createRadialGradient(c, c, 20, c, c, c);
  burn.addColorStop(0, 'rgba(20,14,12,.95)');
  burn.addColorStop(0.45, 'rgba(40,26,24,.7)');
  burn.addColorStop(1, 'rgba(60,30,30,0)');
  g.fillStyle = burn;
  g.fillRect(0, 0, w, w);
  g.strokeStyle = 'rgba(20,14,12,.85)';
  g.lineWidth = 5;
  for (let i = 0; i < 9; i++) {
    let [x, y, a] = [c, c, (i / 9) * Math.PI * 2];
    g.beginPath();
    g.moveTo(x, y);
    for (let k = 0; k < 6; k++) {
      a += (noise(i * 7 + k) - 0.5) * 1.1;
      g.lineTo(x += Math.cos(a) * 38, y += Math.sin(a) * 38);
    }
    g.stroke();
  }
});

/** Pila di giornali freschi di stampa. */
function pile(parent, front, x, y, z, n, turn = 0) {
  for (let i = 0; i < n; i++) mesh(parent, G.rbox(0.62, 0.075, 0.82, 0.02), PAPER, { pos: [x + (noise(i + x) - 0.5) * 0.05, y + 0.04 + i * 0.08, z], rot: [0, turn + (noise(i + z) - 0.5) * 0.12, 0] });
  sheet(parent, front, 0.58, 0.77, [x, y + n * 0.08 + 0.004, z], [-Math.PI / 2, 0, turn]);
}

/** Lampada da banchiere: piede d'ottone, paralume verde, luce calda sul tavolo. */
function lamp(parent, x, y, z) {
  mesh(parent, G.cyl(0.2, 0.24, 0.06, 28), BRASS, { pos: [x, y + 0.03, z] });
  mesh(parent, G.cyl(0.03, 0.03, 0.8, 12), BRASS, { pos: [x, y + 0.44, z] });
  mesh(parent, new THREE.CylinderGeometry(0.22, 0.22, 0.95, 28, 1, false, -Math.PI / 2, Math.PI).rotateX(-Math.PI / 2).rotateY(Math.PI / 2), GREEN, { pos: [x, y + 0.8, z] });
  mesh(parent, G.capsule(0.07, 0.7).rotateZ(Math.PI / 2), GLOW, { pos: [x, y + 0.81, z + 0.06], shadow: false });
  mesh(parent, G.sphere(0.045), BRASS, { pos: [x, y + 1.05, z] });
  const light = new THREE.PointLight(0xffbf73, 7, 6);
  light.position.set(x, y + 0.7, z + 0.5);
  parent.add(light);
}

/** Lampada da quadro: braccio d'ottone e tubo caldo, sopra quello che illumina. */
function pictureLamp(parent, x, y, w) {
  for (const s of [-1, 1]) mesh(parent, limb([[x + s * w * 0.35, y, WALL_Z + 0.05], [x + s * w * 0.35, y + 0.22, WALL_Z + 0.3], [x + s * w * 0.35, y + 0.12, WALL_Z + 0.6]], [0.025, 0.025, 0.025], { sides: 8 }), BRASS, { shadow: false });
  mesh(parent, G.capsule(0.09, w).rotateZ(Math.PI / 2), BRASS, { pos: [x, y + 0.12, WALL_Z + 0.62], shadow: false });
  mesh(parent, G.capsule(0.05, w - 0.1).rotateZ(Math.PI / 2), GLOW, { pos: [x, y + 0.05, WALL_Z + 0.65], shadow: false });
}

/** L'archivio: le annate rilegate, dal pavimento in su. */
function archive(parent) {
  const [x, z, w, h] = [0, 0, 2.7, 7];
  mesh(parent, G.rbox(w, h, 0.08, 0.01), DARKWOOD, { pos: [x, h / 2, z - 0.36] });
  for (const s of [-1, 1]) mesh(parent, G.rbox(0.14, h, 0.8, 0.03), WALNUT, { pos: [x + s * w / 2, h / 2, z] });
  mesh(parent, G.rbox(w + 0.4, 0.16, 0.95, 0.04), WALNUT, { pos: [x, h, z] });
  const leather = [0x7c2430, 0x28493d, 0xc99a5b, 0x3b3f5c, 0xe9d3b0, 0x8f4a2c].map((c) => std(c, 0.7));
  for (let row = 0; row < 6; row++) {
    const y = 0.12 + row * 1.14;
    mesh(parent, G.rbox(w, 0.09, 0.74, 0.02), WALNUT, { pos: [x, y, z] });
    for (let i = 0, at = x - w / 2 + 0.12; ; i++) {
      const seed = row * 31 + i;
      const thick = 0.13 + noise(seed) * 0.1;
      if (at + thick > x + w / 2 - 0.1) break;
      const tall = 0.72 + noise(seed + 9) * 0.2;
      if (noise(seed + 4) > 0.1) { // ogni tanto manca un volume
        mesh(parent, new THREE.BoxGeometry(thick - 0.012, tall, 0.5), leather[Math.floor(noise(seed + 2) * leather.length)], { pos: [at + thick / 2, y + 0.045 + tall / 2, z + 0.05] });
        for (const k of [0.2, 0.8]) mesh(parent, new THREE.BoxGeometry(thick - 0.01, 0.025, 0.505), BRASS, { pos: [at + thick / 2, y + 0.045 + tall * k, z + 0.051], shadow: false });
      }
      at += thick;
    }
  }
}

/** Orologio da parete, fermo all'ora in cui si entra: in redazione è sempre ora di chiusura. */
function clock(parent, x, y) {
  const z = WALL_Z + 0.1;
  const now = new Date();
  const face = canvasTexture(256, 256, (g, w) => {
    const c = w / 2;
    g.fillStyle = '#fff4e2';
    g.fillRect(0, 0, w, w);
    g.fillStyle = g.strokeStyle = INK;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = bodoni(38);
    for (let i = 1; i <= 12; i++) g.fillText(i, c + Math.sin(i * Math.PI / 6) * 94, c - Math.cos(i * Math.PI / 6) * 94 + 2);
    g.lineCap = 'round';
    for (const [turn, long, thick] of [[(now.getHours() % 12 + now.getMinutes() / 60) / 12, 52, 11], [now.getMinutes() / 60, 78, 7]]) {
      g.lineWidth = thick;
      g.beginPath();
      g.moveTo(c, c);
      g.lineTo(c + Math.sin(turn * Math.PI * 2) * long, c - Math.cos(turn * Math.PI * 2) * long);
      g.stroke();
    }
  });
  mesh(parent, G.cyl(0.78, 0.78, 0.16, 48).rotateX(Math.PI / 2), WALNUT, { pos: [x, y, z] });
  mesh(parent, G.torus(0.68, 0.05), BRASS, { pos: [x, y, z + 0.09] });
  mesh(parent, new THREE.CircleGeometry(0.66, 48), printed(face), { pos: [x, y, z + 0.085], shadow: false });
}

/** Cestino dei titoli scartati. */
function basket(parent, x, z) {
  mesh(parent, G.cyl(0.36, 0.27, 0.72, 28), BRASS, { pos: [x, 0.36, z] });
  const ball = (px, py, pz, r) => mesh(parent, new THREE.IcosahedronGeometry(r, 1), PAPER, { pos: [px, py, pz], rot: [px * 9, pz * 7, 0], scale: [1, 0.86, 0.94] });
  ball(x - 0.12, 0.76, z + 0.05, 0.17);
  ball(x + 0.14, 0.78, z - 0.05, 0.16);
  ball(x + 0.62, 0.13, z + 0.3, 0.15);
  ball(x - 0.55, 0.12, z + 0.5, 0.14);
}

function plant(parent, x, z) {
  mesh(parent, G.cyl(0.46, 0.34, 0.75, 32), BRASS, { pos: [x, 0.38, z] });
  mesh(parent, G.cyl(0.42, 0.42, 0.04, 32), DARKWOOD, { pos: [x, 0.75, z] });
  for (let i = 0; i < 13; i++) {
    const a = i * 2.4;
    const [out, up] = [0.45 + noise(i) * 0.55, 1.5 + noise(i + 20) * 1.7];
    const [dx, dz] = [Math.cos(a) * out, Math.sin(a) * out * 0.6];
    mesh(parent, limb([[x, 0.7, z], [x + dx * 0.35, up * 0.75, z + dz * 0.35], [x + dx, up, z + dz], [x + dx * 1.5, up - 0.25, z + dz * 1.5]], [0.02, 0.05, 0.17, 0.01], { sides: 8, flat: 0.25 }), std(i % 3 ? 0x4d8a55 : 0x67a366, 0.6));
  }
}

function directorDesk(parent, front) {
  const [x, z] = [0, 0];
  mesh(parent, G.rbox(4, 0.12, 1.5, 0.03), WALNUT, { pos: [x, 1.12, z] });
  mesh(parent, G.rbox(3.5, 0.02, 1.1, 0.01), std(0x28493d, 0.7), { pos: [x, 1.185, z] }); // il piano in pelle
  mesh(parent, G.rbox(3.8, 1.06, 1.2, 0.03), WALNUT, { pos: [x, 0.53, z] });
  for (const s of [-1, 0, 1]) mesh(parent, G.rbox(1.1, 0.8, 0.05, 0.03), DARKWOOD, { pos: [x + s * 1.22, 0.55, z + 0.6] });
  plate(parent, sign(420, 150, 'Il direttore', { bg: OTTONE, fg: INK, size: 74 }), 1, 0.36, [x, 0.62, z + 0.635]);
  // macchina da scrivere
  mesh(parent, G.rbox(0.95, 0.2, 0.7, 0.06), IRON, { pos: [x + 1.35, 1.28, z + 0.15] });
  mesh(parent, G.rbox(0.9, 0.24, 0.3, 0.06), IRON, { pos: [x + 1.35, 1.42, z - 0.08] });
  mesh(parent, G.cyl(0.08, 0.08, 1.15, 20), BLACK, { pos: [x + 1.35, 1.6, z - 0.08], rot: [0, 0, Math.PI / 2] });
  mesh(parent, G.rbox(0.6, 0.6, 0.015, 0.005), PAPER, { pos: [x + 1.35, 1.88, z - 0.14], rot: [-0.2, 0, 0] });
  for (let r = 0; r < 3; r++) for (let k = 0; k < 8; k++) mesh(parent, G.cyl(0.035, 0.035, 0.03, 10), STEEL, { pos: [x + 1.03 + k * 0.095, 1.4 - r * 0.012, z + 0.22 + r * 0.09], shadow: false });
  pile(parent, front, x - 0.62, 1.18, z + 0.2, 2, 0.2);
  lamp(parent, x - 1.5, 1.18, z - 0.2);
}

/** Il ricordo della bomba: bruciatura, assi inchiodate e un cartello. */
function bomb(parent) {
  const x = BOMB_X;
  const wall = WALL_Z + 0.03;
  mesh(parent, new THREE.PlaneGeometry(3.9, 3.9), new THREE.MeshBasicMaterial({ map: scorch(), transparent: true, depthWrite: false }), { pos: [x, 5, wall], shadow: false });
  for (const [dy, tilt] of [[0.75, 0.16], [-0.75, -0.12]]) mesh(parent, G.rbox(3, 0.34, 0.1, 0.02), std(0xa8764a, 0.85), { pos: [x, 5 + dy, wall + 0.08], rot: [0, 0, tilt] });
  sheet(parent, printed(sign(640, 230, 'Non ci avete\nfermato', { bg: ROSA, fg: ROSSO, size: 96 })), 2.2, 0.79, [x, 5, wall + 0.16], [0, 0, -0.05]);

}

/** La rotativa: i rulli girano (turn), la carta rosa ci passa in mezzo e finisce in pila. */
function press(parent, scene, front) {
  const { x, z } = PRESS;
  mesh(parent, G.rbox(4.3, 0.3, 2, 0.04), BLACK, { pos: [x, 0.15, z] });
  for (const s of [-1, 1]) {
    mesh(parent, G.rbox(0.22, 3.6, 1.7, 0.05), CRIMSON, { pos: [x + s * 1.6, 2.05, z] });
    mesh(parent, G.rbox(0.26, 0.3, 1.8, 0.04), BRASS, { pos: [x + s * 1.6, 3.9, z] });
  }
  plate(parent, sign(700, 120, 'Rotativa n. 2', { bg: OTTONE, fg: INK, size: 92 }), 2.7, 0.46, [x, 3.72, z + 0.8]);
  mesh(parent, G.rbox(3, 0.56, 0.2, 0.03), BLACK, { pos: [x, 3.72, z + 0.68] });
  const rolls = [[3.05, 0.1, 0.34], [2.2, 0.35, 0.42], [1.3, 0.1, 0.34]].map(([y, dz, r], i) => {
    const roll = new THREE.Group();
    roll.position.set(x, y, z + dz);
    scene.add(roll);
    mesh(roll, G.cyl(r, r, 2.9, 40).rotateZ(Math.PI / 2), i === 1 ? PAPER : STEEL);
    for (let k = 0; k < 6; k++) { // righe: si vede che gira
      const a = (k / 6) * Math.PI * 2;
      mesh(roll, new THREE.BoxGeometry(2.7, 0.03, 0.03), i === 1 ? BLACK : IRON, { pos: [0, Math.cos(a) * r, Math.sin(a) * r], shadow: false });
    }
    mergeStatic(roll);
    return [roll, (i % 2 ? -1 : 1) * 0.4 / r];
  });
  for (const [y, dz, h, tilt] of [[2.65, 0.42, 0.7, -0.35], [1.72, 0.42, 0.7, 0.35], [0.72, 0.62, 0.95, -0.75]]) mesh(parent, G.rbox(2.5, h, 0.02, 0.005), PAPER, { pos: [x, y, z + dz], rot: [tilt, 0, 0] });
  for (const dx of [-0.8, 0, 0.8]) sheet(parent, front, 0.72, 0.95, [x + dx, 0.735, z + 0.632], [-0.75, 0, 0]); // le copie che escono
  for (const [dx, n] of [[-0.8, 5], [0.05, 8], [0.9, 4]]) pile(parent, front, x + dx, 0, z + 1.75, n, dx * 0.2);
  return (t) => rolls.forEach(([roll, speed]) => { roll.rotation.x = t * speed * 2; });
}

/** La vetrina dell'Allenatore del Mese: una coppa per premio, dal primo mese; i posti ancora vuoti hanno il "?". */
function awards(parent, premi) {
  const { x, y, w, h, cols, rows } = CASE;
  const z = WALL_Z + 0.1;
  mesh(parent, G.rbox(w, h, 0.12, 0.03), std(0x5a1d27, 0.95), { pos: [x, y, z] });
  for (const s of [-1, 1]) {
    mesh(parent, G.rbox(0.14, h + 0.14, 0.6, 0.03), WALNUT, { pos: [x + s * w / 2, y, z + 0.25] });
    mesh(parent, G.rbox(w + 0.14, 0.14, 0.6, 0.03), WALNUT, { pos: [x, y + s * h / 2, z + 0.25] });
  }
  plate(parent, sign(1000, 116, 'Allenatore del Mese', { bg: OTTONE, fg: INK, size: 92 }), w - 0.2, 0.5, [x, y + h / 2 - 0.32, z + 0.08]);
  // ponytail: 8 posti, i mesi di una stagione (ottobre-maggio); oltre, si vedono i più recenti
  const shown = premi.slice(0, cols * rows).reverse();
  for (let i = 0; i < cols * rows; i++) {
    const at = [x + ((i % cols) - (cols - 1) / 2) * 1.08, y - 0.1 - Math.floor(i / cols) * 1.02];
    if (i % cols === 0) mesh(parent, G.rbox(w - 0.1, 0.05, 0.5, 0.01), BRASS, { pos: [x, at[1], z + 0.25] });
    const won = shown[i];
    if (won) trophy(parent, at[0], at[1] + 0.02, z + 0.3, 1.15);
    const text = won ? `${won.mese.split(' ')[0]}\n${won.chi}` : '?';
    plate(parent, sign(300, 100, text, { bg: won ? ROSA : '#43151d', fg: won ? INK : '#d8a9a4', size: won ? 45 : 64 }), 0.98, 0.32, [at[0], at[1] - 0.17, z + 0.5]);
  }
}

/** Il banco di composizione: bozza da correggere sul leggio, cassa dei caratteri di piombo, matite e caffè. */
function workbench(parent, proof, front) {
  const z = BENCH_Z;
  mesh(parent, G.rbox(9.4, 0.14, 1.4, 0.03), WALNUT, { pos: [0, 1.07, z] });
  mesh(parent, G.rbox(9, 0.98, 1.05, 0.02), DARKWOOD, { pos: [0, 0.51, z] });
  for (let i = 0; i < 8; i++) for (const y of [0.32, 0.72]) { // i cassetti dei caratteri
    const x = (i - 3.5) * 1.11;
    mesh(parent, G.rbox(1.03, 0.35, 0.06, 0.02), WALNUT, { pos: [x, y, z + 0.53] });
    mesh(parent, G.rbox(0.26, 0.05, 0.06, 0.02), BRASS, { pos: [x, y, z + 0.58], shadow: false });
  }
  const tilt = -0.5;
  mesh(parent, G.rbox(1.7, 1.35, 0.06, 0.02), DARKWOOD, { pos: [-3.1, 1.72, z - 0.1], rot: [tilt, 0, 0] });
  sheet(parent, proof, PAGE.w * 0.4, PAGE.h * 0.4, [-3.1, 1.739, z - 0.065], [tilt, 0, 0]);
  const types = canvasTexture(560, 360, (g, w, h) => {
    g.fillStyle = '#4c2d1c';
    g.fillRect(0, 0, w, h);
    [...'GAZETDLCIUORNPSMVBQFHX&!'].forEach((c, i) => {
      const [x, y] = [10 + (i % 6) * 91, 10 + Math.floor(i / 6) * 86];
      g.fillStyle = '#2f1b10';
      g.fillRect(x, y, 85, 80);
      g.fillStyle = '#d5cfc8';
      g.fillRect(x + 14, y + 10, 57, 60);
      g.fillStyle = INK;
      fitted(g, c, x + 42, y + 40, 50, 50);
    });
  });
  mesh(parent, G.rbox(1.75, 1.14, 0.12, 0.02), WALNUT, { pos: [1.2, 1.6, z - 0.05], rot: [-0.62, 0, 0] });
  sheet(parent, printed(types), 1.65, 1.06, [1.2, 1.641, z + 0.007], [-0.62, 0, 0]);
  lamp(parent, 2.7, 1.14, z - 0.2);
  pile(parent, front, -1.6, 1.14, z + 0.1, 2, -0.15);
  pile(parent, front, 3.7, 1.14, z, 3, 0.1);
  // matite e tazza di caffè
  mesh(parent, G.cyl(0.15, 0.13, 0.32, 24), BRASS, { pos: [-0.1, 1.3, z + 0.3] });
  [0xb3122b, 0xf2c14e, 0x3b82c4, 0x35a06a].forEach((c, i) => mesh(parent, G.cyl(0.025, 0.025, 0.5, 8), std(c, 0.6), { pos: [-0.18 + i * 0.05, 1.55, z + 0.3 + (i % 2) * 0.05], rot: [0, 0, 0.25 - i * 0.16] }));
  mesh(parent, G.cyl(0.13, 0.11, 0.24, 24), std(0xfff4e2, 0.4), { pos: [4.35, 1.26, z + 0.2] });
  mesh(parent, G.torus(0.07, 0.02), std(0xfff4e2, 0.4), { pos: [4.5, 1.26, z + 0.2] });
}

/** Il cavalletto dell'illustratore, con la vignetta di domani. */
function easel(parent, x, z, turn) {
  const g = place(parent, x, z, turn);
  const leg = (from, to) => mesh(g, limb([from, from.map((v, i) => (v + to[i]) / 2), to], [0.045, 0.045, 0.045], { sides: 8 }), WALNUT);
  leg([-0.75, 0, 0.3], [-0.1, 3, -0.15]);
  leg([0.75, 0, 0.3], [0.1, 3, -0.15]);
  leg([0, 0, -0.9], [0, 2.9, -0.2]);
  mesh(g, G.rbox(1.7, 0.08, 0.24, 0.02), WALNUT, { pos: [0, 0.98, 0.2] });
  mesh(g, G.rbox(1.6, 1.75, 0.05, 0.02), DARKWOOD, { pos: [0, 1.88, 0.1], rot: [-0.15, 0, 0] });
  const cartoon = canvasTexture(560, 620, (c, w, h) => { // un portiere che guarda passare il pallone
    c.fillStyle = '#fff1ea';
    c.fillRect(0, 0, w, h);
    c.strokeStyle = c.fillStyle = INK;
    c.lineWidth = 9;
    c.lineCap = c.lineJoin = 'round';
    const line = (...pts) => { c.beginPath(); pts.forEach((p) => c.lineTo(...p)); c.stroke(); };
    const circle = (cx, cy, r, fill) => { c.beginPath(); c.arc(cx, cy, r, 0, Math.PI * 2); if (fill) c.fill(); else c.stroke(); };
    c.save();
    c.globalAlpha = 0.25;
    c.lineWidth = 4;
    for (let i = 0; i < 9; i++) { line([50 + i * 58, 60], [50 + i * 58, 480]); line([50, 60 + i * 52], [514, 60 + i * 52]); }
    c.restore();
    line([50, 490], [50, 60], [514, 60], [514, 490]);
    c.fillStyle = ROSSO;
    c.beginPath();
    c.roundRect(190, 270, 130, 140, 24);
    c.fill();
    c.stroke();
    c.fillStyle = '#fff1ea';
    circle(255, 205, 62, true);
    circle(255, 205, 62);
    c.fillStyle = INK;
    circle(270, 188, 8, true);
    circle(300, 188, 8, true);
    circle(290, 232, 13);
    line([195, 300], [130, 390]);
    line([315, 300], [385, 385]);
    line([225, 410], [215, 485]);
    line([285, 410], [300, 485]);
    circle(425, 150, 36);
    circle(425, 150, 12, true);
    for (const y of [130, 152, 174]) line([468, y], [500, y - 8]);
    fitted(c, 'Era parabile', w / 2, 555, w - 60, 72);
  });
  sheet(g, printed(cartoon), 1.36, 1.5, [0, 1.9, 0.135], [-0.15, 0, 0]);
}

/** Poltrona di cuoio, con il giornale lasciato aperto. */
function armchair(parent, front, x, z, turn) {
  const g = place(parent, x, z, turn);
  const leather = std(0x8f4f2a, 0.5);
  const cushion = std(0xa35f36, 0.55);
  mesh(g, G.rbox(1.9, 0.5, 1.6, 0.14), leather, { pos: [0, 0.42, 0] });
  mesh(g, G.rbox(1.3, 0.3, 1.35, 0.13), cushion, { pos: [0, 0.76, 0.12] });
  mesh(g, G.rbox(1.9, 1.5, 0.42, 0.2), leather, { pos: [0, 1.15, -0.65], rot: [-0.12, 0, 0] });
  mesh(g, G.rbox(1.25, 0.9, 0.24, 0.12), cushion, { pos: [0, 1.32, -0.42], rot: [-0.12, 0, 0] });
  for (const s of [-1, 1]) {
    mesh(g, G.rbox(0.36, 0.85, 1.55, 0.17), leather, { pos: [s * 0.8, 0.78, 0.08] });
    for (const dz of [-0.6, 0.6]) mesh(g, G.cyl(0.06, 0.04, 0.2, 12), BRASS, { pos: [s * 0.75, 0.1, dz] });
  }
  sheet(g, front, 0.7, 0.92, [0.05, 0.925, 0.2], [-Math.PI / 2, 0, 0.35]);
}

/** Lampada a sospensione, smaltata di verde. */
function pendant(parent, x, y, z) {
  mesh(parent, G.cyl(0.02, 0.02, 9, 8), BLACK, { pos: [x, y + 4.9, z], shadow: false });
  mesh(parent, new THREE.LatheGeometry([[0.1, 0.5], [0.16, 0.36], [0.55, 0.18], [0.72, 0]].map((p) => new THREE.Vector2(...p)), 40), SHADE, { pos: [x, y, z], shadow: false });
  mesh(parent, G.cyl(0.1, 0.1, 0.16, 20), BRASS, { pos: [x, y + 0.54, z], shadow: false });
  mesh(parent, G.sphere(0.2), GLOW, { pos: [x, y + 0.08, z], shadow: false });
  const light = new THREE.PointLight(0xffc98a, 14, 11);
  light.position.set(x, y - 0.4, z);
  parent.add(light);
}

/** Finestra sulla notte: luna, tetti e qualche luce ancora accesa. */
function nightWindow(parent, x, y) {
  const [w, h] = [2, 3.6];
  const view = canvasTexture(300, 540, (g, W, H) => {
    const sky = g.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#142a52');
    sky.addColorStop(1, '#5a6fa0');
    g.fillStyle = sky;
    g.fillRect(0, 0, W, H);
    g.fillStyle = '#fff0cf';
    g.beginPath();
    g.arc(95, 105, 34, 0, Math.PI * 2);
    g.fill();
    for (let i = 0; i < 5; i++) {
      const top = 300 + noise(i) * 110;
      g.fillStyle = i % 2 ? '#1d2438' : '#262e47';
      g.fillRect(i * 62 - 6, top, 74, H);
      g.fillStyle = '#ffcf7a';
      for (let k = 0; k < 6; k++) if (noise(i * 7 + k) > 0.45) g.fillRect(i * 62 + 8 + (k % 2) * 28, top + 22 + Math.floor(k / 2) * 44, 14, 20);
    }
  });
  plate(parent, view, w, h, [x, y, 0.06]);
  for (const s of [-1, 0, 1]) mesh(parent, G.rbox(s ? 0.18 : 0.08, h + 0.2, 0.16, 0.02), WALNUT, { pos: [x + s * w / 2, y, 0.1] });
  for (const s of [-1, 0, 1]) mesh(parent, G.rbox(w + (s ? 0.4 : 0), s ? 0.18 : 0.08, s ? 0.24 : 0.14, 0.02), WALNUT, { pos: [x, y + s * h / 2, 0.1] });
}

/** Una parete con tappezzeria e boiserie, larga w, da girare come serve. */
function wall(parent, paper, w, x, z, turn) {
  const g = place(parent, x, z, turn);
  const plane = new THREE.PlaneGeometry(w, 20);
  const uv = plane.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * w * 0.61); // la stessa trama su ogni parete
  mesh(g, plane, paper, { pos: [0, 10, 0] }).castShadow = false;
  mesh(g, G.rbox(w, 2.6, 0.1, 0.02), WALNUT, { pos: [0, 1.3, 0.05] }).castShadow = false;
  mesh(g, G.rbox(w, 0.12, 0.22, 0.03), WALNUT, { pos: [0, 2.62, 0.1] }).castShadow = false;
  const n = Math.floor(w / 1.5);
  for (let i = 0; i < n; i++) mesh(g, G.rbox(1.2, 1.9, 0.04, 0.02), DARKWOOD, { pos: [(i - (n - 1) / 2) * 1.5, 1.45, 0.1] }).castShadow = false;
  return g;
}

/** Costruisce la stanza; ritorna spots, shots (come in hq.js) e update(t). */
export function buildNewsroom(scene, { testata, edizioni, premi = [] }) {
  const room = new THREE.Group();
  mesh(room, new THREE.PlaneGeometry(54, 36), new THREE.MeshStandardMaterial({ map: parquet(), roughness: 0.8 }), { rot: [-Math.PI / 2, 0, 0], pos: [0, 0, 8] }).castShadow = false;
  sheet(room, printed(carpet()), 15.5, 6.2, [0, 0.015, 1.7], [-Math.PI / 2, 0, 0]);
  const paper = new THREE.MeshStandardMaterial({ map: wallpaper(), roughness: 0.95 });
  wall(room, paper, SIDE * 2, 0, WALL_Z, 0);
  const depth = 18;
  const left = wall(room, paper, depth, -SIDE, WALL_Z + depth / 2, Math.PI / 2);
  const right = wall(room, paper, depth, SIDE, WALL_Z + depth / 2, -Math.PI / 2);
  archive(place(left, depth / 2 - 1.6, 0.45, 0));
  nightWindow(right, -depth / 2 + 1.7, 5.4);

  // la testata, come in cima alla prima pagina
  mesh(room, G.rbox(12.7, 1.5, 0.2, 0.05), WALNUT, { pos: [0, 7.8, WALL_Z + 0.12] });
  const head = canvasTexture(2048, 210, (g, w, h) => {
    g.fillStyle = ROSA;
    g.fillRect(0, 0, w, h);
    g.fillStyle = INK;
    for (const [y, t] of [[12, 3], [19, 7], [h - 26, 7], [h - 15, 3]]) g.fillRect(24, y, w - 48, t);
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    fitted(g, testata, w / 2, h / 2 - 2, w - 90, 164);
  });
  sheet(room, printed(head), 12.4, 1.27, [0, 7.8, WALL_Z + 0.23]);
  for (const x of [-3.6, 0, 3.6]) pictureLamp(room, x, 8.6, 2);
  const light = halo();
  for (const [x, y, w, h] of [[0, 7.6, 19, 7], [-8.7, 6.6, 9, 8], [9, 6.6, 9, 7]]) mesh(room, new THREE.PlaneGeometry(w, h), light, { pos: [x, y, WALL_Z + 0.02], shadow: false });

  // ultim'ora: la striscia della telescrivente scorre fra due rulli
  const news = `Ultim'ora   ●   ${edizioni.slice(0, 3).map((e) => e.titolo).join('   ●   ')}   ●   `;
  const tape = canvasTexture(4096, 72, (g, w, h) => {
    g.fillStyle = '#fff1ea';
    g.fillRect(0, 0, w, h);
    g.fillStyle = ROSSO;
    g.textBaseline = 'middle';
    g.font = bodoni(46);
    inked(g, news, 0, h / 2 + 2, 46, w); // sempre un giro intero, senza stacco
  }, { repeat: [0.42, 1] });
  sheet(room, printed(tape), 12.2, 0.44, [0, 6.72, WALL_Z + 0.13]);
  for (const s of [-1, 1]) mesh(room, G.cyl(0.13, 0.13, 0.62, 24), BRASS, { pos: [s * 6.15, 6.72, WALL_Z + 0.16] });

  // ponytail: in parete le ultime 9 edizioni; l'archivio completo si sceglie dal menu
  const front = newsprint(testata);
  const n = CLIP.xs.length;
  const shown = edizioni.slice(0, 1 + n * CLIP.ys.length).map((e, i) => {
    if (!i) return { page: cover(testata, e, 1062, 1200), w: PAGE.w, h: PAGE.h, at: [0, PAGE.y, WALL_Z + 0.14] };
    return { page: cover(testata, e, 800, 582), w: CLIP.w, h: CLIP.h, at: [CLIP.xs[(i - 1) % n], CLIP.ys[Math.floor((i - 1) / n)], WALL_Z + 0.16] };
  });
  shown.forEach(({ page, w, h, at: [x, y, z] }, i) => {
    if (!i) {
      mesh(room, G.rbox(w + 0.26, h + 0.26, 0.12, 0.04), BRASS, { pos: [x, y, z - 0.07] });
      sheet(room, page, w, h, [x, y, z]);
      return;
    }
    const lean = (noise(i * 5) - 0.5) * 0.05;
    mesh(room, G.rbox(w, h, 0.015, 0.005), PAPER, { pos: [x, y, z - 0.01], rot: [0, 0, lean] });
    sheet(room, page, w, h, [x, y, z], [0, 0, lean]);
    for (const s of [-1, 1]) mesh(room, G.rbox(0.07, 0.24, 0.07, 0.02), std(0xd2a06a, 0.8), { pos: [x + s * w * 0.36, y + h / 2 + s * lean * w * 0.36, z + 0.02] }); // mollette
  });
  CLIP.ys.slice(0, Math.ceil((shown.length - 1) / n)).forEach((y) => {
    const top = y + CLIP.h / 2 + 0.03;
    for (const s of [-1, 1]) mesh(room, limb([[s * 1.55, top + 0.04, WALL_Z + 0.13], [s * 3.75, top - 0.01, WALL_Z + 0.13], [s * 6.1, top + 0.04, WALL_Z + 0.13]], [0.014, 0.014, 0.014], { sides: 6 }), BLACK);
  });

  clock(room, BOMB_X, 8.15);
  bomb(room);
  directorDesk(place(room, DESK.x, DESK.z, DESK.turn), front);
  mesh(room, G.rbox(2.4, 0.45, 1.6, 0.03), DARKWOOD, { pos: [-8.6, 0.225, -3.6] }); // pedane: dietro i mobili si vede chi ci lavora
  mesh(room, G.rbox(2.4, 0.4, 1.4, 0.03), DARKWOOD, { pos: [-1, 0.2, -3.85] });
  basket(room, 0.8, 0.9);
  easel(room, 2.35, 1.2, 0.3);
  armchair(room, front, 8.3, 3.1, -0.6);
  pile(room, front, -7.3, 0, 2.9, 7, 0.4);
  pile(room, front, -6.5, 0, 3.4, 4, -0.2);
  for (const x of [-7, 7]) pendant(room, x, 7.55, 1.5);
  workbench(room, shown[0]?.page ?? front, front);
  plant(room, 11.8, -1.7);
  if (premi.length) awards(room, premi);
  const spin = press(room, scene, front);
  mergeStatic(room, { deep: true });
  scene.add(room);

  const v = (...p) => new THREE.Vector3(...p);
  return {
    spots: [...shown.map(({ at, w, h }, i) => ['pages', v(...at), w / 2, h / 2, i]), ['press', v(PRESS.x, 2, PRESS.z), 2, 2], ['awards', v(CASE.x, CASE.y, WALL_Z + 0.1), CASE.w / 2, CASE.h / 2]],
    shots: {
      wall: { pos: v(0, 5.2, 7), look: v(0, 5.4, WALL_Z), half: 6.6 },
      awards: { pos: v(CASE.x - 1, CASE.y + 0.3, 4), look: v(CASE.x, CASE.y, WALL_Z), half: 2.8 },
      awardsAside: { pos: v(CASE.x + 1, CASE.y + 0.3, 4), look: v(CASE.x + 1.9, CASE.y, WALL_Z), half: 5.2 }, // l'elenco dei premi sta a destra
      press: { pos: v(PRESS.x - 1, 3.4, 6), look: v(PRESS.x, 2, PRESS.z), half: 2.6 },
    },
    update: (t) => {
      spin(t);
      tape.offset.x = (t * 0.018) % 1;
    },
  };
}
