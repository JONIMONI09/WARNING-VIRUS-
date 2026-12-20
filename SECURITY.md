# Security Policy — Solaris Arena 3D

## Supported Versions

Only the latest live release deployed to GitHub Pages (`main` branch) receives security updates.

| Version | Supported | Notes |
| --- | --- | --- |
| `7.9.x` (current) | Yes | Active production release with vendored Trystero P2P and strict CSP |
| `< 7.9.0` | No | Upgrade by refreshing the live site |

## Reporting a Vulnerability (Private — Maintainer Only)

**Please do NOT open a public GitHub Issue for security vulnerabilities, exploits, cheat vectors, or private data concerns.** Public repository issues are visible to everyone on the internet.

Instead, submit a **private report directly to the maintainers** using GitHub Private Vulnerability Reporting (enabled on this repository):

- **Private Security Report Form:** https://github.com/JONIMONI09/solaris-arena-3d/security/advisories/new
- *(Only repository maintainers and you can see a private advisory until a fix is released and you agree to disclose it.)*

### What to Include
1. Affected area (e.g., `js/multiplayer.js`, `vendor/trystero/`, `scripts/manager-bot.mjs`, CSP headers, or `data/*.json`).
2. Clear reproduction steps or proof of concept.
3. Expected vs. actual behavior and potential impact.
4. Any suggested remediation (optional).

### Response Expectations
- Maintainers aim to acknowledge private reports within **3 business days**.
- Please avoid publicly disclosing details until a fix is deployed to `main` and GitHub Pages.

## Security Model & Privacy Architecture

Solaris Arena 3D is designed around **strict browser-side isolation and zero third-party CDNs**:

- **Strict Content Security Policy (`index.html`)**:
  - `script-src 'self'` and `style-src 'self'` (zero inline scripts/styles, zero external CDNs).
  - `connect-src` allowlists only `'self'`, `https://api.github.com`, `blob:`, and the three explicit Nostr WebSocket relays used for WebRTC signaling (`wss://relay.damus.io`, `wss://nos.lol`, `wss://relay.snort.social`). No `wss://*` wildcards are allowed.
- **No `.innerHTML` XSS Sinks**: All dynamic UI labels, player names, clan tags, and chat messages are rendered with `textContent` and sanitized in linear time.
- **Vendored Dependencies Only**: Three.js (`vendor/three/`) and Trystero (`vendor/trystero/`) are self-hosted locally in this repository.
- **Client-Side Privacy Controls**:
  - Save data and the player ID (`SA3D-XXXXXXXX`) stay locally in browser `localStorage` unless the player explicitly syncs.
  - Setting **Public Profile** to off (`isPublic: false`) removes the player from `data/leaderboard.json` during the next Manager Bot run.
  - Clan invite codes are never stored in plaintext; `scripts/manager-bot.mjs` stores only SHA-256 hashes verified via `crypto.timingSafeEqual`.
- **Important Notice About Public GitHub Issues**:
  - On a public GitHub repository, **GitHub Issues are always public** — they cannot be made maintainer-only.
  - To support **account-free, background-only submissions** with zero public issues created, see [`docs/PRIVATE_BOT_ARCHITECTURE.md`](docs/PRIVATE_BOT_ARCHITECTURE.md) and the self-hostable Cloudflare Worker blueprint in `workers/sync-proxy/`.

## Secret Hygiene

- Never commit API tokens, GitHub App private keys, or personal credentials to this repository.
- GitHub Secret Scanning and Push Protection are enabled on `JONIMONI09/solaris-arena-3d`.

- **One-Click Pre-Filled GitHub App Setup (Manifest):** https://jonimoni09.github.io/solaris-arena-3d/setup-bot.html
