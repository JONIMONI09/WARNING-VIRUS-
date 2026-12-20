/**
 * Player Profile, Nickname Sanitization & Room Code Utilities.
 * Pure, dependency-free, linear-time validation safe for strict-CSP browsers and Node tests.
 */

export const NICKNAME_MIN_LENGTH = 2;
export const NICKNAME_MAX_LENGTH = 18;
export const ROOM_CODE_LENGTH = 6;
export const DEFAULT_NICKNAME_PREFIX = 'Pilot';

// Unambiguous uppercase alphabet (excludes O, I, L, 0, 1 to avoid misreading shared codes)
const ROOM_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const ROOM_ALPHABET_SET = new Set(ROOM_ALPHABET);

function isAllowedNicknameChar(code) {
  // ASCII letters, digits, space, hyphen, underscore
  if (code >= 48 && code <= 57) return true; // 0-9
  if (code >= 65 && code <= 90) return true; // A-Z
  if (code >= 97 && code <= 122) return true; // a-z
  if (code === 32 || code === 45 || code === 95) return true; // space, -, _
  return false;
}

/**
 * Generates a deterministic or random fallback pilot nickname.
 * @param {number} [seed] Optional positive integer suffix.
 * @returns {string}
 */
export function generateDefaultNickname(seed) {
  const num = Number.isInteger(seed) && seed >= 1000 && seed <= 9999
    ? seed
    : 1000 + Math.floor(Math.random() * 9000);
  return `${DEFAULT_NICKNAME_PREFIX}-${num}`;
}

/**
 * Sanitizes a user-supplied nickname in O(n) linear time (zero ReDoS risk).
 * Strips HTML delimiters, control characters, and unsupported symbols, collapses whitespace,
 * and falls back safely when the result is too short.
 * @param {unknown} raw
 * @param {string} [fallback]
 * @returns {string}
 */
export function sanitizeNickname(raw, fallback = 'Pilot-1000') {
  if (typeof raw !== 'string') return fallback;
  const bounded = raw.slice(0, 64);
  let out = '';
  let lastWasSpace = false;

  for (let i = 0; i < bounded.length; i++) {
    const ch = bounded[i];
    const code = bounded.charCodeAt(i);
    if (!isAllowedNicknameChar(code)) continue;
    if (ch === ' ') {
      if (out.length === 0 || lastWasSpace) continue;
      lastWasSpace = true;
      out += ' ';
    } else {
      lastWasSpace = false;
      out += ch;
    }
    if (out.length >= NICKNAME_MAX_LENGTH) break;
  }

  const trimmed = out.trim();
  if (trimmed.length < NICKNAME_MIN_LENGTH) return fallback;
  return trimmed;
}

/**
 * Creates a default local player profile object.
 * @param {string} [nickname]
 * @returns {{ nickname: string, badge: string, updatedAt: string }}
 */
export function createDefaultProfile(nickname) {
  const safeName = sanitizeNickname(nickname, generateDefaultNickname());
  return {
    nickname: safeName,
    badge: 'vanguard',
    updatedAt: new Date().toISOString(),
  };
}

/**
 * Formats a clean HUD/chat label for a player without HTML injection risk.
 * @param {string} nickname
 * @param {boolean} [isHost]
 * @param {number} [level]
 * @returns {string}
 */
export function formatPlayerTag(nickname, isHost = false, level = 1) {
  const safeName = sanitizeNickname(nickname, 'Pilot');
  const safeLevel = Number.isFinite(level) ? Math.max(1, Math.min(999, Math.floor(level))) : 1;
  const rolePrefix = isHost ? '[HOST] ' : '';
  return `${rolePrefix}${safeName} (Lv.${safeLevel})`;
}

/**
 * Generates a short shareable room code using crypto randomness when available.
 * @param {number} [length]
 * @returns {string}
 */
export function generateRoomCode(length = ROOM_CODE_LENGTH) {
  const len = Math.max(4, Math.min(12, Math.floor(length) || ROOM_CODE_LENGTH));
  const bytes = new Uint8Array(len);
  if (globalThis.crypto && typeof globalThis.crypto.getRandomValues === 'function') {
    globalThis.crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < len; i++) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  let code = '';
  for (let i = 0; i < len; i++) {
    code += ROOM_ALPHABET[bytes[i] % ROOM_ALPHABET.length];
  }
  return code;
}

/**
 * Normalizes and validates a room code in linear time.
 * Returns normalized uppercase code if valid, or null if invalid.
 * @param {unknown} raw
 * @returns {string | null}
 */
export function validateRoomCode(raw) {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim().toUpperCase();
  if (trimmed.length !== ROOM_CODE_LENGTH) return null;
  for (let i = 0; i < trimmed.length; i++) {
    if (!ROOM_ALPHABET_SET.has(trimmed[i])) return null;
  }
  return trimmed;
}

export const USER_ID_PREFIX = 'SA3D-';
export const USER_PROFILE_STORAGE_KEY = 'solaris_arena_user_profile_v1';
const HEX_ALPHABET = '0123456789ABCDEF';
const HEX_SET = new Set(HEX_ALPHABET);
const CLAN_SET = new Set('ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789-');

/**
 * Generates a cryptographically random persistent player ID (`SA3D-XXXXXXXX`).
 * @returns {string}
 */
export function generateUserId() {
  const bytes = new Uint8Array(8);
  if (globalThis.crypto && typeof globalThis.crypto.getRandomValues === 'function') {
    globalThis.crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < 8; i++) bytes[i] = Math.floor(Math.random() * 256);
  }
  let suffix = '';
  for (let i = 0; i < 8; i++) {
    suffix += HEX_ALPHABET[bytes[i] % 16];
  }
  return `${USER_ID_PREFIX}${suffix}`;
}

/**
 * Validates and normalizes a `SA3D-XXXXXXXX` user ID in linear time.
 * @param {unknown} raw
 * @returns {string | null}
 */
export function validateUserId(raw) {
  if (typeof raw !== 'string') return null;
  const norm = raw.trim().toUpperCase();
  if (norm.length !== 13 || !norm.startsWith(USER_ID_PREFIX)) return null;
  for (let i = 5; i < 13; i++) {
    if (!HEX_SET.has(norm[i])) return null;
  }
  return norm;
}

/**
 * Validates and normalizes an optional clan ID (2-12 chars: A-Z, 0-9, hyphen).
 * Returns '' for empty input, normalized string if valid, or null if invalid.
 * @param {unknown} raw
 * @returns {string | null}
 */
export function validateClanId(raw) {
  if (raw === undefined || raw === null || raw === '') return '';
  if (typeof raw !== 'string') return null;
  const norm = raw.trim().toUpperCase();
  if (norm === '') return '';
  if (norm.length < 2 || norm.length > 12) return null;
  for (let i = 0; i < norm.length; i++) {
    if (!CLAN_SET.has(norm[i])) return null;
  }
  return norm;
}

/**
 * Builds a structured, sanitized user record ready for localStorage & GitHub sync.
 * @param {object} input
 * @returns {object}
 */
export function createUserRecord(input = {}) {
  const userId = validateUserId(input.userId) || generateUserId();
  const username = sanitizeNickname(input.username, generateDefaultNickname());
  const clanId = validateClanId(input.clanId) || '';
  const heroSkin = String(input.heroSkin || '').toLowerCase() === 'xbot' ? 'Xbot' : 'Soldier';
  const weaponTier = Number.isInteger(input.weaponTier) ? Math.max(1, Math.min(6, input.weaponTier)) : 1;
  const highScore = Number.isFinite(input.highScore) ? Math.max(0, Math.min(50_000_000, Math.round(input.highScore))) : 0;
  const level = Number.isInteger(input.level) ? Math.max(1, Math.min(999, input.level)) : 1;
  const isPublic = input.isPublic !== false;
  return {
    userId,
    username,
    clanId,
    heroSkin,
    weaponTier,
    highScore,
    level,
    isPublic,
    updatedAt: new Date().toISOString(),
  };
}

/**
 * Loads or initializes the persistent local user profile from a Storage-like object.
 * @param {Storage | undefined} storage
 * @returns {object}
 */
export function loadOrCreateLocalUserProfile(storage) {
  if (storage && typeof storage.getItem === 'function') {
    try {
      const raw = storage.getItem(USER_PROFILE_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && validateUserId(parsed.userId)) {
          return createUserRecord(parsed);
        }
      }
    } catch {
      // Corrupt profile falls through to clean regeneration
    }
  }
  const fresh = createUserRecord({});
  if (storage && typeof storage.setItem === 'function') {
    try {
      storage.setItem(USER_PROFILE_STORAGE_KEY, JSON.stringify(fresh));
    } catch {
      // Storage quota/privacy errors are non-fatal
    }
  }
  return fresh;
}

/**
 * Packages a structured user record into a pre-filled GitHub Issue intake link
 * for the automated Manager Bot workflow.
 * @param {string} repoSlug e.g. "OWNER/REPO"
 * @param {object} record
 * @returns {string | null}
 */
export function buildGitHubSyncUrl(repoSlug, record, extra = {}) {
  if (typeof repoSlug !== 'string' || !repoSlug.includes('/')) return null;
  const clean = createUserRecord(record);
  const payload = { ...clean };
  if (extra && extra.friendAction && typeof extra.friendAction === 'object') {
    payload.friendAction = extra.friendAction;
  }
  if (extra && extra.clanAction && typeof extra.clanAction === 'object') {
    payload.clanAction = extra.clanAction;
  }
  const title = `[SA3D-SYNC] ${clean.userId} ${clean.username}`;
  const body = `Automated Solaris Arena 3D profile sync packet.\n\n\`\`\`json\n${JSON.stringify(payload, null, 2)}\n\`\`\``;
  const params = new URLSearchParams({
    title,
    labels: 'data-sync',
    body,
  });
  return `https://github.com/${repoSlug}/issues/new?${params.toString()}`;
}

/**
 * Validates that a configured background sync relay URL uses HTTPS only.
 * @param {unknown} rawUrl
 * @returns {string | null}
 */
export function validateSyncRelayUrl(rawUrl) {
  if (typeof rawUrl !== 'string') return null;
  const trimmed = rawUrl.trim();
  if (!trimmed.startsWith('https://') || trimmed.length > 256) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' || !parsed.hostname) return null;
    return parsed.href;
  } catch {
    return null;
  }
}

/**
 * Sends a structured profile sync payload silently to an HTTPS background relay
 * (e.g., Cloudflare Worker in `workers/sync-proxy/worker.js`) so no GitHub tab opens
 * and no public GitHub Issue is created.
 * @param {string} relayUrl
 * @param {object} record
 * @param {object} [extra]
 * @returns {Promise<{ ok: boolean, status?: number, message?: string, error?: string }>}
 */
export async function sendBackgroundSync(relayUrl, record, extra = {}) {
  const safeUrl = validateSyncRelayUrl(relayUrl);
  if (!safeUrl) {
    return { ok: false, error: 'Invalid HTTPS relay URL.' };
  }
  const clean = createUserRecord(record);
  const payload = { ...clean };
  if (extra && extra.friendAction && typeof extra.friendAction === 'object') {
    payload.friendAction = extra.friendAction;
  }
  if (extra && extra.clanAction && typeof extra.clanAction === 'object') {
    payload.clanAction = extra.clanAction;
  }
  try {
    const resp = await fetch(safeUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    let data = null;
    try {
      data = await resp.json();
    } catch {
      data = null;
    }
    if (!resp.ok || (data && data.ok === false)) {
      return {
        ok: false,
        status: resp.status,
        error: data?.error || `Relay returned HTTP ${resp.status}.`,
      };
    }
    return {
      ok: true,
      status: resp.status,
      message: data?.message || 'Synced in background.',
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : String(err),
    };
  }
}
