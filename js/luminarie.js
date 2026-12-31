import * as THREE from 'three';
import { canvasTexture } from './toon.js';
import { heading } from './studio.js';
import { hushMusic } from './music.js';

// Le luminarie da festa patronale: disegni di legno bianco tempestati di lampadine, i fuochi d'artificio e la pizzica.
// Tutte le lampadine sono punti di una mesh sola: migliaia, ma un disegno solo per la scheda video.
const PALETTE = { oro: [0xffb020, 0xffc64a], rosso: [0xff2a22, 0xff4a30], verde: [0x1fd866, 0x7dff5a], blu: [0x2f7dff, 0x45b4ff], festa: [0xff2a22, 0xffb020, 0x1fd866, 0x2f7dff, 0xff4fc0] };
const TAU = Math.PI * 2;
const BEAT = 0.58; // un passo di pizzica, in secondi
const FESTA = 24 * BEAT;
const now = () => performance.now() / 1000;

/** Raccoglie disegni e lampadine; build(scene) li mette in scena e ritorna update({ time, wave, festa }): accese quelle con z > wave. */
export function luminarie() {
  const bulbs = { position: [], color: [], size: [], seq: [] };
  const wood = [];
  const c = new THREE.Color();
  const bulb = ([x, y, z], color, seq, size = 0.42) => {
    bulbs.position.push(x, y, z);
    c.set(color).convertLinearToSRGB();
    bulbs.color.push(c.r, c.g, c.b);
    bulbs.size.push(size);
    bulbs.seq.push(seq);
  };

  /** Un foglio verticale con l'origine in (x, y, z), girato di turn: ci si disegna in metri. */
  function sheet(x, y, z, turn = 0, k = 1) {
    const to = (u, v, lift = 0) => [x + (u * Math.cos(turn) + lift * Math.sin(turn)) * k, y + v * k, z + (lift * Math.cos(turn) - u * Math.sin(turn)) * k];
    /** Una linea di legno che passa per i punti, con una lampadina ogni step. */
    function stroke(points, colors, { step = 0.3, width = 0.07, size } = {}) {
      let left = 0;
      let n = 0;
      for (let i = 1; i < points.length; i++) {
        const [[u0, v0], [u1, v1]] = [points[i - 1], points[i]];
        const len = Math.hypot(u1 - u0, v1 - v0);
        if (!len) continue;
        const [nu, nv] = [(-(v1 - v0) / len) * width * 0.5, ((u1 - u0) / len) * width * 0.5];
        const [a, b, d, e] = [to(u0 + nu, v0 + nv), to(u0 - nu, v0 - nv), to(u1 - nu, v1 - nv), to(u1 + nu, v1 + nv)];
        wood.push(...a, ...b, ...d, ...a, ...d, ...e);
        for (; left < len; left += step) bulb(to(u0 + ((u1 - u0) * left) / len, v0 + ((v1 - v0) * left) / len, 0.05), colors[n % colors.length], n++ * 0.05, size);
        left -= len;
      }
    }
    const curve = (n, f) => Array.from({ length: n + 1 }, (_, i) => f(i / n));
    const arc = (u, v, r, from, to_, colors, opt) => stroke(curve(Math.max(10, Math.ceil(r * Math.abs(to_ - from) * 3)), (t) => { const a = from + (to_ - from) * t; return [u + Math.cos(a) * r, v + Math.sin(a) * r]; }), colors, opt);
    const ring = (u, v, r, colors, opt) => arc(u, v, r, 0, TAU, colors, opt);
    /** Un petalo a punta, dal raggio r0 al raggio r1, nella direzione a. */
    const petal = (u, v, a, r0, r1, w, colors, opt) => stroke(curve(18, (t) => {
      const r = r0 + (r1 - r0) * Math.sin(t * Math.PI);
      const side = Math.sin(t * TAU) * w;
      return [u + Math.cos(a) * r - Math.sin(a) * side, v + Math.sin(a) * r + Math.cos(a) * side];
    }), colors, opt);
    return { stroke, curve, arc, ring, petal };
  }

  /** Il portale: due pilastri a rombi, l'arco coi tondi, i merletti e la corona; senza lace restano solo le due linee. r = luce dell'arco, spring = dove comincia la curva. */
  function gate(x, y, z, { r = 4.4, spring = 5.6, crown = 1, turn = 0, k = 1, foot = 0, lace = true, colors = PALETTE.oro, accent = PALETTE.rosso } = {}) {
    const s = sheet(x, y, z, turn, k);
    const [a, b] = [r, r + 0.8];
    const m = (a + b) / 2;
    for (const side of [-1, 1]) {
      for (const u of [a, b]) s.stroke([[side * u, foot], [side * u, spring]], lace || u === a ? colors : accent);
      if (!lace) continue;
      const n = Math.max(2, Math.round((spring - foot) / 0.95));
      const h = (spring - foot) / n;
      for (let i = 0; i < n; i++) {
        const v = foot + i * h;
        s.stroke([[side * a, v], [side * b, v]], colors, { step: 0.4 });
        s.stroke([[side * m, v + 0.08], [side * (b - 0.08), v + h / 2], [side * m, v + h - 0.08], [side * (a + 0.08), v + h / 2], [side * m, v + 0.08]], accent, { step: 0.24, size: 0.36 });
      }
      s.stroke(s.curve(24, (t) => { const w = t * 8; return [side * (b + 0.62 + Math.cos(w) * (0.5 - t * 0.42)), spring + 0.25 + Math.sin(w) * (0.5 - t * 0.42)]; }), PALETTE.verde, { step: 0.2, size: 0.34 }); // la voluta
    }
    s.arc(0, spring, a, 0, Math.PI, colors);
    s.arc(0, spring, b, 0, Math.PI, lace ? colors : accent);
    const n = lace ? Math.round((Math.PI * m) / 0.86) : 0;
    for (let i = 0; i < n; i++) {
      const t = ((i + 0.5) / n) * Math.PI;
      s.ring(Math.cos(t) * m, spring + Math.sin(t) * m, 0.29, accent, { step: 0.2, size: 0.36 });
      s.petal(0, spring, t, b + 0.04, b + (i % 2 ? 0.55 : 0.85), 0.2, i % 2 ? PALETTE.blu : PALETTE.verde, { step: 0.24, size: 0.36 });
    }
    if (!crown) return;
    const top = spring + b + 1.65 * crown;
    s.ring(0, top, 1.05 * crown, colors, { step: 0.22 });
    s.ring(0, top, 0.36 * crown, accent, { step: 0.18 });
    for (let i = 0; i < 10; i++) s.petal(0, top, (i / 10) * TAU, 0.4 * crown, 1 * crown, 0.17 * crown, PALETTE.festa.slice(i % 2 * 2), { step: 0.17, size: 0.34 });
    for (let i = 1; i < 6; i++) s.petal(0, top, (i / 6) * Math.PI, 1.08 * crown, (i === 3 ? 2.3 : 1.65) * crown, 0.17, accent, { step: 0.18, size: 0.34 });
  }

  /** Il rosone: cerchi e petali, uno dentro l'altro; in mezzo resta il posto per la scritta. */
  function rose(x, y, z, r) {
    const s = sheet(x, y, z);
    const k = r / 5.4; // con un rosone più grande le lampadine si allargano
    for (const [q, color] of [[0.6, PALETTE.rosso], [0.66, PALETTE.oro], [0.96, PALETTE.oro], [1.01, PALETTE.blu]]) s.ring(0, 0, r * q, color, { step: 0.27 * k, size: 0.54 * k });
    for (let i = 0; i < 24; i++) s.petal(0, 0, (i / 24) * TAU, r * 0.68, r * 0.94, r * 0.065, [PALETTE.verde, PALETTE.rosso][i % 2], { step: 0.27 * k, size: 0.5 * k });
    for (let i = 0; i < 24; i++) s.petal(0, 0, ((i + 0.5) / 24) * TAU, r * 1.04, r * (i % 2 ? 1.16 : 1.28), r * 0.05, i % 2 ? PALETTE.blu : PALETTE.oro, { step: 0.27 * k, size: 0.5 * k });
  }

  /** Una scritta fatta di lampadine, alta h, centrata in (x, y) e non più larga di max. */
  function word(text, x, y, z, h, max, color = 0xffc64a) {
    const px = 9; // lampadine per lettera, in altezza
    const g = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
    const font = heading(px * 8 * 1.38);
    g.font = font;
    const gap = 9; // fra una lettera e l'altra, o le lampadine si toccano
    const w = Math.ceil(g.measureText(text).width) + 16 + gap * text.length;
    Object.assign(g.canvas, { width: w, height: px * 8 + 8 });
    g.font = font; // cambiando misura il canvas si azzera
    [...text].reduce((left, l) => { g.fillText(l, left, px * 8 + 2); return left + g.measureText(l).width + gap; }, 8);
    const { data } = g.getImageData(0, 0, w, px * 8 + 8);
    const unit = Math.min(h / px / 8, max / w);
    for (let j = 0; j < px; j++) for (let i = 4; i < w; i += 7.4) if (data[(Math.floor(j * 8 + 5) * w + Math.floor(i)) * 4 + 3] > 120) bulb([x + (i - w / 2) * unit, y + (px / 2 - j) * 8 * unit, z], color, i * 0.0015, unit * 25);
  }

  /** Un filo di lampadine fra due punti, che pende di dip. */
  function wire(from, to, dip, colors = PALETTE.festa, step = 0.62) {
    const n = Math.round(Math.hypot(...from.map((q, i) => q - to[i])) / step);
    const p = Array.from({ length: n + 1 }, (_, i) => { const t = i / n; return from.map((q, a) => q + (to[a] - q) * t - (a === 1 ? dip * 4 * t * (1 - t) : 0)); });
    p.forEach((q, i) => {
      bulb([q[0], q[1] - 0.07, q[2]], colors[i % colors.length], i * 0.06, 0.7);
      if (!i) return;
      const o = p[i - 1];
      wood.push(...o, o[0], o[1] - 0.025, o[2], q[0], q[1] - 0.025, q[2], ...o, q[0], q[1] - 0.025, q[2], ...q);
    });
  }

  function build(scene) {
    const frame = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(wood, 3));
    const paint = new THREE.MeshBasicMaterial({ color: 0xcfc4d2, side: THREE.DoubleSide });
    scene.add(new THREE.Mesh(frame, paint));
    const geo = new THREE.BufferGeometry();
    for (const [name, size] of [['position', 3], ['color', 3], ['size', 1], ['seq', 1]]) geo.setAttribute(name, new THREE.Float32BufferAttribute(bulbs[name], size));
    const uniforms = { time: { value: 0 }, wave: { value: -999 }, festa: { value: 0 }, scale: { value: 500 } };
    const points = new THREE.Points(geo, new THREE.ShaderMaterial({
      uniforms, transparent: true, depthWrite: false,
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, // il vetro copre quello che c'è dietro, l'alone si somma
      vertexShader: `
        attribute vec3 color; attribute float size, seq;
        uniform float time, wave, festa, scale;
        varying vec3 tint; varying float power;
        void main() {
          vec4 p = modelViewMatrix * vec4(position, 1.0);
          float calm = 0.8 + 0.2 * sin(time * 1.7 - seq * 9.0 + position.z);
          float chase = 0.3 + 1.0 * pow(0.5 + 0.5 * sin(time * 10.83 - seq * 26.0 + position.y * 0.6), 2.0);
          power = mix(calm, chase, festa) * smoothstep(0.0, 1.6, position.z - wave);
          tint = color;
          gl_Position = projectionMatrix * p;
          gl_PointSize = max(2.0, size * scale / -p.z) * (0.85 + 0.2 * power);
        }`,
      fragmentShader: `
        varying vec3 tint; varying float power;
        void main() {
          float d = length(gl_PointCoord - 0.5) * 2.0;
          if (d > 1.0 || power < 0.01) discard;
          float glass = smoothstep(0.4, 0.3, d);
          float halo = pow(1.0 - d, 1.8);
          gl_FragColor = vec4((tint * (glass * 0.8 + halo * 0.6) + vec3(0.45) * smoothstep(0.26, 0.0, d)) * power, glass * min(1.0, power * 1.4));
        }`,
    }));
    points.frustumCulled = false;
    points.renderOrder = 3;
    const px = new THREE.Vector2();
    points.onBeforeRender = (renderer, _, camera) => { uniforms.scale.value = renderer.getDrawingBufferSize(px).y * 0.5 * camera.projectionMatrix.elements[5]; };
    scene.add(points);
    return (values) => { for (const [k, x] of Object.entries(values)) uniforms[k].value = x; };
  }
  return { gate, rose, word, wire, sheet, build, PALETTE };
}

/** Fuochi d'artificio: at = [[x, y, z]] dove scoppiano, a turno. Ritorna update(t, festa); con t = 0 (animazioni ridotte) non ce ne sono. */
export function fireworks(scene, at) {
  const [SHELLS, SPARKS] = [6, 130];
  const COLORS = [0xffd36a, 0xff5a4a, 0x7fe0a0, 0x7fb8ff, 0xff8adf, 0xfff3d0];
  const dir = [];
  const shell = [];
  for (let s = 0; s < SHELLS; s++) for (let i = 0; i < SPARKS; i++) {
    const y = 1 - (2 * (i + 0.5)) / SPARKS;
    const r = Math.sqrt(1 - y * y);
    const speed = i % 5 === 0 ? 0.55 : 1;
    dir.push(Math.cos(i * 2.39996) * r * speed, y * speed, Math.sin(i * 2.39996) * r * speed);
    shell.push(s);
  }
  const geo = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(dir, 3)).setAttribute('shell', new THREE.Float32BufferAttribute(shell, 1));
  const uniforms = { from: { value: Array.from({ length: SHELLS }, () => new THREE.Vector3()) }, tint: { value: Array.from({ length: SHELLS }, () => new THREE.Color()) }, age: { value: Array(SHELLS).fill(9) }, scale: { value: 500 } };
  const points = new THREE.Points(geo, new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `
      attribute float shell;
      uniform vec3 from[${SHELLS}], tint[${SHELLS}]; uniform float age[${SHELLS}], scale;
      varying vec3 color;
      void main() {
        int i = int(shell + 0.5);
        float a = age[i];
        float up = smoothstep(0.0, 0.7, a); // prima sale, poi scoppia
        float b = max(0.0, a - 0.7);
        vec3 p = from[i] - vec3(0.0, 16.0 * (1.0 - up), 0.0) + position * 8.5 * (1.0 - exp(-b * 2.2)) - vec3(0.0, 1.3 * b * b, 0.0);
        float life = b > 0.0 ? max(0.0, 1.0 - b / 2.3) : (shell == floor(shell) && position.y > 0.99 ? 0.8 : 0.0);
        color = mix(tint[i], vec3(1.0), smoothstep(0.35, 0.0, b) * 0.7) * life * (0.75 + 0.25 * sin(a * 30.0 + position.x * 50.0));
        vec4 v = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * v;
        gl_PointSize = life > 0.0 ? max(2.0, 0.95 * scale / -v.z) : 0.0;
      }`,
    fragmentShader: `
      varying vec3 color;
      void main() {
        float d = length(gl_PointCoord - 0.5) * 2.0;
        gl_FragColor = vec4(color * (pow(max(0.0, 1.0 - d), 2.0) + smoothstep(0.4, 0.2, d)), 1.0);
      }`,
  }));
  points.frustumCulled = false;
  const px = new THREE.Vector2();
  points.onBeforeRender = (renderer, _, camera) => { uniforms.scale.value = renderer.getDrawingBufferSize(px).y * 0.5 * camera.projectionMatrix.elements[5]; };
  scene.add(points);
  const since = Array(SHELLS).fill(-99);
  let next = 6; // quando parte il prossimo
  let n = 0;
  return (t, festa) => {
    points.visible = t > 0;
    if (festa && next > t + 0.6) next = t;
    if (t > next) {
      const i = n % SHELLS;
      const [x, y, z] = at[n % at.length];
      uniforms.from.value[i].set(x + Math.sin(n * 7.3) * 4, y + Math.sin(n * 3.1) * 2.5, z);
      uniforms.tint.value[i].set(COLORS[(n * 5) % 6]).convertLinearToSRGB();
      since[i] = t;
      n++;
      next = t + (festa ? 0.55 : 5 + (n % 3) * 2);
    }
    uniforms.age.value = since.map((s) => t - s);
  };
}

/** Alone morbido, bianco: per lumi, nebbia e luce sul pavimento. */
export const glowMap = () => canvasTexture(128, 128, (g, w) => {
  const r = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
  [[0, 'rgba(255,255,255,1)'], [0.3, 'rgba(255,255,255,.42)'], [0.65, 'rgba(255,255,255,.1)'], [1, 'rgba(255,255,255,0)']].forEach(([k, c]) => r.addColorStop(k, c));
  g.fillStyle = r;
  g.fillRect(0, 0, w, w);
});

// --- la pizzica: luci a tempo, tutti che ballano, tamburello e organetto suonati da Web Audio (motivetto originale) ---
let audio = null;
let out = null;
let started = -99;
let ending = 0;

/** Fa partire la festa; se c'è già, la ferma. */
export function togglePizzica() {
  if (now() - started < FESTA) return stopPizzica();
  audio ??= new AudioContext();
  audio.resume();
  started = now();
  hushMusic(true); // il sottofondo della piazza lascia il posto
  ending = setTimeout(hushMusic, FESTA * 1000, false);
  out = audio.createGain();
  out.gain.value = 0.5;
  out.connect(audio.destination);
  const t0 = audio.currentTime + 0.03;
  const noise = audio.createBuffer(1, audio.sampleRate / 4, audio.sampleRate);
  noise.getChannelData(0).forEach((_, i, d) => { d[i] = Math.random() * 2 - 1; });
  const fade = (when, length, peak) => {
    const g = audio.createGain();
    g.gain.setValueAtTime(0.0001, when);
    g.gain.exponentialRampToValueAtTime(peak, when + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, when + length);
    g.connect(out);
    return g;
  };
  const tone = (type, hz, when, length, peak, to = hz) => {
    const o = audio.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(hz, when);
    o.frequency.exponentialRampToValueAtTime(to, when + length);
    o.connect(fade(when, length, peak));
    o.start(when);
    o.stop(when + length);
  };
  const hz = (midi) => 440 * 2 ** ((midi - 69) / 12);
  const TUNE = [[69, 72, 76], [77, 76, 74], [76, 74, 72], [74, 71, 68], [69, 71, 72], [74, 72, 71], [72, 71, 69], [68, 71, 64]];
  for (let b = 0; b < FESTA / BEAT; b++) for (let i = 0; i < 3; i++) {
    const when = t0 + (b + i / 3) * BEAT;
    if (!i) tone('sine', 150, when, 0.24, 0.8, 58); // la pelle del tamburello
    const s = audio.createBufferSource(); // i sonagli, su ogni terzina
    const f = audio.createBiquadFilter();
    s.buffer = noise;
    f.type = 'highpass';
    f.frequency.value = 6500;
    s.connect(f).connect(fade(when, i ? 0.07 : 0.13, i ? 0.14 : 0.28));
    s.start(when);
    if (b < 2) continue; // due battute di solo tamburello
    const note = TUNE[b % 8][i] + (b >= 16 ? 12 : 0);
    for (const d of [0.997, 1.004]) tone('sawtooth', hz(note) * d, when, 0.2, 0.05);
    if (!i) for (const k of [0, 3 + (b % 4 === 3), 7]) tone('triangle', hz((b % 4 === 3 ? 52 : 57) + k), when, 0.42, 0.07);
  }
}
export function stopPizzica() {
  started = -99;
  clearTimeout(ending);
  hushMusic(false);
  out?.gain.setTargetAtTime(0, audio.currentTime, 0.05);
}
/** A che punto è la festa: k = quanto è forte (0–1), beat = passi dall'inizio. */
export function pizzica() {
  const s = now() - started;
  return { k: THREE.MathUtils.smoothstep(s, 0, 0.4) * (1 - THREE.MathUtils.smoothstep(s, FESTA - 0.8, FESTA)), beat: s / BEAT };
}
