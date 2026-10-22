// Where each store stands. A main avenue runs east-west through a central plaza; more avenues are added north and
// south as the city grows, each with stores on both sides facing the road. Pure maths, so it is testable.

export const STORE_W = 12;
export const STORE_D = 9;
export const SLOT_X = 15;
export const AVENUE_GAP = 52;
export const PLAZA_HALF = 12;
export const ROAD_HALF = 5;
export const MAX_STORES = 96;

export interface Slot {
  index: number;
  x: number;
  z: number;
  /** Rotation about Y so the store's local +z (its door side) faces the road. */
  rotY: number;
  /** World position of the doorstep, on the sidewalk. */
  doorX: number;
  doorZ: number;
  avenue: number;
}

const PER_SIDE = 4; // stores per side of the plaza, per row

/** Avenue number n sits at z = offset(n) * AVENUE_GAP, alternating 0, +1, -1, +2, -2 ... */
export function avenueZ(n: number): number {
  const k = Math.ceil(n / 2);
  return (n % 2 === 1 ? k : -k) * AVENUE_GAP;
}

export function layoutStores(count: number): Slot[] {
  const n = Math.max(0, Math.min(count, MAX_STORES));
  const slots: Slot[] = [];
  // 16 slots per avenue: 4 on each side of the plaza, on the north row and the south row.
  const order: { side: -1 | 1; row: -1 | 1; i: number }[] = [];
  for (let i = 0; i < PER_SIDE; i++) for (const row of [1, -1] as const) for (const side of [-1, 1] as const) order.push({ side, row, i });
  for (let k = 0; k < n; k++) {
    const avenue = Math.floor(k / order.length);
    const o = order[k % order.length];
    const cz = avenue === 0 ? 0 : avenueZ(avenue);
    const x = o.side * (PLAZA_HALF + 2 + STORE_W / 2 + o.i * SLOT_X);
    const frontage = ROAD_HALF + 3 + STORE_D / 2;
    // row +1 is the south side of the road (positive z) and faces north (-z); row -1 the opposite.
    const z = cz + o.row * frontage;
    const rotY = o.row === 1 ? Math.PI : 0;
    const door = o.row * (ROAD_HALF + 1.4);
    slots.push({ index: k, x, z, rotY, doorX: x, doorZ: cz + door, avenue });
  }
  return slots;
}

export interface Box {
  x: number;
  z: number;
  hw: number;
  hd: number;
}

/** Collision boxes (axis aligned) for every store. */
export function storeBoxes(slots: Slot[]): Box[] {
  return slots.map((s) => ({ x: s.x, z: s.z, hw: STORE_W / 2, hd: STORE_D / 2 }));
}

/** Pushes a circle out of the boxes. Returns the corrected position. */
export function resolve(px: number, pz: number, radius: number, boxes: Box[]): { x: number; z: number } {
  let x = px;
  let z = pz;
  for (const b of boxes) {
    const cx = Math.max(b.x - b.hw, Math.min(x, b.x + b.hw));
    const cz = Math.max(b.z - b.hd, Math.min(z, b.z + b.hd));
    const dx = x - cx;
    const dz = z - cz;
    const d2 = dx * dx + dz * dz;
    if (d2 < radius * radius) {
      if (d2 > 1e-9) {
        const d = Math.sqrt(d2);
        x = cx + (dx / d) * radius;
        z = cz + (dz / d) * radius;
      } else {
        // The centre is inside the box: leave by the nearest side.
        const l = x - (b.x - b.hw);
        const r = b.x + b.hw - x;
        const t = z - (b.z - b.hd);
        const bt = b.z + b.hd - z;
        const m = Math.min(l, r, t, bt);
        if (m === l) x = b.x - b.hw - radius;
        else if (m === r) x = b.x + b.hw + radius;
        else if (m === t) z = b.z - b.hd - radius;
        else z = b.z + b.hd + radius;
      }
    }
  }
  return { x, z };
}

export function cityExtent(slots: Slot[]): { minX: number; maxX: number; minZ: number; maxZ: number } {
  const avenues = Math.max(1, ...slots.map((s) => s.avenue + 1));
  let minZ = -30;
  let maxZ = 30;
  for (let a = 0; a < avenues; a++) {
    minZ = Math.min(minZ, avenueZ(a) - 30);
    maxZ = Math.max(maxZ, avenueZ(a) + 30);
  }
  const maxX = PLAZA_HALF + 2 + STORE_W + (PER_SIDE - 1) * SLOT_X + 12;
  return { minX: -maxX, maxX, minZ, maxZ };
}
