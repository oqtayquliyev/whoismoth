// The city runs on one shared clock (UTC) so everyone, everywhere, sees the same morning, dusk and night.
// Each calendar day (UTC) is its own city. Pure functions, no three.js, so they are testable.

const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;
export const MAX_DAYS_BACK = 90;

export function cityDay(d = new Date()): string {
  return d.toISOString().slice(0, 10);
}

export function isDay(s: unknown): s is string {
  if (typeof s !== 'string' || !DAY_RE.test(s)) return false;
  const t = Date.parse(`${s}T00:00:00Z`);
  return Number.isFinite(t) && new Date(t).toISOString().slice(0, 10) === s;
}

export function shiftDay(day: string, n: number): string {
  return cityDay(new Date(Date.parse(`${day}T00:00:00Z`) + n * 86_400_000));
}

/** Clamps any input to a real day between MAX_DAYS_BACK days ago and today. */
export function clampDay(raw: unknown, now = new Date()): string {
  const today = cityDay(now);
  if (!isDay(raw)) return today;
  if (raw > today) return today;
  const oldest = shiftDay(today, -MAX_DAYS_BACK);
  return raw < oldest ? oldest : raw;
}

export function dayRange(day: string): { from: string; to: string } {
  return { from: `${day}T00:00:00.000Z`, to: `${shiftDay(day, 1)}T00:00:00.000Z` };
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const WEEK = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
export function dayLabel(day: string): string {
  const d = new Date(`${day}T00:00:00Z`);
  return `${WEEK[d.getUTCDay()]} ${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}

/** Fractional hour of the city clock, 0..24. */
export function cityHour(d = new Date()): number {
  return d.getUTCHours() + d.getUTCMinutes() / 60 + d.getUTCSeconds() / 3600;
}

export function clockLabel(d = new Date()): string {
  return `${String(d.getUTCHours()).padStart(2, '0')}:${String(d.getUTCMinutes()).padStart(2, '0')}`;
}

// ---- sky ----
type RGB = [number, number, number];
const hex = (h: string): RGB => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const toHex = (c: RGB) => '#' + c.map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('');
const mix = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

// hour, zenith, horizon, sun light colour
const KEYS: { h: number; top: string; horizon: string; sun: string }[] = [
  { h: 0, top: '#0a0f2e', horizon: '#1c2a5c', sun: '#8fa2ff' },
  { h: 5, top: '#1b2554', horizon: '#4f4a80', sun: '#a9a4ff' },
  { h: 6.5, top: '#5b8fd6', horizon: '#ffb27a', sun: '#ffc690' },
  { h: 9, top: '#2a7ce6', horizon: '#bfe3ff', sun: '#fff1d6' },
  { h: 15.5, top: '#2a7ce6', horizon: '#bfe3ff', sun: '#fff1d6' },
  { h: 17.5, top: '#4f7fd8', horizon: '#ffc58a', sun: '#ffb070' },
  { h: 19, top: '#3a3f86', horizon: '#ff8f66', sun: '#ff9a70' },
  { h: 20.5, top: '#141b46', horizon: '#2a3366', sun: '#8fa2ff' },
  { h: 24, top: '#0a0f2e', horizon: '#1c2a5c', sun: '#8fa2ff' },
];

export interface Sky {
  top: string;
  horizon: string;
  sunColor: string;
  /** 0 at night .. 1 at midday. */
  daylight: number;
  night: number;
  /** Unit vector pointing at the sun (or the moon at night, which keeps the shadows from flipping). */
  light: [number, number, number];
  sun: [number, number, number];
  moon: [number, number, number];
}

export function skyAt(hour: number): Sky {
  const h = ((hour % 24) + 24) % 24;
  let i = 0;
  while (i < KEYS.length - 2 && h >= KEYS[i + 1].h) i++;
  const a = KEYS[i];
  const b = KEYS[i + 1];
  const t = (h - a.h) / (b.h - a.h);
  const ang = ((h - 6) / 12) * Math.PI; // 0 at sunrise, pi at sunset
  const el = Math.sin(ang);
  const daylight = Math.max(0, Math.min(1, el * 2.5 + 0.1));
  const sun: [number, number, number] = [Math.cos(ang) * 0.8, Math.max(el, -1), -0.5];
  const moon: [number, number, number] = [-sun[0], -sun[1], 0.5];
  const useSun = el > 0.02;
  const src = useSun ? sun : moon;
  const len = Math.hypot(...src) || 1;
  const light: [number, number, number] = [src[0] / len, Math.max(0.35, src[1] / len), src[2] / len];
  return {
    top: toHex(mix(hex(a.top), hex(b.top), t)),
    horizon: toHex(mix(hex(a.horizon), hex(b.horizon), t)),
    sunColor: toHex(mix(hex(a.sun), hex(b.sun), t)),
    daylight,
    night: 1 - daylight,
    light,
    sun,
    moon,
  };
}
