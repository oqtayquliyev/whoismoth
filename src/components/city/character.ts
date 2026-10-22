// A Sims-style person built from soft shapes: rounded torso, round head with a face, hair styles, simple accessories.
// Not blocky and not photoreal: smooth, a little stylised, readable from far away. Walks, sits, waves.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { AvatarLook } from '@/lib/city/types.ts';
import { SKIN, HAIR, TOP, BOTTOM, SHOES } from '@/lib/city/look.ts';

export interface Character {
  group: THREE.Group;
  /** Call every frame. speed is metres per second on the ground (0 = standing still). */
  update(dt: number, speed: number): void;
  setSeated(seated: boolean): void;
  wave(seconds?: number): void;
  setLabel(text: string, color?: string): void;
  dispose(): void;
}

const mat = (color: string, rough = 0.65) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: 0.02 });

// Geometry shared by every character: created once.
let shared: {
  torso: THREE.BufferGeometry;
  limb: THREE.BufferGeometry;
  head: THREE.BufferGeometry;
  hand: THREE.BufferGeometry;
  shoe: THREE.BufferGeometry;
  eye: THREE.BufferGeometry;
  hairCap: THREE.BufferGeometry;
  hairBack: THREE.BufferGeometry;
  bun: THREE.BufferGeometry;
  curl: THREE.BufferGeometry;
  cap: THREE.BufferGeometry;
  brim: THREE.BufferGeometry;
  ring: THREE.BufferGeometry;
  ear: THREE.BufferGeometry;
  scarf: THREE.BufferGeometry;
  mouth: THREE.BufferGeometry;
} | null = null;

function geo() {
  if (shared) return shared;
  const mouth = new THREE.TorusGeometry(0.055, 0.011, 6, 14, Math.PI);
  mouth.rotateZ(Math.PI);
  shared = {
    torso: new RoundedBoxGeometry(0.5, 0.62, 0.3, 4, 0.12),
    limb: new THREE.CapsuleGeometry(0.075, 0.42, 4, 10),
    head: new THREE.SphereGeometry(0.21, 24, 18),
    hand: new THREE.SphereGeometry(0.07, 12, 10),
    shoe: new RoundedBoxGeometry(0.16, 0.1, 0.27, 3, 0.04),
    eye: new THREE.SphereGeometry(0.026, 8, 8),
    hairCap: new THREE.SphereGeometry(0.225, 22, 14, 0, Math.PI * 2, 0, Math.PI * 0.62),
    hairBack: new RoundedBoxGeometry(0.4, 0.46, 0.14, 3, 0.06),
    bun: new THREE.SphereGeometry(0.09, 12, 10),
    curl: new THREE.SphereGeometry(0.085, 10, 8),
    cap: new THREE.SphereGeometry(0.232, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.5),
    brim: new RoundedBoxGeometry(0.26, 0.02, 0.2, 2, 0.01),
    ring: new THREE.TorusGeometry(0.05, 0.008, 6, 16),
    ear: new THREE.SphereGeometry(0.04, 8, 8),
    scarf: new THREE.TorusGeometry(0.15, 0.05, 8, 18),
    mouth,
  };
  return shared;
}

export function makeLabel(text: string, color = '#1b1a21', bg = 'rgba(255,255,255,0.92)', size = 56): THREE.Sprite {
  const c = document.createElement('canvas');
  const ctx = c.getContext('2d')!;
  const font = `700 ${size}px Inter, system-ui, sans-serif`;
  ctx.font = font;
  const w = Math.min(900, Math.ceil(ctx.measureText(text).width) + size);
  c.width = w;
  c.height = Math.round(size * 1.55);
  const g = c.getContext('2d')!;
  g.font = font;
  g.fillStyle = bg;
  const r = c.height / 2;
  g.beginPath();
  g.roundRect(0, 0, c.width, c.height, r);
  g.fill();
  g.fillStyle = color;
  g.textBaseline = 'middle';
  g.textAlign = 'center';
  g.fillText(text, c.width / 2, c.height / 2 + 2, c.width - size * 0.5);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: true }));
  sp.renderOrder = 10;
  const h = 0.26;
  sp.scale.set((c.width / c.height) * h, h, 1);
  return sp;
}

export function createCharacter(look: AvatarLook, label?: string): Character {
  const g = geo();
  const skin = mat(SKIN[look.skin], 0.55);
  const hair = mat(HAIR[look.hair], 0.8);
  const top = mat(TOP[look.top]);
  const bottom = mat(BOTTOM[look.bottom]);
  const shoes = mat(SHOES[look.shoes], 0.5);
  const dark = mat('#2a2220', 0.4);
  const mats = [skin, hair, top, bottom, shoes, dark];
  const extraGeo: THREE.BufferGeometry[] = [];

  const root = new THREE.Group();
  const body = new THREE.Group(); // everything that bobs / lowers when sitting
  root.add(body);

  const torso = new THREE.Mesh(g.torso, top);
  torso.position.y = 1.08;
  torso.castShadow = true;
  body.add(torso);
  // a belt-line band so the outfit reads as top + trousers
  const hips = new THREE.Mesh(new RoundedBoxGeometry(0.46, 0.22, 0.28, 3, 0.09), bottom);
  extraGeo.push(hips.geometry);
  hips.position.y = 0.82;
  hips.castShadow = true;
  body.add(hips);

  const head = new THREE.Group();
  head.position.y = 1.62;
  body.add(head);
  const skull = new THREE.Mesh(g.head, skin);
  skull.scale.set(1, 1.06, 1);
  skull.castShadow = true;
  head.add(skull);
  for (const sx of [-1, 1]) {
    const eye = new THREE.Mesh(g.eye, dark);
    eye.position.set(sx * 0.075, 0.02, 0.19);
    head.add(eye);
    const ear = new THREE.Mesh(g.ear, skin);
    ear.position.set(sx * 0.205, -0.01, 0);
    head.add(ear);
  }
  const mouth = new THREE.Mesh(g.mouth, dark);
  mouth.position.set(0, -0.065, 0.195);
  head.add(mouth);

  // hair
  const addHair = (m: THREE.Object3D) => {
    head.add(m);
  };
  if (look.hairStyle !== 'bald' && look.hairStyle !== 'cap') {
    const capMesh = new THREE.Mesh(g.hairCap, hair);
    capMesh.position.y = 0.02;
    capMesh.rotation.x = -0.12;
    capMesh.castShadow = true;
    addHair(capMesh);
  }
  if (look.hairStyle === 'long') {
    const back = new THREE.Mesh(g.hairBack, hair);
    back.position.set(0, -0.12, -0.12);
    back.castShadow = true;
    addHair(back);
  }
  if (look.hairStyle === 'bun') {
    const bun = new THREE.Mesh(g.bun, hair);
    bun.position.set(0, 0.24, -0.08);
    addHair(bun);
  }
  if (look.hairStyle === 'curly') {
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2;
      const curl = new THREE.Mesh(g.curl, hair);
      curl.position.set(Math.cos(a) * 0.19, 0.14 + (i % 2) * 0.05, Math.sin(a) * 0.19 - 0.02);
      addHair(curl);
    }
    const top2 = new THREE.Mesh(g.curl, hair);
    top2.position.set(0, 0.24, 0);
    top2.scale.setScalar(1.4);
    addHair(top2);
  }
  if (look.hairStyle === 'cap') {
    const capMat = mat(TOP[(look.top + 3) % TOP.length], 0.7);
    mats.push(capMat);
    const dome = new THREE.Mesh(g.cap, capMat);
    dome.position.y = 0.03;
    dome.castShadow = true;
    addHair(dome);
    const brim = new THREE.Mesh(g.brim, capMat);
    brim.position.set(0, 0.06, 0.2);
    brim.rotation.x = 0.1;
    addHair(brim);
  }

  // accessories
  if (look.accessory === 'glasses') {
    const frame = mat('#22252c', 0.3);
    mats.push(frame);
    for (const sx of [-1, 1]) {
      const r = new THREE.Mesh(g.ring, frame);
      r.position.set(sx * 0.075, 0.02, 0.2);
      head.add(r);
    }
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.01, 0.01), frame);
    extraGeo.push(bridge.geometry);
    bridge.position.set(0, 0.025, 0.205);
    head.add(bridge);
  } else if (look.accessory === 'headphones') {
    const hp = mat('#1f2430', 0.4);
    mats.push(hp);
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.016, 8, 24, Math.PI), hp);
    extraGeo.push(band.geometry);
    band.position.y = 0.02;
    head.add(band);
    for (const sx of [-1, 1]) {
      const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.05, 14), hp);
      extraGeo.push(cup.geometry);
      cup.rotation.z = Math.PI / 2;
      cup.position.set(sx * 0.22, -0.01, 0);
      head.add(cup);
    }
  } else if (look.accessory === 'scarf') {
    const sc = mat(TOP[(look.top + 5) % TOP.length], 0.9);
    mats.push(sc);
    const ring = new THREE.Mesh(g.scarf, sc);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 1.43;
    body.add(ring);
  }

  // limbs: pivot groups so they swing from the shoulder / hip
  const limb = (m: THREE.Material, x: number, y: number) => {
    const piv = new THREE.Group();
    piv.position.set(x, y, 0);
    const mesh = new THREE.Mesh(g.limb, m);
    mesh.position.y = -0.27;
    mesh.castShadow = true;
    piv.add(mesh);
    return piv;
  };
  const armL = limb(top, -0.33, 1.34);
  const armR = limb(top, 0.33, 1.34);
  for (const a of [armL, armR]) {
    const hand = new THREE.Mesh(g.hand, skin);
    hand.position.y = -0.55;
    a.add(hand);
    body.add(a);
  }
  const legL = limb(bottom, -0.125, 0.78);
  const legR = limb(bottom, 0.125, 0.78);
  for (const l of [legL, legR]) {
    const shoe = new THREE.Mesh(g.shoe, shoes);
    shoe.position.set(0, -0.56, 0.05);
    shoe.castShadow = true;
    l.add(shoe);
    body.add(l);
  }

  let tag: THREE.Sprite | null = null;
  const setLabel = (text: string, color?: string) => {
    if (tag) {
      root.remove(tag);
      (tag.material as THREE.SpriteMaterial).map?.dispose();
      tag.material.dispose();
    }
    tag = makeLabel(text, color);
    tag.position.y = 2.15;
    root.add(tag);
  };
  if (label) setLabel(label);

  let t = Math.random() * 10;
  let seated = false;
  let waving = 0;
  let sit = 0; // 0 standing .. 1 seated, eased

  const update = (dt: number, speed: number) => {
    t += dt;
    sit += ((seated ? 1 : 0) - sit) * Math.min(1, dt * 10);
    const walk = Math.min(1, speed / 3) * (1 - sit);
    const swing = Math.sin(t * Math.min(12, 4 + speed * 1.4)) * 0.75 * walk;
    legL.rotation.x = swing * 0.9 * (1 - sit) - 1.45 * sit;
    legR.rotation.x = -swing * 0.9 * (1 - sit) - 1.45 * sit;
    armL.rotation.x = -swing * 0.8 + 0.25 * sit;
    armR.rotation.x = swing * 0.8 + 0.25 * sit;
    armL.rotation.z = 0.05;
    armR.rotation.z = -0.05;
    if (waving > 0) {
      waving -= dt;
      armR.rotation.x = Math.PI - 0.5;
      armR.rotation.z = -0.35 + Math.sin(t * 14) * 0.35;
    }
    body.position.y = Math.abs(Math.sin(t * Math.min(12, 4 + speed * 1.4))) * 0.05 * walk - 0.42 * sit;
    // idle breathing
    torso.scale.y = 1 + Math.sin(t * 1.8) * 0.012;
    head.rotation.y = Math.sin(t * 0.7) * 0.12 * (walk > 0.1 ? 0.3 : 1);
  };

  return {
    group: root,
    update,
    setSeated: (v) => {
      seated = v;
    },
    wave: (s = 1.6) => {
      waving = s;
    },
    setLabel,
    dispose: () => {
      for (const m of mats) m.dispose();
      for (const e of extraGeo) e.dispose();
      if (tag) {
        (tag.material as THREE.SpriteMaterial).map?.dispose();
        tag.material.dispose();
      }
    },
  };
}
