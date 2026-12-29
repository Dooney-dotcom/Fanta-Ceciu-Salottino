import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const FONT = '"Barlow Condensed", "Arial Narrow", system-ui, sans-serif';

const cache = new Map();
const cached = (key, make) => cache.get(key) ?? cache.set(key, make()).get(key);

/**
 * Materiale da giocattolo in vinile: luce morbida, un filo di colore anche in ombra e un bordo chiaro
 * dove la superficie gira via (stacca le sagome senza bisogno di contorni).
 */
export function vinyl(params) {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.6, ...params });
  m.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      float rim = pow(1.0 - saturate(dot(normal, normalize(vViewPosition))), 2.6);
      totalEmissiveRadiance += diffuseColor.rgb * (0.1 + 0.5 * rim) + vec3(0.03) * rim;`);
  };
  return m;
}
/** Come sopra, un materiale solo per colore. */
export const soft = (color) => cached(`v${color}`, () => vinyl({ color }));
/** Vinile con un disegno sopra (stoffe). repeat = quante volte si ripete. */
export const softMap = (key, repeat, draw) => cached(`m${key}-${repeat}`, () => vinyl({ roughness: 0.85, map: canvasTexture(64, 64, draw, { repeat }) }));
/** Materiale PBR morbido per la scenografia. */
export const std = (color, roughness = 0.75, metalness = 0) =>
  cached(`s${color}-${roughness}-${metalness}`, () => new THREE.MeshStandardMaterial({ color, roughness, metalness }));
/** Colore pieno, non toccato dalle luci (occhi, luci, schermi). */
export const flat = (color) => cached(`f${color}`, () => new THREE.MeshBasicMaterial({ color, toneMapped: false }));

export const G = {
  sphere: (r, w = 32, h = 20) => new THREE.SphereGeometry(r, w, h),
  capsule: (r, len) => new THREE.CapsuleGeometry(r, len, 8, 20),
  rbox: (w, h, d, r = 0.08) => new RoundedBoxGeometry(w, h, d, 4, Math.min(r, w / 2.01, h / 2.01, d / 2.01)),
  cyl: (rt, rb, h, seg = 32) => new THREE.CylinderGeometry(rt, rb, h, seg),
  torus: (r, t, arc = Math.PI * 2) => new THREE.TorusGeometry(r, t, 12, 48, arc),
};

/** Aggiunge una mesh a parent. receive = false: non riceve ombre (sui visi farebbero macchie). */
export function mesh(parent, geometry, material, { pos, rot, scale, shadow = true, receive = shadow } = {}) {
  const m = new THREE.Mesh(geometry, material);
  if (pos) m.position.set(...pos);
  if (rot) m.rotation.set(...rot);
  if (scale) m.scale.set(...scale);
  m.castShadow = shadow;
  m.receiveShadow = receive;
  parent.add(m);
  return m;
}

/** Texture disegnata su canvas, filtrata bene (niente scalettature né sfarfallio). */
export function canvasTexture(w, h, draw, { repeat } = {}) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'), w, h);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  if (repeat) {
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(...repeat);
  }
  return tex;
}

export function roundRect(g, x, y, w, h, r) {
  g.beginPath();
  g.roundRect(x, y, w, h, r);
}

const _inv = new THREE.Matrix4();
const _rel = new THREE.Matrix4();

/**
 * Fonde le mesh ferme sotto root in una mesh per materiale: da centinaia di draw call a poche decine.
 * deep=false prende solo le figlie dirette, così i sottogruppi animati (braccia, testa, occhi) restano separati.
 * Le mesh con userData.keep (es. la bocca, che si anima) restano com'erano.
 */
export function mergeStatic(root, { deep = false } = {}) {
  root.updateMatrixWorld(true);
  _inv.copy(root.matrixWorld).invert();
  const buckets = new Map();
  const add = (m, cast, receive) => {
    const key = `${m.material.uuid}|${cast}|${receive}`;
    if (!buckets.has(key)) buckets.set(key, { material: m.material, cast, receive, geos: [] });
    _rel.multiplyMatrices(_inv, m.matrixWorld);
    // stesso formato per tutte (alcune geometrie di three sono indicizzate, altre no)
    const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
    for (const name of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(name)) g.deleteAttribute(name);
    g.clearGroups();
    buckets.get(key).geos.push(g.applyMatrix4(_rel));
  };

  const taken = [];
  (function visit(obj) {
    for (const child of obj.children) {
      if (child.isMesh && !child.userData.keep) taken.push(child);
      else if (deep && !child.isMesh && !child.isLight) visit(child);
    }
  })(root);

  for (const m of taken) add(m, m.castShadow, m.receiveShadow);
  for (const { material, cast, receive, geos } of buckets.values()) {
    const merged = mergeGeometries(geos);
    if (!merged) throw new Error('mergeStatic: geometrie incompatibili');
    geos.forEach((g) => g.dispose());
    const m = new THREE.Mesh(merged, material);
    m.castShadow = cast;
    m.receiveShadow = receive;
    root.add(m);
  }
  for (const m of taken) {
    m.removeFromParent();
    m.geometry.dispose();
  }
}
