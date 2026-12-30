import * as THREE from 'three';
import { std, flat, mesh, G, canvasTexture, mergeStatic } from './toon.js';
import { label, plate } from './garden.js';
import { ballTexture, heading, redPhone, trophy } from './studio.js';
import { makePuma } from './puma.js';

// La sede della lega: cemento, marmo nero, acciaio e luce fredda. A sinistra la sorveglianza, al centro il librone, a destra i trofei.
// Di colorato ci sono solo le coppe, il telefono e il segnalibro.
const WALL_Z = -6;
const BOOK = { x: 0, y: 1.42, z: 0.4 };
const TIERS = { x: 6.95, z: -2.2, rise: 2, depth: 1.5 };
const MAX_TIERS = 3;
const PROWL = [[-8, 3.3], [-4, 2.75], [0, 3], [4, 2.75], [8, 3.3], [9, 4.1], [8, 4.8], [4, 4.6], [0, 4.7], [-4, 4.6], [-8, 4.8], [-9, 4.1]]; // il giro del puma, davanti a tutti
const METALS = [0xf2c14e, 0xc9d2da, 0xb87333];

const MARBLE = std(0x15171b, 0.18, 0.1);
const STEEL = std(0x9aa4ae, 0.3, 0.75);
const DARK = std(0x262b31, 0.5, 0.3);
const LIGHT = flat(0xe9f3ff);

const noise = (i) => ((Math.sin(i * 127.1) * 43758.5453) % 1 + 1) % 1;

/** Cemento a vista: pannelli, fughe e i quattro fori dei casseri. */
const concrete = () => canvasTexture(512, 512, (g, w, h) => {
  g.fillStyle = '#7d848b';
  g.fillRect(0, 0, w, h);
  for (let i = 0; i < 260; i++) {
    g.fillStyle = i % 2 ? 'rgba(255,255,255,.025)' : 'rgba(20,26,34,.035)';
    g.beginPath();
    g.ellipse(noise(i) * w, noise(i + 400) * h, 10 + noise(i + 90) * 60, 6 + noise(i + 50) * 30, 0, 0, 7);
    g.fill();
  }
  g.fillStyle = 'rgba(14,18,24,.55)';
  g.fillRect(0, 0, w, 5);
  g.fillRect(0, 0, 5, h);
  for (const x of [0.16, 0.84]) for (const y of [0.16, 0.84]) {
    g.beginPath();
    g.arc(x * w, y * h, 11, 0, 7);
    g.fill();
  }
}, { repeat: [14, 5] });

/** Pavimento di lastre scure lucide. */
const slabs = () => canvasTexture(512, 512, (g, w, h) => {
  g.fillStyle = '#3a4047';
  g.fillRect(0, 0, w, h);
  for (let i = 0; i < 90; i++) {
    g.fillStyle = 'rgba(255,255,255,.018)';
    g.fillRect(noise(i) * w, noise(i + 200) * h, 90, 3);
  }
  g.strokeStyle = '#22272d';
  g.lineWidth = 6;
  g.strokeRect(0, 0, w, h);
}, { repeat: [18, 12] });

/** Stemma dei servizi segreti: un pallone nel mirino, con la scritta in tondo. */
const seal = () => canvasTexture(1024, 1024, (g, w) => {
  const c = w / 2;
  const ring = (r, width, color) => {
    g.beginPath();
    g.arc(c, c, r, 0, Math.PI * 2);
    g.lineWidth = width;
    g.strokeStyle = color;
    g.stroke();
  };
  g.beginPath();
  g.arc(c, c, 505, 0, Math.PI * 2);
  g.fillStyle = '#14181d';
  g.fill();
  ring(494, 14, '#b9c3ce');
  ring(345, 6, '#b9c3ce');
  g.fillStyle = '#e6ebf0';
  g.font = heading(92);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const text = 'SERVIZI SEGRETI DELLA LEGA  ★  ';
  const total = g.measureText(text).width;
  let at = -g.measureText('SERVIZI SEGRETI DELLA LEGA').width / total * Math.PI;
  for (const letter of text) {
    const step = (g.measureText(letter).width / total) * Math.PI * 2;
    g.save();
    g.translate(c, c);
    g.rotate(at + step / 2);
    g.fillText(letter, 0, -418);
    g.restore();
    at += step;
  }
  for (let i = 0; i < 4; i++) {
    g.save();
    g.translate(c, c);
    g.rotate((i * Math.PI) / 2);
    g.fillRect(-7, -330, 14, 90);
    g.restore();
  }
});

/** Un monitor della sorveglianza: inquadrature diverse, tutte in bianco e nero. */
const feed = (n) => canvasTexture(384, 256, (g, w, h) => {
  g.fillStyle = '#10161c';
  g.fillRect(0, 0, w, h);
  g.strokeStyle = g.fillStyle = '#9fb4c6';
  g.lineWidth = 4;
  if (n % 3 === 0) { // campo dall'alto
    g.strokeRect(40, 40, w - 80, h - 80);
    g.beginPath();
    g.moveTo(w / 2, 40);
    g.lineTo(w / 2, h - 40);
    g.moveTo(w / 2 + 34, h / 2);
    g.arc(w / 2, h / 2, 34, 0, 7);
    g.stroke();
    for (let i = 0; i < 11; i++) g.fillRect(56 + noise(i + n) * (w - 124), 54 + noise(i + n + 30) * (h - 120), 11, 11);
  } else if (n % 3 === 1) { // radar
    for (const r of [30, 62, 94]) {
      g.beginPath();
      g.arc(w / 2, h / 2, r, 0, 7);
      g.stroke();
    }
    g.fillStyle = 'rgba(159,180,198,.45)';
    g.beginPath();
    g.moveTo(w / 2, h / 2);
    g.arc(w / 2, h / 2, 94, -1.2, -0.4);
    g.fill();
  } else for (let i = 0; i < 9; i++) g.fillRect(44 + i * 34, h - 40, 22, -30 - noise(i + n) * 130); // grafico
  g.fillStyle = '#e6ebf0';
  g.font = heading(26);
  g.fillText(`CAM ${n + 1}`, 14, 30);
  g.fillStyle = 'rgba(0,0,0,.28)';
  for (let y = 0; y < h; y += 5) g.fillRect(0, y, w, 2);
});

/** Pagina stampata: titolo e righe finte, il testo vero si legge aprendo il libro. */
const page = (title, chapter) => canvasTexture(512, 680, (g, w, h) => {
  g.fillStyle = '#f3f2ed';
  g.fillRect(0, 0, w, h);
  g.fillStyle = '#15171b';
  g.textAlign = 'center';
  g.font = heading(title.length > 8 ? 78 : 110);
  g.fillText(title, w / 2, 130, w - 60);
  g.fillRect(60, 160, w - 120, 6);
  g.font = heading(40);
  g.fillText(chapter, w / 2, 215);
  g.fillStyle = '#80848a';
  for (let i = 0; i < 11; i++) g.fillRect(60, 255 + i * 34, (w - 120) * (i % 4 === 3 ? 0.55 : 0.9 + noise(i) * 0.1), 11);
});

function buildBook(parent) {
  // piedistallo di marmo a gradoni, con un filo di luce alla base
  mesh(parent, G.cyl(2.05, 2.05, 0.05, 80), LIGHT, { pos: [BOOK.x, 0.03, BOOK.z], shadow: false });
  mesh(parent, G.cyl(2, 2, 0.16, 80), MARBLE, { pos: [BOOK.x, 0.08, BOOK.z] });
  mesh(parent, G.cyl(1.5, 1.5, 0.16, 80), MARBLE, { pos: [BOOK.x, 0.24, BOOK.z] });
  mesh(parent, G.rbox(1.05, 0.9, 0.85, 0.02), MARBLE, { pos: [BOOK.x, 0.72, BOOK.z] });
  mesh(parent, G.rbox(1.25, 0.07, 1.05, 0.02), STEEL, { pos: [BOOK.x, 1.17, BOOK.z] });

  const book = new THREE.Group();
  book.position.set(BOOK.x, BOOK.y, BOOK.z);
  book.rotation.x = 0.62; // leggio: le pagine guardano chi entra
  parent.add(book);
  mesh(book, G.rbox(2.5, 0.08, 1.62, 0.03), std(0x0f1114, 0.6), { pos: [0, -0.05, 0] });
  for (const x of [-1, 1]) for (const z of [-1, 1]) mesh(book, G.rbox(0.2, 0.1, 0.2, 0.02), STEEL, { pos: [x * 1.17, -0.05, z * 0.73] });
  const rise = (x) => 0.03 + 0.17 * Math.sin(Math.PI * Math.min(1, 0.12 + x * 0.88)) ** 0.7; // le pagine si gonfiano vicino alla costa
  for (const s of [-1, 1]) {
    const edge = Array.from({ length: 17 }, (_, i) => [(s * i * 1.18) / 16, rise(i / 16)]);
    const block = new THREE.Shape();
    block.moveTo(0, 0);
    edge.forEach(([x, y]) => block.lineTo(x, y));
    block.lineTo(s * 1.18, 0);
    mesh(book, new THREE.ExtrudeGeometry(block, { depth: 1.5, bevelEnabled: false }), std(0xd9d8d0, 0.9), { pos: [0, 0, -0.75] });
    const top = new THREE.PlaneGeometry(1.16, 1.48, 24, 1).rotateX(-Math.PI / 2);
    const p = top.attributes.position;
    for (let i = 0; i < p.count; i++) p.setY(i, rise((p.getX(i) * s + 0.58) / 1.18) + 0.006);
    top.computeVertexNormals();
    const map = s < 0 ? page('REGOLAMENTO', 'DELLA LEGA') : page('ART. 1', 'E SEGUENTI');
    mesh(book, top, new THREE.MeshStandardMaterial({ map, roughness: 0.9 }), { pos: [s * 0.59, 0, 0] });
  }
  mesh(book, G.rbox(0.07, 0.012, 1.7, 0.004), std(0x8c0d12, 0.8), { pos: [0.05, 0.13, 0.1] });

  // cono di luce dal soffitto
  const beam = canvasTexture(4, 128, (g, w, h) => {
    const fade = g.createLinearGradient(0, 0, 0, h);
    fade.addColorStop(0, 'rgba(225,240,255,.2)');
    fade.addColorStop(1, 'rgba(225,240,255,0)');
    g.fillStyle = fade;
    g.fillRect(0, 0, w, h);
  });
  const shaft = mesh(parent, new THREE.CylinderGeometry(0.5, 2, 8, 48, 1, true), new THREE.MeshBasicMaterial({ map: beam, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }), { pos: [BOOK.x, 5, BOOK.z], shadow: false });
  shaft.userData.keep = true;
}

function buildSurveillance(parent) {
  const [x, z] = [-7.6, WALL_Z + 0.5];
  mesh(parent, G.rbox(5.9, 3.1, 0.3, 0.03), DARK, { pos: [x, 3.45, z - 0.25] });
  for (let i = 0; i < 6; i++) {
    const [mx, my] = [x + ((i % 3) - 1) * 1.88, 4.15 - Math.floor(i / 3) * 1.4];
    mesh(parent, G.rbox(1.78, 1.28, 0.14, 0.03), MARBLE, { pos: [mx, my, z - 0.05] });
    plate(parent, feed(i), 1.64, 1.12, [mx, my, z + 0.03]);
  }
  // scrivania con il telefono rosso
  mesh(parent, G.rbox(5, 0.1, 1.1, 0.02), STEEL, { pos: [x, 1.05, z + 1.1] });
  for (const s of [-1, 1]) mesh(parent, G.rbox(0.12, 1, 1, 0.02), DARK, { pos: [x + s * 2.3, 0.5, z + 1.1] });
  mesh(parent, G.rbox(4.5, 0.75, 0.06, 0.01), DARK, { pos: [x, 0.62, z + 1.5] });
  redPhone(parent, x + 1.5, 1.1, z + 1.2, 0.9);
  for (const dx of [-1.4, 0]) mesh(parent, G.rbox(0.95, 0.05, 0.36, 0.02), MARBLE, { pos: [x + dx, 1.13, z + 1.3] });
}

/** Un podio: tre gradini con coppa e nome, o "?" se il torneo è ancora in corso. */
function podium(parent, { stagione, torneo, podio }, x, y, z) {
  mesh(parent, G.rbox(2.95, 0.34, 0.95, 0.02), STEEL, { pos: [x, y + 0.17, z] });
  plate(parent, label(900, 96, `${torneo} ${stagione}`.toUpperCase(), { bg: '#14181d', fg: '#e6ebf0', size: 72 }), 2.75, 0.29, [x, y + 0.17, z + 0.48]);
  for (const [i, dx, h] of [[0, 0, 0.74], [1, -0.95, 0.52], [2, 0.95, 0.36]]) {
    mesh(parent, G.rbox(0.92, h, 0.86, 0.02), MARBLE, { pos: [x + dx, y + 0.34 + h / 2, z] });
    const who = podio[i];
    const name = who ? who.chi ?? who.squadra : '?';
    plate(parent, label(320, 110, name.toUpperCase(), { bg: '#15171b', fg: who ? `#${METALS[i].toString(16)}` : '#7d868f', size: 84 }), 0.82, 0.28, [x + dx, y + 0.34 + h - 0.17, z + 0.435]);
    if (who) trophy(parent, x + dx, y + 0.34 + h, z, [1.55, 1.2, 1][i], METALS[i]);
  }
}

/** Una gradinata di podi: una fila per stagione, la più recente davanti. */
function buildTrophies(parent, albo) {
  // ponytail: in scena stanno le ultime 3 stagioni con 2 tornei ciascuna; l'albo completo è nella schermata. Se serve altro spazio, un'altra parete
  const seasons = [...new Set(albo.map((a) => a.stagione))].slice(0, MAX_TIERS);
  seasons.forEach((season, row) => {
    const [y, z] = [row * TIERS.rise, TIERS.z - row * TIERS.depth];
    if (row) mesh(parent, G.rbox(6.7, y, TIERS.depth, 0.02), DARK, { pos: [TIERS.x, y / 2, z] });
    if (row) mesh(parent, G.rbox(6.7, 0.05, 0.04, 0.01), LIGHT, { pos: [TIERS.x, y - 0.04, z + TIERS.depth / 2], shadow: false });
    const cups = albo.filter((a) => a.stagione === season).slice(0, 2);
    cups.forEach((cup, i) => podium(parent, cup, TIERS.x + (i - (cups.length - 1) / 2) * 3.25, y, z));
  });
  return seasons.length;
}

/** Costruisce la stanza; ritorna spots = cosa si può cliccare [id, centro, mezza larghezza, mezza altezza] e shots = dove va la camera per guardarlo da vicino. */
export function buildHq(scene, { albo, motto }) {
  const room = new THREE.Group();
  mesh(room, new THREE.PlaneGeometry(54, 36), new THREE.MeshStandardMaterial({ map: slabs(), roughness: 0.5 }), { rot: [-Math.PI / 2, 0, 0], pos: [0, 0, 8] }).castShadow = false;
  mesh(room, new THREE.PlaneGeometry(42, 15), new THREE.MeshStandardMaterial({ map: concrete(), roughness: 0.95 }), { pos: [0, 7.5, WALL_Z] }).castShadow = false;
  // pilastri che dividono le tre zone, con una fessura di luce
  for (const x of [-3.9, 3.35, -11.6, 11.6]) {
    mesh(room, G.rbox(0.5, 15, 0.9, 0.02), DARK, { pos: [x, 7.5, WALL_Z + 0.4] });
    mesh(room, G.rbox(0.07, 15, 0.04, 0.01), LIGHT, { pos: [x, 7.5, WALL_Z + 0.87], shadow: false });
  }

  // stemma al centro, col pallone in rilievo e il motto sotto
  const badge = new THREE.MeshBasicMaterial({ map: seal(), transparent: true, toneMapped: false });
  mesh(room, new THREE.PlaneGeometry(3.7, 3.7), badge, { pos: [-0.27, 5.15, WALL_Z + 0.2], shadow: false });
  mesh(room, G.sphere(0.78, 48, 32), new THREE.MeshStandardMaterial({ map: ballTexture(), roughness: 0.45 }), { pos: [-0.27, 5.15, WALL_Z + 0.25], rot: [0.4, 0.5, 0.2], scale: [1, 1, 0.55] });
  if (motto) plate(room, label(1200, 110, motto, { bg: '#14181d', fg: '#e6ebf0', size: 76 }), 5.6, 0.51, [-0.27, 2.85, WALL_Z + 0.2]);

  buildBook(room);
  buildSurveillance(room);
  const tiers = buildTrophies(room, albo);
  mergeStatic(room, { deep: true });
  scene.add(room);
  const lamp = new THREE.SpotLight(0xe6f1ff, 160, 16, 0.32, 0.7, 1.6); // sul librone
  lamp.position.set(0, 9, 2.5);
  lamp.target.position.set(0, 1.2, 0.4);
  scene.add(lamp, lamp.target);

  const puma = makePuma(PROWL);
  scene.add(puma.group);

  const top = tiers * TIERS.rise;
  const v = (...p) => new THREE.Vector3(...p);
  return {
    update: (t) => puma.update(t * 0.8, t),
    spots: [['book', v(BOOK.x, BOOK.y, BOOK.z), 1.35, 0.95], ...Array.from({ length: tiers }, (_, i) => ['trophies', v(TIERS.x, (i + 0.5) * TIERS.rise, TIERS.z - i * TIERS.depth), 3.3, 1])],
    shots: {
      book: { pos: v(0, 4.3, 5.4), look: v(0, 1.35, 0.3), half: 1.6 },
      trophies: { pos: v(TIERS.x - 0.6, 1.8 + top / 2, 9), look: v(TIERS.x, top / 2, TIERS.z), half: 3.7 },
      trophiesAside: { pos: v(TIERS.x + 2, 1.8 + top / 2, 9), look: v(TIERS.x + 2.6, top / 2, TIERS.z), half: 6.3 }, // l'albo d'oro sta a destra
    },
  };
}
