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
