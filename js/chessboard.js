import { answer, inCheck, isWhite, moves, newGame, play } from './chess.js';
import { el } from './panels.js';

// La scacchiera su cui si sfida il presidente (js/chess ha le regole, e il motivo per cui non si vince). Testi da "studio", alla voce "vetta" → "scacchi":
// { apertura, pensa, mosse: [], mangia: [], scacco: [], scuse: [], finali: { matto, girata, patta, solo, tempo, resa } }
const GLYPH = { k: '♚', q: '♛', r: '♜', b: '♝', n: '♞', p: '♟' };
const THE = { q: 'la donna', r: 'la torre', b: "l'alfiere", n: 'il cavallo', p: 'il pedone' };
const NAME = { k: 're', q: 'donna', r: 'torre', b: 'alfiere', n: 'cavallo', p: 'pedone' };
const KEY = 'scacchi'; // in localStorage: quante ne ha vinte lui
export const wins = () => Number(localStorage.getItem(KEY)) || 0;
const square = (sq) => `${'abcdefgh'[sq & 7]}${8 - (sq >> 3)}`;

/** Le frasi di un mazzo, una dopo l'altra a partire da una a caso. */
const deck = (lines) => { let i = Math.floor(Math.random() * lines.length); return () => lines[i++ % lines.length]; };

/** who = { nome, ritratto }. onMove(board) = la posizione (o il punteggio) è cambiata. Ritorna gli elementi da mettere nella schermata. */
export function chessBoard(testi, who, onMove = () => {}) {
  const say = Object.fromEntries(['mosse', 'mangia', 'scacco', 'scuse'].map((k) => [k, deck(testi[k])]));
  const says = el('p', { role: 'status' });
  const score = el('p', { className: 'chess-score' });
  const grid = el('div', { className: 'chess-board', role: 'group', ariaLabel: 'Scacchiera: tu hai i bianchi' });
  const again = el('button', { type: 'button' });
  const squares = Array.from({ length: 64 }, (_, sq) => {
    const b = el('button', { type: 'button', className: ((sq >> 3) + sq) % 2 ? 'dark' : '' });
    b.addEventListener('click', () => press(sq));
    return b;
  });
  grid.append(...squares);

  let game, from, last, gone, over, busy, n, legal;
  function draw() {
    const targets = legal.filter((m) => m.from === from).map((m) => m.to);
    const check = inCheck(game, true) && game.board.indexOf('K');
    squares.forEach((b, sq) => {
      const p = game.board[sq];
      b.textContent = p === '.' ? '' : `${GLYPH[p.toLowerCase()]}\uFE0E`;
      b.dataset.side = p === '.' ? '' : isWhite(p) ? 'w' : 'b';
      b.ariaLabel = `${square(sq)}${p === '.' ? '' : `, ${NAME[p.toLowerCase()]} ${isWhite(p) ? 'bianco' : 'nero'}`}${targets.includes(sq) ? ', ci puoi andare' : ''}`;
      b.ariaPressed = sq === from;
      for (const [name, on] of Object.entries({ from: sq === from, target: targets.includes(sq), last: last?.includes(sq), check: sq === check, gone: sq === gone })) b.classList.toggle(name, !!on);
    });
    score.replaceChildren(`${who.nome} `, el('b', { textContent: `${wins()} – 0` }), ' Tu');
    again.textContent = over ? 'Rivincita' : 'Abbandona';
    onMove(game.board);
  }
  function start() {
    [game, from, last, gone, over, busy, n] = [newGame(), undefined, undefined, undefined, false, false, 0];
    legal = moves(game);
    says.textContent = testi.apertura;
    draw();
  }
  function finish(end) {
    over = true;
    busy = false;
    legal = [];
    from = undefined;
    localStorage.setItem(KEY, wins() + 1);
    says.textContent = testi.finali[end];
    draw();
  }
  function press(sq) {
    if (over || busy) return;
    const move = legal.find((m) => m.from === from && m.to === sq);
    if (!move) {
      from = sq !== from && legal.some((m) => m.from === sq) ? sq : undefined;
      return draw();
    }
    [game, from, last, gone, legal, busy] = [play(game, move), undefined, [move.from, move.to], undefined, [], true];
    n++;
    says.textContent = testi.pensa;
    draw();
    const asked = game; // se intanto abbandona, la risposta non serve più
    setTimeout(() => {
      if (game !== asked || over) return;
      const r = answer(game, n);
      const ate = r.move && asked.board[r.move.to] !== '.' && r.move.to !== r.gone;
      [game, gone, busy] = [r.game, r.gone, false];
      last = r.move && [r.move.from, r.move.to];
      if (r.end) return finish(r.end);
      legal = moves(game);
      says.textContent = gone !== undefined ? say.scuse().replace('{pezzo}', THE[asked.board[gone].toLowerCase()]) : inCheck(game, true) ? say.scacco() : ate ? say.mangia() : say.mosse();
      draw();
    }, 650);
  }
  again.addEventListener('click', () => (over ? start() : finish('resa')));
  start();
  return [el('div', { className: 'chess-says' }, ...(who.ritratto ? [el('img', { src: who.ritratto, alt: '' })] : []), says), grid, el('div', { className: 'chess-bar' }, score, again)];
}
