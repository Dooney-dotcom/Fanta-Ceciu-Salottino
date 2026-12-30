import { Vector3 } from 'three';
import { buildBar } from './barroom.js';
import { openRoom } from './room.js';

// Il bar: chi ci sta, cosa si clicca. Insegna, nomi, frasi, menù, conto e scambi stanno in "studio", alla voce "bar"; qui solo i ruoli e l'aspetto.
const KIT = { outfit: 'player', standing: true, shirt: 0xf0a21e, trim: 0x5a2a18, shoes: 0x26201f, brows: -0.1, mood: 0.8 };
const player = (skin, look) => ({ ...KIT, skin, pants: skin, ...look }); // pantaloncini: sotto si vede la pelle
const PEOPLE = {
  barista: { x: -1.1, y: 0.4, z: -3.6, color: '#28365c', look: { outfit: 'barman', standing: true, skin: 0xe9b48c, hair: 0x2b292c, temples: 0x85858a, tee: 0x1f2a48, shirt: 0x28365c, pants: 0x3a3a3c, shoes: 0x26282e, brows: 0.75, mood: -0.7, wrinkles: true } },
  mister: { x: 9.7, z: 0.1, turn: -0.5, color: '#1f8a4c', look: { outfit: 'manager', standing: true, skin: 0xf4c9a4, hair: 0x4a4648, browColor: 0x2b2628, tee: 0xf3e6b0, tie: 0x2f9a57, shirt: 0x2a5796, pants: 0x2a5796, shoes: 0x26201f, brows: -0.45, mood: 1, wrinkles: true } },
  stella: { x: -8.1, z: -1, turn: 0.5, look: player(0xf0c09a, { cut: 'quiff', hair: 0x3a2a22, stubble: 0.35, number: 21 }) },
  mezzala: { x: 4.75, z: -1.1, turn: -0.4, look: player(0xf2c49c, { cut: 'fade', hair: 0x5a4030, beard: 0x5a4030, number: 23, beer: true, brows: 0.3 }) },
  terzino: { x: -3.7, z: -0.6, turn: 0.35, look: player(0xf0bf98, { cut: 'fade', hair: 0x2f2420, stubble: 0.4, number: 32 }) },
  vice: { x: 5.6, z: 1.7, patrol: 0.9, look: player(0xb9805a, { cut: 'curly', hair: 0x241c1a, number: 9, armband: true, mood: 1.1 }) },
  partente: { x: -8.9, z: 2.9, turn: 0.4, look: player(0xf0c8a4, { cut: 'quiff', hair: 0x6b4a30, beard: 0x6b4a30, number: 11, suitcase: true, brows: -0.7, mood: -0.8 }) },
};

openRoom({
  key: 'bar', closed: 'Il bar ha ancora la serranda giù', background: 0x141a30, sun: 0xffdcae, light: 0.74, build: buildBar,
  view: { fov: 42, pos: new Vector3(0, 5.2, 15.5), look: new Vector3(0, 3.15, -1.5), drift: 1.3, reach: 11 },
  people: ({ gente }) => Object.entries(PEOPLE).filter(([id]) => gente[id]).map(([id, a]) => {
    const { nome, ruolo, frasi, ritratto } = gente[id];
    return { id, color: '#8e1b2e', lines: frasi, portrait: ritratto, name: `${nome} · ${ruolo}`, ...a };
  }),
  objects: ({ menu, conto, scambi }, { panels, look, leave }) => ({
    menu: { label: 'Il menù', ready: menu?.length, open: () => look('menu', () => panels.menu(menu)) },
    tab: { label: 'Il conto', ready: conto?.righe?.length, open: () => look('tab', () => panels.tab(conto)) },
    trades: { label: 'Il registro degli scambi', ready: scambi?.length, open: () => look('trades', () => panels.trades(scambi)) },
    hole: { label: 'Scendi nelle fogne', ready: true, open: () => leave('hole', 'fogne.html') },
  }),
});
