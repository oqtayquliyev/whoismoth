// A Sims-style person built from soft shapes: rounded torso, round head with a face, hair styles, simple accessories.
// Not blocky and not photoreal: smooth, a little stylised, readable from far away. Walks, sits, waves.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { AvatarLook } from '@/lib/city/types.ts';
import { SKIN, HAIR, TOP, BOTTOM, SHOES } from '@/lib/city/look.ts';
import type { OutfitKey } from '@/lib/city/outfits.ts';

export interface Character {
  group: THREE.Group;
  /** Call every frame. speed is metres per second on the ground (0 = standing still). */
  update(dt: number, speed: number): void;
  setSeated(seated: boolean): void;
  wave(seconds?: number): void;
  setLabel(text: string, color?: string): void;
  /** A short speech bubble above the head. */
  say(text: string, seconds?: number): void;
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

interface Style {
  top: string;
  bottom: string;
  shoes?: string;
}
const STYLES: Partial<Record<OutfitKey, Style>> = {
  designer: { top: '#7b5fd1', bottom: '#33363f', shoes: '#f4f1ea' },
  developer: { top: '#2f4858', bottom: '#3f4a62', shoes: '#f4f1ea' },
  business: { top: '#22304a', bottom: '#22304a', shoes: '#1b1b1f' },
  marketer: { top: '#ff7a1a', bottom: '#33363f', shoes: '#ffffff' },
  analyst: { top: '#e9eef7', bottom: '#4a5a73', shoes: '#33363f' },
  writer: { top: '#8a5a3a', bottom: '#2d3a55', shoes: '#33363f' },
  tester: { top: '#f2d252', bottom: '#3f4a62', shoes: '#33363f' },
  hacker: { top: '#1c1c24', bottom: '#14141a', shoes: '#14141a' },
  investor: { top: '#1d1d2b', bottom: '#1d1d2b', shoes: '#1b1b1f' },
  strategist: { top: '#4b5d7a', bottom: '#2d3a55', shoes: '#33363f' },
  support: { top: '#ff5a1f', bottom: '#33363f', shoes: '#ffffff' },
  security: { top: '#1f2a44', bottom: '#1f2a44', shoes: '#14141a' },
  mascot: { top: '#ff5a1f', bottom: '#4a3328', shoes: '#4a3328' },
  courier: { top: '#3fa6a0', bottom: '#33363f', shoes: '#e8553d' },
};

export function createCharacter(look: AvatarLook, label?: string): Character {
  const g = geo();
  const style = STYLES[look.outfit];
  const skin = mat(SKIN[look.skin], 0.55);
  const hair = mat(HAIR[look.hair], 0.8);
  const top = mat(style?.top ?? TOP[look.top]);
  const bottom = mat(style?.bottom ?? BOTTOM[look.bottom]);
  const shoes = mat(style?.shoes ?? SHOES[look.shoes], 0.5);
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

  // ---- work outfits: props and clothing details that make each profession readable ----
  const colour = (c: string, r = 0.6, em?: string) => {
    const x = new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: 0.02, emissive: em ?? '#000000', emissiveIntensity: em ? 0.6 : 0 });
    mats.push(x);
    return x;
  };
  const piece = (parent: THREE.Object3D, geometry: THREE.BufferGeometry, material: THREE.Material, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) => {
    extraGeo.push(geometry);
    const me = new THREE.Mesh(geometry, material);
    me.position.set(x, y, z);
    me.rotation.set(rx, ry, rz);
    parent.add(me);
    return me;
  };
  const rb = (w: number, h: number, d: number, r = 0.02) => new RoundedBoxGeometry(w, h, d, 2, r);
  const cyl = (rt: number, rb2: number, h: number, seg = 12) => new THREE.CylinderGeometry(rt, rb2, h, seg);
  const sph = (r: number, ws = 12, hs = 10) => new THREE.SphereGeometry(r, ws, hs);
  const handR = (k: THREE.Object3D) => armR.add(k);
  const handL = (k: THREE.Object3D) => armL.add(k);
  const hold = (parent: THREE.Group) => {
    const h = new THREE.Group();
    h.position.set(0, -0.55, 0.06);
    parent.add(h);
    return h;
  };
  const hatDome = (c: string, r = 0.236, part = 0.5) => piece(head, new THREE.SphereGeometry(r, 20, 12, 0, Math.PI * 2, 0, Math.PI * part), colour(c, 0.7), 0, 0.03, 0);
  const glassesOn = (c = '#22252c') => {
    const f = colour(c, 0.3);
    for (const sx of [-1, 1]) piece(head, g.ring, f, sx * 0.075, 0.02, 0.2);
    piece(head, new THREE.BoxGeometry(0.05, 0.01, 0.01), f, 0, 0.025, 0.205);
  };
  const o = look.outfit;
  if (o === 'designer') {
    // beret, apron with paint dots, palette in hand
    const beret = piece(head, sph(0.24, 18, 10), colour('#d9344f', 0.8), 0.03, 0.2, -0.01);
    beret.scale.set(1, 0.38, 1);
    piece(head, sph(0.03), colour('#d9344f'), 0.03, 0.31, -0.01);
    piece(body, rb(0.46, 0.44, 0.04, 0.02), colour('#f7f2e8', 0.9), 0, 1.0, 0.17);
    for (const [dx, dy, c] of [[-0.1, 1.08, '#e8553d'], [0.08, 1.0, '#3fa6a0'], [-0.02, 0.92, '#f2d252'], [0.12, 1.1, '#7b5fd1']] as const) piece(body, sph(0.03, 8, 6), colour(c), dx, dy, 0.2);
    const pal = hold(armL);
    piece(pal, cyl(0.17, 0.17, 0.02, 14), colour('#c79a62', 0.7), 0, 0, 0.05, Math.PI / 2.4, 0, 0);
    for (const [dx, c] of [[-0.08, '#e8553d'], [0, '#3fa6a0'], [0.08, '#f2d252']] as const) piece(pal, sph(0.025, 8, 6), colour(c), dx, 0.03, 0.04);
  } else if (o === 'developer') {
    // hood, headphones round the neck, laptop under the arm
    const hood = piece(body, sph(0.2, 14, 10), colour('#2f4858', 0.9), 0, 1.44, -0.12);
    hood.scale.set(1.25, 0.8, 0.8);
    const band = piece(body, new THREE.TorusGeometry(0.17, 0.028, 8, 18), colour('#14181f', 0.4), 0, 1.4, 0.04, Math.PI / 2.2, 0, 0);
    void band;
    for (const sx of [-1, 1]) piece(body, cyl(0.06, 0.06, 0.05, 12), colour('#ff5a1f', 0.4), sx * 0.2, 1.38, 0.06, 0, 0, Math.PI / 2);
    glassesOn('#14181f');
    const lap = hold(armL);
    piece(lap, rb(0.34, 0.03, 0.24, 0.015), colour('#c9ced6', 0.3), 0, 0, 0.06);
    piece(lap, new THREE.CircleGeometry(0.03, 10), new THREE.MeshBasicMaterial({ color: '#58b26a' }), 0, 0.02, 0.06, -Math.PI / 2);
  } else if (o === 'business') {
    // shirt front, tie, lapels, briefcase
    piece(body, rb(0.16, 0.4, 0.03, 0.01), colour('#fafafa', 0.8), 0, 1.15, 0.16);
    piece(body, rb(0.05, 0.34, 0.03, 0.01), colour('#c0392b', 0.6), 0, 1.1, 0.185);
    for (const sx of [-1, 1]) piece(body, rb(0.1, 0.4, 0.03, 0.01), colour('#1a2438', 0.8), sx * 0.12, 1.15, 0.175, 0, 0, sx * 0.12);
    const bc = hold(armR);
    piece(bc, rb(0.34, 0.24, 0.09, 0.03), colour('#6b4226', 0.5), 0, -0.1, 0.02);
    piece(bc, rb(0.12, 0.03, 0.03, 0.01), colour('#e8c25a', 0.3), 0, 0.0, 0.02);
  } else if (o === 'marketer') {
    // cap, megaphone
    hatDome('#ffffff');
    piece(head, rb(0.26, 0.02, 0.2, 0.01), colour('#ffffff'), 0, 0.06, 0.2, 0.1, 0, 0);
    const mp = hold(armR);
    mp.rotation.x = -1.1;
    piece(mp, cyl(0.05, 0.05, 0.1, 10), colour('#33363f'), 0, -0.05, 0.05);
    piece(mp, cyl(0.17, 0.06, 0.3, 14), colour('#e8553d', 0.4), 0, 0.12, 0.05);
    piece(mp, new THREE.TorusGeometry(0.17, 0.014, 6, 16), colour('#f2d252', 0.4), 0, 0.27, 0.05, Math.PI / 2, 0, 0);
  } else if (o === 'analyst') {
    // vest over shirt, glasses, clipboard
    piece(body, rb(0.5, 0.42, 0.32, 0.08), colour('#3b6a8f', 0.8), 0, 0.98, 0);
    piece(body, rb(0.1, 0.1, 0.03, 0.01), colour('#fafafa'), 0.12, 1.08, 0.17);
    glassesOn();
    const cb = hold(armL);
    piece(cb, rb(0.22, 0.3, 0.025, 0.01), colour('#9b6a3f', 0.6), 0, -0.05, 0.08);
    piece(cb, rb(0.18, 0.25, 0.01, 0.005), colour('#ffffff', 0.9), 0, -0.05, 0.095);
    piece(cb, rb(0.12, 0.02, 0.012, 0.005), colour('#3b6a8f'), 0, 0.0, 0.1);
    piece(cb, rb(0.03, 0.1, 0.012, 0.005), colour('#58b26a'), -0.05, -0.1, 0.1);
    piece(cb, rb(0.03, 0.15, 0.012, 0.005), colour('#e8553d'), 0.0, -0.075, 0.1);
  } else if (o === 'writer') {
    // beanie, scarf, notebook, pencil
    const bean = hatDome('#d9578f', 0.236, 0.55);
    bean.position.y = 0.04;
    piece(head, sph(0.04), colour('#f4f1ea'), 0, 0.26, 0);
    const sc = piece(body, g.scarf, colour('#f2a33a', 0.9), 0, 1.43, 0, Math.PI / 2, 0, 0);
    void sc;
    piece(head, cyl(0.008, 0.008, 0.16, 6), colour('#f2d252'), 0.2, 0.06, 0.04, 0.2, 0, 0.15);
    const nb = hold(armL);
    piece(nb, rb(0.2, 0.26, 0.04, 0.012), colour('#e8553d', 0.6), 0, -0.05, 0.08);
    piece(nb, rb(0.03, 0.26, 0.045, 0.01), colour('#7a2f20'), -0.09, -0.05, 0.08);
  } else if (o === 'tester') {
    // hard hat, hi-vis stripes, magnifier
    const hat = hatDome('#f2d252', 0.24, 0.52);
    void hat;
    piece(head, rb(0.5, 0.02, 0.1, 0.01), colour('#f2d252', 0.7), 0, 0.06, 0.0);
    piece(body, rb(0.5, 0.07, 0.32, 0.02), colour('#d8dde5', 0.3), 0, 1.0, 0.0);
    piece(body, rb(0.5, 0.07, 0.32, 0.02), colour('#d8dde5', 0.3), 0, 1.22, 0.0);
    const mg = hold(armR);
    piece(mg, new THREE.TorusGeometry(0.1, 0.014, 8, 18), colour('#33363f', 0.4), 0, 0.02, 0.1);
    piece(mg, new THREE.CircleGeometry(0.095, 16), new THREE.MeshBasicMaterial({ color: '#bfe6ff', transparent: true, opacity: 0.55 }), 0, 0.02, 0.1);
    piece(mg, cyl(0.014, 0.014, 0.16, 6), colour('#33363f'), 0, -0.1, 0.08, 0.3, 0, 0);
  } else if (o === 'hacker' || o === 'security') {
    const sec = o === 'security';
    if (sec) {
      hatDome('#1f2a44', 0.24, 0.5);
      piece(head, rb(0.28, 0.02, 0.2, 0.01), colour('#14141a'), 0, 0.06, 0.2, 0.1, 0, 0);
      piece(head, cyl(0.035, 0.035, 0.012, 6), colour('#e8c25a', 0.3), 0, 0.12, 0.23, Math.PI / 2, 0, 0);
      piece(body, cyl(0.045, 0.045, 0.014, 5), colour('#e8c25a', 0.3), 0.14, 1.2, 0.17, Math.PI / 2, 0, 0);
      piece(body, rb(0.52, 0.06, 0.32, 0.02), colour('#f2d252', 0.5), 0, 0.82, 0.0);
      piece(body, rb(0.06, 0.1, 0.04, 0.01), colour('#14141a'), -0.2, 1.3, 0.1);
    } else {
      const hood = piece(head, sph(0.255, 18, 12), colour('#1c1c24', 0.9), 0, 0.01, -0.03);
      hood.scale.set(1, 1.05, 1);
      glassesOn('#39ff88');
      piece(body, rb(0.4, 0.04, 0.03, 0.01), new THREE.MeshBasicMaterial({ color: '#39ff88' }), 0, 1.1, 0.17);
      const lap = hold(armL);
      piece(lap, rb(0.3, 0.025, 0.2, 0.012), colour('#2a2a35', 0.4), 0, 0, 0.06);
    }
  } else if (o === 'investor') {
    // suit, gold tie, monocle, gold coin
    piece(body, rb(0.16, 0.4, 0.03, 0.01), colour('#fafafa', 0.8), 0, 1.15, 0.16);
    piece(body, rb(0.05, 0.34, 0.03, 0.01), colour('#e8c25a', 0.3), 0, 1.1, 0.185);
    piece(head, new THREE.TorusGeometry(0.05, 0.007, 6, 16), colour('#e8c25a', 0.3), 0.075, 0.02, 0.2);
    piece(head, cyl(0.15, 0.17, 0.2, 14), colour('#1d1d2b', 0.7), 0, 0.27, 0);
    piece(head, cyl(0.26, 0.26, 0.02, 18), colour('#1d1d2b', 0.7), 0, 0.17, 0);
    const coin = hold(armR);
    piece(coin, cyl(0.1, 0.1, 0.02, 20), colour('#e8c25a', 0.25, '#e8c25a'), 0, 0.02, 0.1, Math.PI / 2, 0, 0);
  } else if (o === 'strategist') {
    // blazer, glasses, rolled plan, chess rook
    glassesOn('#7b5fd1');
    piece(body, rb(0.05, 0.38, 0.03, 0.01), colour('#7b5fd1', 0.6), 0, 1.12, 0.175);
    const plan = hold(armL);
    piece(plan, cyl(0.05, 0.05, 0.34, 10), colour('#f4ecd8', 0.8), 0, -0.04, 0.08, 0, 0, Math.PI / 2.6);
    const rook = hold(armR);
    piece(rook, cyl(0.06, 0.07, 0.16, 10), colour('#33363f', 0.4), 0, 0.0, 0.1);
    piece(rook, cyl(0.08, 0.06, 0.05, 10), colour('#33363f', 0.4), 0, 0.1, 0.1);
  } else if (o === 'support') {
    // brand-orange polo, headset with a mic, lanyard badge
    const hp = colour('#1f2430', 0.4);
    piece(head, new THREE.TorusGeometry(0.22, 0.016, 8, 24, Math.PI), hp, 0, 0.02, 0);
    for (const sx of [-1, 1]) piece(head, cyl(0.055, 0.055, 0.05, 12), hp, sx * 0.22, -0.01, 0, 0, 0, Math.PI / 2);
    piece(head, cyl(0.007, 0.007, 0.2, 6), hp, -0.19, -0.1, 0.1, 1.0, 0.3, 0);
    piece(head, sph(0.022, 8, 6), colour('#ff5a1f'), -0.14, -0.18, 0.2);
    piece(body, rb(0.1, 0.13, 0.015, 0.006), colour('#ffffff', 0.5), 0.1, 1.12, 0.17);
    piece(body, rb(0.1, 0.02, 0.015, 0.006), colour('#ff5a1f'), 0.1, 1.17, 0.175);
  } else if (o === 'mascot') {
    // moth costume: wings on the back and antennae on a headband
    const wm = colour('#ff5a1f', 0.6);
    const rim = colour('#fff1d6', 0.8);
    for (const sx of [-1, 1]) {
      const w = piece(body, sph(1, 14, 8), wm, sx * 0.35, 1.3, -0.2, 0.2, sx * 0.5, sx * 0.4);
      w.scale.set(0.5, 0.45, 0.03);
      const r = piece(body, sph(1, 14, 8), rim, sx * 0.35, 1.3, -0.215, 0.2, sx * 0.5, sx * 0.4);
      r.scale.set(0.53, 0.48, 0.02);
      const lw = piece(body, sph(1, 12, 8), colour('#ffb02e', 0.6), sx * 0.3, 0.95, -0.2, -0.2, sx * 0.4, -sx * 0.5);
      lw.scale.set(0.3, 0.3, 0.03);
      piece(head, cyl(0.01, 0.01, 0.26, 5), colour('#3a2a22'), sx * 0.09, 0.3, 0.03, 0, 0, -sx * 0.4);
      piece(head, sph(0.03, 8, 6), colour('#ffb02e', 0.4, '#ffb02e'), sx * 0.19, 0.42, 0.03);
    }
    piece(head, new THREE.TorusGeometry(0.21, 0.012, 6, 20, Math.PI), colour('#3a2a22'), 0, 0.05, 0, 0, 0, 0);
  } else if (o === 'courier') {
    // backwards cap and a parcel carried in front
    hatDome('#e8553d', 0.236, 0.5);
    piece(head, rb(0.26, 0.02, 0.18, 0.01), colour('#e8553d'), 0, 0.06, -0.22, -0.1, 0, 0);
    const box = piece(body, rb(0.34, 0.28, 0.3, 0.02), colour('#c79a62', 0.8), 0, 1.0, 0.32);
    void box;
    piece(body, rb(0.05, 0.285, 0.305, 0.005), colour('#f4ecd8', 0.8), 0, 1.0, 0.32);
    armL.rotation.x = -0.9;
    armR.rotation.x = -0.9;
  }

  let tag: THREE.Sprite | null = null;
  let bubble: THREE.Sprite | null = null;
  let bubbleLeft = 0;
  const say = (text: string, seconds = 5) => {
    if (bubble) {
      root.remove(bubble);
      (bubble.material as THREE.SpriteMaterial).map?.dispose();
      bubble.material.dispose();
    }
    bubble = makeLabel(text.length > 60 ? text.slice(0, 59) + '…' : text, '#1b1a21', 'rgba(255,255,255,0.97)', 44);
    bubble.position.y = 2.5;
    root.add(bubble);
    bubbleLeft = seconds;
  };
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
    if (look.outfit === 'courier') {
      armL.rotation.x = -0.95;
      armR.rotation.x = -0.95;
    } else {
      armL.rotation.x = -swing * 0.8 + 0.25 * sit;
      armR.rotation.x = swing * 0.8 + 0.25 * sit;
    }
    armL.rotation.z = 0.05;
    armR.rotation.z = -0.05;
    if (bubble) {
      bubbleLeft -= dt;
      if (bubbleLeft <= 0) {
        root.remove(bubble);
        (bubble.material as THREE.SpriteMaterial).map?.dispose();
        bubble.material.dispose();
        bubble = null;
      }
    }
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
    say,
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
