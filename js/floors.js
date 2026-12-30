import * as THREE from 'three';
import { std, soft, flat, vinyl, mesh, G, canvasTexture, mergeStatic } from './toon.js';
import { limb } from './sculpt.js';
import { ballTexture, heading, trophy } from './studio.js';
import { glowMap } from './luminarie.js';
import { makePuma } from './puma.js';
import { AREAS, blocker, drape, plate, rnd, sign } from './tower.js';

// Gli interni del cantiere: le fondamenta, i sogni del mister, il piano fuori progetto (tutto disegnato) e il consiglio di lega con la sala trofei.
// Ognuno ritorna { g, update(t, dt, pos) }; coordinate rispetto all'origine dell'area.
const GOLD = std(0xd9ab45, 0.3, 0.7);
const WOOD = std(0x7a4e33, 0.7);
const TAU = Math.PI * 2;

/** Sfumatura verticale: colors dall'alto in basso; over = cosa disegnarci sopra. */
const fade = (colors, over, w = 1024, h = 512) => canvasTexture(w, h, (g) => {
  const sky = g.createLinearGradient(0, 0, 0, h);
  colors.forEach((c, i) => sky.addColorStop(i / (colors.length - 1), c));
  g.fillStyle = sky;
  g.fillRect(0, 0, w, h);
  over?.(g, w, h);
});

// --- -1: le fondamenta ----------------------------------------------------------------------
export function buildCave({ g, still }) {
  const block = blocker(AREAS.fondamenta);
  const rock = canvasTexture(1024, 512, (c, w, h) => {
    c.fillStyle = '#3f6468';
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < 700; i++) {
      c.fillStyle = ['rgba(120,190,180,.12)', 'rgba(12,30,40,.16)', 'rgba(90,140,150,.14)'][i % 3];
      c.beginPath();
      c.ellipse(rnd(i) * w, rnd(i + 400) * h, 8 + rnd(i + 2) * 54, 3 + rnd(i + 6) * 13, 0.15 - rnd(i) * 0.3, 0, 7);
      c.fill();
    }
  });
  const wall = new THREE.MeshStandardMaterial({ map: rock, roughness: 1, side: THREE.DoubleSide });
  mesh(still, drape(19.6, -0.4, 9.6, -13.8, 10.6, 0.5, 10), wall, { shadow: false, receive: true });
  mesh(still, new THREE.PlaneGeometry(40, 26), new THREE.MeshStandardMaterial({ roughness: 1, color: 0x9fc4bf, map: rock }), { rot: [-Math.PI / 2, 0, 0], pos: [0, 0, -2], shadow: false, receive: true });
  const roof = new THREE.PlaneGeometry(40, 26, 40, 28); // la volta, tutta gobbe
  for (let i = 0; i < roof.attributes.position.count; i++) roof.attributes.position.setZ(i, Math.sin(i * 1.9) * 0.3 + Math.sin(roof.attributes.position.getX(i) * 0.7) * 0.4);
  roof.computeVertexNormals();
  mesh(still, roof, wall, { rot: [Math.PI / 2, 0, 0], pos: [0, 9.1, -2], shadow: false });
  for (let i = 0; i < 34; i++) { // stalattiti
    const [x, z, l] = [-16 + rnd(i) * 31, -9 + rnd(i + 20) * 17, 0.7 + rnd(i + 40) * 1.7];
    mesh(still, new THREE.ConeGeometry(0.18 + l * 0.14, l, 8), std(0x4f7a7a, 1), { pos: [x, 9.1 - l / 2, z], rot: [Math.PI, 0, 0], shadow: false });
  }
  // i pali di fondazione, fasciati di ferro: la torre poggia qui
  const pile = std(0xa8a79f, 0.9);
  for (const [x, z] of [[-9.6, -8], [-3.6, -8.6], [4.2, -8.6], [10.4, -8]]) {
    mesh(still, G.cyl(0.8, 0.9, 9.4, 28), pile, { pos: [x, 4.6, z], receive: true });
    for (const y of [0.9, 3.4, 5.9]) mesh(still, G.torus(0.88, 0.07), std(0x8a4a30, 0.8, 0.2), { pos: [x, y, z], rot: [Math.PI / 2, 0, 0], shadow: false });
    block(x, z, 1.8, 1.8);
  }
  // il laghetto che fa luce, con la passerella
  const pond = canvasTexture(512, 512, (c, w, h) => {
    c.fillStyle = '#19d3b0';
    c.fillRect(0, 0, w, h);
    c.lineWidth = 7;
    for (let i = 0; i < 26; i++) { c.strokeStyle = `rgba(210,255,240,${0.12 + rnd(i) * 0.3})`; c.beginPath(); c.arc(rnd(i + 4) * w, rnd(i + 8) * h, 16 + rnd(i + 2) * 64, rnd(i) * 6, rnd(i) * 6 + 2.4); c.stroke(); }
  }, { repeat: [1, 1] });
  const lake = new THREE.Shape();
  for (let i = 0; i <= 40; i++) { const a = (i / 40) * TAU; lake[i ? 'lineTo' : 'moveTo'](Math.cos(a) * (3.3 + Math.sin(a * 3) * 0.35), Math.sin(a) * (1.75 + Math.cos(a * 2) * 0.2)); }
  const POND = { x: 7.7, z: 1.7 };
  const water = new THREE.ShapeGeometry(lake, 1);
  for (let i = 0, { uv } = water.attributes; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 7, uv.getY(i) / 7);
  mesh(g, water, new THREE.MeshBasicMaterial({ map: pond, color: 0xb8fff0 }), { pos: [POND.x, 0.05, POND.z], rot: [-Math.PI / 2, 0, 0], shadow: false });
  for (let i = 0; i < 26; i++) { const a = (i / 26) * TAU; mesh(still, new THREE.DodecahedronGeometry(0.24 + rnd(i) * 0.2, 0), std(0x5f8886, 1), { pos: [POND.x + Math.cos(a) * 3.55, 0.08, POND.z - Math.sin(a) * 1.95], rot: [i, i * 2, 0] }); }
  block(POND.x, POND.z, 6.6, 3.4);
  // cristalli e funghi che si accendono
  const gems = [0x5ff0d8, 0x7aa8ff, 0xc08aff].map((c) => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 0.6, roughness: 0.15 }));
  for (const [x, z, s] of [[-15.6, -4.6, 1], [-6.6, -8.4, 1.25], [0.6, -8.8, 0.8], [7.4, -8.6, 1.35], [12.7, -5.4, 1.1], [13.6, 5.2, 1.2], [-16, 6.6, 1.2]]) for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU;
    mesh(still, new THREE.ConeGeometry(0.22 * s, (1 + rnd(i + x) * 1.3) * s, 6), gems[(i + Math.round(Math.abs(x))) % 3], { pos: [x + Math.cos(a) * 0.4 * s, 0.5 * s, z + Math.sin(a) * 0.3 * s], rot: [Math.sin(a) * 0.45, 0, -Math.cos(a) * 0.45], shadow: false });
  }
  const cap = new THREE.MeshStandardMaterial({ color: 0xffb05a, emissive: 0xff8a3a, emissiveIntensity: 0.55, roughness: 0.5 });
  for (const [x, z, s] of [[-13.2, 6.9, 1], [-12.6, 7.4, 0.6], [3, 7.2, 0.8], [3.7, 7.5, 0.5], [-7.6, -6.6, 0.8], [11.9, 6.6, 0.9]]) {
    mesh(still, limb([[x, 0, z], [x + 0.05, 0.4 * s, z], [x, 0.75 * s, z]], [0.13 * s, 0.1 * s, 0.09 * s]), std(0xf6ecd8, 0.8));
    mesh(still, G.sphere(0.4 * s, 24, 12), cap, { pos: [x, 0.78 * s, z], scale: [1, 0.55, 1], shadow: false });
  }
  mergeStatic(still, { deep: true });
  // lucciole
  const flies = new THREE.InstancedMesh(G.sphere(0.045, 8, 6), flat(0xd8ffc0), 40);
  flies.frustumCulled = false;
  g.add(flies);
  const o = new THREE.Object3D();
  return { g, update(t) {
    pond.offset.set(Math.sin(t * 0.2) * 0.05, t * 0.02);
    gems.forEach((m, i) => { m.emissiveIntensity = 0.55 + 0.3 * Math.sin(t * 1.2 + i * 2); });
    for (let i = 0; i < 40; i++) {
      o.position.set(-14 + rnd(i) * 27 + Math.sin(t * 0.5 + i) * 0.9, 1 + rnd(i + 9) * 5 + Math.sin(t * 0.8 + i * 3) * 0.5, -6 + rnd(i + 5) * 12);
      o.scale.setScalar(0.5 + 0.5 * Math.sin(t * 2.5 + i * 1.7));
      o.updateMatrix();
      flies.setMatrixAt(i, o.matrix);
    }
    flies.instanceMatrix.needsUpdate = true;
  } };
}

// --- 1: i sogni ------------------------------------------------------------------------------
/** Palle disposte come una scritta: nuvole a forma di testo. */
function puffs(text, h, material) {
  const [W, R] = [text.length * 9 + 6, 14];
  const c = Object.assign(document.createElement('canvas'), { width: W, height: R }).getContext('2d', { willReadFrequently: true });
  c.font = heading(17);
  c.textAlign = 'center';
  c.fillText(text, W / 2, 13);
  const { data } = c.getImageData(0, 0, W, R);
  const at = [];
  for (let y = 0; y < R; y++) for (let x = 0; x < W; x++) if (data[(y * W + x) * 4 + 3] > 120) at.push([(x - W / 2) * (h / R), (R / 2 - y) * (h / R)]);
  const m = new THREE.InstancedMesh(G.sphere(h / R, 10, 8), material, at.length);
  const o = new THREE.Object3D();
  at.forEach(([x, y], i) => { o.position.set(x, y, (rnd(i) - 0.5) * 0.3); o.scale.setScalar(0.95 + rnd(i + 5) * 0.4); o.updateMatrix(); m.setMatrixAt(i, o.matrix); });
  return m;
}

/** Pallone-pecora: lana di cuoio, muso e zampette. */
function sheep() {
  const s = new THREE.Group();
  mesh(s, G.sphere(0.5, 28, 20), new THREE.MeshStandardMaterial({ map: ballTexture(), roughness: 0.7 }), { pos: [0, 0.8, 0] });
  for (const [x, z] of [[-0.2, -0.22], [0.2, -0.22], [-0.2, 0.22], [0.2, 0.22]]) mesh(s, G.cyl(0.06, 0.05, 0.5, 10), std(0x3a3240, 0.8), { pos: [x, 0.25, z] });
  mesh(s, limb([[0.42, 0.95, 0], [0.62, 0.95, 0], [0.78, 0.86, 0]], [0.17, 0.2, 0.13]), soft(0x3a3240));
  for (const z of [-1, 1]) {
    mesh(s, G.sphere(0.05, 12, 8), flat(0xffffff), { pos: [0.72, 1.02, z * 0.11], shadow: false });
    mesh(s, limb([[0.52, 1.08, z * 0.14], [0.46, 1.06, z * 0.34]], [0.06, 0.03]), soft(0x3a3240));
  }
  mergeStatic(s);
  return s;
}

export function buildDreams({ g, still }, { words }) {
  const block = blocker(AREAS.sogni);
  const wall = fade(['#2b2466', '#6a4aa8', '#d97fb8', '#ffd0c0'], (c, w, h) => {
    for (let i = 0; i < 170; i++) { c.fillStyle = `rgba(255,248,220,${0.4 + rnd(i) * 0.6})`; c.beginPath(); c.arc(rnd(i + 30) * w, rnd(i + 90) ** 1.6 * h * 0.8, 0.8 + rnd(i + 5) * 2.2, 0, 7); c.fill(); }
  });
  mesh(still, drape(13.2, 0, 7.6, -5.3, 3.4, 0.12), new THREE.MeshBasicMaterial({ map: wall, side: THREE.DoubleSide }), { shadow: false });
  mesh(still, new THREE.PlaneGeometry(26, 9.9), new THREE.MeshStandardMaterial({ map: fade(['#c9a6e8', '#f2c3dc', '#ffe3dc'], null, 64, 256), roughness: 0.9 }), { rot: [-Math.PI / 2, 0, 0], pos: [0, 0.01, -0.4], shadow: false, receive: true });
  // nuvole tutto attorno
  const N = 96;
  const cloud = new THREE.InstancedMesh(G.sphere(1, 18, 12), vinyl({ color: 0xfff1f8, roughness: 1 }), N);
  const o = new THREE.Object3D();
  for (let i = 0; i < N; i++) {
    const k = (i % 48) / 47;
    const side = i >= 78 ? 1 : 0;
    o.position.set(side ? (i % 2 ? 12.7 : -12.7 + 0.5) : -13 + k * 26, side ? -0.1 : 0.05, side ? (i % 2 ? -4 + rnd(i) * 7 : -4.6 + rnd(i) * 3) : -4.9 + rnd(i) * 0.5);
    o.scale.set(0.7 + rnd(i + 3) * 0.7, 0.45 + rnd(i + 7) * 0.6, 0.6 + rnd(i + 9) * 0.3);
    o.updateMatrix();
    cloud.setMatrixAt(i, o.matrix);
  }
  cloud.receiveShadow = true;
  cloud.frustumCulled = false;
  g.add(cloud);
  // la luna con la lampadina
  const crescent = new THREE.Shape();
  crescent.absarc(0, 0, 1.25, 0.75, 5.53, false);
  crescent.absarc(0.62, 0, 0.94, 5.1, 1.18, true);
  const moon = mesh(g, new THREE.ExtrudeGeometry(crescent, { depth: 0.22, bevelSize: 0.08, bevelThickness: 0.08, curveSegments: 32 }), new THREE.MeshStandardMaterial({ color: 0xffe9a0, emissive: 0xffd86a, emissiveIntensity: 0.7 }), { pos: [7.4, 5.6, -4.3], shadow: false });

  // il letto che galleggia
  const bed = new THREE.Group();
  bed.position.set(0, 0.55, -2.5);
  g.add(bed);
  mesh(bed, G.rbox(2.5, 0.4, 3, 0.12), WOOD, { pos: [0, 0.2, 0] });
  mesh(bed, G.rbox(2.6, 1.9, 0.22, 0.2), WOOD, { pos: [0, 0.95, -1.5] });
  mesh(bed, G.rbox(2.3, 0.4, 2.8, 0.18), soft(0xffffff), { pos: [0, 0.52, 0.03] });
  const patch = canvasTexture(320, 320, (c, w) => {
    const tones = ['#c8202f', '#1c1b20', '#ffc62e', '#fff3da', '#7a5ae0'];
    for (let y = 0; y < 5; y++) for (let x = 0; x < 5; x++) { c.fillStyle = tones[(x * 2 + y) % 5]; c.fillRect(x * 64, y * 64, 64, 64); }
    c.strokeStyle = 'rgba(255,255,255,.6)';
    c.setLineDash([9, 7]);
    c.lineWidth = 3;
    for (let i = 0; i <= 5; i++) { c.strokeRect(i * 64, -9, 64, w + 18); c.strokeRect(-9, i * 64, w + 18, 64); }
  });
  mesh(bed, G.rbox(2.52, 0.34, 1.9, 0.15), vinyl({ map: patch, roughness: 0.95 }), { pos: [0, 0.66, 0.55] });
  mesh(bed, G.rbox(1.5, 0.34, 0.7, 0.16), soft(0xffe3f0), { pos: [0, 0.82, -1] });
  mesh(bed, limb([[-0.2, 1.05, -0.95], [0.1, 1.3, -0.9], [0.6, 1.12, -0.8]], [0.26, 0.17, 0.04]), soft(0xc8202f)); // la berretta, senza nessuno sotto
  mesh(bed, G.sphere(0.11), soft(0xffffff), { pos: [0.64, 1.1, -0.79] });
  mergeStatic(bed);
  block(0, -2.5, 2.7, 3.2);

  // la staccionata e le pecore da contare
  const FENCE = { x: -7.6, z: -3.2 };
  for (const dz of [-0.7, 0.7]) mesh(still, G.rbox(0.16, 1.1, 0.16, 0.04), std(0xffffff, 0.7), { pos: [FENCE.x, 0.55, FENCE.z + dz] });
  for (const y of [0.45, 0.85]) mesh(still, G.rbox(0.09, 0.16, 1.7, 0.03), std(0xffffff, 0.7), { pos: [FENCE.x, y, FENCE.z] });
  const flock = Array.from({ length: 4 }, () => { const s = sheep(); g.add(s); return s; });
  block(FENCE.x, FENCE.z, 6.6, 1.7);

  // giostrina appesa: cavallucci e stelle
  const mobile = new THREE.Group();
  mobile.position.set(0, 7.2, -1.8);
  g.add(mobile);
  mesh(mobile, G.torus(1.9, 0.05), WOOD, { pos: [0, -0.6, 0], rot: [Math.PI / 2, 0, 0], shadow: false });
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU;
    const [x, z, y] = [Math.cos(a) * 1.9, Math.sin(a) * 1.9, -1.6 - (i % 2) * 0.5];
    mesh(mobile, G.cyl(0.012, 0.012, -y - 0.6, 5), flat(0xffffff), { pos: [x, (y - 0.6) / 2, z], shadow: false });
    if (i % 2) { mesh(mobile, new THREE.OctahedronGeometry(0.24, 0), flat(0xffe28a), { pos: [x, y, z], shadow: false }); continue; }
    const c = soft(0x9a5c34);
    mesh(mobile, limb([[x - 0.3, y, z], [x + 0.2, y, z]], [0.17, 0.17]), c, { shadow: false });
    mesh(mobile, limb([[x + 0.2, y + 0.05, z], [x + 0.42, y + 0.38, z], [x + 0.62, y + 0.3, z]], [0.13, 0.12, 0.08]), c, { shadow: false });
    for (const d of [-0.28, 0.2]) mesh(mobile, limb([[x + d, y - 0.1, z], [x + d - 0.08, y - 0.42, z]], [0.06, 0.05]), c, { shadow: false });
    mesh(mobile, G.torus(0.16, 0.05), soft(0xc8202f), { pos: [x - 0.05, y, z], rot: [0, Math.PI / 2, 0], shadow: false });
  }
  mergeStatic(mobile);

  // le nuvole che scrivono, e gli editoriali che volano come uccelli
  const word = puffs(words[0], 1.7, vinyl({ color: 0xffffff, roughness: 1 }));
  word.frustumCulled = false;
  g.add(word);
  const news = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 1, map: canvasTexture(128, 128, (c, w, h) => {
    c.fillStyle = '#ffd9dc'; c.fillRect(0, 0, w, h); c.fillStyle = '#4a3340'; c.fillRect(12, 12, 104, 18);
    for (let y = 40; y < 118; y += 11) c.fillRect(12, y, y % 3 ? 48 : 40, 5), c.fillRect(68, y, y % 2 ? 48 : 36, 5);
  }) });
  const birds = Array.from({ length: 5 }, () => {
    const b = new THREE.Group();
    g.add(b);
    const wings = [-1, 1].map((s) => mesh(b, new THREE.PlaneGeometry(0.62, 0.8).rotateX(-Math.PI / 2).translate(s * 0.31, 0, 0), news, { shadow: false }));
    return [b, wings];
  });
  mergeStatic(still, { deep: true });

  return { g, update(t) {
    bed.position.y = 0.6 + Math.sin(t * 1.1) * 0.14;
    bed.rotation.set(Math.sin(t * 0.8) * 0.03, 0, Math.sin(t * 0.9) * 0.035);
    moon.rotation.z = Math.sin(t * 0.6) * 0.12 - 0.3;
    mobile.rotation.y = t * 0.35;
    word.position.set(-3.6 + Math.sin(t * 0.25) * 1.6, 5.7 + Math.sin(t * 0.7) * 0.15, -4.4);
    flock.forEach((s, i) => { // corrono, saltano la staccionata, e rientrano dalla nuvola
      const k = (t * 0.13 + i / 4) % 1;
      const x = -3.6 + k * 7.2;
      const jump = Math.max(0, 1 - (x / 1.25) ** 2) * 1.25;
      s.position.set(FENCE.x + x, jump + Math.abs(Math.sin(t * 9 + i)) * 0.1, FENCE.z);
      s.rotation.z = jump ? -x * 0.35 : 0;
      s.scale.setScalar(THREE.MathUtils.smoothstep(Math.min(k, 1 - k), 0, 0.09));
    });
    birds.forEach(([b, wings], i) => {
      const a = t * (0.22 + i * 0.02) + i * 1.4;
      b.position.set(Math.cos(a) * (6 + i), 4.4 + Math.sin(a * 2 + i) * 0.7, -1.8 + Math.sin(a) * 2.2);
      b.rotation.set(0, -a, 0);
      wings.forEach((w, s) => { w.rotation.z = (s ? 1 : -1) * Math.sin(t * 7 + i) * 0.6; });
    });
  } };
}

// --- 2: fuori progetto ------------------------------------------------------------------------
export function buildPlan({ g, still }, { labels }) {
  const block = blocker(AREAS.progetto);
  const BLUE = '#1b4fa6';
  const ruled = (w, h, over) => canvasTexture(w, h, (c) => {
    c.fillStyle = BLUE;
    c.fillRect(0, 0, w, h);
    for (let i = 0; i <= w / 16; i++) { c.fillStyle = `rgba(190,220,255,${i % 5 ? 0.13 : 0.34})`; c.fillRect(i * 16, 0, i % 5 ? 1.5 : 2.5, h); }
    for (let i = 0; i <= h / 16; i++) { c.fillStyle = `rgba(190,220,255,${i % 5 ? 0.13 : 0.34})`; c.fillRect(0, i * 16, w, i % 5 ? 1.5 : 2.5); }
    over?.(c, w, h);
  });
  const chalk = (c, text, x, y, size, a = 0) => { c.save(); c.translate(x, y); c.rotate(a); c.fillStyle = '#eaf4ff'; c.font = heading(size); c.textAlign = 'center'; c.fillText(text, 0, 0); c.restore(); };
  const arrow = (c, x0, y0, x1, y1) => {
    const a = Math.atan2(y1 - y0, x1 - x0);
    c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1);
    for (const [x, y, s] of [[x0, y0, 1], [x1, y1, -1]]) for (const d of [-0.4, 0.4]) { c.moveTo(x, y); c.lineTo(x + s * Math.cos(a + d) * 16, y + s * Math.sin(a + d) * 16); }
    c.stroke();
  };
  // parete: il prospetto della torre, le quote e il cartiglio
  const back = ruled(2048, 600, (c, w, h) => {
    c.strokeStyle = '#eaf4ff';
    c.lineWidth = 4;
    c.strokeRect(22, 22, w - 44, h - 44);
    for (let i = 0; i < 6; i++) { c.strokeRect(1080, 470 - i * 66, 250, 66); for (let k = 0; k < 4; k++) c.strokeRect(1100 + k * 56, 486 - i * 66, 34, 38); }
    c.beginPath(); c.moveTo(1040, 536); c.lineTo(1380, 536); c.moveTo(1205, 140); c.lineTo(1205, 74); c.lineTo(1470, 74); c.moveTo(1420, 74); c.lineTo(1420, 170); c.stroke();
    c.beginPath(); c.arc(1420, 196, 26, 0, 7); c.stroke();
    c.lineWidth = 3;
    arrow(c, 1400, 536, 1400, 240);
    chalk(c, labels[1], 1500, 400, 38);
    // schema: punta sostituita da una betoniera
    c.beginPath(); c.arc(500, 300, 190, 0, 7); c.moveTo(310, 300); c.lineTo(690, 300); c.stroke();
    for (const [x, y] of [[500, 440], [390, 390], [610, 390], [420, 250], [580, 250]]) { c.beginPath(); c.arc(x, y, 17, 0, 7); c.stroke(); }
    c.lineWidth = 6;
    c.beginPath(); c.moveTo(470, 176); c.lineTo(530, 140); c.lineTo(550, 176); c.lineTo(488, 212); c.closePath(); c.moveTo(500, 200); c.lineTo(500, 226); c.stroke();
    chalk(c, labels[2], 500, 84, 40);
    c.setLineDash([18, 12]);
    c.beginPath(); c.arc(505, 178, 58, 0, 7); c.stroke();
    c.setLineDash([]);
    c.lineWidth = 4;
    c.strokeRect(1660, 400, 350, 160);
    c.beginPath(); c.moveTo(1660, 470); c.lineTo(2010, 470); c.stroke();
    chalk(c, labels[0], 1835, 452, 46);
    chalk(c, labels[3], 1835, 530, 40);
    chalk(c, labels[4], 165, 330, 40, -0.05);
  });
  mesh(still, new THREE.PlaneGeometry(26, 7.6), new THREE.MeshBasicMaterial({ map: back, toneMapped: false, color: 0xe8eefc }), { pos: [0, 3.8, -5.3], shadow: false });
  const floor = ruled(1664, 640, (c, w, h) => {
    c.strokeStyle = '#eaf4ff';
    c.lineWidth = 5;
    c.beginPath(); c.arc(w * 0.5, h * 0.62, 150, 0, 7); c.moveTo(w * 0.5, 20); c.lineTo(w * 0.5, h - 20); c.stroke();
    c.lineWidth = 3;
    arrow(c, 80, h - 60, w / 2 - 20, h - 60);
    arrow(c, w / 2 + 20, h - 60, w - 80, h - 60);
    chalk(c, labels[5], w * 0.27, h - 74, 34);
    chalk(c, labels[5], w * 0.73, h - 74, 34);
  });
  mesh(still, new THREE.PlaneGeometry(26, 10), new THREE.MeshStandardMaterial({ map: floor, roughness: 0.95 }), { rot: [-Math.PI / 2, 0, 0], pos: [0, 0.01, -0.4], shadow: false, receive: true });

  // cose "disegnate": facce del colore della carta e spigoli bianchi
  const paper = new THREE.MeshBasicMaterial({ color: 0x2358b4, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 });
  const lines = [];
  const draft = new THREE.Group();
  g.add(draft);
  const draw = (geometry, pos, rot = [0, 0, 0], angle = 20) => {
    const m = mesh(draft, geometry, paper, { pos, rot, shadow: false });
    m.updateMatrix();
    lines.push(new THREE.EdgesGeometry(geometry, angle).applyMatrix4(m.matrix));
  };
  const box = (w, h, d, ...pos) => draw(new THREE.BoxGeometry(w, h, d), pos);
  // la porta, la betoniera al posto della punta, la scala che gira in tondo, un muro che si corregge, una casa
  box(0.16, 2.4, 0.16, -2.2, 1.2, -4); box(0.16, 2.4, 0.16, 2.2, 1.2, -4); box(4.56, 0.16, 0.16, 0, 2.4, -4);
  for (let i = 1; i < 9; i++) box(0.012, 2.3, 0.012, -2.2 + i * 0.49, 1.15, -4.3);
  for (let i = 1; i < 5; i++) box(4.4, 0.012, 0.012, 0, i * 0.46, -4.3);
  block(0, -4, 4.6, 0.8);
  draw(new THREE.CylinderGeometry(0.55, 0.34, 0.75, 12), [0, 1.35, -1.9], [0.7, 0, 0.2]);
  draw(new THREE.CylinderGeometry(0.34, 0.55, 0.5, 12), [0.1, 1.85, -1.45], [0.7, 0, 0.2]);
  box(1.1, 0.12, 0.9, 0, 0.55, -1.9);
  for (const s of [-0.6, 0.6]) draw(new THREE.CylinderGeometry(0.3, 0.3, 0.14, 14), [s, 0.32, -1.9], [0, 0, Math.PI / 2]);
  block(0, -1.8, 1.6, 1.4);
  const steps = [[0, 0], [1, 0], [2, 0], [3, 0], [3, 1], [3, 2], [2, 2], [1, 2], [0, 2], [0, 1]];
  steps.forEach(([a, b], i) => box(0.72, 0.3 + i * 0.27, 0.72, 5.6 + a * 0.72, (0.3 + i * 0.27) / 2, -4.3 + b * 0.72));
  block(6.7, -3.55, 3, 2.3);
  for (let r = 0; r < 4; r++) for (let i = 0; i < 4 - (r > 2 ? 2 : 0); i++) box(0.8, 0.36, 0.4, -9.4 + i * 0.84 + (r % 2) * 0.3, 0.2 + r * 0.38, -3.6);
  block(-8, -3.6, 3.8, 0.7);
  const edges = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(lines.flatMap((l) => [...l.attributes.position.array]), 3));
  draft.add(new THREE.LineSegments(edges, new THREE.LineBasicMaterial({ color: 0xf2f8ff, toneMapped: false })));
  mergeStatic(draft);

  // gli attrezzi del progettista, veri ed enormi: matita, gomma, squadra, compasso, tazza
  const yellow = soft(0xffc62e);
  const pencil = new THREE.Group();
  pencil.position.set(9.6, 0.42, 2.9);
  pencil.rotation.y = 0.32;
  still.add(pencil);
  mesh(pencil, G.cyl(0.36, 0.36, 4, 6), yellow, { rot: [0, 0, Math.PI / 2] });
  mesh(pencil, new THREE.ConeGeometry(0.36, 0.8, 6), soft(0xf0cfa0), { pos: [-2.4, 0, 0], rot: [0, 0, Math.PI / 2] });
  mesh(pencil, new THREE.ConeGeometry(0.13, 0.3, 6), soft(0x26232b), { pos: [-2.68, 0, 0], rot: [0, 0, Math.PI / 2] });
  mesh(pencil, G.cyl(0.38, 0.38, 0.35, 20), std(0xc9d2da, 0.3, 0.7), { pos: [2.1, 0, 0], rot: [0, 0, Math.PI / 2] });
  mesh(pencil, G.cyl(0.35, 0.35, 0.4, 20), soft(0xff7a90), { pos: [2.45, 0, 0], rot: [0, 0, Math.PI / 2] });
  block(9.5, 2.9, 5, 1.5);
  mesh(still, G.rbox(1.7, 0.75, 0.95, 0.14), soft(0xffffff), { pos: [3.8, 0.38, -2.3], rot: [0, 0.3, 0] });
  mesh(still, G.rbox(1, 0.78, 0.98, 0.1), soft(0x3a6fd8), { pos: [4.08, 0.38, -2.39], rot: [0, 0.3, 0] });
  for (let i = 0; i < 9; i++) mesh(still, G.sphere(0.06 + rnd(i) * 0.06, 8, 6), soft(0xf6f0f4), { pos: [2.4 + rnd(i + 3) * 1.1, 0.05, -3 + rnd(i + 6) * 1.4] });
  block(3.8, -2.3, 1.9, 1.2);
  const square_ = new THREE.Shape([[0, 0], [3.6, 0], [0, 3.6]].map((p) => new THREE.Vector2(...p)));
  square_.holes.push(new THREE.Path([[0.65, 0.65], [2, 0.65], [0.65, 2]].map((p) => new THREE.Vector2(...p))));
  mesh(still, new THREE.ExtrudeGeometry(square_, { depth: 0.1, bevelEnabled: false }), new THREE.MeshStandardMaterial({ color: 0xff8a4a, transparent: true, opacity: 0.75, roughness: 0.2 }), { pos: [9.4, 0.02, -4.9], rot: [-0.12, 0, 0] });
  const compass = new THREE.Group();
  compass.position.set(-3.4, 0, 0.9);
  g.add(compass);
  const chrome = std(0xc9d2da, 0.25, 0.8);
  mesh(compass, limb([[0, 0, 0], [0.05, 1.6, 0], [0.5, 4, 0]], [0.02, 0.09, 0.1]), chrome);
  mesh(compass, limb([[1.5, 0.05, 0], [1.2, 1.6, 0], [0.62, 4, 0]], [0.03, 0.09, 0.1]), chrome);
  mesh(compass, G.sphere(0.24), std(0xc8202f, 0.4), { pos: [0.56, 4.1, 0] });
  mesh(compass, G.cyl(0.07, 0.07, 0.5, 14), chrome, { pos: [0.56, 4.5, 0] });
  mergeStatic(compass);
  block(-3.4, 0.9, 0.4, 0.4);
  const trace = mesh(g, new THREE.RingGeometry(1.47, 1.53, 60), flat(0xffffff), { pos: [-3.4, 0.03, 0.9], rot: [-Math.PI / 2, 0, 0], shadow: false });
  mergeStatic(still, { deep: true });
  return { g, update(t) {
    const k = (t * 0.12) % 1; // il compasso traccia il cerchio e poi ricomincia
    compass.rotation.y = k * TAU;
    trace.geometry.setDrawRange(0, Math.floor(k * 60) * 6);
  } };
}

// --- 3: consiglio di lega e sala trofei ---------------------------------------------------------
const PROWL = [[1.6, 0.4], [4, 2.1], [6.7, 1], [9.4, 2.4], [11.6, 0.8], [9.4, -0.9], [6.7, -0.5], [4, -1]]; // il giro del puma davanti alle teche

/** Fa camminare il puma: si ferma e guarda chi gli si mette davanti. */
function prowl(puma, area) {
  const block = blocker(area)(0, 0, 0, 0);
  let walked = 0;
  let speed = 0;
  return (t, dt, pos) => {
    const { group: { position: p }, heading: h } = puma;
    const [dx, dz] = [pos.x - p.x, pos.z - area.z - p.z];
    const blocked = Math.hypot(dx - h.x * 1.2, dz - h.z * 1.2) < 1.3;
    speed += ((blocked ? 0 : 0.8) - speed) * (1 - Math.exp(-dt * (blocked ? 9 : 3)));
    walked += speed * dt;
    const side = Math.atan2(dx * h.z - dz * h.x, dx * h.x + dz * h.z);
    puma.update(walked, t, Math.hypot(dx, dz) < 3.5 ? THREE.MathUtils.clamp(side, -0.8, 0.8) * (1 - speed / 1.6) : 0);
    Object.assign(block, { x: p.x, z: area.z + p.z, w: 0.5 + Math.abs(h.x) * 1.7, d: 0.5 + Math.abs(h.z) * 1.7 });
  };
}

/** Ritorna anche places: dove stanno le teche, una per ogni voce di trophies. chairs = colori delle poltrone. */
export function buildCouncil({ g, still }, { title, hall }, trophies, chairs) {
  const area = AREAS.consiglio;
  const block = blocker(area);
  const wine = std(0x7a2b34, 0.9);
  const cream = std(0xf0dfc2, 0.9);
  mesh(still, new THREE.PlaneGeometry(26, 9.9), new THREE.MeshStandardMaterial({ roughness: 0.35, map: canvasTexture(1040, 400, (c, w, h) => {
    for (let y = 0; y < 10; y++) for (let x = 0; x < 26; x++) { c.fillStyle = (x + y) % 2 ? '#f2e4cc' : '#8a3a3c'; c.fillRect(x * 40, y * 40, 40, 40); }
    c.strokeStyle = '#d9ab45';
    c.lineWidth = 8;
    c.strokeRect(12, 12, w - 24, h - 24);
  }) }), { rot: [-Math.PI / 2, 0, 0], pos: [0, 0.01, -0.4], shadow: false, receive: true });

  // parete con cinque finestroni aperti sul tramonto
  const wall = new THREE.Shape([[-13, 0], [13, 0], [13, 7.6], [-13, 7.6]].map((p) => new THREE.Vector2(...p)));
  const WINDOWS = [-10.6, -6, -1.4, 4.2, 9];
  for (const x of WINDOWS) {
    const arch = new THREE.Path();
    arch.moveTo(x - 1.15, 2);
    arch.lineTo(x + 1.15, 2);
    arch.lineTo(x + 1.15, 4.9);
    arch.absarc(x, 4.9, 1.15, 0, Math.PI, false);
    arch.lineTo(x - 1.15, 2);
    wall.holes.push(arch);
  }
  mesh(still, new THREE.ExtrudeGeometry(wall, { depth: 0.35, bevelEnabled: false, curveSegments: 20 }), cream, { pos: [0, 0, -5.45], shadow: false, receive: true });
  for (const x of WINDOWS) {
    mesh(still, new THREE.TorusGeometry(1.17, 0.09, 10, 32, Math.PI), GOLD, { pos: [x, 4.9, -5.06], shadow: false });
    for (const s of [-1, 1]) {
      mesh(still, G.rbox(0.18, 2.95, 0.14, 0.03), GOLD, { pos: [x + s * 1.17, 3.45, -5.06], shadow: false });
      mesh(still, limb([[x + s * 1.62, 6.5, -4.95], [x + s * 1.5, 4.4, -4.9], [x + s * 1.75, 2.6, -4.95], [x + s * 1.62, 1.5, -4.95]], [0.4, 0.34, 0.16, 0.3], { flat: 0.45 }), wine, { shadow: false }); // tende
    }
    mesh(still, G.rbox(2.6, 0.14, 0.4, 0.04), GOLD, { pos: [x, 1.98, -5], shadow: false });
    mesh(still, G.rbox(0.07, 4, 0.07, 0.02), GOLD, { pos: [x, 4, -5.2], shadow: false });
    mesh(still, G.rbox(2.3, 0.07, 0.07, 0.02), GOLD, { pos: [x, 4.2, -5.2], shadow: false });
  }
  mesh(still, G.rbox(26, 1.5, 0.12, 0.03), WOOD, { pos: [0, 0.75, -5.02], shadow: false, receive: true });
  mesh(still, G.rbox(26, 0.12, 0.2, 0.03), GOLD, { pos: [0, 1.52, -5], shadow: false });
  mesh(still, G.rbox(26, 0.4, 0.4, 0.08), GOLD, { pos: [0, 7.3, -4.95], shadow: false });
  // la colonna che divide consiglio e trofei, e le due insegne
  mesh(still, G.cyl(0.42, 0.48, 7.2, 28), cream, { pos: [1.4, 3.6, -4.5] });
  for (const y of [0.2, 7.1]) mesh(still, G.cyl(0.62, 0.62, 0.35, 28), GOLD, { pos: [1.4, y, -4.5] });
  for (const [x, w, text] of [[-6, 5, title], [6.6, 4.4, hall]]) {
    mesh(still, G.rbox(w + 0.24, 0.78, 0.1, 0.04), GOLD, { pos: [x, 6.75, -4.72], shadow: false });
    plate(still, sign(1024, 140, text, { bg: '#7a2b34', fg: '#fff3da', frame: false }), w, 0.6, [x, 6.75, -4.65]);
  }

  // il tavolo a ferro di cavallo: otto poltrone, una per squadra
  const TABLE = { x: -6, z: -0.9 };
  const top = new THREE.Shape();
  top.absarc(0, 0, 3.1, 0, Math.PI, false);
  top.absarc(0, 0, 1.9, Math.PI, 0, true);
  mesh(still, new THREE.ExtrudeGeometry(top, { depth: 0.14, bevelSize: 0.05, bevelThickness: 0.04, curveSegments: 40 }), WOOD, { pos: [TABLE.x, 1.02, TABLE.z], rot: [-Math.PI / 2, 0, 0] });
  mesh(still, new THREE.CylinderGeometry(2.5, 2.5, 1, 40, 1, true, Math.PI / 2, Math.PI), new THREE.MeshStandardMaterial({ color: 0x6b2530, side: THREE.DoubleSide, roughness: 0.9 }), { pos: [TABLE.x, 0.5, TABLE.z] });
  const seats = chairs.map((color, i) => {
    const a = Math.PI * ((i + 0.5) / chairs.length);
    const [x, z] = [TABLE.x + Math.cos(a) * 3.75, TABLE.z - Math.sin(a) * 3.2];
    const chair = new THREE.Group();
    chair.position.set(x, 0, z);
    chair.rotation.y = a + Math.PI / 2 + Math.PI; // guarda verso il centro
    still.add(chair);
    const velvet = std(color, 0.85);
    mesh(chair, G.rbox(0.8, 0.2, 0.75, 0.08), velvet, { pos: [0, 0.75, 0] });
    mesh(chair, G.rbox(0.85, 1.5, 0.18, 0.09), velvet, { pos: [0, 1.5, -0.36] });
    mesh(chair, G.sphere(0.12, 18, 12), GOLD, { pos: [0, 2.3, -0.36] });
    for (const s of [-1, 1]) for (const d of [-0.3, 0.3]) mesh(chair, G.cyl(0.045, 0.035, 0.68, 10), GOLD, { pos: [s * 0.32, 0.34, d] });
    const [px, pz] = [TABLE.x + Math.cos(a) * 2.5, TABLE.z - Math.sin(a) * 2.5];
    mesh(still, G.rbox(0.5, 0.012, 0.36, 0.004), std(0xffffff, 0.9), { pos: [px, 1.22, pz], rot: [0, a + Math.PI / 2, 0], shadow: false });
    mesh(still, G.cyl(0.07, 0.05, 0.2, 14), new THREE.MeshStandardMaterial({ color: 0xbfe6ff, roughness: 0.1 }), { pos: [px + Math.sin(a) * 0.4, 1.3, pz + Math.cos(a) * 0.4], shadow: false });
    return { x, z };
  });
  block(TABLE.x, TABLE.z - 2.2, 6.4, 2);
  for (const s of [-1, 1]) block(TABLE.x + s * 2.9, TABLE.z - 0.6, 1.6, 1.4);
  mesh(still, new THREE.CylinderGeometry(1.35, 1.35, 0.03, 40), std(0xc8202f, 1), { pos: [TABLE.x, 0.025, TABLE.z + 0.4], shadow: false, receive: true });

  // lampadari fatti con i caschetti
  for (const [x, z, r] of [[-6, 1.2, 1.5], [6.6, 1.2, 1.3]]) {
    mesh(still, G.cyl(0.03, 0.03, 0.7, 8), GOLD, { pos: [x, 7.4, z], shadow: false });
    mesh(still, G.torus(r, 0.05), GOLD, { pos: [x, 6.95, z], rot: [Math.PI / 2, 0, 0], shadow: false });
    for (let i = 0; i < 8; i++) {
      const [px, pz] = [x + Math.cos((i / 8) * TAU) * r, z + Math.sin((i / 8) * TAU) * r];
      mesh(still, new THREE.SphereGeometry(0.3, 20, 10, 0, TAU, 0, Math.PI / 2), std(0xffc62e, 0.4), { pos: [px, 6.73, pz], shadow: false });
      mesh(still, G.cyl(0.37, 0.37, 0.03, 20), std(0xffc62e, 0.4), { pos: [px, 6.73, pz], shadow: false });
      mesh(still, G.sphere(0.13, 14, 10), flat(0xfff0c0), { pos: [px, 6.65, pz], shadow: false });
      mesh(still, limb([[x, 7.3, z], [px, 6.95, pz]], [0.02, 0.02], { sides: 6 }), GOLD, { shadow: false });
    }
  }

  // le teche
  mesh(still, G.rbox(10.8, 0.03, 1.7, 0.01), std(0xc93a20, 1), { pos: [6.7, 0.02, -1.9], shadow: false, receive: true });
  const n = trophies.length;
  const places = trophies.map((tr, i) => {
    const x = n < 2 ? 6.7 : 2.8 + (8.3 * i) / (n - 1);
    const z = -3.7;
    mesh(still, G.rbox(1.3, 1, 0.9, 0.05), std(0x0f1b3d, 0.5), { pos: [x, 0.5, z] });
    mesh(still, G.rbox(1.4, 0.1, 1, 0.03), GOLD, { pos: [x, 1.05, z] });
    plate(still, sign(420, 130, tr.plaque, { bg: '#ffc933', fg: '#0f1b3d' }), 1.1, 0.34, [x, 0.62, z + 0.46]);
    const color = { oro: 0xf2c14e, argento: 0xc9d2da, bronzo: 0xb87333 }[tr.color] ?? 0xf2c14e;
    if (tr.kind === 'coppa') trophy(still, x, 1.1, z, 2.1, color);
    else if (tr.kind === 'pallone') {
      mesh(still, G.torus(0.2, 0.05), std(color, 0.25, 0.8), { pos: [x, 1.15, z], rot: [Math.PI / 2, 0, 0] });
      mesh(still, G.sphere(0.4), new THREE.MeshStandardMaterial({ map: ballTexture(), color, roughness: 0.3, metalness: 0.4 }), { pos: [x, 1.55, z] });
    } else for (const a of [0, 2, 4]) mesh(still, limb([[x, 1.55, z], [x + Math.cos(a) * 0.25, 1.52, z + Math.sin(a) * 0.2], [x + Math.cos(a) * 0.55, 1.12, z + Math.sin(a) * 0.4]], [0.012, 0.01, 0.01], { sides: 6 }), std(0xe9e7e2)); // vuota: un ragno
    mesh(still, G.rbox(1.3, 1.5, 0.9, 0.03), new THREE.MeshStandardMaterial({ color: 0xcfe6ff, transparent: true, opacity: 0.14, roughness: 0.1, depthWrite: false }), { pos: [x, 1.85, z], shadow: false });
    block(x, z, 1.3, 0.9);
    return { x, z };
  });
  mergeStatic(still, { deep: true });
  const puma = makePuma(PROWL);
  g.add(puma.group);
  return { g, places, seats, update: prowl(puma, area) };
}
