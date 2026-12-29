const el = (tag, className, text = '') => Object.assign(document.createElement(tag), { className, textContent: text });

const SHIRT = 'M17 4 4 11l5 13 7-3v35h32V21l7 3 5-13L47 4c-3 5-7 7-15 7S20 9 17 4z';
const BIN = 'M24 4h16v5h14v7H10V9h14zM13 20h38l-4 36H17z';

/** Maglia (o bidone) con il numero sopra. */
function icon(path, value) {
  const box = el('span', 'chip-icon');
  box.innerHTML = `<svg viewBox="0 0 64 60" aria-hidden="true"><path d="${path}"/></svg>`;
  box.append(el('b', '', value));
  return box;
}

function chip({ name, detail }, path) {
  // "Nico, 98,5" → chi, quanto: conta solo la prima virgola seguita da spazio
  const [first, second = ''] = detail.split(/, (.*)/);
  const li = el('li', 'chip');
  if (path && second) li.append(icon(path, second), el('span', 'chip-name', name), el('small', '', first));
  else {
    li.append(el('span', 'chip-name', name));
    if (first) li.append(el('b', 'chip-main', first));
    if (second) li.append(el('small', '', second));
  }
  return li;
}

/** Disegna una grafica (tier list o formazione) dentro root. */
export function renderGraphic(root, { rows, caption }, title = '') {
  const pitch = rows.some((r) => r.label === 'POR');
  const flop = /bidon/i.test(title);
  root.className = `board ${pitch ? 'pitch' : 'tiers'}${flop ? ' flop' : ''}`;

  const head = el('header', 'board-head');
  head.append(el('h2', '', title.replace(/^.*? – /, '')), el('p', '', caption));
  const body = el('div', 'board-body');
  body.append(...rows.map((r, i) => {
    const row = el('div', 'board-row');
    row.dataset.label = r.label;
    row.style.setProperty('--i', i);
    const chips = el('ul', 'board-chips');
    chips.append(...r.chips.map((c) => chip(c, pitch && (flop ? BIN : SHIRT))));
    row.append(el('b', 'board-label', r.label), chips);
    return row;
  }));
  root.replaceChildren(head, body);
}

/** Rimpicciolisce la grafica finché ci sta tutta. */
export function fitGraphic(root) {
  const body = root.querySelector('.board-body');
  if (!body) return;
  for (let zoom = 1; zoom >= 0.5; zoom -= 0.05) {
    body.style.zoom = zoom;
    if (body.scrollHeight <= body.clientHeight + 2) break;
  }
}

/** Grafica sopra lo studio, finché dura la sezione che la contiene. */
export function createBoard(root, dialogBox) {
  let current = null;

  /** Si ferma sopra il box di dialogo, che cresce con la battuta. */
  function fit() {
    if (!current) return;
    root.style.bottom = `${innerHeight - dialogBox.offsetTop + 32}px`; // 32: la targhetta sporge dal box
    fitGraphic(root);
  }
  new ResizeObserver(fit).observe(dialogBox);
  addEventListener('resize', fit);

  function show(graphic, section = '') {
    if (graphic === current) return;
    current = graphic;
    root.hidden = !graphic;
    document.body.classList.toggle('has-board', !!graphic);
    if (!graphic) return;
    renderGraphic(root, graphic, section);
    fit();
  }
  return { show };
}
