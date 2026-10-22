'use client';
// The walkable marketplace city. three.js scene + React HUD. Single player: other people appear as characters
// built from the real participants of each table.
import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import * as THREE from 'three';
import type { AvatarLook, CityStore, CitySeat } from '@/lib/city/types.ts';
import { layoutStores, storeBoxes, resolve, cityExtent, avenueZ, ROAD_HALF, PLAZA_HALF } from '@/lib/city/layout.ts';
import { lookFor, sanitizeLook, SKIN, HAIR, TOP, BOTTOM, SHOES, HAIR_STYLES, ACCESSORIES } from '@/lib/city/look.ts';
import { ROLES, money } from '@/lib/roles.ts';
import { ActionForm, SubmitButton } from '@/components/FormKit.tsx';
import { claimSeatAction } from '@/app/actions/tables.ts';
import { createCharacter, type Character } from './character.ts';
import { buildWorld, type World } from './world.ts';
import { buildInterior, INTERIOR_OFFSET, type Interior } from './interior.ts';

type Viewer = { name: string; handle: string } | null;
type Target =
  | { kind: 'door'; store: number; label: string }
  | { kind: 'seat'; seat: CitySeat; label: string }
  | { kind: 'creator'; label: string }
  | { kind: 'exit'; label: string };

const LOOK_KEY = 'wm_city_look';
const PR = 0.42; // player radius

export default function CityGame({ stores, viewer, start }: { stores: CityStore[]; viewer: Viewer; start?: string }) {
  const mount = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState<string | null>(null);
  const [inside, setInside] = useState<number | null>(null);
  const [prompt, setPrompt] = useState<Target | null>(null);
  const [dialog, setDialog] = useState<null | { kind: 'seat'; seat: CitySeat } | { kind: 'creator' }>(null);
  const [panel, setPanel] = useState<null | 'directory' | 'avatar' | 'help'>('help');
  const [night, setNight] = useState(false);
  const [fade, setFade] = useState(false);
  const [q, setQ] = useState('');
  const defaultLook = useMemo(() => lookFor(viewer?.handle ?? 'guest'), [viewer]);
  const [look, setLook] = useState<AvatarLook>(defaultLook);
  const [touch, setTouch] = useState(false);

  const api = useRef<{ interact(): void; teleport(i: number): void; setLook(l: AvatarLook): void; setNight(n: boolean): void; wave(): void; exit(): void } | null>(null);
  const modal = useRef(false);
  modal.current = dialog !== null || panel === 'avatar' || panel === 'directory';

  const slots = useMemo(() => layoutStores(stores.length), [stores.length]);
  const storesRef = useRef(stores);
  storesRef.current = stores;

  // load the saved look once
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
    const host = mount.current;
    if (!host) return;
    let disposed = false;
    const mobile = window.matchMedia('(pointer: coarse)').matches || window.innerWidth < 800;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: !mobile, powerPreference: 'high-performance' });
    } catch (e) {
      setFailed('Your browser could not start 3D graphics.');
      return;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, mobile ? 1.5 : 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    host.appendChild(renderer.domElement);
    renderer.domElement.style.touchAction = 'none';
    renderer.domElement.style.display = 'block';

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#bfe3f7');
    scene.fog = new THREE.Fog('#cfe8f5', 70, 240);
    const camera = new THREE.PerspectiveCamera(55, 1, 0.1, 500);
    const hemi = new THREE.HemisphereLight('#dff0ff', '#8a9a70', 1.0);
    scene.add(hemi);
    const sun = new THREE.DirectionalLight('#fff1d6', 2.1);
    sun.castShadow = true;
    sun.shadow.mapSize.set(mobile ? 1024 : 2048, mobile ? 1024 : 2048);
    const sc = sun.shadow.camera;
    const SH = mobile ? 28 : 38;
    sc.left = -SH;
    sc.right = SH;
    sc.top = SH;
    sc.bottom = -SH;
    sc.near = 1;
    sc.far = 140;
    sun.shadow.bias = -0.0004;
    sun.shadow.normalBias = 0.03;
    scene.add(sun, sun.target);

    const list = storesRef.current;
    const world: World = buildWorld(list, slots, mobile);
    scene.add(world.group);
    const boxes = storeBoxes(slots);
    const ext = cityExtent(slots);

    // player
    let playerLook = look;
    let player: Character = createCharacter(playerLook, viewer?.name ?? 'You');
    scene.add(player.group);
    const pos = new THREE.Vector3(0, 0, 15);
    let heading = Math.PI;
    let yaw = 0;
    let pitch = 0.42;
    let dist = 7.5;
    let where: 'street' | 'inside' = 'street';
    let interior: Interior | null = null;
    let insideIdx = -1;

    // wanderers: real participants first, then generic neighbours
    const walkers: { ch: Character; to: THREE.Vector3; speed: number; z0: number }[] = [];
    const names: string[] = [];
    for (const s of list) for (const seat of s.seats) if (seat.handle && !names.includes(seat.handle)) names.push(seat.handle);
    const WALKERS = Math.min(mobile ? 8 : 14, Math.max(6, names.length + 4));
    for (let i = 0; i < WALKERS; i++) {
      const handle = names[i];
      const ch = createCharacter(lookFor(handle ?? `neighbour-${i}`), handle ? `@${handle}` : undefined);
      const av = Math.floor(Math.random() * Math.max(1, Math.max(0, ...slots.map((s) => s.avenue)) + 1));
      const z0 = (av === 0 ? 0 : avenueZ(av)) + (Math.random() < 0.5 ? -1 : 1) * (ROAD_HALF + 1.6);
      ch.group.position.set((Math.random() - 0.5) * (ext.maxX - ext.minX) * 0.8, 0, z0);
      scene.add(ch.group);
      walkers.push({ ch, to: new THREE.Vector3(ch.group.position.x, 0, z0), speed: 1.1 + Math.random() * 0.6, z0 });
    }

    const placeAt = (i: number) => {
      const s = slots[i];
      if (!s) return;
      pos.set(s.doorX, 0, s.doorZ + (s.rotY === Math.PI ? 0.6 : -0.6));
      heading = s.rotY + Math.PI;
      yaw = s.rotY;
    };
    // start: at the requested store, otherwise on the plaza looking at the fountain
    const si = start ? list.findIndex((s) => s.slug === start) : -1;
    if (si >= 0) placeAt(si);
    else {
      pos.set(0, 0, 14);
      heading = Math.PI;
      yaw = 0;
    }

    // input
    const keys = new Set<string>();
    const joy = { x: 0, y: 0 };
    const kd = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.tagName === 'INPUT' || (e.target as HTMLElement)?.tagName === 'TEXTAREA') return;
      const k = e.key.toLowerCase();
      if (modal.current) return;
      if (k === 'e' || k === 'enter') {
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
      if (e.pointerType === 'touch') return; // touch is handled by the on-screen pad
      dragging = true;
      lastX = e.clientX;
      lastY = e.clientY;
      el.setPointerCapture(e.pointerId);
    };
    const pm = (e: PointerEvent) => {
      if (!dragging) return;
      yaw -= (e.clientX - lastX) * 0.006;
      pitch = Math.max(0.1, Math.min(1.2, pitch + (e.clientY - lastY) * 0.005));
      lastX = e.clientX;
      lastY = e.clientY;
    };
    const pu = () => {
      dragging = false;
    };
    el.addEventListener('pointerdown', pd);
    el.addEventListener('pointermove', pm);
    el.addEventListener('pointerup', pu);
    el.addEventListener('pointercancel', pu);
    el.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        dist = Math.max(3.5, Math.min(16, dist + e.deltaY * 0.01));
      },
      { passive: false },
    );

    // touch: left half = move stick, right half = look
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
        if (knob) knob.firstElementChild?.setAttribute('style', `transform:translate(${dx * k * 28}px,${dy * k * 28}px)`);
      } else if (e.pointerId === lookId) {
        yaw -= (e.clientX - tx) * 0.008;
        pitch = Math.max(0.1, Math.min(1.2, pitch + (e.clientY - ty) * 0.006));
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

    // interaction targets
    let target: Target | null = null;
    const findTarget = (): Target | null => {
      let best: { d: number; t: Target } | null = null;
      const consider = (d: number, max: number, t: Target) => {
        if (d < max && (!best || d < best.d)) best = { d, t };
      };
      if (where === 'street') {
        world.stores.forEach((b, i) => {
          const d = Math.hypot(pos.x - b.door.x, pos.z - b.door.z);
          consider(d, 3.4, { kind: 'door', store: i, label: `Enter ${b.store.name}` });
        });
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

    const enter = (i: number) => {
      fadeTo(() => {
        const b = world.stores[i];
        interior?.group.removeFromParent();
        interior?.dispose();
        interior = buildInterior(b.store);
        scene.add(interior.group);
        world.group.visible = false;
        for (const w of walkers) w.ch.group.visible = false;
        where = 'inside';
        insideIdx = i;
        pos.copy(interior.spawn);
        heading = Math.PI;
        yaw = 0;
        pitch = 0.62;
        dist = window.innerWidth < 700 ? 8.5 : 5.5;
        scene.background = new THREE.Color('#e9dcc6');
        (scene.fog as THREE.Fog).near = 60;
        (scene.fog as THREE.Fog).far = 200;
        (scene.fog as THREE.Fog).color.set('#e9dcc6');
        hemi.intensity = 1.25;
        sun.intensity = 1.6;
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
        for (const w of walkers) w.ch.group.visible = true;
        where = 'street';
        const i = insideIdx;
        placeAt(i);
        pos.z += slots[i].rotY === Math.PI ? -1.4 : 1.4;
        pitch = 0.42;
        dist = 7.5;
        (scene.fog as THREE.Fog).near = 70;
        (scene.fog as THREE.Fog).far = 240;
        world.setNight(nightRef, scene, sun, hemi);
        insideIdx = -1;
        setInside(null);
      });
    };
    let nightRef = false;
    const interact = () => {
      const t = findTarget();
      if (!t) return;
      if (t.kind === 'door') enter(t.store);
      else if (t.kind === 'exit') leave();
      else if (t.kind === 'seat') setDialog({ kind: 'seat', seat: t.seat });
      else if (t.kind === 'creator') setDialog({ kind: 'creator' });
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
      setNight: (n) => {
        nightRef = n;
        if (where === 'street') world.setNight(n, scene, sun, hemi);
      },
      wave: () => player.wave(),
    };

    // resize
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

    // minimap
    const mm = host.querySelector<HTMLCanvasElement>('[data-minimap]');
    const mctx = mm?.getContext('2d') ?? null;
    const drawMap = () => {
      if (!mm || !mctx || where !== 'street') return;
      const W = mm.width;
      const H = mm.height;
      mctx.clearRect(0, 0, W, H);
      mctx.fillStyle = 'rgba(255,250,241,0.92)';
      mctx.fillRect(0, 0, W, H);
      const sx = W / (ext.maxX - ext.minX);
      const sz = H / (ext.maxZ - ext.minZ);
      const s = Math.min(sx, sz);
      const ox = W / 2 - ((ext.maxX + ext.minX) / 2) * s;
      const oz = H / 2 - ((ext.maxZ + ext.minZ) / 2) * s;
      mctx.fillStyle = '#d9d3c6';
      const av = Math.max(1, ...slots.map((q2) => q2.avenue + 1));
      for (let a = 0; a < av; a++) mctx.fillRect(0, oz + (a === 0 ? 0 : avenueZ(a)) * s - ROAD_HALF * s, W, ROAD_HALF * 2 * s);
      mctx.fillRect(ox - PLAZA_HALF * s, 0, PLAZA_HALF * 2 * s, H);
      for (const b of world.stores) {
        mctx.fillStyle = b.store.mine ? '#e8553d' : b.store.state === 'open' ? '#4a7bd6' : '#9a958c';
        mctx.fillRect(ox + (b.slot.x - 6) * s, oz + (b.slot.z - 4.5) * s, 12 * s, 9 * s);
      }
      mctx.fillStyle = '#1b1a21';
      mctx.beginPath();
      mctx.arc(ox + pos.x * s, oz + pos.z * s, 3.5, 0, Math.PI * 2);
      mctx.fill();
    };

    // loop
    const clock = new THREE.Clock();
    let raf = 0;
    let t = 0;
    let mapTick = 0;
    let lastPrompt: string | null = null;
    let speedNow = 0;
    const loop = () => {
      raf = requestAnimationFrame(loop);
      const dt = Math.min(0.05, clock.getDelta());
      t += dt;
      // movement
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
      const run = keys.has('shift') || m > 0.92 ? 1.55 : 1;
      const v = 3.2 * run;
      const fwdX = -Math.sin(yaw);
      const fwdZ = -Math.cos(yaw);
      const rtX = Math.cos(yaw);
      const rtZ = -Math.sin(yaw);
      const mx = fwdX * iy + rtX * ix;
      const mz = fwdZ * iy + rtZ * ix;
      speedNow = Math.hypot(mx, mz) * v;
      if (speedNow > 0.01) {
        pos.x += mx * v * dt;
        pos.z += mz * v * dt;
        const target2 = Math.atan2(mx, mz);
        let d = target2 - heading;
        d = Math.atan2(Math.sin(d), Math.cos(d));
        heading += d * Math.min(1, dt * 12);
      }
      if (where === 'street') {
        const r = resolve(pos.x, pos.z, PR, boxes);
        pos.x = r.x;
        pos.z = r.z;
        // fountain
        const fx = pos.x - world.fountain.x;
        const fz = pos.z - world.fountain.z;
        const fd = Math.hypot(fx, fz);
        if (fd < world.fountain.r + PR) {
          pos.x = world.fountain.x + (fx / (fd || 1)) * (world.fountain.r + PR);
          pos.z = world.fountain.z + (fz / (fd || 1)) * (world.fountain.r + PR);
        }
        pos.x = Math.max(ext.minX, Math.min(ext.maxX, pos.x));
        pos.z = Math.max(ext.minZ, Math.min(ext.maxZ, pos.z));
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
      player.update(dt, speedNow);

      // wanderers
      if (where === 'street') {
        world.update(t);
        for (const w of walkers) {
          const p = w.ch.group.position;
          const dx = w.to.x - p.x;
          const dz = w.to.z - p.z;
          const d = Math.hypot(dx, dz);
          if (d < 0.6) {
            w.to.set(ext.minX + 10 + Math.random() * (ext.maxX - ext.minX - 20), 0, w.z0);
            if (Math.random() < 0.2) w.ch.wave();
          } else {
            p.x += (dx / d) * w.speed * dt;
            p.z += (dz / d) * w.speed * dt;
            w.ch.group.rotation.y = Math.atan2(dx, dz);
          }
          w.ch.update(dt, d < 0.6 ? 0 : w.speed);
        }
      }

      // camera
      const cd = where === 'inside' ? Math.min(dist, 9) : dist;
      const cp = Math.cos(pitch);
      camera.position.set(pos.x + Math.sin(yaw) * cp * cd, pos.y + 1.4 + Math.sin(pitch) * cd, pos.z + Math.cos(yaw) * cp * cd);
      if (where === 'inside' && interior) {
        const b = interior.bounds;
        camera.position.x = Math.max(b.minX, Math.min(b.maxX, camera.position.x));
        camera.position.z = Math.max(b.minZ - 0.5, Math.min(b.maxZ, camera.position.z));
      }
      camera.lookAt(pos.x, 1.3, pos.z);
      sun.position.set(pos.x + 28, 46, pos.z + 18);
      sun.target.position.set(pos.x, 0, pos.z);

      // prompt
      target = findTarget();
      const key = target ? `${target.kind}:${target.label}` : null;
      if (key !== lastPrompt) {
        lastPrompt = key;
        setPrompt(target);
      }
      if (++mapTick % 8 === 0) drawMap();
      renderer.render(scene, camera);
    };
    loop();
    setReady(true);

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
      pad?.removeEventListener('pointerdown', tds);
      pad?.removeEventListener('pointermove', tmv);
      pad?.removeEventListener('pointerup', tup);
      api.current = null;
      interior?.dispose();
      world.dispose();
      player.dispose();
      for (const w of walkers) w.ch.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    };
    // the scene is built once per set of stores; look changes go through api.setLook
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slots, start]);

  useEffect(() => {
    api.current?.setLook(look);
    try {
      localStorage.setItem(LOOK_KEY, JSON.stringify(look));
    } catch {
      /* ignore */
    }
  }, [look, ready]);
  useEffect(() => {
    api.current?.setNight(night);
  }, [night, ready]);
  useEffect(() => {
    const esc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setDialog(null);
        setPanel(null);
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
  const filtered = stores.map((s, i) => ({ s, i })).filter(({ s }) => !q.trim() || `${s.name} ${s.category} ${s.tagline}`.toLowerCase().includes(q.trim().toLowerCase()));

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
        <div className="city-place" aria-live="polite">
          {current ? current.name : 'WhoIsMoth Market'}
        </div>
        <div className="city-actions">
          {inside === null ? (
            <button type="button" className="city-chip" onClick={() => setPanel(panel === 'directory' ? null : 'directory')}>
              Stores ({stores.length})
            </button>
          ) : (
            <button type="button" className="city-chip" onClick={() => api.current?.exit()}>
              Leave store
            </button>
          )}
          <button type="button" className="city-chip" onClick={() => setPanel(panel === 'avatar' ? null : 'avatar')}>
            Avatar
          </button>
          <button type="button" className="city-chip" onClick={() => setNight((n) => !n)} aria-pressed={night} title="Day or night">
            {night ? '☀' : '☾'}
          </button>
          <button type="button" className="city-chip" onClick={() => api.current?.wave()} title="Wave (Q)">
            👋
          </button>
          <button type="button" className="city-chip" onClick={() => setPanel('help')} aria-label="Controls">
            ?
          </button>
        </div>
      </div>

      <canvas data-minimap width={160} height={160} className="city-map" hidden={inside !== null} aria-label="Map" />

      <div data-pad className="city-pad" style={{ display: touch ? 'block' : 'none' }}>
        <div data-knob className="city-knob" style={{ opacity: 0 }}>
          <div />
        </div>
      </div>

      {prompt ? (
        <button type="button" className="city-prompt" onClick={() => api.current?.interact()}>
          <kbd>{touch ? 'Tap' : 'E'}</kbd> {prompt.label}
        </button>
      ) : null}

      {fade ? <div className="city-fade" /> : null}

      {panel === 'help' ? (
        <div className="city-sheet" role="dialog" aria-label="Controls">
          <h2>Welcome to the Market</h2>
          <p>Every table on WhoIsMoth is a store. Walk to a door, go in, and sit in an open seat to make a deal.</p>
          <ul>
            <li>
              <b>Move</b> W A S D or arrows (Shift to run). On a phone: drag on the left side.
            </li>
            <li>
              <b>Look</b> drag with the mouse, or drag on the right side. Scroll to zoom.
            </li>
            <li>
              <b>Interact</b> E, or tap the button that appears near doors, seats and people.
            </li>
          </ul>
          <p className="muted">It is single player: the people you see are generated from the real members seated at each table.</p>
          <button type="button" className="btn btn-ember" onClick={closeHelp}>
            Start walking
          </button>
        </div>
      ) : null}

      {panel === 'directory' ? (
        <div className="city-side" role="dialog" aria-label="Stores">
          <div className="city-side-h">
            <b>Stores</b>
            <button type="button" className="city-x" onClick={() => setPanel(null)} aria-label="Close">
              ×
            </button>
          </div>
          <input className="input" placeholder="Search stores" value={q} onChange={(e) => setQ(e.target.value)} />
          <ul className="city-list">
            {filtered.map(({ s, i }) => (
              <li key={s.id}>
                <button type="button" onClick={() => api.current?.teleport(i)}>
                  <span className="city-dot" style={{ background: s.mine ? '#e8553d' : s.state === 'open' ? '#58b26a' : '#9a958c' }} />
                  <span>
                    <b>{s.name}</b>
                    <small>
                      {s.category} · {s.seats.filter((x) => x.status === 'open').length} open · {money(s.poolCents)}
                      {s.demo ? ' · example' : ''}
                    </small>
                  </span>
                </button>
              </li>
            ))}
            {!filtered.length ? <li className="muted">No store matches.</li> : null}
          </ul>
        </div>
      ) : null}

      {panel === 'avatar' ? <AvatarEditor look={look} setLook={setLook} onClose={() => setPanel(null)} reset={() => setLook(defaultLook)} signedIn={Boolean(viewer)} /> : null}

      {dialog && current ? <DealDialog store={current} dialog={dialog} onClose={() => setDialog(null)} /> : null}
    </div>
  );
}

function Swatches({ label, colors, value, onPick }: { label: string; colors: readonly string[]; value: number; onPick: (i: number) => void }) {
  return (
    <div className="av-row">
      <span>{label}</span>
      <div>
        {colors.map((c, i) => (
          <button key={c} type="button" className="av-sw" style={{ background: c }} aria-pressed={i === value} aria-label={`${label} ${i + 1}`} onClick={() => onPick(i)} />
        ))}
      </div>
    </div>
  );
}

function AvatarEditor({ look, setLook, onClose, reset, signedIn }: { look: AvatarLook; setLook: (l: AvatarLook) => void; onClose: () => void; reset: () => void; signedIn: boolean }) {
  const set = (p: Partial<AvatarLook>) => setLook({ ...look, ...p });
  return (
    <div className="city-side city-avatar" role="dialog" aria-label="Avatar">
      <div className="city-side-h">
        <b>Your look</b>
        <button type="button" className="city-x" onClick={onClose} aria-label="Close">
          ×
        </button>
      </div>
      <Swatches label="Skin" colors={SKIN} value={look.skin} onPick={(i) => set({ skin: i })} />
      <div className="av-row">
        <span>Hair style</span>
        <div className="av-pills">
          {HAIR_STYLES.map((h) => (
            <button key={h} type="button" aria-pressed={look.hairStyle === h} onClick={() => set({ hairStyle: h })}>
              {h}
            </button>
          ))}
        </div>
      </div>
      <Swatches label="Hair colour" colors={HAIR} value={look.hair} onPick={(i) => set({ hair: i })} />
      <Swatches label="Top" colors={TOP} value={look.top} onPick={(i) => set({ top: i })} />
      <Swatches label="Trousers" colors={BOTTOM} value={look.bottom} onPick={(i) => set({ bottom: i })} />
      <Swatches label="Shoes" colors={SHOES} value={look.shoes} onPick={(i) => set({ shoes: i })} />
      <div className="av-row">
        <span>Extra</span>
        <div className="av-pills">
          {ACCESSORIES.map((a) => (
            <button key={a} type="button" aria-pressed={look.accessory === a} onClick={() => set({ accessory: a })}>
              {a}
            </button>
          ))}
        </div>
      </div>
      <div className="av-foot">
        <button type="button" className="btn btn-ghost" onClick={reset}>
          Reset
        </button>
        <button type="button" className="btn btn-ember" onClick={onClose}>
          Done
        </button>
      </div>
      <p className="muted" style={{ fontSize: 12 }}>
        Saved on this device. {signedIn ? '' : 'Sign in to be recognised by your name.'}
      </p>
    </div>
  );
}

function DealDialog({ store, dialog, onClose }: { store: CityStore; dialog: { kind: 'seat'; seat: CitySeat } | { kind: 'creator' }; onClose: () => void }) {
  const page = store.demo ? `/${store.slug}` : `/p/${store.slug}`;
  const back = `/city?store=${encodeURIComponent(store.slug)}`;
  if (dialog.kind === 'creator') {
    return (
      <div className="city-modal" role="dialog" aria-label={store.name}>
        <button type="button" className="city-x" onClick={onClose} aria-label="Close">
          ×
        </button>
        <p className="muted" style={{ margin: 0 }}>
          {store.category}
        </p>
        <h2 style={{ margin: '4px 0 8px' }}>{store.name}</h2>
        <p>{store.tagline}</p>
        <p>
          <b>The client asks:</b> {store.question}
        </p>
        <p className="muted">
          {money(store.poolCents)} on the table · {store.seats.filter((s) => s.status === 'open').length} of {store.seats.length} seats open · by {store.ownerName}
        </p>
        <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
          <Link className="btn btn-ember" href={page}>
            {store.mine ? 'Manage this table' : 'Open the full table'}
          </Link>
          <Link className="btn btn-ghost" href={`/u/${store.ownerHandle}`}>
            Client profile
          </Link>
        </div>
      </div>
    );
  }
  const seat = dialog.seat;
  const role = ROLES[seat.role];
  const open = seat.status === 'open' && store.state === 'open' && !store.demo && !store.mine;
  return (
    <div className="city-modal" role="dialog" aria-label={`${role?.name} seat`}>
      <button type="button" className="city-x" onClick={onClose} aria-label="Close">
        ×
      </button>
      <p className="muted" style={{ margin: 0 }}>
        {store.name} · seat {seat.step}
      </p>
      <h2 style={{ margin: '4px 0 8px', color: role?.color }}>
        {role?.name} · {money(seat.cents)}
      </h2>
      <p>{role?.asks}</p>
      {seat.status !== 'open' ? (
        <p>
          <b>{seat.name ?? 'Someone'}</b> holds this seat ({seat.status}).
          {seat.handle ? (
            <>
              {' '}
              <Link href={`/u/${seat.handle}`}>View profile</Link>
            </>
          ) : null}
        </p>
      ) : (
        <ul className="muted" style={{ paddingLeft: 18, margin: '0 0 10px' }}>
          <li>About {role?.minutes} minutes of work</li>
          <li>Task mode: {seat.mode.replace(/_/g, ' ')}</li>
          {seat.evidence ? <li>Proof needed: {seat.evidence}</li> : null}
          {seat.criteria ? <li>Accepted when: {seat.criteria}</li> : null}
          <li>Closes {new Date(store.deadline).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}</li>
        </ul>
      )}
      {open ? (
        <ActionForm action={claimSeatAction}>
          <input type="hidden" name="seatId" value={seat.id} />
          <input type="hidden" name="back" value={back} />
          <label className="check" style={{ display: 'flex', gap: 8, alignItems: 'flex-start', margin: '8px 0 12px' }}>
            <input type="checkbox" name="terms" />
            <span>I agree to the seat terms and the pay shown here.</span>
          </label>
          <SubmitButton pendingText="Taking the seat…">Shake hands and sit down</SubmitButton>
        </ActionForm>
      ) : (
        <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
          {seat.status === 'open' && store.mine ? <span className="muted">This is your own table.</span> : null}
          {seat.status === 'open' && store.demo ? <span className="muted">An example table: not claimable.</span> : null}
          <Link className="btn btn-ghost" href={page}>
            Open the full table
          </Link>
        </div>
      )}
    </div>
  );
}
