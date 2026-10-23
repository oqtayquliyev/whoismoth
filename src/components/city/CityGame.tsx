'use client';
// The walkable marketplace city. three.js scene + React HUD. Single player: other people appear as characters
// built from the real participants of each table. Everyone sees the same sky: the city clock is UTC.
import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import * as THREE from 'three';
import type { AvatarLook, CityStore } from '@/lib/city/types.ts';
import { layoutStores, storeBoxes, resolve, PLAZA_HALF, ROAD_HALF, avenueZ } from '@/lib/city/layout.ts';
import { lookFor, sanitizeLook } from '@/lib/city/look.ts';
import { PLAYER_OUTFITS, outfitForRole, type OutfitKey } from '@/lib/city/outfits.ts';
import { cityHour, clockLabel, dayLabel, skyAt, type Sky } from '@/lib/city/time.ts';
import { ROLES, money } from '@/lib/roles.ts';
import { setDoorLockAction } from '@/app/actions/city.ts';
import { createCharacter, type Character } from './character.ts';
import { buildWorld, type World } from './world.ts';
import { buildInterior, type Interior } from './interior.ts';
import { ChatPanel } from './ChatPanel.tsx';
import { AvatarEditor, DealDialog, NpcDialog, type NpcInfo } from './CityPanels.tsx';

type Viewer = { name: string; handle: string } | null;
type DialogState = null | { kind: 'seat'; seat: CityStore['seats'][number] } | { kind: 'creator' } | { kind: 'npc'; npc: NpcInfo };
type Target =
  | { kind: 'door'; store: number; label: string; blocked: boolean }
  | { kind: 'seat'; seat: CityStore['seats'][number]; label: string }
  | { kind: 'creator'; label: string }
  | { kind: 'exit'; label: string }
  | { kind: 'portal'; day: string | null; label: string }
  | { kind: 'npc'; npc: NpcInfo; label: string };

export interface CityProps {
  stores: CityStore[];
  viewer: Viewer;
  start?: string;
  day: string;
  today: string;
  prevDay: string | null;
  nextDay: string | null;
  myStores: { slug: string; name: string; day: string }[];
  /** Preview the sky at a given city hour (for screenshots). Normal visitors always see the live city clock. */
  hour?: number;
}

const LOOK_KEY = 'wm_city_look';
const PR = 0.42;
const WALK = 3.4;
const RUN = 7.6;

interface Npc {
  ch: Character;
  info: NpcInfo;
  mode: 'stand' | 'walk' | 'patrol';
  speed: number;
  to: THREE.Vector3;
  z0: number;
  a: number;
  r: number;
  say?: string[];
  next: number;
}

const TIPS = [
  'Press Q to wave. Press T to chat.',
  'Hold Shift to run!',
  'Doors with a red lock belong to clients who want to work in private.',
  'Every store here is a real table with real money on it.',
  'Keep deals on WhoIsMoth: it is how the money stays safe.',
  'Walk into the glowing portals to visit yesterday’s city.',
];

export default function CityGame({ stores, viewer, start, day, today, prevDay, nextDay, myStores, hour }: CityProps) {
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

  const api = useRef<{ interact(): void; teleport(i: number): void; setLook(l: AvatarLook): void; wave(): void; exit(): void; say(t: string): void; setLocked(id: string, v: boolean): void; leaveIfLocked(id: string): void } | null>(null);
  const modal = useRef(false);
  modal.current = dialog !== null || panel === 'avatar' || panel === 'directory' || panel === 'help';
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
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: !mobile, powerPreference: 'high-performance' });
    } catch {
      setFailed('Your browser could not start 3D graphics.');
      return;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, mobile ? 1.5 : 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    host.appendChild(renderer.domElement);
    renderer.domElement.style.touchAction = 'none';
    renderer.domElement.style.display = 'block';

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#bfe3f7');
    scene.fog = new THREE.Fog('#cfe8f5', 110, 380);
    const camera = new THREE.PerspectiveCamera(55, 1, 0.1, 2500);
    const hemi = new THREE.HemisphereLight('#dff0ff', '#7d8f5a', 1.0);
    scene.add(hemi);
    const sun = new THREE.DirectionalLight('#fff1d6', 2.1);
    sun.castShadow = true;
    sun.shadow.mapSize.set(mobile ? 1024 : 2048, mobile ? 1024 : 2048);
    const sc = sun.shadow.camera;
    const SH = mobile ? 30 : 42;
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
    let player: Character = createCharacter(playerLook, viewer?.name ?? 'You');
    scene.add(player.group);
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
      const ch = createCharacter({ ...lookFor(lookSeed), outfit }, label);
      ch.group.position.set(x, 0, z);
      scene.add(ch.group);
      npcs.push({ ch, info, mode, speed: 1.2, to: new THREE.Vector3(x, 0, z), z0: z, a: 0, r: 9.6, next: 3 + Math.random() * 5, ...o });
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
    addNpc('moth-mascot', 'mascot', 'Moth · Mascot', { title: 'Moth the mascot', subtitle: 'Your guide to the market', lines: ['Flap flap! Every table is a little shop here. Walk up to a door and press E.', TIPS[Math.floor(Math.random() * TIPS.length)]], links: [{ href: '/how-it-works', label: 'How it works' }] }, 'patrol', 0, 0, { r: 8.2, a: 2, speed: 1.0, say: TIPS });
    for (let i = 0; i < 2; i++) addNpc(`courier-${i}`, 'courier', 'Courier', { title: 'Courier', subtitle: 'Delivering parcels', lines: ['Fresh deliveries for the clients! Busy day.'], links: [] }, 'walk', (i - 0.5) * 40, -(ROAD_HALF + 1.6), { z0: -(ROAD_HALF + 1.6), speed: 1.9 });
    const handles: { handle: string; role: CityStore['seats'][number]['role'] }[] = [];
    for (const s of list) for (const seat of s.seats) if (seat.handle && !handles.some((h) => h.handle === seat.handle)) handles.push({ handle: seat.handle, role: seat.role });
    const citizens = Math.min(mobile ? 7 : 12, Math.max(6, handles.length + 4));
    const avCount = Math.max(1, ...slots.map((s) => s.avenue + 1));
    for (let i = 0; i < citizens; i++) {
      const h = handles[i];
      const av = Math.floor(Math.random() * avCount);
      const z0 = (av === 0 ? 0 : avenueZ(av)) + (Math.random() < 0.5 ? -1 : 1) * (ROAD_HALF + 1.7);
      const outfit = h ? outfitForRole(h.role) : PLAYER_OUTFITS[(i * 3 + 1) % PLAYER_OUTFITS.length];
      const info: NpcInfo = h
        ? { title: `@${h.handle}`, subtitle: 'Neighbour', lines: ['A member of the market. Open the profile to see their record.'], links: [{ href: `/u/${h.handle}`, label: 'View profile' }] }
        : { title: 'Neighbour', subtitle: 'Out for a walk', lines: [TIPS[i % TIPS.length]], links: [] };
      addNpc(h?.handle ?? `neighbour-${day}-${i}`, outfit, h ? `@${h.handle}` : undefined, info, 'walk', (Math.random() - 0.5) * (ext.maxX - ext.minX) * 0.8, z0, { z0, speed: 1.1 + Math.random() * 0.6 });
    }

    const placeAt = (i: number) => {
      const s = slots[i];
      if (!s) return;
      pos.set(s.doorX, 0, s.doorZ + (s.rotY === Math.PI ? 0.6 : -0.6));
      heading = s.rotY + Math.PI;
      yaw = s.rotY;
    };
    const si = start ? list.findIndex((s) => s.slug === start) : -1;
    if (si >= 0) placeAt(si);
    else {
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
      if (k === 't' || k === 'enter' || k === '/') {
        if (modal.current) return;
        e.preventDefault();
        keys.clear();
        chatCtl.current.open();
        return;
      }
      if (modal.current) return;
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
      pitch = Math.max(0.15, Math.min(1.35, pitch + (e.clientY - lastY) * 0.005));
      lastX = e.clientX;
      lastY = e.clientY;
    };
    const pu = () => {
      dragging = false;
    };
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
        pitch = Math.max(0.15, Math.min(1.35, pitch + (e.clientY - ty) * 0.006));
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
        consider(Math.hypot(pos.x - interior.exit.x, pos.z - interior.exit.z), 1.7, { kind: 'exit', label: 'Leave the store' });
      }
      return best ? (best as { d: number; t: Target }).t : null;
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
        world.group.visible = false;
        for (const n of npcs) n.ch.group.visible = false;
        where = 'inside';
        insideIdx = i;
        pos.copy(interior.spawn);
        heading = Math.PI;
        yaw = 0;
        pitch = window.innerWidth < 700 ? 1.0 : 0.62;
        dist = window.innerWidth < 700 ? 9 : 5.5;
        interiorSky();
        setInside(i);
        setPanel(null);
      });
    };
    const leave = () => {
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
        setDialog(null);
      });
    };
    const interact = () => {
      const t = findTarget();
      if (!t) return;
      if (t.kind === 'door') {
        if (t.blocked) sayRef.current('The client locked this door. Only people seated at the table can come in.');
        else enter(t.store);
      } else if (t.kind === 'exit') leave();
      else if (t.kind === 'seat') setDialog({ kind: 'seat', seat: t.seat });
      else if (t.kind === 'creator') setDialog({ kind: 'creator' });
      else if (t.kind === 'npc') setDialog({ kind: 'npc', npc: t.npc });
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
        player = createCharacter(l, viewer?.name ?? 'You');
        player.group.position.copy(p);
        player.group.rotation.y = r;
        scene.add(player.group);
      },
      wave: () => player.wave(),
      say: (t) => player.say(t, 6),
      setLocked: (id, v) => world.setLocked(id, v),
      leaveIfLocked: (id) => {
        if (where === 'inside' && list[insideIdx]?.id === id && !list[insideIdx].member) {
          sayRef.current('The client locked the door. Please leave the store.');
          leave();
        }
      },
    };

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
    const loop = () => {
      raf = requestAnimationFrame(loop);
      const dt = Math.min(0.05, clock.getDelta());
      t += dt;
      let ix = joy.x;
      let iy = joy.y;
      if (!modal.current) {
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
        world.update(t, dt, pos, camera);
        // the city's people
        for (const n of npcs) {
          const p = n.ch.group.position;
          const far = Math.hypot(p.x - pos.x, p.z - pos.z) > (mobile ? 60 : 95);
          n.ch.group.visible = !far;
          if (far && n.mode === 'walk') continue;
          if (n.mode === 'patrol') {
            n.a += (n.speed / n.r) * dt;
            const nx = Math.cos(n.a) * n.r;
            const nz = Math.sin(n.a) * n.r;
            n.ch.group.rotation.y = Math.atan2(nx - p.x, nz - p.z);
            p.set(nx, 0, nz);
            n.ch.update(dt, Math.abs(n.speed));
          } else if (n.mode === 'walk') {
            const dx = n.to.x - p.x;
            const dz = n.to.z - p.z;
            const d = Math.hypot(dx, dz);
            if (d < 0.6) {
              n.to.set(ext.minX + 10 + Math.random() * (ext.maxX - ext.minX - 20), 0, n.z0);
              if (Math.random() < 0.2) n.ch.wave();
            } else {
              p.x += (dx / d) * n.speed * dt;
              p.z += (dz / d) * n.speed * dt;
              n.ch.group.rotation.y = Math.atan2(dx, dz);
            }
            n.ch.update(dt, d < 0.6 ? 0 : n.speed);
          } else n.ch.update(dt, 0);
          if (n.say) {
            n.next -= dt;
            if (n.next < 0 && Math.hypot(p.x - pos.x, p.z - pos.z) < 22) {
              n.ch.say(n.say[Math.floor(Math.random() * n.say.length)], 5);
              n.next = 14 + Math.random() * 10;
            }
          }
        }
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
      const cd = where === 'inside' ? Math.min(dist, 9) : dist;
      const cp = Math.cos(pitch);
      camera.position.set(pos.x + Math.sin(yaw) * cp * cd, 1.4 + Math.sin(pitch) * cd, pos.z + Math.cos(yaw) * cp * cd);
      if (where === 'inside' && interior) {
        const b = interior.bounds;
        camera.position.x = Math.max(b.minX, Math.min(b.maxX, camera.position.x));
        camera.position.z = Math.max(b.minZ - 0.5, Math.min(b.maxZ, camera.position.z));
      }
      const wantFov = running && speedNow > 1 ? 63 : 55;
      if (Math.abs(fov - wantFov) > 0.05) {
        fov += (wantFov - fov) * Math.min(1, dt * 6);
        camera.fov = fov;
        camera.updateProjectionMatrix();
      }
      camera.lookAt(pos.x, 1.3, pos.z);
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
      interior?.dispose();
      world.dispose();
      player.dispose();
      for (const n of npcs) n.ch.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    };
    // the scene is built once per city (day); look changes go through api.setLook
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slots, day, start]);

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
  const filtered = stores.map((s, i) => ({ s, i })).filter(({ s }) => !q.trim() || `${s.name} ${s.category} ${s.tagline}`.toLowerCase().includes(q.trim().toLowerCase()));
  const sky = skyAt(hour ?? cityHour(now));
  const otherDays = myStores.filter((m) => m.day !== day);

  return (
    <div className="city" ref={mount}>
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
          {inside === null ? (
            <button type="button" className="city-chip" onClick={() => setPanel(panel === 'directory' ? null : 'directory')}>
              Stores ({stores.length})
            </button>
          ) : (
            <>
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
          <button type="button" className="city-chip" onClick={() => setPanel(panel === 'avatar' ? null : 'avatar')}>
            Avatar
          </button>
          <button type="button" className="city-chip" onClick={() => api.current?.wave()} title="Wave (Q)">
            👋
          </button>
          <button type="button" className="city-chip" onClick={() => setPanel('help')} aria-label="Controls">
            ?
          </button>
        </div>
      </div>

      <canvas data-minimap width={170} height={170} className="city-map" hidden={inside !== null} aria-label="Map" />

      <div data-pad className="city-pad" style={{ display: touch ? 'block' : 'none' }}>
        <div data-knob className="city-knob" style={{ opacity: 0 }}>
          <div />
        </div>
      </div>

      {prompt ? (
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
      />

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
      {dialog && dialog.kind !== 'npc' && current ? <DealDialog store={current} dialog={dialog} onClose={() => setDialog(null)} locked={currentLocked} onToggleLock={toggleLock} lockBusy={lockBusy} /> : null}
    </div>
  );
}
