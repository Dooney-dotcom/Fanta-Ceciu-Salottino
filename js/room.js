import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { signedClient } from './auth.js';
import { makeCharacter } from './characters.js';
import { createBanter } from './banter.js';
import { createDialog } from './dialog.js';
import { loadStudio } from './episodes.js';
import { playMusic } from './music.js';
import { createPanels } from './panels.js';
import { addLights, pickSpot } from './scene.js';

// Una stanza che si visita da soli (la sede della lega, la redazione della Gazzetta): camera, oggetti da cliccare, personaggi che parlano.
const BASE_FOV = 32; // le distanze di shots e dialoghi sono pensate per questo; con un altro angolo si adattano
const VIEW = { fov: BASE_FOV, pos: new THREE.Vector3(0, 5.2, 21), look: new THREE.Vector3(0, 2.75, -1.5), drift: 0, reach: 0, reachZ: 0, zoom: [1, 1], far: 70 };
const half = (fov) => Math.tan(THREE.MathUtils.degToRad(fov / 2));
const MAX_DPR = 2;

const $ = (s) => document.querySelector(s);
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * key = la voce di "studio" con i testi; closed = cosa dire se manca. Senza key si riceve tutto "studio", o {} se non si carica.
 * music = il motivetto di js/tunes, se non si chiama come key.
 * build(scene, data, sun) → { spots, shots, update(t) }: spots e shots come in hq.js, update(t, camera, actors, luogo) (facoltativo) muove la scenografia, e volendo i personaggi.
 * places (facoltativo, in view) = più inquadrature nella stessa scena, ognuna { pos, look, reach, depth... }: si parte dalla prima. route = { pos: [...], look: [...] }: i punti da cui passa la camera per arrivarci da un luogo che viene prima (al ritorno li rifà all'indietro); in view vale per tutti, senza si va dritti. I pulsanti [data-go] portano a un luogo. from = { pos, look }: da dove arriva quando si apre la pagina. Oggetti e personaggi con place si vedono e si cliccano solo da lì; go(indice) ci porta.
 * people(data) → [{ id, name, color, lines, portrait, x, y, z, turn, patrol, look }]: y = altezza da terra, turn = dove guarda quando non parla, make = chi lo costruisce, se non è un omino (il lupo)
 * scripts (in people, facoltativo) = [[{ chi, testo }]]: al posto di lines, un botta e risposta fra più personaggi; un click per battuta, uno diverso ogni volta. Chi parla insieme riceve lo stesso elenco.
 * tall (in people, facoltativo) = quanto è alto, se non è una persona (i gatti). heard(actor) (facoltativo) = qualcuno ha detto una frase.
 * chatter(data) (facoltativo) → [[{ chi, testo }]]: i battibecchi che fanno da soli, nel fumetto #bubble.
 * view (facoltativo) = inquadratura larga: fov, pos, look, drift (metri di cui la camera segue il mouse), reach (fin dove si può trascinare di lato, se non ci sta tutto), depth (distanza da quello che si trascina, se non è pos.z), reachZ (lo stesso, in profondità; [verso il fondo, verso chi guarda] se non è uguale), zoom ([da, a]: di quanto si può avvicinare e allontanare, con rotella, due dita o pulsanti [data-zoom]), far (fin dove si vede), ground ((x, z) → altezza del terreno: spostandosi la camera ci sale sopra)
 * objects(data, { panels, look, leave, go, db, say, converse }) → { id: { label, ready, open } }: label e open ricevono l'indice dello spot; look(shot, show) avvicina la camera e apre una schermata; leave(shot, href) si avvicina e cambia pagina; say(id) fa parlare un personaggio, se intanto non succede altro; converse([{ chi, testo }]) fa partire un botta e risposta.
 */
async function enter({ key, music = key, closed, background, sun, light, build, people, objects, view, heard, chatter }) {
  const places = (view?.places ?? [{}]).map((p) => ({ ...VIEW, ...view, ...p }));
  let here = 0;
  let wide = places[here];
  const depth = () => wide.depth ?? wide.pos.z;
  const near = half(BASE_FOV) / half(wide.fov);
  const db = await signedClient().catch((err) => { console.error(err); return null; }); // Supabase non raggiungibile: si vede la demo
  const [studio] = await Promise.all([loadStudio(db).catch((err) => { if (key) throw err; console.error(err); return null; }), document.fonts.load('800 20px "Archivo Scena"').catch(console.error)]);
  const data = key ? studio?.[key] : studio ?? {};
  if (!data) throw new Error(closed);

  // --- scena ---
  const canvas = $('#stage');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(background);
  const dim = addLights(scene, new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture);
  dim(light);
  dim.sun.color.set(sun);
  const camera = new THREE.PerspectiveCamera(wide.fov, 1, 1, wide.far);
  const { spots, shots, update } = build(scene, data, dim.sun);

  const actors = people(data).map((a) => {
    const actor = (a.make ?? makeCharacter)(a.look);
    actor.group.position.set(a.x, a.y ?? 0, a.z);
    scene.add(actor.group);
    return { ...a, ...actor };
  });

  // --- cosa si clicca ---
  const mode = document.body.classList;
  const dialog = createDialog(document.body);
  const panels = createPanels($('#panel'));
  let speaker = null; // chi parla
  let shot = null; // la cosa che si guarda da vicino

  let script = []; // le battute che mancano, se si ascolta un botta e risposta
  function hush() {
    if (dialog.typing) dialog.finish();
    mode.remove('talking');
    speaker = null;
    script = [];
  }
  const phrases = new Map(); // a che frase è arrivato ognuno
  function say(actor, text) {
    const { name, color, portrait } = actor;
    mode.add('talking');
    speaker = actor;
    dialog.show({ kind: 'line', text, who: { name, color, portrait } }, 0, 1);
    heard?.(actor);
  }
  function talk(actor) {
    const { id, lines, scripts } = actor;
    const list = scripts?.length ? scripts : lines;
    const key = scripts?.length ? scripts : id; // un botta e risposta è di tutti quelli che ci parlano
    const n = ((phrases.get(key) ?? -1) + 1) % list.length;
    phrases.set(key, n);
    if (!scripts?.length) return say(actor, list[n]);
    converse(list[n]);
  }
  const converse = (lines) => { script = [...lines]; nextLine(); };
  function nextLine() {
    const { chi, testo } = script.shift();
    say(actors.find((a) => a.id === chi), testo);
  }
  function look(id, show) {
    hush();
    shot = shots[id];
    show();
  }
  $('#panel').addEventListener('close', () => { shot = null; });
  const fadeMusic = playMusic(music);
  function leave(id, href) {
    look(id, () => mode.add('leaving'));
    fadeMusic(0);
    setTimeout(() => { location.href = href; }, reducedMotion ? 0 : 900);
  }
  let flight = null; // il volo da un luogo all'altro: { path, gaze, k, seconds }
  function fly(to, { pos = [], look: looks = [] } = {}, seconds = 5.5) {
    const curve = (points) => new THREE.CatmullRomCurve3(points, false, 'centripetal');
    flight = { path: curve([eye.clone(), ...pos, to.pos]), gaze: curve([aim.clone(), ...looks, to.look]), k: 0, seconds: reducedMotion ? 0.001 : seconds };
    mode.add('flying');
    $('#tag').classList.remove('on');
  }
  function go(i) {
    if (i === here || flight) return;
    hush();
    const way = places[Math.max(i, here)].route; // senza route ci si va dritti
    const route = way && i < here ? { pos: [...way.pos].reverse(), look: [...way.look].reverse() } : way;
    here = i;
    wide = places[i];
    Object.assign(pan, { x: 0, z: 0 });
    zoom = 1;
    fly(wide, route, route ? 5.5 : 2.6);
    showButtons();
  }
  addEventListener('pageshow', (e) => { // si può tornare con "indietro" e ritrovare la pagina com'era
    shot = null;
    mode.remove('leaving');
    if (e.persisted) fadeMusic(1);
  });
  const SPOTS = {
    ...objects(data, { panels, look, leave, go, db, converse, say: (id) => { if (!busy() && !mode.contains('leaving')) talk(actors.find((a) => a.id === id)); } }),
    ...Object.fromEntries(actors.map((a) => [a.id, { label: a.name, ready: a.lines?.length, place: a.place, open: () => talk(a) }])),
  };
  const visible = ({ ready, place }) => ready && (place ?? here) === here; // c'è, e si vede da qui
  for (const [id, spot] of Object.entries(SPOTS)) {
    let button = $(`[data-spot="${id}"]`);
    if (!button) $('.lounge-nav').append(button = Object.assign(document.createElement('button'), { type: 'button', className: 'on-focus', textContent: spot.label }));
    spot.button = button;
    button.addEventListener('click', () => { if (!flight) spot.open(); });
  }
  function showButtons() {
    for (const spot of Object.values(SPOTS)) spot.button.hidden = !visible(spot);
    for (const b of document.querySelectorAll('[data-go]')) b.ariaCurrent = Number(b.dataset.go) === here;
  }
  showButtons();
  for (const b of document.querySelectorAll('[data-go]')) b.addEventListener('click', () => go(Number(b.dataset.go)));

  const tallness = (a) => a.tall ?? 2.6;
  let pointer = null; // dov'è il mouse, da -1 a 1: tutti lo seguono con lo sguardo
  function find(e) {
    const bodies = actors.map((a) => [a.id, a.group.position.clone().add(new THREE.Vector3(0, tallness(a) / 2, 0)), a.tall ? a.tall * 0.6 : 0.7, tallness(a) / 2]);
    const spot = pickSpot(canvas, [...bodies, ...spots].filter(([id]) => visible(SPOTS[id])), camera, e.clientX, e.clientY);
    const found = flight ? null : spot;
    const tag = $('#tag');
    tag.classList.toggle('on', !!found && e.type !== 'click');
    canvas.style.cursor = found ? 'pointer' : 'default';
    if (!found) return null;
    const { label } = SPOTS[found.id];
    tag.textContent = typeof label === 'function' ? label(found.index) : label;
    const side = tag.offsetWidth / 2 + 8;
    tag.style.left = `${Math.min(innerWidth - side, Math.max(side, found.x))}px`;
    tag.style.top = `${Math.max(110, found.top)}px`;
    return found;
  }
  // trascinando ci si sposta: di lato, perché sui telefoni la stanza non ci sta tutta, o in giro per la mappa
  const pan = { x: 0, z: 0 };
  let zoom = 1; // meno = più vicino
  const fingers = new Map(); // pointerId → [x, y]
  let moved = false; // è un trascinamento, non un click
  const tilt = (wide.pos.y - wide.look.y) / wide.pos.distanceTo(wide.look); // quanto si guarda dall'alto: accorcia le profondità
  const span = () => slope() * depth() * zoom; // mezza larghezza inquadrata
  function clampPan() {
    const x = Math.max(0, wide.reach - span());
    const [north, south] = [wide.reachZ].flat();
    const seen = span() / camera.aspect / tilt;
    const [from, to] = [seen - north, (south ?? north) - seen];
    pan.x = THREE.MathUtils.clamp(pan.x, -x, x);
    pan.z = from < to ? THREE.MathUtils.clamp(pan.z, from, to) : (from + to) / 2; // se ci sta tutto, si sta in mezzo
  }
  /** Sposta la vista di (dx, dy) pixel. */
  function slide(dx, dy) {
    const metre = (2 * span()) / innerWidth;
    pan.x -= dx * metre;
    pan.z -= (dy * metre) / tilt;
    clampPan();
  }
  /** Avvicina (k < 1) o allontana, tenendo fermo il punto (px, py). */
  function zoomBy(k, px = innerWidth / 2, py = innerHeight / 2) {
    const next = THREE.MathUtils.clamp(zoom * k, ...wide.zoom);
    const metre = ((2 * span()) / innerWidth) * (1 - next / zoom);
    pan.x += (px - innerWidth / 2) * metre;
    pan.z += ((py - innerHeight / 2) * metre) / tilt;
    zoom = next;
    clampPan();
  }
  const busy = () => speaker || shot || flight;
  if (wide.reach) {
    canvas.style.touchAction = 'none';
    canvas.addEventListener('pointerdown', (e) => {
      if (!fingers.size) moved = false;
      fingers.set(e.pointerId, [e.clientX, e.clientY]);
    });
    for (const type of ['pointerup', 'pointercancel']) addEventListener(type, (e) => fingers.delete(e.pointerId));
    addEventListener('pointermove', (e) => {
      const from = fingers.get(e.pointerId);
      if (!from || busy()) return;
      if (!e.buttons) return fingers.delete(e.pointerId);
      const to = [e.clientX, e.clientY];
      const other = [...fingers].find(([id]) => id !== e.pointerId)?.[1];
      if (!other && !moved && Math.hypot(to[0] - from[0], to[1] - from[1]) < 8) return;
      moved = true;
      fingers.set(e.pointerId, to);
      if (!other) return slide(to[0] - from[0], to[1] - from[1]);
      const apart = (p) => Math.max(20, Math.hypot(p[0] - other[0], p[1] - other[1]));
      slide((to[0] - from[0]) / 2, (to[1] - from[1]) / 2);
      zoomBy(apart(from) / apart(to), (to[0] + other[0]) / 2, (to[1] + other[1]) / 2);
    });
  }
  if (wide.zoom[0] < wide.zoom[1]) {
    canvas.addEventListener('wheel', (e) => {
      e.preventDefault();
      if (!busy()) zoomBy(Math.exp(THREE.MathUtils.clamp(e.deltaY * (e.deltaMode ? 16 : 1), -120, 120) * (e.ctrlKey ? 0.01 : 0.002)), e.clientX, e.clientY);
    }, { passive: false });
    for (const b of document.querySelectorAll('[data-zoom]')) b.addEventListener('click', () => { if (!busy()) zoomBy(Number(b.dataset.zoom)); });
  }
  canvas.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    pointer = (e.clientX / innerWidth) * 2 - 1;
    if (fingers.size && moved) $('#tag').classList.remove('on');
    else find(e);
  });
  canvas.addEventListener('pointerleave', () => {
    pointer = null;
    $('#tag').classList.remove('on');
  });
  const advance = () => (dialog.typing ? dialog.finish() : script.length ? nextLine() : hush());
  canvas.addEventListener('click', (e) => {
    if (moved) return; // era un trascinamento
    const spot = find(e);
    if (mode.contains('leaving')) return;
    if (spot) SPOTS[spot.id].open(spot.index);
    else advance();
  });
  $('.dialog').addEventListener('click', advance);
  document.addEventListener('keydown', (e) => {
    if (!speaker || !['Enter', ' ', 'Escape'].includes(e.key)) return;
    if (e.key !== 'Escape' && !script.length && e.target.closest?.('button, a')) return; // a botta e risposta finito i pulsanti tornano a fare il loro
    e.preventDefault();
    if (e.key === 'Escape') hush();
    else advance();
  });

  // --- i battibecchi a riposo ---
  let chatting = null; // chi parla nel fumetto
  const headOf = (id) => {
    const a = actors.find((b) => b.id === id);
    tmp.copy(a.group.position).add({ x: 0, y: a.tall ?? 2.3, z: 0 }).project(camera);
    return { x: ((tmp.x + 1) / 2) * canvas.clientWidth, y: ((1 - tmp.y) / 2) * canvas.clientHeight };
  };
  if (chatter) createBanter($('#bubble'), { headOf, setChatter(id) { chatting = id; } }, () => !busy() && !document.hidden, { first: 4000, pause: 7000, can: ([{ chi }]) => {
    const a = actors.find((b) => b.id === chi);
    const { x } = headOf(chi);
    return (a.place ?? here) === here && x > 40 && x < canvas.clientWidth - 40;
  } }).lines = chatter(data);

  // --- camera e movimento ---
  function resize() {
    renderer.setPixelRatio(Math.min(devicePixelRatio, MAX_DPR));
    renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
    camera.aspect = canvas.clientWidth / canvas.clientHeight;
    camera.fov = wide.fov * Math.min(1.7, Math.max(1, 1.75 / camera.aspect)); // sugli schermi stretti si allarga
    camera.updateProjectionMatrix();
  }
  new ResizeObserver(resize).observe(canvas);
  resize();

  const eye = wide.pos.clone();
  if (wide.zoom[1] > 1) eye.sub(wide.look).multiplyScalar(1.3).add(wide.look); // sulla mappa si arriva planando
  const aim = wide.look.clone();
  const eyeGoal = new THREE.Vector3();
  const aimGoal = new THREE.Vector3();
  const tmp = new THREE.Vector3();
  const slope = () => Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.aspect; // mezza larghezza inquadrata a un metro
  let pace = 0;
  if (wide.from && !reducedMotion) {
    eye.copy(wide.from.pos);
    aim.copy(wide.from.look);
    fly(wide, {}, 4.5);
  }

  function frame(t, dt) {
    if (flight) {
      flight.k = Math.min(1, flight.k + dt / flight.seconds);
      const u = THREE.MathUtils.smootherstep(flight.k, 0, 1);
      flight.path.getPoint(u, eyeGoal);
      flight.gaze.getPoint(u, aimGoal);
      if (flight.k === 1) {
        flight = null;
        mode.remove('flying');
      }
    } else if (speaker) {
      const p = speaker.group.position;
      const size = speaker.tall ? 0.55 : 1; // a un gatto ci si avvicina di più
      const x = p.x + (speaker.portrait ? Math.min(1.7, slope() * 9.5 * near * 0.5) : 0); // il ritratto sta a destra: chi parla va a sinistra
      eyeGoal.set(x + (wide.look.x - x) * 0.15, p.y + (0.75 + 2.25 * near) * size, p.z + 9.5 * near * size);
      aimGoal.set(x, p.y + 0.75 * size - (speaker.tall ? 0.15 : 0), p.z); // in basso c'è il box
    } else if (shot) {
      aimGoal.copy(shot.look);
      const far = Math.max(near, shot.half / slope() / shot.pos.distanceTo(shot.look)); // se non ci sta tutto, ci si allontana
      eyeGoal.copy(shot.pos).sub(shot.look).multiplyScalar(far).add(shot.look);
    } else {
      clampPan(); // la finestra può essere cambiata
      const drift = reducedMotion ? 0 : wide.drift * (pointer ?? Math.sin(t * 0.25) * 0.6);
      aimGoal.copy(wide.look).add(tmp.set(pan.x, 0, pan.z));
      aimGoal.y += wide.ground?.(aimGoal.x, aimGoal.z) ?? 0;
      eyeGoal.copy(wide.pos).sub(wide.look).multiplyScalar(zoom).add(aimGoal);
      eyeGoal.x += drift * zoom;
    }
    const k = reducedMotion || flight ? 1 : 1 - Math.exp(-dt * (fingers.size && moved ? 14 : wide.ground && mode.contains('leaving') ? 5 : 3)); // mentre si trascina segue il dito
    camera.position.copy(eye.lerp(eyeGoal, k));
    camera.lookAt(aim.lerp(aimGoal, k));

    // guardano tutti la stessa cosa: chi parla, il mouse, o la stanza da un lato all'altro
    const gaze = speaker ? camera.position.x : aim.x + (pointer ?? (reducedMotion ? 0 : Math.sin(t * 0.5) * 0.8)) * slope() * eye.distanceTo(aim);
    for (const a of actors) {
      let walk = a.walk ?? 0; // la scenografia può far camminare qualcuno (walk) o metterlo in posa (act): vedi update di build
      let turn = speaker === a ? 0 : a.turn ?? 0;
      if (a.patrol && !reducedMotion && speaker !== a) {
        pace += dt * 0.45;
        const speed = Math.cos(pace);
        a.group.position.x = a.x + Math.sin(pace) * a.patrol;
        turn = Math.sign(speed) * 1.2 * Math.min(1, Math.abs(speed) * 3);
        walk = Math.min(1, Math.abs(speed) * 1.5) * 0.35;
      }
      a.group.rotation.y += (turn - a.group.rotation.y) * (1 - Math.exp(-dt * 5));
      a.group.worldToLocal(tmp.set(gaze, 0, 6));
      const talking = a === speaker;
      a.talking = talking;
      a.update(t, dt, { talking: talking || a.id === chatting, speaking: (talking && dialog.typing) || a.id === chatting, walk: talking ? 0 : walk, act: a.act, yaw: THREE.MathUtils.clamp(Math.atan2(tmp.x, tmp.z), -0.9, 0.9) });
    }
    update?.(reducedMotion ? 0 : t, camera, actors, here);
    renderer.render(scene, camera);
  }
  const clock = new THREE.Clock();
  renderer.setAnimationLoop(() => {
    const dt = Math.min(clock.getDelta(), 0.1);
    frame(clock.elapsedTime, dt);
  });
}

/** Apre la stanza; se non si può, lo dice in alto. */
export const openRoom = (room) => enter(room).catch((err) => {
  console.error(err);
  $('#notice').textContent = `${err.message}.`;
  $('#notice').hidden = false;
});
