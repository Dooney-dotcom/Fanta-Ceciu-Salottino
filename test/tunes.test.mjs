// node test/tunes.test.mjs   Ogni nota dei motivetti deve stare dentro il giro e avere valori che Web Audio accetta.
import assert from 'node:assert/strict';
import { TUNES } from '../js/tunes.js';

for (const [name, { bpm, beats, play }] of Object.entries(TUNES)) {
  let count = 0;
  const check = (at, len, peak, { attack = 0.006, pan = 0 } = {}) => {
    count++;
    const where = `${name}, movimento ${at}`;
    assert.ok(at >= 0 && at < beats, `${where}: fuori dal giro`);
    assert.ok(peak > 0 && peak < 0.5, `${where}: volume ${peak}`);
    assert.ok(attack < (len * 60) / bpm, `${where}: l'attacco dura più della nota`);
    assert.ok(((at + len - beats) * 60) / bpm < 5, `${where}: coda troppo lunga`);
    assert.ok(Math.abs(pan) <= 1, `${where}: pan ${pan}`);
  };
  play({
    note(wave, midi, at, len, peak, o) { assert.ok(midi > 20 && midi < 110, `${name}: nota ${midi}`); check(at, len, peak, o); },
    hiss(at, len, peak, freq, o) { assert.ok(freq > 0); check(at, len, peak, o); },
  });
  assert.ok(count > 100, `${name}: quasi vuoto`);
}
console.log('ok');
