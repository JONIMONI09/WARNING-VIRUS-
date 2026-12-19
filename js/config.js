export const ARENA_HALF_SIZE = 72;
export const PLAYER_RADIUS = 0.6;
export const GRAVITY = 24;
export const BASE_JUMP_VELOCITY = 10.2;
export const BASE_WALK_SPEED = 4.6;
export const BASE_RUN_SPEED = 9.2;
export const TURN_SPEED = 13.0;
export const MAX_SQUAD_ALLIES = 5;
export const MAX_ENEMIES = 6;
export const MAX_ACTIVE_CRYSTALS = 12;

export const REPO_SLUG = 'JONIMONI09/solaris-arena-3d';
export const APP_VERSION = '3.1.0';
export const APP_BUILD_TIMESTAMP = '2026-12-19T13:24:00Z';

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
];

export const STAT_UPGRADES = [
  {
    id: 'attack',
    name: 'Hero Power',
    baseCost: 45,
    costStep: 35,
    maxLevel: 6,
    bonusText: '+18% Damage',
  },
  {
    id: 'jump',
    name: 'Super Jump',
    baseCost: 40,
    costStep: 30,
    maxLevel: 5,
    bonusText: '+12% Jump Height',
  },
  {
    id: 'speed',
    name: 'Hyper Speed',
    baseCost: 40,
    costStep: 30,
    maxLevel: 5,
    bonusText: '+10% Move Speed',
  },
  {
    id: 'vitality',
    name: 'Armor Core',
    baseCost: 45,
    costStep: 35,
    maxLevel: 6,
    bonusText: '+30 Max HP & Full Heal',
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
      offset: [0.0, 8.2, 1.4],
      rotation: [-1.42, 0.08, -0.06],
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
      offset: [-6.4, -0.6, 1.0],
      rotation: [0.05, 1.52, -0.15],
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
