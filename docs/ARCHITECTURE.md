# Architecture Overview

## Module Map

| File | Responsibility |
| --- | --- |
| `index.html` | Strict-CSP HTML5 shell, Main Menu, Hero HUD, Drawers, Dialogue Card, Update Toast |
| `css/styles.css` | Neon superhero mobile-first stylesheet with strict Z-index isolation |
| `js/config.js` | Arena dimensions, graphics presets, weapon tiers, upgrades, characters, dialogues, `REPO_SLUG` |
| `js/logic.js` | Pure deterministic game rules (XP, stats, collisions, pause gating, damage eligibility, CI comparator) |
| `js/weapons.js` | Multi-part procedural 3D weapon meshes and superhero cape |
| `js/world.js` | 144 × 144 m open-world arena, cyber towers, portal gate, jump pads, crystals, fog & lighting |
| `js/character.js` | GLB loader, SkinnedMesh fix (`frustumCulled = false`, `SRGBColorSpace`), bone-attached weapons, AI |
| `js/input.js` | Unified keyboard + pointer-event virtual joystick & combat action queue |
| `js/audio.js` | Zero-dependency synthesized WebAudio SFX |
| `js/updater.js` | Polls same-origin `version.json` and public GitHub Actions CI status on `main` |
| `js/main.js` | Engine loop, simulation pause gate, projectiles, Ultra Nova shockwaves, quest state, UI bindings |
| `tests/game-logic.test.mjs` | Automated Node.js unit test suite |

## Rigged GLB Scale & Mesh Contracts

- `assets/models/Soldier.glb` (`vanguard_Mesh`, `vanguard_visor`) contains 2 embedded textures and uses Mixamo centimeter coordinates (`node0_scale: 0.01`, raw height `183.22`).
- `assets/models/Xbot.glb` (`Mesh`, `Mesh.001`) uses meter coordinates (`raw height: 1.809`).
- Both models share the bone name `mixamorig:RightHand`. Weapon attachment reads `bone.getWorldScale()` and applies `1 / scale` so all 4 weapon tiers match real-world meter proportions on both skeletons.

## Simulation Loop & Pause Gate

Every frame evaluates `isSimulationActive({ started, upgradeOpen, dialogueOpen })`:

- **Paused (`false`)**: Gameplay timers, AI combat, projectiles, damage, crystal pickups, and passive Ultra recharge do **not** run. Only idle hero showcase animation, soft turntable orbit (when on Main Menu), world ambient rotation, and rendering execute.
- **Active (`true`)**: Full player physics, double jump, jump pads, ground slam, team AI, projectiles, hit detection, XP/Shard rewards, and quest updates execute.

## v6.0.0 Subsystems

- `js/logger.js`: Structured English console logger with ISO-8601 timestamps, 200-entry ring buffer (`window.__APP_DEBUG__.getLogs()`), and global error/rejection hooks.
- `js/pets.js`: Rigged `RobotExpressive.glb` mechanical pet (`Bolt-9`) with auto-follow, auto-attack, energy drain, fatigue alerts, food recharge, and upgrades.
- `js/vehicles.js`: `Vanguard Rover` (rotating roof turret via `aimTurretAt`, wheel spin, crew auto-fire) and `Solaris Sky Jet` (4-rocket distinct-target barrage) with speed-scaled ramming damage and wall/boss recoil.
- **Cache-Busting Guarantee**: Every internal `from './*.js?v=<APP_VERSION>'` import across `js/*.js` is verified by `tests/game-logic.test.mjs` so browsers can never mix stale cached modules across updates.
