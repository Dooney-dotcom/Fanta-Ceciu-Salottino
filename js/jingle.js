// Il jingle della sigla, suonato da Web Audio: nessun file e nessun diritto d'autore. Motivetto originale in do maggiore.
const BPM = 132;
export const BEAT = 60 / BPM;
export const BAR = BEAT * 4;
export const BARS = 9; // 1 di attesa, 4 di presentazioni, 2 per comporre il logo, 2 di finale
/** Quando esce ogni pezzo della scritta, in movimenti dall'inizio della battuta 5: DEL, F A N T A, C E C I U. */
export const LETTER_BEATS = Array.from({ length: 11 }, (_, i) => 1 + i / 2);

const hz = (midi) => 440 * 2 ** ((midi - 69) / 12);
// [battuta, movimento, nota, durata in movimenti]
const LEAD = [
  [1, 0, 79, 0.5], [1, 0.75, 76, 0.25], [1, 1, 79, 0.5], [1, 2, 84, 0.75], [1, 3, 83, 0.4], [1, 3.5, 79, 0.4],
  [2, 0, 81, 0.5], [2, 0.75, 76, 0.25], [2, 1, 81, 0.5], [2, 2, 84, 0.75], [2, 3, 81, 0.4], [2, 3.5, 76, 0.4],
  [3, 0, 77, 0.5], [3, 0.75, 81, 0.25], [3, 1, 84, 0.5], [3, 2, 86, 0.75], [3, 3, 84, 0.4], [3, 3.5, 81, 0.4],
  [4, 0, 83, 0.5], [4, 0.75, 79, 0.25], [4, 1, 83, 0.5], [4, 2, 86, 0.4], [4, 2.5, 88, 0.4], [4, 3, 89, 0.4], [4, 3.5, 91, 0.4],
  [7, 0, 88, 1], [7, 1.5, 84, 0.4], [7, 2, 86, 0.4], [7, 2.5, 88, 0.4], [7, 3, 91, 0.9], [8, 0, 96, 2.6],
];
const CHORDS = { 1: [60, 64, 67], 2: [57, 60, 64], 3: [53, 57, 60], 4: [55, 59, 62], 7: [60, 64, 67] };

/** Programma il jingle a partire da t0 (secondi del contesto audio), saltando le prime fromBar battute. Funziona anche con OfflineAudioContext. */
export function playJingle(ctx, out, t0, fromBar = 0) {
  const skipped = (when) => when < t0 - 0.001;
  const at = (bar, beat = 0) => t0 + (bar - fromBar) * BAR + beat * BEAT;
  const noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  noise.getChannelData(0).forEach((_, i, d) => (d[i] = Math.random() * 2 - 1));

  function envelope(when, length, peak, attack = 0.006) {
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, when);
    g.gain.exponentialRampToValueAtTime(peak, when + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, when + length);
    g.connect(out);
    return g;
  }
  function tone(type, midi, when, length, peak, { cutoff = 6000, detune = 0, slide } = {}) {
    if (skipped(when)) return;
    const o = ctx.createOscillator();
    const f = ctx.createBiquadFilter();
    o.type = type;
    o.detune.value = detune;
    o.frequency.setValueAtTime(hz(midi), when);
    if (slide) o.frequency.exponentialRampToValueAtTime(hz(slide), when + length);
    f.type = 'lowpass';
    f.frequency.setValueAtTime(cutoff, when);
    f.frequency.exponentialRampToValueAtTime(Math.max(300, cutoff * 0.35), when + length);
    o.connect(f).connect(envelope(when, length, peak));
    o.start(when);
    o.stop(when + length + 0.02);
  }
  function hiss(when, length, peak, freq, { type = 'highpass', to, attack } = {}) {
    if (skipped(when)) return;
    const s = ctx.createBufferSource();
    const f = ctx.createBiquadFilter();
    s.buffer = noise;
    s.loop = true;
    f.type = type;
    f.frequency.setValueAtTime(freq, when);
    if (to) f.frequency.exponentialRampToValueAtTime(to, when + length);
    s.connect(f).connect(envelope(when, length, peak, attack));
    s.start(when);
    s.stop(when + length + 0.02);
  }
  const kick = (when) => tone('sine', 45, when, 0.22, 0.6, { slide: 24 });
  const snare = (when, peak = 0.22) => { hiss(when, 0.16, peak, 1500); tone('triangle', 55, when, 0.1, peak * 0.8, { slide: 45 }); };
  const brass = (chord, when, length, peak = 0.055) => chord.forEach((n) => [-7, 7].forEach((d) => tone('sawtooth', n, when, length, peak, { cutoff: 3200, detune: d })));

  // attesa: un colpo a ogni faro che si accende, il fruscio che sale, la rullata
  for (let b = 0; b < 3; b++) { kick(at(0, b)); brass([48, 55], at(0, b), 0.3, 0.05); }
  hiss(at(0), BAR, 0.12, 400, { type: 'bandpass', to: 7000, attack: BAR * 0.95 });
  for (let i = 0; i < 6; i++) snare(at(0, 3 + i / 6), 0.06 + i * 0.03);

  for (const [key, chord] of Object.entries(CHORDS)) {
    const bar = Number(key);
    for (let b = 0; b < 4; b++) {
      kick(at(bar, b));
      if (b % 2) snare(at(bar, b));
      hiss(at(bar, b + 0.5), 0.05, 0.07, 7000);
      for (const half of [0, 0.5]) tone('sawtooth', chord[0] - 24 + (half ? 12 : 0), at(bar, b + half), 0.2, 0.17, { cutoff: 900 });
    }
    brass(chord, at(bar), 0.35);
    brass(chord, at(bar, 1.5), 0.2);
    brass(chord, at(bar, 2.5), 0.2);
    hiss(at(bar), 0.7, 0.09, 5000); // piatto a ogni cambio di inquadratura
  }
  for (const [bar, beat, note, length] of LEAD) {
    tone('square', note, at(bar, beat), length * BEAT + 0.08, 0.075, { cutoff: 5200 });
    tone('triangle', note + 12, at(bar, beat), length * BEAT + 0.08, 0.05);
  }
  // il logo si compone: una nota che sale a ogni rimbalzo, tamburi sotto, fruscio e rullata prima del colpo
  const SCALE = [67, 69, 71, 72, 74, 76, 77, 79, 81, 83, 84];
  kick(at(5, 0.55));
  LETTER_BEATS.forEach((b, i) => {
    tone('triangle', SCALE[i], at(5, b), 0.28, 0.2);
    tone('square', SCALE[i] + 12, at(5, b), 0.12, 0.04);
    tone('sine', 50, at(5, b), 0.12, 0.4, { slide: 33 }); // il tocco del pallone
    tone('sawtooth', 31, at(5, b), 0.18, 0.13, { cutoff: 800 });
  });
  hiss(at(6, 2), BEAT * 0.8, 0.12, 1200, { type: 'bandpass', to: 6000, attack: 0.2 }); // nastro
  snare(at(6, 3)); // microfono
  for (let i = 0; i < 8; i++) snare(at(6, 3 + i / 8), 0.05 + i * 0.025);
  hiss(at(6, 2), BEAT * 2, 0.12, 500, { type: 'bandpass', to: 8000, attack: BEAT * 1.9 });

  // accordo finale
  kick(at(8));
  hiss(at(8), 1.5, 0.14, 4500);
  brass([48, 60, 64, 67, 72], at(8), BEAT * 3.4, 0.05);
  tone('sawtooth', 36, at(8), BEAT * 3, 0.2, { cutoff: 700 });
}
