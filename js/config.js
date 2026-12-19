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
    label: 'Soldat',
    url: 'assets/models/Soldier.glb',
    height: 1.82,
    forwardOffset: Math.PI,
    clips: {
      idle: 'Idle',
      walk: 'Walk',
      run: 'Run',
    },
    emotes: [
      { key: 'Idle', label: 'Stehen' },
      { key: 'Walk', label: 'Gehen' },
      { key: 'Run', label: 'Rennen' },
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
      { key: 'idle', label: 'Stehen' },
      { key: 'walk', label: 'Gehen' },
      { key: 'run', label: 'Rennen' },
      { key: 'agree', label: 'Nicken' },
      { key: 'headShake', label: 'Kopfschütteln' },
      { key: 'sneak_pose', label: 'Schleichen' },
      { key: 'sad_pose', label: 'Traurig' },
    ],
  },
};
