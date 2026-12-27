// Reusable Whoismoth Motion Design System tokens.
// Hardware-accelerated timings and curves shared across marketing, studio, dashboard, and storefronts.

export const MOTION_DURATION = {
  instant: 110,
  fast: 180,
  normal: 280,
  emphasis: 440,
  reveal: 560,
  holdConfirm: 1150,
} as const;

export const MOTION_EASING = {
  standard: 'cubic-bezier(0.22, 1, 0.36, 1)',
  snappy: 'cubic-bezier(0.32, 0.72, 0, 1)',
  springSoft: 'cubic-bezier(0.34, 1.42, 0.64, 1)',
  exit: 'cubic-bezier(0.4, 0, 1, 1)',
} as const;

export const MOTION_STAGGER_MS = 55;

export interface MotionSpec {
  id: number;
  name: string;
  trigger: string;
  durationMs: number;
  easing: string;
  reducedMotion: string;
}

export const KEY_MOTION_SPECS: MotionSpec[] = [
  { id: 1, name: 'Toggle squash', trigger: 'click', durationMs: 240, easing: MOTION_EASING.springSoft, reducedMotion: 'Instant knob snap' },
  { id: 2, name: 'Hold to confirm', trigger: 'pointerdown', durationMs: 1150, easing: 'linear', reducedMotion: 'Static progress bar fill' },
  { id: 3, name: 'Magnetic button', trigger: 'pointermove', durationMs: 160, easing: MOTION_EASING.standard, reducedMotion: 'Disabled transform offset' },
  { id: 4, name: 'Tab pill glide', trigger: 'tab change', durationMs: 280, easing: MOTION_EASING.snappy, reducedMotion: 'Instant active style' },
  { id: 5, name: 'Skeleton handoff', trigger: 'data load', durationMs: 360, easing: MOTION_EASING.standard, reducedMotion: 'Instant opacity swap' },
  { id: 6, name: 'Button to progress', trigger: 'async submit', durationMs: 320, easing: MOTION_EASING.standard, reducedMotion: 'Text loading label' },
  { id: 11, name: 'Elastic input', trigger: 'focus', durationMs: 200, easing: MOTION_EASING.standard, reducedMotion: 'Border ring only' },
  { id: 12, name: 'Cursor spotlight', trigger: 'pointermove', durationMs: 180, easing: 'ease-out', reducedMotion: 'Hidden radial glow' },
  { id: 20, name: 'Perspective hover', trigger: 'pointermove', durationMs: 200, easing: MOTION_EASING.standard, reducedMotion: 'Flat card surface' },
  { id: 29, name: 'Counter roll', trigger: 'value change', durationMs: 620, easing: MOTION_EASING.standard, reducedMotion: 'Immediate number render' },
];
