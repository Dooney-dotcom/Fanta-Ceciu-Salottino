import * as THREE from 'three';
import { std, flat, mesh, G, canvasTexture, mergeStatic } from './toon.js';
import { label, plate } from './garden.js';
import { limb } from './sculpt.js';
import { heading } from './studio.js';

// Le fogne sotto al bar: mattoni umidi, un canale verde, tubi, e il covo di chi ci abita. Dalla scaletta si torna su.
const WALL_Z = -6;
const SIDE = 12.6;
const LADDER = { x: -9.2, z: -4.6 };
const PLAN = { x: 5.6, y: 5.1, w: 2.8, h: 3.2 };
const TUNNEL = { x: -2.2, r: 3 };
const CANAL = { z0: 2.6, w: 2.3 };

const BRICK_DARK = std(0x3c4a3f, 0.9);
const STONE = std(0x6d7768, 0.95);
const PIPE = std(0x7d5a3c, 0.45, 0.5);
const IRON = std(0x39423f, 0.5, 0.5);
const WOOD = std(0x7a5232, 0.8);
const CARD = std(0xc99a62, 0.95);
const SLIME = 0x7ddc4a;

const noise = (i) => ((Math.sin(i * 127.1) * 43758.5453) % 1 + 1) % 1;

const bricks = (repeat) => canvasTexture(512, 512, (g, w, h) => {
  g.fillStyle = '#26302a';
  g.fillRect(0, 0, w, h);
  for (let r = 0; r < 8; r++) for (let c = -1; c < 5; c++) {
    const i = r * 9 + (c + 5) % 5;
    g.fillStyle = ['#55675a', '#4b5c52', '#5f7062', '#46574a', '#5d6650'][Math.floor(noise(i) * 5)];
    g.fillRect(c * 102.4 + (r % 2) * 51.2 + 4, r * 64 + 4, 95, 56);
    g.fillStyle = 'rgba(255,255,255,.05)';
    g.fillRect(c * 102.4 + (r % 2) * 51.2 + 4, r * 64 + 4, 95, 7);
  }
}, { repeat });

const slabs = () => canvasTexture(512, 512, (g, w) => {
  for (let i = 0; i < 16; i++) {
    g.fillStyle = ['#59645a', '#525c53', '#616c60'][Math.floor(noise(i * 5) * 3)];
    g.fillRect((i % 4) * 128, Math.floor(i / 4) * 128, 128, 128);
    g.strokeStyle = '#333c35';
    g.lineWidth = 5;
    g.strokeRect((i % 4) * 128, Math.floor(i / 4) * 128, 128, 128);
  }
  g.fillStyle = 'rgba(125,220,74,.13)';
  for (let i = 0; i < 9; i++) { g.beginPath(); g.ellipse(noise(i) * w, noise(i + 40) * w, 50, 26, i, 0, 7); g.fill(); }
}, { repeat: [7, 3] });

const water = () => canvasTexture(1024, 256, (g, w, h) => {
  g.fillStyle = '#2f7a3f';
  g.fillRect(0, 0, w, h);
  g.lineCap = 'round';
  for (let i = 0; i < 46; i++) {
    g.strokeStyle = i % 3 ? 'rgba(125,220,74,.5)' : 'rgba(214,255,170,.55)';
    g.lineWidth = 3 + noise(i) * 6;
    const [x, y, l] = [noise(i + 3) * w, noise(i + 60) * h, 50 + noise(i + 90) * 130];
    for (const dx of [0, -w]) { g.beginPath(); g.moveTo(x + dx, y); g.quadraticCurveTo(x + dx + l / 2, y - 9, x + dx + l, y); g.stroke(); }
  }
}, { repeat: [2, 1] });

function ladder(parent) {
  const { x, z } = LADDER;
  for (const s of [-1, 1]) mesh(parent, G.cyl(0.06, 0.06, 11, 12), IRON, { pos: [x + s * 0.5, 5.5, z] });
  for (let i = 0; i < 18; i++) mesh(parent, G.cyl(0.045, 0.045, 1, 10), IRON, { pos: [x, 0.5 + i * 0.6, z], rot: [0, 0, Math.PI / 2] });
  // la luce che scende dal tombino
  const beam = canvasTexture(4, 128, (g, w, h) => {
    const fade = g.createLinearGradient(0, 0, 0, h);
    fade.addColorStop(0, 'rgba(255,214,140,.5)');
    fade.addColorStop(1, 'rgba(255,214,140,0)');
    g.fillStyle = fade;
    g.fillRect(0, 0, w, h);
  });
  mesh(parent, new THREE.CylinderGeometry(0.75, 1.9, 10, 40, 1, true), new THREE.MeshBasicMaterial({ map: beam, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }), { pos: [x, 5, z + 0.3], shadow: false }).userData.keep = true;
}

function tunnel(parent) {
  const { x, r } = TUNNEL;
  mesh(parent, new THREE.CircleGeometry(r, 48, 0, Math.PI), flat(0x0a120d), { pos: [x, 0.9, WALL_Z + 0.03], shadow: false });
  mesh(parent, new THREE.PlaneGeometry(r * 2, 0.9), flat(0x0a120d), { pos: [x, 0.45, WALL_Z + 0.03], shadow: false });
  for (let i = 0; i <= 14; i++) {
    const a = (i / 14) * Math.PI;
    mesh(parent, G.rbox(0.72, 0.52, 0.5, 0.05), i % 2 ? STONE : BRICK_DARK, { pos: [x + Math.cos(a) * (r + 0.2), 0.9 + Math.sin(a) * (r + 0.2), WALL_Z + 0.2], rot: [0, 0, a] });
  }
  for (const s of [-1, 1]) for (const [y, dx] of [[2.6, 1.2], [1.7, 0.4]]) for (const e of [-1, 1]) mesh(parent, G.sphere(0.075, 12, 8), flat(0xffe066), { pos: [x + s * dx + e * 0.13, y, WALL_Z + 0.08], scale: [1, 0.6, 0.4], shadow: false }); // occhi nel buio
}

function pipes(parent) {
  const elbow = (points, r) => mesh(parent, limb(points, points.map(() => r), { sides: 18, rings: 60 }), PIPE);
  elbow([[-13, 8, -5.4], [2, 8, -5.4], [3.2, 7.9, -5.4], [3.4, 7, -5.4], [3.4, 4.4, -5.4]], 0.26);
  elbow([[13, 7.3, -5.3], [8.6, 7.3, -5.3], [8.2, 7.1, -5.3], [8.1, 6.4, -5.3], [8.1, 2.4, -5.3]], 0.2);
  for (const [x, y, z, rot] of [[-6, 8, -5.4, Math.PI / 2], [-1, 8, -5.4, Math.PI / 2], [3.4, 5.4, -5.4, 0], [10.5, 7.3, -5.3, Math.PI / 2], [8.1, 4.6, -5.3, 0]]) mesh(parent, G.cyl(0.34, 0.34, 0.16, 24), IRON, { pos: [x, y, z], rot: [0, 0, rot] });
  mesh(parent, G.torus(0.42, 0.06), std(0xb3302a, 0.5), { pos: [3.4, 6.2, -4.95] });
  for (const r of [0, Math.PI / 2]) mesh(parent, G.rbox(0.8, 0.07, 0.07, 0.02), std(0xb3302a, 0.5), { pos: [3.4, 6.2, -4.95], rot: [0, 0, r] });
  mesh(parent, limb([[3.4, 4.35, -5.4], [3.4, 2.4, -5.35], [3.4, 0.1, -5.3]], [0.15, 0.12, 0.2], { sides: 14 }), std(SLIME, 0.25));
  mesh(parent, G.cyl(0.85, 0.95, 0.05, 36), std(SLIME, 0.25), { pos: [3.4, 0.03, -5] });
}

/** Il covo: divano sfondato, tele, torre di cartoni della pizza, lampada a lava. */
function den(parent) {
  const cloth = std(0x7a4a68, 0.95);
  const g = new THREE.Group();
  g.position.set(9.3, 0, -3);
  g.rotation.y = -0.45;
  parent.add(g);
  mesh(g, G.rbox(3.6, 0.65, 1.4, 0.18), cloth, { pos: [0, 0.45, 0] });
  mesh(g, G.rbox(3.6, 1.4, 0.45, 0.18), cloth, { pos: [0, 1.15, -0.65] });
  for (const s of [-1, 1]) mesh(g, G.rbox(0.45, 1.05, 1.45, 0.18), cloth, { pos: [s * 1.75, 0.68, 0] });
  mesh(g, G.rbox(0.9, 0.5, 0.06, 0.02), std(0xe0a83a, 0.95), { pos: [0.7, 1.1, -0.4], rot: [-0.2, 0, 0.1] }); // toppa
  // cartoni della pizza
  for (let i = 0; i < 9; i++) mesh(parent, G.rbox(1.15, 0.14, 1.15, 0.02), i % 3 ? CARD : std(0xe9dcc0, 0.95), { pos: [2.1 + (noise(i) - 0.5) * 0.18, 0.08 + i * 0.15, -3.9 + (noise(i + 5) - 0.5) * 0.15], rot: [0, (noise(i + 2) - 0.5) * 0.7, 0] });
  const lid = canvasTexture(200, 200, (c, w) => { c.fillStyle = '#e9dcc0'; c.fillRect(0, 0, w, w); c.fillStyle = '#b3302a'; c.font = heading(62); c.textAlign = 'center'; c.fillText('PIZZA', w / 2, 122); c.lineWidth = 8; c.strokeStyle = '#b3302a'; c.beginPath(); c.arc(w / 2, w / 2, 84, 0, 7); c.stroke(); });
  const open = new THREE.Group();
  open.position.set(-6.3, 0.05, 1.35);
  open.rotation.y = 0.4;
  parent.add(open);
  mesh(open, G.rbox(1.2, 0.1, 1.2, 0.02), CARD);
  mesh(open, G.cyl(0.5, 0.5, 0.05, 36), std(0xe0a83a, 0.8), { pos: [0, 0.07, 0] });
  mesh(open, G.cyl(0.43, 0.43, 0.05, 36), std(0xf6d264, 0.7), { pos: [0, 0.085, 0], shadow: false });
  for (let i = 0; i < 6; i++) mesh(open, G.cyl(0.08, 0.08, 0.02, 18), std(0xb3302a, 0.7), { pos: [Math.cos(i * 1.05) * 0.26, 0.12, Math.sin(i * 1.05) * 0.26], shadow: false });
  plate(open, lid, 1.15, 1.15, [0, 0.62, -0.66], [-0.15, 0, 0]);
  // rastrelliera del dojo
  mesh(parent, G.rbox(2.6, 0.14, 0.14, 0.03), WOOD, { pos: [-6, 3.4, -5.7] });
  mesh(parent, G.rbox(2.6, 0.14, 0.14, 0.03), WOOD, { pos: [-6, 2.3, -5.7] });
  for (const x of [-6.9, -6.3, -5.7, -5.1]) mesh(parent, G.cyl(0.05, 0.05, 2.9, 12), std(noise(x) > 0.5 ? 0x9a6a3e : 0x5a3a24, 0.7), { pos: [x, 2.7, -5.5], rot: [0, 0, (noise(x) - 0.5) * 0.12] });
}

const plan = (title) => canvasTexture(560, 640, (g, w, h) => {
  g.fillStyle = '#f1e6c8';
  g.fillRect(0, 0, w, h);
  g.fillStyle = '#26332b';
  g.textAlign = 'center';
  g.font = heading(66);
  g.fillText(title.toUpperCase(), w / 2, 92, w - 50);
  g.fillRect(40, 118, w - 80, 7);
  for (let i = 0; i < 6; i++) {
    g.fillStyle = '#6a7263';
    g.fillRect(110, 172 + i * 74, (w - 170) * (0.6 + noise(i) * 0.4), 18);
    g.strokeStyle = i % 2 ? '#b3302a' : '#2f7a3f';
    g.lineWidth = 9;
    g.beginPath();
    if (i % 2) { g.moveTo(46, 162 + i * 74); g.lineTo(80, 198 + i * 74); g.moveTo(80, 162 + i * 74); g.lineTo(46, 198 + i * 74); } else { g.moveTo(44, 182 + i * 74); g.lineTo(58, 198 + i * 74); g.lineTo(84, 160 + i * 74); }
    g.stroke();
  }
});

/** Costruisce le fogne; ritorna spots, shots (come in hq.js) e update(t). */
export function buildSewer(scene, { scheda, cartello }) {
  const room = new THREE.Group();
  mesh(room, new THREE.PlaneGeometry(SIDE * 2, CANAL.z0 - WALL_Z), new THREE.MeshStandardMaterial({ map: slabs(), roughness: 0.6 }), { rot: [-Math.PI / 2, 0, 0], pos: [0, 0, (CANAL.z0 + WALL_Z) / 2] }).castShadow = false;
  mesh(room, new THREE.PlaneGeometry(SIDE * 2, 14), new THREE.MeshStandardMaterial({ map: bricks([6, 3.4]), roughness: 0.85 }), { pos: [0, 7, WALL_Z] }).castShadow = false;
  const side = new THREE.MeshStandardMaterial({ map: bricks([4, 3.4]), roughness: 0.85 });
  for (const s of [-1, 1]) mesh(room, new THREE.PlaneGeometry(16, 14), side, { pos: [s * SIDE, 7, WALL_Z + 8], rot: [0, s * -Math.PI / 2, 0] }).castShadow = false;
  // il canale
  mesh(room, G.rbox(SIDE * 2, 0.22, 0.4, 0.04), STONE, { pos: [0, 0.06, CANAL.z0] });
  mesh(room, G.rbox(SIDE * 2, 0.5, 8, 0.04), STONE, { pos: [0, -0.2, CANAL.z0 + CANAL.w + 4.1] });
  const flow = water();
  const canal = mesh(room, new THREE.PlaneGeometry(SIDE * 2, CANAL.w + 0.4), new THREE.MeshStandardMaterial({ map: flow, roughness: 0.2, emissive: 0x2f7a3f, emissiveIntensity: 0.4 }), { rot: [-Math.PI / 2, 0, 0], pos: [0, -0.12, CANAL.z0 + CANAL.w / 2], shadow: false });
  canal.userData.keep = true;

  tunnel(room);
  pipes(room);
  ladder(room);
  den(room);
  if (cartello) {
    mesh(room, G.rbox(4.3, 0.95, 0.12, 0.03), WOOD, { pos: [TUNNEL.x, 5.25, WALL_Z + 0.42], rot: [0, 0, 0.025] });
    plate(room, label(860, 170, cartello, { bg: '#2c3a30', fg: '#a8f06a', size: 96 }), 4, 0.75, [TUNNEL.x, 5.25, WALL_Z + 0.5], [0, 0, 0.025]);
  }
  if (scheda) {
    mesh(room, G.rbox(PLAN.w + 0.25, PLAN.h + 0.25, 0.1, 0.03), WOOD, { pos: [PLAN.x, PLAN.y, WALL_Z + 0.08] });
    plate(room, plan(scheda.titolo), PLAN.w, PLAN.h, [PLAN.x, PLAN.y, WALL_Z + 0.15]);
  }
  mergeStatic(room, { deep: true });
  scene.add(room);

  // la papera di gomma va con la corrente
  const duck = new THREE.Group();
  const yellow = std(0xffd23f, 0.35);
  mesh(duck, G.sphere(0.26, 24, 16), yellow, { scale: [1.25, 0.8, 1] });
  mesh(duck, G.sphere(0.17, 20, 14), yellow, { pos: [0.18, 0.28, 0] });
  mesh(duck, G.rbox(0.15, 0.05, 0.12, 0.02), std(0xf0702a, 0.5), { pos: [0.37, 0.26, 0] });
  for (const s of [-1, 1]) mesh(duck, G.sphere(0.025, 10, 8), std(0x1d1a18, 0.3), { pos: [0.3, 0.33, s * 0.09], shadow: false });
  mergeStatic(duck);
  duck.position.set(3, 0.05, CANAL.z0 + 0.75);
  scene.add(duck);

  for (const [x, y, z, color, power] of [[LADDER.x, 6, -2.5, 0xffd28c, 60], [3.4, 2.5, -3, 0x9dff5a, 26], [8.6, 5, -0.5, 0xffb060, 34], [-2, 1, 3.6, 0x7ddc4a, 16]]) {
    const glow = new THREE.PointLight(color, power, 14, 1.7);
    glow.position.set(x, y, z);
    scene.add(glow);
  }

  const v = (...p) => new THREE.Vector3(...p);
  return {
    spots: [['ladder', v(LADDER.x, 3.6, LADDER.z), 0.8, 3.5], ['plan', v(PLAN.x, PLAN.y, WALL_Z + 0.1), PLAN.w / 2, PLAN.h / 2]],
    shots: {
      ladder: { pos: v(LADDER.x, 3.5, LADDER.z + 3.4), look: v(LADDER.x, 8, LADDER.z), half: 0.5 },
      plan: { pos: v(PLAN.x - 0.4, PLAN.y, 1.5), look: v(PLAN.x, PLAN.y, WALL_Z), half: 2 },
    },
    update: (t) => {
      flow.offset.x = (-t * 0.03) % 1;
      duck.position.x = ((t * 0.5 + 16) % 28) - 14;
      duck.position.y = 0.04 + Math.sin(t * 2.4) * 0.035;
      duck.rotation.z = Math.sin(t * 1.9) * 0.1;
    },
  };
}
