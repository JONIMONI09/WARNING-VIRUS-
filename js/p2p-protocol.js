/**
 * Transport-Agnostic P2P Room Protocol & Snapshot Validation Engine.
 * Provides packet allowlisting, bounded snapshot encoding, per-peer rate limiting,
 * and smooth interpolation for WebRTC/WebSocket multiplayer adapters (e.g., Trystero,
 * Cloudflare Durable Objects). Zero external dependencies; strict CSP safe.
 */

import { sanitizeNickname, validateClanId, validateRoomCode } from './profile.js?v=7.9.0';

export const P2P_PROTOCOL_VERSION = 1;
export const MAX_CHAT_LENGTH = 160;
export const MAX_POSITION_COORD = 256;
export const MAX_PEERS_DEFAULT = 8;

export const ALLOWED_PACKET_TYPES = new Set([
  'hello',
  'state',
  'chat',
  'emote',
  'action',
  'wave_sync',
  'ping',
]);

const ALLOWED_EMOTES = new Set(['wave', 'attack', 'defend', 'boss', 'gg']);
const ALLOWED_ACTIONS = new Set(['fire', 'missile', 'ultra', 'slam', 'vehicle_enter', 'vehicle_exit']);

function clampFinite(value, min, max, fallback = 0) {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  if (value < min) return min;
  if (value > max) return max;
  return value;
}

function sanitizeText(raw, maxLen) {
  if (typeof raw !== 'string') return '';
  let out = '';
  const limit = Math.min(raw.length, maxLen);
  for (let i = 0; i < limit; i++) {
    const code = raw.charCodeAt(i);
    // Reject ASCII control characters except standard space
    if (code < 32 || code === 127) continue;
    out += raw[i];
  }
  return out.trim();
}

/**
 * Builds a compact, validated player state snapshot suitable for 10-20 Hz DataChannel sync.
 * @param {object} input
 * @returns {object}
 */
export function encodeStateSnapshot(input = {}) {
  const heroKey = input.heroKey === 'xbot' ? 'xbot' : 'soldier';
  return {
    v: P2P_PROTOCOL_VERSION,
    t: 'state',
    ts: Date.now(),
    x: Math.round(clampFinite(input.x, -MAX_POSITION_COORD, MAX_POSITION_COORD, 0) * 100) / 100,
    y: Math.round(clampFinite(input.y, -20, 120, 0) * 100) / 100,
    z: Math.round(clampFinite(input.z, -MAX_POSITION_COORD, MAX_POSITION_COORD, 0) * 100) / 100,
    ry: Math.round(clampFinite(input.ry, -Math.PI * 4, Math.PI * 4, 0) * 1000) / 1000,
    hp: Math.round(clampFinite(input.hp, 0, 999999, 100)),
    maxHp: Math.round(clampFinite(input.maxHp, 1, 999999, 100)),
    heroKey,
    inVehicle: Boolean(input.inVehicle),
    alive: input.alive !== false,
    guards: Math.round(clampFinite(input.guards, 0, 12, 0)),
  };
}

/**
 * Validates and sanitizes any untrusted incoming P2P packet.
 * Rejects unknown types, mismatched protocol versions, malformed coordinates, and oversized text.
 * @param {unknown} raw
 * @returns {{ ok: true, packet: object } | { ok: false, reason: string }}
 */
export function validatePacket(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ok: false, reason: 'Packet must be a plain object.' };
  }
  if (raw.v !== P2P_PROTOCOL_VERSION) {
    return { ok: false, reason: 'Protocol version mismatch.' };
  }
  if (typeof raw.t !== 'string' || !ALLOWED_PACKET_TYPES.has(raw.t)) {
    return { ok: false, reason: 'Disallowed packet type.' };
  }

  const ts = typeof raw.ts === 'number' && Number.isFinite(raw.ts) ? raw.ts : Date.now();

  if (raw.t === 'hello') {
    const nickname = sanitizeNickname(raw.nickname, 'Pilot');
    const level = Math.round(clampFinite(raw.level, 1, 999, 1));
    const heroKey = raw.heroKey === 'xbot' ? 'xbot' : 'soldier';
    const clanId = raw.clanId ? (validateClanId(raw.clanId) || '') : '';
    return { ok: true, packet: { v: P2P_PROTOCOL_VERSION, t: 'hello', ts, nickname, level, heroKey, clanId } };
  }

  if (raw.t === 'state') {
    return { ok: true, packet: encodeStateSnapshot({ ...raw, ts }) };
  }

  if (raw.t === 'chat') {
    const text = sanitizeText(raw.text, MAX_CHAT_LENGTH);
    if (!text) return { ok: false, reason: 'Empty chat message.' };
    const username = sanitizeNickname(raw.username, 'Pilot');
    const userId = typeof raw.userId === 'string' ? raw.userId.trim().toUpperCase().slice(0, 16) : '';
    return { ok: true, packet: { v: P2P_PROTOCOL_VERSION, t: 'chat', ts, userId, username, text } };
  }

  if (raw.t === 'emote') {
    const emote = typeof raw.emote === 'string' && ALLOWED_EMOTES.has(raw.emote) ? raw.emote : null;
    if (!emote) return { ok: false, reason: 'Unknown emote.' };
    return { ok: true, packet: { v: P2P_PROTOCOL_VERSION, t: 'emote', ts, emote } };
  }

  if (raw.t === 'action') {
    const action = typeof raw.action === 'string' && ALLOWED_ACTIONS.has(raw.action) ? raw.action : null;
    if (!action) return { ok: false, reason: 'Unknown action.' };
    return { ok: true, packet: { v: P2P_PROTOCOL_VERSION, t: 'action', ts, action } };
  }

  if (raw.t === 'wave_sync') {
    const wave = Math.round(clampFinite(raw.wave, 1, 999, 1));
    const enemiesAlive = Math.round(clampFinite(raw.enemiesAlive, 0, 50, 0));
    const bossAlive = Boolean(raw.bossAlive);
    return { ok: true, packet: { v: P2P_PROTOCOL_VERSION, t: 'wave_sync', ts, wave, enemiesAlive, bossAlive } };
  }

  // ping
  return { ok: true, packet: { v: P2P_PROTOCOL_VERSION, t: 'ping', ts } };
}

/**
 * Creates a sliding-window per-peer packet rate limiter to prevent spam/flood attacks.
 * @param {object} [options]
 * @param {number} [options.maxEvents]
 * @param {number} [options.windowMs]
 */
export function createRateLimiter({ maxEvents = 30, windowMs = 1000 } = {}) {
  const buckets = new Map();
  return {
    allow(peerId, nowMs = Date.now()) {
      const key = typeof peerId === 'string' && peerId.length > 0 ? peerId : 'unknown';
      const cutoff = nowMs - windowMs;
      let stamps = buckets.get(key);
      if (!stamps) {
        stamps = [];
        buckets.set(key, stamps);
      }
      while (stamps.length > 0 && stamps[0] <= cutoff) {
        stamps.shift();
      }
      if (stamps.length >= maxEvents) {
        return false;
      }
      stamps.push(nowMs);
      return true;
    },
    forget(peerId) {
      buckets.delete(peerId);
    },
    clear() {
      buckets.clear();
    },
  };
}

/**
 * Linearly interpolates between two remote state snapshots for smooth visual playback.
 * @param {object} prev
 * @param {object} next
 * @param {number} alpha Value in [0, 1]
 * @returns {{ x: number, y: number, z: number, ry: number }}
 */
export function interpolateRemoteState(prev, next, alpha) {
  const t = clampFinite(alpha, 0, 1, 1);
  return {
    x: prev.x + (next.x - prev.x) * t,
    y: prev.y + (next.y - prev.y) * t,
    z: prev.z + (next.z - prev.z) * t,
    ry: prev.ry + (next.ry - prev.ry) * t,
  };
}

/**
 * Produces a relative invite query path for a validated room code.
 * @param {string} rawCode
 * @returns {string | null}
 */
export function createRoomInvitePath(rawCode) {
  const code = validateRoomCode(rawCode);
  if (!code) return null;
  return `?room=${encodeURIComponent(code)}`;
}
