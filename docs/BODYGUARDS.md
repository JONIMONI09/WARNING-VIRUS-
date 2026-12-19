# Bodyguard Squad System (6 Rocket + 6 Elite = 12 Total)

## Overview
Solaris Arena 3D supports a full 12-unit personal bodyguard formation split into two non-crowding concentric rings around the player hero:

- **Rocket Bodyguards (`6/6`)**: Outer ring (`11.4 m` on foot, `13.0 m` in vehicles). Armed with `ion_cannon` and homing missile salvos.
- **Elite Normal Bodyguards (`6/6`)**: Inner ring (`7.8 m` on foot, `9.4 m` in vehicles). Armed with high-power `void_sovereign` weapons.

## Shared Buffs & Survivability
Every active bodyguard grants stacked squad bonuses computed by `computeBodyguardBenefit(count, masteryLevel)`:

- **Hero Power Bonus**: `+1.2%` per active bodyguard (`+14.4%` at 12/12 base), increasing by `+0.5%` per guard for each **Bodyguard Mastery** level.
- **Damage Sharing**: Absorbs up to `82%` of incoming hero damage across nearby guards with cyan shield-deflect ring VFX.
- **Passive Healing**: Continuous HP regeneration aura scaled by guard count and Mastery level.
- **Spawn Shield Sharing**: While `state.spawnShieldTimer > 0`, **all 12 bodyguards** share full damage immunity.
- **2+ Lives & Shield**: Every bodyguard starts with `2` lives (`2 + masteryLevel`) and personal rechargeable shields restored by Medkits and hero respawns.

## Prestige Mastery Upgrade
Once **both** `Rocket Bodyguards (6/6)` and `Elite Bodyguards (6/6)` are maxed (`12/12`), **Bodyguard Mastery** unlocks in the shop with brutal exponential scaling:

- Formula: `round(120,000 * 2.35 ^ masteryLevel)` Shards.
- Grants all 12 guards `+1 Life`, `+120 Shield`, `+220 max HP`, stronger passive healing, and `+0.5%` additional Power per guard.
