# AGENTS.md — Repository Engineering Instructions

This repository (`solaris-arena-3d`) is a modular, strict-CSP, mobile-first 3D superhero open-world game built with self-hosted Three.js and rigged Mixamo GLB models.

## Mandatory Rules

1. **100% English Only**: Write ALL code, identifiers, comments, UI labels, error messages, READMEs, `docs/` files, tests, commit messages, and Pull Requests strictly in English.
2. **Read Documentation First**: Before editing code, read `README.md`, `docs/RULES.md`, `docs/ARCHITECTURE.md`, and `docs/TESTING.md`.
3. **Simulation Pause Contract**: Never tick gameplay physics, AI combat, projectiles, damage, crystal pickups, or passive Ultra energy while the Main Menu, Upgrade Shop, or Dialogue overlay is open. Always gate frame updates through `isSimulationActive()` in `js/logic.js`.
4. **Rigged GLB Rendering Rules**:
   - Always set `node.frustumCulled = false` on Mixamo `SkinnedMesh` nodes to avoid bone-pose culling glitches.
   - Always enforce `THREE.SRGBColorSpace` on diffuse textures (`material.map`) and compensate for Mixamo bone world scale (`getWorldScale`) when attaching weapons to `mixamorig:RightHand`.
5. **Strict Security & Zero External CDNs**:
   - Keep `Content-Security-Policy` strict (`script-src 'self'; style-src 'self'; connect-src 'self' https://api.github.com blob:; object-src 'none'`).
   - Zero inline `<script>` / `<style>` / event-handler attributes, zero `.innerHTML` XSS sinks, and zero private tokens or secrets.
6. **Zero Legacy Naming**: Do not reintroduce old repository names or unrelated references anywhere in active code or documentation.

## Commands

- Run automated unit tests: `npm test` (executes `node --test tests/game-logic.test.mjs`)
- Check ES module syntax: `for f in js/*.js; do node --input-type=module --check < "$f"; done`

## Documentation Index

- `docs/RULES.md` — Coding, security, UI/layering, and naming standards
- `docs/ARCHITECTURE.md` — Module map, GLB bone/scale contracts, and simulation loop
- `docs/README.md` — Full documentation index hub
- `docs/TESTING.md` — Unit test matrix, static verification checks, and browser testing notes
- `docs/BODYGUARDS.md` — 12-bodyguard dual-ring system & mastery rules
- `docs/MULTIPLAYER_P2P_2026.md` — 2026 browser P2P hosting architecture & CSP guide
- `docs/FEATURES_ROADMAP.md` — Prioritized roadmap (profiles, nicknames, room codes, co-op)
