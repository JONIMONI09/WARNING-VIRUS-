# Solaris Arena 3D — Intelligent Features Roadmap

This roadmap organizes high-impact features for Solaris Arena 3D by player value, technical risk, and hosting requirements. Single-player stability and strict CSP security remain mandatory gates before shipping any online feature.

## Priority Tiers

### Tier 1 — Immediate Foundation (Static Hosting, Zero Backend)

| Feature | Status | Why It Matters | Target Module |
| --- | --- | --- | --- |
| **Player Nickname & Profile Badge** | Foundation module ready (`js/profile.js`) | Gives every player an identity for HUD, chat, co-op lobbies, and future leaderboards | `js/profile.js`, `js/storage.js` |
| **Shareable Room Codes (`XXXXXX`)** | Foundation module ready (`js/profile.js`) | Lets players create/join private rooms with short, unambiguous codes (`A-Z` without `O/I/0/1`) | `js/profile.js`, `js/p2p-protocol.js` |
| **Transport-Agnostic P2P Protocol** | Foundation module ready (`js/p2p-protocol.js`) | Validates, rate-limits, encodes, and interpolates remote player snapshots before any network library is added | `js/p2p-protocol.js` |
| **Save-Schema Parity Test** | Live (`v7.6.2`) | Prevents silent reload data loss whenever new persistent features are added | `tests/game-logic.test.mjs` |

### Tier 2 — Private Online Co-op (P2P via Vendored Trystero)

| Feature | Complexity | Key Requirement |
| --- | --- | --- |
| **Host World / Join Room UI** | Medium | Add **Multiplayer** drawer in Main Menu with Create Room, Room Code input, Copy Invite Link (`?room=...`), and Disconnect |
| **Remote Player Presence & Interpolation** | Medium | Render remote heroes using pooled Mixamo models with smooth `interpolateRemoteState()` motion and floating nickname labels (`textContent` / Canvas texture) |
| **Co-op Host Authority (Waves & Bosses)** | Medium | Host broadcasts enemy wave spawns, boss phase state, and airstrikes; guests send movement/fire/emote intents validated by `validatePacket()` |
| **Squad & Bodyguard Summary Sync** | Low–Medium | Share compact peer roster metadata (active hero, level, bodyguard count, pet status) without flooding WebRTC DataChannels |
| **Co-op Chat with Nicknames** | Low | Reuse existing chat UI, bind sender nickname via `sanitizeNickname()`, enforce `createRateLimiter()`, keep hero visibility clean while typing |
| **Peer Kick / Ban & Password Rooms** | Low | Use Trystero `roles()` plugin + PBKDF2-derived room password for private friend lobbies |

### Tier 3 — Reliability, Replay & Social Polish

| Feature | Complexity | Key Requirement |
| --- | --- | --- |
| **Quick Emote Wheel & Team Pings** | Low | Radial emote triggers (`Wave`, `Attack`, `Defend`, `Boss!`) synced via `emote` packet |
| **Arena Mutator Presets** | Low | Host-selectable world rules (`Standard`, `Boss Rush`, `Low Gravity`, `Speed Blitz`) encoded in room config |
| **In-Browser Match Replay / Highlights** | Medium | Ring buffer of compact state snapshots (`20 Hz` for last 30s) exportable as bounded JSON |
| **Public Lobby Discovery & TURN Relay** | High | Requires optional Cloudflare Worker + Durable Object (Free Plan) and short-lived TURN credentials for symmetric NAT reliability |
| **Verified Global Leaderboards** | High | Requires server-authoritative validation; never accept raw P2P client score claims |

## Architectural Guardrails for Every New Feature

1. **Every persistent setting** must be added to `createDefaultSaveData()`, `sanitizeAndMigrateSave()`, `captureCurrentSaveData()`, and `applySaveDataToState()` — verified automatically by test #47.
2. **Every external input** (nickname, room code, chat message, remote P2P packet) must pass bounded length checks and strict allowlisting before reaching state or DOM.
3. **Every UI addition** must reuse canonical CSS classes (`upgrade-info`, `upgrade-name`, `upgrade-desc`, `upgrade-buy-btn`) and maintain `Canvas: 1`, `HUD: 100`, `Buttons: 101` z-index isolation.
4. **Zero regressions on pause semantics**: opening a lobby or profile modal pauses single-player simulation cleanly via `isSimulationActive()`.
