/**
 * Solaris Arena 3D — Intelligent GitHub Actions Manager Bot (Social & Clan Edition).
 * Strictly validates player sync payloads, enforces anti-cheat sanity bounds,
 * manages public/private profiles, friend graphs, open/code-protected clans
 * (with SHA-256 + timingSafeEqual invite code verification), clan message boards,
 * and sorted solo/clan leaderboards.
 *
 * Zero external dependencies; Node 18+ ESM compatible.
 */

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

export const SCHEMA_VERSION = 1;
export const MAX_PAYLOAD_BYTES = 8192;
export const MAX_HIGH_SCORE = 50_000_000;
export const MAX_SINGLE_SCORE_JUMP = 5_000_000;
export const MAX_TOP_PLAYERS = 100;
export const MAX_TOP_CLANS = 50;
export const MAX_WEAPON_TIER = 6;
export const MAX_LEVEL = 999;
export const MAX_FRIENDS = 50;
export const MAX_CLAN_MEMBERS = 20;
export const MAX_CLAN_MESSAGES = 20;
export const MAX_CLAN_MESSAGE_LENGTH = 160;
export const MAX_CLAN_NAME_LENGTH = 24;
export const MAX_CLAN_MOTTO_LENGTH = 60;

const ALLOWED_HERO_SKINS = new Map([
  ['soldier', 'Soldier'],
  ['xbot', 'Xbot'],
]);

const ALLOWED_FRIEND_ACTIONS = new Set(['request', 'accept', 'decline', 'remove']);
const ALLOWED_CLAN_ACTIONS = new Set(['create', 'join', 'leave', 'update', 'kick', 'postMessage']);

const BLOCKED_TERMS = [
  'admin',
  'moderator',
  'system',
  'nigger',
  'faggot',
  'hitler',
  'fuck',
  'shit',
  'bitch',
  'asshole',
];

const HEX_CHARS = new Set('0123456789ABCDEF');
const CLAN_CHARS = new Set('ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789-');

function isSafeAsciiUsernameChar(code) {
  if (code >= 48 && code <= 57) return true; // 0-9
  if (code >= 65 && code <= 90) return true; // A-Z
  if (code >= 97 && code <= 122) return true; // a-z
  if (code === 32 || code === 45 || code === 95) return true; // space, -, _
  return false;
}

function sanitizePrintableText(raw, maxLen) {
  if (typeof raw !== 'string') return '';
  let out = '';
  const limit = Math.min(raw.length, maxLen);
  for (let i = 0; i < limit; i++) {
    const code = raw.charCodeAt(i);
    if (code < 32 || code === 127) continue;
    out += raw[i];
  }
  return out.trim();
}

export function isValidUserId(raw) {
  if (typeof raw !== 'string') return false;
  if (raw.length !== 13 || !raw.startsWith('SA3D-')) return false;
  for (let i = 5; i < 13; i++) {
    if (!HEX_CHARS.has(raw[i])) return false;
  }
  return true;
}

export function isValidClanId(raw, maxLen = 12) {
  if (raw === null || raw === undefined || raw === '') return true;
  if (typeof raw !== 'string') return false;
  if (raw.length < 2 || raw.length > maxLen) return false;
  for (let i = 0; i < raw.length; i++) {
    if (!CLAN_CHARS.has(raw[i])) return false;
  }
  return true;
}

function containsBlockedTerm(text) {
  const lower = String(text || '').toLowerCase();
  for (const term of BLOCKED_TERMS) {
    if (lower.includes(term)) return true;
  }
  return false;
}

/**
 * Computes lowercase SHA-256 hex digest of a normalized invite code.
 * Never store plaintext clan invite codes in data/clans.json.
 */
export function hashInviteCode(rawCode) {
  const normalized = String(rawCode || '').trim();
  return crypto.createHash('sha256').update(normalized, 'utf8').digest('hex');
}

/**
 * Constant-time verification of a candidate invite code against a stored SHA-256 hex hash.
 */
export function verifyInviteCodeHash(rawCode, storedHashHex) {
  if (typeof rawCode !== 'string' || typeof storedHashHex !== 'string' || storedHashHex.length !== 64) {
    return false;
  }
  const actualBuf = Buffer.from(hashInviteCode(rawCode), 'hex');
  let expectedBuf;
  try {
    expectedBuf = Buffer.from(storedHashHex, 'hex');
  } catch {
    return false;
  }
  if (actualBuf.length !== expectedBuf.length) return false;
  return crypto.timingSafeEqual(actualBuf, expectedBuf);
}

export function computeClanTier(totalScore) {
  const s = Number(totalScore) || 0;
  if (s >= 250_000) return 'Mythic';
  if (s >= 100_000) return 'Solar';
  if (s >= 40_000) return 'Gold';
  if (s >= 15_000) return 'Silver';
  return 'Bronze';
}

export function getClanMemberIds(clan) {
  if (!clan || !Array.isArray(clan.members)) return [];
  return clan.members
    .map((m) => (typeof m === 'string' ? m : m?.userId))
    .filter((id) => typeof id === 'string' && id.length > 0);
}

function normalizeUserSocialFields(user) {
  return {
    ...user,
    isPublic: user.isPublic !== false,
    friends: Array.isArray(user.friends) ? user.friends.slice(0, MAX_FRIENDS) : [],
    incomingRequests: Array.isArray(user.incomingRequests) ? user.incomingRequests.slice(0, MAX_FRIENDS) : [],
    outgoingRequests: Array.isArray(user.outgoingRequests) ? user.outgoingRequests.slice(0, MAX_FRIENDS) : [],
  };
}

function normalizeClanObject(clan) {
  const members = Array.isArray(clan.members)
    ? clan.members.map((m) =>
        typeof m === 'string'
          ? { userId: m, role: m === clan.leaderId ? 'leader' : 'member' }
          : { userId: m.userId, role: m.role === 'leader' ? 'leader' : 'member' }
      )
    : [];
  return {
    clanId: clan.clanId,
    name: clan.name || clan.clanId,
    motto: clan.motto || '',
    joinMode: clan.joinMode === 'code' ? 'code' : 'open',
    inviteCodeHash: clan.joinMode === 'code' ? (clan.inviteCodeHash || '') : '',
    leaderId: clan.leaderId,
    members,
    totalScore: Number(clan.totalScore) || 0,
    clanTier: clan.clanTier || computeClanTier(clan.totalScore),
    messages: Array.isArray(clan.messages) ? clan.messages.slice(-MAX_CLAN_MESSAGES) : [],
    updatedAt: clan.updatedAt || '',
  };
}

export function extractJsonPayload(body) {
  if (typeof body !== 'string' || body.trim().length === 0) {
    return { ok: false, reason: 'Submission body is empty.' };
  }
  if (Buffer.byteLength(body, 'utf8') > MAX_PAYLOAD_BYTES * 2) {
    return { ok: false, reason: 'Submission body exceeds maximum allowed size.' };
  }

  let candidate = body.trim();
  const fenceStart = candidate.indexOf('```json');
  if (fenceStart !== -1) {
    const afterOpen = fenceStart + 7;
    const fenceEnd = candidate.indexOf('```', afterOpen);
    if (fenceEnd === -1) {
      return { ok: false, reason: 'Unclosed JSON code block in submission.' };
    }
    candidate = candidate.slice(afterOpen, fenceEnd).trim();
  }

  if (Buffer.byteLength(candidate, 'utf8') > MAX_PAYLOAD_BYTES) {
    return { ok: false, reason: 'JSON payload exceeds maximum allowed size.' };
  }

  let parsed;
  try {
    parsed = JSON.parse(candidate);
  } catch {
    return { ok: false, reason: 'Malformed JSON payload.' };
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return { ok: false, reason: 'JSON payload must be an object.' };
  }
  return { ok: true, payload: parsed };
}

export function validateSyncSubmission(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ok: false, reason: 'Payload must be a plain object.' };
  }

  const userId = typeof raw.userId === 'string' ? raw.userId.trim().toUpperCase() : '';
  if (!isValidUserId(userId)) {
    return { ok: false, reason: 'Invalid userId format (expected SA3D-XXXXXXXX uppercase hex).' };
  }

  if (typeof raw.username !== 'string') {
    return { ok: false, reason: 'username must be a string.' };
  }
  const username = raw.username.trim();
  if (username.length < 2 || username.length > 18) {
    return { ok: false, reason: 'username must be between 2 and 18 characters.' };
  }
  for (let i = 0; i < username.length; i++) {
    if (!isSafeAsciiUsernameChar(username.charCodeAt(i))) {
      return { ok: false, reason: 'username contains disallowed characters.' };
    }
  }
  if (containsBlockedTerm(username)) {
    return { ok: false, reason: 'username contains a blocked or reserved term.' };
  }

  let clanId = '';
  if (raw.clanId !== undefined && raw.clanId !== null && raw.clanId !== '') {
    if (typeof raw.clanId !== 'string') {
      return { ok: false, reason: 'clanId must be a string.' };
    }
    clanId = raw.clanId.trim().toUpperCase();
    if (!isValidClanId(clanId, 12)) {
      return { ok: false, reason: 'Invalid clanId format (2-12 chars: A-Z, 0-9, hyphen).' };
    }
    if (containsBlockedTerm(clanId)) {
      return { ok: false, reason: 'clanId contains a blocked or reserved term.' };
    }
  }

  const skinInput = typeof raw.heroSkin === 'string' ? raw.heroSkin.trim().toLowerCase() : 'soldier';
  const heroSkin = ALLOWED_HERO_SKINS.get(skinInput);
  if (!heroSkin) {
    return { ok: false, reason: 'Invalid heroSkin (allowed: Soldier, Xbot).' };
  }

  const weaponTier = raw.weaponTier;
  if (typeof weaponTier !== 'number' || !Number.isInteger(weaponTier) || weaponTier < 1 || weaponTier > MAX_WEAPON_TIER) {
    return { ok: false, reason: `weaponTier must be an integer between 1 and ${MAX_WEAPON_TIER}.` };
  }

  const scoreRaw = raw.highScore !== undefined ? raw.highScore : raw.score;
  if (typeof scoreRaw !== 'number' || !Number.isFinite(scoreRaw) || !Number.isInteger(scoreRaw)) {
    return { ok: false, reason: 'highScore must be a finite integer.' };
  }
  if (scoreRaw < 0 || scoreRaw > MAX_HIGH_SCORE) {
    return { ok: false, reason: `highScore out of allowed bounds (0..${MAX_HIGH_SCORE}).` };
  }

  let level = 1;
  if (raw.level !== undefined) {
    if (typeof raw.level !== 'number' || !Number.isInteger(raw.level) || raw.level < 1 || raw.level > MAX_LEVEL) {
      return { ok: false, reason: `level must be an integer between 1 and ${MAX_LEVEL}.` };
    }
    level = raw.level;
  }

  const isPublic = raw.isPublic !== false;

  // Optional friendAction allowlist
  let friendAction = null;
  if (raw.friendAction && typeof raw.friendAction === 'object' && !Array.isArray(raw.friendAction)) {
    const type = String(raw.friendAction.type || '').trim();
    const targetUserId = String(raw.friendAction.targetUserId || '').trim().toUpperCase();
    if (!ALLOWED_FRIEND_ACTIONS.has(type)) {
      return { ok: false, reason: 'Invalid friendAction type.' };
    }
    if (!isValidUserId(targetUserId)) {
      return { ok: false, reason: 'Invalid friendAction targetUserId.' };
    }
    friendAction = { type, targetUserId };
  }

  // Optional clanAction allowlist
  let clanAction = null;
  if (raw.clanAction && typeof raw.clanAction === 'object' && !Array.isArray(raw.clanAction)) {
    const type = String(raw.clanAction.type || '').trim();
    if (!ALLOWED_CLAN_ACTIONS.has(type)) {
      return { ok: false, reason: 'Invalid clanAction type.' };
    }
    const targetClanId = String(raw.clanAction.clanId || clanId || '').trim().toUpperCase();
    if (!isValidClanId(targetClanId, 8) || targetClanId === '') {
      return { ok: false, reason: 'Invalid clanAction clanId (2-8 chars: A-Z, 0-9, hyphen).' };
    }
    if (containsBlockedTerm(targetClanId)) {
      return { ok: false, reason: 'clanAction clanId contains a blocked or reserved term.' };
    }
    clanAction = {
      type,
      clanId: targetClanId,
      name: sanitizePrintableText(raw.clanAction.name, MAX_CLAN_NAME_LENGTH),
      motto: sanitizePrintableText(raw.clanAction.motto, MAX_CLAN_MOTTO_LENGTH),
      joinMode: raw.clanAction.joinMode === 'code' ? 'code' : 'open',
      inviteCode: typeof raw.clanAction.inviteCode === 'string' ? raw.clanAction.inviteCode.trim().slice(0, 32) : '',
      targetUserId: typeof raw.clanAction.targetUserId === 'string' ? raw.clanAction.targetUserId.trim().toUpperCase() : '',
      text: sanitizePrintableText(raw.clanAction.text, MAX_CLAN_MESSAGE_LENGTH),
    };
  }

  return {
    ok: true,
    record: {
      userId,
      username,
      clanId,
      heroSkin,
      weaponTier,
      highScore: scoreRaw,
      level,
      isPublic,
      updatedAt: new Date().toISOString(),
    },
    friendAction,
    clanAction,
  };
}

export function rebuildLeaderboard(usersDb, clansDb, nowIso = new Date().toISOString()) {
  const usersList = Object.values(usersDb.users || {});
  const topPlayers = usersList
    .filter((u) => u.isPublic !== false)
    .map((u) => ({
      userId: u.userId,
      username: u.username,
      clanId: u.clanId || '',
      heroSkin: u.heroSkin,
      weaponTier: u.weaponTier,
      level: u.level || 1,
      highScore: u.highScore,
      updatedAt: u.updatedAt,
    }))
    .sort((a, b) => (b.highScore - a.highScore) || a.userId.localeCompare(b.userId))
    .slice(0, MAX_TOP_PLAYERS)
    .map((entry, idx) => ({ rank: idx + 1, ...entry }));

  const topClans = Object.values(clansDb.clans || {})
    .map((c) => {
      const memberIds = getClanMemberIds(c);
      return {
        clanId: c.clanId,
        name: c.name || c.clanId,
        motto: c.motto || '',
        joinMode: c.joinMode === 'code' ? 'code' : 'open',
        leaderId: c.leaderId,
        memberCount: memberIds.length,
        totalScore: c.totalScore,
        clanTier: c.clanTier || computeClanTier(c.totalScore),
        updatedAt: c.updatedAt,
      };
    })
    .sort((a, b) => (b.totalScore - a.totalScore) || a.clanId.localeCompare(b.clanId))
    .slice(0, MAX_TOP_CLANS)
    .map((entry, idx) => ({ rank: idx + 1, ...entry }));

  return {
    schemaVersion: SCHEMA_VERSION,
    updatedAt: nowIso,
    topPlayers,
    topClans,
  };
}

function applyFriendAction(users, actorId, action) {
  const actor = users[actorId];
  const target = users[action.targetUserId];
  if (!actor || !target) return { ok: false, reason: 'Target user does not exist.' };
  if (actorId === action.targetUserId) return { ok: false, reason: 'Cannot send a friend action to yourself.' };

  if (action.type === 'request') {
    if (actor.friends.includes(target.userId)) return { ok: false, reason: 'Already friends.' };
    if (actor.friends.length >= MAX_FRIENDS || target.friends.length >= MAX_FRIENDS) {
      return { ok: false, reason: 'Friend limit reached (max 50).' };
    }
    if (!actor.outgoingRequests.includes(target.userId)) actor.outgoingRequests.push(target.userId);
    if (!target.incomingRequests.includes(actor.userId)) target.incomingRequests.push(actor.userId);
    return { ok: true };
  }

  if (action.type === 'accept') {
    if (!actor.incomingRequests.includes(target.userId)) {
      return { ok: false, reason: 'No pending incoming request from that user.' };
    }
    actor.incomingRequests = actor.incomingRequests.filter((id) => id !== target.userId);
    target.outgoingRequests = target.outgoingRequests.filter((id) => id !== actor.userId);
    if (!actor.friends.includes(target.userId) && actor.friends.length < MAX_FRIENDS) {
      actor.friends.push(target.userId);
    }
    if (!target.friends.includes(actor.userId) && target.friends.length < MAX_FRIENDS) {
      target.friends.push(actor.userId);
    }
    return { ok: true };
  }

  if (action.type === 'decline') {
    actor.incomingRequests = actor.incomingRequests.filter((id) => id !== target.userId);
    target.outgoingRequests = target.outgoingRequests.filter((id) => id !== actor.userId);
    return { ok: true };
  }

  if (action.type === 'remove') {
    actor.friends = actor.friends.filter((id) => id !== target.userId);
    target.friends = target.friends.filter((id) => id !== actor.userId);
    return { ok: true };
  }

  return { ok: false, reason: 'Unsupported friend action.' };
}

function removeMemberFromClan(clans, users, clanId, userId) {
  const clan = clans[clanId];
  if (!clan) return;
  clan.members = clan.members.filter((m) => m.userId !== userId);
  if (users[userId] && users[userId].clanId === clanId) {
    users[userId].clanId = '';
  }
  if (clan.members.length === 0) {
    delete clans[clanId];
  } else if (clan.leaderId === userId) {
    clan.leaderId = clan.members[0].userId;
    clan.members[0].role = 'leader';
  }
}

function applyClanAction(users, clans, actorId, action, nowIso) {
  const actor = users[actorId];
  const cid = action.clanId;

  if (action.type === 'create') {
    if (clans[cid]) return { ok: false, reason: `Clan ${cid} already exists.` };
    if (containsBlockedTerm(action.name) || containsBlockedTerm(action.motto)) {
      return { ok: false, reason: 'Clan name or motto contains a blocked term.' };
    }
    if (action.joinMode === 'code' && action.inviteCode.length < 4) {
      return { ok: false, reason: 'Invite code must be at least 4 characters when joinMode is code.' };
    }
    if (actor.clanId && actor.clanId !== cid) {
      removeMemberFromClan(clans, users, actor.clanId, actorId);
    }
    clans[cid] = {
      clanId: cid,
      name: action.name || cid,
      motto: action.motto || '',
      joinMode: action.joinMode,
      inviteCodeHash: action.joinMode === 'code' ? hashInviteCode(action.inviteCode) : '',
      leaderId: actorId,
      members: [{ userId: actorId, role: 'leader' }],
      totalScore: actor.highScore,
      clanTier: computeClanTier(actor.highScore),
      messages: [],
      updatedAt: nowIso,
    };
    actor.clanId = cid;
    return { ok: true };
  }

  const clan = clans[cid];
  if (!clan) return { ok: false, reason: `Clan ${cid} does not exist.` };

  if (action.type === 'join') {
    if (clan.members.some((m) => m.userId === actorId)) return { ok: true };
    if (clan.members.length >= MAX_CLAN_MEMBERS) {
      return { ok: false, reason: `Clan ${cid} is full (max ${MAX_CLAN_MEMBERS} members).` };
    }
    if (clan.joinMode === 'code' && !verifyInviteCodeHash(action.inviteCode, clan.inviteCodeHash)) {
      return { ok: false, reason: 'Invalid clan invite code.' };
    }
    if (actor.clanId && actor.clanId !== cid) {
      removeMemberFromClan(clans, users, actor.clanId, actorId);
    }
    clan.members.push({ userId: actorId, role: 'member' });
    actor.clanId = cid;
    return { ok: true };
  }

  if (action.type === 'leave') {
    removeMemberFromClan(clans, users, cid, actorId);
    return { ok: true };
  }

  if (action.type === 'update') {
    if (clan.leaderId !== actorId) return { ok: false, reason: 'Only the clan leader can update clan settings.' };
    if (containsBlockedTerm(action.name) || containsBlockedTerm(action.motto)) {
      return { ok: false, reason: 'Clan name or motto contains a blocked term.' };
    }
    if (action.name) clan.name = action.name;
    if (action.motto !== undefined) clan.motto = action.motto;
    if (action.joinMode === 'code' && action.inviteCode.length >= 4) {
      clan.joinMode = 'code';
      clan.inviteCodeHash = hashInviteCode(action.inviteCode);
    } else if (action.joinMode === 'open') {
      clan.joinMode = 'open';
      clan.inviteCodeHash = '';
    }
    return { ok: true };
  }

  if (action.type === 'kick') {
    if (clan.leaderId !== actorId) return { ok: false, reason: 'Only the clan leader can kick members.' };
    if (!isValidUserId(action.targetUserId) || action.targetUserId === actorId) {
      return { ok: false, reason: 'Invalid kick targetUserId.' };
    }
    removeMemberFromClan(clans, users, cid, action.targetUserId);
    return { ok: true };
  }

  if (action.type === 'postMessage') {
    if (!clan.members.some((m) => m.userId === actorId)) {
      return { ok: false, reason: 'Only clan members can post to the clan board.' };
    }
    if (!action.text) return { ok: false, reason: 'Clan message cannot be empty.' };
    if (containsBlockedTerm(action.text)) return { ok: false, reason: 'Clan message contains a blocked term.' };
    const msg = {
      id: `msg-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
      userId: actorId,
      username: actor.username,
      text: action.text.slice(0, MAX_CLAN_MESSAGE_LENGTH),
      createdAt: nowIso,
    };
    clan.messages = [...clan.messages, msg].slice(-MAX_CLAN_MESSAGES);
    return { ok: true };
  }

  return { ok: false, reason: 'Unsupported clan action.' };
}

export function applySubmissionToDatabase(
  usersDb,
  clansDb,
  record,
  nowIso = new Date().toISOString(),
  { friendAction = null, clanAction = null } = {}
) {
  const users = {};
  for (const [uid, u] of Object.entries(usersDb.users || {})) {
    users[uid] = normalizeUserSocialFields(u);
  }
  const clans = {};
  for (const [cid, c] of Object.entries(clansDb.clans || {})) {
    clans[cid] = normalizeClanObject(c);
  }

  const existing = users[record.userId] || null;
  if (existing && record.highScore - existing.highScore > MAX_SINGLE_SCORE_JUMP) {
    return {
      ok: false,
      reason: `Rejected implausible single-sync score jump (+${record.highScore - existing.highScore} exceeds ${MAX_SINGLE_SCORE_JUMP}).`,
    };
  }

  const previousClan = existing ? (existing.clanId || '') : '';
  const mergedRecord = normalizeUserSocialFields({
    ...(existing || {}),
    userId: record.userId,
    username: record.username,
    clanId: clanAction ? (existing ? existing.clanId : '') : record.clanId,
    heroSkin: record.heroSkin,
    weaponTier: Math.max(existing ? existing.weaponTier : 1, record.weaponTier),
    level: Math.max(existing ? (existing.level || 1) : 1, record.level || 1),
    highScore: Math.max(existing ? existing.highScore : 0, record.highScore),
    isPublic: record.isPublic !== false,
    updatedAt: nowIso,
  });
  users[record.userId] = mergedRecord;

  if (clanAction) {
    const clanRes = applyClanAction(users, clans, record.userId, clanAction, nowIso);
    if (!clanRes.ok) return clanRes;
  } else {
    // Legacy direct clan assignment (open clans only; code-protected clans require clanAction.join)
    if (previousClan && previousClan !== record.clanId && clans[previousClan]) {
      removeMemberFromClan(clans, users, previousClan, record.userId);
    }
    if (record.clanId) {
      if (!clans[record.clanId]) {
        clans[record.clanId] = normalizeClanObject({
          clanId: record.clanId,
          name: record.clanId,
          joinMode: 'open',
          leaderId: record.userId,
          members: [{ userId: record.userId, role: 'leader' }],
          totalScore: mergedRecord.highScore,
          messages: [],
          updatedAt: nowIso,
        });
      } else if (clans[record.clanId].joinMode === 'code' && !clans[record.clanId].members.some((m) => m.userId === record.userId)) {
        return { ok: false, reason: `Clan ${record.clanId} requires an invite code via clanAction.` };
      } else if (!clans[record.clanId].members.some((m) => m.userId === record.userId)) {
        if (clans[record.clanId].members.length >= MAX_CLAN_MEMBERS) {
          return { ok: false, reason: `Clan ${record.clanId} is full.` };
        }
        clans[record.clanId].members.push({ userId: record.userId, role: 'member' });
      }
      users[record.userId].clanId = record.clanId;
    }
  }

  if (friendAction) {
    const friendRes = applyFriendAction(users, record.userId, friendAction);
    if (!friendRes.ok) return friendRes;
  }

  // Recompute totalScore & clanTier for every active clan
  for (const cid of Object.keys(clans)) {
    const clan = clans[cid];
    clan.members = clan.members.filter((m) => Boolean(users[m.userId]));
    if (clan.members.length === 0) {
      delete clans[cid];
      continue;
    }
    if (!clan.members.some((m) => m.userId === clan.leaderId)) {
      clan.leaderId = clan.members[0].userId;
      clan.members[0].role = 'leader';
    }
    clan.totalScore = clan.members.reduce((sum, m) => sum + (users[m.userId]?.highScore || 0), 0);
    clan.clanTier = computeClanTier(clan.totalScore);
    clan.updatedAt = nowIso;
  }

  const nextUsersDb = { schemaVersion: SCHEMA_VERSION, updatedAt: nowIso, users };
  const nextClansDb = { schemaVersion: SCHEMA_VERSION, updatedAt: nowIso, clans };
  const nextLeaderboard = rebuildLeaderboard(nextUsersDb, nextClansDb, nowIso);

  return {
    ok: true,
    isUpdate: Boolean(existing),
    record: users[record.userId],
    usersDb: nextUsersDb,
    clansDb: nextClansDb,
    leaderboard: nextLeaderboard,
  };
}

function readJsonOrDefault(filePath, fallback) {
  if (!fs.existsSync(filePath)) return fallback;
  return JSON.parse(fs.readFileSync(filePath, 'utf8'));
}

export function processSubmissionFiles(dataDir, issueBody) {
  const extracted = extractJsonPayload(issueBody);
  if (!extracted.ok) return extracted;

  const validated = validateSyncSubmission(extracted.payload);
  if (!validated.ok) return validated;

  const usersPath = path.join(dataDir, 'users.json');
  const clansPath = path.join(dataDir, 'clans.json');
  const leaderboardPath = path.join(dataDir, 'leaderboard.json');

  const usersDb = readJsonOrDefault(usersPath, { schemaVersion: SCHEMA_VERSION, updatedAt: '', users: {} });
  const clansDb = readJsonOrDefault(clansPath, { schemaVersion: SCHEMA_VERSION, updatedAt: '', clans: {} });

  const applied = applySubmissionToDatabase(usersDb, clansDb, validated.record, new Date().toISOString(), {
    friendAction: validated.friendAction,
    clanAction: validated.clanAction,
  });
  if (!applied.ok) return applied;

  fs.mkdirSync(dataDir, { recursive: true });
  fs.writeFileSync(usersPath, JSON.stringify(applied.usersDb, null, 2) + '\n', 'utf8');
  fs.writeFileSync(clansPath, JSON.stringify(applied.clansDb, null, 2) + '\n', 'utf8');
  fs.writeFileSync(leaderboardPath, JSON.stringify(applied.leaderboard, null, 2) + '\n', 'utf8');

  return applied;
}

async function githubRequest(endpoint, method, body, token) {
  const res = await fetch(`https://api.github.com${endpoint}`, {
    method,
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
      'Content-Type': 'application/json',
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`GitHub API ${method} ${endpoint} failed (${res.status}): ${text.slice(0, 300)}`);
  }
  return res.json();
}

export function classifyIssue({ title = '', labels = [] } = {}) {
  const safeTitle = String(title || '').trim();
  const labelSet = new Set((Array.isArray(labels) ? labels : []).map((l) => String(l || '').toLowerCase()));
  if (safeTitle.startsWith('[SA3D-SYNC]') || labelSet.has('data-sync')) return 'sync';
  if (safeTitle.startsWith('[BUG]') || labelSet.has('bug')) return 'bug';
  if (safeTitle.startsWith('[FEATURE]') || labelSet.has('enhancement')) return 'feature';
  return 'needs_onboarding';
}

export function buildOnboardingComment() {
  return [
    '**Solaris Arena 3D — Issue Tracker Onboarding**',
    '',
    'This repository uses GitHub Issues for **three structured purposes only**:',
    '- **Bug Report** (`[BUG]`, label: `bug`) — crashes, glitches, or console errors.',
    '- **Feature Request** (`[FEATURE]`, label: `enhancement`) — new ideas or improvements.',
    '- **Automated Data Storage** (`[SA3D-SYNC]`, label: `data-sync`) — generated automatically by the in-game **Sync Score / Profile** button.',
    '',
    'Because this issue does not have a valid issue type selected, it has been automatically labeled **`needs-type`**, **closed**, and **locked**. Please open a new issue using one of the structured forms.',
    '',
    '- **Private Security Report (Maintainers Only):** https://github.com/JONIMONI09/solaris-arena-3d/security/advisories/new',
    '',
    '_Note: Public GitHub Issues are visible to everyone. Never post personal data or secrets here._',
  ].join('\n');
}

async function runCli() {
  const eventName = process.env.EVENT_NAME || '';
  const dispatchPayloadRaw = process.env.DISPATCH_PAYLOAD || '';
  const dataDir = path.resolve(process.cwd(), 'data');

  if (eventName === 'repository_dispatch' && dispatchPayloadRaw && dispatchPayloadRaw !== 'null') {
    const dispatchBody = '```json\n' + dispatchPayloadRaw + '\n```';
    const result = processSubmissionFiles(dataDir, dispatchBody);
    console.log(`[ManagerBot] ${new Date().toISOString()} event=repository_dispatch accepted=${result.ok}`);
    if (!result.ok) console.warn('[ManagerBot] Rejected dispatch:', result.reason);
    if (process.env.GITHUB_OUTPUT) {
      fs.appendFileSync(process.env.GITHUB_OUTPUT, `accepted=${result.ok ? 'true' : 'false'}\n`, 'utf8');
    }
    return;
  }

  const issueTitle = process.env.ISSUE_TITLE || '';
  const issueLabelsRaw = process.env.ISSUE_LABELS || '[]';
  let issueLabels = [];
  try {
    const parsedLabels = JSON.parse(issueLabelsRaw);
    if (Array.isArray(parsedLabels)) issueLabels = parsedLabels;
  } catch {
    issueLabels = [];
  }
  const issueBody = process.env.ISSUE_BODY || '';
  const issueNumber = Number(process.env.ISSUE_NUMBER || '0');
  const repo = process.env.GITHUB_REPOSITORY || '';
  const token = process.env.GITHUB_TOKEN || '';
  const issueType = classifyIssue({ title: issueTitle, labels: issueLabels });

  console.log(`[ManagerBot] ${new Date().toISOString()} issue=#${issueNumber} type=${issueType}`);

  if (issueType === 'bug' || issueType === 'feature') {
    console.log(`[ManagerBot] Valid ${issueType} issue — no database action needed.`);
    if (process.env.GITHUB_OUTPUT) {
      fs.appendFileSync(process.env.GITHUB_OUTPUT, 'accepted=false\n', 'utf8');
    }
    return;
  }

  if (issueType === 'needs_onboarding' && issueNumber > 0) {
    const onboardMsg = buildOnboardingComment();
    if (process.env.GITHUB_OUTPUT) {
      fs.appendFileSync(process.env.GITHUB_OUTPUT, 'accepted=false\n', 'utf8');
    }
    if (repo && token) {
      await githubRequest(`/repos/${repo}/issues/${issueNumber}/comments`, 'POST', { body: onboardMsg }, token);
      await githubRequest(`/repos/${repo}/issues/${issueNumber}/labels`, 'POST', { labels: ['needs-type'] }, token);
      await githubRequest(`/repos/${repo}/issues/${issueNumber}`, 'PATCH', { state: 'closed' }, token);
      try {
        await githubRequest(`/repos/${repo}/issues/${issueNumber}/lock`, 'PUT', { lock_reason: 'off-topic' }, token);
      } catch (err) {
        console.warn('[ManagerBot] Lock skipped:', err.message);
      }
    }
    return;
  }

  const result = processSubmissionFiles(dataDir, issueBody);
  const label = result.ok ? 'data-accepted' : 'data-rejected';
  const comment = result.ok
    ? `**Solaris Arena Manager Bot — Sync Accepted**\n\n- User ID: \`${result.record.userId}\`\n- Username: \`${result.record.username}\`\n- Visibility: \`${result.record.isPublic ? 'Public' : 'Private'}\`\n- Clan: \`${result.record.clanId || 'None'}\`\n- High Score: **${result.record.highScore}**\n- Action: ${result.isUpdate ? 'Updated existing profile' : 'Registered new profile'}\n\nData files and leaderboard have been updated automatically.`
    : `**Solaris Arena Manager Bot — Sync Rejected**\n\nReason: ${result.reason}\n\nNo database changes were made.`;

  console.log(result.ok ? 'BOT_ACCEPTED=true' : 'BOT_ACCEPTED=false');
  console.log(comment);

  if (process.env.GITHUB_OUTPUT) {
    fs.appendFileSync(process.env.GITHUB_OUTPUT, `accepted=${result.ok ? 'true' : 'false'}\n`, 'utf8');
  }

  if (issueNumber > 0 && repo && token) {
    await githubRequest(`/repos/${repo}/issues/${issueNumber}/comments`, 'POST', { body: comment }, token);
    await githubRequest(`/repos/${repo}/issues/${issueNumber}/labels`, 'POST', { labels: [label] }, token);
    await githubRequest(`/repos/${repo}/issues/${issueNumber}`, 'PATCH', { state: 'closed' }, token);
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  runCli().catch((err) => {
    console.error('[ManagerBot Error]', err.message);
    process.exit(1);
  });
}
