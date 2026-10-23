'use client';
// The walkable marketplace city. three.js scene + React HUD. Single player: other people appear as characters
// built from the real participants of each table. Everyone sees the same sky: the city clock is UTC.
import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import * as THREE from 'three';
import type { AvatarLook, CityStore } from '@/lib/city/types.ts';
import { layoutStores, storeBoxes, resolve, PLAZA_HALF, ROAD_HALF, avenueZ } from '@/lib/city/layout.ts';
import { lookFor, sanitizeLook, rng } from '@/lib/city/look.ts';
import { PLAYER_OUTFITS, OUTFIT_LABEL, outfitForRole, type OutfitKey } from '@/lib/city/outfits.ts';
import { cityHour, clockLabel, dayLabel, skyAt, type Sky } from '@/lib/city/time.ts';
import { ROLES, money } from '@/lib/roles.ts';
import { setDoorLockAction, decideRequestAction } from '@/app/actions/city.ts';
import { createCharacter, type Character } from './character.ts';
import { buildWorld, type World } from './world.ts';
import { startVoice, voiceSupported, type Voice, type VoiceState } from './voice.ts';
import { INTERIOR_OFFSET, buildInterior, type Interior } from './interior.ts';
import { ChatPanel } from './ChatPanel.tsx';
import { AvatarEditor, DealDialog, NpcDialog, type NpcInfo } from './CityPanels.tsx';
import { StatusDialog, PoolDialog, PlayerCard, SettingsDialog, STATUS_COLOR } from './CityExtras.tsx';
import type { Status } from '@/lib/city/status.ts';
import type { RoleKey } from '@/lib/roles.ts';

type Viewer = { name: string; handle: string; status?: Status } | null;
type PlayerInfo = { name: string; handle: string; title: string; status: Status };
type DialogState = null | { kind: 'seat'; seat: CityStore['seats'][number] } | { kind: 'creator' } | { kind: 'npc'; npc: NpcInfo } | { kind: 'pool'; role: RoleKey } | { kind: 'status' } | { kind: 'settings' } | { kind: 'player'; player: PlayerInfo };
type Target =
  | { kind: 'door'; store: number; label: string; blocked: boolean }
  | { kind: 'seat'; seat: CityStore['seats'][number]; label: string }
  | { kind: 'creator'; label: string }
  | { kind: 'table'; label: string }
  | { kind: 'exit'; label: string }
  | { kind: 'portal'; day: string | null; label: string }
  | { kind: 'npc'; npc: NpcInfo; label: string }
  | { kind: 'pool'; role: RoleKey; label: string }
  | { kind: 'settings'; label: string };

export interface CityProps {
  stores: CityStore[];
  viewer: Viewer;
  start?: string;
  /** A seat link: go into that store and open the seat. */
  startSeat?: string;
  /** A place link: stand here in the street (metres). */
  startAt?: { x: number; z: number };
  /** From the website: go into the store and open its chat, or sit down for the team meeting. */
  auto?: 'chat' | 'meet';
  /** The site's own address, used to build links people can share. */
  siteUrl: string;
  day: string;
  today: string;
  prevDay: string | null;
  nextDay: string | null;
  myStores: { slug: string; name: string; day: string }[];
  /** Preview the sky at a given city hour (for screenshots). Normal visitors always see the live city clock. */
  hour?: number;
}

export interface RoomRequest {
  id: string;
  seatId: string;
  role: string;
  name: string;
  status: string;
  mine: boolean;
  note?: string;
  link?: string;
  imageUrl?: string | null;
}

const LOOK_KEY = 'wm_city_look';
const RESUME_KEY = 'wm_city_resume';
const RESUME_MS = 24 * 3600_000;
const PR = 0.42;
const WALK = 3.4;
const RUN = 7.6;

interface Npc {
  ch: Character;
  info: NpcInfo;
  mode: 'stand' | 'walk' | 'patrol' | 'pair';
  speed: number;
  z0: number;
  /** patrol: start angle. */
  a: number;
  r: number;
  /** walkers: the stretch of street they pace, and where in it they start (metres). */
  x0: number;
  len: number;
  phase: number;
  /** pairs: which pair, and which side of the lane (-1 or 1). */
  pair: number;
  side: number;
  say?: string[];
  /** The last thing said, so a line is spoken once. */
  last: string;
}

const TIPS = [
  'Press Q to wave. Press T to chat.',
  'Hold Shift to run!',
  'Doors with a red lock belong to clients who want to work in private.',
  'Every store here is a real table with real money on it.',
  'Keep deals on WhoIsMoth: it is how the money stays safe.',
  'Walk into the glowing portals to visit yesterday’s city.',
];

export default function CityGame({ stores, viewer, start, startSeat, startAt, auto, siteUrl, day, today, prevDay, nextDay, myStores, hour }: CityProps) {
  const router = useRouter();
  const mount = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState<string | null>(null);
  const [inside, setInside] = useState<number | null>(null);
  const [prompt, setPrompt] = useState<Target | null>(null);
  const [dialog, setDialog] = useState<DialogState>(null);
  const [panel, setPanel] = useState<null | 'directory' | 'avatar' | 'help'>('help');
  const [fade, setFade] = useState(false);
  const [q, setQ] = useState('');
  const defaultLook = useMemo(() => lookFor(viewer?.handle ?? 'guest'), [viewer]);
  const [look, setLook] = useState<AvatarLook>(defaultLook);
  const [touch, setTouch] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [locks, setLocks] = useState<Record<string, boolean>>({});
  const [lockBusy, setLockBusy] = useState(false);
  const [now, setNow] = useState(() => new Date());
  const [roomReq, setRoomReq] = useState<{ pending: RoomRequest[]; mine: RoomRequest[]; isOwner: boolean; approveSeats: boolean }>({ pending: [], mine: [], isOwner: false, approveSeats: false });
  const [shareOpen, setShareOpen] = useState(false);
  const [deciding, setDeciding] = useState<string | null>(null);
  const [meet, setMeet] = useState<{ name: string; voice: VoiceState | null; note: string } | null>(null);
  const [myStatus, setMyStatus] = useState<Status>(viewer?.status ?? { kind: '', text: '', role: '' });
  const [limits, setLimits] = useState<Record<string, number>>({});
  const [openReq, setOpenReq] = useState<string | null>(null);
  const statusRef = useRef(myStatus);
  statusRef.current = myStatus;
  const limitsRef = useRef(limits);
  limitsRef.current = limits;

  const api = useRef<{ interact(): void; teleport(i: number): void; setLook(l: AvatarLook): void; wave(): void; exit(): void; say(t: string): void; setLocked(id: string, v: boolean): void; leaveIfLocked(id: string): void; where(): { x: number; z: number; inside: boolean }; hear(handle: string, text: string): void; go(href: string): boolean; setRequests(list: RoomRequest[]): void; refreshRoom(next: CityStore): void; sit(): void; stand(): void; setMic(muted: boolean): void; setSound(deaf: boolean): void; setStatus(s: Status): void; insideSlug(): string } | null>(null);
  const modal = useRef(false);
  const guest = !viewer;
  const [signupAsk, setSignupAsk] = useState(false);
  const guestRef = useRef(guest);
  guestRef.current = guest;
  const askRef = useRef(() => setSignupAsk(true));
  modal.current = dialog !== null || panel === 'avatar' || panel === 'directory' || panel === 'help' || signupAsk;
  const chatCtl = useRef({ open: () => {} });
  chatCtl.current.open = () => {
    setChatOpen(true);
    window.setTimeout(() => document.getElementById('city-chat-input')?.focus(), 60);
  };
  const locksRef = useRef(locks);
  locksRef.current = locks;
  const toastTimer = useRef<number | undefined>(undefined);
  const say = (m: string) => {
    setToast(m);
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 3200);
  };
  const sayRef = useRef(say);
  sayRef.current = say;

  const slots = useMemo(() => layoutStores(stores.length), [stores.length]);
  const storesRef = useRef(stores);
  storesRef.current = stores;
  const isLocked = (s: CityStore) => locksRef.current[s.id] ?? s.locked;

  useEffect(() => {
    try {
      const raw = localStorage.getItem(LOOK_KEY);
      if (raw) setLook(sanitizeLook(JSON.parse(raw), defaultLook));
    } catch {
      /* ignore */
    }
    setTouch(window.matchMedia('(pointer: coarse)').matches);
    try {
      if (localStorage.getItem('wm_city_seen')) setPanel(null);
    } catch {
      /* ignore */
    }
  }, [defaultLook]);
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 20_000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    const host = mount.current;
    if (!host) return;
    let disposed = false;
    const mobile = window.matchMedia('(pointer: coarse)').matches || window.innerWidth < 800;
    // Browsers differ in what they will start: try the nicest setup first, then plainer ones.
    let renderer: THREE.WebGLRenderer | null = null;
    const attempts: THREE.WebGLRendererParameters[] = [
      { antialias: !mobile && (window.devicePixelRatio || 1) < 1.75, powerPreference: 'high-performance' },
      { antialias: false, powerPreference: 'default' },
      { antialias: false, powerPreference: 'low-power', precision: 'mediump', stencil: false, depth: true },
    ];
    for (const a of attempts) {
      try {
        renderer = new THREE.WebGLRenderer(a);
        if (renderer.getContext()) break;
        renderer.dispose();
        renderer = null;
      } catch {
        renderer = null;
      }
    }
    if (!renderer) {
      setFailed('Your browser could not start 3D graphics. In Chrome: Settings → System → turn on “Use graphics acceleration when available”, then restart the browser. Closing other tabs that use 3D can also help.');
      return;
    }
    // Sharp but cheap: cap the resolution, and let it fall further on its own if the frame rate drops (see the loop).
    const prMax = Math.min(window.devicePixelRatio || 1, mobile ? 1.25 : 1.5);
    let pr = prMax;
    renderer.setPixelRatio(pr);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.shadowMap.autoUpdate = false; // refreshed every few frames: shadows barely change between frames
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.04;
    host.appendChild(renderer.domElement);
    renderer.domElement.style.touchAction = 'none';
    renderer.domElement.style.display = 'block';

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#bfe3f7');
    scene.fog = new THREE.Fog('#cfe8f5', 110, 380);
    const camera = new THREE.PerspectiveCamera(55, 1, 0.1, 2500);
    const hemi = new THREE.HemisphereLight('#dff0ff', '#8a9a62', 0.85);
    scene.add(hemi);
    const sun = new THREE.DirectionalLight('#fff0d0', 2.5);
    sun.castShadow = true;
    sun.shadow.mapSize.set(mobile ? 768 : 1536, mobile ? 768 : 1536);
    const sc = sun.shadow.camera;
    const SH = mobile ? 26 : 36;
    sc.left = -SH;
    sc.right = SH;
    sc.top = SH;
    sc.bottom = -SH;
    sc.near = 1;
    sc.far = 190;
    sun.shadow.bias = -0.0004;
    sun.shadow.normalBias = 0.04;
    scene.add(sun, sun.target);

    const list = storesRef.current;
    const world: World = buildWorld({ stores: list, slots, mobile, day, today, prevDay, nextDay });
    scene.add(world.group);
    const boxes = storeBoxes(slots);
    const ext = world.extent;

    // ---- the player ----
    let playerLook = look;
    const titleOf = (o: OutfitKey): string | undefined => (o === 'casual' ? undefined : OUTFIT_LABEL[o]);
    let player: Character = createCharacter(playerLook, viewer?.name ?? 'You', titleOf(playerLook.outfit), '#e8553d', true);
    scene.add(player.group);
    const statusLine = (s: Status) => (s.text ? s.text : '');
    const applyStatus = (ch: Character, s: Status) => ch.setStatus(statusLine(s), STATUS_COLOR[s.kind] ?? '#5b6475');
    applyStatus(player, statusRef.current);
    const pos = new THREE.Vector3(0, 0, 9.5);
    let heading = Math.PI;
    let yaw = 0;
    let pitch = 0.62;
    let dist = 11;
    let fov = 55;
    let where: 'street' | 'inside' = 'street';
    let interior: Interior | null = null;
    let insideIdx = -1;

    // ---- people of the city ----
    const npcs: Npc[] = [];
    const addNpc = (lookSeed: string, outfit: OutfitKey, label: string | undefined, info: NpcInfo, mode: Npc['mode'], x: number, z: number, o: Partial<Npc> = {}) => {
      const ch = createCharacter({ ...lookFor(lookSeed), outfit }, label, titleOf(outfit), '#3b5bdb');
      ch.group.position.set(x, 0, z);
      scene.add(ch.group);
      npcs.push({ ch, info, mode, speed: 1.2, z0: z, a: 0, r: 9.6, x0: ext.minX + 10, len: ext.maxX - ext.minX - 20, phase: 0, pair: -1, side: 1, last: '', ...o });
    };
    const sup = world.booths.find((b) => b.kind === 'support')!;
    const sec = world.booths.find((b) => b.kind === 'security')!;
    const supportInfo = (n: string): NpcInfo => ({
      title: `${n} from Support`,
      subtitle: 'WhoIsMoth Support team',
      lines: ['Hi! Stuck on a seat, a payout or a dispute? We read every message.', 'Most questions are answered on the How it works page. If not, write to us.'],
      links: [
        { href: '/contact', label: 'Contact support' },
        { href: '/how-it-works', label: 'How it works' },
        { href: '/refunds', label: 'Refunds' },
        { href: '/bug', label: 'Report a bug' },
      ],
    });
    const securityInfo = (n: string): NpcInfo => ({
      title: `${n}, City Security`,
      subtitle: 'WhoIsMoth Trust & Safety',
      lines: ['Keep every deal and every payment on WhoIsMoth. Nobody from the team will ever ask you to pay or chat elsewhere.', 'Seen spam, a scam attempt or someone being unkind? Tell us and we will look into it.'],
      links: [
        { href: '/contact', label: 'Report a problem' },
        { href: '/guidelines', label: 'Community guidelines' },
        { href: '/settings', label: 'Two-step sign-in' },
      ],
    });
    addNpc('support-mika', 'support', 'Mika · Support', supportInfo('Mika'), 'stand', sup.x - 1.3, sup.z - 2.8, {});
    addNpc('support-jo', 'support', 'Jo · Support', supportInfo('Jo'), 'stand', sup.x + 1.3, sup.z - 2.8, {});
    npcs[0].ch.group.rotation.y = Math.PI;
    npcs[1].ch.group.rotation.y = Math.PI;
    addNpc('guard-dana', 'security', 'Dana · Security', securityInfo('Dana'), 'stand', sec.x, sec.z - 2.8, {});
    npcs[2].ch.group.rotation.y = Math.PI;
    addNpc('guard-ravi', 'security', 'Ravi · Security', securityInfo('Ravi'), 'patrol', 0, PLAZA_HALF - 1.8, { r: PLAZA_HALF - 2.4, a: 0.5, speed: 1.4 });
    addNpc('guard-lena', 'security', 'Lena · Security', securityInfo('Lena'), 'patrol', 0, 0, { r: PLAZA_HALF - 3.4, a: 3.6, speed: -1.2 });
    addNpc('moth-mascot', 'mascot', 'Moth · Mascot', { title: 'Moth the mascot', subtitle: 'Your guide to the market', lines: ['Flap flap! Every table is a little shop here. Walk up to a door and press E.', TIPS[0]], links: [{ href: '/how-it-works', label: 'How it works' }] }, 'patrol', 0, 0, { r: 8.2, a: 2, speed: 1.0, say: TIPS });

    // Everything that moves on its own is a pure function of the UTC clock and the day, so every visitor sees the
    // same people in the same place saying the same thing at the same moment.
    const R = rng(`crowd|${day}`);
    const span = ext.maxX - ext.minX - 20;
    for (let i = 0; i < 2; i++) addNpc(`courier-${i}`, 'courier', 'Courier', { title: 'Courier', subtitle: 'Delivering parcels', lines: ['Fresh deliveries for the clients! Busy day.'], links: [] }, 'walk', 0, -(ROAD_HALF + 1.6), { z0: -(ROAD_HALF + 1.6), speed: 1.9, len: span, phase: i * span });
    const handles: { handle: string; role: CityStore['seats'][number]['role'] }[] = [];
    for (const s of list) for (const seat of s.seats) if (seat.handle && !handles.some((h) => h.handle === seat.handle)) handles.push({ handle: seat.handle, role: seat.role });
    const avCount = Math.max(1, ...slots.map((s) => s.avenue + 1));
    const pairs = mobile ? 2 : 3;
    const singles = mobile ? 2 : 4;
    let hi = 0;
    const citizen = (i: number, pair: number, side: number, lane: number, speed: number, phase: number) => {
      const h = handles[hi++];
      const outfit = h ? outfitForRole(h.role) : PLAYER_OUTFITS[(i * 3 + 1) % PLAYER_OUTFITS.length];
      const info: NpcInfo = h
        ? { title: `@${h.handle}`, subtitle: 'Neighbour', lines: ['A member of the market. Open the profile to see their record.'], links: [{ href: `/u/${h.handle}`, label: 'View profile' }] }
        : { title: 'Neighbour', subtitle: 'Out for a walk', lines: [TIPS[i % TIPS.length]], links: [] };
      addNpc(h?.handle ?? `neighbour-${day}-${i}`, outfit, h ? `@${h.handle}` : undefined, info, pair >= 0 ? 'pair' : 'walk', 0, lane, { z0: lane, speed, len: span, phase, pair, side });
    };
    let ci = 0;
    for (let p = 0; p < pairs; p++) {
      const av = Math.floor(R() * avCount);
      const lane = (av === 0 ? 0 : avenueZ(av)) + (R() < 0.5 ? -1 : 1) * (ROAD_HALF + 1.7);
      const speed = 1.0 + R() * 0.3;
      const phase = R() * span * 2;
      citizen(ci++, p, -1, lane, speed, phase);
      citizen(ci++, p, 1, lane, speed, phase);
    }
    for (let i = 0; i < singles; i++) {
      const av = Math.floor(R() * avCount);
      const lane = (av === 0 ? 0 : avenueZ(av)) + (R() < 0.5 ? -1 : 1) * (ROAD_HALF + 1.7);
      citizen(ci++, -1, 1, lane, 1.1 + R() * 0.6, R() * span * 2);
    }

    // ---- conversations: scripted by the clock ----
    const CYCLE = 44; // a pair walks for 32 s, then stops and talks for 12 s
    const WALK_S = 32;
    const pickR = <T,>(r: () => number, a: T[]): T => a[Math.floor(r() * a.length)];
    const shorten = (x: string, n = 70) => (x.length > n ? `${x.slice(0, n - 1)}…` : x);
    const openStores = list.filter((x) => x.state === 'open' && !x.locked);
    const script = (r: () => number): string[] => {
      const st = openStores.length ? pickR(r, openStores) : null;
      const seat = st ? pickR(r, st.seats.filter((x) => x.status === 'open').concat(st.seats.slice(0, 1))) : null;
      const out: string[][] = [
        ['Morning! Seen the new tables today?', 'Plenty. I want one with a clear question.', 'Same. A clear question makes a better review.', 'Exactly. Good luck out there!'],
        ['Are you taking a seat today?', 'Maybe. Which role pays best?', 'Depends on the table. Check the boards inside.', 'Good idea. I will look around.'],
        ['Did you see the moth statue glow last night?', 'Every night! Like a lighthouse.', 'And the blimp knows the date.', 'Clever moth.'],
        ['I just got my take approved!', 'Congratulations! How long did it take?', 'One evening. Evidence made it easy.', 'Nice. Lunch is on you then.'],
      ];
      if (st && seat) {
        const role = ROLES[seat.role]?.name ?? seat.role;
        out.push([`${st.name} needs a ${role}.`, 'Really? What do they pay?', `${money(seat.cents)} for the take.`, 'I will go and have a look!']);
        out.push([`Have you been inside ${st.name}?`, 'Not yet. What are they asking?', `“${shorten(st.question || st.tagline || st.name)}”`, 'Interesting. Let me think about it.']);
      }
      return pickR(r, out);
    };
    const STAFF = [
      ['Anyone asking about payouts today?', 'Two so far. Both sorted in a minute.'],
      ['Did you restock the tea?', 'Always. And the moth snacks.'],
      ['Quiet morning at the desk.', 'Enjoy it. Midday rush is coming!'],
      ['A new client asked how seats work.', 'The How it works page is the best answer.'],
    ];
    const walkClock = (T: number, paired: boolean) => (paired ? Math.floor(T / CYCLE) * WALK_S + Math.min(T % CYCLE, WALK_S) : T);
    /** Positions and speech of everybody, from the clock alone. `near` limits who actually speaks aloud. */
    const simulate = (T: number, near: (n: Npc) => boolean) => {
      for (const n of npcs) {
        const p = n.ch.group.position;
        if (n.mode === 'stand') continue;
        if (n.mode === 'patrol') {
          const a = n.a + (T * n.speed) / n.r;
          const nx = Math.cos(a) * n.r;
          const nz = Math.sin(a) * n.r;
          n.ch.group.rotation.y = Math.atan2(-Math.sin(a) * Math.sign(n.speed), Math.cos(a) * Math.sign(n.speed));
          p.set(nx, 0, nz);
        } else {
          const paired = n.mode === 'pair';
          const L = n.len;
          const u = (((walkClock(T, paired) * n.speed + n.phase) % (2 * L)) + 2 * L) % (2 * L);
          const fwd = u < L;
          p.x = n.x0 + (fwd ? u : 2 * L - u);
          const talking = paired && T % CYCLE >= WALK_S;
          p.z = n.z0 + (paired ? n.side * 0.45 : 0);
          if (talking) {
            n.ch.group.rotation.y = n.side < 0 ? 0 : Math.PI;
          } else {
            n.ch.group.rotation.y = fwd ? Math.PI / 2 : -Math.PI / 2;
          }
        }
      }
    };
    const speak = (T: number, near: (n: Npc) => boolean) => {
      const c = Math.floor(T / CYCLE);
      const ph = T % CYCLE;
      for (const n of npcs) {
        if (n.mode === 'pair' && ph >= WALK_S && n.side < 0) {
          const li = Math.floor((ph - WALK_S) / 3);
          const mate = npcs.find((m) => m.mode === 'pair' && m.pair === n.pair && m.side > 0);
          const key = `${c}:${li}`;
          if (mate && li < 4 && n.last !== key) {
            n.last = key;
            const lines = script(rng(`${day}|talk|${n.pair}|${c}`));
            if (near(n)) (li % 2 ? mate : n).ch.say(lines[li], 3);
          }
        }
      }
      // support staff chat behind their booth, the mascot shares a tip
      const sc = Math.floor(T / 30);
      const sp = T % 30;
      const sk = `${sc}:${sp < 3.6 ? 'a' : 'b'}`;
      if (npcs[0].last !== sk) {
        npcs[0].last = sk;
        const [l1, l2] = pickR(rng(`${day}|staff|${sc}`), STAFF);
        if (near(npcs[0])) (sp < 3.6 ? npcs[0] : npcs[1]).ch.say(sp < 3.6 ? l1 : l2, 4);
      }
      const mc = Math.floor(T / 24);
      const mascot = npcs.find((n) => n.say);
      if (mascot && mascot.last !== `m${mc}`) {
        mascot.last = `m${mc}`;
        if (near(mascot)) mascot.ch.say(TIPS[mc % TIPS.length], 5);
      }
    };

    const placeAt = (i: number) => {
      const s = slots[i];
      if (!s) return;
      pos.set(s.doorX, 0, s.doorZ + (s.rotY === Math.PI ? 0.6 : -0.6));
      heading = s.rotY + Math.PI;
      yaw = s.rotY;
    };
    const si = start ? list.findIndex((s) => s.slug === start) : -1;
    // coming back from a normal web page: continue where you left the city
    let resume: { x: number; z: number; store: string } | null = null;
    if (!start && !startAt && !startSeat) {
      try {
        const r = JSON.parse(localStorage.getItem(RESUME_KEY) ?? 'null') as { day: string; x: number; z: number; store: string; ts: number } | null;
        if (r && r.day === day && Date.now() - r.ts < RESUME_MS && Number.isFinite(r.x) && Number.isFinite(r.z)) resume = r;
      } catch {
        /* nothing saved */
      }
    }
    if (si >= 0) placeAt(si);
    else if (resume) {
      const rs = list.findIndex((x) => x.slug === resume!.store);
      if (rs >= 0) placeAt(rs);
      else {
        pos.set(Math.max(ext.minX, Math.min(ext.maxX, resume.x)), 0, Math.max(ext.minZ, Math.min(ext.maxZ, resume.z)));
        const r = resolve(pos.x, pos.z, 0.42, boxes);
        pos.set(r.x, 0, r.z);
        heading = Math.PI;
        yaw = 0;
      }
    }
    else if (startAt) {
      // a shared place: land there, a little way from any building
      pos.set(startAt.x, 0, startAt.z);
      const r = resolve(pos.x, pos.z, 0.42, boxes);
      pos.set(r.x, 0, r.z);
      heading = Math.PI;
      yaw = 0;
    } else {
      pos.set(0, 0, 9.5);
      heading = Math.PI;
      yaw = 0;
    }

    // ---- input ----
    const keys = new Set<string>();
    const joy = { x: 0, y: 0 };
    const kd = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      const k = e.key.toLowerCase();
      if (guestRef.current && !modal.current && ['w', 'a', 's', 'd', 'e', 'q', 't', 'enter', '/', ' ', 'shift', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) {
        e.preventDefault();
        askRef.current();
        return;
      }
      if (k === 't' || k === 'enter' || k === '/') {
        if (modal.current) return;
        e.preventDefault();
        keys.clear();
        chatCtl.current.open();
        return;
      }
      if (modal.current) return;
      if (meetView && (k === 'e' || k === 'escape')) {
        e.preventDefault();
        standUp();
        return;
      }
      if (k === 'e') {
        e.preventDefault();
        interact();
        return;
      }
      if (k === 'q') player.wave();
      keys.add(k);
      if (k.startsWith('arrow') || k === ' ') e.preventDefault();
    };
    const ku = (e: KeyboardEvent) => keys.delete(e.key.toLowerCase());
    window.addEventListener('keydown', kd);
    window.addEventListener('keyup', ku);
    const blur = () => keys.clear();
    window.addEventListener('blur', blur);

    let dragging = false;
    let lastX = 0;
    let lastY = 0;
    const el = renderer.domElement;
    const pd = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return;
      dragging = true;
      lastX = e.clientX;
      lastY = e.clientY;
      el.setPointerCapture(e.pointerId);
      (document.activeElement as HTMLElement | null)?.blur?.();
    };
    const pm = (e: PointerEvent) => {
      if (!dragging) return;
      yaw -= (e.clientX - lastX) * 0.006;
      pitch = Math.max(-0.5, Math.min(1.45, pitch + (e.clientY - lastY) * 0.005));
      lastX = e.clientX;
      lastY = e.clientY;
    };
    const pu = () => {
      dragging = false;
    };
    // clicking another player opens their card (name, status, profile)
    let cx0 = 0;
    let cy0 = 0;
    const cd = (e: PointerEvent) => {
      cx0 = e.clientX;
      cy0 = e.clientY;
    };
    const ray = new THREE.Raycaster();
    const cu = (e: PointerEvent) => {
      if (guestRef.current || modal.current || meetView || Math.hypot(e.clientX - cx0, e.clientY - cy0) > 6) return;
      const rect = el.getBoundingClientRect();
      ray.setFromCamera(new THREE.Vector2(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1), camera);
      const hits = ray.intersectObjects([...remotes.values()].filter((r) => r.ch.group.visible).map((r) => r.ch.group), true);
      if (!hits.length) return;
      let o: THREE.Object3D | null = hits[0].object;
      while (o) {
        for (const [handle, r] of remotes) {
          if (r.ch.group === o) {
            setDialog({ kind: 'player', player: { name: r.name, handle, title: r.title, status: r.status } });
            return;
          }
        }
        o = o.parent;
      }
    };
    el.addEventListener('pointerdown', cd);
    el.addEventListener('pointerup', cu);
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      dist = Math.max(4, Math.min(30, dist + e.deltaY * 0.015));
    };
    el.addEventListener('pointerdown', pd);
    el.addEventListener('pointermove', pm);
    el.addEventListener('pointerup', pu);
    el.addEventListener('pointercancel', pu);
    el.addEventListener('wheel', wheel, { passive: false });

    const pad = host.querySelector<HTMLDivElement>('[data-pad]');
    let stickId = -1;
    let stickOx = 0;
    let stickOy = 0;
    let lookId = -1;
    let tx = 0;
    let ty = 0;
    const knob = host.querySelector<HTMLDivElement>('[data-knob]');
    const tds = (e: PointerEvent) => {
      if (e.pointerType !== 'touch' || modal.current) return;
      if (guestRef.current && e.clientX < window.innerWidth / 2) {
        askRef.current();
        return;
      }
      const left = e.clientX < window.innerWidth / 2;
      if (left && stickId < 0) {
        stickId = e.pointerId;
        stickOx = e.clientX;
        stickOy = e.clientY;
        if (knob) {
          knob.style.left = `${e.clientX - 40}px`;
          knob.style.top = `${e.clientY - 40}px`;
          knob.style.opacity = '1';
        }
      } else if (!left && lookId < 0) {
        lookId = e.pointerId;
        tx = e.clientX;
        ty = e.clientY;
      }
      pad?.setPointerCapture(e.pointerId);
    };
    const tmv = (e: PointerEvent) => {
      if (e.pointerId === stickId) {
        const dx = (e.clientX - stickOx) / 50;
        const dy = (e.clientY - stickOy) / 50;
        const m = Math.hypot(dx, dy);
        const k = m > 1 ? 1 / m : 1;
        joy.x = dx * k;
        joy.y = -dy * k;
        knob?.firstElementChild?.setAttribute('style', `transform:translate(${dx * k * 28}px,${dy * k * 28}px)`);
      } else if (e.pointerId === lookId) {
        yaw -= (e.clientX - tx) * 0.008;
        pitch = Math.max(-0.5, Math.min(1.45, pitch + (e.clientY - ty) * 0.006));
        tx = e.clientX;
        ty = e.clientY;
      }
    };
    const tup = (e: PointerEvent) => {
      if (e.pointerId === stickId) {
        stickId = -1;
        joy.x = joy.y = 0;
        if (knob) {
          knob.style.opacity = '0';
          knob.firstElementChild?.setAttribute('style', '');
        }
      }
      if (e.pointerId === lookId) lookId = -1;
    };
    pad?.addEventListener('pointerdown', tds);
    pad?.addEventListener('pointermove', tmv);
    pad?.addEventListener('pointerup', tup);
    pad?.addEventListener('pointercancel', tup);

    // ---- what can be used from where you stand ----
    const findTarget = (): Target | null => {
      let best: { d: number; t: Target } | null = null;
      const consider = (d: number, max: number, t: Target) => {
        if (d < max && (!best || d < best.d)) best = { d, t };
      };
      if (where === 'street') {
        for (let i = 0; i < slots.length; i++) {
          const s = slots[i];
          const d = Math.hypot(pos.x - s.doorX, pos.z - s.doorZ);
          if (d > 3.6) continue;
          const st = list[i];
          const blocked = isLocked(st) && !st.member;
          consider(d, 3.6, { kind: 'door', store: i, blocked, label: blocked ? `🔒 ${st.name} is locked by the client` : `Enter ${st.name}` });
        }
        for (const pl of world.pools) consider(Math.hypot(pos.x - pl.x, pos.z - pl.z), 3.5, { kind: 'pool', role: pl.role, label: `🏊 ${pl.label} · who is open to work` });
        for (const p of world.portals) consider(Math.hypot(pos.x - p.x, pos.z - p.z), 3.2, { kind: 'portal', day: p.day, label: p.day ? `Travel to ${dayLabel(p.day)}` : p.label });
        for (const n of npcs) {
          if (!n.ch.group.visible) continue;
          const d = Math.hypot(pos.x - n.ch.group.position.x, pos.z - n.ch.group.position.z);
          consider(d, 2.6, { kind: 'npc', npc: n.info, label: `Talk: ${n.info.title}` });
        }
      } else if (interior) {
        for (const s of interior.spots) {
          const d = Math.hypot(pos.x - s.stand.x, pos.z - s.stand.z);
          const role = ROLES[s.seat.role]?.name ?? s.seat.role;
          consider(d, 1.9, { kind: 'seat', seat: s.seat, label: s.seat.status === 'open' ? `Take the ${role} seat · ${money(s.seat.cents)}` : `${s.seat.name ?? 'Anonymous'} · ${role}` });
        }
        consider(Math.hypot(pos.x - interior.creator.pos.x, pos.z - interior.creator.pos.z), 2.4, { kind: 'creator', label: 'Talk to the client' });
        if (list[insideIdx]?.member && !list[insideIdx]?.demo) consider(Math.hypot(pos.x - INTERIOR_OFFSET.x, pos.z + 0.5) + 0.8, 4.6, { kind: 'table', label: 'Sit at the table · start a meeting' });
        if (list[insideIdx]?.mine && !list[insideIdx]?.demo) consider(Math.hypot(pos.x - interior.settings.pos.x, pos.z - interior.settings.pos.z), 2.6, { kind: 'settings', label: '⚙️ Room settings' });
        consider(Math.hypot(pos.x - interior.exit.x, pos.z - interior.exit.z), 1.7, { kind: 'exit', label: 'Leave the store' });
      }
      return best ? (best as { d: number; t: Target }).t : null;
    };

    const roomIsFull = (i: number): boolean => {
      const st = list[i];
      if (!st || st.member || st.demo) return false;
      const cap = limitsRef.current[st.id] ?? st.roomLimit;
      let n = 0;
      for (const p of lastPlayers) if (p.inside === st.id || p.inside === `${st.id}-m`) n++;
      return n >= cap;
    };
    const fadeTo = (fn: () => void) => {
      setFade(true);
      window.setTimeout(() => {
        if (disposed) return;
        fn();
        window.setTimeout(() => !disposed && setFade(false), 60);
      }, 260);
    };

    let sky: Sky = skyAt(hour ?? cityHour());
    const interiorSky = () => {
      const bg = new THREE.Color('#f3e4c8').lerp(new THREE.Color('#2a2748'), sky.night * 0.85);
      scene.background = bg;
      (scene.fog as THREE.Fog).color.copy(bg);
      (scene.fog as THREE.Fog).near = 70;
      (scene.fog as THREE.Fog).far = 220;
      hemi.intensity = 0.85 + 0.4 * sky.daylight;
      sun.intensity = 0.5 + 1.1 * sky.daylight;
      if (meetView) {
        // a dim, warm bar-room: the lamp over the table does the work
        hemi.intensity = 0.2;
        sun.intensity = 0.1;
        scene.background = new THREE.Color('#1c120d');
        (scene.fog as THREE.Fog).color.set('#1c120d');
      }
    };
    const applySky = () => {
      sky = skyAt(hour ?? cityHour());
      world.setSky(sky, scene, sun, hemi);
      (scene.fog as THREE.Fog).near = 110;
      (scene.fog as THREE.Fog).far = 380;
      if (where === 'inside') interiorSky();
    };
    applySky();

    const enter = (i: number) => {
      fadeTo(() => {
        const st = list[i];
        interior?.group.removeFromParent();
        interior?.dispose();
        interior = buildInterior(st);
        scene.add(interior.group);
        interior.settings.showArrow(Boolean(st.mine && !st.demo));
        world.group.visible = false;
        for (const n of npcs) n.ch.group.visible = false;
        where = 'inside';
        insideIdx = i;
        pos.copy(interior.spawn);
        heading = Math.PI;
        yaw = 0;
        pitch = window.innerWidth < 700 ? 0.35 : 0.1;
        dist = window.innerWidth < 700 ? 9 : 6.5;
        interiorSky();
        setInside(i);
        syncRemotes();
        postPresence();
        setPanel(null);
      });
    };
    const leave = () => {
      standUp(true);
      fadeTo(() => {
        interior?.group.removeFromParent();
        interior?.dispose();
        interior = null;
        world.group.visible = true;
        where = 'street';
        const i = insideIdx;
        placeAt(i);
        pos.z += slots[i].rotY === Math.PI ? -1.4 : 1.4;
        pitch = 0.62;
        dist = 11;
        applySky();
        insideIdx = -1;
        setInside(null);
        syncRemotes();
        postPresence();
        setDialog(null);
      });
    };
    // ---- table meeting: sit down and see the table from your chair, with the project flow in the middle ----
    let meetView: { eye: THREE.Vector3; target: THREE.Vector3; base: number } | null = null;
    let voice: Voice | null = null;
    const meetingNote = (st: CityStore): string => {
      if (st.demo) return 'This is an example store, so there is no voice call here.';
      if (!voiceSupported()) return 'Your browser cannot do voice calls here. You can still see the table.';
      return '';
    };
    const sitDown = () => {
      const st = list[insideIdx];
      if (where !== 'inside' || !interior || !st || meetView) return;
      const seatIdx = st.seats.findIndex((x) => x.mine);
      if (!st.mine && seatIdx < 0) {
        sayRef.current('Only the client and the people seated at this table can join its meeting.');
        return;
      }
      fadeTo(() => {
        if (!interior) return;
        const r = interior.meeting.sit(st.mine ? 'client' : seatIdx);
        const base = Math.atan2(r.target.x - r.eye.x, r.target.z - r.eye.z);
        meetView = { eye: r.eye, target: r.target, base };
        yaw = 0;
        pitch = 0;
        player.group.visible = false;
        keys.clear();
        interiorSky();
        syncRemotes();
        postPresence();
        const note = meetingNote(st);
        setMeet({ name: st.name, voice: null, note });
        if (!note && viewer) {
          voice = startVoice(st.id, viewer.handle, (v) => {
            setMeet((m) => (m ? { ...m, voice: v } : m));
            const talking = new Set(v.peers.filter((p) => p.speaking).map((p) => p.handle));
            if (v.meSpeaking && viewer) talking.add(viewer.handle);
            interior?.meeting.speaking(talking);
          });
        }
      });
    };
    const standUp = (quick = false) => {
      if (!meetView) return;
      const done = () => {
        voice?.stop();
        voice = null;
        interior?.meeting.stand();
        meetView = null;
        player.group.visible = true;
        yaw = 0;
        pitch = window.innerWidth < 700 ? 0.35 : 0.1;
        interiorSky();
        setMeet(null);
        syncRemotes();
        postPresence();
      };
      if (quick) done();
      else fadeTo(done);
    };

    const interact = () => {
      if (guestRef.current) {
        askRef.current();
        return;
      }
      const t = findTarget();
      if (!t) return;
      if (t.kind === 'door') {
        if (t.blocked) sayRef.current('The client locked this door. Only people seated at the table can come in.');
        else if (roomIsFull(t.store)) sayRef.current('This room is full right now. Try again in a moment.');
        else enter(t.store);
      } else if (t.kind === 'exit') leave();
      else if (t.kind === 'seat') setDialog({ kind: 'seat', seat: t.seat });
      else if (t.kind === 'table') sitDown();
      else if (t.kind === 'creator') setDialog({ kind: 'creator' });
      else if (t.kind === 'npc') setDialog({ kind: 'npc', npc: t.npc });
      else if (t.kind === 'pool') setDialog({ kind: 'pool', role: t.role });
      else if (t.kind === 'settings') setDialog({ kind: 'settings' });
      else if (t.kind === 'portal') {
        if (!t.day) sayRef.current('Tomorrow’s city is not built yet. Come back after midnight (UTC).');
        else {
          setFade(true);
          router.push(`/city?day=${t.day}`);
        }
      }
    };

    api.current = {
      interact,
      exit: leave,
      teleport: (i) => {
        if (where === 'inside') return;
        placeAt(i);
        setPanel(null);
      },
      setLook: (l) => {
        playerLook = l;
        const p = player.group.position.clone();
        const r = player.group.rotation.y;
        scene.remove(player.group);
        player.dispose();
        player = createCharacter(l, viewer?.name ?? 'You', titleOf(l.outfit), '#e8553d', true);
        player.group.position.copy(p);
        player.group.rotation.y = r;
        scene.add(player.group);
        applyStatus(player, statusRef.current);
      },
      setStatus: (st) => applyStatus(player, st),
      insideSlug: () => (where === 'inside' ? (list[insideIdx]?.slug ?? '') : ''),
      wave: () => player.wave(),
      sit: sitDown,
      stand: () => standUp(),
      setMic: (m) => voice?.setMuted(m),
      setSound: (d) => voice?.setDeafened(d),
      go: (href) => {
        if (guestRef.current) {
          askRef.current();
          return true;
        }
        let q: URLSearchParams;
        try {
          q = new URL(href, window.location.origin).searchParams;
        } catch {
          return false;
        }
        const qDay = q.get('day');
        const slug = q.get('store');
        const seatId = q.get('seat');
        const at = q.get('at');
        const idx = seatId ? list.findIndex((st) => st.seats.some((x) => x.id === seatId)) : slug ? list.findIndex((st) => st.slug === slug) : -1;
        if ((slug || seatId) && idx < 0) return false; // a store from another day: let the page load that city
        if (qDay && qDay !== day && idx < 0) return false;
        const m = at ? /^(-?\d+(?:\.\d)?),(-?\d+(?:\.\d)?)$/.exec(at) : null;
        if (!m && idx < 0) return false;
        const doIt = () => {
          if (idx >= 0) {
            const st = list[idx];
            if (isLocked(st) && !st.member) {
              sayRef.current('That store’s door is locked by the client.');
              return;
            }
            placeAt(idx);
            if (seatId) {
              enter(idx);
              window.setTimeout(() => {
                const seat = st.seats.find((x) => x.id === seatId);
                if (seat && !disposed) setDialog({ kind: 'seat', seat });
              }, 800);
            }
          } else if (m) {
            pos.set(Math.max(ext.minX, Math.min(ext.maxX, +m[1])), 0, Math.max(ext.minZ, Math.min(ext.maxZ, +m[2])));
            const r = resolve(pos.x, pos.z, PR, boxes);
            pos.set(r.x, 0, r.z);
            setPanel(null);
            sayRef.current('You walked over to the place that was shared with you.');
          }
          setChatOpen(false);
        };
        if (where === 'inside') {
          leave();
          window.setTimeout(doIt, 700);
        } else doIt();
        return true;
      },
      where: () => ({ x: pos.x, z: pos.z, inside: where === 'inside' }),
      hear: (handle, text) => remotes.get(handle)?.ch.say(text.replace(/\S*\/city\?\S*/g, '📍 a place'), 6),
      setRequests: (l) => interior?.setRequests(l),
      refreshRoom: (n) => interior?.refresh(n),
      say: (t) => player.say(t, 6),
      setLocked: (id, v) => world.setLocked(id, v),
      leaveIfLocked: (id) => {
        if (where === 'inside' && list[insideIdx]?.id === id && !list[insideIdx].member) {
          sayRef.current('The client locked the door. Please leave the store.');
          leave();
        }
      },
    };

    // ---- other people, live: signed-in visitors of this same city, seen as they walk ----
    interface Remote {
      ch: Character;
      tx: number;
      tz: number;
      th: number;
      inside: string;
      key: string;
      name: string;
      title: string;
      status: Status;
    }
    const remotes = new Map<string, Remote>();
    let lastPlayers: { handle: string; name: string; x: number; z: number; h: number; inside: string; look: AvatarLook; status: Status }[] = [];
    const hereId = () => (where === 'inside' ? (list[insideIdx]?.id ?? '') : '');
    const dropRemote = (id: string) => {
      const r = remotes.get(id);
      if (!r) return;
      scene.remove(r.ch.group);
      r.ch.dispose();
      remotes.delete(id);
    };
    /** Show the people who share my place (the street, or the same store) and drop the rest. */
    const syncRemotes = () => {
      const here = hereId();
      const want = new Set<string>();
      for (const p of lastPlayers) {
        if (p.inside !== here) continue;
        want.add(p.handle);
        const key = JSON.stringify(p.look) + '|' + (p.status?.text ?? '') + (p.status?.kind ?? '');
        let r = remotes.get(p.handle);
        if (r && r.key !== key) {
          dropRemote(p.handle);
          r = undefined;
        }
        if (!r) {
          const ch = createCharacter(p.look, p.name, titleOf(p.look.outfit), '#3b5bdb');
          if (p.status?.text) applyStatus(ch, p.status);
          ch.group.position.set(p.x, 0, p.z);
          scene.add(ch.group);
          r = { ch, tx: p.x, tz: p.z, th: p.h, inside: p.inside, key, name: p.name, title: titleOf(p.look.outfit) ?? 'Visitor', status: p.status ?? { kind: '', text: '', role: '' } };
          remotes.set(p.handle, r);
        }
        r.tx = p.x;
        r.tz = p.z;
        r.th = p.h;
      }
      for (const id of [...remotes.keys()]) if (!want.has(id)) dropRemote(id);
    };
    const stepRemotes = (dt: number) => {
      for (const r of remotes.values()) {
        const g = r.ch.group;
        const dx = r.tx - g.position.x;
        const dz = r.tz - g.position.z;
        const d = Math.hypot(dx, dz);
        const far = Math.hypot(g.position.x - pos.x, g.position.z - pos.z) > (mobile ? 50 : 80);
        g.visible = !far && !meetView;
        if (d > 12) {
          g.position.x = r.tx;
          g.position.z = r.tz;
        } else if (d > 0.02) {
          const k = Math.min(1, dt * 5);
          g.position.x += dx * k;
          g.position.z += dz * k;
        }
        let dh = r.th - g.rotation.y;
        dh = Math.atan2(Math.sin(dh), Math.cos(dh));
        g.rotation.y += dh * Math.min(1, dt * 8);
        if (!far) r.ch.update(dt, dt > 0 ? Math.min(7.6, (d * Math.min(1, dt * 5)) / dt) : 0);
      }
    };
    let presenceBusy = false;
    const postPresence = async () => {
      if (guestRef.current || presenceBusy || document.hidden || disposed) return;
      presenceBusy = true;
      try {
        const r = await fetch('/api/city/presence', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          cache: 'no-store',
          body: JSON.stringify({ day, x: +pos.x.toFixed(2), z: +pos.z.toFixed(2), h: +heading.toFixed(2), inside: meetView ? `${hereId()}-m` : hereId(), look: playerLook }),
        });
        if (!r.ok) return;
        const j = (await r.json()) as { ok: boolean; players?: typeof lastPlayers; full?: number };
        if (disposed) return;
        if (j.ok && j.full && where === 'inside') {
          sayRef.current(`This room is full (${j.full} people at once).`);
          leave();
          return;
        }
        if (!j.ok || !j.players) return;
        lastPlayers = j.players.map((p) => ({ ...p, look: sanitizeLook(p.look, lookFor(p.handle)) }));
        syncRemotes();
      } catch {
        /* offline: try again next tick */
      } finally {
        presenceBusy = false;
      }
    };
    const presenceTimer = window.setInterval(postPresence, mobile ? 1500 : 1000);
    postPresence();

    // an invitation to a seat: walk into that store and open the seat
    if (startSeat) {
      const si2 = list.findIndex((st) => st.seats.some((x) => x.id === startSeat));
      if (si2 >= 0) {
        const st = list[si2];
        if (isLocked(st) && !st.member) say('That store’s door is locked by the client.');
        else
          window.setTimeout(() => {
            if (disposed) return;
            enter(si2);
            window.setTimeout(() => {
              const seat = st.seats.find((x) => x.id === startSeat);
              if (seat && !disposed) setDialog({ kind: 'seat', seat });
            }, 700);
          }, 1200);
      }
    }
    if (startSeat || startAt) setPanel(null);
    if (resume?.store || (auto && si >= 0)) {
      const ti = auto ? si : list.findIndex((x) => x.slug === resume?.store);
      const st = list[ti];
      if (st && !(isLocked(st) && !st.member) && !roomIsFull(ti)) {
        setPanel(null);
        window.setTimeout(() => {
          if (disposed) return;
          enter(ti);
          if (auto) {
            window.setTimeout(() => {
              if (disposed) return;
              if (auto === 'meet') sitDown();
              else chatCtl.current.open();
            }, 900);
          }
        }, 900);
      }
    }
    if (resume) setPanel(null);

    // ---- size, minimap ----
    const resize = () => {
      const w = host.clientWidth || window.innerWidth;
      const h = host.clientHeight || window.innerHeight;
      renderer.setSize(w, h, false);
      renderer.domElement.style.width = '100%';
      renderer.domElement.style.height = '100%';
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(host);

    const mm = host.querySelector<HTMLCanvasElement>('[data-minimap]');
    const mctx = mm?.getContext('2d') ?? null;
    const drawMap = () => {
      if (!mm || !mctx || where !== 'street') return;
      const W = mm.width;
      const H = mm.height;
      mctx.clearRect(0, 0, W, H);
      mctx.fillStyle = 'rgba(123,220,92,0.95)';
      mctx.fillRect(0, 0, W, H);
      const s = Math.min(W / (ext.maxX - ext.minX), H / (ext.maxZ - ext.minZ));
      const ox = W / 2 - ((ext.maxX + ext.minX) / 2) * s;
      const oz = H / 2 - ((ext.maxZ + ext.minZ) / 2) * s;
      mctx.fillStyle = '#4b505c';
      for (let a = 0; a < avCount; a++) mctx.fillRect(0, oz + (a === 0 ? 0 : avenueZ(a)) * s - ROAD_HALF * s, W, ROAD_HALF * 2 * s);
      mctx.fillStyle = '#ecc99b';
      mctx.fillRect(ox - PLAZA_HALF * s, 0, PLAZA_HALF * 2 * s, H);
      mctx.fillStyle = '#4b505c';
      for (let a = 0; a < avCount; a++) mctx.fillRect(0, oz + (a === 0 ? 0 : avenueZ(a)) * s - ROAD_HALF * s, W, ROAD_HALF * 2 * s);
      for (let i = 0; i < slots.length; i++) {
        const st = list[i];
        mctx.fillStyle = isLocked(st) ? '#e03a3a' : st.mine ? '#ff5a1f' : st.state === 'open' ? '#4a8df0' : '#9a958c';
        mctx.fillRect(ox + (slots[i].x - 6) * s, oz + (slots[i].z - 4.5) * s, 12 * s, 9 * s);
      }
      mctx.fillStyle = '#7b5fd1';
      for (const p of world.portals) mctx.fillRect(ox + p.x * s - 2, oz + p.z * s - 2, 4, 4);
      mctx.fillStyle = '#1b1a21';
      mctx.beginPath();
      mctx.arc(ox + pos.x * s, oz + pos.z * s, 3.5, 0, Math.PI * 2);
      mctx.fill();
    };

    // ---- loop ----
    const clock = new THREE.Clock();
    let raf = 0;
    let t = 0;
    let tick = 0;
    let lastPrompt: string | null = null;
    let speedNow = 0;
    let skyTimer = 0;
    let isReady = false;
    let shadowTick = 0;
    let perfAcc = 0;
    let perfN = 0;
    let perfCool = 1;
    const loop = () => {
      raf = requestAnimationFrame(loop);
      const dt = Math.min(0.05, clock.getDelta());
      t += dt;
      if (guestRef.current && !dragging && where === 'street') yaw += dt * 0.07; // guests get a slow look around the plaza
      let ix = joy.x;
      let iy = joy.y;
      if (!modal.current && !meetView) {
        if (keys.has('w') || keys.has('arrowup')) iy += 1;
        if (keys.has('s') || keys.has('arrowdown')) iy -= 1;
        if (keys.has('d') || keys.has('arrowright')) ix += 1;
        if (keys.has('a') || keys.has('arrowleft')) ix -= 1;
      } else {
        ix = iy = 0;
      }
      const m = Math.hypot(ix, iy);
      if (m > 1) {
        ix /= m;
        iy /= m;
      }
      const running = keys.has('shift') || Math.hypot(joy.x, joy.y) > 0.92;
      const v = running ? RUN : WALK;
      const fwdX = -Math.sin(yaw);
      const fwdZ = -Math.cos(yaw);
      const mx = fwdX * iy + Math.cos(yaw) * ix;
      const mz = fwdZ * iy + -Math.sin(yaw) * ix;
      speedNow = Math.hypot(mx, mz) * v;
      if (speedNow > 0.01) {
        pos.x += mx * v * dt;
        pos.z += mz * v * dt;
        let d = Math.atan2(mx, mz) - heading;
        d = Math.atan2(Math.sin(d), Math.cos(d));
        heading += d * Math.min(1, dt * 12);
      }
      if (where === 'street') {
        const r = resolve(pos.x, pos.z, PR, boxes);
        pos.x = r.x;
        pos.z = r.z;
        for (const o of world.obstacles) {
          const fx = pos.x - o.x;
          const fz = pos.z - o.z;
          const fd = Math.hypot(fx, fz);
          if (fd < o.r + PR) {
            pos.x = o.x + (fx / (fd || 1)) * (o.r + PR);
            pos.z = o.z + (fz / (fd || 1)) * (o.r + PR);
          }
        }
        pos.x = Math.max(ext.minX, Math.min(ext.maxX, pos.x));
        pos.z = Math.max(ext.minZ, Math.min(ext.maxZ, pos.z));
        world.update(Date.now() / 1000, dt, pos, camera);
        // the city's people: placed by the shared clock, animated only when close enough to matter
        const T = Date.now() / 1000;
        simulate(T, (n) => Math.hypot(n.ch.group.position.x - pos.x, n.ch.group.position.z - pos.z) < 26);
        for (const n of npcs) {
          const p = n.ch.group.position;
          const d = Math.hypot(p.x - pos.x, p.z - pos.z);
          const show = d < (mobile ? 45 : 70);
          n.ch.group.visible = show;
          if (!show) continue;
          const paired = n.mode === 'pair';
          const talking = paired && T % CYCLE >= WALK_S;
          n.ch.update(dt, n.mode === 'stand' || talking ? 0 : Math.abs(n.speed));
        }
        speak(T, (n) => Math.hypot(n.ch.group.position.x - pos.x, n.ch.group.position.z - pos.z) < 26);
      } else if (interior) {
        const b = interior.bounds;
        pos.x = Math.max(b.minX, Math.min(b.maxX, pos.x));
        pos.z = Math.max(b.minZ, Math.min(b.maxZ, pos.z));
        for (const c of interior.blockers) {
          const dx = pos.x - c.x;
          const dz = pos.z - c.z;
          const dd = Math.hypot(dx, dz);
          if (dd < c.r + PR) {
            pos.x = c.x + (dx / (dd || 1)) * (c.r + PR);
            pos.z = c.z + (dz / (dd || 1)) * (c.r + PR);
          }
        }
        interior.update(t, dt);
      }
      stepRemotes(dt);
      player.group.position.copy(pos);
      player.group.rotation.y = heading;
      player.update(dt, speedNow * (running ? 0.75 : 1));

      // the sky moves with the city clock
      skyTimer += dt;
      if (skyTimer > 1) {
        skyTimer = 0;
        applySky();
      }

      // camera
      if (meetView) {
        // seated: look around from your chair, but stay facing the table
        yaw = Math.max(-1.15, Math.min(1.15, yaw));
        pitch = Math.max(-0.55, Math.min(0.3, pitch));
        camera.position.copy(meetView.eye);
        const a = meetView.base - yaw;
        const dy = Math.atan2(meetView.target.y - meetView.eye.y, Math.hypot(meetView.target.x - meetView.eye.x, meetView.target.z - meetView.eye.z));
        const pp = dy - pitch * 0.9;
        camera.lookAt(meetView.eye.x + Math.sin(a) * Math.cos(pp), meetView.eye.y + Math.sin(pp), meetView.eye.z + Math.cos(a) * Math.cos(pp));
        if (Math.abs(fov - 68) > 0.05) {
          fov = 68;
          camera.fov = fov;
          camera.updateProjectionMatrix();
        }
      }
      const cd = where === 'inside' ? Math.min(dist, 9) : dist;
      const cp = Math.cos(pitch);
      if (!meetView) camera.position.set(pos.x + Math.sin(yaw) * cp * cd, Math.max(0.55, 1.4 + Math.sin(pitch) * cd), pos.z + Math.cos(yaw) * cp * cd);
      if (!meetView && where === 'inside' && interior) {
        const b = interior.bounds;
        camera.position.x = Math.max(b.minX, Math.min(b.maxX, camera.position.x));
        camera.position.z = Math.max(b.minZ - 0.5, Math.min(b.maxZ, camera.position.z));
      }
      const wantFov = running && speedNow > 1 ? 63 : 55;
      if (!meetView && Math.abs(fov - wantFov) > 0.05) {
        fov += (wantFov - fov) * Math.min(1, dt * 6);
        camera.fov = fov;
        camera.updateProjectionMatrix();
      }
      // tilting the view below the horizon aims the camera up, so the sky, the skyline and the boards can be seen
      const hd = Math.max(1.5, Math.hypot(camera.position.x - pos.x, camera.position.z - pos.z));
      if (!meetView) camera.lookAt(pos.x, 1.3 + (where === 'inside' ? 1.1 : 0) + Math.max(0, -pitch) * hd * 1.8, pos.z);
      sun.position.set(pos.x + sky.light[0] * 80, sky.light[1] * 80, pos.z + sky.light[2] * 80);
      sun.target.position.set(pos.x, 0, pos.z);

      const target = findTarget();
      const key = target ? `${target.kind}:${target.label}` : null;
      if (key !== lastPrompt) {
        lastPrompt = key;
        setPrompt(target);
      }
      if (++tick % 8 === 0) drawMap();
      if (!isReady && (world.nearReady(pos) || t > 6)) {
        isReady = true;
        setReady(true);
      }
      if (++shadowTick % 3 === 0) renderer.shadowMap.needsUpdate = true;
      // adaptive resolution: if frames take too long, draw fewer pixels; give them back when there is headroom
      perfAcc += dt;
      if (++perfN >= 40) {
        const avg = perfAcc / perfN;
        perfAcc = 0;
        perfN = 0;
        if (perfCool > 0) perfCool--;
        else if (avg > 1 / 36 && pr > 0.65) {
          pr = Math.max(0.65, pr - 0.15);
          renderer.setPixelRatio(pr);
          resize();
          perfCool = 2;
        } else if (avg < 1 / 57 && pr < prMax) {
          pr = Math.min(prMax, pr + 0.1);
          renderer.setPixelRatio(pr);
          resize();
          perfCool = 3;
        }
      }
      renderer.render(scene, camera);
    };
    loop();

    return () => {
      disposed = true;
      cancelAnimationFrame(raf);
      window.removeEventListener('keydown', kd);
      window.removeEventListener('keyup', ku);
      window.removeEventListener('blur', blur);
      ro.disconnect();
      el.removeEventListener('pointerdown', pd);
      el.removeEventListener('pointermove', pm);
      el.removeEventListener('pointerup', pu);
      el.removeEventListener('pointercancel', pu);
      el.removeEventListener('wheel', wheel);
      pad?.removeEventListener('pointerdown', tds);
      pad?.removeEventListener('pointermove', tmv);
      pad?.removeEventListener('pointerup', tup);
      pad?.removeEventListener('pointercancel', tup);
      api.current = null;
      voice?.stop();
      window.clearInterval(presenceTimer);
      for (const id of [...remotes.keys()]) dropRemote(id);
      interior?.dispose();
      world.dispose();
      player.dispose();
      for (const n of npcs) n.ch.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      renderer.domElement.remove();
    };
    // the scene is built once per city (day); look changes go through api.setLook
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slots, day, start, startSeat, startAt?.x, startAt?.z]);

  useEffect(() => {
    api.current?.setLook(look);
    try {
      localStorage.setItem(LOOK_KEY, JSON.stringify(look));
    } catch {
      /* ignore */
    }
  }, [look, ready]);

  // doors can be locked or unlocked while you are here: check every few seconds
  useEffect(() => {
    const ids = stores.filter((s) => !s.demo).map((s) => s.id);
    if (!ids.length) return;
    let alive = true;
    const run = async () => {
      try {
        const r = await fetch(`/api/city/locks?ids=${ids.join(',')}`, { cache: 'no-store' });
        const j = (await r.json()) as { locked: string[] };
        if (!alive) return;
        const set = new Set(j.locked);
        const next: Record<string, boolean> = {};
        for (const id of ids) {
          next[id] = set.has(id);
          if ((locksRef.current[id] ?? stores.find((s) => s.id === id)?.locked ?? false) !== next[id]) {
            api.current?.setLocked(id, next[id]);
            if (next[id]) api.current?.leaveIfLocked(id);
          }
        }
        setLocks(next);
      } catch {
        /* offline */
      }
    };
    const id = window.setInterval(run, 15_000);
    return () => {
      alive = false;
      window.clearInterval(id);
    };
  }, [stores]);

  // while inside a store: who is asking for a seat, and how the tasks stand (shown on the boards)
  const insideId = inside !== null && !stores[inside]?.demo ? stores[inside].id : null;
  useEffect(() => {
    if (!insideId) {
      setRoomReq({ pending: [], mine: [], isOwner: false, approveSeats: false });
      return;
    }
    let alive = true;
    const run = async () => {
      try {
        const r = await fetch(`/api/city/room?product=${encodeURIComponent(insideId)}`, { cache: 'no-store' });
        const j = (await r.json()) as {
          ok: boolean;
          requests?: { pending: RoomRequest[]; mine: RoomRequest[]; isOwner: boolean; approveSeats: boolean };
          tasks?: { id: string; seatId: string | null; title: string; due: string | null; status: CityStore['tasks'][number]['status'] }[];
          seats?: { id: string; status: string }[];
        };
        if (!alive || !j.ok || !j.requests) return;
        setRoomReq(j.requests);
        api.current?.setRequests(j.requests.pending);
        const base = storesRef.current.find((x) => x.id === insideId);
        if (base && j.tasks && j.seats) {
          const known = new Set(['open', 'taken', 'submitted', 'revision', 'approved', 'rejected']);
          const next: CityStore = {
            ...base,
            tasks: j.tasks.map((t) => ({ id: t.id, seatId: t.seatId, title: t.title, due: t.due, status: t.status })),
            seats: base.seats.map((x) => {
              const fresh = j.seats!.find((y) => y.id === x.id);
              return fresh && known.has(fresh.status) ? { ...x, status: fresh.status as CityStore['seats'][number]['status'] } : x;
            }),
          };
          api.current?.refreshRoom(next);
        }
      } catch {
        /* offline */
      }
    };
    run();
    const id = window.setInterval(run, 5000);
    return () => {
      alive = false;
      window.clearInterval(id);
    };
  }, [insideId]);

  useEffect(() => {
    const esc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setDialog(null);
        setPanel(null);
        (document.activeElement as HTMLElement | null)?.blur?.();
      }
    };
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, []);

  // remember where you stood, so coming back from a normal web page continues from there
  useEffect(() => {
    // not until the city has been on screen a moment: a page that is about to redirect must not overwrite the saved spot
    let armed = false;
    const arm = window.setTimeout(() => (armed = true), 2500);
    const save = () => {
      const w = api.current?.where();
      if (!armed || !w || !viewer) return;
      try {
        localStorage.setItem(RESUME_KEY, JSON.stringify({ day, x: +w.x.toFixed(1), z: +w.z.toFixed(1), store: api.current?.insideSlug() ?? '', ts: Date.now() }));
      } catch {
        /* storage blocked */
      }
    };
    const id = window.setInterval(save, 2000);
    window.addEventListener('pagehide', save);
    return () => {
      window.clearInterval(id);
      window.clearTimeout(arm);
      window.removeEventListener('pagehide', save);
      save();
    };
  }, [day, viewer]);
  // opened /city with no place and no day, but you were last in another day's city: go back there
  useEffect(() => {
    if (start || startSeat || startAt || day !== today) return;
    try {
      const r = JSON.parse(localStorage.getItem(RESUME_KEY) ?? 'null') as { day: string; ts: number } | null;
      if (r && r.day !== day && /^\d{4}-\d{2}-\d{2}$/.test(r.day) && Date.now() - r.ts < 6 * 3600_000 && !window.location.search) router.replace(`/city?day=${r.day}`);
    } catch {
      /* ignore */
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const closeHelp = () => {
    setPanel(null);
    try {
      localStorage.setItem('wm_city_seen', '1');
    } catch {
      /* ignore */
    }
  };
  const current = inside !== null ? stores[inside] : null;
  const currentLocked = current ? (locks[current.id] ?? current.locked) : false;
  const toggleLock = async () => {
    if (!current || lockBusy) return;
    setLockBusy(true);
    const r = await setDoorLockAction(current.id, !currentLocked);
    setLockBusy(false);
    if (r.ok) {
      setLocks((l) => ({ ...l, [current.id]: r.locked }));
      api.current?.setLocked(current.id, r.locked);
      say(r.locked ? 'Door locked. Only you and your team can come in.' : 'Door unlocked.');
    } else say(r.error);
  };
  const copyText = async (text: string, what: string) => {
    try {
      await navigator.clipboard.writeText(text);
      say(`${what} copied. Paste it anywhere to invite someone.`);
    } catch {
      window.prompt('Copy this link', text);
    }
  };
  const base = siteUrl.replace(/\/$/, '');
  const placeLink = () => {
    const w = api.current?.where();
    if (!w) return null;
    return `${base}/city?day=${day}&at=${w.x.toFixed(1)},${w.z.toFixed(1)}`;
  };
  const storeLink = (st: CityStore) => `${base}/city?day=${st.day}&store=${encodeURIComponent(st.slug)}`;
  const shareTarget: CityStore | null = current ?? (prompt?.kind === 'door' ? stores[prompt.store] : null);
  const toChat = (text: string) => {
    window.dispatchEvent(new CustomEvent('city-share', { detail: text }));
    setShareOpen(false);
    setChatOpen(true);
  };
  const decide = async (r: RoomRequest, approve: boolean) => {
    setDeciding(r.id);
    const res = await decideRequestAction(r.id, approve);
    setDeciding(null);
    if (res.ok) {
      say(approve ? `${r.name} may now take the seat. The approval lasts 48 hours.` : 'Request declined.');
      setRoomReq((q) => ({ ...q, pending: q.pending.filter((x) => x.id !== r.id) }));
      api.current?.setRequests(roomReq.pending.filter((x) => x.id !== r.id));
    } else say(res.error);
  };
  const filtered = stores.map((s, i) => ({ s, i })).filter(({ s }) => !q.trim() || `${s.name} ${s.category} ${s.tagline}`.toLowerCase().includes(q.trim().toLowerCase()));
  const sky = skyAt(hour ?? cityHour(now));
  const otherDays = myStores.filter((m) => m.day !== day);

  return (
    <div className={meet ? 'city city-seated' : 'city'} ref={mount}>
      {failed ? (
        <div className="city-fail">
          <p>{failed}</p>
          <Link className="btn btn-ember" href="/">
            Use the list view
          </Link>
        </div>
      ) : null}
      {!ready && !failed ? <div className="city-loading">Building the city…</div> : null}

      <div className="city-top">
        <Link href="/" className="city-chip" aria-label="Back to the list view">
          ← List view
        </Link>
        <div className="city-day" aria-live="polite">
          {prevDay ? (
            <Link href={`/city?day=${prevDay}`} aria-label="Previous day">
              ◀
            </Link>
          ) : (
            <span aria-hidden="true" style={{ opacity: 0.3 }}>◀</span>
          )}
          <span className="city-day-t">
            <b>{current ? current.name : dayLabel(day)}</b>
            <small>
              {sky.daylight > 0.5 ? '☀' : '🌙'} {clockLabel(hour !== undefined ? new Date(Date.UTC(2000, 0, 1, Math.floor(hour), Math.round((hour % 1) * 60))) : now)} UTC · {day === today ? 'today' : 'past day'}
            </small>
          </span>
          {nextDay ? (
            <Link href={`/city?day=${nextDay}`} aria-label="Next day">
              ▶
            </Link>
          ) : (
            <span aria-hidden="true" style={{ opacity: 0.3 }}>▶</span>
          )}
        </div>
        <div className="city-actions">
          {!guest ? (
            <button type="button" className="city-chip" onClick={() => setDialog({ kind: 'status' })} title="What you say above your head">
              {myStatus.text ? '✏️ Status' : '💬 Set status'}
            </button>
          ) : null}
          {inside === null ? (
            <button type="button" className="city-chip" onClick={() => setPanel(panel === 'directory' ? null : 'directory')}>
              Stores ({stores.length})
            </button>
          ) : (
            <>
              {current && !current.demo && (current.mine || current.seats.some((x) => x.mine)) ? (
                <button type="button" className="city-chip" onClick={() => api.current?.sit()}>
                  🪑 Sit at the table
                </button>
              ) : null}
              {current ? (
                <a className="city-chip" href={current.demo ? `/${current.slug}` : `/p/${current.slug}`} target="_blank" rel="noopener">
                  📄 Project details ↗
                </a>
              ) : null}
              {current?.mine && !current.demo ? (
                <button type="button" className="city-chip" onClick={() => setDialog({ kind: 'settings' })}>
                  ⚙️ Room settings
                </button>
              ) : null}
              {current?.mine && !current.demo ? (
                <button type="button" className="city-chip" onClick={toggleLock} disabled={lockBusy} aria-pressed={currentLocked}>
                  {currentLocked ? '🔒 Locked' : '🔓 Lock door'}
                </button>
              ) : null}
              <button type="button" className="city-chip" onClick={() => api.current?.exit()}>
                Leave store
              </button>
            </>
          )}
          <div className="city-share-wrap">
            <button type="button" className="city-chip" onClick={() => setShareOpen((v) => !v)} aria-expanded={shareOpen} aria-haspopup="menu">
              🔗 Share
            </button>
            {shareOpen ? (
              <div className="city-share" role="menu">
                {inside === null ? (
                  <button type="button" role="menuitem" onClick={() => { const l = placeLink(); if (l) copyText(l, 'Location link'); setShareOpen(false); }}>
                    📍 Copy link to where I stand
                  </button>
                ) : null}
                {shareTarget ? (
                  <button type="button" role="menuitem" onClick={() => { copyText(storeLink(shareTarget), 'Store link'); setShareOpen(false); }}>
                    🏬 Copy link to {shareTarget.name}
                  </button>
                ) : null}
                {inside === null ? (
                  <button type="button" role="menuitem" onClick={() => { const l = placeLink(); if (l) toChat(l); }}>
                    💬 Post my location in the chat
                  </button>
                ) : shareTarget ? (
                  <button type="button" role="menuitem" onClick={() => toChat(storeLink(shareTarget))}>
                    💬 Post this store in the chat
                  </button>
                ) : null}
                <p className="muted">To invite someone to a seat, open the seat and copy its link.</p>
              </div>
            ) : null}
          </div>
          <button type="button" className="city-chip" onClick={() => (guest ? setSignupAsk(true) : setPanel(panel === 'avatar' ? null : 'avatar'))}>
            Avatar
          </button>
          <button type="button" className="city-chip" onClick={() => (guest ? setSignupAsk(true) : api.current?.wave())} title="Wave (Q)">
            👋
          </button>
          <button type="button" className="city-chip" onClick={() => setPanel('help')} aria-label="Controls">
            ?
          </button>
        </div>
      </div>

      {current && !current.demo && (roomReq.isOwner ? roomReq.pending.length : roomReq.mine.length) ? (
        <div className="city-reqs" role="status" aria-live="polite">
          {roomReq.isOwner
            ? roomReq.pending.slice(0, 3).map((r) => (
                <div key={r.id} className="city-req">
                  <span>
                    <b>{r.name}</b> proposes for the <b style={{ color: ROLES[r.role as keyof typeof ROLES]?.color }}>{ROLES[r.role as keyof typeof ROLES]?.name ?? r.role}</b> seat{' '}
                    {r.note || r.link || r.imageUrl ? (
                      <button type="button" className="city-chip" onClick={() => setOpenReq(openReq === r.id ? null : r.id)} aria-expanded={openReq === r.id}>
                        {openReq === r.id ? 'Hide' : 'Read proposal'}
                      </button>
                    ) : null}
                    {openReq === r.id ? (
                      <span style={{ display: 'block', marginTop: 6, whiteSpace: 'pre-wrap', fontSize: 13 }}>
                        {r.note}
                        {r.link ? (
                          <>
                            <br />
                            <a href={r.link} target="_blank" rel="noopener noreferrer nofollow ugc">🔗 {r.link}</a>
                          </>
                        ) : null}
                        {r.imageUrl ? (
                          <>
                            <br />
                            <a href={r.imageUrl} target="_blank" rel="noopener">🖼 Attached image ↗</a>
                          </>
                        ) : null}
                      </span>
                    ) : null}
                  </span>
                  <button type="button" className="city-req-yes" disabled={deciding === r.id} onClick={() => decide(r, true)}>
                    Accept
                  </button>
                  <button type="button" className="city-req-no" disabled={deciding === r.id} onClick={() => decide(r, false)}>
                    Decline
                  </button>
                </div>
              ))
            : roomReq.mine.slice(0, 2).map((r) => (
                <div key={r.id} className="city-req">
                  <span>
                    Your request for the <b>{ROLES[r.role as keyof typeof ROLES]?.name ?? r.role}</b> seat:{' '}
                    <b>{r.status === 'approved' ? 'approved. Sit down within 48 hours!' : r.status === 'pending' ? 'waiting for the client' : r.status}</b>
                  </span>
                </div>
              ))}
        </div>
      ) : null}

      <canvas data-minimap width={170} height={170} className="city-map" hidden={inside !== null} aria-label="Map" />

      <div data-pad className="city-pad" style={{ display: touch ? 'block' : 'none' }}>
        <div data-knob className="city-knob" style={{ opacity: 0 }}>
          <div />
        </div>
      </div>

      {meet ? (
        <div className="city-meet" role="region" aria-label="Table meeting">
          <div className="city-meet-top">
            <b>🪑 Table meeting</b>
            <span>{meet.name}</span>
          </div>
          <ul className="city-meet-people">
            <li className={meet.voice?.meSpeaking ? 'talking' : ''}>
              <i /> You{meet.voice?.micMuted ? ' · muted' : ''}
            </li>
            {(meet.voice?.peers ?? []).map((p) => (
              <li key={p.handle} className={p.speaking ? 'talking' : p.connected ? '' : 'wait'}>
                <i /> {p.name}
                {p.muted ? ' · muted' : p.connected ? '' : ' · connecting…'}
              </li>
            ))}
            {meet.voice && meet.voice.peers.length === 0 ? <li className="wait"><i /> Waiting for others to sit down</li> : null}
          </ul>
          {meet.note ? <p className="city-meet-note">{meet.note}</p> : null}
          {meet.voice?.status === 'error' ? <p className="city-meet-note">{meet.voice.error}</p> : null}
          {meet.voice?.status === 'listen' ? <p className="city-meet-note">No microphone found or allowed: you can listen but not talk.</p> : null}
          <div className="city-meet-bar">
            <button type="button" onClick={() => api.current?.setMic(!(meet.voice?.micMuted ?? false))} disabled={!meet.voice || meet.voice.status === 'listen'} aria-pressed={meet.voice?.micMuted ?? false} className={meet.voice?.micMuted ? 'off' : ''}>
              {meet.voice?.micMuted ? '🔇 Mic off' : '🎙️ Mic on'}
            </button>
            <button type="button" onClick={() => api.current?.setSound(!(meet.voice?.deafened ?? false))} disabled={!meet.voice} aria-pressed={meet.voice?.deafened ?? false} className={meet.voice?.deafened ? 'off' : ''}>
              {meet.voice?.deafened ? '🔈 Sound off' : '🔊 Sound on'}
            </button>
            <button type="button" className="stand" onClick={() => api.current?.stand()}>
              Stand up <kbd>E</kbd>
            </button>
          </div>
          <p className="city-meet-hint">Drag to look around the table</p>
        </div>
      ) : null}
      {prompt && !meet ? (
        <button type="button" className={`city-prompt${prompt.kind === 'door' && prompt.blocked ? ' blocked' : ''}`} onClick={() => api.current?.interact()}>
          <kbd>{touch ? 'Tap' : 'E'}</kbd> {prompt.label}
        </button>
      ) : null}
      {toast ? (
        <div className="city-toast" role="status">
          {toast}
        </div>
      ) : null}

      {!touch ? (
        <div className="city-keys" aria-label="Keyboard shortcuts">
          <span>
            <kbd>W</kbd>
            <kbd>A</kbd>
            <kbd>S</kbd>
            <kbd>D</kbd> Move
          </span>
          <span>
            <kbd>Shift</kbd> Run
          </span>
          <span>
            <kbd>E</kbd> Interact
          </span>
          <span>
            <kbd>Q</kbd> Wave
          </span>
          <span>
            <kbd>T</kbd> Chat
          </span>
          <span>
            <kbd>Drag</kbd> Look
          </span>
          <span>
            <kbd>Scroll</kbd> Zoom
          </span>
        </div>
      ) : null}

      <ChatPanel
        day={day}
        room={current && !current.demo ? { productId: current.id, name: current.name, locked: currentLocked } : null}
        signedIn={Boolean(viewer)}
        open={chatOpen}
        onOpen={() => chatCtl.current.open()}
        onClose={() => setChatOpen(false)}
        onSaid={(t) => api.current?.say(t)}
        onHeard={(h, t) => api.current?.hear(h, t)}
        onGo={(href) => {
          if (!api.current?.go(href)) router.push(href);
        }}
      />

      {guest ? (
        <div className="city-guest" role="status">
          <span>👀 You are looking around. Sign up free to walk, chat and sit at tables.</span>
          <button type="button" className="city-chip" onClick={() => setSignupAsk(true)}>
            Join
          </button>
        </div>
      ) : null}
      {signupAsk ? (
        <div className="city-modal city-signup" role="dialog" aria-label="Sign up to enter the city">
          <button type="button" className="city-x" onClick={() => setSignupAsk(false)} aria-label="Close">
            ×
          </button>
          <h2 style={{ margin: '0 0 6px' }}>Join the market to walk in</h2>
          <p>Anyone can look around. To move, chat, open doors and sit at tables you need a free account. It takes a minute.</p>
          <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
            <Link className="btn btn-ember" href={`/signup?next=${encodeURIComponent('/city')}`}>
              Create a free account
            </Link>
            <Link className="btn btn-ghost" href={`/login?next=${encodeURIComponent('/city')}`}>
              Log in
            </Link>
            <button type="button" className="btn btn-ghost" onClick={() => setSignupAsk(false)}>
              Keep looking
            </button>
          </div>
        </div>
      ) : null}

      {fade ? <div className="city-fade" /> : null}

      {panel === 'help' ? (
        <div className="city-sheet" role="dialog" aria-label="Controls">
          <h2>Welcome to the Market</h2>
          <p>
            This is the city of <b>{dayLabel(day)}</b>. Every table created today is a store: walk to a door, go in and sit in an open seat to make a deal.
          </p>
          <ul>
            <li>
              <b>Move</b> W A S D or arrows. Hold <b>Shift</b> to run. On a phone: drag on the left side.
            </li>
            <li>
              <b>Look</b> drag with the mouse (or the right side of the screen). Scroll to zoom.
            </li>
            <li>
              <b>Interact</b> E, or tap the button near doors, seats, people and portals.
            </li>
            <li>
              <b>Chat</b> T. The city has a public chat and every store has its own room.
            </li>
            <li>
              <b>Other days</b> walk into the glowing portals on the plaza, or use the arrows at the top.
            </li>
          </ul>
          <p className="muted">Everyone sees the same sky: the city runs on UTC time. People you see are generated from the real members seated at each table.</p>
          <button type="button" className="btn btn-ember" onClick={closeHelp}>
            Start walking
          </button>
        </div>
      ) : null}

      {panel === 'directory' ? (
        <div className="city-side" role="dialog" aria-label="Stores">
          <div className="city-side-h">
            <b>Stores · {dayLabel(day)}</b>
            <button type="button" className="city-x" onClick={() => setPanel(null)} aria-label="Close">
              ×
            </button>
          </div>
          <input className="input" placeholder="Search stores" value={q} onChange={(e) => setQ(e.target.value)} />
          <ul className="city-list">
            {filtered.map(({ s, i }) => (
              <li key={s.id}>
                <button type="button" onClick={() => api.current?.teleport(i)}>
                  <span className="city-dot" style={{ background: s.mine ? '#ff5a1f' : s.state === 'open' ? '#58b26a' : '#9a958c' }} />
                  <span>
                    <b>
                      {(locks[s.id] ?? s.locked) ? '🔒 ' : ''}
                      {s.name}
                    </b>
                    <small>
                      {s.category} · {s.seats.filter((x) => x.status === 'open').length} open · {money(s.poolCents)}
                      {s.demo ? ' · example' : ''}
                    </small>
                  </span>
                </button>
              </li>
            ))}
            {!filtered.length ? <li className="muted">{stores.length ? 'No store matches.' : 'A quiet day: no tables were created. Try another day with the arrows at the top.'}</li> : null}
          </ul>
          {otherDays.length ? (
            <>
              <b style={{ fontSize: 13 }}>Your stores on other days</b>
              <ul className="city-list">
                {otherDays.map((m) => (
                  <li key={m.slug}>
                    <Link href={`/city?day=${m.day}&store=${encodeURIComponent(m.slug)}`} className="city-link-row">
                      <span>
                        <b>{m.name}</b>
                        <small>{dayLabel(m.day)}</small>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </>
          ) : null}
        </div>
      ) : null}

      {panel === 'avatar' ? <AvatarEditor look={look} setLook={setLook} onClose={() => setPanel(null)} reset={() => setLook(defaultLook)} signedIn={Boolean(viewer)} /> : null}

      {dialog?.kind === 'npc' ? <NpcDialog npc={dialog.npc} onClose={() => setDialog(null)} /> : null}
      {dialog?.kind === 'status' ? <StatusDialog current={myStatus} onClose={() => setDialog(null)} onSaved={(st) => { setMyStatus(st); api.current?.setStatus(st); say(st.text ? 'Your status is showing above your head.' : 'Status cleared.'); }} /> : null}
      {dialog?.kind === 'pool' ? <PoolDialog role={dialog.role} guest={guest} myStatus={myStatus} onClose={() => setDialog(null)} onPickMine={() => setDialog({ kind: 'status' })} /> : null}
      {dialog?.kind === 'player' ? <PlayerCard player={dialog.player} onClose={() => setDialog(null)} /> : null}
      {dialog?.kind === 'settings' && current && current.mine ? <SettingsDialog productId={current.id} slug={current.slug} limit={limits[current.id] ?? current.roomLimit} locked={currentLocked} onToggleLock={toggleLock} lockBusy={lockBusy} onLimit={(n) => setLimits((l) => ({ ...l, [current.id]: n }))} onClose={() => setDialog(null)} /> : null}
      {dialog && (dialog.kind === 'seat' || dialog.kind === 'creator') && current ? <DealDialog store={current} dialog={dialog} onClose={() => setDialog(null)} locked={currentLocked} onToggleLock={toggleLock} lockBusy={lockBusy} siteUrl={siteUrl} myRequest={dialog.kind === 'seat' ? (roomReq.mine.find((r) => r.seatId === dialog.seat.id && r.status !== 'cancelled' && r.status !== 'declined') ?? null) : null} onShareChat={toChat} /> : null}
    </div>
  );
}
