# Vendored Trystero (Nostr Strategy) — v0.27.0

Self-hosted, zero-CDN browser ESM bundle for **Solaris Arena 3D** cross-device WebRTC P2P multiplayer (`js/multiplayer.js`).

## Included Packages (MIT License)

- `trystero-nostr.js` & `protocol.js` — from `@trystero-p2p/nostr@0.27.0`
- `core/` — from `@trystero-p2p/core@0.27.0` (renamed `.mjs` → `.js` for static GitHub Pages MIME compatibility)
- `secp256k1.js` — from `@noble/secp256k1@3.3.0` (zero runtime dependencies)

## Verification

- Zero external CDN imports (`esm.sh`, `unpkg`, `jsdelivr`, `skypack`)
- Zero bare npm specifiers (all imports rewritten to relative `./*.js` paths)
- Only connects to the 3 explicit `wss://` Nostr relays allowlisted in `index.html` CSP (`connect-src`):
  - `wss://relay.damus.io`
  - `wss://nos.lol`
  - `wss://relay.snort.social`
