// node test/cantiere.test.mjs [file.json]   Gioca da solo la storia: se un obiettivo non si può raggiungere, fallisce.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { met, pickTalk, objective } from '../js/quest.js';

assert.ok(met(['a', '!b'], new Set(['a'])));
assert.ok(!met(['a', '!b'], new Set(['a', 'b'])));
assert.ok(met(undefined, new Set()));

const c = JSON.parse(readFileSync(process.argv[2] ?? new URL('../demo/cantiere.json', import.meta.url), 'utf8'));
const all = [...c.npcs, ...c.items, ...c.secrets];
const floors = new Set(c.floors.map((f) => f.id));
const ids = new Set([...all.map((x) => x.id), ...c.floors.map((f) => `piano:${f.id}`)]);
assert.equal(new Set(all.map((x) => x.id)).size, all.length, 'due cose con lo stesso id');
assert.deepEqual([...floors].sort(), ['consiglio', 'fondamenta', 'piazzale', 'progetto', 'sogni', 'tetto']);
for (const x of all) assert.ok(floors.has(x.floor ?? 'piazzale'), `${x.id}: il piano "${x.floor}" non esiste`);
for (const f of c.floors) assert.ok(!f.if || (f.closed && f.locked.length), `${f.id}: manca cosa dire quando è chiuso`);
const flags = new Set();
for (const o of c.objectives) for (const id of [o.at, ...(o.count ?? [])]) assert.ok(ids.has(id), `obiettivo verso "${id}", che non esiste`);

for (let guard = 0; objective(c.objectives, flags); guard++) {
  const { text, at } = objective(c.objectives, flags);
  assert.ok(guard < 50, `la storia si blocca su: ${text}`);
  const thing = all.find((x) => x.id === at);
  const floor = at.startsWith('piano:') ? at.slice(6) : thing.floor ?? 'piazzale';
  assert.ok(met(c.floors.find((f) => f.id === floor).if, flags), `il piano ${floor} è ancora chiuso su: ${text}`);
  if (at.startsWith('piano:')) flags.add(at);
  else if (thing.talk) { const t = pickTalk(thing.talk, flags); if (t.set) flags.add(t.set); }
  else { assert.ok(met(thing.if, flags), `${at} non si può ancora usare`); flags.add(at); }
}
// ognuno ha qualcosa da dire in ogni momento
for (const n of c.npcs) {
  assert.ok(!n.talk.at(-1).if, `${n.id}: l'ultimo dialogo deve valere sempre`);
  for (const t of n.talk) assert.ok(t.lines.length, `${n.id}: dialogo vuoto`);
}
for (const s of c.secrets) assert.ok(s.id && s.label && s.lines.length, `curiosità incompleta: ${s.kind}`);
for (const g of [...c.secrets, ...c.npcs.flatMap((n) => n.talk.flatMap((t) => t.choices ?? []))].map((x) => x.game).filter(Boolean)) assert.ok(c[g].button && c[g].results.length, `mancano i testi del gioco ${g}`);
for (const { lines } of c.chatter) {
  const who = lines.map(([id]) => all.find((x) => x.id === id));
  assert.ok(who.every(Boolean), `nuvoletta di chi non c'è: ${JSON.stringify(lines)}`);
  assert.equal(new Set(who.map((x) => x.floor ?? 'piazzale')).size, 1, `nuvolette fra piani diversi: ${JSON.stringify(lines)}`);
}
assert.equal(c.crane.slabs.length, 3);
console.log('ok');
