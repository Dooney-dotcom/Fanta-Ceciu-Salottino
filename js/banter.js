const FIRST_MS = 9000; // quanto si aspetta prima del primo battibecco
const PAUSE_MS = 22000; // e fra uno e l'altro

/**
 * I battibecchi a riposo: ogni tanto due personaggi si parlano in un fumetto, senza spostare la camera.
 * idle() dice se il salotto è tranquillo: appena smette di esserlo il fumetto sparisce. can(battibecco) dice se adesso si può fare.
 */
export function createBanter(bubble, stage, idle, { first = FIRST_MS, pause = PAUSE_MS, can = () => true } = {}) {
  let queue = [];
  let all = [];
  let lines = null; // battibecco in corso
  let at = 0;
  let until = first;

  function say(now) {
    const line = lines[at];
    if (!line) return stop(now);
    bubble.textContent = line.testo;
    bubble.classList.add('on');
    const length = 1400 + line.testo.length * 55;
    until = now + length;
    stage.setChatter(line.chi, lines.find((l) => l.chi !== line.chi)?.chi, length * 0.7);
  }

  function stop(now) {
    if (lines) stage.setChatter(null);
    lines = null;
    until = now + pause;
    bubble.classList.remove('on');
  }

  requestAnimationFrame(function tick(now) {
    requestAnimationFrame(tick);
    if (!all.length || !idle()) {
      if (lines) stop(now);
      until = Math.max(until, now + first);
      return;
    }
    if (now > until) {
      if (lines) at++;
      else {
        if (!queue.length) queue = all.map((l) => [Math.random(), l]).sort((a, b) => a[0] - b[0]).map((p) => p[1]);
        const next = queue.findLastIndex(can);
        if (next < 0) { queue = []; until = now + 1500; return; }
        [lines] = queue.splice(next, 1);
        at = 0;
      }
      say(now);
    }
    if (!lines) return;
    const head = stage.headOf(lines[at].chi);
    const half = bubble.offsetWidth / 2 + 8;
    const x = Math.min(innerWidth - half, Math.max(half, head.x));
    bubble.style.left = `${x}px`;
    bubble.style.top = `${Math.max(bubble.offsetHeight + 70, head.y)}px`;
    bubble.style.setProperty('--tip', `${Math.min(half - 24, Math.max(24 - half, head.x - x))}px`);
  });

  return { set lines(scambi) { all = scambi; } };
}
