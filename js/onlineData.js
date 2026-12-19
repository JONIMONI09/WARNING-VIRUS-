/**
 * Solaris Arena 3D — Live Online Data Reader (Phase 3).
 * Fetches data/users.json, data/clans.json, and data/leaderboard.json with
 * strict cache-busting (`?t=` + `cache: 'no-store'`) and safe error recovery.
 */

import { logger } from './logger.js?v=7.8.0';

export const EMPTY_USERS_DB = Object.freeze({ schemaVersion: 1, updatedAt: '', users: {} });
export const EMPTY_CLANS_DB = Object.freeze({ schemaVersion: 1, updatedAt: '', clans: {} });
export const EMPTY_LEADERBOARD = Object.freeze({ schemaVersion: 1, updatedAt: '', topPlayers: [], topClans: [] });

async function fetchJsonNoCache(relativePath, fallback) {
  const sep = relativePath.includes('?') ? '&' : '?';
  const url = `${relativePath}${sep}t=${Date.now()}`;
  try {
    const res = await fetch(url, {
      method: 'GET',
      cache: 'no-store',
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) {
      logger.warn('OnlineData', `HTTP ${res.status} fetching ${relativePath}`);
      return { ok: false, data: fallback, error: `HTTP ${res.status}` };
    }
    const parsed = await res.json();
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      logger.warn('OnlineData', `Invalid JSON root object in ${relativePath}`);
      return { ok: false, data: fallback, error: 'Invalid JSON schema' };
    }
    return { ok: true, data: parsed, error: null };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    logger.warn('OnlineData', `Network error fetching ${relativePath}`, { error: msg });
    return { ok: false, data: fallback, error: msg };
  }
}

/**
 * Fetches all three static database files fresh (bypassing GitHub Pages & browser caches).
 * Never throws; returns structured status & safe fallback schemas on failure.
 */
export async function fetchOnlineData(basePath = './data') {
  const cleanBase = basePath.replace(/\/+$/, '');
  const [usersRes, clansRes, lbRes] = await Promise.all([
    fetchJsonNoCache(`${cleanBase}/users.json`, EMPTY_USERS_DB),
    fetchJsonNoCache(`${cleanBase}/clans.json`, EMPTY_CLANS_DB),
    fetchJsonNoCache(`${cleanBase}/leaderboard.json`, EMPTY_LEADERBOARD),
  ]);

  const usersDb = usersRes.data && typeof usersRes.data.users === 'object' ? usersRes.data : EMPTY_USERS_DB;
  const clansDb = clansRes.data && typeof clansRes.data.clans === 'object' ? clansRes.data : EMPTY_CLANS_DB;
  const leaderboard = lbRes.data && Array.isArray(lbRes.data.topPlayers) ? lbRes.data : EMPTY_LEADERBOARD;

  const ok = usersRes.ok && clansRes.ok && lbRes.ok;
  logger.info('OnlineData', ok ? 'Loaded fresh online data' : 'Loaded partial/fallback online data', {
    players: Object.keys(usersDb.users).length,
    clans: Object.keys(clansDb.clans).length,
    fetchedAt: new Date().toISOString(),
  });

  return {
    ok,
    usersDb,
    clansDb,
    leaderboard,
    errors: [usersRes.error, clansRes.error, lbRes.error].filter(Boolean),
    fetchedAt: Date.now(),
  };
}

/**
 * Returns up to `limit` top members of a clan sorted by highScore for AI Clan War spawning.
 */
export function getClanWarRoster(usersDb, clansDb, clanId, limit = 5) {
  if (!clanId || !clansDb || !clansDb.clans || !usersDb || !usersDb.users) return [];
  const normId = String(clanId).trim().toUpperCase();
  const clan = clansDb.clans[normId];
  if (!clan || !Array.isArray(clan.members)) return [];

  return clan.members
    .map((m) => (typeof m === 'string' ? m : m?.userId))
    .map((uid) => usersDb.users[uid])
    .filter((u) => u && typeof u.userId === 'string')
    .sort((a, b) => (Number(b.highScore) || 0) - (Number(a.highScore) || 0))
    .slice(0, Math.max(1, Math.min(5, limit)))
    .map((u) => ({
      userId: u.userId,
      username: u.username || 'Clan Fighter',
      heroSkin: String(u.heroSkin || '').toLowerCase() === 'xbot' ? 'xbot' : 'soldier',
      weaponTier: Math.max(1, Math.min(6, Number(u.weaponTier) || 1)),
      highScore: Math.max(0, Number(u.highScore) || 0),
      level: Math.max(1, Math.min(999, Number(u.level) || 1)),
    }));
}

/**
 * Returns enriched friend profiles and incoming friend requests for a given userId.
 */
export function getFriendSummaries(usersDb, userId) {
  if (!usersDb || !usersDb.users || !userId) return { friends: [], incomingRequests: [], outgoingRequests: [] };
  const me = usersDb.users[userId];
  if (!me) return { friends: [], incomingRequests: [], outgoingRequests: [] };
  const mapUser = (uid) => {
    const u = usersDb.users[uid];
    if (!u) return { userId: uid, username: uid, highScore: 0, level: 1, weaponTier: 1, clanId: '' };
    return {
      userId: u.userId,
      username: u.username || uid,
      highScore: Number(u.highScore) || 0,
      level: Number(u.level) || 1,
      weaponTier: Number(u.weaponTier) || 1,
      clanId: u.clanId || '',
    };
  };
  return {
    friends: (Array.isArray(me.friends) ? me.friends : []).map(mapUser),
    incomingRequests: (Array.isArray(me.incomingRequests) ? me.incomingRequests : []).map(mapUser),
    outgoingRequests: (Array.isArray(me.outgoingRequests) ? me.outgoingRequests : []).map(mapUser),
  };
}

/**
 * Returns up to the last 20 persistent clan board messages.
 */
export function getClanMessages(clansDb, clanId) {
  if (!clansDb || !clansDb.clans || !clanId) return [];
  const clan = clansDb.clans[String(clanId).trim().toUpperCase()];
  if (!clan || !Array.isArray(clan.messages)) return [];
  return clan.messages.slice(-20);
}
