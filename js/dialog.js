import { CAST } from './cast.js';

const CHARS_PER_SEC = 32;

/** Box di dialogo stile RPG: typewriter, targhetta, ▼, cartello di sezione. */
export function createDialog(root) {
  const box = root.querySelector('.dialog');
  const nameTag = root.querySelector('.dialog-name');
  const portrait = root.querySelector('.portrait');
  const textEl = root.querySelector('.dialog-text');
  const counter = root.querySelector('.dialog-counter');
  const banner = root.querySelector('.banner');

  // testo già scritto + resto invisibile: le parole non saltano a capo mentre si scrivono
  const shownEl = document.createElement('span');
  const restEl = document.createElement('span');
  restEl.className = 'rest';
  restEl.setAttribute('aria-hidden', 'true');
  textEl.replaceChildren(shownEl, restEl);
  textEl.setAttribute('aria-hidden', 'true');
  // per gli screen reader la battuta arriva intera, una volta sola
  const srEl = document.createElement('p');
  srEl.className = 'sr-only';
  box.append(srEl);

  let full = '';
  let shown = 0;
  let last = 0;
  let raf = 0;

  function tick(now) {
    shown = Math.min(full.length, shown + ((now - last) / 1000) * CHARS_PER_SEC);
    last = now;
    const n = Math.floor(shown);
    shownEl.textContent = full.slice(0, n);
    restEl.textContent = full.slice(n);
    if (shown < full.length) raf = requestAnimationFrame(tick);
    else box.classList.add('done');
  }

  function show(item, index, total, { instant = false } = {}) {
    cancelAnimationFrame(raf);
    counter.textContent = `${index + 1}/${total}`;
    const isSection = item.kind === 'section';
    box.classList.toggle('section', isSection);
    box.classList.remove('done');

    banner.classList.remove('show');
    if (isSection) {
      banner.textContent = item.text;
      void banner.offsetWidth; // riparte l'animazione CSS
      banner.classList.add('show');
    }

    const who = item.speaker && CAST[item.speaker];
    nameTag.hidden = isSection;
    nameTag.textContent = who ? who.name : item.name ?? '';
    nameTag.style.setProperty('--who', who ? who.color : '#6b6f80');

    portrait.hidden = !who?.portrait;
    if (who?.portrait) portrait.src = who.portrait;

    full = item.text;
    srEl.textContent = `${nameTag.textContent ? nameTag.textContent + ': ' : ''}${full}`;
    shown = instant ? full.length : 0;
    last = performance.now();
    tick(last);
  }

  return {
    show,
    get typing() { return shown < full.length; },
    finish() {
      shown = full.length;
      tick(performance.now());
    },
  };
}
