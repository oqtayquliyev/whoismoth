// Inside a store: a warm room, a round table with five chairs, the creator standing by, and a poster with the question.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { CityStore } from '@/lib/city/types.ts';
import { ROLES, money } from '@/lib/roles.ts';
import { lookFor } from '@/lib/city/look.ts';
import { outfitForRole } from '@/lib/city/outfits.ts';
import { createMoth, type Moth } from './moth.ts';
import { createCharacter, makeLabel, type Character } from './character.ts';

export const ROOM_W = 15;
export const ROOM_D = 12;
export const INTERIOR_OFFSET = new THREE.Vector3(3000, 0, 0);

const std = (color: string, rough = 0.8) => new THREE.MeshStandardMaterial({ color, roughness: rough });

export interface SeatSpot {
  index: number;
  pos: THREE.Vector3; // chair position, world space
  stand: THREE.Vector3; // where the player stands to use it
  seat: CityStoreSeat;
  badge?: THREE.Sprite;
  ring?: THREE.Mesh;
}
type CityStoreSeat = CityStore['seats'][number];

export interface Interior {
  group: THREE.Group;
  spots: SeatSpot[];
  creator: { pos: THREE.Vector3; character: Character };
  exit: THREE.Vector3;
  spawn: THREE.Vector3;
  people: Character[];
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
  /** Circles the player cannot walk through: the table. */
  blockers: { x: number; z: number; r: number }[];
  update(t: number, dt: number): void;
  dispose(): void;
}

function poster(question: string, pool: string): THREE.Mesh {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 640;
  const g = c.getContext('2d')!;
  g.fillStyle = '#fffaf1';
  g.fillRect(0, 0, 1024, 640);
  g.fillStyle = '#e8553d';
  g.fillRect(0, 0, 1024, 18);
  g.fillStyle = '#6a6672';
  g.font = '700 38px Inter, system-ui, sans-serif';
  g.fillText('THE CLIENT IS ASKING', 56, 100);
  g.fillStyle = '#1b1a21';
  g.font = '800 54px Inter, system-ui, sans-serif';
  const words = question.split(/\s+/);
  let line = '';
  let y = 190;
  let lines = 0;
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (g.measureText(test).width > 910) {
      g.fillText(line, 56, y);
      y += 68;
      line = w;
      if (++lines >= 5) break;
    } else line = test;
  }
  if (lines < 5) g.fillText(line, 56, y);
  g.fillStyle = '#58b26a';
  g.font = '800 46px Inter, system-ui, sans-serif';
  g.fillText(pool, 56, 590);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(6, 3.75), new THREE.MeshBasicMaterial({ map: tex }));
  return m;
}

export function buildInterior(store: CityStore): Interior {
  const root = new THREE.Group();
  root.position.copy(INTERIOR_OFFSET);
  const people: Character[] = [];

  // floor, walls
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(ROOM_W, ROOM_D), std('#b98a5a', 0.75));
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  root.add(floor);
  // plank lines
  const lineMat = new THREE.MeshBasicMaterial({ color: '#a47849' });
  for (let i = -ROOM_D / 2 + 1; i < ROOM_D / 2; i += 1) {
    const l = new THREE.Mesh(new THREE.PlaneGeometry(ROOM_W, 0.025), lineMat);
    l.rotation.x = -Math.PI / 2;
    l.position.set(0, 0.005, i);
    root.add(l);
  }
  const rug = new THREE.Mesh(new THREE.CircleGeometry(3.6, 40), std('#e8d9bf', 1));
  rug.rotation.x = -Math.PI / 2;
  rug.position.set(0, 0.012, -0.5);
  rug.receiveShadow = true;
  root.add(rug);

  const wallMat = std('#f2e7d3', 0.95);
  const H = 4.6;
  const back = new THREE.Mesh(new THREE.PlaneGeometry(ROOM_W, H), wallMat);
  back.position.set(0, H / 2, -ROOM_D / 2);
  back.receiveShadow = true;
  const left = new THREE.Mesh(new THREE.PlaneGeometry(ROOM_D, H), wallMat);
  left.position.set(-ROOM_W / 2, H / 2, 0);
  left.rotation.y = Math.PI / 2;
  const right = new THREE.Mesh(new THREE.PlaneGeometry(ROOM_D, H), wallMat);
  right.position.set(ROOM_W / 2, H / 2, 0);
  right.rotation.y = -Math.PI / 2;
  const front = new THREE.Mesh(new THREE.PlaneGeometry(ROOM_W, H), wallMat);
  front.position.set(0, H / 2, ROOM_D / 2);
  front.rotation.y = Math.PI;
  root.add(back, left, right, front);
  const skirt = new THREE.Mesh(new THREE.BoxGeometry(ROOM_W, 0.3, 0.1), std('#fff'));
  skirt.position.set(0, 0.15, -ROOM_D / 2 + 0.05);
  root.add(skirt);

  const post = poster(store.question || store.tagline || store.name, `${money(store.poolCents)} on the table`);
  post.position.set(0, 2.6, -ROOM_D / 2 + 0.03);
  root.add(post);
  const nameLbl = makeLabel(store.name, '#1b1a21', 'rgba(255,250,241,0.95)', 56);
  nameLbl.position.set(0, 4.3, -ROOM_D / 2 + 0.4);
  nameLbl.scale.multiplyScalar(3);
  root.add(nameLbl);

  // door (exit) on the front wall
  const doorFrame = new THREE.Mesh(new RoundedBoxGeometry(2, 3.2, 0.15, 2, 0.05), std('#7a4a2a', 0.6));
  doorFrame.position.set(0, 1.6, ROOM_D / 2 - 0.05);
  root.add(doorFrame);
  const exitLbl = makeLabel('Exit to street', '#fff', 'rgba(60,60,70,0.85)', 44);
  exitLbl.position.set(0, 3.6, ROOM_D / 2 - 0.3);
  exitLbl.scale.multiplyScalar(1.6);
  root.add(exitLbl);

  // windows on the side walls
  const glass = new THREE.MeshStandardMaterial({ color: '#bfe3f7', emissive: '#bfe3f7', emissiveIntensity: 0.5 });
  for (const sx of [-1, 1]) {
    for (const z of [-2.5, 2.5]) {
      const w = new THREE.Mesh(new THREE.PlaneGeometry(2, 1.6), glass);
      w.position.set(sx * (ROOM_W / 2 - 0.02), 2.4, z);
      w.rotation.y = -sx * Math.PI / 2;
      root.add(w);
    }
  }

  // plants and a shelf for atmosphere
  const plant = (x: number, z: number) => {
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.24, 0.5, 12), std('#c4703f'));
    pot.position.set(x, 0.25, z);
    const leaves = new THREE.Mesh(new THREE.IcosahedronGeometry(0.55, 1), std('#4f9a58', 0.9));
    leaves.position.set(x, 1.0, z);
    leaves.castShadow = true;
    root.add(pot, leaves);
  };
  plant(-6.5, -5.2);
  plant(6.5, -5.2);
  plant(-6.5, 5.2);
  plant(6.5, 5.2);
  const shelf = new THREE.Mesh(new RoundedBoxGeometry(3.2, 2.4, 0.5, 2, 0.06), std('#8a5a38'));
  shelf.position.set(5, 1.2, -ROOM_D / 2 + 0.3);
  shelf.castShadow = true;
  root.add(shelf);
  for (let i = 0; i < 6; i++) {
    const book = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.5, 0.3), std(['#e8553d', '#4a7bd6', '#58b26a', '#f2a33a'][i % 4]));
    book.position.set(3.9 + i * 0.22, 1.6, -ROOM_D / 2 + 0.55);
    root.add(book);
  }

  // the table
  const TZ = -0.5;
  const topMesh = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 1.7, 0.14, 36), std('#8a5a38', 0.55));
  topMesh.position.set(0, 1.0, TZ);
  topMesh.castShadow = true;
  topMesh.receiveShadow = true;
  const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.4, 1.0, 14), std('#6e4528'));
  leg.position.set(0, 0.5, TZ);
  leg.castShadow = true;
  root.add(topMesh, leg);
  // the pot of money in the middle of the table
  const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.34, 0.3, 20), std('#e8c25a', 0.35));
  pot.position.set(0, 1.22, TZ);
  pot.castShadow = true;
  root.add(pot);
  const potLbl = makeLabel(money(store.poolCents), '#1b1a21', 'rgba(255,250,241,0.95)', 60);
  potLbl.position.set(0, 1.95, TZ);
  potLbl.scale.multiplyScalar(1.3);
  root.add(potLbl);

  const spots: SeatSpot[] = [];
  const chairMat = std('#d9b48a', 0.7);
  store.seats.slice(0, 5).forEach((seat, i) => {
    // seats are spread over the far half of the table first so the player can approach from the door side
    const a = Math.PI * (1.15 + (i * 0.7) / 1) * 1; // placeholder, replaced below
    void a;
    const ang = Math.PI * 0.5 + (i / 5) * Math.PI * 2 + Math.PI / 5; // 5 even places
    const R = 2.5;
    const x = Math.cos(ang) * R;
    const z = TZ + Math.sin(ang) * R;
    const dir = Math.atan2(-x, -(z - TZ));
    const chair = new THREE.Group();
    const seatM = new THREE.Mesh(new RoundedBoxGeometry(0.7, 0.12, 0.7, 2, 0.05), chairMat);
    seatM.position.y = 0.55;
    const backM = new THREE.Mesh(new RoundedBoxGeometry(0.7, 0.8, 0.1, 2, 0.05), chairMat);
    backM.position.set(0, 0.95, -0.32);
    seatM.castShadow = backM.castShadow = true;
    for (const [lx, lz] of [[-0.28, -0.28], [0.28, -0.28], [-0.28, 0.28], [0.28, 0.28]]) {
      const l = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.55, 6), std('#7a5230'));
      l.position.set(lx, 0.27, lz);
      chair.add(l);
    }
    chair.add(seatM, backM);
    chair.position.set(x, 0, z);
    chair.rotation.y = dir;
    root.add(chair);

    const role = ROLES[seat.role];
    const color = role?.color ?? '#888';
    const world = new THREE.Vector3(x, 0, z).add(INTERIOR_OFFSET);
    const stand = new THREE.Vector3(x * 1.45, 0, TZ + (z - TZ) * 1.45).add(INTERIOR_OFFSET);
    const spot: SeatSpot = { index: i, pos: world, stand, seat };
    if (seat.status === 'open') {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.05, 8, 28), new THREE.MeshBasicMaterial({ color }));
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(x, 0.06, z);
      root.add(ring);
      spot.ring = ring;
      const badge = makeLabel(`${role?.name ?? seat.role} · ${money(seat.cents)}`, '#fff', color, 50);
      badge.position.set(x, 1.7, z);
      badge.scale.multiplyScalar(1.5);
      root.add(badge);
      spot.badge = badge;
    } else {
      const who = seat.name ?? `Anonymous ${role?.name ?? ''}`;
      const ch = createCharacter({ ...lookFor(seat.handle ?? `${store.slug}:${i}`), outfit: outfitForRole(seat.role) }, `${who} · ${role?.name ?? ''}`);
      ch.setSeated(true);
      ch.group.position.set(x, 0.62, z);
      ch.group.rotation.y = dir;
      root.add(ch.group);
      people.push(ch);
      const st = seat.status === 'approved' ? ' ✓' : '';
      if (st) ch.setLabel(`${who} · ${role?.name ?? ''}${st}`, '#1d6b32');
    }
    spots.push(spot);
  });

  // the creator, standing near the table
  const creator = createCharacter({ ...lookFor(store.ownerHandle || store.slug), outfit: 'business' }, `${store.ownerName} · client`);
  const cpos = new THREE.Vector3(-4.2, 0, 2.2);
  creator.group.position.copy(cpos);
  creator.group.rotation.y = Math.atan2(2, -3.5);
  root.add(creator.group);
  people.push(creator);
  const bubble = makeLabel(store.state === 'open' ? 'Pick a seat!' : store.state === 'soon' ? 'Opening soon' : 'We are closed', '#1b1a21', 'rgba(255,255,255,0.95)', 44);
  bubble.position.set(cpos.x, 2.6, cpos.z);
  bubble.scale.multiplyScalar(1.4);
  root.add(bubble);

  // a little moth flutters over the pot of money
  const moth: Moth = createMoth();
  moth.group.scale.setScalar(0.55);
  root.add(moth.group);

  const half = { x: ROOM_W / 2 - 0.6, z: ROOM_D / 2 - 0.6 };
  let nextWave = 2;
  return {
    group: root,
    spots,
    creator: { pos: cpos.clone().add(INTERIOR_OFFSET), character: creator },
    exit: new THREE.Vector3(0, 0, ROOM_D / 2 - 1.1).add(INTERIOR_OFFSET),
    spawn: new THREE.Vector3(0, 0, ROOM_D / 2 - 3.2).add(INTERIOR_OFFSET),
    people,
    bounds: { minX: INTERIOR_OFFSET.x - half.x, maxX: INTERIOR_OFFSET.x + half.x, minZ: -half.z, maxZ: half.z },
    blockers: [
      { x: INTERIOR_OFFSET.x, z: TZ, r: 1.95 },
      { x: INTERIOR_OFFSET.x - 6.5, z: -5.2, r: 0.5 },
      { x: INTERIOR_OFFSET.x + 6.5, z: -5.2, r: 0.5 },
      { x: INTERIOR_OFFSET.x + 5, z: -ROOM_D / 2 + 0.6, r: 1.8 },
    ],
    update(t, dt) {
      for (const p of people) p.update(dt, 0);
      {
        const a = t * 0.9;
        moth.group.position.set(Math.cos(a) * 1.0, 2.35 + Math.sin(t * 2.3) * 0.15, TZ + Math.sin(a * 1.3) * 1.0);
        moth.group.rotation.y = -a * 1.0 + Math.PI;
        moth.update(t, 8);
      }
      nextWave -= dt;
      if (nextWave < 0) {
        creator.wave();
        nextWave = 6;
      }
      for (const s of spots) {
        if (s.ring) {
          const k = 1 + Math.sin(t * 3 + s.index) * 0.08;
          s.ring.scale.set(k, k, k);
        }
        if (s.badge) s.badge.position.y = 1.7 + Math.sin(t * 2 + s.index) * 0.06;
      }
    },
    dispose() {
      root.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m.geometry && !(m.geometry as { __shared?: boolean }).__shared) m.geometry.dispose();
        const mt = m.material as THREE.Material | THREE.Material[] | undefined;
        if (Array.isArray(mt)) mt.forEach((x) => x.dispose());
        else if (mt) {
          (mt as THREE.MeshBasicMaterial).map?.dispose();
          mt.dispose();
        }
      });
      moth.dispose();
      for (const p of people) p.dispose();
    },
  };
}
