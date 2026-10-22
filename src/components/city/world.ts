// The street scene: ground, avenues, plaza with fountain, trees, lamps, benches and one building per store.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { CityStore } from '@/lib/city/types.ts';
import { ROLES } from '@/lib/roles.ts';
import { STORE_W, STORE_D, ROAD_HALF, PLAZA_HALF, avenueZ, cityExtent, type Slot } from '@/lib/city/layout.ts';
import { hash, rng } from '@/lib/city/look.ts';
import { makeLabel } from './character.ts';

const WALLS = ['#f0e3d0', '#e9d2c0', '#d7e3ea', '#e5e0cf', '#dfd0e4', '#d3e6d6', '#f1d9c9', '#cfdbe8'];
const AWNINGS = ['#e8553d', '#3fa6a0', '#f2a33a', '#4a7bd6', '#7b5fd1', '#58b26a', '#d9578f', '#f2d252'];

const std = (color: string, rough = 0.8) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: 0 });

export interface BuiltStore {
  store: CityStore;
  slot: Slot;
  group: THREE.Group;
  /** The door position in world space, used for the "press E" prompt. */
  door: THREE.Vector3;
}

export interface World {
  group: THREE.Group;
  stores: BuiltStore[];
  fountain: { x: number; z: number; r: number };
  update(t: number): void;
  setNight(night: boolean, scene: THREE.Scene, sun: THREE.DirectionalLight, hemi: THREE.HemisphereLight): void;
  dispose(): void;
}

function signTexture(name: string, tagline: string, accent: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 256;
  const g = c.getContext('2d')!;
  g.fillStyle = '#fffaf1';
  g.fillRect(0, 0, c.width, c.height);
  g.fillStyle = accent;
  g.fillRect(0, 0, c.width, 14);
  g.fillStyle = '#1b1a21';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  let size = 112;
  g.font = `800 ${size}px Inter, system-ui, sans-serif`;
  while (g.measureText(name).width > 940 && size > 40) {
    size -= 6;
    g.font = `800 ${size}px Inter, system-ui, sans-serif`;
  }
  g.fillText(name, 512, 112, 960);
  g.fillStyle = '#6a6672';
  g.font = '500 44px Inter, system-ui, sans-serif';
  const tg = tagline.length > 44 ? tagline.slice(0, 43) + '…' : tagline;
  g.fillText(tg, 512, 200, 960);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

export function buildStore(store: CityStore, slot: Slot): BuiltStore {
  const h = hash(store.category || store.slug);
  const wall = WALLS[h % WALLS.length];
  const accent = AWNINGS[(h >> 3) % AWNINGS.length];
  const g = new THREE.Group();
  g.position.set(slot.x, 0, slot.z);
  g.rotation.y = slot.rotY;
  const dim = store.state !== 'open';

  const body = new THREE.Mesh(new RoundedBoxGeometry(STORE_W, 5, STORE_D, 3, 0.18), std(dim ? '#cfcac2' : wall));
  body.position.y = 2.5;
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);
  // flat roof lip
  const roof = new THREE.Mesh(new RoundedBoxGeometry(STORE_W + 0.5, 0.35, STORE_D + 0.5, 2, 0.1), std('#8d8678'));
  roof.position.y = 5.1;
  roof.castShadow = true;
  g.add(roof);
  // base stripe
  const base = new THREE.Mesh(new RoundedBoxGeometry(STORE_W + 0.12, 0.7, STORE_D + 0.12, 2, 0.1), std('#a79f90'));
  base.position.y = 0.35;
  g.add(base);

  const fz = STORE_D / 2;
  // door
  const door = new THREE.Mesh(new RoundedBoxGeometry(1.7, 3, 0.2, 2, 0.05), std(dim ? '#6e6a63' : '#7a4a2a', 0.6));
  door.position.set(0, 1.5, fz + 0.02);
  g.add(door);
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 8), std('#e8c25a', 0.3));
  knob.position.set(0.55, 1.45, fz + 0.16);
  g.add(knob);
  // windows with a warm glow
  const glass = new THREE.MeshStandardMaterial({ color: dim ? '#8b99a5' : '#ffe9b8', emissive: dim ? '#000000' : '#ffcf7a', emissiveIntensity: dim ? 0 : 0.45, roughness: 0.2 });
  for (const sx of [-1, 1]) {
    const w = new THREE.Mesh(new RoundedBoxGeometry(3, 2.2, 0.16, 2, 0.05), glass);
    w.position.set(sx * 3.7, 2.2, fz + 0.02);
    g.add(w);
    const frame = new THREE.Mesh(new RoundedBoxGeometry(3.3, 2.5, 0.1, 2, 0.05), std('#f7f3ea'));
    frame.position.set(sx * 3.7, 2.2, fz - 0.03);
    g.add(frame);
  }
  // awning
  const awn = new THREE.Mesh(new RoundedBoxGeometry(STORE_W - 1, 0.22, 2.1, 2, 0.08), std(dim ? '#9a958c' : accent, 0.9));
  awn.position.set(0, 3.55, fz + 1.0);
  awn.rotation.x = 0.18;
  awn.castShadow = true;
  g.add(awn);
  // sign
  const tex = signTexture(store.name, store.tagline, dim ? '#9a958c' : accent);
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(7, 1.75), new THREE.MeshBasicMaterial({ map: tex }));
  sign.position.set(0, 4.35, fz + 0.12);
  g.add(sign);

  // five seat lamps above the door: filled seats glow in the role colour
  store.seats.slice(0, 5).forEach((s, i) => {
    const color = ROLES[s.role]?.color ?? '#999';
    const filled = s.status !== 'open';
    const dot = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 10), new THREE.MeshStandardMaterial({ color: filled ? color : '#d8d3c8', emissive: filled ? color : '#000', emissiveIntensity: filled ? 0.55 : 0, roughness: 0.4 }));
    dot.position.set((i - 2) * 0.62, 3.2 - 0.05, fz + 0.28);
    g.add(dot);
  });

  if (store.mine) {
    const star = makeLabel('★ Yours', '#ffffff', 'rgba(232,85,61,0.95)', 48);
    star.position.set(0, 6.1, fz - 1);
    star.scale.multiplyScalar(3);
    g.add(star);
  }
  if (store.state === 'soon') {
    const t = makeLabel('Opening soon', '#fff', 'rgba(60,60,70,0.85)', 44);
    t.position.set(0, 2.2, fz + 1.4);
    t.scale.multiplyScalar(2.4);
    g.add(t);
  } else if (store.state === 'closed') {
    const t = makeLabel('Closed', '#fff', 'rgba(60,60,70,0.85)', 44);
    t.position.set(0, 2.2, fz + 1.4);
    t.scale.multiplyScalar(2.4);
    g.add(t);
  }

  // flower boxes, little life
  const rnd = rng(store.slug);
  for (const sx of [-1, 1]) {
    const box = new THREE.Mesh(new RoundedBoxGeometry(2.6, 0.35, 0.5, 2, 0.08), std('#8a5a38'));
    box.position.set(sx * 3.7, 0.95, fz + 0.45);
    g.add(box);
    for (let i = 0; i < 6; i++) {
      const f = new THREE.Mesh(new THREE.SphereGeometry(0.17, 8, 6), std(['#e8553d', '#f2d252', '#d9578f', '#f4f1ea'][Math.floor(rnd() * 4)], 0.9));
      f.position.set(sx * 3.7 - 1.0 + i * 0.4, 1.25, fz + 0.45);
      g.add(f);
    }
  }

  const d = new THREE.Vector3(slot.doorX, 0, slot.doorZ);
  return { store, slot, group: g, door: d };
}

function tree(x: number, z: number, s: number): THREE.Group {
  const t = new THREE.Group();
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18 * s, 0.25 * s, 1.8 * s, 8), std('#7a5230'));
  trunk.position.y = 0.9 * s;
  trunk.castShadow = true;
  t.add(trunk);
  const greens = ['#4f9a58', '#5aa862', '#468c50'];
  for (let i = 0; i < 3; i++) {
    const c = new THREE.Mesh(new THREE.IcosahedronGeometry((1.2 - i * 0.2) * s, 1), std(greens[i], 0.9));
    c.position.set((i - 1) * 0.25 * s, (2.3 + i * 0.6) * s, (i % 2) * 0.2 * s);
    c.castShadow = true;
    t.add(c);
  }
  t.position.set(x, 0, z);
  return t;
}

function lamp(x: number, z: number): THREE.Group {
  const l = new THREE.Group();
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.1, 3.4, 8), std('#3b3f47', 0.5));
  pole.position.y = 1.7;
  pole.castShadow = true;
  l.add(pole);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 10), new THREE.MeshStandardMaterial({ color: '#fff4cf', emissive: '#ffd27a', emissiveIntensity: 0.5 }));
  head.name = 'lampHead';
  head.position.y = 3.5;
  l.add(head);
  l.position.set(x, 0, z);
  return l;
}

function bench(x: number, z: number, rot: number): THREE.Group {
  const b = new THREE.Group();
  const wood = std('#9b6a3f');
  const seat = new THREE.Mesh(new RoundedBoxGeometry(1.8, 0.1, 0.5, 2, 0.03), wood);
  seat.position.y = 0.5;
  const back = new THREE.Mesh(new RoundedBoxGeometry(1.8, 0.5, 0.08, 2, 0.03), wood);
  back.position.set(0, 0.85, -0.22);
  for (const sx of [-0.8, 0.8]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.5, 0.45), std('#3b3f47'));
    leg.position.set(sx, 0.25, 0);
    b.add(leg);
  }
  b.add(seat, back);
  b.position.set(x, 0, z);
  b.rotation.y = rot;
  b.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) (o as THREE.Mesh).castShadow = true;
  });
  return b;
}

export function buildWorld(stores: CityStore[], slots: Slot[], mobile: boolean): World {
  const root = new THREE.Group();
  const ext = cityExtent(slots);
  const own: { dispose(): void }[] = [];

  // ground
  const W = ext.maxX - ext.minX + 120;
  const D = ext.maxZ - ext.minZ + 120;
  const cx = (ext.maxX + ext.minX) / 2;
  const cz = (ext.maxZ + ext.minZ) / 2;
  const grass = new THREE.Mesh(new THREE.PlaneGeometry(W, D), std('#8cc07a', 1));
  grass.rotation.x = -Math.PI / 2;
  grass.position.set(cx, -0.02, cz);
  grass.receiveShadow = true;
  root.add(grass);

  const asphalt = std('#585b63', 0.95);
  const walk = std('#d9d3c6', 0.95);
  const lane = new THREE.MeshBasicMaterial({ color: '#f4efe0' });
  const avenues = Math.max(1, ...slots.map((s) => s.avenue + 1));
  const L = ext.maxX - ext.minX;
  for (let a = 0; a < avenues; a++) {
    const z = a === 0 ? 0 : avenueZ(a);
    const road = new THREE.Mesh(new THREE.PlaneGeometry(L, ROAD_HALF * 2), asphalt);
    road.rotation.x = -Math.PI / 2;
    road.position.set(cx, 0.01, z);
    road.receiveShadow = true;
    root.add(road);
    for (const s of [-1, 1]) {
      const sw = new THREE.Mesh(new THREE.PlaneGeometry(L, 3.2), walk);
      sw.rotation.x = -Math.PI / 2;
      sw.position.set(cx, 0.02, z + s * (ROAD_HALF + 1.6));
      sw.receiveShadow = true;
      root.add(sw);
    }
    for (let x = ext.minX + 4; x < ext.maxX - 4; x += 6) {
      if (Math.abs(x) < PLAZA_HALF) continue;
      const d = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 0.18), lane);
      d.rotation.x = -Math.PI / 2;
      d.position.set(x, 0.03, z);
      root.add(d);
    }
    // lamps and trees along the sidewalks
    for (let x = ext.minX + 8; x < ext.maxX - 8; x += 15) {
      if (Math.abs(x) < PLAZA_HALF + 1) continue;
      for (const s of [-1, 1]) root.add(lamp(x + 6, z + s * (ROAD_HALF + 2.9)));
    }
  }
  // cross street through the plaza connecting the avenues
  if (avenues > 1) {
    const zs = Array.from({ length: avenues }, (_, a) => (a === 0 ? 0 : avenueZ(a)));
    const zmin = Math.min(...zs) - 8;
    const zmax = Math.max(...zs) + 8;
    const cross = new THREE.Mesh(new THREE.PlaneGeometry(PLAZA_HALF * 2, zmax - zmin), walk);
    cross.rotation.x = -Math.PI / 2;
    cross.position.set(0, 0.015, (zmin + zmax) / 2);
    cross.receiveShadow = true;
    root.add(cross);
  }

  // plaza with fountain
  const plaza = new THREE.Mesh(new THREE.CircleGeometry(PLAZA_HALF - 1, 40), std('#e5dfd0', 0.95));
  plaza.rotation.x = -Math.PI / 2;
  plaza.position.y = 0.035;
  plaza.receiveShadow = true;
  root.add(plaza);
  const fountain = new THREE.Group();
  const basin = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.4, 0.7, 28), std('#c9c3b4'));
  basin.position.y = 0.35;
  basin.castShadow = true;
  const water = new THREE.Mesh(new THREE.CylinderGeometry(2.9, 2.9, 0.1, 28), new THREE.MeshStandardMaterial({ color: '#6fb8e0', roughness: 0.1, metalness: 0.1 }));
  water.position.y = 0.62;
  const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.5, 1.8, 12), std('#c9c3b4'));
  pillar.position.y = 1.4;
  pillar.castShadow = true;
  const bowl = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 0.5, 0.3, 18), std('#c9c3b4'));
  bowl.position.y = 2.3;
  const jet = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 10), new THREE.MeshStandardMaterial({ color: '#bfe6fa', transparent: true, opacity: 0.8 }));
  jet.position.y = 2.7;
  fountain.add(basin, water, pillar, bowl, jet);
  root.add(fountain);
  const mainSign = makeLabel('WhoIsMoth Market', '#1b1a21', 'rgba(255,250,241,0.95)', 60);
  mainSign.position.set(0, 4.4, 0);
  mainSign.scale.multiplyScalar(3.5);
  root.add(mainSign);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.5;
    root.add(bench(Math.cos(a) * 7.5, Math.sin(a) * 7.5, -a - Math.PI / 2));
  }
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    root.add(tree(Math.cos(a) * (PLAZA_HALF - 0.5), Math.sin(a) * (PLAZA_HALF - 0.5), 0.9));
  }

  // buildings
  const built = stores.map((s, i) => buildStore(s, slots[i]));
  built.forEach((b) => root.add(b.group));

  // trees and bushes in the grass around the edge
  const rnd = rng('city-trees');
  const treeCount = mobile ? 30 : 70;
  for (let i = 0; i < treeCount; i++) {
    const x = ext.minX - 10 + rnd() * (ext.maxX - ext.minX + 20);
    const z = ext.minZ - 20 + rnd() * (ext.maxZ - ext.minZ + 40);
    // keep away from roads and stores
    const onRoad = Array.from({ length: avenues }, (_, a) => (a === 0 ? 0 : avenueZ(a))).some((rz) => Math.abs(z - rz) < ROAD_HALF + 14);
    if (onRoad && Math.abs(x) < ext.maxX) continue;
    root.add(tree(x, z, 0.8 + rnd() * 0.7));
  }

  // clouds
  const clouds: THREE.Group[] = [];
  const cm = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 1, transparent: true, opacity: 0.92 });
  own.push(cm);
  for (let i = 0; i < 9; i++) {
    const c = new THREE.Group();
    for (let k = 0; k < 4; k++) {
      const p = new THREE.Mesh(new THREE.SphereGeometry(3 + rnd() * 2.5, 10, 8), cm);
      p.position.set(k * 4 - 6, rnd() * 1.5, rnd() * 3);
      p.scale.y = 0.6;
      c.add(p);
    }
    c.position.set(ext.minX + rnd() * (ext.maxX - ext.minX), 38 + rnd() * 14, ext.minZ + rnd() * (ext.maxZ - ext.minZ));
    clouds.push(c);
    root.add(c);
  }

  const lampHeads: THREE.Mesh[] = [];
  root.traverse((o) => {
    if (o.name === 'lampHead') lampHeads.push(o as THREE.Mesh);
  });

  return {
    group: root,
    stores: built,
    fountain: { x: 0, z: 0, r: 3.6 },
    update(t) {
      jet.position.y = 2.7 + Math.sin(t * 2) * 0.08;
      water.scale.setScalar(1 + Math.sin(t * 1.4) * 0.01);
      clouds.forEach((c, i) => {
        c.position.x += 0.01 + i * 0.001;
        if (c.position.x > ext.maxX + 40) c.position.x = ext.minX - 40;
      });
    },
    setNight(night, scene, sun, hemi) {
      scene.background = new THREE.Color(night ? '#1d2342' : '#bfe3f7');
      (scene.fog as THREE.Fog).color.set(night ? '#1d2342' : '#cfe8f5');
      sun.intensity = night ? 0.25 : 2.1;
      sun.color.set(night ? '#8fa2ff' : '#fff1d6');
      hemi.intensity = night ? 0.55 : 1.0;
      for (const h of lampHeads) (h.material as THREE.MeshStandardMaterial).emissiveIntensity = night ? 2.2 : 0.4;
    },
    dispose() {
      root.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m.geometry) m.geometry.dispose();
        const mt = m.material as THREE.Material | THREE.Material[] | undefined;
        if (Array.isArray(mt)) mt.forEach((x) => x.dispose());
        else if (mt) {
          (mt as THREE.MeshBasicMaterial).map?.dispose();
          mt.dispose();
        }
      });
    },
  };
}
