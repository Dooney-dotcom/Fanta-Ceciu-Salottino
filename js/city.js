import * as THREE from 'three';
import { std, vinyl, soft, flat, mesh, G, canvasTexture, roundRect, mergeStatic } from './toon.js';
import { CAST } from './cast.js';
import { makeCharacter, pint } from './characters.js';
import { GRASS, chart } from './chart.js';
import { isChristmas } from './decor.js';
import { label, plate } from './garden.js';
import { BIG, CITY, DISTRICTS, GATES, LAND, PLACES, SIGHTS, free, ground, noise } from './plan.js';
import { PHONE, houses, portico, trees, works } from './quarters.js';
import { limb } from './sculpt.js';
import { ballTexture, heading, redPhone } from './studio.js';
import { traffic } from './traffic.js';

// La mappa di Bologna, senza pretese di scala. La pianta (dove sta ogni cosa) è in plan.js, il disegno del terreno in chart.js,
// case e alberi in quarters.js, quello che si muove in traffic.js. Qui: monumenti, luoghi del gioco, cartelli e chi passeggia.
const v = (x, y, z) => new THREE.Vector3(x, y, z);
const BRICK = 0xa2482f;
const TILE = 0x9e4a35;
const { crater: CRATER } = SIGHTS;

/** Un pezzo di terreno, mosso dai colli: una maglia ogni cell metri. hole = il rettangolo da lasciare vuoto, dove ce n'è un altro più dettagliato. */
function terrain(scene, area, px, cell, hole) {
  const [w, d] = [area.x1 - area.x0, area.z1 - area.z0];
  const g = new THREE.PlaneGeometry(w, d, Math.round(w / cell), Math.round(d / cell)).rotateX(-Math.PI / 2).translate((area.x0 + area.x1) / 2, 0, (area.z0 + area.z1) / 2);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, ground(p.getX(i), p.getZ(i)));
  g.computeVertexNormals();
  if (hole) {
    const [e, index] = [cell / 2, g.index.array];
    const kept = [];
    for (let i = 0; i < index.length; i += 6) { // due triangoli per cella: il primo vertice è l'angolo a nord-ovest
      const [x, z] = [p.getX(index[i]) + e, p.getZ(index[i]) + e];
      if (x < hole.x0 || x > hole.x1 || z < hole.z0 || z > hole.z1) kept.push(...index.slice(i, i + 6));
    }
    g.setIndex(kept);
  }
  mesh(scene, g, new THREE.MeshStandardMaterial({ map: chart(area, px), roughness: 1 })).castShadow = false;
}

/** Mattoni a vista, per torri e palazzi. */
const bricks = (repeat) => canvasTexture(128, 128, (g, w, h) => {
  g.fillStyle = '#a84c33';
  g.fillRect(0, 0, w, h);
  for (let j = 0; j < 16; j++) for (let i = 0; i < 5; i++) {
    g.fillStyle = ['#b45639', '#9d452e', '#ab4f35', '#943f2a'][Math.floor(noise(i * 17 + j) * 4)];
    g.fillRect(i * 32 - (j % 2) * 16 + 1, j * 8 + 1, 30, 6);
  }
}, { repeat });
const brick = (...repeat) => vinyl({ map: bricks(repeat.map((n) => n * 2)), roughness: 0.9 });
/** File di finestre alte, per i palazzi grandi. */
const windows = () => canvasTexture(256, 128, (g, w, h) => {
  g.fillStyle = '#fff';
  g.fillRect(0, 0, w, h);
  g.fillStyle = 'rgba(70,30,20,.16)';
  g.fillRect(0, 62, w, 4);
  for (let i = 0; i < 9; i++) for (const y of [12, 76]) {
    g.fillStyle = '#6d8f70';
    g.fillRect(8 + i * 28, y, 18, 38);
    g.fillStyle = '#41566b';
    g.fillRect(12 + i * 28, y, 10, 38);
  }
});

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
  const place = (id, turn) => at(SIGHTS[id].x, SIGHTS[id].z, turn);
  const towers = place('towers');
  towers.position.x -= 0.45;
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
  for (const [x, z, h] of [[9.6, -8.6, 1.3], [-3.6, -8.3, 1.1], [8.7, 3.4, 0.9], [-7.2, -1.2, 1.5], [5.3, 9.2, 1.15], [-9.3, 11.5, 1], [15.2, 1.1, 1.2], [3.7, -6.2, 1.6], [-6.4, 9.3, 1.25]].filter(([x, z]) => free(x, z, 0.3))) mesh(at(x, z), G.cyl(0.13, 0.15, h, 4), brick(1, 4), { pos: [0, h / 2, 0], rot: [0, Math.PI / 4, 0] });

  // la basilica incompiuta: marmo sotto, mattoni a gradoni sopra. Nella realtà guarda a nord; qui guarda noi
  const church = place('petronio');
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
  const hall = place('hall');
  mesh(hall, G.rbox(0.5, 0.62, 1.2, 0.02), brick(3, 2), { pos: [0, 0.31, 0] });
  for (let i = 0; i < 7; i++) mesh(hall, G.rbox(0.09, 0.1, 0.1, 0.01), std(BRICK, 0.9), { pos: [0.2, 0.66, -0.54 + i * 0.18] });
  mesh(hall, G.rbox(0.3, 1.25, 0.3, 0.02), brick(1, 3), { pos: [0.05, 0.62, 0.35] });
  mesh(hall, G.cyl(0.11, 0.11, 0.03, 24), cream, { pos: [0.05, 1.05, 0.51], rot: [Math.PI / 2, 0, 0] });
  mesh(hall, G.sphere(0.13, 20, 12), std(0x7d8f86, 0.6), { pos: [0.05, 1.28, 0.35] });
  const fountain = at(-2.1, 1.75);
  mesh(fountain, G.cyl(0.2, 0.23, 0.09, 28), cream, { pos: [0, 0.045, 0] });
  mesh(fountain, G.cyl(0.17, 0.17, 0.02, 28), std(0x5fb4d8, 0.25), { pos: [0, 0.09, 0] });
  mesh(fountain, G.cyl(0.05, 0.08, 0.2, 16), cream, { pos: [0, 0.18, 0] });
  mesh(fountain, G.capsule(0.035, 0.14), std(0x3f6b5c, 0.45, 0.4), { pos: [0, 0.38, 0] });
  mesh(fountain, G.cyl(0.008, 0.008, 0.36, 6), std(0x3f6b5c, 0.45, 0.4), { pos: [0.07, 0.42, 0.02] });

  // il santuario sul colle
  const luca = place('luca');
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
  const stadium = at(PLACES.stadio.x, PLACES.stadio.z, 0.12);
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
  const station = place('station', -0.13);
  mesh(station, G.rbox(1.9, 0.34, 0.26, 0.02), soft(0xe9b06a), { pos: [0, 0.17, 0] });
  mesh(station, G.rbox(0.62, 0.48, 0.32, 0.02), soft(0xf0c07e), { pos: [0, 0.24, 0] });
  mesh(station, G.rbox(1.98, 0.05, 0.34, 0.02), tile, { pos: [0, 0.36, 0] });
  for (let i = -5; i <= 5; i++) mesh(station, G.rbox(0.09, 0.19, 0.03, 0.02), dark, { pos: [i * 0.165, 0.11, Math.abs(i) < 2 ? 0.16 : 0.13] });

  // le porte rimaste, dentro i viali
  for (const i of [0, 2, 3, 5, 7, 9, 10]) {
    const [x, z] = GATES[i].map((c) => c * 0.93);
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
  const stefano = chapel(SIGHTS.stefano.x - 0.2, SIGHTS.stefano.z, { w: 0.42, d: 0.6, h: 0.4, wall: soft(0xd9a066) }); // più chiese attaccate
  mesh(stefano, G.cyl(0.3, 0.3, 0.42, 8), soft(0xc98a56), { pos: [0.52, 0.21, 0] });
  mesh(stefano, new THREE.ConeGeometry(0.36, 0.24, 8), tile, { pos: [0.52, 0.54, 0] });
  mesh(stefano, G.rbox(0.3, 0.3, 0.5, 0.02), soft(0xe3b27c), { pos: [-0.4, 0.15, -0.02] });
  mesh(stefano, G.rbox(0.34, 0.04, 0.54, 0.02), tile, { pos: [-0.4, 0.32, -0.02] });
  chapel(SIGHTS.domenico.x, SIGHTS.domenico.z, { w: 0.6, d: 0.85, h: 0.55, wall: brick(2, 2), spires: [0.36], spire: 1.25 });
  chapel(SIGHTS.francesco.x, SIGHTS.francesco.z, { w: 0.58, d: 0.85, h: 0.62, wall: soft(0xe7b08c), spires: [-0.42, 0.42], spire: 1.2 });

  // il teatro: portico e timpano
  const opera = place('opera');
  mesh(opera, G.rbox(0.95, 0.56, 0.7, 0.02), soft(0xf0c56e), { pos: [0, 0.28, -0.1] });
  mesh(opera, G.rbox(1.02, 0.06, 0.78, 0.02), cream, { pos: [0, 0.58, -0.1] });
  mesh(opera, G.rbox(0.6, 0.2, 0.5, 0.02), soft(0xf0c56e), { pos: [0, 0.68, -0.15] });
  for (let i = -3; i <= 3; i++) mesh(opera, G.cyl(0.026, 0.03, 0.32, 10), cream, { pos: [i * 0.14, 0.16, 0.32] });
  mesh(opera, G.rbox(0.98, 0.05, 0.16, 0.01), cream, { pos: [0, 0.34, 0.3] });

  // l'ospedale, appena fuori porta
  const clinic = place('hospital');
  const wards = vinyl({ map: windows(), roughness: 0.85, color: 0xf6ead2 });
  mesh(clinic, new THREE.BoxGeometry(1.3, 0.5, 0.36), wards, { pos: [0, 0.25, -0.2] });
  for (const s of [-1, 1]) mesh(clinic, new THREE.BoxGeometry(0.34, 0.5, 0.75), wards, { pos: [s * 0.48, 0.25, 0.1] });
  mesh(clinic, G.rbox(1.36, 0.05, 0.42, 0.02), tile, { pos: [0, 0.52, -0.2] });
  for (const s of [-1, 1]) mesh(clinic, G.rbox(0.4, 0.05, 0.8, 0.02), tile, { pos: [s * 0.48, 0.525, 0.1] });
  mesh(clinic, G.rbox(0.5, 0.5, 0.1, 0.04), soft(0xffffff), { pos: [0, 0.8, -0.1], rot: [-0.3, 0, 0] });
  for (const [w, h] of [[0.34, 0.11], [0.11, 0.34]]) mesh(clinic, G.rbox(w, h, 0.05, 0.01), std(0x1f8a4c, 0.6), { pos: [0, 0.812, -0.055], rot: [-0.3, 0, 0] });

  // le torri della fiera
  const fair = place('fair', -0.2);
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

  // il palazzo di re Enzo, coi merli, dall'altra parte della piazza
  const enzo = place('enzo');
  mesh(enzo, G.rbox(0.62, 0.72, 1.15, 0.02), brick(3, 2), { pos: [0, 0.36, 0] });
  for (let i = 0; i < 7; i++) for (const s of [-1, 1]) mesh(enzo, G.rbox(0.09, 0.12, 0.1, 0.01), std(BRICK, 0.9), { pos: [s * 0.26, 0.78, -0.52 + i * 0.173] });
  for (let i = 0; i < 4; i++) {
    mesh(enzo, G.rbox(0.03, 0.26, 0.16, 0.02), dark, { pos: [-0.31, 0.13, -0.42 + i * 0.28] });
    mesh(enzo, G.rbox(0.03, 0.18, 0.1, 0.02), cream, { pos: [-0.312, 0.52, -0.42 + i * 0.28] });
  }
  for (const [x, w] of [[-0.16, 0.13], [0.16, 0.13]]) mesh(enzo, G.rbox(w, 0.22, 0.03, 0.02), dark, { pos: [x, 0.48, 0.575] });
  mesh(enzo, G.rbox(0.3, 0.4, 0.03, 0.02), dark, { pos: [0, 0.2, 0.575] });

  // Santa Maria dei Servi: la chiesa e il quadriportico davanti
  const servi = chapel(SIGHTS.servi.x, SIGHTS.servi.z - 0.5, { w: 0.5, d: 0.7, h: 0.5, wall: soft(0xd98a62), spires: [0.33], spire: 1.1 });
  for (const s of [-1, 1]) {
    mesh(servi, G.rbox(0.16, 0.05, 0.62, 0.01), tile, { pos: [s * 0.42, 0.3, 0.6] });
    for (let i = 0; i < 5; i++) mesh(servi, G.cyl(0.018, 0.02, 0.28, 8), cream, { pos: [s * 0.36, 0.14, 0.33 + i * 0.135] });
  }
  mesh(servi, G.rbox(1, 0.05, 0.16, 0.01), tile, { pos: [0, 0.3, 0.93] });
  for (let i = -3; i <= 3; i++) mesh(servi, G.cyl(0.018, 0.02, 0.28, 8), cream, { pos: [i * 0.13, 0.14, 0.99] });

  // il palasport: un tamburo di cemento con la cupola a spicchi
  const dome = place('dozza');
  mesh(dome, G.cyl(0.8, 0.74, 0.42, 48), soft(0xe4ddd0), { pos: [0, 0.21, 0] });
  mesh(dome, G.cyl(0.86, 0.86, 0.07, 48), std(0xb8402f, 0.7), { pos: [0, 0.45, 0] });
  mesh(dome, G.sphere(0.82, 40, 18), soft(0xc9d2d6), { pos: [0, 0.44, 0], scale: [1, 0.36, 1] });
  for (let i = 0; i < 24; i++) mesh(dome, G.rbox(0.05, 0.44, 0.08, 0.01), cream, { pos: [Math.sin(i * 0.2618) * 0.8, 0.22, Math.cos(i * 0.2618) * 0.8], rot: [0, i * 0.2618, 0] });
  for (let i = 0; i < 12; i++) mesh(dome, limb([[Math.sin(i * 0.5236) * 0.8, 0.5, Math.cos(i * 0.5236) * 0.8], [Math.sin(i * 0.5236) * 0.45, 0.7, Math.cos(i * 0.5236) * 0.45], [0, 0.745, 0]], [0.012, 0.012, 0.012], { sides: 5, rings: 6 }), std(0x8d989e, 0.7));
  mesh(dome, G.rbox(0.5, 0.26, 0.16, 0.02), std(0x2b5f86, 0.2, 0.2), { pos: [0, 0.13, 0.76] });

  // la Certosa: muro di cinta, chiesa, cipressi
  const certosa = place('certosa');
  for (const s of [-1, 1]) {
    mesh(certosa, G.rbox(2, 0.18, 0.06, 0.01), std(BRICK, 0.9), { pos: [0, 0.09, s * 0.75] });
    mesh(certosa, G.rbox(0.06, 0.18, 1.5, 0.01), std(BRICK, 0.9), { pos: [s * 1, 0.09, 0] });
  }
  for (let i = 0; i < 12; i++) mesh(certosa, G.sphere(1, 10, 8), soft(0x3f6b3f), { pos: [-0.85 + (i % 6) * 0.34, 0.24, i < 6 ? -0.58 : 0.58], scale: [0.07, 0.26, 0.07] });
  for (let i = 0; i < 15; i++) mesh(certosa, G.rbox(0.05, 0.08, 0.03, 0.01), cream, { pos: [0.15 + (i % 5) * 0.16, 0.04, -0.25 + Math.floor(i / 5) * 0.25] });
  chapel(SIGHTS.certosa.x - 1, SIGHTS.certosa.z, { w: 0.42, d: 0.6, h: 0.42, wall: soft(0xe7c08c), spires: [0.28], spire: 0.95 });

  // San Michele in Bosco, bianco sul suo colle, e la terrazza sulla città
  const michele = place('michele');
  mesh(michele, G.cyl(1.2, 1.3, 0.3, 40), std(0xc9b48f, 0.9), { pos: [0, -0.1, 0] });
  mesh(michele, new THREE.BoxGeometry(1.5, 0.5, 0.4), wards, { pos: [0, 0.3, -0.35] });
  mesh(michele, G.rbox(1.56, 0.06, 0.46, 0.02), tile, { pos: [0, 0.57, -0.35] });
  mesh(michele, new THREE.BoxGeometry(0.36, 0.44, 0.6), wards, { pos: [-0.56, 0.27, 0.05] });
  mesh(michele, G.rbox(0.42, 0.06, 0.66, 0.02), tile, { pos: [-0.56, 0.51, 0.05] });
  mesh(michele, G.rbox(0.2, 1.15, 0.2, 0.01), brick(1, 4), { pos: [0.5, 0.6, -0.1] });
  mesh(michele, new THREE.ConeGeometry(0.17, 0.26, 4), tile, { pos: [0.5, 1.3, -0.1], rot: [0, Math.PI / 4, 0] });
  for (let i = 0; i < 9; i++) mesh(michele, G.cyl(0.02, 0.025, 0.14, 8), cream, { pos: [Math.sin(-1.1 + i * 0.275) * 1.12, 0.11, Math.cos(-1.1 + i * 0.275) * 1.12] });

  // la torre di vetro, la più alta della città
  const glassy = place('unipol', 0.25);
  mesh(glassy, G.rbox(1.3, 0.24, 0.8, 0.03), std(0xe2dccf, 0.9), { pos: [0, 0.12, 0] });
  mesh(glassy, G.rbox(0.52, 3.3, 0.34, 0.02), pane, { pos: [-0.12, 1.65, 0] });
  mesh(glassy, G.rbox(0.3, 2.9, 0.38, 0.02), std(0x3f7f9f, 0.15, 0.3), { pos: [0.2, 1.45, 0] });
  mesh(glassy, G.cyl(0.01, 0.015, 0.4, 6), dark, { pos: [-0.12, 3.5, 0] });

  // la fabbrica delle moto: capannoni, e fuori una rossa grande come loro
  const motors = place('motors');
  for (let i = -1; i <= 1; i++) {
    mesh(motors, G.rbox(0.8, 0.5, 0.9, 0.02), soft(0xe6dfd0), { pos: [i * 0.82, 0.25, -0.5] });
    mesh(motors, new THREE.CylinderGeometry(0.46, 0.46, 0.92, 3, 1), std(0x8fa3ad, 0.7), { pos: [i * 0.82, 0.58, -0.5], rot: [Math.PI / 2, 0, 0], scale: [1, 1, 0.45] });
    mesh(motors, G.rbox(0.4, 0.32, 0.03, 0.01), std(0x5f7486, 0.6), { pos: [i * 0.82, 0.17, -0.04] });
  }
  const bike = new THREE.Group();
  bike.position.set(0.15, 0.1, 0.5);
  bike.scale.setScalar(1.25);
  motors.add(bike);
  const [racing, tyre, steel] = [std(0xd01f26, 0.35), std(0x22252a, 0.8), std(0xb9c0c6, 0.35, 0.5)];
  mesh(bike, G.rbox(1.5, 0.08, 0.5, 0.02), std(0xe2dccf, 0.9), { pos: [0, -0.05, 0] });
  for (const x of [-0.42, 0.44]) {
    mesh(bike, G.torus(0.19, 0.06), tyre, { pos: [x, 0.24, 0] });
    mesh(bike, G.cyl(0.13, 0.13, 0.03, 24), steel, { pos: [x, 0.24, 0], rot: [Math.PI / 2, 0, 0] });
  }
  mesh(bike, G.rbox(0.36, 0.24, 0.16, 0.05), steel, { pos: [0, 0.27, 0] });
  mesh(bike, limb([[-0.55, 0.62, 0], [-0.25, 0.5, 0], [0.08, 0.56, 0], [0.34, 0.52, 0], [0.46, 0.42, 0]], [0.03, 0.08, 0.14, 0.12, 0.05], { sides: 14 }), racing);
  mesh(bike, G.rbox(0.26, 0.05, 0.13, 0.02), tyre, { pos: [-0.2, 0.6, 0] });
  mesh(bike, limb([[0.44, 0.24, 0.07], [0.34, 0.6, 0.07]], [0.025, 0.025], { sides: 8, rings: 4 }), steel);
  mesh(bike, G.cyl(0.018, 0.018, 0.36, 8), tyre, { pos: [0.3, 0.66, 0], rot: [Math.PI / 2, 0, 0] });
  mesh(bike, limb([[0.05, 0.16, 0.1], [-0.2, 0.16, 0.12], [-0.5, 0.3, 0.12]], [0.03, 0.03, 0.045], { sides: 8, rings: 6 }), steel);

  // la tribuna dell'ippodromo e lo steccato
  const races = place('races');
  mesh(races, G.rbox(1.5, 0.12, 0.4, 0.02), cream, { pos: [0, 0.06, -1.42] });
  for (let i = 0; i < 4; i++) mesh(races, G.rbox(1.5, 0.08, 0.1, 0.01), std([0x1d3a8c, 0xf3f1ec, 0xd8262c, 0xf3f1ec][i], 0.8), { pos: [0, 0.14 + i * 0.08, -1.34 - i * 0.08] });
  mesh(races, G.rbox(1.6, 0.04, 0.56, 0.01), std(0xb8402f, 0.7), { pos: [0, 0.66, -1.44], rot: [0.12, 0, 0] });
  for (const x of [-0.7, 0, 0.7]) mesh(races, G.cyl(0.015, 0.015, 0.4, 6), cream, { pos: [x, 0.48, -1.62] });
  for (const [k, y] of [[1, 0.1], [0.735, 0.1]]) mesh(races, new THREE.TorusGeometry(1, 0.008, 5, 80), cream, { pos: [0, y, 0], rot: [Math.PI / 2, 0, 0], scale: [2.06 * k, k === 1 ? 1.18 : 0.74, 1] });

  // lo chalet sul laghetto dei Giardini, con due barchette
  const chalet = at(SIGHTS.park.x + 1.55, SIGHTS.park.z - 0.75);
  mesh(chalet, G.rbox(0.5, 0.26, 0.32, 0.02), soft(0xf6ead2), { pos: [0, 0.13, 0] });
  mesh(chalet, new THREE.CylinderGeometry(0.25, 0.25, 0.56, 3, 1), std(0x5f7f5a, 0.9), { pos: [0, 0.33, 0], rot: [Math.PI, 0, Math.PI / 2], scale: [0.6, 1, 1] });
  for (const [x, z, turn, color] of [[-1.5, 0.5, 0.4, 0xd8433a], [-0.2, 0.75, -0.5, 0xf3f1ec]]) mesh(chalet, G.sphere(0.1, 14, 8), soft(color), { pos: [x, 0.03, z], rot: [0, turn, 0], scale: [1.4, 0.45, 0.6] });

  // le chiese di quartiere
  for (const [x, z] of [[-11.6, 5.2], [14.4, -6.6], [-24.6, -7.8], [31.5, -9.6], [25.8, -19.6], [-10.2, -25.4], [32.6, 6.8], [-28.6, -9.6], [10.8, -23.8]].filter(([a, b]) => free(a, b, 0.7))) chapel(x, z, { w: 0.42, d: 0.62, h: 0.42, wall: soft(0xe0a878), spires: [0.3], spire: 1 });
}

/** Il cratere al posto della vecchia redazione: buca, ruderi verde bottiglia, giornali rosa al vento, transenne. */
function crater(root) {
  const g = new THREE.Group();
  g.position.set(CRATER.x, 0, CRATER.z);
  g.scale.setScalar(4 / 3);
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
function signpost(text, { main, small, district }) {
  const map = canvasTexture(620, 190, (g, w, h) => {
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.lineJoin = 'round';
    g.font = heading(small ? 100 : 92);
    if (district) { // il nome del quartiere, a lettere larghe
      g.font = heading(84);
      g.letterSpacing = '14px';
      g.lineWidth = 20;
      g.strokeStyle = 'rgba(255,250,240,.75)';
      g.strokeText(text.toUpperCase(), w / 2, 100, w - 30);
      g.fillStyle = '#8a6a50';
      g.fillText(text.toUpperCase(), w / 2, 100, w - 30);
      return;
    }
    if (small) {
      g.lineWidth = 26;
      g.strokeStyle = '#fffaf0';
      g.strokeText(text, w / 2, 100, w - 40);
      g.fillStyle = '#5b2a1c';
      g.fillText(text, w / 2, 100, w - 40);
      return;
    }
    const long = g.measureText(text).width;
    if (long > w - 110) g.font = heading(Math.floor((92 * (w - 110)) / long)); // i nomi lunghi si stringono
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
  s.renderOrder = district ? 8 : small ? 9 : 10;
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

/** I luoghi del gioco. Ritorna quello che si muove: { ball, jib, gondola }. */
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

  // la casa: tetto a punta con la neve che non si è ancora sciolta, finestra accesa, camino, e il lupo seduto davanti
  const den = at('casa');
  const slate = soft(0x3f5f73);
  mesh(den, G.cyl(1.15, 1.2, 0.06, 40), std(0x7f9f5a, 1), { pos: [0, 0.03, 0.1] });
  const gable = new THREE.Shape([[-0.72, 0], [0.72, 0], [0.72, 0.72], [0, 1.3], [-0.72, 0.72]].map((q) => new THREE.Vector2(...q)));
  mesh(den, new THREE.ExtrudeGeometry(gable, { depth: 0.95, bevelEnabled: false }), soft(0xf1e3c8), { pos: [0, 0.04, -0.75] });
  for (const s of [-1, 1]) {
    mesh(den, G.rbox(1.12, 0.1, 1.2, 0.03), slate, { pos: [s * 0.43, 1.06, -0.27], rot: [0, 0, -s * 0.678] });
    mesh(den, G.rbox(0.8, 0.07, 1.14, 0.03), white, { pos: [s * 0.33, 1.2, -0.27], rot: [0, 0, -s * 0.678] });
    mesh(den, G.rbox(0.3, 0.36, 0.05, 0.01), white, { pos: [s * 0.42, 0.46, 0.21] });
    mesh(den, G.rbox(0.23, 0.29, 0.06, 0.01), flat(0xffc96a), { pos: [s * 0.42, 0.46, 0.215], shadow: false });
  }
  mesh(den, G.rbox(0.26, 0.5, 0.05, 0.01), std(0x3f7fb5, 0.7), { pos: [0, 0.29, 0.22] });
  mesh(den, G.cyl(0.13, 0.13, 0.06, 24), flat(0xffc96a), { pos: [0, 0.93, 0.2], rot: [Math.PI / 2, 0, 0], shadow: false });
  mesh(den, G.rbox(0.2, 0.55, 0.2, 0.02), std(BRICK, 0.9), { pos: [-0.4, 1.4, -0.45] });
  const wolf = soft(0x7b858f); // seduto, grande quanto la porta
  mesh(den, limb([[0.62, 0.12, 0.42], [0.62, 0.3, 0.5], [0.62, 0.48, 0.58]], [0.17, 0.15, 0.1], { sides: 14 }), wolf);
  mesh(den, G.sphere(0.13, 18, 12), wolf, { pos: [0.62, 0.62, 0.64] });
  mesh(den, limb([[0.62, 0.59, 0.72], [0.62, 0.57, 0.84]], [0.07, 0.045], { sides: 10, rings: 4 }), white);
  mesh(den, G.sphere(0.025, 10, 8), ink, { pos: [0.62, 0.59, 0.88] });
  for (const s of [-1, 1]) {
    mesh(den, new THREE.ConeGeometry(0.05, 0.14, 10), std(0x4a525c, 0.8), { pos: [0.62 + s * 0.08, 0.76, 0.62] });
    mesh(den, limb([[0.62 + s * 0.08, 0.32, 0.6], [0.62 + s * 0.08, 0.07, 0.66]], [0.055, 0.05], { sides: 10, rings: 4 }), wolf);
  }
  mesh(den, limb([[0.72, 0.1, 0.3], [0.95, 0.1, 0.36], [1, 0.12, 0.6]], [0.06, 0.09, 0.02], { sides: 10 }), wolf);

  // la vetta: due cime innevate, il rifugio in basso e la funivia rossa che sale
  const alp = at('vetta');
  const rock = vinyl({ color: 0x8b93a3, flatShading: true });
  const snow = vinyl({ color: 0xfbfcff, flatShading: true });
  for (const [x, z, r, h, turn] of [[0.35, -0.45, 0.95, 2.3, 0.3], [-0.55, -0.6, 0.7, 1.45, 1.1], [1, -0.1, 0.45, 0.85, 0.7]]) {
    mesh(alp, new THREE.ConeGeometry(r, h, 7), rock, { pos: [x, h / 2 - 0.1, z], rot: [0, turn, 0] });
    mesh(alp, new THREE.ConeGeometry(r * 0.5, h * 0.47, 7), snow, { pos: [x, h * 0.775 - 0.08, z], rot: [0, turn, 0] });
  }
  mesh(alp, G.cyl(1.05, 1.1, 0.3, 40), snow, { pos: [0, -0.02, 0] });
  mesh(alp, G.rbox(0.62, 0.5, 0.42, 0.02), std(0x8a5b3c, 0.85), { pos: [-0.55, 0.36, 0.5] });
  for (const s of [-1, 1]) mesh(alp, G.rbox(0.44, 0.06, 0.5, 0.02), snow, { pos: [-0.55 + s * 0.17, 0.7, 0.48], rot: [0, 0, -s * 0.6] });
  for (const x of [-0.72, -0.38]) mesh(alp, G.rbox(0.13, 0.13, 0.02, 0.005), flat(0xffc96a), { pos: [x, 0.38, 0.715], shadow: false });
  for (const [x, z, h] of [[-1, 0.2, 0.5], [-0.05, 0.75, 0.42], [0.2, 0.55, 0.55], [1, 0.5, 0.45]]) for (const k of [0, 1]) mesh(alp, new THREE.ConeGeometry(0.16 - k * 0.05, h * 0.62, 9), soft(0x2f6b4c), { pos: [x, h * (0.45 + k * 0.38), z] });
  const [low, high] = [v(-0.18, 0.62, 0.5), v(0.36, 2.35, -0.38)]; // il cavo, dal rifugio alla cima
  mesh(alp, limb([low.toArray(), high.toArray()], [0.011, 0.011], { sides: 5, rings: 2 }), ink, { shadow: false });
  mesh(alp, G.cyl(0.02, 0.035, 0.62, 8), ink, { pos: [-0.18, 0.33, 0.5] });
  const gondola = new THREE.Group();
  mesh(gondola, G.rbox(0.24, 0.2, 0.17, 0.04), soft(0xe4572e), { pos: [0, -0.24, 0] });
  mesh(gondola, G.rbox(0.25, 0.075, 0.13, 0.01), flat(0xfff0c4), { pos: [0, -0.21, 0], shadow: false });
  mesh(gondola, G.cyl(0.01, 0.01, 0.16, 6), ink, { pos: [0, -0.07, 0] });
  gondola.userData = { low, high };
  at('vetta', moving).add(gondola);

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
  return { ball, jib, gondola };
}

// chi si aggira per la città, in formato gigante: [aspetto, x, z, passeggio in metri]
const KIT = { standing: true, shoes: 0x26201f, brows: -0.2, mood: 1 };
const beside = ({ x, z }, dx, dz) => [x + dx, z + dz];
const FOLK = [
  [CAST.enrico.look, ...beside(PLACES.salottino, 2.15, 1.95), 0],
  [{ ...CAST.pietro.look, standing: true }, 0.85, 4.1, 1.2],
  [{ ...KIT, outfit: 'player', beer: true, cut: 'fade', skin: 0xf2c49c, pants: 0xf2c49c, hair: 0x5a4030, beard: 0x5a4030, shirt: 0xf0a21e, trim: 0x5a2a18, number: 10 }, ...beside(PLACES.bar, 1.75, 1.4), 0],
  [{ ...KIT, outfit: 'reporter', mic: true, skin: 0xe9b48c, hair: 0x4a2a22, shirt: 0xc9a27a, pants: 0x26211f }, ...beside(PLACES.gazzetta, 1.95, 0.95), 0],
  [{ ...KIT, outfit: 'worker', helmet: 0xffffff, skin: 0xf2c49c, hair: 0x4a3223, shirt: 0xb3303a, pants: 0x2f4a7c }, ...beside(PLACES.cantiere, 0.15, 1.75), 0.8],
  [{ ...KIT, outfit: 'agent', skin: 0xf0c49c, hair: 0x2b2320, shirt: 0x1b1d22, pants: 0x1b1d22, brows: 0.3, mood: -0.25 }, ...beside(PLACES.sede, 1.4, 1.2), 0],
];
const FOLK_SIZE = 0.66;

function cloud(parent, i) {
  const g = new THREE.Group();
  for (const [x, y, r] of [[-0.8, 0, 0.45], [-0.2, 0.2, 0.62], [0.5, 0.1, 0.52], [1, -0.05, 0.34]]) mesh(g, G.sphere(r, 20, 14), soft(0xffffff), { pos: [x, y, noise(i + x) * 0.3], receive: false });
  mergeStatic(g);
  g.scale.set(3.4, 2.1, 2.6);
  parent.add(g);
  return (t) => g.position.set(THREE.MathUtils.euclideanModulo(i * 27.3 + t * (0.4 + (i % 4) * 0.08), 190) - 95, 10 + (i % 3) * 1.6, -46 - (i % 3) * 8);
}

/** La mongolfiera, che gira lenta sulla pianura. */
function balloon(parent) {
  const g = new THREE.Group();
  const stripes = canvasTexture(256, 64, (c, w, h) => { for (let i = 0; i < 12; i++) { c.fillStyle = ['#c3202f', '#1f3f8f', '#f6f4ee'][i % 3]; c.fillRect((i * w) / 12, 0, w / 12 + 1, h); } });
  mesh(g, new THREE.LatheGeometry([[0.16, -1.25], [0.5, -0.8], [0.88, -0.2], [0.98, 0.25], [0.82, 0.7], [0.45, 0.98], [0, 1.06]].map((q) => new THREE.Vector2(...q)), 36), vinyl({ map: stripes }));
  mesh(g, G.rbox(0.3, 0.22, 0.3, 0.04), std(0x9a7350, 0.9), { pos: [0, -1.7, 0] });
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) mesh(g, limb([[x * 0.13, -1.6, z * 0.13], [x * 0.11, -1.24, z * 0.11]], [0.01, 0.01], { sides: 4, rings: 2 }), std(0x5a4030, 1));
  mergeStatic(g);
  g.scale.setScalar(1.7);
  parent.add(g);
  return (t) => {
    g.position.set(26 + Math.sin(t * 0.035) * 13, 9 + Math.sin(t * 0.21) * 0.6, -34 + Math.cos(t * 0.035) * 5);
    g.rotation.y = t * 0.06;
  };
}

/** L'albero di Natale in piazza, con le lucine. */
function christmasTree(parent) {
  const g = new THREE.Group();
  g.position.set(3.3, 0, 2.1);
  g.scale.setScalar(2.2);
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
  scene.fog = new THREE.Fog(scene.background, 100, 200);
  sun.shadow.mapSize.setScalar(PHONE ? 2048 : 4096);
  scene.add(sun.target);

  const [mx, mz] = [(CITY.x0 + CITY.x1) / 2, (CITY.z0 + CITY.z1) / 2]; // il fitto è in quattro quadranti: una carta sola sarebbe troppo grande per la scheda video
  for (const [x0, x1] of [[CITY.x0, mx], [mx, CITY.x1]]) for (const [z0, z1] of [[CITY.z0, mz], [mz, CITY.z1]]) terrain(scene, { x0, x1, z0, z1 }, PHONE ? 1900 : 3400, 0.5);
  terrain(scene, LAND, PHONE ? 2048 : 4096, 1, CITY);
  mesh(scene, new THREE.PlaneGeometry(900, 900), std(new THREE.Color(GRASS).getHex(), 1), { pos: [0, -0.03, 0], rot: [-Math.PI / 2, 0, 0], shadow: false });

  const still = new THREE.Group();
  const moving = new THREE.Group();
  const fine = new THREE.Group(); // le minuzie: si accendono solo da vicino
  scene.add(still, moving, fine);
  const buildings = new THREE.Group();
  scene.add(buildings);
  trees(buildings, fine, houses(buildings, fine));
  portico(buildings);
  works(buildings, fine);
  monuments(still);
  crater(still);
  const { ball, jib, gondola } = places(still, moving);
  mergeStatic(still, { deep: true });

  const signs = new THREE.Group();
  scene.add(signs);
  const spots = [];
  const shots = {};
  const pins = []; // { sign, kind, spot, base, h }
  const pin = (text, x, z, h, opts, spot) => {
    const sign = signpost(text, opts);
    const base = ground(x, z);
    sign.position.set(x, base + h, z);
    signs.add(sign);
    pins.push({ sign, small: opts.small, district: opts.district, spot, base, h });
  };
  for (const [id, { x, z, h, text, main, r = 2.35 }] of Object.entries(PLACES)) {
    const y = ground(x, z);
    shots[id] = { pos: v(x, y + 5.6, z + 8.9), look: v(x, y + 1.45, z), half: r };
    if (!shown.includes(id)) continue;
    const spot = [id, v(x, y + h / 2, z), r - 0.35, h / 2];
    spots.push(spot);
    pin(names[id] ?? text, x, z, h, { main }, spot);
  }
  for (const { text, x, z, h } of Object.values(SIGHTS)) pin(text, x, z, h, { small: true });
  for (const [text, x, z] of DISTRICTS) pin(text, x, z, 0.6, { district: true });
  /** I cartelli restano grandi uguali sullo schermo a ogni ingrandimento, e si cliccano anche loro. Da lontano ai nomi dei monumenti si danno il cambio quelli dei quartieri. */
  function layPins(camera, dist) {
    const unit = (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))) / innerHeight; // un pixel, a un metro
    const far = unit * dist > 0.041;
    for (const { sign, small, district, spot, base, h } of pins) {
      const px = small ? 32 : district ? 30 : innerWidth < 600 ? 50 : 62;
      sign.scale.set((px * unit * 620) / 190, px * unit, 1);
      sign.visible = small ? !far : district ? far : true;
      if (!spot) continue;
      const metre = unit * camera.position.distanceTo(sign.position);
      spot[3] = (h + px * metre) / 2;
      spot[1].y = base + spot[3];
      spot[2] = Math.max(2, 68 * metre);
    }
  }

  const toSun = sun.position.clone().normalize();
  const gaze = v(0, 0, 0);
  /** Le ombre seguono la vista: la carta delle ombre copre solo quello che si guarda, a scatti perché i bordi non tremino. */
  function follow(camera) {
    camera.getWorldDirection(gaze);
    const dist = Math.min(120, camera.position.y / Math.max(0.2, -gaze.y)); // fin dove si guarda
    const slope = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const half = 2 ** (Math.ceil(Math.log2(Math.max(8, dist * slope * Math.max(camera.aspect, 1) * 1.35)) * 2) / 2);
    const step = half / 16;
    const [x, z] = [camera.position.x + gaze.x * dist, camera.position.z + gaze.z * dist - half * 0.12].map((c) => Math.round(c / step) * step);
    if (sun.target.position.x !== x || sun.target.position.z !== z || sun.shadow.camera.right !== half) {
      sun.target.position.set(x, 0, z);
      sun.position.copy(toSun).multiplyScalar(half * 1.2 + 20).add(sun.target.position);
      Object.assign(sun.shadow.camera, { left: -half, right: half, top: half, bottom: -half, near: 1, far: half * 2.6 + 40 });
      sun.shadow.camera.updateProjectionMatrix();
      sun.shadow.normalBias = half * 0.0016;
    }
    scene.fog.near = 45 + dist * 0.9;
    scene.fog.far = 110 + dist * 1.6;
    fine.visible = dist < (PHONE ? 48 : 78);
    return dist;
  }

  const movers = [
    ...traffic(moving, fine),
    balloon(moving),
    ...[0, 1, 2, 3, 4, 5, 6].map((i) => cloud(moving, i)),
    ...(isChristmas() ? [christmasTree(moving)] : []),
  ];
  const plumes = [[v(PLACES.gazzetta.x + 0.62 * BIG.place, 1.8 * BIG.place, PLACES.gazzetta.z - 0.35 * BIG.place), 0xffffff], [v(CRATER.x + 0.33, 0.4, CRATER.z - 0.2), 0x6b6460]]; // la ciminiera della Gazzetta e il cratere che fuma ancora
  const puffs = plumes.flatMap(([from, color]) => [0, 1, 2, 3].map(() => Object.assign(mesh(moving, G.sphere(0.17, 14, 10), new THREE.MeshStandardMaterial({ color, transparent: true, depthWrite: false }), { shadow: false }), { from })));

  const folk = FOLK.map(([look, x, z, stroll], i) => {
    const c = makeCharacter(look);
    c.group.scale.setScalar(FOLK_SIZE);
    c.group.position.set(x, ground(x, z) + (i === 5 ? 0.3 : 0.05), z);
    c.group.rotation.order = 'YXZ';
    scene.add(c.group);
    return { ...c, x, stroll, i };
  });

  const jet = shown.includes('baia') && airliner(moving); // va e viene dalla baia
  if (jet) {
    jet.scale.setScalar(2.1);
    jet.rotation.order = 'YXZ';
  }

  let last = 0;
  function update(t, camera) {
    if (camera) layPins(camera, follow(camera));
    const dt = Math.min(t - last, 0.1);
    last = t;
    signs.visible = !document.body.classList.contains('leaving'); // avvicinandosi, quelli degli altri luoghi coprirebbero tutto
    for (const move of movers) move(t);
    ball.rotation.y = t * 0.6;
    gondola.position.lerpVectors(gondola.userData.low, gondola.userData.high, 0.5 - 0.42 * Math.cos(t * 0.35));
    if (jet) {
      const a = t * 0.1 + 2.4;
      jet.position.set(Math.cos(a) * 30, 8.5 + Math.sin(a * 2) * 0.8, -14 + Math.sin(a) * 17);
      jet.rotation.set(0.25, Math.atan2(-Math.cos(a) * 17, -Math.sin(a) * 30), 0);
    }
    jib.rotation.y = 0.5 + Math.sin(t * 0.22) * 1.1;
    puffs.forEach((m, i) => {
      const k = (t * 0.22 + i / 4) % 1;
      m.position.set(m.from.x + k * 0.7, m.from.y + k * 2.1, m.from.z);
      m.scale.setScalar(0.7 + k * 1.8);
      m.material.opacity = 0.75 * (1 - k);
    });
    for (const { group, update: act, x, stroll, i } of folk) {
      const speed = Math.cos(t * 0.5 + i);
      if (stroll) group.position.x = x + Math.sin(t * 0.5 + i) * stroll;
      group.rotation.y = stroll ? Math.sign(speed) * 1.1 * Math.min(1, Math.abs(speed) * 3) : -group.position.x * 0.008;
      group.rotation.x = -0.28 * Math.cos(group.rotation.y); // un po' all'indietro: la camera li guarda dall'alto
      act(t, dt, { walk: stroll ? Math.min(1, Math.abs(speed) * 1.5) * 0.35 : 0, yaw: Math.sin(t * 0.4 + i * 1.7) * 0.3, act: stroll ? 0 : THREE.MathUtils.smoothstep(Math.sin(t * 0.5 + i * 1.6), 0.9, 0.97) });
    }
  }
  update(0); // con le animazioni ridotte resta così
  return { spots, shots, update };
}
