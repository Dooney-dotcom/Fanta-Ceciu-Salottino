// Anagrafica dei personaggi: alias usati nelle puntate, colore della targhetta, aspetto.
// outfit sceglie il costume in characters.js; brows = inclinazione sopracciglia (+ arrabbiato, - allegro).
export const CAST = {
  marco: {
    name: 'MARCO', color: '#3a6fd8', aliases: ['PRESENTATORE', 'CONDUTTORE', 'MARCO', 'MARCO FERRETTI'],
    look: { outfit: 'host', skin: 0xf6cfa8, hair: 0x5a3a24, shirt: 0x2b4a8f, pants: 0x223055, shoes: 0x2a2228, chair: 0x4f7fd6, brows: -0.1 },
  },
  lele: {
    name: 'LELE', color: '#22a35a', aliases: ['LELE', 'EX CALCIATORE'],
    look: { outfit: 'footballer', skin: 0xe8b48a, hair: 0xe7c165, shirt: 0x22a35a, pants: 0xf7f7f2, socks: 0x22a35a, shoes: 0x2a2228, chair: 0x3fbf74, brows: -0.25 },
  },
  numeri: {
    name: 'DOTTOR NUMERI', color: '#8a63d2', aliases: ['DOTTOR NUMERI', 'DOTTORE', 'STATISTICO'],
    look: { outfit: 'doctor', skin: 0xf8d9bd, hair: 0xb9b6bf, shirt: 0xf7f7f7, pants: 0x575a6e, shoes: 0x4a3326, chair: 0x9a78de, brows: 0 },
  },
  gennaro: {
    name: 'GENNARO', color: '#e0483e', aliases: ['GENNARO', 'POLEMICO'],
    look: { outfit: 'polemic', skin: 0xdda07a, hair: 0x231c24, shirt: 0xd8453b, pants: 0x2b2a33, shoes: 0x6b4128, chair: 0xe8675c, brows: 0.4 },
  },
};

// Ordine da sinistra a destra in studio.
export const SEATS = ['marco', 'lele', 'numeri', 'gennaro'];

const BY_ALIAS = Object.fromEntries(
  Object.entries(CAST).flatMap(([id, c]) => c.aliases.map((a) => [a, id])),
);

/** Nome com'è scritto nella puntata → id del personaggio, o null se sconosciuto. */
export function castFor(rawName) {
  return BY_ALIAS[rawName.trim().toUpperCase()] ?? null;
}
