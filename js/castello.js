import { Vector3 } from 'three';
import { CAST } from './cast.js';
import { openRoom } from './room.js';
import { COURT, buildCastle } from './castle.js';

// Il castello: la sede di una squadra, in due luoghi della stessa scena. 0 = la campagna, 1 = la corte dentro le mura: ci si arriva volando lungo la strada.
// Nomi, frasi, cantina, editti e risultati stanno in "studio", alla voce "castello"; qui solo i ruoli e l'aspetto.
const KIT = { outfit: 'player', standing: true, shirt: 0xf6f1e6, trim: 0x7a1f3a, socks: 0x7a1f3a, shoes: 0x26201f, brows: -0.1, mood: 0.8 };
const player = (skin, look) => ({ ...KIT, skin, pants: skin, ...look }); // pantaloncini: sotto si vede la pelle
const court = (x, y, z) => ({ place: 1, x: COURT.x + x, y: COURT.y + y, z: COURT.z + z });
const PEOPLE = {
  contadino: { place: 0, x: -5.6, z: 1.7, turn: 0.35, color: CAST.pietro.color, portrait: CAST.pietro.portrait, look: { ...CAST.pietro.look, standing: true, hoe: true } },
  cuccioli: { place: 0, x: 7.6, z: 0.4, patrol: 1.2, look: player(0x7a4e35, { pair: [{ cut: 'fade', hair: 0x1d1716, number: 17 }, { skin: 0x5f3d2a, pants: 0x5f3d2a, cut: 'curly', hair: 0x17120f, number: 29, grin: true }] }) },
  imperatore: { ...court(0, 1.05, -5.6), color: '#7a1f3a', look: { outfit: 'emperor', standing: true, skin: 0xf0c8a4, hair: 0x4a3524, stubble: 0.35, shirt: 0x26262b, tee: 0x3a3b3c, pants: 0x4a4b47, shoes: 0x2e2522, brows: 0.55, mood: -0.3 } },
  direttore: { ...court(-6.7, 0, -3.4), turn: 0.35, color: '#b3122b', look: { outfit: 'plumber', standing: true, badge: 'M', skin: 0xf4c9a4, hair: 0x2a211f, curly: true, beard: 0x6b4a36, iris: 0x2f9fe0, earrings: true, shirt: 0xd8262c, pants: 0x3568a6, shoes: 0x8a4f2a, gloves: 0xf7f7f7, brows: -0.1, mood: 0.7 } },
  capitano: { ...court(-2.9, 0, -2.4), turn: 0.2, look: player(0xf2c8a2, { cut: 'quiff', hair: 0x6a4a30, number: 10, armband: true }) },
  fantasma: { ...court(5, 0.45, -4.9), turn: -0.35, color: '#5f7f9a', look: player(0xf0c39c, { cut: 'fade', hair: 0x2b2220, number: 9, ghost: true, mood: -0.4, brows: -0.5 }) },
  incedibile: { ...court(7.2, 0, -2.2), turn: -0.3, look: player(0xf0c39c, { cut: 'curly', hair: 0x3a2a22, stubble: 0.3, number: 99 }) },
};
const v = (x, y, z) => new Vector3(x, y, z);
const inside = (x, y, z) => v(COURT.x + x, COURT.y + y, COURT.z + z);

openRoom({
  key: 'castello', closed: 'Il ponte levatoio è alzato', background: 0xf6d9ae, sun: 0xffdca6, light: 0.84, build: buildCastle,
  view: { fov: 42, drift: 1.6, far: 420,
    route: {
      pos: [v(1, 7, 4), v(-4, 9.5, -11), v(3, 12.5, -23), v(8, 13, -34), inside(0, 3, 12), inside(0, 3.4, 7.5)],
      look: [v(2, 8, -20), v(6, 11, -36), v(8, 12.5, -46), inside(0, 3.4, 2), inside(0, 3.4, -5), inside(0, 3.4, -7)],
    },
    places: [
    {
      pos: v(0, 5.6, 18.6), look: v(0, 5, -2), reach: 13.5,
      from: { pos: v(-34, 27, -8), look: v(6, 13, -56) },
    },
    { pos: inside(0, 5.2, 10.6), look: inside(0, 3.75, -4), depth: 15, reach: 11.5, drift: 1 },
  ] },
  people: ({ gente }) => Object.entries(PEOPLE).filter(([id]) => gente[id]).map(([id, a]) => {
    const { nome, ruolo, frasi, ritratto } = gente[id];
    return { id, color: '#7a1f3a', lines: frasi, name: `${nome} · ${ruolo}`, ...a, portrait: ritratto ?? a.portrait };
  }),
  objects: ({ vetrina, comunicati, bilancio, segrete, foglietto, risultati, tv, bar }, { panels, look, go }) => ({
    gate: { place: 0, label: 'Sali al castello', ready: true, open: () => go(1) },
    cellar: { place: 0, label: bar, ready: !!vetrina, open: () => look('cellar', () => panels.pastries(vetrina, bar, ['Riserva', 'Sa di tappo', 'Ancora in botte'])) },
    notes: { place: 0, label: 'Il foglietto del contadino', ready: foglietto?.length, open: () => look('notes', () => panels.cards("L'è tutto scritto qui", 'notes', foglietto)) },
    exit: { place: 1, label: 'Torna in campagna', ready: true, open: () => go(0) },
    edicts: { place: 1, label: 'Gli editti imperiali', ready: comunicati?.length, open: () => look('edicts', () => panels.palace(comunicati, bilancio)) },
    vault: { place: 1, label: 'Le segrete', ready: segrete?.length, open: () => look('vault', () => panels.cards('Le segrete', 'vault', segrete)) },
    tapestry: { place: 1, label: tv, ready: risultati?.length, open: () => look('tapestry', () => panels.season(tv, risultati)) },
  }),
});
