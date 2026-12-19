# Solaris Arena 3D — Documentation Hub

This index organizes all architecture, engineering, security, testing, multiplayer research, and roadmap documentation for **Solaris Arena 3D**.

## Core Engineering Docs

| Document | Purpose | Audience |
| --- | --- | --- |
| [`../AGENTS.md`](../AGENTS.md) | Repository rules, simulation pause gate, GLB contracts, and CLI commands | AI agents & contributors |
| [`RULES.md`](RULES.md) | Language, modularity, UI layering (`z-index`), and CSP/XSS invariants | All contributors |
| [`ARCHITECTURE.md`](ARCHITECTURE.md) | Module graph, rigged Mixamo GLB contracts, and frame loop boundaries | Engineers |
| [`TESTING.md`](TESTING.md) | Unit test suite (`npm test`), static audits, and browser testing notes | QA & contributors |
| [`BODYGUARDS.md`](BODYGUARDS.md) | 12-bodyguard dual-ring system (6 Rocket + 6 Elite Normal), mastery, and shield sharing | Gameplay devs |
| [`TODO.md`](TODO.md) | Versioned changelog and completed audit milestones | Maintainers |

## Online World Hosting & Expansion Docs

| Document | Purpose | Audience |
| --- | --- | --- |
| [`MULTIPLAYER_P2P_2026.md`](MULTIPLAYER_P2P_2026.md) | Verified 2026 browser P2P hosting options (Trystero, PeerJS, Metered Realtime, Cloudflare Durable Objects), NAT/TURN realities, CSP matrix, and security boundaries | Architecture & multiplayer devs |
| [`FEATURES_ROADMAP.md`](FEATURES_ROADMAP.md) | Prioritized feature roadmap: Nicknames & Profiles, Room Codes, Co-op Boss Raids, Squad Sync, and Leaderboards | Product & engineering |

## Module Readiness (New Foundation Modules)

- **`js/profile.js`** — Linear-time nickname sanitization, player badge formatting, and shareable room code generation/validation.
- **`js/p2p-protocol.js`** — Transport-agnostic P2P packet allowlisting, per-peer rate limiting, bounded snapshot encoding, and remote state interpolation ready to bind to any WebRTC/WebSocket adapter.

## Quick Verification Commands

```bash
for f in js/*.js; do node --input-type=module --check < "$f"; done
npm test
```
