// I motivetti delle stanze, uno per voce di "studio". Originali. play riceve gli strumenti di js/music; i tempi sono in movimenti.

/** [battuta da 1, movimento, nota midi, durata] → una chiamata per nota. */
const melody = (notes, sing) => notes.forEach(([bar, beat, midi, len]) => sing((bar - 1) * 4 + beat, midi, len));

// --- il bar: jazz lento da fine serata. Contrabbasso, spazzole, piano elettrico, vibrafono ---
const SWING = 2 / 3;
const CHORDS = { // basso, terza sopra il basso, accordo
  F: [41, 4, [57, 60, 64]], D7: [38, 4, [54, 60, 64]], Gm: [43, 3, [58, 62, 65]], C7: [36, 4, [58, 62, 64]],
  Am: [45, 3, [55, 60, 64]], Bb: [46, 4, [57, 62, 65]], Eb7: [39, 4, [55, 61, 65]],
};
const CHANGES = 'F D7 Gm C7 Am D7 Gm C7 Bb Eb7 Am D7 Gm C7 F C7'.split(' ');
const VIBES = [
  [1, SWING, 69, 0.6], [1, 1, 72, 1], [1, 2, 76, 1.6], [2, 0, 74, 0.7], [2, SWING, 72, 0.5], [2, 1, 69, 1], [2, 2, 66, 1.8],
  [3, SWING, 67, 0.5], [3, 1, 70, 1], [3, 2, 74, 0.8], [3, 2 + SWING, 72, 0.5], [3, 3, 70, 1], [4, 0, 69, 1.4], [4, 1 + SWING, 67, 0.5], [4, 2, 64, 1.8],
  [5, SWING, 64, 0.5], [5, 1, 67, 1], [5, 2, 72, 1.8], [6, 0, 75, 0.7], [6, SWING, 72, 0.5], [6, 1, 69, 0.8], [6, 1 + SWING, 66, 0.5], [6, 2, 69, 1.6],
  [7, 0, 70, 1.4], [7, 1 + SWING, 69, 0.5], [7, 2, 67, 0.8], [7, 2 + SWING, 65, 0.5], [7, 3, 62, 1], [8, 0, 64, 2.6],
  [9, 0, 74, 1.6], [9, 1 + SWING, 72, 0.5], [9, 2, 70, 1], [9, 3, 69, 1], [10, 0, 67, 1.4], [10, 1 + SWING, 70, 0.5], [10, 2, 73, 1.8],
  [11, 0, 72, 1.4], [11, 1 + SWING, 69, 0.5], [11, 2, 67, 1], [11, 3, 64, 1], [12, 0, 66, 1], [12, 1, 69, 1], [12, 2, 72, 0.8], [12, 2 + SWING, 75, 1.2],
  [13, 0, 74, 1.8], [13, 2, 70, 0.8], [13, 2 + SWING, 67, 1], [14, 0, 69, 0.7], [14, SWING, 67, 0.5], [14, 1, 64, 1], [14, 2, 62, 0.8], [14, 2 + SWING, 60, 1],
  [15, 0, 65, 3], [16, 2 + SWING, 60, 0.5], [16, 3, 64, 0.8], [16, 3 + SWING, 67, 0.5],
];
const bar = {
  bpm: 92,
  beats: CHANGES.length * 4,
  play({ note, hiss }) {
    CHANGES.forEach((name, i) => {
      const at = i * 4;
      const [root, third, voicing] = CHORDS[name];
      const next = CHORDS[CHANGES[(i + 1) % CHANGES.length]][0];
      [root, root + third, root + 7, next + (i % 2 ? 1 : -1)].forEach((midi, b) => { // il basso cammina verso l'accordo dopo
        note('triangle', midi, at + b, 0.95, 0.34, { cutoff: 900 });
        note('sine', midi + 12, at + b, 0.4, 0.06);
      });
      for (const b of i % 2 ? [SWING, 2 + SWING] : [0, 1 + SWING]) {
        for (const midi of voicing) {
          note('sine', midi, at + b, 1.3, 0.055, { pan: -0.35 });
          note('triangle', midi + 12, at + b, 0.5, 0.012, { pan: -0.35 });
        }
      }
      for (const b of [0, 1, 1 + SWING, 2, 3, 3 + SWING]) hiss(at + b, 0.3, b % 1 ? 0.012 : 0.022, 7000, { pan: 0.3 });
      for (const b of [1, 3]) hiss(at + b, 0.55, 0.035, 2600, { type: 'bandpass', attack: 0.05, pan: 0.15 });
    });
    melody(VIBES, (at, midi, len) => {
      note('sine', midi, at, len + 0.8, 0.12, { pan: 0.2, echo: 0.15 });
      note('sine', midi + 24, at, 0.35, 0.018, { pan: 0.2 });
    });
  },
};

// --- le fogne: passi furtivi in re minore, tubi che ronzano e gocce con l'eco ---
const RIFF = [[0, 0], [1.5, 0], [2, 3], [3, -1]]; // il basso in punta di piedi, in semitoni dalla nota di partenza
const ROOTS = [38, 38, 43, 38, 34, 33, 38, 38, 43, 34, 33, 38];
const PADS = [[50, 53, 57], [50, 53, 57], [50, 55, 58], [50, 53, 57], [50, 53, 58], [49, 52, 57], [50, 53, 57], [50, 53, 57], [50, 55, 58], [50, 53, 58], [49, 52, 57], [50, 53, 57]];
const SNEAK = [
  [3, 0.5, 74, 0.4], [3, 1, 70, 0.4], [3, 2, 67, 0.8], [4, 0.5, 69, 0.4], [4, 1, 65, 0.4], [4, 2, 62, 1],
  [5, 0.5, 65, 0.4], [5, 1, 70, 0.4], [5, 1.5, 69, 0.4], [5, 2, 65, 0.8], [6, 0, 64, 0.8], [6, 1.5, 61, 0.4], [6, 2, 57, 1.2],
  [9, 0.5, 67, 0.4], [9, 1, 70, 0.4], [9, 2, 74, 0.8], [9, 3, 75, 0.4], [10, 0, 74, 0.8], [10, 1.5, 70, 0.4], [10, 2, 65, 1],
  [11, 0.5, 64, 0.4], [11, 1, 67, 0.4], [11, 1.5, 70, 0.4], [11, 2, 73, 0.8], [12, 0, 74, 1.6],
];
const DROPS = [[1.3, 88, -0.7], [6.6, 93, 0.6], [11.75, 86, 0.2], [17.2, 91, -0.5], [22.4, 95, 0.8], [25.1, 88, -0.2], [27.65, 90, 0.5], [33.3, 86, -0.8], [38.8, 93, 0.3], [44.7, 89, 0.7], [46.2, 94, -0.4]];
const fogne = {
  bpm: 76,
  beats: ROOTS.length * 4,
  play({ note, hiss }) {
    ROOTS.forEach((root, i) => {
      const at = i * 4;
      for (const [b, up] of RIFF) {
        note('triangle', root + up, at + b, 0.7, 0.3, { cutoff: 700 });
        note('sawtooth', root + up, at + b, 0.45, 0.07, { cutoff: 500 });
      }
      for (const midi of PADS[i]) note('sawtooth', midi, at, 4.6, 0.022, { cutoff: 520, attack: 1.2, pan: midi % 2 ? 0.5 : -0.5 });
      for (const b of [1, 3]) note('square', b === 1 ? 79 : 76, at + b, 0.08, 0.02, { cutoff: 2200, pan: 0.4, echo: 0.6 }); // colpetti sui tubi
      if (i % 4 === 3) hiss(at, 4, 0.03, 300, { type: 'bandpass', to: 900, attack: 1.8, pan: -0.3 }); // uno sbuffo di vapore
    });
    melody(SNEAK, (at, midi, len) => {
      note('triangle', midi, at, len + 0.3, 0.11, { cutoff: 1800, echo: 0.45, pan: -0.15 });
      note('sine', midi + 12, at, 0.2, 0.04, { echo: 0.3, pan: -0.15 });
    });
    for (const [at, midi, pan] of DROPS) note('sine', midi, at, 0.12, 0.07, { slide: midi + 9, echo: 0.8, pan });
  },
};

// --- per scrivere gli altri: accordi per nome e melodie in lettere ---
const PITCH = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const SHIFT = { '#': 1, b: -1 };
const QUALITY = { '': [0, 4, 7], m: [0, 3, 7], 7: [0, 4, 10], m7: [0, 3, 7, 10], maj7: [0, 4, 7, 11], dim: [0, 3, 6, 9] };
const above = (pitch, low) => low + ((((pitch - low) % 12) + 12) % 12); // la nota con quel nome, nell'ottava che parte da low
const split = (chord) => {
  const [, letter, shift, quality] = chord.match(/^([A-G])([#b]?)(.*)$/);
  return [PITCH[letter] + (SHIFT[shift] ?? 0), QUALITY[quality]];
};
const root = (chord, low) => above(split(chord)[0], low);
const voicing = (chord, low) => split(chord)[1].map((up) => above(split(chord)[0] + up, low)).sort((a, b) => a - b);

/** "C5:1 E5:.5 -:2.5 | ..." → sing(movimento, nota midi, durata). Il trattino è una pausa; ogni battuta deve tornare. */
function phrase(text, sing, { meter = 4, from = 0 } = {}) {
  text.split('|').forEach((bar, i) => {
    let at = 0;
    for (const token of bar.trim().split(/\s+/)) {
      const [name, len] = token.split(':');
      const [, letter, shift, octave] = name.match(/^([A-G])([#b]?)(\d)$/) ?? [];
      if (letter) sing(from + i * meter + at, 12 * (Number(octave) + 1) + PITCH[letter] + (SHIFT[shift] ?? 0), Number(len));
      at += Number(len);
    }
    if (at !== meter) throw new Error(`Battuta di ${at} movimenti: ${bar}`);
  });
}
const rnd = (i) => (((Math.sin(i * 127.1 + 3.7) * 43758.5453) % 1) + 1) % 1;
const swing = (at) => (at % 1 === 0.5 ? at + SWING - 0.5 : at);

// --- la mappa: valzer da passeggiata sotto i portici, con la fisarmonica ---
const STROLL = 'E5:1.5 F5:.5 G5:1 | G5:2 E5:1 | C5:1.5 D5:.5 E5:1 | E5:2 -:1';
const mappa = {
  bpm: 126,
  beats: 32 * 3,
  gain: 1.5,
  play({ note }) {
    const chords = 'C C Am Am Dm G C G C C Am Am Dm G C C F F C C D7 D7 G G7 C C Am Am Dm G C G'.split(' ');
    chords.forEach((name, i) => {
      note('triangle', i % 2 ? root(name, 36) + 7 : root(name, 36), i * 3, 1.2, 0.26, { cutoff: 800 });
      for (const b of [1, 2]) for (const midi of voicing(name, 55)) note('sawtooth', midi, i * 3 + b, 0.5, 0.022, { cutoff: 1600, hold: 0.4, attack: 0.02, pan: -0.25 });
    });
    phrase(`${STROLL} | F5:1 E5:1 D5:1 | B4:1.5 C5:.5 D5:1 | E5:2 C5:1 | D5:2 -:1
      | ${STROLL} | F5:1 A5:1 F5:1 | D5:1 G5:1 B4:1 | C5:3 | -:3
      | A5:1.5 G5:.5 F5:1 | F5:2 C5:1 | G5:1.5 F5:.5 E5:1 | E5:2 C5:1 | F#5:1 E5:1 D5:1 | A5:2 F#5:1 | G5:3 | F5:1 E5:1 D5:1
      | ${STROLL} | F5:1 A5:1 F5:1 | D5:1 G5:1 B4:1 | C5:3 | -:3`, (at, midi, len) => {
      for (const off of [-0.07, 0.07]) note('sawtooth', midi + off, at, len * 1.05, 0.035, { cutoff: 2600, hold: 0.75, attack: 0.035, pan: 0.2 }); // due ance appena stonate
      note('square', midi - 12, at, len, 0.012, { cutoff: 1400, hold: 0.7, attack: 0.035, pan: 0.2 });
    }, { meter: 3 });
  },
};

// --- il borgo: serenata in piazza, mandolino col tremolo e chitarra ---
const borgo = {
  bpm: 100,
  beats: 16 * 4,
  gain: 1.25,
  play({ note }) {
    'G G D7 D7 D7 D7 G G C C G Em Am D7 G D7'.split(' ').forEach((name, i) => {
      note('triangle', root(name, 40), i * 4, 1.6, 0.26, { cutoff: 900 });
      note('triangle', root(name, 40) + (i % 2 ? 7 : -5), i * 4 + 2, 1.6, 0.22, { cutoff: 900 });
      for (const b of [1, 3]) voicing(name, 55).forEach((midi, n) => note('triangle', midi, i * 4 + b + n * 0.03, 0.7, 0.06, { cutoff: 2200, pan: -0.3 }));
    });
    phrase(`B4:1 D5:1 G5:1.5 F#5:.5 | E5:1 D5:2 -:1 | C5:1 D5:1 F#5:1.5 E5:.5 | D5:1 C5:2 -:1
      | A4:1 C5:1 F#5:1.5 E5:.5 | D5:1 C5:1 A4:1 C5:1 | B4:1 D5:1 G5:1 B5:1 | G5:3 -:1
      | E5:1 G5:1 C6:1.5 B5:.5 | A5:1 G5:1 E5:1 G5:1 | D5:1 G5:1 B5:1.5 A5:.5 | G5:1 F#5:1 E5:2
      | C5:1 E5:1 A5:1 G5:1 | F#5:1 E5:1 D5:1 C5:1 | B4:1 A4:1 G4:1.5 B4:.5 | A4:3 -:1`, (at, midi, len) => {
      const strokes = len < 1.5 ? 1 : len * 6; // le note lunghe si ribattono
      for (let s = 0; s < strokes; s++) {
        const peak = (strokes === 1 ? 0.1 : 0.055) * (s ? 0.8 : 1.3);
        note('sawtooth', midi, at + s / 6, 0.6, peak * 0.6, { cutoff: 3400, pan: 0.25, echo: 0.08 });
        note('triangle', midi + 0.06, at + s / 6, 0.7, peak, { cutoff: 5000, pan: 0.25 });
      }
    });
  },
};

// --- la baia: chitarra lenta e risacca ---
const baia = {
  bpm: 84,
  beats: 16 * 4,
  play({ note, hiss }) {
    'Dmaj7 Dmaj7 Gmaj7 Gmaj7 Bm7 A Gmaj7 A Dmaj7 F#m7 Gmaj7 Em7 Bm7 Gmaj7 A Dmaj7'.split(' ').forEach((name, i) => {
      const strings = voicing(name, 54);
      note('triangle', root(name, 38), i * 4, 3.6, 0.24, { cutoff: 900 });
      [0, 1, 2, 1, 3, 2, 1].forEach((s, n) => note('triangle', strings[s % strings.length], i * 4 + 0.5 + n / 2, 1.8, 0.085, { cutoff: 1900, pan: -0.25, echo: 0.1 }));
    });
    for (let b = 0; b < 64; b += 8) { // un'onda che arriva e una che si ritira
      hiss(b, 7, 0.05, 420, { type: 'bandpass', to: 1500, attack: 2.4, pan: b % 16 ? 0.5 : -0.5 });
      hiss(b + 3.5, 4.5, 0.016, 3500, { attack: 1.2, pan: b % 16 ? 0.2 : -0.2 });
    }
    phrase(`-:1 F#5:1 A5:1.5 F#5:.5 | E5:3 D5:1 | -:1 D5:1 F#5:1.5 D5:.5 | B4:4 | -:1 D5:1 F#5:1 B5:1 | A5:2 E5:2 | -:1 G5:1 F#5:1 D5:1 | E5:4
      | F#5:2 A5:2 | C#6:1.5 B5:.5 A5:2 | B5:2 G5:1 F#5:1 | E5:3 -:1 | D5:1 F#5:1 B5:1.5 A5:.5 | G5:1 F#5:1 D5:2 | E5:1.5 F#5:.5 E5:1 C#5:1 | D5:4`, (at, midi, len) => {
      note('triangle', midi, at, len + 1.2, 0.13, { cutoff: 2600, pan: 0.2, echo: 0.3 });
      note('sine', midi + 12, at, 0.5, 0.02, { pan: 0.2 });
    });
  },
};

// --- il castello: danza di corte in re dorico, liuto, bordone, tamburello; il flauto entra a metà ---
const castello = {
  bpm: 98,
  beats: 16 * 4,
  play({ note, hiss }) {
    'Dm C Dm Am F C Dm Dm F C G Dm F C A Dm'.split(' ').forEach((name, i) => {
      for (const up of [0, 7]) note('triangle', root(name, 38) + up, i * 4, 3.8, 0.13, { cutoff: 900 });
      [0, 1, 2, 1].forEach((s, n) => note('triangle', voicing(name, 53)[s], i * 4 + n + 0.5, 1.1, 0.07, { cutoff: 2400, pan: -0.3 }));
      for (const [b, peak] of [[0, 0.2], [1.5, 0.1], [2, 0.16], [3, 0.12]]) note('sine', 48, i * 4 + b, 0.3, peak, { slide: 38 });
      for (const b of [1, 3, 3.5]) hiss(i * 4 + b, 0.12, 0.022, 6000, { pan: 0.35 });
    });
    phrase(`D5:1.5 E5:.5 F5:1 D5:1 | E5:1.5 D5:.5 C5:2 | D5:1 F5:1 A5:1.5 G5:.5 | E5:3 -:1 | F5:1.5 G5:.5 A5:1 F5:1 | G5:1 E5:1 C5:2 | D5:1 E5:.5 F5:.5 E5:1 C5:1 | D5:4
      | A5:1.5 A5:.5 C6:1 A5:1 | G5:1.5 F5:.5 E5:2 | G5:1 B5:1 D6:1 B5:1 | A5:3 -:1 | A5:1 G5:1 F5:1 A5:1 | G5:1 F5:1 E5:1 C5:1 | E5:1.5 D5:.5 C#5:1 E5:1 | D5:4`, (at, midi, len) => {
      note('sawtooth', midi, at, Math.min(len, 1.5) + 0.5, 0.055, { cutoff: 2800, pan: 0.15, echo: 0.12 });
      note('triangle', midi, at, Math.min(len, 1.5) + 0.7, 0.09, { pan: 0.15 });
      if (at >= 32) note('sine', midi, at, len, 0.055, { attack: 0.05, hold: 0.7, pan: -0.1, echo: 0.2 });
    });
  },
};

// --- la tana: chiptune da sala giochi, a passo di topo ---
const SCURRY = `C5:.5 E5:.5 G5:.5 E5:.5 C6:1 G5:1 | A5:.5 G5:.5 E5:.5 C5:.5 E5:2 | F5:.5 A5:.5 C6:.5 A5:.5 F5:1 D5:1 | G5:.5 F5:.5 D5:.5 B4:.5 D5:2
  | C5:.5 E5:.5 G5:.5 E5:.5 C6:1 D6:1 | E6:.5 D6:.5 C6:.5 A5:.5 E5:2 | F5:.5 G5:.5 A5:.5 C6:.5 A5:1 F5:1 | D5:.5 G5:.5 B5:.5 D6:.5 G5:2`;
const tana = {
  bpm: 128,
  beats: 24 * 4,
  gain: 1.35,
  play({ note, hiss }) {
    const chords = 'C Am F G C Am F G C Am F G C Am F G F G Em Am F G C G'.split(' ');
    chords.forEach((name, i) => {
      const at = i * 4;
      for (let b = 0; b < 4; b++) {
        note('triangle', root(name, 36), at + b, 0.45, 0.24, { cutoff: 1500 });
        note('triangle', root(name, 36) + 12, at + b + 0.5, 0.35, 0.16, { cutoff: 1500 });
        hiss(at + b + 0.5, 0.1, 0.022, 7000, { pan: 0.3 });
        if (b % 2) hiss(at + b, 0.2, 0.035, 1800);
      }
      const solo = i >= 8 && i < 16; // in mezzo la melodia riposa e corrono gli arpeggi
      const arp = voicing(name, 60);
      for (let n = 0; n < 16; n++) note('square', arp[n % 3] + (solo && n % 6 > 2 ? 12 : 0), at + n / 4, 0.22, solo ? 0.03 : 0.012, { cutoff: 3000, pan: -0.35 });
    });
    const lead = (at, midi, len) => note('square', midi, at, len * 0.9, 0.045, { cutoff: 3600, hold: 0.5, pan: 0.15, echo: 0.12 });
    phrase(SCURRY, lead);
    phrase(`A5:1 C6:.5 A5:.5 F5:2 | B5:1 D6:.5 B5:.5 G5:2 | G5:1 B5:.5 G5:.5 E5:1 B4:1 | C5:.5 E5:.5 A5:.5 E5:.5 C5:2
      | A5:.5 F5:.5 C5:.5 F5:.5 A5:1 C6:1 | B5:.5 G5:.5 D5:.5 G5:.5 B5:1 D6:1 | C6:1 G5:1 E5:1 G5:1 | B4:.5 D5:.5 F5:.5 D5:.5 G5:2`, lead, { from: 64 });
  },
};

// --- la Gazzetta: swing di redazione, clarinetto e macchine da scrivere ---
const HEADLINE = 'A4:.5 C5:.5 F5:1 A5:.5 F5:.5 C5:1 | F#5:1.5 A5:.5 D5:2 | Bb4:.5 D5:.5 G5:1 F5:.5 D5:.5 Bb4:1 | E5:1.5 G5:.5 C5:2 | A5:.5 A5:.5 F5:1 C5:.5 D5:.5 F5:1 | F#5:.5 A5:.5 C6:1 A5:1 F#5:1';
const KEYS = [[0, 0.25, 0.5, 1, 1.25, 2, 2.5, 2.75, 3.25], [0.5, 0.75, 1, 1.5, 2.25, 2.5, 3], [0, 0.5, 0.75, 1.25, 1.75, 2, 3, 3.25, 3.5], [0.25, 0.5, 1, 1.25]]; // quando battono i tasti
const gazzetta = {
  bpm: 126,
  beats: 24 * 4,
  play({ note, hiss }) {
    'F D7 Gm7 C7 F D7 Gm7 C7 F D7 Gm7 C7 F D7 C7 F Bb Bdim F D7 G7 G7 C7 C7'.split(' ').forEach((name, i) => {
      const at = i * 4;
      [0, 7, 12, 7].forEach((up, b) => note('triangle', root(name, 34) + (name === 'Bdim' && up === 7 ? 6 : up), at + b, 0.8, 0.27, { cutoff: 850 }));
      for (const b of [1, 3]) for (const midi of voicing(name, 55)) note('triangle', midi, at + b, 0.3, 0.05, { cutoff: 2000, pan: -0.3 });
      for (const b of KEYS[i % 4]) hiss(at + b, 0.08, 0.05, 2600 + ((b * 4) % 3) * 500, { type: 'bandpass', pan: 0.5 });
      if (i % 4 !== 3) return;
      note('sine', 100, at + 2, 1.5, 0.028, { pan: 0.5 }); // campanello e carrello che torna indietro
      hiss(at + 2.5, 0.9, 0.028, 1400, { type: 'bandpass', to: 3200, attack: 0.2, pan: 0.5 });
    });
    phrase(`${HEADLINE} | G5:1 F5:.5 D5:.5 Bb4:1 D5:1 | E5:.5 D5:.5 C5:1 -:2 | ${HEADLINE} | G5:.5 Bb5:.5 A5:.5 G5:.5 E5:1 C5:1 | F5:1 -:1 C5:.5 F5:1.5
      | D5:1 F5:1 Bb5:1.5 A5:.5 | Ab5:1 F5:1 D5:2 | C5:1 F5:1 A5:1.5 G5:.5 | F#5:1 A5:1 D5:2 | B4:.5 D5:.5 F5:1 G5:1 F5:1 | D5:1 F5:.5 D5:.5 B4:2 | C5:.5 E5:.5 G5:1 Bb5:1 G5:1 | E5:1 C5:1 -:2`, (at, midi, len) => {
      note('square', midi, swing(at), len * 0.85, 0.05, { cutoff: 1500, attack: 0.02, hold: 0.6, pan: 0.05, echo: 0.06 });
    });
  },
};

// --- la sede: passi felpati da agente segreto, basso, schiocchi di dita e chitarra col riverbero ---
const sede = {
  bpm: 104,
  beats: 16 * 4,
  play({ note, hiss }) {
    'Em Em Am Em C B7 Em Em Em Em Am Em C B7 Em B7'.split(' ').forEach((name, i) => {
      const at = i * 4;
      for (const [b, up] of [[0, 0], [1, 0], [1.5, 12], [2.5, 10], [3, 7]]) {
        note('triangle', root(name, 35) + (name === 'C' && up === 10 ? 9 : up), swing(at + b), 0.8, 0.27, { cutoff: 800 });
      }
      for (const b of [1, 3]) hiss(at + b, 0.12, 0.09, 2100, { type: 'bandpass', pan: 0.3, echo: 0.15 });
      for (const b of [0, 1, 1.5, 2, 3, 3.5]) hiss(swing(at + b), 0.15, 0.01, 8000, { pan: -0.3 });
      for (const midi of voicing(name, 52)) note('sine', midi, at, 3.8, 0.028, { attack: 0.5, hold: 0.4, pan: -0.3 });
    });
    phrase(`-:1 E4:.5 G4:.5 B4:2 | A4:.5 Bb4:.5 A4:.5 G4:.5 E4:2 | -:1 A4:.5 C5:.5 E5:2 | D5:.5 B4:.5 G4:1 E4:2 | -:1 C5:1 E5:1 G5:1 | F#5:1.5 D#5:.5 B4:2 | E5:4 | -:4
      | B5:2 G5:1 E5:1 | -:4 | C6:2 A5:1 E5:1 | B5:3 -:1 | A5:1 G5:1 E5:1 C5:1 | D#5:1 F#5:1 A5:1 F#5:1 | G5:1.5 F#5:.5 E5:2 | -:4`, (at, midi, len) => {
      note('sawtooth', midi, swing(at), len + 0.6, 0.06, { cutoff: 2000, pan: 0.1, echo: 0.35 });
      note('triangle', midi, swing(at), len + 0.8, 0.07, { pan: 0.1 });
    });
  },
};

// --- il cantiere: martelli, assi e ferro, e qualcuno che fischietta ---
const cantiere = {
  bpm: 104,
  beats: 16 * 4,
  play({ note, hiss }) {
    const iron = (at, midi, peak, pan) => [0, 7.3, 15.8].forEach((up, n) => note('sine', midi + up, at, 0.9 - n * 0.2, peak / (n + 1), { pan, echo: 0.25 })); // il ferro suona stonato
    'A A G A A A G A D D A A G D E A'.split(' ').forEach((name, i) => {
      const at = i * 4;
      for (const [b, up] of [[0, 0], [1.5, 0], [2, 7], [3, 0]]) note('triangle', root(name, 36) + up, at + b, 0.7, 0.26, { cutoff: 900 });
      for (const b of [0.5, 1.5, 2.5, 3.5]) for (const midi of voicing(name, 55)) note('triangle', midi, at + b, 0.3, 0.045, { cutoff: 2200, pan: -0.3 });
      for (const b of [0, 2]) note('sine', 50, at + b, 0.3, 0.26, { slide: 34 }); // mazza
      for (const b of i % 2 ? [1, 3, 3.5] : [1, 3]) iron(at + b, 84, 0.035, 0.45); // martello
      if (i % 4 === 3) iron(at + 2.5, 79, 0.03, -0.5);
      for (const b of [0.75, 1.75, 2.75]) hiss(at + b, 0.08, 0.05, 1100, { type: 'bandpass', pan: -0.45 }); // assi
      if (i % 4 === 1) for (const b of [0, 1, 2, 3]) hiss(at + b, 0.8, 0.018, b % 2 ? 1700 : 2500, { type: 'bandpass', to: b % 2 ? 2500 : 1700, attack: 0.15, pan: 0.5 }); // sega
    });
    phrase(`A4:1 C#5:.5 D5:.5 E5:1 C#5:1 | E5:1.5 D5:.5 C#5:1 A4:1 | B4:1 D5:1 G5:1 D5:1 | E5:3 -:1 | A4:1 C#5:.5 D5:.5 E5:1 A5:1 | G5:1.5 E5:.5 C#5:1 E5:1 | D5:1 B4:1 G4:1 B4:1 | A4:3 -:1
      | F#5:1.5 F#5:.5 A5:1 F#5:1 | D5:1 E5:1 F#5:2 | E5:1.5 E5:.5 A5:1 E5:1 | C#5:1 D5:1 E5:2 | D5:1 G5:1 B5:1 G5:1 | F#5:1 D5:1 A4:1 D5:1 | E5:1 D5:1 B4:1 G#4:1 | A4:4`, (at, midi, len) => {
      note('sine', midi + 12, at, len * 0.95, 0.06, { attack: 0.04, hold: 0.75, pan: 0.1, echo: 0.2 });
    });
  },
};

// --- l'archivio nascosto: chitarra e basso latini, come da un disco consumato ---
const archivio = {
  bpm: 92,
  beats: 16 * 4,
  gain: 0.9,
  play({ note, hiss }) {
    'Am Am Dm E7 Am Am Dm E7 F C Dm Am F Dm E7 E7'.split(' ').forEach((name, i) => {
      const at = i * 4;
      for (const [b, up] of [[0, 0], [1.5, 7], [2.5, 12], [3, 7]]) note('triangle', root(name, 33) + up, at + b, 0.8, 0.27, { cutoff: 700 });
      for (const b of [0.5, 1, 2, 2.5, 3.5]) voicing(name, 52).forEach((midi, n) => note('triangle', midi, at + b + n * 0.025, 0.4, b % 1 ? 0.05 : 0.035, { cutoff: 2400, pan: -0.35 })); // la plettrata
      for (const b of [1, 3]) hiss(at + b, 0.12, 0.05, 1500, { type: 'bandpass', pan: 0.35 });
      for (const b of [0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5]) hiss(at + b, 0.09, b % 1 ? 0.012 : 0.007, 6500, { pan: 0.4 });
      hiss(at + rnd(i) * 3, 0.05, 0.03, 3200, { type: 'bandpass' }); // i graffi del disco
    });
    phrase(`A4:.5 C5:.5 E5:1.5 D5:.5 C5:1 | B4:.5 C5:.5 A4:2 -:1 | D5:.5 F5:.5 A5:1.5 G5:.5 F5:1 | E5:1 G#4:1 B4:2 | A4:.5 C5:.5 E5:1.5 F5:.5 E5:1 | C5:.5 B4:.5 A4:2 -:1 | F5:1 E5:.5 D5:1.5 F5:1 | E5:3 -:1
      | A5:1.5 G5:.5 F5:1 C5:1 | G5:1.5 F5:.5 E5:2 | F5:1 E5:.5 D5:.5 A4:2 | C5:1.5 B4:.5 A4:2 | A4:1 C5:1 F5:2 | D5:1 F5:1 A5:2 | G#5:1.5 F5:.5 E5:1 D5:1 | E5:1 -:3`, (at, midi, len) => {
      note('sawtooth', midi, at, len * 0.95, 0.045, { cutoff: 1900, attack: 0.02, hold: 0.5, pan: 0.15, echo: 0.3 });
      note('triangle', midi, at, len, 0.07, { cutoff: 3000, pan: 0.15 });
    });
  },
};

// --- la casa: ninna nanna di pianoforte in tre quarti, con la stufa che scoppietta ---
const casa = {
  bpm: 84,
  beats: 24 * 3,
  gain: 1.1,
  play({ note, hiss }) {
    'Fmaj7 Fmaj7 Bbmaj7 Bbmaj7 Am7 Dm7 Gm7 C7 Fmaj7 Fmaj7 Bbmaj7 Bbmaj7 Am7 Dm7 Gm7 C7 Dm7 Am7 Bbmaj7 Fmaj7 Gm7 C7 Fmaj7 C7'.split(' ').forEach((name, i) => {
      const at = i * 3;
      note('sine', root(name, 36), at, 3.2, 0.2, { attack: 0.02 });
      note('triangle', root(name, 36), at, 1.6, 0.07, { cutoff: 600 });
      voicing(name, 53).forEach((midi, n) => { // la mano sinistra culla: una nota alla volta
        note('sine', midi, at + 0.5 + n * 0.5, 2.2, 0.05, { pan: -0.25, echo: 0.2 });
        note('triangle', midi, at + 0.5 + n * 0.5, 0.7, 0.014, { cutoff: 1500, pan: -0.25 });
      });
      for (const k of [0, 1, 2]) hiss(at + rnd(i * 3 + k) * 2.8, 0.04, 0.012 + rnd(i + k * 7) * 0.02, 1400 + rnd(i * 5 + k) * 2200, { type: 'bandpass', pan: 0.45 }); // la stufa
      if (i % 4 === 0) hiss(at, 9, 0.008, 420, { type: 'bandpass', to: 700, attack: 3, pan: -0.5 }); // il vento fuori
    });
    phrase(`A5:2 G5:1 | E5:2 C5:1 | D5:1.5 F5:.5 A5:1 | G5:2 -:1 | C5:1 E5:1 G5:1 | F5:2 D5:1 | Bb4:1 D5:1 F5:1 | E5:2 -:1
      | A5:2 G5:1 | E5:2 C5:1 | D5:1.5 F5:.5 A5:1 | C6:2 -:1 | G5:1 E5:1 C5:1 | F5:2 A5:1 | G5:1.5 F5:.5 D5:1 | C5:2 -:1
      | F5:2 E5:1 | C5:2 -:1 | D5:1 F5:1 Bb5:1 | A5:2 -:1 | G5:1.5 F5:.5 D5:1 | E5:1 G5:1 Bb4:1 | A4:3 | -:3`, (at, midi, len) => {
      note('sine', midi, at, len + 1.2, 0.1, { pan: 0.15, echo: 0.3 });
      note('triangle', midi, at, 0.6, 0.03, { cutoff: 2200, pan: 0.15 });
      note('sine', midi + 12, at, 0.5, 0.012, { pan: 0.15, echo: 0.3 });
    }, { meter: 3 });
  },
};

// --- la vetta: valzer di montagna in sol, con cetra, fisarmonica, campanacci e uno jodel che salta ---
const vetta = {
  bpm: 148,
  beats: 32 * 3,
  gain: 0.95,
  play({ note, hiss }) {
    'G G D7 D7 D7 D7 G G G G C C D7 D7 G G C C G G D7 D7 G G7 C C G Em A7 D7 G G'.split(' ').forEach((name, i) => {
      const at = i * 3;
      note('triangle', root(name, 36) + (i % 2 ? 7 : 0), at, 0.9, 0.3, { cutoff: 800 }); // um
      for (const b of [1, 2]) voicing(name, 55).forEach((midi) => { // pa pa
        note('sawtooth', midi, at + b, 0.38, 0.02, { cutoff: 1700, attack: 0.02, hold: 0.5, pan: -0.3 });
        note('triangle', midi, at + b, 0.3, 0.035, { cutoff: 2600, pan: -0.3 });
      });
      for (const b of [1, 2]) hiss(at + b, 0.1, 0.014, 5200, { pan: 0.3 });
      if (i % 4 === 3) for (const k of [0, 1.3, 1.9]) note('square', 79 + Math.floor(rnd(i + k) * 5), at + k, 0.25, 0.012, { cutoff: 3800, pan: 0.6, echo: 0.3 }); // le mucche, laggiù
    });
    phrase(`B4:1 D5:1 G5:1 | B5:2 G5:1 | A5:1 F#5:1 D5:1 | C5:3 | A4:1 D5:1 F#5:1 | A5:2 F#5:1 | G5:1 B5:1 A5:1 | G5:2 -:1
      | B4:1 D5:1 G5:1 | B5:2 D6:1 | C6:1 G5:1 E5:1 | C5:3 | D5:1 F#5:1 A5:1 | C6:2 A5:1 | B5:1 A5:1 F#5:1 | G5:2 -:1
      | E5:.5 C6:1.5 G5:1 | E5:.5 C6:1.5 G5:1 | D5:.5 B5:1.5 G5:1 | D5:.5 B5:1.5 G5:1 | F#5:.5 C6:1.5 A5:1 | F#5:1 A5:1 C6:1 | B5:3 | -:1 G5:1 F5:1
      | E5:.5 C6:1.5 G5:1 | E5:1 G5:1 C6:1 | D6:2 B5:1 | G5:3 | C#5:1 E5:1 A5:1 | F#5:1 A5:1 C6:1 | B5:1 D6:1 F#5:1 | G5:2 -:1`, (at, midi, len) => {
      note('triangle', midi, at, len + 0.4, 0.1, { cutoff: 4200, pan: 0.15, echo: 0.22 });
      note('sine', midi + 12, at, 0.5, 0.025, { pan: 0.15, echo: 0.22 }); // il pizzico della cetra
      if (at >= 48) note('sine', midi, at, len, 0.05, { attack: 0.05, hold: 0.7, echo: 0.35 }); // lo jodel
    }, { meter: 3 });
  },
};

// --- lo stadio: vigilia di coppa. Tamburi e battimani della curva, archi che salgono, tromba in re minore ---
const stadio = {
  bpm: 104,
  beats: 16 * 4,
  gain: 0.8,
  play({ note, hiss }) {
    'Dm Dm Bb C Dm Dm Gm A7 Bb C F Dm Gm Bb A7 A7'.split(' ').forEach((name, i) => {
      const at = i * 4;
      for (const b of [0, 1.5, 2, 3.5]) note('triangle', root(name, 36), at + b, 0.6, 0.26, { cutoff: 700 });
      for (const b of [0, 1, 2, 2.5, 3]) { // ta, ta, ta-ta-ta: il tamburo con le mani dietro
        note('sine', 45, at + b, 0.45, 0.24, { slide: 31 });
        if (i >= 4) hiss(at + b, 0.16, 0.045, 1500, { type: 'bandpass', pan: b % 2 ? 0.35 : -0.35 });
      }
      for (const midi of voicing(name, 55)) {
        note('sawtooth', midi, at, 3.9, 0.018, { cutoff: 1300, attack: 0.5, hold: 0.7, pan: -0.3 });
        if (i >= 8) for (let b = 0; b < 4; b += 0.5) note('triangle', midi + 12, at + b, 0.22, 0.02, { cutoff: 3000, pan: 0.4 });
      }
    });
    phrase(`-:4 | -:4 | D5:1.5 C5:.5 Bb4:2 | C5:1 E5:1 G5:2 | F5:1.5 E5:.5 D5:2 | A4:3 D5:1 | Bb4:1 D5:1 G5:2 | E5:3 -:1
      | F5:1.5 D5:.5 Bb4:1 F5:1 | G5:1.5 E5:.5 C5:1 G5:1 | A5:3 G5:1 | F5:1 E5:1 D5:2 | Bb5:1.5 A5:.5 G5:1 D5:1 | F5:1.5 E5:.5 D5:2 | C#5:1 E5:1 A5:2 | A5:3 -:1`, (at, midi, len) => {
      note('sawtooth', midi, at, len, 0.04, { attack: 0.04, hold: 0.75, cutoff: 2400, pan: 0.15, echo: 0.25 });
      note('triangle', midi, at, len, 0.07, { attack: 0.03, hold: 0.7, pan: 0.15, echo: 0.2 });
    });
  },
};

// --- il salottino: bossa da salotto televisivo, piano elettrico e flauto ---
const salottino = {
  bpm: 108,
  beats: 16 * 4,
  gain: 0.7,
  play({ note, hiss }) {
    'Cmaj7 Cmaj7 Dm7 G7 Cmaj7 A7 Dm7 G7 Fmaj7 Fm7 Em7 A7 Dm7 G7 Cmaj7 G7'.split(' ').forEach((name, i) => {
      const at = i * 4;
      for (const [b, up] of [[0, 0], [1.5, 7], [2, 7], [3.5, 0]]) note('triangle', root(name, 36) + up, at + b, 0.9, 0.27, { cutoff: 850 });
      for (const b of i % 2 ? [0.5, 2, 3] : [0, 1.5, 3]) for (const midi of voicing(name, 55)) {
        note('sine', midi, at + b, 1.1, 0.045, { pan: -0.3 });
        note('triangle', midi + 12, at + b, 0.4, 0.01, { pan: -0.3 });
      }
      for (let b = 0; b < 4; b += 0.5) hiss(at + b, 0.12, b % 1 ? 0.022 : 0.012, 6500, { pan: 0.35 });
      for (const b of i % 2 ? [1, 2.5] : [0, 1.5, 3]) note('triangle', 79, at + b, 0.12, 0.05, { slide: 74, pan: 0.35 }); // bacchetta sul bordo
    });
    phrase(`G5:1.5 E5:.5 -:.5 D5:.5 E5:1 | B4:2 -:2 | A4:.5 C5:.5 E5:1 F5:1.5 E5:.5 | D5:2 -:2 | G5:1.5 E5:.5 -:.5 D5:.5 E5:1 | C#5:1 E5:1 G5:2 | F5:1.5 D5:.5 A4:1 C5:1 | B4:3 -:1
      | A5:1.5 G5:.5 E5:1 C5:1 | Ab5:1.5 G5:.5 Eb5:1 C5:1 | G5:2 D5:1 E5:1 | C#5:1.5 E5:.5 G5:2 | F5:1 E5:.5 D5:.5 C5:1 A4:1 | B4:1 D5:1 F5:1 A5:1 | G5:3 E5:1 | D5:2 -:2`, (at, midi, len) => {
      note('sine', midi, at, len, 0.085, { attack: 0.05, hold: 0.65, pan: 0.15, echo: 0.18 });
      note('triangle', midi, at, len, 0.03, { attack: 0.05, hold: 0.65, pan: 0.15 });
    });
  },
};

export const TUNES = { bar, fogne, mappa, borgo, baia, castello, tana, casa, vetta, stadio, gazzetta, sede, cantiere, archivio, salottino };
