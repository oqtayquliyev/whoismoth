// Inside a store: a warm, tall room; a round table with a chair per seat (3 to 5, more if allowed); the client; a main project board; five role boards
// (who is hired and how their tasks stand, or "looking for" if the seat is open); a task board and the company logo in 3D.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { CityStore } from '@/lib/city/types.ts';
import { ROLES, money } from '@/lib/roles.ts';
import { lookFor } from '@/lib/city/look.ts';
import { outfitForRole } from '@/lib/city/outfits.ts';
import { createLogo3D, type Logo3D } from './logo.ts';
import { createMoth, type Moth } from './moth.ts';
import { createCharacter, makeLabel, type Character } from './character.ts';

export const ROOM_W = 22;
export const ROOM_D = 14;
export const ROOM_H = 8.6;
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
  /** The client's settings desk. The glowing arrow above it shows only to the client. */
  settings: { pos: THREE.Vector3; showArrow(v: boolean): void };
  spawn: THREE.Vector3;
  people: Character[];
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
  /** Circles the player cannot walk through: the table. */
  blockers: { x: number; z: number; r: number }[];
  /** People who have asked the client for a seat: they stand by the door with a speech bubble. */
  setRequests(list: { id: string; seatId: string; name: string; role: string }[]): void;
  /** Fresh tasks / seat statuses (from the polling route) redraw the boards. */
  refresh(next: CityStore): void;
  /** Sitting down at the table for a meeting: a first-person view from your chair, with the project flow in the middle. */
  meeting: {
    /** Sit at the client's chair ('client') or at the chair of seat `index`. Returns the eye point and what it looks at. */
    sit(who: 'client' | number): { eye: THREE.Vector3; target: THREE.Vector3 };
    stand(): void;
    active(): boolean;
    /** Light up the chairs of the people who are talking right now (by handle). */
    speaking(handles: Set<string>): void;
  };
  update(t: number, dt: number): void;
  dispose(): void;
}

function wrapText(g: CanvasRenderingContext2D, text: string, width: number, maxLines: number): string[] {
  const words = text.split(/\s+/).filter(Boolean);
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

const STATUS_TEXT: Record<string, [string, string]> = {
  taken: ['WORKING', '#2f7ae5'],
  submitted: ['HANDED IN', '#8a5cf0'],
  revision: ['REVISING', '#e08a1a'],
  approved: ['APPROVED', '#1d9a4a'],
  rejected: ['NOT ACCEPTED', '#c23a3a'],
};
const TASK_MARK: Record<string, [string, string]> = { todo: ['○', '#8a8f99'], doing: ['◐', '#2f7ae5'], review: ['◑', '#8a5cf0'], done: ['●', '#1d9a4a'] };

function dueText(iso: string | null, now = Date.now()): string {
  if (!iso) return '';
  const ms = new Date(iso).getTime() - now;
  if (!Number.isFinite(ms)) return '';
  if (ms < 0) return 'overdue';
  const h = ms / 3_600_000;
  return h < 1 ? `${Math.max(1, Math.round(ms / 60000))}m left` : h < 48 ? `${Math.round(h)}h left` : `${Math.round(h / 24)}d left`;
}

function canvasMesh(w: number, h: number, px: number, draw: (g: CanvasRenderingContext2D, W: number, H: number) => void): { mesh: THREE.Mesh; redraw: (fn?: typeof draw) => void } {
  const c = document.createElement('canvas');
  c.width = Math.round(w * px);
  c.height = Math.round(h * px);
  const g = c.getContext('2d')!;
  draw(g, c.width, c.height);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
  return {
    mesh,
    redraw(fn) {
      g.clearRect(0, 0, c.width, c.height);
      (fn ?? draw)(g, c.width, c.height);
      tex.needsUpdate = true;
    },
  };
}

/** The big board: the name, the question, the money, and small print about timing and the product. */
function drawMain(g: CanvasRenderingContext2D, W: number, H: number, store: CityStore) {
  g.fillStyle = '#fffaf1';
  g.fillRect(0, 0, W, H);
  g.fillStyle = '#e8553d';
  g.fillRect(0, 0, W, 16);
  const pad = 44;
  g.textBaseline = 'alphabetic';
  g.textAlign = 'left';
  g.fillStyle = '#1b1a21';
  let size = 84;
  g.font = `800 ${size}px Inter, system-ui, sans-serif`;
  while (g.measureText(store.name).width > W * 0.62 && size > 44) {
    size -= 4;
    g.font = `800 ${size}px Inter, system-ui, sans-serif`;
  }
  g.fillText(store.name, pad, 40 + size);
  // money, right
  g.textAlign = 'right';
  g.fillStyle = '#2f8f4a';
  g.font = '800 64px Inter, system-ui, sans-serif';
  g.fillText(money(store.poolCents), W - pad, 40 + 64);
  g.fillStyle = '#6a6672';
  g.font = '600 26px Inter, system-ui, sans-serif';
  g.fillText('ON THE TABLE', W - pad, 40 + 64 + 34);
  // the question
  g.textAlign = 'left';
  let y = 40 + size + 56;
  g.fillStyle = '#6a6672';
  g.font = '700 28px Inter, system-ui, sans-serif';
  g.fillText('THE CLIENT IS ASKING', pad, y);
  y += 54;
  g.fillStyle = '#1b1a21';
  g.font = '700 46px Inter, system-ui, sans-serif';
  for (const l of wrapText(g, store.question || store.tagline || store.name, W - pad * 2, 3)) {
    g.fillText(l, pad, y);
    y += 56;
  }
  // small print along the bottom
  const facts: string[] = [];
  const left = dueText(store.deadline);
  if (left) facts.push(`⏱ ${left}`);
  if (store.stage) facts.push(`Stage: ${store.stage}`);
  if (store.audience) facts.push(`For: ${store.audience}`);
  if (store.host) facts.push(store.host);
  facts.push(store.category);
  g.fillStyle = 'rgba(27,26,33,0.07)';
  g.fillRect(pad, H - 110, W - pad * 2, 2);
  g.fillStyle = '#4a4752';
  g.font = '600 26px Inter, system-ui, sans-serif';
  let fx = pad;
  let fy = H - 66;
  for (const f of facts) {
    const w = g.measureText(f).width + 34;
    if (fx + w > W - pad) {
      fx = pad;
      fy += 36;
    }
    g.fillText(f, fx, fy);
    fx += w;
  }
  if (store.brief) {
    g.fillStyle = '#7a7684';
    g.font = '500 22px Inter, system-ui, sans-serif';
    g.fillText(wrapText(g, store.brief, W - pad * 2, 1)[0] ?? '', pad, H - 18);
  }
}

/** One role's board: hired person + status + their tasks, or "looking for" when nobody sits there yet. */
function drawRole(g: CanvasRenderingContext2D, W: number, H: number, store: CityStore, seat: CityStore['seats'][number]) {
  const role = ROLES[seat.role];
  const color = role?.color ?? '#888';
  g.fillStyle = '#fffaf1';
  g.fillRect(0, 0, W, H);
  g.fillStyle = color;
  g.fillRect(0, 0, W, 64);
  g.fillStyle = '#ffffff';
  g.textAlign = 'left';
  g.textBaseline = 'middle';
  g.font = '800 34px Inter, system-ui, sans-serif';
  g.fillText((role?.name ?? seat.role).toUpperCase(), 22, 34);
  g.textAlign = 'right';
  g.font = '700 28px Inter, system-ui, sans-serif';
  g.fillText(`Step ${seat.step}`, W - 22, 34);
  g.textBaseline = 'alphabetic';
  g.textAlign = 'left';
  const pad = 22;
  let y = 64;
  const tasks = store.tasks.filter((t) => t.seatId === seat.id).slice(0, seat.status === 'open' ? 2 : 4);
  if (seat.status === 'open') {
    g.fillStyle = '#c2410c';
    g.font = '800 40px Inter, system-ui, sans-serif';
    y += 56;
    g.fillText('LOOKING FOR', pad, y);
    y += 46;
    g.fillStyle = '#1b1a21';
    g.font = '800 40px Inter, system-ui, sans-serif';
    g.fillText(`a ${role?.name ?? seat.role}`, pad, y);
    y += 14;
    // an empty chair outline
    g.strokeStyle = color;
    g.setLineDash([10, 8]);
    g.lineWidth = 4;
    g.beginPath();
    g.roundRect(W - 98, 120, 66, 84, 14);
    g.stroke();
    g.setLineDash([]);
    y += 36;
    g.fillStyle = '#2f8f4a';
    g.font = '800 34px Inter, system-ui, sans-serif';
    g.fillText(`${money(seat.cents)} for the take`, pad, y);
    y += 34;
    g.fillStyle = '#6a6672';
    g.font = '500 25px Inter, system-ui, sans-serif';
    for (const l of wrapText(g, seat.criteria || role?.asks || '', W - pad * 2, 3)) {
      g.fillText(l, pad, y);
      y += 31;
    }
  } else {
    const who = seat.name ?? `Anonymous ${role?.name ?? ''}`;
    g.fillStyle = '#1b1a21';
    g.font = '800 38px Inter, system-ui, sans-serif';
    y += 50;
    g.fillText(wrapText(g, who, W - pad * 2, 1)[0] ?? who, pad, y);
    const [label, col] = STATUS_TEXT[seat.status] ?? ['SEATED', '#888'];
    y += 14;
    g.fillStyle = col;
    g.beginPath();
    g.roundRect(pad, y, g.measureText(label).width + 120, 40, 20);
    g.fill();
    g.fillStyle = '#ffffff';
    g.font = '800 24px Inter, system-ui, sans-serif';
    g.textBaseline = 'middle';
    g.fillText(label, pad + 18, y + 21);
    g.textBaseline = 'alphabetic';
    const hold = seat.status === 'taken' ? dueText(seat.holdEnds) : '';
    if (hold) {
      g.fillStyle = '#6a6672';
      g.font = '600 25px Inter, system-ui, sans-serif';
      g.textAlign = 'right';
      g.fillText(`⏱ ${hold}`, W - pad, y + 28);
      g.textAlign = 'left';
    }
    y += 52;
  }
  // this seat's tasks, small
  g.fillStyle = 'rgba(27,26,33,0.08)';
  g.fillRect(pad, y + 6, W - pad * 2, 2);
  y += 38;
  if (!tasks.length) {
    g.fillStyle = '#9a96a2';
    g.font = '500 25px Inter, system-ui, sans-serif';
    g.fillText(seat.status === 'open' ? 'Tasks start when someone sits.' : 'No extra tasks yet.', pad, y);
  }
  for (const t of tasks) {
    const [mark, col] = TASK_MARK[t.status] ?? ['○', '#888'];
    g.fillStyle = col;
    g.font = '700 26px Inter, system-ui, sans-serif';
    g.fillText(mark, pad, y);
    g.fillStyle = '#1b1a21';
    g.font = '600 25px Inter, system-ui, sans-serif';
    const d = t.status === 'done' ? '' : dueText(t.due);
    const room = W - pad * 2 - 40 - (d ? g.measureText(d).width + 10 : 0);
    g.fillText(wrapText(g, t.title, room, 1)[0] ?? t.title, pad + 36, y);
    if (d) {
      g.fillStyle = d === 'overdue' ? '#c23a3a' : '#6a6672';
      g.textAlign = 'right';
      g.fillText(d, W - pad, y);
      g.textAlign = 'left';
    }
    y += 36;
  }
}

/** A small overview of every task for the product. */
function drawTasks(g: CanvasRenderingContext2D, W: number, H: number, store: CityStore) {
  g.fillStyle = '#fffaf1';
  g.fillRect(0, 0, W, H);
  g.fillStyle = '#3b5bdb';
  g.fillRect(0, 0, W, 64);
  g.fillStyle = '#fff';
  g.textBaseline = 'middle';
  g.font = '800 34px Inter, system-ui, sans-serif';
  g.fillText('TASK BOARD', 22, 34);
  g.textAlign = 'right';
  const done = store.tasks.filter((t) => t.status === 'done').length;
  g.font = '700 28px Inter, system-ui, sans-serif';
  g.fillText(`${done}/${store.tasks.length} done`, W - 22, 34);
  g.textAlign = 'left';
  g.textBaseline = 'alphabetic';
  let y = 112;
  if (!store.tasks.length) {
    g.fillStyle = '#9a96a2';
    g.font = '500 24px Inter, system-ui, sans-serif';
    g.fillText('No extra tasks yet.', 22, y);
    g.fillText('The client can add some on the website.', 22, y + 34);
    return;
  }
  for (const t of store.tasks.slice(0, 7)) {
    const [mark, col] = TASK_MARK[t.status] ?? ['○', '#888'];
    g.fillStyle = col;
    g.font = '700 28px Inter, system-ui, sans-serif';
    g.fillText(mark, 22, y);
    g.fillStyle = '#1b1a21';
    g.font = '600 23px Inter, system-ui, sans-serif';
    const seat = store.seats.find((x) => x.id === t.seatId);
    const tag = seat ? (ROLES[seat.role]?.name ?? '') : 'Unassigned';
    const d = t.status === 'done' ? '' : dueText(t.due);
    const right = [tag, d].filter(Boolean).join(' · ');
    g.font = '600 20px Inter, system-ui, sans-serif';
    const rw = g.measureText(right).width;
    g.font = '600 23px Inter, system-ui, sans-serif';
    g.fillText(wrapText(g, t.title, W - 22 * 2 - 40 - rw - 12, 1)[0] ?? t.title, 62, y);
    g.fillStyle = '#6a6672';
    g.font = '600 20px Inter, system-ui, sans-serif';
    g.textAlign = 'right';
    g.fillText(right, W - 22, y);
    g.textAlign = 'left';
    y += 38;
  }
  if (store.tasks.length > 7) {
    g.fillStyle = '#6a6672';
    g.font = '600 20px Inter, system-ui, sans-serif';
    g.fillText(`+${store.tasks.length - 7} more`, 22, y);
  }
}

function frame(mesh: THREE.Mesh, w: number, h: number, color = '#6b4423'): THREE.Group {
  const g = new THREE.Group();
  const f = new THREE.Mesh(new RoundedBoxGeometry(w + 0.28, h + 0.28, 0.14, 2, 0.05), std(color, 0.6));
  f.position.z = -0.06;
  mesh.position.z = 0.03;
  g.add(f, mesh);
  return g;
}

export function buildInterior(initial: CityStore): Interior {
  let store = initial;
  const root = new THREE.Group();
  root.position.copy(INTERIOR_OFFSET);
  const people: Character[] = [];

  // floor, walls
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(ROOM_W, ROOM_D), std('#b98a5a', 0.75));
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  root.add(floor);
  const lineMat = new THREE.MeshBasicMaterial({ color: '#a47849' });
  for (let i = -ROOM_D / 2 + 1; i < ROOM_D / 2; i += 1) {
    const l = new THREE.Mesh(new THREE.PlaneGeometry(ROOM_W, 0.025), lineMat);
    l.rotation.x = -Math.PI / 2;
    l.position.set(0, 0.005, i);
    root.add(l);
  }
  const rug = new THREE.Mesh(new THREE.CircleGeometry(4.2, 48), std('#e8d9bf', 1));
  rug.rotation.x = -Math.PI / 2;
  rug.position.set(0, 0.012, -0.5);
  rug.receiveShadow = true;
  root.add(rug);

  const wallMat = std('#f2e7d3', 0.95);
  const H = ROOM_H;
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
  // a warm wooden dado along the side walls and a skirting board at the back
  for (const sx of [-1, 1]) {
    const dado = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.0, ROOM_D), std('#c9a27a', 0.8));
    dado.position.set(sx * (ROOM_W / 2 - 0.04), 0.5, 0);
    root.add(dado);
  }
  const skirt = new THREE.Mesh(new THREE.BoxGeometry(ROOM_W, 0.3, 0.1), std('#fff'));
  skirt.position.set(0, 0.15, -ROOM_D / 2 + 0.05);
  root.add(skirt);

  // ---- boards on the back wall ----
  const wallZ = -ROOM_D / 2 + 0.12;
  const PX = 160;
  const main = canvasMesh(8.2, 2.9, PX, (g, W, Hh) => drawMain(g, W, Hh, store));
  const mainFrame = frame(main.mesh, 8.2, 2.9);
  mainFrame.position.set(0, 6.7, wallZ);
  root.add(mainFrame);
  const tasksB = canvasMesh(4.2, 2.9, PX, (g, W, Hh) => drawTasks(g, W, Hh, store));
  const tasksFrame = frame(tasksB.mesh, 4.2, 2.9);
  tasksFrame.position.set(7.6, 6.7, wallZ);
  root.add(tasksFrame);
  const roleBoards: { redraw: (fn?: (g: CanvasRenderingContext2D, W: number, H: number) => void) => void; idx: number }[] = [];
  const seatCount = Math.min(5, store.seats.length);
  for (let i = 0; i < seatCount; i++) {
    const x = (i - (seatCount - 1) / 2) * 4.2;
    const rb = canvasMesh(3.8, 2.5, 180, (g, W, Hh) => store.seats[i] && drawRole(g, W, Hh, store, store.seats[i]));
    const fr = frame(rb.mesh, 3.8, 2.5, ROLES[store.seats[i].role]?.color ?? '#6b4423');
    fr.position.set(x, 3.85, wallZ);
    root.add(fr);
    roleBoards.push({ redraw: rb.redraw, idx: i });
  }

  // the company logo, big and in 3D, beside the main board
  const logo3d: Logo3D = createLogo3D(store, 2.8);
  const logoBase = new THREE.Vector3(-7.6, 6.7, -ROOM_D / 2 + 0.9);
  logo3d.group.position.copy(logoBase);
  logo3d.setNight(0.15);
  root.add(logo3d.group);

  // door (exit) on the front wall
  const doorFrame = new THREE.Mesh(new RoundedBoxGeometry(2, 3.2, 0.15, 2, 0.05), std('#7a4a2a', 0.6));
  doorFrame.position.set(0, 1.6, ROOM_D / 2 - 0.05);
  root.add(doorFrame);
  const exitLbl = makeLabel('Exit to street', '#fff', 'rgba(60,60,70,0.85)', 44);
  exitLbl.position.set(0, 3.6, ROOM_D / 2 - 0.3);
  exitLbl.scale.multiplyScalar(1.6);
  root.add(exitLbl);

  // the client's settings desk: a small console with a screen, and a bobbing glowing arrow (shown to the client only)
  const SDX = 8.6;
  const SDZ = -3.6;
  const deskMat = std('#3b4252', 0.5);
  const desk = new THREE.Mesh(new RoundedBoxGeometry(1.8, 1.0, 0.8, 2, 0.05), deskMat);
  desk.position.set(SDX, 0.5, SDZ);
  root.add(desk);
  const screenMat = new THREE.MeshStandardMaterial({ color: '#0f2a3a', emissive: '#37c8ff', emissiveIntensity: 0.9, roughness: 0.3 });
  const screen = new THREE.Mesh(new RoundedBoxGeometry(1.5, 0.9, 0.08, 2, 0.03), screenMat);
  screen.position.set(SDX, 1.5, SDZ - 0.2);
  screen.rotation.x = -0.12;
  root.add(screen);
  const sLbl = makeLabel('⚙ Room settings', '#fff', 'rgba(40,60,90,0.92)', 44);
  sLbl.position.set(SDX, 2.45, SDZ - 0.2);
  sLbl.scale.multiplyScalar(1.3);
  root.add(sLbl);
  const arrowMat = new THREE.MeshStandardMaterial({ color: '#ffd23f', emissive: '#ffb300', emissiveIntensity: 1.6, roughness: 0.4 });
  const arrow = new THREE.Group();
  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.34, 0.6, 4), arrowMat);
  tip.rotation.x = Math.PI; // points down at the desk
  const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.55, 0.2), arrowMat);
  shaft.position.y = 0.5;
  arrow.add(tip, shaft);
  const arrowGlow = new THREE.PointLight('#ffc43a', 4, 4.5);
  arrowGlow.position.y = 0.2;
  arrow.add(arrowGlow);
  arrow.position.set(SDX, 3.3, SDZ - 0.2);
  arrow.visible = false;
  root.add(arrow);

  // windows on the side walls
  const glass = new THREE.MeshStandardMaterial({ color: '#bfe3f7', emissive: '#bfe3f7', emissiveIntensity: 0.5 });
  for (const sx of [-1, 1]) {
    for (const z of [-3.2, 3.2]) {
      const w = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 2.2), glass);
      w.position.set(sx * (ROOM_W / 2 - 0.02), 3.0, z);
      w.rotation.y = -sx * Math.PI / 2;
      root.add(w);
      const fr = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.12, 2.5), std('#8a5a38'));
      fr.position.set(sx * (ROOM_W / 2 - 0.05), 4.15, z);
      root.add(fr);
    }
  }

  // plants for atmosphere
  const plant = (x: number, z: number) => {
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.24, 0.5, 12), std('#c4703f'));
    pot.position.set(x, 0.25, z);
    const leaves = new THREE.Mesh(new THREE.IcosahedronGeometry(0.6, 1), std('#4f9a58', 0.9));
    leaves.position.set(x, 1.05, z);
    leaves.castShadow = true;
    root.add(pot, leaves);
  };
  const PXc = ROOM_W / 2 - 1.2;
  plant(-PXc, -ROOM_D / 2 + 1.2);
  plant(PXc, -ROOM_D / 2 + 1.2);
  plant(-PXc, ROOM_D / 2 - 1.2);
  plant(PXc, ROOM_D / 2 - 1.2);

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
  const seatsShown = Math.min(store.seats.length, 11);
  const SLOTS = Math.max(6, seatsShown + 1); // every seat plus the client's own chair
  const slotAngle = (i: number) => Math.PI * 0.5 + (i / SLOTS) * Math.PI * 2 + Math.PI / SLOTS;
  const chairs: THREE.Group[] = [];
  const chairLocal: { x: number; z: number; dir: number }[] = [];
  const seatChars = new Map<number, Character>();
  const makeChair = (x: number, z: number, dir: number) => {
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
    chairs.push(chair);
  };
  // a ring on the floor under each chair that glows while that person is talking in the meeting
  const talkRings = new Map<string, THREE.Mesh>();
  const addTalkRing = (handle: string | null, x: number, z: number) => {
    if (!handle) return;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.05, 8, 28), new THREE.MeshBasicMaterial({ color: '#5be37d' }));
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(x, 0.07, z);
    ring.visible = false;
    root.add(ring);
    talkRings.set(handle, ring);
  };
  store.seats.slice(0, seatsShown).forEach((seat, i) => {
    const ang = slotAngle(i);
    const R = SLOTS > 6 ? 2.5 + (SLOTS - 6) * 0.22 : 2.5;
    const x = Math.cos(ang) * R;
    const z = TZ + Math.sin(ang) * R;
    const dir = Math.atan2(-x, -(z - TZ));
    makeChair(x, z, dir);
    chairLocal[i] = { x, z, dir };
    addTalkRing(seat.handle, x, z);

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
      badge.scale.multiplyScalar(1.05);
      root.add(badge);
      spot.badge = badge;
    } else {
      const who = seat.name ?? `Anonymous ${role?.name ?? ''}`;
      const approved = seat.status === 'approved';
      const ch = createCharacter({ ...lookFor(seat.handle ?? `${store.slug}:${i}`), outfit: outfitForRole(seat.role) }, `${who}${approved ? ' ✓' : ''}`, role?.name, color);
      ch.setSeated(true);
      ch.group.position.set(x, 0, z);
      ch.group.rotation.y = dir;
      root.add(ch.group);
      people.push(ch);
      seatChars.set(i, ch);
    }
    spots.push(spot);
  });

  // the client, standing near the table
  const creator = createCharacter({ ...lookFor(store.ownerHandle || store.slug), outfit: 'business' }, store.ownerName, 'Client', '#e8553d');
  const cpos = new THREE.Vector3(-4.6, 0, 2.2);
  creator.group.position.copy(cpos);
  creator.group.rotation.y = Math.atan2(2, -3.5);
  root.add(creator.group);
  people.push(creator);
  creator.say(store.state === 'open' ? 'Pick a seat!' : store.state === 'soon' ? 'Opening soon' : 'We are closed', 6);

  // visitors who asked for a seat wait by the door with a speech bubble
  const visitors = new Map<string, { ch: Character; seatId: string; role: string; name: string }>();
  const placeVisitors = () => {
    let i = 0;
    for (const v of visitors.values()) {
      v.ch.group.position.set(5.4 + i * 1.1, 0, 2.6 - i * 0.3);
      v.ch.faceTowards(cpos.x, cpos.z);
      i++;
    }
  };

  // the client's own chair (the sixth place at the table), empty until somebody sits down for a meeting
  {
    const ang = slotAngle(5);
    const x = Math.cos(ang) * 2.5;
    const z = TZ + Math.sin(ang) * 2.5;
    const dir = Math.atan2(-x, -(z - TZ));
    makeChair(x, z, dir);
    chairLocal[5] = { x, z, dir };
    addTalkRing(store.ownerHandle || null, x, z);
  }

  // a hanging lamp over the table; in a meeting it is the only warm light
  const lampMat = new THREE.MeshStandardMaterial({ color: '#ffe2a8', emissive: '#ffb347', emissiveIntensity: 0.9, roughness: 0.4 });
  const lampShade = new THREE.Mesh(new THREE.ConeGeometry(0.7, 0.45, 16, 1, true), new THREE.MeshStandardMaterial({ color: '#2f6b4f', roughness: 0.6, side: THREE.DoubleSide }));
  lampShade.position.set(0, 4.1, TZ);
  const lampBulb = new THREE.Mesh(new THREE.SphereGeometry(0.17, 12, 8), lampMat);
  lampBulb.position.set(0, 3.9, TZ);
  const lampCord = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 3.8, 5), std('#222'));
  lampCord.position.set(0, 6.2, TZ);
  const tableLight = new THREE.PointLight('#ffc27a', 0, 16, 1.6);
  tableLight.position.set(0, 3.5, TZ);
  root.add(lampShade, lampBulb, lampCord, tableLight);

  // the project flow, standing in the middle of the table as five cards, one per step
  const flow = new THREE.Group();
  flow.visible = false;
  root.add(flow);
  const flowTex: THREE.CanvasTexture[] = [];
  const drawCard = (seat: CityStoreSeat, idx: number): THREE.CanvasTexture => {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 360;
    const g = c.getContext('2d')!;
    const role = ROLES[seat.role];
    const color = role?.color ?? '#888';
    g.fillStyle = '#fbf3e2';
    g.beginPath();
    g.roundRect(0, 0, 256, 360, 18);
    g.fill();
    g.fillStyle = color;
    g.beginPath();
    g.roundRect(0, 0, 256, 92, [18, 18, 0, 0]);
    g.fill();
    g.fillStyle = '#ffffff';
    g.font = '700 26px system-ui, sans-serif';
    g.textAlign = 'left';
    g.fillText(`STEP ${seat.step || idx + 1}`, 18, 36);
    g.font = '800 34px system-ui, sans-serif';
    g.fillText(role?.name ?? seat.role, 18, 76);
    g.fillStyle = '#1b1a21';
    g.font = '700 30px system-ui, sans-serif';
    const who = seat.status === 'open' ? 'Open seat' : seat.name ?? 'Anonymous';
    g.font = '600 22px system-ui, sans-serif';
    g.fillStyle = '#6b6560';
    g.fillText(seat.status === 'open' ? 'Waiting for' : 'Working: ', 18, 134);
    g.fillStyle = '#1b1a21';
    g.font = '800 30px system-ui, sans-serif';
    const lines = wrapText(g, who, 220, 2);
    lines.forEach((l, k) => g.fillText(l, 18, 176 + k * 36));
    g.fillStyle = '#1b1a21';
    g.font = '800 40px system-ui, sans-serif';
    g.fillText(money(seat.cents), 18, 262);
    const [label, col] = seat.status === 'open' ? ['OPEN', '#7a746c'] : STATUS_TEXT[seat.status] ?? [seat.status.toUpperCase(), '#7a746c'];
    g.fillStyle = col;
    g.beginPath();
    g.roundRect(18, 290, 220, 46, 14);
    g.fill();
    g.fillStyle = '#ffffff';
    g.font = '800 24px system-ui, sans-serif';
    g.textAlign = 'center';
    g.fillText(label, 128, 322);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    flowTex.push(t);
    return t;
  };
  const buildFlow = () => {
    for (const ch of [...flow.children]) {
      flow.remove(ch);
      (ch as THREE.Mesh).geometry?.dispose();
      const m = (ch as THREE.Mesh).material as THREE.Material | undefined;
      m?.dispose();
    }
    flowTex.splice(0).forEach((t) => t.dispose());
    const n = Math.min(5, store.seats.length);
    const W = 0.38;
    const gap = 0.05;
    const total = n * W + (n - 1) * gap;
    const rail = new THREE.Mesh(new RoundedBoxGeometry(total + 0.2, 0.05, 0.3, 2, 0.02), std('#5b3a21', 0.6));
    rail.position.set(0, 1.1, 0);
    flow.add(rail);
    store.seats.slice(0, n).forEach((seat, i) => {
      const x = -total / 2 + W / 2 + i * (W + gap);
      const card = new THREE.Mesh(new THREE.PlaneGeometry(W, W * 1.4), new THREE.MeshBasicMaterial({ map: drawCard(seat, i), transparent: true }));
      card.position.set(x, 1.1 + 0.25, 0);
      card.rotation.x = -0.5;
      flow.add(card);
      if (i < n - 1) {
        const arrow = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.1, 3), new THREE.MeshBasicMaterial({ color: '#ffd23f' }));
        arrow.position.set(x + (W + gap) / 2, 1.16, 0.06);
        arrow.rotation.z = -Math.PI / 2;
        flow.add(arrow);
      }
    });
  };
  let meetingOn = false;
  let hidden: Character | null = null;
  const meeting: Interior['meeting'] = {
    sit(who) {
      const slot = who === 'client' ? 5 : who;
      const c = chairLocal[slot];
      meetingOn = true;
      // the client always takes the sixth chair; you see the table from your own chair and your own body is hidden
      const cc = chairLocal[5];
      creator.group.position.set(cc.x, 0, cc.z);
      creator.group.rotation.y = cc.dir;
      creator.setSeated(true);
      hidden = who === 'client' ? creator : (seatChars.get(slot) ?? null);
      if (hidden) hidden.group.visible = false;
      // everybody turns to look at the person who just sat down
      for (const [i, ch] of seatChars) if (ch !== hidden) ch.faceTowards(c.x, c.z), void i;
      creator.faceTowards(c.x, c.z);
      for (const sp of spots) {
        if (sp.badge) sp.badge.visible = false;
        if (sp.ring) sp.ring.visible = false;
      }
      for (const v of visitors.values()) v.ch.group.visible = false;
      // the flow faces the viewer
      const vx = c.x;
      const vz = c.z - TZ;
      flow.position.set(vx / 2.5 * 0.7, 0, TZ + vz / 2.5 * 0.7);
      flow.rotation.y = Math.atan2(vx, vz);
      buildFlow();
      flow.visible = true;
      pot.visible = false;
      potLbl.visible = false;
      tableLight.intensity = 26;
      const eye = new THREE.Vector3(c.x * 1.12, 1.62, TZ + (c.z - TZ) * 1.12).add(INTERIOR_OFFSET);
      const target = new THREE.Vector3(0, 1.15, TZ).add(INTERIOR_OFFSET);
      return { eye, target };
    },
    stand() {
      meetingOn = false;
      if (hidden) hidden.group.visible = true;
      hidden = null;
      for (const [i, ch] of seatChars) ch.group.rotation.y = chairLocal[i].dir;
      for (const sp of spots) {
        if (sp.badge) sp.badge.visible = true;
        if (sp.ring) sp.ring.visible = true;
      }
      for (const v of visitors.values()) v.ch.group.visible = true;
      creator.setSeated(false);
      creator.group.position.copy(cpos);
      creator.group.rotation.y = Math.atan2(2, -3.5);
      flow.visible = false;
      pot.visible = true;
      potLbl.visible = true;
      tableLight.intensity = 0;
      for (const r of talkRings.values()) r.visible = false;
    },
    active: () => meetingOn,
    speaking(handles) {
      for (const [h, r] of talkRings) r.visible = meetingOn && handles.has(h);
    },
  };

  const moth: Moth = createMoth();
  moth.group.scale.setScalar(0.55);
  root.add(moth.group);

  const half = { x: ROOM_W / 2 - 0.6, z: ROOM_D / 2 - 0.6 };
  let nextWave = 2;
  let nextSay = 3;
  return {
    group: root,
    spots,
    creator: { pos: cpos.clone().add(INTERIOR_OFFSET), character: creator },
    exit: new THREE.Vector3(0, 0, ROOM_D / 2 - 1.1).add(INTERIOR_OFFSET),
    settings: {
      pos: new THREE.Vector3(SDX, 0, SDZ).add(INTERIOR_OFFSET),
      showArrow(v) {
        arrow.visible = v;
      },
    },
    spawn: new THREE.Vector3(0, 0, ROOM_D / 2 - 3.2).add(INTERIOR_OFFSET),
    people,
    meeting,
    bounds: { minX: INTERIOR_OFFSET.x - half.x, maxX: INTERIOR_OFFSET.x + half.x, minZ: -half.z, maxZ: half.z },
    blockers: [
      { x: INTERIOR_OFFSET.x, z: TZ, r: 1.95 },
      { x: INTERIOR_OFFSET.x + SDX, z: SDZ, r: 0.95 },
      { x: INTERIOR_OFFSET.x - PXc, z: -ROOM_D / 2 + 1.2, r: 0.5 },
      { x: INTERIOR_OFFSET.x + PXc, z: -ROOM_D / 2 + 1.2, r: 0.5 },
      { x: INTERIOR_OFFSET.x - PXc, z: ROOM_D / 2 - 1.2, r: 0.5 },
      { x: INTERIOR_OFFSET.x + PXc, z: ROOM_D / 2 - 1.2, r: 0.5 },
    ],
    setRequests(list) {
      const ids = new Set(list.map((r) => r.id));
      for (const [id, v] of visitors) {
        if (ids.has(id)) continue;
        root.remove(v.ch.group);
        v.ch.dispose();
        visitors.delete(id);
      }
      for (const r of list.slice(0, 5)) {
        if (visitors.has(r.id)) continue;
        const roleName = ROLES[r.role as keyof typeof ROLES]?.name ?? r.role;
        const ch = createCharacter({ ...lookFor(`${r.name}|${r.id}`), outfit: outfitForRole(r.role as keyof typeof ROLES) }, r.name, roleName, ROLES[r.role as keyof typeof ROLES]?.color);
        ch.say(`May I take the ${roleName} seat?`, 3600);
        root.add(ch.group);
        visitors.set(r.id, { ch, seatId: r.seatId, role: r.role, name: r.name });
      }
      placeVisitors();
    },
    refresh(next) {
      store = next;
      if (meetingOn) buildFlow();
      main.redraw((g, W, Hh) => drawMain(g, W, Hh, store));
      tasksB.redraw((g, W, Hh) => drawTasks(g, W, Hh, store));
      for (const rb of roleBoards) {
        const seat = store.seats[rb.idx];
        if (seat) rb.redraw((g, W, Hh) => drawRole(g, W, Hh, store, seat));
      }
    },
    update(t, dt) {
      for (const p of people) p.update(dt, 0);
      for (const v of visitors.values()) v.ch.update(dt, 0);
      logo3d.update(t);
      if (arrow.visible) {
        arrow.position.y = 3.3 + Math.sin(t * 3) * 0.22;
        arrow.rotation.y = t * 1.6;
        arrowMat.emissiveIntensity = 1.3 + Math.sin(t * 4) * 0.5;
      }
      logo3d.group.position.y = logoBase.y + Math.sin(t * 1.2) * 0.12;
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
      nextSay -= dt;
      if (nextSay < 0) {
        nextSay = 9;
        const v = [...visitors.values()][0];
        if (v) creator.say(`${v.name} wants the ${ROLES[v.role as keyof typeof ROLES]?.name ?? 'seat'}`, 5);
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
      logo3d.dispose();
      flowTex.forEach((t) => t.dispose());
      for (const p of people) p.dispose();
      for (const v of visitors.values()) v.ch.dispose();
    },
  };
}
