import { canvasTexture } from './toon.js';
import { BLOCKS, CANALS, CENTRE, EMILIA, GATES, HIGHWAY, HILL_SHADES, LAND, OUTER, PARK, PIAZZA, PLACES, PORTICO, RAIL, RIVER, SIGHTS, SPOKES, inSuburbs, inset, noise, plots } from './plan.js';

export const GRASS = '#93b266';
const STREETS = '#f7f0df';
const BLOCK_COLORS = { corte: ['#e2d2b4', '#ddcaa8', '#e8dabd'], piazzetta: ['#f0dcc4'], case: ['#c3d596', '#cbd99f', '#bbd08c'], ville: ['#b9d08a', '#c3d596'], palazzi: ['#d9dcb4', '#e2ddc2'], capannoni: ['#cfc9ba', '#d6d0c0'], parco: ['#8fbd62'], campo: ['#a9c87a'], orti: ['#c5b083'], parcheggio: ['#b9b6ae'] };

/** La carta stesa sul terreno: campi, città, strade, fiume, binari. area = il pezzo da disegnare, px = quanto è larga l'immagine. */
export const chart = (area, px) => canvasTexture(px, Math.round((px * (area.z1 - area.z0)) / (area.x1 - area.x0)), (g, w) => {
  const { x0, x1, z0, z1 } = area;
  const k = w / (x1 - x0);
  const fine = k > 25; // le minuzie solo dove si possono vedere
  const near = (x, z, r) => x > x0 - r && x < x1 + r && z > z0 - r && z < z1 + r;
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
  const shape = (poly, color) => {
    if (poly.length < 3) return;
    g.beginPath();
    for (const p of poly) g.lineTo(...p);
    g.closePath();
    g.fillStyle = color;
    g.fill();
  };
  /** Disegna in un riquadro w × d centrato in (x, z) e girato: draw riceve coordinate locali. */
  const box = ({ x, z, turn }, draw) => {
    g.save();
    g.translate(x, z);
    g.rotate(-turn);
    draw();
    g.restore();
  };
  g.fillStyle = GRASS;
  g.fillRect(x0, z0, x1 - x0, z1 - z0);

  // la pianura, a riquadri come l'hanno lasciata i romani: campi arati, prati, filari, fossi
  g.save();
  g.rotate(0.22);
  const crops = ['#b7c274', '#a5ba6c', '#d3c37f', '#8cab61', '#dccb8c', '#99b56d', '#c4a873'];
  const [FW, FD] = [5.4, 4.3];
  for (let i = -26; i < 26; i++) for (let j = -26; j < 10; j++) {
    const n = (i + 30) * 61 + j + 30;
    const [x, z] = [i * FW, j * FD];
    const [mx, mz] = [(x + FW / 2) * Math.cos(0.22) - (z + FD / 2) * Math.sin(0.22), (x + FW / 2) * Math.sin(0.22) + (z + FD / 2) * Math.cos(0.22)];
    if (mz > 15 - Math.abs(mx) * 0.12 || !near(mx, mz, 4) || noise(n) < 0.12) continue;
    const split = noise(n + 3) < 0.35 ? 2 : 1; // qualche campo è diviso in due
    for (let s = 0; s < split; s++) {
      const [fx, fw] = [x + 0.1 + (s * FW) / split, FW / split - 0.2];
      g.fillStyle = crops[Math.floor(noise(n + 7 + s * 5) * crops.length)];
      g.fillRect(fx, z + 0.1, fw, FD - 0.2);
      const vines = noise(n + 11 + s) < 0.2;
      const step = vines ? 0.42 : 0.24;
      const [color, width, dash] = vines ? ['#6d9150', 0.14, [0.03, 0.2]] : ['rgba(80,95,40,.16)', 0.06, []];
      if ((n + s) % 2) for (let r = step; r < fw - 0.1; r += step) line([[fx + r, z + 0.25], [fx + r, z + FD - 0.25]], width, color, dash);
      else for (let r = step; r < FD - 0.3; r += step) line([[fx + 0.15, z + r], [fx + fw - 0.15, z + r]], width, color, dash);
    }
    if (noise(n + 21) < 0.2) line([[x, z], [x + FW, z]], 0.12, '#7fb8cf');
  }
  g.restore();
  for (const [x, z, r] of HILL_SHADES) {
    if (!near(x, z, r * 1.7)) continue;
    const shade = g.createRadialGradient(x, z, r * 0.3, x, z, r * 1.7);
    shade.addColorStop(0, 'rgba(98,140,72,.75)');
    shade.addColorStop(1, 'rgba(98,140,72,0)');
    blob(x, z, r * 1.7, r * 1.7, shade);
  }

  g.beginPath(); // dentro la periferia niente campi: prato
  for (let i = 0; i < 120; i++) {
    const a = (i / 120) * Math.PI * 2;
    let r = 60;
    while (r > 1 && !inSuburbs(Math.cos(a) * r, Math.sin(a) * r)) r -= 0.5;
    g.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  g.fillStyle = '#a6c370';
  g.fill();

  // la città: prima le strade, tutte insieme, poi sopra gli isolati col marciapiede attorno
  const outside = BLOCKS.filter(({ kind }) => kind !== 'corte' && kind !== 'piazzetta');
  for (const { poly } of outside) shape(inset(poly, -0.95), '#b7cb84'); // il prato attorno all'ultima fila
  for (const { poly } of outside) shape(inset(poly, -0.42), '#cfc4ae');
  for (const { poly } of outside) shape(inset(poly, -0.38), '#eee6d6');
  shape(GATES, STREETS);
  for (const block of BLOCKS) {
    const { poly, x, z, kind, n } = block;
    if (!near(x, z, 6)) continue;
    const colors = BLOCK_COLORS[kind];
    shape(inset(poly, -0.07), '#d8c7a6');
    shape(poly, colors[n % colors.length]);
    if (!fine) continue;
    if (kind === 'corte') { // in mezzo c'è il cortile: selciato o giardino
      shape(inset(poly, 0.56), noise(n + 8) < 0.45 ? '#a9c37a' : '#d2bd98');
    } else if (kind === 'piazzetta') {
      for (let d = 0.3; d < 1.6; d += 0.3) { const ring = inset(poly, d); if (ring.length > 2) line([...ring, ring[0]], 0.03, '#d9b391'); }
    } else if (kind === 'case' || kind === 'ville') {
      const hedge = inset(poly, 0.09);
      if (hedge.length > 2) line([...hedge, hedge[0]], 0.07, '#8fae5e');
    } else if (kind === 'palazzi') {
      shape(inset(poly, 0.5), '#b5cd86');
    } else if (kind === 'parco') {
      const path = inset(poly, 0.6);
      if (path.length > 2) {
        line([...path, path[0]], 0.2, '#efe3c0');
        for (let i = 0; i < path.length; i += 2) line([[x, z], path[i]], 0.16, '#efe3c0');
      }
      blob(x, z, 0.5, 0.5, '#efe3c0');
      blob(x, z, 0.32, 0.32, '#6cc0e2');
    } else if (kind === 'campo') {
      for (const spot of plots(block)) box(spot, () => {
        const clay = noise(n + 4) < 0.35;
        g.fillStyle = clay ? '#cf7f52' : '#58ad58';
        g.fillRect(-1.25, -0.75, 2.5, 1.5);
        if (!clay) for (let i = 0; i < 5; i += 2) { g.fillStyle = '#65ba62'; g.fillRect(-1.25 + i * 0.5, -0.75, 0.5, 1.5); }
        g.strokeStyle = '#fff';
        g.lineWidth = 0.04;
        g.strokeRect(-1.15, -0.65, 2.3, 1.3);
        g.strokeRect(-1.15, -0.32, 0.36, 0.64);
        g.strokeRect(0.79, -0.32, 0.36, 0.64);
        g.beginPath();
        g.moveTo(0, -0.65);
        g.lineTo(0, 0.65);
        g.moveTo(0.22, 0);
        g.arc(0, 0, 0.22, 0, 7);
        g.stroke();
      });
    } else if (kind === 'orti') {
      plots(block).forEach((spot, i) => box(spot, () => {
        g.fillStyle = ['#8a6a48', '#7fa356', '#9b7a52', '#94b765'][Math.floor(noise(n + i * 3) * 4)];
        g.fillRect(-0.4, -0.3, 0.8, 0.6);
        for (let r = -0.2; r < 0.3; r += 0.13) line([[-0.34, r], [0.34, r]], 0.06, ['#5f9c46', '#86b956', '#c9543f'][(i + n) % 3], [0.02, 0.1]);
      }));
    } else if (kind === 'parcheggio') {
      for (const spot of plots(block)) box(spot, () => { g.strokeStyle = '#f4f1ea'; g.lineWidth = 0.025; g.strokeRect(-0.13, -0.25, 0.26, 0.5); });
    }
  }

  // il fiume con le sue rive e i canali
  line(RIVER, 5.2, 'rgba(126,163,84,.6)');
  for (const canal of CANALS) line(canal, 0.8, '#d9d3a6');
  line(RIVER, 3.9, '#d9d3a6');
  for (const canal of CANALS) {
    line(canal, 0.52, '#58aed4');
    line(canal, 0.05, 'rgba(255,255,255,.5)', [0.6, 1.4]);
  }
  line(RIVER, 3.2, '#58aed4');
  line(RIVER, 2.2, '#6cc0e2');
  for (const s of [-0.7, 0.1, 0.8]) line(RIVER.map(([x, z]) => [x + s, z]), 0.08, 'rgba(255,255,255,.5)', [1.1, 2.6 + s]);

  // le strade grandi: bordo, fondo, striscia in mezzo
  const paved = [[EMILIA, 0.32], ...OUTER.map((r) => [r, 0.27]), ...SPOKES.map((r) => [r, 0.21])];
  for (const [points, r] of paved) line(points, r * 2 + 0.16, '#bfa98a');
  for (const [points, r] of paved) line(points, r * 2, '#fbf5e6');
  for (const [points] of paved) line(points, 0.035, '#cdb994', [0.24, 0.2]);
  const ring = [...GATES, GATES[0]];
  line(ring, 1.4, '#d8c7a6');
  line(ring, 1.24, '#a9a59d'); // i viali, asfaltati, con l'aiuola in mezzo
  line(ring, 0.24, '#8fb267');
  for (const s of [1 - 0.0165, 1 + 0.0165]) line(ring.map(([x, z]) => [CENTRE[0] + (x - CENTRE[0]) * s, CENTRE[1] + (z - CENTRE[1]) * s]), 0.025, '#e9e6df', [0.22, 0.26]);
  if (fine) for (const [points, r] of [...SPOKES.map((p) => [[...p].reverse(), 0.21]), ...OUTER.map((p) => [p, 0.27]), [EMILIA, 0.32]]) for (const [gx, gz] of GATES) { // le strisce alle porte
    const from = points.findIndex(([x, z]) => Math.hypot(x - gx, z - gz) < 0.01);
    for (const to of from < 0 ? [] : [points[from - 1], points[from + 1]]) {
      if (!to) continue;
      const len = Math.hypot(to[0] - gx, to[1] - gz);
      const [dx, dz] = [(to[0] - gx) / len, (to[1] - gz) / len];
      for (let s = -r + 0.05; s < r; s += 0.1) line([[gx + dx * 0.74 - dz * s, gz + dz * 0.74 + dx * s], [gx + dx * 0.98 - dz * s, gz + dz * 0.98 + dx * s]], 0.045, '#8d8a84');
    }
  }
  line(HIGHWAY, 2.6, '#a7bd76'); // sotto il viadotto è tutto prato

  line(RAIL, 1.24, '#b3a48c');
  for (const s of [-0.3, 0.3]) {
    const track = RAIL.map(([x, z]) => [x, z + s]);
    line(track, 0.36, '#6f6153', [0.05, 0.1]);
    for (const e of [-0.1, 0.1]) line(track.map(([x, z]) => [x, z + e]), 0.035, '#efeae0');
  }
  line(PORTICO, 0.8, '#e9ddbd');

  const { luca, crater, montagnola, races, fair, certosa, motors, station } = SIGHTS;
  const stadium = PLACES.stadio;
  box({ ...station, turn: -0.13 }, () => { // il piazzale della stazione, coi taxi in fila
    g.fillStyle = '#eadfcb';
    g.beginPath();
    g.roundRect(-4.1, -0.75, 8.2, 2, 0.3);
    g.fill();
    for (let i = 0; i < 9; i++) { g.fillStyle = '#f7f3e8'; g.fillRect(-2 + i * 0.46, 0.75, 0.04, 0.36); }
  });
  const { castello, baia, cantiere } = PLACES; // la Via degli Dei: da San Luca al castello, e poi giù verso la Toscana
  line([[luca.x + 1.5, luca.z + 1.2], [luca.x + 6, luca.z + 3.6], [castello.x - 3.2, castello.z + 1.2], [castello.x, castello.z + 2.9], [castello.x + 2.4, castello.z + 7], [castello.x + 1, castello.z + 14], [castello.x + 3, castello.z + 58]], 0.24, '#a8653a', [0.4, 0.32]);
  // i vialetti dei colli
  for (const path of [[[1.2, 20.4], [2.2, 23], [2.6, 25.6]], [[27, 16.6], [29.5, 14.8], [32, 11]], [[-32, 21.2], [-37, 17], [-39, 11.2]], [[16.4, 26], [17.3, 29], [16.4, 32.5]]]) line(path, 0.3, '#efe3c0');

  // i luoghi del gioco stanno su uno spiazzo del loro colore
  for (const { x, z, color } of Object.values(PLACES)) {
    blob(x, z + 0.13, 2.38, 2.14, '#fffaf0');
    blob(x, z + 0.13, 2.22, 1.98, color);
    blob(x, z + 0.13, 1.95, 1.72, '#f7ecd6');
  }
  blob(cantiere.x, cantiere.z + 0.13, 1.95, 1.72, '#cfa877');
  // la pista lunga dell'aeroporto
  line([[baia.x - 7, baia.z + 2.75], [baia.x + 7, baia.z + 2.75]], 1.1, '#6a6f77');
  line([[baia.x - 6.2, baia.z + 2.75], [baia.x + 6.2, baia.z + 2.75]], 0.07, '#ffffff', [0.5, 0.45]);
  for (const s of [-1, 1]) for (let i = 0; i < 5; i++) line([[baia.x + s * 6.6, baia.z + 2.4 + i * 0.17], [baia.x + s * 7, baia.z + 2.4 + i * 0.17]], 0.07, '#ffffff');
  // la bruciatura attorno al cratere, a raggiera
  g.fillStyle = 'rgba(58,44,36,.55)';
  g.beginPath();
  for (let i = 0; i < 44; i++) {
    const [a, d] = [(i / 44) * Math.PI * 2, i % 2 ? 1.7 : 2.15 + noise(i + 3) * 0.6];
    g.lineTo(crater.x + Math.cos(a) * d, crater.z + Math.sin(a) * d);
  }
  g.fill();

  // la piazza, col crescentone in mezzo, i parchi, i sagrati
  const [pw, pd] = [PIAZZA.x1 - PIAZZA.x0, PIAZZA.z1 - PIAZZA.z0];
  g.fillStyle = '#f6e6cf';
  g.fillRect(PIAZZA.x0, PIAZZA.z0, pw, pd);
  g.strokeStyle = 'rgba(190,150,120,.35)';
  g.lineWidth = 0.02;
  for (let i = 0.4; i < pw; i += 0.4) line([[PIAZZA.x0 + i, PIAZZA.z0], [PIAZZA.x0 + i, PIAZZA.z1]], 0.018, 'rgba(190,150,120,.4)');
  for (let i = 0.4; i < pd; i += 0.4) line([[PIAZZA.x0, PIAZZA.z0 + i], [PIAZZA.x1, PIAZZA.z0 + i]], 0.018, 'rgba(190,150,120,.4)');
  g.fillStyle = '#eccfb4';
  g.fillRect(-1.55, 2.2, 4.8, 3.2);
  g.lineWidth = 0.08;
  g.strokeStyle = '#c98468';
  g.strokeRect(-1.55, 2.2, 4.8, 3.2);
  g.strokeRect(-1.3, 2.45, 4.3, 2.7);
  for (const id of ['stefano', 'domenico', 'francesco', 'opera', 'servi', 'dozza', 'petronio', 'enzo', 'hall', 'towers', 'unipol', 'hospital', 'station']) blob(SIGHTS[id].x, SIGHTS[id].z + 0.2, SIGHTS[id].r * 1.02, SIGHTS[id].r * 0.96, '#f6e6cf');
  blob(stadium.x, stadium.z, 3.5, 3, '#d9cdb0');
  blob(fair.x, fair.z, 3.4, 2.3, '#ddd6c6');
  blob(certosa.x, certosa.z, 2.2, 1.9, '#a5c078');
  blob(motors.x, motors.z, 3.4, 2.5, '#cfc9ba');
  blob(montagnola.x, montagnola.z, 2, 1.7, '#86b65c');
  blob(montagnola.x, montagnola.z, 0.85, 0.75, '#efe3c0');
  for (let i = 0; i < 4; i++) line([[montagnola.x, montagnola.z], [montagnola.x + Math.cos(i * 1.57 + 0.8) * 1.8, montagnola.z + Math.sin(i * 1.57 + 0.8) * 1.5]], 0.18, '#efe3c0');
  blob(races.x, races.z, 4.1, 2.5, '#9cc470'); // l'ippodromo: la pista e il prato in mezzo
  blob(races.x, races.z, 3.7, 2.1, '#cda673');
  blob(races.x, races.z, 2.75, 1.3, '#7fb85c');
  blob(races.x, races.z, 0.9, 0.4, '#6cc0e2');
  const { x: px0, z: pz0, rx, rz } = PARK;
  blob(px0, pz0, rx, rz, '#86b65c');
  g.lineWidth = 0.2;
  g.strokeStyle = '#efe3c0';
  for (const s of [0.8, 0.5]) {
    g.beginPath();
    g.ellipse(px0, pz0, rx * s, rz * s, 0, 0, 7);
    g.stroke();
  }
  for (let i = 0; i < 6; i++) line([[px0 + Math.cos(i * 1.05) * rx * 0.5, pz0 + Math.sin(i * 1.05) * rz * 0.5], [px0 + Math.cos(i * 1.05) * rx * 0.96, pz0 + Math.sin(i * 1.05) * rz * 0.96]], 0.16, '#efe3c0');
  blob(px0, pz0 + 0.1, 2.05, 1.08, '#efe3c0');
  blob(px0, pz0 + 0.1, 1.88, 0.94, '#58aed4');
  blob(px0 - 0.2, pz0, 1.3, 0.55, '#6cc0e2');

  // verso l'orizzonte sfuma nel prato, che continua senza disegno
  const fade = g.createLinearGradient(0, LAND.z0, 0, LAND.z0 + 30);
  fade.addColorStop(0, GRASS);
  fade.addColorStop(1, `${GRASS}00`);
  g.fillStyle = fade;
  g.fillRect(LAND.x0, LAND.z0, LAND.x1 - LAND.x0, 30);
});
