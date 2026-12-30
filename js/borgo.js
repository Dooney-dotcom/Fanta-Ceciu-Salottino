import { Vector3 } from 'three';
import { CAVE, spinMill } from './cave.js';
import { togglePizzica } from './luminarie.js';
import { openRoom } from './room.js';
import { APE, BALCONY, BENCH, WELL, buildVillage } from './village.js';

// Il borgo: la sede di una squadra, in due luoghi della stessa scena. 0 = la piazza la sera della festa, 1 = la grotta degli stregoni, giù dal pozzo.
// Nomi, frasi, vetrina, comunicati, manifesti e risultati stanno in "studio", alla voce "borgo"; qui solo i ruoli e l'aspetto.
const KIT = { outfit: 'player', standing: true, shirt: 0xf2c21a, trim: 0xb81f2d, shoes: 0x26201f, brows: -0.1, mood: 0.8 };
const player = (skin, look) => ({ ...KIT, skin, pants: skin, ...look }); // pantaloncini: sotto si vede la pelle
const RAINBOW = [0xe2342b, 0xf58a1f, 0xf7d92e, 0x37a34a, 0x2f62c9, 0x7a3f9d];
const up = (x, y, z) => ({ place: 0, x, y, z });
const below = (x, y, z) => ({ place: 1, x: CAVE.x + x, y: CAVE.y + y, z: CAVE.z + z });
const PEOPLE = {
  presidente: { ...up(0, BALCONY.y, BALCONY.z), color: '#1d1a18', look: player(0xf4c9a4, { cut: 'quiff', hair: 0x4a3226, browColor: 0x2b1f1a, stubble: 0.35, shirt: 0xf6f3ee, stripes: 0x1f1f23, trim: 0x26262b, socks: 0x2a2a30, brows: 0.25, mood: 0.7 }) },
  mister: { ...up(BENCH.x + 0.42, BENCH.seat, BENCH.z - 0.1), turn: BENCH.turn, color: '#1f8a4c', look: { outfit: 'manager', skin: 0xf4c9a4, hair: 0x4a4648, browColor: 0x2b2628, tee: 0xf3e6b0, tie: 0x2f9a57, shirt: 0x2a5796, pants: 0x2a5796, shoes: 0x26201f, brows: -0.45, mood: 1, wrinkles: true } },
  candidato: { ...up(APE.x + 0.95, APE.bed, APE.z + 0.15), turn: -0.25, color: '#7a2440', look: { outfit: 'manager', cut: 'long', standing: true, mic: true, skin: 0xeebb92, hair: 0x3d2c25, tee: 0x3fae4f, tie: 0xe2342b, tieStripes: RAINBOW, shirt: 0x7a2440, pants: 0x7a2440, shoes: 0x3a2a24, brows: -0.3, mood: 1, grin: true, wrinkles: true } },
  fantasista: { ...up(-8.4, 0, 1.2), turn: 0.45, look: player(0xeebc94, { cut: 'fade', hair: 0x2b2220, stubble: 0.45, number: 20 }) },
  ala: { ...up(-0.1, 0, 0.6), patrol: 0.9, look: player(0x6f4630, { cut: 'fade', hair: 0x1d1716, number: 9, mood: 0.2 }) },
  lungo: { ...up(11.2, 0, 0.4), turn: -0.4, look: player(0xf6cfae, { cut: 'quiff', hair: 0xb08a58, browColor: 0x8a6a42, stubble: 0.2, number: 27, mood: 1 }) },
  strega: { ...below(5.9, 0, 0.7), turn: -0.2, color: '#5a2d86', look: { outfit: 'oracle', standing: true, skin: 0xe8b98e, hair: 0xd9d4de, browColor: 0x8a8490, iris: 0x5fae4a, shirt: 0x4b2a7a, pants: 0x4b2a7a, gown: 0xd0a04c, shoes: 0x26201f, brows: 0.4, mood: 0.9, wrinkles: true } },
  paziente: { ...below(3.3, 0, -2.6), look: player(0xf0c39c, { cut: 'quiff', hair: 0x3a2a22, number: 10, mood: -0.3, brows: -0.5 }) },
};
const v = (x, y, z) => new Vector3(x, y, z);
const inside = (x, y, z) => v(CAVE.x + x, CAVE.y + y, CAVE.z + z);

openRoom({
  key: 'borgo', closed: 'La piazza è ancora chiusa', background: 0x7a5a8f, sun: 0xffdcc0, light: 0.72, build: buildVillage,
  view: { fov: 42, drift: 1.6, far: 260,
    route: { // sopra il pozzo, giù per la canna, fuori dalla volta: sguardo e camera hanno gli stessi passi
      pos: [v(WELL.x, 6, WELL.z + 4), v(WELL.x, 2.6, WELL.z + 0.4), v(WELL.x, -8, WELL.z), v(WELL.x, CAVE.y + 9.5, WELL.z), inside(0, 6, 9.8)],
      look: [v(WELL.x, 0.4, WELL.z - 0.4), v(WELL.x, -7, WELL.z - 0.4), v(WELL.x, -19, WELL.z - 0.5), v(WELL.x, CAVE.y, WELL.z - 2.4), inside(0, 1.4, -2)],
    },
    places: [
      { pos: v(0, 5.6, 19), look: v(0, 6, -4), reach: 14.5, from: { pos: v(0, 2.9, 52), look: v(0, 6.4, 20) } }, // si entra dal portico, sotto le luminarie
      { pos: inside(0, 5.3, 13), look: inside(0, 3.1, -3), depth: 14, reach: 12.5, drift: 1 },
    ] },
  people: ({ gente }) => Object.entries(PEOPLE).filter(([id]) => gente[id]).map(([id, a]) => {
    const { nome, ruolo, frasi, ritratto } = gente[id];
    return { id, color: '#a3192a', lines: frasi, portrait: ritratto, name: `${nome} · ${ruolo}`, ...a };
  }),
  objects: ({ vetrina, comunicati, bilancio, incantesimi, manifesti, risultati, tv }, { panels, look, go }) => ({
    pozzo: { place: 0, label: 'Scendi dagli stregoni', ready: true, open: () => go(1) },
    pastries: { place: 0, label: 'La vetrina', ready: !!vetrina, open: () => look('pastries', () => panels.pastries(vetrina)) },
    palace: { place: 0, label: 'Bussa al palazzo', ready: comunicati?.length, open: () => look('palace', () => panels.palace(comunicati, bilancio)) },
    posters: { place: 0, label: 'I manifesti elettorali', ready: manifesti?.length, open: () => look('posters', () => panels.cards('Il programma elettorale', 'posters', manifesti)) },
    tv: { place: 0, label: tv, ready: risultati?.length, open: () => look('tv', () => panels.season(tv, risultati)) },
    festa: { place: 0, label: 'Fai partire la festa', ready: true, open: togglePizzica },
    uscita: { place: 1, label: 'Risali in piazza', ready: true, open: () => go(0) },
    macina: { place: 1, label: 'Fai girare la macina', ready: incantesimi?.length, open: () => {
      const seconds = spinMill();
      if (seconds) look('macina', () => setTimeout(() => panels.cards('La macina ha deciso', 'spells', [incantesimi[Math.floor(Math.random() * incantesimi.length)]]), seconds * 1000));
    } },
    spells: { place: 1, label: 'Il librone degli stregoni', ready: incantesimi?.length, open: () => look('spells', () => panels.cards('Il reparto stregoni', 'spells', incantesimi)) },
    taranta: { place: 1, label: 'Balla con la taranta', ready: true, open: togglePizzica },
  }),
});
