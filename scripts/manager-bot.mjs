/**
 * Solaris Arena 3D — Intelligent GitHub Actions Manager Bot.
 * Strictly validates player sync payloads, enforces anti-cheat sanity bounds,
 * maintains deduplicated data/users.json, data/clans.json, and data/leaderboard.json,
 * and handles GitHub Issue labeling, commenting, and auto-closing via env-only inputs.
 *
 * Zero external dependencies; Node 18+ ESM compatible.
 */

import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

export const SCHEMA_VERSION = 1;
export const MAX_PAYLOAD_BYTES = 4096;
export const MAX_HIGH_SCORE = 50_000_000;
export const MAX_SINGLE_SCORE_JUMP = 5_000_000;
export const MAX_TOP_PLAYERS = 100;
export const MAX_TOP_CLANS = 50;
export const MAX_WEAPON_TIER = 6;
export const MAX_LEVEL = 999;

const ALLOWED_HERO_SKINS = new Map([
  ['soldier', 'Soldier'],
  ['xbot', 'Xbot'],
]);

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

export function isValidUserId(raw) {
  if (typeof raw !== 'string') return false;
  if (raw.length !== 13 || !raw.startsWith('SA3D-')) return false;
  for (let i = 5; i < 13; i++) {
    if (!HEX_CHARS.has(raw[i])) return false;
  }
  return true;
}

export function isValidClanId(raw) {
  if (raw === null || raw === undefined || raw === '') return true;
  if (typeof raw !== 'string') return false;
  if (raw.length < 2 || raw.length > 12) return false;
  for (let i = 0; i < raw.length; i++) {
    if (!CLAN_CHARS.has(raw[i])) return false;
  }
  return true;
}

function containsBlockedTerm(text) {
  const lower = text.toLowerCase();
  for (const term of BLOCKED_TERMS) {
    if (lower.includes(term)) return true;
  }
  return false;
}

/**
 * Extracts a JSON payload from a structured issue body (fenced ```json block or raw JSON).
 * Bounded in byte size to prevent memory/DoS abuse.
 * @param {string} body
 * @returns {{ ok: true, payload: object } | { ok: false, reason: string }}
 */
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

/**
 * Validates and normalizes an incoming sync submission against strict schema & anti-cheat bounds.
 * Uses only allowlisted fields (mass-assignment safe).
 * @param {unknown} raw
 * @returns {{ ok: true, record: object } | { ok: false, reason: string }}
 */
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
    if (!isValidClanId(clanId)) {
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
      updatedAt: new Date().toISOString(),
    },
  };
}

/**
 * Rebuilds the sorted top-100 solo & top-50 clan leaderboard from users + clans stores.
 */
export function rebuildLeaderboard(usersDb, clansDb, nowIso = new Date().toISOString()) {
  const usersList = Object.values(usersDb.users || {});
  const topPlayers = usersList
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
    .map((c) => ({
      clanId: c.clanId,
      leaderId: c.leaderId,
      memberCount: c.members.length,
      totalScore: c.totalScore,
      updatedAt: c.updatedAt,
    }))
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

/**
 * Applies a validated submission to in-memory database objects.
 * Prevents duplicate userId entries, enforces single-submission score-jump sanity check,
 * maintains clan membership/leadership cleanly, and rebuilds leaderboard.
 */
export function applySubmissionToDatabase(usersDb, clansDb, record, nowIso = new Date().toISOString()) {
  const users = { ...(usersDb.users || {}) };
  const clans = {};
  for (const [cid, c] of Object.entries(clansDb.clans || {})) {
    clans[cid] = { ...c, members: [...(c.members || [])] };
  }

  const existing = users[record.userId] || null;
  if (existing && record.highScore - existing.highScore > MAX_SINGLE_SCORE_JUMP) {
    return {
      ok: false,
      reason: `Rejected implausible single-sync score jump (+${record.highScore - existing.highScore} exceeds ${MAX_SINGLE_SCORE_JUMP}).`,
    };
  }

  const previousClan = existing ? (existing.clanId || '') : '';
  const mergedRecord = {
    userId: record.userId,
    username: record.username,
    clanId: record.clanId,
    heroSkin: record.heroSkin,
    weaponTier: Math.max(existing ? existing.weaponTier : 1, record.weaponTier),
    level: Math.max(existing ? (existing.level || 1) : 1, record.level || 1),
    highScore: Math.max(existing ? existing.highScore : 0, record.highScore),
    updatedAt: nowIso,
  };
  users[record.userId] = mergedRecord;

  // Remove user from previous clan if they left or switched
  if (previousClan && previousClan !== record.clanId && clans[previousClan]) {
    clans[previousClan].members = clans[previousClan].members.filter((id) => id !== record.userId);
    if (clans[previousClan].members.length === 0) {
      delete clans[previousClan];
    } else if (clans[previousClan].leaderId === record.userId) {
      clans[previousClan].leaderId = clans[previousClan].members[0];
    }
  }

  // Add user to target clan (creating clan if it does not yet exist)
  if (record.clanId) {
    if (!clans[record.clanId]) {
      clans[record.clanId] = {
        clanId: record.clanId,
        leaderId: record.userId,
        members: [],
        totalScore: 0,
        updatedAt: nowIso,
      };
    }
    if (!clans[record.clanId].members.includes(record.userId)) {
      clans[record.clanId].members.push(record.userId);
    }
  }

  // Recompute totalScore for every active clan from canonical users map
  for (const cid of Object.keys(clans)) {
    const clan = clans[cid];
    clan.members = clan.members.filter((id) => Boolean(users[id]));
    if (clan.members.length === 0) {
      delete clans[cid];
      continue;
    }
    clan.totalScore = clan.members.reduce((sum, id) => sum + (users[id]?.highScore || 0), 0);
    clan.updatedAt = nowIso;
  }

  const nextUsersDb = { schemaVersion: SCHEMA_VERSION, updatedAt: nowIso, users };
  const nextClansDb = { schemaVersion: SCHEMA_VERSION, updatedAt: nowIso, clans };
  const nextLeaderboard = rebuildLeaderboard(nextUsersDb, nextClansDb, nowIso);

  return {
    ok: true,
    isUpdate: Boolean(existing),
    record: mergedRecord,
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

  const applied = applySubmissionToDatabase(usersDb, clansDb, validated.record);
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


/**
 * Classifies an incoming GitHub issue into 'sync', 'bug', 'feature', or 'needs_onboarding'.
 * Ensures users select a valid issue type and never misuse the data storage tracker.
 */
export function classifyIssue({ title = '', labels = [] } = {}) {
  const safeTitle = String(title || '').trim();
  const labelSet = new Set((Array.isArray(labels) ? labels : []).map((l) => String(l || '').toLowerCase()));
  if (safeTitle.startsWith('[SA3D-SYNC]') || labelSet.has('data-sync')) {
    return 'sync';
  }
  if (safeTitle.startsWith('[BUG]') || labelSet.has('bug')) {
    return 'bug';
  }
  if (safeTitle.startsWith('[FEATURE]') || labelSet.has('enhancement')) {
    return 'feature';
  }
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
    '_Note: GitHub Actions tokens cannot delete issues directly; closing and locking keeps the tracker clean._',
  ].join('\n');
}

async function runCli() {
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
  const dataDir = path.resolve(process.cwd(), 'data');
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
    console.log('[ManagerBot] Untyped issue — posting onboarding guide, closing & locking.');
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
    ? `**Solaris Arena Manager Bot — Sync Accepted**\n\n- User ID: \`${result.record.userId}\`\n- Username: \`${result.record.username}\`\n- Clan: \`${result.record.clanId || 'None'}\`\n- High Score: **${result.record.highScore}**\n- Action: ${result.isUpdate ? 'Updated existing profile' : 'Registered new profile'}\n\nData files and leaderboard have been updated automatically.`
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
