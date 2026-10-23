// A Sims-style person: realistic proportions (about seven and a half heads tall), a shaped torso, two-part arms and
// legs with elbows and knees, a face with eyes, brows, nose and lips, hair styles with volume, and a work outfit with
// props for every profession. Each body part is merged per material, so a person costs about thirty draw calls.
// Walks, runs, sits, waves, talks (speech bubbles) and carries a name tag with the profession above the head.
import * as THREE from 'three';
import type { AvatarLook } from '@/lib/city/types.ts';
import { SKIN, HAIR, TOP, BOTTOM, SHOES } from '@/lib/city/look.ts';
import type { OutfitKey } from '@/lib/city/outfits.ts';
import { Kit } from './kit.ts';

export interface Character {
  group: THREE.Group;
  /** Call every frame. speed is metres per second on the ground (0 = standing still). */
  update(dt: number, speed: number): void;
  setSeated(seated: boolean): void;
  wave(seconds?: number): void;
  /** The name tag. `title` is the profession, shown on a coloured chip above the name. */
  setLabel(text: string, color?: string, title?: string, titleColor?: string): void;
  /** A speech bubble above the head. */
  say(text: string, seconds?: number): void;
  /** Turn the whole body towards a point (world space) over time. */
  faceTowards(x: number, z: number): void;
  dispose(): void;
}

// ---------- labels ----------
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

/** Name pill with an optional profession chip on top. Height in metres is `h`. */
function makeTag(name: string, color: string, title?: string, titleColor = '#7b5fd1', h = 0.25): THREE.Sprite {
  const S = 44;
  const c = document.createElement('canvas');
  const ctx = c.getContext('2d')!;
  ctx.font = `700 ${S}px Inter, system-ui, sans-serif`;
  const nameW = Math.min(820, Math.ceil(ctx.measureText(name).width) + S);
  ctx.font = `800 ${S * 0.62}px Inter, system-ui, sans-serif`;
  const titleText = title ? title.toUpperCase() : '';
  const titleW = title ? Math.ceil(ctx.measureText(titleText).width) + S * 0.8 : 0;
  const w = Math.max(nameW, titleW);
  const rowH = Math.round(S * 1.5);
  const chipH = title ? Math.round(S * 0.95) : 0;
  c.width = w;
  c.height = rowH + chipH + (title ? 6 : 0);
  const g = c.getContext('2d')!;
  if (title) {
    g.fillStyle = titleColor;
    g.beginPath();
    g.roundRect((w - titleW) / 2, 0, titleW, chipH, chipH / 2);
    g.fill();
    g.fillStyle = '#ffffff';
    g.font = `800 ${S * 0.62}px Inter, system-ui, sans-serif`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(titleText, w / 2, chipH / 2 + 2, titleW - 10);
  }
  g.fillStyle = 'rgba(255,255,255,0.94)';
  g.beginPath();
  g.roundRect((w - nameW) / 2, chipH + (title ? 6 : 0), nameW, rowH, rowH / 2);
  g.fill();
  g.fillStyle = color;
  g.font = `700 ${S}px Inter, system-ui, sans-serif`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(name, w / 2, chipH + (title ? 6 : 0) + rowH / 2 + 2, nameW - S * 0.5);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: true }));
  sp.renderOrder = 10;
  sp.scale.set((c.width / c.height) * h, h, 1);
  sp.center.set(0.5, 0);
  return sp;
}

/** A speech bubble with up to three wrapped lines and a little tail. */
function makeBubble(text: string): THREE.Sprite {
  const S = 36;
  const maxW = 520;
  const c = document.createElement('canvas');
  const ctx = c.getContext('2d')!;
  ctx.font = `600 ${S}px Inter, system-ui, sans-serif`;
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let line = '';
  for (const w of words) {
    const t = line ? `${line} ${w}` : w;
    if (ctx.measureText(t).width > maxW && line) {
      lines.push(line);
      line = w;
    } else line = t;
  }
  if (line) lines.push(line);
  const shown = lines.slice(0, 3);
  if (lines.length > 3) shown[2] = shown[2].replace(/.{1,2}$/, '…');
  const w = Math.min(maxW, Math.ceil(Math.max(...shown.map((l) => ctx.measureText(l).width)))) + S * 1.2;
  const lh = Math.round(S * 1.25);
  c.width = w;
  c.height = shown.length * lh + S * 0.9 + 26;
  const g = c.getContext('2d')!;
  const bh = c.height - 26;
  g.fillStyle = 'rgba(255,255,255,0.98)';
  g.strokeStyle = 'rgba(27,26,33,0.16)';
  g.lineWidth = 3;
  g.beginPath();
  g.roundRect(2, 2, w - 4, bh - 4, 26);
  g.fill();
  g.stroke();
  g.beginPath();
  g.moveTo(w / 2 - 14, bh - 3);
  g.lineTo(w / 2, bh + 22);
  g.lineTo(w / 2 + 14, bh - 3);
  g.closePath();
  g.fill();
  g.fillStyle = '#1b1a21';
  g.font = `600 ${S}px Inter, system-ui, sans-serif`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  shown.forEach((l, i) => g.fillText(l, w / 2, S * 0.45 + 14 + i * lh + lh / 2));
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: true }));
  sp.renderOrder = 11;
  const h = 0.0046 * c.height;
  sp.scale.set((c.width / c.height) * h, h, 1);
  sp.center.set(0.5, 0);
  return sp;
}

// ---------- looks ----------
interface Style {
  top: string;
  bottom: string;
  shoes?: string;
  long?: boolean;
  /** Skip the hair cap: a hat sits there. */
  hat?: boolean;
}
const STYLES: Partial<Record<OutfitKey, Style>> = {
  designer: { top: '#7b5fd1', bottom: '#33363f', shoes: '#f4f1ea', long: true, hat: true },
  developer: { top: '#2f5a6a', bottom: '#3f4a62', shoes: '#f4f1ea', long: true },
  business: { top: '#22304a', bottom: '#22304a', shoes: '#1b1b1f', long: true },
  marketer: { top: '#ff7a1a', bottom: '#33363f', shoes: '#ffffff', long: true, hat: true },
  analyst: { top: '#eef2f8', bottom: '#4a5a73', shoes: '#33363f', long: true },
  writer: { top: '#b0763f', bottom: '#2d3a55', shoes: '#33363f', long: true, hat: true },
  tester: { top: '#3f4a62', bottom: '#3f4a62', shoes: '#33363f', long: true, hat: true },
  hacker: { top: '#1c1c24', bottom: '#14141a', shoes: '#14141a', long: true, hat: true },
  investor: { top: '#1d1d2b', bottom: '#1d1d2b', shoes: '#1b1b1f', long: true, hat: true },
  strategist: { top: '#4b5d7a', bottom: '#2d3a55', shoes: '#33363f', long: true },
  support: { top: '#ff5a1f', bottom: '#33363f', shoes: '#ffffff' },
  security: { top: '#27355c', bottom: '#1f2a44', shoes: '#14141a', long: true, hat: true },
  mascot: { top: '#ff5a1f', bottom: '#4a3328', shoes: '#4a3328', long: true },
  courier: { top: '#3fa6a0', bottom: '#33363f', shoes: '#e8553d', long: true, hat: true },
};

const IRIS = ['#5b3a21', '#3b6ea5', '#4f8a4b', '#6b4a2a', '#2f2a26'];
const BUILDS = [
  { sw: 1.0, hw: 0.95, belly: 0.96, limb: 0.92 },
  { sw: 1.1, hw: 1.0, belly: 1.0, limb: 1.0 },
  { sw: 1.25, hw: 1.08, belly: 1.14, limb: 1.12 },
];

const HIP_Y = 0.9;
const SHOULDER_Y = 1.5;
const UPPER = 0.29;
const FORE = 0.27;
const THIGH = 0.45;
const SHIN = 0.45;
const SEAT_DROP = 0.36;

function lathe(profile: [number, number][], seg = 22): THREE.BufferGeometry {
  return new THREE.LatheGeometry(
    profile.map(([r, y]) => new THREE.Vector2(r, y)),
    seg,
  );
}

export function createCharacter(look: AvatarLook, label?: string, title?: string, titleColor?: string, shadow = false): Character {
  const style = STYLES[look.outfit];
  const b = BUILDS[look.build] ?? BUILDS[1];
  const mats: THREE.Material[] = [];
  const M = (color: string, rough = 0.7, emissive?: string) => {
    const m = new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: 0.02, emissive: emissive ?? '#000000', emissiveIntensity: emissive ? 0.7 : 0 });
    mats.push(m);
    return m;
  };
  const basic = (color: string, opacity = 1) => {
    const m = new THREE.MeshBasicMaterial({ color, transparent: opacity < 1, opacity });
    mats.push(m);
    return m;
  };
  const skin = M(SKIN[look.skin], 0.55);
  const hair = M(HAIR[look.hair], 0.8);
  const topC = style?.top ?? TOP[look.top];
  const top = M(topC, 0.85);
  const bottom = M(style?.bottom ?? BOTTOM[look.bottom], 0.8);
  const shoes = M(style?.shoes ?? SHOES[look.shoes], 0.5);
  const dark = M('#241c1a', 0.4);
  const white = M('#fbfbfb', 0.3);
  const iris = M(IRIS[(look.skin + look.hair) % IRIS.length], 0.3);
  const lipC = new THREE.Color(SKIN[look.skin]).lerp(new THREE.Color('#c0485a'), 0.55);
  const lips = M(`#${lipC.getHexString()}`, 0.4);
  const brow = M(HAIR[look.hair], 0.9);
  const longSleeve = style ? Boolean(style.long) : look.top % 2 === 1;
  const sleeve = longSleeve ? top : skin;

  const root = new THREE.Group();
  const body = new THREE.Group(); // bobs and drops when sitting
  root.add(body);
  const torsoG = new THREE.Group();
  body.add(torsoG);

  const kits: Kit[] = [];
  const kit = () => {
    const k = new Kit();
    kits.push(k);
    return k;
  };
  const attach = (k: Kit, parent: THREE.Object3D, cast = shadow) => {
    const g = k.build();
    g.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) (o as THREE.Mesh).castShadow = cast;
    });
    parent.add(g);
    return g;
  };
  const cyl = (rt: number, rb: number, h: number, seg = 14) => new THREE.CylinderGeometry(rt, rb, h, seg);
  const sph = (r: number, ws = 14, hs = 10) => new THREE.SphereGeometry(r, ws, hs);
  const box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d);

  // ---- torso: hips (trousers) and chest (top), neck ----
  const kT = kit();
  const hipsProfile: [number, number][] = [[0.001, 0], [0.15, 0.02], [0.185, 0.1], [0.19, 0.2], [0.17, 0.3], [0.001, 0.31]];
  kT.add(lathe(hipsProfile), bottom, 0, HIP_Y - 0.06, 0, 0, 0, 0, 1.08 * b.hw, 1, 0.74 * b.belly);
  const chest: [number, number][] = [[0.001, 0], [0.158, 0.01], [0.168, 0.12], [0.15, 0.26], [0.17, 0.4], [0.178, 0.5], [0.15, 0.58], [0.1, 0.62], [0.052, 0.66], [0.001, 0.66]];
  kT.add(lathe(chest), top, 0, HIP_Y + 0.2, 0, 0, 0, 0, 1.0 * b.sw, 1, 0.74 * b.belly);
  // neck
  kT.add(cyl(0.05, 0.055, 0.12), skin, 0, SHOULDER_Y + 0.08, 0.005);
  // belt line
  kT.add(cyl(0.178, 0.178, 0.03, 20), dark, 0, HIP_Y + 0.17, 0, 0, 0, 0, 1.12 * b.hw, 1, 0.74 * b.belly);

  // ---- head ----
  const headG = new THREE.Group();
  headG.position.set(0, SHOULDER_Y + 0.12, 0.005);
  headG.scale.setScalar(1.12);
  body.add(headG);
  const kH = kit();
  kH.add(sph(0.12, 28, 20), skin, 0, 0.1, 0, 0, 0, 0, 1.0, 1.17, 1.06);
  // jaw
  kH.add(sph(0.085, 18, 12), skin, 0, 0.03, 0.02, 0, 0, 0, 1.08, 0.9, 1.0);
  for (const sx of [-1, 1]) {
    kH.add(sph(0.026, 10, 8), skin, sx * 0.118, 0.085, 0, 0, 0, 0, 0.55, 1.1, 0.9);
    // eyes
    kH.add(sph(0.02, 12, 8), white, sx * 0.045, 0.115, 0.108, 0, 0, 0, 1.1, 0.8, 0.55);
    kH.add(sph(0.0115, 10, 8), iris, sx * 0.045, 0.115, 0.118, 0, 0, 0, 1, 1, 0.5);
    kH.add(sph(0.006, 8, 6), dark, sx * 0.045, 0.115, 0.122, 0, 0, 0, 1, 1, 0.4);
    // brows
    kH.add(box(0.045, 0.009, 0.012), brow, sx * 0.047, 0.152, 0.108, 0, sx * -0.25, sx * 0.1);
  }
  kH.add(sph(0.017, 10, 8), skin, 0, 0.088, 0.123, 0, 0, 0, 1, 1.25, 1.3);
  const smile = new THREE.TorusGeometry(0.036, 0.0085, 6, 14, Math.PI);
  kH.add(smile, lips, 0, 0.06, 0.112, 0, 0, Math.PI);

  // hair
  const hairStyle = look.hairStyle;
  const wearsHat = style?.hat === true || hairStyle === 'cap';
  const cap = (r = 0.128, part = 0.56) => new THREE.SphereGeometry(r, 24, 14, 0, Math.PI * 2, 0, Math.PI * part);
  if (hairStyle !== 'bald' && hairStyle !== 'cap') {
    if (!wearsHat) kH.add(cap(0.128, 0.5), hair, 0, 0.115, -0.012, -0.5, 0, 0, 1.02, 1.12, 1.1);
    if (hairStyle === 'short') {
      if (!wearsHat) {
        kH.add(sph(0.1, 14, 8), hair, 0.02, 0.215, 0.07, 0.35, 0, -0.15, 1, 0.34, 0.8);
        for (const sx of [-1, 1]) kH.add(sph(0.03, 8, 6), hair, sx * 0.118, 0.1, 0.02, 0, 0, 0, 0.7, 1.6, 1);
      }
    } else if (hairStyle === 'long') {
      kH.add(sph(0.14, 16, 12), hair, 0, -0.02, -0.07, 0, 0, 0, 1.0, 1.9, 0.62);
      for (const sx of [-1, 1]) kH.add(new THREE.CapsuleGeometry(0.03, 0.26, 4, 8), hair, sx * 0.125, -0.06, 0.0, 0, 0, sx * 0.04);
      if (!wearsHat) kH.add(sph(0.1, 14, 8), hair, 0.03, 0.22, 0.07, 0.35, 0, -0.2, 1, 0.34, 0.8);
    } else if (hairStyle === 'bob') {
      kH.add(sph(0.145, 18, 12), hair, 0, 0.04, -0.02, 0, 0, 0, 1.0, 1.1, 1.0);
      kH.add(sph(0.1, 14, 8), skin, 0, 0.03, 0.06, 0, 0, 0, 1.05, 1.5, 1.0);
      if (!wearsHat) kH.add(sph(0.1, 14, 8), hair, -0.02, 0.215, 0.07, 0.3, 0, 0.2, 1.1, 0.34, 0.8);
    } else if (hairStyle === 'ponytail') {
      kH.add(new THREE.CapsuleGeometry(0.03, 0.22, 4, 8), hair, 0, 0.0, -0.16, 0.55, 0, 0);
      kH.add(sph(0.032, 8, 6), hair, 0, 0.16, -0.12);
      if (!wearsHat) kH.add(sph(0.1, 14, 8), hair, 0.02, 0.215, 0.07, 0.35, 0, -0.15, 1, 0.34, 0.8);
    } else if (hairStyle === 'bun') {
      kH.add(sph(0.06, 12, 10), hair, 0, 0.255, -0.06);
      if (!wearsHat) kH.add(sph(0.1, 14, 8), hair, 0.0, 0.215, 0.07, 0.35, 0, 0, 1, 0.34, 0.8);
    } else if (hairStyle === 'curly') {
      for (let i = 0; i < 11; i++) {
        const a = (i / 11) * Math.PI * 2;
        kH.add(sph(0.058, 10, 8), hair, Math.cos(a) * 0.115, 0.17 + (i % 2) * 0.03, Math.sin(a) * 0.115 - 0.015);
      }
      kH.add(sph(0.08, 10, 8), hair, 0, 0.255, 0);
    } else if (hairStyle === 'afro') {
      kH.add(cap(0.19, 0.64), hair, 0, 0.1, -0.035, -0.5, 0, 0, 1.0, 1.0, 1.0);
    }
  }
  if (hairStyle === 'cap') {
    const capC = M(TOP[(look.top + 3) % TOP.length], 0.7);
    kH.add(cap(0.133, 0.5), capC, 0, 0.12, -0.012, -0.3, 0, 0, 1.02, 1.1, 1.1);
    kH.add(box(0.13, 0.012, 0.11), capC, 0, 0.17, 0.14, 0.12, 0, 0);
  }

  // accessories
  if (look.accessory === 'glasses') {
    const frame = M('#22252c', 0.3);
    for (const sx of [-1, 1]) kH.add(new THREE.TorusGeometry(0.03, 0.005, 6, 18), frame, sx * 0.046, 0.115, 0.121);
    kH.add(box(0.03, 0.005, 0.005), frame, 0, 0.12, 0.123);
  } else if (look.accessory === 'headphones') {
    const hp = M('#1f2430', 0.4);
    kH.add(new THREE.TorusGeometry(0.135, 0.011, 8, 24, Math.PI), hp, 0, 0.1, 0);
    for (const sx of [-1, 1]) kH.add(cyl(0.04, 0.04, 0.035, 14), hp, sx * 0.135, 0.09, 0, 0, 0, Math.PI / 2);
  } else if (look.accessory === 'scarf') {
    const sc = M(TOP[(look.top + 5) % TOP.length], 0.9);
    kT.add(new THREE.TorusGeometry(0.075, 0.032, 8, 18), sc, 0, SHOULDER_Y + 0.02, 0.0, Math.PI / 2, 0, 0, 1.2, 1.1, 1);
  }

  // ---- limbs ----
  const arm = (side: -1 | 1) => {
    const sh = new THREE.Group();
    sh.position.set(side * (0.19 * b.sw + 0.045), SHOULDER_Y - 0.03, 0);
    body.add(sh);
    const kU = kit();
    kU.add(sph(0.054 * b.limb, 12, 8), top, 0, 0, 0);
    kU.add(cyl(0.048 * b.limb, 0.039 * b.limb, UPPER), sleeve, 0, -UPPER / 2, 0);
    attach(kU, sh);
    const el = new THREE.Group();
    el.position.y = -UPPER;
    sh.add(el);
    const kF = kit();
    kF.add(sph(0.043 * b.limb, 10, 8), sleeve, 0, 0, 0);
    kF.add(cyl(0.042 * b.limb, 0.032 * b.limb, FORE), sleeve === top ? top : skin, 0, -FORE / 2, 0);
    if (longSleeve) kF.add(cyl(0.036 * b.limb, 0.036 * b.limb, 0.03), top, 0, -FORE + 0.02, 0);
    kF.add(sph(0.04, 10, 8), skin, 0, -FORE - 0.04, 0.0, 0, 0, 0, 0.9, 1.25, 0.6);
    kF.add(sph(0.018, 8, 6), skin, side * -0.03, -FORE - 0.045, 0.02, 0, 0, 0, 0.8, 1.5, 0.8);
    attach(kF, el);
    return { sh, el };
  };
  const armL = arm(-1);
  const armR = arm(1);
  const leg = (side: -1 | 1) => {
    const hip = new THREE.Group();
    hip.position.set(side * 0.09 * b.hw, HIP_Y, 0);
    body.add(hip);
    const kTh = kit();
    kTh.add(cyl(0.088 * b.limb, 0.066 * b.limb, THIGH), bottom, 0, -THIGH / 2, 0);
    kTh.add(sph(0.088 * b.limb, 12, 8), bottom, 0, 0.0, 0);
    attach(kTh, hip);
    const knee = new THREE.Group();
    knee.position.y = -THIGH;
    hip.add(knee);
    const kS = kit();
    kS.add(sph(0.066 * b.limb, 10, 8), bottom, 0, 0, 0);
    kS.add(cyl(0.064 * b.limb, 0.045 * b.limb, SHIN - 0.06), bottom, 0, -(SHIN - 0.06) / 2, 0);
    kS.add(cyl(0.044, 0.04, 0.07), skin, 0, -SHIN + 0.075, 0);
    kS.add(new THREE.CapsuleGeometry(0.052, 0.14, 4, 10), shoes, 0, -SHIN + 0.03, 0.055, Math.PI / 2, 0, 0, 1, 1, 0.7);
    attach(kS, knee);
    return { hip, knee };
  };
  const legL = leg(-1);
  const legR = leg(1);

  // ---- work outfits: clothing details and props that make each profession readable ----
  const colour = (c: string, r = 0.6, em?: string) => M(c, r, em);
  const FZ = 0.135 * b.belly; // front of the chest
  const kBody = kT; // details that stay on the torso
  const hold = (arm: { el: THREE.Group }, k: Kit) => {
    const g = new THREE.Group();
    g.position.set(0, -FORE - 0.05, 0.03);
    arm.el.add(g);
    attach(k, g);
    return g;
  };
  const o = look.outfit;
  const glasses = (c = '#22252c') => {
    const f = colour(c, 0.3);
    for (const sx of [-1, 1]) kH.add(new THREE.TorusGeometry(0.03, 0.005, 6, 18), f, sx * 0.046, 0.115, 0.121);
    kH.add(box(0.03, 0.005, 0.005), f, 0, 0.12, 0.123);
  };
  const shirtFront = (tie?: string) => {
    kBody.add(box(0.1, 0.34, 0.01), colour('#fafafa', 0.8), 0, HIP_Y + 0.5, FZ + 0.005, 0, 0, 0);
    for (const sx of [-1, 1]) kBody.add(box(0.05, 0.1, 0.012), colour('#ffffff', 0.8), sx * 0.05, SHOULDER_Y - 0.01, FZ + 0.01, 0, 0, sx * 0.6);
    if (tie) {
      kBody.add(box(0.036, 0.3, 0.012), colour(tie, 0.5), 0, HIP_Y + 0.46, FZ + 0.012);
      kBody.add(box(0.05, 0.04, 0.014), colour(tie, 0.5), 0, SHOULDER_Y - 0.04, FZ + 0.013);
    }
    for (const sx of [-1, 1]) kBody.add(box(0.07, 0.34, 0.012), top, sx * 0.075, HIP_Y + 0.5, FZ + 0.004, 0, 0, sx * -0.12);
  };
  if (o === 'designer') {
    const beret = colour('#d9344f', 0.85);
    kH.add(sph(0.14, 16, 10), beret, 0.03, 0.23, 0, 0, 0, 0.1, 1.05, 0.38, 1.0);
    kH.add(sph(0.02, 8, 6), beret, 0.03, 0.27, 0);
    kBody.add(box(0.32, 0.44, 0.02), colour('#f7f2e8', 0.9), 0, HIP_Y + 0.38, FZ + 0.008);
    for (const sx of [-1, 1]) kBody.add(box(0.025, 0.2, 0.012), colour('#f7f2e8', 0.9), sx * 0.12, SHOULDER_Y - 0.1, FZ - 0.005, 0, 0, sx * 0.1);
    for (const [dx, dy, c] of [[-0.08, 0.42, '#e8553d'], [0.07, 0.32, '#3fa6a0'], [-0.02, 0.26, '#f2d252'], [0.1, 0.45, '#7b5fd1']] as const) kBody.add(sph(0.018, 8, 6), colour(c), dx, HIP_Y + dy, FZ + 0.025);
    const kp = kit();
    kp.add(cyl(0.11, 0.11, 0.012, 16), colour('#c79a62', 0.7), 0, 0, 0.06, Math.PI / 2.3, 0, 0);
    for (const [dx, c] of [[-0.05, '#e8553d'], [0.0, '#3fa6a0'], [0.05, '#f2d252']] as const) kp.add(sph(0.016, 8, 6), colour(c), dx, 0.015, 0.05);
    hold(armL, kp);
    const kb = kit();
    kb.add(cyl(0.006, 0.006, 0.26), colour('#c79a62', 0.6), 0, 0.04, 0.03, 0.4, 0, 0);
    kb.add(cyl(0.012, 0.006, 0.05), colour('#3fa6a0', 0.5), 0, -0.07, 0.07, 0.4, 0, 0);
    hold(armR, kb);
  } else if (o === 'developer') {
    kBody.add(sph(0.13, 14, 10), top, 0, SHOULDER_Y + 0.0, -0.11, 0, 0, 0, 1.2, 0.7, 0.9); // hood bunched at the back
    kBody.add(new THREE.TorusGeometry(0.095, 0.02, 8, 18), colour('#14181f', 0.4), 0, SHOULDER_Y + 0.02, 0.0, Math.PI / 2.2, 0, 0);
    for (const sx of [-1, 1]) kBody.add(cyl(0.04, 0.04, 0.035, 12), colour('#ff5a1f', 0.4), sx * 0.1, SHOULDER_Y - 0.06, 0.04, 0, 0, Math.PI / 2);
    kBody.add(box(0.2, 0.09, 0.012), colour('#264653', 0.9), 0, HIP_Y + 0.28, FZ + 0.01); // kangaroo pocket
    glasses('#14181f');
    const kl = kit();
    kl.add(box(0.3, 0.02, 0.21), colour('#c9ced6', 0.3), 0, 0.02, 0.06);
    kl.add(new THREE.CircleGeometry(0.025, 10), basic('#58b26a'), 0, 0.032, 0.06, -Math.PI / 2);
    hold(armL, kl);
  } else if (o === 'business') {
    shirtFront('#c0392b');
    const kb = kit();
    kb.add(box(0.32, 0.23, 0.08), colour('#6b4226', 0.5), 0, -0.12, 0.02);
    kb.add(box(0.12, 0.025, 0.03), colour('#e8c25a', 0.3), 0, -0.01, 0.06);
    kb.add(new THREE.TorusGeometry(0.04, 0.006, 6, 12, Math.PI), colour('#3a2a1a', 0.5), 0, 0, 0.0, 0, 0, 0);
    hold(armR, kb);
  } else if (o === 'marketer') {
    const cc = colour('#ffffff', 0.7);
    kH.add(cap(0.133, 0.5), cc, 0, 0.12, -0.012, -0.3, 0, 0, 1.02, 1.1, 1.1);
    kH.add(box(0.13, 0.012, 0.1), cc, 0, 0.17, 0.14, 0.12, 0, 0);
    kBody.add(cyl(0.025, 0.025, 0.012, 10), colour('#e8553d'), 0, SHOULDER_Y - 0.06, FZ + 0.02, Math.PI / 2, 0, 0);
    const km = kit();
    const mp = colour('#e8553d', 0.4);
    km.add(cyl(0.03, 0.03, 0.08, 10), colour('#33363f'), 0, -0.01, 0.04, -1.1, 0, 0);
    km.add(cyl(0.11, 0.04, 0.2, 14), mp, 0, 0.05, 0.14, -1.1, 0, 0);
    km.add(new THREE.TorusGeometry(0.11, 0.01, 6, 16), colour('#f2d252', 0.4), 0, 0.1, 0.24, -1.1 + Math.PI / 2, 0, 0);
    hold(armR, km);
  } else if (o === 'analyst') {
    shirtFront();
    kBody.add(box(0.27, 0.36, 0.014), colour('#3b6a8f', 0.8), 0, HIP_Y + 0.46, FZ + 0.016);
    for (const sx of [-1, 1]) kBody.add(box(0.05, 0.12, 0.014), colour('#3b6a8f', 0.8), sx * 0.06, SHOULDER_Y - 0.02, FZ + 0.012, 0, 0, sx * 0.5);
    glasses();
    const kc = kit();
    kc.add(box(0.2, 0.28, 0.02), colour('#9b6a3f', 0.6), 0, -0.04, 0.07);
    kc.add(box(0.17, 0.24, 0.008), colour('#ffffff', 0.9), 0, -0.04, 0.083);
    kc.add(box(0.1, 0.014, 0.01), colour('#3b6a8f'), 0, 0.03, 0.09);
    kc.add(box(0.025, 0.09, 0.01), colour('#58b26a'), -0.04, -0.08, 0.09);
    kc.add(box(0.025, 0.13, 0.01), colour('#e8553d'), 0.0, -0.06, 0.09);
    hold(armL, kc);
  } else if (o === 'writer') {
    const bean = colour('#d9578f', 0.9);
    kH.add(sph(0.138, 18, 10, ), bean, 0, 0.13, 0, 0, 0, 0, 1.03, 0.78, 1.08);
    kH.add(cyl(0.136, 0.136, 0.035, 18), colour('#b83b72', 0.9), 0, 0.1, 0, 0, 0, 0, 1.03, 1, 1.08);
    kH.add(sph(0.032, 8, 6), colour('#f4f1ea'), 0, 0.235, 0);
    kBody.add(new THREE.TorusGeometry(0.085, 0.03, 8, 18), colour('#f2a33a', 0.9), 0, SHOULDER_Y + 0.0, 0.0, Math.PI / 2, 0, 0, 1.2, 1.1, 1);
    kBody.add(box(0.05, 0.2, 0.02), colour('#f2a33a', 0.9), 0.04, SHOULDER_Y - 0.12, FZ);
    kH.add(cyl(0.005, 0.005, 0.12), colour('#f2d252'), 0.125, 0.12, 0.02, 0.2, 0, 0.15);
    const kn = kit();
    kn.add(box(0.18, 0.24, 0.035), colour('#e8553d', 0.6), 0, -0.04, 0.07);
    kn.add(box(0.025, 0.24, 0.04), colour('#7a2f20'), -0.075, -0.04, 0.07);
    hold(armL, kn);
  } else if (o === 'tester') {
    const hat = colour('#f2d252', 0.6);
    kH.add(cap(0.138, 0.52), hat, 0, 0.12, -0.012, -0.25, 0, 0, 1.02, 1.1, 1.1);
    kH.add(box(0.1, 0.04, 0.2), hat, 0, 0.225, 0.0);
    kH.add(box(0.27, 0.012, 0.07), hat, 0, 0.125, 0.12);
    // hi-vis vest with reflective stripes
    kBody.add(box(0.36 * b.sw, 0.4, 0.04), colour('#ffb52a', 0.7), 0, HIP_Y + 0.42, FZ - 0.0);
    kBody.add(box(0.37 * b.sw, 0.04, 0.045), colour('#e9edf2', 0.3), 0, HIP_Y + 0.34, FZ + 0.002);
    kBody.add(box(0.37 * b.sw, 0.04, 0.045), colour('#e9edf2', 0.3), 0, HIP_Y + 0.5, FZ + 0.002);
    const kg = kit();
    kg.add(new THREE.TorusGeometry(0.08, 0.012, 8, 18), colour('#33363f', 0.4), 0, 0.02, 0.1);
    kg.add(new THREE.CircleGeometry(0.075, 16), basic('#bfe6ff', 0.55), 0, 0.02, 0.1);
    kg.add(cyl(0.012, 0.012, 0.14), colour('#33363f'), 0, -0.08, 0.07, 0.3, 0, 0);
    hold(armR, kg);
  } else if (o === 'hacker') {
    const hood = colour('#1c1c24', 0.9);
    kH.add(sph(0.15, 18, 12), hood, 0, 0.12, -0.03, 0, 0, 0, 1.02, 1.12, 1.05);
    kH.add(sph(0.095, 14, 10), skin, 0, 0.09, 0.07, 0, 0, 0, 1.15, 1.35, 1.0);
    glasses('#39ff88');
    kBody.add(box(0.2, 0.014, 0.012), basic('#39ff88'), 0, HIP_Y + 0.4, FZ + 0.012);
    const kl = kit();
    kl.add(box(0.3, 0.02, 0.2), colour('#2a2a35', 0.4), 0, 0.02, 0.06);
    kl.add(new THREE.CircleGeometry(0.025, 10), basic('#39ff88'), 0, 0.032, 0.06, -Math.PI / 2);
    hold(armL, kl);
  } else if (o === 'investor') {
    shirtFront('#e8c25a');
    const hat = colour('#1d1d2b', 0.7);
    kH.add(cyl(0.1, 0.11, 0.17, 18), hat, 0, 0.31, 0);
    kH.add(cyl(0.17, 0.17, 0.014, 22), hat, 0, 0.225, 0);
    kH.add(cyl(0.104, 0.104, 0.03, 18), colour('#e8c25a', 0.4), 0, 0.245, 0);
    kH.add(new THREE.TorusGeometry(0.03, 0.004, 6, 16), colour('#e8c25a', 0.3), 0.045, 0.115, 0.123);
    kH.add(cyl(0.001, 0.001, 0.12), colour('#e8c25a', 0.3), 0.045, 0.045, 0.123);
    const kc = kit();
    kc.add(cyl(0.07, 0.07, 0.014, 20), colour('#e8c25a', 0.25, '#e8c25a'), 0, 0.02, 0.09, Math.PI / 2, 0, 0);
    hold(armR, kc);
  } else if (o === 'strategist') {
    glasses('#7b5fd1');
    kBody.add(box(0.1, 0.3, 0.01), colour('#f4f1ea', 0.8), 0, HIP_Y + 0.5, FZ + 0.004);
    for (const sx of [-1, 1]) kBody.add(box(0.07, 0.34, 0.012), top, sx * 0.075, HIP_Y + 0.5, FZ + 0.006, 0, 0, sx * -0.12);
    kBody.add(box(0.045, 0.03, 0.014), colour('#7b5fd1', 0.6), 0.1, HIP_Y + 0.58, FZ + 0.02);
    const kp = kit();
    kp.add(cyl(0.035, 0.035, 0.3, 10), colour('#f4ecd8', 0.8), 0, -0.02, 0.08, 0, 0, Math.PI / 2.6);
    hold(armL, kp);
    const kr = kit();
    kr.add(cyl(0.04, 0.05, 0.12, 10), colour('#33363f', 0.4), 0, 0.0, 0.06);
    kr.add(cyl(0.055, 0.04, 0.04, 10), colour('#33363f', 0.4), 0, 0.08, 0.06);
    hold(armR, kr);
  } else if (o === 'support') {
    const hp = colour('#1f2430', 0.4);
    kH.add(new THREE.TorusGeometry(0.135, 0.011, 8, 24, Math.PI), hp, 0, 0.1, 0);
    for (const sx of [-1, 1]) kH.add(cyl(0.038, 0.038, 0.035, 12), hp, sx * 0.135, 0.09, 0, 0, 0, Math.PI / 2);
    kH.add(cyl(0.005, 0.005, 0.14), hp, -0.115, 0.03, 0.07, 1.0, 0.3, 0);
    kH.add(sph(0.016, 8, 6), colour('#ff5a1f'), -0.09, -0.02, 0.12);
    kBody.add(new THREE.TorusGeometry(0.08, 0.008, 6, 14, Math.PI), colour('#ff5a1f'), 0, SHOULDER_Y - 0.01, FZ - 0.01, 0, 0, Math.PI);
    kBody.add(box(0.075, 0.1, 0.012), colour('#ffffff', 0.5), 0.07, HIP_Y + 0.46, FZ + 0.015);
    kBody.add(box(0.075, 0.016, 0.014), colour('#ff5a1f'), 0.07, HIP_Y + 0.5, FZ + 0.016);
  } else if (o === 'security') {
    const cc = colour('#1f2a44', 0.7);
    kH.add(cap(0.136, 0.5), cc, 0, 0.12, -0.012, -0.3, 0, 0, 1.02, 1.1, 1.1);
    kH.add(box(0.15, 0.012, 0.11), colour('#14141a'), 0, 0.17, 0.14, 0.12, 0, 0);
    kH.add(cyl(0.024, 0.024, 0.01, 6), colour('#e8c25a', 0.3), 0, 0.2, 0.135, Math.PI / 2.4, 0, 0);
    kBody.add(cyl(0.03, 0.03, 0.01, 5), colour('#e8c25a', 0.3), 0.085, HIP_Y + 0.55, FZ + 0.012, Math.PI / 2, 0, 0);
    kBody.add(box(0.37 * b.hw, 0.045, 0.2), colour('#14141a', 0.5), 0, HIP_Y + 0.14, 0);
    kBody.add(box(0.05, 0.09, 0.04), colour('#14141a', 0.5), -0.17, HIP_Y + 0.14, 0.02);
    kBody.add(box(0.045, 0.1, 0.03), colour('#33363f', 0.4), -0.15 * b.sw, SHOULDER_Y - 0.06, FZ - 0.03);
  } else if (o === 'mascot') {
    const wm = colour('#ff5a1f', 0.6);
    const rim = colour('#fff1d6', 0.8);
    for (const sx of [-1, 1]) {
      kBody.add(sph(1, 14, 8), wm, sx * 0.3, SHOULDER_Y - 0.1, -0.16, 0.2, sx * 0.5, sx * 0.4, 0.3, 0.26, 0.02);
      kBody.add(sph(1, 14, 8), rim, sx * 0.3, SHOULDER_Y - 0.1, -0.172, 0.2, sx * 0.5, sx * 0.4, 0.32, 0.28, 0.015);
      kBody.add(sph(1, 12, 8), colour('#ffb02e', 0.6), sx * 0.24, HIP_Y + 0.42, -0.16, -0.2, sx * 0.4, -sx * 0.5, 0.18, 0.16, 0.02);
      kH.add(cyl(0.006, 0.006, 0.2), colour('#3a2a22'), sx * 0.06, 0.3, 0.02, 0, 0, -sx * 0.4);
      kH.add(sph(0.022, 8, 6), colour('#ffb02e', 0.4, '#ffb02e'), sx * 0.14, 0.4, 0.02);
    }
    kH.add(new THREE.TorusGeometry(0.125, 0.009, 6, 20, Math.PI), colour('#3a2a22'), 0, 0.12, 0);
  } else if (o === 'courier') {
    const cc = colour('#e8553d', 0.8);
    kH.add(cap(0.133, 0.5), cc, 0, 0.12, -0.012, -0.3, 0, 0, 1.02, 1.1, 1.1);
    kH.add(box(0.12, 0.012, 0.1), cc, 0, 0.16, -0.14, -0.1, 0, 0);
    kBody.add(box(0.32, 0.3, 0.26), colour('#c79a62', 0.8), 0, HIP_Y + 0.4, FZ + 0.15);
    kBody.add(box(0.045, 0.31, 0.265), colour('#f4ecd8', 0.8), 0, HIP_Y + 0.4, FZ + 0.15);
    kBody.add(box(0.26, 0.2, 0.03), colour('#33363f', 0.6), 0, HIP_Y + 0.5, -0.14); // bag on the back
  }

  attach(kH, headG);
  attach(kT, torsoG, shadow);

  // ---- tag, bubble ----
  let tag: THREE.Sprite | null = null;
  let bubble: THREE.Sprite | null = null;
  let bubbleLeft = 0;
  const drop = (s: THREE.Sprite | null) => {
    if (!s) return;
    root.remove(s);
    (s.material as THREE.SpriteMaterial).map?.dispose();
    s.material.dispose();
  };
  const TAG_Y = 1.98;
  let tagH = 0.3;
  const setLabel = (text: string, color = '#1b1a21', ttl?: string, ttlColor?: string) => {
    drop(tag);
    tagH = ttl ? 0.4 : 0.26;
    tag = makeTag(text, color, ttl, ttlColor, tagH);
    tag.position.y = TAG_Y;
    root.add(tag);
  };
  const say = (text: string, seconds = 5) => {
    drop(bubble);
    bubble = makeBubble(text);
    bubble.position.y = TAG_Y + tagH + 0.04;
    root.add(bubble);
    bubbleLeft = seconds;
  };
  if (label) setLabel(label, '#1b1a21', title, titleColor);

  // ---- animation ----
  let t = Math.random() * 10;
  let seated = false;
  let waving = 0;
  let sit = 0;
  let turn: { x: number; z: number } | null = null;
  const carrying = o === 'courier';
  const update = (dt: number, speed: number) => {
    t += dt;
    sit += ((seated ? 1 : 0) - sit) * Math.min(1, dt * 10);
    const walk = Math.min(1, speed / 3) * (1 - sit);
    const f = Math.min(11, 4 + speed * 1.25);
    const ph = Math.sin(t * f);
    const ph2 = Math.sin(t * f + Math.PI);
    const swing = ph * 0.62 * walk;
    const swing2 = ph2 * 0.62 * walk;
    legL.hip.rotation.x = swing * (1 - sit) - 1.5 * sit;
    legR.hip.rotation.x = swing2 * (1 - sit) - 1.5 * sit;
    legL.knee.rotation.x = Math.max(0, -ph) * 0.95 * walk + 1.5 * sit;
    legR.knee.rotation.x = Math.max(0, -ph2) * 0.95 * walk + 1.5 * sit;
    if (carrying) {
      armL.sh.rotation.x = -1.0;
      armR.sh.rotation.x = -1.0;
      armL.el.rotation.x = -0.5;
      armR.el.rotation.x = -0.5;
    } else {
      armL.sh.rotation.x = swing2 * 0.9 * (1 - sit) - 0.45 * sit;
      armR.sh.rotation.x = swing * 0.9 * (1 - sit) - 0.45 * sit;
      armL.el.rotation.x = -0.18 - Math.max(0, ph) * 0.5 * walk - 0.95 * sit;
      armR.el.rotation.x = -0.18 - Math.max(0, -ph) * 0.5 * walk - 0.95 * sit;
    }
    armL.sh.rotation.z = 0.06 + sit * 0.06;
    armR.sh.rotation.z = -0.06 - sit * 0.06;
    if (bubble) {
      bubbleLeft -= dt;
      if (bubbleLeft <= 0) {
        drop(bubble);
        bubble = null;
      }
    }
    if (waving > 0) {
      waving -= dt;
      armR.sh.rotation.x = Math.PI - 0.35;
      armR.sh.rotation.z = -0.25 + Math.sin(t * 13) * 0.3;
      armR.el.rotation.x = -0.4 + Math.sin(t * 13) * 0.25;
    }
    body.position.y = Math.abs(Math.sin(t * f)) * 0.035 * walk - SEAT_DROP * sit;
    body.rotation.x = sit * 0.05;
    torsoG.scale.y = 1 + Math.sin(t * 1.8) * 0.01;
    headG.rotation.y = Math.sin(t * 0.7) * 0.12 * (walk > 0.1 ? 0.3 : 1);
    headG.rotation.x = Math.sin(t * 0.9) * 0.03;
    if (turn && speed < 0.1) {
      const target = Math.atan2(turn.x - root.position.x, turn.z - root.position.z);
      let d = target - root.rotation.y;
      d = Math.atan2(Math.sin(d), Math.cos(d));
      root.rotation.y += d * Math.min(1, dt * 6);
      if (Math.abs(d) < 0.02) turn = null;
    }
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
    faceTowards: (x, z) => {
      turn = { x, z };
    },
    dispose: () => {
      for (const m of mats) m.dispose();
      root.traverse((x) => {
        const m = x as THREE.Mesh;
        if (m.geometry) m.geometry.dispose();
      });
      drop(tag);
      drop(bubble);
    },
  };
}
