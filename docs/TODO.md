# Solaris Arena 3D — Project TODO & Audit

## Completed (v5.2.0)

- [x] Add **Vehicle Ramming Physics** (`computeVehicleRamOutcome`): ramming smaller bots deals speed-scaled damage and **launches them flying** (`HumanCharacter.launch()` with gravity & tumble spin)
- [x] Add **Wall / Pillar / Tower / Boss Impact Damage** to vehicles at speed with recoil sparks, shake, and wreck ejection
- [x] Increase enemy density (`MAX_ENEMIES = 12`, faster wave scaling)
- [x] Upgrade **Mega Titan Boss** into a multi-attack state machine: **Minion Summon**, **5-Missile Barrage**, and **Telegraphed Giant Orbital Missile** with expanding ground landing ring countdown
- [x] Add **3-Second Respawn Spawn Protection Shield** (`SPAWN_SHIELD_DURATION = 3.0`) with glowing cyan energy bubble, HUD countdown, and full damage immunity
- [x] Stamp all 22 internal ES module imports and `index.html` with `?v=5.2.0`

## Completed (v5.1.0)

- [x] Fix fatal ES module stale-cache `SyntaxError` (`STORY_CHAPTERS` missing from cached `js/config.js`) by stamping all 22 internal `from './*.js'` imports with `?v=5.1.0`
- [x] Add automated regression test ensuring every internal ES module import and `index.html` asset carries `?v=<APP_VERSION>`
- [x] Fix vehicles spawning outside the arena (`clampVehicleSpawnPosition`) and enforce `ARENA_HALF_SIZE - 4` driving bounds
- [x] Add vehicle **Despawn / Call** lifecycle in shop + automatic despawn when parked > 44 m away from hero
- [x] Add structured English console logger (`js/logger.js`) with ISO timestamps, 200-entry ring buffer (`window.__APP_DEBUG__.getLogs()`), and global error/rejection handlers
- [x] Guarantee `#loading-overlay` closes in `init()` `finally` block so the game never hangs indefinitely on errors

## Completed (v5.0.0)

- [x] Fix bogus lingering save-recovery red banner on reload (`buildSaveEnvelope` in `saveResumeState()` + `silentLegacy: true` for internal session resume)
- [x] Add rigged **Mechanical Pet (`Bolt-9`)** using `assets/models/RobotExpressive.glb` (14 rigged animations, auto-follow, auto-attack, energy drain, fatigue `Sitting` alert at `<= 15%`, Feed Pet food recharge, and escalating upgrades)
- [x] Add **6-Chapter Interactive Story Tutorial (`STORY_CHAPTERS`)** with live objective banner, Shard rewards, Skip button, and persistent `storyStep` save field
- [x] Escalate enemy firepower, weapon tiers by wave (`plasma_rifle` -> `ion_cannon` -> `starbreaker`), and upgrade wave 3/6/9 boss into **Mega Titan Boss** (2.05x scale, 1.45x boss HP, triple missile barrages)
- [x] Extend save schema sanitization & unit tests for `petOwned`, `petLevel`, `petEnergy`, `storyStep`, and `silentLegacy`

## Completed (v4.0.0)

- [x] Fix infinite Reload & Continue update toast loop (`compareSemver` + `sessionStorage` reload guard + `?v=4.0.0` cache-busting)
- [x] Fix weapon hand orientation in `Soldier.glb` and `Xbot.glb` (`handSocket` flipped `+X` rotation so barrels point forward instead of down)
- [x] Add escalating Wave system (`computeWaveConfig`) with scaling enemy count, HP, damage, and Boss every 3rd wave
- [x] Add smart enemy missile attacks at Wave 2+ and Boss missile salvos
- [x] Add player **Homing Missile Salvo** (`R` key or HUD button)
- [x] Add **Destructible Collapsing Towers** (bullets/missiles/Ultra destroy towers, clear colliders, trigger shockwaves + Shards)
- [x] Add **Vehicles (`js/vehicles.js`)**: buyable **Vanguard Rover** and **Solaris Sky Jet** with visual damage, mobility degradation, repair, and part durability upgrades
- [x] Add **Crew Upgrades** (escalating infinite cost boosting squad & vehicle effectiveness)
- [x] Add **Bulletproof Armor**, **Regenerating Energy Shield** bar, collectible **Medkits**, and **Buy Medkit** button
- [x] Add **3 Selectable Maps**: Solaris Plaza, Volcanic Foundry, Arctic Citadel
- [x] Add **Persistent Browser Save (`localStorage`)**, **JSON Export/Import**, **Graceful Partial Recovery**, and **64 KB safety cap**
- [x] Full PC controls (`WASD`, `Space`, `Left Click`/`F`, `R`, `Q`/`U`, `V`, `1-4`, `B`, `Tab`, `Esc`) + mobile touch HUD

## Next Phase (Backlog)

- [ ] Add floating 3D damage numbers & hit combo streak counter
- [ ] Add 2D `<canvas>` minimap showing allies, bots, boss, vehicles, medkits, and towers
- [ ] Add turret AI auto-fire for parked owned vehicles with crew assigned
- [ ] Add dedicated melee slash arc trail mesh for Pulse Blade and Starbreaker Hammer
