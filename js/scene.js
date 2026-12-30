import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { CAST, HOST, ORACLE, PITCHSIDE, SEATS } from './cast.js';
import { makeCharacter } from './characters.js';
import { ballTexture, buildStudio, CORNER, SCREEN } from './studio.js';
import { addBreakfast, addChristmas, isChristmas, makePitchSign } from './decor.js';
import { buildPitchside } from './pitchside.js';

const WIDE = { pos: new THREE.Vector3(0, 5.6, 19), look: new THREE.Vector3(0, 2.3, -1.5) };
const FOV = 32;
const CLOSE = 13.2; // distanza della camera da chi parla: vicina, ma lo schermo resta leggibile
const TV_FOV = 60; // entrando nella TV il campo si allarga: la camera arriva vicina e scavalca gli ospiti
const TV_SECONDS = 1.7;
const MAX_DPR = 2;
const MIN_FRAME_MS = 1000 / 62; // tetto a 60 fps: sugli schermi a 120 Hz la GPU lavora la metà
const SLOW_FRAME_MS = 30; // sotto ~33 fps di media si abbassa la risoluzione (solo se arranca davvero)

// a riposo l'inviato aspetta in salotto: cammina avanti e indietro davanti alle poltrone, a destra
// (sugli schermi stretti più al centro e più avanti, o resterebbe fuori)
const PACING = { x: 5.9, z: 2.6 };
const PACING_NARROW = { x: 2, z: 7.2 };
// chi fa i pronostici sta in secondo piano, vicino all'albero; la x la stringe resize() se lo schermo non ci arriva
const ORACLE_AT = { x: -8.5, y: 0, z: -0.8, rotY: 0.35 };

/** Luci; ritorna dim(k): 1 = piene, 0 = spente. Le stesse per studio e campo, così passando da uno all'altro i personaggi non cambiano. */
export function addLights(scene, environment) {
  scene.environment = environment;
  const sky = new THREE.HemisphereLight(0xfff8ee, 0x8a7a80);
  scene.add(sky);
  const sun = new THREE.DirectionalLight(0xfff6e8);
  sun.position.set(-5, 13, 9);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.03;
  Object.assign(sun.shadow.camera, { left: -13, right: 13, top: 10, bottom: -8, near: 1, far: 34 });
  scene.add(sun);

  // controluce blu: stacca le sagome dallo sfondo
  const rim = new THREE.DirectionalLight(0x8fb0ff);
  rim.position.set(4, 6, -8);
  scene.add(rim);
  const dim = (k) => {
    scene.environmentIntensity = 0.5 * k;
    sky.intensity = 1.3 * k;
    sun.intensity = 2.1 * k;
    rim.intensity = 0.8 * k;
  };
  dim(1);
  dim.sun = sun;
  return dim;
}

const at2d = new THREE.Vector3();
/** Cosa c'è nel punto (px, py) del canvas, fra gli spots [id, centro, mezza larghezza, mezza altezza, index] in metri: { id, index, x, top }, o null. */
export function pickSpot(canvas, spots, camera, px, py) {
  const [w, h] = [canvas.clientWidth, canvas.clientHeight];
  // quello che sta davanti copre quello che sta dietro
  for (const [id, at, halfW, halfH, index] of spots.sort((a, b) => b[1].z - a[1].z)) {
    const meter = h / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.position.distanceTo(at));
    at2d.copy(at).project(camera);
    if (at2d.z > 1) continue; // dietro la camera
    const [x, y] = [((at2d.x + 1) / 2) * w, ((1 - at2d.y) / 2) * h];
    const [rx, ry] = [Math.max(22, halfW * meter), Math.max(22, halfH * meter)]; // mai più piccolo di un dito
    if (Math.abs(px - x) < rx && Math.abs(py - y) < ry) return { id, index, x, top: y - ry };
  }
  return null;
}

/**
 * Scena 3D: lo studio e, dentro la sua TV, il bordo campo.
 * setSpeaker(id|null): sposta camera e faro su chi parla. setPitchside(bool): entra nella TV o ne esce.
 * setSeats(ids, lounge): chi sta in poltrona; lounge = puntata non in corso, c'è anche l'inviato e ogni tanto qualcuno si mette in posa.
 * setVisit(bool): a bordo campo si va anche da soli, a riposo: c'è l'orto e si clicca in giro (pull e kick: vedi pitchside.js).
 * setIntro(shot|null): la sigla prende camera, luci e gesti; shot() dice cosa inquadrare (vedi intro.js).
 * isSpeaking(): la bocca si muove solo se true.
 */
export function createScene(canvas, { isSpeaking = () => false } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  let dpr = Math.min(devicePixelRatio, MAX_DPR);
  renderer.setPixelRatio(dpr);
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x070d26);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  const dim = addLights(scene, environment);

  // faro che segue chi ha la parola
  const spot = new THREE.SpotLight(0xfff2d6, 0, 16, 0.3, 0.8, 1.6);
  spot.position.set(0, 8, 4);
  scene.add(spot, spot.target);

  const camera = new THREE.PerspectiveCamera(FOV, 16 / 9, 1, 60);
  const eye = WIDE.pos.clone(); // posizione in studio, prima dell'eventuale volo verso la TV
  const look = WIDE.look.clone();

  // bordo campo: finché si è in studio lo si vede sulla TV (live), poi direttamente
  const field = buildPitchside();
  addLights(field.scene, environment);
  const live = new THREE.WebGLRenderTarget(1536, Math.round((1536 * SCREEN.h) / SCREEN.w), { type: THREE.HalfFloatType, samples: 4 });

  const { seats, host, setScreen, setLive, spots } = buildStudio(scene, { christmas: isChristmas() });
  const twinkle = isChristmas() ? addChristmas(scene, CORNER, SCREEN) : null;
  const made = {}; // personaggi già costruiti: si fanno solo quando servono
  let chars = {}; // chi è in studio adesso
  const oracleAt = { ...ORACLE_AT };
  let seated = SEATS;
  const sign = makePitchSign();
  scene.add(sign);
  let lounge = false;
  // chi sta battibeccando a riposo (camera ferma), con chi, e fino a quando muove la bocca
  let chatter = { id: null };
  const setChatter = (id, to, ms = 0) => { chatter = { id, to, until: clock.elapsedTime + ms / 1000 }; };
  let pace = 0; // a che punto è la camminata dell'inviato
  /** Chi sta in poltrona, da sinistra a destra. */
  function setSeats(ids, idle = false) {
    seated = ids;
    lounge = idle;
    for (const c of Object.values(chars)) scene.remove(c.group);
    chars = Object.fromEntries([[HOST, host], [ORACLE, oracleAt], ...ids.map((id, i) => [id, seats[i]])].map(([id, place]) => {
      const c = (made[id] ??= makeCharacter(CAST[id].look));
      c.group.position.set(place.x, place.y, place.z);
      c.group.rotation.y = place.rotY;
      scene.add(c.group);
      return [id, c];
    }));
    if (!lounge) return;
    const c = (made.standingReporter ??= makeCharacter({ ...CAST[PITCHSIDE.reporter].look, standing: true }));
    scene.add(c.group);
    chars[PITCHSIDE.reporter] = c;
  }
  setSeats(SEATS, true);

  /** Cosa fa ognuno a riposo: l'inviato cammina, gli altri a turno si mettono in posa. Chi parla sta fermo. */
  function idleMoves(id, c, i, t, dt, still) {
    if (id !== PITCHSIDE.reporter) return { act: still || reducedMotion ? 0 : THREE.MathUtils.smoothstep(Math.sin(t * 0.4 + i * 1.6), 0.94, 0.98) };
    const moving = !still && !reducedMotion;
    if (moving) pace += dt * 0.7;
    const speed = Math.cos(pace);
    const { x, z } = camera.aspect < 1 ? PACING_NARROW : PACING;
    c.group.position.set(x + Math.sin(pace) * 0.7, 0, z);
    const heading = moving ? Math.sign(speed) * 1.25 : -0.3;
    c.group.rotation.y += (heading - c.group.rotation.y) * (1 - Math.exp(-dt * 5));
    return { walk: moving ? Math.min(1, Math.abs(speed) * 1.5) * 0.45 : 0 };
  }

  // il pallone che apre la sigla
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.45, 40, 28), new THREE.MeshStandardMaterial({ map: ballTexture(), roughness: 0.45 }));
  ball.castShadow = true;
  ball.visible = false;
  scene.add(ball);
  let intro = null;

  let speaker = null; // chi parla in studio
  let current = null; // chi parla, ovunque sia
  let pitchside = false;
  let visiting = false;
  // viaggio: 0 = studio, 1 = lo schermo riempie l'inquadratura (qui si cambia scena), 2 = bordo campo
  let trip = 0;
  let studioFov = FOV;
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const goal = { pos: WIDE.pos.clone(), look: WIDE.look.clone(), spot: 0 };

  /** Inquadratura: tutto lo studio, oppure chi parla spostato dal centro senza mai uscire dai bordi. */
  function frameShot() {
    if (!speaker) {
      goal.pos.copy(WIDE.pos);
      goal.look.copy(WIDE.look);
      goal.spot = 0;
      return;
    }
    const p = chars[speaker].group.position;
    const reach = Math.tan(THREE.MathUtils.degToRad(studioFov / 2)) * camera.aspect * CLOSE * 0.45;
    // il ritratto sta a destra: chi ce l'ha viene inquadrato più a sinistra, così non resta coperto
    // (sul telefono il ritratto occupa mezzo schermo: tutto a sinistra)
    const shift = !CAST[speaker].portrait ? 0 : camera.aspect < 1 ? Infinity : 1.7;
    const x = THREE.MathUtils.clamp(p.x * 0.5 + shift, p.x - reach, p.x + reach);
    goal.look.set(x, 1.95, p.z);
    goal.pos.set(x * 0.8, 4.2, p.z + CLOSE);
    goal.spot = 60;
    spot.target.position.set(p.x, 1, p.z);
  }

  function setSpeaker(id) {
    current = id;
    speaker = !pitchside && chars[id] ? id : null;
    frameShot();
  }

  function setVisit(on) {
    visiting = on;
    setPitchside(on);
  }

  function setPitchside(on) {
    if (on) field.setVisit(visiting); // uscendo resta com'è, finché la camera non è fuori dalla TV
    pitchside = on;
    if (reducedMotion) trip = on ? 2 : 0;
    setSpeaker(current);
  }

  function setIntro(shot) {
    if (intro && !shot) { // da qui la camera torna da sola all'inquadratura normale
      eye.copy(camera.position);
      dim(1);
      ball.visible = false;
    }
    intro = shot;
    if (shot) trip = 0;
  }

  /** Un fotogramma della sigla. */
  function renderIntro(t, dt) {
    const { part, id, side, k, light, act } = intro();
    const ease = 1 - (1 - k) ** 3;
    dim(light);
    spot.intensity = part === 'guest' ? 70 : 0;
    ball.visible = part === 'open';
    if (part === 'open') {
      const x = THREE.MathUtils.lerp(6.5, -2.5, k);
      ball.position.set(x, 0.53, 3.4);
      ball.rotation.set(0.3, 0, -x / 0.45);
      camera.position.set(x * 0.15 + 0.5, 1.5 + k * 1.2, 11.5 - k * 1.5);
      look.set(x * 0.2 + 0.4, 1.4, 0);
    } else if (part === 'guest') {
      const p = chars[id].group.position;
      const angle = chars[id].group.rotation.y + side * (0.42 - 0.34 * ease);
      const dist = 6.6 - 1.5 * ease;
      camera.position.set(p.x + Math.sin(angle) * dist, 2.35, p.z + Math.cos(angle) * dist);
      look.set(p.x, 1.55, p.z);
      spot.position.set(p.x, 8, p.z + 4);
      spot.target.position.set(p.x, 1, p.z);
    } else {
      camera.position.lerpVectors(tmp.set(0, 3.4, 11), WIDE.pos, ease);
      look.copy(WIDE.look);
    }
    camera.fov = studioFov;
    camera.lookAt(look);
    camera.updateProjectionMatrix();
    for (const [who, c] of Object.entries(chars)) {
      tmp.copy(camera.position);
      c.group.worldToLocal(tmp);
      const yaw = THREE.MathUtils.clamp(Math.atan2(tmp.x, tmp.z), -0.9, 0.9);
      c.update(t, dt, { yaw, act: part === 'final' || who === id ? act : 0 });
    }
    setLive(null);
    renderer.render(scene, camera);
  }

  function resize() {
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    renderer.setPixelRatio(dpr);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // su schermi stretti allarga l'inquadratura per non tagliare presentatore e poltrone
    studioFov = w / h < 1.3 ? FOV * Math.min(2.2, 1.3 / (w / h)) : FOV;
    // la freccia per il bordo campo sta a destra, dentro l'inquadratura; sui telefoni davanti a sinistra
    if (camera.aspect < 1) sign.position.set(-2, -0.9, 6.8); // più bassa, o copre Enrico
    else sign.position.set(THREE.MathUtils.clamp(Math.tan(THREE.MathUtils.degToRad(studioFov / 2)) * camera.aspect * 18.2 - 1.3, 7, 8.4), 0, 0.8);
    oracleAt.x = Math.max(ORACLE_AT.x, 0.9 - Math.tan(THREE.MathUtils.degToRad(studioFov / 2)) * camera.aspect * (WIDE.pos.z - ORACLE_AT.z));
    chars[ORACLE].group.position.x = oracleAt.x;
    sign.rotation.y = camera.aspect < 1 ? 0.1 : -0.25;
    frameShot();
  }
  new ResizeObserver(resize).observe(canvas);
  resize();

  const tmp = new THREE.Vector3();
  const clock = new THREE.Clock();
  let lastFrame = 0;
  const perf = { since: 0, frames: 0, total: 0 };

  // ponytail: la risoluzione scende soltanto (mai su), per non oscillare; basta ricaricare per ripartire dal massimo
  function adaptResolution(now, frameMs) {
    if (!perf.since) perf.since = now;
    perf.frames++;
    perf.total += frameMs;
    if (now - perf.since < 1500) return;
    if (perf.total / perf.frames > SLOW_FRAME_MS && dpr > 1) {
      dpr = Math.max(1, dpr - 0.25);
      resize();
    }
    Object.assign(perf, { since: now, frames: 0, total: 0 });
  }

  renderer.setAnimationLoop((now) => {
    if (now - lastFrame < MIN_FRAME_MS) return;
    // si misura dopo i primi secondi (compilazione shader) e si scartano le pause (tab in background)
    if (clock.elapsedTime > 2 && now - lastFrame < 250) adaptResolution(now, now - lastFrame);
    lastFrame = now;
    const dt = Math.min(clock.getDelta(), 0.1);
    const t = clock.elapsedTime;
    if (intro) return renderIntro(t, dt);
    const k = 1 - Math.exp(-dt * 2.5);
    const step = dt / TV_SECONDS;
    trip = pitchside ? Math.min(2, trip + step) : Math.max(0, trip - step * 1.3);
    // parte di schermo che riempie la finestra, senza bordi: tutta l'altezza o, se la finestra è larga, meno
    const seen = Math.min(SCREEN.h, SCREEN.w / camera.aspect);
    const speaking = isSpeaking();

    if (trip > 0) field.update(t, dt, { speaker: pitchside ? current : null, speaking });
    if (trip >= 1) {
      // al cambio di scena l'inquadratura è identica a quella vista nella TV, poi si sposta su chi parla
      field.frame(camera.aspect, seen / SCREEN.h, THREE.MathUtils.smoothstep(trip, 1, 2));
      renderer.render(field.scene, field.camera);
      return;
    }

    eye.lerp(goal.pos, k);
    eye.x += Math.sin(t * 0.25) * 0.004; // leggero respiro di camera
    look.lerp(goal.look, k);
    const zoom = THREE.MathUtils.smootherstep(trip, 0, 1);
    camera.fov = THREE.MathUtils.lerp(studioFov, TV_FOV, zoom);
    const dist = seen / 2 / Math.tan(THREE.MathUtils.degToRad(TV_FOV / 2));
    camera.position.lerpVectors(eye, tmp.set(0, SCREEN.y, SCREEN.z + dist), zoom);
    camera.lookAt(tmp.set(0, SCREEN.y, SCREEN.z).lerp(look, 1 - zoom));
    camera.updateProjectionMatrix();

    spot.intensity += (goal.spot - spot.intensity) * k;
    spot.position.lerp(tmp.set(spot.target.position.x, 8, spot.target.position.z + 4), k);

    sign.visible = lounge && !(speaker && camera.aspect < 1); // lì davanti coprirebbe chi parla
    if (twinkle && !reducedMotion) twinkle(t);
    const focus = speaker ?? chatter.id;
    for (const [i, [id, c]] of Object.entries(chars).entries()) {
      const talking = id === focus;
      // chi parla guarda la camera (o quello con cui battibecca), gli altri guardano chi parla
      const target = chars[talking && !speaker ? chatter.to : focus];
      tmp.copy(target && target !== c ? target.group.position : camera.position);
      c.group.worldToLocal(tmp);
      const yaw = THREE.MathUtils.clamp(Math.atan2(tmp.x, tmp.z), -0.9, 0.9);
      c.update(t, dt, { talking, speaking: talking && (speaker ? speaking : t < chatter.until), yaw, ...(lounge && idleMoves(id, c, i, t, dt, !!focus)) });
    }
    setLive(trip > 0 ? live.texture : null);
    if (trip > 0) {
      field.frame(SCREEN.w / SCREEN.h, 1, 0);
      renderer.setRenderTarget(live);
      renderer.render(field.scene, field.camera);
      renderer.setRenderTarget(null);
    }
    renderer.render(scene, camera);
  });

  // cosa si può cliccare: [id, centro, mezza larghezza, mezza altezza] in metri
  const OBJECTS = [['cone', spots.cone, 0.45, 0.5], ['sede', spots.phone, 0.45, 0.35], ['gazzetta', spots.paper, 0.38, 0.2], ['bar', spots.beer, 0.2, 0.26], ['tactics', spots.tactics, 1.1, 1.45], ['jersey', spots.jersey, 1, 1], ['trophy', spots.trophy, 0.5, 0.65]];
  const PLAY = ['play', spots.play, 2.1, 1.25];
  const BREAKFAST = ['breakfast', spots.breakfast, 0.42, 0.3];
  let breakfast = false;
  function setBreakfast(name) {
    if (breakfast) return;
    breakfast = true;
    addBreakfast(scene, spots.breakfast, name);
  }
  /** Cosa c'è nel punto (px, py) dello schermo: { id, index, x, top } con il bordo alto in pixel, o null. Personaggi e play solo a riposo; durante sigla, intervista e viaggi niente. */
  function hotspot(px, py) {
    if (visiting && trip === 2) return pickSpot(canvas, field.spots(), field.camera, px, py);
    if (intro || trip > 0) return null;
    const people = lounge ? Object.entries(chars).map(([id, c]) => [id, c.group.position.clone().setY(c.group.position.y + 1.15), 0.7, 1.15]) : [];
    const arrow = sign.visible ? [['pitch', sign.position.clone().setY(sign.position.y + 2.95), 1.1, 0.5]] : [];
    return pickSpot(canvas, [...people, ...OBJECTS, ...arrow, ...(breakfast ? [BREAKFAST] : []), ...(lounge ? [PLAY] : [])], camera, px, py);
  }

  /** Punto sopra la testa di un personaggio, in pixel. */
  function headOf(id) {
    const p = chars[id].group.position;
    tmp.set(p.x, p.y + 2.45, p.z).project(camera);
    return { x: ((tmp.x + 1) / 2) * canvas.clientWidth, y: ((1 - tmp.y) / 2) * canvas.clientHeight };
  }

  /** Lo stesso, per i due che chiacchierano a bordo campo. */
  function pitchHeadOf(id) {
    const { x, y } = field.headOf(id);
    return { x: ((x + 1) / 2) * canvas.clientWidth, y: ((1 - y) / 2) * canvas.clientHeight };
  }

  return { pitch: { setChatter: field.setChatter, headOf: pitchHeadOf }, setSpeaker, setChatter, setBreakfast, headOf, setScreen, setPitchside, setVisit, setReporter: field.setReporter, pull: field.pull, kick: field.kick, setIntro, setSeats, hotspot, get seats() { return seated; } };
}
