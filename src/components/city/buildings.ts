// One building per store. The shape follows the category, so you can tell a bank from a studio from an arcade
// at a glance. Everything is merged per material (see kit.ts) and each store stays inside its 12 x 9 footprint.
import * as THREE from 'three';
import type { CityStore } from '@/lib/city/types.ts';
import { ROLES } from '@/lib/roles.ts';
import { STORE_W, STORE_D, type Slot } from '@/lib/city/layout.ts';
import { hash } from '@/lib/city/look.ts';
import { Kit, mat, disposeGroup } from './kit.ts';
import { drawMark, createLogo3D } from './logo.ts';

export const TOY = ['#ff6b4a', '#ffb02e', '#2fc4b2', '#4a8df0', '#9b6bff', '#ff5fa2', '#5bd16a', '#ffd84a'];
const WALLS = ['#d9a37c', '#c98563', '#e6c9a0', '#efe2c6', '#b7c9d6', '#e2b89a', '#cfd8c4', '#d68f6e'];
const DIM_WALL = '#e4e0d8';

export type Archetype = 'shop' | 'tower' | 'lab' | 'studio' | 'office' | 'megaphone' | 'mall' | 'bank' | 'clinic' | 'library' | 'cafe' | 'arcade';

export function archetypeFor(category: string): Archetype {
  switch (category) {
    case 'AI':
      return 'lab';
    case 'Developer tools':
      return 'tower';
    case 'Design tools':
      return 'studio';
    case 'Productivity':
      return 'office';
    case 'Marketing':
      return 'megaphone';
    case 'Sales':
    case 'E-commerce':
      return 'mall';
    case 'Finance':
      return 'bank';
    case 'Health':
      return 'clinic';
    case 'Education':
      return 'library';
    case 'Consumer':
      return 'cafe';
    case 'Games':
      return 'arcade';
    default:
      return 'shop';
  }
}

interface Colors {
  wall: string;
  p1: string;
  p2: string;
  p3: string;
  dim: boolean;
}
interface Result {
  /** Top of the roof where the billboard stands, and how far forward. */
  signY: number;
  signZ: number;
  spin?: THREE.Object3D[];
}
type Builder = (k: Kit, c: Colors, W: number, D: number) => Result;

const Y0 = 0.25;
const M = (c: string, r = 0.55) => mat(c, r);
const glow = (c: string, i = 0.9) => mat(c, 0.4, c, i);
const WHITE = '#fbf8f1';
const STONE = '#d7d2c6';

/** A door, a step and a canopy: every store gets one in the same place so you know where to walk. */
function entrance(k: Kit, c: Colors, D: number, canopyY = 3.55) {
  const z = D / 2;
  k.box(2.3, 3.4, 0.3, M('#fff7e8', 0.8), 0, Y0 + 1.7, z + 0.02, 0.05);
  k.box(1.8, 3.0, 0.3, M(c.dim ? '#8a857d' : '#7a4a2a', 0.6), 0, Y0 + 1.5, z + 0.1, 0.06);
  k.sphere(0.09, M('#ffd36a', 0.3), 0.55, Y0 + 1.5, z + 0.3, 1, 1, 1, 8);
  k.box(4.2, 0.28, 2.3, M(c.p1, 0.8), 0, Y0 + canopyY, z + 0.95, 0.1);
  k.box(4.2, 0.12, 0.3, M(WHITE, 0.8), 0, Y0 + canopyY - 0.12, z + 2.0, 0.04);
  k.box(3.2, 0.2, 1.6, M(STONE, 0.9), 0, Y0 + 0.1, z + 1.0, 0.05);
}

function flowers(k: Kit, c: Colors, D: number, xs: number[]) {
  const z = D / 2 + 0.55;
  for (const x of xs) {
    k.box(2.2, 0.4, 0.55, M('#a8683a'), x, Y0 + 0.55, z, 0.08);
    for (let i = 0; i < 5; i++) k.sphere(0.2, M([c.p1, c.p2, '#fff', c.p3, '#ff7aa8'][i % 5], 0.8), x - 0.8 + i * 0.4, Y0 + 0.9, z, 1, 1, 1, 8);
    k.sphere(0.3, M('#4f9a58', 0.9), x - 1.0, Y0 + 0.85, z - 0.1, 1.2, 0.8, 1, 8);
    k.sphere(0.3, M('#4f9a58', 0.9), x + 1.0, Y0 + 0.85, z - 0.1, 1.2, 0.8, 1, 8);
  }
}

const roofSlab = (k: Kit, w: number, d: number, y: number, color: string, z = 0) => k.box(w + 0.6, 0.35, d + 0.6, M(color, 0.7), 0, y, z, 0.1);

const shop: Builder = (k, c, W, D) => {
  const H = 4.6;
  k.wall(W - 0.8, H, D - 0.6, c.wall, 0, Y0 + H / 2, 0);
  roofSlab(k, W - 0.8, D - 0.6, Y0 + H + 0.15, c.p2);
  const n = 6;
  const aw = (W - 1.6) / n;
  for (let i = 0; i < n; i++) k.box(aw, 0.25, 2.3, M(i % 2 ? WHITE : c.p1, 0.85), -(W - 1.6) / 2 + aw * (i + 0.5), Y0 + 3.7, D / 2 + 1.0, 0.05);
  entrance(k, c, D, 3.0);
  flowers(k, c, D, [-3.9, 3.9]);
  // roof lantern
  k.box(2.4, 1.0, 2.4, M(c.p3, 0.6), -3, Y0 + H + 0.9, -1.5, 0.15);
  return { signY: Y0 + H + 0.35, signZ: D / 2 - 1.2 };
};

const tower: Builder = (k, c, W, D) => {
  const h1 = 6;
  k.wall(8.8, h1, 7.2, c.wall, 0, Y0 + h1 / 2, -0.3);
  k.box(9.4, 0.4, 7.8, M(c.p1, 0.5), 0, Y0 + h1 + 0.2, -0.3, 0.1);
  k.wall(6.6, 4.2, 5.4, c.wall, 0, Y0 + h1 + 0.4 + 2.1, -0.9);
  k.box(7.2, 0.4, 6.0, M(c.p2, 0.5), 0, Y0 + h1 + 4.6 + 0.2, -0.9, 0.1);
  k.wall(4.2, 3.0, 3.8, c.wall, 0, Y0 + h1 + 5.0 + 1.5, -1.3);
  k.box(4.8, 0.3, 4.4, M(c.p3, 0.5), 0, Y0 + h1 + 8.0 + 0.15, -1.3, 0.1);
  k.cyl(0.08, 0.14, 3.6, M('#8a8f99', 0.3), 0, Y0 + h1 + 8.3 + 1.8, -1.3, 8);
  k.sphere(0.24, glow('#ff4a4a', 1.4), 0, Y0 + h1 + 8.3 + 3.7, -1.3, 1, 1, 1, 8);
  // neon band and a screen on the front
  k.box(8.9, 0.16, 7.3, glow(c.p3, 1.0), 0, Y0 + 1.1, -0.3, 0.02);
  k.box(5.2, 1.2, 0.16, glow('#5be3ff', 0.55), 0, Y0 + h1 - 1.3, 3.35, 0.1);
  k.box(2.3, 3.4, 0.3, M('#fff7e8', 0.8), 0, Y0 + 1.7, D / 2 - 0.9, 0.05);
  k.box(1.8, 3.0, 0.3, M(c.dim ? '#8a857d' : '#2a3140', 0.4), 0, Y0 + 1.5, D / 2 - 0.82, 0.06);
  k.box(4.2, 0.28, 2.0, M(c.p1, 0.8), 0, Y0 + 3.4, D / 2 + 0.1, 0.1);
  k.box(3.2, 0.2, 1.6, M(STONE, 0.9), 0, Y0 + 0.1, D / 2 + 0.1, 0.05);
  return { signY: Y0 + h1 + 0.4, signZ: 3.4 };
};

const lab: Builder = (k, c, W, D) => {
  const r = 4.3;
  const wallM = M(c.dim ? DIM_WALL : WHITE, 0.45);
  k.cyl(r, r, 3.6, wallM, 0, Y0 + 1.8, -0.2, 32);
  k.cyl(r + 0.1, r + 0.1, 1.2, M('#6fd6ff', 0.2), 0, Y0 + 2.4, -0.2, 32);
  k.cyl(r - 0.4, r - 0.4, 2.6, wallM, 0, Y0 + 3.6 + 1.3, -0.2, 32);
  k.cyl(r - 0.35, r - 0.35, 0.9, M('#6fd6ff', 0.2), 0, Y0 + 5.8, -0.2, 32);
  k.cyl(r, r, 0.4, M(c.p1, 0.4), 0, Y0 + 3.7, -0.2, 32);
  k.torus(r + 0.05, 0.16, glow(c.p3, 1.1), 0, Y0 + 6.5, -0.2);
  k.sphere(2.2, M('#bfeaff', 0.1), 0, Y0 + 8.0, -0.2, 1, 1, 1, 24);
  k.sphere(1.0, glow(c.p1, 1.2), 0, Y0 + 8.0, -0.2, 1, 1, 1, 14);
  k.torus(2.9, 0.1, glow('#ffffff', 0.9), 0, Y0 + 8.0, -0.2, Math.PI / 2.4, 0.4, 0);
  entrance(k, c, D, 3.1);
  return { signY: Y0 + 6.6, signZ: 3.2 };
};

const studio: Builder = (k, c, W, D) => {
  const H = 4.2;
  k.wall(W - 0.8, H, D - 0.6, c.wall, 0, Y0 + H / 2, 0);
  roofSlab(k, W - 0.8, D - 0.6, Y0 + H + 0.15, WHITE);
  k.sphere(4.2, M(c.p1, 0.35), 0, Y0 + H + 0.3, -0.7, 1.15, 0.78, 0.95, 28);
  // paint blobs on the dome
  const dots = [c.p2, c.p3, '#ffffff', c.p2, c.p3, '#ffffff', c.p2];
  dots.forEach((col, i) => {
    const a = (i / dots.length) * Math.PI * 1.4 - 0.7;
    k.sphere(0.55, M(col, 0.3), Math.sin(a) * 3.9, Y0 + H + 0.9 + Math.cos(a) * 1.9 * (i % 2 ? 1 : 0.7), -0.4 + Math.cos(a) * 1.2, 1, 1, 0.4, 10);
  });
  // giant brush
  k.cyl(0.14, 0.14, 4.2, M('#c79a62'), 4.6, Y0 + H + 2.3, -2.2, 8, 0, 0, -0.5);
  k.cyl(0.26, 0.2, 0.9, M('#c9ced6', 0.3), 5.5, Y0 + H + 4.1, -2.2, 10, 0, 0, -0.5);
  k.sphere(0.32, M(c.p3, 0.4), 5.7, Y0 + H + 4.7, -2.2, 0.8, 1.4, 0.8, 8);
  entrance(k, c, D, 3.0);
  flowers(k, c, D, [-3.9, 3.9]);
  return { signY: Y0 + H + 0.4, signZ: D / 2 - 0.9 };
};

const office: Builder = (k, c, W, D) => {
  const H = 6.6;
  k.wall(W - 1.0, H, D - 0.8, c.wall, 0, Y0 + H / 2, 0);
  k.box(W - 0.4, 0.45, D - 0.2, M(c.p2, 0.6), 0, Y0 + H + 0.2, 0, 0.1);
  k.box(W - 1.6, 0.25, D - 1.4, M('#5fbf6a', 0.9), 0, Y0 + H + 0.55, 0, 0.05);
  for (const [x, z] of [[-3.5, -1.2], [3.2, -2], [0.5, 0.5]] as const) {
    k.cyl(0.14, 0.18, 0.9, M('#7a5230'), x, Y0 + H + 1.1, z, 6);
    k.sphere(1.1, M('#3f9a55', 0.9), x, Y0 + H + 2.2, z, 1, 1, 1, 10);
  }
  // clock and a big tick
  k.cyl(0.9, 0.9, 0.18, M(WHITE, 0.5), 3.3, Y0 + H - 1.2, D / 2 - 0.35, 24, Math.PI / 2);
  k.torus(0.9, 0.08, M(c.p1), 3.3, Y0 + H - 1.2, D / 2 - 0.25, 0);
  k.box(0.07, 0.6, 0.06, M('#222'), 3.3, Y0 + H - 0.95, D / 2 - 0.2, 0.01);
  k.box(0.5, 0.07, 0.06, M('#222'), 3.55, Y0 + H - 1.2, D / 2 - 0.2, 0.01);
  k.box(0.32, 1.1, 0.14, M('#3fbf6a', 0.5), -3.6, Y0 + 4.4, D / 2 - 0.3, 0.05, 0);
  entrance(k, c, D, 3.0);
  flowers(k, c, D, [-3.9, 3.9]);
  return { signY: Y0 + H + 0.8, signZ: D / 2 - 1.2 };
};

const megaphone: Builder = (k, c, W, D) => {
  const H = 5;
  k.wall(W - 1.6, H, D - 0.8, c.wall, -0.6, Y0 + H / 2, 0);
  roofSlab(k, W - 1.6, D - 0.8, Y0 + H + 0.15, c.p1);
  // the megaphone: a cone on the roof, flaring up and toward the street, with sound waves coming out
  const th = 0.9;
  const ax = [0, Math.cos(th), Math.sin(th)];
  const cx = 2.8;
  const cy = Y0 + H + 3.7;
  const cz = -1.6;
  k.cyl(2.2, 0.7, 4.6, M(c.p1, 0.35), cx, cy, cz, 24, th, 0, 0);
  k.cyl(2.28, 2.28, 0.25, M(c.p2, 0.3), cx, cy + ax[1] * 2.3, cz + ax[2] * 2.3, 24, th, 0, 0);
  k.cyl(0.55, 0.75, 1.3, M('#33363f'), cx, cy - ax[1] * 2.9, cz - ax[2] * 2.9, 12, th, 0, 0);
  for (let i = 1; i <= 3; i++) k.torus(1.0 + i * 0.7, 0.08, glow(c.p3, 0.7), cx, cy + ax[1] * (2.6 + i * 0.9), cz + ax[2] * (2.6 + i * 0.9), th - Math.PI / 2, 0, 0);
  entrance(k, c, D, 3.0);
  flowers(k, c, D, [-3.9]);
  return { signY: Y0 + H + 0.35, signZ: D / 2 - 1.2 };
};

const mall: Builder = (k, c, W, D) => {
  const H = 4.8;
  k.wall(W - 0.4, H, D - 0.4, c.wall, 0, Y0 + H / 2, 0);
  roofSlab(k, W - 0.4, D - 0.4, Y0 + H + 0.15, c.p2);
  const stripe = [c.p1, c.p2, c.p3];
  stripe.forEach((col, i) => k.box(W, 0.42, 0.3, M(col, 0.4), 0, Y0 + 3.2 + i * 0.5, D / 2 - 0.1, 0.06));
  // a shopping bag on the roof
  k.box(2.8, 3.2, 1.2, M(c.p1, 0.5), -3.4, Y0 + H + 2.2, -1.4, 0.2);
  k.torus(0.7, 0.1, M('#ffffff'), -3.4, Y0 + H + 4.0, -1.4, 0, 0, 0);
  k.box(1.6, 0.4, 0.05, M(WHITE, 0.6), -3.4, Y0 + H + 2.2, -0.78, 0.02);
  // glass shopfront
  for (const sx of [-1, 1]) k.box(3.4, 2.3, 0.2, M('#8fd8ff', 0.15), sx * 3.6, Y0 + 1.7, D / 2 - 0.05, 0.05);
  entrance(k, c, D, 3.0);
  return { signY: Y0 + H + 0.35, signZ: D / 2 - 1.2 };
};

const bank: Builder = (k, c, W, D) => {
  const H = 4.8;
  const stone = c.dim ? DIM_WALL : '#f1ead9';
  k.box(W - 1.6, H, D - 1.4, M(stone, 0.8), 0, Y0 + H / 2, -0.4, 0.1);
  k.box(W - 0.8, 0.5, D - 0.4, M(stone, 0.7), 0, Y0 + H + 0.2, -0.1, 0.08);
  k.prism(W - 0.8, 1.9, D - 0.6, M(c.p1, 0.6), 0, Y0 + H + 0.45, -0.1);
  for (let i = 0; i < 6; i++) k.cyl(0.36, 0.4, H - 0.4, M('#fffaf0', 0.5), -4.1 + i * 1.64, Y0 + (H - 0.4) / 2 + 0.2, D / 2 - 0.5, 14);
  k.box(W - 1.0, 0.3, 1.6, M(stone, 0.7), 0, Y0 + 0.25, D / 2 + 0.5, 0.05);
  k.box(W - 2.0, 0.3, 1.2, M(stone, 0.7), 0, Y0 + 0.05, D / 2 + 1.2, 0.05);
  k.box(2.0, 3.0, 0.3, M('#8a5a2a', 0.5), 0, Y0 + 1.5, D / 2 - 0.5, 0.05);
  // gold coin on the roof
  k.cyl(1.5, 1.5, 0.34, glow('#ffc93a', 0.45), 0, Y0 + H + 3.6, -1.4, 28, Math.PI / 2);
  k.torus(1.2, 0.07, M('#b9861a', 0.3), 0, Y0 + H + 3.6, -1.2, 0);
  return { signY: Y0 + H + 0.5, signZ: D / 2 - 1.2 };
};

const clinic: Builder = (k, c, W, D) => {
  const H = 5;
  k.wall(W - 0.8, H, D - 0.6, c.dim ? DIM_WALL : '#d6f4f1', 0, Y0 + H / 2, 0);
  k.box(W - 0.2, 0.4, D, M(WHITE, 0.6), 0, Y0 + H + 0.2, 0, 0.1);
  k.box(1.1, 3.6, 0.8, glow('#ff4a5a', 0.5), 3.6, Y0 + H + 2.2, -1.4, 0.2);
  k.box(3.6, 1.1, 0.8, glow('#ff4a5a', 0.5), 3.6, Y0 + H + 2.2, -1.4, 0.2);
  k.box(W - 1, 0.3, 0.3, M('#2fc4b2', 0.4), 0, Y0 + 3.6, D / 2 - 0.1, 0.05);
  entrance(k, c, D, 3.0);
  flowers(k, c, D, [-3.9, 3.9]);
  return { signY: Y0 + H + 0.4, signZ: D / 2 - 1.2 };
};

const library: Builder = (k, c, W, D) => {
  const H = 4.6;
  const brick = c.dim ? DIM_WALL : '#e8a28a';
  k.wall(W - 1.0, H, D - 0.6, brick, 0, Y0 + H / 2, 0);
  k.box(W - 0.4, 0.4, D - 0.1, M(WHITE, 0.7), 0, Y0 + H + 0.2, 0, 0.08);
  // an open book on the roof
  for (const s of [-1, 1]) {
    k.box(3.8, 0.22, 3.0, M(WHITE, 0.8), s * 2.0, Y0 + H + 1.3, -1.2, 0.04, 0);
    k.add(new THREE.BoxGeometry(3.7, 0.04, 2.9), M('#c9d4e6', 0.9), s * 2.0, Y0 + H + 1.43, -1.2, 0, 0, 0);
  }
  k.box(0.35, 0.5, 3.1, M(c.p1, 0.5), 0, Y0 + H + 0.85, -1.2, 0.05);
  k.cyl(0.03, 0.03, 1.4, M('#aaa'), 3.6, Y0 + H + 1.1, 2.2, 6);
  k.box(0.9, 0.55, 0.04, M(c.p2), 3.95, Y0 + H + 1.5, 2.2, 0.01);
  entrance(k, c, D, 3.0);
  flowers(k, c, D, [-3.9, 3.9]);
  return { signY: Y0 + H + 0.4, signZ: D / 2 - 0.9 };
};

const cafe: Builder = (k, c, W, D) => {
  const H = 4.2;
  k.wall(W - 1.2, H, D - 0.8, c.wall, 0, Y0 + H / 2, 0);
  roofSlab(k, W - 1.2, D - 0.8, Y0 + H + 0.15, c.p2);
  // giant coffee cup
  k.cyl(1.7, 1.2, 2.4, M(WHITE, 0.3), 3.2, Y0 + H + 1.6, -1.4, 24);
  k.cyl(1.55, 1.55, 0.1, M('#6b4226', 0.3), 3.2, Y0 + H + 2.82, -1.4, 24);
  k.torus(0.7, 0.2, M(WHITE, 0.3), 4.85, Y0 + H + 1.7, -1.4, 0, 0, 0);
  for (let i = 0; i < 3; i++) k.sphere(0.4 - i * 0.05, M('#ffffff', 0.9), 3.2 + (i % 2 ? 0.3 : -0.3), Y0 + H + 3.4 + i * 0.7, -1.4, 1, 1, 1, 8);
  // striped awning and chairs
  for (let i = 0; i < 6; i++) k.box((W - 1.6) / 6, 0.25, 2.4, M(i % 2 ? WHITE : c.p1, 0.85), -(W - 1.6) / 2 + ((W - 1.6) / 6) * (i + 0.5), Y0 + 3.55, D / 2 + 1.0, 0.05);
  for (const x of [-4.4, 4.4]) {
    k.cyl(0.55, 0.55, 0.08, M(c.p3), x, Y0 + 0.95, D / 2 + 1.6, 12);
    k.cyl(0.06, 0.06, 0.95, M('#444'), x, Y0 + 0.5, D / 2 + 1.6, 6);
  }
  entrance(k, c, D, 3.0);
  return { signY: Y0 + H + 0.35, signZ: D / 2 - 1.1 };
};

const arcade: Builder = (k, c, W, D) => {
  const r = 4.3;
  k.cyl(r, r + 0.15, 3.4, M(c.dim ? DIM_WALL : '#3b2f7a', 0.5), 0, Y0 + 1.7, -0.2, 32);
  k.torus(r + 0.12, 0.2, glow('#ffc93a', 1.1), 0, Y0 + 2.2, -0.2);
  k.torus(r + 0.12, 0.16, glow(c.p1, 1.1), 0, Y0 + 1.2, -0.2);
  k.cyl(r - 0.8, r - 0.5, 1.2, M('#2c2360', 0.5), 0, Y0 + 4.0, -0.2, 32);
  k.cyl(2.6, 2.6, 0.3, M('#e8e6ff', 0.3), 0, Y0 + 4.75, -0.2, 28);
  entrance(k, c, D, 3.0);
  return { signY: Y0 + 8.9, signZ: 2.6 };
};

const BUILDERS: Record<Archetype, Builder> = { shop, tower, lab, studio, office, megaphone, mall, bank, clinic, library, cafe, arcade };

// ---- the shop sign ----
function wrap(g: CanvasRenderingContext2D, text: string, width: number, maxLines: number): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let line = '';
  for (const w of words) {
    const t = line ? `${line} ${w}` : w;
    if (g.measureText(t).width > width && line) {
      lines.push(line);
      line = w;
    } else line = t;
  }
  if (line) lines.push(line);
  if (lines.length > maxLines) {
    const kept = lines.slice(0, maxLines);
    let last = kept[maxLines - 1];
    while (last.length > 1 && g.measureText(last + '…').width > width) last = last.slice(0, -1);
    kept[maxLines - 1] = last + '…';
    return kept;
  }
  return lines;
}

export const SIGN_W = 9.6;
export const SIGN_H = 3.2;

export function drawSign(c: HTMLCanvasElement, store: CityStore, accent: string, logo: HTMLImageElement | null) {
  const g = c.getContext('2d')!;
  const W = c.width;
  const H = c.height;
  g.clearRect(0, 0, W, H);
  g.fillStyle = '#fffaf1';
  g.beginPath();
  g.roundRect(0, 0, W, H, 26);
  g.fill();
  g.fillStyle = accent;
  g.beginPath();
  g.roundRect(0, 0, W, 22, [26, 26, 0, 0]);
  g.fill();
  // the brand mark (uploaded logo, or a generated one from the store's name and colour)
  const L = H - 74;
  const lx = 28;
  const ly = 40;
  drawMark(g, lx, ly, L, store, logo && logo.naturalWidth ? logo : null);
  // three fixed zones on the right, so nothing can run into anything else:
  // name (top), one line of tagline (middle), seats + status (bottom strip)
  const tx = lx + L + 34;
  const tw = W - tx - 30;
  const stripY = H - 54; // top of the bottom strip
  const zoneTop = 38;
  const zoneH = stripY - zoneTop - 10;
  g.textAlign = 'left';
  g.textBaseline = 'alphabetic';
  const tagText = (store.tagline || store.category).trim();
  let size = 76;
  let nameLines: string[] = [];
  let tagLine = '';
  for (; size >= 36; size -= 4) {
    g.font = `800 ${size}px Inter, system-ui, sans-serif`;
    nameLines = wrap(g, store.name, tw, 2);
    const fits = nameLines.every((l) => g.measureText(l).width <= tw);
    const nameH = nameLines.length * size * 1.02;
    if (fits && nameH + 40 <= zoneH) break;
  }
  g.font = `800 ${size}px Inter, system-ui, sans-serif`;
  nameLines = wrap(g, store.name, tw, 2);
  const nameH = nameLines.length * size * 1.02;
  g.fillStyle = '#1b1a21';
  let y = zoneTop + size * 0.88;
  for (const l of nameLines) {
    g.fillText(l, tx, y);
    y += size * 1.02;
  }
  if (zoneTop + nameH + 36 <= stripY - 6) {
    g.font = '500 32px Inter, system-ui, sans-serif';
    tagLine = wrap(g, tagText, tw, 1)[0] ?? '';
    g.fillStyle = '#6a6672';
    g.fillText(tagLine, tx, zoneTop + nameH + 30);
  }
  // seat lamps and the status, along the bottom strip
  g.fillStyle = 'rgba(27,26,33,0.06)';
  g.fillRect(tx - 6, stripY - 2, tw + 12, 1.5);
  const by = stripY + 26;
  const seats = store.seats.slice(0, 5);
  seats.forEach((s, i) => {
    const col = ROLES[s.role]?.color ?? '#999';
    g.beginPath();
    g.arc(tx + 16 + i * 40, by, 14, 0, Math.PI * 2);
    if (s.status === 'open') {
      g.lineWidth = 5;
      g.strokeStyle = col;
      g.stroke();
    } else {
      g.fillStyle = col;
      g.fill();
    }
  });
  const open = store.seats.filter((s) => s.status === 'open').length;
  const status = store.state === 'open' ? `${open} open` : store.state === 'soon' ? 'Opening soon' : 'Closed';
  g.fillStyle = store.state === 'open' && open ? '#c2410c' : '#6a6672';
  g.font = '800 30px Inter, system-ui, sans-serif';
  g.textAlign = 'right';
  g.fillText(status, W - 30, by + 10);
}

/** A wooden board on two posts beside the door: "Roles needed" and the open roles (or "Fully staffed"). */
function drawRolesBanner(c: HTMLCanvasElement, store: CityStore) {
  const g = c.getContext('2d')!;
  const W = c.width;
  const H = c.height;
  g.clearRect(0, 0, W, H);
  // planks
  const wood = ['#b9824f', '#a9733f', '#c18d58', '#b07a47'];
  for (let i = 0; i < 4; i++) {
    g.fillStyle = wood[i];
    g.fillRect(0, (H / 4) * i, W, H / 4 + 1);
    g.fillStyle = 'rgba(60,30,10,0.35)';
    g.fillRect(0, (H / 4) * i, W, 3);
  }
  g.strokeStyle = '#5b3a1e';
  g.lineWidth = 10;
  g.strokeRect(5, 5, W - 10, H - 10);
  g.fillStyle = '#5b3a1e';
  for (const [x, y] of [[26, 26], [W - 26, 26], [26, H - 26], [W - 26, H - 26]]) {
    g.beginPath();
    g.arc(x, y, 7, 0, Math.PI * 2);
    g.fill();
  }
  const open = store.seats.filter((s) => s.status === 'open');
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillStyle = '#fff4d6';
  g.font = '800 46px Inter, system-ui, sans-serif';
  g.fillText(store.state !== 'open' ? (store.state === 'soon' ? 'OPENING SOON' : 'CLOSED') : open.length ? 'ROLES NEEDED' : 'FULLY STAFFED', W / 2, 52);
  if (store.state === 'open' && open.length) {
    const rows = open.slice(0, 4);
    const rowH = Math.min(46, (H - 110) / rows.length);
    rows.forEach((s, i) => {
      const yy = 100 + i * rowH + rowH / 2;
      g.fillStyle = ROLES[s.role]?.color ?? '#999';
      g.beginPath();
      g.arc(54, yy, 11, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = '#fff4d6';
      g.lineWidth = 3;
      g.stroke();
      g.fillStyle = '#fff4d6';
      g.textAlign = 'left';
      g.font = '700 32px Inter, system-ui, sans-serif';
      g.fillText(ROLES[s.role]?.name ?? s.role, 80, yy);
      g.textAlign = 'right';
      g.font = '600 26px Inter, system-ui, sans-serif';
      g.fillText(`$${Math.round(s.cents / 100)}`, W - 36, yy);
    });
    if (open.length > rows.length) {
      g.textAlign = 'center';
      g.font = '600 24px Inter, system-ui, sans-serif';
      g.fillStyle = '#fff4d6';
      g.fillText(`+${open.length - rows.length} more`, W / 2, H - 20);
    }
  }
}

export interface BuiltStore {
  store: CityStore;
  slot: Slot;
  group: THREE.Group;
  door: THREE.Vector3;
  spin: THREE.Object3D[];
  /** Gentle per-frame motion (the floating 3D logo). */
  tick(t: number): void;
  setNight(n: number): void;
  setLocked(v: boolean): void;
  dispose(): void;
}

export function buildStore(store: CityStore, slot: Slot): BuiltStore {
  const h = hash(`${store.category}|${store.slug}`);
  const dim = store.state !== 'open';
  const colors: Colors = {
    wall: dim ? DIM_WALL : WALLS[h % WALLS.length],
    p1: dim ? '#a8a49c' : TOY[(h >>> 3) % TOY.length],
    p2: dim ? '#bdb9b0' : TOY[(h >>> 6) % TOY.length],
    p3: dim ? '#cfcac2' : TOY[(h >>> 9) % TOY.length],
    dim,
  };
  if (colors.p2 === colors.p1) colors.p2 = TOY[((h >>> 6) + 3) % TOY.length];
  if (colors.p3 === colors.p1 || colors.p3 === colors.p2) colors.p3 = TOY[((h >>> 9) + 5) % TOY.length];
  const arch = archetypeFor(store.category);
  const k = new Kit();
  // pavement pad
  k.box(STORE_W + 1.2, 0.25, STORE_D + 1.2, M('#e3ddd0', 0.9), 0, 0.125, 0, 0.05);
  const res = BUILDERS[arch](k, colors, STORE_W, STORE_D);
  const root = new THREE.Group();
  root.position.set(slot.x, 0, slot.z);
  root.rotation.y = slot.rotY;
  const body = k.build();
  root.add(body);

  // the billboard on the roof
  const canvas = document.createElement('canvas');
  canvas.width = 960;
  canvas.height = 320;
  const accent = colors.dim ? '#a8a49c' : colors.p1;
  drawSign(canvas, store, accent, null);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  (tex.userData as { own?: boolean }).own = true;
  const signMat = new THREE.MeshBasicMaterial({ map: tex, toneMapped: false });
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(SIGN_W, SIGN_H), signMat);
  sign.position.set(0, res.signY + SIGN_H / 2 + 0.7, res.signZ);
  sign.rotation.x = -0.1;
  root.add(sign);
  const back = new THREE.Mesh(new THREE.BoxGeometry(SIGN_W + 0.3, SIGN_H + 0.3, 0.2), mat('#d9d3c7', 0.7));
  back.position.set(0, sign.position.y, res.signZ - 0.14);
  back.rotation.x = -0.1;
  root.add(back);
  for (const sx of [-1, 1]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 1.2, 8), mat('#33363f', 0.5));
    post.position.set(sx * 3.6, res.signY + 0.4, res.signZ - 0.14);
    root.add(post);
  }

  // wooden banner on posts, just left of the door: which roles this store still needs
  const bc = document.createElement('canvas');
  bc.width = 512;
  bc.height = 320;
  drawRolesBanner(bc, store);
  const btex = new THREE.CanvasTexture(bc);
  btex.colorSpace = THREE.SRGBColorSpace;
  btex.anisotropy = 4;
  (btex.userData as { own?: boolean }).own = true;
  const bmat = new THREE.MeshBasicMaterial({ map: btex, toneMapped: false });
  const BW = 2.5;
  const BH = BW * 0.625;
  const bx = -STORE_W / 2 - 1.5;
  const bz = STORE_D / 2 + 1.3;
  const banner = new THREE.Mesh(new THREE.BoxGeometry(BW, BH, 0.1), [mat('#6b4423'), mat('#6b4423'), mat('#6b4423'), mat('#6b4423'), bmat, mat('#6b4423')]);
  banner.position.set(bx, 2.1 + BH / 2, bz);
  root.add(banner);
  for (const sx of [-1, 1]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 3.4, 8), mat('#6b4423', 0.9));
    post.position.set(bx + sx * (BW / 2 - 0.1), 1.7, bz - 0.02);
    root.add(post);
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 6), mat('#6b4423', 0.9));
    cap.position.set(bx + sx * (BW / 2 - 0.1), 3.45, bz - 0.02);
    root.add(cap);
  }

  // the company logo, big and in 3D, floating above the billboard
  const logo3d = createLogo3D(store, 3.2);
  logo3d.group.position.set(0, res.signY + SIGN_H + 3.0, res.signZ);
  const logoBase = logo3d.group.position.y;
  logo3d.setNight(0);
  root.add(logo3d.group);

  // load the logo, if the client uploaded one
  let alive = true;
  if (store.logoUrl) {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      if (!alive) return;
      drawSign(canvas, store, accent, img);
      tex.needsUpdate = true;
    };
    img.src = store.logoUrl;
  }

  // the padlock and tape on a locked door
  const lock = new THREE.Group();
  const lm = mat('#e03a3a', 0.4, '#e03a3a', 0.35);
  const lb = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.6, 0.25), lm);
  const ls = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.06, 8, 16, Math.PI), mat('#c9ced6', 0.3));
  ls.position.y = 0.3;
  lock.add(lb, ls);
  lock.position.set(0, 2.2, STORE_D / 2 + 0.45);
  lock.scale.setScalar(1.5);
  lock.visible = store.locked;
  root.add(lock);
  const tape = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.35, 0.05), mat('#ffd84a', 0.6));
  tape.position.set(0, 1.4, STORE_D / 2 + 0.3);
  tape.rotation.z = 0.25;
  tape.visible = store.locked;
  root.add(tape);

  const spin: THREE.Object3D[] = [];
  if (arch === 'arcade') {
    const ball = new THREE.Mesh(new THREE.IcosahedronGeometry(2.5, 2), new THREE.MeshStandardMaterial({ color: dim ? '#bdb9b0' : '#8aa4ff', roughness: 0.3, metalness: 0.2, flatShading: true, emissive: dim ? '#000000' : '#3a4fb0', emissiveIntensity: 0.4 }));
    ball.position.set(0, 0.25 + 6.9, -0.2);
    ball.castShadow = true;
    root.add(ball);
    spin.push(ball);
  }

  root.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) {
      (o as THREE.Mesh).castShadow = true;
      (o as THREE.Mesh).receiveShadow = true;
    }
  });
  sign.castShadow = false;

  return {
    store,
    slot,
    group: root,
    door: new THREE.Vector3(slot.doorX, 0, slot.doorZ),
    spin,
    tick(t) {
      logo3d.update(t);
      logo3d.group.position.y = logoBase + Math.sin(t * 1.2) * 0.12;
    },
    setNight(n) {
      logo3d.setNight(n);
    },
    setLocked(v) {
      store.locked = v;
      lock.visible = v;
      tape.visible = v;
    },
    dispose() {
      alive = false;
      tex.dispose();
      btex.dispose();
      bmat.dispose();
      logo3d.dispose();
      signMat.dispose();
      disposeGroup(root);
    },
  };
}
