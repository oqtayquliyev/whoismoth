import { test } from 'node:test';
import assert from 'node:assert/strict';
import { layoutStores, storeBoxes, resolve, cityExtent, MAX_STORES, STORE_W, STORE_D, ROAD_HALF } from '../src/lib/city/layout.ts';
import { lookFor, sanitizeLook, SKIN, HAIR, TOP, hash } from '../src/lib/city/look.ts';

test('city layout: deterministic, no two stores overlap, doors face the road, extent contains every store', () => {
  const a = layoutStores(60);
  assert.deepEqual(a, layoutStores(60));
  assert.equal(layoutStores(500).length, MAX_STORES);
  assert.equal(layoutStores(0).length, 0);
  for (let i = 0; i < a.length; i++) {
    for (let j = i + 1; j < a.length; j++) {
      const dx = Math.abs(a[i].x - a[j].x);
      const dz = Math.abs(a[i].z - a[j].z);
      assert.ok(dx >= STORE_W || dz >= STORE_D, `stores ${i} and ${j} overlap`);
    }
  }
  const ext = cityExtent(a);
  for (const s of a) {
    assert.ok(s.x > ext.minX && s.x < ext.maxX && s.z > ext.minZ && s.z < ext.maxZ);
    // the doorstep is just outside the building, on the road side
    assert.ok(Math.abs(s.doorZ - s.z) > STORE_D / 2, 'door is outside the building');
    assert.ok(Math.abs(s.doorZ - s.z) < STORE_D / 2 + ROAD_HALF + 3, 'door is close to the road');
  }
});

test('collision: a walker is pushed out of a store but can pass along the street', () => {
  const slots = layoutStores(8);
  const boxes = storeBoxes(slots);
  const s = slots[0];
  const inside = resolve(s.x, s.z, 0.5, boxes);
  assert.ok(Math.abs(inside.x - s.x) >= STORE_W / 2 || Math.abs(inside.z - s.z) >= STORE_D / 2, 'pushed out of the middle of a store');
  const edge = resolve(s.x + STORE_W / 2 + 0.1, s.z, 0.5, boxes);
  assert.ok(edge.x >= s.x + STORE_W / 2 + 0.49, 'stays outside by the radius');
  const street = resolve(0, 0, 0.5, boxes);
  assert.deepEqual(street, { x: 0, z: 0 });
});

test('avatar looks: stable per person, always valid, and saved looks are sanitized', () => {
  assert.deepEqual(lookFor('kofimensah'), lookFor('kofimensah'));
  assert.notDeepEqual(lookFor('kofimensah'), lookFor('mayaowner'));
  assert.equal(hash('a'), hash('a'));
  for (let i = 0; i < 200; i++) {
    const l = lookFor('user' + i);
    assert.ok(l.skin < SKIN.length && l.hair < HAIR.length && l.top < TOP.length);
  }
  const base = lookFor('me');
  const bad = sanitizeLook({ skin: 99, hair: -1, hairStyle: 'mohawk', accessory: '<script>', top: 2.5, bottom: 1, shoes: '1' }, base);
  assert.deepEqual({ ...bad, bottom: base.bottom }, { ...base, bottom: base.bottom }, 'invalid fields fall back to the defaults');
  assert.equal(bad.bottom, 1, 'valid fields are kept');
  assert.deepEqual(sanitizeLook(null, base), base);
});
