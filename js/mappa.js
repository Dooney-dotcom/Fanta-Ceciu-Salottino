import { Vector3 } from 'three';
import { authButton, signedClient } from './auth.js';
import { buildCity } from './city.js';
import { openRoom } from './room.js';

// La mappa: da qui si va in tutti i luoghi. Bordo campo si raggiunge dal salottino, le fogne dal bar.
// voce = i testi del luogo in "studio": se mancano, il luogo è chiuso (senza voce è sempre aperto).
const PLACES = {
  salottino: { label: 'Vai in studio' },
  bar: { label: 'Ci vediamo al bar', voce: 'bar' },
  gazzetta: { label: 'La redazione della Gazzetta', voce: 'gazzetta' },
  sede: { label: 'La sede della lega', voce: 'sede' },
  borgo: { label: 'Vai in piazza', voce: 'borgo' },
  baia: { label: 'Vola al mare', voce: 'baia' },
  castello: { label: 'Vai al castello', voce: 'castello' },
  tana: { label: 'Infilati nel battiscopa', voce: 'tana' },
  cantiere: { label: 'Visita il Cantiere di Mapello' },
};
const isOpen = (studio, id) => !PLACES[id].voce || !!studio[PLACES[id].voce];

// l'accesso si fa nella pagina iniziale; chi esce ci torna
authButton(document.querySelector('#auth'), !!(await signedClient().catch(console.error)));

openRoom({
  music: 'mappa',
  background: 0xcfe6f2, sun: 0xfff0d8, light: 0.86,
  build: (scene, studio, sun) => buildCity(scene, Object.keys(PLACES).filter((id) => isOpen(studio, id)), sun, { borgo: studio.borgo?.nome, baia: studio.baia?.nome, castello: studio.castello?.nome, tana: studio.tana?.nome }),
  view: { pos: new Vector3(0, 28.4, 26), look: new Vector3(0, 0, 0.2), depth: 38.3, drift: 0.6, reach: 22, reachZ: 19, zoom: [0.24, 1.15], far: 180 },
  people: () => [],
  objects: (studio, { leave }) => {
    for (const id of ['borgo', 'baia', 'castello', 'tana']) if (studio[id]) document.querySelector(`[data-spot="${id}"] span`).textContent = studio[id].nome;
    return Object.fromEntries(Object.entries(PLACES).map(([id, { label }]) => [id, { label, ready: isOpen(studio, id), open: () => leave(id, `${id}.html`) }]));
  },
});
