import { Vector3 } from 'three';
import { openRoom } from './room.js';
import { buildSewer } from './sewer.js';

// Le fogne sotto al bar: ci si scende dal tombino. Nomi e frasi stanno in "studio", alla voce "fogne"; qui solo l'aspetto.
const turtle = (skin, band, weapon, look) => ({ outfit: 'turtle', standing: true, earless: true, skin, hair: 0x2f4a26, shirt: skin, pants: skin, shoes: skin, band, weapon, brows: -0.1, mood: 0.9, ...look });
const GREEN = 0x6fae4f;
const PEOPLE = {
  arancio: { x: -5, z: 0.6, turn: 0.4, color: '#c8641a', look: turtle(0x86c25e, 0xf08a24, 'nunchaku', { grin: true, pizza: true, mood: 1.3 }) },
  rosso: { x: 5.6, z: 0.2, turn: -0.3, color: '#b3242a', look: turtle(0x5f9c48, 0xd8262c, 'sai', { brows: 0.7, mood: -0.4 }) },
  blu: { x: -2.4, z: -0.6, turn: 0.15, color: '#23509c', look: turtle(GREEN, 0x2f6fd0, 'katana', { brows: 0.25 }) },
  viola: { x: 8.6, z: 1.5, turn: -0.5, color: '#6b3f9a', look: turtle(0x7fae62, 0x8a4fc0, 'staff', { brows: -0.7, mood: -0.9 }) },
  maestro: { x: 1.1, z: -1.3, color: '#7a2a34', look: { outfit: 'rat', standing: true, earless: true, skin: 0x9a7a62, hair: 0xe3ddd0, tee: 0xe9dcc0, shirt: 0x7a2a34, pants: 0x5a4a40, shoes: 0x5a4a40, brows: 0.1, mood: 0.3 } },
};

openRoom({
  key: 'fogne', closed: 'Il tombino è chiuso', background: 0x0a120d, sun: 0xcfe8c0, light: 0.62, build: buildSewer,
  view: { fov: 42, pos: new Vector3(0, 5.2, 15.5), look: new Vector3(0, 3.15, -1.5), drift: 1.3, reach: 11 },
  people: ({ gente }) => Object.entries(PEOPLE).filter(([id]) => gente[id]).map(([id, a]) => {
    const { nome, ruolo, frasi } = gente[id];
    return { id, lines: frasi, name: ruolo ? `${nome} · ${ruolo}` : nome, ...a };
  }),
  objects: ({ scheda }, { panels, look, leave }) => ({
    plan: { label: scheda?.titolo, ready: scheda?.capitoli?.length, open: () => look('plan', () => panels.rules(scheda.capitoli, scheda.titolo)) },
    ladder: { label: 'Risali al bar', ready: true, open: () => leave('ladder', 'bar.html') },
  }),
});
