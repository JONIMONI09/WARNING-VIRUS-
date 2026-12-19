/**
 * Solaris Arena 3D — Cross-Device WebRTC P2P Multiplayer Manager (v7.9.0).
 * Uses `js/p2p-protocol.js` for strict packet validation, rate limiting, and interpolation.
 *
 * Transport Architecture (Zero External CDNs):
 * - Default online transport: locally vendored Trystero (Nostr strategy, `vendor/trystero/trystero-nostr.js`)
 *   configured with 3 explicit public `wss://` relays allowlisted in `index.html` CSP.
 * - Automatic fallback: `BroadcastChannel` (same-origin local tabs / offline / Node unit tests).
 * - Lean real-time sync payload: userId, username, clanId, x, y, z, ry, heroKey, and attack/ultra triggers.
 */

import { logger } from './logger.js?v=7.9.0';
import { sanitizeNickname, validateClanId, validateRoomCode, generateRoomCode } from './profile.js?v=7.9.0';
import {
  P2P_PROTOCOL_VERSION,
  validatePacket,
  encodeStateSnapshot,
  createRateLimiter,
  interpolateRemoteState,
} from './p2p-protocol.js?v=7.9.0';

export const TRYSTERO_APP_ID = 'jonimoni09/solaris-arena-3d';

/**
 * Explicit public Nostr signaling relays used by vendored Trystero.
 * MUST stay in sync with `connect-src` in `index.html` (no `wss://*` wildcards).
 */
export const TRYSTERO_RELAYS = Object.freeze([
  'wss://relay.damus.io',
  'wss://nos.lol',
  'wss://relay.snort.social',
]);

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
 * Formats a concise human-readable P2P status string for the HUD and Online drawer.
 */
export function formatP2pStatus({ mode = 'offline', roomId = null, peerCount = 0 } = {}) {
  const players = peerCount + 1;
  if (!roomId || mode === 'offline') {
    return { hud: 'P2P: Offline', drawer: 'Offline (local single-player).' };
  }
  if (mode === 'trystero-nostr') {
    return {
      hud: `P2P: Connected (${players} ${players === 1 ? 'Player' : 'Players'})`,
      drawer: `P2P Connected · Room ${roomId} · ${players} ${players === 1 ? 'Player' : 'Players'} (WebRTC/Nostr)`,
    };
  }
  if (mode === 'broadcast-local') {
    return {
      hud: `P2P: Local Fallback (${players})`,
      drawer: `P2P: Local Fallback · Room ${roomId} · ${players} ${players === 1 ? 'Player' : 'Players'} (BroadcastChannel)`,
    };
  }
  return {
    hud: `P2P: Connected (${players})`,
    drawer: `Room ${roomId} · Peers: ${peerCount} (${mode})`,
  };
}

/**
 * Creates a Trystero WebRTC transport backed by locally vendored `vendor/trystero/trystero-nostr.js`.
 * Supports injecting `joinRoomFn` for deterministic unit tests without network sockets.
 * Falls back cleanly to `BroadcastChannel` if WebRTC/Trystero cannot initialize.
 */
export async function createTrysteroTransport(
  roomId,
  {
    selfId = '',
    onMessage = () => {},
    onPeerJoin = () => {},
    onPeerLeave = () => {},
    onStatusChange = () => {},
    joinRoomFn = null,
  } = {}
) {
  const safeRoom = String(roomId || '').trim().toUpperCase().slice(0, 24);
  if (!safeRoom) {
    throw new Error('Room ID is required for Trystero transport.');
  }

  let joinFn = joinRoomFn;
  if (typeof joinFn !== 'function') {
    if (typeof globalThis.RTCPeerConnection !== 'function') {
      throw new Error('RTCPeerConnection unavailable in this runtime.');
    }
    const mod = await import('../vendor/trystero/trystero-nostr.js');
    joinFn = mod?.joinRoom;
  }
  if (typeof joinFn !== 'function') {
    throw new Error('Vendored Trystero module did not export joinRoom.');
  }

  const room = joinFn(
    {
      appId: TRYSTERO_APP_ID,
      relayConfig: {
        urls: [...TRYSTERO_RELAYS],
        warnOnRelayFailure: false,
      },
    },
    safeRoom
  );

  const action = typeof room.makeAction === 'function' ? room.makeAction('sa3d') : null;
  const connectedPeers = new Set();

  if (typeof room.onPeerJoin === 'function') {
    room.onPeerJoin((peerId) => {
      if (!peerId || peerId === selfId) return;
      connectedPeers.add(peerId);
      onPeerJoin(peerId, connectedPeers.size);
      onStatusChange({ mode: 'trystero-nostr', roomId: safeRoom, peerCount: connectedPeers.size });
    });
  }

  if (typeof room.onPeerLeave === 'function') {
    room.onPeerLeave((peerId) => {
      connectedPeers.delete(peerId);
      onPeerLeave(peerId, connectedPeers.size);
      onStatusChange({ mode: 'trystero-nostr', roomId: safeRoom, peerCount: connectedPeers.size });
    });
  }

  const receiveHandler = (data, peerId) => {
    const sender = (data && typeof data === 'object' && data.senderId) || peerId;
    const pkt = (data && typeof data === 'object' && 'packet' in data) ? data.packet : data;
    onMessage(sender, pkt);
  };

  if (action && typeof action.onReceive === 'function') {
    action.onReceive(receiveHandler);
  } else if (action && typeof action.onMessage === 'function') {
    action.onMessage(receiveHandler);
  }

  return {
    mode: 'trystero-nostr',
    appId: TRYSTERO_APP_ID,
    relays: [...TRYSTERO_RELAYS],
    send(envelope) {
      if (!action || typeof action.send !== 'function') return false;
      try {
        action.send(envelope);
        return true;
      } catch (err) {
        logger.warn('Multiplayer', 'Trystero send failed', {
          error: err instanceof Error ? err.message : String(err),
        });
        return false;
      }
    },
    close() {
      connectedPeers.clear();
      try {
        if (typeof room.leave === 'function') room.leave();
      } catch (err) {
        logger.warn('Multiplayer', 'Trystero leave error', {
          error: err instanceof Error ? err.message : String(err),
        });
      }
    },
  };
}

/**
 * Creates a lean, CSP-safe multiplayer session manager.
 * Defaults to vendored Trystero WebRTC with automatic `BroadcastChannel` local fallback.
 */
export function createMultiplayerSession({
  localProfile,
  onPeerUpdate = () => {},
  onPeerLeave = () => {},
  onRemoteAction = () => {},
  onChatMessage = () => {},
  onStatusChange = () => {},
  transportFactory = undefined,
} = {}) {
  const selfId = localProfile?.userId || `LOCAL-${generateRoomCode()}`;
  const selfName = sanitizeNickname(localProfile?.username, 'Pilot');
  const selfClanId = localProfile?.clanId ? (validateClanId(localProfile.clanId) || '') : '';
  const limiter = createRateLimiter({ maxEvents: 35, windowMs: 1000 });
  const peers = new Map();

  let activeRoomId = null;
  let channel = null;
  let customTransport = null;
  let transportMode = 'offline';
  let lastSendAt = 0;
  let joinToken = 0;

  function emitStatus() {
    const peerCount = peers.size;
    const formatted = formatP2pStatus({ mode: transportMode, roomId: activeRoomId, peerCount });
    onStatusChange({
      mode: transportMode,
      roomId: activeRoomId,
      peerCount,
      hudText: formatted.hud,
      drawerText: formatted.drawer,
    });
  }

  function buildHelloPacket() {
    return {
      v: P2P_PROTOCOL_VERSION,
      t: 'hello',
      ts: Date.now(),
      nickname: localProfile?.username ? sanitizeNickname(localProfile.username, 'Pilot') : selfName,
      clanId: localProfile?.clanId ? (validateClanId(localProfile.clanId) || '') : selfClanId,
      level: localProfile?.level || 1,
      heroKey: String(localProfile?.heroSkin || '').toLowerCase() === 'xbot' ? 'xbot' : 'soldier',
    };
  }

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
      clanId: '',
      heroKey: 'soldier',
      weaponTier: 1,
      alive: true,
      prevState: { x: 0, y: 0, z: 0, ry: 0 },
      state: { x: 0, y: 0, z: 0, ry: 0 },
      lastSeen: now,
    };
    existing.lastSeen = now;

    if (pkt.t === 'hello') {
      existing.username = pkt.nickname;
      existing.clanId = pkt.clanId || '';
      existing.heroKey = pkt.heroKey;
      peers.set(senderId, existing);
      onPeerUpdate(existing);
      emitStatus();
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

  function handleTransportPeerJoin(peerId) {
    if (!peerId || peerId === selfId) return;
    if (!peers.has(peerId)) {
      const placeholder = {
        peerId,
        username: 'Pilot',
        clanId: '',
        heroKey: 'soldier',
        weaponTier: 1,
        alive: true,
        prevState: { x: 0, y: 0, z: 0, ry: 0 },
        state: { x: 0, y: 0, z: 0, ry: 0 },
        lastSeen: Date.now(),
      };
      peers.set(peerId, placeholder);
      onPeerUpdate(placeholder);
    }
    broadcast(buildHelloPacket());
    emitStatus();
  }

  function handleTransportPeerLeave(peerId) {
    if (!peerId) return;
    limiter.forget(peerId);
    if (peers.delete(peerId)) {
      onPeerLeave(peerId);
      emitStatus();
    }
  }

  function attachBroadcastFallback(safeRoom) {
    if (typeof globalThis.BroadcastChannel === 'function') {
      channel = new globalThis.BroadcastChannel(`sa3d_p2p_${safeRoom}`);
      channel.onmessage = (event) => {
        const data = event?.data;
        if (!data || typeof data !== 'object') return;
        handleIncoming(data.senderId, data.packet);
      };
      transportMode = 'broadcast-local';
      broadcast(buildHelloPacket());
      emitStatus();
      logger.info('Multiplayer', `Joined room ${safeRoom} (local BroadcastChannel fallback)`);
      return;
    }
    transportMode = 'offline';
    emitStatus();
  }

  function broadcast(packet) {
    if (!activeRoomId) return false;
    const envelope = { senderId: selfId, packet };
    try {
      if (customTransport && typeof customTransport.send === 'function') {
        return Boolean(customTransport.send(envelope));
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
    const myToken = ++joinToken;

    if (typeof transportFactory === 'function') {
      const result = transportFactory({
        roomId: safeRoom,
        selfId,
        onMessage: (senderId, pkt) => handleIncoming(senderId, pkt),
        onPeerJoin: (peerId) => handleTransportPeerJoin(peerId),
        onPeerLeave: (peerId) => handleTransportPeerLeave(peerId),
      });
      if (result && typeof result.then === 'function') {
        transportMode = 'connecting';
        emitStatus();
        result.then((t) => {
          if (myToken !== joinToken || !activeRoomId) {
            t?.close?.();
            return;
          }
          customTransport = t;
          transportMode = t?.mode || 'custom-webrtc';
          broadcast(buildHelloPacket());
          emitStatus();
        }).catch((err) => {
          if (myToken !== joinToken || !activeRoomId) return;
          logger.warn('Multiplayer', 'Custom transport failed, falling back to BroadcastChannel', {
            error: err instanceof Error ? err.message : String(err),
          });
          attachBroadcastFallback(safeRoom);
        });
      } else {
        customTransport = result;
        transportMode = result?.mode || 'custom-webrtc';
        broadcast(buildHelloPacket());
        emitStatus();
      }
      return safeRoom;
    }

    // Explicit `null` forces local BroadcastChannel mode; `undefined` uses vendored Trystero with fallback.
    if (transportFactory === null || typeof globalThis.RTCPeerConnection !== 'function') {
      attachBroadcastFallback(safeRoom);
      return safeRoom;
    }

    transportMode = 'trystero-nostr';
    emitStatus();
    createTrysteroTransport(safeRoom, {
      selfId,
      onMessage: (senderId, pkt) => handleIncoming(senderId, pkt),
      onPeerJoin: (peerId) => handleTransportPeerJoin(peerId),
      onPeerLeave: (peerId) => handleTransportPeerLeave(peerId),
      onStatusChange: () => emitStatus(),
    })
      .then((t) => {
        if (myToken !== joinToken || !activeRoomId) {
          t.close();
          return;
        }
        customTransport = t;
        transportMode = t.mode;
        broadcast(buildHelloPacket());
        emitStatus();
        logger.info('Multiplayer', `Joined room ${safeRoom}`, {
          mode: t.mode,
          relays: TRYSTERO_RELAYS.length,
        });
      })
      .catch((err) => {
        if (myToken !== joinToken || !activeRoomId) return;
        logger.warn('Multiplayer', 'Trystero unavailable, switching to BroadcastChannel fallback', {
          error: err instanceof Error ? err.message : String(err),
        });
        attachBroadcastFallback(safeRoom);
      });

    return safeRoom;
  }

  function leaveRoom() {
    joinToken++;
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
    transportMode = 'offline';
    emitStatus();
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
      username: localProfile?.username ? sanitizeNickname(localProfile.username, 'Pilot') : selfName,
      text: String(rawText || '').slice(0, 160),
    };
    const checked = validatePacket(pkt);
    if (!checked.ok) return false;
    onChatMessage({
      userId: selfId,
      username: checked.packet.username,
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
    getTransportMode: () => transportMode,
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
