import * as THREE from 'three';
import { std, vinyl, flat, mesh, G, canvasTexture, roundRect, mergeStatic, FONT } from './toon.js';
import { grid, limb } from './sculpt.js';

// Il salottino: un salotto moderno dentro uno studio TV. Poltrone attorno al tavolino, tappeto a forma di campo,
// maxischermo con lo stadio e due librerie illuminate con maglia, lavagna tattica, coppe e palloni.
const WALL_Z = -5.8;
export const SCREEN = { w: 10, h: 4.5, y: 3.35, z: WALL_Z + 0.56 };
export const CORNER = { x: -10.6, z: WALL_Z + 1.3 };
const PLAY_Y = 0.36; // centro del tasto play, in quota di altezza dello schermo
const NAVY = 0x14265c;
const NIGHT = 0x0c1638;
const GOLD = 0xd9ab45;
const LED = 0xffd98a;
const WOOD = 0x7a4e33;

const TABLE = { x: 1.4, z: 0.25 };
// da sinistra a destra: attorno al tavolino, girati verso il centro
const SEATS = [
  { x: -1.05, y: 0.08, z: -0.75, rotY: 0.42 },
  { x: 1.4, y: 0.08, z: -1.95, rotY: 0 },
  { x: 3.85, y: 0.08, z: -0.75, rotY: -0.42 },
];
const SIT_Z = 0.37; // quanto sta avanti chi siede rispetto al centro della poltrona
const HOST = { x: -4.15, y: 0.12, z: 0.1, rotY: 0.25 };

/** Pallone vero: 12 pentagoni e 20 esagoni, calcolati direzione per direzione. */
export function ballTexture() {
  const phi = (1 + Math.sqrt(5)) / 2;
  const faces = [];
  const add = (x, y, z, dist, pentagon) => {
    const l = Math.hypot(x, y, z) * dist;
    faces.push({ x: x / l, y: y / l, z: z / l, pentagon });
  };
  const S = [-1, 1];
  // 2.327 e 2.267 = distanza dal centro di pentagoni ed esagoni nell'icosaedro troncato
  for (const a of S) for (const b of S) {
    for (const [x, y, z] of [[0, a, b * phi], [a, b * phi, 0], [b * phi, 0, a]]) add(x, y, z, 2.327, true);
    for (const [x, y, z] of [[0, a * phi, b / phi], [a * phi, b / phi, 0], [b / phi, 0, a * phi]]) add(x, y, z, 2.267, false);
    for (const c of S) add(a, b, c, 2.267, false);
  }
  return canvasTexture(512, 256, (g, w, h) => {
    const img = g.createImageData(w, h);
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const th = (j / h) * Math.PI;
      const ph = (i / w) * Math.PI * 2;
      const [x, y, z] = [Math.sin(th) * Math.cos(ph), Math.cos(th), Math.sin(th) * Math.sin(ph)];
      let best = 0, second = 0, pentagon = false;
      for (const f of faces) {
        const d = x * f.x + y * f.y + z * f.z;
        if (d > best) { second = best; best = d; pentagon = f.pentagon; }
        else if (d > second) second = d;
      }
      const c = pentagon ? [20, 34, 78] : best - second < 0.007 ? [120, 128, 155] : [252, 252, 250];
      img.data.set([...c, 255], (j * w + i) * 4);
    }
    g.putImageData(img, 0, 0);
  });
}

export function trophy(parent, x, y, z, size, color = 0xf2c14e) {
  const pts = [[0, 0], [0.18, 0], [0.18, 0.05], [0.06, 0.08], [0.05, 0.22], [0.16, 0.3], [0.2, 0.5], [0.19, 0.52]].map(([a, b]) => new THREE.Vector2(a, b));
  const gold = std(color, 0.25, 0.8);
  const cup = new THREE.Group();
  cup.position.set(x, y, z);
  cup.scale.setScalar(size);
  parent.add(cup);
  mesh(cup, new THREE.LatheGeometry(pts, 32), gold);
  for (const s of [-1, 1]) mesh(cup, G.torus(0.08, 0.018), gold, { pos: [s * 0.2, 0.4, 0] });
}

/** Poltrona a pozzetto: schienale curvo in velluto, cuscini, piedini dorati. */
function armchair(parent, { x, y, z, rotY }) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = rotY;
  parent.add(g);
  const velvet = std(0x2c55c4, 0.8);
  const cushion = std(0x4a74e0, 0.85);
  const gold = std(GOLD, 0.3, 0.7);
  // guscio: mezzo anello aperto davanti, con i bordi smussati
  const s = new THREE.Shape();
  const open = 0.95; // mezza apertura frontale, in radianti
  s.absarc(0, 0, 0.84, -Math.PI / 2 + open, Math.PI * 1.5 - open, false);
  s.absarc(0, 0, 0.7, Math.PI * 1.5 - open, -Math.PI / 2 + open, true);
  const shell = new THREE.ExtrudeGeometry(s, { depth: 0.6, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 5, curveSegments: 40 });
  mesh(g, shell, velvet, { pos: [0, 0.2, 0], rot: [-Math.PI / 2, 0, 0] });
  // la seduta finisce a z = 0.6: gli stinchi di chi siede (SIT_Z) le stanno davanti, non dentro
  mesh(g, G.rbox(1.15, 0.22, 1.1, 0.08), velvet, { pos: [0, 0.25, 0.03] });
  mesh(g, G.rbox(1.05, 0.14, 1.0, 0.07), cushion, { pos: [0, 0.39, 0.1] });
  const back = new THREE.Group();
  back.position.set(0, 0.92, -0.28);
  back.rotation.x = -0.1;
  g.add(back);
  mesh(back, G.rbox(1.12, 0.95, 0.34, 0.14), cushion);
  // bottoni sullo schienale e cordoncino dorato lungo il bordo del guscio
  for (const [bx, by] of [[-0.3, 0.24], [0, 0.24], [0.3, 0.24], [-0.15, 0.02], [0.15, 0.02]]) mesh(back, G.sphere(0.035, 12, 8), velvet, { pos: [bx, by, 0.168], scale: [1, 1, 0.5] });
  const rim = Array.from({ length: 13 }, (_, i) => {
    const a = open + (i / 12) * (Math.PI * 2 - open * 2);
    return [Math.sin(a) * 0.77, 0.86, Math.cos(a) * 0.77];
  });
  mesh(g, limb(rim, rim.map(() => 0.018), { sides: 8, rings: 48 }), gold);
  for (const a of [0.8, 2.34, 3.94, 5.48]) mesh(g, G.cyl(0.045, 0.03, 0.16, 12), gold, { pos: [Math.cos(a) * 0.6, 0.08, Math.sin(a) * 0.6] });
}

function plant(parent, x, z) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  parent.add(g);
  mesh(g, G.cyl(0.55, 0.42, 1.0, 40), std(0xf1eee6, 0.6), { pos: [0, 0.5, 0] });
  mesh(g, G.cyl(0.49, 0.49, 0.02, 40), std(0x3b2a20, 1), { pos: [0, 1.005, 0] });
  const greens = [0x3f9b5a, 0x2f8049, 0x4fae66].map((c) => vinyl({ color: c, side: THREE.DoubleSide }));
  for (let i = 0; i < 17; i++) {
    const inner = i / 16; // le foglie interne stanno dritte, le esterne ricadono
    const len = 2.5 - inner * 1.0 + (i % 3) * 0.12;
    const bend = 0.25 + inner * 0.95;
    const leaf = mesh(g, grid(6, 16, (u, v) => {
      const w = 0.2 * Math.sin(Math.PI * Math.min(1, v * 0.93 + 0.07) ** 0.8) * (u * 2 - 1);
      const lean = v * v * bend;
      return [w, v * len * (1 - lean * 0.38), v * len * lean * 0.75 + 0.05 - Math.abs(w) * 0.35];
    }), greens[i % 3], { pos: [0, 0.98, 0] });
    leaf.rotation.y = i * 2.4;
  }
}

/** Cono da cantiere: l'easter egg sulla mensola. */
function cone(parent, x, y, z) {
  const orange = std(0xf0602a, 0.6);
  mesh(parent, G.rbox(0.56, 0.07, 0.56, 0.03), orange, { pos: [x, y + 0.035, z] });
  mesh(parent, G.cyl(0.035, 0.21, 0.72, 32), orange, { pos: [x, y + 0.42, z] });
  for (const [h, r] of [[0.32, 0.165], [0.54, 0.115]]) mesh(parent, G.cyl(r - 0.018, r + 0.018, 0.11, 32), std(0xffffff, 0.6), { pos: [x, y + h, z] });
}

/** Telefono rosso: la linea diretta con la sede della lega. */
export function redPhone(parent, x, y, z, size = 1) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.scale.setScalar(size);
  parent.add(g);
  const red = std(0xc4161c, 0.3);
  mesh(g, G.rbox(0.62, 0.16, 0.5, 0.06), red, { pos: [0, 0.08, 0] });
  mesh(g, G.rbox(0.4, 0.2, 0.34, 0.07), red, { pos: [0, 0.2, -0.05] });
  mesh(g, G.cyl(0.13, 0.13, 0.03, 32), std(0xf1f3f5, 0.4), { pos: [0, 0.23, 0.14], rot: [0.9, 0, 0] });
  mesh(g, G.cyl(0.05, 0.05, 0.035, 20), red, { pos: [0, 0.234, 0.145], rot: [0.9, 0, 0] });
  mesh(g, limb([[-0.33, 0.33, -0.05], [-0.16, 0.4, -0.05], [0.16, 0.4, -0.05], [0.33, 0.33, -0.05]], [0.075, 0.045, 0.045, 0.075], { sides: 14 }), red);
  for (const s of [-1, 1]) mesh(g, G.cyl(0.09, 0.1, 0.09, 24), red, { pos: [s * 0.32, 0.3, -0.05] });
}

/** Maglia numero 10 appesa: sagoma estrusa più il numero. */
function jersey(parent, pos) {
  const g = new THREE.Group();
  g.position.set(...pos);
  parent.add(g);
  const half = [[0.2, 0.95], [0.5, 0.88], [1.0, 0.45], [0.74, 0.12], [0.52, 0.32], [0.52, -0.95]];
  const s = new THREE.Shape();
  half.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y)));
  [...half].reverse().forEach(([x, y]) => s.lineTo(-x, y));
  s.quadraticCurveTo(0, 0.68, 0.2, 0.95);
  mesh(g, new THREE.ExtrudeGeometry(s, { depth: 0.06, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 3 }), std(0x1d3a8c, 0.8));
  const ten = canvasTexture(256, 256, (c, w, h) => {
    c.fillStyle = '#ffcf5c';
    c.font = heading(240);
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText('10', w / 2 - 8, h / 2 + 12);
  });
  mesh(g, new THREE.PlaneGeometry(0.95, 0.95), new THREE.MeshBasicMaterial({ map: ten, transparent: true, depthWrite: false, toneMapped: false }), { pos: [0, -0.18, 0.12], shadow: false });
}

/** Libreria illuminata: un vano alto e uno basso. fill(gruppo) ci mette dentro gli oggetti. */
function bookcase(parent, side, fill) {
  const g = new THREE.Group();
  g.position.set(side * 7.75, 0, WALL_Z + 0.75);
  g.rotation.y = -side * 0.2;
  parent.add(g);
  const wood = std(WOOD, 0.6);
  const glow = canvasTexture(256, 512, (c, w, h) => {
    const grad = c.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#fff0cc');
    grad.addColorStop(0.5, '#f3cf8c');
    grad.addColorStop(1, '#d9a659');
    c.fillStyle = grad;
    c.fillRect(0, 0, w, h);
  });
  mesh(g, new THREE.PlaneGeometry(3.1, 5.2), new THREE.MeshBasicMaterial({ map: glow, toneMapped: false }), { pos: [0, 2.9, -0.3], shadow: false });
  for (const s of [-1, 1]) mesh(g, G.rbox(0.16, 5.7, 0.8, 0.04), wood, { pos: [s * 1.6, 2.85, 0] });
  for (const y of [0.25, 2.1, 5.62]) mesh(g, G.rbox(3.2, y < 1 ? 0.5 : 0.16, 0.76, 0.04), wood, { pos: [0, y, 0] });
  fill(g);
}

// --- grafica degli schermi -------------------------------------------------

export const heading = (px) => `italic 800 ${px}px ${FONT}`;

/**
 * Stadio in notturna. È disegnato piccolo e poi ingrandito: resta morbido come uno sfondo fuori fuoco,
 * quindi le scritte sopra si leggono bene e il pubblico non sfarfalla quando la camera si muove.
 */
function drawStadium(g, w, h) {
  const horizon = h * 0.62;
  const sky = g.createLinearGradient(0, 0, 0, horizon);
  sky.addColorStop(0, '#0a1744');
  sky.addColorStop(1, '#2b5cc4');
  g.fillStyle = sky;
  g.fillRect(0, 0, w, h);

  g.fillStyle = '#13265f';
  g.beginPath();
  g.moveTo(0, h * 0.22);
  g.quadraticCurveTo(w / 2, h * 0.44, w, h * 0.22);
  g.lineTo(w, horizon);
  g.lineTo(0, horizon);
  g.fill();
  const crowd = ['#4668b8', '#2f4d9c', '#8a7a55', '#3a5aab', '#243f88'];
  for (let row = 0; row < 20; row++) for (let i = 0; i < 100; i++) {
    const x = (i + (row % 2) / 2) * (w / 100);
    const y = h * (0.245 + 0.44 * (x / w) * (1 - x / w)) + row * 5;
    if (y > horizon - 4) continue;
    g.fillStyle = crowd[(i * 13 + row * 29 + ((i * row) % 7)) % crowd.length];
    g.fillRect(x, y, 3.4, 3.4);
  }

  for (const x of [w * 0.07, w * 0.93]) {
    const glow = g.createRadialGradient(x, h * 0.13, 0, x, h * 0.13, h * 0.5);
    glow.addColorStop(0, 'rgba(255,250,230,1)');
    glow.addColorStop(0.1, 'rgba(255,240,190,.6)');
    glow.addColorStop(1, 'rgba(255,236,170,0)');
    g.fillStyle = glow;
    g.fillRect(0, 0, w, h);
  }

  g.save();
  g.beginPath();
  g.rect(0, horizon, w, h - horizon);
  g.clip();
  for (let i = -9; i < 9; i++) {
    g.fillStyle = i % 2 ? '#38ad5c' : '#2d9a50';
    g.beginPath();
    g.moveTo(w / 2 + i * w * 0.06, horizon);
    g.lineTo(w / 2 + (i + 1) * w * 0.06, horizon);
    g.lineTo(w / 2 + (i + 1) * w * 0.15, h);
    g.lineTo(w / 2 + i * w * 0.15, h);
    g.fill();
  }
  g.restore();
  g.strokeStyle = 'rgba(255,255,255,.85)';
  g.lineWidth = 2;
  const top = horizon + 4;
  const box = (a, b, bottom) => {
    g.beginPath();
    g.moveTo(w / 2 - a * w, top);
    g.lineTo(w / 2 - b * w, bottom);
    g.lineTo(w / 2 + b * w, bottom);
    g.lineTo(w / 2 + a * w, top);
    g.stroke();
  };
  g.beginPath();
  g.moveTo(0, top);
  g.lineTo(w, top);
  g.stroke();
  box(0.26, 0.34, h * 0.85);
  box(0.13, 0.16, h * 0.72);
}

/** Schermo: giornata e tema in corso sopra lo stadio. */
function drawScreen(g, w, h, backdrop, title, subtitle) {
  g.imageSmoothingQuality = 'high';
  g.drawImage(backdrop, 0, 0, w, h);
  g.textAlign = 'center';
  g.textBaseline = 'middle';

  // il tema va a capo su due righe se serve, poi si rimpicciolisce
  let size = 104;
  let lines;
  do {
    size -= 4;
    g.font = heading(size);
    lines = [''];
    for (const word of subtitle.split(' ')) {
      const longer = `${lines.at(-1)} ${word}`.trim();
      if (lines.at(-1) && g.measureText(longer).width > w - 560) lines.push(word);
      else lines[lines.length - 1] = longer;
    }
  } while (lines.length > 2 && size > 48);

  const lineH = size * 1.12;
  const boxH = lines.length * lineH + 48;
  const top = h * 0.345;
  g.fillStyle = '#0c1638';
  roundRect(g, 220, top, w - 440, boxH, 20);
  g.fill();
  g.fillStyle = '#d9ab45';
  g.fillRect(260, top + boxH - 9, w - 520, 9);
  g.fillStyle = '#ffffff';
  lines.forEach((l, i) => g.fillText(l, w / 2, top + 22 + lineH * (i + 0.5), w - 520));

  const y = h * 0.2;
  g.font = heading(210);
  g.lineJoin = 'round';
  g.lineWidth = 30;
  g.strokeStyle = '#0c1638';
  g.strokeText(title, w / 2, y, w - 500);
  const gold = g.createLinearGradient(0, y - 80, 0, y + 80);
  gold.addColorStop(0.5, '#ffffff');
  gold.addColorStop(0.52, '#e6b64c'); // stacco netto bianco/oro come nel logo
  g.fillStyle = gold;
  g.fillText(title, w / 2, y, w - 500);
}

/** Schermo a riposo: il tasto play da cui si sceglie la puntata. */
function drawPlay(g, w, h, backdrop) {
  g.imageSmoothingQuality = 'high';
  g.drawImage(backdrop, 0, 0, w, h);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const [x, y, r] = [w / 2, h * PLAY_Y, 165];
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
  g.fillStyle = '#ffcf5c';
  g.fill();
  g.lineWidth = 16;
  g.strokeStyle = '#0c1638';
  g.stroke();
  g.beginPath(); // il triangolo è spostato a destra: così sembra centrato
  g.moveTo(x - 50, y - 85);
  g.lineTo(x + 95, y);
  g.lineTo(x - 50, y + 85);
  g.closePath();
  g.fillStyle = '#0c1638';
  g.fill();
  g.font = heading(96);
  g.lineJoin = 'round';
  g.lineWidth = 22;
  g.strokeText('Scegli la puntata', x, h * 0.67);
  g.fillStyle = '#ffffff';
  g.fillText('Scegli la puntata', x, h * 0.67);
}

/** Lavagna tattica: campo dall'alto, 4-3-3 e frecce. Nessun nome né dato: è solo scenografia. */
function drawTactics(g, w, h) {
  const [x, y, pw, ph] = [24, 24, w - 48, h - 48];
  g.fillStyle = '#26904a';
  g.fillRect(0, 0, w, h);
  for (let i = 0; i < 8; i++) {
    g.fillStyle = i % 2 ? '#2fa251' : '#26904a';
    g.fillRect(x, y + (i * ph) / 8, pw, ph / 8 + 1);
  }
  g.strokeStyle = '#ffffff';
  g.lineWidth = 6;
  g.strokeRect(x, y, pw, ph);
  g.strokeRect(x + pw * 0.22, y, pw * 0.56, ph * 0.16);
  g.strokeRect(x + pw * 0.22, y + ph * 0.84, pw * 0.56, ph * 0.16);
  g.beginPath();
  g.moveTo(x, y + ph / 2);
  g.lineTo(x + pw, y + ph / 2);
  g.moveTo(x + pw / 2 + 70, y + ph / 2);
  g.arc(x + pw / 2, y + ph / 2, 70, 0, Math.PI * 2);
  g.stroke();
  const at = (u, v) => [x + u * pw, y + v * ph];
  g.strokeStyle = '#ffd84a';
  g.lineWidth = 9;
  for (const [a, b] of [[at(0.18, 0.27), at(0.36, 0.1)], [at(0.82, 0.27), at(0.64, 0.1)], [at(0.5, 0.52), at(0.5, 0.33)]]) {
    const dir = Math.atan2(b[1] - a[1], b[0] - a[0]);
    g.beginPath();
    g.moveTo(...a);
    g.lineTo(...b);
    for (const s of [-1, 1]) {
      g.moveTo(...b);
      g.lineTo(b[0] - Math.cos(dir + s * 0.5) * 30, b[1] - Math.sin(dir + s * 0.5) * 30);
    }
    g.stroke();
  }
  for (const [u, v] of [[0.5, 0.93], [0.14, 0.72], [0.38, 0.76], [0.62, 0.76], [0.86, 0.72], [0.24, 0.52], [0.5, 0.57], [0.76, 0.52], [0.18, 0.29], [0.5, 0.25], [0.82, 0.29]]) {
    g.beginPath();
    g.arc(...at(u, v), 22, 0, Math.PI * 2);
    g.fillStyle = '#14265c';
    g.fill();
    g.strokeStyle = '#ffffff';
    g.lineWidth = 5;
    g.stroke();
  }
}

/** Tappeto: un campo da calcio rotondo, con il cerchio di centrocampo attorno al tavolino. */
const rug = () => canvasTexture(1024, 1024, (g, w) => {
  const c = w / 2;
  for (let i = 0; i < 10; i++) {
    g.fillStyle = i % 2 ? '#3aa75d' : '#329a54';
    g.fillRect((i * w) / 10, 0, w / 10 + 1, w);
  }
  g.strokeStyle = '#f6fff8';
  g.lineWidth = 10;
  g.beginPath();
  g.moveTo(0, c);
  g.lineTo(w, c);
  g.moveTo(c * 1.44, c);
  g.arc(c, c, c * 0.44, 0, Math.PI * 2);
  g.stroke();
  g.beginPath();
  g.arc(c, c, c * 0.93, 0, Math.PI * 2);
  g.stroke();
});

/** Parquet a doghe larghe, poco contrastato: da lontano resta calmo. */
const parquet = () => canvasTexture(1024, 1024, (g, w, h) => {
  const tones = ['#a87650', '#a27049', '#ad7b54', '#9e6d47'];
  const rows = 8;
  const rh = h / rows;
  for (let r = 0; r < rows; r++) for (let k = -1; k < 2; k++) {
    const x = k * 512 + ((r * 197) % 512);
    g.fillStyle = tones[(r * 3 + (k + 1) * 2 + (r >> 1)) % tones.length];
    g.fillRect(x, r * rh, 512, rh);
    g.fillStyle = 'rgba(60,34,18,.28)';
    g.fillRect(x, r * rh, 3, rh);
    g.fillRect(x, r * rh, 512, 3);
  }
}, { repeat: [4, 3] });

/** Parete blu a pannelli verticali, più chiara dietro lo schermo come se fosse illuminata. */
const wallTexture = () => canvasTexture(2048, 1024, (g, w, h) => {
  g.fillStyle = '#122459';
  g.fillRect(0, 0, w, h);
  const glow = g.createRadialGradient(w / 2, h * 0.78, 0, w / 2, h * 0.78, w * 0.42);
  glow.addColorStop(0, '#2b54b4');
  glow.addColorStop(1, 'rgba(18,36,89,0)');
  g.fillStyle = glow;
  g.fillRect(0, 0, w, h);
  for (let x = 0; x < w; x += 64) {
    g.fillStyle = 'rgba(6,12,40,.35)';
    g.fillRect(x, 0, 5, h);
    g.fillStyle = 'rgba(255,255,255,.05)';
    g.fillRect(x + 5, 0, 5, h);
  }
});

/** Costruisce lo studio: posti degli ospiti, posto del presentatore, setScreen(title, subtitle) o setScreen() per il tasto play, setLive(texture), spots = centri degli oggetti cliccabili. */
export function buildStudio(scene, { christmas = false } = {}) {
  const room = new THREE.Group();
  const gold = std(GOLD, 0.3, 0.7);
  const wood = std(WOOD, 0.6);
  const navy = std(NAVY, 0.5);

  mesh(room, new THREE.PlaneGeometry(44, 30), new THREE.MeshStandardMaterial({ map: parquet(), roughness: 0.85 }), { rot: [-Math.PI / 2, 0, 0], pos: [0, 0, 8] }).castShadow = false;
  mesh(room, new THREE.PlaneGeometry(44, 22), new THREE.MeshStandardMaterial({ map: wallTexture(), roughness: 0.9 }), { pos: [0, 11, WALL_Z] }).castShadow = false;
  mesh(room, G.rbox(44, 0.3, 0.12, 0.03), wood, { pos: [0, 0.15, WALL_Z + 0.06] });

  // tappeto-campo con bordo dorato
  mesh(room, G.cyl(4.3, 4.3, 0.04, 96), gold, { pos: [TABLE.x, 0.02, TABLE.z] }).castShadow = false;
  mesh(room, G.cyl(4.2, 4.2, 0.08, 96), new THREE.MeshStandardMaterial({ map: rug(), roughness: 1 }), { pos: [TABLE.x, 0.04, TABLE.z] }).castShadow = false;

  // maxischermo
  const screenCanvas = document.createElement('canvas');
  screenCanvas.width = 2048;
  screenCanvas.height = 922;
  const backdrop = document.createElement('canvas');
  backdrop.width = 512;
  backdrop.height = 230;
  drawStadium(backdrop.getContext('2d'), backdrop.width, backdrop.height);
  const screenTex = new THREE.CanvasTexture(screenCanvas);
  screenTex.colorSpace = THREE.SRGBColorSpace;
  screenTex.anisotropy = 8;
  function setScreen(title, subtitle) {
    const target = [screenCanvas.getContext('2d'), screenCanvas.width, screenCanvas.height, backdrop];
    if (title) drawScreen(...target, title, subtitle);
    else drawPlay(...target);
    screenTex.needsUpdate = true;
  }
  mesh(room, G.rbox(10.9, 5.4, 0.3, 0.12), wood, { pos: [0, 3.3, WALL_Z + 0.2] });
  mesh(room, G.rbox(10.3, 4.8, 0.2, 0.08), gold, { pos: [0, 3.35, WALL_Z + 0.35] });
  mesh(room, G.rbox(10.18, 4.68, 0.2, 0.08), std(NIGHT, 0.5), { pos: [0, 3.35, WALL_Z + 0.42] });
  const screenMat = new THREE.MeshBasicMaterial({ map: screenTex, toneMapped: false });
  mesh(room, new THREE.PlaneGeometry(SCREEN.w, SCREEN.h), screenMat, { pos: [0, SCREEN.y, SCREEN.z], shadow: false });
  /** Collegamento in diretta: al posto della grafica, l'immagine di un'altra scena (null = torna la grafica). */
  function setLive(texture) {
    const map = texture ?? screenTex;
    if (screenMat.map === map) return;
    screenMat.map = map;
    screenMat.toneMapped = !!texture; // la diretta arriva in luce lineare, come il resto della scena
    screenMat.needsUpdate = true;
  }

  const logo = new THREE.TextureLoader().load('asset/brand/logo.webp');
  logo.colorSpace = THREE.SRGBColorSpace;
  logo.anisotropy = 8;
  mesh(room, new THREE.PlaneGeometry(4.1, 2.08), new THREE.MeshBasicMaterial({ map: logo, transparent: true, depthWrite: false, toneMapped: false }), { pos: [0, 7.1, WALL_Z + 0.5], shadow: false });

  // librerie: maglia, lavagna tattica, coppe e palloni
  const ballMat = new THREE.MeshStandardMaterial({ map: ballTexture(), roughness: 0.45 });
  const spots = { play: new THREE.Vector3(0, SCREEN.y + (0.5 - PLAY_Y - 0.1) * SCREEN.h, SCREEN.z), trophies: [], pouf: new THREE.Vector3(6.5, 0.62, -0.5), breakfast: new THREE.Vector3(TABLE.x + 0.5, 0.6, TABLE.z + 0.55), paper: new THREE.Vector3(TABLE.x - 0.45, 0.65, TABLE.z + 0.5) };
  /** Centro di un oggetto della libreria g, in coordinate della scena. */
  const spotIn = (g, x, y, z) => {
    g.updateMatrixWorld(true);
    return g.localToWorld(new THREE.Vector3(x, y, z));
  };
  const cup = (g, x, size) => {
    trophy(g, x, 0.5, 0, size);
    spots.trophies.push(spotIn(g, x, 0.5 + size * 0.26, 0));
  };
  bookcase(room, -1, (g) => {
    cone(g, 1.12, 2.18, 0.1);
    spots.cone = spotIn(g, 1.12, 2.55, 0.1);
    redPhone(g, -1.05, 2.18, 0.12);
    spots.phone = spotIn(g, -1.05, 2.42, 0.12);
    jersey(g, [0, 3.8, -0.1]);
    spots.jersey = spotIn(g, 0, 3.8, 0);
    cup(g, -0.75, 2.2);
    cup(g, 0.8, 1.6);
    mesh(g, G.sphere(0.32), ballMat, { pos: [0.05, 0.82, 0.08], rot: [0.5, 0.3, 0] });
  });
  bookcase(room, 1, (g) => {
    spots.tactics = spotIn(g, 0, 3.85, 0);
    mesh(g, G.rbox(2.25, 2.95, 0.1, 0.04), std(NIGHT, 0.5), { pos: [0, 3.85, -0.12] });
    mesh(g, new THREE.PlaneGeometry(2.1, 2.8), new THREE.MeshBasicMaterial({ map: canvasTexture(576, 768, drawTactics), toneMapped: false }), { pos: [0, 3.85, -0.055], shadow: false });
    mesh(g, G.sphere(0.42), ballMat, { pos: [-0.8, 0.92, 0], rot: [0.4, 1, 0] });
    cup(g, 0.1, 2.2);
    mesh(g, G.sphere(0.32), ballMat, { pos: [0.95, 0.82, 0.05], rot: [1, 0.2, 0.4] });
  });
  if (!christmas) plant(room, CORNER.x, CORNER.z); // a Natale qui c'è l'albero
  // pallone gigante, a terra come un pouf
  mesh(room, G.sphere(0.62, 48, 32), ballMat, { pos: spots.pouf.toArray(), rot: [0.35, 0.5, 0.2] });

  // tavolino con pallone, tazze e giornale rosa
  const table = new THREE.Group();
  table.position.set(TABLE.x, 0.08, TABLE.z);
  room.add(table);
  mesh(table, G.cyl(0.62, 0.72, 0.42, 48), navy, { pos: [0, 0.21, 0] });
  mesh(table, G.cyl(1.17, 1.17, 0.05, 72), gold, { pos: [0, 0.445, 0] });
  mesh(table, G.cyl(1.14, 1.14, 0.09, 72), std(0xf7f6f2, 0.3), { pos: [0, 0.475, 0] });
  mesh(table, G.torus(0.13, 0.03), gold, { pos: [0, 0.55, -0.1], rot: [Math.PI / 2, 0, 0] });
  mesh(table, G.sphere(0.25), ballMat, { pos: [0, 0.77, -0.1], rot: [0.5, 0.4, 0] });
  for (const [x, z, color] of [[-0.75, -0.25, 0x2c55c4], [0.4, -0.7, 0xffffff], [0.8, 0, GOLD]]) {
    mesh(table, G.cyl(0.1, 0.085, 0.2, 24), std(color, 0.4), { pos: [x, 0.62, z] });
    mesh(table, G.torus(0.055, 0.016), std(color, 0.4), { pos: [x + 0.12, 0.63, z] });
  }
  // il giornale: porta alla redazione
  mesh(table, G.rbox(0.62, 0.06, 0.76, 0.01), std(0xf6c6d0, 0.9), { pos: [-0.45, 0.55, 0.5], rot: [0, 0.3, 0] });
  const front = canvasTexture(186, 228, (c, w, h) => {
    c.fillStyle = '#f6c6d0';
    c.fillRect(0, 0, w, h);
    c.fillStyle = '#1d1a18';
    c.fillRect(8, 8, w - 16, 44);
    c.fillStyle = '#fff';
    c.font = heading(38);
    c.textAlign = 'center';
    c.fillText('GAZZETTA', w / 2, 43, w - 30);
    c.fillStyle = '#d7102f';
    c.fillRect(8, 60, w - 16, 22);
    c.fillStyle = '#5a4a4c';
    for (let i = 0; i < 9; i++) for (const x of [8, w / 2 + 4]) c.fillRect(x, 94 + i * 14, w / 2 - 12, 6);
  });
  mesh(table, new THREE.PlaneGeometry(0.6, 0.74), new THREE.MeshBasicMaterial({ map: front, toneMapped: false }), { pos: [-0.45, 0.582, 0.5], rot: [-Math.PI / 2, 0, 0.3], shadow: false });

  for (const seat of SEATS) armchair(room, seat);

  // il presentatore sta in piedi sulla sua pedana
  mesh(room, G.cyl(1.02, 1.02, 0.06, 72), flat(LED), { pos: [HOST.x, 0.03, HOST.z], shadow: false });
  mesh(room, G.cyl(0.98, 0.98, 0.12, 72), navy, { pos: [HOST.x, 0.06, HOST.z] });

  // tutto l'arredo è fermo: una mesh per materiale
  mergeStatic(room, { deep: true });
  scene.add(room);
  const seats = SEATS.map((s) => ({ ...s, x: s.x + Math.sin(s.rotY) * SIT_Z, z: s.z + Math.cos(s.rotY) * SIT_Z }));
  return { seats, host: HOST, setScreen, setLive, spots };
}
