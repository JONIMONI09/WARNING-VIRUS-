# Solaris Arena — 3D Superhero Open-World Sandbox

Interactive browser-based **3D superhero open-world game** featuring real rigged and animated 3D human characters (`Soldier.glb` and `Xbot.glb`), detailed multi-part bone-attached weapons, Ultra Attacks, squad combat, NPC dialogues, upgrade shop, mobile-first touch controls, and live GitHub CI update detection.

Live Demo (GitHub Pages): https://jonimoni09.github.io/WARNING-VIRUS-/

## Key Features

- **Real Rigged 3D Heroes & Villains**: `Vanguard` (`Soldier.glb`) and `Cyber-X` (`Xbot.glb`) with Mixamo bone-attached weapons (`mixamorig:RightHand`) and world-scale compensation.
- **4 Upgradeable Weapon Tiers**:
  1. `Pulse Blade` — Glowing energy sword
  2. `Plasma Rifle` — Rapid-fire rifle with dual fins and scope
  3. `Ion Cannon` — Heavy gauntlet blaster with energized coils
  4. `Starbreaker Hammer` — Mythic solar warhammer with nova rings
- **Superhero Combat & Movement**:
  - **Double Jump & Sky Jump Pads** + **Superhero Ground Slam** when landing from high altitude
  - **Primary Attack** (`J` / `F` / double-click / `Attack` button) with smart forward targeting
  - **Ultra Nova Blast** (`U` / `Ultra` button) dealing massive AoE shockwave damage
  - **Flowing Superhero Cape**, neon team halo rings, hit flashes, screen shake, and WebAudio SFX
- **144 × 144 m Open-World Arena**: Cyber towers, neon pillars, grand north portal gate, jump pads, collectible spinning Energy Crystals, **Day / Sunset / Night** lighting, and mobile-optimized **Fog & Render Distance** presets (`Mobile Fast`, `Balanced`, `Ultra`).
- **Squads, Enemies & NPC Dialogues**: Recruit up to 5 autonomous allied heroes, fight patrolling Rogue Bots, switch control to any squad member (`Tab`), and talk to **Commander Nova** or allies (`E` / `Talk` button) for quests and combat tips.
- **Live CI / Software Update Watcher**: Polls `version.json` and public GitHub Actions status on `main`; displays a **Reload** toast whenever a newer green CI build is live.
- **Strict CSP & Zero External CDNs**: Self-hosted Three.js modules (`vendor/three/`) and GLB assets (`assets/models/`). Zero inline scripts, zero inline styles, zero `.innerHTML` XSS sinks.

## Controls

| Action | Desktop | Mobile |
| --- | --- | --- |
| Move | `WASD` / Arrow keys | Virtual Joystick |
| Sprint | `Shift` | `Sprint` button |
| Jump / Double Jump | `Space` | `Jump` button |
| Attack | `J` / `F` / Double-Click | `Attack` button |
| Ultra Nova Blast | `U` | `Ultra` button |
| Talk to NPC | `E` | `Talk (E)` button |
| Switch Camera Mode | `C` | `Menu → Camera` |
| Switch Squad Hero | `Tab` | `Menu → Next Human` |

## Automated Testing

Run the pure game-logic unit test suite with Node.js:

```bash
node --test tests/game-logic.test.mjs
```

## Project Structure

- `index.html` — Strict-CSP HTML5 shell with Main Menu, Hero HUD, drawers, dialogue card, and update toast
- `css/styles.css` — Mobile-first neon superhero UI with Z-index isolation (`Canvas: 1`, `HUD: 100`, `Buttons: 101`)
- `js/config.js` — World bounds, graphics presets, weapon tiers, upgrades, characters, and dialogues
- `js/logic.js` — Pure unit-testable XP, stats, collision, and CI update logic
- `js/weapons.js` — Detailed procedural 3D weapon builders and superhero cape
- `js/world.js` — Open-world arena, towers, jump pads, crystals, fog, and lighting presets
- `js/character.js` — GLB loader, scale-compensated weapon attachment, physics, and team AI
- `js/audio.js` — Procedural WebAudio synthesizer for combat/UI SFX
- `js/updater.js` — Public `version.json` and GitHub Actions CI green status checker
- `js/main.js` — Render loop, projectiles, Ultra shockwaves, quest loop, and UI controller
- `tests/game-logic.test.mjs` — Automated Node.js unit tests
- `version.json` — Build metadata used by the update watcher
- `legacy/shortcut-builder.html` — Archived previous version of the site
