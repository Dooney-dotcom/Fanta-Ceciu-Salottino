import * as THREE from 'three';
import { std, flat, mesh, G, canvasTexture, mergeStatic } from './toon.js';
import { grid } from './sculpt.js';
import { heading } from './studio.js';
import { glowMap } from './luminarie.js';

// La torre del cantiere: una casa di bambola aperta davanti, su un'isola di terra sospesa fra le nuvole. Un'area per piano, unite dal montacarichi.
// Più si sale più è tardi: mattina nel piazzale, notte sul tetto.
const H = 8; // da un piano all'altro
export const rnd = (i) => (((Math.sin(i * 127.1 + 3.7) * 43758.5453) % 1) + 1) % 1;

/** y, z = dove sta l'origine dell'area; x0…z1 = dove si cammina, rispetto all'origine; cam = [altezza e distanza della camera, altezza dello sguardo]. */
const storey = (n, cam = [5, 13.6, 2.3]) => ({ n, y: n * H, z: -13, x0: -12.4, x1: 12.4, z0: -4, z1: 3.9, cam, blocks: [] });
export const AREAS = {
  tetto: storey(4, [4.4, 14.6, 3.5]),
  consiglio: storey(3),
  progetto: storey(2),
  sogni: storey(1),
  piazzale: { n: 0, y: 0, z: 0, x0: -17, x1: 17, z0: -7, z1: 9, cam: [6.6, 14, 1.9], blocks: [] },
  fondamenta: { n: -1, y: -10, z: 0, x0: -15.4, x1: 13, z0: -6.9, z1: 7.2, cam: [4.8, 13, 2.2], blocks: [] },
  archivio: { n: -2, y: -80, z: 0, x0: -18.7, x1: 18.7, z0: -6.5, z1: 7, cam: [4.8, 12.6, 2.5], blocks: [], hidden: true, door: [-13, -7.7] }, // fuori dal montacarichi e dalla vista: ci si passa in dissolvenza
};
/** Aggiunge un ingombro a un'area, in coordinate dell'area. */
export const blocker = (area) => (x, z, w, d) => { const b = { x, z: z + area.z, w, d }; area.blocks.push(b); return b; };

export const HOIST = { x: -14.7, z: -9.6 };
/** Dove si sale e si scende dal montacarichi. */
export const landing = (a) => (a.z ? { x: -11.9, z: HOIST.z } : { x: HOIST.x, z: -6.8 });

const CONCRETE = std(0xb9b6ae, 0.9);
const DARK = std(0x8d8b86, 0.95);
const YELLOW = std(0xffc62e, 0.5);
const STEEL = std(0xd8dde2, 0.45, 0.35);
const RUST = std(0x8a4a30, 0.9);

export const sign = (w, h, text, { bg = '#0f1b3d', fg = '#ffffff', size = h * 0.62, frame = true } = {}) => canvasTexture(w, h, (g) => {
  g.fillStyle = bg;
  g.fillRect(0, 0, w, h);
  g.strokeStyle = g.fillStyle = fg;
  g.lineWidth = h * 0.05;
  if (frame) g.strokeRect(h * 0.07, h * 0.07, w - h * 0.14, h - h * 0.14);
  g.font = heading(size);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  text.split('\n').forEach((line, i, all) => g.fillText(line, w / 2, h * 0.54 + (i - (all.length - 1) / 2) * size * 1.02, w - h * 0.4));
});
export const plate = (parent, tex, w, h, pos, rot) => mesh(parent, new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }), { pos, rot, shadow: false });

// --- cielo ------------------------------------------------------------------------------
// un'atmosfera per altezza: cielo in alto e all'orizzonte, sole, quanta luce, stelle
const MOODS = [
  { y: -80, top: 0x120a0c, low: 0x1c1014, sun: 0xffd9b0, light: 0.36, env: 0.4, stars: 0 },
  { y: -10, top: 0x071a20, low: 0x0d2b31, sun: 0xa8ece2, light: 0.42, env: 0.42, stars: 0 },
  { y: -3, top: 0x4fa5ea, low: 0xd3ecff, sun: 0xfff6e8, light: 0.9, env: 0.9, stars: 0 },
  { y: 0, top: 0x4fa5ea, low: 0xd8efff, sun: 0xfff6e8, light: 1, env: 1, stars: 0 },
  { y: 8, top: 0x7f8fe6, low: 0xffd9ec, sun: 0xffe3f2, light: 0.74, env: 0.86, stars: 0 },
  { y: 16, top: 0x5f8fd8, low: 0xffe2a8, sun: 0xfff0d2, light: 0.86, env: 0.82, stars: 0 },
  { y: 24, top: 0x4a3a8c, low: 0xff9660, sun: 0xffbd86, light: 0.8, env: 0.6, stars: 0.15 },
  { y: 32, top: 0x060a28, low: 0x4a3a86, sun: 0xa9bcff, light: 0.42, env: 0.42, stars: 1 },
].map((m) => ({ ...m, top: new THREE.Color(m.top), low: new THREE.Color(m.low), sun: new THREE.Color(m.sun) }));

function makeSky(scene) {
  const uniforms = { top: { value: new THREE.Color() }, low: { value: new THREE.Color() } };
  const dome = mesh(scene, new THREE.SphereGeometry(230, 32, 24), new THREE.ShaderMaterial({
    uniforms, side: THREE.BackSide, depthWrite: false, fog: false,
    vertexShader: 'varying vec3 d; void main() { d = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `varying vec3 d; uniform vec3 top, low;
      void main() { gl_FragColor = vec4(mix(low, top, pow(clamp(d.y * 2.2 + 0.1, 0.0, 1.0), 0.75)), 1.0);
      #include <colorspace_fragment>
      }`,
  }), { shadow: false });
  dome.renderOrder = -2;
  dome.frustumCulled = false;
  const p = [];
  for (let i = 0; i < 700; i++) {
    const [a, h] = [rnd(i) * Math.PI * 2, rnd(i + 900) ** 1.4 * 1.3];
    p.push(Math.cos(a) * Math.cos(h) * 220, Math.sin(h) * 220, Math.sin(a) * Math.cos(h) * 220);
  }
  const stars = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(p, 3)),
    new THREE.PointsMaterial({ color: 0xfff6dc, size: 2.6, sizeAttenuation: false, transparent: true, depthWrite: false, fog: false, toneMapped: false }));
  stars.frustumCulled = false;
  dome.add(stars);
  const m = {};
  /** Porta cielo e luci all'altezza y. */
  return (y, camera, dim, fog) => {
    const i = Math.max(1, MOODS.findIndex((x) => x.y >= y));
    const [a, b] = [MOODS[i - 1] ?? MOODS[0], y > 32 ? MOODS.at(-1) : MOODS[i]];
    const k = y > 32 ? 1 : THREE.MathUtils.smoothstep(y, a.y, b.y);
    for (const c of ['top', 'low']) uniforms[c].value.lerpColors(a[c], b[c], k);
    for (const c of ['light', 'env', 'stars']) m[c] = a[c] + (b[c] - a[c]) * k;
    dome.position.copy(camera.position);
    stars.material.opacity = m.stars;
    stars.visible = m.stars > 0.01;
    dim(m.env);
    dim.sun.color.lerpColors(a.sun, b.sun, k);
    dim.sun.intensity = 2.1 * m.light;
    fog.color.copy(uniforms.low.value);
    return m;
  };
}

/** Quello che si vede in lontananza: monti, mare di nuvole, la luna e le isole degli altri. */
function backdrop(scene) {
  const far = new THREE.Group();
  scene.add(far);
  const still = new THREE.Group();
  far.add(still);
  for (const [x, z, h] of [[-92, -100, 62], [-58, -112, 80], [-24, -122, 66], [14, -118, 84], [50, -108, 70], [90, -98, 60], [-112, -60, 44], [112, -56, 46]]) {
    mesh(still, new THREE.ConeGeometry(h * 0.62, h, 7), std(0x8296b8, 1), { pos: [x, h / 2 - 34, z], rot: [0, x, 0], shadow: false });
    mesh(still, new THREE.ConeGeometry(h * 0.205, h * 0.33, 7), std(0xffffff, 1), { pos: [x, h * 0.835 - 33.9, z], rot: [0, x, 0], shadow: false });
  }
  // le nuvole: un mare sotto l'isola e qualche batuffolo a mezz'aria
  const N = 230;
  const clouds = new THREE.InstancedMesh(G.sphere(1, 16, 10), std(0xffffff, 1), N);
  const o = new THREE.Object3D();
  for (let i = 0; i < N; i++) {
    const sea = i < 150;
    const puff = Math.floor((i - 150) / 8); // otto palle per batuffolo
    const s = sea ? 9 + rnd(i) * 9 : 1.6 + rnd(i) * 1.9;
    if (sea) o.position.set((rnd(i + 40) - 0.5) * 250, -30 + rnd(i + 80) * 6, -26 - rnd(i + 120) * 92);
    else o.position.set((puff % 2 ? 1 : -1) * (24 + rnd(puff) * 34) + (rnd(i + 7) - 0.5) * 9, 2 + puff * 4.4 + rnd(i + 9) * 1.5, -30 - rnd(puff + 5) * 34);
    o.scale.set(s * 1.3, s * (sea ? 0.5 : 0.62), s);
    o.updateMatrix();
    clouds.setMatrixAt(i, o.matrix);
  }
  clouds.frustumCulled = false;
  far.add(clouds);
  mesh(far, G.sphere(6, 40, 24), new THREE.MeshBasicMaterial({ color: 0xfff3cf, fog: false, toneMapped: false }), { pos: [-46, 58, -150], shadow: false });
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowMap(), color: 0xfff0c0, transparent: true, opacity: 0.5, depthWrite: false, fog: false, blending: THREE.AdditiveBlending }));
  halo.position.set(-46, 58, -149);
  halo.scale.setScalar(46);
  far.add(halo);

  // le isole degli altri, piccole e lontane: castello, paese in festa, spiaggia col faro, forma di formaggio
  const isle = (x, y, z, top) => {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    still.add(g);
    mesh(g, G.cyl(6, 6.2, 1, 24), std(top, 1), { shadow: false });
    mesh(g, new THREE.ConeGeometry(6, 9, 9), std(0x7a5a48, 1), { pos: [0, -5, 0], rot: [Math.PI, 0, 0], shadow: false });
    return g;
  };
  const window_ = flat(0xffd27a);
  const far_ = { shadow: false };
  const castle = isle(-34, 21, -58, 0x7ba05a);
  for (const [x, h] of [[-3, 5], [3, 5], [0, 8]]) {
    mesh(castle, G.cyl(1, 1.1, h, 14), std(0xd9bd8c, 1), { pos: [x, h / 2, 0], ...far_ });
    mesh(castle, new THREE.ConeGeometry(1.4, 1.8, 14), std(0xc05a3a, 1), { pos: [x, h + 0.9, 0], ...far_ });
    mesh(castle, G.rbox(0.4, 0.7, 0.1, 0.02), window_, { pos: [x, h - 1.2, 1.02], ...far_ });
  }
  mesh(castle, G.rbox(6, 3, 1.2, 0.05), std(0xd9bd8c, 1), { pos: [0, 1.5, 0], ...far_ });
  const town = isle(36, 23, -60, 0xe0cba6);
  for (let i = 0; i < 9; i++) {
    const [x, h] = [-4 + (i % 5) * 2, 1.5 + rnd(i) * 1.8];
    mesh(town, G.rbox(1.7, h, 1.7, 0.05), std(0xf3e9d8, 1), { pos: [x, h / 2 + 0.4, i > 4 ? 1.6 : -1.4], ...far_ });
    mesh(town, G.rbox(0.35, 0.5, 0.1, 0.02), window_, { pos: [x, h / 2 + 0.5, i > 4 ? 2.47 : -0.53], ...far_ });
  }
  for (const [r, c] of [[2.7, 0xffc93a], [2.1, 0xff5a4a], [1.5, 0x59b8ff]]) mesh(town, G.torus(r, 0.13), flat(c), { pos: [0, 6.4, -1.4], ...far_ });
  const beach = isle(-13, 11, -76, 0xf2dfae);
  mesh(beach, G.cyl(0.8, 1.2, 7, 16), std(0xffffff, 1), { pos: [2, 3.5, 0], ...far_ });
  for (const y of [1.4, 3.9]) mesh(beach, G.cyl(1.05 - y * 0.04, 1.12 - y * 0.04, 1.2, 16), std(0xc8202f, 1), { pos: [2, y, 0], ...far_ });
  mesh(beach, G.sphere(0.8, 16, 12), window_, { pos: [2, 7.4, 0], ...far_ });
  mesh(beach, new THREE.ConeGeometry(2, 0.9, 12), std(0x2f6fd0, 1), { pos: [-2.4, 2.8, 1], ...far_ });
  mesh(beach, G.cyl(0.08, 0.08, 2.6, 8), std(0xffffff, 1), { pos: [-2.4, 1.5, 1], ...far_ });
  const cheese = isle(17, 13, -80, 0x9a7a5a);
  mesh(cheese, new THREE.CylinderGeometry(4.4, 4.4, 3.2, 28, 1, false, 0.5, 5), std(0xffcf4a, 0.9), { pos: [0, 2, 0], ...far_ });
  for (const [x, y] of [[-1.6, 2.4], [0.9, 1.4], [1.8, 2.9]]) mesh(cheese, G.sphere(0.6, 16, 12), std(0xd9992a, 1), { pos: [x, y, 4], scale: [1, 1, 0.35], ...far_ });
  mergeStatic(still, { deep: true });
  return (t) => { clouds.position.x = Math.sin(t * 0.02) * 6; };
}

// --- l'isola ------------------------------------------------------------------------------
const ISLE = { w: 21.5, front: 10.9, back: -21, deep: 13.4 };

/** La terra tagliata: strati, sassi, radici e quello che ci è finito dentro. */
const strata = () => canvasTexture(2048, 640, (g, w, h) => {
  const bands = ['#7a5638', '#8d6443', '#6d4d3a', '#5b4238', '#4a3a3a', '#3b3238'];
  bands.forEach((c, i) => {
    g.fillStyle = c;
    g.beginPath();
    g.moveTo(0, h);
    for (let x = 0; x <= w; x += 32) g.lineTo(x, (i / bands.length) * h + (i ? Math.sin(x * 0.006 + i * 2) * 16 + Math.sin(x * 0.017 + i) * 7 : 0));
    g.lineTo(w, h);
    g.fill();
  });
  for (let i = 0; i < 260; i++) {
    g.fillStyle = ['rgba(255,226,180,.16)', 'rgba(30,16,14,.2)', 'rgba(190,180,170,.35)'][i % 3];
    g.beginPath();
    g.ellipse(rnd(i) * w, 20 + rnd(i + 300) * h, 5 + rnd(i + 5) * 17, 4 + rnd(i + 8) * 9, rnd(i) * 3, 0, 7);
    g.fill();
  }
  g.strokeStyle = 'rgba(60,34,20,.55)';
  for (let i = 0; i < 26; i++) { // radici
    let [x, y] = [rnd(i + 50) * w, 0];
    g.lineWidth = 7;
    for (let k = 0; k < 5; k++) {
      g.beginPath();
      g.moveTo(x, y);
      x += (rnd(i * 9 + k) - 0.5) * 44;
      y += 12 + rnd(i * 7 + k) * 18;
      g.lineTo(x, y);
      g.stroke();
      g.lineWidth *= 0.7;
    }
  }
  const ball = (x, y, r) => { // palloni fossili
    g.fillStyle = '#cdbfa6';
    g.beginPath();
    g.arc(x, y, r, 0, 7);
    g.fill();
    g.fillStyle = '#54453f';
    for (let k = 0; k < 6; k++) {
      const [a, q] = [k ? (k / 5) * Math.PI * 2 : 0, k ? r * 0.72 : 0];
      g.beginPath();
      for (let j = 0; j < 5; j++) g.lineTo(x + Math.cos(a) * q + Math.cos(j * 1.257) * r * 0.26, y + Math.sin(a) * q + Math.sin(j * 1.257) * r * 0.26);
      g.fill();
    }
  };
  ball(150, 330, 40);
  ball(1890, 210, 34);
  ball(1960, 470, 46);
  g.strokeStyle = '#d8c6a4';
  g.lineWidth = 9;
  g.beginPath(); // un'ammonite
  for (let a = 0; a < 19; a += 0.2) g.lineTo(110 + Math.cos(a) * a * 2.6, 520 + Math.sin(a) * a * 2.6);
  g.stroke();
});

function island(parent) {
  const { w, front, back, deep } = ISLE;
  // la terra si ferma sotto il prato (-0.3): a filo del piazzale le due superfici sfarfallerebbero
  const cut = new THREE.Shape([[-w, -0.3], [-w, -deep], [w, -deep], [w, -0.3]].map(([x, y]) => new THREE.Vector2(x, y)));
  const hole = [];
  for (let i = 0; i <= 40; i++) { // la bocca della grotta: una volta bassa e irregolare
    const a = Math.PI * (1 - i / 40);
    hole.push(new THREE.Vector2(-1 + Math.sign(Math.cos(a)) * Math.abs(Math.cos(a)) ** 0.45 * 16.2, -10 + Math.abs(Math.sin(a)) ** 0.5 * (8 + Math.sin(i * 1.7) * 0.35)));
  }
  hole.push(new THREE.Vector2(15.2, -10.6), new THREE.Vector2(-17.2, -10.6));
  cut.holes.push(new THREE.Path(hole));
  const map = strata();
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(1 / (2 * w), 1 / deep);
  map.offset.set(0.5, 1);
  const earth = new THREE.MeshStandardMaterial({ map, roughness: 1 });
  mesh(parent, new THREE.ExtrudeGeometry(cut, { depth: 1.1, bevelEnabled: false }), [earth, std(0x5b4238, 1)], { pos: [0, 0, front - 1.1], shadow: false }).userData.keep = true;
  const side = std(0x5f4537, 1);
  for (const s of [-1, 1]) mesh(parent, G.rbox(0.6, deep - 0.3, front - back, 0.1), side, { pos: [s * (w - 0.3), -deep / 2 - 0.15, (front + back) / 2], shadow: false });
  mesh(parent, G.rbox(2 * w, deep - 0.3, 0.6, 0.1), side, { pos: [0, -deep / 2 - 0.15, back], shadow: false });
  for (let i = 0; i < 26; i++) { // sotto, la roccia pende
    const [x, z, r] = [(rnd(i) - 0.5) * 2 * (w - 4), back + 4 + rnd(i + 60) * (front - back - 6), 3 + rnd(i + 30) * 3];
    const h = r * (1.6 + rnd(i + 9)) * (1.4 - Math.abs(x) / w);
    mesh(parent, new THREE.ConeGeometry(r, h, 7), std(i % 2 ? 0x54403a : 0x46363a, 1), { pos: [x, -deep - h / 2, z], rot: [Math.PI, i, 0], shadow: false });
  }
  mesh(parent, G.rbox(2 * w, 0.4, front - back, 0.1), std(0x4a3a3a, 1), { pos: [0, -deep, (front + back) / 2], shadow: false });
  // il prato: un orlo d'erba che sporge
  mesh(parent, G.rbox(2 * w + 0.7, 0.42, front - back + 0.7, 0.2), std(0x7fb765, 1), { pos: [0, -0.24, (front + back) / 2] }).castShadow = false;
  for (let i = 0; i < 60; i++) mesh(parent, new THREE.ConeGeometry(0.22 + rnd(i) * 0.2, 0.6 + rnd(i + 3) * 0.5, 7), std(i % 2 ? 0x6faa57 : 0x86c06b, 1), { pos: [-w + (i / 59) * 2 * w, -0.45, front + 0.3], rot: [Math.PI, 0, 0], shadow: false });
}

// --- i piani ------------------------------------------------------------------------------
const hazard = () => canvasTexture(256, 32, (g, w, h) => {
  g.fillStyle = '#ffc62e';
  g.fillRect(0, 0, w, h);
  g.fillStyle = '#26232b';
  for (let x = -32; x < w; x += 64) { g.beginPath(); g.moveTo(x, h); g.lineTo(x + 32, h); g.lineTo(x + 64, 0); g.lineTo(x + 32, 0); g.fill(); }
}, { repeat: [3, 1] });

/** Solette, pilastri, ferri, ponteggio di lato e reti. names = nome di ogni area. */
function skeleton(parent, names) {
  const stripe = new THREE.MeshBasicMaterial({ map: hazard() });
  for (const a of Object.values(AREAS)) {
    if (a.n < 1) continue;
    mesh(parent, G.rbox(26.4, 0.5, 10.2, 0.05), CONCRETE, { pos: [0, a.y - 0.26, -13.4], shadow: false, receive: true });
    for (const s of [-1, 1]) mesh(parent, new THREE.PlaneGeometry(4.4, 0.44), stripe, { pos: [s * 10.9, a.y - 0.26, -8.27], shadow: false });
    plate(parent, sign(1536, 56, `${a.n}   ${names[a.id]}`.toUpperCase(), { bg: '#26232b', fg: '#ffc62e', size: 40, frame: false }), 12, 0.44, [0, a.y - 0.26, -8.26]);
    for (const x of [-12.7, -4.3, 4.3, 12.7]) mesh(parent, G.rbox(0.62, H - 0.4, 0.62, 0.05), a.n === 1 ? CONCRETE : DARK, { pos: [x, a.y - H / 2 - 0.2, -18.3], shadow: false });
    mesh(parent, G.rbox(0.62, H - 0.4, 0.62, 0.05), CONCRETE, { pos: [12.75, a.y - H / 2 - 0.2, -8.7], shadow: false });
  }
  // ponteggio a destra, con le tavole e la rete verde
  const net = new THREE.MeshStandardMaterial({ color: 0x3fae6a, transparent: true, opacity: 0.42, side: THREE.DoubleSide, roughness: 1, depthWrite: false });
  for (const z of [-17.6, -13, -8.6]) for (const x of [13.9, 15.3]) mesh(parent, G.cyl(0.055, 0.055, 33.4, 8), STEEL, { pos: [x, 16.7, z], shadow: false });
  for (let y = 2.6; y < 33; y += 2.67) {
    mesh(parent, G.rbox(1.4, 0.08, 9.4, 0.02), std(0xb98246, 0.8), { pos: [14.6, y, -13.1], shadow: false });
    for (const x of [13.9, 15.3]) mesh(parent, G.cyl(0.035, 0.035, 9.2, 6), STEEL, { pos: [x, y + 0.95, -13.1], rot: [Math.PI / 2, 0, 0], shadow: false });
    mesh(parent, G.cyl(0.03, 0.03, 3, 6), STEEL, { pos: [14.6, y + 1.3, -8.6], rot: [0, 0, (Math.round(y / 2.67) % 2 ? 1 : -1) * 0.5], shadow: false });
  }
  mesh(parent, new THREE.PlaneGeometry(9.4, 15), net, { pos: [15.45, 24, -13.1], rot: [0, Math.PI / 2, 0], shadow: false });
}

/** Il montacarichi: traliccio fisso e gabbia che va su e giù (cage.position.y). */
function hoist(parent, still) {
  const { x, z } = HOIST;
  for (const a of [-0.32, 0.32]) for (const b of [-0.32, 0.32]) mesh(still, G.rbox(0.09, 47, 0.09, 0.02), YELLOW, { pos: [x + a, 13, z - 1.75 + b], shadow: false });
  for (let i = 0; i < 52; i++) for (const b of [-0.32, 0.32]) mesh(still, G.rbox(0.06, 1.05, 0.05, 0.02), YELLOW, { pos: [x, -10 + i * 0.9, z - 1.75 + b], rot: [0, 0, (i % 2 ? 1 : -1) * 0.65], shadow: false });
  const cage = new THREE.Group();
  cage.position.set(x, 0, z);
  parent.add(cage);
  mesh(cage, G.rbox(2.5, 0.14, 2.5, 0.03), std(0x6a7078, 0.6, 0.3), { pos: [0, 0.02, 0] });
  mesh(cage, G.rbox(2.6, 0.16, 2.6, 0.05), YELLOW, { pos: [0, 3.5, 0] });
  for (const a of [-1.2, 1.2]) for (const b of [-1.2, 1.2]) mesh(cage, G.rbox(0.1, 3.5, 0.1, 0.02), YELLOW, { pos: [a, 1.75, b] });
  for (const y of [0.55, 1.1]) for (const [px, pz, w, d] of [[-1.2, 0, 0.05, 2.4], [0, -1.2, 2.4, 0.05]]) mesh(cage, G.rbox(w, 0.06, d, 0.02), YELLOW, { pos: [px, y, pz] });
  plate(cage, sign(256, 256, '↕', { bg: '#26232b', fg: '#ffc62e', size: 190 }), 0.62, 0.62, [0.75, 2.95, 1.27]);
  mesh(cage, G.sphere(0.13, 16, 12), flat(0xff7a2a), { pos: [0, 3.68, 0], shadow: false });
  mesh(cage, G.cyl(0.03, 0.03, 1, 6), std(0x33343c), { pos: [0, 4, 0], shadow: false });
  mergeStatic(cage);
  return cage;
}

/** Gru sul tetto: la torre a destra, il braccio verso sinistra; ball = pallone-demolitore, che scorre lungo il braccio e oscilla. */
function crane(roof, still, ballMap) {
  const truss = (to, len, vertical) => {
    for (const a of [-0.36, 0.36]) for (const b of [-0.36, 0.36]) mesh(to, G.rbox(vertical ? 0.12 : len, vertical ? len : 0.12, 0.12, 0.02), YELLOW, { pos: vertical ? [a, len / 2, b] : [-len / 2, a, b] });
    for (let i = 0; i < len / 0.9; i++) for (const b of [-0.36, 0.36]) mesh(to, G.rbox(0.08, 1.12, 0.07, 0.02), YELLOW, { pos: vertical ? [0, i * 0.9 + 0.45, b] : [-i * 0.9 - 0.45, 0, b], rot: [0, 0, (i % 2 ? 1 : -1) * 0.7] });
  };
  const g = new THREE.Group();
  g.position.set(10.4, 0, -3.3);
  still.add(g);
  mesh(g, G.rbox(2.4, 0.6, 2.2, 0.06), CONCRETE, { pos: [0, 0.3, 0] });
  truss(g, 10, true);
  const arm = new THREE.Group();
  arm.position.set(0, 10.3, 0);
  g.add(arm);
  truss(arm, 21, false);
  mesh(arm, G.rbox(1.5, 1.6, 1.4, 0.12), std(0xffffff, 0.5), { pos: [-1.1, -0.9, 0.9] });
  mesh(arm, G.rbox(1.2, 0.8, 0.06, 0.03), std(0x7fc4ea, 0.15, 0.2), { pos: [-1.1, -0.75, 1.62] });
  mesh(arm, G.rbox(3.4, 0.4, 0.7, 0.05), YELLOW, { pos: [1.7, 0, 0] });
  mesh(arm, G.rbox(1.2, 1.5, 1.1, 0.08), DARK, { pos: [3, -0.5, 0] });
  for (const [x, y] of [[-20.6, 0.5], [0, 2.6]]) mesh(arm, G.sphere(0.16, 14, 10), flat(0xff4a3a), { pos: [x, y, 0], shadow: false });
  mesh(arm, G.rbox(0.14, 2.6, 0.14, 0.02), YELLOW, { pos: [0, 1.3, 0] });
  for (const [x, len, a] of [[-6.5, 13.1, 0.19], [1.5, 3.6, -0.72]]) mesh(arm, G.cyl(0.03, 0.03, len, 6), std(0x33343c), { pos: [x, 1.45, 0], rot: [0, 0, Math.PI / 2 + a] });

  const ball = new THREE.Group(); // il perno sta sul braccio: ruotandolo su x il pallone va avanti e indietro
  ball.position.set(4.4, 10, -1.3);
  roof.add(ball);
  mesh(ball, G.rbox(0.6, 0.3, 1.2, 0.05), std(0x33343c, 0.6), { pos: [0, 0, -0.8] });
  mesh(ball, G.cyl(0.035, 0.035, 6.1, 8), std(0x33343c), { pos: [0, -3.05, 0] });
  mesh(ball, G.sphere(0.95, 36, 24), new THREE.MeshStandardMaterial({ map: ballMap, roughness: 0.35, metalness: 0.25 }), { pos: [0, -6.9, 0] });
  mergeStatic(ball);
  return ball;
}

/** Il calendario di pietra sul tetto: tre lastre (labels = [titolo, testo]) che il pallone butta giù. */
function calendar(roof, still, title, labels) {
  const [X, Z, W] = [-0.4, -3.1, 2.3];
  const stone = std(0x9a94a6, 0.95);
  mesh(still, G.rbox(W * 3 + 1.2, 0.7, 1.2, 0.08), stone, { pos: [X, 0.35, Z] });
  mesh(still, G.rbox(W * 3 + 1.2, 1, 0.9, 0.08), stone, { pos: [X, 5.2, Z] });
  for (const s of [-1, 1]) mesh(still, G.rbox(0.6, 5.4, 0.9, 0.08), stone, { pos: [X + s * (W * 1.5 + 0.3), 2.7, Z] });
  plate(still, sign(1024, 120, title, { bg: '#c8202f', frame: false }), W * 3, 0.8, [X, 5.2, Z + 0.47]);
  for (let i = 0; i < 9; i++) mesh(still, G.torus(0.14, 0.04), STEEL, { pos: [X - 3.2 + i * 0.8, 4.72, Z + 0.45], rot: [0, Math.PI / 2, 0] });
  const slabs = labels.map(([head, text], i) => {
    const map = canvasTexture(384, 640, (g, w, h) => {
      g.fillStyle = '#efe6d2';
      g.fillRect(0, 0, w, h);
      g.fillStyle = '#c8202f';
      g.fillRect(0, 0, w, 130);
      g.textAlign = 'center';
      g.fillStyle = '#fff';
      g.font = heading(84);
      g.fillText(head, w / 2, 96, w - 40);
      g.fillStyle = '#26232b';
      g.font = heading(230);
      g.fillText('3-3', w / 2, 400, w - 40);
      g.font = heading(52);
      g.fillText(text, w / 2, 540, w - 40);
    });
    const face = new THREE.MeshStandardMaterial({ map, roughness: 0.9 });
    const x = X + (i - 1) * W;
    const pieces = [];
    for (let r = 0; r < 4; r++) for (let c = 0; c < 3; c++) { // già a pezzi, ma combaciano
      const geo = new THREE.BoxGeometry(W / 3 - 0.004, 1, 0.34);
      const uv = geo.attributes.uv;
      for (let k = 0; k < uv.count; k++) uv.setXY(k, (c + uv.getX(k)) / 3, (r + uv.getY(k)) / 4);
      const m = mesh(roof, geo, face);
      const home = new THREE.Vector3(x + ((c - 1) * W) / 3, 1.2 + r, Z);
      const n = i * 12 + r * 3 + c;
      pieces.push({ m, home, v: new THREE.Vector3((rnd(n) - 0.5) * 7, 1.5 + rnd(n + 40) * 5, -5 - rnd(n + 80) * 7), spin: new THREE.Vector3(rnd(n + 1) * 8, rnd(n + 2) * 8, rnd(n + 3) * 8) });
    }
    return { x, pieces, hitAt: null };
  });
  return { slabs, z: Z, update(t) {
    for (const s of slabs) for (const { m, home, v, spin } of s.pieces) {
      const dt = s.hitAt === null ? 0 : t - s.hitAt;
      m.visible = dt < 3.5;
      m.position.copy(home).addScaledVector(v, dt);
      m.position.y -= 7 * dt * dt;
      m.rotation.set(spin.x * dt, spin.y * dt, spin.z * dt);
    }
  } };
}

/** Un piano vuoto: gruppo con l'origine al posto giusto. */
function room(scene, id) {
  const g = new THREE.Group();
  g.position.set(0, AREAS[id].y, AREAS[id].z);
  scene.add(g);
  const still = new THREE.Group();
  g.add(still);
  return { g, still };
}

/** Il tetto: gru, calendario, ferri che escono, neve negli angoli e lucine. */
function buildRoof(scene, content, ballMap) {
  const { g, still } = room(scene, 'tetto');
  const block = blocker(AREAS.tetto);
  mesh(still, new THREE.PlaneGeometry(26, 9.8), new THREE.MeshStandardMaterial({ roughness: 0.95, map: canvasTexture(1024, 384, (c, w, h) => {
    c.fillStyle = '#a9a7a8';
    c.fillRect(0, 0, w, h);
    c.strokeStyle = 'rgba(60,60,80,.35)';
    c.lineWidth = 3;
    for (let x = 0; x < w; x += 128) c.strokeRect(x, 0, 128, h / 2), c.strokeRect(x + 64, h / 2, 128, h / 2);
    c.strokeStyle = '#ffc62e';
    c.lineWidth = 9;
    c.beginPath(); // la piazzola
    c.arc(w * 0.485, h * 0.66, 88, 0, 7);
    c.stroke();
    for (let i = 0; i < 130; i++) { c.fillStyle = i % 2 ? 'rgba(255,255,255,.14)' : 'rgba(40,40,70,.1)'; c.beginPath(); c.ellipse(rnd(i) * w, rnd(i + 50) * h, 8 + rnd(i + 3) * 40, 5 + rnd(i + 4) * 12, 0, 0, 7); c.fill(); }
  }) }), { rot: [-Math.PI / 2, 0, 0], pos: [0, 0.01, -0.4], shadow: false, receive: true });
  for (let i = 0; i < 18; i++) for (const z of [-5, -4.7]) mesh(still, G.cyl(0.035, 0.035, 0.8 + rnd(i) * 0.7, 6), RUST, { pos: [-12.6 + i * 1.48, 0.5, z] });
  for (const [x, z, s] of [[-12, -4.2, 1.2], [12.2, -0.6, 1], [12.3, 3.6, 0.8], [6.6, -4.6, 0.9], [-7, -4.8, 0.8]]) mesh(still, G.sphere(1, 24, 12), std(0xf6faff, 1), { pos: [x, 0, z], scale: [s * 1.5, s * 0.4, s] });
  for (const z of [-4.6, 4.3]) mesh(still, G.cyl(0.05, 0.05, 3.2, 8), STEEL, { pos: [12.8, 1.6, z] });
  const ball = crane(g, still, ballMap);
  const cal = calendar(g, still, content.crane.title, content.crane.slabs);
  block(10.4, -3.3, 2.6, 2.4);
  block(-0.4, -3.1, 8.2, 1.4);
  // festoni di lampadine dal calendario alla gru e al montacarichi
  const bulbs = [0xffd36a, 0xff7a5a, 0x8fe0ff];
  for (const [a, b, dip] of [[[-4.6, 5.6, -2.8], [-12.4, 5, -1], 1.3], [[3.8, 5.6, -2.8], [9.9, 6.4, -2.6], 1.1], [[-12.4, 5, -1], [-12.4, 4.4, 4], 0.7]]) for (let i = 0; i <= 12; i++) {
    const k = i / 12;
    mesh(still, G.sphere(0.09, 12, 8), flat(bulbs[i % 3]), { pos: [0, 1, 2].map((q) => a[q] + (b[q] - a[q]) * k - (q === 1 ? dip * 4 * k * (1 - k) : 0)), shadow: false });
  }
  mesh(still, G.cyl(0.06, 0.06, 5, 8), STEEL, { pos: [-12.4, 2.5, -1] });
  mesh(still, G.cyl(0.06, 0.06, 4.4, 8), STEEL, { pos: [-12.4, 2.2, 4] });
  mergeStatic(still, { deep: true });
  return { g, ball, cal };
}

/** Tutto quello che regge il cantiere. Ritorna cage, sky, roof e update(t). */
export function buildTower(scene, content, ballMap) {
  const names = {};
  for (const [id, a] of Object.entries(AREAS)) a.id = id;
  for (const f of content.floors) names[f.id] = f.name;
  const still = new THREE.Group();
  scene.add(still);
  island(still);
  skeleton(still, names);
  const cage = hoist(scene, still);
  // l'insegna, sul fronte del primo piano
  plate(still, sign(1536, 170, content.title.toUpperCase(), { bg: '#c8202f' }), 13, 1.44, [0, 6.7, -8.1]);
  mesh(still, G.rbox(13.3, 1.7, 0.16, 0.05), std(0x26232b, 0.7), { pos: [0, 6.7, -8.2], shadow: false });
  mergeStatic(still, { deep: true });
  const drift = backdrop(scene);
  return { cage, sky: makeSky(scene), roof: buildRoof(scene, content, ballMap), update: drift, room: (id) => room(scene, id) };
}

/** Parete di roccia o di stoffa: griglia mossa, da x0 a x1 e da y0 a y1, che gira attorno alla stanza. */
export const drape = (w, y0, y1, zBack, zFront, wobble, corner = 5) => grid(56, 14, (u, v) => {
  const a = (u - 0.5) * 2;
  const bend = Math.abs(a) ** corner;
  const [n1, n2] = [Math.sin(u * 37 + v * 9), Math.sin(u * 17 - v * 13 + 2)];
  return [Math.sign(a) * Math.abs(a) ** 0.62 * w + n1 * wobble * 0.5, y0 + (y1 - y0) * v, zBack + (zFront - zBack) * bend + n2 * wobble];
});
