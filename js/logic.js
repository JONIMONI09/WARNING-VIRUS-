import {
  ARENA_HALF_SIZE,
  BASE_JUMP_VELOCITY,
  BASE_RUN_SPEED,
  BASE_WALK_SPEED,
  PLAYER_RADIUS,
  STAT_UPGRADES,
  WEAPON_TIERS,
} from './config.js';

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

export function isSimulationActive({ started = false, upgradeOpen = false, dialogueOpen = false } = {}) {
  return Boolean(started) && !upgradeOpen && !dialogueOpen;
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
