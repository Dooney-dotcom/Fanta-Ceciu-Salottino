import { Vector3 } from 'three';
import { BENCH, SOFA, buildDen } from './den.js';
import { openRoom } from './room.js';
import { makeWolf } from './wolf.js';

// La casa: la sede di una squadra che non rilascia dichiarazioni. Parla il lupo. Nomi, frasi, cornetti, vasetti e risultati stanno in "studio", alla voce "casa"; qui solo i ruoli e l'aspetto.
const KIT = { outfit: 'player', standing: true, shirt: 0x4a8fbf, trim: 0xf6f4ee, brows: -0.15, mood: 0.7 };
const player = (skin, look) => ({ ...KIT, skin, pants: skin, ...look }); // pantaloncini: sotto si vede la pelle. Ai piedi, le pantofole
const SWEATS = { standing: false, pants: 0x4a525c };
const PEOPLE = {
  padrone: { x: -1.75, z: -2.3, turn: 0.2, color: '#2f6fa5', look: { outfit: 'homebody', standing: true, skin: 0xf6cda8, hair: 0x8a5f3c, iris: 0x5a3f2c, shirt: 0xf6f4ee, pants: 0x44474d, shoes: 0x3f7fb5, brows: -0.15, mood: 0.6 } },
  lupo: { x: 0.25, y: 0.05, z: -0.1, color: '#4a525c', make: makeWolf },
  bomber: { x: SOFA.x, z: SOFA.z, turn: SOFA.turn, look: player(0x6b4430, { ...SWEATS, cut: 'fade', hair: 0x1a1514, stubble: 0.3, number: 9, armband: true, shoes: 0xe0a93c, mood: 1 }) },
  portieri: { x: -9.7, z: -1.1, turn: 0.2, look: player(0xf0c39c, { shirt: 0x3a3f4a, trim: 0xe2b64a, shoes: 0xc9563c, pair: [{ cut: 'fade', hair: 0x4a3223, beard: 0x4a3223, number: 30 }, { cut: 'fade', hair: 0x2b2220, stubble: 0.5, number: 32, brows: 0.2 }] }) },
  panchinaro: { x: BENCH.x, z: BENCH.z + 0.2, turn: 0.05, look: player(0xf0c39c, { ...SWEATS, cut: 'quiff', hair: 0x4a3223, stubble: 0.4, number: 99, shoes: 0x5f8f62, mood: -0.3 }) },
  veterano: { x: 7.95, z: -2.6, turn: -0.3, look: player(0xf4cda8, { cut: 'long', hair: 0xb98a55, wrinkles: true, number: 14, shoes: 0x8a5a9a, mug: 0xc9563c, mood: 0.4 }) },
  autogol: { x: 10, z: -0.6, turn: -0.3, patrol: 0.3, look: player(0xeebb92, { cut: 'fade', hair: 0x2b2220, stubble: 0.6, number: 77, shoes: 0xd98aa0, mood: -0.6, brows: 0.3 }) },
};

let den;
let knocks = 0;
openRoom({
  key: 'casa', closed: 'In casa non risponde nessuno', background: 0x1a2447, sun: 0xffdcb0, light: 0.62,
  build: (scene, data, sun) => (den = buildDen(scene, data, sun)),
  view: { fov: 42, pos: new Vector3(0, 4.7, 16.4), look: new Vector3(0, 3.65, -1.5), drift: 1.2, reach: 12.4, far: 200 },
  people: ({ gente }) => Object.entries(PEOPLE).filter(([id]) => gente[id]).map(([id, a]) => {
    const { nome, ruolo, frasi, ritratto } = gente[id];
    return { id, color: '#2f6fa5', lines: frasi, name: `${nome} · ${ruolo}`, ...a, portrait: ritratto ?? a.portrait };
  }),
  objects: ({ vetrina, comunicati, bilancio, dispensa, asta, coinquilino, silenzio, risultati, tv }, { panels, look }) => ({
    colazione: { label: 'Colazione', ready: !!vetrina, open: () => look('colazione', () => panels.pastries(vetrina, 'La colazione', ['Alla crema', 'Vuoti', 'Ancora in forno'])) },
    finestra: { label: 'Guarda nevicare', ready: silenzio?.length, open: () => look('finestra', () => { // le frasi passano piano (casa.css); un tocco o Esc e si torna in casa
      panels.cards('Silenzio', 'quiet', silenzio);
      den.calm(true);
      document.querySelector('#panel').addEventListener('close', () => den.calm(false), { once: true });
    }) },
    asta: { label: "Il tavolo dell'asta", ready: asta?.length, open: () => look('asta', () => panels.cards("Il tavolo dell'asta", 'auction', asta)) },
    dispensa: { label: 'I gol lasciati in panchina', ready: dispensa?.length, open: () => look('dispensa', () => panels.cards('I gol lasciati in panchina', 'jars', dispensa)) },
    porta: { label: 'Bussa al coinquilino', ready: coinquilino?.length, open: () => look('porta', () => {
      den.knock();
      panels.cards('Il coinquilino', 'knock', [coinquilino[knocks++ % coinquilino.length]]);
    }) },
    frigo: { label: 'I biglietti sul frigo', ready: comunicati?.length, open: () => look('frigo', () => panels.palace(comunicati, bilancio)) },
    tv: { label: tv, ready: risultati?.length, open: () => look('tv', () => panels.season(tv, risultati)) },
  }),
});
