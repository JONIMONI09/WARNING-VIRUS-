import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyXpGain,
  computeHeroStats,
  getUpgradeCost,
  isNewerUpdate,
  isNewerVersionManifest,
  resolveCircleCollisions,
  xpForLevel,
} from '../js/logic.js';

test('xp curve increases monotonically', () => {
  assert.equal(xpForLevel(1), 100);
  assert.ok(xpForLevel(2) > xpForLevel(1));
  assert.ok(xpForLevel(5) > xpForLevel(4));
});

test('applyXpGain handles multi-level jumps cleanly', () => {
  const result = applyXpGain(1, 0, 290); // 100 (lv2) + 165 (lv3) = 265, leftover 25
  assert.equal(result.level, 3);
  assert.equal(result.xp, 25);
  assert.equal(result.leveledUp, 2);
  assert.equal(result.nextXp, xpForLevel(3));
});

test('computeHeroStats scales damage, jump, speed, and HP properly', () => {
  const base = computeHeroStats(1, {}, 1);
  const upgraded = computeHeroStats(
    3,
    { attack: 2, jump: 2, speed: 2, vitality: 2 },
    4
  );
  assert.ok(upgraded.damage > base.damage);
  assert.ok(upgraded.ultraDamage > base.ultraDamage);
  assert.ok(upgraded.jumpVelocity > base.jumpVelocity);
  assert.ok(upgraded.walkSpeed > base.walkSpeed);
  assert.ok(upgraded.maxHp > base.maxHp);
  assert.equal(upgraded.weapon.id, 'starbreaker');
});

test('getUpgradeCost returns null when max level reached', () => {
  const lvl0 = getUpgradeCost('attack', 0);
  const lvl1 = getUpgradeCost('attack', 1);
  assert.ok(lvl1 > lvl0);
  assert.equal(getUpgradeCost('attack', 6), null);
});

test('resolveCircleCollisions clamps bounds and pushes out of pillars', () => {
  const clamped = resolveCircleCollisions(999, -999, 0.6, [], 72);
  assert.ok(clamped.x <= 70.4);
  assert.ok(clamped.z >= -70.4);

  const pushed = resolveCircleCollisions(0.2, 0, 0.6, [{ x: 0, z: 0, r: 1.0 }], 72);
  assert.ok(Math.hypot(pushed.x, pushed.z) >= 1.59);
});

test('isNewerUpdate only triggers on green CI newer than build timestamp', () => {
  assert.equal(
    isNewerUpdate('2026-12-19T13:00:00Z', '2026-12-19T13:05:00Z', 'success'),
    true
  );
  assert.equal(
    isNewerUpdate('2026-12-19T13:00:00Z', '2026-12-19T13:05:00Z', 'failure'),
    false
  );
  assert.equal(
    isNewerUpdate('2026-12-19T13:05:00Z', '2026-12-19T13:00:00Z', 'success'),
    false
  );
});

test('isNewerVersionManifest detects newer build timestamp', () => {
  assert.equal(
    isNewerVersionManifest(
      { version: '2.0.0', buildTimestamp: '2026-12-19T13:00:00Z' },
      { version: '2.1.0', buildTimestamp: '2026-12-19T14:00:00Z' }
    ),
    true
  );
  assert.equal(
    isNewerVersionManifest(
      { version: '2.0.0', buildTimestamp: '2026-12-19T13:00:00Z' },
      { version: '2.0.0', buildTimestamp: '2026-12-19T13:00:00Z' }
    ),
    false
  );
});
