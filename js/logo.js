import { BEAT, LETTER_BEATS } from './jingle.js';

// Il logo che si compone: il pallone rimbalza e fa saltare fuori le lettere, si srotola il nastro, cade il microfono,
// il pallone torna al suo posto. Ogni pezzo è lo stesso logo.webp ritagliato, con coordinate in % dell'immagine.
const SRC = 'asset/brand/logo.webp';
export const LOGO_BEATS = 8; // al movimento 8 il logo è completo

// [ritaglio, dove rimbalza il pallone]
const LETTERS = [
  ['2 66,17.5 64,19.6 77,19.4 90,15 87.5,2 91', [10, 66]], // DEL
  ['20 58.5,28.8 55.4,30 60,29.6 70,25.6 88,25.5 98,18.6 98,19.4 80', [25, 57]], // F
  ['30 60,29.6 70,25.6 88,25.5 96,35.8 92.5,35.4 80,34.2 58,33.5 57', [32, 59]], // A
  ['35.2 59,45 54.5,45.4 72,46 91,35.8 92.5,35.4 80', [40, 57]], // N
  ['44.8 55,53.2 52,53.6 62,51.2 78,50.4 89.5,46 91,45.4 72', [49, 54]], // T
  ['53.2 52.8,56.8 51.5,58.4 56,60.4 58,60.8 86,50.4 89.5,51.2 78,53.6 62', [56, 53]], // A
  ['64.2 47,65 44,70 43,71.6 46,71.6 60,70.2 72,70.2 85,60.8 85,60.4 58,62.4 56,64 52', [67, 44]], // C
  ['71.6 46,79.4 44.5,79.2 60,78.4 70,79 80,70.2 82,70.2 72,71.6 60', [75, 46]], // E
  ['79.4 46,81 44,87 42.5,87 62,85 72,85 76,79 78,78.4 70,79.2 60', [83, 44]], // C
  ['87 42.5,91.2 41,91 62,90.2 75,85 77,85 72,87 62', [89, 42]], // I
  ['91.2 41,95 39,100 38,100 76,90.2 76,91 62', [95, 39]], // U
];
const RIBBON = '6 40.5,12.4 42,11.6 33,14.5 31,20 23,27 22,30 25,31 18,36 15.5,39.8 18,39.8 25,46 21,47 14.5,51.6 14.5,52 20,58 14,65.3 13.5,66 20,66.6 36,69.4 36,70.4 21,72.6 14,87.6 16,87.6 23.5,93 24.5,89.4 34,91.4 41,86 42.5,79.4 44.5,71 42.6,64 44,60.4 41.6,57 45,50 48.5,40 52.4,28.8 55.4,20 58.5,19.6 64,6 63,10.2 52';
const MIC = '65.3 0,74 0,73.4 14,70.4 21,69.4 36,66.6 36,66 20,65.3 13.5';
const BALL = [60.45, 49.8]; // centro del pallone nel logo

const PITCH = `<svg viewBox="0 0 160 90" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><g>
  <path pathLength="1" d="M80 -60V150"/><circle pathLength="1" cx="80" cy="45" r="27"/>
  <path pathLength="1" d="M4 -60V150M156 -60V150"/><path pathLength="1" d="M4 15H28V75H4M4 32H12V58H4"/><path pathLength="1" d="M156 15H132V75H156M156 32H148V58H156"/>
  </g></svg>`;

const polygon = (points) => `polygon(${points.replace(/(\S+) ([^,]+)/g, '$1% $2%')})`;

/** Elemento con l'animazione già avviata; dura LOGO_BEATS movimenti, poi il campo svanisce e resta il logo intero. */
export function createLogo() {
  const ms = BEAT * 1000;
  const end = LOGO_BEATS * ms;
  const root = Object.assign(document.createElement('div'), { className: 'intro-build' });
  const box = Object.assign(document.createElement('div'), { className: 'intro-logo' });
  const pitch = Object.assign(document.createElement('div'), { className: 'intro-pitch', innerHTML: PITCH });
  root.append(pitch, box);

  const add = (clip, [ox, oy], frames, options) => {
    const img = Object.assign(new Image(), { src: SRC, alt: '' });
    img.style.clipPath = clip;
    img.style.transformOrigin = `${ox}% ${oy}%`;
    box.append(img);
    img.animate(frames, { fill: 'both', ...options });
    img.animate([{ visibility: 'visible' }, { visibility: 'hidden' }], { duration: 1, delay: end, fill: 'forwards' }); // passa al logo intero
    return img;
  };

  add(polygon(RIBBON), [50, 40], [
    { opacity: 0, transform: 'translateX(-12%) rotate(-3deg) scaleX(0)', transformOrigin: '6% 50%' },
    { opacity: 1, transform: 'rotate(1deg) scaleX(1.05)', transformOrigin: '6% 50%', offset: 0.7 },
    { opacity: 1, transform: 'none', transformOrigin: '6% 50%' },
  ], { delay: 6 * ms, duration: ms * 0.9, easing: 'ease-out' });
  LETTERS.forEach(([points, [x, y]], i) => add(polygon(points), [x, y + 25], [
    { opacity: 0, transform: 'translateY(30%) scale(.2)' },
    { opacity: 1, transform: 'translateY(-5%) scale(1.25, 1.3)', offset: 0.45 },
    { transform: 'translateY(1%) scale(1.08, .88)', offset: 0.75 },
    { opacity: 1, transform: 'none' },
  ], { delay: LETTER_BEATS[i] * ms, duration: ms * 0.7, easing: 'ease-out' }));
  add(polygon(MIC), [68, 36], [
    { transform: 'translateY(-190%) rotate(25deg)', easing: 'ease-in' },
    { transform: 'scale(1.15, .75)', offset: 0.5 },
    { transform: 'scale(.94, 1.12)', offset: 0.75 },
    { transform: 'none' },
  ], { delay: 6.6 * ms, duration: ms * 0.8 });

  // il pallone: cade a centrocampo, rimbalza da una lettera all'altra, sparisce in alto e torna dalla telecamera
  const at = (beat, x, y, scale, turn, easing) => ({
    offset: beat / LOGO_BEATS, easing, transform: `translate(${x - BALL[0]}%, ${y - BALL[1]}%) scale(${scale}) rotate(${turn}deg)`,
  });
  const BIG = 1.5;
  const frames = [at(0, 50, -110, BIG, -720, 'ease-in'), at(0.55, 50, 50, BIG, -540, 'ease-out')];
  let [px, py, before] = [50, 50, 0.55];
  LETTERS.forEach(([, [x, y]], i) => {
    const beat = LETTER_BEATS[i];
    const top = y - 9; // il pallone poggia sopra la lettera
    frames.push(at((before + beat) / 2, (px + x) / 2, Math.min(py, top) - 24, BIG, -540 + i * 90, 'ease-in'), at(beat, x, top, BIG, -495 + i * 90, 'ease-out'));
    [px, py, before] = [x, top, beat];
  });
  frames.push(at(6.6, 85, -150, 2, 500), at(6.9, 72, -230, 9, 540, 'ease-out'), at(7.5, 66, 0, 8, 800, 'ease-in'), at(8, ...BALL, 1, 1080));
  add('circle(3.72% at 60.45% 49.8%)', BALL, frames, { duration: end });

  // logo intero, onda d'urto e lampo
  const full = Object.assign(new Image(), { src: SRC, alt: 'Il Salottino del Fanta Ceciu' });
  box.append(full);
  full.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 1, delay: end, fill: 'both' });
  box.animate([{ scale: 1 }, { scale: 1.14 }, { scale: 0.98 }, { scale: 1 }], { duration: ms, delay: end, easing: 'ease-out' });
  pitch.animate([{ opacity: 1 }, { opacity: 0 }], { duration: ms * 0.8, delay: end, fill: 'forwards' });
  const flash = Object.assign(document.createElement('div'), { className: 'intro-flash' });
  root.append(flash);
  flash.animate([{ opacity: 0 }, { opacity: 0.9, offset: 0.12 }, { opacity: 0 }], { duration: ms, delay: end - 40, fill: 'both' });
  return root;
}
