import { CAST, HOST, SEATS } from './cast.js';
import { playJingle, BAR, BEAT, BARS } from './jingle.js';
import { createLogo, LOGO_BEATS } from './logo.js';

// La sigla: luci che si accendono, un'inquadratura a ospite con il nome in grande, il logo che si compone, coriandoli.
// Qui ci sono tempi, scritte e musica; camera, luci e gesti li muove scene.js leggendo shot().
const ORDER = [...SEATS, HOST];
const LOGO = BAR * (ORDER.length + 1); // il logo comincia a comporsi
const FINAL = LOGO + BEAT * LOGO_BEATS; // è completo, si torna in studio
const END = BAR * BARS - BEAT * 0.5;
const COLORS = ['#ffcf5c', '#ffffff', '#3a6fd8', '#38ad5c', '#e2574c'];

const el = (className, text = '') => Object.assign(document.createElement('div'), { className, textContent: text });
const clamp = (x) => Math.min(1, Math.max(0, x));

/** Cosa si vede all'istante t: luce (0–1), chi è inquadrato, avanzamento k dell'inquadratura, act = quanto è in posa. */
function shotAt(t) {
  if (t < BAR) return { part: 'open', k: clamp(t / BAR), light: t < 0 ? 0.12 : [0.3, 0.5, 0.75, 1][Math.floor(t / BEAT)] ?? 1, act: 0 };
  const n = Math.floor(t / BAR) - 1;
  if (n < ORDER.length) {
    const s = t - BAR * (n + 1);
    return { part: 'guest', id: ORDER[n], side: n % 2 ? 1 : -1, k: s / BAR, light: 1, act: clamp((s - 0.12) / 0.25) };
  }
  const s = t - FINAL;
  return { part: 'final', k: clamp(s / (BAR * 1.6)), light: 1, act: clamp(s / 0.3) * clamp((END - t) / 0.5) };
}

/**
 * wait(label) mostra il pulsante e aspetta il tocco (i browser non fanno suonare niente prima), play(label) parte subito.
 * Le due promesse finiscono con la sigla. tap() = tocco sullo schermo: avvia o salta. active = sigla o pulsante a schermo.
 */
export function createIntro(root, stage) {
  let audio = null;
  let onTap = null;

  async function play(label, fromBar = 0) {
    audio ??= new AudioContext();
    onTap = () => {};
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

    document.body.classList.remove('intro-waiting'); // si può cambiare puntata anche col pulsante a schermo
    document.body.classList.add('intro-playing');
    const card = el('intro-card');
    root.replaceChildren(el('intro-skip', 'Tocca per saltare'), card);
    const cues = ORDER.map((id, n) => [BAR * (n + 1), () => {
      const { name, title, color } = CAST[id];
      const plate = el(`intro-plate ${n % 2 ? 'right' : 'left'}`);
      plate.style.setProperty('--c', color);
      plate.append(el('intro-name', name), el('intro-role', title));
      card.replaceChildren(el('intro-wipe'), plate);
    }]);
    cues.push([LOGO, () => card.replaceChildren(createLogo(), el('intro-wipe'))]);
    cues.push([FINAL, () => {
      const confetti = el('intro-confetti');
      for (let i = 0; i < 70; i++) {
        const bit = el('');
        bit.style.cssText = `left:${Math.random() * 100}%;background:${COLORS[i % COLORS.length]};--d:${1.6 + Math.random() * 1.6}s;--w:${Math.random() * 0.5}s;--x:${(Math.random() - 0.5) * 30}vw;--r:${Math.random() * 1400 - 700}deg`;
        confetti.append(bit);
      }
      card.append(confetti, el('intro-episode', label));
    }]);

    while (cues[0][0] < fromBar * BAR) cues.shift();
    stage.setIntro(() => shotAt(time()));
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
    stage.setIntro(null);
    document.body.classList.remove('intro-playing');
    root.replaceChildren();
  }

  async function wait(label) {
    audio ??= new AudioContext(); // accendere l'audio può bloccare la pagina per un secondo: meglio ora che dopo il tocco
    document.body.classList.add('intro-waiting');
    stage.setIntro(() => shotAt(-1));
    const button = Object.assign(document.createElement('button'), { type: 'button', className: 'intro-start' });
    button.append(el('', '▶ Guarda la puntata'), el('intro-hint', label));
    root.replaceChildren(button);
    await new Promise((done) => {
      onTap = () => {
        audio.resume().catch(console.error); // dentro il tocco, come vuole Safari
        done();
      };
      button.addEventListener('click', onTap);
    });
    await play(label);
  }

  /** Sigla finale: solo il logo che si compone. */
  const outro = (label) => play(label, ORDER.length + 1);

  return { wait, play, outro, tap: () => onTap?.(), get active() { return !!onTap; } };
}
