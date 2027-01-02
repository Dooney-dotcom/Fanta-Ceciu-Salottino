import * as THREE from 'three';
import { std, flat, vinyl, mesh, G, canvasTexture, mergeStatic } from './toon.js';
import { label, plate } from './garden.js';
import { ballTexture, heading } from './studio.js';
import { GOAL } from './flick.js';
import { lineup, makeMini, MINI_H } from './pedina.js';
import { limb } from './sculpt.js';
import { glow } from './summit.js';
import { at, noise } from './village.js';

// Dentro lo stadio, di notte: il campo è un panno verde da calcio a colpo di dito, con le miniature degli undici di ogni sfida;
// attorno la gradinata piena, e di fronte la curva coi cartoncini che si girano.
export const Z = -75; // il centro del campo
export const CURVA = { y: 3, z: -93.6 }; // il ballatoio davanti alla curva
const BENCH = { z: -91 };
export const FIELD = { x: 22, z: 14 };
const SIZE = 1.5; // le miniature
const CORE = [15, 8]; // l'ovale: un rettangolo con gli angoli tondi attorno
const R = 10;
const ROWS = 22;
const ROW = { depth: 0.95, rise: 0.62, y: 2.2 };
const PHONE = Math.min(innerWidth, innerHeight) < 700;
const { clamp, lerp, smootherstep } = THREE.MathUtils;
/** Quando comincia un movimento. Con "riduci movimento" il tempo è fermo: è già finito. */
const STILL = matchMedia('(prefers-reduced-motion: reduce)').matches;
const begin = (t) => (STILL ? t - 99 : t);
const WHITE = std(0xf4f5f7, 0.6);
const STEEL = std(0x77808c, 0.45, 0.5);
const DARK = std(0x20242e, 0.8);
const CONCRETE = std(0x5d6479, 0.95);

const SIDES = [2 * CORE[0], (Math.PI / 2) * R, 2 * CORE[1], (Math.PI / 2) * R, 2 * CORE[0], (Math.PI / 2) * R, 2 * CORE[1], (Math.PI / 2) * R];
const AROUND = SIDES.reduce((a, b) => a + b);
/** Il punto u (0-1, da sud verso est) dell'ovale, a off metri dal bordo: [x, z, angolo verso fuori]. u = 0.5 è il centro della curva nord. */
function ring(u, off) {
  let s = ((((u + 1) % 1) * AROUND) + CORE[0]) % AROUND;
  let k = 0;
  while (s > SIDES[k]) s -= SIDES[k++];
  const [cx, cz] = CORE;
  const r = R + off;
  if (k % 2 === 0) { const q = s - SIDES[k] / 2; return [[q, cz + r, 0], [cx + r, -q, Math.PI / 2], [-q, -cz - r, Math.PI], [-cx - r, q, -Math.PI / 2]][k / 2]; }
  const a = ((k - 1) / 2) * (Math.PI / 2) + s / R; // gli angoli
  const [x, z] = [[cx, cz], [cx, -cz], [-cx, -cz], [-cx, cz]][(k - 1) / 2];
  return [x + Math.sin(a) * r, z + Math.cos(a) * r, a];
}

/** La gradinata: gradoni tutto attorno, con il varco del tunnel a sud. */
function terraces(parent) {
  const N = 168;
  const pos = [];
  const quad = (a, b, c, d) => pos.push(...a, ...b, ...c, ...a, ...c, ...d);
  const p = (u, off, y) => { const [x, z] = ring(u, off); return [x, y, z]; };
  for (let i = 0; i < N; i++) {
    const [u, w] = [i / N, (i + 1) / N];
    const gap = Math.abs(ring((u + w) / 2, 0)[0]) < 4.8 && ring((u + w) / 2, 0)[1] > 0;
    for (let r = gap ? 6 : 0; r < ROWS; r++) {
      const [o, y] = [r * ROW.depth, ROW.y + r * ROW.rise];
      quad(p(u, o, r ? y - ROW.rise : 0), p(w, o, r ? y - ROW.rise : 0), p(w, o, y), p(u, o, y));
      quad(p(u, o, y), p(w, o, y), p(w, o + ROW.depth, y), p(u, o + ROW.depth, y));
    }
    const [o, y] = [ROWS * ROW.depth, ROW.y + (ROWS - 1) * ROW.rise]; // il muro di fuori, col parapetto
    quad(p(u, o, y), p(w, o, y), p(w, o, y + 1.1), p(u, o, y + 1.1));
    const foot = ring((u + w) / 2, 0)[1] > 0 && ring((u + w) / 2, 0)[0] > -15.9 ? 7 : 0; // sotto ci sono il tunnel e la sala stampa
    quad(p(w, o + 0.4, foot), p(u, o + 0.4, foot), p(u, o + 0.4, y + 1.1), p(w, o + 0.4, y + 1.1));
  }
  const g = new THREE.BufferGeometry();
  // i triangoli girano dalla parte di chi sta in campo: si guardano da due lati solo sul parapetto
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  const m = mesh(parent, g, new THREE.MeshStandardMaterial({ color: 0x59617a, roughness: 0.95, side: THREE.DoubleSide, flatShading: true }), { shadow: false, receive: !PHONE });
  m.userData.keep = true;
}

const isCurva = (u, r) => Math.abs(u - 0.5) < 0.2 && r > 3 && r < 21;

/** Il pubblico: metà stadio coi colori di casa, metà con quelli degli ospiti. Ritorna paint(casa, ospiti). */
function crowd(parent) {
  const seats = [];
  for (let r = 1; r < ROWS; r++) {
    const n = Math.round((AROUND + r * 6) / (PHONE ? 1.5 : 0.92));
    for (let i = 0; i < n; i++) {
      const u = (i + noise(r * 91 + i) * 0.5) / n;
      if (isCurva(u, r) || noise(i * 7 + r * 131) < 0.2) continue;
      const [x, z, a] = ring(u, (r + 0.5) * ROW.depth);
      if (Math.abs(x) < 5.4 && z > 0 && r < 7) continue;
      if (z > 0 && Math.abs(x) < 17 && r > 6) continue; // dove passa la camera
      seats.push([x, ROW.y + r * ROW.rise, z, a]);
    }
  }
  const body = new THREE.InstancedMesh(G.sphere(0.3, 7, 5).scale(1, 1.25, 0.8), new THREE.MeshStandardMaterial({ roughness: 0.9 }), seats.length);
  const head = new THREE.InstancedMesh(G.sphere(0.19, 7, 5), new THREE.MeshStandardMaterial({ roughness: 0.8 }), seats.length);
  const o = new THREE.Object3D();
  const c = new THREE.Color();
  const skins = [0xf1c6a2, 0xdba67c, 0xf9dcc8, 0x9a6844, 0x56382a];
  seats.forEach(([x, y, z, a], i) => {
    o.position.set(x, y + 0.32, z);
    o.rotation.y = a + Math.PI;
    o.updateMatrix();
    body.setMatrixAt(i, o.matrix);
    o.position.y += 0.5;
    o.updateMatrix();
    head.setMatrixAt(i, o.matrix);
    head.setColorAt(i, c.set(skins[Math.floor(noise(i) * 5)]));
  });
  parent.add(body, head);
  const jump = { value: 0 }; // saltellano un po', tutti insieme a onde
  for (const m of [body, head]) m.material.onBeforeCompile = (s) => {
    s.uniforms.jump = jump;
    s.vertexShader = `uniform float jump;\n${s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      transformed.y += max(0.0, sin(jump * 4.0 + instanceMatrix[3].x * 0.5 + instanceMatrix[3].y * 2.3)) * 0.12;`)}`;
  };
  return { jump, paint(home, away) {
    seats.forEach(([x], i) => {
      const k = noise(i * 3 + 5);
      body.setColorAt(i, c.set(k < 0.16 ? 0xe9e6df : k < 0.3 ? 0x2b3144 : (x < 0 ? home : away)[k < 0.72 ? 0 : 1]));
    });
    body.instanceColor.needsUpdate = true;
  } };
}

/** I cartoncini della curva: ogni spettatore ne tiene uno e, quando cambia la scritta, si girano a onda. */
function cards(parent) {
  const [cols, rows] = PHONE ? [112, 34] : [150, 34]; // due cartoncini per gradone: uno in mano, uno sopra la testa
  const all = new THREE.InstancedMesh(new THREE.BoxGeometry(0.34, 0.3, 0.03), new THREE.MeshStandardMaterial({ roughness: 0.7, emissive: 0xffffff, emissiveIntensity: 0.04 }), cols * rows);
  const o = new THREE.Object3D();
  const c = new THREE.Color();
  const spots = Array.from({ length: cols * rows }, (_, i) => {
    const [col, r] = [i % cols, Math.floor(i / cols)];
    const u = 0.5 + 0.17 * (1 - (2 * (col + 0.5)) / cols); // da sinistra a destra, visti dal campo
    const step = Math.floor(r / 2);
    const [x, z, a] = ring(u, (step + 4.3) * ROW.depth);
    return [x, ROW.y + (step + 4) * ROW.rise + 0.5 + (r % 2) * 0.31, z, a + Math.PI, col, rows - 1 - r];
  });
  const place = (i, turn, lift) => {
    const [x, y, z, a] = spots[i];
    o.position.set(x, y + lift, z);
    o.rotation.set(0, a, 0);
    o.scale.set(Math.max(0.06, Math.abs(Math.cos(turn))) * (PHONE ? 1.3 : 1), 1, 1);
    o.updateMatrix();
    all.setMatrixAt(i, o.matrix);
  };
  spots.forEach((_, i) => { place(i, 0, 0); all.setColorAt(i, c.set(0x333a50)); });
  parent.add(all);
  let next = null;
  let since = null;
  const done = new Uint8Array(spots.length);
  const canvas = Object.assign(document.createElement('canvas'), { width: cols, height: rows });
  const pen = canvas.getContext('2d', { willReadFrequently: true });
  return {
    show(text, [back, front]) {
      const ink = new THREE.Color(back).getHSL({}).l > 0.5 === new THREE.Color(front).getHSL({}).l > 0.5 ? (new THREE.Color(back).getHSL({}).l > 0.5 ? '#16181f' : '#ffffff') : front;
      pen.fillStyle = '#000';
      pen.fillRect(0, 0, cols, rows);
      pen.fillStyle = '#fff';
      pen.textAlign = 'center';
      pen.textBaseline = 'middle';
      pen.font = heading(28).replace('800', '560'); // più sottile, o a così pochi punti le lettere si impastano
      pen.letterSpacing = '1px';
      pen.fillText(text, cols / 2, rows / 2 + 1, cols * (PHONE ? 0.42 : 0.52));
      const px = pen.getImageData(0, 0, cols, rows).data;
      const [b, f] = [new THREE.Color(back), new THREE.Color(ink)];
      next = spots.map(([, , , , x, y]) => (y < 2 || y > rows - 3 ? f : px[(y * cols + x) * 4] > 105 ? f : b));
      done.fill(0);
      since = null;
    },
    update(t) {
      if (!next) return;
      since ??= begin(t);
      let busy = false;
      spots.forEach(([, , , , x, y], i) => {
        const k = clamp((t - since - x * 0.012 - y * 0.01) / 0.5, 0, 1);
        if (done[i]) return;
        if (k < 1) busy = true;
        if (k >= 0.5 && done[i] !== 1) all.setColorAt(i, next[i]);
        if (k === 1) done[i] = 1;
        place(i, k * Math.PI, Math.sin(k * Math.PI) * 0.35);
      });
      all.instanceMatrix.needsUpdate = true;
      all.instanceColor.needsUpdate = true;
      if (!busy) next = null;
    },
  };
}

/** Lo striscione sotto i cartoncini: un lenzuolo scritto a mano, che si srotola da sinistra. show(testo), o niente per toglierlo. */
function streamer(parent) {
  const [wide, high] = [PHONE ? 16 : 21, 1.5];
  const g = at(parent, 0, ROW.y + 4 * ROW.rise + 1.65, CURVA.z - Z - 2.1);
  const geo = new THREE.PlaneGeometry(wide, high, 42, 1);
  const rest = geo.attributes.position.array.slice();
  const m = mesh(g, geo, new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.95, emissive: 0xffffff, emissiveIntensity: 0.08 }), { shadow: false });
  const poles = [0, 1].map(() => mesh(g, G.cyl(0.06, 0.06, high + 1.3, 8), STEEL, { pos: [-wide / 2, -0.5, 0.06], shadow: false }));
  let since = null;
  g.visible = false;
  return {
    show(words) {
      g.visible = Boolean(words);
      since = null;
      if (!words) return;
      const text = words.replaceAll(' ', '  '); // stretto com'è, il carattere attacca le parole
      m.material.map?.dispose();
      m.material.map = canvasTexture(2048, 150, (c, w, h) => {
        c.fillStyle = '#f3f0e6';
        c.fillRect(0, 0, w, h);
        c.fillStyle = '#17181d';
        c.textBaseline = 'middle';
        c.font = heading(112);
        const size = Math.min(1, (w - 120) / c.measureText(text).width);
        c.translate((w - c.measureText(text).width * size) / 2, h / 2 + 6);
        c.scale(size, 1);
        [...text].forEach((letter, i) => { // una lettera alla volta, mai dritte
          c.save();
          c.translate(c.measureText(text.slice(0, i)).width, (noise(i + text.length) - 0.5) * 12);
          c.rotate((noise(i * 3 + text.length) - 0.5) * 0.07);
          c.fillText(letter, 0, 0);
          c.restore();
        });
      });
      m.material.needsUpdate = true;
    },
    update(t) {
      if (!g.visible) return;
      since ??= begin(t);
      const edge = wide * (smootherstep(t - since, 0.6, 2.4) - 0.5);
      const p = geo.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const x = rest[i * 3];
        p.setXYZ(i, Math.min(x, edge), rest[i * 3 + 1] - Math.cos((x / wide) * Math.PI) * 0.12, Math.sin(x * 1.1 - t * 2.2) * 0.07);
      }
      p.needsUpdate = true;
      poles[1].position.x = edge;
    },
  };
}

const cloth = () => canvasTexture(1408, 896, (g, w, h) => { // il panno, con le righe stampate
  for (let i = 0; i < 11; i++) {
    g.fillStyle = i % 2 ? '#2f9a55' : '#2a8d4d';
    g.fillRect((i * w) / 11, 0, w / 11 + 1, h);
  }
  for (let i = 0; i < 9000; i++) { g.fillStyle = `rgba(${i % 2 ? '255,255,255' : '0,40,20'},.05)`; g.fillRect(noise(i) * w, noise(i + 0.5) * h, 3, 1); } // la trama del feltro
  const m = w / (FIELD.x * 2);
  g.strokeStyle = 'rgba(255,255,255,.92)';
  g.fillStyle = '#fff';
  g.lineWidth = 5;
  const line = 10;
  g.strokeRect(line, line, w - 2 * line, h - 2 * line);
  g.beginPath(); g.moveTo(w / 2, line); g.lineTo(w / 2, h - line); g.stroke();
  g.beginPath(); g.arc(w / 2, h / 2, 4 * m, 0, 7); g.stroke();
  g.beginPath(); g.arc(w / 2, h / 2, 7, 0, 7); g.fill();
  for (const s of [0, 1]) {
    const x = (d) => (s ? w - line - d * m : line + d * m);
    for (const [d, half] of [[7, 8], [2.6, 4.4]]) { g.beginPath(); g.moveTo(x(0), h / 2 - half * m); g.lineTo(x(d), h / 2 - half * m); g.lineTo(x(d), h / 2 + half * m); g.lineTo(x(0), h / 2 + half * m); g.stroke(); }
    g.beginPath(); g.arc(x(5), h / 2, 7, 0, 7); g.fill();
    g.beginPath(); g.arc(x(5), h / 2, 3.4 * m, s ? Math.PI - 0.94 : -0.94, s ? Math.PI + 0.94 : 0.94); g.stroke();
  }
});

function goal(parent, side) {
  const g = at(parent, side * (FIELD.x - 0.3), 0, 0);
  const net = canvasTexture(256, 256, (c, w) => { c.strokeStyle = 'rgba(255,255,255,.85)'; c.lineWidth = 3; for (let i = 0; i <= w; i += 32) { c.beginPath(); c.moveTo(i, 0); c.lineTo(i, w); c.moveTo(0, i); c.lineTo(w, i); c.stroke(); } }, { repeat: [3, 1.4] });
  const mat = new THREE.MeshBasicMaterial({ map: net, transparent: true, side: THREE.DoubleSide, depthWrite: false });
  const post = vinyl({ color: 0xffffff, roughness: 0.3 });
  for (const s of [-1, 1]) {
    mesh(g, G.cyl(0.13, 0.13, 3.4, 16), post, { pos: [0, 1.7, s * GOAL.half] });
    mesh(g, new THREE.PlaneGeometry(1.8, 3.4), mat, { pos: [side * 0.9, 1.7, s * GOAL.half], shadow: false });
  }
  mesh(g, G.capsule(0.13, GOAL.half * 2), post, { pos: [0, 3.4, 0], rot: [Math.PI / 2, 0, 0] });
  mesh(g, new THREE.PlaneGeometry(GOAL.half * 2, 3.4), mat, { pos: [side * 1.8, 1.7, 0], rot: [0, Math.PI / 2, 0], shadow: false });
  mesh(g, new THREE.PlaneGeometry(1.8, GOAL.half * 2), mat, { pos: [side * 0.9, 3.4, 0], rot: [Math.PI / 2, 0, 0], shadow: false });
}

/** I tabelloni a led: la scritta scorre. */
function boards(parent, text) {
  const tex = canvasTexture(2048, 72, (g, w, h) => {
    g.fillStyle = '#0b1230';
    g.fillRect(0, 0, w, h);
    g.font = heading(50);
    g.textBaseline = 'middle';
    g.fillStyle = '#ffd45c';
    const piece = `${text}  ·  `;
    const wide = g.measureText(piece).width;
    const n = Math.max(1, Math.round(w / wide));
    g.scale(w / (wide * n), 1);
    for (let i = 0; i < n; i++) g.fillText(piece, i * wide, h / 2 + 3);
  }, { repeat: [1, 1] });
  const N = 120;
  const [pos, uv] = [[], []];
  for (let i = 0; i < N; i++) {
    const [u, w] = [i / N, (i + 1) / N];
    const [[x, z], [q, k]] = [ring(u, -0.5), ring(w, -0.5)];
    if (Math.abs(x) < 4.8 && z > 0) continue;
    pos.push(x, 0.15, z, x, 1.25, z, q, 1.25, k, x, 0.15, z, q, 1.25, k, q, 0.15, k);
    const [a, b] = [-u * 5, -w * 5];
    uv.push(a, 0, a, 1, b, 1, a, 0, b, 1, b, 0);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  mesh(parent, g, new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide, toneMapped: false }), { shadow: false });
  return tex;
}

function floodlights(parent) {
  const halo = new THREE.SpriteMaterial({ map: glow([[0, 'rgba(255,252,235,1)'], [0.16, 'rgba(235,242,255,.55)'], [0.5, 'rgba(170,200,255,.12)'], [1, 'rgba(150,180,255,0)']]), blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
  const still = at(parent, 0, 0, 0);
  for (const [x, z] of [[-38, -32], [38, -32], [-40, 30], [40, 30]]) {
    const g = at(still, x, 0, z);
    mesh(g, G.cyl(0.5, 0.9, 30, 10), STEEL, { pos: [0, 15, 0], shadow: false });
    const face = at(g, 0, 31, 0, Math.atan2(-x, -z));
    mesh(face, G.rbox(8, 4.6, 0.6, 0.2), DARK, { shadow: false });
    for (let i = 0; i < 24; i++) mesh(face, G.cyl(0.46, 0.46, 0.2, 14), flat(0xfffbe8), { pos: [((i % 6) - 2.5) * 1.25, (Math.floor(i / 6) - 1.5) * 1.05, 0.36], rot: [Math.PI / 2, 0, 0], shadow: false });
    const s = new THREE.Sprite(halo);
    s.position.set(x, 31, z);
    s.scale.setScalar(34);
    parent.add(s);
  }
  mergeStatic(still, { deep: true });
}

/** Le panchine davanti alla curva e il ballatoio coi tamburi. */
function sidelines(parent) {
  const g = at(parent, 0, 0, 0);
  for (const s of [-1, 1]) {
    const b = at(g, s * 8.4, 0, BENCH.z - Z - 0.2);
    mesh(b, G.rbox(6.2, 0.2, 1.3, 0.05), CONCRETE, { pos: [0, 0.1, 0] });
    for (let i = 0; i < 5; i++) { mesh(b, G.rbox(0.95, 0.16, 0.8, 0.07), std(0x2f6cc4, 0.5), { pos: [(i - 2) * 1.14, 0.72, 0] }); mesh(b, G.rbox(0.95, 1, 0.16, 0.07), std(0x2f6cc4, 0.5), { pos: [(i - 2) * 1.14, 1.2, -0.38] }); }
    mesh(b, new THREE.CylinderGeometry(1.5, 1.5, 6.3, 24, 1, true, Math.PI * 0.5, Math.PI * 0.62), new THREE.MeshStandardMaterial({ color: 0xbfe3f5, transparent: true, opacity: 0.35, side: THREE.DoubleSide, roughness: 0.1 }), { pos: [0, 1.25, 0.35], rot: [0, 0, Math.PI / 2], shadow: false });
  }
  const y = CURVA.y;
  const z = CURVA.z - Z;
  mesh(g, G.rbox(26, 0.3, 3.6, 0.06), CONCRETE, { pos: [0, y - 0.15, z - 0.4] });
  mesh(g, G.rbox(26, y - 0.2, 0.3, 0.02), std(0x39415a, 0.9), { pos: [0, (y - 0.2) / 2, z + 1.2] });
  for (let i = 0; i <= 13; i++) mesh(g, G.cyl(0.035, 0.035, 0.7, 8), STEEL, { pos: [-13 + i * 2, y + 0.35, z + 1.3] });
  mesh(g, G.capsule(0.05, 26), STEEL, { pos: [0, y + 0.7, z + 1.3], rot: [0, 0, Math.PI / 2] });
  // i tamburi
  for (const [x, r, c] of [[-9.6, 0.85, 0xc3202f], [-7.9, 0.6, 0xf4f5f7]]) {
    mesh(g, G.cyl(r, r, r * 1.15, 32), vinyl({ color: c, roughness: 0.4 }), { pos: [x, y + r + 0.1, z], rot: [Math.PI / 2 - 0.35, 0, 0] });
    mesh(g, G.cyl(r * 0.96, r * 0.96, 0.05, 32), std(0xfbf3de, 0.8), { pos: [x, y + r + 0.1 + Math.sin(0.35) * r * 0.6, z + Math.cos(0.35) * r * 0.6], rot: [Math.PI / 2 - 0.35, 0, 0] });
    for (const q of [1, -1]) mesh(g, G.torus(r, 0.05), STEEL, { pos: [x, y + r + 0.1 + Math.sin(0.35) * r * 0.55 * q, z + Math.cos(0.35) * r * 0.55 * q], rot: [-0.35, 0, 0] });
  }
  // la cassa dei fumogeni
  mesh(g, G.rbox(1.7, 0.9, 1, 0.06), std(0x8f6238, 0.9), { pos: [9.4, y + 0.45, z] });
  ['#ff5a4a', '#ffd45c', '#5fd0ff', '#6fd88a'].forEach((c, i) => mesh(g, G.capsule(0.12, 0.5), flat(new THREE.Color(c).getHex()), { pos: [8.85 + i * 0.37, y + 1.1, z + (i % 2) * 0.2 - 0.1], rot: [0.15, 0, (i - 1.5) * 0.12], shadow: false }));
  plate(g, label(360, 110, 'FUMOGENI', { bg: '#8f6238', fg: '#fff3d8', size: 70 }), 1.4, 0.43, [9.4, y + 0.42, z + 0.52]);
  mergeStatic(g, { deep: true });
}

/** Bandieroni che sventolano: due per squadra, ai lati della curva. Ritorna paint e update. */
function banners(parent) {
  const flags = [-15.5, -12.2, 12.2, 15.5].map((x, i) => {
    const g = at(parent, x, CURVA.y + 0.4, CURVA.z - Z - 0.6);
    mesh(g, G.cyl(0.05, 0.06, 6, 8), STEEL, { pos: [0, 3, 0], shadow: false });
    const geo = new THREE.PlaneGeometry(3.6, 2.3, 18, 6).translate(1.8, 0, 0);
    const m = mesh(g, geo, new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.85 }), { pos: [0, 4.8, 0], shadow: false });
    return { g, m, rest: geo.attributes.position.array.slice(), i };
  });
  return {
    paint(home, away) { flags.forEach(({ m, i }) => { const [a, b] = i < 2 ? home : away; m.material.map?.dispose(); m.material.map = canvasTexture(180, 116, (c, w, h) => { c.fillStyle = a; c.fillRect(0, 0, w, h); c.fillStyle = b; if (i % 2) c.fillRect(0, h / 3, w, h / 3); else { c.beginPath(); c.arc(w / 2, h / 2, 32, 0, 7); c.fill(); } }); m.material.needsUpdate = true; }); },
    update(t) {
      for (const { g, m, rest, i } of flags) {
        g.rotation.z = Math.sin(t * 1.7 + i * 1.3) * 0.28;
        const p = m.geometry.attributes.position;
        for (let k = 0; k < p.count; k++) p.setZ(k, Math.sin(rest[k * 3] * 1.9 - t * 6 + i) * 0.12 * rest[k * 3]);
        p.needsUpdate = true;
      }
    },
  };
}

/** Fumo colorato dalla curva. */
function flares(parent) {
  const map = glow([[0, 'rgba(255,255,255,.55)'], [0.5, 'rgba(255,255,255,.2)'], [1, 'rgba(255,255,255,0)']]);
  const puffs = Array.from({ length: 34 }, (_, i) => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false, opacity: 0 }));
    s.visible = false;
    parent.add(s);
    return { s, i };
  });
  let from = -1e9;
  let wanted = false;
  return {
    light(home, away) { puffs.forEach(({ s, i }) => s.material.color.set((i % 2 ? away : home)[i % 4 < 2 ? 0 : 1])); wanted = true; },
    update(t) {
      if (wanted) { from = t; wanted = false; }
      for (const { s, i } of puffs) {
        const k = (t - from - i * 0.13) / 5;
        s.visible = k > 0 && k < 1;
        if (!s.visible) continue;
        s.position.set((i % 2 ? 1 : -1) * (9.5 + noise(i) * 3) + Math.sin(k * 5 + i) * 0.8, CURVA.y + 1 + k * 9, CURVA.z - Z + noise(i + 2) * 1.5 - k * 3);
        s.scale.setScalar(1.5 + k * 8);
        s.material.opacity = Math.sin(Math.min(1, k * 4) * Math.PI / 2) * (1 - k) * 0.75;
      }
    },
  };
}

/** Il nome sopra una pedina, col bollino: verde gioca, giallo in dubbio, rosso difficile. */
const tagOf = ({ nome, prob }, color) => {
  const map = canvasTexture(384, 112, (g, w, h) => {
    g.font = heading(54);
    const wide = Math.min(w - 8, g.measureText(nome).width + 92);
    g.fillStyle = 'rgba(12,18,40,.88)';
    g.beginPath(); g.roundRect((w - wide) / 2, 12, wide, 84, 26); g.fill();
    g.fillStyle = color;
    g.fillRect((w - wide) / 2 + 24, 88, wide - 48, 8);
    g.fillStyle = prob >= 75 ? '#4fd67c' : prob >= 50 ? '#ffc933' : '#ff6a55';
    g.beginPath(); g.arc((w - wide) / 2 + 36, 52, 14, 0, 7); g.fill();
    g.fillStyle = '#fff';
    g.textBaseline = 'middle';
    g.fillText(nome, (w - wide) / 2 + 62, 55, wide - 78);
  });
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false, toneMapped: false }));
  s.scale.set(4.1, 1.2, 1);
  s.position.y = MINI_H * SIZE + 0.75;
  return s;
};

const scoreboard = ({ casa, trasferta }, giornata) => canvasTexture(1400, 430, (g, w, h) => {
  g.fillStyle = '#070b1c';
  g.fillRect(0, 0, w, h);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillStyle = '#ffc933';
  g.font = heading(58);
  g.fillText(`GIORNATA ${giornata}`, w / 2, 62);
  [casa, trasferta].forEach(({ squadra, modulo, colori }, i) => {
    const x = w * (i ? 0.75 : 0.25);
    g.fillStyle = colori[0];
    g.beginPath(); g.roundRect(x - 310, 122, 620, 150, 22); g.fill();
    g.strokeStyle = colori[1];
    g.lineWidth = 9;
    g.stroke();
    g.fillStyle = new THREE.Color(colori[0]).getHSL({}).l > 0.5 ? '#111522' : '#fff';
    g.font = heading(76);
    g.fillText(squadra, x, 200, 560);
    g.fillStyle = '#dfe7ff';
    g.font = heading(70);
    g.fillText(modulo, x, 345);
  });
  g.fillStyle = '#fff';
  g.font = heading(64);
  g.fillText('VS', w / 2, 200);
});

/** Costruisce lo stadio. partite, giornata, maglie, insegna: vedi README, voce "stadio". show(i) porta in scena una sfida. */
export function buildArena(scene, { partite, giornata, maglie, insegna }) {
  const g = at(scene, 0, 0, Z);
  const field = mesh(g, new THREE.PlaneGeometry(FIELD.x * 2 + 2, FIELD.z * 2 + 2), new THREE.MeshStandardMaterial({ map: cloth(), roughness: 1 }), { pos: [0, 0.03, 0], rot: [-Math.PI / 2, 0, 0] });
  field.castShadow = false;
  const track = new THREE.Shape(Array.from({ length: 90 }, (_, i) => { const [x, z] = ring(i / 90, 0.2); return new THREE.Vector2(x, -z); }));
  mesh(g, new THREE.ShapeGeometry(track), std(0x8d4638, 0.95), { rot: [-Math.PI / 2, 0, 0] }).castShadow = false; // la pista rossa
  terraces(g);
  const people = crowd(g);
  const mosaic = cards(g);
  const sheet = streamer(g);
  const led = boards(g, insegna);
  floodlights(g);
  sidelines(g);
  const flags = banners(g);
  const smoke = flares(g);
  for (const s of [-1, 1]) goal(g, s);

  const screen = at(g, 0, 20.6, -37);
  mesh(screen, G.rbox(18.6, 6.3, 0.7, 0.15), DARK, { shadow: false });
  for (const s of [-1, 1]) mesh(screen, G.cyl(0.25, 0.3, 9, 10), STEEL, { pos: [s * 6, -6, -0.2], shadow: false });
  const face = plate(screen, null, 17.9, 5.5, [0, 0, 0.37]);

  const ball = mesh(g, G.sphere(0.42 * 1.1, 28, 18), new THREE.MeshStandardMaterial({ map: ballTexture(), roughness: 0.4 }), { pos: [0, 0.48, 0] });

  const dots = Array.from({ length: 16 }, () => { // la traiettoria del tiro
    const m = mesh(g, new THREE.CircleGeometry(0.17, 20), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthWrite: false, toneMapped: false }), { rot: [-Math.PI / 2, 0, 0], shadow: false });
    m.visible = false;
    return m;
  });

  const sets = new Map(); // indice della sfida → le sue pedine, costruite la prima volta che servono
  const minis = (n) => {
    if (sets.has(n)) return sets.get(n);
    const set = [partite[n].casa, partite[n].trasferta].flatMap((team, side) => lineup(team.modulo).map(([x, z], i) => {
      const player = team.undici[i];
      const o = at(g, 0, 0, 0);
      const m = makeMini({ faccia: player.faccia, maglia: maglie[player.club] ?? [team.colori[0]], base: team.colori, portiere: i === 0 });
      m.scale.setScalar(SIZE);
      const name = tagOf(player, team.colori[0]);
      o.add(m, name);
      o.visible = false;
      const home = side === 0;
      const d = (1 - x) * FIELD.x;
      return { o, m, name, player, team, side, i, x: home ? -d : d, z: z * FIELD.z * 0.84, turn: home ? 0.55 : -0.55, delay: i * 0.05 + side * 0.1 };
    }));
    sets.set(n, set);
    return set;
  };

  let now = 0;
  let set = [];
  let leaving = [];
  let started = 0;
  let shown = null; // le pedine usate nel tiro, se si sta giocando
  function show(n) {
    leaving.forEach(({ o }) => { o.visible = false; });
    leaving = set;
    set = minis(n);
    leaving = leaving.filter((p) => !set.includes(p));
    started = null;
    const { casa, trasferta, cartoncini } = partite[n];
    people.paint(casa.colori, trasferta.colori);
    flags.paint(casa.colori, trasferta.colori);
    face.material.map?.dispose();
    face.material.map = scoreboard(partite[n], giornata);
    face.material.needsUpdate = true;
    match = n;
    card = -1;
    turnCards();
    return cartoncini;
  }
  let match = 0;
  let card = -1;
  /** La prossima coreografia: la scritta coi cartoncini e, sotto, lo striscione. */
  function turnCards() {
    const { cartoncini, ...teams } = partite[match];
    card = (card + 1) % cartoncini.length;
    const [text, whose, words] = cartoncini[card];
    mosaic.show(text, teams[whose].colori);
    sheet.show(words);
  }

  /** Scivolano sul panno col colpo di dito: partono veloci, frenano, oscillano. */
  function slide(t) {
    started ??= begin(t);
    for (const p of leaving) {
      const k = clamp((t - started - p.delay * 0.5) / 0.55, 0, 1);
      p.o.position.set(lerp(p.x, p.side ? 34 : -34, k * k), 0, p.z);
      p.m.rotation.z = k * (p.side ? 0.3 : -0.3);
      p.o.visible = k < 1;
    }
    for (const p of set) {
      const s = t - started - 0.45 - p.delay;
      const k = clamp(s / 1.1, 0, 1);
      const ease = 1 - (1 - k) ** 3;
      p.o.position.set(lerp(p.side ? 34 : -34, p.x, ease), 0, p.z);
      const rock = s > 0 ? Math.exp(-Math.max(0, s - 0.5) * 2.6) * Math.sin(s * 11) * 0.22 * Math.min(1, s * 3) : 0;
      p.m.rotation.set(0, p.turn, rock);
      p.o.visible = s > 0;
      p.name.material.opacity = smootherstep(s, 1.1, 1.5);
    }
  }

  return {
    show, turnCards, minis, ball, group: g, flare: () => smoke.light(partite[match].casa.colori, partite[match].trasferta.colori),
    get set() { return set; },
    /** Il tiro: in campo restano solo quelli che servono. stage(null) rimette tutti al loro posto. */
    stage(list) { shown = list; if (!list) ball.position.set(0, 0.48, 0); },
    /** Puntini a distanza uguale lungo path ([[x, z]]), dal bianco al rosso con la forza. */
    trail(path, power = 0) {
      let [n, run] = [0, 0];
      path.forEach(([x, z], i) => {
        if (i) run += Math.hypot(x - path[i - 1][0], z - path[i - 1][1]);
        if (run < (n + 1) * 0.85 || n === dots.length) return;
        dots[n].position.set(x, 0.07, z);
        dots[n].material.color.setHSL(0.13 * (1 - power), 1, 0.9 - power * 0.28);
        dots[n++].visible = true;
      });
      dots.forEach((m, i) => { m.visible = i < n; });
    },
    update(t, here) {
      const dt = t - now;
      now = t;
      people.jump.value = t;
      led.offset.x = (t * 0.03) % 1;
      mosaic.update(t);
      sheet.update(t);
      flags.update(t);
      smoke.update(t);
      if (shown) {
        for (const p of set) { p.o.visible = shown.includes(p); p.name.material.opacity = 0; }
        for (const p of leaving) p.o.visible = false;
      } else {
        slide(t);
        for (const p of set) { if (here === 4) p.o.visible = false; p.name.visible = here === 3; }
        ball.visible = here !== 4;
        ball.rotation.y += dt * 0.3;
      }
    },
  };
}
