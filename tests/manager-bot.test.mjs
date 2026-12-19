import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import {
  generateUserId,
  validateUserId,
  validateClanId,
  createUserRecord,
  buildGitHubSyncUrl,
} from '../js/profile.js';

import {
  extractJsonPayload,
  validateSyncSubmission,
  applySubmissionToDatabase,
  processSubmissionFiles,
  MAX_SINGLE_SCORE_JUMP,
} from '../scripts/manager-bot.mjs';

test('Phase 1: userId generator, validator, clanId validator, record & GitHub sync URL', () => {
  const uid = generateUserId();
  assert.match(uid, /^SA3D-[0-9A-F]{8}$/);
  assert.equal(validateUserId(uid), uid);
  assert.equal(validateUserId(uid.toLowerCase()), uid);
  assert.equal(validateUserId('SA3D-ZZZZ1234'), null);
  assert.equal(validateUserId('USER-12345678'), null);

  assert.equal(validateClanId('nova'), 'NOVA');
  assert.equal(validateClanId('SOLAR-99'), 'SOLAR-99');
  assert.equal(validateClanId('A'), null);
  assert.equal(validateClanId('BAD CLAN!'), null);
  assert.equal(validateClanId(''), '');

  const rec = createUserRecord({
    userId: uid,
    username: '<b>Vanguard</b>',
    clanId: 'nova',
    heroSkin: 'Xbot',
    weaponTier: 4,
    highScore: 4500,
    level: 12,
  });
  assert.equal(rec.userId, uid);
  assert.equal(rec.username, 'bVanguardb');
  assert.equal(rec.clanId, 'NOVA');
  assert.equal(rec.heroSkin, 'Xbot');
  assert.equal(rec.weaponTier, 4);
  assert.equal(rec.highScore, 4500);

  const url = buildGitHubSyncUrl('JONIMONI09/solaris-arena-3d', rec);
  assert.ok(url && url.startsWith('https://github.com/JONIMONI09/solaris-arena-3d/issues/new?'));
  assert.ok(url.includes('labels=data-sync'));
  assert.ok(decodeURIComponent(url).includes(rec.userId));
});

test('Phase 2: manager-bot validates JSON schema, rejects malicious & impossible payloads', () => {
  const fenced = '```json\n{"userId":"SA3D-8F3A9C12","username":"VanguardPlayer","clanId":"NOVA","heroSkin":"Soldier","weaponTier":3,"highScore":4500}\n```';
  const extracted = extractJsonPayload(fenced);
  assert.equal(extracted.ok, true);

  const ok = validateSyncSubmission(extracted.payload);
  assert.equal(ok.ok, true);
  assert.equal(ok.record.userId, 'SA3D-8F3A9C12');
  assert.equal(ok.record.clanId, 'NOVA');

  // Rejection cases
  assert.equal(extractJsonPayload('not json at all').ok, false);
  assert.equal(extractJsonPayload('```json\n{"broken":true').ok, false);
  assert.equal(validateSyncSubmission({ userId: 'BAD', username: 'Ok', weaponTier: 1, highScore: 100 }).ok, false);
  assert.equal(validateSyncSubmission({ userId: 'SA3D-8F3A9C12', username: '<script>', weaponTier: 1, highScore: 100 }).ok, false);
  assert.equal(validateSyncSubmission({ userId: 'SA3D-8F3A9C12', username: 'Admin', weaponTier: 1, highScore: 100 }).ok, false);
  assert.equal(validateSyncSubmission({ userId: 'SA3D-8F3A9C12', username: 'Hero', weaponTier: 99, highScore: 100 }).ok, false);
  assert.equal(validateSyncSubmission({ userId: 'SA3D-8F3A9C12', username: 'Hero', weaponTier: 2, highScore: -5 }).ok, false);
  assert.equal(validateSyncSubmission({ userId: 'SA3D-8F3A9C12', username: 'Hero', weaponTier: 2, highScore: 999999999 }).ok, false);
  assert.equal(validateSyncSubmission({ userId: 'SA3D-8F3A9C12', username: 'Hero', weaponTier: 2, highScore: 100, heroSkin: 'EvilBot' }).ok, false);
});

test('Phase 2: manager-bot deduplicates by userId, updates clans, guards score jumps & sorts leaderboard', () => {
  let usersDb = { schemaVersion: 1, updatedAt: '', users: {} };
  let clansDb = { schemaVersion: 1, updatedAt: '', clans: {} };

  const p1 = validateSyncSubmission({
    userId: 'SA3D-11111111', username: 'Alpha', clanId: 'NOVA', heroSkin: 'Soldier', weaponTier: 2, highScore: 3000, level: 5,
  }).record;
  const r1 = applySubmissionToDatabase(usersDb, clansDb, p1, '2026-12-19T18:00:00.000Z');
  assert.equal(r1.ok, true);
  assert.equal(r1.isUpdate, false);
  usersDb = r1.usersDb;
  clansDb = r1.clansDb;

  const p2 = validateSyncSubmission({
    userId: 'SA3D-22222222', username: 'Bravo', clanId: 'NOVA', heroSkin: 'Xbot', weaponTier: 5, highScore: 9000, level: 10,
  }).record;
  const r2 = applySubmissionToDatabase(usersDb, clansDb, p2, '2026-12-19T18:01:00.000Z');
  assert.equal(r2.ok, true);
  assert.equal(r2.clansDb.clans.NOVA.members.length, 2);
  assert.equal(r2.clansDb.clans.NOVA.totalScore, 12000);
  assert.equal(r2.leaderboard.topPlayers[0].userId, 'SA3D-22222222');
  usersDb = r2.usersDb;
  clansDb = r2.clansDb;

  // Duplicate userId updates existing record without creating a 3rd player
  const p1Update = validateSyncSubmission({
    userId: 'SA3D-11111111', username: 'AlphaPrime', clanId: 'SOLAR', heroSkin: 'Soldier', weaponTier: 3, highScore: 5000, level: 8,
  }).record;
  const r3 = applySubmissionToDatabase(usersDb, clansDb, p1Update, '2026-12-19T18:02:00.000Z');
  assert.equal(r3.ok, true);
  assert.equal(r3.isUpdate, true);
  assert.equal(Object.keys(r3.usersDb.users).length, 2);
  assert.equal(r3.clansDb.clans.NOVA.members.length, 1);
  assert.equal(r3.clansDb.clans.NOVA.leaderId, 'SA3D-22222222');
  assert.equal(r3.clansDb.clans.SOLAR.members.length, 1);
  assert.equal(r3.clansDb.clans.SOLAR.totalScore, 5000);
  assert.equal(r3.leaderboard.topClans[0].clanId, 'NOVA');

  // Implausible score jump rejected
  const cheat = validateSyncSubmission({
    userId: 'SA3D-11111111', username: 'AlphaPrime', clanId: 'SOLAR', heroSkin: 'Soldier', weaponTier: 3, highScore: 5000 + MAX_SINGLE_SCORE_JUMP + 1,
  }).record;
  assert.equal(applySubmissionToDatabase(r3.usersDb, r3.clansDb, cheat).ok, false);
});

test('Phase 2: processSubmissionFiles reads & writes data/*.json cleanly in temp dir', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sa3d-bot-test-'));
  try {
    const body = '```json\n{"userId":"SA3D-ABCDEF12","username":"TesterOne","clanId":"APEX","heroSkin":"Soldier","weaponTier":4,"highScore":7777,"level":15}\n```';
    const res = processSubmissionFiles(tmpDir, body);
    assert.equal(res.ok, true);

    const users = JSON.parse(fs.readFileSync(path.join(tmpDir, 'users.json'), 'utf8'));
    const clans = JSON.parse(fs.readFileSync(path.join(tmpDir, 'clans.json'), 'utf8'));
    const lb = JSON.parse(fs.readFileSync(path.join(tmpDir, 'leaderboard.json'), 'utf8'));

    assert.equal(users.users['SA3D-ABCDEF12'].highScore, 7777);
    assert.equal(clans.clans.APEX.totalScore, 7777);
    assert.equal(lb.topPlayers[0].username, 'TesterOne');
    assert.equal(lb.topClans[0].clanId, 'APEX');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('Phase 1: committed data/*.json schemas exist and are valid empty v1 structures', () => {
  const users = JSON.parse(fs.readFileSync(path.resolve(process.cwd(), 'data/users.json'), 'utf8'));
  const clans = JSON.parse(fs.readFileSync(path.resolve(process.cwd(), 'data/clans.json'), 'utf8'));
  const lb = JSON.parse(fs.readFileSync(path.resolve(process.cwd(), 'data/leaderboard.json'), 'utf8'));

  assert.equal(users.schemaVersion, 1);
  assert.equal(typeof users.users, 'object');
  assert.equal(clans.schemaVersion, 1);
  assert.equal(typeof clans.clans, 'object');
  assert.equal(lb.schemaVersion, 1);
  assert.ok(Array.isArray(lb.topPlayers));
  assert.ok(Array.isArray(lb.topClans));
});

import { classifyIssue, buildOnboardingComment } from '../scripts/manager-bot.mjs';
import { fetchOnlineData, getClanWarRoster } from '../js/onlineData.js';
import { createMultiplayerSession, parseRoomFromSearch } from '../js/multiplayer.js';
import { isSimulationActive } from '../js/logic.js';

test('Issue Tracker onboarding templates disable blank issues & bot classifies issue types', () => {
  const cfg = fs.readFileSync(path.resolve(process.cwd(), '.github/ISSUE_TEMPLATE/config.yml'), 'utf8');
  assert.match(cfg, /blank_issues_enabled:\s*false/);
  for (const tpl of ['bug_report.yml', 'feature_request.yml', 'data_storage_notice.yml']) {
    const content = fs.readFileSync(path.resolve(process.cwd(), '.github/ISSUE_TEMPLATE', tpl), 'utf8');
    assert.ok(content.length > 100);
  }

  assert.equal(classifyIssue({ title: '[SA3D-SYNC] SA3D-12345678 Hero', labels: [] }), 'sync');
  assert.equal(classifyIssue({ title: 'score', labels: ['data-sync'] }), 'sync');
  assert.equal(classifyIssue({ title: '[BUG] Crash on start', labels: [] }), 'bug');
  assert.equal(classifyIssue({ title: 'Idea', labels: ['enhancement'] }), 'feature');
  assert.equal(classifyIssue({ title: 'hello random text', labels: [] }), 'needs_onboarding');

  const msg = buildOnboardingComment();
  assert.match(msg, /Bug Report/);
  assert.match(msg, /Feature Request/);
  assert.match(msg, /SA3D-SYNC/);
});

test('Phase 3: onlineData.js uses cache-busting (?t= & no-store), handles failures & builds Clan War roster', async () => {
  const calls = [];
  const origFetch = globalThis.fetch;
  globalThis.fetch = async (url, opts) => {
    calls.push({ url: String(url), cache: opts?.cache });
    if (String(url).includes('users.json')) {
      return { ok: true, json: async () => ({ schemaVersion: 1, users: { 'SA3D-11111111': { userId: 'SA3D-11111111', username: 'Lead', heroSkin: 'Xbot', weaponTier: 5, highScore: 9000, level: 10 } } }) };
    }
    if (String(url).includes('clans.json')) {
      return { ok: true, json: async () => ({ schemaVersion: 1, clans: { NOVA: { clanId: 'NOVA', members: ['SA3D-11111111'] } } }) };
    }
    return { ok: false, status: 503 };
  };
  try {
    const res = await fetchOnlineData('./data');
    assert.equal(calls.length, 3);
    for (const c of calls) {
      assert.match(c.url, /\?t=\d+/);
      assert.equal(c.cache, 'no-store');
    }
    assert.equal(res.ok, false);
    assert.equal(res.errors.length, 1);
    const roster = getClanWarRoster(res.usersDb, res.clansDb, 'nova', 5);
    assert.equal(roster.length, 1);
    assert.equal(roster[0].heroSkin, 'xbot');
    assert.equal(roster[0].weaponTier, 5);
  } finally {
    globalThis.fetch = origFetch;
  }

  // Pause Gate must block simulation whenever Online drawer is open
  assert.equal(isSimulationActive({ started: true, onlineOpen: true }), false);
  assert.equal(isSimulationActive({ started: true, onlineOpen: false }), true);
});

test('Phase 4: multiplayer.js parses ?clan/?room, enforces lean sync & drops invalid packets', () => {
  assert.deepEqual(parseRoomFromSearch('?clan=nova'), { mode: 'clan', roomId: 'CLAN-NOVA', label: 'Clan NOVA' });
  assert.deepEqual(parseRoomFromSearch('?room=ab23cd'), { mode: 'room', roomId: 'AB23CD', label: 'Room AB23CD' });
  assert.equal(parseRoomFromSearch('?clan=invalid!'), null);

  let lastAction = null;
  const session = createMultiplayerSession({
    localProfile: { userId: 'SA3D-AAAAAAAA', username: 'HostHero', heroSkin: 'Soldier', level: 5 },
    onRemoteAction: (_peer, pkt) => { lastAction = pkt; },
  });
  session.joinRoom('CLAN-NOVA');
  assert.equal(session.getActiveRoom(), 'CLAN-NOVA');

  session._injectMessageForTest('SA3D-BBBBBBBB', { v: 1, t: 'state', x: 10, y: 1, z: -5, ry: 0.5, heroKey: 'xbot', alive: true });
  session._injectMessageForTest('SA3D-BBBBBBBB', { v: 1, t: 'eval' }); // dropped
  session._injectMessageForTest('SA3D-BBBBBBBB', { v: 1, t: 'action', action: 'ultra' });

  const peers = session.getInterpolatedPeers(1);
  assert.equal(peers.length, 1);
  assert.equal(peers[0].interpolated.x, 10);
  assert.equal(lastAction.action, 'ultra');
  session.leaveRoom();
  assert.equal(session.getActiveRoom(), null);
});
