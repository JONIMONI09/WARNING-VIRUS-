# Solaris Arena 3D — Project TODO & Audit

## Completed

- [x] Rename repository from legacy name to `JONIMONI09/solaris-arena-3d`
- [x] Enforce 100% English across code, UI, comments, README, tests, and `docs/`
- [x] Fix background gameplay bug (`isSimulationActive` pauses AI, shooting, damage, and Ultra charge during Main Menu, Upgrades, and Dialogue)
- [x] Add root `AGENTS.md` plus `docs/RULES.md`, `docs/ARCHITECTURE.md`, and `docs/TESTING.md`
- [x] Expand unit tests to 11 passing checks (`npm test`)
- [x] Implement self-hosted Three.js (`vendor/three/`) and rigged GLB assets (`Soldier.glb`, `Xbot.glb`) with strict CSP
- [x] Fix Mixamo `SkinnedMesh` frustum culling (`frustumCulled = false`) and `SRGBColorSpace` texture color space
- [x] Build procedural PBR `<canvas>` textures (`js/textures.js`): sunlit hex-tile plaza, lit cyber skyscraper facades, armor pillars, hero cape emblem, and sky dome gradients
- [x] Give Vanguard (`Soldier.glb`) vibrant colored armor tinting + glowing cyan visor (`vanguard_visor`) instead of flat monochrome gray
- [x] Fix right-hand weapon grip angles so Pulse Blade, Plasma Rifle, Ion Cannon, and Starbreaker Hammer sit cleanly in `mixamorig:RightHand`
- [x] Upgrade superhero cape with tapered billowing cloth wave, emblem texture, and gold clasps
- [x] Add stylized plaza trees and glowing streetlights for rich open-world atmosphere

## Next Phase (Backlog)

- [ ] Add dedicated weapon attack swing animation clip blending for melee tiers
- [ ] Add floating 3D damage numbers and combo counter
- [ ] Add wave-based Boss Enemy with unique arena telegraph attacks
- [ ] Add `localStorage` save persistence for Level, Shards, unlocked weapons, and upgrades
- [ ] Add 2D `<canvas>` minimap showing allies, Rogue Bots, crystals, and Commander Nova
