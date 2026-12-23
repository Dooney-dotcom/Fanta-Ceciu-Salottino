// Anagrafica dei personaggi: alias usati nelle puntate, colore della targhetta, aspetto.
// portrait (facoltativo) = ritratto in primo piano mentre parla.
// outfit sceglie il costume in characters.js; brows = inclinazione sopracciglia (+ arrabbiato, - allegro).
export const CAST = {
  enrico: {
    name: 'ENRICO', color: '#3a6fd8', aliases: ['PRESENTATORE', 'CONDUTTORE', 'ENRICO'],
    portrait: 'asset/enrico.webp',
    look: { outfit: 'host', skin: 0xf6cfa8, hair: 0x4a3020, shirt: 0x2b4a8f, pants: 0x223055, shoes: 0x2a2228, chair: 0x4f7fd6, brows: -0.3 },
  },
  antolele: {
    name: 'ANTO&LELE', color: '#1f8a4c', aliases: ['ANTO&LELE', 'LELE', 'EX CALCIATORE'], // LELE: puntate vecchie
    portrait: 'asset/antolele.webp',
    // cane a due teste: heads sovrascrive l'aspetto testa per testa, da sinistra a destra
    look: {
      outfit: 'dog', skin: 0xc98d52, shirt: 0x27324a, pants: 0xc98d52, shoes: 0xc98d52, chair: 0x3fbf74, brows: -0.25,
      heads: [{ skin: 0xe8b48a, hair: 0x3a2a26 }, { skin: 0xecb98f, hair: 0x4a3228 }],
    },
  },
  numeri: {
    name: 'DOTTOR NUMERI', color: '#8a63d2', aliases: ['DOTTOR NUMERI', 'DOTTORE', 'STATISTICO'],
    look: { outfit: 'doctor', skin: 0xf8d9bd, hair: 0xb9b6bf, shirt: 0xf7f7f7, pants: 0x575a6e, shoes: 0x4a3326, chair: 0x9a78de, brows: 0 },
  },
  pietro: {
    name: 'PIETRO', color: '#7d6d24', aliases: ['PIETRO', 'POLEMICO', 'GENNARO'], // GENNARO: puntate vecchie
    portrait: 'asset/pietro.webp',
    look: { outfit: 'polemic', skin: 0xf0bd96, hair: 0xd2cfca, shirt: 0x857638, pants: 0x4d3c32, shoes: 0x3a2a22, chair: 0xd9a441, brows: 0.4 },
  },
};

// Ordine da sinistra a destra in studio.
export const SEATS = ['enrico', 'antolele', 'numeri', 'pietro'];

const BY_ALIAS = Object.fromEntries(
  Object.entries(CAST).flatMap(([id, c]) => c.aliases.map((a) => [a, id])),
);

/** Nome com'è scritto nella puntata → id del personaggio, o null se sconosciuto. */
export function castFor(rawName) {
  return BY_ALIAS[rawName.trim().toUpperCase()] ?? null;
}
