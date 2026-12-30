import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { CAST } from './cast.js';
import { signedClient } from './auth.js';
import { makeCharacter } from './characters.js';
import { addLights } from './scene.js';
import { createDialog } from './dialog.js';
import { createBoard } from './board.js';
import { met, pickTalk, objective } from './quest.js';
import { std, mesh } from './toon.js';
import { buildWorld, makeHorse, makeItem, makeSign, makeSecret, YARD, HALL, HALL_X, DOOR, EXIT } from './yard.js';

// Il cantiere: un piccolo RPG. Qui stanno movimento, camera e dialoghi; personaggi, battute e missioni vengono da un file JSON.
const FOV = 32;
const SPEED = 5.2;
const RADIUS = 0.45; // ingombro di chi cammina
const REACH = 2; // da quanto lontano si parla
const MAX_DPR = 2;
const SKY = 0x9fd0f5;

const $ = (s) => document.querySelector(s);
const PLAYER = { name: 'TU', color: '#b4561d' };

/** Con il login i contenuti veri della lega, da Supabase; altrimenti la demo inventata. In locale vince data/ (non versionata), per provarli. */
async function loadContent() {
  if (['localhost', '127.0.0.1'].includes(location.hostname)) {
    const local = await fetch('data/cantiere.json');
    if (local.ok) return local.json();
  }
  try {
    const db = await signedClient();
    if (db) {
      const { data, error } = await db.from('gioco').select('dati').eq('id', 'cantiere').maybeSingle();
      if (error) throw error;
      if (data) return data.dati;
    }
  } catch (err) {
    console.error(err); // Supabase non raggiungibile: si gioca la demo
  }
  const res = await fetch('demo/cantiere.json');
  if (!res.ok) throw new Error('Contenuti del cantiere non trovati');
  return res.json();
}

const flags = new Set(); // cosa è già successo; non si salva: a ogni visita si ricomincia

async function main() {
  const [content] = await Promise.all([loadContent(), document.fonts.load('800 20px "Archivo Scena"').catch(console.error)]);
  document.title = content.title;

  // --- scena -------------------------------------------------------------------
  const canvas = $('#stage');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene();
  const { sun } = addLights(scene, new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture);
  scene.add(sun.target);
  const sunOffset = sun.position.clone();
  const camera = new THREE.PerspectiveCamera(FOV, 1, 1, 140);
  const world = buildWorld(scene, content.trophies);

  // tutto ciò con cui si può interagire: { x, z, label, near, act, visible }
  const things = [];
  const byId = {};
  const add = (thing) => { things.push(thing); if (thing.id) byId[thing.id] = thing; return thing; };

  const people = content.npcs.map((n) => {
    const actor = n.kind === 'cavallo' ? makeHorse() : n.kind === 'cartello' ? { group: makeSign(n.sign), update() {} }
      : makeCharacter({ outfit: 'worker', pants: 0x2f4a7c, shoes: 0x6b4a34, shirt: 0xf2efe8, brows: -0.1, mood: 0.6, ...CAST[n.cast]?.look, ...n.look, standing: true });
    const x = n.x + (n.hall ? HALL_X : 0);
    actor.group.position.set(x, 0, n.z);
    actor.group.rotation.y = n.rot ?? 0;
    scene.add(actor.group);
    const who = { name: n.name, color: n.color ?? CAST[n.cast]?.color ?? '#4d5a7a', portrait: n.ritratto ?? CAST[n.cast]?.portrait };
    const radius = n.kind === 'cavallo' ? 1.1 : 0.7;
    return add({ ...n, x, who, actor, radius, near: REACH + radius - 0.7, height: n.kind ? 2.7 : 2.9, label: n.kind === 'cartello' ? `Leggi: ${n.name}` : `Parla con ${n.name}`, act: () => talk(n, who) });
  });

  for (const it of content.items) {
    const model = makeItem(it.kind);
    model.position.set(it.x, 0, it.z);
    scene.add(model);
    add({ ...it, model, near: 1.5, height: 1.6, label: it.label, visible: () => !flags.has(it.id) && met(it.if, flags), act: async () => { set(it.id); await say(it.lines); } });
  }

  // easter egg: si trovano girando, non fanno parte della missione
  const secrets = (content.secrets ?? []).map((s) => {
    const model = makeSecret(s);
    model.group.position.set(s.x, 0, s.z);
    model.group.rotation.y = s.rot ?? 0;
    scene.add(model.group);
    if (model.block) world.blocks.push({ x: s.x, z: s.z, w: model.block[0], d: model.block[1] });
    return add({ ...s, secret: model, near: s.near ?? 1.9, act: async () => {
      await say(s.lines);
      if (flags.has(s.id)) return;
      set(s.id);
      const found = secrets.filter((x) => flags.has(x.id)).length;
      await say([['', `Ricordo di Natale trovato: ${found} su ${secrets.length}.`], ...(found === secrets.length ? content.secretsDone : [])]);
    } });
  });

  content.trophies.forEach((t, i) => add({ ...world.places[i], near: 1.7, label: `Guarda: ${t.plaque}`, act: () => say(t.lines) }));
  add({ id: 'porta', ...DOOR, near: 1.5, height: 4, label: 'Entra nella sala trofei', act: async () => {
    if (!met(content.door.if, flags)) return say(content.door.locked);
    await travel(HALL_X, 2.6);
    if (!flags.has('sala')) { set('sala'); await say(content.door.welcome); }
  } });
  add({ ...EXIT, near: 1.4, label: 'Torna in cantiere', act: () => travel(DOOR.x, DOOR.z + 1.6) });

  // freccia che rimbalza sopra il prossimo obiettivo
  const arrow = new THREE.Group();
  mesh(arrow, new THREE.ConeGeometry(0.24, 0.46, 24), std(0xffcf5c, 0.3, 0.2), { rot: [Math.PI, 0, 0], shadow: false });
  scene.add(arrow);

  const player = makeCharacter({ outfit: 'worker', helmet: 0xffffff, skin: 0xf2c49c, hair: 0x4a3223, shirt: 0xb3303a, pants: 0x2f4a7c, shoes: 0x6b4a34, brows: -0.2, mood: 1, ...content.player.look, standing: true });
  const pos = player.group.position;
  scene.add(player.group);
  pos.set(0, 0, 6.5);
  player.group.rotation.y = Math.PI;

  // --- dialoghi ------------------------------------------------------------------
  const box = $('.dialog');
  const dialog = createDialog(document.body);
  const board = createBoard($('#board'), box);
  const choiceBox = $('.choices');
  let busy = true; // si sta parlando o cambiando stanza: il giocatore è fermo
  let partner = null; // chi si ha davanti
  let speaking = null; // 'player', il personaggio, o null per il narratore
  let onTap = null;

  function set(flag) {
    if (flag) flags.add(flag);
    refresh();
  }
  function refresh() {
    const o = objective(content.objectives, flags);
    $('#goal').textContent = o?.text ?? content.finished;
    arrow.userData.at = o ? byId[o.at] : null;
    world.patches.visible = flags.has('muro');
  }

  /** Dice le battute una alla volta: "testo" è di chi si ha davanti, ["NOME", "testo"] di altri ("TU" = giocatore, "" = narratore). */
  async function say(lines, who = null) {
    box.hidden = false;
    for (const line of lines) {
      const [name, text] = Array.isArray(line) ? line : [null, line];
      const speaker = name === null ? who : name === 'TU' ? PLAYER : name ? { name, color: '#56607a' } : null;
      speaking = speaker === PLAYER ? 'player' : name === null ? partner : null;
      dialog.show({ kind: 'line', text, who: speaker ?? { name: '' } }, 0, 1);
      await new Promise((next) => { onTap = () => (dialog.typing ? dialog.finish() : next()); });
    }
    onTap = null;
    speaking = null;
  }

  function choose(options) {
    box.classList.add('choosing');
    return new Promise((done) => {
      choiceBox.replaceChildren(...options.map((o) => {
        const b = Object.assign(document.createElement('button'), { type: 'button', textContent: o.text });
        b.addEventListener('click', (e) => {
          e.stopPropagation();
          choiceBox.replaceChildren();
          box.classList.remove('choosing');
          done(o);
        });
        return b;
      }));
      choiceBox.firstChild.focus();
    });
  }

  async function talk(npc, who) {
    const t = pickTalk(npc.talk, flags);
    if (t.board) board.show(t.board, t.board.title);
    await say(t.lines, who);
    set(t.set);
    while (t.choices) {
      const options = t.choices.filter((c) => met(c.if, flags));
      const picked = await choose([...options, { text: 'Ciao!' }]);
      if (!picked.lines) break;
      await say([['TU', picked.text], ...picked.lines], who);
      set(picked.set);
    }
    board.show(null);
  }

  const pause = (ms) => new Promise((r) => setTimeout(r, ms));
  async function travel(x, z) {
    $('#fade').classList.remove('clear');
    await pause(360);
    partner = null; // la porta resta di là
    pos.set(x, 0, z);
    player.group.rotation.y = x === HALL_X ? Math.PI : 0;
    snap = true;
    $('#fade').classList.add('clear');
    await pause(200);
  }

  async function interact(thing) {
    if (busy || !thing) return;
    busy = true;
    goto = null;
    partner = thing;
    $('#help').hidden = true;
    try { await thing.act(); } finally {
      partner = null;
      busy = false;
      box.hidden = true;
    }
  }

  // --- comandi ---------------------------------------------------------------------
  const keys = new Set();
  const DIRS = { ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1], ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0] };
  let goto = null; // { x, z, thing } dove si è toccato
  let near = null;
  let snap = true; // la camera salta a posto invece di scivolare

  const advance = () => onTap?.();
  addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const onControl = e.target.closest?.('button, a');
    if (DIRS[e.code]) {
      if (onControl && choiceBox.contains(onControl)) { // fra le risposte ci si sposta con le frecce
        const step = DIRS[e.code][0] + DIRS[e.code][1];
        (step > 0 ? onControl.nextSibling : onControl.previousSibling)?.focus();
      } else {
        keys.add(e.code);
        goto = null;
      }
    } else if (['Space', 'Enter', 'KeyE'].includes(e.code) && !onControl) {
      if (e.repeat) return;
      if (busy) advance();
      else interact(near);
    } else return;
    e.preventDefault();
  });
  addEventListener('keyup', (e) => keys.delete(e.code));
  addEventListener('blur', () => keys.clear());

  const ray = new THREE.Raycaster();
  const ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const hit = new THREE.Vector3();
  const isOn = (t) => !t.visible || t.visible();
  const gap = (t, x, z) => Math.hypot(t.x - x, t.z - z);
  /** Cosa si è toccato: la cosa più vicina al dito, misurando sullo schermo dai piedi alla testa. */
  function touched(e) {
    const [w, h] = [canvas.clientWidth, canvas.clientHeight];
    const meter = h / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)));
    let best = null;
    let min = 0.75; // in metri
    for (const t of things) if (isOn(t)) for (const y of [0.3, 1, 1.7]) {
      const dist = tmp.set(t.x, y, t.z).distanceTo(camera.position);
      tmp.project(camera);
      if (tmp.z > 1) continue; // alle spalle della camera
      const off = (Math.hypot(((tmp.x + 1) / 2) * w - e.clientX, ((1 - tmp.y) / 2) * h - e.clientY) * dist) / meter;
      if (off < min) [best, min] = [t, off];
    }
    return best;
  }
  function aim(e, pick) {
    const thing = pick ? touched(e) : null;
    if (thing) goto = { x: thing.x, z: thing.z, thing };
    else {
      ray.setFromCamera({ x: (e.clientX / canvas.clientWidth) * 2 - 1, y: 1 - (e.clientY / canvas.clientHeight) * 2 }, camera);
      if (ray.ray.intersectPlane(ground, hit)) goto = { x: hit.x, z: hit.z };
    }
  }
  canvas.addEventListener('pointerdown', (e) => {
    if (busy) return advance();
    canvas.setPointerCapture(e.pointerId);
    aim(e, true);
  });
  canvas.addEventListener('pointermove', (e) => { if (!busy && e.buttons && !goto?.thing) aim(e, false); });
  box.addEventListener('click', advance);
  $('#act').addEventListener('click', (e) => { e.currentTarget.blur(); interact(near); });
  $('#restart').addEventListener('click', () => location.reload());

  // --- movimento e camera ------------------------------------------------------------
  let walk = 0;
  let stuck = 0;
  const look = new THREE.Vector3();
  const eyeGoal = new THREE.Vector3();
  const lookGoal = new THREE.Vector3();
  const tmp = new THREE.Vector3();
  const angleTo = (from, to) => Math.atan2(Math.sin(to - from), Math.cos(to - from));

  /** Spinge fuori dagli ingombri e tiene dentro l'area. */
  function collide() {
    for (const b of world.blocks) {
      const dx = pos.x - b.x;
      const dz = pos.z - b.z;
      const ox = b.w / 2 + RADIUS - Math.abs(dx);
      const oz = b.d / 2 + RADIUS - Math.abs(dz);
      if (ox <= 0 || oz <= 0) continue;
      if (ox < oz) pos.x += Math.sign(dx || 1) * ox;
      else pos.z += Math.sign(dz || 1) * oz;
    }
    for (const p of people) {
      const d = gap(p, pos.x, pos.z);
      const min = p.radius + RADIUS;
      if (d >= min) continue;
      const [ux, uz] = d > 0.001 ? [(pos.x - p.x) / d, (pos.z - p.z) / d] : [0, 1];
      pos.x = p.x + ux * min;
      pos.z = p.z + uz * min;
    }
    const room = pos.x > HALL_X / 2 ? HALL : YARD;
    pos.x = THREE.MathUtils.clamp(pos.x, room.x0, room.x1);
    pos.z = THREE.MathUtils.clamp(pos.z, room.z0, room.z1);
  }

  function move(dt) {
    let dx = 0;
    let dz = 0;
    for (const k of keys) { dx += DIRS[k][0]; dz += DIRS[k][1]; }
    let left = Infinity;
    if (!dx && !dz && goto) {
      dx = goto.x - pos.x;
      dz = goto.z - pos.z;
      left = Math.hypot(dx, dz);
      if (goto.thing && left < goto.thing.near) return interact(goto.thing);
      if (left < 0.08) { goto = null; return; }
    }
    const len = Math.hypot(dx, dz);
    const moving = len > 0;
    walk += ((moving ? 1 : 0) - walk) * (1 - Math.exp(-dt * 12));
    if (walk < 0.02) walk = 0;
    if (!moving) return;
    const step = Math.min(SPEED * dt, left);
    const [ox, oz] = [pos.x, pos.z];
    pos.x += (dx / len) * step;
    pos.z += (dz / len) * step;
    collide();
    // ponytail: verso il punto toccato si va dritti e si scivola sugli ostacoli; se ci si blocca, ci si ferma
    stuck = goto && Math.hypot(pos.x - ox, pos.z - oz) < step * 0.25 ? stuck + dt : 0;
    if (stuck > 0.35) { goto = null; stuck = 0; }
    player.group.rotation.y += angleTo(player.group.rotation.y, Math.atan2(dx, dz)) * (1 - Math.exp(-dt * 14));
  }

  /** Da che parte girare la testa per guardare (x, z). */
  function yawTo(group, x, z) {
    group.worldToLocal(tmp.set(x, 0, z));
    return THREE.MathUtils.clamp(Math.atan2(tmp.x, tmp.z), -0.9, 0.9);
  }

  function resize() {
    const [w, h] = [canvas.clientWidth, canvas.clientHeight];
    renderer.setPixelRatio(Math.min(devicePixelRatio, MAX_DPR));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.fov = FOV * Math.min(1.6, Math.max(1, 1.2 / camera.aspect));
    camera.updateProjectionMatrix();
  }
  new ResizeObserver(resize).observe(canvas);
  resize();

  function frame(t, dt) {
    if (busy) walk = 0;
    else move(dt);

    const indoors = pos.x > HALL_X / 2;
    world.yard.visible = !indoors;
    world.hall.visible = indoors;
    if (indoors) world.puma(t, dt, pos);
    world.jib.rotation.y = 0.5 + Math.sin(t * 0.12) * 0.9;
    scene.background.set(indoors ? 0x070d26 : SKY);
    scene.fog.color.copy(scene.background);

    // con chi si può parlare adesso
    near = busy ? null : things.filter((th) => isOn(th) && gap(th, pos.x, pos.z) < th.near).sort((a, b) => gap(a, pos.x, pos.z) - gap(b, pos.x, pos.z))[0] ?? null;
    const act = $('#act');
    act.hidden = !near;
    if (near && act.textContent !== near.label) act.textContent = near.label;

    // personaggi: chi parla si gira verso il giocatore
    if (partner) player.group.rotation.y += angleTo(player.group.rotation.y, Math.atan2(partner.x - pos.x, partner.z - pos.z)) * (1 - Math.exp(-dt * 8));
    player.update(t, dt, { walk, yaw: 0, talking: speaking === 'player', speaking: speaking === 'player' && dialog.typing });
    for (const p of people) {
      p.actor.group.visible = Math.abs(p.x - pos.x) < 30;
      if (!p.actor.group.visible) continue;
      const g = p.actor.group;
      if (p.kind !== 'cartello') {
        const home = p.rot ?? 0;
        const want = p === partner && !p.kind ? Math.atan2(pos.x - p.x, pos.z - p.z) : home;
        g.rotation.y += angleTo(g.rotation.y, want) * (1 - Math.exp(-dt * 6));
      }
      const talking = speaking === p;
      p.actor.update(t, dt, { talking, speaking: talking && dialog.typing, yaw: gap(p, pos.x, pos.z) < 5 ? yawTo(g, pos.x, pos.z) : 0 });
    }
    for (const th of things) if (th.model) {
      th.model.visible = isOn(th);
      th.model.rotation.y = t * 1.5;
      th.model.position.y = 0.12 + Math.sin(t * 3) * 0.08;
    }
    for (const s of secrets) s.secret.update(t, THREE.MathUtils.clamp((6 - gap(s, pos.x, pos.z)) / 3.5, 0, 1));
    const at = arrow.userData.at;
    arrow.visible = !!at && isOn(at) && partner !== at;
    if (at) arrow.position.set(at.x, at.height + Math.sin(t * 4) * 0.12, at.z);

    // camera: segue da dietro; quando si parla si avvicina e lascia posto al box in basso
    if (partner) {
      // di lato rispetto ai due, dalla parte del centro, così nessuno copre l'altro
      const [dx, dz] = [partner.x - pos.x, partner.z - pos.z];
      const len = Math.hypot(dx, dz) || 1;
      let [sx, sz] = [-dz / len, dx / len];
      if (Math.abs(sz) > 0.5 ? sz < 0 : sx * (pos.x - (indoors ? HALL_X : 0)) > 0) [sx, sz] = [-sx, -sz];
      const angle = Math.atan2(sx * 0.9, sz * 0.9 + 0.75);
      const shift = partner.who?.portrait ? Math.min(1.2, camera.aspect * 0.6) : 0; // il ritratto sta a destra
      lookGoal.set((pos.x + partner.x) / 2 + Math.cos(angle) * shift, 0.7, (pos.z + partner.z) / 2 - Math.sin(angle) * shift);
      eyeGoal.set(lookGoal.x + Math.sin(angle) * 9.5, 4, lookGoal.z + Math.cos(angle) * 9.5);
      // chi sta in mezzo fra la camera e i due si toglie dall'inquadratura
      for (const p of people) if (p !== partner) {
        const [ex, ez] = [eyeGoal.x - lookGoal.x, eyeGoal.z - lookGoal.z];
        const along = ((p.x - lookGoal.x) * ex + (p.z - lookGoal.z) * ez) / (ex * ex + ez * ez);
        if (along > 0.15 && gap(p, lookGoal.x + ex * along, lookGoal.z + ez * along) < 2.2) p.actor.group.visible = false;
      }
    } else {
      lookGoal.set(pos.x, 1.1, pos.z - 1.2);
      eyeGoal.set(pos.x, 8, pos.z + 13);
    }
    const k = snap ? 1 : 1 - Math.exp(-dt * 4);
    snap = false;
    camera.position.lerp(eyeGoal, k);
    look.lerp(lookGoal, k);
    camera.lookAt(look);
    sun.position.copy(sunOffset).add(tmp.set(pos.x, 0, pos.z - 2));
    sun.target.position.set(pos.x, 0, pos.z - 2);
    renderer.render(scene, camera);
  }

  scene.background = new THREE.Color(SKY);
  scene.fog = new THREE.Fog(SKY, 45, 130);
  refresh();
  const clock = new THREE.Clock();
  renderer.setAnimationLoop(() => {
    const dt = Math.min(clock.getDelta(), 0.1);
    frame(clock.elapsedTime, dt);
  });
  $('#fade').classList.add('clear');

  $('#help').hidden = true;
  await say(content.intro);
  box.hidden = true;
  $('#help').hidden = false;
  busy = false;
}

main().catch((err) => {
  console.error(err);
  $('#goal').textContent = `${err.message}. Ricarica la pagina.`;
});
