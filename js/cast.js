// Anagrafica dei personaggi: alias usati nelle puntate, colore della targhetta, aspetto.
// portrait (facoltativo) = ritratto in primo piano mentre parla.
// outfit sceglie il costume in characters.js; standing = in piedi invece che seduto; mic = microfono in mano; brows = inclinazione sopracciglia (+ arrabbiato, - allegro).
export const CAST = {
  enrico: {
    name: 'ENRICO', color: '#3a6fd8', aliases: ['PRESENTATORE', 'CONDUTTORE', 'ENRICO'],
    portrait: 'asset/enrico.webp',
    look: { outfit: 'host', standing: true, mic: true, skin: 0xf6cfa8, hair: 0x4a3020, shirt: 0x243d75, pants: 0x1e2a4a, shoes: 0x2a2228, brows: -0.3 },
  },
  antolele: {
    name: 'ANTO&LELE', color: '#1f8a4c', aliases: ['ANTO&LELE', 'LELE', 'EX CALCIATORE'], // LELE: puntate vecchie
    portrait: 'asset/antolele.webp',
    // cane a due teste: heads sovrascrive l'aspetto testa per testa, da sinistra a destra
    look: {
      outfit: 'dog', skin: 0xc98d52, shirt: 0x27324a, pants: 0xc98d52, shoes: 0xc98d52, brows: -0.25,
      heads: [{ skin: 0xe8b48a, hair: 0x3a2a26 }, { skin: 0xecb98f, hair: 0x4a3228 }],
    },
  },
  numeri: {
    name: 'DOTTOR NOOMERI', color: '#566472', aliases: ['DOTTOR NOOMERI', 'DOTTOR NUMERI', 'DOTTORE', 'STATISTICO'], // DOTTOR NUMERI: puntate vecchie
    portrait: 'asset/noomeri.webp',
    look: { outfit: 'villain', skin: 0xf3c7a2, hair: 0x2b2826, shirt: 0x6a6b3c, pants: 0x45463a, shoes: 0x9aa0a6, brows: 0.35 },
  },
  pietro: {
    name: 'PIETRO', color: '#7d6d24', aliases: ['PIETRO', 'POLEMICO', 'GENNARO'], // GENNARO: puntate vecchie
    portrait: 'asset/pietro.webp',
    look: { outfit: 'polemic', skin: 0xf0bd96, hair: 0xd2cfca, shirt: 0x857638, pants: 0x4d3c32, shoes: 0x3a2a22, brows: 0.4 },
  },
  massimo: {
    name: 'MASSIMO', color: '#4a4d57', aliases: ['MASSIMO', 'INTERVISTATO'],
    portrait: 'asset/massimo.webp',
    look: { outfit: 'suit', standing: true, skin: 0xd99a6c, hair: 0x7a5230, shirt: 0x3c3d42, pants: 0x3c3d42, shoes: 0x222226, brows: 0.35 },
  },
};

// Il presentatore sta in piedi, gli ospiti in poltrona (da sinistra a destra).
export const HOST = 'enrico';
export const SEATS = ['antolele', 'numeri', 'pietro'];

// Intervista a bordo campo: chi risponde a sinistra, chi tiene il microfono a destra.
export const PITCHSIDE = { guest: 'massimo', reporter: 'pietro' };

const BY_ALIAS = Object.fromEntries(
  Object.entries(CAST).flatMap(([id, c]) => c.aliases.map((a) => [a, id])),
);

/** Nome com'è scritto nella puntata → id del personaggio, o null se sconosciuto. */
export function castFor(rawName) {
  return BY_ALIAS[rawName.trim().toUpperCase()] ?? null;
}
