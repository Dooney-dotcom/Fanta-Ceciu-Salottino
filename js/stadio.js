import { Color, Mesh, PerspectiveCamera, Scene, Vector3, WebGLRenderer, AmbientLight, DirectionalLight } from 'three';
import { buildArena, CURVA, FIELD, Z } from './arena.js';
import { CAST, ORACLE } from './cast.js';
import { BALL, GOAL, ROUNDS, advance, aimAt, flick, newShot, preview } from './flick.js';
import { PRESS, TRUCK, TUNNEL, buildForecourt } from './forecourt.js';
import { hushMusic } from './music.js';
import { el } from './panels.js';
import { openRoom } from './room.js';
import { skyDome } from './summit.js';
import { TOP, buildTower, whatIf } from './torre.js';

// Lo stadio: la prossima giornata, in sei luoghi della stessa scena: 0 = il piazzale, 1 = il tunnel, 2 = la sala stampa, 3 = il campo, 4 = la curva, 5 = la torre.
// Sfide, formazioni stimate, dialoghi e aspetto di chi parla stanno in "studio", alla voce "stadio" (vedi README); qui solo i posti e la regia.
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const $ = (s) => document.querySelector(s);
const v = (x, y, z) => new Vector3(x, y, z);
const UP = innerWidth < innerHeight ? 1.2 : 0;
// dove si trovano gli allenatori di ogni sfida: presidente e mister di casa, poi quelli ospiti
const SPOT = [
  { place: 0, y: 0, at: [[-5.2, -1.2], [-6.9, -2.4], [-1.9, -1.4], [-0.2, -2.5]] },
  { place: 1, y: 0, at: [[-2, TUNNEL.z], [-3.9, TUNNEL.z - 0.9], [2, TUNNEL.z], [3.9, TUNNEL.z - 0.9]] },
  { place: 2, y: PRESS.y, at: [-1.3, -3.9, 1.3, 3.9].map((x) => [PRESS.x + x, PRESS.z]) },
  { place: 4, y: CURVA.y, at: [[-2.2, CURVA.z], [-4.1, CURVA.z - 0.4], [2.2, CURVA.z], [4.1, CURVA.z - 0.4]] },
];
const spotsFor = (n) => (n < 3 ? [SPOT[0], SPOT[2]] : SPOT); // con poche sfide si riempiono prima piazzale e sala stampa
/** Chi parla per una sfida: [id, persona, posto], al massimo due per squadra. */
const cast = ({ gente, partite }, i) => [partite[i].casa, partite[i].trasferta].flatMap((team, side) => Object.entries(gente).filter(([, g]) => g.squadra === team.squadra).slice(0, 2).map(([id, g], k) => [id, g, side * 2 + k]));
const ZONES = [[0, 0, -3], [0, 0, -36], [PRESS.x, 0, -29], [0, 0, Z], [0, 0, Z - 16], [TOP.x, TOP.y, TOP.z]];
/** I colori nei dati sono scritti '#rrggbb': i personaggi li vogliono numeri. */
const numbers = (x) => (typeof x === 'string' && x[0] === '#' ? new Color(x).getHex() : Array.isArray(x) ? x.map(numbers) : x && typeof x === 'object' ? Object.fromEntries(Object.entries(x).map(([k, y]) => [k, numbers(y)])) : x);
const num = (x) => x?.toLocaleString('it-IT', { maximumFractionDigits: 2 }) ?? '–';

let data;
let everything; // tutto "studio": i ritratti stanno nelle voci delle altre stanze
let arena;
let yard;
let tower;
let match = 0;
let place = 0;
let game = null; // il tiro in corso
const shots = {
  manifesto: { pos: v(6.6, 3.9, 2.2), look: v(7.6, 3.3, -6.4), half: 3.4 },
  menu: { pos: v(TRUCK.x + 3.4, 2.4, 2.2), look: v(TRUCK.x + 3, 2, TRUCK.z), half: 3 },
  muro: { pos: v(6.6, 3.4, -11), look: v(6.6, 2.8, -18.7), half: 2.6 },
  casa: { pos: v(-5, 3.8, -36), look: v(-9.8, 3.3, -46), half: 5 },
  trasferta: { pos: v(5, 3.8, -36), look: v(9.8, 3.3, -46), half: 5 },
  lavagna: { pos: v(-7.9, 3.5, -31), look: v(-10.6, 2.7, -37.2), half: 3 },
  domanda: { pos: v(PRESS.x, 3.4, -25), look: v(PRESS.x, 2.4, PRESS.z), half: 6 },
  pedina: { pos: v(0, 4, Z), look: v(0, 1.4, Z), half: 2.6 },
  tiro: { pos: v(5, 12, Z), look: v(-12.4, 0, Z), half: 6.5 },
  tabellone: { pos: v(0, 17, Z - 8), look: v(0, 20.6, Z - 37), half: 10 },
  cannocchiale: { pos: v(8, 52, -20), look: v(0, 30, -170), half: 40 },
};

/** Cambia sfida: pedine, pubblico, cartoncini, maglie appese. */
function show(i) {
  match = i;
  arena.show(i);
  yard.show(data.partite[i]);
  document.querySelectorAll('.fixtures button').forEach((b, n) => b.setAttribute('aria-pressed', n === i));
}

// --- suoni: il tamburo, il coro, il fischio ---
function sounds(play, seconds) {
  if (localStorage.getItem('musica') === 'off') return;
  hushMusic(true);
  const ctx = new AudioContext();
  const noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  noise.getChannelData(0).forEach((_, i, d) => { d[i] = Math.random() * 2 - 1; });
  const hit = (source, t, len, peak, filter) => {
    const [f, g] = [ctx.createBiquadFilter(), ctx.createGain()];
    Object.assign(f, { type: filter[0] });
    f.frequency.value = filter[1];
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + Math.min(0.06, len * 0.15));
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    source.connect(f).connect(g).connect(ctx.destination);
    source.start(t);
    source.stop(t + len);
  };
  play({
    drum(at, peak = 0.5) { const o = ctx.createOscillator(); const t = ctx.currentTime + 0.05 + at; o.frequency.setValueAtTime(130, t); o.frequency.exponentialRampToValueAtTime(52, t + 0.18); hit(o, t, 0.4, peak, ['lowpass', 400]); },
    clap(at, peak = 0.16) { for (let i = 0; i < 4; i++) { const s = ctx.createBufferSource(); s.buffer = noise; hit(s, ctx.currentTime + 0.05 + at + i * 0.012, 0.11, peak, ['bandpass', 1500 + i * 260]); } },
    voices(at, len, hz, peak = 0.05) { for (const k of [0.99, 1, 1.012, 0.5, 1.5]) { const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = hz * k; hit(o, ctx.currentTime + 0.05 + at, len, peak / (k === 1.5 ? 3 : 1), ['bandpass', 720]); } },
    roar(at, len, peak = 0.12) { const s = ctx.createBufferSource(); s.buffer = noise; s.loop = true; hit(s, ctx.currentTime + 0.05 + at, len, peak, ['bandpass', 650]); },
  });
  setTimeout(() => { hushMusic(false); ctx.close(); }, seconds * 1000);
}
const BAR = 2.1; // secondi; la prima battuta è solo tamburo
const drums = () => sounds(({ drum, clap, voices }) => {
  for (let bar = 0; bar < 4; bar++) {
    for (const b of [0, 0.5, 1, 1.25, 1.5]) { drum(bar * BAR + b); clap(bar * BAR + b); }
    [[0, 0.42, 220], [0.5, 0.42, 220], [1, 0.22, 262], [1.25, 0.22, 262], [1.5, 0.5, 196]].forEach(([b, len, hz]) => bar && voices(bar * BAR + b, len, hz));
  }
}, 9);
/** Il coro, con le parole a tempo: una volta la curva di casa, una volta gli ospiti. */
let singing = [];
let turn = 0;
function chant() {
  singing.forEach(clearTimeout);
  const { casa, trasferta } = data.partite[match];
  const words = $('#coro');
  const lines = [casa, trasferta][turn++ % 2].cori ?? [];
  words.textContent = '';
  singing = [...lines, ''].map((line, i) => setTimeout(() => { words.textContent = line; }, (i + 1) * BAR * 1000));
  drums();
}
const cheer = () => sounds(({ roar, voices }) => { roar(0, 2.6, 0.2); voices(0, 1.2, 247, 0.05); }, 2.8);
const groan = () => sounds(({ roar }) => roar(0, 0.9, 0.07), 1);

// --- schede ---
const level = (prob) => (prob >= 75 ? 'yes' : prob >= 50 ? 'maybe' : 'no');
const estimate = () => el('p', { className: 'tab-note', textContent: data.nota });

/** La miniatura che gira su sé stessa, dentro la scheda. Una sola finestra 3D, riusata. */
const turntable = (() => {
  let gl;
  let figure;
  return (mini) => {
    if (!gl) {
      gl = new WebGLRenderer({ alpha: true, antialias: true });
      gl.setPixelRatio(Math.min(devicePixelRatio, 2));
      gl.setSize(260, 300);
      gl.domElement.className = 'figure';
      gl.scene = new Scene();
      const sun = new DirectionalLight(0xfff4e0, 2.6);
      sun.position.set(-2, 4, 5);
      gl.scene.add(new AmbientLight(0xdfe8ff, 1.9), sun);
      gl.eye = new PerspectiveCamera(30, 260 / 300, 0.1, 20);
      gl.eye.position.set(0, 1.5, 4.7);
      gl.eye.lookAt(0, 1.02, 0);
    }
    if (figure) gl.scene.remove(figure);
    figure = new Mesh(mini.geometry, mini.material);
    gl.scene.add(figure);
    gl.setAnimationLoop((t) => {
      if (!$('#panel').open || !gl.domElement.isConnected) return gl.setAnimationLoop(null);
      figure.rotation.y = still ? 0.3 : Math.sin(t / 1100) * 0.75;
      gl.render(gl.scene, gl.eye);
    });
    return gl.domElement;
  };
})();
const ROLE = { P: 'Portiere', D: 'Difensore', C: 'Centrocampista', A: 'Attaccante' };

function card(panels, i, look) {
  const { player, team, m } = arena.set[i];
  const step = (d) => {
    const b = el('button', { type: 'button', textContent: d < 0 ? 'Precedente' : 'Successivo' });
    b.addEventListener('click', () => { look((i + d + 22) % 22); $(`.sticker-nav button:${d < 0 ? 'first' : 'last'}-child`).focus(); });
    return b;
  };
  const votes = player.voti.map((n, k) => el('li', { className: n === null ? 'out' : n >= 6.5 ? 'good' : n < 6 ? 'bad' : '', textContent: n === null ? '–' : num(n), title: k ? `${k + 1} giornate fa` : 'Ultima giornata' }));
  const sticker = el('div', { className: 'sticker' }, turntable(m), el('div', {},
    el('p', { className: 'panel-month', textContent: `${ROLE[player.ruolo]} · ${player.club}` }),
    el('h3', { textContent: player.nome }),
    el('p', { className: `chance ${level(player.prob)}` }, el('b', { textContent: `${player.prob}%` }), ' di partire titolare'),
    el('dl', {}, ...[['Gioca per', `${team.chi}`], ['Fantamedia', num(player.media)], ['Pagato', `${num(player.costo)} ${player.costo === 1 ? 'credito' : 'crediti'}`], ['Se manca', player.riserva ?? 'nessuno, si gioca in dieci']].flatMap(([a, b]) => [el('dt', { textContent: a }), el('dd', { textContent: b })]))));
  sticker.style.setProperty('--team', team.colori[0]);
  sticker.style.setProperty('--trim', team.colori[1]);
  panels.show(team.squadra, 'sticker', sticker, el('div', { className: 'votes' }, el('p', { textContent: 'Ultimi cinque voti, dal più recente' }), el('ol', {}, ...votes)), estimate(), el('div', { className: 'sticker-nav' }, step(-1), step(1)));
}

const roster = ({ squadra, chi, modulo, undici, panchina, fermi, colori }) => {
  const box = el('section', { className: 'roster' }, el('h3', {}, squadra, el('small', { textContent: `${chi} · ${modulo}` })),
    el('ul', {}, ...undici.map((g) => el('li', {}, el('i', { textContent: g.ruolo }), el('b', { textContent: g.nome }), el('small', { textContent: g.club }), el('span', { className: `chance ${level(g.prob)}`, textContent: `${g.prob}%` })))),
    el('p', {}, el('b', { textContent: 'In panchina: ' }), panchina.map((g) => g.nome).join(', ')),
    ...(fermi.length ? [el('p', {}, el('b', { textContent: 'Fermi da almeno due giornate: ' }), fermi.join(', '))] : []));
  box.style.setProperty('--team', colori[0]);
  return box;
};

function versus(panels) {
  const { casa, trasferta, precedenti, pronostico } = data.partite[match];
  const sum = (s) => s.undici.reduce((t, g) => t + (g.media ?? 0), 0) / 11;
  const [a, b] = [sum(casa), sum(trasferta)];
  const table = el('table', { className: 'versus' }, el('thead', {}, el('tr', {}, el('th', { scope: 'col', textContent: casa.chi }), el('td'), el('th', { scope: 'col', textContent: trasferta.chi }))),
    el('tbody', {}, ...[['Modulo', casa.modulo, trasferta.modulo], ['Fantamedia dell’undici', num(a), num(b)],
      ['In dubbio', ...[casa, trasferta].map((s) => s.undici.filter((g) => g.prob < 75).length)], ['Fermi', casa.fermi.length, trasferta.fermi.length]]
      .map(([name, x, y]) => el('tr', {}, el('td', { textContent: x }), el('th', { scope: 'row', textContent: name }), el('td', { textContent: y })))));
  panels.show(`${casa.chi} contro ${trasferta.chi}`, 'versus', table,
    ...precedenti.map((p) => el('p', { className: 'tab-note', textContent: `Giornata ${p.giornata}: ${p.casa} – ${p.trasferta} ${p.risultato}` })),
    ...(pronostico ? [el('p', { className: 'panel-outcome', textContent: `${CAST[ORACLE].name}: ${pronostico.segno}. ${pronostico.testo}` })] : []),
    el('div', { className: 'rosters' }, roster(casa), roster(trasferta)), estimate());
}

/** In sala stampa le domande le fa chi gioca: se ne sceglie una e dal tavolo rispondono. */
function ask(panels, questions, converse) {
  panels.show('Una domanda?', 'ask', el('ul', { className: 'ask' }, ...questions.map(({ domanda, risposta }) => {
    const b = el('button', { type: 'button', textContent: domanda });
    b.addEventListener('click', () => { panels.close(); converse(risposta); });
    return el('li', {}, b);
  })));
}

/** Le sfide, ognuna col suo pulsante per andare in campo. */
function fixtures(panels, go) {
  panels.show(`Giornata ${data.giornata}`, 'fixtures', ...data.partite.map(({ casa, trasferta, precedenti }, i) => {
    const b = el('button', { type: 'button', textContent: 'In campo' });
    b.addEventListener('click', () => { panels.close(); show(i); go(3); });
    return el('article', { className: 'panel-match' }, el('h3', {}, el('span', { textContent: casa.squadra }), el('i', { textContent: 'vs' }), el('span', { textContent: trasferta.squadra })),
      el('p', { textContent: [`${casa.chi} (${casa.modulo}) e ${trasferta.chi} (${trasferta.modulo})`, ...precedenti.map((p) => `andata ${p.casa} – ${p.trasferta} ${p.risultato}`)].join(', ') }), b);
  }));
}

/** E se finisse così? Si sceglie un segno per sfida: la classifica e i fasci di luce si muovono. */
const signs = {};
function projection(panels) {
  const rows = el('tbody');
  const draw = () => {
    const next = whatIf(data.classifica, data.partite, signs);
    tower.beams.set(next);
    rows.replaceChildren(...next.map((r, i) => {
      const move = el('td', { className: r.passo > 0 ? 'up' : r.passo < 0 ? 'down' : '', textContent: r.passo > 0 ? `▲ ${r.passo}` : r.passo < 0 ? `▼ ${-r.passo}` : '=' });
      move.ariaLabel = r.passo > 0 ? `sale di ${r.passo}` : r.passo < 0 ? `scende di ${-r.passo}` : 'stesso posto';
      return el('tr', {}, el('td', { textContent: i + 1 }), el('th', { scope: 'row', textContent: r.squadra }, el('small', { textContent: r.chi })), el('td', { textContent: r.guadagno === undefined ? '' : `+${r.guadagno}` }), el('td', {}, el('b', { textContent: r.punti })), move);
    }));
  };
  const picks = data.partite.map(({ casa, trasferta }) => {
    const buttons = ['1', 'X', '2'].map((s) => {
      const b = el('button', { type: 'button', textContent: s, ariaLabel: { 1: `Vince ${casa.squadra}`, X: 'Pareggio', 2: `Vince ${trasferta.squadra}` }[s] });
      b.setAttribute('aria-pressed', signs[casa.squadra] === s);
      b.addEventListener('click', () => {
        signs[casa.squadra] = signs[casa.squadra] === s ? undefined : s;
        buttons.forEach((q) => q.setAttribute('aria-pressed', q.textContent === signs[casa.squadra]));
        draw();
      });
      return b;
    });
    return el('li', {}, el('span', { textContent: casa.chi }), el('div', { role: 'group', ariaLabel: `${casa.squadra} – ${trasferta.squadra}` }, ...buttons), el('span', { textContent: trasferta.chi }));
  });
  draw();
  panels.show('E se finisse così?', 'projection', el('ul', { className: 'picks' }, ...picks),
    el('div', { className: 'panel-scroll' }, el('table', {}, el('thead', {}, el('tr', {}, ...['#', 'Squadra', '', 'Pt', ''].map((textContent) => el('th', { scope: 'col', textContent })))), rows)),
    el('p', { className: 'tab-note', textContent: 'A pari punti contano i fantapunti fatti finora.' }));
}

// --- il tiro a colpo di dito: si tira indietro la pedina come una fionda ---
const TRIES = ROUNDS.length;
const VERDICT = { gol: 'GOL!', parata: 'Parata!', muro: 'Sulla difesa.', palo: 'Palo!', fuori: 'Fuori.', corto: 'Troppo piano.' };
const SPOT_BALL = -FIELD.x + GOAL.d; // dove sta la palla: 12 metri dalla porta di sinistra

function startGame(look) {
  const set = arena.set;
  const home = set.filter((p) => p.side === 0);
  const striker = set.filter((p) => p.side === 1 && p.player.ruolo === 'A').sort((a, b) => b.player.prob - a.player.prob)[0];
  game = { set, striker, keeper: home[0], defence: home.filter((p) => p.player.ruolo === 'D').slice(0, 3), n: 0, goals: 0, shot: null, wait: 0, t: 0 };
  look('tiro', () => document.body.classList.add('playing'));
  round();
}
function round() {
  const { wall } = ROUNDS[game.n];
  game.shot = newShot(ROUNDS[game.n]);
  game.wait = 0;
  aim(0, 0);
  arena.stage([game.striker, game.keeper, ...game.defence.slice(0, wall.length)]);
  $('#flick-score').textContent = `Tiro ${game.n + 1} di ${TRIES} · ${game.goals} gol`;
  $('#flick-says').textContent = game.n ? 'Tira indietro e lascia.' : `Calcia ${game.striker.player.nome}: trascina indietro la pedina e lascia. I puntini dicono dove va la palla.`;
}
/** Gira la pedina attorno alla palla e disegna dove andrebbe. Senza forza non disegna niente. */
function aim(angle, power) {
  aimAt(game.shot, angle);
  game.power = power;
  arena.trail(power > 0.1 ? preview(game.shot, power).map(([d, s]) => [SPOT_BALL - d, -s]) : [], power);
}
function shoot() {
  flick(game.shot, game.power);
  arena.trail([]);
  $('#flick-says').textContent = '';
}
function stopGame() {
  if (!game) return;
  game = null;
  arena.stage(null);
  arena.trail([]);
  document.body.classList.remove('playing');
  $('#panel').dispatchEvent(new Event('close')); // la stanza torna all'inquadratura larga
}
function playGame(dt) {
  const { shot, striker, keeper, defence } = game;
  const done = shot.result;
  advance(shot, dt, game.t);
  game.t += dt;
  const put = (p, d, s, turn) => { p.o.position.set(SPOT_BALL - d, 0, -s); p.m.rotation.set(0, turn, 0); };
  put(striker, shot.puck.d, shot.puck.s, -Math.PI / 2 - shot.aim);
  if (!shot.moving) striker.o.position.x += game.power * 0.9; // si carica, come una molla
  put(keeper, GOAL.d - 0.7, shot.keeper, Math.PI / 2);
  shot.wall.forEach(([d, s], i) => put(defence[i], d, s, Math.PI / 2));
  arena.ball.position.set(SPOT_BALL - shot.ball.d, BALL * 1.1, -shot.ball.s);
  arena.ball.rotation.z += (shot.ball.vd * dt) / BALL;
  if (shot.result && !done) {
    const goal = shot.result === 'gol';
    if (goal) { game.goals++; arena.flare(); cheer(); } else groan();
    $('#flick-says').textContent = VERDICT[shot.result];
    $('#flick-score').textContent = `Tiro ${game.n + 1} di ${TRIES} · ${game.goals} gol`;
    game.wait = 1.7;
  }
  if (game.wait && (game.wait -= dt) <= 0) {
    if (++game.n < TRIES) return round();
    const best = Math.max(game.goals, Number(localStorage.getItem('stadio-tiro') ?? 0));
    localStorage.setItem('stadio-tiro', best);
    game.wait = 0;
    $('#flick-says').textContent = `Finita: ${game.goals} gol su ${TRIES}. Il tuo record è ${best}.`;
    game.over = true;
  }
}
/** Il dito: più si tira indietro, più è forte; di lato si mira, dalla parte opposta come con una fionda. */
function bindFlick() {
  const pad = $('#flick');
  let from = null;
  const ready = () => game && !game.over && !game.shot.moving;
  pad.addEventListener('pointerdown', (e) => {
    if (from || e.button || e.target.closest('button') || !ready()) return;
    from = { id: e.pointerId, x: e.clientX, y: e.clientY };
    pad.setPointerCapture(e.pointerId);
  });
  pad.addEventListener('pointermove', (e) => {
    if (e.pointerId !== from?.id || !ready()) return;
    const [x, y] = [e.clientX - from.x, e.clientY - from.y];
    const full = Math.min(170, innerHeight * 0.2);
    // la porta è larga una trentina di gradi: di lato ci si muove con calma, o basterebbe un pixel per sbagliare. In avanti si annulla.
    aim(Math.max(-0.45, Math.min(0.45, (-x / full) * 0.3)), y < 8 ? 0 : Math.min(1, y / full));
  });
  const release = (e) => {
    if (e.pointerId !== from?.id) return;
    from = null;
    if (!ready()) return;
    if (e.type === 'pointerup' && game.power > 0.1) shoot();
    else aim(0, 0);
  };
  pad.addEventListener('pointerup', release);
  pad.addEventListener('pointercancel', release);
  $('#flick-stop').addEventListener('click', stopGame);
  $('#flick-again').addEventListener('click', (e) => { e.currentTarget.blur(); /* o Spazio ricomincerebbe invece di calciare */ Object.assign(game, { n: 0, goals: 0, over: false }); round(); });
  addEventListener('keydown', (e) => { // da tastiera: frecce per mira e forza, Spazio per calciare
    if (!game) return;
    if (e.key === 'Escape') return stopGame();
    const turn = { ArrowLeft: [-0.02, 0], ArrowRight: [0.02, 0], ArrowUp: [0, 0.1], ArrowDown: [0, -0.1], ' ': [0, 0] }[e.key];
    if (!turn || !ready() || e.target.closest?.('#flick button')) return;
    e.preventDefault();
    aim(Math.max(-0.45, Math.min(0.45, game.shot.aim + turn[0])), Math.max(0.2, Math.min(1, (game.power || 0.7) + turn[1])));
    if (e.key === ' ') shoot();
  });
}

openRoom({
  music: 'stadio', background: 0x0d1533, sun: 0xfff2dc, light: 0.84,
  build(scene, studio, sun) {
    everything = studio;
    data = studio.stadio;
    if (!data?.partite?.length) throw new Error('Lo stadio è chiuso: non ci sono partite in programma');
    scene.fog = null;
    skyDome(scene, 0, 0, -60, [[0, '#070b20'], [0.3, '#0f1a42'], [0.44, '#27336b'], [0.5, '#5a4b7c'], [0.53, '#1c2447'], [1, '#131a35']]);
    const table = spotsFor(data.partite.length).findIndex((s) => s.place === 2);
    yard = buildForecourt(scene, data, data.partite[table] ? cast(data, table).map(([, g, k]) => [SPOT[2].at[k][0] - PRESS.x, g.nome]) : []);
    arena = buildArena(scene, data);
    tower = buildTower(scene, data);
    sun.shadow.mapSize.setScalar(Math.min(innerWidth, innerHeight) < 700 ? 2048 : 4096);
    Object.assign(sun.shadow.camera, { left: -27, right: 27, top: 24, bottom: -20, far: 80 });
    scene.add(sun.target);

    const bar = $('.fixtures');
    bar.replaceChildren(...data.partite.map(({ casa, trasferta }, i) => {
      const b = el('button', { type: 'button' }, el('i'), `${casa.chi} – ${trasferta.chi}`, el('i'));
      b.children[0].style.background = casa.colori[0];
      b.children[1].style.background = trasferta.colori[0];
      b.addEventListener('click', () => { if (!game) show(i); });
      return b;
    }));
    show(0);
    bindFlick();
    if (location.hostname === 'localhost') window.stadio = { arena, get game() { return game; }, show }; // per provarlo

    const spots = [
      ['manifesto', v(7.6, 3.4, -6.4), 2.2, 3],
      ['menu', v(TRUCK.x + 0.6, 2.4, TRUCK.z + 1.5), 3.4, 1.7],
      ['muro', v(6.6, 2.8, -18.6), 2.3, 1.1],
      ['ingresso', v(0, 3, -14.5), 2.5, 2.6],
      ['torre', v(TOP.x, 3.2, TOP.z + 4.3), 1.8, 3],
      ['casa', v(-9.8, 3.6, -45.4), 4.6, 1],
      ['trasferta', v(9.8, 3.6, -45.4), 4.6, 1],
      ['lavagna', v(-10.6, 2.7, -37.2), 2.2, 1.5],
      ['stampa', v(7.3, 5.25, -35.9), 2.3, 0.6],
      ['domanda', v(PRESS.x, 1.3, -27.6), 0.5, 1],
      ['uscita', v(0, 2.4, -50), 1.6, 1.8],
      ['tabellone', v(0, 20.6, Z - 37), 9, 3],
      ['tiro', v(-FIELD.x + 0.5, 1.8, Z), 1.6, 2.4],
      ['tamburo', v(-9, CURVA.y + 1, CURVA.z), 1.7, 1.1],
      ['fumogeni', v(9.4, CURVA.y + 0.8, CURVA.z), 1.1, 0.9],
      ['cartoncini', v(0, 10.4, Z - 28), 15, 4],
      ['cannocchiale', v(TOP.x - 2.4, TOP.y + 1.5, TOP.z - 2.2), 0.9, 1.2],
      ['fari', v(TOP.x + 0.4, TOP.y + 0.8, TOP.z + 2.9), 1.1, 0.7],
      ...Array.from({ length: 22 }, (_, i) => ['pedina', v(0, 1.6, Z), 0.9, 1.7, i]),
    ];
    const pieces = spots.filter(([id]) => id === 'pedina');
    let before = 0;
    return { spots, shots, update(t, camera, actors, here) {
      const dt = Math.min(0.05, t - before);
      before = t;
      if (here !== place) {
        place = here;
        document.body.dataset.place = here;
      }
      const flying = document.body.classList.contains('flying');
      const zone = ZONES[flying ? 3 : here];
      sun.target.position.set(...zone);
      sun.position.set(zone[0] - 10, zone[1] + 24, zone[2] + 17);
      yard.update(t, flying ? 0 : here);
      arena.update(t, flying ? 3 : here);
      tower.update(t, here);
      if (game) playGame(still ? 1 / 60 : dt);
      arena.set.forEach((p, i) => pieces[i][1].set(p.o.position.x, 1.9, Z + p.o.position.z));
    } };
  },
  view: { fov: 42, drift: 1.3, far: 900,
    places: [
      { pos: v(0, 5, 17.5), look: v(0, 4.9 + UP, -6), reach: 19, from: { pos: v(-30, 30, 34), look: v(0, 16, -60) } },
      { pos: v(0, 4, -20.5), look: v(0, 3.35 + UP * 0.5, -42), reach: 14, depth: 20, drift: 1, route: { pos: [v(0, 3.2, 2), v(0, 2.9, -11)], look: [v(0, 3, -16), v(0, 3, -36)] } },
      { pos: v(PRESS.x, 4.3, -20.2), look: v(PRESS.x, 2.9 + UP * 0.5, -35), reach: 10, depth: 13, drift: 1, route: { pos: [v(1.5, 3.1, -23), v(8, 3.1, -27.5), v(17.5, 3.1, -28.8)], look: [v(6, 3, -34), v(17, 3, -29), v(30, 2.8, -33)] } },
      { pos: v(0, 17 + UP * 4, Z + 29.5), look: v(0, 1.2, Z - 2), reach: 25, depth: 30, drift: 2, route: { pos: [v(0, 2.9, -36), v(0, 2.9, -56), v(0, 9, -56)], look: [v(0, 2.8, -60), v(0, 4, -90), v(0, 3, -84)] } },
      { pos: v(0, 8.6, Z + 9), look: v(0, 9.9, CURVA.z), reach: 17, depth: 28, route: { pos: [v(9, 12, Z + 18)], look: [v(0, 5, Z - 10)] } },
      { pos: v(TOP.x - 5, TOP.y + 7.4, TOP.z + 18.5), look: v(TOP.x - 7.5, TOP.y + 2.5, TOP.z - 3), reach: 16, depth: 24, drift: 2.4, route: { pos: [v(-6, 22, Z + 20), v(4, 46, -26)], look: [v(0, 8, Z), v(0, 20, Z)] } },
    ] },
  people({ stadio, frasi }) {
    if (!stadio) return [];
    const scene = stadio.partite.flatMap(({ dialoghi }, i) => {
      const spot = spotsFor(stadio.partite.length)[i];
      if (!spot) return [];
      return cast(stadio, i).map(([id, g, k]) => {
        const [x, z] = spot.at[k];
        const portrait = typeof g.ritratto === 'string' ? g.ritratto : g.ritratto?.reduce((o, key) => o?.[key], everything)?.ritratto;
        return { id, name: `${g.nome} · ${g.ruolo}`, color: g.color, lines: g.frasi, scripts: dialoghi, portrait, place: spot.place, x, y: spot.y, z, turn: (k > 1 ? -1 : 1) * (spot.place === 2 ? 0.25 : 0.55), look: numbers(g.look) };
      });
    });
    const seer = CAST[ORACLE];
    return [...scene, { id: ORACLE, name: seer.name, color: seer.color, portrait: seer.portrait, lines: frasi?.[ORACLE] ?? [], place: 5, x: TOP.x + 2.3, y: TOP.y, z: TOP.z - 0.4, turn: -0.35, look: { ...seer.look, standing: true } }];
  },
  chatter: ({ stadio }) => stadio?.partite.flatMap((p, i) => (spotsFor(stadio.partite.length)[i] ? p.nuvolette : [])) ?? [],
  objects: ({ stadio, prossima, leoni, frasi }, { panels, look, go, converse }) => {
    if (!stadio) return {};
    const questions = stadio.partite[spotsFor(stadio.partite.length).findIndex((s) => s.place === 2)]?.domande ?? [];
    const thing = (place, label, open) => ({ place, label, ready: true, open });
    const piece = (i = 0) => {
      const { o } = arena.set[i];
      const [x, z] = [o.position.x, Z + o.position.z];
      shots.pedina.pos.set(x, 4.2, z + 9);
      shots.pedina.look.set(x, 1.5, z);
      look('pedina', () => card(panels, i, piece));
    };
    const dressing = (side) => look(side, () => panels.show('Nello spogliatoio', 'dressing', roster(data.partite[match][side]), estimate()));
    return {
      manifesto: thing(0, `Le sfide della giornata ${stadio.giornata}`, () => look('manifesto', () => fixtures(panels, go))),
      menu: thing(0, 'Il furgone dei panini', () => look('menu', () => panels.menu(stadio.menu))),
      muro: thing(0, 'Gli annunci', () => look('muro', () => panels.cards('Gli annunci', 'posters', stadio.muro))),
      ingresso: thing(0, 'Entra nel tunnel', () => go(1)),
      torre: thing(0, 'Sali sulla torre', () => go(5)),
      casa: thing(1, () => `Lo spogliatoio: ${data.partite[match].casa.squadra}`, () => dressing('casa')),
      trasferta: thing(1, () => `Lo spogliatoio: ${data.partite[match].trasferta.squadra}`, () => dressing('trasferta')),
      lavagna: thing(1, 'La lavagna: squadre a confronto', () => look('lavagna', () => versus(panels))),
      stampa: thing(1, 'La sala stampa', () => go(2)),
      uscita: thing(1, 'Entra in campo', () => go(3)),
      ...(questions.length && { domanda: thing(2, 'Fai una domanda', () => look('domanda', () => ask(panels, questions, converse))) }),
      campo: thing(2, 'Entra in campo', () => go(3)),
      pedina: thing(3, (i) => `${arena.set[i].player.nome}, ${arena.set[i].player.prob}%`, piece),
      tiro: thing(3, 'Tira in porta', () => startGame(look)),
      tabellone: thing(3, 'Squadre a confronto', () => look('tabellone', () => versus(panels))),
      tamburo: thing(4, 'Fai partire il coro', chant),
      fumogeni: thing(4, 'Accendi i fumogeni', () => arena.flare()),
      cartoncini: thing(4, 'La prossima coreografia', () => arena.turnCards()),
      cannocchiale: thing(5, 'E se finisse così?', () => look('cannocchiale', () => projection(panels))),
      fari: thing(5, 'La prossima sfida in campo', () => show((match + 1) % data.partite.length)),
      pronostici: thing(5, 'I pronostici', () => panels.oracle({ who: CAST[ORACLE], says: frasi?.[ORACLE]?.[0] ?? '', prossima, leoni })),
    };
  },
});
