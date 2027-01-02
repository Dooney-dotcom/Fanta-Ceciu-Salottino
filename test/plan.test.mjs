// node test/plan.test.mjs   Sulla mappa niente si deve sovrapporre: luoghi, monumenti, strade e isolati.
import assert from 'node:assert/strict';
import { PLACES, SIGHTS, ROADS, RIVER, RIVER_HALF, CITY, BLOCKS, EMILIA, away, crossings, ground, inside, rows } from '../js/plan.js';

const spots = [...Object.entries(PLACES).map(([id, p]) => [id, p, p.r ?? 2.35]), ...Object.entries(SIGHTS).map(([id, p]) => [id, p, p.r])];
const problems = [];
spots.forEach(([id, a, r], i) => {
  for (const [other, b, s] of spots.slice(i + 1)) {
    const gap = Math.hypot(a.x - b.x, a.z - b.z) - r - s;
    if (gap < 0) problems.push(`${id} e ${other} si toccano (${gap.toFixed(2)})`);
  }
  if (a.x < CITY.x0 + 3 || a.x > CITY.x1 - 3 || a.z < CITY.z0 + 3 || a.z > CITY.z1 - 2) if (!['motors'].includes(id)) problems.push(`${id} è fuori dalla carta`);
  if (['gods', 'meloncello'].includes(id)) return; // stanno sulla strada apposta
  ROADS.forEach(([points, w], k) => { const gap = away(points, a.x, a.z) - w - r * 0.85; if (gap < 0) problems.push(`${id} è sulla strada ${k} (${gap.toFixed(2)})`); });
  if (away(RIVER, a.x, a.z) < RIVER_HALF + r) problems.push(`${id} è nel fiume`);
});
assert.deepEqual(problems, []);

assert.ok(BLOCKS.length > 250, `solo ${BLOCKS.length} isolati`);
for (const { poly, x, z, n } of BLOCKS) {
  assert.ok(poly.length >= 3 && poly.flat().every(Number.isFinite), `isolato ${n} rotto`);
  assert.ok(inside(poly, x, z), `isolato ${n}: il centro è fuori`);
}
assert.equal(rows([[0, 0], [4.1, 0], [4.1, 3], [0, 3]], 1, 1, 0, 0).length, 8); // quattro per due: 0.12 di margine davanti
assert.ok(PLACES.vetta.z > SIGHTS.park.z && CITY.z1 - PLACES.vetta.z > 12); // la vetta sta sotto i giardini, lontana dal bordo
assert.equal(crossings(EMILIA, RIVER).length, 1);
assert.ok(ground(PLACES.sede.x, PLACES.sede.z) > 1.5 && ground(PLACES.bar.x, PLACES.bar.z) < 0.1);
console.log('ok', BLOCKS.length, 'isolati', Object.entries(BLOCKS.reduce((c, b) => ({ ...c, [b.kind]: (c[b.kind] ?? 0) + 1 }), {})).map((e) => e.join(' ')).join(', '));
