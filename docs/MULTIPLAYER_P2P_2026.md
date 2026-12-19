# Browser Peer-to-Peer (P2P) World Hosting — 2026 Architecture & Research Guide

This document evaluates **real, working 2026 approaches** for hosting an online multiplayer Solaris Arena 3D world directly from static hosting (**GitHub Pages**) with zero mandatory backend infrastructure, plus the optional upgrade path to lightweight free-tier signaling or authoritative rooms.

All external claims below are grounded in live documentation and repository records verified in December 2026.

## 1. Decision Summary

- **Best zero-backend static-site choice (Phase 1 Co-op / Casual Rooms)**: **Trystero** (`trystero.dev`, `dmotz/trystero`). Runs directly from static sites with zero API keys, uses public Nostr relays (or interchangeable BitTorrent/MQTT/Supabase/Firebase/ws-relay adapters), encrypts signaling payloads with AES-256-GCM (PBKDF2-SHA256 when password-protected), and binds self-certifying ECDSA P-256 identities to WebRTC DTLS fingerprints (RFC 8827).
- **Avoid for reliable production defaults**: Free **PeerJS Cloud** (`0.peerjs.com`). Public issue trackers report sporadic 6+ minute WebSocket delays (e.g., `peers/peerjs#1350`), no built-in TURN relay, and no automatic exponential-backoff reconnect loop.
- **Best production-grade WebRTC library with TURN included**: **`@metered-ca/realtime`** (MIT) paired with **Open Relay** TURN on ports 80/443 (TLS) for corporate/symmetric NAT networks. Requires a backend/JWT to issue scoped production credentials.
- **Best free-tier upgrade path for authoritative rooms / persistent worlds**: **Cloudflare Workers + Durable Objects (SQLite-backed Free Plan)** — provides `100,000 requests/day`, `13,000 GB-s/day`, `5 GB` SQLite storage, and WebSocket message sizes up to `32 MiB`.

## 2. 2026 Options Comparison

| Option | Backend Needed? | Signaling Transport | Built-in TURN? | Identity / Roles | Key Limitation |
| --- | --- | --- | --- | --- | --- |
| **Trystero (`dmotz/trystero`)** | No (static GitHub Pages works) | Default Nostr relays; optional `@trystero-p2p/{torrent,mqtt,supabase,firebase,ws-relay}` | No (add external STUN/TURN `rtcConfig`) | ECDSA P-256 `userId`, PBKDF2 room passwords, `roles()` plugin (~4.7 KB) | Relies on public relays unless self-hosting `ws-relay`; symmetric NAT still needs TURN |
| **PeerJS (`0.peerjs.com`)** | No (optional self-host `peerjs-server`) | Free shared WebSocket broker | No | Caller-assigned string IDs | Sporadic broker stalls (`#1350`), manual peer registry, manual `peer.reconnect()` |
| **`@metered-ca/realtime`** | Yes (JWT/token minting for production) | Built-in WebSocket signaling with exponential backoff | Yes (Open Relay UDP/TCP/TLS 80/443) | JWT-scoped channel permissions & presence | Requires credential endpoint for scoped production access |
| **Cloudflare Durable Objects (Free)** | Yes (serverless Worker script) | Direct WebSocket per room (`ws://` / `wss://`) | N/A (client-server relay, bypasses NAT) | Custom auth/token validation inside Worker | Daily free-tier caps (`100k` req/day resets `00:00 UTC`); exceeds free limit fails until reset |
| **Raw `RTCPeerConnection`** | Yes (custom signaling) | Custom WebSocket / HTTP offer-answer exchange | No | Custom | Zero dependencies, maximum control, highest maintenance cost |

## 3. NAT Traversal, STUN & TURN Reality in 2026

1. **STUN is free and stateless**: Public STUN servers (such as Google STUN or `freeturn.net`) let browsers discover their public reflexive address during ICE negotiation without carrying game traffic.
2. **STUN alone fails behind symmetric NATs & strict firewalls**: Mobile carrier CGNAT, school/corporate Wi-Fi, and VPN gateways often drop direct UDP hole-punching.
3. **TURN relays are required for ~10–20% of real-world player pairs**:
   - **`freeturn.net`**: Free STUN/TURN (UDP/TCP/TLS) for prototyping with no hard published SLA.
   - **`turnix.io`**: Globally distributed STUN/TURN with programmatic short-lived credential API and a small monthly free tier.
   - **Open Relay (Metered)**: Supports ports 80/443 over TLS to traverse strict firewalls.
   - **`eturnal`**: Modern open-source STUN/TURN server if self-hosting on a small VPS.
4. **Recommendation**: Start co-op rooms with direct STUN + Trystero. Add optional TURN configuration when testing across mobile cellular networks.

## 4. Strict CSP Compatibility Matrix

Solaris Arena 3D currently enforces:

```text
default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data: blob:; connect-src 'self' https://api.github.com wss://relay.damus.io wss://nos.lol wss://relay.snort.social blob:; font-src 'self'; object-src 'none'; base-uri 'self';
```

To integrate online multiplayer **without** weakening `script-src`, `style-src`, or `object-src`:

- **Zero runtime CDN script imports**: Vendor any chosen library inside `vendor/` (self-hosted ESM) and load from `'self'`.
- **Signaling origins only in `connect-src`**: Add **only** the explicit `wss://` signaling relay endpoints (or a single self-hosted Cloudflare Worker `wss://` domain). Never add `*` wildcards.
- **Keep `img-src` / `font-src` locked down**: Player avatars and badges stay procedural/SVG/Canvas, never arbitrary remote image URLs.

## 5. Security & Trust Boundaries (10-Point Gate)

Pure P2P rooms **cannot** be fully cheat-proof against a malicious host or modified client, because game state executes inside browsers. Design explicitly for trust tiers:

1. **Co-op / Friend Rooms (Trystero + `roles()`)**:
   - Host owns wave spawning, boss timers, and shard drops; clients send movement, aim, emote, and chat intents.
   - Every incoming packet passes `validatePacket()` in `js/p2p-protocol.js` (strict type allowlist, finite coordinate bounds, length limits).
   - Per-peer rate limiting (`createRateLimiter()`) prevents packet-flood DoS and chat spam.
2. **Untrusted Input Isolation (Zero XSS)**:
   - Nicknames and chat messages are sanitized via `sanitizeNickname()` / bounded text rules and rendered exclusively with `textContent` — never `.innerHTML`.
3. **Room Access & Secrets**:
   - Zero private API keys or admin tokens inside the GitHub Pages client bundle.
   - Optional private rooms use user-entered room passwords (PBKDF2-derived keys in Trystero) rather than hardcoded secrets.
4. **Competitive PvP / Global Leaderboards**:
   - Never trust client-reported shards, HP, or leaderboard scores from P2P peers. Move authoritative validation to a Cloudflare Durable Object or dedicated backend before enabling ranked rewards.
5. **Linear-Time Parsing (ReDoS Prevention)**:
   - Room codes, nicknames, and packet strings are capped in length and checked with linear-time character rules.

## 6. Clean Modular Integration Architecture

Solaris Arena 3D separates **transport-agnostic game protocol** from **network transport adapters**:

```text
js/profile.js       -> Nickname sanitization, player tag formatting, room code helpers
js/p2p-protocol.js  -> Packet allowlist, rate limiter, state snapshot encoding & interpolation
js/p2p-adapter.js   -> (Planned Phase 2) Thin transport wrapper for vendored Trystero or Durable Object WS
```

### Recommended Phased Rollout

1. **Phase 1 (Current — Zero-risk foundation)**: Ship `js/profile.js`, `js/p2p-protocol.js`, unit tests, and organized docs without changing single-player runtime or CSP.
2. **Phase 2 (Profile UI + Local Persistence)**: Wire editable player nickname into `js/storage.js` (with Save-Schema Parity test), HUD name tag, and chat header.
3. **Phase 3 (Private Co-op Rooms via Vendored Trystero)**: Add **Host World / Join by Room Code** panel inside the main menu, shareable `?room=XXXXXX` URL invites, host-synced enemy wave/boss state, and remote hero mesh interpolation.
4. **Phase 4 (Optional Cloudflare Durable Object Signaling + TURN)**: Add a single `wss://` signaling/presence Worker for reliable mobile CGNAT traversal and persistent lobby discovery.

## 7. Sources

- Trystero official site & architecture: `https://trystero.dev/`
- Trystero signaling strategies & relays: `https://trystero.dev/docs/signaling-strategies/`
- Trystero serverless WebRTC guide: `https://trystero.dev/guides/webrtc-without-signaling-server/`
- Trystero GitHub repository & releases: `https://github.com/dmotz/trystero`
- PeerJS public broker delay reports: `https://github.com/peers/peerjs/issues/1350`
- Free STUN/TURN overview (2026): `https://www.videosdk.live/developer-hub/stun-turn-server/stun-server-free`
- Cloudflare Durable Objects Free Plan & limits: `https://developers.cloudflare.com/durable-objects/platform/limits/`
- Cloudflare Durable Objects pricing: `https://developers.cloudflare.com/durable-objects/platform/pricing/`
- Cloudflare Workers WebSocket 32 MiB limit changelog: `https://developers.cloudflare.com/changelog/post/2025-10-31-increased-websocket-message-size-limit/`

## 8. Phase 4 CSP Signaling Origin Allowlist (Trystero Reference)

When vendoring a self-hosted Trystero build into `vendor/trystero/`, keep `script-src 'self'` unchanged and add **only** the required explicit WebSocket signaling endpoints to `connect-src`:

- **Vendored Trystero (`v0.27.0`, Nostr strategy)**: locally self-hosted in `vendor/trystero/trystero-nostr.js` (with `@trystero-p2p/core@0.27.0` in `vendor/trystero/core/` and `@noble/secp256k1@3.3.0` in `vendor/trystero/secp256k1.js`). Zero external CDNs and zero bare imports.
- **Exact `connect-src` WebSocket relays allowlisted in `index.html`** (no `wss://*` wildcards):
  - `wss://relay.damus.io`
  - `wss://nos.lol`
  - `wss://relay.snort.social`
- **Automatic local fallback**: When WebRTC (`RTCPeerConnection`) is unavailable, offline, or running inside Node unit tests, `js/multiplayer.js` seamlessly falls back to same-origin `BroadcastChannel` (`P2P: Local Fallback`).
- **Strict packet safety & 3D avatars**: All incoming `hello`, `state`, `action`, `emote`, and `chat` packets pass `validatePacket()` and `createRateLimiter()` in `js/p2p-protocol.js`. Connected remote peers render in the 3D arena with `[CLAN] Username` canvas nameplates, smooth interpolation, attack effects, and full resource disposal on `onPeerLeave`.
