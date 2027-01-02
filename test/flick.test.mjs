// node test/flick.test.mjs   Il tiro a colpo di dito: la palla va dove si mira, ogni tiro finisce e in tutti e cinque si può segnare.
import assert from 'node:assert/strict';
import { GOAL, ROUNDS, advance, aimAt, flick, newShot, preview } from '../js/flick.js';

const play = (round, power, aim, clock = 0) => {
  const shot = aimAt(newShot(round), aim);
  flick(shot, power);
  for (let i = 0; i < 900 && !shot.result; i++) advance(shot, 1 / 60, clock + i / 60);
  return shot;
};
const free = { wall: [], pace: 1 };

for (const aim of [-0.2, -0.05, 0.05, 0.2]) { // dove si mira, lì va
  const [d, s] = preview(aimAt(newShot(free), aim), 0.8).at(-1);
  assert.ok(Math.abs(s / d - Math.tan(aim)) < 0.01, `mira ${aim}, palla ${s / d}`);
}
assert.equal(play(free, 0.15, 0).result, 'corto');
assert.equal(play({ wall: [[4, 0]], pace: 1 }, 1, 0).result, 'muro');
assert.equal(play(free, 1, 0.6).result, 'fuori');
ROUNDS.forEach((round, n) => {
  const all = {};
  let lane = 0;
  for (let aim = -0.22; aim <= 0.22; aim += 0.01) {
    const end = preview(aimAt(newShot(round), aim), 0.8).at(-1);
    if (end[0] > GOAL.d && Math.abs(end[1]) < GOAL.half) lane++;
    for (const power of [0.5, 0.75, 1]) for (let clock = 0; clock < 6; clock += 0.5) {
      const shot = play(round, power, aim, clock);
      assert.ok(shot.result, 'tiro mai finito');
      all[shot.result] = (all[shot.result] ?? 0) + 1;
    }
  }
  const total = Object.values(all).reduce((a, b) => a + b);
  console.log(`tiro ${n + 1}: corridoio ${(lane * 0.573).toFixed(0)}°, gol ${Math.round((all.gol / total) * 100)}%`, JSON.stringify(all));
  assert.ok(lane >= 9, `tiro ${n + 1}: non si passa`);
  assert.ok(all.gol / total > 0.12 && all.gol / total < 0.75, `tiro ${n + 1}: impossibile o regalato`);
});
console.log('ok');
