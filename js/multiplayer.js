/**
 * Solaris Arena 3D — Lean P2P Multiplayer Room Manager (Phase 4).
 * Uses `js/p2p-protocol.js` for strict packet validation, rate limiting, and interpolation.
 *
 * Transport Architecture:
 * - Zero external CDN dependency: works out of the box across same-origin tabs via BroadcastChannel.
 * - Pluggable `transportFactory` hook allows attaching a vendored WebRTC library (e.g. Trystero in `vendor/`)
 *   without changing game logic.
 * - Lean real-time sync payload: userId, username, x, y, z, ry, weaponTier, and attack/ultra triggers.
 */

import { logger } from './logger.js?v=7.8.0';
import { sanitizeNickname, validateClanId, validateRoomCode, generateRoomCode } from './profile.js?v=7.8.0';
import {
  P2P_PROTOCOL_VERSION,
  validatePacket,
  encodeStateSnapshot,
  createRateLimiter,
  interpolateRemoteState,
} from './p2p-protocol.js?v=7.8.0';

/**
 * Parses URL search parameters for automatic Clan or Room joining (`?clan=NOVA` or `?room=ABCDEF`).
 */
export function parseRoomFromSearch(search = '') {
  if (typeof search !== 'string' || search.length === 0) return null;
  const params = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search);
  const clanParam = params.get('clan');
  if (clanParam) {
    const clanId = validateClanId(clanParam);
    if (clanId) return { mode: 'clan', roomId: `CLAN-${clanId}`, label: `Clan ${clanId}` };
  }
  const roomParam = params.get('room');
  if (roomParam) {
    const code = validateRoomCode(roomParam);
    if (code) return { mode: 'room', roomId: code, label: `Room ${code}` };
  }
  return null;
}

/**
 * Creates a lean, CSP-safe multiplayer session manager.
 */
export function createMultiplayerSession({
  localProfile,
  onPeerUpdate = () => {},
  onPeerLeave = () => {},
  onRemoteAction = () => {},
  onChatMessage = () => {},
  transportFactory = null,
} = {}) {
  const selfId = localProfile?.userId || `LOCAL-${generateRoomCode()}`;
  const selfName = sanitizeNickname(localProfile?.username, 'Pilot');
  const limiter = createRateLimiter({ maxEvents: 35, windowMs: 1000 });
  const peers = new Map();

  let activeRoomId = null;
  let channel = null;
  let customTransport = null;
  let lastSendAt = 0;

  function handleIncoming(senderId, rawPacket) {
    if (!senderId || senderId === selfId) return;
    if (!limiter.allow(senderId)) {
      logger.warn('Multiplayer', `Rate-limited peer packet from ${senderId}`);
      return;
    }
    const checked = validatePacket(rawPacket);
    if (!checked.ok) {
      logger.warn('Multiplayer', `Dropped invalid packet from ${senderId}: ${checked.reason}`);
      return;
    }
    const pkt = checked.packet;
    const now = Date.now();
    const existing = peers.get(senderId) || {
      peerId: senderId,
      username: 'Pilot',
      heroKey: 'soldier',
      weaponTier: 1,
      prevState: { x: 0, y: 0, z: 0, ry: 0 },
      state: { x: 0, y: 0, z: 0, ry: 0 },
      lastSeen: now,
    };
    existing.lastSeen = now;

    if (pkt.t === 'hello') {
      existing.username = pkt.nickname;
      existing.heroKey = pkt.heroKey;
      peers.set(senderId, existing);
      onPeerUpdate(existing);
      return;
    }

    if (pkt.t === 'state') {
      existing.prevState = { ...existing.state };
      existing.state = { x: pkt.x, y: pkt.y, z: pkt.z, ry: pkt.ry };
      existing.heroKey = pkt.heroKey;
      existing.alive = pkt.alive;
      peers.set(senderId, existing);
      onPeerUpdate(existing);
      return;
    }

    if (pkt.t === 'chat') {
      peers.set(senderId, existing);
      onChatMessage({
        userId: pkt.userId || senderId,
        username: pkt.username || existing.username,
        text: pkt.text,
        ts: pkt.ts,
      });
      return;
    }

    if (pkt.t === 'action' || pkt.t === 'emote') {
      peers.set(senderId, existing);
      onRemoteAction(existing, pkt);
    }
  }

  function broadcast(packet) {
    if (!activeRoomId) return false;
    const envelope = { senderId: selfId, packet };
    try {
      if (customTransport && typeof customTransport.send === 'function') {
        customTransport.send(envelope);
        return true;
      }
      if (channel && typeof channel.postMessage === 'function') {
        channel.postMessage(envelope);
        return true;
      }
    } catch (err) {
      logger.warn('Multiplayer', 'Broadcast failed', { error: err instanceof Error ? err.message : String(err) });
    }
    return false;
  }

  function joinRoom(roomId) {
    leaveRoom();
    const safeRoom = String(roomId || '').trim().toUpperCase().slice(0, 24);
    if (!safeRoom) return null;
    activeRoomId = safeRoom;

    if (typeof transportFactory === 'function') {
      customTransport = transportFactory({
        roomId: safeRoom,
        selfId,
        onMessage: (senderId, pkt) => handleIncoming(senderId, pkt),
      });
    } else if (typeof globalThis.BroadcastChannel === 'function') {
      channel = new globalThis.BroadcastChannel(`sa3d_p2p_${safeRoom}`);
      channel.onmessage = (event) => {
        const data = event?.data;
        if (!data || typeof data !== 'object') return;
        handleIncoming(data.senderId, data.packet);
      };
    }

    broadcast({
      v: P2P_PROTOCOL_VERSION,
      t: 'hello',
      ts: Date.now(),
      nickname: selfName,
      level: localProfile?.level || 1,
      heroKey: String(localProfile?.heroSkin || '').toLowerCase() === 'xbot' ? 'xbot' : 'soldier',
    });

    logger.info('Multiplayer', `Joined room ${safeRoom}`, {
      mode: customTransport ? 'custom-webrtc' : channel ? 'broadcast-local' : 'offline-stub',
    });
    return safeRoom;
  }

  function leaveRoom() {
    if (customTransport && typeof customTransport.close === 'function') {
      customTransport.close();
    }
    customTransport = null;
    if (channel && typeof channel.close === 'function') {
      channel.close();
    }
    channel = null;
    for (const peerId of peers.keys()) {
      limiter.forget(peerId);
      onPeerLeave(peerId);
    }
    peers.clear();
    activeRoomId = null;
  }

  function sendLeanState(heroState, minIntervalMs = 80) {
    if (!activeRoomId) return false;
    const now = Date.now();
    if (now - lastSendAt < minIntervalMs) return false;
    lastSendAt = now;
    const snapshot = encodeStateSnapshot({
      x: heroState.x,
      y: heroState.y,
      z: heroState.z,
      ry: heroState.ry,
      hp: heroState.hp,
      maxHp: heroState.maxHp,
      heroKey: heroState.heroKey,
      inVehicle: heroState.inVehicle,
      alive: heroState.alive,
      guards: heroState.guards,
    });
    return broadcast(snapshot);
  }

  function sendActionTrigger(action) {
    return broadcast({
      v: P2P_PROTOCOL_VERSION,
      t: 'action',
      ts: Date.now(),
      action,
    });
  }

  function sendChatMessage(rawText) {
    if (!activeRoomId) return false;
    const pkt = {
      v: P2P_PROTOCOL_VERSION,
      t: 'chat',
      ts: Date.now(),
      userId: selfId,
      username: selfName,
      text: String(rawText || '').slice(0, 160),
    };
    const checked = validatePacket(pkt);
    if (!checked.ok) return false;
    onChatMessage({
      userId: selfId,
      username: selfName,
      text: checked.packet.text,
      ts: checked.packet.ts,
      self: true,
    });
    return broadcast(checked.packet);
  }

  function getInterpolatedPeers(alpha = 0.5) {
    return Array.from(peers.values()).map((p) => ({
      ...p,
      interpolated: interpolateRemoteState(p.prevState, p.state, alpha),
    }));
  }

  return {
    getSelfId: () => selfId,
    getActiveRoom: () => activeRoomId,
    getPeers: () => Array.from(peers.values()),
    getInterpolatedPeers,
    joinRoom,
    leaveRoom,
    sendLeanState,
    sendActionTrigger,
    sendChatMessage,
    _injectMessageForTest: handleIncoming,
  };
}
