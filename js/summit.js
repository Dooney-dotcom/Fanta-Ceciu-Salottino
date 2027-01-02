import * as THREE from 'three';
import { std, flat, soft, mesh, G, canvasTexture, mergeStatic, vinyl } from './toon.js';
import { label, plate } from './garden.js';
import { limb } from './sculpt.js';
import { heading } from './studio.js';
import { at, noise } from './village.js';

// La vetta, sopra un mare di nuvole all'alba: il consulente esterno con la sfera, il libro di vetta, il cannocchiale, il corno.
// Le altre squadre sono le cime attorno, alte quanto i loro punti (data.panorama). Qui anche quello che serve pure al rifugio (alps.js): cielo, nuvole, cabina.
export const PEAK = { x: 120, y: 150, z: -120 }; // dove sta: abbastanza in alto da passare in mezzo alle nuvole
export const ROCK = { x: -6, y: 0.78, z: -1.7 }; // il sasso del consulente, rispetto alla vetta
const GLOBE = { x: -3.5, y: 1.15, z: -0.75 };
const CROSS = { x: 1, z: -3.4 };
const BOOK = { x: 5, y: 1.1, z: -1 };
const SCOPE = { x: 8.4, y: 1.5, z: -0.7 };
const HORN = { x: -10.5, z: 0.6 };
const DOCK = { x: 17, y: 1.3, z: -3.4 };
const CLOUDS = -6.5; // dove arriva il mare di nuvole

const v = (...p) => new THREE.Vector3(...p);
const { smoothstep } = THREE.MathUtils;
const SNOW = vinyl({ color: 0xf6f8ff, roughness: 0.9 });
const STEEL = std(0x6d7681, 0.4, 0.6);
const WOOD = std(0xa86f42, 0.8);
const DARK = std(0x4a3226, 0.9);
const ROCKY = std(0x857f8c, 0.95);
const GOLD = std(0xe0ac3c, 0.3, 0.7);
const RED = vinyl({ color: 0xd93a2b, roughness: 0.4 });

/** Una macchia di luce sfumata: stops = [[da 0 a 1, colore]], dal centro in fuori. */
export const glow = (stops) => canvasTexture(256, 256, (g, w) => {
  const r = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
  stops.forEach(([k, c]) => r.addColorStop(k, c));
  g.fillStyle = r;
  g.fillRect(0, 0, w, w);
});

const dome = (stops) => canvasTexture(64, 1024, (g, w, h) => {
  const s = g.createLinearGradient(0, 0, 0, h);
  stops.forEach(([k, c]) => s.addColorStop(k, c));
  g.fillStyle = s;
  g.fillRect(0, 0, w, h);
});
/** Il cielo di un luogo: una cupola, che sfuma quando si entra nelle nuvole. */
export function skyDome(parent, x, y, z, stops) {
  const material = new THREE.MeshBasicMaterial({ map: dome(stops), side: THREE.BackSide, transparent: true, depthWrite: false, fog: false, toneMapped: false });
  mesh(parent, new THREE.SphereGeometry(560, 32, 32), material, { pos: [x, y, z], shadow: false }).renderOrder = -2;
  return material;
}
/** Una nuvola di panna: tante palline in una mesh sola. */
export function cloud(parent, material, x, y, z, k, seed) {
  const g = at(parent, x, y, z);
  for (let i = 0; i < 7; i++) mesh(g, G.sphere(0.6 + noise(seed + i) * 0.7, 18, 12), material, { pos: [(i - 3) * 0.72, noise(seed + i * 3) * 0.6, (noise(seed + i * 7) - 0.5) * 1.2], shadow: false });
  mergeStatic(g);
  g.scale.set(k, k * 0.72, k);
  return g;
}

/** La cabina rossa, appesa al suo carrello. Anche in vetta. */
export function makeCabin(parent, x, y, z, turn = 0) {
  const g = at(parent, x, y, z, turn);
  mesh(g, G.rbox(2.3, 1.9, 1.6, 0.24), RED);
  mesh(g, G.rbox(2.34, 0.8, 1.64, 0.1), vinyl({ color: 0xcfeaf7, roughness: 0.1 }), { pos: [0, 0.3, 0] });
  for (const q of [-0.72, 0, 0.72]) mesh(g, G.rbox(0.09, 0.84, 1.68, 0.02), RED, { pos: [q, 0.3, 0] });
  plate(g, label(320, 120, 'FC', { bg: '#d93a2b', fg: '#ffffff', size: 110 }), 0.75, 0.28, [0, -0.5, 0.815]);
  mesh(g, G.rbox(2.2, 0.2, 1.5, 0.09), SNOW, { pos: [0, 1, 0] });
  mesh(g, limb([[0, 1, 0], [0.1, 1.6, 0], [0, 2.1, 0]], [0.07, 0.06, 0.07], { sides: 10 }), STEEL);
  mesh(g, G.rbox(1, 0.16, 0.2, 0.06), STEEL, { pos: [0, 2.15, 0] });
  mergeStatic(g);
  return g;
}

/** Una cima a sfaccettature, di roccia e neve. top = fin dove è spianata (0 = a punta); squash e front = quanto è schiacciata dietro e davanti. */
function crag(parent, r, h, seed, { top = 0, squash = 1, front = squash, snowline = 0.35 } = {}) {
  const geo = new THREE.CylinderGeometry(top, r, h, 30, 12).translate(0, -h / 2, 0);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
    const a = Math.atan2(x, z);
    const k = y > -0.01 ? 1 : 1 + 0.24 * Math.sin(a * 5 + seed + y * 0.6) * Math.cos(a * 3 - seed * 2 + y * 0.35) ;
    p.setX(i, x * k);
    p.setZ(i, z * k * (z > 0 ? front : squash));
  }
  const f = geo.toNonIndexed();
  f.computeVertexNormals();
  const colors = new Float32Array(f.attributes.position.count * 3);
  const c = new THREE.Color();
  const white = new THREE.Color(0xf4f6ff);
  for (let i = 0; i < colors.length / 3; i += 3) {
    const y = -f.attributes.position.getY(i) / h;
    const a = Math.atan2(f.attributes.position.getX(i), f.attributes.position.getZ(i));
    const edge = snowline * (1 + 0.4 * Math.sin(a * 4 + seed) + 0.25 * Math.sin(a * 9 + seed * 3)); // la neve scende di più in certi canaloni
    c.set(0x8a7f99).lerp(white, 1 - smoothstep(y, edge, edge + 0.07)).multiplyScalar(0.96 + noise(i + 3) * 0.06);
    for (let k = 0; k < 3; k++) c.toArray(colors, (i + k) * 3);
  }
  f.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return mesh(parent, f, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }), { shadow: false, receive: true });
}

/** Un cartello che guarda sempre la camera. Righe di testo in w×h pixel. */
function sign(lines, { bg, fg, sizes, w = 720, h = 250 }) {
  return canvasTexture(w, h, (g) => {
    g.fillStyle = bg;
    g.beginPath(); g.roundRect(6, 6, w - 12, h - 12, 36); g.fill();
    g.fillStyle = fg;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    const total = lines.reduce((s, _, i) => s + sizes[i] * 1.12, 0);
    lines.reduce((y, line, i) => { g.font = heading(sizes[i]); g.fillText(line, w / 2, y + sizes[i] * 0.58, w - 50); return y + sizes[i] * 1.12; }, (h - total) / 2);
  });
}
const wrap = (text, n) => text.split(' ').reduce((lines, word) => { if (`${lines.at(-1)} ${word}`.length > n && lines.at(-1)) lines.push(''); lines[lines.length - 1] = `${lines.at(-1)} ${word}`.trim(); return lines; }, ['']);

/** Le altre squadre: una cima ognuna, tanto più su quanti più punti hanno, col cartello e la bandierina. */
function rivals(parent, panorama) {
  const best = panorama.find((p) => p.io).punti;
  const xs = [-15, 15, -29, 29, -43, 43, 57];
  const zs = [-36, -38, -33, -36, -40, -42, -44];
  return panorama.filter((p) => !p.io).map((p, i) => {
    const g = at(parent, xs[i], CLOUDS + 1.2 + (11 * p.punti) / best, zs[i]);
    crag(g, 7.5 + noise(i + 4) * 2, 16, i * 3.7, { snowline: 0.3 });
    mesh(g, G.cyl(0.07, 0.07, 1.7, 8), DARK, { pos: [0, 0.7, 0], shadow: false });
    const cloth = mesh(g, new THREE.PlaneGeometry(1.3, 0.75, 8, 1).translate(0.65, 0, 0), new THREE.MeshStandardMaterial({ color: [0x2f8fa8, 0xb81f2d, 0x7a1f3a, 0xf0c04a, 0x3f7fb5, 0x2a2f38, 0x2f9e6e][i], side: THREE.DoubleSide, roughness: 0.8 }), { pos: [0, 1.15, 0], shadow: false });
    const name = sign([p.chi.toUpperCase(), `${p.punti} punti`], { bg: 'rgba(38,48,61,.88)', fg: '#ffffff', sizes: [96, 66] });
    const lines = wrap(`«${p.eco}»`, 24);
    const echo = sign(lines, { bg: '#ffffff', fg: '#26303d', sizes: lines.map(() => 62), w: 820, h: 70 + lines.length * 70 });
    const card = new THREE.Sprite(new THREE.SpriteMaterial({ map: name, transparent: true, depthWrite: false, toneMapped: false, fog: false }));
    card.position.set(0, 3.1, 0);
    g.add(card);
    return { card, name, echo, cloth, ratio: 820 / (70 + lines.length * 70), i };
  });
}

function summitRock(parent) {
  crag(parent, 38, 24, 2, { top: 27, squash: 0.26, front: 0.72, snowline: 0.16 }); // davanti arriva fin sotto la camera
  for (const [x, z, r] of [[-14.5, -3, 1.2], [12.6, -4, 1.1], [-2.6, -4.6, 0.9], [19.4, 0.6, 1], [-9, -4, 0.9]]) mesh(parent, new THREE.DodecahedronGeometry(r, 0), ROCKY, { pos: [x, 0.1, z], rot: [x, z, r], scale: [1.2, 0.8, 1] });
  for (const [x, z, r] of [[-13, 3, 1.4], [13, 3, 1.3], [6.4, -4, 1.1]]) mesh(parent, G.sphere(r, 24, 14), SNOW, { pos: [x, -0.1, z], scale: [1.3, 0.25, 0.8] });
  mesh(parent, new THREE.DodecahedronGeometry(1, 0), ROCKY, { pos: [ROCK.x, 0.15, ROCK.z], scale: [1.35, 0.72, 1.15], rot: [0.6, 0.3, 0] }); // il sasso di chi dà consigli
  mesh(parent, G.cyl(1.05, 1.15, 0.18, 30), SNOW, { pos: [ROCK.x, ROCK.y - 0.08, ROCK.z] });
}

function crossSign(parent, { squadra, panorama }) {
  const g = at(parent, CROSS.x, 0, CROSS.z);
  for (const s of [-1, 1]) mesh(g, G.cyl(0.11, 0.13, 4.5, 12), WOOD, { pos: [s * 1.75, 2.1, -0.2] });
  mesh(g, G.rbox(4.4, 1.75, 0.14, 0.05), DARK, { pos: [0, 3.1, 0] });
  const map = canvasTexture(1100, 430, (c, w, h) => {
    c.fillStyle = '#ffffff';
    c.fillRect(0, 0, w, h);
    for (let i = 0; i * 36 < w; i++) for (let j = 0; j * 36 < h; j++) if ((i + j) % 2) { c.fillStyle = '#eef1f5'; c.fillRect(i * 36, j * 36, 36, 36); }
    c.strokeStyle = '#e4572e';
    c.lineWidth = 9;
    c.setLineDash([34, 20]);
    c.strokeRect(14, 14, w - 28, h - 28);
    c.textAlign = 'center';
    [['CIMA', 62, '#68727f', 92], ['[NOME DA DEFINIRE]', 118, '#e4572e', 222], [`${squadra} · quota ${panorama.find((p) => p.io).punti} punti`, 62, '#26303d', 340]].forEach(([s, size, color, y]) => { c.font = heading(size); c.fillStyle = color; c.fillText(s, w / 2, y, w - 90); });
  });
  plate(g, map, 4.15, 1.62, [0, 3.1, 0.08]);
  mesh(g, G.rbox(4.7, 0.2, 0.42, 0.09), SNOW, { pos: [0, 4.03, 0] });
}

function lectern(parent) {
  const g = at(parent, BOOK.x, 0, BOOK.z, -0.12);
  mesh(g, G.cyl(0.13, 0.2, 0.95, 12), WOOD, { pos: [0, 0.45, 0] });
  const top = at(g, 0, 1, 0);
  top.rotation.x = 0.5;
  mesh(top, G.rbox(1.25, 0.08, 0.85, 0.03), DARK);
  for (const s of [-1, 1]) {
    mesh(top, G.rbox(0.54, 0.07, 0.68, 0.03), soft(0xfffaf0), { pos: [s * 0.28, 0.08, 0], rot: [0, 0, s * 0.09] });
    for (let i = 0; i < 6; i++) mesh(top, new THREE.BoxGeometry(0.4 - noise(i + s) * 0.14, 0.008, 0.025), soft(0x6d7f9c), { pos: [s * 0.28, 0.125, -0.24 + i * 0.09], rot: [0, 0, s * 0.09], shadow: false });
  }
}

function telescope(parent) {
  const g = at(parent, SCOPE.x, 0, SCOPE.z, 0.3);
  mesh(g, G.cyl(0.09, 0.16, 1.35, 14), STEEL, { pos: [0, 0.65, 0] });
  const tube = at(g, 0, SCOPE.y, 0);
  tube.rotation.x = -0.1;
  mesh(tube, G.rbox(0.62, 0.42, 0.9, 0.16), vinyl({ color: 0x2b5cb8, roughness: 0.4 }));
  for (const s of [-1, 1]) {
    mesh(tube, G.cyl(0.15, 0.13, 0.3, 20), STEEL, { pos: [s * 0.15, 0.02, -0.55], rot: [Math.PI / 2, 0, 0] });
    mesh(tube, G.cyl(0.08, 0.1, 0.22, 18), DARK, { pos: [s * 0.13, 0.03, 0.52], rot: [Math.PI / 2, 0, 0] });
  }
  mesh(tube, G.rbox(0.16, 0.05, 0.03, 0.01), GOLD, { pos: [0, -0.13, 0.46] });
}

function alphorn(parent) {
  const g = at(parent, HORN.x, 0, HORN.z, 0.12);
  mesh(g, limb([[1.75, 1.35, 0.2], [0.6, 0.85, 0.12], [-0.9, 0.28, 0], [-1.7, 0.16, -0.05], [-2.1, 0.5, -0.05]], [0.045, 0.07, 0.11, 0.17, 0.32], { sides: 20, rings: 40 }), vinyl({ color: 0xc8894f, roughness: 0.45 }));
  mesh(g, G.torus(0.31, 0.04), RED, { pos: [-2.16, 0.56, -0.05], rot: [0.5, Math.PI / 2, 0] });
  for (const [x, y] of [[0.6, 0.85], [-0.4, 0.45]]) mesh(g, G.torus(0.1, 0.025), RED, { pos: [x, y, 0.1], rot: [0, Math.PI / 2, 0.4] });
  for (const s of [-1, 1]) mesh(g, limb([[1.1, 1.05, 0.15], [1.1 + s * 0.3, 0, 0.2]], [0.035, 0.035], { sides: 6, rings: 2 }), WOOD);
}

/** Costruisce la vetta in PEAK; ritorna { group, sky, spots, shots, horn, dip, update }. */
export function buildSummit(scene, data) {
  const group = at(scene, PEAK.x, PEAK.y, PEAK.z);
  const sky = skyDome(group, 0, 0, 0, [[0, '#3c4a98'], [0.28, '#7d78bd'], [0.4, '#d490b4'], [0.47, '#ffb593'], [0.505, '#ffe0b0'], [0.53, '#ffd9c6'], [1, '#f3c6c4']]);
  mesh(group, new THREE.PlaneGeometry(260, 260), new THREE.MeshBasicMaterial({ map: glow([[0, 'rgba(255,255,245,1)'], [0.05, 'rgba(255,250,222,1)'], [0.075, 'rgba(255,220,150,.7)'], [0.3, 'rgba(255,190,120,.25)'], [1, 'rgba(255,180,120,0)']]), transparent: true, fog: false, toneMapped: false, depthWrite: false }), { pos: [70, 18, -400], shadow: false }).renderOrder = -1;
  const still = new THREE.Group();
  crossSign(still, data);
  lectern(still);
  telescope(still);
  alphorn(still);
  for (const s of [-1, 1]) mesh(still, G.cyl(0.13, 0.15, 5, 12), STEEL, { pos: [DOCK.x + s * 1.9, 2.4, DOCK.z - 0.9] }); // l'arrivo della funivia
  mesh(still, G.rbox(4.6, 0.3, 0.4, 0.08), STEEL, { pos: [DOCK.x, 4.9, DOCK.z - 0.9] });
  mesh(still, G.rbox(4.8, 0.22, 0.6, 0.1), SNOW, { pos: [DOCK.x, 5.12, DOCK.z - 0.9] });
  for (const o of [0, 0.5]) mesh(still, limb([[DOCK.x - 1.9, 4.6, DOCK.z - 0.6 - o], [DOCK.x + 1, 4.55, DOCK.z - 0.6 - o], [DOCK.x + 44, -8, DOCK.z - 22]], [0.03, 0.03, 0.03], { sides: 5 }), STEEL, { shadow: false });
  mesh(still, G.cyl(0.24, 0.34, GLOBE.y - 0.3, 20), WOOD, { pos: [GLOBE.x, 0.4, GLOBE.z] });
  mesh(still, G.cyl(0.34, 0.26, 0.14, 24), GOLD, { pos: [GLOBE.x, GLOBE.y - 0.3, GLOBE.z] });
  mergeStatic(still, { deep: true });
  group.add(still);
  summitRock(group);
  const others = rivals(group, data.panorama);
  const cabin = makeCabin(group, DOCK.x, DOCK.y + 1.2, DOCK.z);

  // la sfera: dentro nevica
  const globe = at(group, GLOBE.x, GLOBE.y, GLOBE.z);
  mesh(globe, G.sphere(0.42), new THREE.MeshStandardMaterial({ color: 0xbfe4ff, roughness: 0.05, transparent: true, opacity: 0.32, depthWrite: false }), { shadow: false });
  const core = mesh(globe, G.sphere(0.2, 20, 14), flat(0xffe7a8), { shadow: false });
  const flakes = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(Array.from({ length: 60 }, (_, i) => { const a = i * 2.4; const r = 0.12 + noise(i) * 0.24; return [Math.cos(a) * r, (noise(i + 9) - 0.5) * 0.5, Math.sin(a) * r]; }).flat(), 3)), new THREE.PointsMaterial({ color: 0xffffff, size: 0.05, fog: false, toneMapped: false }));
  globe.add(flakes);

  // il mare di nuvole
  const puffy = vinyl({ color: 0xffffff, roughness: 1 });
  const shape = new THREE.IcosahedronGeometry(1, 3);
  const n = 760;
  const sea = new THREE.InstancedMesh(shape, puffy, n);
  sea.frustumCulled = false;
  const puffs = Array.from({ length: n }, (_, i) => {
    const far = (i / n) ** 1.4;
    const z = 6 - far * 190;
    return { x: (noise(i) - 0.5) * (70 + far * 330), z, r: (1.5 + noise(i + 5) ** 2 * 4.2) * (1 + far * 2.2), i };
  }).filter(({ x, z }) => z < -9 || Math.abs(x) > 24); // davanti c'è la camera
  const [light, rosy] = [new THREE.Color(0xffeee2), new THREE.Color(0xeaa9b4)];
  puffs.forEach(({ r, z, i }, k) => sea.setColorAt(k, light.clone().lerp(rosy, 0.15 + noise(i + 2) * 0.45 + smoothstep(-z, 30, 180) * 0.25)));
  group.add(sea);
  mesh(group, new THREE.PlaneGeometry(900, 700), new THREE.MeshBasicMaterial({ color: 0xd79ab4 }), { pos: [0, CLOUDS - 2, -250], rot: [-Math.PI / 2, 0, 0], shadow: false });
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const drift = (t) => {
    puffs.forEach(({ x, z, r, i }, k) => sea.setMatrixAt(k, m.compose(v(x + Math.sin(t * 0.05 + i) * 2.4, CLOUDS - r * 0.35 + Math.sin(t * 0.22 + i * 1.7) * 0.35, z), q, v(r * 1.25, r * 0.9, r))));
    sea.count = puffs.length;
    sea.instanceMatrix.needsUpdate = true;
  };
  drift(0);

  let blown = -99;
  let dipped = -99;
  const place = (x, y, z) => v(PEAK.x + x, PEAK.y + y, PEAK.z + z);
  return {
    group, sky,
    spots: [
      ['dritta', place(GLOBE.x, GLOBE.y - 0.1, GLOBE.z), 0.6, 0.75],
      ['libro', place(BOOK.x, BOOK.y, BOOK.z), 0.75, 0.7],
      ['cannocchiale', place(SCOPE.x, SCOPE.y - 0.1, SCOPE.z), 0.65, 0.85],
      ['corno', place(HORN.x - 0.2, 0.75, HORN.z), 2, 0.75],
      ['giu', place(DOCK.x, DOCK.y + 1.2, DOCK.z), 1.2, 1.1],
      ['classifica', place(CROSS.x, 3.1, CROSS.z), 2.2, 0.9],
    ],
    shots: {
      dritta: { pos: place(GLOBE.x, 2.6, 7), look: place(GLOBE.x - 1, 1.1, GLOBE.z), half: 3 },
      libro: { pos: place(BOOK.x, 2.8, 2.6), look: place(BOOK.x, BOOK.y, BOOK.z), half: 1.1 },
      cannocchiale: { pos: place(8.6, 3.4, 0.4), look: place(3, 1.2, -36), half: 24 },
      classifica: { pos: place(CROSS.x, 3.4, 3), look: place(CROSS.x, 3, CROSS.z), half: 2.6 },
    },
    horn(t) { blown = t; },
    dip(t) { dipped = t; },
    update(t, here) {
      if (!here) return;
      drift(t);
      cabin.rotation.z = Math.sin(t * 0.9) * 0.02;
      const shaken = Math.max(0, 1 - (t - dipped) / 3);
      flakes.rotation.y = t * 0.5 + shaken * 9;
      core.scale.setScalar(1 + Math.sin(t * 2.2) * 0.08 + shaken * 0.5);
      others.forEach((o) => {
        const since = t - blown - 1.6 - o.i * 0.75; // l'eco: prima le cime vicine
        const answering = since > 0 && since < 7;
        o.card.material.map = answering ? o.echo : o.name;
        const wide = answering ? 10.5 * Math.min(1, since * 4) : 6.1;
        o.card.scale.set(wide, wide / (answering ? o.ratio : 720 / 250), 1);
        o.card.position.y = 3.1 + (answering ? 0.8 : 0);
        o.card.renderOrder = answering ? 5 : 1;
        const p = o.cloth.geometry.attributes.position;
        for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(t * 4 - p.getX(i) * 4 + o.i) * 0.12 * p.getX(i));
        p.needsUpdate = true;
      });
    },
  };
}
