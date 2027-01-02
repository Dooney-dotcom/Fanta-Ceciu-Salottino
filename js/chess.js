// Gli scacchi contro il presidente: regole vere, mosse vere, e un avversario che vince sempre. Solo conti, niente pagina: si prova con node test/chess.test.mjs.
// Caselle da 0 (a8, in alto a sinistra) a 63 (h1). Maiuscole = il bianco (chi visita), minuscole = il nero (il presidente).
const START = 'rnbqkbnrpppppppp................................PPPPPPPPRNBQKBNR';
export const VALUE = { p: 100, n: 320, b: 330, r: 500, q: 900, k: 0 };
const STRAIGHT = [[0, 1], [0, -1], [1, 0], [-1, 0]];
const SLANTED = [[1, 1], [1, -1], [-1, 1], [-1, -1]];
const ROYAL = [...STRAIGHT, ...SLANTED];
const JUMPS = [[1, 2], [2, 1], [-1, 2], [-2, 1], [1, -2], [2, -1], [-1, -2], [-2, -1]];
const SLIDES = { r: STRAIGHT, b: SLANTED, q: ROYAL };

export const isWhite = (p) => p !== '.' && p < 'a';
const mine = (p, white) => p !== '.' && isWhite(p) === white;
const on = (r, c) => r >= 0 && r < 8 && c >= 0 && c < 8;

/** Una partita: { board, white (tocca al bianco?), castle ('KQkq', quello che resta), ep (casella della presa al varco, o -1) }. */
export const newGame = () => ({ board: [...START], white: true, castle: 'KQkq', ep: -1 });

/** La casella sq è sotto tiro di white? */
function attacked(board, sq, white) {
  const [r, c] = [sq >> 3, sq & 7];
  const at = (y, x) => (on(y, x) && mine(board[y * 8 + x], white) ? board[y * 8 + x].toLowerCase() : '');
  for (const s of [-1, 1]) if (at(r + (white ? 1 : -1), c + s) === 'p') return true;
  if (JUMPS.some(([y, x]) => at(r + y, c + x) === 'n') || ROYAL.some(([y, x]) => at(r + y, c + x) === 'k')) return true;
  return ROYAL.some(([y, x]) => {
    for (let k = 1; on(r + y * k, c + x * k); k++) {
      const p = board[(r + y * k) * 8 + c + x * k];
      if (p !== '.') return mine(p, white) && !!SLIDES[p.toLowerCase()]?.some(([a, b]) => a === y && b === x);
    }
    return false;
  });
}
export const inCheck = ({ board }, white) => attacked(board, board.indexOf(white ? 'K' : 'k'), !white);

/** Mosse senza guardare se il re resta sotto tiro: [{ from, to, promo, ep, castle }]. */
function pseudo({ board, white, castle, ep }) {
  const out = [];
  board.forEach((piece, from) => {
    if (!mine(piece, white)) return;
    const kind = piece.toLowerCase();
    const [r, c] = [from >> 3, from & 7];
    if (kind === 'p') {
      const d = white ? -1 : 1;
      const push = (to, extra) => out.push({ from, to, ...(to >> 3 === (white ? 0 : 7) && { promo: true }), ...extra });
      if (board[from + d * 8] === '.') {
        push(from + d * 8);
        if (r === (white ? 6 : 1) && board[from + d * 16] === '.') push(from + d * 16);
      }
      for (const s of [-1, 1]) if (on(r + d, c + s)) {
        const to = (r + d) * 8 + c + s;
        if (mine(board[to], !white)) push(to);
        else if (to === ep) push(to, { ep: true });
      }
      return;
    }
    for (const [y, x] of kind === 'n' ? JUMPS : SLIDES[kind] ?? ROYAL) {
      for (let k = 1; on(r + y * k, c + x * k); k++) {
        const to = (r + y * k) * 8 + c + x * k;
        if (!mine(board[to], white)) out.push({ from, to });
        if (board[to] !== '.' || !SLIDES[kind]) break;
      }
    }
    if (kind !== 'k') return;
    for (const [side, rook, free, path] of [['k', 3, [1, 2], [0, 1, 2]], ['q', -4, [-1, -2, -3], [0, -1, -2]]]) {
      if (!castle.includes(white ? side.toUpperCase() : side) || board[from + rook]?.toLowerCase() !== 'r' || !mine(board[from + rook], white)) continue;
      if (free.every((d) => board[from + d] === '.') && path.every((d) => !attacked(board, from + d, !white))) out.push({ from, to: from + (side === 'k' ? 2 : -2), castle: side });
    }
  });
  return out;
}

/** La partita dopo la mossa. I pedoni arrivati in fondo diventano donne. */
export function play({ board, white, castle }, m) {
  const next = [...board];
  const piece = board[m.from];
  next[m.to] = m.promo ? (white ? 'Q' : 'q') : piece;
  next[m.from] = '.';
  if (m.ep) next[m.to + (white ? 8 : -8)] = '.';
  if (m.castle) {
    const [a, b] = m.castle === 'k' ? [m.to + 1, m.to - 1] : [m.to - 2, m.to + 1];
    next[b] = next[a];
    next[a] = '.';
  }
  const lost = { 0: 'q', 4: 'kq', 7: 'k', 56: 'Q', 60: 'KQ', 63: 'K' };
  const gone = (lost[m.from] ?? '') + (lost[m.to] ?? '');
  const double = piece.toLowerCase() === 'p' && Math.abs(m.to - m.from) === 16;
  return { board: next, white: !white, castle: [...castle].filter((k) => !gone.includes(k)).join(''), ep: double ? (m.from + m.to) / 2 : -1 };
}
export const moves = (game) => pseudo(game).filter((m) => !inCheck(play(game, m), game.white));

// --- come gioca il presidente ---
const centre = (sq) => 7 - Math.abs((sq >> 3) - 3.5) - Math.abs((sq & 7) - 3.5);
const score = ({ board }) => board.reduce((s, p, sq) => { // positivo = sta meglio il nero
  if (p === '.') return s;
  const kind = p.toLowerCase();
  const advance = kind === 'p' ? (isWhite(p) ? 6 - (sq >> 3) : (sq >> 3) - 1) * 6 : 0;
  return s + (isWhite(p) ? -1 : 1) * (VALUE[kind] + advance + (kind === 'k' ? 0 : centre(sq) * 4));
}, 0);
const worth = (game, m) => (game.board[m.to] === '.' ? 0 : VALUE[game.board[m.to].toLowerCase()] * 10 - VALUE[game.board[m.from].toLowerCase()]) + (m.promo ? 9000 : 0);
const sorted = (game, list) => list.map((m) => [worth(game, m), m]).sort((a, b) => b[0] - a[0]).map(([, m]) => m);
function search(game, depth, low, high) { // negamax: quanto sta bene chi deve muovere
  if (!depth) return score(game) * (game.white ? -1 : 1);
  let any = false;
  for (const m of sorted(game, pseudo(game))) {
    const next = play(game, m);
    if (inCheck(next, game.white)) continue;
    any = true;
    low = Math.max(low, -search(next, depth - 1, -high, -low));
    if (low >= high) return low;
  }
  return any ? low : inCheck(game, game.white) ? -1e6 - depth : 0;
}
/** La mossa migliore per chi deve muovere, o undefined se non ce ne sono. */
export function think(game, depth = 3) {
  let [best, top] = [undefined, -Infinity];
  for (const m of sorted(game, moves(game))) {
    const s = -search(play(game, m), depth - 1, -Infinity, -top);
    if (s > top) [best, top] = [m, s];
  }
  return best;
}

// --- e perché vince sempre ---
const FIRST = 7; // dalla settima mossa, ogni tanto succede qualcosa a un pezzo del bianco
const EVERY = 3;
const LAST = 40; // oltre non si va: c'è una call
/**
 * Dopo la mossa n del bianco. Ritorna { game, move, gone, end }: la mossa del nero, la casella di un pezzo del bianco sparito con una scusa, e com'è finita:
 * 'matto' (dato dal nero), 'girata' (il bianco ha dato matto: si gira la scacchiera), 'patta', 'solo' (al bianco è rimasto il re), 'tempo'. Il bianco non vince mai.
 */
export function answer(game, n, depth) {
  if (!moves(game).length) {
    if (!inCheck(game, false)) return { game, end: 'patta' };
    const swap = (p) => (isWhite(p) ? p.toLowerCase() : p.toUpperCase());
    return { game: { ...game, board: game.board.map(swap).reverse(), white: true }, end: 'girata' };
  }
  let gone;
  if (n >= FIRST && (n - FIRST) % EVERY === 0) {
    const without = (sq) => ({ ...game, board: game.board.with(sq, '.') });
    gone = game.board.map((p, sq) => [isWhite(p) ? VALUE[p.toLowerCase()] : 0, sq]).filter(([v]) => v).sort((a, b) => b[0] - a[0])[0]?.[1];
    if (gone !== undefined) game = without(gone);
  }
  const move = think(game, depth);
  if (!move) return { game, gone, end: 'patta' };
  const after = play(game, move);
  const left = after.board.filter((p) => isWhite(p)).length;
  const end = !moves(after).length ? (inCheck(after, true) ? 'matto' : 'patta') : left === 1 ? 'solo' : n >= LAST ? 'tempo' : undefined;
  return { game: after, move, gone, end };
}
