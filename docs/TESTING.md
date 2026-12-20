# Testing & Verification Guide

## 1. Automated Unit, Security & Integrity Tests

Run the full suite locally with Node.js (the exact same command runs automatically online in GitHub Actions CI before every GitHub Pages deploy):

```bash
npm test
```

Suites executed by `npm test`:
- **`tests/game-logic.test.mjs`** (48 tests): XP curve, stats, collisions, simulation pause gate, ground slam, team damage, CI update detection, save migration & **Save-Schema Parity**, TDZ protection, 12-bodyguard system, daemon infection, vehicles, P2P protocol foundation.
- **`tests/manager-bot.test.mjs`** (18 tests): `SA3D-XXXXXXXX` profile IDs, anti-cheat payload validation, `isPublic` privacy, `friendAction`, code-hashed `clanAction`, cache-busted `onlineData.js`, vendored Trystero adapter + `BroadcastChannel` fallback, CSP relay allowlist, `SECURITY.md`, `VULNERABILITY_REPORT.yml`, `setup-bot.html` manifest, and HTTPS-only `sendBackgroundSync`.
- **`tests/security-audit.test.mjs`** (5 tests): Zero XSS/eval sinks (`.innerHTML`, `outerHTML`, `document.write`, `eval`, `new Function`), strict CSP & zero inline scripts on `index.html` + `setup-bot.html`, every `getElementById` in `js/main.js` exists in `index.html`, every relative ESM import resolves on disk, valid `data/*.json` v1 schemas, and zero leaked secrets.

## 2. Online GitHub Actions CI Gate

`.github/workflows/main.yml` runs a mandatory **`verify`** job before deploying to GitHub Pages:
1. ES module syntax check (`node --input-type=module --check`) across `js/*.js`, `scripts/*.mjs`, and `workers/sync-proxy/*.js`.
2. Full `npm test` execution.
3. Deploy proceeds **only** when `verify` passes (also runs on `pull_request` without deploying).

## 3. Browser / Headless Chrome Notes

When running in a sandbox environment that isolates Chromium loopback access (`127.0.0.1`), document that limitation clearly and rely on the static DOM-ID / import / CSP / TDZ checks plus live GitHub Pages verification after CI succeeds.
