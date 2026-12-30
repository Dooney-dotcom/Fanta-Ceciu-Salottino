import { Vector3 } from 'three';
import { loadEdition } from './episodes.js';
import { buildNewsroom } from './newsroom.js';
import { openRoom } from './room.js';

// La redazione della Gazzetta: si clicca sulle prime pagine, sulla rotativa, sulla bacheca dei premi e su chi ci lavora.
// Nomi, frasi ed edizioni stanno in "studio", alla voce "gazzetta"; qui solo i ruoli e l'aspetto.
const BASE = { standing: true, shoes: 0x26201f, brows: -0.1, mood: 0.7 };
const PLUMBER = { outfit: 'plumber', shoes: 0x8a4f2a, gloves: 0xf7f7f7 };
// Sparsi per la stanza: il direttore alla scrivania, il vice al banco, il tuttofare davanti alla rotativa, l'illustratore al cavalletto, l'inviata davanti a tutti.
const STAFF = {
  direttore: { x: -8.6, y: 0.45, z: -3.5, turn: 0.3, look: { ...PLUMBER, badge: 'M', skin: 0xf4c9a4, hair: 0x2a211f, curly: true, beard: 0x6b4a36, iris: 0x2f9fe0, earrings: true, shirt: 0xd8262c, pants: 0x3568a6 } },
  vice: { x: -1, y: 0.4, z: -3.75, look: { ...PLUMBER, badge: 'L', skin: 0xf2c49c, hair: 0x4a3024, beard: 0x5a3c2a, shirt: 0x2f9a3f, pants: 0x34558c } },
  tuttofare: { x: 6.1, z: -0.7, patrol: 0.8, look: { outfit: 'robot', skin: 0xe08a63, hair: 0x34302e, shirt: 0xe08a63, pants: 0x4a4542, shoes: 0x34302e, gloves: 0xc9c5c3, brows: -0.4, mood: 1.2 } },
  illustratore: { x: 4.1, z: 1.3, turn: -0.6, look: { outfit: 'artist', skin: 0xf6d3b2, hair: 0x8a5a34, goatee: 0x8a5a34, shirt: 0x3f7fd0, pants: 0x3a3531, brows: -0.5, mood: -0.5 } },
  inviata: { x: -3.7, z: 3.3, turn: 0.4, look: { outfit: 'reporter', mic: true, skin: 0xe9b48c, hair: 0x4a2a22, shirt: 0xc9a27a, pants: 0x26211f, brows: -0.3, mood: 1.1 } },
};

await document.fonts.load('800 20px "Bodoni"').catch(console.error); // serve prima di disegnare le pagine appese
openRoom({
  key: 'gazzetta', closed: 'La redazione è ancora chiusa', background: 0x1f3229, sun: 0xffe2bd, light: 0.86, build: buildNewsroom,
  view: { fov: 42, pos: new Vector3(0, 5.2, 15.5), look: new Vector3(0, 3.15, -1.5), drift: 1.3, reach: 11 },
  people: ({ redazione }) => Object.entries(STAFF).filter(([id]) => redazione[id]).map(([id, a]) => {
    const { nome, ruolo, frasi, ritratto } = redazione[id];
    return { id, color: '#b3122b', lines: frasi, portrait: ritratto, name: `${nome} · ${ruolo}`, ...a, look: { ...BASE, ...a.look } };
  }),
  objects: ({ testata, edizioni, premi }, { panels, look, db }) => {
    const read = (shot, i = 0) => look(shot, () => panels.editions(testata, edizioni, (n) => loadEdition(db, n), i));
    return {
      pages: { label: (i) => `Giornata ${edizioni[i].giornata}`, ready: edizioni.length, open: (i) => read('wall', i) },
      awards: { label: 'Allenatore del Mese', ready: premi?.length, open: () => look(innerWidth >= 1000 ? 'awardsAside' : 'awards', () => panels.awards(premi, (giornata) => {
        const i = edizioni.findIndex((e) => e.giornata === giornata);
        return i < 0 ? null : () => read('awards', i);
      })) },
      press: { label: "L'ultima edizione", ready: edizioni.length, open: () => read('press') },
    };
  },
});
