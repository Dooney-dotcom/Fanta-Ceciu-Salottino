import * as THREE from 'three';

// Superfici scolpite: tutto parte da grid(), una griglia di punti calcolati da una funzione.

/** Funzione liscia che passa per i punti [x, y], ordinati per x. Fuori dai bordi resta costante. */
export function smooth(points) {
  const slope = (i) => {
    const a = points[Math.max(0, i - 1)];
    const b = points[Math.min(points.length - 1, i + 1)];
    return (b[1] - a[1]) / (b[0] - a[0]);
  };
  return (x) => {
    if (x <= points[0][0]) return points[0][1];
    if (x >= points.at(-1)[0]) return points.at(-1)[1];
    const i = points.findIndex((p) => p[0] > x) - 1;
    const [[x0, y0], [x1, y1]] = [points[i], points[i + 1]];
    const h = x1 - x0;
    const t = (x - x0) / h;
    return THREE.MathUtils.lerp(y0, y1, t * t * (3 - 2 * t)) + h * t * (1 - t) * ((1 - t) * slope(i) - t * slope(i + 1));
  };
}

/** Superficie at(u, v) → [x, y, z], con u e v da 0 a 1. loop = u si richiude su se stessa (niente cucitura visibile). */
export function grid(nu, nv, at, loop = false) {
  const position = [];
  const uv = [];
  const index = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
    position.push(...at(i / nu, j / nv));
    uv.push(i / nu, j / nv);
    if (i < nu && j < nv) {
      const a = j * (nu + 1) + i;
      index.push(a, a + 1, a + nu + 1, a + 1, a + nu + 2, a + nu + 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(index);
  g.computeVertexNormals();
  if (loop) {
    const n = g.attributes.normal;
    const a = new THREE.Vector3();
    const b = new THREE.Vector3();
    for (let j = 0; j <= nv; j++) {
      const first = j * (nu + 1);
      a.fromBufferAttribute(n, first).add(b.fromBufferAttribute(n, first + nu)).normalize();
      for (const k of [first, first + nu]) n.setXYZ(k, a.x, a.y, a.z);
    }
  }
  return g;
}

/** Tubo morbido con estremità tonde che passa per points, con un raggio per punto: maniche, gambe, dita, ciocche, code. */
export function limb(points, radii, { sides = 14, rings = 18, flat = 1 } = {}) {
  const path = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)), false, 'centripetal');
  const radius = smooth(radii.map((r, i) => [i / (radii.length - 1), r]));
  const CAP = 4;
  const frames = [];
  let normal = null;
  for (let j = -CAP; j <= rings + CAP; j++) {
    const u = THREE.MathUtils.clamp(j / rings, 0, 1);
    const tangent = path.getTangent(u);
    // la base si trascina da un anello all'altro, così il tubo non si avvita
    normal ??= Math.abs(tangent.x) < 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 0, 1);
    normal = normal.clone().addScaledVector(tangent, -normal.dot(tangent)).normalize();
    const over = j < 0 ? j / CAP : j > rings ? (j - rings) / CAP : 0;
    const angle = (over * Math.PI) / 2;
    const r = Math.max(radius(u), 0.001);
    frames.push({
      center: path.getPoint(u).addScaledVector(tangent, Math.sin(angle) * r),
      side: normal, up: new THREE.Vector3().crossVectors(tangent, normal), r: Math.max(Math.cos(angle), 0.001) * r,
    });
  }
  return grid(sides, frames.length - 1, (u, v) => {
    const f = frames[Math.round(v * (frames.length - 1))];
    const a = u * Math.PI * 2;
    return f.center.clone().addScaledVector(f.side, Math.cos(a) * f.r).addScaledVector(f.up, Math.sin(a) * f.r * flat).toArray();
  }, true);
}

// Testa: larga, un po' squadrata, con le guance piene e il mento piccolo.
// phi = giro attorno (0 = davanti), theta = discesa dalla cima (π = sotto il mento), k = distanza (1 = sulla pelle).
const SIZE = [0.575, 0.55, 0.55];
export function onHead(phi, theta, k = 1) {
  const d = [Math.sin(theta) * Math.sin(phi), Math.cos(theta), Math.sin(theta) * Math.cos(phi)];
  const box = d.reduce((sum, v) => sum + Math.abs(v) ** 2.45, 0) ** (-1 / 2.45);
  const cheeks = 1 + 0.045 * Math.exp(-(((theta - 1.95) / 0.38) ** 2));
  const chin = 1 - 0.16 * THREE.MathUtils.smoothstep(theta, 2.1, 3);
  return d.map((v, i) => v * box * SIZE[i] * k * (i === 1 ? 1 : cheeks * chin));
}
export const skull = () => grid(72, 48, (u, v) => onHead((0.5 - u) * 2 * Math.PI, v * Math.PI), true);
/** Pezzetto di pelle centrato in (phi, elev) e largo w × h radianti: ci si dipingono occhi, bocca, sopracciglia. */
export const skinPatch = (phi, elev, w, h, k) => grid(Math.ceil(w * 22), Math.ceil(h * 22), (u, v) => onHead(phi + (u - 0.5) * w, Math.PI / 2 - elev - (v - 0.5) * h, k));

/**
 * Guscio aderente alla testa fra due linee from(a) e to(a), con a = |phi|: capelli, barba.
 * lift(phi, v) = spessore; ai bordi si assottiglia e rientra nella testa, così l'attaccatura è morbida.
 */
export function headShell(from, to, lift, { reach = Math.PI, open = false } = {}) {
  return grid(72, 22, (u, v) => {
    const phi = (0.5 - u) * 2 * reach; // al contrario: v scende, e le facce devono guardare fuori
    const a = Math.abs(phi);
    const top = from(a);
    const edge = Math.min(1, (1 - v) * 7, open ? v * 7 : 1, reach < Math.PI ? (1 - a / reach) * 8 : 1);
    return onHead(phi, top + (to(a) - top) * v, 0.985 + (0.015 + lift(phi, v)) * Math.sqrt(Math.max(edge, 0)));
  }, reach === Math.PI);
}

/** Ciocca: parte dalla testa in (phi, theta) e finisce a punta, spostata di (dPhi, dTheta) e staccata di out. */
export const lock = (phi, theta, dPhi, dTheta, out, r) => limb([
  onHead(phi, theta, 0.98),
  onHead(phi + dPhi * 0.45, theta + dTheta * 0.45, 1.04 + out * 0.45),
  onHead(phi + dPhi, theta + dTheta, 1.03 + out),
], [r, r * 0.78, 0.012], { sides: 12, rings: 12 });

/** Busto: profilo di rivoluzione schiacciato. Ritorna la geometria e la pezza adagiata sopra (camicia, bavero, cravatta). */
export function body(profile, depth = 0.76) {
  const radius = smooth(profile.map(([r, y]) => [y, r]));
  const [low, high] = [profile[0][1], profile.at(-1)[1]];
  const shape = grid(48, 30, (u, v) => {
    const a = u * Math.PI * 2;
    // primo e ultimo anello chiudono il fondo e il collo
    const y = low + (high - low) * THREE.MathUtils.clamp((v * 30 - 1) / 28, 0, 1);
    const r = v === 0 || v === 1 ? 0.001 : radius(y);
    return [Math.sin(a) * r, y, Math.cos(a) * r * depth];
  }, true);
  /** Pezza fra y0 e y1, da left(y) a right(y), staccata di lift dal busto. */
  const patch = (y0, y1, left, right, lift) => grid(8, 16, (u, v) => {
    const y = y0 + (y1 - y0) * v;
    const r = radius(y);
    const x = THREE.MathUtils.clamp(THREE.MathUtils.lerp(left(y), right(y), u), -r * 0.98, r * 0.98);
    return [x, y, Math.sqrt(r * r - x * x) * depth + lift];
  });
  return { shape, patch, front: (x, y) => Math.sqrt(Math.max(radius(y) ** 2 - x * x, 0)) * depth };
}
