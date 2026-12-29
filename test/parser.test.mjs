// node test/parser.test.mjs
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { parseEpisode, isPitchside } from '../js/parser.js';
import { seatsFor, reporterFor } from '../js/cast.js';

const plain = parseEpisode(`# Il Salottino – Giornata 3

## Apertura

PRESENTATORE: Buonasera a tutti!
DOTTOR NOOMERI: 79.0, record.
ANTO&LELE: E facciamo calcio!
LELE: Dalle puntate vecchie.
DOTTOR NUMERI: Pure io.
Riga qualunque: non è una battuta.
`);
assert.equal(plain.title, 'Il Salottino – Giornata 3');
assert.deepEqual(plain.items.map((i) => i.kind), ['section', 'line', 'line', 'line', 'line', 'line']);
assert.equal(plain.items[1].speaker, 'enrico');
assert.equal(plain.items[2].speaker, 'numeri');
assert.deepEqual(plain.items.slice(3).map((i) => i.speaker), ['antolele', 'antolele', 'numeri']);
assert.equal(plain.items[2].section, 'Apertura');

const bold = parseEpisode(`*Edizione speciale: chat.*

### Le repliche

**PIETRO:** Ma stiamo scherzando?! **Ceciu-gate**!
**OSPITE MISTERIOSO:** Eccomi.
`);
assert.equal(bold.items.length, 3);
assert.equal(bold.items[1].speaker, 'pietro');
assert.equal(bold.items[1].text, 'Ma stiamo scherzando?! Ceciu-gate!');
assert.equal(bold.items[2].speaker, null);
assert.equal(bold.items[2].name, 'OSPITE MISTERIOSO');

assert.ok(isPitchside('Bordo campo – L\'intervista') && isPitchside('BORDOCAMPO'));
assert.ok(!isPitchside('Tema 2 – Il bomber a bordo campo') && !isPitchside(undefined));

const games = parseEpisode(`## Gioco
ENRICO: Via!
> S: Alfa FC (22, veri 15)
> B: Beta | Gamma (16)
> Punti medi.
PIETRO: Macché.
## Dopo
PIETRO: Ciao.
`).items;
assert.equal(games[1].graphic, null);
assert.deepEqual(games[2].graphic, {
  rows: [
    { label: 'S', chips: [{ name: 'Alfa FC', detail: '22, veri 15' }] },
    { label: 'B', chips: [{ name: 'Beta', detail: '' }, { name: 'Gamma', detail: '16' }] },
  ],
  caption: 'Punti medi.',
});
assert.equal(games.at(-1).graphic, null);

// L'inviato sta in poltrona solo nelle puntate vecchie, dove parla dallo studio.
assert.deepEqual(seatsFor(['enrico', 'stanis', null]), ['antolele', 'numeri', 'stanis']);
assert.deepEqual(seatsFor(['enrico', 'pietro']), ['antolele', 'numeri', 'pietro']);

// A bordo campo l'intervista la fa chi ci parla.
const duo = parseEpisode('## Bordo campo – Prova\nCICCIO&JOKER: Paguri!\n**MASSIMO:** Guardi.').items;
assert.equal(reporterFor(duo.map((i) => i.speaker)), 'ciccio');
assert.equal(reporterFor(['pietro', 'massimo']), 'pietro');
assert.equal(reporterFor([]), 'pietro');

assert.deepEqual(parseEpisode('> 1: Alfa – Beta\n> X: Gamma – Delta\nQUELLA DEL FANTA: Ecco.').items[0].graphic.rows.map((r) => r.label), ['1', 'X']);
assert.equal(parseEpisode('QUELLA DEL FANTA: Segno 2.').items[0].speaker, 'fanta');

// La demo: ogni riga parlata diventa una battuta di un personaggio noto.
const dir = new URL('../demo/', import.meta.url);
for (const f of readdirSync(dir).filter((f) => f.endsWith('.md'))) {
  const md = readFileSync(new URL(f, dir), 'utf8');
  const spoken = md.split('\n').filter((l) => /^(\*\*[^*]+:\*\*|[A-Z][A-Z .&]+:)\s/.test(l)).length;
  const lines = parseEpisode(md).items.filter((i) => i.kind === 'line');
  assert.equal(lines.length, spoken, f);
  assert.ok(lines.every((l) => l.speaker), `${f}: speaker sconosciuto`);
}
console.log('parser ok');
