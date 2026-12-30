import { Vector3 } from 'three';
import { openRoom } from './room.js';
import { CELLAR, HATCH, START, buildBurrow, rollDie, spinWheel } from './burrow.js';

// La tana: la sede di una squadra, in due luoghi della stessa scena. 0 = la città dei topi dentro il muro, 1 = la cantina dei giochi, giù dal tombino.
// Nomi, frasi, formaggi, giochi, castighi e risultati stanno in "studio", alla voce "tana"; qui solo i ruoli e l'aspetto.
const KIT = { outfit: 'player', standing: true, shirt: 0x1f7f78, trim: 0xf0c04a, socks: 0x1f7f78, shoes: 0x26201f, brows: -0.1, mood: 0.7 };
const player = (skin, look) => ({ ...KIT, skin, pants: skin, ...look }); // pantaloncini: sotto si vede la pelle
const below = (x, y, z) => ({ place: 1, x: CELLAR.x + x, y: CELLAR.y + y, z: CELLAR.z + z });
const PEOPLE = {
  mister: { place: 0, x: 0, y: 1.1, z: -0.6, color: '#0f5f5a', look: { outfit: 'sweeper', standing: true, earless: true, skin: 0xb8703f, hair: 0x6a3d22, iris: 0x3a5a2a, shirt: 0x0f5f5a, trim: 0xf08a3c, cap: 0x8a6a48, pants: 0x0f5f5a, shoes: 0x3a2c3c, gloves: 0xe59a8e, brows: 0.5, mood: 0.9 } },
  vice: { place: 0, x: -6.1, z: 1.9, turn: 0.25, color: '#2f7a3f', look: { outfit: 'manager', standing: true, skin: 0xf2c49c, hair: 0x4a3024, beard: 0x5a3c2a, shirt: 0x2f6f43, tee: 0xf6f1e6, tie: 0x34558c, pants: 0x2b3350, shoes: 0x5a321c, brows: -0.1, mood: 0.7 } },
  capitano: { place: 0, x: -10.6, z: 1.2, turn: -0.35, look: player(0xf0c39c, { cut: 'quiff', hair: 0x2b2220, stubble: 0.3, number: 14, armband: true }) },
  vicecapitano: { place: 0, x: 2.2, z: -4.6, patrol: 1.1, look: player(0xf0c39c, { cut: 'quiff', hair: 0x4a3024, stubble: 0.25, number: 11 }) },
  bomber: { place: 0, x: 10.2, z: 1.6, turn: -0.3, look: player(0xf4cfae, { cut: 'fade', hair: 0xd8b070, number: 9 }) },
  castigato: { ...below(START[0], 0.22, START[1]), color: '#2f6a4a', look: { outfit: 'mallard', standing: true, earless: true, skin: 0xf3ecdc, patch: 0x8a6242, hair: 0x5a3e2a, iris: 0x4a2f1c, shirt: 0x8a5a7a, trim: 0xe0b04a, bill: 0xe8b23a, pants: 0xf3ecdc, shoes: 0xf0803c, gloves: 0xf3ecdc, brows: -0.9, mood: -0.8 } },
  guardia: { ...below(7.6, 0.2, 1.1), turn: -0.35, look: player(0x6a4530, { cut: 'fade', hair: 0x17120f, number: 15, brows: 0.3 }) },
  dimenticato: { ...below(-8.6, 0.2, 0.4), turn: 0.35, look: player(0xf0c39c, { cut: 'curly', hair: 0x5a3c28, shirt: 0xf0803c, socks: 0xf0803c, trim: 0x2f2236, number: 95, mood: -0.4, brows: -0.5 }) },
};
const v = (x, y, z) => new Vector3(x, y, z);
const inside = (x, y, z) => v(CELLAR.x + x, CELLAR.y + y, CELLAR.z + z);

openRoom({
  key: 'tana', closed: 'Il buco nel battiscopa è murato', background: 0x1c2148, sun: 0xb9c6ff, light: 0.72, build: buildBurrow,
  view: { fov: 42, drift: 1.4, far: 420,
    route: { // sopra il tombino, giù per il pozzo, fuori dal soffitto: sguardo e camera hanno gli stessi passi
      pos: [v(HATCH.x, 7.5, HATCH.z + 5), v(HATCH.x, 2.4, HATCH.z + 0.5), v(HATCH.x, -11, HATCH.z), v(HATCH.x, -22.5, HATCH.z), inside(0, 7.4, 10.6)],
      look: [v(HATCH.x, 0, HATCH.z - 0.5), v(HATCH.x, -9, HATCH.z - 0.6), v(HATCH.x, -23, HATCH.z - 0.6), v(HATCH.x, CELLAR.y, HATCH.z - 3), inside(0, 1.4, -2)],
    },
    places: [
      { pos: v(0, 6.4, 19), look: v(0, 5.1, -4), reach: 14, from: { pos: v(0, 9.5, -58), look: v(0, 7.5, -20) } }, // si entra dalla cucina, passando dal buco
      { pos: inside(0, 6, 13.4), look: inside(0, 2.7, -3), depth: 14, reach: 13, drift: 1 },
    ] },
  people: ({ gente }) => Object.entries(PEOPLE).filter(([id]) => gente[id]).map(([id, a]) => {
    const { nome, ruolo, frasi, ritratto } = gente[id];
    return { id, color: '#1f7f78', lines: frasi, name: `${nome} · ${ruolo}`, ...a, portrait: ritratto };
  }),
  objects: ({ vetrina, comunicati, bilancio, gatto, giochi, castighi, risultati, tv, bar }, { panels, look, go, say }) => ({
    tombino: { place: 0, label: 'Scendi in cantina', ready: true, open: () => go(1) },
    dispensa: { place: 0, label: bar, ready: !!vetrina, open: () => look('dispensa', () => panels.pastries(vetrina, bar, ['Stagionati bene', 'Andati a male', 'In frigo'])) },
    bacheca: { place: 0, label: 'In città si dice', ready: comunicati?.length, open: () => look('bacheca', () => panels.palace(comunicati, bilancio)) },
    telefono: { place: 0, label: tv, ready: risultati?.length, open: () => look('telefono', () => panels.season(tv, risultati)) },
    gatto: { place: 0, label: 'Il gatto', ready: gatto?.length, open: () => look('gatto', () => panels.cards('Cosa fare col gatto', 'cat', gatto)) },
    uscita: { place: 1, label: 'Risali in città', ready: true, open: () => go(0) },
    dado: { place: 1, label: 'Tira il dado', ready: true, open: () => {
      const seconds = rollDie();
      if (seconds) setTimeout(() => say('castigato'), seconds * 1000);
    } },
    ruota: { place: 1, label: 'Gira la ruota', ready: castighi?.length, open: () => {
      const spin = spinWheel(castighi.length);
      if (spin) look('ruota', () => setTimeout(() => panels.cards('La ruota ha deciso', 'wheel', [castighi[spin.index]]), spin.seconds * 1000));
    } },
    scatole: { place: 1, label: 'Le scatole dei giochi', ready: giochi?.length, open: () => look('scatole', () => panels.cards('Giochi regolarissimi', 'games', giochi)) },
  }),
});
