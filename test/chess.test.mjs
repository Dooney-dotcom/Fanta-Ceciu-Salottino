// node test/chess.test.mjs   Le regole degli scacchi sono quelle vere, e il bianco non vince mai.
import assert from 'node:assert/strict';
import { answer, inCheck, moves, newGame, play } from '../js/chess.js';

const count = (game, depth) => (depth ? moves(game).reduce((n, m) => n + count(play(game, m), depth - 1), 0) : 1);
const from = (fen) => {
  const [rows, turn, castle, ep] = fen.split(' ');
  return { board: [...rows.replaceAll('/', '').replace(/\d/g, (d) => '.'.repeat(d))], white: turn === 'w', castle, ep: ep === '-' ? -1 : (8 - ep[1]) * 8 + ep.charCodeAt(0) - 97 };
};
assert.deepEqual([1, 2, 3].map((d) => count(newGame(), d)), [20, 400, 8902]);
assert.deepEqual([1, 2, 3].map((d) => count(from('r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq -'), d)), [48, 2039, 97862]); // arrocchi, prese al varco, inchiodature
assert.deepEqual([1, 2, 3, 4].map((d) => count(from('8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - -'), d)), [14, 191, 2812, 43238]);

// il matto del barbiere: a darlo è il bianco, a prenderlo anche
const mate = from('r1bqkb1r/pppp1Qpp/2n2n2/4p3/2B1P3/8/PPPP1PPP/RNB1K1NR b KQkq -');
const turned = answer(mate, 4);
assert.equal(turned.end, 'girata');
assert.ok(inCheck(turned.game, true) && !moves(turned.game).length);

let seed = 7;
const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const ends = {};
for (let i = 0; i < 12; i++) { // chiunque giochi, prima o poi perde
  let game = newGame();
  let end;
  for (let n = 1; !end; n++) {
    assert.ok(n <= 40, 'la partita non finisce');
    const list = moves(game);
    ({ game, end } = answer(play(game, list[Math.floor(random() * list.length)]), n, 2));
  }
  ends[end] = (ends[end] ?? 0) + 1;
}
console.log('ok', ends);
