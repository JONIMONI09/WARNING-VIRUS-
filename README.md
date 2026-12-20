# Solaris Arena 3D — Superhero Open-World Sandbox

Interactive browser-based **3D superhero open-world game** featuring real rigged and animated 3D human characters (`Soldier.glb` and `Xbot.glb`), detailed multi-part bone-attached weapons, Ultra Attacks, squad combat, NPC dialogues, upgrade shop, mobile-first touch controls, and live GitHub CI update detection.

Live Demo (GitHub Pages): https://jonimoni09.github.io/solaris-arena-3d/

## Key Features

- **Real Rigged 3D Heroes & Villains**: `Vanguard` (`Soldier.glb` with embedded diffuse & visor textures) and `Cyber-X` (`Xbot.glb`) with `frustumCulled = false`, `SRGBColorSpace` texture rendering, and Mixamo bone-attached weapons (`mixamorig:RightHand`) with world-scale compensation.
- **Paused Main Menu Showcase**: Gameplay, combat, AI shooting, damage, and passive Ultra recharge stay strictly **paused** while the Main Menu, Upgrade Shop, or Dialogue card is open.
- **4 Upgradeable Weapon Tiers**:
  1. `Pulse Blade` — Glowing energy sword
  2. `Plasma Rifle` — Rapid-fire rifle with dual fins and scope
  3. `Ion Cannon` — Heavy gauntlet blaster with energized coils
  4. `Starbreaker Hammer` — Mythic solar warhammer with nova rings
- **Superhero Combat & Movement**: Double Jump, Sky Jump Pads, Superhero Ground Slam, Primary Attack (`J`/`F`/double-click), Ultra Nova Blast (`U`), flowing cape, screen shake, and WebAudio SFX.
- **144 × 144 m Open-World Arena**: Cyber towers, neon pillars, north portal gate, jump pads, collectible spinning Energy Crystals, **Day / Sunset / Night** lighting, and mobile-optimized **Fog & Render Distance** presets (`Mobile Fast`, `Balanced`, `Ultra`).
- **Squads, Enemies & NPC Dialogues**: Recruit up to 5 autonomous allied heroes, fight patrolling Rogue Bots, switch control (`Tab`), and talk to **Commander Nova** or allies (`E` / `Talk (E)`).
- **Live CI / Software Update Watcher**: Polls `version.json` and public GitHub Actions status on `main`; displays a **Reload** toast whenever a newer green CI build is live.
- **Strict CSP & Zero External CDNs**: Self-hosted Three.js modules (`vendor/three/`) and GLB assets (`assets/models/`).

## Documentation

- [`AGENTS.md`](AGENTS.md) — Engineering instructions for AI coding agents
- [`docs/RULES.md`](docs/RULES.md) — Language, modularity, UI layering, and security rules
- [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) — Module map, GLB contracts, and simulation pause gate
- [`docs/README.md`](docs/README.md) — Complete documentation hub and index
- [`docs/TESTING.md`](docs/TESTING.md) — Automated tests, static checks, and browser verification notes
- [`docs/BODYGUARDS.md`](docs/BODYGUARDS.md) — 12-bodyguard dual-ring system, mastery & shield sharing
- [`docs/MULTIPLAYER_P2P_2026.md`](docs/MULTIPLAYER_P2P_2026.md) — 2026 browser P2P hosting research (Trystero, PeerJS, Metered Realtime, Cloudflare Durable Objects)
- [`docs/FEATURES_ROADMAP.md`](docs/FEATURES_ROADMAP.md) — Prioritized feature roadmap (Nicknames, Room Codes, Co-op, Replay, Leaderboards)
- [`SECURITY.md`](SECURITY.md) — Private maintainer-only vulnerability reporting, strict CSP & privacy policy
- [`docs/PRIVATE_BOT_ARCHITECTURE.md`](docs/PRIVATE_BOT_ARCHITECTURE.md) — Zero-account background sync relay (`workers/sync-proxy/worker.js`)

## Automated Testing

```bash
npm test
```
