import { buildHq } from './hq.js';
import { openRoom } from './room.js';

// La sede della lega: si clicca sul librone, sui trofei, sugli agenti e sul presidente. Regole, albo d'oro e frasi stanno in "studio", alla voce "sede".
const SUIT = { outfit: 'agent', standing: true, shirt: 0x1b1d22, pants: 0x1b1d22, shoes: 0x0e0f12, brows: 0.3, mood: -0.25 };
const AGENTS = {
  sv: { name: 'AGENTE S.V.', x: -8.3, z: 0.6, patrol: 1.1, look: { skin: 0x8a5a3c, hair: 0x17151a } },
  a66: { name: 'AGENTE 66', x: -5.2, z: 0.5, look: { skin: 0xf0c49c, hair: 0x2b2320 } },
  a65: { name: 'AGENTE 65,5', x: 2.75, z: 0.5, look: { skin: 0xf4cda8, hair: 0xb98a4c, mood: -0.8, brows: -0.2 } },
  a500: { name: 'AGENTE 500', x: 9.4, z: 0.8, look: { skin: 0xd9a27a, bald: true, hair: 0x2b2320, belly: 0.05 } },
};
const PRESIDENT = { x: -2.6, z: 0.7, look: { outfit: 'bomber', standing: true, skin: 0xf4c8a2, hair: 0x6b482f, tee: 0x74303c, shirt: 0x2a2a2c, pants: 0x4c4c4e, shoes: 0x2b2929, brows: -0.1, mood: 0.9 } };

openRoom({
  key: 'sede', closed: 'La sede è ancora chiusa', background: 0x0d1014, sun: 0xdfeaff, light: 0.72, build: buildHq,
  people: ({ agenti, presidente }) => [
    ...Object.entries(AGENTS).map(([id, a]) => ({ id, color: '#3a424b', lines: agenti?.[id], ...a, look: { ...SUIT, ...a.look } })),
    ...(presidente ? [{ id: 'presidente', color: '#74303c', name: presidente.nome, lines: presidente.frasi, portrait: presidente.ritratto, ...PRESIDENT }] : []),
  ],
  objects: ({ regolamento, albo }, { panels, look }) => ({
    book: { label: 'Il regolamento', ready: regolamento?.length, open: () => look('book', () => panels.rules(regolamento)) },
    trophies: { label: "L'albo d'oro", ready: albo.length, open: () => look(innerWidth >= 1000 ? 'trophiesAside' : 'trophies', () => panels.honours(albo)) },
  }),
});
