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
