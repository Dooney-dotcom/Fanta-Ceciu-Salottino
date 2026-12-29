import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { signedClient } from './auth.js';
import { makeCharacter } from './characters.js';
import { createDialog } from './dialog.js';
import { loadStudio } from './episodes.js';
import { createPanels } from './panels.js';
import { addLights, pickSpot } from './scene.js';

// Una stanza che si visita da soli (la sede della lega, la redazione della Gazzetta): camera, oggetti da cliccare, personaggi che parlano.
const FOV = 32;
const WIDE = { pos: new THREE.Vector3(0, 5.2, 21), look: new THREE.Vector3(0, 2.75, -1.5) };
const MAX_DPR = 2;

const $ = (s) => document.querySelector(s);
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * key = la voce di "studio" con i testi; closed = cosa dire se manca.
 * build(scene, data) → { spots, shots, update(t) }: spots e shots come in hq.js, update (facoltativo) muove la scenografia.
 * people(data) → [{ id, name, color, lines, portrait, x, z, patrol, look }]
 * objects(data, { panels, look, db }) → { id: { label, ready, open } }: label e open ricevono l'indice dello spot; look(shot, show) avvicina la camera e apre una schermata.
 */
async function enter({ key, closed, background, sun, light, build, people, objects }) {
  const db = await signedClient().catch((err) => { console.error(err); return null; }); // Supabase non raggiungibile: si vede la demo
  const [studio] = await Promise.all([loadStudio(db), document.fonts.load('italic 800 20px "Barlow Condensed"').catch(console.error)]);
  const data = studio?.[key];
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
  const camera = new THREE.PerspectiveCamera(FOV, 1, 1, 70);
  const { spots, shots, update } = build(scene, data);

  const actors = people(data).map((a) => {
    const actor = makeCharacter(a.look);
    actor.group.position.set(a.x, 0, a.z);
    scene.add(actor.group);
    return { ...a, ...actor };
  });

  // --- cosa si clicca ---
  const mode = document.body.classList;
  const dialog = createDialog(document.body);
  const panels = createPanels($('#panel'));
  let speaker = null; // chi parla
  let shot = null; // la cosa che si guarda da vicino

  function hush() {
    if (dialog.typing) dialog.finish();
    mode.remove('talking');
    speaker = null;
  }
  const phrase = {}; // a che frase è arrivato ognuno
  function talk(actor) {
    const { id, lines, name, color, portrait } = actor;
    phrase[id] = ((phrase[id] ?? -1) + 1) % lines.length;
    mode.add('talking');
    speaker = actor;
    dialog.show({ kind: 'line', text: lines[phrase[id]], who: { name, color, portrait } }, 0, 1);
  }
  function look(id, show) {
    hush();
    shot = shots[id];
    show();
  }
  $('#panel').addEventListener('close', () => { shot = null; });
  const SPOTS = {
    ...objects(data, { panels, look, db }),
    ...Object.fromEntries(actors.map((a) => [a.id, { label: a.name, ready: a.lines?.length, open: () => talk(a) }])),
  };
  for (const [id, spot] of Object.entries(SPOTS)) {
    let button = $(`[data-spot="${id}"]`);
    if (!button) $('.lounge-nav').append(button = Object.assign(document.createElement('button'), { type: 'button', className: 'on-focus', textContent: spot.label }));
    button.hidden = !spot.ready;
    button.addEventListener('click', () => spot.open());
  }

  let pointer = null; // dov'è il mouse, da -1 a 1: tutti lo seguono con lo sguardo
  function find(e) {
    const bodies = actors.map((a) => [a.id, a.group.position.clone().setY(1.3), 0.7, 1.3]);
    const spot = pickSpot(canvas, [...bodies, ...spots], camera, e.clientX, e.clientY);
    const found = spot && SPOTS[spot.id].ready ? spot : null;
    const tag = $('#tag');
    tag.classList.toggle('on', !!found && e.type !== 'click');
    canvas.style.cursor = found ? 'pointer' : 'default';
    if (!found) return null;
    const { label } = SPOTS[found.id];
    tag.textContent = typeof label === 'function' ? label(found.index) : label;
    const half = tag.offsetWidth / 2 + 8;
    tag.style.left = `${Math.min(innerWidth - half, Math.max(half, found.x))}px`;
    tag.style.top = `${Math.max(110, found.top)}px`;
    return found;
  }
  canvas.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    pointer = (e.clientX / innerWidth) * 2 - 1;
    find(e);
  });
  canvas.addEventListener('pointerleave', () => {
    pointer = null;
    $('#tag').classList.remove('on');
  });
  const advance = () => (dialog.typing ? dialog.finish() : hush());
  canvas.addEventListener('click', (e) => {
    const spot = find(e);
    if (spot) SPOTS[spot.id].open(spot.index);
    else advance();
  });
  $('.dialog').addEventListener('click', advance);
  document.addEventListener('keydown', (e) => {
    if (!speaker || !['Enter', ' ', 'Escape'].includes(e.key) || e.target.closest?.('button, a')) return;
    advance();
    e.preventDefault();
  });

  // --- camera e movimento ---
  function resize() {
    renderer.setPixelRatio(Math.min(devicePixelRatio, MAX_DPR));
    renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
    camera.aspect = canvas.clientWidth / canvas.clientHeight;
    camera.fov = FOV * Math.min(1.7, Math.max(1, 1.75 / camera.aspect)); // sugli schermi stretti si allarga
    camera.updateProjectionMatrix();
  }
  new ResizeObserver(resize).observe(canvas);
  resize();

  const eye = WIDE.pos.clone();
  const aim = WIDE.look.clone();
  const eyeGoal = new THREE.Vector3();
  const aimGoal = new THREE.Vector3();
  const tmp = new THREE.Vector3();
  const slope = () => Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.aspect; // mezza larghezza inquadrata a un metro
  let pace = 0;

  function frame(t, dt) {
    if (speaker) {
      const p = speaker.group.position;
      const x = p.x + (speaker.portrait ? Math.min(1.7, slope() * 9.5 * 0.5) : 0); // il ritratto sta a destra: chi parla va a sinistra
      eyeGoal.set(x * 0.85, 3, p.z + 9.5);
      aimGoal.set(x, 0.75, p.z); // in basso c'è il box
    } else if (shot) {
      aimGoal.copy(shot.look);
      const far = Math.max(1, shot.half / slope() / shot.pos.distanceTo(shot.look)); // se non ci sta tutto, ci si allontana
      eyeGoal.copy(shot.pos).sub(shot.look).multiplyScalar(far).add(shot.look);
    } else {
      eyeGoal.copy(WIDE.pos);
      aimGoal.copy(WIDE.look);
    }
    const k = reducedMotion ? 1 : 1 - Math.exp(-dt * 3);
    camera.position.copy(eye.lerp(eyeGoal, k));
    camera.lookAt(aim.lerp(aimGoal, k));

    // guardano tutti la stessa cosa: chi parla, il mouse, o la stanza da un lato all'altro
    const gaze = speaker ? camera.position.x : aim.x + (pointer ?? (reducedMotion ? 0 : Math.sin(t * 0.5) * 0.8)) * slope() * eye.distanceTo(aim);
    for (const a of actors) {
      let walk = 0;
      let turn = 0;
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
      a.update(t, dt, { talking, speaking: talking && dialog.typing, walk, yaw: THREE.MathUtils.clamp(Math.atan2(tmp.x, tmp.z), -0.9, 0.9) });
    }
    if (!reducedMotion) update?.(t);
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
