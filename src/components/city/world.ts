// The street scene, in a bright toy-city style: saturated colours, rounded shapes, brick sidewalks with orange bike
// lanes, parks, palm trees on the beach, a blimp with the date and a big moth statue on the plaza.
// Heavy parts are instanced or merged, and stores are built only when you get near them (streaming), so a city with
// ninety-six stores costs about the same to draw as one with a dozen.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { CityStore } from '@/lib/city/types.ts';
import { dayLabel, type Sky } from '@/lib/city/time.ts';
import { STORE_W, STORE_D, ROAD_HALF, PLAZA_HALF, avenueZ, cityExtent, storeBoxes, type Slot } from '@/lib/city/layout.ts';
import { rng } from '@/lib/city/look.ts';
import { makeLabel } from './character.ts';
import { createMoth, type Moth } from './moth.ts';
import { buildStore, type BuiltStore } from './buildings.ts';
import { Kit, mat, curtainMaterial, setWindowGlow, disposeGroup, disposeMaterials } from './kit.ts';

export interface PortalSpot {
  x: number;
  z: number;
  /** The day it leads to, or null when that city is not built yet. */
  day: string | null;
  label: string;
}
export interface BoothSpot {
  x: number;
  z: number;
  kind: 'support' | 'security';
}
export interface Obstacle {
  x: number;
  z: number;
  r: number;
}

export interface World {
  group: THREE.Group;
  slots: Slot[];
  /** The built store for each slot, or null while it is still far away. */
  stores: (BuiltStore | null)[];
  obstacles: Obstacle[];
  portals: PortalSpot[];
  booths: BoothSpot[];
  extent: ReturnType<typeof cityExtent>;
  /** Moves things, streams stores in and out around the player. */
  update(t: number, dt: number, player: THREE.Vector3, camera: THREE.Camera): void;
  /** Stores near the player are built. Used to hold the loading screen until the first view is ready. */
  nearReady(player: THREE.Vector3): boolean;
  setSky(sky: Sky, scene: THREE.Scene, sun: THREE.DirectionalLight, hemi: THREE.HemisphereLight): void;
  setLocked(storeId: string, locked: boolean): void;
  dispose(): void;
}

const BUILD_R = 120;
const DROP_R = 200;
const SHOW_R = 150;
const GRASS = '#7bdc5c';
const ROAD = '#4b505c';
const BRICK = '#ecc99b';

function instanced(geo: THREE.BufferGeometry, material: THREE.Material, count: number): THREE.InstancedMesh {
  const m = new THREE.InstancedMesh(geo, material, Math.max(1, count));
  m.count = count;
  m.castShadow = false;
  m.receiveShadow = false;
  return m;
}
function tint(geo: THREE.BufferGeometry, hex: string): THREE.BufferGeometry {
  const c = new THREE.Color(hex);
  const n = geo.attributes.position.count;
  const arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    arr[i * 3] = c.r;
    arr[i * 3 + 1] = c.g;
    arr[i * 3 + 2] = c.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  return geo;
}
function moved(geo: THREE.BufferGeometry, x: number, y: number, z: number, sx = 1, sy = 1, sz = 1): THREE.BufferGeometry {
  geo.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion(), new THREE.Vector3(sx, sy, sz)));
  return geo;
}

export interface WorldOptions {
  stores: CityStore[];
  slots: Slot[];
  mobile: boolean;
  day: string;
  today: string;
  prevDay: string | null;
  nextDay: string | null;
}

export function buildWorld(o: WorldOptions): World {
  const { slots, mobile } = o;
  const root = new THREE.Group();
  const ext = cityExtent(slots);
  const boxes = storeBoxes(slots);
  const rand = rng(`world-${o.day}`);
  const avenues = Math.max(1, ...slots.map((s) => s.avenue + 1));
  const aZ = (a: number) => (a === 0 ? 0 : avenueZ(a));
  const toDispose: { dispose(): void }[] = [];
  const own = <T extends { dispose(): void }>(x: T): T => {
    toDispose.push(x);
    return x;
  };

  // ---------- ground ----------
  const midX = (ext.maxX + ext.minX) / 2;
  const midZ = (ext.maxZ + ext.minZ) / 2;
  const GX = ext.maxX - ext.minX + 400;
  const GZ = ext.maxZ - ext.minZ + 400;
  const ground = new THREE.Mesh(own(new THREE.PlaneGeometry(GX, GZ)), mat(GRASS, 1));
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(midX, -0.03, midZ);
  ground.receiveShadow = true;
  root.add(ground);

  // ---------- roads, sidewalks, bike lanes ----------
  const roadKit = new Kit();
  const L = ext.maxX - ext.minX + 60;
  const flat = (w: number, d: number, color: string, x: number, y: number, z: number, rough = 0.95) => {
    const g = new THREE.PlaneGeometry(w, d);
    g.rotateX(-Math.PI / 2);
    roadKit.add(g, mat(color, rough), x, y, z);
  };
  for (let a = 0; a < avenues; a++) {
    const z = aZ(a);
    flat(L, ROAD_HALF * 2, ROAD, midX, 0.02, z);
    for (const s of [-1, 1]) {
      flat(L, 3.4, BRICK, midX, 0.04, z + s * (ROAD_HALF + 1.7));
      flat(L, 1.0, '#ff8a3d', midX, 0.05, z + s * (ROAD_HALF + 0.55));
      flat(L, 0.12, '#ffffff', midX, 0.045, z + s * (ROAD_HALF - 0.05));
    }
    flat(L, 0.18, '#ffd84a', midX, 0.03, z - 0.2);
    flat(L, 0.18, '#ffd84a', midX, 0.03, z + 0.2);
    // dashed lane lines
    for (let x = ext.minX - 20; x < ext.maxX + 20; x += 6) {
      if (Math.abs(x) < PLAZA_HALF + 2) continue;
      for (const lane of [-2.5, 2.5]) flat(2.6, 0.14, '#ffffff', x, 0.03, z + lane, 0.9);
    }
    // zebra crossings either side of the plaza
    for (const sx of [-1, 1]) for (let i = -4; i <= 4; i++) flat(0.7, 1.1, '#ffffff', sx * (PLAZA_HALF + 2.5), 0.035, z + i * 1.05, 0.9);
  }
  // the north-south promenade through the plaza that links the avenues
  if (avenues > 1) {
    const zs = Array.from({ length: avenues }, (_, a) => aZ(a));
    const z0 = Math.min(...zs) - 6;
    const z1 = Math.max(...zs) + 6;
    flat(PLAZA_HALF * 2, z1 - z0, BRICK, 0, 0.038, (z0 + z1) / 2);
  }
  root.add(roadKit.build());

  // ---------- plaza: grass, brick ring, moth statue ----------
  const plazaKit = new Kit();
  plazaKit.cyl(PLAZA_HALF - 0.8, PLAZA_HALF - 0.8, 0.14, mat(BRICK, 0.95), 0, 0.07, 0, 48);
  plazaKit.cyl(PLAZA_HALF - 2.8, PLAZA_HALF - 2.8, 0.18, mat('#6fd05a', 1), 0, 0.09, 0, 48);
  plazaKit.cyl(5.2, 5.4, 0.5, mat('#f4ead6', 0.7), 0, 0.3, 0, 40);
  plazaKit.cyl(4.7, 4.7, 0.2, mat('#6fc6ff', 0.15), 0, 0.5, 0, 40);
  plazaKit.cyl(1.4, 1.8, 2.0, mat('#f7efe0', 0.5), 0, 1.4, 0, 20);
  plazaKit.cyl(2.0, 2.0, 0.3, mat('#ff8a3d', 0.4), 0, 2.55, 0, 20);
  root.add(plazaKit.build());
  const statue: Moth = createMoth({ statue: true, shiny: true, upright: true });
  statue.group.scale.setScalar(5);
  statue.group.position.set(0, 7.2, 0);
  root.add(statue.group);
  const statueLight = new THREE.PointLight('#ffb27a', 0, 30);
  statueLight.position.set(0, 7, 4);
  root.add(statueLight);
  const plazaLabel = makeLabel('WhoIsMoth Market', '#1b1a21', 'rgba(255,250,241,0.96)', 60);
  plazaLabel.position.set(0, 12.4, 0);
  plazaLabel.scale.multiplyScalar(2.4);
  root.add(plazaLabel);
  const obstacles: Obstacle[] = [{ x: 0, z: 0, r: 5.6 }];

  // a few small moths flutter around the statue
  const flock: { m: Moth; r: number; h: number; s: number; p: number }[] = [];
  for (let i = 0; i < (mobile ? 3 : 6); i++) {
    const m = createMoth();
    m.group.scale.setScalar(0.9);
    root.add(m.group);
    flock.push({ m, r: 7 + rand() * 6, h: 3 + rand() * 4, s: 0.25 + rand() * 0.25, p: rand() * 6.28 });
  }

  // ---------- booths: support and security ----------
  const booths: BoothSpot[] = [
    { x: -7.5, z: 7.6, kind: 'support' },
    { x: 7.5, z: 7.6, kind: 'security' },
  ];
  for (const b of booths) {
    const k = new Kit();
    const col = b.kind === 'support' ? '#ff5a1f' : '#2b4a9a';
    k.box(3.4, 2.4, 2.4, mat(col, 0.5), 0, 1.2, 0, 0.15);
    k.box(3.8, 0.3, 2.9, mat('#fbf8f1', 0.6), 0, 2.6, 0, 0.1);
    k.box(3.0, 0.9, 0.2, mat('#8fd8ff', 0.15), 0, 1.5, 1.25, 0.05);
    k.box(3.2, 0.25, 0.9, mat('#fbf8f1', 0.7), 0, 1.0, 1.5, 0.05);
    if (b.kind === 'security') {
      k.sphere(0.3, mat('#ff3a3a', 0.3, '#ff3a3a', 1.2), -0.8, 3.0, 0, 1, 1, 1, 10);
      k.sphere(0.3, mat('#3a7aff', 0.3, '#3a7aff', 1.2), 0.8, 3.0, 0, 1, 1, 1, 10);
    } else {
      k.sphere(0.5, mat('#ffffff', 0.4), 0, 3.2, 0, 1, 1, 1, 12);
      k.box(0.18, 0.5, 0.18, mat('#ff5a1f'), 0, 3.2, 0.2, 0.04);
    }
    const g = k.build();
    g.position.set(b.x, 0, b.z);
    root.add(g);
    const sp = makeLabel(b.kind === 'support' ? 'WhoIsMoth Support' : 'City Security', '#fff', b.kind === 'support' ? 'rgba(255,90,31,0.97)' : 'rgba(43,74,154,0.97)', 52);
    sp.position.set(b.x, 4.5, b.z);
    sp.scale.multiplyScalar(1.7);
    root.add(sp);
    obstacles.push({ x: b.x, z: b.z, r: 2.2 });
  }

  // ---------- portals to the neighbouring days ----------
  const portals: PortalSpot[] = [
    { x: -9, z: -7.6, day: o.prevDay, label: o.prevDay ? `◀ ${dayLabel(o.prevDay)}` : '◀ The first day' },
    { x: 9, z: -7.6, day: o.nextDay, label: o.nextDay ? `${dayLabel(o.nextDay)} ▶` : 'Tomorrow is not built yet' },
  ];
  const portalSpinners: THREE.Object3D[] = [];
  portals.forEach((p, i) => {
    const on = p.day !== null;
    const col = on ? (i === 0 ? '#ff8a3d' : '#7b5fd1') : '#9a958c';
    const k = new Kit();
    for (const sx of [-1, 1]) k.box(0.5, 4.6, 0.7, mat('#f4ead6', 0.6), sx * 2.2, 2.3, 0, 0.1);
    k.box(5.0, 0.6, 0.8, mat('#f4ead6', 0.6), 0, 4.6, 0, 0.1);
    k.torus(1.85, 0.13, mat(col, 0.3, col, on ? 1.2 : 0.1), 0, 2.45, 0, 0);
    const g = k.build();
    g.position.set(p.x, 0, p.z);
    g.rotation.y = i === 0 ? 0.5 : -0.5;
    const disc = new THREE.Mesh(own(new THREE.CircleGeometry(1.8, 32)), own(new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: on ? 0.55 : 0.2, side: THREE.DoubleSide, blending: on ? THREE.AdditiveBlending : THREE.NormalBlending, depthWrite: false })));
    disc.position.set(0, 2.45, 0);
    g.add(disc);
    const ring = new THREE.Mesh(own(new THREE.TorusGeometry(1.2, 0.07, 6, 24)), own(new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: on ? 0.8 : 0.2 })));
    ring.position.set(0, 2.45, 0);
    g.add(ring);
    portalSpinners.push(ring);
    root.add(g);
    const lb = makeLabel(p.label, '#fff', on ? 'rgba(27,26,33,0.92)' : 'rgba(110,106,100,0.92)', 48);
    lb.position.set(p.x, 6.0, p.z);
    lb.scale.multiplyScalar(2.2);
    root.add(lb);
  });

  // ---------- trees (instanced) ----------
  const free = (x: number, z: number, pad = 4): boolean => {
    if (Math.hypot(x, z) < PLAZA_HALF + 2) return false;
    if (Math.abs(x) < 10 && z > 0) return false; // keep the view from the spawn point open
    for (let a = 0; a < avenues; a++) if (Math.abs(z - aZ(a)) < ROAD_HALF + 5) return false;
    for (const b of boxes) if (Math.abs(x - b.x) < b.hw + pad && Math.abs(z - b.z) < b.hd + pad) return false;
    return true;
  };
  const treeSpots: { x: number; z: number; s: number }[] = [];
  const want = mobile ? 70 : 150;
  for (let tries = 0; tries < want * 8 && treeSpots.length < want; tries++) {
    const x = ext.minX - 25 + rand() * (ext.maxX - ext.minX + 50);
    const z = ext.minZ + 6 + rand() * (ext.maxZ - ext.minZ - 12);
    if (free(x, z)) treeSpots.push({ x, z, s: 0.75 + rand() * 0.55 });
  }
  // a row of trees along the park side of every sidewalk, and round the plaza
  for (let a = 0; a < avenues; a++) for (const sd of [-1, 1]) for (let x = ext.minX + 6; x < ext.maxX; x += 16) if (Math.abs(x) > PLAZA_HALF + 3) treeSpots.push({ x: x + (sd > 0 ? 8 : 0), z: aZ(a) + sd * (ROAD_HALF + 3.9), s: 0.8 });
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 + 0.31;
    if (Math.sin(a) > 0.2) continue; // leave the south side open: that is where you arrive
    treeSpots.push({ x: Math.cos(a) * (PLAZA_HALF - 1.8), z: Math.sin(a) * (PLAZA_HALF - 1.8), s: 0.9 });
  }
  const trunkI = instanced(own(new THREE.CylinderGeometry(0.16, 0.24, 1.8, 7)), mat('#8a5a38', 0.9), treeSpots.length);
  const crownA = instanced(own(new THREE.SphereGeometry(1.6, 12, 9)), new THREE.MeshStandardMaterial({ roughness: 0.8 }), treeSpots.length);
  const crownB = instanced(own(new THREE.SphereGeometry(1.15, 12, 9)), new THREE.MeshStandardMaterial({ roughness: 0.8 }), treeSpots.length);
  own(crownA.material as THREE.Material);
  own(crownB.material as THREE.Material);
  const greens = ['#b6e03a', '#9ad93a', '#c9ea4a', '#7fcf3c', '#a8dc3a'].map((c) => new THREE.Color(c));
  const mx = new THREE.Matrix4();
  treeSpots.forEach((t, i) => {
    mx.compose(new THREE.Vector3(t.x, 0.9 * t.s, t.z), new THREE.Quaternion(), new THREE.Vector3(t.s, t.s, t.s));
    trunkI.setMatrixAt(i, mx);
    mx.compose(new THREE.Vector3(t.x, 2.5 * t.s, t.z), new THREE.Quaternion(), new THREE.Vector3(t.s, t.s * 1.05, t.s));
    crownA.setMatrixAt(i, mx);
    mx.compose(new THREE.Vector3(t.x + 0.2 * t.s, 3.5 * t.s, t.z - 0.1 * t.s), new THREE.Quaternion(), new THREE.Vector3(t.s, t.s, t.s));
    crownB.setMatrixAt(i, mx);
    const c = greens[i % greens.length];
    crownA.setColorAt(i, c);
    crownB.setColorAt(i, greens[(i + 2) % greens.length]);
  });
  trunkI.castShadow = crownA.castShadow = true;
  root.add(trunkI, crownA, crownB);

  // ---------- street lamps (instanced); heads glow at night ----------
  const lampSpots: { x: number; z: number }[] = [];
  for (let a = 0; a < avenues; a++) for (const sd of [-1, 1]) for (let x = ext.minX + 4; x < ext.maxX; x += 15) if (Math.abs(x) > PLAZA_HALF + 1.5) lampSpots.push({ x: x + 7.5, z: aZ(a) + sd * (ROAD_HALF + 2.6) });
  const poleI = instanced(own(new THREE.CylinderGeometry(0.07, 0.1, 3.6, 6)), mat('#3b3f47', 0.5), lampSpots.length);
  const headMat = own(new THREE.MeshStandardMaterial({ color: '#fff4cf', emissive: '#ffd27a', emissiveIntensity: 0.4 }));
  const headI = instanced(own(new THREE.SphereGeometry(0.3, 8, 6)), headMat, lampSpots.length);
  lampSpots.forEach((p, i) => {
    poleI.setMatrixAt(i, mx.makeTranslation(p.x, 1.8, p.z));
    headI.setMatrixAt(i, mx.makeTranslation(p.x, 3.7, p.z));
  });
  root.add(poleI, headI);

  // ---------- beach, sea and palms on the north side ----------
  const seaZ = ext.minZ - 34;
  const sand = new THREE.Mesh(own(new THREE.PlaneGeometry(GX, 30)), mat('#f6e2a8', 1));
  sand.rotation.x = -Math.PI / 2;
  sand.position.set(midX, -0.02, seaZ + 15);
  root.add(sand);
  const sea = new THREE.Mesh(own(new THREE.PlaneGeometry(GX, 300)), own(new THREE.MeshStandardMaterial({ color: '#27b8e8', roughness: 0.15, metalness: 0.1 })));
  sea.rotation.x = -Math.PI / 2;
  sea.position.set(midX, -0.01, seaZ - 150);
  root.add(sea);
  const palms: { x: number; z: number; s: number; r: number }[] = [];
  for (let x = ext.minX - 30; x < ext.maxX + 30; x += 11 + rand() * 6) palms.push({ x, z: seaZ + 6 + rand() * 12, s: 0.9 + rand() * 0.5, r: rand() * 6.28 });
  const palmTrunk = instanced(own(new THREE.CylinderGeometry(0.16, 0.26, 5, 6)), mat('#a9784a', 0.9), palms.length);
  const leafGeo = own(moved(new THREE.SphereGeometry(1, 8, 4), 1.6, 0, 0, 1.7, 0.08, 0.5));
  const leafI = instanced(leafGeo, mat('#3fbf5a', 0.8), palms.length * 6);
  palms.forEach((p, i) => {
    palmTrunk.setMatrixAt(i, new THREE.Matrix4().compose(new THREE.Vector3(p.x, 2.5 * p.s, p.z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0.1, 0, 0.12)), new THREE.Vector3(p.s, p.s, p.s)));
    for (let k = 0; k < 6; k++) {
      const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, p.r + (k / 6) * Math.PI * 2, -0.35));
      leafI.setMatrixAt(i * 6 + k, new THREE.Matrix4().compose(new THREE.Vector3(p.x + 0.4 * p.s, 5.1 * p.s, p.z), q, new THREE.Vector3(p.s, p.s, p.s)));
    }
  });
  root.add(palmTrunk, leafI);

  // ---------- green hills and a white bridge over the bay ----------
  const hillMat = mat('#8fd04a', 1);
  const hillDark = mat('#6fb83e', 1);
  for (let i = 0; i < 9; i++) {
    const hx = ext.minX - 60 + (i / 8) * (ext.maxX - ext.minX + 120);
    const hs = 28 + rand() * 30;
    const hill = new THREE.Mesh(own(new THREE.SphereGeometry(1, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2)), i % 2 ? hillMat : hillDark);
    hill.scale.set(hs * 1.6, hs * 0.55, hs);
    hill.position.set(hx, -0.5, seaZ - 70 - rand() * 40);
    root.add(hill);
  }
  const bridgeKit = new Kit();
  const bz = seaZ - 40;
  bridgeKit.box(GX * 0.7, 0.9, 5, mat('#f1f4f8', 0.6), midX, 6, bz, 0.1);
  bridgeKit.box(GX * 0.7, 0.35, 0.35, mat('#d8dee6', 0.6), midX, 7.3, bz - 2.3, 0.05);
  bridgeKit.box(GX * 0.7, 0.35, 0.35, mat('#d8dee6', 0.6), midX, 7.3, bz + 2.3, 0.05);
  for (let x = -GX * 0.35; x <= GX * 0.35; x += 60) {
    bridgeKit.box(2.4, 40, 2.4, mat('#f1f4f8', 0.6), midX + x, 17, bz, 0.1);
    for (const sx of [-1, 1]) for (let k = 1; k <= 5; k++) bridgeKit.cyl(0.07, 0.07, k * 10.5, mat('#e8edf3'), midX + x + sx * k * 5, 6.5 + 20 - k * 4.6, bz, 4, 0, 0, sx * -Math.atan2(k * 5, 30));
  }
  root.add(bridgeKit.build());

  // ---------- power poles and wires along the avenues ----------
  const polesKit = new Kit();
  const wireMat = mat('#2b2f36', 0.8);
  for (let a = 0; a < avenues; a++) {
    const z = aZ(a) + ROAD_HALF + 3.4;
    const xs: number[] = [];
    for (let x = ext.minX + 10; x < ext.maxX; x += 34) if (Math.abs(x) > PLAZA_HALF + 6) xs.push(x);
    xs.forEach((x, i) => {
      polesKit.cyl(0.14, 0.2, 9, mat('#7a5a3c', 0.9), x, 4.5, z, 6);
      polesKit.box(3.2, 0.16, 0.16, mat('#6b4d33', 0.9), x, 8.3, z, 0.02);
      polesKit.box(2.2, 0.12, 0.12, mat('#6b4d33', 0.9), x, 7.4, z, 0.02);
      const nx = xs[i + 1];
      if (nx === undefined) return;
      for (const [dy, dz] of [[8.3, -1.4], [8.3, 1.4], [7.4, -1], [7.4, 1]] as const) {
        const len = nx - x;
        const sag = polesKit;
        for (let k = 0; k < 6; k++) {
          const t0 = k / 6;
          const t1 = (k + 1) / 6;
          const y0 = dy - Math.sin(Math.PI * t0) * 0.9;
          const y1 = dy - Math.sin(Math.PI * t1) * 0.9;
          const segL = Math.hypot(len / 6, y1 - y0);
          sag.add(new THREE.BoxGeometry(segL, 0.04, 0.04), wireMat, x + len * (t0 + t1) / 2, (y0 + y1) / 2, z + dz, 0, 0, Math.atan2(y1 - y0, len / 6));
        }
      }
    });
  }
  root.add(polesKit.build());

  // ---------- skyline behind the city (instanced) ----------
  const skyW = curtainMaterial();
  const towers: { x: number; z: number; w: number; h: number; d: number }[] = [];
  for (let i = 0; i < (mobile ? 40 : 90); i++) {
    const side = rand();
    let x: number;
    let z: number;
    if (side < 0.34) {
      x = ext.minX - 34 - rand() * 90;
      z = ext.minZ + rand() * (ext.maxZ - ext.minZ + 80);
    } else if (side < 0.68) {
      x = ext.maxX + 34 + rand() * 90;
      z = ext.minZ + rand() * (ext.maxZ - ext.minZ + 80);
    } else {
      x = ext.minX - 60 + rand() * (ext.maxX - ext.minX + 120);
      z = ext.maxZ + 40 + rand() * 80;
    }
    towers.push({ x, z, w: 9 + rand() * 12, h: 22 + rand() * 58, d: 9 + rand() * 12 });
  }
  const towerGeo = own(new THREE.BoxGeometry(1, 1, 1));
  const uv = towerGeo.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 4, uv.getY(i) * 10);
  const skyline = instanced(towerGeo, skyW, towers.length);
  const towerCols = ['#ffffff', '#dff0ff', '#c9e6ff', '#e8f4ff', '#cfeaf5', '#f2f8ff'].map((c) => new THREE.Color(c));
  towers.forEach((t, i) => {
    skyline.setMatrixAt(i, new THREE.Matrix4().compose(new THREE.Vector3(t.x, t.h / 2, t.z), new THREE.Quaternion(), new THREE.Vector3(t.w, t.h, t.d)));
    skyline.setColorAt(i, towerCols[i % towerCols.length]);
  });
  skyline.castShadow = false;
  root.add(skyline);

  // ---------- sky: dome, stars, sun, moon, clouds, blimp with the date ----------
  const skyUniforms = { top: { value: new THREE.Color('#3a9bf0') }, horizon: { value: new THREE.Color('#c4e8ff') } };
  const dome = new THREE.Mesh(
    own(new THREE.SphereGeometry(900, 24, 16)),
    own(
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
        uniforms: skyUniforms,
        vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
        fragmentShader: 'uniform vec3 top; uniform vec3 horizon; varying vec3 vP; void main(){ float h = clamp(vP.y, 0.0, 1.0); gl_FragColor = vec4(mix(horizon, top, pow(h, 0.55)), 1.0); }',
      }),
    ),
  );
  dome.renderOrder = -10;
  root.add(dome);
  const starGeo = own(new THREE.BufferGeometry());
  const sp = new Float32Array(300 * 3);
  for (let i = 0; i < 300; i++) {
    const a = rand() * Math.PI * 2;
    const e = 0.15 + rand() * 1.3;
    sp[i * 3] = Math.cos(a) * Math.cos(e) * 800;
    sp[i * 3 + 1] = Math.sin(e) * 800;
    sp[i * 3 + 2] = Math.sin(a) * Math.cos(e) * 800;
  }
  starGeo.setAttribute('position', new THREE.BufferAttribute(sp, 3));
  const starMat = own(new THREE.PointsMaterial({ color: '#ffffff', size: 3, sizeAttenuation: false, transparent: true, opacity: 0, fog: false, depthWrite: false }));
  const stars = new THREE.Points(starGeo, starMat);
  root.add(stars);
  const sunDisc = new THREE.Mesh(own(new THREE.CircleGeometry(34, 24)), own(new THREE.MeshBasicMaterial({ color: '#fff3c4', fog: false, depthWrite: false })));
  const moonDisc = new THREE.Mesh(own(new THREE.CircleGeometry(24, 24)), own(new THREE.MeshBasicMaterial({ color: '#f1f1ff', fog: false, depthWrite: false })));
  root.add(sunDisc, moonDisc);
  const cloudMat = own(new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 1, transparent: true, opacity: 0.97, emissive: '#dfeeff', emissiveIntensity: 0.35 }));
  const cloudShade = own(new THREE.MeshStandardMaterial({ color: '#eaf3fc', roughness: 1, transparent: true, opacity: 0.97, emissive: '#bcd6ee', emissiveIntensity: 0.4 }));
  const clouds: THREE.Group[] = [];
  const puff = own(new THREE.SphereGeometry(1, 12, 9));
  for (let i = 0; i < (mobile ? 8 : 16); i++) {
    const c = new THREE.Group();
    const n = 7 + Math.floor(rand() * 5);
    for (let k = 0; k < n; k++) {
      const base = new THREE.Mesh(puff, cloudShade);
      const top = new THREE.Mesh(puff, cloudMat);
      const s = 5 + rand() * 6 - Math.abs(k - n / 2) * 0.35;
      const px = (k - n / 2) * 5.2 + rand() * 2;
      const py = rand() * 3 + (s > 7 ? 2 : 0);
      base.scale.set(s, s * 0.62, s * 0.9);
      base.position.set(px, py - 0.9, rand() * 3);
      top.scale.set(s * 0.95, s * 0.62, s * 0.85);
      top.position.set(px, py + 0.5, rand() * 3);
      c.add(base, top);
    }
    c.position.set(ext.minX - 100 + rand() * (ext.maxX - ext.minX + 200), 60 + rand() * 35, ext.minZ - 60 + rand() * (ext.maxZ - ext.minZ + 140));
    clouds.push(c);
    root.add(c);
  }
  // the blimp that carries the date of this city
  const blimp = new THREE.Group();
  const bodyM = new THREE.Mesh(own(new THREE.SphereGeometry(1, 20, 14)), mat('#fbf8f1', 0.4));
  bodyM.scale.set(8, 3, 3);
  blimp.add(bodyM);
  const stripe = new THREE.Mesh(own(new THREE.SphereGeometry(1, 20, 14)), mat('#ff5a1f', 0.4));
  stripe.scale.set(7.6, 3.05, 1.2);
  blimp.add(stripe);
  const gondola = new THREE.Mesh(own(new THREE.BoxGeometry(2.4, 0.9, 1.2)), mat('#33363f', 0.5));
  gondola.position.set(0.5, -3.3, 0);
  blimp.add(gondola);
  for (const [fy, fz, rz] of [[1.6, 0, 0], [0, 1.6, Math.PI / 2], [-1.6, 0, 0], [0, -1.6, Math.PI / 2]] as const) {
    const f = new THREE.Mesh(own(new THREE.BoxGeometry(2.2, 0.12, 1.6)), mat('#ff5a1f', 0.5));
    f.position.set(-7.2, fy, fz);
    f.rotation.x = rz;
    blimp.add(f);
  }
  const banner = document.createElement('canvas');
  banner.width = 1536;
  banner.height = 192;
  const bg = banner.getContext('2d')!;
  bg.fillStyle = '#ff5a1f';
  bg.beginPath();
  bg.roundRect(0, 0, banner.width, banner.height, 30);
  bg.fill();
  bg.fillStyle = '#ffffff';
  bg.font = '800 112px Inter, system-ui, sans-serif';
  bg.textAlign = 'center';
  bg.textBaseline = 'middle';
  bg.fillText(`${dayLabel(o.day).toUpperCase()}  ·  ${o.day === o.today ? 'TODAY' : 'CITY OF THE DAY'}`, banner.width / 2, banner.height / 2 + 6);
  const bannerTex = own(new THREE.CanvasTexture(banner));
  bannerTex.colorSpace = THREE.SRGBColorSpace;
  const bannerMesh = new THREE.Mesh(own(new THREE.PlaneGeometry(30, 3.75)), own(new THREE.MeshBasicMaterial({ map: bannerTex, side: THREE.DoubleSide, toneMapped: false })));
  bannerMesh.position.set(-24, -0.5, 0);
  blimp.add(bannerMesh);
  const rope = new THREE.Mesh(own(new THREE.BoxGeometry(9, 0.08, 0.08)), mat('#33363f'));
  rope.position.set(-8.8, -0.5, 0);
  blimp.add(rope);
  const dayTag = makeLabel(dayLabel(o.day), '#fff', 'rgba(27,26,33,0.9)', 50);
  dayTag.position.set(0, 6, 0);
  dayTag.scale.multiplyScalar(5);
  blimp.add(dayTag);
  blimp.scale.setScalar(1.3);
  root.add(blimp);

  // ---------- stores: streamed ----------
  const stores: (BuiltStore | null)[] = o.stores.map(() => null);
  const slotPos = slots.map((s) => new THREE.Vector2(s.x, s.z));
  const wantBuilt: number[] = [];
  let acc = 1;
  const spinners = new Set<THREE.Object3D>();

  const build = (i: number) => {
    const b = buildStore(o.stores[i], slots[i]);
    stores[i] = b;
    b.setNight(skyNight);
    root.add(b.group);
    b.spin.forEach((s) => spinners.add(s));
  };
  const release = (i: number) => {
    const b = stores[i];
    if (!b) return;
    b.spin.forEach((s) => spinners.delete(s));
    root.remove(b.group);
    b.dispose();
    stores[i] = null;
  };
  const plan = (px: number, pz: number) => {
    wantBuilt.length = 0;
    const need: { i: number; d: number }[] = [];
    for (let i = 0; i < stores.length; i++) {
      const d = Math.hypot(slotPos[i].x - px, slotPos[i].y - pz);
      const b = stores[i];
      if (b) {
        b.group.visible = d < SHOW_R;
        if (d > DROP_R) release(i);
      } else if (d < BUILD_R) need.push({ i, d });
    }
    need.sort((a, b) => a.d - b.d);
    for (const n of need) wantBuilt.push(n.i);
  };

  let skyNight = 0;
  return {
    group: root,
    slots,
    stores,
    obstacles,
    portals,
    booths,
    extent: ext,
    nearReady(p) {
      for (let i = 0; i < stores.length; i++) if (!stores[i] && Math.hypot(slotPos[i].x - p.x, slotPos[i].y - p.z) < 70) return false;
      return true;
    },
    update(t, dt, player, camera) {
      acc += dt;
      if (acc > 0.3) {
        acc = 0;
        plan(player.x, player.z);
      }
      // a couple of stores per frame at most, nearest first
      for (let n = 0; n < 2 && wantBuilt.length; n++) build(wantBuilt.shift()!);
      for (const s of spinners) s.rotation.y += dt * 0.6;
      for (const b of stores) b?.tick(t);
      statue.update(t);
      statue.group.rotation.y = Math.sin(t * 0.25) * 0.6;
      statue.group.position.y = 7.2 + Math.sin(t * 1.2) * 0.2;
      for (const f of flock) {
        const a = t * f.s + f.p;
        f.m.group.position.set(Math.cos(a) * f.r, f.h + Math.sin(t * 1.7 + f.p) * 0.8, Math.sin(a) * f.r);
        f.m.group.rotation.y = -a;
        f.m.update(t + f.p, 7);
      }
      for (const r of portalSpinners) r.rotation.z += dt * 1.2;
      clouds.forEach((c, i) => {
        c.position.x += dt * (0.5 + i * 0.05);
        if (c.position.x > ext.maxX + 120) c.position.x = ext.minX - 120;
      });
      // the blimp circles the plaza, banner trailing
      const ba = t * 0.035;
      blimp.position.set(Math.cos(ba) * 62, 40, Math.sin(ba) * 62);
      blimp.rotation.y = -ba - Math.PI / 2 + Math.PI;
      // the sky follows the camera
      dome.position.copy(camera.position);
      stars.position.copy(camera.position);
      void skyNight;
    },
    setSky(sky, scene, sun, hemi) {
      skyUniforms.top.value.set(sky.top);
      skyUniforms.horizon.value.set(sky.horizon);
      scene.background = new THREE.Color(sky.horizon);
      if (scene.fog) (scene.fog as THREE.Fog).color.set(sky.horizon);
      hemi.color.set(sky.top).lerp(new THREE.Color('#ffffff'), 0.5);
      hemi.groundColor.set('#7d8f5a');
      hemi.intensity = 0.42 + 0.7 * sky.daylight;
      sun.color.set(sky.sunColor);
      sun.intensity = 0.3 + 1.9 * sky.daylight;
      starMat.opacity = Math.max(0, sky.night * 1.4 - 0.3);
      setWindowGlow(sky.night * 1.1);
      headMat.emissiveIntensity = 0.3 + sky.night * 2.2;
      statueLight.intensity = sky.night * 120;
      skyNight = sky.night;
      for (const b of stores) b?.setNight(sky.night);
      const camLike = new THREE.Vector3();
      sunDisc.position.set(sky.sun[0] * 700, sky.sun[1] * 700, sky.sun[2] * 700);
      moonDisc.position.set(sky.moon[0] * 700, sky.moon[1] * 700, sky.moon[2] * 700);
      sunDisc.visible = sky.sun[1] > -0.05;
      moonDisc.visible = sky.moon[1] > -0.05;
      void camLike;
    },
    setLocked(id, locked) {
      const i = o.stores.findIndex((s) => s.id === id);
      if (i < 0) return;
      o.stores[i].locked = locked;
      stores[i]?.setLocked(locked);
    },
    dispose() {
      for (let i = 0; i < stores.length; i++) release(i);
      statue.dispose();
      flock.forEach((f) => f.m.dispose());
      root.traverse((x) => {
        const m = x as THREE.Mesh;
        if (m.geometry) m.geometry.dispose();
      });
      toDispose.forEach((d) => d.dispose());
      disposeGroup(root);
      disposeMaterials();
    },
  };
}
