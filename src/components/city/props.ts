// Faceted low-poly props for the street scene: three tree shapes, houses with pitched roofs, parked cars, fences,
// hedges and benches. Everything is built through Kit (merged per material) or as one geometry per tree shape that
// the world instances, so the whole set costs a handful of draw calls.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Kit, mat } from './kit.ts';

type Rand = () => number;

/** Hash a position to a stable offset, so duplicated vertices of a faceted shape move together. */
function jitter(geo: THREE.BufferGeometry, amount: number, seed: number): THREE.BufferGeometry {
  const p = geo.attributes.position as THREE.BufferAttribute;
  const h = (x: number, y: number, z: number, k: number) => {
    const s = Math.sin(Math.round(x * 400) * 12.9898 + Math.round(y * 400) * 78.233 + Math.round(z * 400) * 37.719 + seed * 4.1 + k) * 43758.5453;
    return s - Math.floor(s) - 0.5;
  };
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    p.setXYZ(i, x + h(x, y, z, 1) * amount, y + h(x, y, z, 2) * amount, z + h(x, y, z, 3) * amount);
  }
  geo.computeVertexNormals();
  return geo;
}

function colored(geo: THREE.BufferGeometry, hex: string, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1): THREE.BufferGeometry {
  const g = geo.index ? geo.toNonIndexed() : geo;
  g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion(), new THREE.Vector3(sx, sy, sz)));
  const c = new THREE.Color(hex);
  const n = g.attributes.position.count;
  const arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) c.toArray(arr, i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'color') g.deleteAttribute(k);
  return g;
}

/** Three reusable tree shapes (round, tall, twin-lobed). Vertex colours carry the trunk and foliage tones. */
export function treeShapes(): THREE.BufferGeometry[] {
  const trunk = (h: number, r: number) => colored(new THREE.CylinderGeometry(r * 0.7, r, h, 6), '#8a5a38', 0, h / 2, 0);
  const lobe = (r: number, hex: string, x: number, y: number, z: number, sy = 1, seed = 0) => {
    const g = jitter(new THREE.IcosahedronGeometry(r, 1).toNonIndexed(), r * 0.22, seed);
    return colored(g, hex, x, y, z, 1, sy, 1);
  };
  const round = mergeGeometries([trunk(1.7, 0.22), lobe(1.55, '#9ed43a', 0, 2.7, 0, 0.95, 1), lobe(0.95, '#b6e04c', 0.7, 3.5, -0.3, 1, 2), lobe(0.8, '#86c534', -0.75, 2.2, 0.4, 1, 3)], false)!;
  const tall = mergeGeometries([trunk(1.4, 0.2), lobe(1.25, '#6fb83a', 0, 2.3, 0, 1.15, 4), lobe(1.0, '#85c83e', 0, 3.4, 0, 1.2, 5), lobe(0.65, '#9ed43a', 0, 4.3, 0, 1.2, 6)], false)!;
  const twin = mergeGeometries([trunk(2.0, 0.24), lobe(1.2, '#a8da40', -0.65, 3.0, 0.1, 1, 7), lobe(1.3, '#8fd03c', 0.7, 3.3, -0.1, 1, 8), lobe(0.85, '#c1e656', 0, 4.1, 0.2, 1, 9)], false)!;
  return [round, tall, twin];
}

export function treeMaterial(): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.85, metalness: 0 });
}

const WALLS = ['#f0e4cf', '#e9c9a0', '#cfd9e6', '#e8b8a0', '#d8e6c8', '#f2d98a'];
const ROOFS = ['#8a4b3c', '#4a5578', '#6b5b4e', '#a05a3a', '#3f4a5c'];
const TRIM = '#fbf7ee';

/** A cottage with a pitched roof, chimney, door and porch. Facing +z. Centre of the footprint at (x, z). */
export function house(k: Kit, x: number, z: number, r: Rand, flip = false): void {
  const w = 6.4 + r() * 2.4;
  const d = 5.4 + r() * 1.6;
  const h = 3.1 + r() * 0.8;
  const wall = WALLS[Math.floor(r() * WALLS.length)];
  const roof = ROOFS[Math.floor(r() * ROOFS.length)];
  const f = flip ? -1 : 1;
  k.box(w + 0.3, 0.35, d + 0.3, mat('#b9b2a6', 0.95), x, 0.17, z, 0.04); // foundation
  k.wall(w, h, d, wall, x, 0.35 + h / 2, z);
  // pitched roof: gable along z, overhanging the walls
  k.prism(w + 0.9, 2.1, d + 0.9, mat(roof, 0.75), x, 0.35 + h, z);
  k.box(0.7, 1.9, 0.7, mat('#a8553f', 0.9), x + w * 0.25, 0.35 + h + 1.35, z - d * 0.2, 0.05); // chimney
  k.box(0.9, 0.12, 0.9, mat('#585e68', 0.6), x + w * 0.25, 0.35 + h + 2.35, z - d * 0.2, 0.02);
  // door, step and a little awning
  const dz = z + f * (d / 2 + 0.06);
  k.box(1.1, 2.0, 0.12, mat('#7a4a36', 0.7), x - w * 0.18, 1.35, dz, 0.03);
  k.box(1.8, 0.2, 0.9, mat('#cfc8bb', 0.9), x - w * 0.18, 0.45, dz + f * 0.45, 0.03);
  k.box(1.7, 0.1, 1.0, mat(roof, 0.7), x - w * 0.18, 2.55, dz + f * 0.45, 0.02);
  // window boxes with a few flowers
  const flowers = ['#ff6fb1', '#ffd23f', '#ff7a45'];
  for (const sx of [0.22, 0.34]) {
    k.box(1.1, 0.22, 0.28, mat('#8a5a38', 0.9), x + w * sx + 0.3, 1.2, dz + f * 0.1, 0.02);
    k.sphere(0.2, mat(flowers[Math.floor(r() * 3)], 0.7), x + w * sx + 0.3, 1.45, dz + f * 0.1, 2.2, 0.8, 0.9, 8);
  }
  // fence round the front garden
  fenceRun(k, x - w / 2 - 0.8, z + f * (d / 2 + 2.8), w + 1.6, 'x');
  fenceRun(k, x - w / 2 - 0.8, z + f * (d / 2 + 0.2), 0.001, 'x');
  fenceRun(k, x - w / 2 - 0.8, z + f * (d / 2 + 2.8), -(2.6), 'z');
  fenceRun(k, x + w / 2 + 0.8, z + f * (d / 2 + 2.8), -(2.6), 'z');
  hedge(k, x + w / 2 + 0.2, z + f * (d / 2 + 1.0), 1.6, 0.8);
}

export function fenceRun(k: Kit, x: number, z: number, len: number, axis: 'x' | 'z'): void {
  const post = mat(TRIM, 0.8);
  const n = Math.max(1, Math.round(Math.abs(len) / 0.8));
  const dir = Math.sign(len) || 1;
  for (let i = 0; i <= n; i++) {
    const t = (i / n) * Math.abs(len) * dir;
    const px = axis === 'x' ? x + t : x;
    const pz = axis === 'z' ? z + t : z;
    k.box(0.1, 0.8, 0.1, post, px, 0.4, pz, 0.01);
    k.add(new THREE.ConeGeometry(0.075, 0.12, 4), post, px, 0.86, pz);
  }
  const rail = axis === 'x' ? [Math.abs(len), 0.07, 0.06] : [0.06, 0.07, Math.abs(len)];
  const cx = axis === 'x' ? x + (len * dir * dir) / 2 : x;
  const cz = axis === 'z' ? z + len / 2 : z;
  for (const y of [0.3, 0.6]) k.box(rail[0], rail[1], rail[2], post, cx, y, cz, 0);
}

export function hedge(k: Kit, x: number, z: number, w: number, d: number): void {
  k.box(w, 0.7, d, mat('#4f9a3a', 0.9), x, 0.38, z, 0.2);
  k.box(w * 0.8, 0.25, d * 0.8, mat('#63b046', 0.9), x, 0.8, z, 0.12);
}

export function bench(k: Kit, x: number, z: number, along: 'x' | 'z' = 'x'): void {
  const wood = mat('#b97a45', 0.8);
  const steel = mat('#3b3f47', 0.5);
  const rot = along === 'x' ? 0 : Math.PI / 2;
  const put = (w: number, h: number, d: number, m: THREE.Material, ox: number, y: number, oz: number) => {
    const c = Math.cos(rot), s = Math.sin(rot);
    k.box(along === 'x' ? w : d, h, along === 'x' ? d : w, m, x + ox * c + oz * s, y, z - ox * s + oz * c, 0.02);
  };
  put(1.7, 0.1, 0.5, wood, 0, 0.5, 0);
  put(1.7, 0.45, 0.08, wood, 0, 0.85, -0.24);
  for (const sx of [-0.7, 0.7]) put(0.08, 0.5, 0.45, steel, sx, 0.25, 0);
}

/** A parked car, nose along +x. `color` is the body colour. */
export function car(k: Kit, x: number, z: number, color: string, facing: 1 | -1 = 1): void {
  const body = mat(color, 0.55);
  const glass = mat('#2f4558', 0.25);
  const dark = mat('#23262d', 0.7);
  const f = facing;
  k.box(4.0, 0.7, 1.8, body, x, 0.65, z, 0.18);
  k.box(2.1, 0.62, 1.62, body, x - 0.2 * f, 1.3, z, 0.2);
  k.box(1.9, 0.5, 1.66, glass, x - 0.2 * f, 1.32, z, 0.1);
  k.box(0.1, 0.18, 1.2, mat('#fff4cf', 0.4, '#ffd27a', 0.3), x + 2.0 * f, 0.72, z, 0.02);
  k.box(0.1, 0.18, 1.2, mat('#d93a3a', 0.4), x - 2.0 * f, 0.72, z, 0.02);
  for (const sx of [-1.2, 1.2]) for (const sz of [-0.88, 0.88]) k.cyl(0.36, 0.36, 0.26, dark, x + sx, 0.36, z + sz, 10, Math.PI / 2, 0, 0);
}
