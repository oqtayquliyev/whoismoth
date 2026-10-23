// Brand marks. A store shows the client's uploaded logo; stores without one get a mark drawn from their name and
// brand colour, so every store in the city looks like a real brand (and the example stores look real too).
// Also builds the big 3D logo that floats over a store and hangs in its room.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { CityStore } from '@/lib/city/types.ts';
import { hash } from '@/lib/city/look.ts';

export const BRAND_PALETTE = ['#ff5a1f', '#2f9e6b', '#3b5bdb', '#e0589a', '#7b5fd1', '#0b7285', '#d99300', '#c92a2a', '#1c7ed6', '#37b24d'];

export function brandColor(store: Pick<CityStore, 'brand' | 'slug' | 'name'>): string {
  if (/^#[0-9a-fA-F]{6}$/.test(store.brand)) return store.brand;
  return BRAND_PALETTE[hash(`${store.slug}|${store.name}`) % BRAND_PALETTE.length];
}

export function shade(hex: string, amount: number): string {
  const c = new THREE.Color(hex);
  const hsl = { h: 0, s: 0, l: 0 };
  c.getHSL(hsl);
  c.setHSL(hsl.h, hsl.s, Math.max(0, Math.min(1, hsl.l + amount)));
  return `#${c.getHexString()}`;
}

/** Draws the mark into a square of side s at (x, y). `img` is the uploaded logo, when there is one and it has loaded. */
export function drawMark(g: CanvasRenderingContext2D, x: number, y: number, s: number, store: Pick<CityStore, 'brand' | 'slug' | 'name'>, img: HTMLImageElement | null = null) {
  const col = brandColor(store);
  const h = hash(`${store.slug}|${store.name}|mark`);
  g.save();
  const shape = h % 3; // 0 rounded square, 1 circle, 2 hexagon
  const path = () => {
    g.beginPath();
    if (shape === 0) g.roundRect(x, y, s, s, s * 0.24);
    else if (shape === 1) g.arc(x + s / 2, y + s / 2, s / 2, 0, Math.PI * 2);
    else {
      for (let i = 0; i < 6; i++) {
        const a = Math.PI / 6 + (i * Math.PI) / 3;
        const px = x + s / 2 + Math.cos(a) * s * 0.5;
        const py = y + s / 2 + Math.sin(a) * s * 0.5;
        if (i === 0) g.moveTo(px, py);
        else g.lineTo(px, py);
      }
      g.closePath();
    }
  };
  if (img && img.naturalWidth) {
    g.fillStyle = '#ffffff';
    g.beginPath();
    g.roundRect(x, y, s, s, s * 0.2);
    g.fill();
    g.clip();
    const k = Math.min((s * 0.88) / img.naturalWidth, (s * 0.88) / img.naturalHeight);
    g.drawImage(img, x + (s - img.naturalWidth * k) / 2, y + (s - img.naturalHeight * k) / 2, img.naturalWidth * k, img.naturalHeight * k);
    g.restore();
    return;
  }
  path();
  const grad = g.createLinearGradient(x, y, x + s, y + s);
  grad.addColorStop(0, shade(col, 0.1));
  grad.addColorStop(1, shade(col, -0.12));
  g.fillStyle = grad;
  g.fill();
  g.clip();
  // soft highlight
  g.fillStyle = 'rgba(255,255,255,0.16)';
  g.beginPath();
  g.ellipse(x + s * 0.34, y + s * 0.2, s * 0.5, s * 0.3, -0.5, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#ffffff';
  g.strokeStyle = '#ffffff';
  g.lineCap = 'round';
  g.lineJoin = 'round';
  const cx = x + s / 2;
  const cy = y + s / 2;
  const u = s / 100;
  const glyph = (h >>> 4) % 8;
  const letter = (store.name.trim()[0] ?? '?').toUpperCase();
  if (glyph === 0) {
    // leaf
    g.beginPath();
    g.moveTo(cx - 26 * u, cy + 24 * u);
    g.quadraticCurveTo(cx - 30 * u, cy - 26 * u, cx + 26 * u, cy - 28 * u);
    g.quadraticCurveTo(cx + 30 * u, cy + 26 * u, cx - 26 * u, cy + 24 * u);
    g.fill();
    g.strokeStyle = col;
    g.lineWidth = 4 * u;
    g.beginPath();
    g.moveTo(cx - 22 * u, cy + 20 * u);
    g.lineTo(cx + 12 * u, cy - 12 * u);
    g.stroke();
  } else if (glyph === 1) {
    // bolt
    g.beginPath();
    g.moveTo(cx + 8 * u, cy - 34 * u);
    g.lineTo(cx - 20 * u, cy + 4 * u);
    g.lineTo(cx - 2 * u, cy + 4 * u);
    g.lineTo(cx - 8 * u, cy + 34 * u);
    g.lineTo(cx + 22 * u, cy - 8 * u);
    g.lineTo(cx + 4 * u, cy - 8 * u);
    g.closePath();
    g.fill();
  } else if (glyph === 2) {
    // rings
    g.lineWidth = 9 * u;
    g.beginPath();
    g.arc(cx - 10 * u, cy, 20 * u, 0, Math.PI * 2);
    g.stroke();
    g.beginPath();
    g.arc(cx + 12 * u, cy, 20 * u, 0, Math.PI * 2);
    g.stroke();
  } else if (glyph === 3) {
    // bars
    for (let i = 0; i < 4; i++) {
      const bh = (22 + i * 13) * u;
      g.beginPath();
      g.roundRect(cx - 34 * u + i * 19 * u, cy + 30 * u - bh, 12 * u, bh, 4 * u);
      g.fill();
    }
  } else if (glyph === 4) {
    // spark
    g.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      const r = i % 2 ? 11 * u : 34 * u;
      g.lineTo(cx + Math.cos(a - Math.PI / 2) * r, cy + Math.sin(a - Math.PI / 2) * r);
    }
    g.closePath();
    g.fill();
  } else if (glyph === 5) {
    // wave
    g.lineWidth = 9 * u;
    for (let k = -1; k <= 1; k++) {
      g.beginPath();
      g.moveTo(cx - 34 * u, cy + k * 20 * u);
      g.bezierCurveTo(cx - 16 * u, cy + k * 20 * u - 18 * u, cx - 2 * u, cy + k * 20 * u + 18 * u, cx + 34 * u, cy + k * 20 * u - 2 * u);
      g.stroke();
    }
  } else if (glyph === 6) {
    // mountains
    g.beginPath();
    g.moveTo(cx - 36 * u, cy + 28 * u);
    g.lineTo(cx - 10 * u, cy - 14 * u);
    g.lineTo(cx + 6 * u, cy + 8 * u);
    g.lineTo(cx + 18 * u, cy - 6 * u);
    g.lineTo(cx + 36 * u, cy + 28 * u);
    g.closePath();
    g.fill();
  } else {
    // monogram
    g.font = `800 ${s * 0.6}px Inter, system-ui, sans-serif`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(letter, cx, cy + s * 0.04);
  }
  g.restore();
}

export function logoCanvas(store: Pick<CityStore, 'brand' | 'slug' | 'name'>, size = 256, img: HTMLImageElement | null = null): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  drawMark(c.getContext('2d')!, size * 0.06, size * 0.06, size * 0.88, store, img);
  return c;
}

export interface Logo3D {
  group: THREE.Group;
  /** Face the camera a little and bob. Call every frame. */
  update(t: number): void;
  setNight(n: number): void;
  dispose(): void;
}

/** A thick, bevelled logo plaque that floats and turns gently. size is the width in metres. */
export function createLogo3D(store: CityStore, size: number): Logo3D {
  const col = brandColor(store);
  const h = hash(`${store.slug}|3d`);
  const coin = (hash(`${store.slug}|${store.name}|mark`) % 3) === 1;
  const group = new THREE.Group();
  const canvas = logoCanvas(store, 512, null);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  const face = new THREE.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: '#ffffff', emissiveIntensity: 0.25, roughness: 0.35, metalness: 0.05, transparent: true });
  const edge = new THREE.MeshStandardMaterial({ color: shade(col, -0.18), roughness: 0.3, metalness: 0.25 });
  const depth = size * 0.26;
  const body = coin ? new THREE.Mesh(new THREE.CylinderGeometry(size / 2, size / 2, depth, 40).rotateX(Math.PI / 2), edge) : new THREE.Mesh(new RoundedBoxGeometry(size, size, depth, 4, size * 0.1), edge);
  group.add(body);
  const plane = new THREE.PlaneGeometry(size * 0.98, size * 0.98);
  const front = new THREE.Mesh(plane, face);
  front.position.z = depth / 2 + 0.004;
  const back = new THREE.Mesh(plane, face);
  back.position.z = -depth / 2 - 0.004;
  back.rotation.y = Math.PI;
  group.add(front, back);
  // a little rim light ring behind, so the logo reads against any sky
  const halo = new THREE.Mesh(new THREE.RingGeometry(size * 0.56, size * 0.64, 40), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.35, side: THREE.DoubleSide, depthWrite: false }));
  halo.position.z = -depth / 2 - 0.02;
  group.add(halo);
  let alive = true;
  if (store.logoUrl) {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      if (!alive) return;
      const c = tex.image as HTMLCanvasElement;
      const g = c.getContext('2d')!;
      g.clearRect(0, 0, c.width, c.height);
      drawMark(g, c.width * 0.06, c.height * 0.06, c.width * 0.88, store, img);
      tex.needsUpdate = true;
    };
    img.src = store.logoUrl;
  }
  const phase = (h % 100) / 16;
  return {
    group,
    update(t) {
      group.rotation.y = Math.sin(t * 0.5 + phase) * 0.55;
      group.position.y = Math.sin(t * 1.2 + phase) * 0.12;
    },
    setNight(n) {
      face.emissiveIntensity = 0.25 + n * 0.45;
    },
    dispose() {
      alive = false;
      tex.dispose();
      face.dispose();
      edge.dispose();
      plane.dispose();
      body.geometry.dispose();
      halo.geometry.dispose();
      (halo.material as THREE.Material).dispose();
    },
  };
}
