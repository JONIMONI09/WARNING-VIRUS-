# Solaris Arena 3D — Project TODO & Audit

## Completed (v4.0.0)

- [x] Fix infinite Reload & Continue update toast loop (`compareSemver` + `sessionStorage` reload guard + `?v=4.0.0` cache-busting)
- [x] Fix weapon hand orientation in `Soldier.glb` and `Xbot.glb` (`handSocket` flipped `+X` rotation so barrels point forward instead of down)
- [x] Add escalating Wave system (`computeWaveConfig`) with scaling enemy count, HP, damage, and **Titan Boss every 3rd wave**
- [x] Add smart enemy missile attacks at Wave 2+ and Boss missile salvos
- [x] Add player **Homing Missile Salvo** (`R` key or HUD button)
- [x] Add **Destructible Collapsing Towers** (bullets/missiles/Ultra destroy towers, clear colliders, trigger shockwaves + Shards)
- [x] Add **Vehicles (`js/vehicles.js`)**: buyable **Vanguard Rover** and **Solaris Sky Jet** with **visual damage, mobility degradation (damaged/disabled), repair, and individual part durability upgrades**
- [x] Add **Crew Upgrades** (escalating infinite cost boosting squad & vehicle effectiveness)
- [x] Add **Bulletproof Armor** damage reduction, **Regenerating Energy Shield** bar, collectible **Medkits**, and shop **Buy Medkit** button
- [x] Add **3 Selectable Maps**: Solaris Plaza, Volcanic Foundry, Arctic Citadel
- [x] Add **Persistent Browser Save (`localStorage`)**, **JSON Export/Import**, **Graceful Partial Recovery**, and **64 KB safety cap**
- [x] Full PC controls (`WASD`, `Space`, `Left Click`/`F`, `R`, `Q`/`U`, `V`, `1-4`, `B`, `Tab`, `Esc`) + mobile touch HUD

## Next Phase (Backlog)

- [ ] Add floating 3D damage numbers & hit combo streak counter
- [ ] Add 2D `<canvas>` minimap showing allies, bots, boss, vehicles, medkits, and towers
- [ ] Add turret AI auto-fire for parked owned vehicles with crew assigned
- [ ] Add dedicated melee slash arc trail mesh for Pulse Blade and Starbreaker Hammer
