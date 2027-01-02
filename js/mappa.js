import { Vector3 } from 'three';
import { authButton, signedClient } from './auth.js';
import { buildCity } from './city.js';
import { ground } from './plan.js';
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
  casa: { label: 'Entra e togliti le scarpe', voce: 'casa' },
  vetta: { label: 'Prendi la funivia', voce: 'vetta' },
  stadio: { label: 'Ci vediamo allo stadio', voce: 'stadio' },
  cantiere: { label: 'Visita il Cantiere di Mapello' },
};
const isOpen = (studio, id) => !PLACES[id].voce || !!studio[PLACES[id].voce];

// l'accesso si fa nella pagina iniziale; chi esce ci torna
authButton(document.querySelector('#auth'), !!(await signedClient().catch(console.error)));

const back = innerWidth < innerHeight ? 1.6 : 1; // in verticale si parte da più lontano, sennò il salottino resta fuori

openRoom({
  music: 'mappa',
  background: 0xcfe6f2, sun: 0xfff0d8, light: 0.86,
  build: (scene, studio, sun) => buildCity(scene, Object.keys(PLACES).filter((id) => isOpen(studio, id)), sun, { borgo: studio.borgo?.nome, baia: studio.baia?.nome, castello: studio.castello?.nome, tana: studio.tana?.nome, casa: studio.casa?.nome, vetta: studio.vetta?.nome, stadio: studio.stadio?.nome }),
  view: { pos: new Vector3(0, 43 * back, 0.6 + 39.4 * back), look: new Vector3(0, 0, 0.6), depth: 58.3 * back, drift: 0.9, reach: 54, reachZ: [40, 58], zoom: [0.19 / back, (back > 1 ? 2.4 : 2.15) / back], far: 420, ground },
  people: () => [],
  objects: (studio, { leave }) => {
    for (const id of ['borgo', 'baia', 'castello', 'tana', 'casa', 'vetta', 'stadio']) if (studio[id]) document.querySelector(`[data-spot="${id}"] span`).textContent = studio[id].nome;
    return Object.fromEntries(Object.entries(PLACES).map(([id, { label }]) => [id, { label, ready: isOpen(studio, id), open: () => leave(id, `${id}.html`) }]));
  },
});
