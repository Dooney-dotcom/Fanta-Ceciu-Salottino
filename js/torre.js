import * as THREE from 'three';
import { std, flat, vinyl, mesh, G, canvasTexture, mergeStatic } from './toon.js';
import { TOWER } from './forecourt.js';
import { heading } from './studio.js';
import { glow } from './summit.js';
import { at, noise } from './village.js';

// In cima alla torre: sotto lo stadio acceso, intorno la città di notte. Le squadre sono fasci di luce, alti quanto i loro punti.
export const TOP = { x: TOWER.x, y: TOWER.h, z: TOWER.z };
const STONE = std(0xd9cdb8, 0.9);
const BRICK = std(0xa85a42, 0.95);
const STEEL = std(0x8b939f, 0.4, 0.5);
const PHONE = Math.min(innerWidth, innerHeight) < 700;

/** Posti, in ordine di classifica: punti, poi fantapunti. */
export const ranking = (rows) => [...rows].sort((a, b) => b.punti - a.punti || b.fantapunti - a.fantapunti);

/** La classifica se la giornata finisse così: segni = { casa: '1' | 'X' | '2' } per le partite già decise. */
export function whatIf(classifica, partite, segni) {
  const won = {};
  for (const { casa, trasferta } of partite) {
    const s = segni[casa.squadra];
    if (!s) continue;
    won[casa.squadra] = { 1: 3, X: 1, 2: 0 }[s];
    won[trasferta.squadra] = { 1: 0, X: 1, 2: 3 }[s];
  }
  const before = ranking(classifica).map((r) => r.squadra);
  return ranking(classifica.map((r) => ({ ...r, punti: r.punti + (won[r.squadra] ?? 0), guadagno: won[r.squadra] })))
    .map((r, i) => ({ ...r, passo: before.indexOf(r.squadra) - i }));
}

function roof(parent) {
  const g = at(parent, TOP.x, TOP.y, TOP.z);
  const h = TOWER.half + 0.9;
  mesh(g, G.rbox(h * 2, 0.5, h * 2, 0.06), std(0xb59a86, 0.9), { pos: [0, -0.25, 0] });
  for (let i = 0; i < 7; i++) { // i merli: dietro e ai lati, davanti no
    const q = (i - 3) * 1.5;
    mesh(g, G.rbox(0.95, 1.15, 0.5, 0.04), BRICK, { pos: [q, 0.55, -h + 0.3] });
    if (i < 6) for (const s of [-1, 1]) mesh(g, G.rbox(0.5, 1.15, 0.95, 0.04), BRICK, { pos: [s * (h - 0.3), 0.55, q] });
  }
  mesh(g, G.rbox(h * 2, 0.5, 0.56, 0.04), STONE, { pos: [0, 0.25, -h + 0.3] });
  for (const s of [-1, 1]) {
    mesh(g, G.rbox(0.56, 0.5, h * 2, 0.04), STONE, { pos: [s * (h - 0.3), 0.25, 0] });
    mesh(g, G.cyl(0.05, 0.07, 2.6, 8), STEEL, { pos: [s * (h - 0.9), 1.3, -h + 0.9] });
    mesh(g, G.sphere(0.24, 16, 12), flat(0xffe3a8), { pos: [s * (h - 0.9), 2.75, -h + 0.9], shadow: false });
  }
  // il cannocchiale a gettoni
  const scope = at(g, -2.4, 0, -2.2, -0.5);
  mesh(scope, G.cyl(0.13, 0.3, 1.5, 16), std(0x2f6cc4, 0.5), { pos: [0, 0.75, 0] });
  mesh(scope, G.rbox(0.9, 0.62, 1.15, 0.2), vinyl({ color: 0x2f6cc4, roughness: 0.4 }), { pos: [0, 1.75, 0], rot: [0.14, 0, 0] });
  for (const s of [-1, 1]) mesh(scope, G.cyl(0.16, 0.16, 0.12, 18), flat(0x10162c), { pos: [s * 0.22, 1.72, 0.6], rot: [Math.PI / 2, 0, 0], shadow: false });
  // il quadro dei fari, per cambiare sfida dall'alto
  const desk = at(g, 0.4, 0, 2.9, -0.12);
  mesh(desk, G.rbox(1.9, 1, 0.7, 0.08), std(0x3a4158, 0.6), { pos: [0, 0.5, 0] });
  ['#ff5a4a', '#ffd45c', '#5fd0ff', '#6fd88a'].forEach((c, i) => mesh(desk, G.sphere(0.13, 14, 10), flat(new THREE.Color(c).getHex()), { pos: [(i - 1.5) * 0.42, 1.03, 0.1], shadow: false }));
  mergeStatic(g, { deep: true });
  const pole = at(parent, TOP.x + h - 1.2, TOP.y, TOP.z + 1.8);
  mesh(pole, G.cyl(0.05, 0.07, 6, 8), STEEL, { pos: [0, 3, 0] });
  const geo = new THREE.PlaneGeometry(2.4, 1.5, 14, 4).translate(-1.2, 0, 0);
  const flag = mesh(pole, geo, new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.9, map: canvasTexture(160, 100, (c, w, q) => { c.fillStyle = '#1d3a8c'; c.fillRect(0, 0, w / 2, q); c.fillStyle = '#c3302f'; c.fillRect(w / 2, 0, w / 2, q); }) }), { pos: [0, 5.1, 0], shadow: false });
  return (t) => { const p = geo.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) * 2.4 + t * 5) * 0.1 * -p.getX(i)); p.needsUpdate = true; flag.rotation.y = Math.sin(t * 0.4) * 0.15; };
}

/** La città: case con le finestre accese, colli, San Luca in cima col suo portico di luci. */
function town(parent) {
  const windows = canvasTexture(128, 128, (g, w) => { g.fillStyle = '#141a30'; g.fillRect(0, 0, w, w); for (let i = 0; i < 64; i++) { const k = noise(i * 3.3); g.fillStyle = k < 0.45 ? '#1d2440' : k < 0.75 ? '#ffcf86' : k < 0.9 ? '#ffe9bd' : '#9fc4ff'; g.fillRect((i % 8) * 16 + 4, Math.floor(i / 8) * 16 + 4, 7, 9); } });
  const n = PHONE ? 500 : 1100;
  const houses = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), new THREE.MeshBasicMaterial({ map: windows, toneMapped: false }), n);
  const o = new THREE.Object3D();
  const c = new THREE.Color();
  for (let i = 0; i < n; i++) {
    const z = -122 - noise(i) ** 0.8 * 330;
    const x = (noise(i + 0.37) * 2 - 1) * (110 - z * 0.75);
    o.position.set(x, -0.5, z);
    o.scale.set(7 + noise(i + 3) * 9, 4 + noise(i + 7) * 9 + (noise(i + 9) > 0.96 ? 16 : 0), 7 + noise(i + 5) * 8);
    o.rotation.y = noise(Math.floor(x / 60) * 7 + Math.floor(z / 60)) * 1.5;
    o.updateMatrix();
    houses.setMatrixAt(i, o.matrix);
    houses.setColorAt(i, c.setHSL(0.07 + noise(i + 11) * 0.06, 0.4, 0.5 + noise(i + 13) * 0.35));
  }
  parent.add(houses);
  const g = at(parent, 0, 0, 0);
  const red = std(0x6b3a36, 1);
  for (const [x, h, w, lean] of [[118, 62, 7, 0.02], [131, 33, 8, -0.07]]) mesh(g, new THREE.BoxGeometry(w, h, w), new THREE.MeshBasicMaterial({ color: 0x8a5240 }), { pos: [x, h / 2, -250], rot: [0, 0, lean], shadow: false }); // le due torri
  for (const [x, z, r, h] of [[-235, -380, 130, 62], [-170, -440, 120, 44], [-380, -300, 130, 48], [40, -490, 190, 26], [300, -470, 190, 30]]) mesh(g, new THREE.SphereGeometry(1, 32, 16), new THREE.MeshBasicMaterial({ color: 0x1c2447 }), { pos: [x, -6, z], scale: [r, h, r * 0.7], shadow: false });
  const church = at(g, -205, 55, -335);
  mesh(church, G.cyl(9, 10, 9, 20), flat(0xf0a868), { pos: [0, 4, 0], shadow: false });
  mesh(church, G.sphere(7, 20, 12), red, { pos: [0, 9, 0], shadow: false });
  mesh(church, G.cyl(0.8, 1.2, 6, 10), flat(0xffd391), { pos: [0, 17, 0], shadow: false });
  for (let i = 0; i < 46; i++) { const k = i / 45; mesh(g, G.sphere(0.9, 6, 4), flat(0xffcf86), { pos: [-197 + k * 110 + Math.sin(k * 14) * 9, 52 * (1 - k) ** 1.1 + 2, -318 + k * 110], shadow: false }); } // il portico
  mergeStatic(g, { deep: true });
}

const signOf = ({ chi, punti }, rank) => canvasTexture(420, 190, (g, w, h) => {
  g.fillStyle = 'rgba(12,18,40,.9)';
  g.beginPath(); g.roundRect(4, 4, w - 8, h - 8, 34); g.fill();
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillStyle = '#fff'; g.font = heading(80); g.fillText(`${rank}. ${chi}`, w / 2, 68, w - 40);
  g.fillStyle = '#ffd45c'; g.font = heading(58); g.fillText(`${punti} punti`, w / 2, 140);
});

/** I fasci: uno per squadra, alto quanto i punti. set(rows) li fa salire o scendere. */
function beams(parent, classifica) {
  const fade = canvasTexture(4, 128, (g, w, h) => { const s = g.createLinearGradient(0, 0, 0, h); s.addColorStop(0, 'rgba(255,255,255,0)'); s.addColorStop(0.25, 'rgba(255,255,255,.55)'); s.addColorStop(1, 'rgba(255,255,255,.95)'); g.fillStyle = s; g.fillRect(0, 0, w, h); });
  const halo = glow([[0, 'rgba(255,255,255,.9)'], [0.4, 'rgba(255,255,255,.25)'], [1, 'rgba(255,255,255,0)']]);
  const root = at(parent, 0, 0, 0);
  const all = ranking(classifica).map((r, i) => {
    const color = new THREE.Color(r.colori[0]);
    if (color.getHSL({}).l < 0.3) color.set(r.colori[1]); // un fascio nero non si vede
    const g = at(root, -92 + i * 25.5, 0, -168 - (i % 2) * 16);
    const tube = mesh(g, new THREE.CylinderGeometry(1.5, 2.6, 1, 20, 1, true).translate(0, 0.5, 0), new THREE.MeshBasicMaterial({ map: fade, color, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, fog: false }), { shadow: false });
    const pool = new THREE.Sprite(new THREE.SpriteMaterial({ map: halo, color, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    pool.scale.set(26, 15, 1);
    pool.position.y = 9;
    const card = new THREE.Sprite(new THREE.SpriteMaterial({ map: signOf(r, i + 1), transparent: true, depthWrite: false, toneMapped: false, fog: false }));
    card.scale.set(18, 8.14, 1);
    g.add(pool, card);
    return { tube, card, squadra: r.squadra, h: 0, goal: 0 };
  });
  const tall = (punti) => 14 + punti * 1.15;
  const set = (rows) => rows.forEach((r, i) => {
    const b = all.find((q) => q.squadra === r.squadra);
    b.goal = tall(r.punti);
    b.card.material.map.dispose();
    b.card.material.map = signOf(r, i + 1);
  });
  set(ranking(classifica));
  return { set, root, update(t, dt) { for (const b of all) { b.h += (b.goal - b.h) * (1 - Math.exp(-dt * 2.2)); b.tube.scale.y = Math.max(0.1, b.h); b.card.position.y = b.h + 1; b.tube.material.opacity = 0.75 + Math.sin(t * 1.3 + b.goal) * 0.08; } } };
}

export function buildTower(scene, data) {
  const wave = roof(scene);
  town(scene);
  const lights = beams(scene, data.classifica);
  let before = 0;
  return { beams: lights, update(t, here) { const dt = Math.min(0.1, t - before); before = t; lights.root.visible = here === 5; if (here !== 5) return; wave(t); lights.update(t, dt); } };
}
