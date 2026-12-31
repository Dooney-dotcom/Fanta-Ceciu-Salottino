import { CAST, HOST, SEATS } from './cast.js';
import { playJingle, BAR, BEAT, BARS } from './jingle.js';
import { createLogo, LOGO_BEATS } from './logo.js';
import { hushMusic } from './music.js';

// La sigla: luci che si accendono, un'inquadratura a ospite con il nome in grande, il logo che si compone, coriandoli.
// Qui ci sono tempi, scritte e musica; camera, luci e gesti li muove scene.js leggendo shot().
const LOGO = BAR * (SEATS.length + 2); // il logo comincia a comporsi
const FINAL = LOGO + BEAT * LOGO_BEATS; // è completo, si torna in studio
const END = BAR * BARS - BEAT * 0.5;
const COLORS = ['#ffc933', '#ffffff', '#2f80d0', '#1f8a50', '#cf341a'];

const el = (className, text = '') => Object.assign(document.createElement('div'), { className, textContent: text });
const clamp = (x) => Math.min(1, Math.max(0, x));

/** Pioggia di coriandoli, dura circa 4 secondi. */
export function confetti() {
  const box = el('intro-confetti');
  for (let i = 0; i < 70; i++) {
    const bit = el('');
    bit.style.cssText = `left:${Math.random() * 100}%;background:${COLORS[i % COLORS.length]};--d:${1.6 + Math.random() * 1.6}s;--w:${Math.random() * 0.5}s;--x:${(Math.random() - 0.5) * 30}vw;--r:${Math.random() * 1400 - 700}deg`;
    box.append(bit);
  }
  return box;
}

/** Cosa si vede all'istante t, presentando gli ospiti nell'ordine order: luce (0–1), chi è inquadrato, avanzamento k dell'inquadratura, act = quanto è in posa. */
function shotAt(t, order) {
  if (t < BAR) return { part: 'open', k: clamp(t / BAR), light: t < 0 ? 0.12 : [0.3, 0.5, 0.75, 1][Math.floor(t / BEAT)] ?? 1, act: 0 };
  const n = Math.floor(t / BAR) - 1;
  if (n < order.length) {
    const s = t - BAR * (n + 1);
    return { part: 'guest', id: order[n], side: n % 2 ? 1 : -1, k: s / BAR, light: 1, act: clamp((s - 0.12) / 0.25) };
  }
  const s = t - FINAL;
  return { part: 'final', k: clamp(s / (BAR * 1.6)), light: 1, act: clamp(s / 0.3) * clamp((END - t) / 0.5) };
}

/**
 * play(label) fa partire la sigla, dentro un tocco (prima i browser non fanno suonare niente); la promessa finisce con la sigla.
 * tap() = tocco sullo schermo: la salta. active = sigla in corso.
 */
export function createIntro(root, stage) {
  let audio = null;
  let onTap = null;

  async function play(label, fromBar = 0) {
    audio ??= new AudioContext();
    onTap = () => {};
    hushMusic(true);
    // immagini e musica partono insieme; se l'audio non si sblocca subito non si aspetta oltre
    await Promise.race([audio.resume().catch(console.error), new Promise((r) => setTimeout(r, 400))]);
    const volume = audio.createGain();
    const limiter = audio.createDynamicsCompressor();
    volume.gain.value = 0.7;
    volume.connect(limiter).connect(audio.destination);
    // l'orologio è quello di sistema: se l'audio resta bloccato la sigla va avanti lo stesso, muta
    const start = performance.now() + 120;
    const time = () => (performance.now() - start) / 1000 + fromBar * BAR;
    playJingle(audio, volume, audio.currentTime + 0.12, fromBar);

    document.body.classList.add('intro-playing');
    const card = el('intro-card');
    root.replaceChildren(el('intro-skip', 'Tocca per saltare'), card);
    const order = [...stage.seats, HOST];
    const cues = order.map((id, n) => [BAR * (n + 1), () => {
      const { name, title, color } = CAST[id];
      const plate = el(`intro-plate ${n % 2 ? 'right' : 'left'}`);
      plate.style.setProperty('--c', color);
      plate.append(el('intro-name', name), el('intro-role', title));
      card.replaceChildren(el('intro-wipe'), plate);
    }]);
    cues.push([LOGO, () => card.replaceChildren(createLogo(), el('intro-wipe'))]);
    cues.push([FINAL, () => {
      card.append(confetti(), el('intro-episode', label));
    }]);

    while (cues[0][0] < fromBar * BAR) cues.shift();
    stage.setIntro(() => shotAt(time(), order));
    await new Promise((done) => {
      onTap = done;
      (function tick() {
        if (onTap !== done) return;
        while (cues.length && time() >= cues[0][0]) cues.shift()[1]();
        if (time() >= END) done();
        else requestAnimationFrame(tick);
      })();
    });
    onTap = null;
    volume.gain.setTargetAtTime(0, audio.currentTime, time() >= END ? 0.4 : 0.06);
    setTimeout(() => volume.disconnect(), 2500);
    hushMusic(false);
    stage.setIntro(null);
    document.body.classList.remove('intro-playing');
    root.replaceChildren();
  }

  /** Accendere l'audio può bloccare la pagina per un secondo: meglio mentre si sceglie la puntata che dopo il tocco. */
  const prepare = () => { audio ??= new AudioContext(); };

  /** Sigla finale: solo il logo che si compone. */
  const outro = (label) => play(label, SEATS.length + 2);

  return { prepare, play, outro, tap: () => onTap?.(), get active() { return !!onTap; } };
}
