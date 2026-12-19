export const ARENA_HALF_SIZE = 28;
export const PLAYER_RADIUS = 0.55;
export const GRAVITY = 22;
export const JUMP_VELOCITY = 8.4;
export const WALK_SPEED = 3.2;
export const RUN_SPEED = 6.8;
export const TURN_SPEED = 11.5;

export const CHARACTER_CATALOG = {
  soldier: {
    id: 'soldier',
    label: 'Soldier',
    url: 'assets/models/Soldier.glb',
    height: 1.82,
    forwardOffset: Math.PI,
    clips: {
      idle: 'Idle',
      walk: 'Walk',
      run: 'Run',
    },
    emotes: [
      { key: 'Idle', label: 'Idle' },
      { key: 'Walk', label: 'Walk' },
      { key: 'Run', label: 'Run' },
      { key: 'TPose', label: 'T-Pose' },
    ],
  },
  xbot: {
    id: 'xbot',
    label: 'X-Bot',
    url: 'assets/models/Xbot.glb',
    height: 1.8,
    forwardOffset: 0,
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
      { key: 'sneak_pose', label: 'Sneak' },
      { key: 'sad_pose', label: 'Sad' },
    ],
  },
};
