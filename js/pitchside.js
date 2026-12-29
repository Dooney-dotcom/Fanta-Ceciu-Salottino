import * as THREE from 'three';
import { std, flat, mesh, G, canvasTexture, mergeStatic } from './toon.js';
import { ballTexture, heading } from './studio.js';
import { CAST, PITCHSIDE } from './cast.js';
import { makeCharacter } from './characters.js';
import { buildGarden } from './garden.js';

// Lo stadio visto da bordo campo, con l'intervista. È la scena che si vede dentro la TV dello studio.
const FOV = 32;
const TWO_SHOT = { pos: new THREE.Vector3(0, 2.6, 9.4), look: new THREE.Vector3(0, 1.35, 0) };
const PLACES = {
  reporter: { guest: { x: -0.95, rotY: 0.45 }, reporter: { x: 0.95, rotY: -0.45 } },
  duo: { guest: { x: -1.7, rotY: 0.45 }, duo: { x: 1.05, rotY: -0.3 } }, // sono in due: il primo ospite si fa più in là
};

// la visita dal salottino: orto e porta nella stessa inquadratura. Le x di chi c'è, al posto di PLACES
const VISIT = { pos: new THREE.Vector3(0.6, 3.4, 13), look: new THREE.Vector3(0.6, 1.9, 0) };
const VISIT_PLACES = { reporter: { x: 5, z: 0.15, rotY: -0.95 }, duo: { x: 0.4, z: -9, rotY: 0 } }; // la coppia sta fra la traiettoria dei tiri e lo spaventapasseri
const BALL = { interview: [-2.5, 0.32, 0.3], visit: [-1.3, 0.32, 1.1] };
const GOAL = { x: -5, half: 3.4, h: 3, z: -14 };
const KICK_SECONDS = 1;
const KICK_REST = 1; // quanto resta dov'è finito prima di tornare sul dischetto

/** Spalti pieni: texture piccola, quindi morbida da lontano e senza sfarfallio. */
const crowd = () => canvasTexture(512, 64, (g, w, h) => {
  g.fillStyle = '#152a66';
  g.fillRect(0, 0, w, h);
  const tones = ['#4668b8', '#2f4d9c', '#9a8656', '#3a5aab', '#243f88', '#6d8bd0'];
  for (let y = 0; y < h / 5; y++) for (let x = 0; x < w / 5; x++) {
    g.fillStyle = tones[(x * 13 + y * 29 + ((x * y) % 7)) % tones.length];
    g.fillRect(x * 5 + (y % 2) * 2, y * 5, 3.4, 3.4);
  }
}, { repeat: [5, 1] });

const grass = () => canvasTexture(64, 1024, (g, w, h) => {
  for (let i = 0; i < 12; i++) {
    g.fillStyle = i % 2 ? '#2c8f4c' : '#268143';
    g.fillRect(0, (i * h) / 12, w, h / 12 + 1);
  }
});

/** Cartelloni: una scritta sola, spostata a destra della porta per non finire dietro la rete. */
const boards = () => {
  const tex = canvasTexture(2048, 74, (g, w, h) => {
    g.fillStyle = '#14265c';
    g.fillRect(0, 0, w, h);
    g.font = heading(52);
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillStyle = '#ffcf5c';
    g.fillText('IL SALOTTINO DEL FANTA CECIU', w / 2, h / 2 + 3);
  }, { repeat: [2, 1] });
  tex.offset.x = 0.36;
  return tex;
};

const net = () => canvasTexture(512, 256, (g, w, h) => {
  g.strokeStyle = 'rgba(255,255,255,.75)';
  g.lineWidth = 3;
  for (let x = 0; x <= w; x += 32) g.strokeRect(x, -4, 32, h + 8);
  for (let y = 0; y <= h; y += 32) g.strokeRect(-4, y, w + 8, 32);
});

const glow = () => canvasTexture(128, 128, (g, w) => {
  const c = w / 2;
  const grad = g.createRadialGradient(c, c, 0, c, c, c);
  grad.addColorStop(0, 'rgba(255,248,220,.9)');
  grad.addColorStop(0.25, 'rgba(255,240,190,.3)');
  grad.addColorStop(1, 'rgba(255,240,190,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, w, w);
});

function buildStadium(scene) {
  const set = new THREE.Group();
  const white = std(0xffffff, 0.6);
  mesh(set, new THREE.PlaneGeometry(80, 48), new THREE.MeshStandardMaterial({ map: grass(), roughness: 1 }), { rot: [-Math.PI / 2, 0, 0], pos: [0, 0, -6] }).castShadow = false;
  // linea laterale alle spalle dei due, linea di fondo e area davanti alla porta
  const line = (w, d, x, z) => mesh(set, new THREE.BoxGeometry(w, 0.02, d), white, { pos: [x, 0.01, z] }).castShadow = false;
  line(60, 0.14, 0, -1.7);
  line(60, 0.14, 0, -14);
  line(13, 0.12, -5, -9.5);
  line(0.12, 4.5, -11.5, -11.75);
  line(0.12, 4.5, 1.5, -11.75);

  // porta
  for (const s of [-1, 1]) mesh(set, G.cyl(0.09, 0.09, 3, 16), white, { pos: [-5 + s * 3.4, 1.5, -14] });
  mesh(set, G.cyl(0.09, 0.09, 6.98, 16), white, { pos: [-5, 3, -14], rot: [0, 0, Math.PI / 2] });
  mesh(set, new THREE.PlaneGeometry(6.8, 3), new THREE.MeshBasicMaterial({ map: net(), transparent: true, depthWrite: false }), { pos: [-5, 1.5, -14.8], shadow: false });

  // cartelloni e spalti a due anelli
  mesh(set, new THREE.PlaneGeometry(72, 1.3), new THREE.MeshBasicMaterial({ map: boards(), toneMapped: false }), { pos: [0, 0.65, -16.5], shadow: false });
  const crowdMat = new THREE.MeshBasicMaterial({ map: crowd(), side: THREE.BackSide });
  const stand = (r, y, h) => mesh(set, new THREE.CylinderGeometry(r + h * 0.5, r, h, 64, 1, true, Math.PI * 0.55, Math.PI * 0.9), crowdMat, { pos: [0, y + h / 2, 6], shadow: false });
  stand(25, 1.2, 4.2);
  stand(28.5, 6.2, 4.6);
  mesh(set, new THREE.CylinderGeometry(28, 28, 0.9, 64, 1, true, Math.PI * 0.55, Math.PI * 0.9), new THREE.MeshBasicMaterial({ color: 0x1d3a8c, side: THREE.BackSide }), { pos: [0, 5.8, 6], shadow: false });

  // fari
  const glowMat = new THREE.SpriteMaterial({ map: glow(), blending: THREE.AdditiveBlending, depthWrite: false });
  for (const s of [-1, 1]) {
    mesh(set, G.rbox(4.2, 1.7, 0.3, 0.1), std(0x1b2a5c, 0.6), { pos: [s * 13, 11.2, -20] });
    for (let i = 0; i < 10; i++) mesh(set, G.cyl(0.3, 0.3, 0.1, 20), flat(0xfff8e0), { pos: [s * 13 + ((i % 5) - 2) * 0.78, 10.8 + Math.floor(i / 5) * 0.8, -19.8], rot: [Math.PI / 2, 0, 0], shadow: false });
    const halo = new THREE.Sprite(glowMat);
    halo.position.set(s * 13, 11.2, -19.5);
    halo.scale.set(13, 13, 1);
    scene.add(halo);
  }
  mergeStatic(set, { deep: true });
  scene.add(set);
}

/**
 * scene, camera, update(t, dt, { speaker, speaking }) per i personaggi,
 * setVisit(on): l'orto al posto dell'intervista; allora valgono anche spots(), pull(i) (vedi garden.js) e kick().
 * frame(aspect, crop, focus): focus 0 = i due al centro come nella TV (crop = quota d'altezza visibile), 1 = chi parla.
 */
export function buildPitchside() {
  let onAir = 'reporter'; // chi fa l'intervista: reporter o duo
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x10245e);
  buildStadium(scene);

  const people = Object.entries(PITCHSIDE).map(([role, id]) => {
    const c = makeCharacter({ ...CAST[id].look, standing: true, mic: role !== 'guest' });
    scene.add(c.group);
    return { id, role, ...c };
  });

  const garden = buildGarden();
  scene.add(garden.group);
  const farmer = makeCharacter({ ...CAST[PITCHSIDE.reporter].look, standing: true, hoe: true });
  farmer.group.position.set(VISIT_PLACES.reporter.x, 0, VISIT_PLACES.reporter.z);
  scene.add(farmer.group);
  const guest = people.find((p) => p.role === 'guest');
  const duo = people.find((p) => p.role === 'duo');
  const visitors = [duo, { id: PITCHSIDE.reporter, role: 'farmer', ...farmer }];
  const ball = mesh(scene, G.sphere(0.32, 40, 26), new THREE.MeshStandardMaterial({ map: ballTexture(), roughness: 0.45 }));
  let visit = false;
  // in visita la coppia chiacchiera sullo sfondo: chi dei due parla ('ciccio' o 'joker') e fino a quando muove la bocca
  const PAIR = [PITCHSIDE.duo, 'joker'];
  let chatter = { id: null, until: 0 };
  const setChatter = (id, to, ms = 0) => { chatter = { id, until: performance.now() + ms }; };
  /** Punto sopra la testa di uno dei due, in coordinate dello schermo da -1 a 1. */
  const headOf = (id) => duo.group.children[Math.max(0, PAIR.indexOf(id))].getWorldPosition(new THREE.Vector3()).setY(2.45).project(camera);
  function setVisit(on) {
    visit = on;
    garden.group.visible = farmer.group.visible = on;
    for (const p of people) {
      const place = (on ? VISIT_PLACES : PLACES[onAir])[p.role];
      p.group.visible = !!place && !(on && p.role === 'reporter'); // in visita al suo posto c'è quello che zappa
      if (!p.group.visible) continue;
      p.group.position.set(place.x, 0, place.z ?? 0);
      p.group.rotation.y = place.rotY;
    }
    shot = null;
    ball.position.set(...(on ? BALL.visit : BALL.interview));
    ball.rotation.set(0.4, 0.6, 0);
    ball.scale.setScalar(1);
  }

  /** Chi tiene il microfono nella prossima intervista. */
  function setReporter(id) {
    onAir = id === PITCHSIDE.duo ? 'duo' : 'reporter';
    if (!visit) setVisit(false);
  }

  let shot = null; // tiro in corso: { at, to, bounce, result, done }
  /** Tira in porta. Promessa con 'gol', 'palo' o 'fuori'; null se la palla è già in volo. */
  function kick() {
    if (shot) return null;
    const luck = Math.random();
    const side = Math.random() < 0.5 ? -1 : 1;
    const { x, half, h, z } = GOAL;
    const [result, to, bounce] = luck < 0.55 ? ['gol', [x + (Math.random() * 2 - 1) * (half - 0.7), 0.5 + Math.random() * (h - 1.1), z - 0.45], [0, 0]]
      : luck < 0.75 ? ['palo', [x + side * half, 1 + Math.random(), z + 0.3], [side * -1.5, 5]]
        : ['fuori', [x + side * 2, h + 2.6, z - 2.2], [side, -1]];
    return new Promise((done) => { shot = { at: null, to, bounce, result, done }; });
  }

  function moveBall(t) {
    if (!shot) return;
    shot.at ??= t;
    const s = t - shot.at;
    const from = BALL.visit;
    const k = Math.min(1, s / KICK_SECONDS);
    const [x, y, z] = shot.to;
    ball.position.set(THREE.MathUtils.lerp(from[0], x, k), THREE.MathUtils.lerp(from[1], y, k) + Math.sin(k * Math.PI) * 0.8, THREE.MathUtils.lerp(from[2], z, k));
    ball.rotation.x = 0.4 - Math.min(s, KICK_SECONDS + 0.6) * 14;
    if (k < 1) return;
    shot.done(shot.result);
    const r = Math.min(1, (s - KICK_SECONDS) / 0.6); // ricade: in rete, indietro dal palo o dietro la porta
    ball.position.set(x + shot.bounce[0] * r, Math.max(0.32, y - (y - 0.32) * r * r), z + shot.bounce[1] * r);
    const back = s - KICK_SECONDS - KICK_REST;
    if (back < 0) return;
    ball.position.set(...from);
    ball.scale.setScalar(THREE.MathUtils.smoothstep(back, 0, 0.3));
    if (back > 0.3) shot = null;
  }

  const spots = () => [
    ...visitors.map((p) => [`campo_${p.id}`, p.group.position.clone().setY(1.15), p === duo ? 1.3 : 0.7, 1.15]),
    ...(shot ? [] : [['ball', ball.position, 0.4, 0.4]]),
    ...garden.spots(),
  ];

  const camera = new THREE.PerspectiveCamera(FOV, 1, 1, 80);
  const eye = VISIT.pos.clone(); // inquadratura della visita, smorzata
  const aim = VISIT.look.clone();
  const eyeGoal = VISIT.pos.clone();
  const aimGoal = VISIT.look.clone();
  const tmp = new THREE.Vector3();
  const look = new THREE.Vector3();
  let talker = null;
  let side = 0; // spostamento laterale della camera, smorzato
  let sideGoal = 0;

  function updateVisit(t, dt, { speaker, speaking }) {
    talker = visitors.find((p) => p.id === speaker) ?? null;
    const k = 1 - Math.exp(-dt * 3);
    eye.lerp(eyeGoal, k);
    aim.lerp(aimGoal, k);
    for (const p of visitors) {
      const talking = p === talker;
      const digging = p.role === 'farmer' && !talker;
      tmp.copy(digging ? garden.group.position : camera.position); // zappando guarda le cipolle
      if (digging) tmp.set(3.4, 0, 1.5);
      p.group.worldToLocal(tmp);
      const yaw = THREE.MathUtils.clamp(Math.atan2(tmp.x, tmp.z), -0.9, 0.9);
      const turn = p.role === 'farmer' ? (digging ? VISIT_PLACES.reporter.rotY : -0.45) : VISIT_PLACES.duo.rotY;
      p.group.rotation.y += (turn - p.group.rotation.y) * k;
      p.update(t, dt, { talking, speaking: talking && speaking, yaw, dig: digging, among: p !== duo || talker ? null : performance.now() < chatter.until ? PAIR.indexOf(chatter.id) : -1 });
    }
    garden.update(t);
    moveBall(t);
  }

  function update(t, dt, { speaker, speaking }) {
    if (visit) return updateVisit(t, dt, { speaker, speaking });
    talker = people.find((p) => p.id === speaker) ?? null;
    side += (sideGoal - side) * (1 - Math.exp(-dt * 3));
    const present = people.filter((p) => p.group.visible);
    for (const p of present) {
      const other = present.find((o) => o !== p);
      // si guardano fra loro, girati di tre quarti verso la camera
      tmp.set(other.group.position.x, 0, 1.7);
      p.group.worldToLocal(tmp);
      const yaw = THREE.MathUtils.clamp(Math.atan2(tmp.x, tmp.z), -0.9, 0.9);
      const talking = p === talker;
      p.update(t, dt, { talking, speaking: talking && speaking, yaw, offering: p !== guest && !!talker && !talking });
    }
  }

  function frame(aspect, crop, focus) {
    const half = Math.tan(THREE.MathUtils.degToRad(FOV / 2));
    const narrow = aspect < 1;
    if (visit) {
      const wide = Math.min(0.72, half * Math.max(1, 1.6 / aspect));
      const reach = wide * aspect * 8.5;
      if (talker) { // il ritratto sta a destra: chi parla va a sinistra
        const x = talker.group.position.x + reach * (narrow ? 0.5 : 0.3);
        const z = talker === duo ? VISIT_PLACES.duo.z : 0;
        eyeGoal.set(x, 2.7, z + 8.5);
        aimGoal.set(x, narrow ? 0.6 : 1.1, z);
      } else {
        eyeGoal.copy(VISIT.pos).setZ(narrow ? 16 : 13);
        aimGoal.copy(VISIT.look);
      }
      camera.position.lerpVectors(TWO_SHOT.pos, eye, focus);
      camera.lookAt(look.lerpVectors(TWO_SHOT.look, aim, focus));
      camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(THREE.MathUtils.lerp(half * crop, wide, focus)));
      camera.aspect = aspect;
      camera.updateProjectionMatrix();
      return;
    }
    // il ritratto sta a destra: i due vanno a sinistra; sul telefono c'è posto solo per chi parla
    const crowded = onAir === 'duo'; // in tre serve più spazio, e il ritratto della coppia è largo
    const closeHalf = half * (narrow ? 1.5 : 1) * (crowded ? 1.15 : 1);
    const reach = closeHalf * aspect * TWO_SHOT.pos.z;
    sideGoal = !talker ? 0 : narrow ? talker.group.position.x + reach * (talker === duo ? 0.2 : 0.5) : reach * (crowded ? 0.36 : 0.3);
    const x = side * focus;
    camera.position.set(x, TWO_SHOT.pos.y, TWO_SHOT.pos.z);
    camera.lookAt(look.set(x, TWO_SHOT.look.y - 0.25 * focus, 0));
    camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(THREE.MathUtils.lerp(half * crop, closeHalf, focus)));
    camera.aspect = aspect;
    camera.updateProjectionMatrix();
  }

  setVisit(false);
  return { scene, camera, update, frame, setVisit, setReporter, setChatter, headOf, spots, pull: garden.pull, kick };
}
