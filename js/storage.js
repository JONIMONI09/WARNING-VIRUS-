import {
  APP_VERSION,
  ARENA_HALF_SIZE,
  GRAPHICS_PRESETS,
  STAT_UPGRADES,
  WEAPON_TIERS,
} from './config.js?v=7.8.0';

export const SAVE_STORAGE_KEY = 'solaris_arena_save_v1';
export const CURRENT_SAVE_SCHEMA_VERSION = 1;
export const MAX_IMPORT_BYTES = 64 * 1024;

const VALID_HEROES = new Set(['soldier', 'xbot']);
const VALID_LIGHTING = new Set(['day', 'sunset', 'night']);
const VALID_GRAPHICS = new Set(Object.keys(GRAPHICS_PRESETS));
const VALID_WEAPON_TIERS = new Set(WEAPON_TIERS.map((w) => w.tier));
const STAT_MAX_MAP = new Map(STAT_UPGRADES.map((u) => [u.id, u.maxLevel]));

export function createDefaultSaveData() {
  return {
    selectedHeroKey: 'soldier',
    level: 1,
    xp: 0,
    shards: 60,
    ultraEnergy: 45,
    weaponTier: 1,
    unlockedWeapons: [1],
    upgrades: { attack: 0, jump: 0, speed: 0, vitality: 0 },
    botsDefeated: 0,
    crystalsCollected: 0,
    questStage: 0,
    wave: 1,
    crewLevel: 0,
    bodyguardCount: 0,
    normalBodyguardCount: 0,
    bodyguardMasteryLevel: 0,
    hiredAllies: 1,
    squadVehicleCharges: 100,
    ownedVehicles: [],
    demonEyeDefeated: false,
    missileAutoHoming: true,
    aimLockMode: 'closest',
    missileShellTier: 1,
    mapId: 'solaris',
    storyStep: 0,
    petOwned: false,
    autoFeedPet: false,
    petLevel: 1,
    petEnergy: 100,
    x: 0,
    z: 0,
    lightingMode: 'day',
    graphicsPreset: 'balanced',
    started: false,
  };
}

function clampFiniteInt(value, min, max) {
  if (typeof value !== 'number' || !Number.isFinite(value)) return null;
  const rounded = Math.floor(value);
  return Math.max(min, Math.min(max, rounded));
}

function clampFiniteFloat(value, min, max) {
  if (typeof value !== 'number' || !Number.isFinite(value)) return null;
  return Math.max(min, Math.min(max, value));
}

function isPlainObject(val) {
  return Boolean(val) && typeof val === 'object' && !Array.isArray(val);
}

/**
 * Validates, migrates, and partially recovers a save payload (never throws).
 * Explicitly allowlists fields to prevent mass-assignment or prototype pollution.
 */
export function sanitizeAndMigrateSave(rawInput, options = {}) {
  const warnings = [];
  let parsed = rawInput;

  if (typeof rawInput === 'string') {
    if (rawInput.length === 0 || rawInput.length > MAX_IMPORT_BYTES) {
      return {
        status: 'error',
        data: null,
        warnings: ['Save data is empty or exceeds the 64 KB safety limit.'],
        sourceVersion: null,
        schemaVersion: null,
      };
    }
    try {
      parsed = JSON.parse(rawInput);
    } catch {
      return {
        status: 'error',
        data: null,
        warnings: ['Save JSON is corrupted and could not be parsed.'],
        sourceVersion: null,
        schemaVersion: null,
      };
    }
  }

  if (!isPlainObject(parsed)) {
    return {
      status: 'error',
      data: null,
      warnings: ['Save format is invalid (expected a JSON object).'],
      sourceVersion: null,
      schemaVersion: null,
    };
  }

  let sourceVersion = null;
  let schemaVersion = null;
  let payload = parsed;

  if (isPlainObject(parsed.data)) {
    payload = parsed.data;
    sourceVersion = typeof parsed.appVersion === 'string' ? parsed.appVersion.slice(0, 24) : null;
    schemaVersion = clampFiniteInt(parsed.saveSchemaVersion, 0, 999);

    if (parsed.app && parsed.app !== 'solaris-arena-3d') {
      warnings.push('Save file comes from a different app name; attempting partial recovery.');
    }
    if (schemaVersion === null) {
      warnings.push('Missing save schema version; migrated known fields.');
    } else if (schemaVersion < CURRENT_SAVE_SCHEMA_VERSION) {
      warnings.push(`Older save format (schema v${schemaVersion}) detected; migrated what could be restored.`);
    } else if (schemaVersion > CURRENT_SAVE_SCHEMA_VERSION) {
      warnings.push(`Newer save format (schema v${schemaVersion}) detected; unknown fields were skipped.`);
    }
  } else if (!options.silentLegacy) {
    warnings.push('Legacy flat save format detected; migrated known fields.');
  }

  const defaults = createDefaultSaveData();
  const data = createDefaultSaveData();
  let recoveredCount = 0;

  // Hero selection
  if ('selectedHeroKey' in payload) {
    if (typeof payload.selectedHeroKey === 'string' && VALID_HEROES.has(payload.selectedHeroKey)) {
      data.selectedHeroKey = payload.selectedHeroKey;
      recoveredCount += 1;
    } else {
      warnings.push('Invalid hero selection; reset to Vanguard.');
    }
  }

  // Numeric progression fields
  const intSpecs = [
    ['level', 1, 999, 'level'],
    ['shards', 0, 9999999, 'shards'],
    ['botsDefeated', 0, 999999, 'defeated bots'],
    ['crystalsCollected', 0, 999999, 'collected crystals'],
    ['questStage', 0, 3, 'quest stage'],
    ['wave', 1, 999, 'wave'],
    ['crewLevel', 0, 99, 'crew level'],
    ['bodyguardCount', 0, 6, 'bodyguards'],
    ['normalBodyguardCount', 0, 6, 'normal bodyguards'],
    ['bodyguardMasteryLevel', 0, 50, 'bodyguard mastery level'],
    ['hiredAllies', 0, 12, 'hired allies'],
    ['squadVehicleCharges', 0, 100, 'squad vehicle charges'],
    ['missileShellTier', 1, 4, 'missile shell tier'],
    ['storyStep', 0, 6, 'story step'],
    ['petLevel', 1, 99, 'pet level'],
  ];
  for (const [key, min, max, label] of intSpecs) {
    if (key in payload) {
      const val = clampFiniteInt(payload[key], min, max);
      if (val !== null) {
        data[key] = val;
        recoveredCount += 1;
      } else {
        warnings.push(`Invalid ${label}; restored default value.`);
      }
    }
  }

  if ('xp' in payload) {
    const xpVal = clampFiniteFloat(payload.xp, 0, 9999999);
    if (xpVal !== null) {
      data.xp = xpVal;
      recoveredCount += 1;
    } else {
      warnings.push('Invalid XP value; reset to 0.');
    }
  }

  if ('petOwned' in payload && typeof payload.petOwned === 'boolean') {
    data.petOwned = payload.petOwned;
    recoveredCount += 1;
  }
  if ('autoFeedPet' in payload && typeof payload.autoFeedPet === 'boolean') {
    data.autoFeedPet = payload.autoFeedPet;
    recoveredCount += 1;
  }
  if ('demonEyeDefeated' in payload && typeof payload.demonEyeDefeated === 'boolean') {
    data.demonEyeDefeated = payload.demonEyeDefeated;
    recoveredCount += 1;
  }
  if ('missileAutoHoming' in payload && typeof payload.missileAutoHoming === 'boolean') {
    data.missileAutoHoming = payload.missileAutoHoming;
    recoveredCount += 1;
  }
  if ('aimLockMode' in payload && ['closest', 'lowest_hp'].includes(payload.aimLockMode)) {
    data.aimLockMode = payload.aimLockMode;
    recoveredCount += 1;
  }
  if ('ownedVehicles' in payload && Array.isArray(payload.ownedVehicles)) {
    const cleanVeh = [];
    for (const v of payload.ownedVehicles.slice(0, 6)) {
      if (!isPlainObject(v) || !['rover', 'jet'].includes(v.type)) continue;
      const parts = isPlainObject(v.parts) ? v.parts : {};
      cleanVeh.push({
        type: v.type,
        stowed: Boolean(v.stowed),
        parts: {
          chassis: clampFiniteInt(parts.chassis, 1, 99) || 1,
          engine: clampFiniteInt(parts.engine, 1, 99) || 1,
          turret: clampFiniteInt(parts.turret, 1, 99) || 1,
        },
        hp: clampFiniteFloat(v.hp, 0, 999999),
      });
    }
    data.ownedVehicles = cleanVeh;
    recoveredCount += 1;
  }
  if ('petEnergy' in payload) {
    const pe = clampFiniteFloat(payload.petEnergy, 0, 100);
    if (pe !== null) {
      data.petEnergy = pe;
      recoveredCount += 1;
    } else {
      warnings.push('Invalid pet energy; restored default.');
    }
  }

  if ('ultraEnergy' in payload) {
    const ultraVal = clampFiniteFloat(payload.ultraEnergy, 0, 100);
    if (ultraVal !== null) {
      data.ultraEnergy = ultraVal;
      recoveredCount += 1;
    } else {
      warnings.push('Invalid Ultra Energy value; restored default.');
    }
  }

  // Unlocked weapons allowlist
  if ('unlockedWeapons' in payload) {
    if (Array.isArray(payload.unlockedWeapons)) {
      const validSet = new Set([1]);
      let hadInvalid = false;
      for (const item of payload.unlockedWeapons) {
        const tier = clampFiniteInt(item, 1, 6);
        if (tier !== null && VALID_WEAPON_TIERS.has(tier)) {
          validSet.add(tier);
        } else {
          hadInvalid = true;
        }
      }
      data.unlockedWeapons = Array.from(validSet).sort((a, b) => a - b);
      recoveredCount += 1;
      if (hadInvalid) {
        warnings.push('Some unknown weapon IDs were skipped.');
      }
    } else {
      warnings.push('Invalid unlocked weapons list; kept starter weapon.');
    }
  }

  // Equipped weapon tier
  if ('weaponTier' in payload) {
    const tier = clampFiniteInt(payload.weaponTier, 1, 6);
    if (tier !== null && data.unlockedWeapons.includes(tier)) {
      data.weaponTier = tier;
      recoveredCount += 1;
    } else if (tier !== null && VALID_WEAPON_TIERS.has(tier)) {
      data.unlockedWeapons = Array.from(new Set([...data.unlockedWeapons, tier])).sort((a, b) => a - b);
      data.weaponTier = tier;
      recoveredCount += 1;
      warnings.push('Equipped weapon was missing from unlocked list and was restored.');
    } else {
      data.weaponTier = data.unlockedWeapons[data.unlockedWeapons.length - 1] || 1;
      warnings.push('Invalid equipped weapon; switched to highest unlocked weapon.');
    }
  }

  // Stat upgrades allowlist
  if ('upgrades' in payload) {
    if (isPlainObject(payload.upgrades)) {
      let hadBadStat = false;
      for (const [statId, maxLvl] of STAT_MAX_MAP.entries()) {
        if (Object.prototype.hasOwnProperty.call(payload.upgrades, statId)) {
          const val = clampFiniteInt(payload.upgrades[statId], 0, maxLvl);
          if (val !== null) {
            data.upgrades[statId] = val;
            recoveredCount += 1;
          } else {
            hadBadStat = true;
          }
        }
      }
      if (hadBadStat) {
        warnings.push('Some stat upgrade levels were invalid and reset.');
      }
    } else {
      warnings.push('Invalid upgrades section; kept defaults.');
    }
  }

  // Arena position bounds
  const posLimit = ARENA_HALF_SIZE - 2;
  if ('x' in payload) {
    const vx = clampFiniteFloat(payload.x, -posLimit, posLimit);
    if (vx !== null) {
      data.x = vx;
      recoveredCount += 1;
    } else {
      warnings.push('Invalid player X position; reset to arena center.');
    }
  }
  if ('z' in payload) {
    const vz = clampFiniteFloat(payload.z, -posLimit, posLimit);
    if (vz !== null) {
      data.z = vz;
      recoveredCount += 1;
    } else {
      warnings.push('Invalid player Z position; reset to arena center.');
    }
  }

  // Settings
  if ('mapId' in payload) {
    if (typeof payload.mapId === 'string' && ['solaris', 'volcanic', 'arctic'].includes(payload.mapId)) {
      data.mapId = payload.mapId;
      recoveredCount += 1;
    } else {
      warnings.push('Unknown map ID; reset to Solaris Plaza.');
    }
  }

  if ('lightingMode' in payload) {
    if (typeof payload.lightingMode === 'string' && VALID_LIGHTING.has(payload.lightingMode)) {
      data.lightingMode = payload.lightingMode;
      recoveredCount += 1;
    } else {
      warnings.push('Unknown sky lighting mode; reset to Day.');
    }
  }

  if ('graphicsPreset' in payload) {
    if (typeof payload.graphicsPreset === 'string' && VALID_GRAPHICS.has(payload.graphicsPreset)) {
      data.graphicsPreset = payload.graphicsPreset;
      recoveredCount += 1;
    } else {
      warnings.push('Unknown graphics preset; reset to Balanced.');
    }
  }

  if (typeof payload.started === 'boolean') {
    data.started = payload.started;
  }

  // Ensure completely unrecognized objects report an error instead of silently resetting
  if (recoveredCount === 0 && Object.keys(payload).length > 0) {
    return {
      status: 'error',
      data: null,
      warnings: ['No recognized Solaris Arena save fields were found in this file.'],
      sourceVersion,
      schemaVersion,
    };
  }

  if (recoveredCount === 0 && Object.keys(payload).length === 0) {
    return {
      status: 'partial',
      data: defaults,
      warnings: ['Save file was empty; restored default starting state.'],
      sourceVersion,
      schemaVersion,
    };
  }

  return {
    status: warnings.length > 0 ? 'partial' : 'ok',
    data,
    warnings,
    sourceVersion,
    schemaVersion,
  };
}

export function buildSaveEnvelope(data) {
  const checked = sanitizeAndMigrateSave({
    app: 'solaris-arena-3d',
    saveSchemaVersion: CURRENT_SAVE_SCHEMA_VERSION,
    appVersion: APP_VERSION,
    savedAt: new Date().toISOString(),
    data,
  });
  return {
    app: 'solaris-arena-3d',
    saveSchemaVersion: CURRENT_SAVE_SCHEMA_VERSION,
    appVersion: APP_VERSION,
    savedAt: new Date().toISOString(),
    data: checked.data || createDefaultSaveData(),
  };
}

export function saveGameToBrowser(data) {
  try {
    const envelope = buildSaveEnvelope(data);
    window.localStorage.setItem(SAVE_STORAGE_KEY, JSON.stringify(envelope));
    return { ok: true, savedAt: envelope.savedAt };
  } catch (err) {
    return { ok: false, error: err && err.message ? err.message : 'Browser storage unavailable.' };
  }
}

export function loadGameFromBrowser() {
  try {
    const raw = window.localStorage.getItem(SAVE_STORAGE_KEY);
    if (!raw) {
      return { status: 'empty', data: null, warnings: [] };
    }
    return sanitizeAndMigrateSave(raw);
  } catch {
    return {
      status: 'error',
      data: null,
      warnings: ['Browser storage could not be read.'],
    };
  }
}

export function clearBrowserSave() {
  try {
    window.localStorage.removeItem(SAVE_STORAGE_KEY);
    return true;
  } catch {
    return false;
  }
}

export function exportSaveAsJsonFile(data) {
  const envelope = buildSaveEnvelope(data);
  const jsonText = JSON.stringify(envelope, null, 2);
  const blob = new Blob([jsonText], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  const filename = `solaris-arena-save-v${APP_VERSION}-${stamp}.json`;

  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  return { filename, bytes: jsonText.length };
}
