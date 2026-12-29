// Anagrafica dei personaggi: alias usati nelle puntate, colore della targhetta, aspetto.
// title = come lo presenta la sigla. portrait (facoltativo) = ritratto in primo piano mentre parla.
// outfit sceglie il costume in characters.js; standing = in piedi invece che seduto; mic = microfono in mano; brows = inclinazione sopracciglia (+ arrabbiato, - allegro);
// mono = in bianco e nero, come un vecchio film; mood = bocca (+ sorriso, - broncio); belly = pancia; gloves = colore dei guanti; fabric: 'tweed' = giacca a quadretti; iris = colore degli occhi;
// pair = due persone affiancate con una voce sola: ognuna sovrascrive l'aspetto comune;
// grin = sorride a denti scoperti anche quando tace; stubble (0–1), goatee, spots, wrinkles, browColor = dettagli dipinti sul viso, vedi faces.js.
export const CAST = {
  enrico: {
    name: 'ENRICO', title: 'Il conduttore', color: '#3a6fd8', aliases: ['PRESENTATORE', 'CONDUTTORE', 'ENRICO'],
    portrait: 'asset/enrico.webp',
    look: { outfit: 'host', standing: true, mic: true, skin: 0xf6cfa8, hair: 0x5f3d27, shirt: 0x3a5596, pants: 0x2c3a62, shoes: 0x2a2228, brows: -0.3, mood: 1 },
  },
  antolele: {
    name: 'ANTO&LELE', title: 'Due teste, un solo gettone', color: '#1f8a4c', aliases: ['ANTO&LELE', 'LELE', 'EX CALCIATORE'], // LELE: puntate vecchie
    portrait: 'asset/antolele.webp',
    // cane a due teste: heads sovrascrive l'aspetto testa per testa, da sinistra a destra
    look: {
      outfit: 'dog', skin: 0xb9824a, paleFur: 0xeccb98, shirt: 0x34466e, pants: 0xb9824a, shoes: 0xb9824a, brows: -0.25, mood: 1,
      heads: [{ skin: 0xf0be95, hair: 0x4d342b, grin: true }, { skin: 0xf4c49c, hair: 0x54392b, stubble: 0.6, grin: true }],
    },
  },
  numeri: {
    name: 'DOTTOR NOOMERI', title: 'Il tiranno di Statveria', color: '#566472', aliases: ['DOTTOR NOOMERI', 'DOTTOR NUMERI', 'DOTTORE', 'STATISTICO'], // DOTTOR NUMERI: puntate vecchie
    portrait: 'asset/noomeri.webp',
    look: { outfit: 'villain', skin: 0xf8d3b0, hair: 0x39343a, spots: true, shirt: 0x6a6b3c, pants: 0x45463a, shoes: 0x9aa0a6, gloves: 0x6b4a34, brows: 0.6, mood: 1.2, belly: -0.03 },
  },
  pietro: {
    name: 'PIETRO', title: 'La polemica toscana', color: '#7d6d24', aliases: ['PIETRO', 'POLEMICO', 'GENNARO'], // GENNARO: puntate vecchie
    portrait: 'asset/pietro.webp',
    look: { outfit: 'polemic', skin: 0xf5c5a0, hair: 0xe2dfda, browColor: 0xa9a49d, iris: 0x5f7486, wrinkles: true, shirt: 0x857638, pants: 0x4d3c32, shoes: 0x3a2a22, fabric: 'tweed', brows: 0.6, mood: -0.8, belly: 0.05 },
  },
  stanis: {
    name: 'STANIS', title: 'La star di una serie tutta sua', color: '#6d6875', aliases: ['STANIS', 'ATTORE'],
    portrait: 'asset/stanis.webp',
    look: { outfit: 'star', mono: true, skin: 0xe4e1de, hair: 0x2b292c, stubble: 0.12, grin: true, shirt: 0x918e8b, pants: 0x4a4848, shoes: 0x2f2c2c, brows: -0.15, mood: 1.1 },
  },
  ciccio: {
    name: 'CICCIO&JOKER', color: '#8a2140', aliases: ['CICCIO&JOKER', 'JOKER&CICCIO', 'CICCIO', 'JOKER'],
    portrait: 'asset/ciccio.webp',
    look: {
      outfit: 'streamer', standing: true, skin: 0xf2c09a, hair: 0x2c2320, goatee: 0x2c2320, stubble: 0.15, grin: true, pants: 0x3a3937, shoes: 0x2b2929, brows: -0.2, mood: 1.2,
      pair: [{ shirt: 0x77777b, print: 'mask', belly: 0.05 }, { shirt: 0x2b2230, print: 'clown', cap: 0x8a2140, tattoo: true, belly: 0.03 }],
    },
  },
  fanta: {
    name: 'QUELLA DEL FANTA', color: '#a5333f', aliases: ['QUELLA DEL FANTA', 'PRONOSTICI'],
    portrait: 'asset/fanta.webp',
    look: { outfit: 'oracle', standing: true, skin: 0xf9d9c2, hair: 0x94704f, iris: 0x7a5238, shirt: 0x2d2c30, pants: 0x2d2c30, shoes: 0x3a2b29, brows: -0.2, mood: 1.1 },
  },
  massimo: {
    name: 'MASSIMO', color: '#4a4d57', aliases: ['MASSIMO', 'INTERVISTATO'],
    portrait: 'asset/massimo.webp',
    look: { outfit: 'suit', standing: true, skin: 0xe3a677, hair: 0x8a5c36, stubble: 0.3, goatee: 0x8a5c36, shirt: 0x34353f, pants: 0x34353f, shoes: 0x222226, brows: 0.35, mood: -0.3 },
  },
};

// Il presentatore sta in piedi, gli ospiti in poltrona (da sinistra a destra).
export const HOST = 'enrico';
export const SEATS = ['antolele', 'numeri', 'stanis'];

// Sta in piedi vicino all'albero, a riposo e durante le puntate: fa i pronostici della prossima giornata.
export const ORACLE = 'fanta';

// Intervista a bordo campo: chi risponde a sinistra, chi tiene il microfono a destra: reporter (che lì ha anche l'orto) o duo, una puntata per uno.
export const PITCHSIDE = { guest: 'massimo', reporter: 'pietro', duo: 'ciccio' };

/** Chi fa l'intervista, dai personaggi che ci parlano. */
export const reporterFor = (speakers) => (speakers.includes(PITCHSIDE.duo) ? PITCHSIDE.duo : PITCHSIDE.reporter);

/** Chi sta in poltrona in una puntata: in quelle vecchie l'inviato parlava dallo studio, al posto dell'ultimo ospite. */
export const seatsFor = (studioSpeakers) => (studioSpeakers.includes(PITCHSIDE.reporter) ? [...SEATS.slice(0, -1), PITCHSIDE.reporter] : SEATS);

const BY_ALIAS = Object.fromEntries(
  Object.entries(CAST).flatMap(([id, c]) => c.aliases.map((a) => [a, id])),
);

/** Nome com'è scritto nella puntata → id del personaggio, o null se sconosciuto. */
export function castFor(rawName) {
  return BY_ALIAS[rawName.trim().toUpperCase()] ?? null;
}
