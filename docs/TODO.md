# Solaris Arena 3D — Project TODO & Audit

## Completed (v7.8.0 — Full Social & Clan System)

- [x] Add `isPublic: true | false` toggle in `js/profile.js`, `#online-drawer`, and Manager Bot (private users excluded from public `data/leaderboard.json`)
- [x] Add `friendAction` (`request`, `accept`, `decline`, `remove`, max 50 friends) with symmetric updates in `scripts/manager-bot.mjs` and Friends UI + **Invite to P2P**
- [x] Add full `clanAction` (`create`, `join`, `leave`, `update`, `kick`, `postMessage`) with open/code join modes, SHA-256 + `crypto.timingSafeEqual` `inviteCodeHash` verification, `clanTier` (`Bronze`→`Mythic`), and 20-message persistent clan board
- [x] Add hybrid Clan Chat: rate-limited live P2P `chat` packets in `js/p2p-protocol.js` / `js/multiplayer.js` + persistent `clan.messages` board
- [x] Show `[CLAN]` tag in 3D HUD player label (TDZ-safe) and AI Clan War bots
- [x] Expand test suite to **60/60** and stamp all internal ES module imports with `?v=7.8.0`

## Completed (v7.7.0 — Online System Phase 3, Phase 4 & Issue Onboarding)

- [x] Add English Issue Tracker Onboarding (`.github/ISSUE_TEMPLATE/{config,bug_report,feature_request,data_storage_notice}.yml`) with `blank_issues_enabled: false`
- [x] Upgrade `scripts/manager-bot.mjs` & `.github/workflows/game-manager-bot.yml` with `classifyIssue()`, structured `[ManagerBot]` logging, onboarding reply + `needs-type` label + close & lock for untyped issues
- [x] **Phase 3**: Create `js/onlineData.js` with strict cache-busting (`?t=` + `cache: 'no-store'`), error recovery, and `getClanWarRoster()` for top-5 AI Clan Wars
- [x] **Phase 3**: Wire **Online** HUD button & `#online-drawer` (Profile, `SA3D-XXXXXXXX` ID, Sync Score / Profile link, Solo Leaderboard, Clan Rankings, AI Clan War) into `index.html` and `js/main.js`, gated strictly by `onlineOpen` in `isSimulationActive()`
- [x] **Phase 4**: Create lean, zero-CDN `js/multiplayer.js` with `?clan=` / `?room=` auto-join, rate limiting, packet allowlisting, and pluggable WebRTC transport hook (documented exact CSP `wss://` relay rules in `docs/MULTIPLAYER_P2P_2026.md`)
- [x] Expand automated tests to **56/56** and stamp all internal ES module imports with `?v=7.7.0`

## Completed (v7.6.4 — Online System Phase 1 & Phase 2)

- [x] **Phase 1**: Extend `js/profile.js` with persistent `SA3D-XXXXXXXX` `userId` generator/validator, `clanId` validator, `createUserRecord`, `loadOrCreateLocalUserProfile`, and `buildGitHubSyncUrl`
- [x] **Phase 1**: Create clean empty v1 schemas in `data/users.json`, `data/clans.json`, and `data/leaderboard.json`
- [x] **Phase 2**: Implement `scripts/manager-bot.mjs` (strict JSON allowlist, payload byte caps, anti-cheat bounds, single-sync score-jump guard, deduplication by `userId`, automatic clan aggregation & empty-clan cleanup, Top-100 solo / Top-50 clan leaderboard builder, GitHub Issue comment/label/close automation)
- [x] **Phase 2**: Add env-isolated `.github/workflows/game-manager-bot.yml` (least-privilege `contents: write` / `issues: write`, zero shell interpolation of untrusted issue bodies)
- [x] Add `tests/manager-bot.test.mjs` and wire it into `npm test` (53/53 total tests)
- [x] Stamp all internal ES module imports and `index.html` with `?v=7.6.4`

## Completed (v7.6.3)

- [x] Research verified 2026 browser P2P hosting options (Trystero, PeerJS broker limits, `@metered-ca/realtime` + Open Relay TURN, Cloudflare Durable Objects Free Plan) in `docs/MULTIPLAYER_P2P_2026.md`
- [x] Add organized documentation hub (`docs/README.md`) and prioritized roadmap (`docs/FEATURES_ROADMAP.md`)
- [x] Update `README.md` and `AGENTS.md` indexes and CSP documentation (`blob:` for GLB textures)
- [x] Add CSP-safe `js/profile.js` (nickname sanitization, player tag formatting, unambiguous room codes)
- [x] Add transport-agnostic `js/p2p-protocol.js` (packet allowlist, per-peer rate limiter, bounded snapshot encoding & interpolation)
- [x] Add automated unit test **#48** verifying profile, P2P protocol, rate limiter, and docs hub integrity
- [x] Stamp all internal ES module imports and `index.html` with `?v=7.6.3`

## Completed (v7.6.2)

- [x] Add `blob:` to `index.html` CSP `connect-src` so embedded `GLTFLoader` GLB textures load cleanly in Firefox/Chrome
- [x] Disable `OrbitControls` while PC Pointer Lock is active (`controls.enabled = !locked` + capture `pointerdown` guard) to stop `InvalidStateError` spam at `OrbitControls.js:1122`
- [x] Persist & restore `normalBodyguardCount`, `bodyguardMasteryLevel`, `autoFeedPet`, and `squadVehicleCharges` across `js/storage.js` and `js/main.js` (including boot respawn of both Rocket and Elite Normal bodyguards)
- [x] Reserve bodyguard slots synchronously (`_pendingGuardSlots`) to eliminate the concurrent `Guard #1` async spawn race
- [x] Add automated **Save-Schema Parity** test (#47) enforcing that every default save key is serialized, sanitized, and restored across reloads
- [x] Stamp all internal ES module imports and `index.html` with `?v=7.6.2`

## Completed (v7.3.0)

- [x] Fix **duplicate `maxHp: 260` bug** in `js/world.js` that silently overwrote `25,000,000,000` tower HP on map changes
- [x] Fix **40+ entity lag pileup** seen in screenshot: dispose & splice dead enemy meshes immediately, cap live enemies strictly at `MAX_ENEMIES = 12`, and guarantee minimum 3 live enemies
- [x] Enforce strict **7-ally team cap (`MAX_SQUAD_ALLIES = 7`)** on both squad recruiting and Daemon infection
- [x] Rebalance **Daemon spread chance** (`14%–42%`) and raise **Bodyguard base cost to 2,500 Shards** (`2.4x` scaling)
- [x] Add **Multi-Boss waves** (`bossCount`: 1 at Wave 3, 2 at Wave 6, 3 at Wave 9+) featuring the **Giant Rocket Mech** with dual shoulder missile pods
- [x] Add **PC Pointer Lock** (`requestPointerLock()` on canvas click; `Esc` releases automatically)
- [x] Stamp all 22 internal ES module imports and `index.html` with `?v=7.3.0`

## Completed (v7.2.0)

- [x] Hide underlying humanoid **T-pose** mesh on **`DEMON EYE`** boss — now displays only the giant glowing floating eye sphere + golden ring
- [x] Add **Unit-to-Unit Soft Separation** (`separateCharacterPair` / pairwise push pass) so heroes, allies, bodyguards, and enemies never walk inside each other
- [x] Restrict **Ally / Bodyguard Ults** to fire **only when enemies are within 22 m**
- [x] Add **Variable Daemon Spread Probability** (`computeDaemonSpreadChance`) on both shots and **guaranteed time-bomb explosions**
- [x] Add **Dynamic Enemy Power Scaling** (`computeScaledEnemyStats`): enemy HP, damage, and weapon tiers scale directly with player level, weapon tier, and upgrade power
- [x] Stamp all 22 internal ES module imports and `index.html` with `?v=7.2.0`

## Completed (v7.1.0)

- [x] Fix **`Daemon Soulreaper`** so hits **infect & convert regular enemies WITHOUT instant-killing them** (`infectWithDaemon`) — they fight former allies, spread the curse on hit, get drained for HP without dying early, and trigger a **12.5m Super Explosion** that chain-infects nearby bots
- [x] Add **Daemon Ultra Nova Blast** infection effect on regular enemies
- [x] Add **Daemon Vehicle Possession** (`ArenaVehicle.setDaemonMode`): vehicles shift to crimson Daemon colors and **autonomously hunt & infect enemies** when exited while holding the Daemon weapon
- [x] Raise **`Daemon Soulreaper`** price to **`500,000 Shards`** (still gated behind defeating **Demon Eye**) and grant **1.75x income multiplier** (`computeMoneyGain`)
- [x] Stamp all 22 internal ES module imports and `index.html` with `?v=7.1.0`

## Completed (v7.0.0)

- [x] Raise **Tower HP to 25 Billion** (`25,000,000,000 HP` in `js/world.js`) — truly unbreakable by one-shots
- [x] Add **Full Vehicle Save Persistence (`ownedVehicles`)** + `demonEyeDefeated`, `missileAutoHoming`, `aimLockMode`, `missileShellTier`, `hiredAllies` in `js/storage.js` & `js/main.js`
- [x] Add **Enemy-Avoiding Respawn** (`findSafeSpawnAwayFromEnemies`) so players never respawn inside an enemy pile
- [x] Grant **Fresh Shield on Resume from Pause** (`wasSimActive` edge detection)
- [x] Add **PC vs Mobile UI Auto-Detection** (`.is-desktop` hides virtual joystick on PC while keeping desktop hints)
- [x] Add **Missile Shell Shop (`MISSILE_SHELLS`)**, **Auto-Homing Toggle**, and **Aim-Lock Mode (`Lowest HP` vs `Closest`)**
- [x] **Super Jump / Ground Slam destroys incoming enemy projectiles** within 9 m
- [x] Add **Mobile Red Enemy Pointer Arrow** (`#enemy-pointer`) and **Red Damage Vision Flash** (`#damage-vignette`)
- [x] Upgrade **Mega Boss**: jumps & leaps toward hero; defeating Mega Boss spawns **Phase 2: Flying `DEMON EYE`**, unlocking **200,000-Shard `Daemon Soulreaper`**
- [x] Add **Every-5-Upgrades Hero Level Gate** (`canPurchaseUpgradeLevel`), **Level-Up Reward Shards**, and **Paid Escalating Team Hiring** (`computeTeamHireCost`)
- [x] Stamp all 22 internal ES module imports and `index.html` with `?v=7.0.0`

## Completed (v6.0.0)

- [x] Fix roof **Turret Rotation** (`ArenaVehicle.aimTurretAt`) + automatic crew-piloted firing when repaired & upgraded
- [x] Fix **Dead-State Combat Guard** (cannot fire missiles/attack/toggle vehicle while dead)
- [x] Fix **Spawning Trapped** (`findSafeSpawnPosition` used on initial spawn, respawn, and Reset)
- [x] Raise **Tower HP** (`25,000 HP` siege structures instead of fragile 260 HP)
- [x] Add **Unique Fixed Missile Target Locking** (`assignDistinctMissileTargets`: 1 missile per distinct enemy while available) + Sky Jet 4-missile volleys
- [x] Add **Wall-Avoidance Steering** inside `HumanCharacter.updateAi`
- [x] Raise `MAX_SQUAD_ALLIES = 12` + **Ally & Enemy Ults**
- [x] Add **Bodyguard Rocket Bots** (expensive escalating cost, safe 6.8 m / 9.2 m ring orbit, rockets, **healing aura**, **damage share**)
- [x] Add **OP Weapons**: Tier 5 *Void Sovereign* & Tier 6 *Daemon Soulreaper* (**lifesteal + non-boss mind-control until explosion**)
- [x] Add **Healing Factor**, **Lucky Charm** (2x crits + bonus shards), **Money Bonus Charm** (+25% Shards/lvl), and **Shield bar visually above HP**
- [x] Overhaul **Upgrade Drawer UI/UX**: live **Search bar (`#upgrade-search`)** + collapsible **`<details>` accordion sections**
- [x] Stamp all 22 internal ES module imports and `index.html` with `?v=6.0.0`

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

## v7.3.1 — TDZ Boot Crash Fix & Deep Static Bug Audit
- [x] Fix fatal `ReferenceError: can't access lexical declaration 'dom' before initialization` (`js/main.js:70`) by moving desktop pointer-lock listeners below `dom` and `state` declarations
- [x] Prevent `HumanCharacter.dispose()` from disposing shared GLTF `geometry` and `m.map` textures across cloned bots and hero
- [x] Remove & dispose final wave-ending enemy corpses cleanly in `handleEnemyDefeated()` and decrement `state.activeIndex` when `deadIdx < state.activeIndex`
- [x] Snapshot `state.characters` (`[...state.characters]`) inside Ultra Blast AoE loop so enemy removal never skips targets
- [x] Dispose destroyed enemy projectile geometries/materials on Ground Slam and initialize `_spawningCheck: false` on `state`
- [x] Update stale Demon Eye unlock banner from `(200K)` to `(500K)` to match `Daemon Soulreaper` cost
- [x] Add automated regression tests for top-level TDZ checks, `dom.*`/HTML ID integrity, safe GLTF disposal, `activeIndex` splicing, and banner consistency

## v7.3.2 — Pointer-Lock Camera Look & Full Pause Freeze
- [x] Add `mousemove` spherical camera orbit handler using `e.movementX`/`e.movementY` when PC Pointer Lock is active
- [x] Auto-call `document.exitPointerLock()` whenever simulation pauses (Menu, Upgrades, or Dialogue)
- [x] Include `menuOpen` in `isSimulationActive()` so opening the Control/Settings drawer pauses everything
- [x] Add `sfx.setPaused()` to suspend WebAudio `AudioContext` and block new or delayed sound effects while paused
- [x] Freeze `world.update()` during gameplay pause and wrap respawn/spawn `setTimeout` callbacks in `scheduleWhenActive()`

## v7.4.0 — Main-Menu Pause, Respawn & Crew Restore, Bomber Fleet, Double-Tab Hero & Auto-Feed Pets
- [x] Add `mainMenuOpen` to `isSimulationActive()` so opening `#main-menu` fully pauses combat, AI, timers, and audio
- [x] Make 3s Spawn Shield 100% impenetrable across daemon chain explosions and vehicle hits
- [x] Unify hero respawn via `respawnHeroAndRestoreCrew()` (safe spot, exits vehicle, restores all downed crew & bodyguards with 2 lives + fresh shields)
- [x] Cap wave `bossCount` at max 2 and prevent duplicate alive `DEMON EYE` bosses
- [x] Add double-`Tab` shortcut (`returnToPrimaryHero()`) to instantly return to your primary player hero
- [x] Fix vehicle exit position using `clampVehicleSpawnPosition()`, smooth vehicle camera follow, and explicit `occupant` lock
- [x] Make Medkit (`btnBuyHeal`) heal all allies & bodyguards with green pulse rings and visual cyan damage-share rings
- [x] Add **Giant Bomber + 4 Escort Jets Airstrike** (15,000 Shards) and **Pet Auto-Feed** toggle (250 Shards)

## v7.5.0 — 12-Bodyguard System (6 Rocket + 6 Elite), +1.2% Power/Guard & Prestige Mastery
- [x] Expand Bodyguard Shop to **6 Rocket Bodyguards** (outer 11.4m ring) + **6 Elite Normal Bodyguards** (inner 7.8m ring) = **12 total**
- [x] Add `+1.2%` Hero Power bonus per active bodyguard (`+14.4%` at 12/12 base)
- [x] Share Spawn Shield immunity (`state.spawnShieldTimer > 0`) with all 12 bodyguards
- [x] Unlock brutally expensive **Bodyguard Mastery** (`120,000 * 2.35^lvl` Shards) when both 6/6 tracks are maxed
- [x] Document architecture and scaling formulas in `docs/BODYGUARDS.md`

## v7.6.0 — Daemon Infection Fix, Pet Shop CSS Parity, Auto-Fire/Auto-Rocket & Mobile Vehicle Cap
- [x] Decouple `infectWithDaemon()` from `countByTeam('ally')` using `countInfectedUnits()` (max 6) so bodyguards never block infection; reset attack cooldown immediately
- [x] Fix Pet Shop & Airstrike button classes to canonical `upgrade-info`/`upgrade-name`/`upgrade-desc`/`upgrade-buy-btn` styling
- [x] Add **Auto-Fire** (Hero Attack `>= 10`) and **Auto-Rocket** (Missile `>= 10`)
- [x] Add `squadVehicleCharges` (100 reserves, repairable only at 0) and mobile-safe active vehicle cap (`2` mobile / `4` desktop) with explode/despawn cleanup
- [x] Tighten `docs/RULES.md` with CSS Class Parity, Non-Conflated Team Counting, and Mobile Entity Cap rules

## v7.6.1 — Vehicle Pilot Visibility & Jet Destruction Camera Reset
- [x] Keep hero mesh hidden (`ch.root.visible`) every frame while piloting a vehicle instead of resetting to `true` in AI loop
- [x] Reset `controls.target` and `camera.position` cleanly behind the hero on vehicle exit or jet destruction
