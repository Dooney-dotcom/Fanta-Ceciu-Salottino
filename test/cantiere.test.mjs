// node test/cantiere.test.mjs [file.json]   Gioca da solo la storia: se un obiettivo non si può raggiungere, fallisce.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { met, pickTalk, objective } from '../js/quest.js';

assert.ok(met(['a', '!b'], new Set(['a'])));
assert.ok(!met(['a', '!b'], new Set(['a', 'b'])));
assert.ok(met(undefined, new Set()));

const c = JSON.parse(readFileSync(process.argv[2] ?? new URL('../demo/cantiere.json', import.meta.url), 'utf8'));
const ids = new Set([...c.npcs, ...c.items].map((x) => x.id).concat('porta'));
const flags = new Set();
for (const o of c.objectives) for (const id of [o.at, ...(o.count ?? [])]) assert.ok(ids.has(id), `obiettivo verso "${id}", che non esiste`);

for (let guard = 0; objective(c.objectives, flags); guard++) {
  const { text, at } = objective(c.objectives, flags);
  assert.ok(guard < 50, `la storia si blocca su: ${text}`);
  const npc = c.npcs.find((n) => n.id === at);
  const item = c.items.find((i) => i.id === at);
  if (item) { assert.ok(met(item.if, flags), `${at} non è ancora visibile`); flags.add(at); }
  else if (at === 'porta') { assert.ok(met(c.door.if, flags), 'la porta è chiusa'); flags.add('sala'); }
  else { const t = pickTalk(npc.talk, flags); if (t.set) flags.add(t.set); }
}
// ognuno ha qualcosa da dire in ogni momento
for (const n of c.npcs) {
  assert.ok(!n.talk.at(-1).if, `${n.id}: l'ultimo dialogo deve valere sempre`);
  for (const t of n.talk) assert.ok(t.lines.length, `${n.id}: dialogo vuoto`);
}
for (const s of c.secrets) assert.ok(s.id && s.label && s.lines.length, `easter egg incompleto: ${s.kind}`);
console.log('ok');
