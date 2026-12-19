import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { APP_VERSION, ARENA_HALF_SIZE, MAX_ENEMIES, MAX_SQUAD_ALLIES, MISSILE_SHELLS, REPO_SLUG, SPAWN_SHIELD_DURATION, STORY_CHAPTERS, WEAPON_TIERS } from '../js/config.js';
import { logger } from '../js/logger.js';
import {
  compareSemver,
  computeArmorMitigation,
  computeEscalatingCost,
  computeMaxShield,
  computeVehicleMobility,
  computeWaveConfig,
  isProjectileBlockedByWorld,
} from '../js/logic.js';
import { CURRENT_SAVE_SCHEMA_VERSION, sanitizeAndMigrateSave } from '../js/storage.js';
import {
  applyXpGain,
  canUnitDamage,
  clampVehicleSpawnPosition,
  assignDistinctMissileTargets,
  computeBodyguardBenefit,
  computeDaemonSpreadChance,
  computeScaledEnemyStats,
  separateCharacterPair,
  computeMoneyGain,
  computeVehicleRamOutcome,
  canPurchaseUpgradeLevel,
  computeTeamHireCost,
  findSafeSpawnAwayFromEnemies,
  findSafeSpawnPosition,
  pickAimLockTarget,
  requiredLevelForUpgrade,
  computeHeroStats,
  getUpgradeCost,
  isNewerUpdate,
  isNewerVersionManifest,
  isSimulationActive,
  resolveCircleCollisions,
  shouldTriggerGroundSlam,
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
  assert.equal(getUpgradeCost('attack', 99), null);
});

test('resolveCircleCollisions clamps bounds and pushes out of pillars', () => {
  const clamped = resolveCircleCollisions(999, -999, 0.6, [], 72);
  assert.ok(clamped.x <= 70.4);
  assert.ok(clamped.z >= -70.4);

  const pushed = resolveCircleCollisions(0.2, 0, 0.6, [{ x: 0, z: 0, r: 1.0 }], 72);
  assert.ok(Math.hypot(pushed.x, pushed.z) >= 1.59);
});

test('isSimulationActive pauses gameplay in Main Menu, Upgrades, and Dialogue', () => {
  assert.equal(isSimulationActive({ started: false, upgradeOpen: false, dialogueOpen: false }), false);
  assert.equal(isSimulationActive({ started: true, upgradeOpen: true, dialogueOpen: false }), false);
  assert.equal(isSimulationActive({ started: true, upgradeOpen: false, dialogueOpen: true }), false);
  assert.equal(isSimulationActive({ started: true, upgradeOpen: false, dialogueOpen: false }), true);
});

test('shouldTriggerGroundSlam respects height threshold', () => {
  assert.equal(shouldTriggerGroundSlam(2.0), false);
  assert.equal(shouldTriggerGroundSlam(4.2), true);
  assert.equal(shouldTriggerGroundSlam(12.5), true);
  assert.equal(shouldTriggerGroundSlam(NaN), false);
});

test('canUnitDamage enforces team rules and protects mentor', () => {
  assert.equal(canUnitDamage('hero', 'enemy'), true);
  assert.equal(canUnitDamage('ally', 'enemy'), true);
  assert.equal(canUnitDamage('enemy', 'hero'), true);
  assert.equal(canUnitDamage('enemy', 'ally'), true);
  assert.equal(canUnitDamage('hero', 'ally'), false);
  assert.equal(canUnitDamage('enemy', 'mentor'), false);
  assert.equal(canUnitDamage('hero', 'mentor'), false);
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

test('REPO_SLUG uses clean renamed repository slug without legacy naming', () => {
  assert.equal(REPO_SLUG, 'JONIMONI09/solaris-arena-3d');
  assert.equal(/virus/i.test(REPO_SLUG), false);
});

test('APP_VERSION is defined as a clean semver string', () => {
  assert.match(APP_VERSION, /^\d+\.\d+\.\d+$/);
});

test('isProjectileBlockedByWorld stops shots at arena walls and pillars', () => {
  const cols = [{ x: 10, z: 0, r: 2.0 }];
  assert.equal(isProjectileBlockedByWorld(0, 0, cols, 72), false);
  assert.equal(isProjectileBlockedByWorld(10.5, 0.2, cols, 72), true);
  assert.equal(isProjectileBlockedByWorld(71.8, 0, cols, 72), true);
  assert.equal(isProjectileBlockedByWorld(0, -71.8, cols, 72), true);
});

test('sanitizeAndMigrateSave restores a valid v1 save envelope cleanly', () => {
  const res = sanitizeAndMigrateSave(JSON.stringify({
    app: 'solaris-arena-3d',
    saveSchemaVersion: CURRENT_SAVE_SCHEMA_VERSION,
    appVersion: '3.2.0',
    data: {
      selectedHeroKey: 'xbot',
      level: 5,
      xp: 42,
      shards: 250,
      ultraEnergy: 80,
      weaponTier: 3,
      unlockedWeapons: [1, 2, 3],
      upgrades: { attack: 2, jump: 1, speed: 1, vitality: 2 },
      botsDefeated: 9,
      crystalsCollected: 7,
      questStage: 2,
      x: 12.5,
      z: -8.25,
      lightingMode: 'sunset',
      graphicsPreset: 'high',
    },
  }));
  assert.equal(res.status, 'ok');
  assert.equal(res.warnings.length, 0);
  assert.equal(res.data.level, 5);
  assert.equal(res.data.weaponTier, 3);
  assert.equal(res.data.lightingMode, 'sunset');
});

test('sanitizeAndMigrateSave rejects corrupted JSON without throwing', () => {
  const res = sanitizeAndMigrateSave('{not valid json!!!');
  assert.equal(res.status, 'error');
  assert.equal(res.data, null);
  assert.ok(res.warnings.length > 0);
});

test('sanitizeAndMigrateSave migrates older/legacy flat save and reports warnings', () => {
  const res = sanitizeAndMigrateSave(JSON.stringify({
    level: 4,
    shards: 180,
    unlockedWeapons: [1, 2],
    weaponTier: 2,
  }));
  assert.equal(res.status, 'partial');
  assert.equal(res.data.level, 4);
  assert.equal(res.data.shards, 180);
  assert.equal(res.data.weaponTier, 2);
  assert.ok(res.warnings.length >= 1);
});

test('sanitizeAndMigrateSave partially recovers valid fields and clamps bad values', () => {
  const res = sanitizeAndMigrateSave(JSON.stringify({
    app: 'solaris-arena-3d',
    saveSchemaVersion: 99,
    appVersion: '9.0.0',
    data: {
      selectedHeroKey: 'unknown_hero',
      level: 7,
      shards: 'broken_number',
      ultraEnergy: 999,
      unlockedWeapons: [1, 3, 'laser_cat'],
      weaponTier: 3,
      upgrades: { attack: 3, jump: 'bad' },
      x: 500,
      z: -10,
      lightingMode: 'disco',
    },
  }));
  assert.equal(res.status, 'partial');
  assert.equal(res.data.level, 7);
  assert.equal(res.data.ultraEnergy, 100);
  assert.deepEqual(res.data.unlockedWeapons, [1, 3]);
  assert.equal(res.data.upgrades.attack, 3);
  assert.equal(res.data.x, 70);
  assert.equal(res.data.z, -10);
  assert.equal(res.data.selectedHeroKey, 'soldier');
  assert.equal(res.data.lightingMode, 'day');
  assert.ok(res.warnings.length >= 4);
});

test('compareSemver orders versions accurately', () => {
  assert.equal(compareSemver('4.0.0', '3.2.0'), 1);
  assert.equal(compareSemver('3.2.0', '3.2.0'), 0);
  assert.equal(compareSemver('3.1.9', '3.2.0'), -1);
});

test('computeWaveConfig scales enemy count, HP, and spawns Boss every 3rd wave', () => {
  const w1 = computeWaveConfig(1);
  const w3 = computeWaveConfig(3);
  assert.equal(w1.hasBoss, false);
  assert.equal(w3.hasBoss, true);
  assert.ok(w3.enemyCount > w1.enemyCount);
  assert.ok(w3.enemyHp > w1.enemyHp);
});

test('computeEscalatingCost grows monotonically for infinite upgrades', () => {
  const c0 = computeEscalatingCost(50, 0);
  const c1 = computeEscalatingCost(50, 1);
  const c5 = computeEscalatingCost(50, 5);
  assert.ok(c1 > c0 && c5 > c1);
});

test('computeVehicleMobility degrades from normal to damaged to disabled to destroyed', () => {
  assert.equal(computeVehicleMobility(100, 100), 'normal');
  assert.equal(computeVehicleMobility(40, 100), 'damaged');
  assert.equal(computeVehicleMobility(15, 100), 'disabled');
  assert.equal(computeVehicleMobility(0, 100), 'destroyed');
});

test('computeArmorMitigation and computeMaxShield scale safely', () => {
  assert.equal(computeArmorMitigation(0), 0);
  assert.ok(computeArmorMitigation(5) > 0.25 && computeArmorMitigation(99) <= 0.72);
  assert.equal(computeMaxShield(0), 0);
  assert.equal(computeMaxShield(3), 105);
});

test('sanitizeAndMigrateSave silentLegacy suppresses bogus warning for valid flat resume state', () => {
  const res = sanitizeAndMigrateSave({
    level: 3,
    shards: 220,
    petOwned: true,
    petLevel: 2,
    petEnergy: 64.5,
    storyStep: 4,
  }, { silentLegacy: true });
  assert.equal(res.status, 'ok');
  assert.equal(res.warnings.length, 0);
  assert.equal(res.data.petOwned, true);
  assert.equal(res.data.petLevel, 2);
  assert.equal(res.data.petEnergy, 64.5);
  assert.equal(res.data.storyStep, 4);
});

test('STORY_CHAPTERS defines 6 progressive tutorial chapters with positive Shard rewards', () => {
  assert.equal(STORY_CHAPTERS.length, 6);
  for (const ch of STORY_CHAPTERS) {
    assert.ok(ch.id && ch.title && ch.prompt);
    assert.ok(ch.rewardShards > 0);
  }
});

test('all internal ES module imports carry matching ?v=APP_VERSION cache-bust query', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.ok(html.includes(`css/styles.css?v=${APP_VERSION}`), 'index.html CSS cache-bust mismatch');
  assert.ok(html.includes(`js/main.js?v=${APP_VERSION}`), 'index.html main.js cache-bust mismatch');

  const jsDir = new URL('../js/', import.meta.url);
  for (const name of readdirSync(jsDir)) {
    if (!name.endsWith('.js')) continue;
    const text = readFileSync(new URL(name, jsDir), 'utf8');
    const matches = [...text.matchAll(/from '\.\/([^']+)'/g)];
    for (const m of matches) {
      assert.ok(
        m[1].endsWith(`?v=${APP_VERSION}`),
        `${name} has unversioned/stale import './${m[1]}' (expected ?v=${APP_VERSION})`
      );
    }
  }
});

test('clampVehicleSpawnPosition keeps vehicles strictly inside arena bounds and outside pillars', () => {
  const pillars = [{ x: 10, z: 10, r: 2.5 }];
  const out = clampVehicleSpawnPosition(150, -140, pillars, ARENA_HALF_SIZE, 8);
  assert.ok(Math.abs(out.x) <= ARENA_HALF_SIZE - 8);
  assert.ok(Math.abs(out.z) <= ARENA_HALF_SIZE - 8);
  const near = clampVehicleSpawnPosition(10.5, 10.5, pillars, ARENA_HALF_SIZE, 8);
  assert.ok(Math.hypot(near.x - 10, near.z - 10) >= 4.6);
});

test('logger records structured ISO-timestamped entries in ring buffer', () => {
  logger.clear();
  logger.info('TestScope', 'Structured log check', { ok: true });
  const logs = logger.getLogs();
  assert.equal(logs.length, 1);
  assert.equal(logs[0].level, 'INFO');
  assert.equal(logs[0].scope, 'TestScope');
  assert.match(logs[0].ts, /^\d{4}-\d{2}-\d{2}T/);
  logger.clear();
});

test('computeVehicleRamOutcome sends small enemies flying and damages vehicle on walls/boss', () => {
  const slow = computeVehicleRamOutcome(1.5, 'enemy');
  assert.equal(slow.ramDamageToTarget, 0);
  assert.equal(slow.selfDamageToVehicle, 0);

  const botHit = computeVehicleRamOutcome(14, 'enemy');
  assert.ok(botHit.ramDamageToTarget > 60);
  assert.ok(botHit.launchVy > 10);
  assert.ok(botHit.knockbackSpeed > 20);

  const wallHit = computeVehicleRamOutcome(14, 'wall');
  assert.ok(wallHit.selfDamageToVehicle > 30);
  assert.equal(wallHit.heavyImpact, true);

  const bossHit = computeVehicleRamOutcome(14, 'boss');
  assert.ok(bossHit.selfDamageToVehicle > 25);
  assert.ok(bossHit.launchVy < botHit.launchVy);
});

test('v5.2.0 enemy density and 3s respawn spawn protection shield invariants', () => {
  assert.ok(MAX_ENEMIES >= 12);
  assert.equal(SPAWN_SHIELD_DURATION, 3.0);
});

test('findSafeSpawnPosition avoids pillars and never spawns trapped', () => {
  const pillars = [{ x: 0, z: 0, r: 3.0 }];
  const pos = findSafeSpawnPosition(0, 0, pillars, ARENA_HALF_SIZE);
  assert.ok(Math.hypot(pos.x, pos.z) >= 5.0, `Expected clear spawn away from pillar, got (${pos.x}, ${pos.z})`);
});

test('assignDistinctMissileTargets locks at most 1 missile per distinct target first', () => {
  const cands = [
    { id: 'a', position: { x: 5, z: 0 } },
    { id: 'b', position: { x: 10, z: 0 } },
    { id: 'c', position: { x: 15, z: 0 } },
  ];
  const assigned = assignDistinctMissileTargets(3, 0, 0, cands);
  assert.deepEqual(assigned.map((t) => t.id), ['a', 'b', 'c']);
});

test('computeMoneyGain and computeBodyguardBenefit scale properly', () => {
  assert.equal(computeMoneyGain(100, 0, 0, 0.99), 100);
  assert.equal(computeMoneyGain(100, 2, 0, 0.99), 150);
  assert.equal(computeMoneyGain(100, 2, 4, 0.01), 225);
  const bg2 = computeBodyguardBenefit(2);
  assert.equal(bg2.healPerSecond, 7);
  assert.ok(bg2.damageShareRatio > 0.12);
});

test('v6.0.0 includes OP Tier 5/6 weapons and raised squad cap', () => {
  assert.equal(MAX_SQUAD_ALLIES, 7);
  const daemon = WEAPON_TIERS.find((w) => w.id === 'daemon_reaper');
  assert.ok(daemon && daemon.lifesteal > 0 && daemon.mindControl === true);
});

test('v7.0.0 every-5-upgrades level gate & escalating team hire cost', () => {
  assert.equal(requiredLevelForUpgrade(0), 1);
  assert.equal(requiredLevelForUpgrade(4), 1);
  assert.equal(requiredLevelForUpgrade(5), 2);
  assert.equal(canPurchaseUpgradeLevel(5, 1).allowed, false);
  assert.equal(canPurchaseUpgradeLevel(5, 2).allowed, true);
  assert.ok(computeTeamHireCost(2) > computeTeamHireCost(1));
});

test('pickAimLockTarget selects lowest HP or closest target accurately', () => {
  const enemies = [
    { alive: true, hp: 120, position: { x: 4, z: 0 } },
    { alive: true, hp: 18, position: { x: 14, z: 0 } },
  ];
  assert.equal(pickAimLockTarget(0, 0, enemies, 'closest', 30).hp, 120);
  assert.equal(pickAimLockTarget(0, 0, enemies, 'lowest_hp', 30).hp, 18);
});

test('findSafeSpawnAwayFromEnemies avoids active enemy piles', () => {
  const enemies = [{ alive: true, position: { x: 0, z: 0 } }];
  const pos = findSafeSpawnAwayFromEnemies(0, 0, [], enemies, ARENA_HALF_SIZE);
  assert.ok(Math.hypot(pos.x, pos.z) > 10);
});

test('v7.0.0 persists ownedVehicles and enforces 200k Demon Eye weapon lock & 25B HP towers', () => {
  const res = sanitizeAndMigrateSave({
    app: 'solaris-arena-3d',
    saveSchemaVersion: CURRENT_SAVE_SCHEMA_VERSION,
    appVersion: APP_VERSION,
    data: {
      ownedVehicles: [{ type: 'jet', hp: 200, stowed: false, parts: { chassis: 2, engine: 3, turret: 2 } }],
      demonEyeDefeated: true,
      missileAutoHoming: false,
      aimLockMode: 'lowest_hp',
      missileShellTier: 3,
      hiredAllies: 4,
    },
  });
  assert.equal(res.status, 'ok');
  assert.equal(res.data.ownedVehicles.length, 1);
  assert.equal(res.data.ownedVehicles[0].type, 'jet');
  assert.equal(res.data.demonEyeDefeated, true);
  assert.equal(res.data.missileShellTier, 3);

  const daemon = WEAPON_TIERS.find((w) => w.id === 'daemon_reaper');
  assert.equal(daemon.cost, 500000);
  assert.equal(daemon.incomeMultiplier, 1.75);
  assert.equal(computeMoneyGain(100, 0, 0, 0.99, true), 175);
  assert.equal(daemon.requiresDemonEye, true);
  assert.ok(MISSILE_SHELLS.length >= 4);

  const worldText = readFileSync(new URL('../js/world.js', import.meta.url), 'utf8');
  assert.ok(worldText.includes('25000000000'), 'Towers must have 25 billion HP');
});

test('v7.2.0 daemon spread chance, enemy power scaling & unit separation', () => {
  const close = computeDaemonSpreadChance(1, 11.5);
  const far = computeDaemonSpreadChance(10, 11.5);
  assert.ok(close > far && close <= 0.42 && far >= 0.14);
  assert.equal(computeDaemonSpreadChance(15, 11.5), 0);

  const weak = computeScaledEnemyStats(1, 1, 1, 0);
  const strong = computeScaledEnemyStats(4, 8, 5, 20);
  assert.ok(strong.hp > weak.hp && strong.damage > weak.damage);
  assert.equal(strong.weaponId, 'void_sovereign');

  const a = { x: 0, z: 0 };
  const b = { x: 0.4, z: 0 };
  assert.equal(separateCharacterPair(a, b, 1.65), true);
  assert.ok(Math.hypot(b.x - a.x, b.z - a.z) >= 1.64);
});

test('v7.3.0 enforces no duplicate maxHp:260 in world.js and spawns multiple bosses at higher waves', () => {
  const worldText = readFileSync(new URL('../js/world.js', import.meta.url), 'utf8');
  assert.ok(!worldText.includes('maxHp: 260'), 'Duplicate maxHp: 260 must not exist in world.js');
  assert.equal(computeWaveConfig(3).bossCount, 1);
  assert.equal(computeWaveConfig(6).bossCount, 1);
  assert.equal(computeWaveConfig(9).bossCount, 2);
});

test('v7.3.1 prevents top-level TDZ access to const/let bindings across all js modules', () => {
  const jsDir = resolve(process.cwd(), 'js');
  const files = readdirSync(jsDir).filter((f) => f.endsWith('.js')).sort();
  const issues = [];
  for (const file of files) {
    const src = readFileSync(join(jsDir, file), 'utf8');
    const lines = src.split('\n');
    const declLine = new Map();
    for (let i = 0; i < lines.length; i += 1) {
      const m = lines[i].match(/^(?:export\s+)?(?:const|let)\s+([A-Za-z_$][A-Za-z0-9_$]*)\s*=/);
      if (m) declLine.set(m[1], i + 1);
    }
    let braceDepth = 0;
    let deferredDepth = -1;
    for (let i = 0; i < lines.length; i += 1) {
      const line = lines[i];
      const trimmed = line.trim();
      if (trimmed.startsWith('//') || trimmed.startsWith('/*') || trimmed.startsWith('*') || trimmed.startsWith('import ')) continue;
      const stripped = trimmed.replace(/'[^']*'|"[^"]*"|`[^`]*`/g, "''").replace(/\/\/.*$/, '');
      if (deferredDepth === -1) {
        if (braceDepth === 0 && (/^(?:export\s+)?(?:async\s+)?function\b/.test(stripped) || /^(?:export\s+)?class\b/.test(stripped))) {
          deferredDepth = 0;
        } else if (/\.addEventListener\s*\(.*=>\s*\{/.test(stripped)) {
          const receiver = stripped.split('.addEventListener')[0];
          const lineNo = i + 1;
          for (const [name, dLine] of declLine.entries()) {
            if (lineNo < dLine) {
              const re = new RegExp(`(?<![.\\w$])${name}(?![\\w$:])`);
              if (re.test(receiver)) {
                issues.push(`${file}:${lineNo}: TDZ access to '${name}' (declared at line ${dLine})`);
              }
            }
          }
          deferredDepth = braceDepth;
        } else {
          const lineNo = i + 1;
          for (const [name, dLine] of declLine.entries()) {
            if (lineNo < dLine) {
              const re = new RegExp(`(?<![.\\w$])${name}(?![\\w$:])`);
              if (re.test(stripped)) {
                issues.push(`${file}:${lineNo}: TDZ access to '${name}' (declared at line ${dLine})`);
              }
            }
          }
        }
      }
      const opens = (stripped.match(/\{/g) || []).length;
      const closes = (stripped.match(/\}/g) || []).length;
      braceDepth += opens - closes;
      if (braceDepth < 0) braceDepth = 0;
      if (deferredDepth !== -1 && braceDepth <= deferredDepth) {
        deferredDepth = -1;
      }
    }
  }
  assert.deepEqual(issues, []);
});

test('v7.3.1 enforces dom key integrity, safe GLTF dispose, activeIndex splice guard, and 500K banner', () => {
  const mainSrc = readFileSync(resolve(process.cwd(), 'js/main.js'), 'utf8');
  const charSrc = readFileSync(resolve(process.cwd(), 'js/character.js'), 'utf8');
  const html = readFileSync(resolve(process.cwd(), 'index.html'), 'utf8');

  // dom keys exist and match index.html IDs
  const domBlockMatch = mainSrc.match(/const\s+dom\s*=\s*\{([\s\S]*?)\n\};/);
  assert.ok(domBlockMatch);
  const domKeys = new Set([...domBlockMatch[1].matchAll(/^\s*([A-Za-z_$][A-Za-z0-9_$]*)\s*:/gm)].map((m) => m[1]));
  const missingDom = [...mainSrc.matchAll(/\bdom\.([A-Za-z_$][A-Za-z0-9_$]*)/g)].map((m) => m[1]).filter((k) => !domKeys.has(k));
  assert.deepEqual([...new Set(missingDom)], []);
  const htmlIds = new Set([...html.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]));
  const missingIds = [...mainSrc.matchAll(/getElementById\(['"]([^'"]+)['"]\)/g)].map((m) => m[1]).filter((id) => !htmlIds.has(id));
  assert.deepEqual(missingIds, []);

  // No shared GLTF geometry/texture disposal in HumanCharacter.dispose()
  const disposeMatch = charSrc.match(/dispose\(\)\s*\{[\s\S]*?\n  \}/);
  assert.ok(disposeMatch);
  assert.equal(/\.geometry\.dispose\(\)/.test(disposeMatch[0]), false);
  assert.equal(/m\.map\.dispose\(\)/.test(disposeMatch[0]), false);

  // activeIndex adjusted on enemy splice and Ultra Blast iterates snapshot
  assert.match(mainSrc, /if \(deadIdx < state\.activeIndex\) state\.activeIndex -= 1;/);
  assert.match(mainSrc, /for \(const ch of \[\.\.\.state\.characters\]\)/);

  // Stale (200K) unlock banner updated to (500K)
  assert.equal(mainSrc.includes('UNLOCKED (200K)'), false);
  assert.ok(mainSrc.includes('UNLOCKED (500K)'));
});

test('v7.3.2 freezes audio, timers, and world on pause and orbits camera during pointer lock', () => {
  assert.equal(isSimulationActive({ started: true, menuOpen: true }), false);
  assert.equal(isSimulationActive({ started: true, upgradeOpen: true }), false);
  assert.equal(isSimulationActive({ started: true, dialogueOpen: true }), false);
  assert.equal(isSimulationActive({ started: true, menuOpen: false, upgradeOpen: false, dialogueOpen: false }), true);

  const audioSrc = readFileSync(resolve(process.cwd(), 'js/audio.js'), 'utf8');
  assert.match(audioSrc, /setPaused\(paused\)/);
  assert.match(audioSrc, /this\.ctx\.suspend\(\)/);
  assert.match(audioSrc, /if \(this\.muted \|\| this\.paused\) return null;/);

  const mainSrc = readFileSync(resolve(process.cwd(), 'js/main.js'), 'utf8');
  assert.match(mainSrc, /document\.addEventListener\('mousemove'/);
  assert.match(mainSrc, /e\.movementX/);
  assert.match(mainSrc, /document\.exitPointerLock\(\)/);
  assert.match(mainSrc, /sfx\.setPaused\(true\)/);
  assert.match(mainSrc, /sfx\.setPaused\(false\)/);
  assert.match(mainSrc, /function scheduleWhenActive\(/);
});

test('v7.4.0 mainMenuOpen pauses game, caps bosses at 2, protects hero shield, restores crew & adds bomber fleet', () => {
  assert.equal(isSimulationActive({ started: true, mainMenuOpen: true }), false);
  assert.equal(isSimulationActive({ started: true, mainMenuOpen: false }), true);
  assert.ok(computeWaveConfig(3).bossCount <= 2);
  assert.ok(computeWaveConfig(9).bossCount <= 2);
  assert.ok(computeWaveConfig(30).bossCount <= 2);
  assert.ok(computeWaveConfig(77).bossCount <= 2);

  const mainSrc = readFileSync(resolve(process.cwd(), 'js/main.js'), 'utf8');
  assert.match(mainSrc, /mainMenuOpen: !dom\.mainMenu\.classList\.contains\('hidden'\)/);
  assert.match(mainSrc, /function returnToPrimaryHero\(/);
  assert.match(mainSrc, /function respawnHeroAndRestoreCrew\(/);
  assert.match(mainSrc, /function callAirstrikeBomberFleet\(/);
  assert.match(mainSrc, /autoFeedPet/);
  assert.match(mainSrc, /bgLives/);
});

test('v7.5.0 12-bodyguard system (6 rocket + 6 elite), +1.2% power/guard, spawn shield sharing & mastery scaling', async () => {
  const { computeBodyguardBenefit, computeBodyguardMasteryCost } = await import('../js/logic.js');
  const b12 = computeBodyguardBenefit(12, 0);
  assert.ok(Math.abs(b12.powerBonusRatio - 0.144) < 1e-6);
  assert.equal(b12.extraLives, 2);

  const b12m = computeBodyguardBenefit(12, 2);
  assert.ok(b12m.powerBonusRatio > b12.powerBonusRatio);
  assert.equal(b12m.extraLives, 4);
  assert.ok(b12m.bonusShield > b12.bonusShield);

  assert.equal(computeBodyguardMasteryCost(0), 120000);
  assert.ok(computeBodyguardMasteryCost(1) > 280000);
  assert.ok(computeBodyguardMasteryCost(2) > 660000);

  const mainSrc = readFileSync(resolve(process.cwd(), 'js/main.js'), 'utf8');
  assert.match(mainSrc, /Elite Bodyguards/);
  assert.match(mainSrc, /Rocket Bodyguards/);
  assert.match(mainSrc, /Bodyguard Mastery/);
  assert.match(mainSrc, /ch\.isBodyguard && state\.spawnShieldTimer > 0/);
});

test('v7.6.0 fixes daemon infection cap, pet shop CSS parity, auto-fire/auto-rocket & mobile vehicle cap', async () => {
  const { canRepairSquadVehicles, getMaxActiveVehicles } = await import('../js/logic.js');
  assert.equal(canRepairSquadVehicles(100), false);
  assert.equal(canRepairSquadVehicles(1), false);
  assert.equal(canRepairSquadVehicles(0), true);
  assert.equal(getMaxActiveVehicles(false), 2);
  assert.equal(getMaxActiveVehicles(true), 4);

  const mainSrc = readFileSync(resolve(process.cwd(), 'js/main.js'), 'utf8');
  assert.match(mainSrc, /function countInfectedUnits\(/);
  assert.match(mainSrc, /autoFireCooldown/);
  assert.match(mainSrc, /squadVehicleCharges: 100/);
  assert.equal(mainSrc.includes("'btn-primary'"), false);
  assert.equal(mainSrc.includes("'btn-secondary'"), false);
  assert.equal(mainSrc.includes("'upgrade-meta'"), false);
});

test('v7.6.1 hides hero mesh while piloting and resets camera on vehicle/jet exit or destruction', () => {
  const mainSrc = readFileSync(resolve(process.cwd(), 'js/main.js'), 'utf8');
  assert.match(mainSrc, /ch\.root\.visible = ch\.alive && !\(i === state\.activeIndex && state\.activeVehicle\);/);
  assert.match(mainSrc, /camera\.position\.set\(hero\.position\.x, hero\.position\.y \+ 5\.2, hero\.position\.z \+ 10\.5\);/);
});

test('v7.6.2 enforces full save-schema parity, CSP blob: connect-src, pointerlock OrbitControls guard & slot reservation', async () => {
  const { createDefaultSaveData, sanitizeAndMigrateSave } = await import('../js/storage.js');
  const defaults = createDefaultSaveData();
  const sampleSave = {
    ...defaults,
    bodyguardCount: 6,
    normalBodyguardCount: 6,
    bodyguardMasteryLevel: 4,
    autoFeedPet: true,
    squadVehicleCharges: 42,
  };
  const { data } = sanitizeAndMigrateSave(sampleSave);
  assert.equal(data.bodyguardCount, 6);
  assert.equal(data.normalBodyguardCount, 6);
  assert.equal(data.bodyguardMasteryLevel, 4);
  assert.equal(data.autoFeedPet, true);
  assert.equal(data.squadVehicleCharges, 42);

  // Every persistent key in createDefaultSaveData() must appear in BOTH captureCurrentSaveData and applySaveDataToState
  const mainSrc = readFileSync(resolve(process.cwd(), 'js/main.js'), 'utf8');
  const capStart = mainSrc.indexOf('function captureCurrentSaveData');
  const capEnd = mainSrc.indexOf('function setSaveStatus', capStart);
  assert.ok(capStart !== -1 && capEnd > capStart);
  const captureBlock = mainSrc.slice(capStart, capEnd);

  const appStart = mainSrc.indexOf('function applySaveDataToState');
  const appEnd = mainSrc.indexOf('if (data.lightingMode)', appStart);
  assert.ok(appStart !== -1 && appEnd > appStart);
  const applyBlock = mainSrc.slice(appStart, appEnd);

  const skipInApply = new Set(['x', 'z', 'lightingMode', 'graphicsPreset', 'started']);
  for (const key of Object.keys(defaults)) {
    assert.ok(
      captureBlock.includes(`${key}:`),
      `Save serializer captureCurrentSaveData() is missing default save key: ${key}`
    );
    if (!skipInApply.has(key)) {
      assert.ok(
        applyBlock.includes(key),
        `Save loader applySaveDataToState() is missing default save key: ${key}`
      );
    }
  }

  // Boot restore must restore BOTH rocket and normal bodyguards
  assert.match(mainSrc, /spawnBodyguardBot\('normal', i\)/);
  assert.match(mainSrc, /spawnBodyguardBot\('rocket', i\)/);
  assert.match(mainSrc, /_pendingGuardSlots/);

  // OrbitControls must be disabled while pointer-locked
  assert.match(mainSrc, /controls\.enabled = !locked;/);

  // CSP must allow blob: in both img-src and connect-src for GLTFLoader embedded textures
  const htmlSrc = readFileSync(resolve(process.cwd(), 'index.html'), 'utf8');
  assert.match(htmlSrc, /connect-src[^;]*blob:/);
  assert.match(htmlSrc, /img-src[^;]*blob:/);
});

test('v7.6.3 profile.js, p2p-protocol.js & organized docs hub pass security and integrity checks', async () => {
  const {
    sanitizeNickname,
    formatPlayerTag,
    generateRoomCode,
    validateRoomCode,
    createDefaultProfile,
  } = await import('../js/profile.js');
  const {
    P2P_PROTOCOL_VERSION,
    validatePacket,
    encodeStateSnapshot,
    createRateLimiter,
    interpolateRemoteState,
    createRoomInvitePath,
  } = await import('../js/p2p-protocol.js');

  // Nickname sanitization strips XSS/HTML/control chars and bounds length
  assert.equal(sanitizeNickname('<script>alert(1)</script>'), 'scriptalert1script');
  assert.equal(sanitizeNickname('  Nova   Pilot!  '), 'Nova Pilot');
  assert.equal(sanitizeNickname('a', 'Fallback'), 'Fallback');
  assert.equal(sanitizeNickname('A'.repeat(50)).length, 18);
  assert.equal(formatPlayerTag('Nova', true, 12), '[HOST] Nova (Lv.12)');
  const profile = createDefaultProfile('SolarAce');
  assert.equal(profile.nickname, 'SolarAce');

  // Room codes use unambiguous alphabet & validate strictly
  const code = generateRoomCode();
  assert.equal(code.length, 6);
  assert.equal(validateRoomCode(code.toLowerCase()), code);
  assert.equal(validateRoomCode('00IIOO'), null);
  assert.equal(validateRoomCode('SHORT'), null);
  assert.equal(createRoomInvitePath(code), `?room=${code}`);
  assert.equal(createRoomInvitePath('BAD!'), null);

  // Packet validation enforces protocol version, allowlist, bounds & sanitization
  assert.equal(validatePacket(null).ok, false);
  assert.equal(validatePacket({ v: 999, t: 'ping' }).ok, false);
  assert.equal(validatePacket({ v: P2P_PROTOCOL_VERSION, t: 'eval' }).ok, false);

  const hello = validatePacket({
    v: P2P_PROTOCOL_VERSION,
    t: 'hello',
    nickname: '<b>Hero</b>',
    level: 9999,
    heroKey: 'xbot',
  });
  assert.equal(hello.ok, true);
  assert.equal(hello.packet.nickname, 'bHerob');
  assert.equal(hello.packet.level, 999);
  assert.equal(hello.packet.heroKey, 'xbot');

  const snap = encodeStateSnapshot({ x: 9999, y: -500, z: 12.345, guards: 25, alive: true });
  assert.equal(snap.x, 256);
  assert.equal(snap.y, -20);
  assert.equal(snap.z, 12.35);
  assert.equal(snap.guards, 12);

  const interp = interpolateRemoteState({ x: 0, y: 0, z: 0, ry: 0 }, { x: 10, y: 4, z: -6, ry: 1 }, 0.5);
  assert.deepEqual(interp, { x: 5, y: 2, z: -3, ry: 0.5 });

  // Rate limiter blocks flood beyond maxEvents within window
  const limiter = createRateLimiter({ maxEvents: 2, windowMs: 1000 });
  assert.equal(limiter.allow('peerA', 100), true);
  assert.equal(limiter.allow('peerA', 200), true);
  assert.equal(limiter.allow('peerA', 300), false);
  assert.equal(limiter.allow('peerA', 1200), true);
  limiter.forget('peerA');

  // Docs hub files exist
  for (const docFile of ['docs/README.md', 'docs/MULTIPLAYER_P2P_2026.md', 'docs/FEATURES_ROADMAP.md']) {
    const content = readFileSync(resolve(process.cwd(), docFile), 'utf8');
    assert.ok(content.length > 400, `${docFile} should be substantive`);
  }
});
