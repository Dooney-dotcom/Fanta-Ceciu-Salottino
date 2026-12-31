// La musica di sottofondo delle stanze: motivetti originali scritti in js/tunes, nessun file da scaricare.
// Le note si preparano poco prima che suonino: attive ce ne sono sempre poche, e a suonarle ci pensa il browser fuori dal thread della grafica.
import { TUNES } from './tunes.js';

const AHEAD = 2; // secondi di note già pronte: se la grafica s'inceppa per un attimo, la musica no
const VOLUME = 0.5;
const KEY = 'musica'; // in localStorage: "off" se spenta, vale per tutte le stanze

/** Prepara un motivetto da ripetere all'infinito. Ritorna feed(), da chiamare spesso: mette in coda le note dei prossimi AHEAD secondi. */
export function makeLoop(ctx, speaker, { bpm, beats, gain = 1, play }) {
  const beat = 60 / bpm;
  const out = ctx.createGain(); // gain pareggia il volume fra i motivetti
  out.gain.value = gain;
  out.connect(speaker);
  const wet = ctx.createDelay(2); // l'eco
  const back = ctx.createGain();
  wet.delayTime.value = beat / 2;
  back.gain.value = 0.42;
  wet.connect(back).connect(wet);
  wet.connect(out);
  const noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  noise.getChannelData(0).forEach((_, i, d) => { d[i] = Math.random() * 2 - 1; });

  /** Un suono da t (secondi), lungo length. pan va da -1 a 1; hold = per quanta parte resta pieno prima di spegnersi (fiati, fisarmonica). */
  function sound(source, { type, from, to = from }, t, length, peak, { attack = 0.006, hold = 0, pan = 0, echo = 0 }) {
    const [f, g, p] = [ctx.createBiquadFilter(), ctx.createGain(), ctx.createStereoPanner()];
    const end = t + length;
    f.type = type;
    f.frequency.setValueAtTime(from, t);
    f.frequency.exponentialRampToValueAtTime(to, end);
    g.gain.value = 0; // di suo vale 1: per un arrotondamento il primo campione può scappare prima di t, e fa "tac"
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + attack);
    if (hold) g.gain.setValueAtTime(peak, Math.max(t + attack, t + length * hold));
    g.gain.exponentialRampToValueAtTime(0.0001, end);
    p.pan.value = pan;
    source.connect(f).connect(g).connect(p).connect(out);
    if (echo) {
      const send = ctx.createGain();
      send.gain.value = echo;
      p.connect(send).connect(wet);
    }
    source.start(t);
    source.stop(end);
  }
  const hz = (midi) => 440 * 2 ** ((midi - 69) / 12);
  const score = []; // [movimento, suona(t)]
  play({ // gli strumenti: tempi in movimenti dall'inizio del giro
    note(wave, midi, at, len, peak, { cutoff = 4000, slide, ...rest } = {}) {
      score.push([at, (t) => {
        const o = ctx.createOscillator();
        o.type = wave;
        o.frequency.setValueAtTime(hz(midi), t);
        if (slide) o.frequency.exponentialRampToValueAtTime(hz(slide), t + len * beat);
        sound(o, { type: 'lowpass', from: cutoff, to: cutoff * 0.5 }, t, len * beat, peak, rest);
      }]);
    },
    hiss(at, len, peak, freq, { type = 'highpass', to, ...rest } = {}) {
      score.push([at, (t) => {
        const s = ctx.createBufferSource();
        s.buffer = noise;
        s.loop = true;
        sound(s, { type, from: freq, to }, t, len * beat, peak, rest);
      }]);
    },
  });
  score.sort((a, b) => a[0] - b[0]);

  let start = ctx.currentTime + 0.1; // quando comincia il giro
  let next = 0;
  return function feed() {
    for (;;) {
      const t = start + score[next][0] * beat;
      if (t > ctx.currentTime + AHEAD) return;
      if (t >= ctx.currentTime) score[next][1](t); // in ritardo si salta: meglio un buco che un mucchio di note insieme
      if (++next < score.length) continue;
      next = 0;
      start += beats * beat;
    }
  };
}

let quiet = false; // qualcos'altro sta suonando: la sigla, la pizzica
let level = 0;
let applyLevel = null;
/** Fa tacere il sottofondo mentre suona altro, e poi lo riprende. */
export function hushMusic(on) {
  if (quiet === on) return;
  quiet = on;
  applyLevel?.(0.8);
}

/** Mette la musica di una stanza e il pulsante per spegnerla. Ritorna fade(volume da 0 a 1, secondi); fade.change(nome) passa a un altro motivetto. */
export function playMusic(name) {
  let on = localStorage.getItem(KEY) !== 'off';
  let feed = null;
  let bus = null; // il motivetto in corso
  const ctx = new AudioContext();
  const out = ctx.createGain();
  out.gain.value = 0;
  out.connect(ctx.destination);
  applyLevel = (seconds) => out.gain.setTargetAtTime(quiet ? 0 : level * VOLUME, ctx.currentTime, seconds / 4);
  function fade(to, seconds = 0.8) {
    level = to;
    applyLevel(seconds);
  }

  const button = Object.assign(document.createElement('button'), { type: 'button', className: 'pill music' });
  document.querySelector('.toolbar').append(button);
  /** L'icona dice se si sente davvero: finché il browser aspetta il primo tocco, è barrata. */
  function show() {
    const playing = on && ctx.state === 'running';
    button.innerHTML = `<svg class="icon" aria-hidden="true"><use href="asset/icons.svg#${playing ? 'sound' : 'mute'}"/></svg>`;
    button.title = playing ? 'Spegni la musica' : 'Accendi la musica';
    button.setAttribute('aria-label', button.title);
  }
  function update() {
    if (!on || document.hidden) return ctx.suspend();
    ctx.resume(); // senza un tocco resta in attesa, e con lei le note
    if (feed) return;
    start();
    setInterval(() => feed(), 400);
    fade(1, 2);
  }
  function start() {
    bus = ctx.createGain();
    bus.connect(out);
    feed = makeLoop(ctx, bus, TUNES[name]);
    feed();
  }
  fade.change = (next) => {
    if (next === name) return;
    name = next;
    if (!feed) return; // non è ancora partita: partirà con questa
    bus.gain.setTargetAtTime(0, ctx.currentTime, 0.15); // le note già in coda si spengono con il loro motivetto
    start();
  };
  button.addEventListener('click', () => {
    on = !(on && ctx.state === 'running');
    localStorage.setItem(KEY, on ? 'on' : 'off');
    update();
    show();
  });
  for (const type of ['pointerup', 'click', 'keydown']) {
    addEventListener(type, (e) => { if (on && ctx.state !== 'running' && !button.contains(e.target)) update(); });
  }
  document.addEventListener('visibilitychange', update);
  ctx.addEventListener('statechange', show);
  show();
  update();
  return fade;
}
