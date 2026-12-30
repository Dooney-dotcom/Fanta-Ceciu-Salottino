import { Vector3 } from 'three';
import { CAST, ORACLE } from './cast.js';
import { openRoom } from './room.js';
import { BALCONY, buildSeaside } from './seaside.js';

// La baia: la sede di una squadra rimasta in ritiro al mare. Nomi, frasi, vetrina, comunicati, copione e risultati stanno in "studio", alla voce "baia"; qui solo i ruoli e l'aspetto.
const KIT = { outfit: 'player', standing: true, shirt: 0xc3202f, stripes: 0x1f3f8f, trim: 0xf6f4ee, socks: 0x1f3f8f, shoes: 0x26201f, brows: -0.1, mood: 0.7 };
const player = (skin, look) => ({ ...KIT, skin, pants: skin, ...look }); // pantaloncini: sotto si vede la pelle
const PEOPLE = {
  presidente: { x: BALCONY.x, y: BALCONY.y, z: BALCONY.z, color: '#1f3f8f', look: { outfit: 'robe', standing: true, skin: 0xf4c9a4, hair: 0x322822, stubble: 0.55, shirt: 0xf6f4ee, trim: 0xc3202f, belt: 0x1f3f8f, pants: 0xf4c9a4, shoes: 0xf6f4ee, brows: -0.2, mood: 1 } },
  mister: { x: 0.7, z: -1.3, turn: 0.15, color: '#3b3b42', look: { outfit: 'director', standing: true, skin: 0xeebb92, hair: 0x5c5a5c, browColor: 0x2e2a2b, goatee: 0x2e2a2b, stubble: 0.5, wrinkles: true, belly: 0.03, shirt: 0x8b8c90, vest: 0x3b3b42, scarf: [0xc3202f, 0x1f3f8f], pants: 0x43443f, shoes: 0x2c2b2b, brows: 0.35, mood: 0.1 } },
  cortigiana: { x: -3, z: -0.9, turn: 0.25, color: CAST[ORACLE].color, portrait: CAST[ORACLE].portrait, look: { ...CAST[ORACLE].look, shirt: 0x8c1f3d, pants: 0x8c1f3d, gown: 0xe0b04a } },
  capitano: { x: 4.5, z: 1.2, patrol: 0.8, look: player(0xe9b48c, { cut: 'fade', hair: 0x2b2220, stubble: 0.5, number: 10, armband: true }) },
  ammonito: { x: 3.4, z: -2, turn: -0.35, look: player(0xf0c39c, { cut: 'quiff', hair: 0x3a2a22, stubble: 0.3, number: 25, mood: -0.7, brows: 0.3 }) },
  panchina: { x: 7.8, z: -0.7, turn: -0.15, look: player(0xf0c39c, { pair: [{ skin: 0x7a4e35, pants: 0x7a4e35, cut: 'curly', hair: 0x1d1716, number: 14 }, { cut: 'fade', hair: 0x5a4030, number: 91 }] }) },
  bagnante: { x: 11.7, z: 1, turn: -0.4, look: player(0xf6cfae, { cut: 'quiff', hair: 0x8a6240, number: 20, mood: 1, grin: true }) },
};

openRoom({
  key: 'baia', closed: 'La baia è ancora chiusa', background: 0xa9cbd2, sun: 0xfff0d2, light: 0.86, build: buildSeaside,
  view: { fov: 42, pos: new Vector3(0, 5.5, 16.8), look: new Vector3(0, 4.05, -1.5), drift: 1.3, reach: 12.5, far: 170 },
  people: ({ gente }) => Object.entries(PEOPLE).filter(([id]) => gente[id]).map(([id, a]) => {
    const { nome, ruolo, frasi, ritratto } = gente[id];
    return { id, color: '#a3192a', lines: frasi, name: `${nome} · ${ruolo}`, ...a, portrait: ritratto ?? a.portrait };
  }),
  objects: ({ vetrina, comunicati, bilancio, manifesti, copione, wifi, risultati, tv }, { panels, look }) => ({
    desk: { label: 'Suona alla reception', ready: comunicati?.length, open: () => look('desk', () => panels.palace(comunicati, bilancio)) },
    script: { label: 'Il copione del mister', ready: copione?.length, open: () => look('script', () => panels.cards('Il copione', 'script', copione)) },
    tapas: { label: 'Il banco dei pintxos', ready: !!vetrina, open: () => look('tapas', () => panels.pastries(vetrina, 'Il banco dei pintxos', ['Da non perdere', 'Avanzati', 'Ancora in cucina'])) },
    posters: { label: 'I manifesti elettorali', ready: manifesti?.length, open: () => look('posters', () => panels.cards('La campagna elettorale', 'posters', manifesti)) },
    wifi: { label: 'Inserisci la formazione', ready: !!wifi, open: () => look('wifi', () => panels.wifi(wifi)) },
    tv: { label: tv, ready: risultati?.length, open: () => look('tv', () => panels.season(tv, risultati)) },
  }),
});
