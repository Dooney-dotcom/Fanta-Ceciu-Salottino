import * as THREE from 'three';

// I due giochi del cantiere, uguali nel comando: si aspetta il momento e si preme una volta.
// Ognuno riceve ctx = { shoot: () => Promise che si risolve quando si preme, tick: (fn) => fn(t, dt) a ogni frame finché ritorna true, note(testo), view(pos, look) }.

let audio = null;
/** Tonfo o campanella, senza file audio. Si parte sempre da un tocco, quindi il browser lo permette. */
function sound(from, to, length, type = 'sine', peak = 0.4) {
  audio ??= new AudioContext();
  audio.resume();
  const t = audio.currentTime;
  const [o, g] = [audio.createOscillator(), audio.createGain()];
  o.type = type;
  o.frequency.setValueAtTime(from, t);
  o.frequency.exponentialRampToValueAtTime(to, t + length);
  g.gain.setValueAtTime(peak, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + length);
  o.connect(g).connect(audio.destination);
  o.start(t);
  o.stop(t + length);
}
const thud = () => sound(130, 36, 0.4, 'triangle', 0.7);
const ding = () => { sound(660, 660, 0.18, 'triangle', 0.25); setTimeout(() => sound(990, 990, 0.35, 'triangle', 0.25), 110); };
const dull = () => sound(210, 120, 0.22, 'square', 0.1);

/** La gru: il pallone scorre lungo il braccio, si sgancia davanti a una lastra e la butta giù. Finisce quando cadono tutte. */
export async function craneGame({ ball, cal }, texts, { shoot, tick, note, view }, origin) {
  const V = (x, y, z) => new THREE.Vector3(x, y, z).add(origin);
  const X = cal.slabs[1].x;
  view(V(X, 5, 13.5), V(X, 3.9, -3));
  let phase = 0;
  let left = cal.slabs.filter((s) => s.hitAt === null).length;
  let tries = 0;
  note(texts.start);
  while (left) {
    let armed = true;
    const speed = 0.9 + (cal.slabs.length - left) * 0.35; // ogni lastra caduta, la gru si innervosisce
    const slide = tick((t, dt) => {
      phase += dt * speed;
      ball.position.x = X + Math.sin(phase) * 4.6;
      ball.rotation.x = Math.sin(t * 1.4) * 0.03;
      return armed;
    });
    await shoot();
    armed = false;
    await slide;
    tries++;
    // indietro, poi giù sulla lastra
    let k = 0;
    let done = false;
    const slab = cal.slabs.find((s) => s.hitAt === null && Math.abs(s.x - ball.position.x) < 0.95);
    await tick((t, dt) => {
      k += dt / 1.5;
      const swing = k < 0.45 ? -Math.sin((k / 0.45) * Math.PI / 2) * 0.55 : k < 0.62 ? -0.55 + ((k - 0.45) / 0.17) * 0.8 : 0.25 * Math.cos((k - 0.62) * 14) * Math.max(0, 1 - (k - 0.62) / 0.38);
      ball.rotation.x = slab || k < 0.6 ? swing : Math.min(swing, 0.1);
      if (k > 0.58 && !done) {
        done = true;
        if (slab) { slab.hitAt = t; left--; thud(); note(left ? texts.hit[(cal.slabs.length - left - 1) % texts.hit.length] : texts.win); if (!left) setTimeout(ding, 350); } else { dull(); note(texts.miss[tries % texts.miss.length]); }
      }
      return k < 1;
    });
    ball.rotation.x = 0;
  }
  await tick((() => { let s = 0; return (t, dt) => (s += dt) < 1.8; })());
  return tries;
}

/** I rigori: il mirino va da un palo all'altro, il portiere sceglie un lato. Ritorna i gol. */
export async function penaltyGame({ ball, keeper, player }, texts, { shoot, tick, note, view }, parent) {
  const [GX, GZ, SHOTS] = [11.6, 0.2, 5];
  view(new THREE.Vector3(GX, 3.3, 12.6), new THREE.Vector3(GX, 1.4, 0));
  const aim = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.05, 10, 36), new THREE.MeshBasicMaterial({ color: 0xffc62e, toneMapped: false }));
  parent.add(aim);
  const home = { ball: ball.position.clone(), keeper: keeper.position.clone(), player: player.position.clone(), turn: player.rotation.y };
  player.position.set(GX - 2.6, 0, 6); // di lato, per non coprire la porta
  player.rotation.y = Math.PI - 0.45;
  let goals = 0;
  let phase = 0;
  for (let n = 0; n < SHOTS; n++) {
    ball.position.set(GX, 0.24, 5.4);
    keeper.position.set(GX, 0, 0.75);
    keeper.rotation.z = 0;
    let armed = true;
    aim.visible = true;
    note(`${texts.start} ${goals}/${n}`);
    const speed = 1.7 + n * 0.35;
    const sweep = tick((t, dt) => {
      phase += dt * speed;
      aim.position.set(GX + Math.sin(phase) * 2.5, 1 + Math.sin(phase * 1.7) * 0.55, GZ);
      return armed;
    });
    await shoot();
    armed = false;
    await sweep;
    const to = aim.position.clone();
    const side = Math.floor(Math.random() * 3) - 1; // si tuffa a caso, come sempre
    const inside = Math.abs(to.x - GX) < 1.85;
    const saved = inside && Math.abs(to.x - (GX + side * 1.25)) < 0.62;
    sound(180, 70, 0.12, 'triangle', 0.5);
    let k = 0;
    await tick((t, dt) => {
      k = Math.min(1, k + dt / 0.55);
      const reach = saved ? 0.86 : 1.12;
      ball.position.set(GX + (to.x - GX) * Math.min(k, reach), 0.24 + (to.y - 0.24) * k + Math.sin(k * Math.PI) * 0.5, 5.4 + (GZ - (saved ? -0.7 : 0.35) - 5.4) * k);
      ball.rotation.x -= dt * 14;
      const dive = Math.min(1, Math.max(0, k - 0.2) / 0.6);
      keeper.position.set(GX + side * 1.25 * dive, Math.sin(dive * Math.PI) * 0.4, 0.75);
      keeper.rotation.z = -side * dive * 1.1;
      return k < 1;
    });
    if (inside && !saved) { goals++; ding(); } else dull();
    note(inside ? (saved ? texts.saved : texts.goal) : texts.out);
    let s = 0;
    await tick((t, dt) => { s += dt; ball.position.y = Math.max(0.24, ball.position.y - dt * 3); return s < 1; });
  }
  aim.removeFromParent();
  ball.position.copy(home.ball);
  keeper.position.copy(home.keeper);
  keeper.rotation.z = 0;
  player.position.copy(home.player);
  player.rotation.y = home.turn;
  return goals;
}
