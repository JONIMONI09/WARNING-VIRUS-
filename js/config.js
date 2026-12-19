export const ARENA_HALF_SIZE = 72;
export const PLAYER_RADIUS = 0.6;
export const GRAVITY = 24;
export const BASE_JUMP_VELOCITY = 10.2;
export const BASE_WALK_SPEED = 4.6;
export const BASE_RUN_SPEED = 9.2;
export const TURN_SPEED = 13.0;
export const MAX_SQUAD_ALLIES = 12;
export const MAX_ENEMIES = 12;
export const MAX_ACTIVE_CRYSTALS = 12;
export const SPAWN_SHIELD_DURATION = 3.0;

export const REPO_SLUG = 'JONIMONI09/solaris-arena-3d';
export const APP_VERSION = '7.2.0';
export const APP_BUILD_TIMESTAMP = '2026-12-19T15:30:00Z';

export const GRAPHICS_PRESETS = {
  low: {
    label: 'Mobile Fast',
    far: 95,
    fogNear: 28,
    fogFar: 82,
    pixelRatioCap: 1.25,
    shadows: false,
  },
  balanced: {
    label: 'Balanced',
    far: 135,
    fogNear: 40,
    fogFar: 118,
    pixelRatioCap: 1.75,
    shadows: true,
  },
  high: {
    label: 'Ultra',
    far: 190,
    fogNear: 58,
    fogFar: 165,
    pixelRatioCap: 2,
    shadows: true,
  },
};

export const WEAPON_TIERS = [
  {
    id: 'pulse_blade',
    tier: 1,
    name: 'Pulse Blade',
    cost: 0,
    damage: 22,
    range: 20,
    cooldown: 0.34,
    projectileSpeed: 28,
    color: 0x38bdf8,
    accent: 0xe0f2fe,
    description: 'Swift energy sword that fires crescent plasma waves.',
  },
  {
    id: 'plasma_rifle',
    tier: 2,
    name: 'Plasma Rifle',
    cost: 80,
    damage: 34,
    range: 34,
    cooldown: 0.24,
    projectileSpeed: 40,
    color: 0x22c55e,
    accent: 0xbbf7d0,
    description: 'Rapid-fire rifle with dual cooling fins and high velocity bolts.',
  },
  {
    id: 'ion_cannon',
    tier: 3,
    name: 'Ion Cannon',
    cost: 180,
    damage: 54,
    range: 40,
    cooldown: 0.30,
    projectileSpeed: 46,
    color: 0xa855f7,
    accent: 0xf3e8ff,
    description: 'Supercharged gauntlet blaster firing heavy piercing ion orbs.',
  },
  {
    id: 'starbreaker',
    tier: 4,
    name: 'Starbreaker Hammer',
    cost: 320,
    damage: 88,
    range: 44,
    cooldown: 0.38,
    projectileSpeed: 50,
    color: 0xfbbf24,
    accent: 0xfef3c7,
    description: 'Mythic solar warhammer unleashing explosive golden nova waves.',
  },
  {
    id: 'void_sovereign',
    tier: 5,
    name: 'Void Sovereign',
    cost: 950,
    damage: 145,
    range: 48,
    cooldown: 0.24,
    projectileSpeed: 58,
    color: 0x6366f1,
    accent: 0xe0e7ff,
    description: 'Hyper-charged astral railgun tearing through armor and squads.',
  },
  {
    id: 'daemon_reaper',
    tier: 6,
    name: 'Daemon Soulreaper',
    cost: 500000,
    requiresDemonEye: true,
    incomeMultiplier: 1.75,
    damage: 210,
    range: 52,
    cooldown: 0.22,
    projectileSpeed: 62,
    color: 0xe11d48,
    accent: 0xfecdd3,
    lifesteal: 0.28,
    mindControl: true,
    description: 'OP relic (500K): infects enemies to fight & spread the curse, drains HP without instant kills until a massive Super Explosion, possesses exited vehicles, and gives 1.75x income.',
  },
];

export const STAT_UPGRADES = [
  {
    id: 'attack',
    name: 'Hero Power',
    baseCost: 45,
    costStep: 35,
    maxLevel: 99,
    bonusText: '+18% Damage',
  },
  {
    id: 'jump',
    name: 'Super Jump',
    baseCost: 40,
    costStep: 30,
    maxLevel: 99,
    bonusText: '+12% Jump Height',
  },
  {
    id: 'speed',
    name: 'Hyper Speed',
    baseCost: 40,
    costStep: 30,
    maxLevel: 99,
    bonusText: '+10% Move Speed',
  },
  {
    id: 'vitality',
    name: 'Armor Core',
    baseCost: 45,
    costStep: 35,
    maxLevel: 99,
    bonusText: '+30 Max HP & Full Heal',
  },
  {
    id: 'armor',
    name: 'Bulletproof Armor',
    baseCost: 55,
    costStep: 45,
    maxLevel: 99,
    bonusText: '+6% Damage Reduction',
  },
  {
    id: 'shield',
    name: 'Energy Shield',
    baseCost: 60,
    costStep: 50,
    maxLevel: 99,
    bonusText: '+35 Max Shield & Regen',
  },
  {
    id: 'missile',
    name: 'Missile Launcher',
    baseCost: 75,
    costStep: 60,
    maxLevel: 99,
    bonusText: '+18% Homing Missile DMG',
  },
  {
    id: 'healFactor',
    name: 'Healing Factor',
    baseCost: 85,
    costStep: 70,
    maxLevel: 99,
    bonusText: '+4 HP/s Passive Regen',
  },
  {
    id: 'luckyCharm',
    name: 'Lucky Charm',
    baseCost: 110,
    costStep: 90,
    maxLevel: 50,
    bonusText: '+5% Crit (2x DMG) & Bonus Shards',
  },
  {
    id: 'moneyBonus',
    name: 'Money Bonus Charm',
    baseCost: 140,
    costStep: 110,
    maxLevel: 50,
    bonusText: '+25% Shards Earned',
  },
];

export const CHARACTER_CATALOG = {
  soldier: {
    id: 'soldier',
    label: 'Vanguard',
    url: 'assets/models/Soldier.glb',
    height: 1.84,
    forwardOffset: Math.PI,
    // mixamorig:RightHand fingers extend along local +Y
    handSocket: {
      offset: [0.0, 7.6, 2.2],
      rotation: [1.55, 0.08, -0.05],
    },
    clips: {
      idle: 'Idle',
      walk: 'Walk',
      run: 'Run',
    },
    emotes: [
      { key: 'Idle', label: 'Idle' },
      { key: 'Walk', label: 'Walk' },
      { key: 'Run', label: 'Run' },
      { key: 'TPose', label: 'Hero Pose' },
    ],
  },
  xbot: {
    id: 'xbot',
    label: 'Cyber-X',
    url: 'assets/models/Xbot.glb',
    height: 1.82,
    forwardOffset: 0,
    // mixamorig:RightHand fingers extend along local -X
    handSocket: {
      offset: [-6.2, 0.2, 1.6],
      rotation: [0.08, -1.52, 0.12],
    },
    clips: {
      idle: 'idle',
      walk: 'walk',
      run: 'run',
    },
    emotes: [
      { key: 'idle', label: 'Idle' },
      { key: 'walk', label: 'Walk' },
      { key: 'run', label: 'Run' },
      { key: 'agree', label: 'Agree' },
      { key: 'headShake', label: 'Head Shake' },
      { key: 'sneak_pose', label: 'Stealth' },
      { key: 'sad_pose', label: 'Focus' },
    ],
  },
};

export const DIALOGUE_LINES = {
  mentor: [
    {
      speaker: 'Commander Nova',
      text: 'Welcome to Solaris Plaza, Hero! Rogue Bots seized the outer crystal towers.',
      tip: 'Use Attack (J / Click) and build Energy to unleash your Ultra Shockwave (U).',
    },
    {
      speaker: 'Commander Nova',
      text: 'Green Jump Pads launch you high into the sky. Press Space again mid-air for a Double Jump!',
      tip: 'Landing from high altitude triggers a Superhero Ground Slam that damages nearby bots.',
    },
    {
      speaker: 'Commander Nova',
      text: 'Collect glowing Energy Crystals and defeat Rogue Bots to earn Shards and upgrade your weapon!',
      tip: 'Open Upgrades anytime to unlock the Plasma Rifle, Ion Cannon, and Starbreaker Hammer.',
    },
  ],
  ally: [
    {
      speaker: 'Squad Ally',
      text: 'Got your back, Captain! Moving into formation and locking targets.',
      tip: 'Press Tab or use Next Human to switch control directly to any squad member.',
    },
    {
      speaker: 'Squad Ally',
      text: 'Ultra energy levels look huge. Wait for a group of bots and trigger the blast!',
      tip: 'Recruit up to 5 friendly heroes inside the Squad panel.',
    },
  ],
};

export const MAP_CATALOG = [
  {
    id: 'solaris',
    name: 'Solaris Plaza',
    sky: 0x38bdf8,
    fog: 0x7dd3fc,
    groundTint: 0xffffff,
    accent: 0x38bdf8,
    towerAccent: '#38bdf8',
    hemiTop: 0xf0f9ff,
    hemiBot: 0x475569,
    dirColor: 0xfffbeb,
  },
  {
    id: 'volcanic',
    name: 'Volcanic Foundry',
    sky: 0x7c2d12,
    fog: 0x9a3412,
    groundTint: 0xfdba74,
    accent: 0xf97316,
    towerAccent: '#f97316',
    hemiTop: 0xffedd5,
    hemiBot: 0x451a03,
    dirColor: 0xfef08a,
  },
  {
    id: 'arctic',
    name: 'Arctic Citadel',
    sky: 0x0c4a6e,
    fog: 0xbae6fd,
    groundTint: 0xe0f2fe,
    accent: 0x22d3ee,
    towerAccent: '#22d3ee',
    hemiTop: 0xffffff,
    hemiBot: 0x334155,
    dirColor: 0xe0f2fe,
  },
];

export const VEHICLE_SHOP = [
  { id: 'rover', name: 'Vanguard Rover', cost: 160, desc: 'Armored 4x4 with turret. Vulnerable engine & wheels.' },
  { id: 'jet', name: 'Solaris Sky Jet', cost: 340, desc: 'Fast flying fighter jet with twin cannons.' },
];

export const STORY_CHAPTERS = [
  {
    id: 'move',
    title: 'Chapter 1: Awakening',
    prompt: 'Move across Solaris Plaza using WASD or the joystick.',
    rewardShards: 30,
  },
  {
    id: 'shoot',
    title: 'Chapter 2: First Strike',
    prompt: 'Fire your weapon at the outer grid (Left Click / F).',
    rewardShards: 35,
  },
  {
    id: 'missile',
    title: 'Chapter 3: Missile Barrage',
    prompt: 'Launch a Homing Missile Salvo (press R or tap Missiles).',
    rewardShards: 45,
  },
  {
    id: 'jump',
    title: 'Chapter 4: Sky Launch',
    prompt: 'Press Space to jump (or step onto a green Jump Pad).',
    rewardShards: 40,
  },
  {
    id: 'pet',
    title: 'Chapter 5: Mech Companion',
    prompt: 'Open Shop (B) and recruit or feed your Bolt-9 Mech Pet!',
    rewardShards: 60,
  },
  {
    id: 'combat',
    title: 'Chapter 6: Defend the Plaza',
    prompt: 'Defeat 3 Rogue Bots to unlock full war escalation & Mega Bosses.',
    rewardShards: 120,
  },
];

export const MISSILE_SHELLS = [
  { id: 'standard', tier: 1, name: 'Standard Warhead', cost: 0, speed: 28, dmgMult: 1.0, radius: 1.1, desc: 'Balanced tracking rocket.' },
  { id: 'hyper', tier: 2, name: 'Hyper-Velocity Shell', cost: 280, speed: 44, dmgMult: 1.35, radius: 1.4, desc: '+57% rocket speed and +35% damage.' },
  { id: 'cluster', tier: 3, name: 'Cluster Breaker Shell', cost: 750, speed: 50, dmgMult: 1.75, radius: 2.2, desc: 'Fast heavy shell with wide blast impact.' },
  { id: 'nova', tier: 4, name: 'Solar Nova Warhead', cost: 1850, speed: 60, dmgMult: 2.4, radius: 3.0, desc: 'Ultra-fast mythic missile warhead.' },
];
