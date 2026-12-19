import {
  ARENA_HALF_SIZE,
  BASE_JUMP_VELOCITY,
  BASE_RUN_SPEED,
  BASE_WALK_SPEED,
  PLAYER_RADIUS,
  STAT_UPGRADES,
  WEAPON_TIERS,
} from './config.js?v=7.9.0';

export function xpForLevel(level) {
  const safeLevel = Math.max(1, Math.floor(level));
  return 100 + (safeLevel - 1) * 65;
}

export function applyXpGain(currentLevel, currentXp, gain) {
  let level = Math.max(1, Math.floor(currentLevel));
  let xp = Math.max(0, currentXp) + Math.max(0, gain);
  let leveledUp = 0;

  while (xp >= xpForLevel(level)) {
    xp -= xpForLevel(level);
    level += 1;
    leveledUp += 1;
  }

  return {
    level,
    xp,
    nextXp: xpForLevel(level),
    leveledUp,
  };
}

export function getWeaponByTier(tierNumber) {
  return (
    WEAPON_TIERS.find((w) => w.tier === tierNumber) || WEAPON_TIERS[0]
  );
}

export function getUpgradeCost(statId, currentStatLevel) {
  const def = STAT_UPGRADES.find((u) => u.id === statId);
  if (!def) return null;
  if (currentStatLevel >= def.maxLevel) return null;
  return def.baseCost + currentStatLevel * def.costStep;
}

export function computeHeroStats(heroLevel, upgrades = {}, weaponTier = 1) {
  const weapon = getWeaponByTier(weaponTier);
  const atkLvl = upgrades.attack || 0;
  const jmpLvl = upgrades.jump || 0;
  const spdLvl = upgrades.speed || 0;
  const vitLvl = upgrades.vitality || 0;

  const damageMultiplier = 1 + atkLvl * 0.18 + (heroLevel - 1) * 0.08;
  const damage = Math.round(weapon.damage * damageMultiplier);
  const ultraDamage = Math.round(damage * 3.1 + 45);
  const jumpVelocity = BASE_JUMP_VELOCITY * (1 + jmpLvl * 0.12);
  const walkSpeed = BASE_WALK_SPEED * (1 + spdLvl * 0.1);
  const runSpeed = BASE_RUN_SPEED * (1 + spdLvl * 0.1);
  const maxHp = 120 + (heroLevel - 1) * 18 + vitLvl * 30;

  return {
    weapon,
    damage,
    ultraDamage,
    jumpVelocity,
    walkSpeed,
    runSpeed,
    maxHp,
    cooldown: Math.max(0.14, weapon.cooldown * (1 - atkLvl * 0.04)),
  };
}

export function resolveCircleCollisions(x, z, radius, colliders, halfSize = ARENA_HALF_SIZE) {
  const limit = halfSize - radius - 1.0;
  let rx = Math.max(-limit, Math.min(limit, x));
  let rz = Math.max(-limit, Math.min(limit, z));

  for (let i = 0; i < colliders.length; i++) {
    const c = colliders[i];
    const dx = rx - c.x;
    const dz = rz - c.z;
    const minDist = radius + c.r;
    const distSq = dx * dx + dz * dz;
    if (distSq < minDist * minDist && distSq > 1e-8) {
      const dist = Math.sqrt(distSq);
      const push = minDist - dist;
      rx += (dx / dist) * push;
      rz += (dz / dist) * push;
    }
  }

  return { x: rx, z: rz };
}

export function clampPlayerPosition(x, z, colliders) {
  return resolveCircleCollisions(x, z, PLAYER_RADIUS, colliders, ARENA_HALF_SIZE);
}

export function isNewerUpdate(currentBuildTime, remoteRunCreatedAt, remoteConclusion) {
  if (remoteConclusion !== 'success') return false;
  if (!currentBuildTime || !remoteRunCreatedAt) return false;
  const localMs = Date.parse(currentBuildTime);
  const remoteMs = Date.parse(remoteRunCreatedAt);
  if (!Number.isFinite(localMs) || !Number.isFinite(remoteMs)) return false;
  return remoteMs > localMs + 15000;
}

export function isNewerVersionManifest(localManifest, remoteManifest) {
  if (!localManifest || !remoteManifest) return false;
  const localMs = Date.parse(localManifest.buildTimestamp || '');
  const remoteMs = Date.parse(remoteManifest.buildTimestamp || '');
  if (Number.isFinite(localMs) && Number.isFinite(remoteMs)) {
    return remoteMs > localMs;
  }
  return Boolean(
    remoteManifest.version &&
      localManifest.version &&
      remoteManifest.version !== localManifest.version
  );
}

export function isSimulationActive({ started = false, upgradeOpen = false, dialogueOpen = false, menuOpen = false, mainMenuOpen = false, onlineOpen = false } = {}) {
  return Boolean(started) && !upgradeOpen && !dialogueOpen && !menuOpen && !mainMenuOpen && !onlineOpen;
}

export function shouldTriggerGroundSlam(peakHeight, threshold = 4.2) {
  return Number.isFinite(peakHeight) && peakHeight >= threshold;
}

export function canUnitDamage(attackerTeam, targetTeam) {
  if (!attackerTeam || !targetTeam) return false;
  if (targetTeam === 'mentor') return false;
  if (attackerTeam === 'enemy') {
    return targetTeam === 'hero' || targetTeam === 'ally';
  }
  return targetTeam === 'enemy';
}

export function isProjectileBlockedByWorld(x, z, colliders, halfSize = ARENA_HALF_SIZE) {
  if (Math.abs(x) >= halfSize - 0.6 || Math.abs(z) >= halfSize - 0.6) {
    return true;
  }
  for (let i = 0; i < colliders.length; i++) {
    const c = colliders[i];
    const dx = x - c.x;
    const dz = z - c.z;
    const r = (c.r || 0.8) + 0.12;
    if (dx * dx + dz * dz <= r * r) {
      return true;
    }
  }
  return false;
}

export function compareSemver(a, b) {
  const pa = String(a || '0.0.0').split('.').map((n) => parseInt(n, 10) || 0);
  const pb = String(b || '0.0.0').split('.').map((n) => parseInt(n, 10) || 0);
  for (let i = 0; i < 3; i++) {
    const diff = (pa[i] || 0) - (pb[i] || 0);
    if (diff !== 0) return diff > 0 ? 1 : -1;
  }
  return 0;
}

export function computeWaveConfig(waveNumber) {
  const wave = Math.max(1, Math.floor(Number(waveNumber) || 1));
  const hasBoss = wave % 3 === 0;
  const bossCount = hasBoss ? (wave >= 9 ? 2 : 1) : 0;
  const enemyCount = Math.min(12, 4 + Math.floor((wave - 1) * 1.1));
  const enemyHp = Math.round(90 + (wave - 1) * 28);
  const enemyDamage = Math.round(10 + (wave - 1) * 2.6);
  const bossHp = Math.round(420 + wave * 120);
  const bossDamage = Math.round(18 + wave * 4);
  const missileChance = Math.min(0.65, Math.max(0, (wave - 1) * 0.14));
  return { wave, hasBoss, bossCount, enemyCount, enemyHp, enemyDamage, bossHp, bossDamage, missileChance };
}

export function computeEscalatingCost(baseCost, level = 0, multiplier = 1.42) {
  const safeLvl = Math.max(0, Math.floor(Number(level) || 0));
  return Math.round(baseCost * Math.pow(multiplier, safeLvl));
}

export function computeVehicleMobility(hp, maxHp) {
  if (!Number.isFinite(hp) || hp <= 0) return 'destroyed';
  const ratio = hp / Math.max(1, maxHp || 1);
  if (ratio < 0.22) return 'disabled';
  if (ratio < 0.52) return 'damaged';
  return 'normal';
}

export function computeArmorMitigation(armorLevel = 0) {
  const lvl = Math.max(0, Number(armorLevel) || 0);
  // Diminishing returns capped at 72% damage reduction
  return Math.min(0.72, 1 - 1 / (1 + lvl * 0.08));
}

export function computeMaxShield(shieldLevel = 0) {
  const lvl = Math.max(0, Number(shieldLevel) || 0);
  return lvl * 35;
}

export function clampVehicleSpawnPosition(x, z, colliders = [], halfSize = ARENA_HALF_SIZE, margin = 8) {
  const safeHalf = Math.max(8, halfSize - margin);
  const clampedX = Math.max(-safeHalf, Math.min(safeHalf, Number.isFinite(x) ? x : 0));
  const clampedZ = Math.max(-safeHalf, Math.min(safeHalf, Number.isFinite(z) ? z : 0));
  return resolveCircleCollisions(clampedX, clampedZ, 2.2, colliders, safeHalf);
}

export function computeVehicleRamOutcome(vehicleSpeed, targetType = 'enemy') {
  const spd = Math.max(0, Number(vehicleSpeed) || 0);
  if (spd < 3.2) {
    return {
      ramDamageToTarget: 0,
      selfDamageToVehicle: 0,
      knockbackSpeed: 0,
      launchVy: 0,
      heavyImpact: false,
    };
  }
  const intensity = Math.min(2.2, spd / 11);
  if (targetType === 'wall' || targetType === 'pillar' || targetType === 'tower') {
    return {
      ramDamageToTarget: Math.round(28 * intensity),
      selfDamageToVehicle: Math.round(14 + 22 * intensity),
      knockbackSpeed: 0,
      launchVy: 0,
      heavyImpact: spd >= 8.5,
    };
  }
  if (targetType === 'boss') {
    return {
      ramDamageToTarget: Math.round(35 + 28 * intensity),
      selfDamageToVehicle: Math.round(16 + 18 * intensity),
      knockbackSpeed: 7 + 5 * intensity,
      launchVy: 3.5,
      heavyImpact: true,
    };
  }
  // Regular smaller bots get slammed and sent flying!
  return {
    ramDamageToTarget: Math.round(48 + 42 * intensity),
    selfDamageToVehicle: Math.round(Math.max(0, (intensity - 1.1) * 4)),
    knockbackSpeed: 15 + 11 * intensity,
    launchVy: 9.5 + 4.5 * intensity,
    heavyImpact: spd >= 7,
  };
}

export function findSafeSpawnPosition(preferredX, preferredZ, colliders = [], halfSize = ARENA_HALF_SIZE) {
  const safeHalf = Math.max(10, halfSize - 10);
  const baseX = Math.max(-safeHalf, Math.min(safeHalf, Number.isFinite(preferredX) ? preferredX : 0));
  const baseZ = Math.max(-safeHalf, Math.min(safeHalf, Number.isFinite(preferredZ) ? preferredZ : 0));

  for (let ring = 0; ring <= 8; ring++) {
    const r = ring * 3.2;
    const samples = ring === 0 ? 1 : 10;
    for (let i = 0; i < samples; i++) {
      const ang = (Math.PI * 2 * i) / samples;
      const cx = Math.max(-safeHalf, Math.min(safeHalf, baseX + Math.cos(ang) * r));
      const cz = Math.max(-safeHalf, Math.min(safeHalf, baseZ + Math.sin(ang) * r));
      const blocked = colliders.some((c) => c.active !== false && Math.hypot(cx - c.x, cz - c.z) < (c.r || 1.2) + 2.1);
      if (!blocked) return { x: cx, z: cz };
    }
  }
  return resolveCircleCollisions(baseX, baseZ, 1.5, colliders, safeHalf);
}

export function assignDistinctMissileTargets(missileCount, originX, originZ, candidates = []) {
  const sorted = candidates
    .map((target) => ({
      target,
      dist: Math.hypot((target.position?.x || 0) - originX, (target.position?.z || 0) - originZ),
    }))
    .sort((a, b) => a.dist - b.dist)
    .map((x) => x.target);

  const assignments = [];
  for (let i = 0; i < missileCount; i++) {
    assignments.push(sorted.length > 0 ? sorted[i % sorted.length] : null);
  }
  return assignments;
}

export function computeMoneyGain(baseShards, moneyBonusLevel = 0, luckyCharmLevel = 0, rng = Math.random(), daemonActive = false) {
  const bonusMult = 1 + Math.max(0, Number(moneyBonusLevel) || 0) * 0.25;
  const luckyChance = Math.min(0.65, Math.max(0, Number(luckyCharmLevel) || 0) * 0.05);
  const luckyMult = rng < luckyChance ? 1.5 : 1.0;
  const daemonMult = daemonActive ? 1.75 : 1.0;
  return Math.max(0, Math.round(Math.max(0, baseShards) * bonusMult * luckyMult * daemonMult));
}

export function computeBodyguardBenefit(bodyguardCount = 0, masteryLevel = 0) {
  const count = Math.max(0, Math.floor(Number(bodyguardCount) || 0));
  const mastery = Math.max(0, Math.floor(Number(masteryLevel) || 0));
  return {
    healPerSecond: count * (3.5 + mastery * 1.8),
    damageShareRatio: Math.min(0.82, count * (0.065 + mastery * 0.015)),
    powerBonusRatio: count * (0.012 + mastery * 0.005),
    extraLives: 2 + mastery,
    bonusShield: 80 + mastery * 120,
  };
}

export function computeBodyguardMasteryCost(masteryLevel = 0) {
  const lvl = Math.max(0, Math.floor(Number(masteryLevel) || 0));
  return Math.round(120000 * Math.pow(2.35, lvl));
}

export function requiredLevelForUpgrade(currentStatLevel = 0) {
  const cur = Math.max(0, Math.floor(Number(currentStatLevel) || 0));
  return Math.max(1, Math.floor(cur / 5) + 1);
}

export function canPurchaseUpgradeLevel(currentStatLevel, heroLevel) {
  const req = requiredLevelForUpgrade(currentStatLevel);
  return { allowed: heroLevel >= req, requiredLevel: req };
}

export function computeTeamHireCost(currentTeamSize = 1) {
  const n = Math.max(0, Math.floor(Number(currentTeamSize) || 0));
  return Math.round(120 * Math.pow(1.65, n));
}

export function pickAimLockTarget(originX, originZ, candidates = [], mode = 'closest', maxRange = 34) {
  const inRange = candidates
    .filter((c) => c && c.alive)
    .map((c) => ({
      c,
      d: Math.hypot((c.position?.x || 0) - originX, (c.position?.z || 0) - originZ),
      hp: Number(c.hp) || 0,
    }))
    .filter((x) => x.d <= maxRange);
  if (inRange.length === 0) return null;
  if (mode === 'lowest_hp') {
    inRange.sort((a, b) => a.hp - b.hp || a.d - b.d);
  } else {
    inRange.sort((a, b) => a.d - b.d);
  }
  return inRange[0].c;
}

export function findSafeSpawnAwayFromEnemies(preferredX, preferredZ, colliders = [], enemies = [], halfSize = ARENA_HALF_SIZE) {
  const safeHalf = Math.max(10, halfSize - 10);
  let best = findSafeSpawnPosition(preferredX, preferredZ, colliders, halfSize);
  let bestMinEnemyDist = -1;

  for (let ring = 0; ring <= 6; ring++) {
    const r = ring * 6.5;
    const samples = ring === 0 ? 1 : 12;
    for (let i = 0; i < samples; i++) {
      const ang = (Math.PI * 2 * i) / samples;
      const cx = Math.max(-safeHalf, Math.min(safeHalf, preferredX + Math.cos(ang) * r));
      const cz = Math.max(-safeHalf, Math.min(safeHalf, preferredZ + Math.sin(ang) * r));
      const blocked = colliders.some((c) => c.active !== false && Math.hypot(cx - c.x, cz - c.z) < (c.r || 1.2) + 2.2);
      if (blocked) continue;
      let minEd = 999;
      for (const e of enemies) {
        if (!e || !e.alive) continue;
        minEd = Math.min(minEd, Math.hypot(cx - e.position.x, cz - e.position.z));
      }
      if (minEd > bestMinEnemyDist) {
        bestMinEnemyDist = minEd;
        best = { x: cx, z: cz };
      }
    }
  }
  return best;
}

export function computeDaemonSpreadChance(distance, maxRadius = 11.5) {
  const d = Math.max(0, Number(distance) || 0);
  if (d >= maxRadius) return 0;
  const closeness = 1 - d / maxRadius;
  // Balanced spread chance between 14% at the edge and 42% up close
  return Math.max(0.14, Math.min(0.42, 0.14 + closeness * 0.28));
}

export function computeScaledEnemyStats(wave = 1, heroLevel = 1, weaponTier = 1, upgradeTotal = 0) {
  const w = Math.max(1, Number(wave) || 1);
  const power = Math.max(0, (Number(heroLevel) || 1) - 1) * 0.14
    + Math.max(0, (Number(weaponTier) || 1) - 1) * 0.18
    + Math.max(0, Number(upgradeTotal) || 0) * 0.04;
  const hpMult = 1 + power * 0.85;
  const dmgMult = 1 + power * 0.65;
  const chosenWeapon = weaponTier >= 5 || w >= 6 ? 'void_sovereign'
    : weaponTier >= 4 || w >= 4 ? 'starbreaker'
    : weaponTier >= 3 || w >= 2 ? 'ion_cannon'
    : 'plasma_rifle';
  return {
    hp: Math.round((95 + (w - 1) * 32) * hpMult),
    damage: Math.round((11 + (w - 1) * 3.2) * dmgMult),
    weaponId: chosenWeapon,
    powerMultiplier: Number((1 + power).toFixed(2)),
  };
}

export function separateCharacterPair(a, b, minDist = 1.65) {
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const dist = Math.hypot(dx, dz);
  if (dist >= minDist) return false;
  const nx = dist > 0.0001 ? dx / dist : 1;
  const nz = dist > 0.0001 ? dz / dist : 0;
  const push = (minDist - dist) * 0.5;
  a.x -= nx * push;
  a.z -= nz * push;
  b.x += nx * push;
  b.z += nz * push;
  return true;
}

export function canRepairSquadVehicles(chargesRemaining = 100) {
  return Math.max(0, Math.floor(Number(chargesRemaining) || 0)) === 0;
}

export function getMaxActiveVehicles(isDesktop = true) {
  return isDesktop ? 4 : 2;
}
