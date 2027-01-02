// La pianta di Bologna: dove passano le strade, dove si costruisce, cosa c'è in ogni isolato. Solo conti, niente three: si prova con node test/plan.test.mjs.
// Nord in alto, il centro dentro i viali, la pianura sopra e i colli sotto.

/** Un'unità della carta in metri del mondo: è la manopola della grandezza. Case, monumenti e luoghi hanno la loro misura e non cambiano. */
export const SPREAD = 4.2;
/** Quanto sono grandi i modelli di monumenti e luoghi rispetto a come sono disegnati. */
export const BIG = { monument: 1.8, place: 1.93 };

export const noise = (i) => ((Math.sin(i * 127.1) * 43758.5453) % 1 + 1) % 1;
export const mix = (a, b, k) => a + (b - a) * k;
const wide = (points) => points.map(([x, z]) => [x * SPREAD, z * SPREAD]);
const spread = (all) => Object.fromEntries(Object.entries(all).map(([id, p]) => [id, { ...p, x: p.x * SPREAD, z: p.z * SPREAD }]));

export const CITY = { x0: -52, x1: 52, z0: -40, z1: 52 }; // la parte disegnata fitta
export const LAND = { x0: -112, x1: 112, z0: -100, z1: 84 }; // il terreno disegnato; più in là è solo prato

/** I luoghi del gioco: dove stanno (unità della carta), quanto sono alti (il cartello sta sopra), cosa c'è scritto. */
export const PLACES = spread({
  salottino: { x: 3.3, z: 1.25, h: 4.15, text: 'Il Salottino', color: '#ffc933', main: true },
  bar: { x: -2.8, z: 1.8, h: 3.95, text: 'Il Bar', color: '#c23b4e' },
  gazzetta: { x: -7.1, z: -3.75, h: 4.05, text: 'La Gazzetta', color: '#f2a3b6' },
  cantiere: { x: 8.9, z: -1.3, h: 4.8, text: 'Il Cantiere', color: '#f0803c' },
  borgo: { x: -3.35, z: -2.05, h: 4.1, text: 'Il Borgo', color: '#f2c21a' },
  baia: { x: -7.2, z: -8.55, h: 3.3, text: 'La Baia', color: '#2f8fa8' }, // è lontana: qui c'è l'aeroporto da cui si parte
  castello: { x: -4.9, z: 6.2, h: 3.65, text: 'Il Castello', color: '#7a1f3a' }, // accanto a San Luca: da lì parte la Via degli Dei
  tana: { x: 5.4, z: -3.4, h: 3.6, text: 'La Tana', color: '#f0c04a' }, // una casa col buco nel battiscopa: la città è là dentro
  casa: { x: -10, z: 1.45, h: 3.15, text: 'La Casa', color: '#3f7fb5' }, // a due passi dallo stadio, verso il fiume
  vetta: { x: 3.9, z: 8.2, h: 4.9, text: 'La Vetta', color: '#e4572e' }, // sotto i Giardini Margherita; le montagne vere sono lontane: qui c'è la funivia
  sede: { x: 7.2, z: 4.4, h: 3, text: 'La Sede', color: '#5a7fb8' },
  stadio: { x: -7.9, z: 0.3, r: 3.5, h: 3.9, text: 'Lo Stadio', color: '#3aa35c' }, // l'unico più largo degli altri
});

/** I monumenti: dove stanno, quanto spazio occupano (r, in metri), nome e altezza del cartellino. */
export const SIGHTS = spread({
  petronio: { x: 0.2, z: -0.44, r: 2.25, h: 3.2, text: 'San Petronio' },
  towers: { x: 1.58, z: -0.53, r: 1.5, h: 7.4, text: 'Due Torri' },
  hall: { x: -1.02, z: 1, r: 1.35, h: 2.7, text: "Palazzo d'Accursio" },
  enzo: { x: 1.42, z: 0.95, r: 1.35, h: 2.3, text: 'Palazzo Re Enzo' },
  luca: { x: -8.3, z: 5.6, r: 2.9, h: 3.6, text: 'San Luca' },
  station: { x: 1.15, z: -4.68, r: 1, h: 1.3, text: 'Stazione' },
  fair: { x: 7.5, z: -5.5, r: 3.2, h: 4.7, text: 'Fiera' },
  hospital: { x: 6.6, z: -0.6, r: 1.6, h: 2.2, text: "Sant'Orsola" },
  park: { x: 3.9, z: 5.5, r: 4.6, h: 0.7, text: 'Giardini Margherita' },
  montagnola: { x: 1.4, z: -3.2, r: 1.9, h: 0.8, text: 'Montagnola' },
  stefano: { x: 2.2, z: 3, r: 1.3, h: 1.7, text: 'Santo Stefano' },
  domenico: { x: 0.42, z: 2.95, r: 1.2, h: 2.4, text: 'San Domenico' },
  francesco: { x: -1.95, z: -1.25, r: 1.2, h: 2.7, text: 'San Francesco' },
  opera: { x: 3.1, z: -0.5, r: 1.2, h: 1.5, text: 'Teatro Comunale' },
  servi: { x: 4.35, z: 1.5, r: 1.25, h: 2.4, text: 'Santa Maria dei Servi' },
  dozza: { x: -1.85, z: -3.05, r: 1.7, h: 1.8, text: 'PalaDozza' },
  crater: { x: -9.1, z: -3.75, r: 2, h: 2, text: 'Vecchia Gazzetta' },
  certosa: { x: -6.35, z: -0.55, r: 2, h: 2.3, text: 'Certosa' },
  michele: { x: 0.55, z: 6.4, r: 2.3, h: 2.5, text: 'San Michele in Bosco' },
  unipol: { x: 9.6, z: 0.95, r: 1.4, h: 7, text: 'La torre di vetro' },
  races: { x: 2.35, z: -6.05, r: 4, h: 1.5, text: 'Ippodromo' },
  motors: { x: -13.4, z: -4.9, r: 3.2, h: 3.2, text: 'La fabbrica delle moto' },
  meloncello: { x: -6.1, z: 2.98, r: 0.8, h: 1.5, text: 'Meloncello' },
  gods: { x: -4.3, z: 8, r: 0, h: 0.5, text: 'Via degli Dei' },
});
const { luca, park, montagnola, races, station } = SIGHTS;
/** Quanto sono grandi i Giardini Margherita, e la piazza [x0, z0, x1, z1]. */
export const PARK = { ...park, rx: 4.6, rz: 3.2 };
export const PIAZZA = { x0: -3.1, z0: 0.95, x1: 4.75, z1: 6.7 };

// i nomi dei quartieri: si leggono solo da lontano
export const DISTRICTS = [['Bolognina', -1, -6.2], ['San Donato', 6.9, -2.1], ['Savena', 10.8, 3.1], ['Murri', 5.6, 4.1], ['Saragozza', -4.6, 4], ['Barca', -9.3, -1.2], ['Borgo Panigale', -14.6, -2.6], ['Navile', -5.4, -6.1]].map(([text, x, z]) => [text, x * SPREAD, z * SPREAD]);

export const CENTRE = [0.2 * SPREAD, 0.75 * SPREAD]; // la piazza
// i viali, dodici porte: da nord in senso orario
export const GATES = wide([[0.2, -4.4], [2.7, -4], [4.6, -2], [5.3, 0.6], [4.6, 2.9], [2.2, 4.4], [-1, 4.5], [-3.8, 3.4], [-5.2, 1.2], [-4.9, -1.3], [-3.3, -3.3], [-1.5, -4.2]]);
export const RAIL = wide([[-30, -8.6], [-9, -5.9], [0, -5.2], [6, -4.4], [30, 0.6]]);
export const EMILIA = wide([[-30, -8.2], [-8.6, -2.2], [-4.9, -1.3], [0, 0.1], [5.3, 0.6], [12, 3], [30, 9]]);
export const PORTICO = wide([[-3.8, 3.4], [-6.1, 3], [-6.9, 3.6], [-6.3, 4.1], [-7.4, 4.3], [-7.95, 4.98]]);
export const HIGHWAY = wide([[-30, -10], [-12, -7.05], [-5, -6.95], [2, -7.35], [8, -7.05], [11.6, -5.2], [13, -1.5], [16, 1.6], [30, 4.6]]);
export const RIVER = wide([[-15.3, 20], [-14.4, 16], [-12.9, 9], [-11.8, 3], [-12, -2], [-10.8, -8], [-11.8, -24]]);
export const RIVER_HALF = 1.7;
export const CANALS = [[[-11.8, 2.9], [-9.4, 2.15], [-6.4, 1.5], [-5.1, 0.15]], [[-1.9, -4.7], [-2.9, -7], [-3.6, -12], [-3, -24]]].map(wide); // in centro vanno sottoterra

/** Strade dove passano le macchine, dalla porta in fuori. */
export const OUTER = [
  [[0.2, -4.4], [0.35, -9], [-1, -24]], [[2.7, -4], [4.4, -6.4], [7, -10], [12, -24]], [[4.6, -2], [12, -5.4], [30, -9.5]], [[4.6, 2.9], [5.7, 6], [6.4, 16], [6.7, 20]],
  [[-1, 4.5], [-0.9, 7], [0, 16], [0.5, 20]], [[-3.8, 3.4], [-6, 2.4], [-12, 2.6], [-30, 5]], [[-3.3, -3.3], [-5, -9], [-8, -24]], [[-30, -12], [-9, -9.6], [6, -9], [30, -6.6]],
].map(wide);
/** Le vie del centro, dalla piazza alle porte; quella a nord parte dietro la basilica, quella a ovest dietro il palazzo del comune. */
export const SPOKES = [0, 1, 2, 4, 5, 6, 7, 8, 10].map((i) => [{ 0: [CENTRE[0], -4], 8: [-6.3, 4.3] }[i] ?? CENTRE, GATES[i]]);

/** [punti, mezza larghezza]: strade e binari, dove non si costruisce. */
export const ROADS = [
  [[...GATES, GATES[0]], 0.62], [EMILIA, 0.32], [RAIL, 0.62], [PORTICO, 0.4], [HIGHWAY, 0.95],
  ...OUTER.map((r) => [r, 0.27]), ...SPOKES.map((r) => [r, 0.21]),
];

// [x, z, altezza, larghezza, pianoro in cima]: x, z e larghezza in unità della carta
const HILLS = [
  [-8.3, 5.6, 4.6, 1.9, 2.6], [7.2, 4.4, 1.7, 1.05, 2.8], [-4.9, 6.2, 1.5, 1.2, 3], [0.55, 6.4, 1.5, 0.9, 2.2], [3.9, 8.2, 1.2, 0.9, 2.8],
  [-2.6, 8.6, 3, 1.7, 0], [1.4, 11, 3.4, 2, 0], [8.3, 8, 4, 2, 0], [12.4, 6.6, 3.6, 2.2, 0], [-7.4, 9.4, 4.6, 2, 0], [-15.6, 7.6, 5.2, 2.6, 0], [-20, 9.5, 7, 3, 0], [18, 10, 7, 3.4, 0], [-13, 13, 8, 3, 0], [-3, 13.6, 7, 3, 0], [6, 14, 8, 3.2, 0],
].map(([x, z, h, r, flat]) => [x * SPREAD, z * SPREAD, h, r * SPREAD, flat]);
/** Altezza del terreno. */
export const ground = (x, z) => HILLS.reduce((y, [hx, hz, h, r, flat]) => y + h * Math.exp(-(Math.max(0, Math.hypot(x - hx, z - hz) - flat) ** 2) / (r * r)), 0);
export const HILL_SHADES = HILLS.map(([x, z, , r]) => [x, z, r]);

/** Distanza di (x, z) dalla spezzata. */
export function away(points, x, z) {
  let best = Infinity;
  for (let i = 1; i < points.length; i++) {
    const [[ax, az], [bx, bz]] = [points[i - 1], points[i]];
    const k = Math.min(1, Math.max(0, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / ((bx - ax) ** 2 + (bz - az) ** 2)));
    best = Math.min(best, Math.hypot(x - mix(ax, bx, k), z - mix(az, bz, k)));
  }
  return best;
}
/** (x, z) sta dentro il poligono? */
export function inside(poly, x, z) {
  let yes = false;
  poly.forEach(([ax, az], i) => {
    const [bx, bz] = poly[(i + 1) % poly.length];
    if (az > z !== bz > z && x < ((bx - ax) * (z - az)) / (bz - az) + ax) yes = !yes;
  });
  return yes;
}
/** La periferia: un ovale sbilenco. */
export function inSuburbs(x, z) {
  const [ex, ez] = [x / (10.6 * SPREAD), z / ((z > 0 ? 5.7 : 6.8) * SPREAD)];
  const a = Math.atan2(ez, ex);
  return Math.hypot(ex, ez) < 1 + 0.08 * Math.sin(a * 3 + 1) + 0.05 * Math.sin(a * 7);
}

// dove c'è già qualcosa: [x, z, raggio]
const TAKEN = [...Object.values(PLACES).map(({ x, z, r = 2.5 }) => [x, z, r]), ...Object.values(SIGHTS).map(({ x, z, r }) => [x, z, r])];
const inPiazza = (x, z, r) => x > PIAZZA.x0 - r && x < PIAZZA.x1 + r && z > PIAZZA.z0 - r && z < PIAZZA.z1 + r;
/** Qui, con r metri attorno, non c'è niente? */
export const free = (x, z, r) => !inPiazza(x, z, r) && TAKEN.every(([tx, tz, tr]) => Math.hypot(x - tx, z - tz) > tr + r)
  && ROADS.every(([points, w]) => away(points, x, z) > w + r) && away(RIVER, x, z) > RIVER_HALF + r && CANALS.every((c) => away(c, x, z) > 0.4 + r);

// --- isolati ---
const area = (poly) => Math.abs(poly.reduce((s, [ax, az], i) => { const [bx, bz] = poly[(i + 1) % poly.length]; return s + ax * bz - bx * az; }, 0)) / 2;
const middle = (poly) => [0, 1].map((k) => poly.reduce((s, p) => s + p[k], 0) / poly.length);
/** Tiene la parte del poligono dove nx·x + nz·z <= d. */
function clip(poly, nx, nz, d) {
  const out = [];
  poly.forEach((a, i) => {
    const b = poly[(i + 1) % poly.length];
    const [da, db] = [nx * a[0] + nz * a[1] - d, nx * b[0] + nz * b[1] - d];
    if (da <= 0) out.push(a);
    if (da < 0 !== db < 0 && da !== db) out.push([mix(a[0], b[0], da / (da - db)), mix(a[1], b[1], da / (da - db))]);
  });
  return out;
}
/** I lati del poligono: inizio, direzione, lunghezza, normale in fuori e turn (la rotazione di chi ci si affaccia). */
export function sides(poly) {
  const [cx, cz] = middle(poly);
  return poly.map(([x, z], i) => {
    const [bx, bz] = poly[(i + 1) % poly.length];
    const len = Math.hypot(bx - x, bz - z) || 1e-6;
    const [dx, dz] = [(bx - x) / len, (bz - z) / len];
    const s = (x - cx) * dz - (z - cz) * dx > 0 ? 1 : -1;
    return { x, z, dx, dz, len, nx: dz * s, nz: -dx * s, turn: Math.atan2(dz * s, -dx * s) };
  });
}
/** Restringe il poligono di d metri per lato, o lo allarga se d è negativo. */
export function inset(poly, d) {
  const [xs, zs, m] = [poly.map((p) => p[0]), poly.map((p) => p[1]), -d];
  const [x0, x1, z0, z1] = [Math.min(...xs) - m, Math.max(...xs) + m, Math.min(...zs) - m, Math.max(...zs) + m];
  const from = d < 0 ? [[x0, z0], [x1, z0], [x1, z1], [x0, z1]] : poly; // allargando, il riquadro smussa gli angoli stretti
  return sides(poly).reduce((p, { x, z, nx, nz }) => (p.length ? clip(p, nx, nz, nx * x + nz * z - d) : p), from);
}
const longest = (poly) => sides(poly).reduce((a, b) => (b.len > a.len ? b : a));

/** Taglia un pezzo di città a metà, più o meno, finché gli isolati non sono abbastanza piccoli. */
function carve(poly, size, seed, out) {
  if (poly.length < 3) return;
  if (area(poly) < size * (0.65 + noise(seed) * 0.8)) return out.push(poly);
  const { dx, dz } = longest(poly);
  const along = poly.map(([x, z]) => x * dx + z * dz);
  const cut = mix(Math.min(...along), Math.max(...along), 0.42 + noise(seed + 3) * 0.16);
  carve(clip(poly, dx, dz, cut), size, seed * 2 + 1, out);
  carve(clip(poly, -dx, -dz, -cut), size, seed * 2 + 2, out);
}

const STREET = { centre: 0.19, outside: 0.3 }; // mezza larghezza delle vie fra un isolato e l'altro
/** Cosa ci si costruisce: palazzine, palazzi, capannoni (verso ferrovia e autostrada), un campo, un parco, un parcheggio, gli orti. */
function kindOf(x, z, n) {
  const k = noise(n + 0.5);
  const north = z < -4.7 * SPREAD || x > 9.6 * SPREAD;
  if (k < 0.08) return 'parco';
  if (k < 0.13) return 'campo';
  if (k < 0.17) return 'orti';
  if (k < 0.2) return 'parcheggio';
  if (north) return k < 0.55 ? 'capannoni' : k < 0.78 ? 'palazzi' : 'case';
  return z > 3 * SPREAD ? 'ville' : k < 0.45 ? 'palazzi' : 'case';
}

/** Ci si può costruire almeno per tre quarti? */
const roomy = (poly, x, z) => { const spots = [[x, z], ...poly.map((p) => [mix(x, p[0], 0.7), mix(z, p[1], 0.7)])]; return spots.filter((p) => free(...p, 0.1)).length >= spots.length * 0.75; };

// quanto è grande quello che sta in file negli isolati: [largo, profondo, spazio di lato, spazio dietro, margine dal marciapiede, raggio che deve essere libero]
const PLOTS = { campo: [2.5, 1.5, 0.3, 0.3, 0, 0.75], orti: [0.8, 0.6, 0.12, 0.12, 0, 0.3], parcheggio: [0.26, 0.5, 0, 0.45, 0, 0.2], palazzi: [1.35, 0.55, 0.4, 0.85, 0.25, 0.6], capannoni: [1.5, 1.1, 0.35, 0.4, 0.05, 0.7] };
/** I posti buoni in un isolato di campi, orti, parcheggi, palazzi o capannoni: [{ x, z, turn }]. */
export function plots({ poly, kind }) {
  const [w, d, gapW, gapD, margin, r] = PLOTS[kind];
  const field = inset(poly, margin);
  return field.length < 3 ? [] : rows(field, w, d, gapW, gapD).filter(({ x, z }) => free(x, z, r));
}

/** Tutti gli isolati: { poly, x, z, kind, n }. In centro i giri di case hanno il cortile dentro ('corte') o sono una piazzetta. */
export const BLOCKS = (() => {
  const all = [];
  const add = (sector, size, street, seed, kind) => {
    const parts = [];
    carve(sector, size, seed, parts);
    for (const part of parts) {
      const poly = inset(part, street);
      if (poly.length < 3 || area(poly) < 1.4) continue;
      const [x, z] = middle(poly);
      const n = all.length;
      let what = kind(x, z, n, poly);
      if (PLOTS[what] && !plots({ poly, kind: what }).length) what = noise(n + 0.8) < 0.4 ? 'parco' : 'case'; // non ci sta niente
      if (what) all.push({ poly, x, z, kind: what, n });
    }
  };
  // le porte fanno da vertice agli spicchi; fuori lo spicchio finisce sulla strada che ne esce
  const ends = wide([[0.35, -8.4], [6.2, -8.8], [12.4, -5.6], [12.4, 3.1], [5.7, 6.6], [2.6, 6.8], [-0.9, 6.8], [-12.2, 2.6], [-12.2, 0.4], [-12.2, -3.1], [-4.8, -8.4], [-2.4, -8.4]]);
  GATES.forEach((a, i) => {
    const j = (i + 1) % GATES.length;
    const b = GATES[j];
    const pull = ([x, z]) => [x + (CENTRE[0] - x) * 0.05, z + (CENTRE[1] - z) * 0.05]; // il giro di case sta un po' dentro i viali
    add([CENTRE, pull(a), pull(b)], 8.5, STREET.centre, 100 + i * 37, (x, z, n) => (noise(n + 0.2) < 0.07 ? 'piazzetta' : 'corte'));
    const push = ([x, z]) => [x + (x - CENTRE[0]) * 0.035, z + (z - CENTRE[1]) * 0.035];
    add([push(a), ends[i], ends[j], push(b)], 15, STREET.outside, 900 + i * 53, (x, z, n, poly) => inSuburbs(x, z) && ground(x, z) < 0.35 && roomy(poly, x, z) && kindOf(x, z, n));
  });
  return all;
})();

/** Posti di w × d in file dentro l'isolato, dritti rispetto al lato più lungo: [{ x, z, turn }]. */
export function rows(poly, w, d, gapW, gapD) {
  const { x: ox, z: oz, dx, dz, nx, nz, len, turn } = longest(poly);
  const out = [];
  for (let j = 0; j < 40; j++) for (let i = -20; i * (w + gapW) < len + 20; i++) {
    const at = (a, b) => [ox + dx * a - nx * b, oz + dz * a - nz * b];
    const [a, b] = [gapW / 2 + i * (w + gapW), 0.12 + j * (d + gapD)];
    if ([[a, b], [a + w, b], [a, b + d], [a + w, b + d]].every((p) => inside(poly, ...at(...p)))) {
      const [x, z] = at(a + w / 2, b + d / 2);
      out.push({ x, z, turn });
    }
  }
  return out;
}

/** Punti lungo una spezzata, uno ogni step metri: { x, z, dx, dz, turn }. side = quanto stanno a destra della linea. */
export function along(points, step, { side = 0, from = 0 } = {}) {
  const out = [];
  let next = from;
  let done = 0;
  for (let i = 1; i < points.length; i++) {
    const [[ax, az], [bx, bz]] = [points[i - 1], points[i]];
    const len = Math.hypot(bx - ax, bz - az);
    const [dx, dz] = [(bx - ax) / len, (bz - az) / len];
    for (; next < done + len; next += step) out.push({ x: ax + dx * (next - done) - dz * side, z: az + dz * (next - done) + dx * side, dx, dz, turn: Math.atan2(-dz, dx) });
    done += len;
  }
  return out;
}

/** Dove due spezzate si incrociano: [{ x, z, turn }], girato come la prima. */
export function crossings(p, q) {
  const out = [];
  for (let i = 1; i < p.length; i++) for (let j = 1; j < q.length; j++) {
    const [[ax, az], [bx, bz], [cx, cz], [ex, ez]] = [p[i - 1], p[i], q[j - 1], q[j]];
    const [rx, rz, sx, sz] = [bx - ax, bz - az, ex - cx, ez - cz];
    const det = rx * sz - rz * sx;
    if (!det) continue;
    const t = ((cx - ax) * sz - (cz - az) * sx) / det;
    const w = ((cx - ax) * rz - (cz - az) * rx) / det;
    if (t >= 0 && t <= 1 && w >= 0 && w <= 1) out.push({ x: ax + rx * t, z: az + rz * t, turn: Math.atan2(-rz, rx) });
  }
  return out;
}
