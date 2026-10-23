// The WhoIsMoth moth, as a little 3D model: a statue for the plaza and a small live one that flutters over tables.
import * as THREE from 'three';

export interface Moth {
  group: THREE.Group;
  /** Flaps the wings. `speed` is flaps per second. */
  update(t: number, speed?: number): void;
  dispose(): void;
}

const ORANGE = '#ff5a1f';
const AMBER = '#ffb02e';
const CREAM = '#fff1d6';

export function createMoth(opts: { statue?: boolean; shiny?: boolean; upright?: boolean } = {}): Moth {
  const own: { dispose(): void }[] = [];
  const m = (color: string, rough = 0.55, metal = 0, emissive?: string) => {
    const x = new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, emissive: emissive ?? '#000000', emissiveIntensity: emissive ? 0.35 : 0 });
    own.push(x);
    return x;
  };
  const g = <T extends THREE.BufferGeometry>(geo: T): T => {
    own.push(geo);
    return geo;
  };
  const metal = opts.shiny ? 0.35 : 0;
  const root = new THREE.Group();
  const body = new THREE.Mesh(g(new THREE.CapsuleGeometry(0.11, 0.42, 6, 12)), m('#4a3328', 0.9));
  body.rotation.x = Math.PI / 2;
  body.castShadow = true;
  root.add(body);
  const fur = new THREE.Mesh(g(new THREE.SphereGeometry(0.13, 12, 10)), m(CREAM, 0.9));
  fur.position.set(0, 0.02, 0.12);
  fur.scale.set(1, 0.9, 1.2);
  root.add(fur);
  const head = new THREE.Mesh(g(new THREE.SphereGeometry(0.1, 12, 10)), m('#4a3328', 0.9));
  head.position.set(0, 0.03, 0.34);
  root.add(head);
  for (const sx of [-1, 1]) {
    const eye = new THREE.Mesh(g(new THREE.SphereGeometry(0.03, 8, 8)), m('#111', 0.2));
    eye.position.set(sx * 0.055, 0.06, 0.41);
    root.add(eye);
    const ant = new THREE.Mesh(g(new THREE.CylinderGeometry(0.008, 0.008, 0.34, 5)), m('#3a2a22'));
    ant.position.set(sx * 0.1, 0.2, 0.44);
    ant.rotation.set(0.6, 0, -sx * 0.45);
    root.add(ant);
    const tip = new THREE.Mesh(g(new THREE.SphereGeometry(0.022, 6, 6)), m(AMBER, 0.4, 0, AMBER));
    tip.position.set(sx * 0.19, 0.34, 0.52);
    root.add(tip);
  }

  const wings: { pivot: THREE.Group; side: number; base: number }[] = [];
  const wing = (side: number, z: number, sx: number, sz: number, color: string, tilt: number) => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.08, 0.06, z);
    const geo = g(new THREE.SphereGeometry(1, 20, 12));
    const w = new THREE.Mesh(geo, m(color, 0.5, metal));
    w.scale.set(sx, 0.035, sz);
    w.position.set(side * sx * 0.92, 0, 0);
    w.castShadow = true;
    pivot.add(w);
    // lighter rim and an eye-spot, like a real moth
    const rim = new THREE.Mesh(geo, m(CREAM, 0.7, metal));
    rim.scale.set(sx * 0.98, 0.03, sz * 1.0);
    rim.position.set(side * sx * 0.95, -0.012, 0);
    pivot.add(rim);
    const spot = new THREE.Mesh(g(new THREE.CylinderGeometry(0.11 * sz, 0.11 * sz, 0.012, 16)), m('#2a1a40', 0.4));
    spot.position.set(side * sx * 1.15, 0.022, 0);
    pivot.add(spot);
    const dot = new THREE.Mesh(g(new THREE.CylinderGeometry(0.05 * sz, 0.05 * sz, 0.012, 12)), m(CREAM, 0.4));
    dot.position.set(side * sx * 1.15, 0.03, 0);
    pivot.add(dot);
    pivot.rotation.y = side * tilt;
    root.add(pivot);
    wings.push({ pivot, side, base: 0 });
  };
  for (const s of [-1, 1]) {
    wing(s, 0.12, 0.62, 0.42, ORANGE, -0.25);
    wing(s, -0.12, 0.42, 0.3, AMBER, 0.3);
  }
  const pose = opts.upright ? 0.12 : opts.statue ? 0.95 : 0;
  const update = (t: number, speed = 6) => {
    const f = opts.statue ? Math.sin(t * 0.9) * 0.08 : Math.sin(t * speed * Math.PI * 2) * 0.75;
    for (const w of wings) w.pivot.rotation.z = w.side * (pose + f + 0.15);
  };
  update(0);
  // upright: body vertical and wings facing the viewer, like a crest
  const outer = new THREE.Group();
  if (opts.upright) root.rotation.set(-Math.PI / 2, 0, Math.PI); // head up, top of the wings toward the viewer
  outer.add(root);
  return {
    group: outer,
    update,
    dispose: () => own.forEach((o) => o.dispose()),
  };
}
