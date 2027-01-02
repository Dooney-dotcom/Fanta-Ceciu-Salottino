// Il tiro a colpo di dito: solo conti, niente three. Si prova con node test/flick.test.mjs.
// Coordinate in metri: d = distanza verso la porta (0 = dove sta la palla), s = di lato. Tutto è tondo, visto dall'alto.
export const GOAL = { d: 12, half: 3.2 };
export const BALL = 0.42;
export const PUCK = 0.95;
const RUN = 2.6; // la rincorsa: quanto sta dietro alla palla chi calcia
const DRAG = { puck: 1.9, ball: 0.62 }; // quanto frena il panno, al secondo
const MAX_SPEED = 21;
const STEP = 1 / 240;

/** I cinque tiri: difensori fermi [[d, s]] e quanto è svelto il portiere. Un corridoio verso la porta c'è sempre (lo controlla il test). */
export const ROUNDS = [
  { wall: [], pace: 1 },
  { wall: [[8, 1.6]], pace: 1.15 },
  { wall: [[7.5, -2.6], [8.5, 2.4]], pace: 1.3 },
  { wall: [[6.5, -2.6], [8.8, 1.5]], pace: 1.45 },
  { wall: [[6.2, -2.5], [8.8, 1.1], [5.5, 3.4]], pace: 1.6 },
];
export const newShot = ({ wall, pace }) => aimAt({ puck: {}, ball: { d: 0, s: 0, vd: 0, vs: 0 }, wall, pace, keeper: 0, moving: false, t: 0, result: null }, 0);

/** Si mira girando attorno alla palla: la pedina le sta sempre dietro, così la palla parte dove si mira. aim in radianti, 0 = dritto, positivo = a destra. */
export function aimAt(shot, aim) {
  Object.assign(shot, { aim, puck: { d: -Math.cos(aim) * RUN, s: -Math.sin(aim) * RUN, vd: 0, vs: 0 } });
  return shot;
}

/** Calcia dove si sta mirando, con power da 0 a 1. */
export function flick(shot, power) {
  const v = MAX_SPEED * Math.min(1, Math.max(0.15, power));
  Object.assign(shot.puck, { vd: Math.cos(shot.aim) * v, vs: Math.sin(shot.aim) * v });
  shot.moving = true;
  shot.t = 0;
}

/** Dove passerebbe la palla con questa forza, portiere a parte: [[d, s]], fino alla porta, al primo che tocca o a dove si ferma. */
export function preview(shot, power) {
  const ghost = { ...shot, puck: { ...shot.puck }, ball: { ...shot.ball }, ghost: true };
  flick(ghost, power);
  const path = [];
  while (!ghost.result && !ghost.last) {
    advance(ghost, 1 / 60, 0);
    path.push([ghost.ball.d, ghost.ball.s]);
  }
  return path;
}

export const keeperAt = (time, pace = 1) => Math.sin(time * pace) * 2;

/** Rimbalzo di a su b, se si toccano. massB infinita = b non si sposta. */
function bounce(a, b, reach, massA, massB, spring) {
  const [dd, ds] = [b.d - a.d, b.s - a.s];
  const gap = Math.hypot(dd, ds);
  if (gap >= reach || !gap) return false;
  const [nd, ns] = [dd / gap, ds / gap];
  a.d = b.d - nd * reach;
  a.s = b.s - ns * reach;
  const closing = (a.vd - (b.vd ?? 0)) * nd + (a.vs - (b.vs ?? 0)) * ns;
  if (closing <= 0) return false;
  const push = ((1 + spring) * closing) / (1 / massA + 1 / massB);
  a.vd -= (push / massA) * nd;
  a.vs -= (push / massA) * ns;
  if (Number.isFinite(massB)) { b.vd += (push / massB) * nd; b.vs += (push / massB) * ns; }
  return true;
}

/** Fa passare dt secondi. time = l'orologio del portiere. Quando si sa com'è andata shot.result è 'gol', 'parata', 'muro', 'palo', 'fuori' o 'corto'; poi le cose continuano a muoversi finché si fermano. */
export function advance(shot, dt, time) {
  for (let left = dt; left > 1e-9; left -= STEP) {
    const h = Math.min(STEP, left);
    shot.keeper = keeperAt(time + dt - left, shot.pace);
    if (!shot.moving) continue;
    const { puck, ball } = shot;
    shot.t += h;
    for (const [o, drag] of [[puck, DRAG.puck], [ball, DRAG.ball]]) {
      o.d += o.vd * h;
      o.s += o.vs * h;
      const k = Math.exp(-drag * h);
      o.vd *= k;
      o.vs *= k;
    }
    if (shot.result === 'gol') { // in rete: la palla resta lì dentro
      if (ball.d > GOAL.d + 1.3) Object.assign(ball, { d: GOAL.d + 1.3, vd: 0, vs: ball.vs * 0.9 });
      ball.s = Math.max(BALL - GOAL.half, Math.min(GOAL.half - BALL, ball.s));
    } else bounce(puck, ball, PUCK + BALL, 2.4, 1, 0.75);
    for (const [d, s] of shot.wall) {
      if (bounce(ball, { d, s }, PUCK + BALL, 1, Infinity, 0.45)) shot.last = 'muro';
      bounce(puck, { d, s }, PUCK * 2, 1, Infinity, 0.2);
    }
    const keeper = { d: GOAL.d - 0.7, s: shot.keeper };
    if (!shot.ghost && shot.result !== 'gol') {
      if (bounce(ball, keeper, PUCK + BALL, 1, Infinity, 0.4)) shot.last = 'parata';
      bounce(puck, keeper, PUCK * 2, 1, Infinity, 0.2);
    }
    for (const side of [-1, 1]) if (bounce(ball, { d: GOAL.d, s: side * GOAL.half }, 0.12 + BALL, 1, Infinity, 0.6)) shot.last = 'palo';
    if (shot.result) continue;
    const wide = Math.abs(ball.s) > GOAL.half;
    if (ball.d > GOAL.d + BALL) shot.result = wide ? 'fuori' : 'gol';
    else if (Math.abs(ball.s) > 11) shot.result = shot.last ?? 'fuori';
    else if (shot.t > 0.5 && (Math.hypot(ball.vd, ball.vs) < 0.35 || ball.vd < -0.2) && (shot.last || Math.hypot(puck.vd, puck.vs) < 1.5)) shot.result = shot.last ?? 'corto';
    else if (shot.t > 9) shot.result = shot.last ?? 'corto';
  }
  return shot.result;
}
