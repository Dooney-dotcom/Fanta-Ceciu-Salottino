import { Vector3 } from 'three';
import { openRoom } from './room.js';
import { BALCONY, STAGE, buildVillage } from './village.js';

// Il borgo: la sede di una squadra, in piazza. Nomi, frasi, vetrina, comunicati, manifesti e risultati stanno in "studio", alla voce "borgo"; qui solo i ruoli e l'aspetto.
const KIT = { outfit: 'player', standing: true, shirt: 0xf2c21a, trim: 0xb81f2d, shoes: 0x26201f, brows: -0.1, mood: 0.8 };
const player = (skin, look) => ({ ...KIT, skin, pants: skin, ...look }); // pantaloncini: sotto si vede la pelle
const RAINBOW = [0xe2342b, 0xf58a1f, 0xf7d92e, 0x37a34a, 0x2f62c9, 0x7a3f9d];
const PEOPLE = {
  presidente: { x: 0, y: BALCONY.y, z: BALCONY.z, color: '#1d1a18', look: player(0xf4c9a4, { cut: 'quiff', hair: 0x4a3226, browColor: 0x2b1f1a, stubble: 0.35, shirt: 0xf6f3ee, stripes: 0x1f1f23, trim: 0x26262b, socks: 0x2a2a30, brows: 0.25, mood: 0.7 }) },
  mister: { x: -4.35, z: -1.9, turn: 0.3, color: '#1f8a4c', look: { outfit: 'manager', standing: true, skin: 0xf4c9a4, hair: 0x4a4648, browColor: 0x2b2628, tee: 0xf3e6b0, tie: 0x2f9a57, shirt: 0x2a5796, pants: 0x2a5796, shoes: 0x26201f, brows: -0.45, mood: 1, wrinkles: true } },
  candidato: { x: STAGE.x, y: STAGE.h, z: STAGE.z + 0.3, turn: -0.15, color: '#7a2440', look: { outfit: 'manager', cut: 'long', standing: true, mic: true, skin: 0xeebb92, hair: 0x3d2c25, tee: 0x3fae4f, tie: 0xe2342b, tieStripes: RAINBOW, shirt: 0x7a2440, pants: 0x7a2440, shoes: 0x3a2a24, brows: -0.3, mood: 1, grin: true, wrinkles: true } },
  fantasista: { x: -8.3, z: 1.6, turn: 0.45, look: player(0xeebc94, { cut: 'fade', hair: 0x2b2220, stubble: 0.45, number: 20 }) },
  ala: { x: 2.4, z: 1.2, patrol: 1.3, look: player(0x6f4630, { cut: 'fade', hair: 0x1d1716, number: 9, mood: 0.2 }) },
  lungo: { x: 11, z: -1.3, turn: -0.4, look: player(0xf6cfae, { cut: 'quiff', hair: 0xb08a58, browColor: 0x8a6a42, stubble: 0.2, number: 27, mood: 1 }) },
};

openRoom({
  key: 'borgo', closed: 'La piazza è ancora chiusa', background: 0xf2b58c, sun: 0xffd3a0, light: 0.82, build: buildVillage,
  view: { fov: 42, pos: new Vector3(0, 5.5, 16.8), look: new Vector3(0, 4.05, -1.5), drift: 1.3, reach: 12.5 },
  people: ({ gente }) => Object.entries(PEOPLE).filter(([id]) => gente[id]).map(([id, a]) => {
    const { nome, ruolo, frasi, ritratto } = gente[id];
    return { id, color: '#a3192a', lines: frasi, portrait: ritratto, name: `${nome} · ${ruolo}`, ...a };
  }),
  objects: ({ vetrina, comunicati, bilancio, incantesimi, manifesti, risultati, tv }, { panels, look }) => ({
    pastries: { label: 'La vetrina', ready: !!vetrina, open: () => look('pastries', () => panels.pastries(vetrina)) },
    palace: { label: 'Bussa al palazzo', ready: comunicati?.length, open: () => look('palace', () => panels.palace(comunicati, bilancio)) },
    spells: { label: 'Il reparto stregoni', ready: incantesimi?.length, open: () => look('spells', () => panels.cards('Il reparto stregoni', 'spells', incantesimi)) },
    posters: { label: 'I manifesti elettorali', ready: manifesti?.length, open: () => look('posters', () => panels.cards('Il programma elettorale', 'posters', manifesti)) },
    tv: { label: tv, ready: risultati?.length, open: () => look('tv', () => panels.season(tv, risultati)) },
  }),
});
