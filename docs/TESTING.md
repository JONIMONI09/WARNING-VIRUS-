# Testing & Verification Guide

## 1. Automated Unit Tests

Run all deterministic pure-logic tests with Node.js:

```bash
npm test
```

Current coverage (`tests/game-logic.test.mjs`):

- XP curve monotonicity and multi-level-up carry-over
- Hero stat scaling (damage, ultra damage, jump velocity, speed, max HP, weapon tier lookup)
- Upgrade cost progression and max-level boundary (`null`)
- Circle-vs-circle obstacle push-out and open-world arena boundary clamping
- **Simulation pause gate** (`isSimulationActive`) preventing background combat during Main Menu, Upgrade Shop, or Dialogue
- **Ground slam threshold** (`shouldTriggerGroundSlam`)
- **Team damage matrix** (`canUnitDamage`) protecting the Mentor and preventing friendly fire
- **CI update detection** (`isNewerUpdate` and `isNewerVersionManifest`)
- **Clean branding invariant** verifying `REPO_SLUG` uses `JONIMONI09/solaris-arena-3d`

## 2. Static & Security Checks

Before every push:

1. Verify ES module syntax:
   `for f in js/*.js; do node --input-type=module --check < "$f"; done`
2. Verify all relative JS imports resolve on disk.
3. Verify all `document.getElementById(...)` IDs in `js/main.js` exist in `index.html`.
4. Verify zero `.innerHTML`, `outerHTML`, `document.write`, `eval`, `new Function`, inline `on*=`, or external CDN references.
5. Verify 100% English-only text across active code and docs.

## 3. Browser / Headless Chrome Notes

When running in a sandbox environment that isolates Chromium loopback access (`127.0.0.1`), document that limitation clearly and verify the live GitHub Pages deployment manually after CI succeeds.
