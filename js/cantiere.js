import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { CAST } from './cast.js';
import { signedClient } from './auth.js';
import { makeCharacter } from './characters.js';
import { addLights } from './scene.js';
import { createDialog } from './dialog.js';
import { createBoard } from './board.js';
import { createBanter } from './banter.js';
import { playMusic } from './music.js';
import { met, pickTalk, objective } from './quest.js';
import { std, mesh } from './toon.js';
import { armchair, ballTexture } from './studio.js';
import { fireworks } from './luminarie.js';
import { AREAS, HOIST, landing, buildTower } from './tower.js';
import { buildYard, makeHorse, makeItem, makeSign } from './yard.js';
import { buildCave, buildDreams, buildPlan, buildCouncil } from './floors.js';
import { makeCurio } from './curios.js';
import { buildArchive, makeMole } from './archive.js';
import { craneGame, penaltyGame } from './games.js';

// Il cantiere: una torre a più piani da girare a piedi, per lavoro (una storia con missioni) o in visita (tutto aperto).
// Qui stanno movimento, camera, montacarichi e dialoghi; personaggi, battute, piani e missioni vengono da un file JSON.
const FOV = 32;
const SPEED = 5.2;
const RADIUS = 0.45; // ingombro di chi cammina
const REACH = 2; // da quanto lontano si parla
const MAX_DPR = 2;
const START = 'piazzale';
const SAVE = 'cantiere-turno'; // dove si salva il turno, nel browser
const STILL = matchMedia('(prefers-reduced-motion: reduce)').matches;
const LIFT = Object.keys(AREAS).filter((id) => !AREAS[id].hidden); // i piani del montacarichi
const CHAIRS = [0xc8202f, 0x7a2440, 0xf2c21a, 0x2a2a2e, 0x2f6fb8, 0xe07a2a, 0x2f8f86, 0x2c3f9a]; // le poltrone del consiglio
// tre lampade che seguono chi gioca di piano in piano: [x, y, z, colore, intensità, portata]
const LAMPS = {
  fondamenta: [[7.7, 1.8, 2, 0x3fffd8, 60, 13], [-11.8, 4.6, -4.2, 0xffd2a0, 60, 15], [1, 5.5, -3, 0x7aa8ff, 50, 14]],
  piazzale: [[12, 2, -5, 0x8ff0ff, 6, 6], [0, 5, -14, 0xffe0b0, 40, 16], [-9, 4, -13, 0xffe0b0, 20, 12]],
  sogni: [[7.4, 5.2, -2.6, 0xffe08a, 40, 12], [0, 3.6, -1, 0xff9ad8, 26, 11], [-8, 4, 1, 0xa88aff, 26, 12]],
  progetto: [[-4, 5.5, 2, 0xffffff, 26, 14], [6, 5.5, 2, 0xffffff, 26, 14], [0, 5, -2, 0x8fc0ff, 18, 12]],
  consiglio: [[-6, 5.4, 0, 0xffc27a, 60, 15], [6.6, 5.4, 0.6, 0xffc27a, 55, 15], [0.5, 3, 3, 0xff8a5a, 18, 11]],
  archivio: [[-12.5, 6, 0.5, 0xffc27a, 130, 21], [0, 6, 0.5, 0xffd29a, 130, 21], [12.5, 6, 0.5, 0xffb870, 130, 21]],
  tetto: [[-7.5, 4.6, 0.5, 0xff5cb8, 50, 13], [0.5, 5, 1.6, 0xffd08a, 60, 14], [8.6, 4.4, 1.6, 0xffb060, 45, 12]],
};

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
      if (data?.dati.floors) return data.dati; // senza piani sono i contenuti di una versione vecchia
    }
  } catch (err) {
    console.error(err); // Supabase non raggiungibile: si gioca la demo
  }
  const res = await fetch('demo/cantiere.json');
  if (!res.ok) throw new Error('Contenuti del cantiere non trovati');
  return res.json();
}

const flags = new Set(); // cosa è già successo; il turno di lavoro si salva nel browser, la visita no

async function main() {
  const [content] = await Promise.all([loadContent(), document.fonts.load('800 20px "Archivo Scena"').catch(console.error)]);
  document.title = content.title;
  const music = playMusic('cantiere');

  // --- scena -------------------------------------------------------------------
  const canvas = $('#stage');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene();
  const dim = addLights(scene, new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture);
  const { sun } = dim;
  scene.add(sun.target);
  const sunOffset = sun.position.clone();
  const camera = new THREE.PerspectiveCamera(FOV, 1, 1, 420);
  scene.fog = new THREE.Fog(0xffffff, 60, 330);
  const balls = ballTexture();
  const tower = buildTower(scene, content, balls);
  const yard = buildYard(scene);
  const council = buildCouncil(tower.room('consiglio'), content.council, content.trophies, CHAIRS);
  // cosa si vede e si muove a ogni piano: { g, update(t, dt, pos) }
  const floors = {
    piazzale: yard,
    fondamenta: buildCave(tower.room('fondamenta')),
    sogni: buildDreams(tower.room('sogni'), content.dreams),
    progetto: buildPlan(tower.room('progetto'), content.plan),
    consiglio: council,
    archivio: buildArchive(tower.room('archivio'), content.archive),
    tetto: { g: tower.roof.g, update: tower.roof.cal.update },
  };
  const party = fireworks(scene, [[-14, 48, -46], [12, 52, -50], [-2, 56, -54], [22, 46, -48]]);
  const lamps = [0, 1, 2].map(() => { const l = new THREE.PointLight(0xffffff, 0, 12, 1.6); scene.add(l); return l; });
  const planOf = (id) => content.floors.find((f) => f.id === id);
  let here = START; // il piano dove si sta

  // tutto ciò con cui si può interagire: { x, z, label, near, act, visible }
  const things = [];
  const byId = {};
  const add = (thing) => { things.push(thing); if (thing.id) byId[thing.id] = thing; return thing; };

  const open = (cond) => flags.has('visita') || met(cond, flags); // in visita è tutto aperto
  const people = content.npcs.map((n) => {
    const actor = n.kind === 'cavallo' ? makeHorse() : n.kind === 'talpa' ? makeMole() : n.kind === 'cartello' ? { group: makeSign(n.sign), update() {} }
      : makeCharacter({ outfit: 'worker', pants: 0x2f4a7c, shoes: 0x6b4a34, shirt: 0xf2efe8, brows: -0.1, mood: 0.6, ...CAST[n.cast]?.look, ...n.look, standing: !n.seat });
    if (n.seat) armchair(actor.group, { color: 0x6f6258, soft: 0x85776b }); // si gira con chi ci sta seduto
    const floor = n.floor ?? START;
    const z = n.z + AREAS[floor].z;
    actor.group.position.set(n.x, AREAS[floor].y, z);
    actor.group.rotation.y = n.rot ?? 0;
    actor.group.scale.setScalar(n.scale ?? 1);
    scene.add(actor.group);
    const who = { name: n.name, color: n.color ?? CAST[n.cast]?.color ?? '#4d5a7a', portrait: n.ritratto ?? CAST[n.cast]?.portrait };
    const radius = n.kind === 'cavallo' ? 1.62 : 0.7;
    return add({ ...n, floor, z, who, actor, radius, near: REACH + radius - 0.7, height: n.height ?? (n.kind ? 2.7 : 2.9), label: n.kind === 'cartello' ? `Leggi: ${n.name}` : `Parla con ${n.name}`, act: () => converse(pickTalk(n.talk, flags), who) });
  });

  for (const it of content.items) {
    const floor = it.floor ?? START;
    const model = makeItem(it.kind);
    model.position.set(it.x, 0, it.z);
    floors[floor].g.add(model);
    add({ ...it, floor, z: it.z + AREAS[floor].z, model, near: 1.5, height: 1.6, visible: () => !flags.has('visita') && !flags.has(it.id) && met(it.if, flags), act: async () => { set(it.id); await say(it.lines); } });
  }

  // le curiosità: alcune servono alla storia, tutte si contano
  const secrets = content.secrets.map((s) => {
    const floor = s.floor ?? START;
    const area = AREAS[floor];
    const model = makeCurio(s);
    model.group.position.set(s.x, s.y ?? 0, s.z);
    model.group.rotation.y = s.rot ?? 0;
    floors[floor].g.add(model.group);
    const z = s.z + area.z;
    if (model.block) area.blocks.push({ x: s.x, z, w: model.block[0], d: model.block[1] });
    return add({ ...s, floor, z, secret: model, usedAt: -99, near: s.near ?? 2.2, height: s.height ?? 3, act: async () => {
      if (s.to && flags.has(`piano:${s.to}`)) return sneak(s.to, exits[s.to]);
      if (!open(s.if)) return say(s.locked);
      const done = s.done && flags.has(s.after ?? s.id);
      if (done && !s.after) return say(s.done);
      thing(s.id).usedAt = clock.elapsedTime;
      if (!(await converse(done ? { ...s, lines: s.done } : s))) return;
      if (seen.has(s.id)) return set(s.id);
      seen.add(s.id);
      set(s.id);
      if (s.to) set(`piano:${s.to}`); // il passaggio è scoperto: si apre, e le curiosità di là entrano nel conto
      await say([['', `Curiosità trovata: ${seen.size} su ${total()}.`], ...(seen.size === total() ? content.secretsDone : [])]);
      if (s.to) await sneak(s.to, exits[s.to]);
    } });
  });
  /** Quante curiosità ci sono: quelle delle stanze nascoste solo dopo averle scoperte. */
  const total = () => secrets.filter((s) => !AREAS[s.floor].hidden || flags.has(`piano:${s.floor}`)).length;
  // da ogni stanza nascosta si torna dove c'è il suo passaggio
  const exits = {};
  for (const s of secrets) if (s.to) exits[s.to] = add({ floor: s.to, x: AREAS[s.to].door[0], z: AREAS[s.to].door[1] + 1.5, near: 1.7, height: 4, label: 'Risali', hoist: true, act: () => sneak(s.floor, s) });
  const thing = (id) => byId[id];
  const seen = new Set(); // curiosità già viste

  content.trophies.forEach((t, i) => add({ floor: 'consiglio', x: council.places[i].x, z: council.places[i].z + AREAS.consiglio.z, near: 1.7, label: `Guarda: ${t.plaque}`, act: () => say(t.lines) }));
  for (const id of LIFT) add({ floor: id, ...landing(AREAS[id]), near: 1.7, height: 4.4, label: 'Prendi il montacarichi', hoist: true, act: () => callLift() });

  // freccia che rimbalza sopra il prossimo obiettivo
  const arrow = new THREE.Group();
  mesh(arrow, new THREE.ConeGeometry(0.24, 0.46, 24), std(0xffcf5c, 0.3, 0.2), { rot: [Math.PI, 0, 0], shadow: false });
  scene.add(arrow);

  const player = makeCharacter({ outfit: 'worker', helmet: 0xffffff, skin: 0xf2c49c, hair: 0x4a3223, shirt: 0xb3303a, pants: 0x2f4a7c, shoes: 0x6b4a34, brows: -0.2, mood: 1, ...content.player.look, standing: true });
  const pos = player.group.position;
  scene.add(player.group);
  pos.set(0, 0, 5.4);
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
    if (flag && !flags.has('visita')) store([...flags]);
    refresh();
  }
  function refresh() {
    const visiting = flags.has('visita');
    const o = visiting ? null : objective(content.objectives, flags);
    const to = o && (byId[o.at]?.floor ?? o.at.replace('piano:', '')); // a che piano è il prossimo obiettivo
    const away = o && to !== here;
    $('#goal').textContent = visiting ? `Visita libera · ${seen.size} curiosità su ${total()}` : o ? `${o.text}${away ? ` · piano ${AREAS[to].n}` : ''}` : content.finished;
    arrow.userData = { at: !o ? null : away ? things.find((t) => t.hoist && t.floor === here) : byId[o.at], floor: away ? to : null };
    yard.patches.visible = flags.has('muro');
    for (const s of secrets) {
      s.secret.swap?.(flags.has(s.after));
      if (s.to && flags.has(`piano:${s.to}`)) s.label = s.enter;
    }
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

  /** Un dialogo intero: battute, poi l'eventuale gioco e le risposte fra cui scegliere. Falso se c'era da decidere (`once`) e non si è deciso. */
  async function converse(t, who) {
    if (t.board) board.show(t.board, t.board.title);
    await say(t.lines, who);
    set(t.set);
    if (t.game) await play(t.game);
    let done = !t.once;
    while (t.choices) {
      const options = t.choices.filter((c) => met(c.if, flags));
      const picked = await choose([...options, { text: t.leave ?? 'Ciao!' }]);
      if (picked.lines) await say([['TU', picked.text], ...picked.lines], who);
      if (picked.game) await play(picked.game);
      done ||= !!picked.lines;
      if (!picked.lines || t.once) break;
      set(picked.set);
    }
    board.show(null);
    return done;
  }

  // --- giochi e scene: la camera la guida chi le racconta -------------------------------
  const tasks = new Set();
  /** Chiama fn(t, dt) a ogni frame finché ritorna true. */
  const tick = (fn) => new Promise((done) => tasks.add({ fn, done }));
  let shot = null; // inquadratura fissa { eye, look }
  let button = ''; // comando del gioco in corso
  const note = (text) => { $('#note').textContent = text; $('#note').hidden = !text; };

  async function play(game) {
    const texts = content[game];
    const talkingTo = partner;
    partner = null;
    box.hidden = true;
    button = texts.button;
    const ctx = { tick, note, view: (eye, look) => { shot = { eye: eye.sub(look).multiplyScalar(camera.aspect < 0.8 ? 1.4 : 1).add(look), look }; }, shoot: () => new Promise((next) => { onTap = () => { onTap = null; next(); }; }) };
    let score;
    if (game === 'gru') {
      score = await craneGame(tower.roof, texts, ctx, new THREE.Vector3(0, AREAS.tetto.y, AREAS.tetto.z));
      gala = true;
    } else {
      const { actor } = byId[texts.keeper];
      score = await penaltyGame({ ball: yard.ball, keeper: actor.group, player: player.group }, texts, ctx, yard.g);
    }
    button = '';
    note('');
    shot = null;
    partner = talkingTo;
    await say((texts.results.find((r) => score >= (r.min ?? 0) && score <= (r.max ?? Infinity)) ?? texts.results.at(-1)).lines.map((l) => (Array.isArray(l) ? l.map((x) => x.replace('#', score)) : l.replace('#', score))), talkingTo?.who);
  }
  let gala = false; // fuochi d'artificio

  const pause = (ms) => new Promise((r) => setTimeout(r, ms));

  /** Il quadro del montacarichi: i piani dall'alto in basso. */
  const lift = $('#lift');
  let picked = null;
  function callLift() {
    $('#lift ol').replaceChildren(...LIFT.map((id) => {
      const f = planOf(id);
      const li = document.createElement('li');
      const b = Object.assign(document.createElement('button'), { type: 'button', disabled: id === here });
      const [n, name, about] = ['b', 'strong', 'small'].map((tag) => document.createElement(tag));
      n.textContent = AREAS[id].n;
      name.textContent = f.name;
      about.textContent = id === here ? 'Sei qui' : open(f.if) ? f.note : f.closed;
      b.classList.toggle('shut', !open(f.if));
      b.classList.toggle('next', arrow.userData.floor === id);
      b.append(n, name, about);
      b.addEventListener('click', () => { picked = id; lift.close(); });
      li.append(b);
      return li;
    }));
    picked = null;
    lift.showModal();
    return new Promise((done) => lift.addEventListener('close', async () => {
      if (picked) { if (open(planOf(picked).if)) await ride(picked); else await say(planOf(picked).locked); }
      done();
    }, { once: true }));
  }

  const camAt = (id, x, z) => {
    const [up, back, gaze] = AREAS[id].cam;
    return { eye: new THREE.Vector3(x, AREAS[id].y + up, z + back), look: new THREE.Vector3(x, AREAS[id].y + gaze, z - 1.4) };
  };

  /** In montacarichi fino a un altro piano: la camera si allontana e si vede passare il cantiere. */
  async function ride(id) {
    const [from, to] = [AREAS[here], AREAS[id]];
    partner = null;
    box.hidden = true;
    const start = landing(from);
    if (Math.hypot(pos.x - start.x, pos.z - start.z) > 3) { // chiamato da lontano: ci si trova già davanti
      $('#fade').classList.remove('clear');
      await pause(360);
      pos.set(start.x, from.y, start.z);
      snap = true;
      $('#fade').classList.add('clear');
    }
    const step = async (x, z) => {
      const [x0, z0] = [pos.x, pos.z];
      player.group.rotation.y = Math.atan2(x - x0, z - z0);
      let k = 0;
      await tick((t, dt) => {
        k = Math.min(1, k + dt / (STILL ? 0.01 : 0.45));
        pos.set(x0 + (x - x0) * k, pos.y, z0 + (z - z0) * k);
        walk = k < 1 ? 1 : 0;
        return k < 1;
      });
    };
    await step(HOIST.x, HOIST.z);
    player.group.rotation.y = 0.35;
    const [a, b] = [camAt(here, pos.x, start.z), camAt(id, pos.x, landing(to).z)];
    const seconds = STILL ? 0.01 : 1.5 + 0.55 * Math.abs(from.n - to.n);
    const deep = from.n < 0 || to.n < 0; // sotto terra si passa davanti all'isola, non attraverso
    shot = { eye: new THREE.Vector3(), look: new THREE.Vector3(), exact: true };
    travelling = true;
    let k = 0;
    await tick((t, dt) => {
      k = Math.min(1, k + dt / seconds);
      const e = THREE.MathUtils.smootherstep(k, 0, 1);
      const away = Math.sin(e * Math.PI);
      pos.y = from.y + (to.y - from.y) * e;
      tower.cage.position.y = pos.y;
      shot.eye.lerpVectors(a.eye, b.eye, e);
      shot.eye.z += away * (deep ? 17 : 11);
      shot.eye.x += away * 7;
      shot.look.lerpVectors(a.look, b.look, e);
      shot.look.x += away * 6;
      if (here !== id && k > 0.5) { here = id; light(); }
      return k < 1;
    });
    travelling = false;
    shot = null;
    const end = landing(to);
    announce(id);
    await step(end.x, end.z + (to.z ? 0 : 0.6));
    set(`piano:${id}`);
  }
  let travelling = false;

  /** Da una stanza nascosta all'altra parte del passaggio, in dissolvenza. at = la cosa accanto a cui si sbuca. */
  async function sneak(id, at) {
    partner = null;
    box.hidden = true;
    $('#fade').classList.remove('clear');
    await pause(360);
    here = id;
    pos.set(at.x + 0.6, AREAS[id].y, at.z + 1.6);
    player.group.rotation.y = 0.35;
    snap = true;
    light();
    refresh();
    music.change(AREAS[id].hidden ? id : 'cantiere');
    $('#fade').classList.add('clear');
    announce(id);
  }

  function light() {
    lamps.forEach((l, i) => {
      const [x, y, z, color, power, reach] = LAMPS[here][i];
      l.position.set(x, y + AREAS[here].y, z + AREAS[here].z);
      l.color.set(color);
      l.intensity = power;
      l.distance = reach;
    });
  }

  /** Il nome del piano, per qualche secondo. */
  let placeTimer = 0;
  function announce(id) {
    const f = planOf(id);
    $('#place b').textContent = f.name;
    $('#place span').textContent = f.note;
    $('#place').classList.add('on');
    clearTimeout(placeTimer);
    placeTimer = setTimeout(() => $('#place').classList.remove('on'), 4200);
  }

  async function interact(thing) {
    if (busy || !thing) return;
    busy = true;
    goto = null;
    partner = thing;
    $('#help').hidden = true;
    $('#place').classList.remove('on');
    $('#floors').disabled = true;
    try { await thing.act(); } finally {
      partner = null;
      busy = false;
      box.hidden = true;
      $('#floors').disabled = false;
    }
  }

  // --- nuvolette: chi è nei paraggi parla per conto suo, finché non si parla con qualcuno ---------------------
  let chatting = null;
  /** Dov'è sullo schermo la testa di qualcuno. */
  function headOf(id) {
    const t = byId[id];
    tmp.set(t.x, AREAS[t.floor].y + (t.y ?? 0) + t.height, t.z).project(camera);
    return { x: ((tmp.x + 1) / 2) * canvas.clientWidth, y: ((1 - tmp.y) / 2) * canvas.clientHeight };
  }
  createBanter($('#bubble'), { headOf, setChatter(id) { chatting = byId[id] ?? null; } }, () => !busy && !document.hidden, { first: 3500, pause: 7000, can: (lines) => {
    const { x } = headOf(lines[0].chi);
    return byId[lines[0].chi].floor === here && met(lines.if, flags) && x > 40 && x < canvas.clientWidth - 40;
  } }).lines = (content.chatter ?? []).map((c) => Object.assign(c.lines.map(([chi, testo]) => ({ chi, testo })), { if: c.if }));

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
  const isOn = (t) => t.floor === here && (!t.visible || t.visible());
  const gap = (t, x, z) => Math.hypot(t.x - x, t.z - z);
  /** Cosa si è toccato: la cosa più vicina al dito, misurando sullo schermo dai piedi alla testa. */
  function touched(e) {
    const [w, h] = [canvas.clientWidth, canvas.clientHeight];
    const meter = h / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)));
    let best = null;
    let min = 0.75; // in metri
    for (const t of things) if (isOn(t)) for (const y of [0.3, 1, 1.7]) {
      const dist = tmp.set(t.x, y + AREAS[here].y, t.z).distanceTo(camera.position);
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
      ground.constant = -AREAS[here].y;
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
  $('#act').addEventListener('click', (e) => { e.currentTarget.blur(); if (button) advance(); else interact(near); });
  $('#floors').addEventListener('click', () => interact(things.find((t) => t.hoist && t.floor === here)));
  $('#menu').addEventListener('click', () => { location.hash = ''; location.reload(); });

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
    const area = AREAS[here];
    for (const b of area.blocks) {
      const dx = pos.x - b.x;
      const dz = pos.z - b.z;
      const ox = b.w / 2 + RADIUS - Math.abs(dx);
      const oz = b.d / 2 + RADIUS - Math.abs(dz);
      if (ox <= 0 || oz <= 0) continue;
      if (ox < oz) pos.x += Math.sign(dx || 1) * ox;
      else pos.z += Math.sign(dz || 1) * oz;
    }
    for (const p of people) if (p.floor === here) {
      const d = gap(p, pos.x, pos.z);
      const min = p.radius + RADIUS;
      if (d >= min) continue;
      const [ux, uz] = d > 0.001 ? [(pos.x - p.x) / d, (pos.z - p.z) / d] : [0, 1];
      pos.x = p.x + ux * min;
      pos.z = p.z + uz * min;
    }
    pos.x = THREE.MathUtils.clamp(pos.x, area.x0, area.x1);
    pos.z = THREE.MathUtils.clamp(pos.z, area.z + area.z0, area.z + area.z1);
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
    if (busy) { if (!travelling && !tasks.size) walk = 0; } else move(dt);
    for (const task of [...tasks]) if (!task.fn(t, dt)) { tasks.delete(task); task.done(); }

    // il piano dove si è e quelli che si intravedono; dall'alto e in montacarichi, tutti
    const wide = travelling || overview;
    for (const [id, f] of Object.entries(floors)) {
      const far = Math.abs(AREAS[id].y - pos.y);
      f.g.visible = (wide && !AREAS[id].hidden) || far < 8.5;
      if (f.g.visible && (wide || far < 1)) f.update(STILL ? 1 : t, dt, pos);
    }
    if (here === 'tetto' || wide) floors.tetto.update(t); // le lastre cadono anche con le animazioni ridotte
    tower.update(t);
    party(STILL || !gala ? 0 : t, gala && here === 'tetto');

    // con chi si può parlare adesso
    near = busy ? null : things.filter((th) => isOn(th) && gap(th, pos.x, pos.z) < th.near).sort((a, b) => gap(a, pos.x, pos.z) - gap(b, pos.x, pos.z))[0] ?? null;
    const act = $('#act');
    act.hidden = !near && !button;
    const label = button || near?.label;
    if (label && act.textContent !== label) act.textContent = label;

    // personaggi: chi parla si gira verso il giocatore
    if (partner) player.group.rotation.y += angleTo(player.group.rotation.y, Math.atan2(partner.x - pos.x, partner.z - pos.z)) * (1 - Math.exp(-dt * 8));
    player.update(t, dt, { walk, yaw: 0, talking: speaking === 'player', speaking: speaking === 'player' && dialog.typing });
    for (const p of people) {
      p.actor.group.visible = floors[p.floor].g.visible;
      if (!p.actor.group.visible) continue;
      const g = p.actor.group;
      if (p.kind !== 'cartello') {
        const home = p.rot ?? 0;
        const want = p === partner && !p.kind ? Math.atan2(pos.x - p.x, pos.z - p.z) : home;
        g.rotation.y += angleTo(g.rotation.y, want) * (1 - Math.exp(-dt * 6));
      }
      const talking = speaking === p || chatting === p;
      p.actor.update(t, dt, { talking, speaking: chatting === p || (talking && dialog.typing), yaw: gap(p, pos.x, pos.z) < 5 ? yawTo(g, pos.x, pos.z) : 0 });
    }
    for (const th of things) if (th.model) {
      th.model.visible = isOn(th);
      th.model.rotation.y = t * 1.5;
      th.model.position.y = 0.12 + Math.sin(t * 3) * 0.08;
    }
    for (const s of secrets) s.secret.group.visible = true;
    for (const s of secrets) if (floors[s.floor].g.visible) s.secret.update(t, s.floor === here ? THREE.MathUtils.clamp((6 - gap(s, pos.x, pos.z)) / 3.5, 0, 1) : 0, t - s.usedAt);
    const { at } = arrow.userData;
    arrow.visible = !!at && isOn(at) && partner !== at && !shot;
    if (at) arrow.position.set(at.x, AREAS[at.floor].y + at.height + Math.sin(t * 4) * 0.12, at.z);

    player.group.visible = !partner?.secret?.front; // le cose grandi si guardano senza nessuno davanti

    // camera: segue da dietro; quando si parla si avvicina e lascia posto al box in basso
    const base = AREAS[here].y;
    if (shot) {
      eyeGoal.copy(shot.eye);
      lookGoal.copy(shot.look);
    } else if (partner) {
      // di lato rispetto ai due, dalla parte del centro, così nessuno copre l'altro
      const [dx, dz] = [partner.x - pos.x, partner.z - pos.z];
      const len = Math.hypot(dx, dz) || 1;
      let [sx, sz] = [-dz / len, dx / len];
      if (Math.abs(sz) > 0.5 ? sz < 0 : sx * pos.x > 0) [sx, sz] = [-sx, -sz];
      const angle = Math.atan2(sx * 0.9, sz * 0.9 + 0.75);
      const shift = partner.who?.portrait ? Math.min(1.2, camera.aspect * 0.6) : 0; // il ritratto sta a destra
      lookGoal.set((pos.x + partner.x) / 2 + Math.cos(angle) * shift, base + 0.7 + (partner.secret ? 0.6 : 0), (pos.z + partner.z) / 2 - Math.sin(angle) * shift);
      eyeGoal.set(lookGoal.x + Math.sin(angle) * 9.5, base + 4, lookGoal.z + Math.cos(angle) * 9.5);
      if (partner.secret?.front) {
        const [back, gaze] = partner.secret.front;
        lookGoal.set(partner.x, base + (partner.y ?? 0) + gaze, partner.z);
        eyeGoal.set(partner.x + back * 0.25, lookGoal.y + back * 0.24, partner.z + back);
      }
      // chi sta in mezzo fra la camera e i due si toglie dall'inquadratura
      for (const p of [...people, ...secrets]) if (p !== partner && p.floor === here) {
        const [ex, ez] = [eyeGoal.x - lookGoal.x, eyeGoal.z - lookGoal.z];
        const along = ((p.x - lookGoal.x) * ex + (p.z - lookGoal.z) * ez) / (ex * ex + ez * ez);
        if (along > 0.15 && gap(p, lookGoal.x + ex * along, lookGoal.z + ez * along) < 2.2) (p.actor ?? p.secret).group.visible = false;
      }
    } else {
      const c = camAt(here, pos.x, pos.z);
      eyeGoal.copy(c.eye);
      lookGoal.copy(c.look);
    }
    const k = snap || shot?.exact ? 1 : 1 - Math.exp(-dt * 4);
    snap = false;
    camera.position.lerp(eyeGoal, k);
    look.lerp(lookGoal, k);
    camera.lookAt(look);
    const focus = overview ? tmp.set(0, 14, -8) : tmp.set(pos.x, pos.y, pos.z - 2);
    sun.target.position.copy(focus);
    sun.position.copy(sunOffset).add(focus);
    tower.sky(overview ? 19 : pos.y, camera, dim, scene.fog);
    renderer.shadowMap.autoUpdate = !overview; // da lontano, con tutti i piani in vista, le ombre restano ferme
    renderer.render(scene, camera);
  }

  // --- ingresso: da fuori si vede tutta la torre, e si sceglie se lavorare o visitare ----------------------
  let overview = true;
  const outside = () => {
    const tall = innerWidth < innerHeight;
    return { eye: new THREE.Vector3(tall ? -10 : -30, tall ? 22 : 24, tall ? 96 : 100), look: new THREE.Vector3(tall ? 0 : -17, tall ? 7 : 12, -8), exact: true };
  };
  shot = outside();
  addEventListener('resize', () => { if (overview) shot = outside(); });
  refresh();
  const clock = new THREE.Clock();
  renderer.setAnimationLoop(() => {
    const dt = Math.min(clock.getDelta(), 0.1);
    frame(clock.elapsedTime, dt);
  });
  $('#fade').classList.add('clear');

  const saved = store().filter((f) => f !== 'visita');
  const mode = await chooseMode(content, saved.length > 0 && !!objective(content.objectives, new Set(saved)));
  document.body.classList.remove('starting');
  if (mode === 'visita') flags.add('visita');
  else if (mode === 'riprendi') saved.forEach((f) => flags.add(f));
  else store([]);
  for (const s of secrets) if (flags.has(s.id)) seen.add(s.id);
  if (flags.has('gru')) tower.roof.cal.slabs.forEach((s) => { s.hitAt = -99; });
  light();
  refresh();

  // si scende girando attorno alla torre, dal tetto al piazzale
  const { eye, look: to } = camAt(START, pos.x, pos.z);
  const path = new THREE.CatmullRomCurve3([shot.eye.clone(), new THREE.Vector3(16, 41, 22), new THREE.Vector3(-9, 24, 15), new THREE.Vector3(7, 11, 16), eye]);
  const gaze = new THREE.CatmullRomCurve3([shot.look.clone(), new THREE.Vector3(1, 34, -14), new THREE.Vector3(0, 21, -14), new THREE.Vector3(-1, 9, -12), to]);
  let k = 0;
  let hurry = 1;
  onTap = () => { hurry = 6; };
  await tick((t, dt) => {
    k = STILL ? 1 : Math.min(1, k + (dt / 7) * hurry);
    const e = THREE.MathUtils.smoothstep(k, 0, 1);
    path.getPoint(e, shot.eye);
    gaze.getPoint(e, shot.look);
    if (e > 0.6) overview = false;
    return k < 1;
  });
  overview = false;
  onTap = null;
  shot = null;

  $('#help').hidden = true;
  if (mode !== 'riprendi') await say(mode === 'visita' ? content.visit : content.intro);
  box.hidden = true;
  $('#help').hidden = false;
  $('#floors').disabled = false;
  busy = false;
}

/** Il turno salvato nel browser; con un argomento, lo salva. Se il browser non lo permette si gioca lo stesso. */
function store(value) {
  try {
    if (value) localStorage.setItem(SAVE, JSON.stringify(value));
    const saved = JSON.parse(localStorage.getItem(SAVE));
    return Array.isArray(saved) ? saved : [];
  } catch {
    return [];
  }
}

/** La scelta all'ingresso: 'gioca', 'visita' o 'riprendi'. Con #gioca o #visita nell'indirizzo si salta. */
function chooseMode(content, canResume) {
  const asked = location.hash.slice(1);
  if (['gioca', 'visita'].includes(asked)) return asked;
  $('#start h1').textContent = content.title;
  $('#start p').textContent = content.start.text;
  for (const b of document.querySelectorAll('#start button')) {
    b.querySelector('strong').textContent = content.start[b.value][0];
    b.querySelector('small').textContent = content.start[b.value][1];
  }
  $('#start [value=riprendi]').hidden = !canResume;
  $('#start').hidden = false;
  $(canResume ? '#start [value=riprendi]' : '#start [value=gioca]').focus({ preventScroll: true });
  return new Promise((done) => $('#start').addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    $('#start').hidden = true;
    done(b.value);
  }));
}

main().catch((err) => {
  console.error(err);
  $('#goal').textContent = `${err.message}. Ricarica la pagina.`;
});
