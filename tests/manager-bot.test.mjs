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

import { hashInviteCode, verifyInviteCodeHash, computeClanTier } from '../scripts/manager-bot.mjs';
import { getFriendSummaries, getClanMessages } from '../js/onlineData.js';

test('v7.8.0: isPublic privacy hides private players from leaderboard.json', () => {
  const usersDb = { schemaVersion: 1, updatedAt: '', users: {} };
  const clansDb = { schemaVersion: 1, updatedAt: '', clans: {} };

  const pub = validateSyncSubmission({
    userId: 'SA3D-AAAA1111', username: 'PublicHero', heroSkin: 'Soldier', weaponTier: 3, highScore: 5000, isPublic: true,
  });
  const priv = validateSyncSubmission({
    userId: 'SA3D-BBBB2222', username: 'StealthHero', heroSkin: 'Xbot', weaponTier: 5, highScore: 99999, isPublic: false,
  });

  const r1 = applySubmissionToDatabase(usersDb, clansDb, pub.record);
  const r2 = applySubmissionToDatabase(r1.usersDb, r1.clansDb, priv.record);
  assert.equal(r2.usersDb.users['SA3D-BBBB2222'].isPublic, false);
  assert.equal(r2.leaderboard.topPlayers.length, 1);
  assert.equal(r2.leaderboard.topPlayers[0].userId, 'SA3D-AAAA1111');
});

test('v7.8.0: friendAction request, accept, decline & remove work symmetrically', () => {
  let usersDb = { schemaVersion: 1, updatedAt: '', users: {} };
  let clansDb = { schemaVersion: 1, updatedAt: '', clans: {} };

  const a = validateSyncSubmission({ userId: 'SA3D-10101010', username: 'Alice', heroSkin: 'Soldier', weaponTier: 2, highScore: 2000 }).record;
  const b = validateSyncSubmission({ userId: 'SA3D-20202020', username: 'Bob', heroSkin: 'Xbot', weaponTier: 4, highScore: 8000 }).record;
  let res = applySubmissionToDatabase(usersDb, clansDb, a);
  res = applySubmissionToDatabase(res.usersDb, res.clansDb, b);

  // Request A -> B
  const reqV = validateSyncSubmission({ userId: 'SA3D-10101010', username: 'Alice', heroSkin: 'Soldier', weaponTier: 2, highScore: 2000, friendAction: { type: 'request', targetUserId: 'SA3D-20202020' } });
  res = applySubmissionToDatabase(res.usersDb, res.clansDb, reqV.record, undefined, { friendAction: reqV.friendAction });
  assert.equal(res.ok, true);
  assert.deepEqual(res.usersDb.users['SA3D-20202020'].incomingRequests, ['SA3D-10101010']);

  // Accept B accepts A
  const accV = validateSyncSubmission({ userId: 'SA3D-20202020', username: 'Bob', heroSkin: 'Xbot', weaponTier: 4, highScore: 8000, friendAction: { type: 'accept', targetUserId: 'SA3D-10101010' } });
  res = applySubmissionToDatabase(res.usersDb, res.clansDb, accV.record, undefined, { friendAction: accV.friendAction });
  assert.equal(res.ok, true);
  assert.deepEqual(res.usersDb.users['SA3D-10101010'].friends, ['SA3D-20202020']);
  assert.deepEqual(res.usersDb.users['SA3D-20202020'].friends, ['SA3D-10101010']);

  const summary = getFriendSummaries(res.usersDb, 'SA3D-10101010');
  assert.equal(summary.friends[0].highScore, 8000);

  // Remove A removes B
  const remV = validateSyncSubmission({ userId: 'SA3D-10101010', username: 'Alice', heroSkin: 'Soldier', weaponTier: 2, highScore: 2000, friendAction: { type: 'remove', targetUserId: 'SA3D-20202020' } });
  res = applySubmissionToDatabase(res.usersDb, res.clansDb, remV.record, undefined, { friendAction: remV.friendAction });
  assert.deepEqual(res.usersDb.users['SA3D-10101010'].friends, []);
  assert.deepEqual(res.usersDb.users['SA3D-20202020'].friends, []);
});

test('v7.8.0: clanAction create (code hash), wrong-code rejection, postMessage 20-cap, kick & leave handoff', () => {
  assert.equal(verifyInviteCodeHash('SECRET9', hashInviteCode('SECRET9')), true);
  assert.equal(verifyInviteCodeHash('WRONG', hashInviteCode('SECRET9')), false);
  assert.equal(computeClanTier(300_000), 'Mythic');

  let res = applySubmissionToDatabase(
    { schemaVersion: 1, updatedAt: '', users: {} },
    { schemaVersion: 1, updatedAt: '', clans: {} },
    validateSyncSubmission({ userId: 'SA3D-30303030', username: 'Leader', heroSkin: 'Soldier', weaponTier: 4, highScore: 50000 }).record,
    '2026-12-19T18:00:00.000Z',
    { clanAction: { type: 'create', clanId: 'TITANS', name: 'Solar Titans', motto: 'Hold the plaza', joinMode: 'code', inviteCode: 'PASS1234', targetUserId: '', text: '' } }
  );
  assert.equal(res.ok, true);
  assert.equal(res.clansDb.clans.TITANS.joinMode, 'code');
  assert.equal(res.clansDb.clans.TITANS.inviteCodeHash.length, 64);
  assert.equal(JSON.stringify(res.clansDb.clans.TITANS).includes('PASS1234'), false);
  assert.equal(res.clansDb.clans.TITANS.clanTier, 'Gold');

  // Wrong code rejected
  const badJoin = applySubmissionToDatabase(
    res.usersDb, res.clansDb,
    validateSyncSubmission({ userId: 'SA3D-40404040', username: 'Joiner', heroSkin: 'Xbot', weaponTier: 2, highScore: 5000 }).record,
    '2026-12-19T18:01:00.000Z',
    { clanAction: { type: 'join', clanId: 'TITANS', name: '', motto: '', joinMode: 'open', inviteCode: 'WRONG!', targetUserId: '', text: '' } }
  );
  assert.equal(badJoin.ok, false);

  // Correct code accepted
  res = applySubmissionToDatabase(
    res.usersDb, res.clansDb,
    validateSyncSubmission({ userId: 'SA3D-40404040', username: 'Joiner', heroSkin: 'Xbot', weaponTier: 2, highScore: 5000 }).record,
    '2026-12-19T18:02:00.000Z',
    { clanAction: { type: 'join', clanId: 'TITANS', name: '', motto: '', joinMode: 'open', inviteCode: 'PASS1234', targetUserId: '', text: '' } }
  );
  assert.equal(res.ok, true);
  assert.equal(res.clansDb.clans.TITANS.members.length, 2);

  // Post 22 messages -> capped at last 20
  for (let i = 1; i <= 22; i++) {
    res = applySubmissionToDatabase(
      res.usersDb, res.clansDb,
      validateSyncSubmission({ userId: 'SA3D-30303030', username: 'Leader', heroSkin: 'Soldier', weaponTier: 4, highScore: 50000 }).record,
      '2026-12-19T18:03:00.000Z',
      { clanAction: { type: 'postMessage', clanId: 'TITANS', name: '', motto: '', joinMode: 'open', inviteCode: '', targetUserId: '', text: `Clan msg ${i}` } }
    );
  }
  const board = getClanMessages(res.clansDb, 'TITANS');
  assert.equal(board.length, 20);
  assert.equal(board[0].text, 'Clan msg 3');
  assert.equal(board[19].text, 'Clan msg 22');

  // Leader leaves -> hands off leadership to Joiner
  res = applySubmissionToDatabase(
    res.usersDb, res.clansDb,
    validateSyncSubmission({ userId: 'SA3D-30303030', username: 'Leader', heroSkin: 'Soldier', weaponTier: 4, highScore: 50000 }).record,
    '2026-12-19T18:04:00.000Z',
    { clanAction: { type: 'leave', clanId: 'TITANS', name: '', motto: '', joinMode: 'open', inviteCode: '', targetUserId: '', text: '' } }
  );
  assert.equal(res.clansDb.clans.TITANS.leaderId, 'SA3D-40404040');
});

test('v7.8.0: P2P live chat validates, sanitizes & routes through multiplayer session', () => {
  const received = [];
  const session = createMultiplayerSession({
    localProfile: { userId: 'SA3D-AAAA9999', username: 'Chatter', heroSkin: 'Soldier', level: 3 },
    onChatMessage: (m) => received.push(m),
  });
  session.joinRoom('CLAN-TITANS');
  assert.equal(session.sendChatMessage('  Hello squad!  '), true);
  session._injectMessageForTest('SA3D-BBBB8888', {
    v: 1, t: 'chat', userId: 'SA3D-BBBB8888', username: '<script>Mate</script>', text: 'Ready for boss!\u0000',
  });
  assert.equal(received.length, 2);
  assert.equal(received[0].text, 'Hello squad!');
  assert.equal(received[1].username, 'scriptMatescript');
  assert.equal(received[1].text, 'Ready for boss!');
  session.leaveRoom();
});

import {
  TRYSTERO_APP_ID,
  TRYSTERO_RELAYS,
  createTrysteroTransport,
  formatP2pStatus,
} from '../js/multiplayer.js';

test('v7.9.0: createTrysteroTransport uses exact appId, 3 explicit wss relays, join/leave & send', async () => {
  let capturedConfig = null;
  let capturedRoom = null;
  let joinCb = null;
  let leaveCb = null;
  let receiveCb = null;
  const sent = [];
  let left = false;

  const mockJoinRoom = (config, roomId) => {
    capturedConfig = config;
    capturedRoom = roomId;
    return {
      onPeerJoin: (cb) => { joinCb = cb; },
      onPeerLeave: (cb) => { leaveCb = cb; },
      makeAction: (name) => {
        assert.equal(name, 'sa3d');
        return {
          send: (data) => sent.push(data),
          onReceive: (cb) => { receiveCb = cb; },
        };
      },
      leave: () => { left = true; },
    };
  };

  const events = [];
  const transport = await createTrysteroTransport('CLAN-NOVA', {
    selfId: 'SA3D-HOST0001',
    joinRoomFn: mockJoinRoom,
    onPeerJoin: (id, count) => events.push(['join', id, count]),
    onPeerLeave: (id, count) => events.push(['leave', id, count]),
    onMessage: (sender, pkt) => events.push(['msg', sender, pkt.t]),
  });

  assert.equal(transport.mode, 'trystero-nostr');
  assert.equal(capturedConfig.appId, TRYSTERO_APP_ID);
  assert.equal(capturedRoom, 'CLAN-NOVA');
  assert.deepEqual(capturedConfig.relayConfig.urls, [
    'wss://relay.damus.io',
    'wss://nos.lol',
    'wss://relay.snort.social',
  ]);

  joinCb('peer-xyz');
  receiveCb({ senderId: 'SA3D-PEER0002', packet: { v: 1, t: 'ping', ts: 123 } }, 'peer-xyz');
  assert.equal(transport.send({ senderId: 'SA3D-HOST0001', packet: { v: 1, t: 'ping' } }), true);
  assert.equal(sent.length, 1);
  leaveCb('peer-xyz');
  transport.close();
  assert.equal(left, true);
  assert.deepEqual(events, [
    ['join', 'peer-xyz', 1],
    ['msg', 'SA3D-PEER0002', 'ping'],
    ['leave', 'peer-xyz', 0],
  ]);
});

test('v7.9.0: multiplayer falls back cleanly when async transport fails & formats HUD status', async () => {
  const statuses = [];
  const session = createMultiplayerSession({
    localProfile: { userId: 'SA3D-FALLBACK', username: 'Solo', heroSkin: 'Soldier', clanId: 'NOVA' },
    onStatusChange: (s) => statuses.push(s),
    transportFactory: async () => {
      throw new Error('simulated relay outage');
    },
  });
  session.joinRoom('LOBBY');
  await new Promise((r) => setTimeout(r, 15));
  assert.equal(session.getActiveRoom(), 'LOBBY');
  assert.ok(['broadcast-local', 'offline'].includes(session.getTransportMode()));
  assert.equal(formatP2pStatus({ mode: 'trystero-nostr', roomId: 'NOVA', peerCount: 1 }).hud, 'P2P: Connected (2 Players)');
  assert.equal(formatP2pStatus({ mode: 'broadcast-local', roomId: 'NOVA', peerCount: 0 }).hud, 'P2P: Local Fallback (1)');
  session.leaveRoom();
  assert.equal(session.getTransportMode(), 'offline');
});

test('v7.9.0: index.html CSP allows exact 3 Trystero wss relays without wildcards & vendor has zero CDN refs', () => {
  const html = fs.readFileSync('index.html', 'utf8');
  const cspMatch = html.match(/content="([^"]*connect-src[^"]*)"/);
  assert.ok(cspMatch, 'CSP meta tag must exist');
  const csp = cspMatch[1];
  for (const relay of TRYSTERO_RELAYS) {
    assert.ok(csp.includes(relay), `CSP must allowlist ${relay}`);
  }
  assert.equal(csp.includes('wss://*'), false, 'CSP must never allow wss://* wildcards');

  const vendorRoot = path.join('vendor', 'trystero');
  assert.ok(fs.existsSync(path.join(vendorRoot, 'trystero-nostr.js')), 'Vendored Trystero entry must exist');
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.name.endsWith('.js')) {
        const src = fs.readFileSync(full, 'utf8');
        for (const cdn of ['esm.sh', 'unpkg.com', 'jsdelivr.net', 'skypack.dev']) {
          assert.equal(src.includes(cdn), false, `${full} must not reference CDN ${cdn}`);
        }
      }
    }
  };
  walk(vendorRoot);
});

test('v7.9.1: SECURITY.md, private VULNERABILITY_REPORT.yml, templates & sync-proxy worker pass security checks', () => {
  const secMd = fs.readFileSync('SECURITY.md', 'utf8');
  assert.match(secMd, /security\/advisories\/new/);
  assert.match(secMd, /Private Vulnerability Reporting/);

  const vulnForm = fs.readFileSync('.github/VULNERABILITY_REPORT.yml', 'utf8');
  assert.match(vulnForm, /strictly private/);

  const cfg = fs.readFileSync('.github/ISSUE_TEMPLATE/config.yml', 'utf8');
  assert.match(cfg, /blank_issues_enabled:\s*false/);
  assert.match(cfg, /security\/advisories\/new/);

  const wf = fs.readFileSync('.github/workflows/game-manager-bot.yml', 'utf8');
  assert.match(wf, /repository_dispatch:/);
  assert.match(wf, /sa3d_sync/);

  const worker = fs.readFileSync('workers/sync-proxy/worker.js', 'utf8');
  assert.match(worker, /https:\/\/jonimoni09\.github\.io/);
  assert.match(worker, /\/dispatches/);
  assert.equal(worker.includes('innerHTML'), false);
  assert.equal(/ghp_[A-Za-z0-9]+/.test(worker), false);
});

test('v7.9.2: setup-bot.html provides valid zero-JS GitHub App Manifest with strict form-action CSP', () => {
  const html = fs.readFileSync('setup-bot.html', 'utf8');
  assert.match(html, /form-action https:\/\/github\.com/);
  assert.match(html, /action="https:\/\/github\.com\/settings\/apps\/new"/);
  assert.equal(/<script(?![^>]*\bsrc=)/i.test(html), false, 'setup-bot.html must not contain inline scripts');
  assert.match(html, /script-src 'self'/);
  assert.match(html, /app-manifests|setup-bot\.js/);
  const m = html.match(/value='([^']+)'/);
  assert.ok(m, 'hidden manifest JSON input must exist');
  const manifest = JSON.parse(m[1]);
  assert.equal(manifest.public, false);
  assert.match(manifest.redirect_url || '', /^https:\/\//);
  assert.equal(manifest.default_permissions.contents, 'write');
  assert.equal(manifest.default_permissions.issues, undefined);
});

import { validateSyncRelayUrl, sendBackgroundSync } from '../js/profile.js';

test('v7.9.3: sendBackgroundSync enforces HTTPS-only relay URL & posts cleanly without opening GitHub', async () => {
  assert.equal(validateSyncRelayUrl('http://insecure.example.com'), null);
  assert.equal(validateSyncRelayUrl('javascript:alert(1)'), null);
  assert.equal(validateSyncRelayUrl('https://sa3d-sync.example.workers.dev'), 'https://sa3d-sync.example.workers.dev/');

  const origFetch = globalThis.fetch;
  let captured = null;
  globalThis.fetch = async (url, opts) => {
    captured = { url: String(url), method: opts?.method, body: JSON.parse(opts?.body || '{}') };
    return {
      ok: true,
      status: 202,
      json: async () => ({ ok: true, status: 'queued', message: 'Queued via background relay.' }),
    };
  };
  try {
    const res = await sendBackgroundSync(
      'https://sa3d-sync.example.workers.dev',
      { userId: 'SA3D-C048C49A', username: 'JoniMoni', heroSkin: 'Soldier', weaponTier: 2, highScore: 1200, level: 5 }
    );
    assert.equal(res.ok, true);
    assert.equal(res.status, 202);
    assert.equal(captured.method, 'POST');
    assert.equal(captured.body.userId, 'SA3D-C048C49A');
    assert.equal(captured.body.highScore, 1200);
  } finally {
    globalThis.fetch = origFetch;
  }
});
