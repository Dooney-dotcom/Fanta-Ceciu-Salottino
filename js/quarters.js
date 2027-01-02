import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { vinyl, std, soft, mesh, G, canvasTexture, mergeStatic } from './toon.js';
import { BLOCKS, CANALS, EMILIA, GATES, HIGHWAY, OUTER, PARK, PIAZZA, PORTICO, RAIL, RIVER, ROADS, SIGHTS, SPOKES, along, away, crossings, free, ground, inSuburbs, inset, mix, noise, plots, sides } from './plan.js';

// Quello che riempie la mappa fra un luogo e l'altro: case, palazzi, capannoni, alberi, ponti, autostrada, cascine. Tutto in copie (InstancedMesh).
// far = si vede sempre; fine = le minuzie, che la mappa accende solo da vicino.
export const PHONE = matchMedia('(pointer: coarse)').matches; // meno memoria: carte e ombre più piccole, meno minuzie
const TILE = 0x9e4a35;

const CHUNK = 26;
/** Tante copie della stessa forma: items = [{ pos, scale, turn, tip, color }]. Divise in riquadri: quelli fuori vista non si disegnano. */
export function crowd(parent, geometry, material, items, shadow = true) {
  const chunks = new Map();
  for (const it of items) {
    const key = `${Math.floor(it.pos[0] / CHUNK)}|${Math.floor(it.pos[2] / CHUNK)}`;
    if (!chunks.has(key)) chunks.set(key, []);
    chunks.get(key).push(it);
  }
  const at = new THREE.Object3D();
  at.rotation.order = 'YXZ';
  const color = new THREE.Color();
  for (const chunk of chunks.values()) {
    const m = new THREE.InstancedMesh(geometry, material, chunk.length);
    chunk.forEach((it, i) => {
      at.position.set(...it.pos);
      at.rotation.set(it.tip ?? 0, it.turn ?? 0, 0);
      at.scale.set(...it.scale);
      at.updateMatrix();
      m.setMatrixAt(i, at.matrix);
      m.setColorAt(i, color.set(it.color ?? 0xffffff));
    });
    m.castShadow = shadow;
    m.receiveShadow = true;
    parent.add(m);
  }
}
const cube = new THREE.BoxGeometry(1, 1, 1);
/** Carrozzeria: un metro per uno, angoli appena smussati (ce ne sono migliaia). */
export const shell = () => new RoundedBoxGeometry(1, 1, 1, 1, 0.14);
const pick = (list, n) => list[Math.floor(noise(n) * list.length)];

/** Muri intonacati: sotto portico, botteghe o porte; sopra finestre con le persiane. Il colore lo mette ogni casa. */
const facade = (ground, shutters, tall) => canvasTexture(256, 256, (g, w, h) => {
  g.fillStyle = '#fff';
  g.fillRect(0, 0, w, h);
  g.fillStyle = 'rgba(70,30,20,.13)';
  g.fillRect(0, 0, w, 10);
  g.fillRect(0, 150, w, 7);
  for (let i = 0; i < 3; i++) {
    const x = 18 + i * 80;
    g.fillStyle = '#6a4436';
    if (ground === 'portico') {
      g.beginPath();
      g.moveTo(x, h);
      g.lineTo(x, 202);
      g.arc(x + 30, 202, 30, Math.PI, 0);
      g.lineTo(x + 60, h);
      g.fill();
    } else if (ground === 'shop') {
      g.fillRect(x - 6, 172, 72, h - 172);
      g.fillStyle = i === 1 ? '#8a5a40' : '#ffe2a0';
      g.fillRect(x, 186, 60, h - 186);
      g.fillStyle = ['#c23b4e', '#2f7a5a', '#d98a2b'][i];
      g.fillRect(x - 6, 166, 72, 16);
    } else if (i === 1) {
      g.fillRect(x + 8, 178, 44, h - 178);
      g.fillStyle = '#8a5a40';
      g.fillRect(x + 13, 184, 34, h - 184);
    } else {
      g.fillStyle = '#41566b';
      g.fillRect(x + 14, 180, 32, 36);
    }
    for (const y of tall ? [22] : [26, 92]) {
      const high = tall ? 104 : 42;
      g.fillStyle = 'rgba(90,50,30,.25)';
      g.fillRect(x + 2, y + high, 56, 6);
      g.fillStyle = shutters;
      g.fillRect(x + 6, y, 48, high);
      g.fillStyle = '#41566b';
      g.fillRect(x + 18, y, 24, high);
      g.fillStyle = '#ffffff';
      g.fillRect(x + 29, y, 2, high);
      if (tall) { // il balcone
        g.fillStyle = '#4b4038';
        g.fillRect(x, y + high - 26, 60, 4);
        for (let b = 0; b < 10; b++) g.fillRect(x + 1 + b * 6.2, y + high - 24, 2, 26);
      }
    }
  }
});
/** Palazzi di periferia: finestre in fila e balconi. */
const flats = () => canvasTexture(256, 256, (g, w, h) => {
  g.fillStyle = '#fff';
  g.fillRect(0, 0, w, h);
  for (let j = 0; j < 6; j++) for (let i = 0; i < 6; i++) {
    g.fillStyle = (i * 5 + j * 3) % 7 ? '#5b7389' : '#ffe2a0';
    g.fillRect(12 + i * 40, 14 + j * 40, 24, 20);
    g.fillStyle = i % 3 === 1 ? 'rgba(150,70,50,.6)' : 'rgba(120,80,50,.35)';
    g.fillRect(8 + i * 40, 34 + j * 40, 32, i % 3 === 1 ? 10 : 5);
  }
});
/** Coppi: file di tegole, tinte dal colore del tetto. */
const tiles = () => canvasTexture(128, 128, (g, w, h) => {
  g.fillStyle = '#fff';
  g.fillRect(0, 0, w, h);
  for (let j = 0; j < 8; j++) for (let i = 0; i < 16; i++) {
    g.fillStyle = `rgba(80,25,10,${0.05 + noise(i * 13 + j * 7) * 0.16})`;
    g.fillRect(i * 8, j * 16, 8, 16);
    g.fillStyle = 'rgba(80,25,10,.22)';
    g.fillRect(i * 8 + 6, j * 16, 2, 16);
    g.fillRect(i * 8, j * 16 + 14, 8, 2);
  }
});

/** Tetto a quattro falde, un metro per uno. */
export function hipRoof() {
  const g = new THREE.ConeGeometry(Math.SQRT1_2, 1, 4, 1).rotateY(Math.PI / 4).toNonIndexed();
  g.computeVertexNormals();
  return g;
}
/** Tetto a due falde, un metro per uno, col colmo lungo x. */
export function gableRoof() {
  const [a, b, c, d, e, f] = [[-0.5, -0.5, 0.5], [0.5, -0.5, 0.5], [0.5, 0.5, 0], [-0.5, 0.5, 0], [0.5, -0.5, -0.5], [-0.5, -0.5, -0.5]];
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([a, b, c, a, c, d, e, f, d, e, d, c, b, e, c, f, a, d].flat(), 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1, 0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1, 0, 0, 0.1, 0, 0, 0.1, 0, 0, 0.1, 0, 0, 0.1], 2));
  g.computeVertexNormals();
  return g;
}

// le case comuni hanno colori tenui, diversi da quartiere a quartiere: devono risaltare monumenti e luoghi
const QUARTERS = [[0xf0d9a0, 0xe9cb86, 0xf4e4bb], [0xefcdb8, 0xe6b9a0, 0xf4dccb], [0xf3ead6, 0xe9dcc0, 0xf8f2e4], [0xe8c49a, 0xf0d8b4, 0xdfb184], [0xecc9c0, 0xf4dfd6, 0xe2b6ac]];
const PALE = [0xf6efe0, 0xefe5d0, 0xf3ead9, 0xe9e2d6, 0xf1dfc6];
const ROOFS = [0xc98f70, 0xbd8063, 0xcf9c7c, 0xb57558];
const CARS = [0xd8433a, 0x3f7fd0, 0xf3f1ec, 0x4a8f5a, 0xe8b93a, 0x5b626b, 0x9fb4c4, 0x22334f];

/** Una macchina ferma, per le copie di cars(). */
const parked = (x, z, turn, n, y = 0) => ({ x, z, y, turn, color: pick(CARS, n + 0.7) });
function cars(parent, all) {
  crowd(parent, shell(), vinyl({ roughness: 0.45 }), all.map(({ x, z, y, turn, color }) => ({ pos: [x, y + 0.065, z], scale: [0.34, 0.09, 0.16], turn, color })));
  crowd(parent, cube, vinyl({ roughness: 0.3 }), all.map(({ x, z, y, turn }) => ({ pos: [x, y + 0.13, z], scale: [0.18, 0.08, 0.14], turn, color: 0x2b3a4e })));
}

/** Riempie gli isolati. Ritorna dove piantare gli alberi: [[x, z, raggio, altezza]]. */
export function houses(far, fine) {
  const styles = [[], [], [], []]; // case, divise per facciata
  const gables = [];
  const hips = [];
  const towers = [];
  const plain = []; // comignoli, tetti piani, cabine
  const sheds = [];
  const green = [];
  const lot = []; // macchine
  const stalls = []; // tende dei negozi e ombrelloni
  const home = ({ x, z, turn, w, d, h, color, n, hip, y = 0 }) => {
    styles[Math.floor(noise(n + 40) * 4)].push({ pos: [x, y + h / 2, z], scale: [w, h, d], turn, color });
    const roof = pick(ROOFS, n + 31);
    const rise = 0.17 + noise(n + 33) * 0.07;
    (hip ? hips : gables).push({ pos: [x, y + h + rise / 2, z], scale: [w + (hip ? 0.07 : 0.012), rise, d + 0.1], turn, color: roof });
    if (noise(n + 34) < 0.4) plain.push({ pos: [x + Math.cos(turn) * w * 0.24, y + h + rise, z - Math.sin(turn) * w * 0.24], scale: [0.07, 0.17, 0.07], turn, color: 0xd9b59c });
    if (noise(n + 35) < 0.07) { // l'altana
      styles[1].push({ pos: [x, y + h + rise, z], scale: [0.2, 0.2, 0.2], turn, color });
      hips.push({ pos: [x, y + h + rise + 0.14, z], scale: [0.26, 0.1, 0.26], turn, color: roof });
    }
  };

  for (const block of BLOCKS) {
    const { poly, x: cx, z: cz, kind, n: b } = block;
    const a = Math.atan2(cx, cz);
    const colors = QUARTERS[Math.floor(((a + Math.PI + 0.3) / (Math.PI * 2)) * 5) % 5];
    if (kind === 'corte') {
      sides(poly).forEach(({ x, z, dx, dz, len, nx, nz, turn }, e) => { // case a schiera tutt'attorno: ogni lato lascia l'angolo a quello prima
        const D = 0.5;
        const count = Math.round((len - D) / 0.52);
        if (count < 1) return;
        const w = (len - D) / count;
        for (let i = 0; i < count; i++) {
          const n = b * 97 + e * 23 + i;
          const s = D + (i + 0.5) * w;
          const [hx, hz] = [x + dx * s - nx * D * 0.5, z + dz * s - nz * D * 0.5];
          if (!free(hx, hz, 0.24)) continue;
          home({ x: hx, z: hz, turn, w, d: D, h: 0.46 + noise(n + 5) * 0.36, color: colors[n % 3], n, hip: i === count - 1 });
          if (noise(n + 9) < 0.16) stalls.push({ pos: [hx + nx * 0.32, 0.23, hz + nz * 0.32], scale: [w * 0.8, 0.02, 0.18], turn, tip: 0.45, color: pick([0xc23b4e, 0x2f7a5a, 0xe8b93a, 0xf3f1ec, 0x3f6fae], n) });
        }
      });
      const yard = inset(poly, 0.75);
      if (yard.length > 2 && free(cx, cz, 0.3)) for (let i = 0; i < 5; i++) {
        const [px, pz] = pick(yard, b + i);
        green.push([mix(cx, px, noise(b + i * 3)), mix(cz, pz, noise(b + i * 3)), 0.12 + noise(b + i) * 0.1]);
      }
    } else if (kind === 'piazzetta') {
      sides(inset(poly, 0.35)).forEach(({ x, z }, i) => free(x, z, 0.2) && green.push([x, z, 0.2 + noise(i + b) * 0.06]));
      for (let i = 0; i < 4; i++) {
        const [x, z] = [cx + Math.cos(i * 1.57 + 0.5) * 0.5, cz + Math.sin(i * 1.57 + 0.5) * 0.4];
        if (free(x, z, 0.2)) stalls.push({ umbrella: true, pos: [x, 0.3, z], color: [0xc23b4e, 0xe8b93a, 0x2f7a5a, 0x3f6fae][b % 4] });
      }
    } else if (kind === 'case' || kind === 'ville') {
      const big = kind === 'ville';
      const pitch = big ? 1.35 : 0.82;
      sides(inset(poly, 0.18)).forEach(({ x, z, dx, dz, len, nx, nz, turn }, e) => {
        const D = 0.46;
        const count = Math.floor((len - D) / pitch);
        for (let i = 0; i < count; i++) {
          const n = b * 97 + e * 23 + i;
          const s = D + ((i + 0.5) * (len - D)) / count;
          const [hx, hz] = [x + dx * s - nx * D * 0.55, z + dz * s - nz * D * 0.55];
          if (!free(hx, hz, 0.34)) continue;
          if (noise(n + 2) < 0.14) { green.push([hx, hz, 0.2 + noise(n) * 0.08]); continue; }
          home({ x: hx, z: hz, turn, w: (big ? 0.62 : 0.46) + noise(n + 3) * 0.14, d: D, h: 0.32 + noise(n + 5) * 0.26, color: pick(PALE, n + 6), n, hip: noise(n + 7) < 0.6 });
          const [gx, gz] = [hx + dx * pitch * 0.5, hz + dz * pitch * 0.5];
          if (free(gx, gz, 0.15)) green.push([gx, gz, 0.09 + noise(n + 12) * 0.08, big && noise(n + 13) < 0.4 ? 2.4 : 1]);
          if (big && noise(n + 14) < 0.35) plain.push({ pos: [hx - nx * 0.62, 0.02, hz - nz * 0.62], scale: [0.4, 0.03, 0.22], turn, color: 0x5fc4e6 }); // la piscina
        }
      });
      for (let i = 0; i < 7; i++) { const k = 0.12 + noise(b + i * 5) * 0.4; const [x, z] = [mix(cx, poly[i % poly.length][0], k), mix(cz, poly[i % poly.length][1], k)]; if (free(x, z, 0.2)) green.push([x, z, 0.14 + noise(b + i) * 0.1]); }
    } else if (kind === 'palazzi') {
      for (const { x, z, turn } of plots(block)) {
        const n = Math.round(x * 53 + z * 97);
        const h = 0.95 + noise(n + 4) * 0.85;
        towers.push({ pos: [x, h / 2, z], scale: [1.35, h, 0.5], turn, color: pick(PALE, n) });
        plain.push({ pos: [x, h + 0.02, z], scale: [1.4, 0.05, 0.56], turn, color: 0xb9b2a6 }, { pos: [x, h + 0.1, z], scale: [0.3, 0.14, 0.24], turn, color: 0xd9d2c6 });
      }
      sides(inset(poly, 0.16)).forEach(({ x, z, dx, dz, len }, e) => { for (let s = 0.4; s < len; s += 0.75) if (free(x + dx * s, z + dz * s, 0.15)) green.push([x + dx * s, z + dz * s, 0.12 + noise(b + e + s) * 0.05]); });
    } else if (kind === 'capannoni') {
      for (const { x, z, turn } of plots(block)) {
        const n = Math.round(x * 41 + z * 83);
        plain.push({ pos: [x, 0.21, z], scale: [1.5, 0.42, 1.1], turn, color: pick([0xe6dfd0, 0xd8dde0, 0xe9d3b4, 0xcfd8d2], n) });
        for (let i = -1; i <= 1; i++) sheds.push({ pos: [x + Math.sin(turn) * i * 0.36, 0.5, z + Math.cos(turn) * i * 0.36], scale: [1.52, 0.17, 0.37], turn, color: pick([0x8fa3ad, 0xb0705a, 0x7f98a8], n + 1) });
        for (const s of [-0.4, 0.4]) plain.push({ pos: [x + Math.cos(turn) * s + Math.sin(turn) * 0.55, 0.13, z - Math.sin(turn) * s + Math.cos(turn) * 0.55], scale: [0.32, 0.26, 0.03], turn, color: 0x5f7486 });
      }
    } else if (kind === 'parco') {
      sides(inset(poly, 0.28)).forEach(({ x, z, dx, dz, len }, e) => { for (let s = 0.2; s < len; s += 0.55) if (free(x + dx * s, z + dz * s, 0.2)) green.push([x + dx * s, z + dz * s, 0.17 + noise(b + e * 9 + s) * 0.1]); });
      for (let i = 0; i < 6; i++) { const p = poly[i % poly.length]; const [x, z] = [mix(cx, p[0], 0.42 + noise(b + i) * 0.1), mix(cz, p[1], 0.42)]; if (free(x, z, 0.2)) green.push([x, z, 0.2]); }
    } else if (kind === 'campo') {
      sides(inset(poly, 0.08)).forEach(({ x, z, dx, dz, len }) => { for (let s = 0.2; s < len; s += 0.8) if (free(x + dx * s, z + dz * s, 0.12)) green.push([x + dx * s, z + dz * s, 0.11]); });
    } else if (kind === 'parcheggio') {
      for (const { x, z, turn } of plots(block)) if (noise(x * 7 + z) < 0.7) lot.push(parked(x, z, turn + Math.PI / 2, x * 13 + z));
    } else if (kind === 'orti') {
      for (const { x, z, turn } of plots(block)) if (noise(x * 3 + z * 5) < 0.3) plain.push({ pos: [x, 0.09, z], scale: [0.2, 0.18, 0.16], turn, color: 0x9a7350 });
    }
    // macchine in sosta lungo il marciapiede, fuori dal centro
    if (kind === 'case' || kind === 'palazzi') for (const { x, z, dx, dz, len, nx, nz, turn } of sides(poly)) for (let s = 0.5; s < len - 0.4; s += 0.46) {
      const n = b * 31 + s * 17 + turn * 5;
      const [px, pz] = [x + dx * s + nx * 0.12, z + dz * s + nz * 0.12];
      if (noise(n) < 0.34 && free(px, pz, 0.1)) lot.push(parked(px, pz, turn, n));
    }
  }

  // cascine nella pianura e ville sui colli
  const bales = [];
  for (let i = 0; i < 420; i++) {
    const [x, z] = [mix(-82, 82, noise(i + 900)), mix(-72, 50, noise(i + 1900))];
    const y = ground(x, z);
    const hill = y > 0.6;
    if (inSuburbs(x * 0.94, z * 0.94) || !free(x, z, 1.3) || noise(i + 5) > (hill ? 0.55 : 0.3)) continue;
    const turn = hill ? noise(i) * 3 : -0.22 + (i % 2) * (Math.PI / 2);
    const [c, s] = [Math.cos(turn), Math.sin(turn)];
    const at = (a, b) => [x + a * c + b * s, z - a * s + b * c];
    const base = { y: y - 0.12, turn, n: i * 7 };
    home({ ...base, x, z, w: 0.95, d: 0.55, h: 0.6, color: pick(PALE, i), hip: hill });
    for (let k = 0; k < (hill ? 4 : 3); k++) { const [tx, tz] = at(-0.8 + k * 0.5, hill ? 0.62 : -0.6); green.push([tx, tz, 0.16, hill ? 2.6 : 1.1]); }
    if (hill) continue;
    const [bx, bz] = at(1.05, 0.25);
    plain.push({ pos: [bx, 0.22, bz], scale: [0.6, 0.44, 0.9], turn, color: 0xc27a5a });
    gables.push({ pos: [bx, 0.55, bz], scale: [0.95, 0.24, 0.68], turn: turn + Math.PI / 2, color: ROOFS[1] });
    for (let k = 0; k < 5; k++) { const [hx, hz] = at(-1.6 + (k % 3) * 0.42, 0.9 + Math.floor(k / 3) * 0.4); bales.push({ pos: [hx, 0.11, hz], scale: [1, 1, 1], turn: turn + noise(k + i), tip: Math.PI / 2, color: 0xe0bd62 }); }
  }

  const box = cube;
  [facade('portico', '#6d8f70'), facade('shop', '#8a6248'), facade('door', '#6d8f70', true), facade('portico', '#9a5b48')].forEach((map, i) => crowd(far, box, vinyl({ map, roughness: 0.85 }), styles[i]));
  crowd(far, box, vinyl({ map: flats(), roughness: 0.85 }), towers);
  const roof = vinyl({ map: tiles(), roughness: 0.9 });
  crowd(far, gableRoof(), roof, gables);
  crowd(far, hipRoof(), roof, hips);
  crowd(far, gableRoof(), vinyl({ roughness: 0.8 }), sheds);
  crowd(far, box, vinyl({ roughness: 0.9 }), plain);
  crowd(far, G.cyl(0.11, 0.11, 0.2, 12), vinyl({ roughness: 1 }), bales);
  cars(fine, PHONE ? lot.filter((_, i) => i % 2) : lot);
  crowd(fine, box, vinyl({ roughness: 0.8 }), stalls.filter((s) => !s.umbrella));
  // ombrelloni: nelle piazzette, in piazza e al mercato della Montagnola
  const umbrellas = stalls.filter((s) => s.umbrella);
  for (let i = 0; i < 5; i++) umbrellas.push({ pos: [PIAZZA.x0 + 1.6 + i * 0.62, 0.3, PIAZZA.z1 - 0.45], color: i % 2 ? 0xfdf4de : 0xc23b4e }, { pos: [PIAZZA.x1 - 0.5 - i * 0.62, 0.3, PIAZZA.z1 - 0.45], color: i % 2 ? 0xfdf4de : 0x2f7a5a });
  crowd(fine, new THREE.ConeGeometry(0.24, 0.12, 8), vinyl({ roughness: 0.8 }), umbrellas.map((u) => ({ ...u, scale: [1, 1, 1] })));
  crowd(fine, G.cyl(0.012, 0.012, 0.3, 5), vinyl(), umbrellas.map(({ pos: [x, , z] }) => ({ pos: [x, 0.15, z], scale: [1, 1, 1], color: 0xf3f1ec })));
  crowd(fine, G.cyl(0.09, 0.09, 0.02, 10), vinyl(), umbrellas.map(({ pos: [x, , z] }) => ({ pos: [x, 0.12, z], scale: [1, 1, 1], color: 0xe9dcc0 })));
  const tents = Array.from({ length: 14 }, (_, i) => {
    const a = (i / 14) * Math.PI * 2;
    return { x: SIGHTS.montagnola.x + Math.cos(a) * 1.15, z: SIGHTS.montagnola.z + Math.sin(a) * 1, turn: -a, color: pick([0xc23b4e, 0xf3f1ec, 0x3f6fae, 0xe8b93a], i) };
  });
  crowd(fine, box, vinyl(), tents.map(({ x, z, turn }) => ({ pos: [x, 0.08, z], scale: [0.2, 0.16, 0.32], turn, color: 0xb98a5a })));
  crowd(fine, gableRoof(), vinyl(), tents.map(({ x, z, turn, color }) => ({ pos: [x, 0.33, z], scale: [0.36, 0.12, 0.4], turn, color })));
  return green;
}

export function trees(far, fine, gardens) {
  const all = [];
  const GREENS = [0x5f9c46, 0x73ad4f, 0x4f8a42, 0x86b956];
  const add = (x, z, r, tall = 1) => all.push({ x, z, r, tall });
  const ring = [...GATES, GATES[0]];
  for (const side of [-0.8, 0.8]) for (const { x, z } of along(ring, 0.62, { side, from: 0.3 })) if (ROADS.slice(1).every(([points, w]) => away(points, x, z) > w + 0.14)) add(x, z, 0.19); // il verde dei viali
  for (const [x, z, r, tall] of gardens) add(x, z, r, tall);
  for (const [{ x, z }, rx, rz, count] of [[PARK, 4.2, 2.9, 62], [PARK, 3, 2.05, 34], [PARK, 3.6, 2.5, 30], [SIGHTS.montagnola, 1.75, 1.5, 26], [SIGHTS.races, 4.3, 2.7, 60]]) for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2;
    if (rx === 4.3 && Math.sin(a) < -0.8) continue; // all'ippodromo lì c'è la tribuna
    const k = 0.95 + noise(i + count) * 0.12;
    add(x + Math.cos(a) * rx * k, z + Math.sin(a) * rz * k, 0.17 + noise(i + 4) * 0.13);
  }
  for (const road of [...OUTER, EMILIA]) for (const side of [-0.55, 0.55]) for (const { x, z } of along(road, 1.15, { side })) if (!inSuburbs(x, z) && free(x, z, 0.1) && Math.abs(x) < 85 && z > -75) add(x, z, 0.17, 2.6); // pioppi lungo le strade di campagna
  for (const side of [-2.3, 2.3]) for (const { x, z } of along(RIVER, 0.8, { side })) if (free(x, z, 0.2) && noise(x + z) < 0.75) add(x, z, 0.22 + noise(x * 3) * 0.14);
  const tries = PHONE ? 6200 : 12400;
  for (let i = 0; i < tries; i++) { // boschi sui colli, qualche albero in pianura
    const [x, z] = [mix(-88, 88, noise(i + 40)), mix(-78, 78, noise(i + 20000))];
    const high = ground(x, z);
    const wild = high > 0.5 ? 0.72 : 0.09;
    if (noise(i + 5) < wild && !inSuburbs(x, z) && free(x, z, 0.2)) add(x, z, 0.2 + noise(i + 8) * 0.16, noise(i + 6) > 0.84 ? 2.5 : 1);
  }
  for (let i = 0; i < tries * 0.95; i++) { // più fitti a macchie, con le radure in mezzo
    const [x, z] = [mix(-78, 78, noise(i + 60000)), mix(17, 78, noise(i + 90000))];
    if (Math.sin(x * 0.33 + Math.sin(z * 0.2) * 2) * Math.sin(z * 0.41 + 1) > 0.05 && ground(x, z) > 0.5 && free(x, z, 0.3)) add(x, z, 0.22 + noise(i + 8) * 0.18, noise(i + 6) > 0.9 ? 2.3 : 1.05);
  }
  for (let v = 0; v < 26; v++) { // vigne sui colli
    const [cx, cz] = [mix(-45, 45, noise(v + 77)), mix(22, 40, noise(v + 177))];
    if (ground(cx, cz) < 0.5 || !free(cx, cz, 2)) continue;
    for (let i = 0; i < 5; i++) for (let j = 0; j < 9; j++) all.push({ x: cx - 1.4 + j * 0.3, z: cz - 0.9 + i * 0.42, r: 0.1, tall: 1, vine: true });
  }
  const spare = all.filter(({ x, z, vine }) => vine || !crowdedByVines(all, x, z));
  crowd(far, new THREE.IcosahedronGeometry(1, 1), vinyl({ roughness: 0.95 }), spare.map(({ x, z, r, tall, vine }, i) => ({
    pos: [x, ground(x, z) + r * tall * 0.8 + (vine ? 0.03 : r * 0.55), z], scale: [vine ? 0.17 : r, r * tall, vine ? 0.07 : r], turn: vine ? 0 : i, color: vine ? 0x6d9150 : tall > 1.5 ? 0x3f7440 : pick(GREENS, i),
  })));
  crowd(fine, new THREE.CylinderGeometry(0.16, 0.2, 1, 5, 1, true), vinyl({ roughness: 1 }), spare.filter((t) => !t.vine).map(({ x, z, r }) => ({ pos: [x, ground(x, z) + r * 0.4, z], scale: [r, r, r], color: 0x7a5738 })), false);
}
/** Un albero nel mezzo di una vigna? */
const crowdedByVines = (() => {
  let rowsOfVines;
  return (all, x, z) => {
    rowsOfVines ??= all.filter((t) => t.vine);
    return ground(x, z) > 0.5 && rowsOfVines.some((t) => Math.abs(t.x - x) < 0.4 && Math.abs(t.z - z) < 0.4);
  };
})();

/** Il portico che sale al colle: un arco dopo l'altro. */
export function portico(far) {
  const path = new THREE.CatmullRomCurve3(PORTICO.map(([x, z]) => new THREE.Vector3(x, 0, z)), false, 'catmullrom', 0.3);
  const steps = 120;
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
  crowd(far, cube, vinyl({ map: arch, roughness: 0.85 }), items.map(({ x, y, z, turn, len }) => ({ pos: [x, y + 0.1, z], scale: [len + 0.02, 0.5, 0.28], turn, color: 0xf0b27a })));
  crowd(far, hipRoof(), vinyl({ roughness: 0.9 }), items.map(({ x, y, z, turn, len }) => ({ pos: [x, y + 0.41, z], scale: [len + 0.14, 0.14, 0.44], turn, color: TILE })));
}

/** L'altezza del viadotto dell'autostrada: sotto ci passano strade e treni. */
export const DECK = 0.72;
/** Autostrada, ponti sul fiume, lampioni, pali della ferrovia, muretti. */
export function works(far, fine) {
  const concrete = 0xcfc8ba;
  const deck = along(HIGHWAY, 0.8).filter(({ x }) => Math.abs(x) < 100);
  const grey = vinyl({ roughness: 0.95 });
  const side = ({ x, z, dx, dz }, s) => [x - dz * s, z + dx * s];
  crowd(far, cube, grey, [
    ...deck.map(({ x, z, turn }) => ({ pos: [x, DECK - 0.07, z], scale: [0.96, 0.1, 1.72], turn, color: 0x8e8c88 })),
    ...deck.flatMap((d) => [-0.88, 0, 0.88].map((s) => { const [x, z] = side(d, s); return { pos: [x, DECK + 0.03, z], scale: [0.96, 0.12, 0.05], turn: d.turn, color: s ? 0xe9e4d8 : 0x8fb267 }; })),
    ...deck.filter((_, i) => i % 3 === 0).filter(({ x, z }) => ROADS.every(([p, w]) => p === HIGHWAY || away(p, x, z) > w + 0.2)).flatMap((d) => [-0.5, 0.5].map((s) => { const [x, z] = side(d, s); return { pos: [x, DECK / 2 - 0.05, z], scale: [0.18, DECK - 0.1, 0.22], turn: d.turn, color: concrete }; })),
  ]);
  crowd(fine, cube, vinyl({ roughness: 0.9 }), deck.flatMap((d) => [-0.44, 0.44].map((s) => { const [x, z] = side(d, s); return { pos: [x, DECK - 0.012, z], scale: [0.34, 0.006, 0.03], turn: d.turn, color: 0xffffff }; })), false);

  // i ponti: parapetti e piloni dove una strada passa sul fiume o su un canale
  const spans = [];
  for (const [points, w] of ROADS) {
    if (points === HIGHWAY || points === PORTICO) continue;
    for (const { x, z, turn } of crossings(points, RIVER)) spans.push({ x, z, turn, w, len: 4.6 });
    for (const c of CANALS) for (const { x, z, turn } of crossings(points, c)) spans.push({ x, z, turn, w, len: 1.1 });
  }
  const local = ({ x, z, turn }, a, b) => [x + Math.cos(turn) * a + Math.sin(turn) * b, z - Math.sin(turn) * a + Math.cos(turn) * b];
  crowd(far, cube, vinyl({ roughness: 0.9 }), spans.flatMap((b) => [-1, 1].flatMap((s) => {
    const [x, z] = local(b, 0, s * (b.w + 0.08));
    const piers = b.len > 2 ? [-1, 0, 1].map((k) => { const [px, pz] = local(b, k * 0.95, s * (b.w + 0.16)); return { pos: [px, 0.1, pz], scale: [0.24, 0.2, 0.22], turn: b.turn, color: 0xb98a6a }; }) : [];
    return [{ pos: [x, 0.09, z], scale: [b.len, 0.18, 0.1], turn: b.turn, color: 0xd9a27c }, ...piers];
  })));

  // lampioni lungo viali e strade grandi, pali della corrente lungo i binari
  const lamps = [
    ...along([...GATES, GATES[0]], 1.7, { from: 0.8 }),
    ...[...OUTER, ...SPOKES, EMILIA].flatMap((r) => along(r, 1.7, { side: 0.36, from: 1 })).filter(({ x, z }) => inSuburbs(x, z)),
  ].filter(({ x, z }) => !(x > PIAZZA.x0 && x < PIAZZA.x1 && z > PIAZZA.z0 && z < PIAZZA.z1));
  crowd(fine, G.cyl(0.012, 0.018, 0.42, 5), vinyl(), lamps.map(({ x, z }) => ({ pos: [x, 0.21, z], scale: [1, 1, 1], color: 0x3a4048 })), false);
  crowd(fine, new THREE.IcosahedronGeometry(0.04, 1), new THREE.MeshBasicMaterial({ toneMapped: false }), lamps.map(({ x, z }) => ({ pos: [x, 0.43, z], scale: [1, 1, 1], color: 0xffe9b0 })), false);
  const poles = along(RAIL, 2.4, { side: 0.6 }).filter(({ x, z }) => Math.abs(x) < 90 && away(HIGHWAY, x, z) > 1.3);
  crowd(fine, cube, vinyl(), poles.flatMap(({ x, z, turn, dx, dz }) => [{ pos: [x, 0.35, z], scale: [0.04, 0.7, 0.04], turn, color: 0x7d858c }, { pos: [x + dz * 0.3, 0.66, z - dx * 0.3], scale: [0.03, 0.03, 0.66], turn, color: 0x7d858c }]), false);

  // l'arco del Meloncello, dove il portico scavalca la strada e comincia a salire
  const g = new THREE.Group();
  g.position.set(SIGHTS.meloncello.x, ground(SIGHTS.meloncello.x, SIGHTS.meloncello.z), SIGHTS.meloncello.z);
  g.scale.setScalar(1.8);
  for (const s of [-1, 1]) mesh(g, G.rbox(0.14, 0.5, 0.34, 0.02), soft(0xf0b27a), { pos: [s * 0.26, 0.25, 0] });
  mesh(g, G.rbox(0.7, 0.16, 0.38, 0.02), soft(0xf6ead2), { pos: [0, 0.54, 0] });
  mesh(g, G.cyl(0.02, 0.26, 0.16, 4), std(TILE, 0.9), { pos: [0, 0.7, 0], rot: [0, Math.PI / 4, 0], scale: [1.4, 1, 0.8] });
  mergeStatic(g);
  far.add(g);
}
