import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { CAST, SEATS } from './cast.js';
import { makeCharacter } from './characters.js';
import { buildStudio } from './studio.js';

const WIDE = { pos: new THREE.Vector3(0, 7.8, 15.5), look: new THREE.Vector3(0, 1.25, -1.5) };
const TILT_SHIFT = 3.2; // raggio massimo della sfocatura in alto e in basso, in pixel CSS (effetto diorama)
const FOCUS_LINE = 0.6; // altezza (0 = fondo, 1 = cima) della fascia a fuoco
const FOCUS_BAND = 0.16; // mezza altezza della fascia perfettamente nitida
const MAX_DPR = 1.5; // oltre non si vede differenza (tilt-shift + MSAA) e i pixel costano il 78% in più
const SHADOW_EVERY = 2; // la shadow map si ridisegna un frame sì e uno no: i personaggi si muovono poco
const MIN_FRAME_MS = 1000 / 62; // tetto a 60 fps: sugli schermi a 120 Hz la GPU lavora la metà
const SLOW_FRAME_MS = 30; // sotto ~33 fps di media si abbassa la risoluzione (solo se arranca davvero)

/**
 * Tilt-shift in una passata sola: la fascia centrale esce subito senza campionare,
 * sopra e sotto 8 campioni su un cerchio il cui raggio cresce con la distanza dalla fascia.
 */
const TiltShiftShader = {
  uniforms: {
    tDiffuse: { value: null },
    radius: { value: new THREE.Vector2() },
    focus: { value: FOCUS_LINE },
    band: { value: FOCUS_BAND },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform vec2 radius;
    uniform float focus, band;
    varying vec2 vUv;
    void main() {
      vec4 c = texture2D(tDiffuse, vUv);
      float d = clamp((abs(vUv.y - focus) - band) / (1.0 - focus - band), 0.0, 1.0);
      if (d <= 0.0) { gl_FragColor = c; return; }
      vec2 r = radius * d;
      vec4 sum = c * 2.0;
      sum += texture2D(tDiffuse, vUv + r * vec2( 1.0,  0.0));
      sum += texture2D(tDiffuse, vUv + r * vec2(-1.0,  0.0));
      sum += texture2D(tDiffuse, vUv + r * vec2( 0.0,  1.0));
      sum += texture2D(tDiffuse, vUv + r * vec2( 0.0, -1.0));
      sum += texture2D(tDiffuse, vUv + r * vec2( 0.7,  0.7) * 0.5);
      sum += texture2D(tDiffuse, vUv + r * vec2(-0.7,  0.7) * 0.5);
      sum += texture2D(tDiffuse, vUv + r * vec2( 0.7, -0.7) * 0.5);
      sum += texture2D(tDiffuse, vUv + r * vec2(-0.7, -0.7) * 0.5);
      gl_FragColor = sum / 10.0;
    }`,
};

/**
 * Scena 3D dello studio.
 * setSpeaker(id|null): sposta camera e faro su chi parla. isSpeaking(): la bocca si muove solo se true.
 */
export function createScene(canvas, { isSpeaking = () => false } = {}) {
  // antialias del canvas inutile: l'MSAA lo fa già il render target del composer
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  let dpr = Math.min(devicePixelRatio, MAX_DPR);
  renderer.setPixelRatio(dpr);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x1d1828);
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.35;

  scene.add(new THREE.HemisphereLight(0xfff4e2, 0x9a7a62, 1.1));
  const sun = new THREE.DirectionalLight(0xfff0dc, 2.2);
  sun.position.set(-5, 13, 9);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.03;
  Object.assign(sun.shadow.camera, { left: -13, right: 13, top: 11, bottom: -9, near: 1, far: 40 });
  scene.add(sun);

  // faro che segue chi ha la parola
  const spot = new THREE.SpotLight(0xfff2d6, 0, 16, 0.3, 0.8, 1.6);
  spot.position.set(0, 8, 4);
  scene.add(spot, spot.target);

  const camera = new THREE.PerspectiveCamera(32, 16 / 9, 0.1, 100);
  camera.position.copy(WIDE.pos);
  const look = WIDE.look.clone();

  const { seats, setScreen } = buildStudio(scene, SEATS.map((id) => CAST[id].look.chair));
  const chars = Object.fromEntries(
    SEATS.map((id, i) => {
      const c = makeCharacter(CAST[id].look);
      c.group.position.set(seats[i].x, 0, seats[i].z + 0.05);
      c.group.rotation.y = seats[i].rotY;
      scene.add(c.group);
      return [id, c];
    }),
  );

  // post-processing: tilt-shift, poi tone mapping (la vignetta è in CSS: gratis)
  const target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 });
  const composer = new EffectComposer(renderer, target);
  composer.addPass(new RenderPass(scene, camera));
  const tiltShift = new ShaderPass(TiltShiftShader);
  composer.addPass(tiltShift);
  composer.addPass(new OutputPass());

  let speaker = null;
  const goal = { pos: WIDE.pos.clone(), look: WIDE.look.clone(), spot: 0 };

  function setSpeaker(id) {
    speaker = chars[id] ? id : null;
    if (!speaker) {
      goal.pos.copy(WIDE.pos);
      goal.look.copy(WIDE.look);
      goal.spot = 0;
      return;
    }
    const p = chars[speaker].group.position;
    goal.look.set(p.x * 0.8, 1.15, p.z + 0.3);
    goal.pos.set(p.x * 0.55, 5.6, p.z + 9.5);
    goal.spot = 90;
    spot.target.position.set(p.x, 1, p.z);
  }

  function resize() {
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    renderer.setPixelRatio(dpr);
    renderer.setSize(w, h, false);
    composer.setPixelRatio(dpr);
    composer.setSize(w, h);
    tiltShift.uniforms.radius.value.set(TILT_SHIFT / w, TILT_SHIFT / h);
    camera.aspect = w / h;
    // su schermi stretti allarga l'inquadratura per non tagliare le poltrone laterali
    camera.fov = w / h < 1.3 ? 32 * Math.min(1.8, 1.3 / (w / h)) : 32;
    camera.updateProjectionMatrix();
  }
  new ResizeObserver(resize).observe(canvas);
  resize();

  const tmp = new THREE.Vector3();
  const clock = new THREE.Clock();
  let lastFrame = 0;
  let frame = 0;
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
    const k = 1 - Math.exp(-dt * 2.5);
    camera.position.lerp(goal.pos, k);
    camera.position.x += Math.sin(t * 0.25) * 0.004; // leggero respiro di camera
    look.lerp(goal.look, k);
    camera.lookAt(look);

    spot.intensity += (goal.spot - spot.intensity) * k;
    spot.position.lerp(tmp.set(spot.target.position.x, 8, spot.target.position.z + 4), k);

    const speaking = isSpeaking();
    for (const [id, c] of Object.entries(chars)) {
      const talking = id === speaker;
      // chi parla guarda la camera, gli altri guardano chi parla
      tmp.copy(talking || !speaker ? camera.position : chars[speaker].group.position);
      c.group.worldToLocal(tmp);
      const yaw = THREE.MathUtils.clamp(Math.atan2(tmp.x, tmp.z), -0.9, 0.9);
      c.update(t, dt, { talking, speaking: talking && speaking, yaw });
    }
    renderer.shadowMap.needsUpdate = ++frame % SHADOW_EVERY === 0;
    composer.render(dt);
  });

  return { setSpeaker, setScreen };
}
