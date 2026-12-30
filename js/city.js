import * as THREE from 'three';
import { std, vinyl, soft, flat, mesh, G, canvasTexture, roundRect, mergeStatic } from './toon.js';
import { CAST } from './cast.js';
import { makeCharacter, pint } from './characters.js';
import { isChristmas } from './decor.js';
import { label, plate } from './garden.js';
import { limb } from './sculpt.js';
import { ballTexture, heading, redPhone } from './studio.js';

// La mappa di Bologna, in piccolo e senza pretese di scala: nord in alto, il centro dentro i viali, la pianura sopra e i colli sotto.
// Monumenti: due torri, piazza con la basilica, portico e santuario sul colle, stadio, stazione, ospedale, torri della fiera, giardini col laghetto.
const v = (x, y, z) => new THREE.Vector3(x, y, z);
const noise = (i) => ((Math.sin(i * 127.1) * 43758.5453) % 1 + 1) % 1;
const mix = (a, b, k) => a + (b - a) * k;

// Le coordinate qui sotto sono quelle della carta: con SPREAD la città si allarga, ma case, monumenti e luoghi hanno la loro misura.
const SPREAD = 1.7;
const BIG = { monument: 1.35, place: 1.45 };
const wide = (points) => points.map((p) => p.map((c) => c * SPREAD));
const CELL = 0.4; // passo del terreno
const LAND = { x0: -40, x1: 40, z0: -36, z1: 20 }; // il terreno disegnato; più in là è solo prato
const CITY = { x0: -20, x1: 20, z0: -14.4, z1: 13.6 }; // la parte disegnata fitta
const PHONE = matchMedia('(pointer: coarse)').matches; // meno memoria: carte e ombre più piccole
const GRASS = '#93b266';
const BRICK = 0xa2482f;
const TILE = 0x9e4a35;

/** I luoghi del gioco: dove stanno, quanto sono alti (il cartello sta sopra), cosa c'è scritto. */
const PLACES = {
  salottino: { x: 5.1, z: 3.4, h: 3.12, text: 'Il Salottino', color: '#ffc933', main: true },
  bar: { x: -4.7, z: 2.15, h: 2.97, text: 'Il Bar', color: '#c23b4e' },
  gazzetta: { x: -11.7, z: -5.61, h: 3.04, text: 'La Gazzetta', color: '#f2a3b6' },
  cantiere: { x: 15, z: -1.19, h: 3.62, text: 'Il Cantiere', color: '#f0803c' },
  borgo: { x: -5.8, z: -3.05, h: 3.1, text: 'Il Borgo', color: '#f2c21a' },
  baia: { x: 4.7, z: -10.7, h: 2.5, text: 'La Baia', color: '#2f8fa8' }, // è lontana: qui c'è l'aeroporto da cui si parte
  castello: { x: -9.4, z: 9.7, h: 2.75, text: 'Il Castello', color: '#7a1f3a' }, // accanto a San Luca: da lì parte la Via degli Dei
  tana: { x: 8.5, z: -5.5, h: 2.7, text: 'La Tana', color: '#f0c04a' }, // una casa col buco nel battiscopa: la città è là dentro
  sede: { x: 12.2, z: 6.97, h: 2.25, text: 'La Sede', color: '#5a7fb8' },
};

const CENTRE = [0.34, 1.02]; // la piazza
// i viali, dodici porte: da nord in senso orario
const GATES = wide([[0.2, -4.4], [2.7, -4], [4.6, -2], [5.3, 0.6], [4.6, 2.9], [2.2, 4.4], [-1, 4.5], [-3.8, 3.4], [-5.2, 1.2], [-4.9, -1.3], [-3.3, -3.3], [-1.5, -4.2]]);
const RAIL = wide([[-24, -7.6], [-9, -5.9], [0, -5.2], [6, -4.4], [24, -0.5]]);
const EMILIA = wide([[-24, -6.4], [-8.6, -2.2], [-4.9, -1.3], [0, 0.1], [5.3, 0.6], [12, 3], [24, 7]]);
const PORTICO = wide([[-3.8, 3.4], [-6.1, 3], [-6.9, 3.6], [-6.3, 4.1], [-7.4, 4.3], [-7.9, 4.95]]);
const HILLS = [[-8.2, 5.6, 1.9, 1.9], [7.2, 4.6, 1.15, 1.5], [-3.6, 8.2, 1.2, 2], [2.2, 8.6, 1.1, 2.2], [-13, 6.5, 1.7, 2.6], [12.5, 7.6, 1.6, 2.6], [-5.5, 5.7, 0.5, 1.5]].map(([x, z, h, r]) => [x * SPREAD, z * SPREAD, h * 1.3, r * SPREAD]); // [x, z, altezza, larghezza]
const LUCA = { x: -13.94, z: 9.52 };
const CRATER = { x: -14.9, z: -5.5 }; // la vecchia redazione, saltata in aria
const HOSPITAL = { x: 11.22, z: -0.85 };
const MONTAGNOLA = { x: 2.1, z: -4.6 };
const PARK = { x: 6.12, z: 9.52 };

const ground = (x, z) => HILLS.reduce((y, [hx, hz, h, r]) => y + h * Math.exp(-((x - hx) ** 2 + (z - hz) ** 2) / (r * r)), 0);

/** [punti, mezza larghezza]: strade e binari, dove non si costruisce. */
const ROADS = [
  [[...GATES, GATES[0]], 0.34], [EMILIA, 0.21], [RAIL, 0.4], [PORTICO, 0.3],
  [wide([[0.2, 0.6], [0.2, -4.4], [0.4, -9], [-1, -22]]), 0.19],
  ...[[[2.7, -4], [7, -10], [12, -22]], [[4.6, -2], [12, -5.4], [24, -8]], [[4.6, 2.9], [5.4, 6], [6, 14]], [[-1, 4.5], [-0.8, 7], [0, 14]], [[-3.8, 3.4], [-6, 2.4], [-12, 2.6], [-24, 4]], [[-3.3, -3.3], [-5, -9], [-8, -22]], [[-14, -8.6], [-4, -8], [6, -7.6], [24, -4.5]]].map((r) => [wide(r), 0.17]),
  ...[1, 2, 3, 4, 5, 6, 7, 8, 10].map((i) => [[CENTRE, GATES[i]], 0.13]),
];
// strade minori: in centro anelli attorno alla piazza, fuori un reticolo un po' storto; le case stanno in file fra una e l'altra
const RING = { first: 2.05, gap: 1.32, twin: 0.5, count: 7 };
const BLOCK = { turn: 0.12, w: 3.1, d: 1.75 };
const RIVER = wide([[-13.4, 12], [-11.6, 3], [-12, -2], [-10.8, -8], [-11.6, -22]]);

/** Distanza di (x, z) dalla spezzata. */
function away(points, x, z) {
  let best = Infinity;
  for (let i = 1; i < points.length; i++) {
    const [[ax, az], [bx, bz]] = [points[i - 1], points[i]];
    const k = THREE.MathUtils.clamp(((x - ax) * (bx - ax) + (z - az) * (bz - az)) / ((bx - ax) ** 2 + (bz - az) ** 2), 0, 1);
    best = Math.min(best, Math.hypot(x - mix(ax, bx, k), z - mix(az, bz, k)));
  }
  return best;
}
function insideWalls(x, z) {
  let inside = false;
  GATES.forEach(([ax, az], i) => {
    const [bx, bz] = GATES[(i + 1) % GATES.length];
    if (az > z !== bz > z && x < ((bx - ax) * (z - az)) / (bz - az) + ax) inside = !inside;
  });
  return inside;
}

/** La periferia: un ovale sbilenco. */
function inSuburbs(x, z) {
  const [ex, ez] = [x / (9.6 * SPREAD), z / ((z > 0 ? 5.6 : 7) * SPREAD)];
  const a = Math.atan2(ez, ex);
  return Math.hypot(ex, ez) < 1 + 0.08 * Math.sin(a * 3 + 1) + 0.05 * Math.sin(a * 7);
}

// i nomi dei monumenti: [testo, x, z, altezza]
const CAPTIONS = [
  ['San Petronio', 0.34, -0.7, 2.4], ['Due Torri', 2.5, -0.5, 5.5], ['San Luca', LUCA.x, LUCA.z, 2.7], ['Via degli Dei', PLACES.castello.x + 1.1, PLACES.castello.z + 2.9, 0.4], ['Stadio', -13.77, 0.7, 1.1], ['Stazione', 0.5, -8.3, 0.9], ['Fiera', 12.6, -9.2, 3.5],
  ["Sant'Orsola", HOSPITAL.x, HOSPITAL.z, 1.6], ['Giardini Margherita', PARK.x, PARK.z, 0.5], ['Montagnola', MONTAGNOLA.x, MONTAGNOLA.z, 0.6], ['Santo Stefano', 2.6, 6, 1.25], ['San Domenico', 0.2, 4.7, 1.8], ['San Francesco', -3.3, -2.2, 2], ['Teatro Comunale', 5.1, -1.6, 1.1], ['Vecchia Gazzetta', CRATER.x, CRATER.z, 1.5],
];
// dove c'è già qualcosa: [x, z, raggio]
const TAKEN = [
  ...Object.values(PLACES).map(({ x, z }) => [x, z, 1.75]),
  [0.34, 1.6, 1.75], [0.34, -0.9, 1.45], [-2.05, 1.5, 0.75], [2.6, -0.5, 0.85], [-13.77, 0.7, 2.5], [0.34, -9.2, 1.7], [12.6, -9.2, 2.3], [PARK.x, PARK.z, 2.1], [HOSPITAL.x, HOSPITAL.z, 1.1], [CRATER.x, CRATER.z, 1.45], [LUCA.x, LUCA.z, 2.1], [MONTAGNOLA.x, MONTAGNOLA.z, 0.95],
  [2.6, 6, 0.85], [6.7, 4.85, 0.35], [0.2, 4.7, 0.85], [-3.3, -2.2, 0.85], [5.1, -1.6, 0.8],
];
const free = (x, z, r) => TAKEN.every(([tx, tz, tr]) => Math.hypot(x - tx, z - tz) > tr + r) && ROADS.every(([points, w]) => away(points, x, z) > w + r) && away(RIVER, x, z) > 0.85 + r;

/** La carta stesa sul terreno: campi, città, strade, fiume, binari. area = il pezzo da disegnare, px = quanto è larga l'immagine. */
const chart = ({ x0, x1, z0, z1 }, px) => canvasTexture(px, Math.round((px * (z1 - z0)) / (x1 - x0)), (g, w) => {
  const k = w / (x1 - x0);
  g.scale(k, k);
  g.translate(-x0, -z0);
  g.lineCap = g.lineJoin = 'round';
  const line = (points, width, color, dash = []) => {
    g.beginPath();
    points.forEach(([x, z], i) => g[i ? 'lineTo' : 'moveTo'](x, z));
    g.lineWidth = width;
    g.strokeStyle = color;
    g.setLineDash(dash);
    g.stroke();
    g.setLineDash([]);
  };
  const blob = (x, z, rx, rz, color) => {
    g.fillStyle = color;
    g.beginPath();
    g.ellipse(x, z, rx, rz, 0, 0, 7);
    g.fill();
  };
  g.fillStyle = GRASS;
  g.fillRect(-60, -60, 120, 120);

  // la pianura, a riquadri come l'hanno lasciata i romani: campi arati, prati, filari
  g.save();
  g.rotate(0.22);
  const crops = ['#b7c274', '#a5ba6c', '#d3c37f', '#8cab61', '#dccb8c', '#99b56d', '#c4a873'];
  for (let i = 0; i < 46; i++) for (let j = 0; j < 27; j++) {
    const n = i * 31 + j;
    const [x, z] = [-46 + i * 2.1, -42 + j * 1.7];
    if (z > 8 - Math.abs(x) * 0.1 || noise(n) < 0.14) continue;
    g.fillStyle = crops[Math.floor(noise(n + 7) * crops.length)];
    g.fillRect(x + 0.06, z + 0.06, 1.98, 1.58);
    const vines = noise(n + 11) < 0.2;
    for (let r = 1; r < 10; r++) line(n % 2 ? [[x + r * 0.2, z + 0.16], [x + r * 0.2, z + 1.54]] : [[x + 0.16, z + r * 0.165], [x + 1.94, z + r * 0.165]], vines ? 0.06 : 0.035, vines ? '#6d9150' : 'rgba(80,95,40,.17)', vines ? [0.02, 0.1] : []);
  }
  g.restore();
  for (const [x, z, , r] of HILLS) {
    const shade = g.createRadialGradient(x, z, r * 0.3, x, z, r * 1.7);
    shade.addColorStop(0, 'rgba(98,140,72,.75)');
    shade.addColorStop(1, 'rgba(98,140,72,0)');
    blob(x, z, r * 1.7, r * 1.7, shade);
  }

  // periferia, col suo reticolo, poi il centro con gli anelli
  g.save();
  g.beginPath();
  for (let i = 0; i <= 80; i++) {
    const a = (i / 80) * Math.PI * 2;
    const r = (1 + 0.08 * Math.sin(a * 3 + 1) + 0.05 * Math.sin(a * 7)) * SPREAD;
    g.lineTo(Math.cos(a) * 9.6 * r, Math.sin(a) * (Math.sin(a) > 0 ? 5.6 : 7) * r);
  }
  g.fillStyle = '#cfd3a4';
  g.fill();
  g.lineWidth = 0.5;
  g.strokeStyle = 'rgba(207,211,164,.5)';
  g.stroke();
  g.clip();
  g.rotate(BLOCK.turn);
  for (let i = -8; i <= 8; i++) for (let j = -10; j <= 8; j++) {
    const [x, z] = [i * BLOCK.w, j * BLOCK.d];
    g.fillStyle = ['#e9e0c4', '#e4dcbc', '#c3d199', '#ebe0c8'][Math.floor(noise(i * 19 + j * 7 + 60) * 4)];
    g.beginPath();
    g.roundRect(x + 0.13, z + 0.13, BLOCK.w - 0.26, BLOCK.d - 0.26, 0.14);
    g.fill();
  }
  for (let i = -8; i <= 8; i++) line([[i * BLOCK.w, -20], [i * BLOCK.w, 16]], 0.17, '#f7f3e8');
  for (let j = -10; j <= 8; j++) line([[-26, j * BLOCK.d], [26, j * BLOCK.d]], 0.17, '#f7f3e8');
  g.restore();
  g.save();
  g.beginPath();
  for (const [x, z] of GATES) g.lineTo(x, z);
  g.closePath();
  g.fillStyle = '#e6d6ba';
  g.fill();
  g.clip();
  for (let i = 0; i < RING.count; i++) {
    g.beginPath();
    g.arc(...CENTRE, RING.first + 0.91 + i * RING.gap, 0, 7);
    g.lineWidth = 0.22;
    g.strokeStyle = '#f8f0de';
    g.stroke();
  }
  g.restore();

  line(RIVER, 1.7, '#d9d3a6');
  line(RIVER, 1.2, '#58aed4');
  line(RIVER, 0.75, '#6cc0e2');
  line(RIVER, 0.07, 'rgba(255,255,255,.5)', [0.7, 1.6]);
  for (const canal of [[[-9.8, 2.2], [-6.4, 1.2], [-5.4, 0.2]], [[-1.9, -4.7], [-3, -7], [-3.6, -12], [-3, -22]]].map(wide)) { // in centro vanno sottoterra
    line(canal, 0.34, '#d9d3a6');
    line(canal, 0.22, '#58aed4');
  }

  const paved = ROADS.filter(([points]) => points !== RAIL && points !== PORTICO);
  for (const [points, r] of paved) line(points, r * 2 + 0.1, '#bfa98a');
  for (const [points, r] of paved) line(points, r * 2, '#fbf5e6');
  line([...GATES, GATES[0]], 0.68, '#a9a59d'); // i viali, asfaltati
  line([...GATES, GATES[0]], 0.13, '#8fb267');
  line(EMILIA, 0.035, '#cdb994', [0.16, 0.14]);
  line(RAIL, 0.72, '#b3a48c');
  for (const s of [-0.16, 0.16]) {
    const track = RAIL.map(([x, z]) => [x, z + s]);
    line(track, 0.22, '#6f6153', [0.04, 0.08]);
    for (const e of [-0.06, 0.06]) line(track.map(([x, z]) => [x, z + e]), 0.025, '#efeae0');
  }

  const { x: cx, z: cz } = PLACES.castello; // la Via degli Dei: da San Luca al castello, e poi giù verso la Toscana
  line([[LUCA.x + 0.6, LUCA.z + 0.5], [cx - 2.4, cz - 0.2], [cx, cz], [cx + 1.2, cz + 2.6], [cx + 0.4, cz + 8]], 0.13, '#a8653a', [0.2, 0.16]);

  // i luoghi del gioco stanno su uno spiazzo del loro colore
  for (const { x, z, color } of Object.values(PLACES)) {
    blob(x, z + 0.1, 1.78, 1.6, '#fffaf0');
    blob(x, z + 0.1, 1.66, 1.48, color);
    blob(x, z + 0.1, 1.46, 1.29, '#f7ecd6');
  }
  blob(PLACES.cantiere.x, PLACES.cantiere.z + 0.1, 1.46, 1.29, '#cfa877');
  // la bruciatura attorno al cratere, a raggiera
  g.fillStyle = 'rgba(58,44,36,.55)';
  g.beginPath();
  for (let i = 0; i < 44; i++) {
    const [a, d] = [(i / 44) * Math.PI * 2, i % 2 ? 1.25 : 1.6 + noise(i + 3) * 0.45];
    g.lineTo(CRATER.x + Math.cos(a) * d, CRATER.z + Math.sin(a) * d);
  }
  g.fill();
  // la piazza, i parchi, i sagrati
  g.fillStyle = '#f6e6cf';
  g.fillRect(-1.65, 0.05, 3.7, 2.75);
  g.fillStyle = '#eccfb4';
  g.fillRect(-1.05, 0.75, 2.75, 1.7);
  g.lineWidth = 0.05;
  g.strokeStyle = '#c98468';
  g.strokeRect(-1.05, 0.75, 2.75, 1.7);
  for (let i = 1; i < 6; i++) line([[-1.05 + i * 0.46, 0.75], [-1.05 + i * 0.46, 2.45]], 0.02, '#d9a88e');
  for (const [x, z] of [[2.6, 6], [0.2, 4.7], [-3.3, -2.2], [5.1, -1.6]]) blob(x, z + 0.15, 0.85, 0.8, '#f6e6cf');
  blob(MONTAGNOLA.x, MONTAGNOLA.z, 1, 0.9, '#86b65c');
  blob(MONTAGNOLA.x, MONTAGNOLA.z, 0.42, 0.38, '#efe3c0');
  blob(PARK.x, PARK.z, 2.3, 1.6, '#86b65c');
  g.lineWidth = 0.1;
  g.strokeStyle = '#efe3c0';
  g.beginPath();
  g.ellipse(PARK.x, PARK.z, 1.75, 1.15, 0, 0, 7);
  g.stroke();
  blob(PARK.x, PARK.z + 0.05, 1.12, 0.58, '#efe3c0');
  blob(PARK.x, PARK.z + 0.05, 1.02, 0.49, '#58aed4');
  blob(PARK.x - 0.1, PARK.z, 0.7, 0.3, '#6cc0e2');

  // verso l'orizzonte sfuma nel prato, che continua senza disegno
  const fade = g.createLinearGradient(0, LAND.z0, 0, LAND.z0 + 12);
  fade.addColorStop(0, GRASS);
  fade.addColorStop(1, `${GRASS}00`);
  g.fillStyle = fade;
  g.fillRect(-60, LAND.z0, 120, 12);
});

/** Un pezzo di terreno, mosso dai colli. hole = il rettangolo da lasciare vuoto, dove ce n'è un altro più dettagliato. */
function terrain(scene, area, px, hole) {
  const [w, d] = [area.x1 - area.x0, area.z1 - area.z0];
  const [nx, nz] = [Math.round(w / CELL), Math.round(d / CELL)];
  const g = new THREE.PlaneGeometry(w, d, nx, nz).rotateX(-Math.PI / 2).translate((area.x0 + area.x1) / 2, 0, (area.z0 + area.z1) / 2);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, ground(p.getX(i), p.getZ(i)));
  g.computeVertexNormals();
  if (hole) {
    const [e, index] = [CELL / 2, g.index.array];
    const kept = [];
    for (let i = 0; i < index.length; i += 6) { // due triangoli per cella: il primo vertice è l'angolo a nord-ovest
      const [x, z] = [p.getX(index[i]) + e, p.getZ(index[i]) + e];
      if (x < hole.x0 || x > hole.x1 || z < hole.z0 || z > hole.z1) kept.push(...index.slice(i, i + 6));
    }
    g.setIndex(kept);
  }
  mesh(scene, g, new THREE.MeshStandardMaterial({ map: chart(area, px), roughness: 1 })).castShadow = false;
}

/** Muri intonacati: portico sotto, finestre con le persiane sopra. Il colore lo mette ogni casa. */
const facade = () => canvasTexture(256, 256, (g, w, h) => {
  g.fillStyle = '#fff';
  g.fillRect(0, 0, w, h);
  g.fillStyle = 'rgba(70,30,20,.13)';
  g.fillRect(0, 0, w, 10);
  g.fillRect(0, 150, w, 7);
  for (let i = 0; i < 3; i++) {
    const x = 18 + i * 80;
    g.fillStyle = '#6a4436';
    g.beginPath();
    g.moveTo(x, h);
    g.lineTo(x, 202);
    g.arc(x + 30, 202, 30, Math.PI, 0);
    g.lineTo(x + 60, h);
    g.fill();
    for (const y of [26, 92]) {
      g.fillStyle = 'rgba(90,50,30,.25)';
      g.fillRect(x + 2, y + 42, 56, 6);
      g.fillStyle = '#6d8f70';
      g.fillRect(x + 6, y, 48, 42);
      g.fillStyle = '#41566b';
      g.fillRect(x + 18, y, 24, 42);
      g.fillStyle = '#ffffff';
      g.fillRect(x + 29, y, 2, 42);
    }
  }
});
/** Palazzi di periferia: finestre in fila e balconi. */
const flats = () => canvasTexture(128, 256, (g, w, h) => {
  g.fillStyle = '#fff';
  g.fillRect(0, 0, w, h);
  for (let j = 0; j < 6; j++) for (let i = 0; i < 3; i++) {
    g.fillStyle = '#5b7389';
    g.fillRect(12 + i * 40, 14 + j * 40, 24, 20);
    g.fillStyle = 'rgba(120,80,50,.35)';
    g.fillRect(8 + i * 40, 34 + j * 40, 32, 6);
  }
});

/** Mattoni a vista, per torri e palazzi. */
const bricks = (repeat) => canvasTexture(128, 128, (g, w, h) => {
  g.fillStyle = '#a84c33';
  g.fillRect(0, 0, w, h);
  for (let j = 0; j < 16; j++) for (let i = 0; i < 5; i++) {
    g.fillStyle = ['#b45639', '#9d452e', '#ab4f35', '#943f2a'][Math.floor(noise(i * 17 + j) * 4)];
    g.fillRect(i * 32 - (j % 2) * 16 + 1, j * 8 + 1, 30, 6);
  }
}, { repeat });
const brick = (...repeat) => vinyl({ map: bricks(repeat), roughness: 0.9 });

/** Tante copie della stessa forma: items = [{ pos, scale, turn, color }]. */
function crowd(parent, geometry, material, items) {
  const m = new THREE.InstancedMesh(geometry, material, items.length);
  const at = new THREE.Object3D();
  const color = new THREE.Color();
  items.forEach((it, i) => {
    at.position.set(...it.pos);
    at.rotation.set(0, it.turn ?? 0, 0);
    at.scale.set(...it.scale);
    at.updateMatrix();
    m.setMatrixAt(i, at.matrix);
    m.setColorAt(i, color.set(it.color));
  });
  m.castShadow = m.receiveShadow = true;
  m.frustumCulled = false;
  parent.add(m);
}

/** Tetto a quattro falde, un metro per uno. */
function hipRoof() {
  const g = new THREE.ConeGeometry(Math.SQRT1_2, 1, 4, 1).rotateY(Math.PI / 4).toNonIndexed();
  g.computeVertexNormals();
  return g;
}

// le case comuni hanno colori tenui, diversi da quartiere a quartiere: devono risaltare monumenti e luoghi
const QUARTERS = [[0xf0d9a0, 0xe9cb86, 0xf4e4bb], [0xefcdb8, 0xe6b9a0, 0xf4dccb], [0xf3ead6, 0xe9dcc0, 0xf8f2e4], [0xe8c49a, 0xf0d8b4, 0xdfb184], [0xecc9c0, 0xf4dfd6, 0xe2b6ac]];
const PALE = [0xf6efe0, 0xefe5d0, 0xf3ead9, 0xe9e2d6, 0xf1dfc6];
const ROOFS = [0xb98468, 0xb07a60, 0xc09076, 0xa87058];

/** Case, palazzi, comignoli. Ritorna i lotti rimasti vuoti: ci vanno gli alberi. */
function houses(scene) {
  const homes = [];
  const towers = [];
  const gardens = [];
  for (let i = 0; i < RING.count; i++) for (const r of [RING.first + i * RING.gap, RING.first + i * RING.gap + RING.twin]) { // il centro: file doppie di case fra un anello e l'altro
    const count = Math.floor((r * Math.PI * 2) / 0.5);
    for (let j = 0; j < count; j++) {
      const a = (j / count) * Math.PI * 2;
      const n = homes.length + gardens.length + 5;
      const [x, z] = [CENTRE[0] + Math.sin(a) * r, CENTRE[1] + Math.cos(a) * r];
      if (!insideWalls(x, z) || !free(x, z, 0.2)) continue;
      const colors = QUARTERS[Math.floor(((a + 0.3) / (Math.PI * 2)) * 5) % 5];
      if (noise(n) < 0.07) gardens.push([x, z]);
      else homes.push({ x, z, turn: a, w: 0.49, d: 0.45, h: 0.4 + noise(n + 5) * 0.3, color: colors[n % 3] });
    }
  }
  const [cos, sin] = [Math.cos(BLOCK.turn), Math.sin(BLOCK.turn)];
  for (let i = -8; i <= 8; i++) for (let j = -10; j <= 8; j++) for (let k = 0; k < 8; k++) { // fuori: quattro lotti per due file in ogni isolato
    const n = (i + 9) * 300 + (j + 11) * 9 + k;
    const [u, w] = [(i + 0.17 + (k % 4) * 0.22) * BLOCK.w, (j + (k < 4 ? 0.31 : 0.69)) * BLOCK.d];
    const [x, z] = [u * cos - w * sin, u * sin + w * cos];
    if (!inSuburbs(x, z) || insideWalls(x, z) || ground(x, z) > 0.18 || !free(x, z, 0.26)) continue;
    const kind = noise(n + 2);
    if (kind < 0.24) gardens.push([x, z]);
    else if (kind > 0.93) towers.push({ x, z, turn: -BLOCK.turn, w: 0.5, d: 0.46, h: 0.95 + noise(n + 4) * 0.55, color: PALE[n % 5] });
    else homes.push({ x, z, turn: -BLOCK.turn, w: 0.44 + noise(n + 3) * 0.12, d: 0.42, h: 0.28 + noise(n + 5) * 0.24, color: PALE[Math.floor(noise(n + 6) * 5)] });
  }
  const box = new THREE.BoxGeometry(1, 1, 1);
  const wall = ({ x, z, turn, w, d, h, color }) => ({ pos: [x, h / 2, z], scale: [w, h, d], turn, color });
  crowd(scene, box, vinyl({ map: facade(), roughness: 0.85 }), homes.map(wall));
  crowd(scene, box, vinyl({ map: flats(), roughness: 0.85 }), towers.map(wall));
  crowd(scene, box, vinyl({ roughness: 0.9 }), [
    ...towers.map(({ x, z, turn, w, d, h }) => ({ pos: [x, h + 0.02, z], scale: [w + 0.06, 0.05, d + 0.06], turn, color: 0xb9b2a6 })),
    ...homes.filter((_, i) => i % 3 === 0).map(({ x, z, h, w }) => ({ pos: [x + w * 0.22, h + 0.13, z - 0.05], scale: [0.06, 0.17, 0.06], color: 0xd9b59c })), // comignoli
  ]);
  crowd(scene, hipRoof(), vinyl({ roughness: 0.9 }), homes.map(({ x, z, turn, w, d, h }, i) => ({ pos: [x, h + 0.085, z], scale: [w + 0.07, 0.17, d + 0.08], turn, color: ROOFS[Math.floor(noise(i + 31) * 4)] })));
  return gardens;
}

function trees(scene, gardens) {
  const all = [];
  const GREENS = [0x5f9c46, 0x73ad4f, 0x4f8a42, 0x86b956];
  const add = (x, z, r, tall = 1) => all.push({ pos: [x, ground(x, z) + r * tall * 0.8, z], scale: [r, r * tall, r], color: tall > 1.5 ? 0x3f7440 : GREENS[Math.floor(noise(all.length) * 4)] });
  GATES.forEach(([ax, az], i) => { // il verde dei viali
    const [bx, bz] = GATES[(i + 1) % GATES.length];
    const len = Math.hypot(bx - ax, bz - az);
    for (let d = 0.35; d < len - 0.3; d += 0.36) for (const s of [-0.45, 0.45]) {
      const [x, z] = [mix(ax, bx, d / len) - ((bz - az) / len) * s, mix(az, bz, d / len) + ((bx - ax) / len) * s];
      if (ROADS.slice(1).every(([points, w]) => away(points, x, z) > w + 0.1)) add(x, z, 0.12);
    }
  });
  gardens.forEach(([x, z], i) => { for (let k = 0; k < 3; k++) add(x + (noise(i * 3 + k) - 0.5) * 0.36, z + (noise(i * 3 + k + 50) - 0.5) * 0.32, 0.08 + noise(i + k) * 0.06); });
  for (const [{ x, z }, rx, rz, count] of [[PARK, 2, 1.38, 46], [PARK, 1.5, 0.92, 18], [MONTAGNOLA, 0.78, 0.7, 16]]) for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2;
    const k = 0.93 + noise(i + count) * 0.17;
    add(x + Math.cos(a) * rx * k, z + Math.sin(a) * rz * k, 0.12 + noise(i + 4) * 0.08);
  }
  for (let i = 0; i < 2600; i++) { // boschi sui colli, qualche albero in pianura e lungo il fiume
    const [x, z] = [-32 + noise(i + 40) * 64, -26 + noise(i + 7000) * 45];
    const high = ground(x, z);
    const wild = high > 0.25 ? 0.75 : away(RIVER, x, z) < 1.6 ? 0.5 : 0.09;
    if (noise(i + 5) < wild && !inSuburbs(x, z) && free(x, z, 0.12)) add(x, z, 0.14 + noise(i + 8) * 0.12, noise(i + 6) > 0.82 ? 2.5 : 1);
  }
  crowd(scene, new THREE.IcosahedronGeometry(1, 2), vinyl({ roughness: 0.95 }), all);
}

/** Il portico che sale al colle: un arco dopo l'altro. */
function portico(scene) {
  const path = new THREE.CatmullRomCurve3(PORTICO.map(([x, z]) => v(x, 0, z)), false, 'catmullrom', 0.3);
  const steps = 64;
  const items = Array.from({ length: steps }, (_, i) => {
    const p = path.getPointAt(i / steps);
    const d = path.getTangentAt(i / steps);
    return { x: p.x, z: p.z, y: ground(p.x, p.z), turn: Math.atan2(-d.z, d.x), len: path.getLength() / steps };
  });
  const arch = canvasTexture(64, 64, (g, w, h) => {
    g.fillStyle = '#fff';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#5a3227';
    g.beginPath();
    g.moveTo(12, h);
    g.lineTo(12, 34);
    g.arc(32, 34, 20, Math.PI, 0);
    g.lineTo(52, h);
    g.fill();
  });
  crowd(scene, new THREE.BoxGeometry(1, 1, 1), vinyl({ map: arch, roughness: 0.85 }), items.map(({ x, y, z, turn, len }) => ({ pos: [x, y + 0.07, z], scale: [len + 0.02, 0.36, 0.2], turn, color: 0xf0b27a })));
  crowd(scene, hipRoof(), vinyl({ roughness: 0.9 }), items.map(({ x, y, z, turn, len }) => ({ pos: [x, y + 0.29, z], scale: [len + 0.12, 0.1, 0.32], turn, color: TILE })));
}

function monuments(root) {
  const at = (x, z, turn = 0) => {
    const g = new THREE.Group();
    g.position.set(x, ground(x, z), z);
    g.rotation.y = turn;
    g.scale.setScalar(BIG.monument);
    root.add(g);
    return g;
  };
  const tile = std(TILE, 0.9);
  const cream = soft(0xf6ead2);
  const dark = std(0x4b2c25, 0.9);

  // le due torri: una dritta (quasi), una no
  const towers = at(2.3, -0.5);
  const shaft = brick(1, 8);
  const tall = new THREE.Group();
  tall.rotation.z = 0.02;
  towers.add(tall);
  mesh(tall, G.cyl(0.19, 0.25, 3.5, 4), shaft, { pos: [0, 1.75, 0], rot: [0, Math.PI / 4, 0] });
  mesh(tall, G.rbox(0.46, 0.26, 0.46, 0.02), std(BRICK, 0.9), { pos: [0, 0.13, 0] });
  mesh(tall, G.rbox(0.36, 0.1, 0.36, 0.02), std(BRICK, 0.9), { pos: [0, 3.5, 0] });
  for (const x of [-0.13, 0, 0.13]) for (const z of [-0.13, 0.13]) mesh(tall, G.rbox(0.07, 0.1, 0.07, 0.01), std(BRICK, 0.9), { pos: [x, 3.6, z] });
  mesh(tall, G.rbox(0.18, 0.28, 0.18, 0.02), std(BRICK, 0.9), { pos: [0, 3.68, 0] });
  mesh(tall, G.sphere(0.1, 20, 12), std(0x7d8f86, 0.6), { pos: [0, 3.83, 0] });
  const short = new THREE.Group();
  short.position.set(0.52, 0, 0.12);
  short.rotation.z = -0.13;
  towers.add(short);
  mesh(short, G.cyl(0.22, 0.25, 1.75, 4), brick(1, 4), { pos: [0, 0.86, 0], rot: [0, Math.PI / 4, 0] });
  for (const [x, z, h] of [[4.2, -3.6, 1.3], [-1.6, -3.4, 1.1], [3.9, 0.9, 0.9]]) mesh(at(x, z), G.cyl(0.13, 0.15, h, 4), brick(1, 4), { pos: [0, h / 2, 0], rot: [0, Math.PI / 4, 0] });

  // la basilica incompiuta: marmo sotto, mattoni a gradoni sopra. Nella realtà guarda a nord; qui guarda noi
  const church = at(0.34, -0.8);
  mesh(church, G.rbox(1.15, 0.85, 1.3, 0.02), brick(3, 3), { pos: [0, 0.42, -0.2] });
  mesh(church, new THREE.CylinderGeometry(0.5, 0.5, 1.3, 3, 1), tile, { pos: [0, 0.98, -0.2], rot: [Math.PI / 2, 0, 0], scale: [1.25, 1, 0.55] });
  const front = new THREE.Shape();
  [[-0.72, 0], [-0.72, 0.72], [-0.46, 0.82], [-0.46, 1.02], [-0.24, 1.12], [-0.24, 1.3], [0, 1.46], [0.24, 1.3], [0.24, 1.12], [0.46, 1.02], [0.46, 0.82], [0.72, 0.72], [0.72, 0]].forEach(([x, y], i) => front[i ? 'lineTo' : 'moveTo'](x, y));
  mesh(church, new THREE.ExtrudeGeometry(front, { depth: 0.12, bevelEnabled: false }), brick(2, 2), { pos: [0, 0, 0.45] });
  mesh(church, G.rbox(1.5, 0.52, 0.1, 0.02), soft(0xf7e6dc), { pos: [0, 0.26, 0.6] });
  for (const [x, w, h] of [[-0.48, 0.17, 0.3], [0, 0.24, 0.4], [0.48, 0.17, 0.3]]) {
    mesh(church, G.rbox(w + 0.1, h + 0.08, 0.04, 0.02), soft(0xe7a594), { pos: [x, (h + 0.08) / 2, 0.65] });
    mesh(church, G.rbox(w, h, 0.05, 0.02), dark, { pos: [x, h / 2, 0.66] });
  }
  mesh(church, G.cyl(0.11, 0.11, 0.05, 28), dark, { pos: [0, 0.98, 0.57], rot: [Math.PI / 2, 0, 0] });

  // il palazzo del comune con la torre dell'orologio, e la fontana
  const hall = at(-2.05, 1.5);
  mesh(hall, G.rbox(0.5, 0.62, 1.2, 0.02), brick(3, 2), { pos: [0, 0.31, 0] });
  for (let i = 0; i < 7; i++) mesh(hall, G.rbox(0.09, 0.1, 0.1, 0.01), std(BRICK, 0.9), { pos: [0.2, 0.66, -0.54 + i * 0.18] });
  mesh(hall, G.rbox(0.3, 1.25, 0.3, 0.02), brick(1, 3), { pos: [0.05, 0.62, 0.35] });
  mesh(hall, G.cyl(0.11, 0.11, 0.03, 24), cream, { pos: [0.05, 1.05, 0.51], rot: [Math.PI / 2, 0, 0] });
  mesh(hall, G.sphere(0.13, 20, 12), std(0x7d8f86, 0.6), { pos: [0.05, 1.28, 0.35] });
  const fountain = at(-1.3, 0.55);
  mesh(fountain, G.cyl(0.2, 0.23, 0.09, 28), cream, { pos: [0, 0.045, 0] });
  mesh(fountain, G.cyl(0.17, 0.17, 0.02, 28), std(0x5fb4d8, 0.25), { pos: [0, 0.09, 0] });
  mesh(fountain, G.cyl(0.05, 0.08, 0.2, 16), cream, { pos: [0, 0.18, 0] });
  mesh(fountain, G.capsule(0.035, 0.14), std(0x3f6b5c, 0.45, 0.4), { pos: [0, 0.38, 0] });
  mesh(fountain, G.cyl(0.008, 0.008, 0.36, 6), std(0x3f6b5c, 0.45, 0.4), { pos: [0.07, 0.42, 0.02] });

  // il santuario sul colle
  const luca = at(LUCA.x, LUCA.z);
  const rose = soft(0xe59a6c);
  mesh(luca, G.cyl(1.05, 1.15, 0.3, 48), std(0xc9b48f, 0.9), { pos: [0, -0.08, 0] });
  mesh(luca, G.cyl(0.62, 0.62, 0.72, 48), rose, { pos: [0, 0.42, 0], scale: [1.15, 1, 0.92] });
  mesh(luca, G.cyl(0.67, 0.67, 0.06, 48), cream, { pos: [0, 0.79, 0], scale: [1.15, 1, 0.92] });
  mesh(luca, G.cyl(0.4, 0.42, 0.34, 40), rose, { pos: [0, 0.97, 0] });
  mesh(luca, G.sphere(0.43, 36, 24), std(0x8c9a92, 0.55, 0.1), { pos: [0, 1.12, 0] });
  mesh(luca, G.cyl(0.07, 0.09, 0.2, 16), cream, { pos: [0, 1.62, 0] });
  mesh(luca, G.sphere(0.08, 16, 10), std(0x8c9a92, 0.55), { pos: [0, 1.74, 0] });
  mesh(luca, G.cyl(0.13, 0.14, 1.05, 4), rose, { pos: [-0.5, 0.75, -0.55], rot: [0, Math.PI / 4, 0] });
  for (const s of [-1, 1]) { // le ali curve
    for (let i = 0; i < 5; i++) {
      const a = 0.12 + i * 0.2;
      const [x, z, turn] = [s * (0.28 + Math.sin(a) * 0.78), 0.5 + Math.cos(a) * 0.2, s * a * 0.45];
      mesh(luca, G.rbox(0.19, 0.3, 0.14, 0.01), soft(0xf0b27a), { pos: [x, 0.2, z], rot: [0, turn, 0] });
      mesh(luca, G.rbox(0.21, 0.05, 0.2, 0.01), tile, { pos: [x, 0.37, z], rot: [0, turn, 0] });
      mesh(luca, G.rbox(0.1, 0.2, 0.03, 0.02), dark, { pos: [x + Math.sin(turn) * 0.065, 0.17, z + Math.cos(turn) * 0.065], rot: [0, turn, 0] });
    }
    mesh(luca, G.cyl(0.17, 0.17, 0.42, 5), rose, { pos: [s * 1.04, 0.2, 0.55] });
    mesh(luca, new THREE.ConeGeometry(0.22, 0.14, 5), tile, { pos: [s * 1.04, 0.48, 0.55] });
  }
  for (let i = -2; i <= 2; i++) mesh(luca, G.rbox(0.1, 0.26, 0.04, 0.02), dark, { pos: [i * 0.16, 0.2, 0.6 - i * i * 0.012] });

  // lo stadio, con la sua torre
  const stadium = at(-13.77, 0.7, 0.12);
  const bowl = [[0.72, 0.04], [0.72, 0.1], [1.05, 0.42], [1.05, 0.52], [1.14, 0.52], [1.14, 0]].map((p) => new THREE.Vector2(...p));
  mesh(stadium, new THREE.LatheGeometry(bowl, 56), vinyl({ color: 0xc86a47, side: THREE.DoubleSide }), { scale: [1.35, 1, 1] });
  for (let i = 0; i < 36; i++) {
    const a = (i / 36) * Math.PI * 2;
    mesh(stadium, G.rbox(0.13, 0.32, 0.04, 0.02), dark, { pos: [Math.sin(a) * 1.14 * 1.35, 0.2, Math.cos(a) * 1.14], rot: [0, Math.atan2(Math.sin(a) / 1.35, Math.cos(a)), 0] });
  }
  for (const [k, color] of [[1.0, 0x1d3a8c], [0.92, 0xd8262c], [0.84, 0x1d3a8c]]) mesh(stadium, new THREE.TorusGeometry(k, 0.035, 8, 56), std(color, 0.8), { pos: [0, 0.1 + (k - 0.72) * 1.02, 0], rot: [Math.PI / 2, 0, 0], scale: [1.35, 1, 1] });
  const pitch = canvasTexture(256, 160, (g, w, h) => {
    for (let i = 0; i < 8; i++) {
      g.fillStyle = i % 2 ? '#4da653' : '#5cb85f';
      g.fillRect((i * w) / 8, 0, w / 8, h);
    }
    g.strokeStyle = '#fff';
    g.lineWidth = 4;
    g.strokeRect(10, 10, w - 20, h - 20);
    g.strokeRect(10, 45, 34, 70);
    g.strokeRect(w - 44, 45, 34, 70);
    g.beginPath();
    g.moveTo(w / 2, 10);
    g.lineTo(w / 2, h - 10);
    g.moveTo(w / 2 + 24, h / 2);
    g.arc(w / 2, h / 2, 24, 0, 7);
    g.stroke();
  });
  mesh(stadium, G.cyl(0.75, 0.75, 0.05, 48), std(0x4da653, 1), { pos: [0, 0.03, 0], scale: [1.35, 1, 1] });
  mesh(stadium, new THREE.PlaneGeometry(1.5, 0.94), new THREE.MeshStandardMaterial({ map: pitch, roughness: 1 }), { pos: [0, 0.062, 0], rot: [-Math.PI / 2, 0, 0] });
  mesh(stadium, G.rbox(0.3, 1.5, 0.3, 0.02), brick(1, 4), { pos: [0, 0.75, -1.2] });
  mesh(stadium, G.rbox(0.22, 0.2, 0.22, 0.02), cream, { pos: [0, 1.56, -1.2] });
  mesh(stadium, G.cyl(0.01, 0.01, 0.5, 6), dark, { pos: [0, 1.85, -1.2] });

  // la stazione
  const station = at(0.5, -8.2, -0.1);
  mesh(station, G.rbox(1.9, 0.34, 0.26, 0.02), soft(0xe9b06a), { pos: [0, 0.17, 0] });
  mesh(station, G.rbox(0.62, 0.48, 0.32, 0.02), soft(0xf0c07e), { pos: [0, 0.24, 0] });
  mesh(station, G.rbox(1.98, 0.05, 0.34, 0.02), tile, { pos: [0, 0.36, 0] });
  for (let i = -5; i <= 5; i++) mesh(station, G.rbox(0.09, 0.19, 0.03, 0.02), dark, { pos: [i * 0.165, 0.11, Math.abs(i) < 2 ? 0.16 : 0.13] });

  // le porte rimaste, dentro i viali
  for (const i of [0, 2, 3, 5, 7, 9, 10]) {
    const [x, z] = GATES[i].map((c) => c * 0.94);
    const gate = at(x, z, Math.atan2(x, z));
    mesh(gate, G.rbox(0.62, 0.46, 0.24, 0.02), std(BRICK, 0.9), { pos: [0, 0.23, 0] });
    mesh(gate, G.rbox(0.3, 0.72, 0.28, 0.02), std(BRICK, 0.9), { pos: [0, 0.36, 0] });
    for (const s of [-1, 1]) mesh(gate, G.rbox(0.16, 0.28, 0.02, 0.01), dark, { pos: [0, 0.14, s * 0.145] });
    for (const x1 of [-0.26, -0.1, 0.1, 0.26]) mesh(gate, G.rbox(0.07, 0.08, 0.24, 0.01), std(BRICK, 0.9), { pos: [x1, Math.abs(x1) < 0.2 ? 0.75 : 0.49, 0] });
  }

  // le altre chiese: navata, facciata a capanna col rosone, campanile (spires = quanti)
  const chapel = (x, z, { w, d, h, wall, spires = [], spire = 1.2 }) => {
    const g = at(x, z);
    mesh(g, G.rbox(w, h, d, 0.02), wall, { pos: [0, h / 2, -0.1] });
    mesh(g, new THREE.CylinderGeometry(w * 0.58, w * 0.58, d + 0.04, 3, 1), tile, { pos: [0, h + w * 0.13, -0.1], rot: [Math.PI / 2, 0, 0], scale: [1.05, 1, 0.5] });
    const gable = new THREE.Shape();
    [[-w / 2 - 0.05, 0], [-w / 2 - 0.05, h], [0, h + w * 0.46], [w / 2 + 0.05, h], [w / 2 + 0.05, 0]].forEach(([px, py], i) => gable[i ? 'lineTo' : 'moveTo'](px, py));
    mesh(g, new THREE.ExtrudeGeometry(gable, { depth: 0.07, bevelEnabled: false }), wall, { pos: [0, 0, d / 2 - 0.1] });
    mesh(g, G.cyl(0.09, 0.09, 0.03, 24), cream, { pos: [0, h * 0.95, d / 2 - 0.02], rot: [Math.PI / 2, 0, 0] });
    mesh(g, G.rbox(0.17, 0.27, 0.04, 0.02), dark, { pos: [0, 0.13, d / 2 - 0.02] });
    for (const sx of spires) {
      mesh(g, G.rbox(0.19, spire, 0.19, 0.01), brick(1, 4), { pos: [sx, spire / 2, -d / 2] });
      mesh(g, new THREE.ConeGeometry(0.16, 0.26, 4), tile, { pos: [sx, spire + 0.13, -d / 2], rot: [0, Math.PI / 4, 0] });
    }
    return g;
  };
  const stefano = chapel(2.45, 5.9, { w: 0.42, d: 0.6, h: 0.4, wall: soft(0xd9a066) }); // più chiese attaccate
  mesh(stefano, G.cyl(0.3, 0.3, 0.42, 8), soft(0xc98a56), { pos: [0.52, 0.21, 0] });
  mesh(stefano, new THREE.ConeGeometry(0.36, 0.24, 8), tile, { pos: [0.52, 0.54, 0] });
  mesh(stefano, G.rbox(0.3, 0.3, 0.5, 0.02), soft(0xe3b27c), { pos: [-0.4, 0.15, -0.02] });
  mesh(stefano, G.rbox(0.34, 0.04, 0.54, 0.02), tile, { pos: [-0.4, 0.32, -0.02] });
  chapel(0.2, 4.7, { w: 0.6, d: 0.85, h: 0.55, wall: brick(2, 2), spires: [0.36], spire: 1.25 });
  chapel(-3.3, -2.2, { w: 0.58, d: 0.85, h: 0.62, wall: soft(0xe7b08c), spires: [-0.42, 0.42], spire: 1.2 });

  // il teatro: portico e timpano
  const opera = at(5.1, -1.6);
  mesh(opera, G.rbox(0.95, 0.56, 0.7, 0.02), soft(0xf0c56e), { pos: [0, 0.28, -0.1] });
  mesh(opera, G.rbox(1.02, 0.06, 0.78, 0.02), cream, { pos: [0, 0.58, -0.1] });
  mesh(opera, G.rbox(0.6, 0.2, 0.5, 0.02), soft(0xf0c56e), { pos: [0, 0.68, -0.15] });
  for (let i = -3; i <= 3; i++) mesh(opera, G.cyl(0.026, 0.03, 0.32, 10), cream, { pos: [i * 0.14, 0.16, 0.32] });
  mesh(opera, G.rbox(0.98, 0.05, 0.16, 0.01), cream, { pos: [0, 0.34, 0.3] });

  // l'ospedale, appena fuori porta
  const clinic = at(HOSPITAL.x, HOSPITAL.z);
  const wards = vinyl({ map: facade(), roughness: 0.85, color: 0xf6ead2 });
  mesh(clinic, new THREE.BoxGeometry(1.3, 0.5, 0.36), wards, { pos: [0, 0.25, -0.2] });
  for (const s of [-1, 1]) mesh(clinic, new THREE.BoxGeometry(0.34, 0.5, 0.75), wards, { pos: [s * 0.48, 0.25, 0.1] });
  mesh(clinic, G.rbox(1.36, 0.05, 0.42, 0.02), tile, { pos: [0, 0.52, -0.2] });
  for (const s of [-1, 1]) mesh(clinic, G.rbox(0.4, 0.05, 0.8, 0.02), tile, { pos: [s * 0.48, 0.525, 0.1] });
  mesh(clinic, G.rbox(0.5, 0.5, 0.1, 0.04), soft(0xffffff), { pos: [0, 0.8, -0.1], rot: [-0.3, 0, 0] });
  for (const [w, h] of [[0.34, 0.11], [0.11, 0.34]]) mesh(clinic, G.rbox(w, h, 0.05, 0.01), std(0x1f8a4c, 0.6), { pos: [0, 0.812, -0.055], rot: [-0.3, 0, 0] });

  // le torri della fiera
  const fair = at(12.6, -9.2, -0.2);
  const pane = new THREE.MeshStandardMaterial({ roughness: 0.4, map: canvasTexture(64, 128, (g, w, h) => {
    g.fillStyle = '#eef1f2';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#7f9fb5';
    for (let y = 6; y < h; y += 12) g.fillRect(6, y, w - 12, 6);
  }) });
  mesh(fair, G.rbox(3, 0.12, 1.6, 0.03), std(0xe2dccf, 0.9), { pos: [0, 0.06, 0] });
  for (const [x, z, h] of [[-0.95, 0.1, 1.9], [0.05, -0.35, 2.3], [1, 0.15, 1.7]]) {
    mesh(fair, G.rbox(0.42, h, 0.36, 0.02), pane, { pos: [x, h / 2, z] });
    for (const s of [-1, 1]) mesh(fair, G.cyl(0.11, 0.11, h + 0.16, 20), std(0xf4f3ee, 0.6), { pos: [x + s * 0.27, h / 2 + 0.08, z] });
  }
}

/** Il cratere al posto della vecchia redazione: buca, ruderi verde bottiglia, giornali rosa al vento, transenne. */
function crater(root) {
  const g = new THREE.Group();
  g.position.set(CRATER.x, 0, CRATER.z);
  root.add(g);
  const soil = std(0x8a6a50, 1);
  const burnt = std(0x33291f, 1);
  const green = soft(0x2f5a46);
  const cream = soft(0xf3f1ec);
  const pit = [[0.93, 0.36], [0.78, 0.2], [0.45, 0.05], [0, 0.03]].map((p) => new THREE.Vector2(...p));
  const rim = [[1.42, 0], [1.2, 0.16], [1.02, 0.35], [0.93, 0.36]].map((p) => new THREE.Vector2(...p));
  mesh(g, new THREE.LatheGeometry(pit, 40), burnt);
  mesh(g, new THREE.LatheGeometry(rim, 40), soil);
  for (let i = 0; i < 26; i++) { // zolle e macerie sul bordo
    const [a, d, k] = [i * 2.4, 0.9 + noise(i) * 0.65, 0.07 + noise(i + 20) * 0.1];
    mesh(g, new THREE.DodecahedronGeometry(k), [soil, burnt, std(BRICK, 0.9), green][i % 4], { pos: [Math.cos(a) * d, d < 1.1 ? 0.36 : 0.12, Math.sin(a) * d], rot: [i, i * 2, 0] });
  }
  // quello che resta in piedi: un angolo di muro sbrecciato e due colonne, una intera e una mozza
  const wall = (w, heights, pos, turn) => {
    const s = new THREE.Shape();
    s.moveTo(-w / 2, 0);
    heights.forEach((h, i) => s.lineTo(-w / 2 + (i / (heights.length - 1)) * w, h));
    s.lineTo(w / 2, 0);
    mesh(g, new THREE.ExtrudeGeometry(s, { depth: 0.1, bevelEnabled: false }), green, { pos, rot: [0, turn, 0] });
  };
  wall(1.15, [0.95, 1.05, 0.7, 0.82, 0.45, 0.5, 0.2], [-0.25, 0.12, -1.02], 0.12);
  wall(0.8, [0.25, 0.5, 0.42, 0.8, 0.95], [-0.95, 0.12, -0.6], Math.PI / 2 - 0.1);
  mesh(g, G.rbox(0.26, 0.3, 0.13, 0.01), std(0x24303a, 0.4), { pos: [-0.5, 0.62, -0.96], rot: [0, 0.12, 0] });
  mesh(g, G.cyl(0.08, 0.09, 0.95, 16), cream, { pos: [0.72, 0.6, -0.72], rot: [0.05, 0, -0.16] });
  mesh(g, G.cyl(0.08, 0.09, 0.4, 16), cream, { pos: [1.02, 0.42, -0.3], rot: [0, 0, 0.1] });
  mesh(g, G.cyl(0.08, 0.08, 0.75, 16), cream, { pos: [0.3, 0.17, 0.25], rot: [Math.PI / 2, 0, 0.9] });
  // l'insegna caduta nella buca e le copie sparse
  mesh(g, G.rbox(1.0, 0.3, 0.05, 0.01), std(0xc79a4a, 0.4, 0.3), { pos: [-0.12, 0.35, 0.18], rot: [-0.75, 0.25, 0.2] });
  plate(g, label(512, 140, 'GAZZETTA', { bg: '#1d1a18', fg: '#f6c6d0', size: 100 }), 0.92, 0.25, [-0.113, 0.371, 0.199], [-0.75, 0.25, 0.2]);
  for (let i = 0; i < 11; i++) {
    const [a, d] = [i * 2.1 + 0.4, 0.35 + noise(i + 60) * 1.35];
    mesh(g, G.rbox(0.19, 0.012, 0.25, 0.004), std(0xf6c6d0, 0.9), { pos: [Math.cos(a) * d, d < 0.8 ? 0.24 : d < 1.2 ? 0.38 : 0.12, Math.sin(a) * d], rot: [noise(i) * 0.5, i, noise(i + 9) * 0.5] });
  }
  const red = std(0xcf341a, 0.7);
  for (const [x, z, turn] of [[-0.72, 1.45, -0.25], [0.12, 1.6, 0.05], [0.95, 1.4, 0.35]]) {
    const b = new THREE.Group();
    b.position.set(x, 0, z);
    b.rotation.y = turn;
    g.add(b);
    for (let i = 0; i < 4; i++) mesh(b, G.rbox(0.18, 0.12, 0.04, 0.01), i % 2 ? cream : red, { pos: [-0.27 + i * 0.18, 0.3, 0] });
    for (const s of [-1, 1]) mesh(b, G.rbox(0.04, 0.34, 0.04, 0.01), cream, { pos: [s * 0.3, 0.17, 0] });
  }
}

/** Cartello con il nome di un luogo o, più piccolo e senza riquadro, di un monumento: si legge sempre, anche dietro a un tetto. La misura la dà buildCity, in pixel. */
function signpost(text, { main, small }) {
  const map = canvasTexture(620, 190, (g, w, h) => {
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.lineJoin = 'round';
    g.font = heading(small ? 100 : 92);
    if (small) {
      g.lineWidth = 26;
      g.strokeStyle = '#fffaf0';
      g.strokeText(text, w / 2, 100, w - 40);
      g.fillStyle = '#5b2a1c';
      g.fillText(text, w / 2, 100, w - 40);
      return;
    }
    const wide = g.measureText(text).width + 84;
    const x = (w - wide) / 2;
    g.fillStyle = main ? '#ffc933' : '#ffffff';
    g.shadowColor = 'rgba(9,24,58,.4)';
    g.shadowBlur = 14;
    g.shadowOffsetY = 5;
    roundRect(g, x, 14, wide, 124, 34);
    g.fill();
    g.beginPath();
    g.moveTo(w / 2 - 24, 134);
    g.lineTo(w / 2 + 24, 134);
    g.lineTo(w / 2, 168);
    g.fill();
    g.shadowColor = 'transparent';
    g.fillStyle = '#0f1b3d';
    g.fillText(text, w / 2, 80);
  });
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, depthTest: false, depthWrite: false, toneMapped: false, fog: false, sizeAttenuation: false }));
  s.center.set(0.5, 0);
  s.renderOrder = small ? 9 : 10;
  return s;
}

/** Aereo rossoblù, col muso verso +x. */
function airliner(parent) {
  const g = new THREE.Group();
  const [white, red, blue] = [soft(0xf6f4ee), soft(0xc3202f), soft(0x1f3f8f)];
  mesh(g, limb([[-0.62, 0.06, 0], [-0.4, 0.02, 0], [0.4, 0, 0], [0.62, -0.03, 0]], [0.04, 0.12, 0.13, 0.05], { sides: 20 }), white);
  mesh(g, G.rbox(0.26, 0.025, 1.25, 0.01), blue, { pos: [0, -0.04, 0] });
  mesh(g, G.rbox(0.16, 0.02, 0.5, 0.01), blue, { pos: [-0.52, 0.07, 0] });
  mesh(g, G.rbox(0.2, 0.3, 0.03, 0.01), red, { pos: [-0.54, 0.22, 0], rot: [0, 0, 0.35] });
  for (const s of [-1, 1]) mesh(g, G.cyl(0.055, 0.045, 0.2, 16), red, { pos: [0.06, -0.09, s * 0.32], rot: [0, 0, Math.PI / 2] });
  mergeStatic(g);
  parent.add(g);
  return g;
}

/** I luoghi del gioco. Ritorna quello che si muove: { ball, jib }. */
function places(still, moving) {
  const at = (id, parent = still) => {
    const { x, z } = PLACES[id];
    const g = new THREE.Group();
    g.position.set(x, ground(x, z), z);
    g.scale.setScalar(BIG.place);
    parent.add(g);
    return g;
  };
  const white = soft(0xf3f1ec);
  const ink = std(0x0f1b3d, 0.5);
  const gold = std(0xffc933, 0.5);

  // il salottino: uno studio televisivo col pallone sul tetto
  const tv = at('salottino');
  const live = at('salottino', moving);
  mesh(tv, G.rbox(1.9, 0.98, 1.05, 0.12), white, { pos: [0, 0.5, -0.15] });
  mesh(tv, G.rbox(1.94, 0.1, 1.09, 0.05), gold, { pos: [0, 1, -0.15] });
  mesh(tv, G.rbox(1.62, 0.82, 0.08, 0.05), ink, { pos: [0, 0.54, 0.4], rot: [-0.12, 0, 0] });
  const logo = new THREE.TextureLoader().load('asset/brand/logo.webp');
  logo.colorSpace = THREE.SRGBColorSpace;
  logo.anisotropy = 8;
  mesh(live, new THREE.PlaneGeometry(1.44, 0.73), new THREE.MeshBasicMaterial({ map: logo, transparent: true, depthWrite: false, toneMapped: false }), { pos: [0, 0.55, 0.455], rot: [-0.12, 0, 0], shadow: false });
  mesh(tv, G.cyl(0.24, 0.3, 0.12, 32), ink, { pos: [-0.3, 1.1, -0.15] });
  const ball = mesh(live, G.sphere(0.4, 36, 24), new THREE.MeshStandardMaterial({ map: ballTexture(), roughness: 0.45 }), { pos: [-0.3, 1.5, -0.15] });
  mesh(tv, G.cyl(0.03, 0.04, 0.5, 10), std(0x9aa4ae, 0.4, 0.5), { pos: [0.6, 1.25, -0.2] });
  mesh(tv, new THREE.SphereGeometry(0.3, 28, 12, 0, 7, 0, 0.95), vinyl({ color: 0xf3f1ec, side: THREE.DoubleSide }), { pos: [0.66, 1.42, -0.34], rot: [-2.2, 0, 0.35] });

  // il bar: portico, tenda bordeaux, boccale sul tetto, tombino davanti
  const bar = at('bar');
  const wine = std(0x8e1b2e, 0.7);
  mesh(bar, G.rbox(1.3, 0.95, 0.8, 0.04), soft(0xf0b061), { pos: [0, 0.48, -0.2] });
  mesh(bar, G.rbox(1.42, 0.08, 0.92, 0.03), std(TILE, 0.9), { pos: [0, 0.98, -0.2] });
  mesh(bar, G.rbox(1.0, 0.42, 0.04, 0.02), std(0x4b2c25, 0.6), { pos: [0, 0.23, 0.2] });
  for (const x of [-0.3, 0.3]) mesh(bar, G.rbox(0.34, 0.26, 0.05, 0.02), flat(0xffd98a), { pos: [x, 0.27, 0.205], shadow: false });
  for (let i = 0; i < 6; i++) mesh(bar, G.rbox(0.21, 0.03, 0.42, 0.01), i % 2 ? white : wine, { pos: [-0.525 + i * 0.21, 0.52, 0.36], rot: [0.5, 0, 0] });
  plate(bar, label(420, 100, 'BAR', { bg: '#8e1b2e', fg: '#fdf4de', size: 88 }), 0.84, 0.2, [0, 0.77, 0.212]);
  pint(bar, [0, 1.4, -0.2], 3);
  mesh(bar, G.cyl(0.13, 0.13, 0.02, 28), std(0x4b4f55, 0.5, 0.5), { pos: [0.72, 0.02, 0.62] });
  for (const x of [-0.72, -0.3]) {
    mesh(bar, G.cyl(0.1, 0.1, 0.02, 20), wine, { pos: [x, 0.2, 0.72] });
    mesh(bar, G.cyl(0.015, 0.015, 0.2, 8), ink, { pos: [x, 0.1, 0.72] });
  }

  // la redazione: verde bottiglia, colonne, il giornale rosa sul tetto e la ciminiera della tipografia
  const news = at('gazzetta');
  mesh(news, G.rbox(1.6, 0.95, 0.85, 0.03), soft(0x2f5a46), { pos: [0, 0.48, -0.15] });
  mesh(news, G.rbox(1.72, 0.09, 0.97, 0.03), std(0xc79a4a, 0.4, 0.3), { pos: [0, 0.98, -0.15] });
  mesh(news, G.rbox(1.7, 0.08, 1.1, 0.02), std(0xe2dccf, 0.9), { pos: [0, 0.04, -0.05] });
  for (const x of [-0.66, -0.33, 0.33, 0.66]) mesh(news, G.cyl(0.05, 0.06, 0.86, 18), white, { pos: [x, 0.5, 0.36] });
  mesh(news, G.rbox(0.36, 0.55, 0.05, 0.02), std(0x5a3a26, 0.6), { pos: [0, 0.35, 0.28] });
  mesh(news, G.cyl(0.11, 0.14, 0.85, 20), std(BRICK, 0.9), { pos: [0.62, 1.35, -0.35] });
  mesh(news, G.rbox(1.02, 0.94, 0.07, 0.02), std(0xf6c6d0, 0.9), { pos: [-0.12, 1.48, -0.05], rot: [-0.2, 0.08, 0] });
  const page = canvasTexture(256, 232, (g, w, h) => {
    g.fillStyle = '#f6c6d0';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#1d1a18';
    g.fillRect(8, 8, w - 16, 58);
    g.fillStyle = '#fff';
    g.font = heading(50);
    g.textAlign = 'center';
    g.fillText('GAZZETTA', w / 2, 55, w - 30);
    g.fillStyle = '#d7102f';
    g.fillRect(8, 74, w - 16, 26);
    g.fillStyle = '#7a5f64';
    g.fillRect(8, 110, 118, 66);
    for (let i = 0; i < 8; i++) g.fillRect(136, 110 + i * 14, 112, 7);
    for (let i = 0; i < 3; i++) g.fillRect(8, 184 + i * 14, 118, 7);
  });
  plate(news, page, 0.98, 0.9, [-0.117, 1.488, -0.011], [-0.2, 0.08, 0]);

  // il cantiere: scheletro di cemento, gru, transenne e un cono fuori misura
  const site = at('cantiere');
  const concrete = std(0xb9b4aa, 0.95);
  const orange = std(0xf0602a, 0.6);
  for (let f = 0; f < 3; f++) {
    mesh(site, G.rbox(1.05, 0.06, 0.75, 0.01), concrete, { pos: [-0.45, 0.03 + f * 0.42, -0.25] });
    if (f < 2) for (const x of [-0.9, -0.45, 0]) for (const z of [-0.55, 0.05]) mesh(site, G.rbox(0.07, 0.42, 0.07, 0.01), concrete, { pos: [x, 0.24 + f * 0.42, z] });
  }
  for (const x of [-0.85, -0.45, -0.05]) mesh(site, G.cyl(0.012, 0.012, 0.3, 6), std(0x8a4f2a, 0.7), { pos: [x, 1.0, 0] });
  mesh(site, G.rbox(0.13, 2.3, 0.13, 0.01), gold, { pos: [0.62, 1.15, -0.5] });
  mesh(site, G.rbox(0.4, 0.12, 0.4, 0.02), concrete, { pos: [0.62, 0.06, -0.5] });
  mesh(site, G.rbox(0.42, 0.06, 0.42, 0.03), orange, { pos: [0.55, 0.05, 0.4] });
  mesh(site, G.cyl(0.03, 0.17, 0.58, 28), orange, { pos: [0.55, 0.36, 0.4] });
  for (const [y, r] of [[0.28, 0.13], [0.46, 0.09]]) mesh(site, G.cyl(r - 0.012, r + 0.016, 0.09, 28), white, { pos: [0.55, y, 0.4] });
  for (let i = 0; i < 5; i++) mesh(site, G.rbox(0.26, 0.12, 0.04, 0.01), i % 2 ? white : std(0xcf341a, 0.7), { pos: [-1 + i * 0.26, 0.2, 0.55] });
  mesh(site, G.sphere(0.26, 20, 12), std(0xa97e52, 1), { pos: [1.05, 0, 0], scale: [1.2, 0.8, 1] });
  const jib = new THREE.Group();
  jib.position.set(0.62, 2.3, -0.5);
  mesh(jib, G.rbox(2.1, 0.09, 0.09, 0.01), gold, { pos: [0.55, 0, 0] });
  mesh(jib, G.rbox(0.18, 0.2, 0.18, 0.02), white, { pos: [0, -0.04, 0.08] });
  mesh(jib, G.rbox(0.28, 0.22, 0.16, 0.02), concrete, { pos: [-0.42, -0.1, 0] });
  mesh(jib, G.cyl(0.008, 0.008, 0.8, 6), ink, { pos: [1.3, -0.42, 0] });
  mesh(jib, G.rbox(0.3, 0.1, 0.16, 0.01), std(BRICK, 0.9), { pos: [1.3, -0.86, 0] });
  mergeStatic(jib);
  at('cantiere', moving).add(jib);

  // il borgo: palazzo di pietra bianca col balcone, tendone giallo e rosso, luminarie
  const town = at('borgo');
  const stone = soft(0xf6ead0);
  const [sun, red] = [std(0xf2c21a, 0.6), std(0xc3202f, 0.7)];
  mesh(town, G.rbox(0.95, 1.25, 0.6, 0.03), stone, { pos: [0, 0.62, -0.35] });
  mesh(town, G.rbox(1.05, 0.08, 0.7, 0.02), std(0xe0cda4, 0.9), { pos: [0, 1.27, -0.35] });
  for (const s of [-1, 1]) mesh(town, G.rbox(0.62, 0.7, 0.55, 0.03), stone, { pos: [s * 0.78, 0.35, -0.35] });
  mesh(town, G.rbox(0.22, 0.4, 0.04, 0.02), std(0x2f7a5a, 0.6), { pos: [0, 0.2, -0.04] });
  mesh(town, G.rbox(0.2, 0.32, 0.03, 0.02), ink, { pos: [0, 0.82, -0.045] });
  mesh(town, G.rbox(0.56, 0.05, 0.2, 0.01), stone, { pos: [0, 0.62, 0.02] });
  for (let i = 0; i < 6; i++) mesh(town, G.rbox(0.012, 0.13, 0.012, 0.004), ink, { pos: [-0.25 + i * 0.1, 0.7, 0.11] });
  for (let i = 0; i < 5; i++) mesh(town, G.rbox(0.12, 0.025, 0.3, 0.01), i % 2 ? red : sun, { pos: [-1.02 + i * 0.12, 0.42, 0.04], rot: [0.45, 0, 0] });
  mesh(town, G.rbox(0.6, 0.12, 0.4, 0.02), red, { pos: [0.78, 0.06, 0.18] });
  mesh(town, G.torus(0.62, 0.025, Math.PI), white, { pos: [0, 1.0, 0.32] });
  mesh(town, G.torus(0.46, 0.02, Math.PI), white, { pos: [0, 1.0, 0.32] });
  for (const s of [-1, 1]) mesh(town, G.cyl(0.02, 0.025, 1.0, 8), white, { pos: [s * 0.62, 0.5, 0.32] });
  for (let i = 0; i <= 12; i++) mesh(town, G.sphere(0.035, 10, 8), flat([0xff4a3a, 0xffd23f, 0x3fc46a, 0x4aa8ff][i % 4]), { pos: [Math.cos((i / 12) * Math.PI) * 0.62, 1.0 + Math.sin((i / 12) * Math.PI) * 0.62, 0.36], shadow: false });

  // il castello: mura coi merli, portone, mastio con la bandiera, cipressi
  const fort = at('castello');
  const [wall, crimson] = [soft(0xd8b988), soft(0x7a1f3a)];
  mesh(fort, G.rbox(1.9, 0.62, 1.1, 0.03), wall, { pos: [0, 0.28, -0.1] });
  for (let i = 0; i < 8; i++) mesh(fort, G.rbox(0.13, 0.13, 0.12, 0.01), wall, { pos: [-0.84 + i * 0.24, 0.65, 0.4] });
  for (const s of [-1, 1]) {
    mesh(fort, G.cyl(0.22, 0.25, 0.95, 20), wall, { pos: [s * 0.95, 0.44, 0.42] });
    mesh(fort, new THREE.ConeGeometry(0.29, 0.36, 20), std(TILE, 0.9), { pos: [s * 0.95, 1.08, 0.42] });
  }
  mesh(fort, G.rbox(0.42, 0.46, 0.06, 0.03), std(0x4b2c25, 0.7), { pos: [0, 0.23, 0.45] });
  mesh(fort, G.rbox(0.5, 1.45, 0.5, 0.02), wall, { pos: [0.3, 0.8, -0.25] });
  mesh(fort, G.rbox(0.66, 0.2, 0.66, 0.02), wall, { pos: [0.3, 1.55, -0.25] });
  mesh(fort, G.cyl(0.012, 0.012, 0.5, 6), ink, { pos: [0.3, 1.88, -0.25] });
  mesh(fort, G.rbox(0.34, 0.2, 0.015, 0.004), crimson, { pos: [0.48, 2.02, -0.25] });
  for (const [x, z, h] of [[-1.35, 0.1, 0.9], [-1.2, 0.75, 0.75], [1.4, 0.2, 0.95], [1.25, 0.8, 0.7], [-0.6, 0.95, 0.62], [0.6, 0.95, 0.62]]) mesh(fort, G.sphere(1, 14, 12), soft(0x3f6b3f), { pos: [x, h * 0.45, z], scale: [0.11, h * 0.52, 0.11] });

  // la tana: l'angolo di una stanza col buco nel battiscopa, e attorno le prime case dei topi
  const nook = at('tana');
  mesh(nook, G.rbox(2.3, 0.08, 1.6, 0.03), std(0x8a5b43, 0.8), { pos: [0, 0.04, 0.15] });
  mesh(nook, G.rbox(2.3, 1.75, 0.22, 0.03), soft(0x6f7fb8), { pos: [0, 0.9, -0.6] });
  mesh(nook, G.rbox(2.36, 0.62, 0.3, 0.04), white, { pos: [0, 0.38, -0.58] });
  mesh(nook, G.cyl(0.27, 0.27, 0.05, 28), flat(0xffc35a), { pos: [0, 0.3, -0.43], rot: [Math.PI / 2, 0, 0], shadow: false });
  mesh(nook, G.rbox(0.54, 0.26, 0.05, 0.01), flat(0xffc35a), { pos: [0, 0.18, -0.43], shadow: false });
  const wedge = new THREE.Shape([[-0.42, 0], [0.42, 0], [0.42, 0.5]].map((q) => new THREE.Vector2(...q)));
  mesh(nook, new THREE.ExtrudeGeometry(wedge, { depth: 0.36, bevelEnabled: false }), soft(0xf6c84c), { pos: [0.68, 0.08, 0.05] });
  for (const [x, y] of [[0.75, 0.2], [0.95, 0.32], [0.98, 0.15]]) mesh(nook, G.sphere(0.05, 12, 8), std(0xd98a2b, 0.8), { pos: [x, y, 0.41], scale: [1, 1, 0.3], shadow: false });
  mesh(nook, G.rbox(0.42, 0.75, 0.42, 0.02), white, { pos: [-0.75, 0.45, -0.1] }); // un cartone del latte con le finestre
  mesh(nook, new THREE.ConeGeometry(0.31, 0.25, 4), soft(0x3f7fb0), { pos: [-0.75, 0.94, -0.1], rot: [0, Math.PI / 4, 0] });
  for (const [x, y] of [[-0.85, 0.4], [-0.65, 0.4], [-0.85, 0.62], [-0.65, 0.62]]) mesh(nook, G.rbox(0.1, 0.12, 0.02, 0.005), flat(0xffc35a), { pos: [x, y, 0.115], shadow: false });
  mesh(nook, G.rbox(0.3, 0.02, 1, 0.005), soft(0xeebb3d), { pos: [0, 0.09, 0.15] }); // il metro da sarto

  // l'aeroporto per la baia: pista, terminal, torre di controllo, un aereo pronto
  const port = at('baia');
  const tar = std(0x565b63, 0.95);
  mesh(port, G.rbox(2.5, 0.03, 0.42, 0.01), tar, { pos: [0, 0.02, 0.62] });
  mesh(port, G.rbox(1.2, 0.03, 0.6, 0.01), tar, { pos: [0.4, 0.018, 0.2] });
  for (let i = 0; i < 8; i++) mesh(port, G.rbox(0.16, 0.01, 0.035, 0.004), white, { pos: [-1.05 + i * 0.3, 0.04, 0.62], shadow: false });
  mesh(port, G.rbox(1.35, 0.42, 0.42, 0.05), white, { pos: [0.35, 0.22, -0.3] });
  mesh(port, G.rbox(1.2, 0.2, 0.03, 0.01), std(0x2b5f86, 0.2, 0.2), { pos: [0.35, 0.22, -0.08] });
  mesh(port, G.rbox(1.45, 0.06, 0.52, 0.02), soft(0x1f3f8f), { pos: [0.35, 0.45, -0.3] });
  mesh(port, G.cyl(0.09, 0.13, 1.05, 20), white, { pos: [-0.75, 0.52, -0.3] });
  mesh(port, G.cyl(0.26, 0.18, 0.24, 8), std(0x2b5f86, 0.2, 0.2), { pos: [-0.75, 1.14, -0.3] });
  mesh(port, G.cyl(0.28, 0.28, 0.05, 8), soft(0xc3202f), { pos: [-0.75, 1.28, -0.3] });
  airliner(port).position.set(0.3, 0.2, 0.5);

  // la sede: cemento e marmo nero in cima al colle, col telefono rosso sul tetto
  const hq = at('sede');
  hq.position.y += 0.14;
  mesh(hq, G.cyl(1.12, 1.3, 0.5, 48), std(0xc2b698, 0.95), { pos: [0, -0.18, 0] });
  mesh(hq, G.rbox(1.7, 0.6, 0.85, 0.03), std(0x4a525b, 0.7), { pos: [0, 0.38, -0.25] });
  mesh(hq, G.rbox(1.86, 0.09, 1.02, 0.02), std(0x23282e, 0.5), { pos: [0, 0.71, -0.23] });
  mesh(hq, G.rbox(1.45, 0.11, 0.04, 0.01), flat(0xe9f3ff), { pos: [0, 0.5, 0.185], shadow: false });
  mesh(hq, G.rbox(0.34, 0.34, 0.05, 0.01), std(0x15171b, 0.2, 0.2), { pos: [0, 0.26, 0.18] });
  redPhone(hq, 0, 0.76, -0.15, 1.05);
  for (const s of [-1, 1]) {
    mesh(hq, G.cyl(0.012, 0.012, 0.85, 8), white, { pos: [s * 0.95, 0.5, 0.3] });
    mesh(hq, G.rbox(0.28, 0.18, 0.015, 0.005), std(s < 0 ? 0xcf341a : 0x1d3a8c, 0.8), { pos: [s * 0.95 + 0.15, 0.83, 0.3] });
  }
  return { ball, jib };
}

// chi si aggira per la città, in formato gigante: [aspetto, x, z, passeggio in metri]
const KIT = { standing: true, shoes: 0x26201f, brows: -0.2, mood: 1 };
const FOLK = [
  [CAST.enrico.look, 6.7, 4.85, 0],
  [{ ...CAST.pietro.look, standing: true }, 0.35, 1.75, 0.8],
  [{ ...KIT, outfit: 'player', beer: true, cut: 'fade', skin: 0xf2c49c, pants: 0xf2c49c, hair: 0x5a4030, beard: 0x5a4030, shirt: 0xf0a21e, trim: 0x5a2a18, number: 10 }, -3.4, 3.2, 0],
  [{ ...KIT, outfit: 'reporter', mic: true, skin: 0xe9b48c, hair: 0x4a2a22, shirt: 0xc9a27a, pants: 0x26211f }, -10.25, -4.9, 0],
  [{ ...KIT, outfit: 'worker', helmet: 0xffffff, skin: 0xf2c49c, hair: 0x4a3223, shirt: 0xb3303a, pants: 0x2f4a7c }, 15.1, 0.1, 0.6],
  [{ ...KIT, outfit: 'agent', skin: 0xf0c49c, hair: 0x2b2320, shirt: 0x1b1d22, pants: 0x1b1d22, brows: 0.3, mood: -0.25 }, 13.25, 7.85, 0],
];
const FOLK_SIZE = 0.5;

/** Un mezzo lungo len fatto di vagoni, che corre avanti e indietro (o in tondo) sul percorso. */
function vehicle(parent, path, { cars = 1, len = 0.36, color, speed, start = 0, h = 0.17, stripe = 0xffffff }) {
  const total = path.getLength();
  const wagons = Array.from({ length: cars }, () => {
    const g = new THREE.Group();
    mesh(g, G.rbox(len, h, 0.15, 0.04), soft(color), { pos: [0, h / 2 + 0.03, 0] });
    mesh(g, G.rbox(len * 0.86, h * 0.34, 0.158, 0.01), std(0x2b3a4e, 0.3), { pos: [0, h * 0.72 + 0.03, 0], shadow: false });
    mesh(g, G.rbox(len * 1.005, h * 0.14, 0.156, 0.01), std(stripe, 0.6), { pos: [0, h * 0.34 + 0.03, 0], shadow: false });
    mergeStatic(g);
    g.scale.setScalar(1.2);
    parent.add(g);
    return g;
  });
  const p = v(0, 0, 0);
  return (t) => wagons.forEach((g, i) => {
    const u = THREE.MathUtils.euclideanModulo(start + (t * speed - i * (len + 0.03) * 1.2) / total, 1);
    path.getPointAt(u, p);
    g.position.set(p.x, ground(p.x, p.z), p.z);
    path.getTangentAt(u, p);
    g.rotation.y = Math.atan2(-p.z, p.x);
  });
}

function cloud(parent, i) {
  const g = new THREE.Group();
  for (const [x, y, r] of [[-0.8, 0, 0.45], [-0.2, 0.2, 0.62], [0.5, 0.1, 0.52], [1, -0.05, 0.34]]) mesh(g, G.sphere(r, 20, 14), soft(0xffffff), { pos: [x, y, noise(i + x) * 0.3], receive: false });
  mergeStatic(g);
  g.scale.set(2, 1.3, 1.6);
  parent.add(g);
  return (t) => g.position.set(THREE.MathUtils.euclideanModulo(i * 15.3 + t * (0.22 + i * 0.04), 76) - 38, 5 + (i % 2), -20 - (i % 3) * 3);
}

/** L'albero di Natale in piazza, con le lucine. */
function christmasTree(parent) {
  const g = new THREE.Group();
  g.position.set(1.72, 0, 1.15);
  g.scale.setScalar(1.5);
  const bulbs = [0xff5a4a, 0xffd45c, 0x5fd0ff].map((color) => new THREE.MeshBasicMaterial({ color, toneMapped: false }));
  [[0.27, 0.36, 0.26], [0.21, 0.32, 0.46], [0.14, 0.28, 0.66]].forEach(([r, h, y], j) => {
    mesh(g, new THREE.ConeGeometry(r, h, 24), std(0x2f8049, 0.85), { pos: [0, y, 0] });
    for (let i = 0; i < 7; i++) mesh(g, G.sphere(0.025, 8, 6), bulbs[(i + j) % 3], { pos: [Math.sin(i * 0.9 + j) * r * 0.9, y - h * 0.38, Math.cos(i * 0.9 + j) * r * 0.9], shadow: false });
  });
  mesh(g, G.sphere(0.05, 12, 8), flat(0xffcf5c), { pos: [0, 0.83, 0], shadow: false });
  mergeStatic(g);
  parent.add(g);
  return (t) => bulbs.forEach((b, i) => b.color.setHex([0xff5a4a, 0xffd45c, 0x5fd0ff][i]).multiplyScalar(Math.sin(t * 2.4 + i * 2.1) > -0.3 ? 1 : 0.45));
}

/** Costruisce la città. shown = i luoghi aperti, che hanno il cartello; sun = la luce che fa le ombre; names = { luogo: nome }, per i cartelli che cambiano con i dati. Ritorna spots, shots (come in hq.js) e update(t, camera). */
export function buildCity(scene, shown, sun, names = {}) {
  scene.fog = new THREE.Fog(scene.background, 48, 115);
  sun.position.multiplyScalar(2);
  Object.assign(sun.shadow.camera, { left: -25, right: 25, top: 21, bottom: -18, far: 80 });
  sun.shadow.mapSize.setScalar(PHONE ? 2048 : 4096);

  terrain(scene, CITY, PHONE ? 2560 : 4096);
  terrain(scene, LAND, 2048, CITY);
  mesh(scene, new THREE.PlaneGeometry(500, 500), std(new THREE.Color(GRASS).getHex(), 1), { pos: [0, -0.03, 0], rot: [-Math.PI / 2, 0, 0], shadow: false });

  const still = new THREE.Group();
  const moving = new THREE.Group();
  scene.add(still, moving);
  trees(scene, houses(scene));
  portico(scene);
  monuments(still);
  crater(still);
  const { ball, jib } = places(still, moving);
  mergeStatic(still, { deep: true });

  const signs = new THREE.Group();
  scene.add(signs);
  const spots = [];
  const shots = {};
  const pins = []; // { sign, small, spot, base, h }
  const pin = (text, x, z, h, opts, spot) => {
    const sign = signpost(text, opts);
    const base = ground(x, z);
    sign.position.set(x, base + h, z);
    signs.add(sign);
    pins.push({ sign, small: opts.small, spot, base, h });
  };
  for (const [id, { x, z, h, text, main }] of Object.entries(PLACES)) {
    const y = ground(x, z);
    shots[id] = { pos: v(x, y + 4.2, z + 6.7), look: v(x, y + 1.1, z), half: 1.75 };
    if (!shown.includes(id)) continue;
    const spot = [id, v(x, y + h / 2, z), 1.5, h / 2];
    spots.push(spot);
    pin(names[id] ?? text, x, z, h, { main }, spot);
  }
  for (const [text, x, z, h] of CAPTIONS) pin(text, x, z, h, { small: true });
  /** I cartelli restano grandi uguali sullo schermo a ogni ingrandimento, e si cliccano anche loro. Da lontano i nomi dei monumenti spariscono. */
  function layPins(camera) {
    const unit = (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))) / innerHeight; // un pixel, a un metro
    const far = unit * camera.position.distanceTo(pins[0].sign.position) > 0.034;
    for (const { sign, small, spot, base, h } of pins) {
      const px = small ? 32 : innerWidth < 600 ? 50 : 62;
      sign.scale.set((px * unit * 620) / 190, px * unit, 1);
      sign.visible = !(small && far);
      if (!spot) continue;
      const metre = unit * camera.position.distanceTo(sign.position);
      spot[3] = (h + px * metre) / 2;
      spot[1].y = base + spot[3];
      spot[2] = Math.max(1.5, 68 * metre);
    }
  }

  const line = (points, closed = false) => new THREE.CatmullRomCurve3(points.map(([x, z]) => v(x, 0, z)), closed, 'catmullrom', closed ? 0.12 : 0.05);
  const viali = line(GATES, true);
  const emilia = line(EMILIA);
  const movers = [
    vehicle(moving, line(RAIL), { cars: 5, len: 0.62, color: 0xd8262c, speed: 2, start: 0.45, h: 0.2, stripe: 0xf4f3ee }),
    ...[0, 0.21, 0.4, 0.62, 0.8].map((start) => vehicle(moving, viali, { len: 0.42, color: 0xcf2f2a, speed: 0.45, start, h: 0.21 })),
    ...[[0x3f7fd0, 0.3], [0xf3f1ec, 0.44], [0xffc933, 0.62], [0x4a8f5a, 0.55]].map(([color, start], i) => vehicle(moving, emilia, { len: 0.24, color, speed: 0.4 + i * 0.05, start, h: 0.13, stripe: 0x2b2320 })),
    ...[0, 1, 2, 3, 4].map((i) => cloud(moving, i)),
    ...(isChristmas() ? [christmasTree(moving)] : []),
  ];
  const plumes = [[v(PLACES.gazzetta.x + 0.62 * BIG.place, 1.8 * BIG.place, PLACES.gazzetta.z - 0.35 * BIG.place), 0xffffff], [v(CRATER.x + 0.25, 0.3, CRATER.z - 0.15), 0x6b6460]]; // la ciminiera della Gazzetta e il cratere che fuma ancora
  const puffs = plumes.flatMap(([from, color]) => [0, 1, 2, 3].map(() => Object.assign(mesh(moving, G.sphere(0.13, 14, 10), new THREE.MeshStandardMaterial({ color, transparent: true, depthWrite: false }), { shadow: false }), { from })));

  const folk = FOLK.map(([look, x, z, stroll], i) => {
    const c = makeCharacter(look);
    c.group.scale.setScalar(FOLK_SIZE);
    c.group.position.set(x, ground(x, z) + (i === 5 ? 0.26 : 0.04), z);
    c.group.rotation.order = 'YXZ';
    scene.add(c.group);
    return { ...c, x, stroll, i };
  });

  const jet = shown.includes('baia') && airliner(moving); // va e viene dalla baia
  if (jet) {
    jet.scale.setScalar(1.5);
    jet.rotation.order = 'YXZ';
  }

  let last = 0;
  function update(t, camera) {
    if (camera) layPins(camera);
    const dt = Math.min(t - last, 0.1);
    last = t;
    signs.visible = !document.body.classList.contains('leaving'); // avvicinandosi, quelli degli altri luoghi coprirebbero tutto
    for (const move of movers) move(t);
    ball.rotation.y = t * 0.6;
    if (jet) {
      const a = t * 0.16 + 2.4;
      jet.position.set(Math.cos(a) * 13, 5.6 + Math.sin(a * 2) * 0.5, -5 + Math.sin(a) * 7);
      jet.rotation.set(0.25, Math.atan2(-Math.cos(a) * 7, -Math.sin(a) * 13), 0);
    }
    jib.rotation.y = 0.5 + Math.sin(t * 0.22) * 1.1;
    puffs.forEach((m, i) => {
      const k = (t * 0.22 + i / 4) % 1;
      m.position.set(m.from.x + k * 0.5, m.from.y + k * 1.6, m.from.z);
      m.scale.setScalar(0.7 + k * 1.8);
      m.material.opacity = 0.75 * (1 - k);
    });
    for (const { group, update: act, x, stroll, i } of folk) {
      const speed = Math.cos(t * 0.5 + i);
      if (stroll) group.position.x = x + Math.sin(t * 0.5 + i) * stroll;
      group.rotation.y = stroll ? Math.sign(speed) * 1.1 * Math.min(1, Math.abs(speed) * 3) : -group.position.x * 0.02;
      group.rotation.x = -0.28 * Math.cos(group.rotation.y); // un po' all'indietro: la camera li guarda dall'alto
      act(t, dt, { walk: stroll ? Math.min(1, Math.abs(speed) * 1.5) * 0.35 : 0, yaw: Math.sin(t * 0.4 + i * 1.7) * 0.3, act: stroll ? 0 : THREE.MathUtils.smoothstep(Math.sin(t * 0.5 + i * 1.6), 0.9, 0.97) });
    }
  }
  update(0); // con le animazioni ridotte resta così
  return { spots, shots, update };
}
