// Small helpers to keep the city cheap to draw: shared materials, and a "kit" that merges many little boxes,
// cylinders and spheres into one mesh per material, so a whole building is a handful of draw calls.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const cache = new Map<string, THREE.MeshStandardMaterial>();
export function mat(color: string, rough = 0.55, emissive?: string, emissiveIntensity = 0.5): THREE.MeshStandardMaterial {
  const k = `${color}|${rough}|${emissive ?? ''}|${emissiveIntensity}`;
  let m = cache.get(k);
  if (!m) {
    m = new THREE.MeshStandardMaterial({ color, roughness: Math.max(rough, 0.6), metalness: 0.02, flatShading: true, emissive: emissive ?? '#000000', emissiveIntensity: emissive ? emissiveIntensity : 0 });
    cache.set(k, m);
  }
  return m;
}
export function disposeMaterials() {
  for (const m of cache.values()) m.dispose();
  cache.clear();
  for (const t of windowTextures.values()) {
    t.map.dispose();
    t.glow.dispose();
  }
  windowTextures.clear();
  windowMats.clear();
  for (const t of curtainTextures) t.dispose();
  curtainTextures.length = 0;
  for (const m of curtain.values()) m.dispose();
  curtain.clear();
}

// ---- windows: one pair of tiny textures per wall colour, lit up at night ----
const windowTextures = new Map<string, { map: THREE.CanvasTexture; glow: THREE.CanvasTexture }>();
const windowMats = new Map<string, THREE.MeshStandardMaterial>();
const CELL = 2.4; // metres per window bay

function windowCanvas(wall: string, lit: boolean): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d')!;
  g.fillStyle = lit ? '#000000' : wall;
  g.fillRect(0, 0, 128, 128);
  if (!lit) {
    // brick courses: faint mortar lines, offset every other row
    g.fillStyle = 'rgba(0,0,0,0.075)';
    for (let y = 0; y < 128; y += 9) {
      g.fillRect(0, y, 128, 1.2);
      for (let x = (y / 9) % 2 ? 0 : 11; x < 128; x += 22) g.fillRect(x, y, 1.2, 9);
    }
    g.fillStyle = 'rgba(255,255,255,0.06)';
    g.fillRect(0, 0, 128, 3);
  }
  const rr = (x: number, y: number, w: number, h: number, r: number) => {
    g.beginPath();
    g.roundRect(x, y, w, h, r);
    g.fill();
  };
  if (!lit) {
    g.fillStyle = 'rgba(0,0,0,0.18)';
    rr(18, 14, 92, 98, 5); // soft shadow behind the frame
    g.fillStyle = '#e9e1d0';
    rr(14, 108, 100, 8, 3); // stone sill
  }
  g.fillStyle = lit ? '#000000' : '#26303b';
  rr(20, 14, 88, 96, 4); // frame
  if (lit) g.fillStyle = '#ffcf78';
  else {
    const gr = g.createLinearGradient(0, 18, 0, 106);
    gr.addColorStop(0, '#b7e0f7');
    gr.addColorStop(0.55, '#5fa6da');
    gr.addColorStop(1, '#2f6fae');
    g.fillStyle = gr;
  }
  rr(25, 19, 78, 86, 2); // glass
  g.fillStyle = lit ? '#000000' : '#26303b';
  g.fillRect(62, 19, 4, 86); // mullions
  g.fillRect(25, 58, 78, 4);
  if (!lit) {
    g.fillStyle = 'rgba(255,255,255,0.32)';
    g.beginPath();
    g.moveTo(28, 100);
    g.lineTo(58, 22);
    g.lineTo(70, 22);
    g.lineTo(40, 100);
    g.closePath();
    g.fill();
  }
  return c;
}

export const windowMaterial = (wall: string): THREE.MeshStandardMaterial => {
  let m = windowMats.get(wall);
  if (!m) {
    const map = new THREE.CanvasTexture(windowCanvas(wall, false));
    const glow = new THREE.CanvasTexture(windowCanvas(wall, true));
    for (const t of [map, glow]) {
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 4;
    }
    windowTextures.set(wall, { map, glow });
    m = new THREE.MeshStandardMaterial({ map, roughness: 0.6, emissive: '#ffffff', emissiveMap: glow, emissiveIntensity: 0 });
    windowMats.set(wall, m);
  }
  return m;
};
// ---- glass towers: bands of blue glass with white mullions, a few windows lit at night ----
const curtain = new Map<string, THREE.MeshStandardMaterial>();
const curtainTextures: THREE.Texture[] = [];
function curtainCanvas(lit: boolean): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d')!;
  g.fillStyle = lit ? '#000000' : '#e8eef5';
  g.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 2; i++) {
    for (let j = 0; j < 2; j++) {
      const x = 4 + i * 62;
      const y = 6 + j * 62;
      if (lit) g.fillStyle = (i + j * 3) % 3 === 0 ? '#ffd27a' : '#000000';
      else {
        const gr = g.createLinearGradient(x, y, x + 56, y + 52);
        gr.addColorStop(0, '#d6efff');
        gr.addColorStop(0.45, '#6fb4e6');
        gr.addColorStop(1, '#2f78b8');
        g.fillStyle = gr;
      }
      g.fillRect(x, y, 56, 52);
    }
  }
  if (!lit) {
    g.fillStyle = 'rgba(255,255,255,0.35)';
    g.beginPath();
    g.moveTo(8, 54);
    g.lineTo(34, 10);
    g.lineTo(44, 10);
    g.lineTo(18, 54);
    g.fill();
    g.fillStyle = 'rgba(0,0,0,0.12)';
    g.fillRect(0, 58, 128, 4);
    g.fillRect(0, 120, 128, 4);
  }
  return c;
}
export const curtainMaterial = (): THREE.MeshStandardMaterial => {
  let m = curtain.get('x');
  if (!m) {
    const map = new THREE.CanvasTexture(curtainCanvas(false));
    const glow = new THREE.CanvasTexture(curtainCanvas(true));
    for (const t of [map, glow]) {
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 4;
      curtainTextures.push(t);
    }
    m = new THREE.MeshStandardMaterial({ map, roughness: 0.25, metalness: 0.2, emissive: '#ffffff', emissiveMap: glow, emissiveIntensity: 0 });
    curtain.set('x', m);
  }
  return m;
};

/** 0 by day, ~1 at night: the windows light up. */
export function setWindowGlow(v: number) {
  for (const m of windowMats.values()) m.emissiveIntensity = v;
  for (const m of curtain.values()) m.emissiveIntensity = v * 0.9;
}

// ---- the kit ----
export class Kit {
  private parts = new Map<THREE.Material, THREE.BufferGeometry[]>();
  private m4 = new THREE.Matrix4();
  private q = new THREE.Quaternion();
  private e = new THREE.Euler();

  add(geo: THREE.BufferGeometry, material: THREE.Material, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1): this {
    this.e.set(rx, ry, rz);
    this.q.setFromEuler(this.e);
    this.m4.compose(new THREE.Vector3(x, y, z), this.q, new THREE.Vector3(sx, sy, sz));
    geo.applyMatrix4(this.m4);
    // merging needs identical attributes and no index on any of them
    if (geo.index) {
      const flat = geo.toNonIndexed();
      geo.dispose();
      geo = flat;
    }
    for (const name of Object.keys(geo.attributes)) if (name !== 'position' && name !== 'normal' && name !== 'uv') geo.deleteAttribute(name);
    const list = this.parts.get(material) ?? [];
    list.push(geo);
    this.parts.set(material, list);
    return this;
  }
  box(w: number, h: number, d: number, material: THREE.Material, x: number, y: number, z: number, r = 0.12, rotY = 0) {
    return this.add(r > 0 ? new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2, h / 2, d / 2)) : new THREE.BoxGeometry(w, h, d), material, x, y, z, 0, rotY, 0);
  }
  /** A wall box whose windows tile with real-world size. */
  wall(w: number, h: number, d: number, wallColor: string, x: number, y: number, z: number) {
    const geo = new THREE.BoxGeometry(w, h, d);
    const uv = geo.attributes.uv as THREE.BufferAttribute;
    // BoxGeometry face order: +x, -x, +y, -y, +z, -z, four vertices each.
    const faces = [
      [d, h],
      [d, h],
      [0.001, 0.001],
      [0.001, 0.001],
      [w, h],
      [w, h],
    ];
    for (let f = 0; f < 6; f++) {
      const bx = Math.max(1, Math.round(faces[f][0] / CELL));
      const by = Math.max(1, Math.round(faces[f][1] / CELL));
      for (let i = 0; i < 4; i++) uv.setXY(f * 4 + i, uv.getX(f * 4 + i) * bx, uv.getY(f * 4 + i) * by);
    }
    return this.add(geo, windowMaterial(wallColor), x, y, z);
  }
  cyl(rt: number, rb: number, h: number, material: THREE.Material, x: number, y: number, z: number, seg = 20, rx = 0, ry = 0, rz = 0) {
    return this.add(new THREE.CylinderGeometry(rt, rb, h, seg), material, x, y, z, rx, ry, rz);
  }
  sphere(r: number, material: THREE.Material, x: number, y: number, z: number, sx = 1, sy = 1, sz = 1, seg = 18) {
    return this.add(new THREE.SphereGeometry(r, seg, Math.max(6, seg - 6)), material, x, y, z, 0, 0, 0, sx, sy, sz);
  }
  torus(R: number, r: number, material: THREE.Material, x: number, y: number, z: number, rx = Math.PI / 2, ry = 0, rz = 0) {
    return this.add(new THREE.TorusGeometry(R, r, 8, 28), material, x, y, z, rx, ry, rz);
  }
  /** A gable: triangle (width w, height h, apex up) extruded along z for depth d. y is the base. */
  prism(w: number, h: number, d: number, material: THREE.Material, x: number, y: number, z: number) {
    const sz = h / 1.5;
    return this.add(new THREE.CylinderGeometry(1, 1, 1, 3), material, x, y + 0.5 * sz, z, -Math.PI / 2, 0, 0, w / 1.732, d, sz);
  }
  build(): THREE.Group {
    const g = new THREE.Group();
    for (const [material, geos] of this.parts) {
      const merged = geos.length === 1 ? geos[0] : mergeGeometries(geos, false);
      if (!merged) {
        // attribute mismatch: draw the pieces one by one rather than losing them
        for (const geo of geos) g.add(new THREE.Mesh(geo, material));
        continue;
      }
      if (geos.length > 1) geos.forEach((x) => x.dispose());
      g.add(new THREE.Mesh(merged, material));
    }
    this.parts.clear();
    return g;
  }
}

export function disposeGroup(g: THREE.Object3D) {
  g.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.geometry) m.geometry.dispose();
    const mt = m.material as THREE.Material | THREE.Material[] | undefined;
    // shared materials from the cache stay alive; per-object ones (sign textures) are freed
    const list = Array.isArray(mt) ? mt : mt ? [mt] : [];
    for (const x of list) {
      const map = (x as THREE.MeshBasicMaterial).map;
      if (map && (map as THREE.Texture & { userData: { own?: boolean } }).userData.own) {
        map.dispose();
        x.dispose();
      }
    }
  });
}
