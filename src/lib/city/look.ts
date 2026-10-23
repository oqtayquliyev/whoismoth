// Character looks. Deterministic from a seed (so the same person always looks the same to everyone), plus the
// palettes the avatar editor offers. Pure, no browser or server APIs.
import { PLAYER_OUTFITS } from './outfits.ts';
import type { AvatarLook } from './types.ts';

export const SKIN = ['#f6d7bd', '#eab98f', '#d29a6a', '#b07548', '#8a5530', '#5e3a22'];
export const HAIR = ['#1b1512', '#3d2a1e', '#6b4226', '#a8742f', '#d6b25e', '#b5442e', '#8e8e96', '#2f4b8c', '#7a3fa0'];
export const TOP = ['#ff5a4a', '#ff9f1c', '#ffd23f', '#3ec46d', '#1fb6b6', '#3b82f6', '#8b5cf6', '#ff6fb1', '#f4f1ea', '#2b3140', '#22b8f0', '#c6e83a'];
export const BOTTOM = ['#2f4b8c', '#3b82c4', '#8b6f47', '#9aa3af', '#2b2f3a', '#c9b79c', '#3a8f5a', '#b8403f', '#d6408b', '#7c3aed', '#14b8c4'];
export const SHOES = ['#f4f1ea', '#2b2f3a', '#8a5530', '#ff5a4a', '#3b82f6', '#ffd23f'];
export const HAIR_STYLES: AvatarLook['hairStyle'][] = ['short', 'long', 'bob', 'ponytail', 'bun', 'curly', 'afro', 'bald', 'cap'];
export const BUILDS = ['Slender', 'Regular', 'Broad'] as const;
export const ACCESSORIES: AvatarLook['accessory'][] = ['none', 'glasses', 'sunglasses', 'headphones', 'scarf', 'beanie', 'bucket', 'backpack'];
export const TOP_STYLES = ['T-shirt', 'Long sleeve', 'Puffer', 'Vest', 'Polo', 'Dress', 'Hoodie'] as const;
export const BOTTOM_STYLES = ['Trousers', 'Shorts', 'Striped', 'Skirt'] as const;

/** FNV-1a: a small, stable string hash. */
export function hash(seed: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}

/** Cheap seeded stream of numbers in [0, 1). */
export function rng(seed: string): () => number {
  let a = hash(seed) || 1;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function lookFor(seed: string): AvatarLook {
  const r = rng(seed);
  const pick = <T,>(a: readonly T[]) => a[Math.floor(r() * a.length)];
  const idx = (a: readonly unknown[]) => Math.floor(r() * a.length);
  return {
    skin: idx(SKIN),
    hairStyle: pick(HAIR_STYLES),
    hair: idx(HAIR),
    top: idx(TOP),
    bottom: idx(BOTTOM),
    shoes: idx(SHOES),
    accessory: r() < 0.5 ? pick(ACCESSORIES.slice(1)) : 'none',
    outfit: 'casual',
    build: Math.floor(r() * BUILDS.length),
    topStyle: Math.floor(r() * TOP_STYLES.length),
    bottomStyle: Math.floor(r() * BOTTOM_STYLES.length),
  };
}

const int = (v: unknown, n: number, d: number) => (typeof v === 'number' && Number.isInteger(v) && v >= 0 && v < n ? v : d);

/** Reads a saved look (localStorage can hold anything), falling back to safe values field by field. */
export function sanitizeLook(raw: unknown, fallback: AvatarLook): AvatarLook {
  const o = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  return {
    skin: int(o.skin, SKIN.length, fallback.skin),
    hair: int(o.hair, HAIR.length, fallback.hair),
    top: int(o.top, TOP.length, fallback.top),
    bottom: int(o.bottom, BOTTOM.length, fallback.bottom),
    shoes: int(o.shoes, SHOES.length, fallback.shoes),
    hairStyle: HAIR_STYLES.includes(o.hairStyle as never) ? (o.hairStyle as AvatarLook['hairStyle']) : fallback.hairStyle,
    accessory: ACCESSORIES.includes(o.accessory as never) ? (o.accessory as AvatarLook['accessory']) : fallback.accessory,
    outfit: PLAYER_OUTFITS.includes(o.outfit as never) ? (o.outfit as AvatarLook['outfit']) : fallback.outfit,
    build: int(o.build, BUILDS.length, fallback.build),
    topStyle: int(o.topStyle, TOP_STYLES.length, fallback.topStyle),
    bottomStyle: int(o.bottomStyle, BOTTOM_STYLES.length, fallback.bottomStyle),
  };
}
