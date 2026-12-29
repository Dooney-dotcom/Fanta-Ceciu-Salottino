import * as THREE from 'three';
import { std, flat, mesh, G, canvasTexture, mergeStatic } from './toon.js';
import { label, plate } from './garden.js';
import { heading, trophy } from './studio.js';
import { limb } from './sculpt.js';

// La redazione della Gazzetta, con i colori del giornale: carta rosa, nero e rosso.
// A sinistra la scrivania del direttore e il ricordo della bomba, al centro la parete delle prime pagine, a destra la rotativa e la vetrina dei premi.
const WALL_Z = -6;
const WALL = { cols: 5, rows: 2, w: 2.3, h: 1.3, gap: 0.16, y: 4.72 };
const PRESS = { x: 9.1, z: -3.6 };
const DESK = { x: -8.3, z: -2.6 };
const CASE = { x: 9, y: 6.4, w: 4.5, h: 3, cols: 4, rows: 2 };
const PINK = 0xf6c6d0;
const RED = 0xd7102f;
const INK = '#1d1a18';

const BLACK = std(0x1d1a18, 0.45, 0.1);
const IRON = std(0x34302e, 0.45, 0.5);
const STEEL = std(0xb4b1b0, 0.3, 0.75);
const PAPER = std(PINK, 0.9);
const CRIMSON = std(RED, 0.45);

const noise = (i) => ((Math.sin(i * 127.1) * 43758.5453) % 1 + 1) % 1;

/** Testo a capo in larghezza, rimpicciolito finché non sta in max righe. */
function wrap(g, text, width, max, size) {
  for (;; size -= 3) {
    g.font = heading(size);
    const lines = [''];
    for (const word of text.split(' ')) {
      const longer = `${lines.at(-1)} ${word}`.trim();
      if (lines.at(-1) && g.measureText(longer).width > width) lines.push(word);
      else lines[lines.length - 1] = longer;
    }
    if (lines.length <= max || size < 24) return { lines, size };
  }
}

/** Una prima pagina, com'è quella vera: fondo nero, testata rossa, titolo bianco. */
const cover = (testata, { giornata, titolo }) => canvasTexture(736, 416, (g, w, h) => {
  g.fillStyle = INK;
  g.fillRect(0, 0, w, h);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillStyle = '#ff3b57';
  g.font = heading(30);
  g.fillText(`${testata} · GIORNATA ${giornata}`.toUpperCase(), w / 2, 50, w - 60);
  g.fillStyle = '#ffffff';
  const { lines, size } = wrap(g, titolo.toUpperCase(), w - 80, 3, 86);
  lines.forEach((l, i) => g.fillText(l, w / 2, 212 + (i - (lines.length - 1) / 2) * size * 1.06));
  g.fillStyle = '#d7102f';
  g.fillRect(w / 2 - 55, h - 48, 110, 8);
});

/** Carta da parati fatta di pagine di giornale, appena visibile. */
const wallpaper = () => canvasTexture(512, 512, (g, w, h) => {
  g.fillStyle = '#f3c3ce';
  g.fillRect(0, 0, w, h);
  g.fillStyle = 'rgba(120,40,60,.07)';
  for (let c = 0; c < 4; c++) for (let i = 0; i < 26; i++) g.fillRect(14 + c * 126, 14 + i * 19, 100 * (i % 6 === 5 ? 0.5 : 0.92 + noise(i + c * 30) * 0.08), i % 13 === 0 ? 14 : 7);
}, { repeat: [16, 6] });

/** Pavimento a scacchi, bianco sporco e nero. */
const checks = () => canvasTexture(256, 256, (g, w) => {
  g.fillStyle = '#efe3e1';
  g.fillRect(0, 0, w, w);
  g.fillStyle = '#3a3331';
  g.fillRect(0, 0, w / 2, w / 2);
  g.fillRect(w / 2, w / 2, w / 2, w / 2);
}, { repeat: [13, 9] });

/** Fotocopia di giornale: titolo e colonne finte. */
const newsprint = () => canvasTexture(256, 340, (g, w, h) => {
  g.fillStyle = '#f6c6d0';
  g.fillRect(0, 0, w, h);
  g.fillStyle = INK;
  g.fillRect(16, 16, w - 32, 40);
  g.fillStyle = '#d7102f';
  g.fillRect(16, 64, w - 32, 5);
  g.fillStyle = 'rgba(30,20,20,.55)';
  for (let c = 0; c < 3; c++) for (let i = 0; i < 17; i++) if (c || i > 8) g.fillRect(16 + c * 77, 84 + i * 14, 68, 6);
  g.fillStyle = 'rgba(30,20,20,.8)';
  g.fillRect(16, 84, 68, 112);
});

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
  plate(parent, front, 0.58, 0.77, [x, y + n * 0.08 + 0.004, z], [-Math.PI / 2, 0, turn]);
}

function monitor(parent, map, x, y, z, turn = 0) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = turn;
  parent.add(g);
  mesh(g, G.rbox(0.5, 0.04, 0.32, 0.01), STEEL, { pos: [0, 0.02, 0] });
  mesh(g, G.rbox(0.08, 0.3, 0.06, 0.01), STEEL, { pos: [0, 0.16, -0.04] });
  mesh(g, G.rbox(1.32, 0.8, 0.07, 0.03), BLACK, { pos: [0, 0.68, 0] });
  plate(g, map, 1.24, 0.7, [0, 0.68, 0.04]);
}

function directorDesk(parent, front) {
  const { x, z } = DESK;
  mesh(parent, G.rbox(4, 0.12, 1.5, 0.03), CRIMSON, { pos: [x, 1.12, z] });
  mesh(parent, G.rbox(3.8, 1.06, 1.2, 0.03), BLACK, { pos: [x, 0.53, z] });
  plate(parent, label(700, 130, 'IL DIRETTORE', { bg: INK, fg: '#ffffff', size: 96 }), 2.4, 0.45, [x, 0.62, z + 0.61]);
  // macchina da scrivere
  mesh(parent, G.rbox(0.95, 0.2, 0.7, 0.06), IRON, { pos: [x + 0.2, 1.28, z + 0.15] });
  mesh(parent, G.rbox(0.9, 0.24, 0.3, 0.06), IRON, { pos: [x + 0.2, 1.42, z - 0.08] });
  mesh(parent, G.cyl(0.08, 0.08, 1.15, 20), BLACK, { pos: [x + 0.2, 1.6, z - 0.08], rot: [0, 0, Math.PI / 2] });
  mesh(parent, G.rbox(0.6, 0.6, 0.015, 0.005), PAPER, { pos: [x + 0.2, 1.88, z - 0.14], rot: [-0.2, 0, 0] });
  for (let r = 0; r < 3; r++) for (let k = 0; k < 8; k++) mesh(parent, G.cyl(0.035, 0.035, 0.03, 10), STEEL, { pos: [x - 0.12 + k * 0.095, 1.4 - r * 0.012, z + 0.22 + r * 0.09], shadow: false });
  pile(parent, front, x - 1.35, 1.18, z, 7, 0.2);
  // lampada da tavolo
  mesh(parent, G.cyl(0.2, 0.24, 0.05, 28), BLACK, { pos: [x + 1.4, 1.2, z] });
  mesh(parent, limb([[x + 1.4, 1.2, z], [x + 1.5, 1.7, z - 0.1], [x + 1.3, 2.1, z]], [0.03, 0.03, 0.03], { sides: 8 }), BLACK);
  mesh(parent, G.cyl(0.12, 0.34, 0.28, 32), CRIMSON, { pos: [x + 1.3, 2.12, z] });
  mesh(parent, G.sphere(0.13), flat(0xfff0d0), { pos: [x + 1.3, 1.98, z], shadow: false });

  // il ricordo della bomba: bruciatura, assi inchiodate e un cartello
  const wall = WALL_Z + 0.03;
  mesh(parent, new THREE.PlaneGeometry(4.4, 4.4), new THREE.MeshBasicMaterial({ map: scorch(), transparent: true, depthWrite: false }), { pos: [x - 0.2, 4.9, wall], shadow: false });
  for (const [dy, tilt] of [[0.75, 0.16], [-0.75, -0.12]]) mesh(parent, G.rbox(3, 0.34, 0.1, 0.02), std(0xa8764a, 0.85), { pos: [x - 0.2, 4.9 + dy, wall + 0.08], rot: [0, 0, tilt] });
  plate(parent, label(640, 230, 'NON CI AVETE\nFERMATO', { bg: '#ffffff', fg: '#d7102f', size: 92 }), 2.2, 0.79, [x - 0.2, 4.9, wall + 0.16], [0, 0, -0.05]);
}

/** La rotativa: i rulli girano (turn), la carta rosa ci passa in mezzo e finisce in pila. */
function press(parent, scene, front) {
  const { x, z } = PRESS;
  mesh(parent, G.rbox(4.3, 0.3, 2, 0.04), BLACK, { pos: [x, 0.15, z] });
  for (const s of [-1, 1]) {
    mesh(parent, G.rbox(0.22, 3.6, 1.7, 0.05), CRIMSON, { pos: [x + s * 1.6, 2.05, z] });
    mesh(parent, G.rbox(0.26, 0.3, 1.8, 0.04), BLACK, { pos: [x + s * 1.6, 3.9, z] });
  }
  plate(parent, label(700, 120, 'ROTATIVA N. 2', { bg: INK, fg: '#ffffff', size: 88 }), 2.7, 0.46, [x, 3.72, z + 0.8]);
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
  const sheet = (y, dz, h, tilt) => mesh(parent, G.rbox(2.5, h, 0.02, 0.005), PAPER, { pos: [x, y, z + dz], rot: [tilt, 0, 0] });
  sheet(2.65, 0.42, 0.7, -0.35);
  sheet(1.72, 0.42, 0.7, 0.35);
  sheet(0.72, 0.62, 0.95, -0.75);
  for (const [dx, n] of [[-0.8, 5], [0.05, 8], [0.9, 4]]) pile(parent, front, x + dx, 0, z + 1.75, n, dx * 0.2);
  return (t) => rolls.forEach(([roll, speed]) => { roll.rotation.x = t * speed * 2; });
}

/** La vetrina dell'Allenatore del Mese: una coppa per premio, dal primo mese; i posti ancora vuoti hanno il "?". */
function awards(parent, premi) {
  const { x, y, w, h, cols, rows } = CASE;
  const gold = std(0xf2c14e, 0.3, 0.7);
  const z = WALL_Z + 0.1;
  mesh(parent, G.rbox(w, h, 0.12, 0.03), BLACK, { pos: [x, y, z] });
  for (const s of [-1, 1]) {
    mesh(parent, G.rbox(0.12, h + 0.1, 0.6, 0.03), gold, { pos: [x + s * w / 2, y, z + 0.25] });
    mesh(parent, G.rbox(w + 0.12, 0.1, 0.6, 0.03), gold, { pos: [x, y + s * h / 2, z + 0.25] });
  }
  plate(parent, label(1000, 116, 'ALLENATORE DEL MESE', { bg: '#f2c14e', fg: INK, size: 104 }), w - 0.2, 0.5, [x, y + h / 2 - 0.32, z + 0.08]);
  // ponytail: 8 posti, i mesi di una stagione (ottobre-maggio); oltre, si vedono i più recenti
  const shown = premi.slice(0, cols * rows).reverse();
  for (let i = 0; i < cols * rows; i++) {
    const at = [x + ((i % cols) - (cols - 1) / 2) * 1.08, y - 0.1 - Math.floor(i / cols) * 1.02];
    if (i % cols === 0) mesh(parent, G.rbox(w - 0.1, 0.05, 0.5, 0.01), STEEL, { pos: [x, at[1], z + 0.25] });
    const won = shown[i];
    if (won) trophy(parent, at[0], at[1] + 0.02, z + 0.3, 1.15);
    const text = won ? `${won.mese.split(' ')[0]}\n${won.chi}`.toUpperCase() : '?';
    plate(parent, label(300, 100, text, { bg: won ? '#ffffff' : '#3a3331', fg: won ? INK : '#c9b9b5', size: won ? 46 : 70 }), 0.98, 0.32, [at[0], at[1] - 0.17, z + 0.5]);
  }
}

/** Banco della redazione: impaginazione a sinistra, disegni a destra. */
function workbench(parent, edizioni, testata, front) {
  const z = -3.1;
  mesh(parent, G.rbox(9.4, 0.12, 1.4, 0.03), std(0xfaf3f2, 0.4), { pos: [0, 1.08, z] });
  for (const s of [-1, 0, 1]) mesh(parent, G.rbox(0.14, 1.04, 1.2, 0.02), BLACK, { pos: [s * 4.5, 0.52, z] });
  mesh(parent, G.rbox(9, 0.7, 0.06, 0.01), CRIMSON, { pos: [0, 0.66, z + 0.5] });
  const page = edizioni[0] ? cover(testata, edizioni[0]) : front;
  monitor(parent, page, -4, 1.14, z - 0.1, 0.15);
  monitor(parent, page, -1.5, 1.14, z - 0.1, -0.1);
  pile(parent, front, 1.5, 1.14, z, 5, -0.15);
  // barattolo di matite
  mesh(parent, G.cyl(0.15, 0.13, 0.32, 24), BLACK, { pos: [4.1, 1.3, z] });
  [0xd7102f, 0xf2c14e, 0x3b82c4, 0x35a06a].forEach((c, i) => mesh(parent, G.cyl(0.025, 0.025, 0.5, 8), std(c, 0.6), { pos: [4.02 + i * 0.05, 1.55, z + (i % 2) * 0.05], rot: [0, 0, 0.25 - i * 0.16] }));
}

/** Costruisce la stanza; ritorna spots, shots (come in hq.js) e update(t). */
export function buildNewsroom(scene, { testata, edizioni, premi = [] }) {
  const room = new THREE.Group();
  mesh(room, new THREE.PlaneGeometry(54, 36), new THREE.MeshStandardMaterial({ map: checks(), roughness: 0.55 }), { rot: [-Math.PI / 2, 0, 0], pos: [0, 0, 8] }).castShadow = false;
  mesh(room, new THREE.PlaneGeometry(46, 16), new THREE.MeshStandardMaterial({ map: wallpaper(), roughness: 0.95 }), { pos: [0, 8, WALL_Z] }).castShadow = false;
  mesh(room, G.rbox(46, 1.9, 0.1, 0.02), BLACK, { pos: [0, 0.95, WALL_Z + 0.05] });
  mesh(room, G.rbox(46, 0.09, 0.14, 0.02), CRIMSON, { pos: [0, 1.93, WALL_Z + 0.07] });

  // testata
  mesh(room, G.rbox(12.7, 1.35, 0.2, 0.04), BLACK, { pos: [0, 7.8, WALL_Z + 0.12] });
  plate(room, label(1800, 180, testata.toUpperCase(), { bg: INK, fg: '#ffffff', size: 168 }), 12.3, 1.23, [0, 7.8, WALL_Z + 0.23]);

  // ultim'ora: i titoli scorrono
  const news = `ULTIM'ORA   ●   ${edizioni.slice(0, 3).map((e) => e.titolo.toUpperCase()).join('   ●   ')}   ●   `;
  const tape = canvasTexture(4096, 72, (g, w, h) => {
    g.fillStyle = '#d7102f';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#ffffff';
    g.textBaseline = 'middle';
    g.font = heading(44);
    g.fillText(news, 0, h / 2 + 2, w); // sempre un giro intero, senza stacco
  }, { repeat: [0.42, 1] });
  plate(room, tape, 12.7, 0.53, [0, 6.75, WALL_Z + 0.13]);

  // ponytail: in parete le ultime 10 edizioni; l'archivio completo si sceglie dal menu
  const front = newsprint();
  const shown = edizioni.slice(0, WALL.cols * WALL.rows);
  const at = (i) => [((i % WALL.cols) - (WALL.cols - 1) / 2) * (WALL.w + WALL.gap), WALL.y + (0.5 - Math.floor(i / WALL.cols)) * (WALL.h + WALL.gap), WALL_Z + 0.12];
  shown.forEach((e, i) => {
    const [x, y, z] = at(i);
    mesh(room, G.rbox(WALL.w, WALL.h, 0.08, 0.02), i ? std(0xffffff, 0.6) : CRIMSON, { pos: [x, y, z - 0.04] }); // l'ultima uscita ha la cornice rossa
    plate(room, cover(testata, e), WALL.w - 0.1, WALL.h - 0.1, [x, y, z + 0.01]);
  });

  directorDesk(room, front);
  workbench(room, edizioni, testata, front);
  if (premi.length) awards(room, premi);
  const spin = press(room, scene, front);
  mergeStatic(room, { deep: true });
  scene.add(room);

  const v = (...p) => new THREE.Vector3(...p);
  return {
    spots: [...shown.map((e, i) => ['pages', v(...at(i)), WALL.w / 2, WALL.h / 2, i]), ['press', v(PRESS.x, 2, PRESS.z), 2, 2], ['awards', v(CASE.x, CASE.y, WALL_Z + 0.1), CASE.w / 2, CASE.h / 2]],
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
