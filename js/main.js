import * as THREE from '../vendor/three/three.module.js';
import { OrbitControls } from '../vendor/three/OrbitControls.js';
import {
  APP_VERSION,
  ARENA_HALF_SIZE,
  CHARACTER_CATALOG,
  DIALOGUE_LINES,
  GRAPHICS_PRESETS,
  MAX_ENEMIES,
  MAP_CATALOG,
  MAX_SQUAD_ALLIES,
  MISSILE_SHELLS,
  SPAWN_SHIELD_DURATION,
  STAT_UPGRADES,
  STORY_CHAPTERS,
  VEHICLE_SHOP,
  WEAPON_TIERS,
} from './config.js?v=7.9.0';
import {
  applyXpGain,
  assignDistinctMissileTargets,
  canRepairSquadVehicles,
  canUnitDamage,
  getMaxActiveVehicles,
  clampVehicleSpawnPosition,
  computeBodyguardBenefit,
  computeBodyguardMasteryCost,
  computeDaemonSpreadChance,
  computeMoneyGain,
  computeScaledEnemyStats,
  computeArmorMitigation,
  computeEscalatingCost,
  computeHeroStats,
  computeMaxShield,
  computeVehicleRamOutcome,
  canPurchaseUpgradeLevel,
  computeTeamHireCost,
  findSafeSpawnAwayFromEnemies,
  findSafeSpawnPosition,
  pickAimLockTarget,
  computeWaveConfig,
  getUpgradeCost,
  isProjectileBlockedByWorld,
  isSimulationActive,
  shouldTriggerGroundSlam,
  xpForLevel,
} from './logic.js?v=7.9.0';
import { buildWorld } from './world.js?v=7.9.0';
import { HumanCharacter } from './character.js?v=7.9.0';
import { ArenaVehicle } from './vehicles.js?v=7.9.0';
import { installGlobalErrorLogging, logger } from './logger.js?v=7.9.0';
import { MechanicalPet } from './pets.js?v=7.9.0';
import { InputController } from './input.js?v=7.9.0';
import { sfx } from './audio.js?v=7.9.0';
import {
  USER_PROFILE_STORAGE_KEY,
  buildGitHubSyncUrl,
  createUserRecord,
  loadOrCreateLocalUserProfile,
  sanitizeNickname,
  validateClanId,
  validateUserId,
} from './profile.js?v=7.9.0';
import { fetchOnlineData, getClanMessages, getClanWarRoster, getFriendSummaries } from './onlineData.js?v=7.9.0';
import { createMultiplayerSession, parseRoomFromSearch } from './multiplayer.js?v=7.9.0';
import { UpdateWatcher, reloadWithCacheBust } from './updater.js?v=7.9.0';
import {
  MAX_IMPORT_BYTES,
  buildSaveEnvelope,
  clearBrowserSave,
  exportSaveAsJsonFile,
  loadGameFromBrowser,
  sanitizeAndMigrateSave,
  saveGameToBrowser,
} from './storage.js?v=7.9.0';

installGlobalErrorLogging();
const isDesktopClient = typeof window !== 'undefined'
  && window.matchMedia
  && window.matchMedia('(hover: hover) and (pointer: fine)').matches
  && (navigator.maxTouchPoints || 0) === 0;
if (typeof document !== 'undefined' && isDesktopClient) {
  document.body.classList.add('is-desktop');
}
logger.info('Boot', `Starting Solaris Arena v${APP_VERSION}`, { isDesktopClient });

const dom = {
  canvas: document.getElementById('scene-canvas'),
  mainMenu: document.getElementById('main-menu'),
  menuCiBadge: document.getElementById('menu-ci-badge'),
  menuPickSoldier: document.getElementById('menu-pick-soldier'),
  menuPickXbot: document.getElementById('menu-pick-xbot'),
  btnPlayGame: document.getElementById('btn-play-game'),
  btnMenuUpgrades: document.getElementById('btn-menu-upgrades'),
  btnMenuSquad: document.getElementById('btn-menu-squad'),
  btnMenuGraphics: document.getElementById('btn-menu-graphics'),
  loadingOverlay: document.getElementById('loading-overlay'),
  loadingTitle: document.getElementById('loading-title'),
  loadingDetail: document.getElementById('loading-detail'),
  updateToast: document.getElementById('update-toast'),
  updateToastText: document.getElementById('update-toast-text'),
  btnUpdateReload: document.getElementById('btn-update-reload'),
  btnUpdateDismiss: document.getElementById('btn-update-dismiss'),
  storyBanner: document.getElementById('story-banner'),
  storyTitle: document.getElementById('story-title'),
  storyPrompt: document.getElementById('story-prompt'),
  btnStorySkip: document.getElementById('btn-story-skip'),
  petShopList: document.getElementById('pet-shop-list'),
  upgradeSearch: document.getElementById('upgrade-search'),
  bodyguardShopList: document.getElementById('bodyguard-shop-list'),
  missileShopList: document.getElementById('missile-shop-list'),
  btnAutoHoming: document.getElementById('btn-auto-homing'),
  btnAimLock: document.getElementById('btn-aim-lock'),
  damageVignette: document.getElementById('damage-vignette'),
  enemyPointer: document.getElementById('enemy-pointer'),
  btnFeedPet: document.getElementById('btn-action-feed-pet'),
  eventBanner: document.getElementById('event-banner'),
  errorBanner: document.getElementById('error-banner'),
  errorText: document.getElementById('error-text'),
  errorClose: document.getElementById('btn-error-close'),
  hudLevel: document.getElementById('hud-level'),
  hudShards: document.getElementById('hud-shards'),
  hudWave: document.getElementById('hud-wave'),
  hudP2pPill: document.getElementById('hud-p2p-pill'),
  hudQuest: document.getElementById('hud-quest'),
  activeCharLabel: document.getElementById('active-char-label'),
  barHp: document.getElementById('bar-hp'),
  barShield: document.getElementById('bar-shield'),
  barXp: document.getElementById('bar-xp'),
  barUltra: document.getElementById('bar-ultra'),
  vehicleShopList: document.getElementById('vehicle-shop-list'),
  mapList: document.getElementById('map-list'),
  btnBuyHeal: document.getElementById('btn-buy-heal'),
  btnMissile: document.getElementById('btn-action-missile'),
  btnVehicle: document.getElementById('btn-action-vehicle'),
  btnOpenOnline: document.getElementById('btn-open-online'),
  btnCloseOnline: document.getElementById('btn-close-online'),
  onlineDrawer: document.getElementById('online-drawer'),
  onlineUserId: document.getElementById('online-user-id'),
  inputOnlineUsername: document.getElementById('input-online-username'),
  inputOnlineClan: document.getElementById('input-online-clan'),
  btnOnlineSave: document.getElementById('btn-online-save'),
  linkOnlineSync: document.getElementById('link-online-sync'),
  btnOnlineRefresh: document.getElementById('btn-online-refresh'),
  onlineStatus: document.getElementById('online-status'),
  inputP2pRoom: document.getElementById('input-p2p-room'),
  btnP2pJoin: document.getElementById('btn-p2p-join'),
  btnP2pLeave: document.getElementById('btn-p2p-leave'),
  p2pStatus: document.getElementById('p2p-status'),
  onlineSoloList: document.getElementById('online-solo-list'),
  toggleOnlinePublic: document.getElementById('toggle-online-public'),
  inputFriendId: document.getElementById('input-friend-id'),
  linkFriendAdd: document.getElementById('link-friend-add'),
  onlineFriendsList: document.getElementById('online-friends-list'),
  onlineMyClanInfo: document.getElementById('online-my-clan-info'),
  inputClanBoardMsg: document.getElementById('input-clan-board-msg'),
  linkClanPost: document.getElementById('link-clan-post'),
  btnP2pChatSend: document.getElementById('btn-p2p-chat-send'),
  onlineClanMessages: document.getElementById('online-clan-messages'),
  onlineClanList: document.getElementById('online-clan-list'),
  btnOpenUpgrades: document.getElementById('btn-open-upgrades'),
  btnCloseUpgrades: document.getElementById('btn-close-upgrades'),
  btnToggleMenu: document.getElementById('btn-toggle-menu'),
  drawer: document.getElementById('control-drawer'),
  upgradeDrawer: document.getElementById('upgrade-drawer'),
  weaponList: document.getElementById('weapon-list'),
  statUpgradeList: document.getElementById('stat-upgrade-list'),
  btnSoldier: document.getElementById('btn-char-soldier'),
  btnXbot: document.getElementById('btn-char-xbot'),
  btnSpawnAlly: document.getElementById('btn-spawn-ally'),
  btnSpawnEnemy: document.getElementById('btn-spawn-enemy'),
  btnSwitchNpc: document.getElementById('btn-switch-npc'),
  squadStatus: document.getElementById('squad-status'),
  emoteButtons: document.getElementById('emote-buttons'),
  btnCameraMode: document.getElementById('btn-camera-mode'),
  btnLighting: document.getElementById('btn-lighting'),
  btnGraphics: document.getElementById('btn-graphics'),
  btnMute: document.getElementById('btn-mute'),
  btnOpenMainMenu: document.getElementById('btn-open-main-menu'),
  btnReset: document.getElementById('btn-reset'),
  ciStatusText: document.getElementById('ci-status-text'),
  btnCheckUpdate: document.getElementById('btn-check-update'),
  btnSaveNow: document.getElementById('btn-save-now'),
  btnExportSave: document.getElementById('btn-export-save'),
  btnImportSave: document.getElementById('btn-import-save'),
  btnDeleteSave: document.getElementById('btn-delete-save'),
  inputImportFile: document.getElementById('input-import-file'),
  saveStatusText: document.getElementById('save-status-text'),
  dialogueCard: document.getElementById('dialogue-card'),
  dialogueSpeaker: document.getElementById('dialogue-speaker'),
  dialogueText: document.getElementById('dialogue-text'),
  dialogueTip: document.getElementById('dialogue-tip'),
  btnDialogueNext: document.getElementById('btn-dialogue-next'),
  btnDialogueClose: document.getElementById('btn-dialogue-close'),
  joystickBase: document.getElementById('joystick-base'),
  joystickStick: document.getElementById('joystick-stick'),
  btnSprint: document.getElementById('btn-action-sprint'),
  btnJump: document.getElementById('btn-action-jump'),
  btnAttack: document.getElementById('btn-action-attack'),
  btnUltra: document.getElementById('btn-action-ultra'),
  btnTalk: document.getElementById('btn-action-talk'),
};

function showError(msg) {
  logger.error('UI', msg);
  dom.errorText.textContent = msg;
  dom.errorBanner.classList.remove('hidden');
}

function hideError() {
  dom.errorBanner.classList.add('hidden');
}

let eventBannerTimer = null;
function showEventBanner(text) {
  dom.eventBanner.textContent = text;
  dom.eventBanner.classList.remove('hidden');
  if (eventBannerTimer) window.clearTimeout(eventBannerTimer);
  eventBannerTimer = window.setTimeout(() => {
    dom.eventBanner.classList.add('hidden');
  }, 2200);
}

// Renderer & scene
const renderer = new THREE.WebGLRenderer({
  canvas: dom.canvas,
  antialias: true,
  powerPreference: 'high-performance',
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(
  55,
  window.innerWidth / window.innerHeight,
  0.1,
  135
);
camera.position.set(0, 5.2, 10.5);

const controls = new OrbitControls(camera, dom.canvas);
controls.enableDamping = true;
controls.dampingFactor = 0.08;
controls.minDistance = 3.0;
controls.maxDistance = 28;
controls.maxPolarAngle = Math.PI * 0.485;
controls.target.set(0, 1.4, 0);

const world = buildWorld(scene, camera, renderer);

// Game state
const state = {
  characters: [],
  activeIndex: 0,
  followCamera: true,
  started: false,
  selectedHeroKey: 'soldier',
  level: 1,
  xp: 0,
  shards: 60,
  ultraEnergy: 45,
  weaponTier: 1,
  unlockedWeapons: new Set([1]),
  upgrades: { attack: 0, jump: 0, speed: 0, vitality: 0 },
  botsDefeated: 0,
  crystalsCollected: 0,
  questStage: 0,
  wave: 1,
  waveKills: 0,
  crewLevel: 0,
  bodyguardCount: 0,
  normalBodyguardCount: 0,
  bodyguardMasteryLevel: 0,
  bodyguards: [],
  shield: 0,
  shieldRegenDelay: 0,
  spawnShieldTimer: SPAWN_SHIELD_DURATION,
  vehicleRamCooldown: 0,
  orbitalStrikes: [],
  demonEyeDefeated: false,
  missileAutoHoming: true,
  aimLockMode: 'lowest_hp',
  missileShellTier: 1,
  hiredAllies: 1,
  pendingVehicles: [],
  redVisionTimer: 0,
  wasSimActive: false,
  missileCooldown: 0,
  vehicles: [],
  activeVehicle: null,
  nearbyVehicle: null,
  pet: null,
  petOwned: false,
  petLevel: 1,
  petEnergy: 100,
  storyStep: 0,
  storyMoved: false,
  storyShot: false,
  storyMissile: false,
  storyJumped: false,
  storyPetDone: false,
  storyStartKills: 0,
  npcCounter: 0,
  screenShake: 0,
  lastTargetPos: new THREE.Vector3(),
  dialoguePool: null,
  dialogueIndex: 0,
  nearbyTalkTarget: null,
  projectiles: [],
  effects: [],
  lightingCycle: ['day', 'sunset', 'night'],
  lightingIdx: 0,
  graphicsCycle: ['low', 'balanced', 'high'],
  graphicsIdx: 1,
  primaryHero: null,
  lastTabTime: 0,
  autoFeedPet: false,
  airstrikes: [],
  petCount: 1,
  squadVehicleCharges: 100,
  autoFireCooldown: 0,
  _spawningCheck: false,
};

function isSimCurrentlyActive() {
  return isSimulationActive({
    started: state.started,
    upgradeOpen: !dom.upgradeDrawer.classList.contains('hidden'),
    dialogueOpen: !dom.dialogueCard.classList.contains('hidden'),
    menuOpen: !dom.drawer.classList.contains('hidden'),
    mainMenuOpen: !dom.mainMenu.classList.contains('hidden'),
    onlineOpen: Boolean(dom.onlineDrawer && !dom.onlineDrawer.classList.contains('hidden')),
  });
}

function scheduleWhenActive(fn, delayMs) {
  const run = () => {
    if (!isSimCurrentlyActive()) {
      window.setTimeout(run, 250);
      return;
    }
    fn();
  };
  window.setTimeout(run, delayMs);
}

const _pointerLockSpherical = new THREE.Spherical();
const _pointerLockOffset = new THREE.Vector3();

if (typeof document !== 'undefined' && isDesktopClient && dom.canvas) {
  dom.canvas.addEventListener('click', () => {
    if (isSimCurrentlyActive() && document.pointerLockElement !== dom.canvas && dom.mainMenu.classList.contains('hidden')) {
      try { dom.canvas.requestPointerLock(); } catch { /* ignore */ }
    }
  });
  document.addEventListener('mousemove', (e) => {
    if (document.pointerLockElement !== dom.canvas || !isSimCurrentlyActive()) return;
    _pointerLockOffset.copy(camera.position).sub(controls.target);
    _pointerLockSpherical.setFromVector3(_pointerLockOffset);
    _pointerLockSpherical.theta -= (e.movementX || 0) * 0.0028;
    _pointerLockSpherical.phi = THREE.MathUtils.clamp(
      _pointerLockSpherical.phi - (e.movementY || 0) * 0.0024,
      0.18,
      Math.PI * 0.485
    );
    _pointerLockOffset.setFromSpherical(_pointerLockSpherical);
    camera.position.copy(controls.target).add(_pointerLockOffset);
    controls.update();
  });
  dom.canvas.addEventListener('pointerdown', (e) => {
    if (document.pointerLockElement === dom.canvas) {
      e.stopPropagation();
    }
  }, true);
  document.addEventListener('pointerlockchange', () => {
    const locked = document.pointerLockElement === dom.canvas;
    controls.enabled = !locked;
    logger.debug('Input', locked ? 'Mouse pointer locked' : 'Mouse pointer released (Esc)');
  });
}

const camForward = new THREE.Vector3();
const camRight = new THREE.Vector3();
const worldUp = new THREE.Vector3(0, 1, 0);
const desiredTarget = new THREE.Vector3();
const deltaTarget = new THREE.Vector3();

function getHero() {
  return state.characters[state.activeIndex] || null;
}

function isDaemonActive() {
  return state.weaponTier === 6 || state.unlockedWeapons.has(6);
}

function countInfectedUnits() {
  return state.characters.filter((c) => c.alive && c.daemonInfected).length;
}

function infectWithDaemon(target) {
  if (!target || !target.alive || target.isBoss || target.team === 'hero' || target.team === 'mentor') return false;
  if (target.daemonInfected) return false;
  if (countInfectedUnits() >= 6) return false;
  target.team = 'ally';
  target.daemonInfected = true;
  target.charmedTimer = 10.0;
  target.aiAttackCooldown = 0;
  target.attackCooldown = 0;
  target.hp = Math.max(target.hp, Math.round(target.maxHp * 0.9));
  spawnShockwaveRing(target.position.x, 0.22, target.position.z, 0xe11d48, 4.2, 0.42);
  spawnBurst(target.position.x, 1.2, target.position.z, 0xe11d48, 12, 8);
  logger.info('Daemon', `Infected ${target.name} — attacking former allies immediately`);
  return true;
}

function getHeroStats() {
  const base = computeHeroStats(state.level, state.upgrades, state.weaponTier);
  const activeBg = state.bodyguards.filter((bg) => bg.alive).length;
  const ben = computeBodyguardBenefit(activeBg, state.bodyguardMasteryLevel || 0);
  if (ben.powerBonusRatio > 0) {
    base.damage = Math.round(base.damage * (1 + ben.powerBonusRatio));
    base.ultraDamage = Math.round(base.ultraDamage * (1 + ben.powerBonusRatio));
  }
  return base;
}

function countByTeam(team) {
  return state.characters.filter((c) => c.alive && c.team === team).length;
}

function spawnBurst(x, y, z, colorHex, count = 14, speed = 10) {
  const geo = new THREE.OctahedronGeometry(0.18, 0);
  const mat = new THREE.MeshBasicMaterial({ color: colorHex });
  for (let i = 0; i < count; i++) {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y, z);
    const angle = Math.random() * Math.PI * 2;
    const elev = (Math.random() - 0.15) * 1.1;
    const spd = speed * (0.4 + Math.random() * 0.7);
    scene.add(mesh);
    state.effects.push({
      type: 'spark',
      mesh,
      vx: Math.cos(angle) * spd,
      vy: Math.max(1.2, elev * spd),
      vz: Math.sin(angle) * spd,
      life: 0.45 + Math.random() * 0.28,
      maxLife: 0.7,
    });
  }
}

function spawnShockwaveRing(x, y, z, colorHex, maxScale = 12, duration = 0.48) {
  const mesh = new THREE.Mesh(
    new THREE.RingGeometry(0.6, 1.05, 48),
    new THREE.MeshBasicMaterial({
      color: colorHex,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.92,
    })
  );
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.set(x, y, z);
  scene.add(mesh);
  state.effects.push({
    type: 'ring',
    mesh,
    maxScale,
    life: duration,
    maxLife: duration,
  });
}

const tmpMuzzle = new THREE.Vector3();
const muzzleLight = new THREE.PointLight(0x38bdf8, 0, 10, 2);
scene.add(muzzleLight);

const spawnShieldBubble = new THREE.Mesh(
  new THREE.SphereGeometry(1.45, 22, 18),
  new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.24,
    wireframe: false,
    depthWrite: false,
  })
);
spawnShieldBubble.visible = false;
scene.add(spawnShieldBubble);
let muzzleLightTimer = 0;

function buildProjectileGroup(tier, colorHex, isEnemy) {
  const group = new THREE.Group();
  const coreMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const glowMat = new THREE.MeshBasicMaterial({
    color: colorHex,
    transparent: true,
    opacity: 0.78,
  });

  if (!isEnemy && tier === 1) {
    // Crescent plasma wave for Pulse Blade
    const core = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.1, 0.24), coreMat);
    const aura = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.18, 0.42), glowMat);
    group.add(aura, core);
  } else if (!isEnemy && tier === 3) {
    // Heavy piercing Ion Orb
    const core = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 12), coreMat);
    const aura = new THREE.Mesh(new THREE.SphereGeometry(0.42, 12, 12), glowMat);
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.48, 0.05, 8, 18),
      glowMat
    );
    group.add(aura, core, ring);
  } else if (!isEnemy && tier >= 4) {
    // Solar Nova Hammer wave
    const core = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.22, 0.42), coreMat);
    const aura = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.36, 0.65), glowMat);
    group.add(aura, core);
  } else {
    // High-velocity elongated plasma tracer bolt (Rifle / Bots)
    const core = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.95, 8), coreMat);
    core.rotation.x = Math.PI / 2;
    const aura = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.1, 1.32, 8), glowMat);
    aura.rotation.x = Math.PI / 2;
    group.add(aura, core);
  }
  return group;
}

function spawnMuzzleFlash(pos, colorHex) {
  const flash = new THREE.Mesh(
    new THREE.SphereGeometry(0.26, 8, 8),
    new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.95,
    })
  );
  flash.position.copy(pos);
  scene.add(flash);
  state.effects.push({
    type: 'ring',
    mesh: flash,
    maxScale: 2.2,
    life: 0.09,
    maxLife: 0.09,
  });
  muzzleLight.color.setHex(colorHex);
  muzzleLight.position.copy(pos);
  muzzleLight.intensity = 4.2;
  muzzleLightTimer = 0.075;
}

function fireProjectile(shooter, dirX, dirZ, isHeroShot = false) {
  const stats = getHeroStats();
  const isEnemy = shooter.team === 'enemy';
  const tier = isHeroShot ? stats.weapon.tier : 2;
  const color = isEnemy ? 0xf43f5e : isHeroShot ? stats.weapon.color : 0x22c55e;
  const speed = isEnemy ? Math.min(36, 24 + state.wave * 1.6) : isHeroShot ? stats.weapon.projectileSpeed : 30;
  const totalUpgrades = Object.values(state.upgrades || {}).reduce((acc, v) => acc + (Number(v) || 0), 0);
  const scaledEnemy = computeScaledEnemyStats(state.wave, state.level, state.weaponTier, totalUpgrades);
  const baseEnemyDmg = scaledEnemy.damage;
  const damage = isEnemy ? (shooter.isBoss ? Math.round(baseEnemyDmg * 1.85) : baseEnemyDmg) : isHeroShot ? stats.damage : 16;

  shooter.getMuzzleWorldPosition(tmpMuzzle);
  // Keep vertical shot height readable in TPS plane
  const spawnY = Math.max(0.85, Math.min(2.1, tmpMuzzle.y));
  tmpMuzzle.y = spawnY;

  const mesh = buildProjectileGroup(tier, color, isEnemy);
  mesh.position.set(tmpMuzzle.x, spawnY, tmpMuzzle.z);
  mesh.rotation.y = Math.atan2(dirX, dirZ);
  scene.add(mesh);

  spawnMuzzleFlash(tmpMuzzle, color);

  state.projectiles.push({
    mesh,
    team: shooter.team,
    fromHero: isHeroShot,
    isDaemonShot: (isHeroShot && state.weaponTier === 6) || Boolean(shooter.daemonInfected),
    vx: dirX * speed,
    vz: dirZ * speed,
    damage,
    color,
    life: 1.65,
  });

  if (isHeroShot) {
    state.storyShot = true;
    shooter.triggerAttackRecoil();
    state.screenShake = Math.max(state.screenShake, tier >= 3 ? 0.22 : 0.09);
    sfx.playAttack(stats.weapon.tier);
  }
}

function grantXpAndShards(xpAmount, shardAmount) {
  const adjustedShards = computeMoneyGain(
    shardAmount,
    state.upgrades.moneyBonus || 0,
    state.upgrades.luckyCharm || 0,
    Math.random(),
    isDaemonActive()
  );
  state.shards += adjustedShards;
  const res = applyXpGain(state.level, state.xp, xpAmount);
  state.level = res.level;
  state.xp = res.xp;

  if (res.leveledUp > 0) {
    const hero = getHero();
    const stats = getHeroStats();
    if (hero) {
      hero.setMaxHp(stats.maxHp, true);
      spawnShockwaveRing(hero.position.x, 0.12, hero.position.z, 0xfbbf24, 10, 0.65);
      spawnBurst(hero.position.x, 1.5, hero.position.z, 0xfbbf24, 22, 12);
    }
    sfx.playLevelUp();
    const bonusShards = 60 + state.level * 35;
    state.shards += bonusShards;
    showEventBanner(`LEVEL ${state.level}! +${bonusShards} SHARDS & UNLOCKS!`);
  }
  updateHud();
  scheduleAutoSave();
}

function updateQuestDisplay() {
  if (state.questStage === 0) {
    dom.hudQuest.textContent = `Defeat Bots (${Math.min(3, state.botsDefeated)}/3)`;
    if (state.botsDefeated >= 3) {
      state.questStage = 1;
      grantXpAndShards(90, 80);
      showEventBanner('QUEST CLEAR! +80 Shards');
    }
  } else if (state.questStage === 1) {
    dom.hudQuest.textContent = `Collect Crystals (${Math.min(5, state.crystalsCollected)}/5)`;
    if (state.crystalsCollected >= 5) {
      state.questStage = 2;
      grantXpAndShards(120, 120);
      showEventBanner('CRYSTAL MASTER! +120 Shards');
    }
  } else if (state.questStage === 2) {
    dom.hudQuest.textContent = `Reach Hero Level 3 (Lv.${state.level})`;
    if (state.level >= 3) {
      state.questStage = 3;
      grantXpAndShards(150, 150);
      showEventBanner('SUPERHERO ASCENDED! +150 Shards');
    }
  } else {
    dom.hudQuest.textContent = `Open-World Hero · ${state.botsDefeated} KOs`;
  }
}


function damageHeroWithArmorAndShield(hero, rawDamage, fromX, fromZ) {
  if (state.spawnShieldTimer > 0) {
    spawnShockwaveRing(hero.position.x, hero.position.y + 0.9, hero.position.z, 0x38bdf8, 2.6, 0.22);
    return false;
  }
  // Bodyguards absorb a share of incoming damage when nearby with visual shield-deflect rings
  const nearbyGuards = state.bodyguards.filter(
    (bg) => bg.alive && Math.hypot(bg.position.x - hero.position.x, bg.position.z - hero.position.z) < 14
  );
  const bgBenefit = computeBodyguardBenefit(nearbyGuards.length);
  const sharedRaw = bgBenefit.damageShareRatio > 0 ? rawDamage * (1 - bgBenefit.damageShareRatio) : rawDamage;
  if (nearbyGuards.length > 0 && bgBenefit.damageShareRatio > 0) {
    const perGuard = Math.max(1, Math.round((rawDamage * bgBenefit.damageShareRatio) / nearbyGuards.length));
    spawnShockwaveRing(hero.position.x, hero.position.y + 0.6, hero.position.z, 0x22d3ee, 2.4, 0.25);
    for (const bg of nearbyGuards) {
      if ((bg.bgShield || 0) > 0) {
        const absorbed = Math.min(bg.bgShield, perGuard);
        bg.bgShield -= absorbed;
        const rem = perGuard - absorbed;
        spawnShockwaveRing(bg.position.x, bg.position.y + 0.8, bg.position.z, 0x38bdf8, 1.8, 0.22);
        if (rem > 0) bg.takeDamage(rem, fromX, fromZ);
      } else {
        const died = bg.takeDamage(perGuard, fromX, fromZ);
        if (died && (bg.bgLives || 0) > 1) {
          bg.bgLives -= 1;
          bg.resetPose(bg.position.x + 1.2, bg.position.z + 1.2);
          bg.bgShield = bg.bgMaxShield || 80;
          showEventBanner('BODYGUARD EXTRA LIFE ACTIVATED!');
        }
      }
    }
  }
  const mitigation = computeArmorMitigation(state.upgrades.armor || 0);
  let dmg = Math.max(1, Math.round(sharedRaw * (1 - mitigation)));
  state.shieldRegenDelay = 3.2;
  if (state.shield > 0) {
    const absorbed = Math.min(state.shield, dmg);
    state.shield -= absorbed;
    dmg -= absorbed;
    if (dmg <= 0) {
      hero.hitFlashTimer = 0.08;
      return false;
    }
  }
  state.redVisionTimer = 0.28;
  return hero.takeDamage(dmg, fromX, fromZ);
}

function fireMissileSalvo(shooter, isHero = true) {
  if (!shooter || !shooter.alive) return;
  if (isHero && state.missileCooldown > 0) return;
  if (isHero) {
    state.missileCooldown = 2.6;
    state.storyMissile = true;
  }

  const stats = getHeroStats();
  const isJet = isHero && state.activeVehicle && state.activeVehicle.type === 'jet';
  const count = isHero ? (isJet ? 4 : 3) : (shooter.isBoss ? 5 : 1);
  const missileCandidates = state.characters.filter((c) => c.alive && canUnitDamage(shooter.team, c.team));
  const assignedTargets = assignDistinctMissileTargets(count, shooter.position.x, shooter.position.z, missileCandidates);
  const dmg = isHero
    ? Math.round((48 + (state.upgrades.missile || 0) * 18) * (1 + (state.level - 1) * 0.06))
    : Math.round(18 + state.wave * 3);
  const color = isHero ? 0xf97316 : 0xf43f5e;

  for (let i = 0; i < count; i++) {
    const spread = (i - (count - 1) * 0.5) * 0.42;
    const angle = shooter.yaw + spread;
    const dx = Math.sin(angle);
    const dz = Math.cos(angle);
    const mesh = new THREE.Group();
    const body = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.14, 0.86, 8),
      new THREE.MeshBasicMaterial({ color: 0xffffff })
    );
    body.rotation.x = Math.PI / 2;
    const glow = new THREE.Mesh(
      new THREE.SphereGeometry(0.24, 8, 8),
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.85 })
    );
    glow.position.z = -0.45;
    mesh.add(body, glow);
    mesh.position.set(shooter.position.x + dx * 1.1, shooter.position.y + 1.85, shooter.position.z + dz * 1.1);
    mesh.rotation.y = angle;
    scene.add(mesh);

    state.projectiles.push({
      mesh,
      team: shooter.team,
      fromHero: isHero,
      isMissile: true,
      vx: dx * (isHero ? 26 : 19),
      vz: dz * (isHero ? 26 : 19),
      speed: isHero
        ? (MISSILE_SHELLS.find((s) => s.tier === state.missileShellTier)?.speed || 28)
        : 22,
      damage: isHero
        ? Math.round(dmg * (MISSILE_SHELLS.find((s) => s.tier === state.missileShellTier)?.dmgMult || 1))
        : dmg,
      color,
      lockedTarget: assignedTargets[i] || null,
      life: 2.8,
    });
  }
  if (isHero) {
    state.screenShake = Math.max(state.screenShake, 0.25);
    sfx.playUltra();
    showEventBanner('MISSILE SALVO LAUNCHED!');
  }
}

function grantSpawnShield(duration = SPAWN_SHIELD_DURATION) {
  state.spawnShieldTimer = duration;
  logger.info('Shield', `Granted ${duration.toFixed(1)}s spawn protection shield`);
  showEventBanner(`SPAWN SHIELD ACTIVE (${duration.toFixed(0)}s)!`);
}

function spawnOrbitalStrike(targetX, targetZ, damage = 48, radius = 6.2, telegraph = 1.85) {
  const safeX = Math.max(-(ARENA_HALF_SIZE - 6), Math.min(ARENA_HALF_SIZE - 6, targetX));
  const safeZ = Math.max(-(ARENA_HALF_SIZE - 6), Math.min(ARENA_HALF_SIZE - 6, targetZ));

  const outerRing = new THREE.Mesh(
    new THREE.RingGeometry(radius - 0.35, radius, 40),
    new THREE.MeshBasicMaterial({
      color: 0xf43f5e,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
    })
  );
  outerRing.rotation.x = -Math.PI / 2;
  outerRing.position.set(safeX, 0.14, safeZ);
  scene.add(outerRing);

  const innerFill = new THREE.Mesh(
    new THREE.CircleGeometry(radius, 36),
    new THREE.MeshBasicMaterial({
      color: 0xf97316,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.25,
      depthWrite: false,
    })
  );
  innerFill.rotation.x = -Math.PI / 2;
  innerFill.position.set(safeX, 0.11, safeZ);
  innerFill.scale.setScalar(0.05);
  scene.add(innerFill);

  const missile = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.CylinderGeometry(0.45, 0.65, 3.8, 12),
    new THREE.MeshBasicMaterial({ color: 0xf43f5e })
  );
  const nose = new THREE.Mesh(
    new THREE.ConeGeometry(0.65, 1.4, 12),
    new THREE.MeshBasicMaterial({ color: 0xfbbf24 })
  );
  nose.rotation.x = Math.PI;
  nose.position.y = -2.6;
  missile.add(body, nose);
  missile.position.set(safeX, 42, safeZ);
  scene.add(missile);

  state.orbitalStrikes.push({
    x: safeX,
    z: safeZ,
    radius,
    damage,
    timer: telegraph,
    maxTimer: telegraph,
    outerRing,
    innerFill,
    missile,
  });
  logger.info('Boss', 'Launched telegraphed giant orbital missile', { x: safeX.toFixed(1), z: safeZ.toFixed(1), telegraph });
  showEventBanner('WARNING: GIANT MISSILE INCOMING!');
}

async function bossSummonMinions(boss) {
  const current = countByTeam('enemy');
  const spawnCount = Math.min(3, Math.max(0, MAX_ENEMIES - current));
  if (spawnCount <= 0) return;

  logger.info('Boss', `Summoning ${spawnCount} reinforcement bots`);
  showEventBanner(`MEGA BOSS SUMMONS ${spawnCount} BOTS!`);
  spawnShockwaveRing(boss.position.x, 0.2, boss.position.z, 0xa855f7, 11, 0.6);

  for (let i = 0; i < spawnCount; i++) {
    const angle = (Math.PI * 2 * i) / spawnCount + Math.random() * 0.6;
    const bx = Math.max(-(ARENA_HALF_SIZE - 8), Math.min(ARENA_HALF_SIZE - 8, boss.position.x + Math.cos(angle) * 6.5));
    const bz = Math.max(-(ARENA_HALF_SIZE - 8), Math.min(ARENA_HALF_SIZE - 8, boss.position.z + Math.sin(angle) * 6.5));
    state.npcCounter += 1;
    const bot = await HumanCharacter.create(i % 2 === 0 ? 'soldier' : 'xbot', {
      name: `Boss Minion #${state.npcCounter}`,
      team: 'enemy',
      maxHp: Math.round(75 + state.wave * 18),
      weaponId: state.wave >= 3 ? 'ion_cannon' : 'plasma_rifle',
      x: bx,
      z: bz,
    });
    scene.add(bot.root);
    state.characters.push(bot);
    spawnBurst(bx, 1.2, bz, 0xa855f7, 10, 7);
  }
}

async function spawnDemonEyeBoss(x, z) {
  const eye = await HumanCharacter.create('xbot', {
    name: 'DEMON EYE (PHASE 2)',
    team: 'enemy',
    maxHp: Math.round(950 + state.wave * 260),
    weaponId: 'daemon_reaper',
    x,
    z,
  });
  eye.isBoss = true;
  eye.isDemonEye = true;
  eye.bossSpecialTimer = 2.6;
  eye.bossAttackCycle = 0;
  eye.root.scale.setScalar(2.4);
  // Hide humanoid T-pose body so ONLY the floating Demon Eye is visible!
  if (eye.model) eye.model.visible = false;
  if (eye.cape) eye.cape.visible = false;
  if (eye.weaponMesh) eye.weaponMesh.visible = false;
  const eyeRing = new THREE.Mesh(
    new THREE.TorusGeometry(1.38, 0.09, 10, 32),
    new THREE.MeshBasicMaterial({ color: 0xfbbf24 })
  );
  eyeRing.rotation.x = Math.PI / 2;
  eyeRing.position.y = 1.65;
  eye.root.add(eyeRing);
  const eyeSphere = new THREE.Mesh(
    new THREE.SphereGeometry(0.95, 18, 16),
    new THREE.MeshBasicMaterial({ color: 0xe11d48 })
  );
  const pupil = new THREE.Mesh(
    new THREE.SphereGeometry(0.36, 12, 12),
    new THREE.MeshBasicMaterial({ color: 0xfef08a })
  );
  pupil.position.z = 0.72;
  eyeSphere.add(pupil);
  eyeSphere.position.y = 1.65;
  eye.root.add(eyeSphere);
  scene.add(eye.root);
  state.characters.push(eye);
  logger.warn('Boss', 'Mega Boss transformed into flying DEMON EYE!');
  showEventBanner('PHASE 2: FLYING DEMON EYE AWAKENED!');
}

async function spawnWaveEnemies(waveNum) {
  const cfg = computeWaveConfig(waveNum);
  const currentAlive = countByTeam('enemy');
  const needed = Math.max(0, Math.min(MAX_ENEMIES, cfg.enemyCount) - currentAlive);

  for (let i = 0; i < needed; i++) {
    const angle = Math.random() * Math.PI * 2;
    const dist = 26 + Math.random() * 20;
    const key = i % 2 === 0 ? 'soldier' : 'xbot';
    state.npcCounter += 1;
    const bot = await HumanCharacter.create(key, {
      name: `Rogue Bot #${state.npcCounter}`,
      team: 'enemy',
      maxHp: computeScaledEnemyStats(waveNum, state.level, state.weaponTier, Object.values(state.upgrades || {}).reduce((a, v) => a + (Number(v) || 0), 0)).hp,
      weaponId: computeScaledEnemyStats(waveNum, state.level, state.weaponTier, Object.values(state.upgrades || {}).reduce((a, v) => a + (Number(v) || 0), 0)).weaponId,
      x: Math.cos(angle) * dist,
      z: Math.sin(angle) * dist,
    });
    scene.add(bot.root);
    state.characters.push(bot);
  }

  const aliveBosses = state.characters.filter((c) => c.alive && c.isBoss).length;
  const targetBosses = cfg.bossCount || (cfg.hasBoss ? 1 : 0);
  if (cfg.hasBoss && aliveBosses < targetBosses) {
    for (let bi = aliveBosses; bi < targetBosses; bi++) {
      state.npcCounter += 1;
      const bx = (bi - (targetBosses - 1) * 0.5) * 14;
      const boss = await HumanCharacter.create(bi % 2 === 0 ? 'soldier' : 'xbot', {
        name: bi % 2 === 1 ? `GIANT ROCKET MECH W${waveNum}` : `MEGA TITAN BOSS W${waveNum}`,
        team: 'enemy',
        maxHp: Math.round(cfg.bossHp * (1.45 + bi * 0.25)),
        weaponId: waveNum >= 6 ? 'void_sovereign' : 'starbreaker',
        x: bx,
        z: -32,
      });
      boss.isBoss = true;
      boss.bossSpecialTimer = 3.5 + bi * 1.2;
      boss.bossAttackCycle = bi % 3;
      boss.root.scale.setScalar(bi % 2 === 1 ? 2.45 : 2.05);
      // Giant Rocket Mech gets dual glowing shoulder missile pods!
      if (bi % 2 === 1) {
        const podGeo = new THREE.BoxGeometry(0.42, 0.55, 0.72);
        const podMat = new THREE.MeshBasicMaterial({ color: 0xf97316 });
        const podL = new THREE.Mesh(podGeo, podMat);
        podL.position.set(-0.55, 1.45, 0);
        const podR = podL.clone();
        podR.position.x = 0.55;
        boss.root.add(podL, podR);
      }
      scene.add(boss.root);
      state.characters.push(boss);
    }
    showEventBanner(`${targetBosses} BOSS${targetBosses > 1 ? 'ES' : ''} INCOMING: WAVE ${waveNum}!`);
  }
}

function toggleVehicleEntry() {
  const hero = getHero();
  if (!hero || !hero.alive) return;
  if (state.activeVehicle) {
    const v = state.activeVehicle;
    v.occupied = false;
    v.occupant = null;
    const safeExit = clampVehicleSpawnPosition(v.position.x + 3.2, v.position.z + 1.4, world.colliders);
    hero.position.set(safeExit.x, 0, safeExit.z);
    hero.root.visible = true;
    state.activeVehicle = null;
    controls.target.set(hero.position.x, hero.position.y + 1.4, hero.position.z);
    camera.position.set(hero.position.x, hero.position.y + 5.2, hero.position.z + 10.5);
    state.lastTargetPos.copy(hero.position);
    controls.update();
    dom.btnVehicle.textContent = 'Enter (V)';
    updateHud();
    return;
  }
  if (state.nearbyVehicle && state.nearbyVehicle.alive && !state.nearbyVehicle.occupied) {
    state.activeVehicle = state.nearbyVehicle;
    state.activeVehicle.occupied = true;
    state.activeVehicle.occupant = 'player';
    hero.root.visible = false;
    dom.btnVehicle.textContent = 'Exit (V)';
    showEventBanner(`PILOTING ${state.activeVehicle.name.toUpperCase()}`);
    updateHud();
  }
}

async function spawnOrRestorePet() {
  if (state.pet) return;
  const hero = getHero();
  try {
    const pet = await MechanicalPet.create({
      level: state.petLevel || 1,
      energy: state.petEnergy !== undefined ? state.petEnergy : 100,
      x: hero ? hero.position.x + 2.4 : 2.4,
      z: hero ? hero.position.z + 1.8 : 1.8,
    });
    scene.add(pet.root);
    state.pet = pet;
    state.petOwned = true;
    updateHud();
  } catch (err) {
    showError(`Could not load Mech Pet asset: ${err.message}`);
  }
}

function feedActivePet() {
  if (!state.pet || !state.petOwned) return;
  const feedCost = 25;
  if (state.shards < feedCost) {
    showEventBanner('NEED 25 SHARDS FOR PET FOOD');
    return;
  }
  state.shards -= feedCost;
  state.pet.feed();
  state.petEnergy = state.pet.energy;
  state.storyPetDone = true;
  spawnBurst(state.pet.position.x, 0.9, state.pet.position.z, 0x22c55e, 14, 7);
  sfx.playCrystal();
  showEventBanner('BOLT-9 RECHARGED (100%)!');
  renderVehicleAndMapShop();
  updateHud();
  scheduleAutoSave();
}

function renderPetShop() {
  if (!dom.petShopList) return;
  dom.petShopList.textContent = '';
  const airRow = document.createElement('div');
  airRow.className = 'upgrade-item';
  const airInfo = document.createElement('div');
  airInfo.className = 'upgrade-info';
  const airTitle = document.createElement('div');
  airTitle.className = 'upgrade-name';
  airTitle.textContent = 'Giant Bomber + 4 Escort Jets';
  const airDesc = document.createElement('div');
  airDesc.className = 'upgrade-desc';
  airDesc.textContent = 'Carpet-bombs enemy waves & damages bosses across the arena.';
  airInfo.append(airTitle, airDesc);
  const airBtn = document.createElement('button');
  airBtn.type = 'button';
  airBtn.className = 'upgrade-buy-btn';
  airBtn.textContent = '15,000 Shards';
  airBtn.disabled = state.shards < 15000;
  airBtn.addEventListener('click', () => {
    callAirstrikeBomberFleet();
    renderPetShop();
  });
  airRow.append(airInfo, airBtn);
  dom.petShopList.appendChild(airRow);

  const autoRow = document.createElement('div');
  autoRow.className = 'upgrade-item';
  const autoInfo = document.createElement('div');
  autoInfo.className = 'upgrade-info';
  const autoTitle = document.createElement('div');
  autoTitle.className = 'upgrade-name';
  autoTitle.textContent = 'Pet Auto-Feed';
  const autoDesc = document.createElement('div');
  autoDesc.className = 'upgrade-desc';
  autoDesc.textContent = 'Auto-feeds tired pets (<= 20%) using 25 Shards.';
  autoInfo.append(autoTitle, autoDesc);
  const autoBtn = document.createElement('button');
  autoBtn.type = 'button';
  autoBtn.className = state.autoFeedPet ? 'upgrade-buy-btn equipped' : 'upgrade-buy-btn';
  autoBtn.textContent = state.autoFeedPet ? 'ON' : '250 Shards';
  autoBtn.addEventListener('click', () => {
    if (!state.autoFeedPet) {
      if (state.shards < 250) return;
      state.shards -= 250;
      state.autoFeedPet = true;
      showEventBanner('PET AUTO-FEED ENABLED!');
    } else {
      state.autoFeedPet = false;
    }
    renderPetShop();
    scheduleAutoSave();
  });
  autoRow.append(autoInfo, autoBtn);
  dom.petShopList.appendChild(autoRow);

  const row = document.createElement('div');
  row.className = 'upgrade-item';
  const info = document.createElement('div');
  info.className = 'upgrade-info';
  const name = document.createElement('div');
  name.className = 'upgrade-name';
  const desc = document.createElement('div');
  desc.className = 'upgrade-desc';

  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'upgrade-buy-btn';

  if (!state.petOwned || !state.pet) {
    const recruitCost = 120;
    name.textContent = 'Bolt-9 Mech Pet';
    desc.textContent = 'Auto-attacks nearby bots. Needs food/charge when tired.';
    btn.textContent = `${recruitCost} Shards`;
    btn.disabled = state.shards < recruitCost;
    btn.addEventListener('click', async () => {
      if (state.shards < recruitCost) return;
      state.shards -= recruitCost;
      state.petOwned = true;
      state.petLevel = 1;
      state.petEnergy = 100;
      state.storyPetDone = true;
      await spawnOrRestorePet();
      sfx.playUpgrade();
      showEventBanner('BOLT-9 MECH PET JOINED!');
      renderPetShop();
      updateHud();
      scheduleAutoSave();
    });
    info.append(name, desc);
    row.append(info, btn);
    dom.petShopList.appendChild(row);
    return;
  }

  const energyPct = Math.round(state.pet.energy);
  const statusText = state.pet.tired ? 'TIRED — NEEDS FOOD!' : `Energy ${energyPct}%`;
  name.textContent = `Bolt-9 Lv.${state.pet.level} (${statusText})`;
  desc.textContent = `Auto-fire DMG ${state.pet.computeDamage()} · Rigged RobotExpressive companion`;
  info.append(name, desc);

  const feedBtn = document.createElement('button');
  feedBtn.type = 'button';
  feedBtn.className = 'upgrade-buy-btn';
  feedBtn.textContent = 'Feed (25)';
  feedBtn.disabled = state.shards < 25 || energyPct >= 99;
  feedBtn.addEventListener('click', feedActivePet);
  row.append(info, feedBtn);
  dom.petShopList.appendChild(row);

  const upCost = computeEscalatingCost(80, state.pet.level - 1, 1.45);
  const upRow = document.createElement('div');
  upRow.className = 'upgrade-item';
  const upInfo = document.createElement('div');
  upInfo.className = 'upgrade-info';
  const upName = document.createElement('div');
  upName.className = 'upgrade-name';
  upName.textContent = `Upgrade Bolt-9 -> Lv.${state.pet.level + 1}`;
  const upDesc = document.createElement('div');
  upDesc.className = 'upgrade-desc';
  upDesc.textContent = '+7 Auto-attack DMG & faster fire rate';
  upInfo.append(upName, upDesc);
  const upBtn = document.createElement('button');
  upBtn.type = 'button';
  upBtn.className = 'upgrade-buy-btn';
  upBtn.textContent = `${upCost} Shards`;
  upBtn.disabled = state.shards < upCost;
  upBtn.addEventListener('click', () => {
    if (state.shards < upCost) return;
    state.shards -= upCost;
    state.pet.level += 1;
    state.petLevel = state.pet.level;
    sfx.playUpgrade();
    showEventBanner(`BOLT-9 UPGRADED TO LV.${state.pet.level}!`);
    renderPetShop();
    updateHud();
    scheduleAutoSave();
  });
  upRow.append(upInfo, upBtn);
  dom.petShopList.appendChild(upRow);
}

function updateStoryTutorial() {
  if (!dom.storyBanner || !dom.storyTitle || !dom.storyPrompt) return;
  if (!state.started || state.storyStep >= STORY_CHAPTERS.length) {
    dom.storyBanner.classList.add('hidden');
    return;
  }

  const chapter = STORY_CHAPTERS[state.storyStep];
  dom.storyTitle.textContent = `${chapter.title} (${state.storyStep + 1}/${STORY_CHAPTERS.length})`;
  dom.storyPrompt.textContent = chapter.prompt;
  dom.storyBanner.classList.remove('hidden');

  let completed = false;
  if (chapter.id === 'move' && state.storyMoved) completed = true;
  else if (chapter.id === 'shoot' && state.storyShot) completed = true;
  else if (chapter.id === 'missile' && state.storyMissile) completed = true;
  else if (chapter.id === 'jump' && state.storyJumped) completed = true;
  else if (chapter.id === 'pet' && (state.storyPetDone || state.petOwned)) completed = true;
  else if (chapter.id === 'combat' && state.botsDefeated >= 3) completed = true;

  if (completed) {
    state.storyStep += 1;
    grantXpAndShards(55, chapter.rewardShards);
    if (state.storyStep >= STORY_CHAPTERS.length) {
      showEventBanner('STORY COMPLETE! FULL WAR UNLOCKED!');
      dom.storyBanner.classList.add('hidden');
    } else {
      showEventBanner(`CHAPTER CLEAR! +${chapter.rewardShards} Shards`);
    }
    scheduleAutoSave();
  }
}

const _pendingGuardSlots = { rocket: new Set(), normal: new Set() };

async function spawnBodyguardBot(role = 'rocket', forcedSlotIdx = null) {
  const isNormal = role === 'normal';
  const pendingSet = isNormal ? _pendingGuardSlots.normal : _pendingGuardSlots.rocket;
  let roleIdx = forcedSlotIdx;
  if (roleIdx === null) {
    const usedSlots = new Set(
      state.bodyguards
        .filter((b) => (b.guardRole || 'rocket') === role)
        .map((b) => b.guardSlot)
    );
    for (const s of pendingSet) usedSlots.add(s);
    roleIdx = 0;
    while (usedSlots.has(roleIdx)) roleIdx += 1;
  }
  pendingSet.add(roleIdx);
  try {
  const ringDist = isNormal ? 7.8 : 11.4;
  const angle = (roleIdx / 6) * Math.PI * 2;
  const hero = getHero();
  const safe = findSafeSpawnPosition(
    (hero ? hero.position.x : 0) + Math.cos(angle) * ringDist,
    (hero ? hero.position.z : 0) + Math.sin(angle) * ringDist,
    world.colliders,
    ARENA_HALF_SIZE
  );
  const mastery = state.bodyguardMasteryLevel || 0;
  const ben = computeBodyguardBenefit(state.bodyguards.length + 1, mastery);
  const label = isNormal ? `Guard #${roleIdx + 1}` : `Rocket Guard #${roleIdx + 1}`;
  const bg = await HumanCharacter.create(isNormal ? 'soldier' : 'xbot', {
    name: label,
    team: 'ally',
    maxHp: Math.round((isNormal ? 320 : 260) + roleIdx * 45 + mastery * 220),
    weaponId: isNormal ? 'void_sovereign' : 'ion_cannon',
    x: safe.x,
    z: safe.z,
  });
  bg.isBodyguard = true;
  bg.guardRole = role;
  bg.guardSlot = roleIdx;
  bg.bgLives = ben.extraLives;
  bg.bgMaxShield = ben.bonusShield + (state.upgrades.shield || 0) * 35;
  bg.bgShield = bg.bgMaxShield;
  bg.rocketTimer = isNormal ? 9999 : 1.4;
  scene.add(bg.root);
  state.characters.push(bg);
  state.bodyguards.push(bg);
  logger.info('Bodyguard', `Recruited ${bg.name}`, { role, total: state.bodyguards.length, mastery });
  } finally {
    pendingSet.delete(roleIdx);
  }
}

function renderMissileShellShop() {
  if (!dom.missileShopList) return;
  dom.missileShopList.textContent = '';
  for (const s of MISSILE_SHELLS) {
    const row = document.createElement('div');
    row.className = 'upgrade-item';
    const info = document.createElement('div');
    info.className = 'upgrade-info';
    const name = document.createElement('div');
    name.className = 'upgrade-name';
    name.textContent = `Tier ${s.tier} ${s.name}`;
    const desc = document.createElement('div');
    desc.className = 'upgrade-desc';
    desc.textContent = `${s.desc} (Speed ${s.speed})`;
    info.append(name, desc);

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'upgrade-buy-btn';
    if (state.missileShellTier === s.tier) {
      btn.textContent = 'Equipped';
      btn.classList.add('equipped');
      btn.disabled = true;
    } else if (state.missileShellTier > s.tier) {
      btn.textContent = 'Equip';
      btn.addEventListener('click', () => {
        state.missileShellTier = s.tier;
        renderMissileShellShop();
        scheduleAutoSave();
      });
    } else {
      btn.textContent = `${s.cost} Shards`;
      btn.disabled = state.shards < s.cost;
      btn.addEventListener('click', () => {
        if (state.shards < s.cost) return;
        state.shards -= s.cost;
        state.missileShellTier = s.tier;
        sfx.playUpgrade();
        showEventBanner(`SHELL UPGRADED: ${s.name.toUpperCase()}!`);
        renderMissileShellShop();
        updateHud();
        scheduleAutoSave();
      });
    }
    row.append(info, btn);
    dom.missileShopList.appendChild(row);
  }
}

function renderBodyguardShop() {
  if (!dom.bodyguardShopList) return;
  dom.bodyguardShopList.textContent = '';
  const maxEach = 6;
  const curRocket = state.bodyguards.filter((b) => (b.guardRole || 'rocket') === 'rocket').length;
  const curNormal = state.bodyguards.filter((b) => b.guardRole === 'normal').length;
  const totalGuards = curRocket + curNormal;
  const mastery = state.bodyguardMasteryLevel || 0;
  const ben = computeBodyguardBenefit(totalGuards, mastery);

  const mkRow = (title, detail, btnText, disabled, onClick) => {
    const row = document.createElement('div');
    row.className = 'upgrade-item';
    const info = document.createElement('div');
    info.className = 'upgrade-info';
    const n = document.createElement('div');
    n.className = 'upgrade-name';
    n.textContent = title;
    const d = document.createElement('div');
    d.className = 'upgrade-desc';
    d.textContent = detail;
    info.append(n, d);
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'upgrade-buy-btn';
    btn.textContent = btnText;
    btn.disabled = disabled;
    if (onClick && !disabled) btn.addEventListener('click', onClick);
    row.append(info, btn);
    dom.bodyguardShopList.appendChild(row);
  };

  // Summary power row
  const rCost = Math.round(2500 * Math.pow(2.4, curRocket));
  mkRow(
    `Rocket Bodyguards (${curRocket}/${maxEach})`,
    `Outer ring (11.4m). Fires rockets, heals & shares DMG. Active Squad: ${totalGuards}/12 (+${(ben.powerBonusRatio * 100).toFixed(1)}% Power).`,
    curRocket >= maxEach ? 'MAX' : `${rCost.toLocaleString()} Shards`,
    curRocket >= maxEach || state.shards < rCost,
    async () => {
      if (state.shards < rCost) return;
      state.shards -= rCost;
      state.bodyguardCount = curRocket + 1;
      await spawnBodyguardBot('rocket');
      sfx.playUpgrade();
      showEventBanner(`ROCKET BODYGUARD #${curRocket + 1} DEPLOYED!`);
      renderBodyguardShop();
      updateHud();
      scheduleAutoSave();
    }
  );

  const nCost = Math.round(2200 * Math.pow(2.35, curNormal));
  mkRow(
    `Elite Bodyguards (${curNormal}/${maxEach})`,
    `Inner ring (7.8m). Heavy weapons, heals +${ben.healPerSecond.toFixed(1)} HP/s & shares ${Math.round(ben.damageShareRatio * 100)}% DMG.`,
    curNormal >= maxEach ? 'MAX' : `${nCost.toLocaleString()} Shards`,
    curNormal >= maxEach || state.shards < nCost,
    async () => {
      if (state.shards < nCost) return;
      state.shards -= nCost;
      state.normalBodyguardCount = curNormal + 1;
      await spawnBodyguardBot('normal');
      sfx.playUpgrade();
      showEventBanner(`ELITE BODYGUARD #${curNormal + 1} DEPLOYED!`);
      renderBodyguardShop();
      updateHud();
      scheduleAutoSave();
    }
  );

  // Brutally expensive Prestige Mastery unlocked ONLY when BOTH are 6/6 (12/12 total)!
  if (curRocket >= maxEach && curNormal >= maxEach) {
    const mCost = computeBodyguardMasteryCost(mastery);
    mkRow(
      `Bodyguard Mastery (Lv ${mastery})`,
      `ALL 12 GUARDS: +1 Life (${ben.extraLives}), +120 Shield, +220 HP, faster heal & +0.5% Power/guard.`,
      `${mCost.toLocaleString()} Shards`,
      state.shards < mCost,
      () => {
        if (state.shards < mCost) return;
        state.shards -= mCost;
        state.bodyguardMasteryLevel = mastery + 1;
        const nb = computeBodyguardBenefit(totalGuards, state.bodyguardMasteryLevel);
        for (const bg of state.bodyguards) {
          bg.bgLives = nb.extraLives;
          bg.bgMaxShield = nb.bonusShield + (state.upgrades.shield || 0) * 35;
          bg.bgShield = bg.bgMaxShield;
          bg.maxHp += 220;
          bg.heal(bg.maxHp);
          spawnShockwaveRing(bg.position.x, 0.3, bg.position.z, 0xfbbf24, 3.0, 0.45);
        }
        sfx.playLevelUp();
        showEventBanner(`BODYGUARD MASTERY LV ${state.bodyguardMasteryLevel}!`);
        renderBodyguardShop();
        updateHud();
        scheduleAutoSave();
      }
    );
  }
}

function applyUpgradeSearchFilter() {
  if (!dom.upgradeSearch) return;
  const query = dom.upgradeSearch.value.trim().toLowerCase();
  const sections = dom.upgradeDrawer.querySelectorAll('.upgrade-accordion');
  for (const section of sections) {
    const items = section.querySelectorAll('.upgrade-item, .chip-btn');
    let matchesInSection = 0;
    for (const item of items) {
      const text = (item.textContent || '').toLowerCase();
      const hit = !query || text.includes(query);
      item.classList.toggle('hidden', !hit);
      if (hit) matchesInSection += 1;
    }
    section.classList.toggle('hidden', Boolean(query) && matchesInSection === 0);
    if (query && matchesInSection > 0) {
      section.open = true;
    }
  }
}

function renderVehicleAndMapShop() {
  renderMissileShellShop();
  renderBodyguardShop();
  renderPetShop();
  if (dom.vehicleShopList) {
    dom.vehicleShopList.textContent = '';

    // Crew Upgrade (infinite escalating cost)
    const crewCost = computeEscalatingCost(65, state.crewLevel, 1.48);
    const crewRow = document.createElement('div');
    crewRow.className = 'upgrade-item';
    const crewInfo = document.createElement('div');
    crewInfo.className = 'upgrade-info';
    const crewName = document.createElement('div');
    crewName.className = 'upgrade-name';
    crewName.textContent = `Squad Crew Lv.${state.crewLevel + 1}`;
    const crewDesc = document.createElement('div');
    crewDesc.className = 'upgrade-desc';
    crewDesc.textContent = 'Boosts ally damage & vehicle turret firepower';
    crewInfo.append(crewName, crewDesc);
    const crewBtn = document.createElement('button');
    crewBtn.type = 'button';
    crewBtn.className = 'upgrade-buy-btn';
    crewBtn.textContent = `${crewCost} Shards`;
    crewBtn.disabled = state.shards < crewCost;
    crewBtn.addEventListener('click', () => {
      if (state.shards < crewCost) return;
      state.shards -= crewCost;
      state.crewLevel += 1;
      sfx.playUpgrade();
      showEventBanner(`CREW UPGRADED TO LV.${state.crewLevel + 1}`);
      renderVehicleAndMapShop();
      updateHud();
      scheduleAutoSave();
    });
    crewRow.append(crewInfo, crewBtn);
    dom.vehicleShopList.appendChild(crewRow);

    // Buy Vehicles
    for (const v of VEHICLE_SHOP) {
      const owned = state.vehicles.find((ov) => ov.type === v.id);
      const row = document.createElement('div');
      row.className = 'upgrade-item';
      const info = document.createElement('div');
      info.className = 'upgrade-info';
      const name = document.createElement('div');
      name.className = 'upgrade-name';
      name.textContent = owned ? `${v.name} (HP ${Math.round(owned.hp)}/${owned.maxHp})` : v.name;
      const desc = document.createElement('div');
      desc.className = 'upgrade-desc';
      desc.textContent = owned ? `Mobility: ${owned.getMobilityState().toUpperCase()} · Chassis ${owned.parts.chassis} / Eng ${owned.parts.engine} / Turret ${owned.parts.turret}` : v.desc;
      info.append(name, desc);

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'upgrade-buy-btn';
      if (!owned) {
        btn.textContent = `${v.cost} Shards`;
        btn.disabled = state.shards < v.cost;
        btn.addEventListener('click', () => {
          if (state.shards < v.cost) return;
          state.shards -= v.cost;
          const hero = getHero();
          const rawX = (hero ? hero.position.x : 0) + (v.id === 'jet' ? -5.5 : 5.5);
          const rawZ = (hero ? hero.position.z : 0) + 4;
          const safe = clampVehicleSpawnPosition(rawX, rawZ, world.colliders, ARENA_HALF_SIZE, 8);
          const veh = new ArenaVehicle(v.id, { x: safe.x, z: safe.z });
          veh.stowed = false;
          scene.add(veh.root);
          state.vehicles.push(veh);
          logger.info('Vehicle', `Purchased and spawned ${v.name}`, { x: safe.x.toFixed(1), z: safe.z.toFixed(1) });
          scheduleAutoSave();
          sfx.playUpgrade();
          showEventBanner(`${v.name.toUpperCase()} DELIVERED!`);
          renderVehicleAndMapShop();
          updateHud();
        });
      } else if (owned.hp < owned.maxHp) {
        const repCost = 45;
        btn.textContent = `Repair ${repCost}`;
        btn.disabled = state.shards < repCost;
        btn.addEventListener('click', () => {
          if (state.shards < repCost) return;
          state.shards -= repCost;
          owned.repairFull();
          sfx.playUpgrade();
          renderVehicleAndMapShop();
        });
      } else {
        const upCost = computeEscalatingCost(55, owned.parts.chassis + owned.parts.engine + owned.parts.turret - 3, 1.38);
        btn.textContent = `Upgrade ${upCost}`;
        btn.disabled = state.shards < upCost;
        btn.addEventListener('click', () => {
          if (state.shards < upCost) return;
          state.shards -= upCost;
          owned.applyPartUpgrade('chassis');
          owned.applyPartUpgrade('engine');
          owned.applyPartUpgrade('turret');
          sfx.playUpgrade();
          showEventBanner(`${owned.name.toUpperCase()} REINFORCED!`);
          renderVehicleAndMapShop();
          updateHud();
        });
      }
      row.append(info, btn);
      if (owned && owned.alive) {
        const callBtn = document.createElement('button');
        callBtn.type = 'button';
        callBtn.className = 'upgrade-buy-btn';
        callBtn.textContent = owned.stowed ? 'Call' : 'Despawn';
        callBtn.addEventListener('click', () => {
          if (owned.stowed) {
            const hero = getHero();
            const rawX = (hero ? hero.position.x : 0) + (v.id === 'jet' ? -5.0 : 5.0);
            const rawZ = (hero ? hero.position.z : 0) + 3.5;
            const safe = clampVehicleSpawnPosition(rawX, rawZ, world.colliders, ARENA_HALF_SIZE, 8);
            owned.position.set(safe.x, owned.type === 'jet' ? 1.2 : 0, safe.z);
            owned.root.visible = true;
            owned.stowed = false;
            logger.info('Vehicle', `Recalled ${owned.name}`, { x: safe.x.toFixed(1), z: safe.z.toFixed(1) });
            showEventBanner(`${owned.name.toUpperCase()} ARRIVED!`);
          } else {
            if (state.activeVehicle === owned) toggleVehicleEntry();
            owned.root.visible = false;
            owned.stowed = true;
            logger.info('Vehicle', `Despawned ${owned.name}`);
            showEventBanner(`${owned.name.toUpperCase()} STOWED`);
          }
          renderVehicleAndMapShop();
          updateHud();
        });
        row.appendChild(callBtn);
      }
      dom.vehicleShopList.appendChild(row);
    }
  }

  if (dom.mapList) {
    dom.mapList.textContent = '';
    for (const m of MAP_CATALOG) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'chip-btn';
      if (world.getMapId() === m.id) btn.classList.add('active');
      btn.textContent = m.name;
      btn.addEventListener('click', () => {
        world.setMap(m.id);
        showEventBanner(`MAP: ${m.name.toUpperCase()}`);
        renderVehicleAndMapShop();
        scheduleAutoSave();
      });
      dom.mapList.appendChild(btn);
    }
  }
}

function triggerHeroAttack() {
  const hero = getHero();
  if (!hero || !hero.alive || hero.attackCooldown > 0) return;
  const stats = getHeroStats();
  hero.attackCooldown = stats.cooldown;

  // Aim-Lock target selection (Lowest HP or Closest, configurable in Settings)
  let dirX = Math.sin(hero.yaw);
  let dirZ = Math.cos(hero.yaw);
  const enemyList = state.characters.filter((c) => c.alive && c.team === 'enemy');
  const locked = pickAimLockTarget(hero.position.x, hero.position.z, enemyList, state.aimLockMode, 36);
  if (locked) {
    const dx = locked.position.x - hero.position.x;
    const dz = locked.position.z - hero.position.z;
    const d = Math.max(0.01, Math.hypot(dx, dz));
    dirX = dx / d;
    dirZ = dz / d;
    hero.yaw = Math.atan2(dirX, dirZ);
    hero.root.rotation.y = hero.yaw;
  }

  fireProjectile(hero, dirX, dirZ, true);
  state.ultraEnergy = Math.min(100, state.ultraEnergy + 4);
}

function returnToPrimaryHero() {
  if (!state.primaryHero) return;
  const idx = state.characters.indexOf(state.primaryHero);
  if (idx < 0) return;
  const prev = getHero();
  if (prev && prev !== state.primaryHero) {
    prev.isPlayer = false;
    prev.team = 'ally';
  }
  state.activeIndex = idx;
  state.primaryHero.isPlayer = true;
  state.primaryHero.team = 'hero';
  if (!state.primaryHero.alive) {
    const safe = findSafeSpawnAwayFromEnemies(0, 0, world.colliders, state.characters.filter((c) => c.alive && c.team === 'enemy'));
    state.primaryHero.resetPose(safe.x, safe.z);
    grantSpawnShield(SPAWN_SHIELD_DURATION);
  }
  state.primaryHero.root.visible = true;
  showEventBanner('RETURNED TO PRIMARY HERO!');
  updateHud();
}

function respawnHeroAndRestoreCrew() {
  if (state.activeVehicle) {
    state.activeVehicle.occupied = false;
    state.activeVehicle.occupant = null;
    state.activeVehicle = null;
    dom.btnVehicle.textContent = 'Enter (V)';
  }
  const hero = state.primaryHero || getHero();
  if (!hero) return;
  const safeRespawn = findSafeSpawnAwayFromEnemies(0, 0, world.colliders, state.characters.filter((c) => c.alive && c.team === 'enemy'));
  hero.resetPose(safeRespawn.x, safeRespawn.z);
  hero.root.visible = true;
  state.activeIndex = Math.max(0, state.characters.indexOf(hero));
  hero.isPlayer = true;
  hero.team = 'hero';
  state.shield = computeMaxShield(state.upgrades.shield || 0);
  // Restore all downed crew & bodyguards with 2 lives and fresh shields!
  let aIdx = 0;
  for (const ch of state.characters) {
    if (ch !== hero && (ch.team === 'ally' || ch.isBodyguard)) {
      const ang = aIdx * 1.15;
      const dist = ch.isBodyguard ? 6.8 : 8.5;
      const sp = clampVehicleSpawnPosition(safeRespawn.x + Math.cos(ang) * dist, safeRespawn.z + Math.sin(ang) * dist, world.colliders);
      if (!ch.alive) ch.resetPose(sp.x, sp.z);
      else ch.heal(ch.maxHp);
      if (ch.isBodyguard) {
        ch.bgLives = 2;
        ch.bgMaxShield = 80 + (state.upgrades.shield || 0) * 35;
        ch.bgShield = ch.bgMaxShield;
      }
      spawnShockwaveRing(ch.position.x, 0.25, ch.position.z, 0x22c55e, 2.5, 0.35);
      aIdx += 1;
    }
  }
  grantSpawnShield(SPAWN_SHIELD_DURATION);
  showEventBanner('HERO & CREW RESTORED (3s SHIELD)!');
  updateHud();
}

function callAirstrikeBomberFleet() {
  const cost = 15000;
  if (state.shards < cost) {
    showEventBanner(`NEED ${cost.toLocaleString()} SHARDS FOR AIRSTRIKE!`);
    return;
  }
  state.shards -= cost;
  sfx.playUltra();
  showEventBanner('GIANT BOMBER & 4 JET ESCORT INBOUND!');
  const group = new THREE.Group();
  const hull = new THREE.Mesh(
    new THREE.BoxGeometry(8.5, 2.2, 4.2),
    new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.75, roughness: 0.3 })
  );
  const wing = new THREE.Mesh(
    new THREE.BoxGeometry(16, 0.45, 3.2),
    new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.8, roughness: 0.28 })
  );
  group.add(hull, wing);
  // 4 escort jets in V-formation
  for (let i = -2; i <= 2; i++) {
    if (i === 0) continue;
    const jet = new THREE.Mesh(
      new THREE.ConeGeometry(0.9, 3.6, 5),
      new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.55 })
    );
    jet.rotation.x = Math.PI * 0.5;
    jet.position.set(i * 6.5, -1.2, -Math.abs(i) * 3.2);
    group.add(jet);
  }
  group.position.set(0, 22, -(ARENA_HALF_SIZE + 25));
  scene.add(group);
  state.airstrikes.push({ mesh: group, z: -(ARENA_HALF_SIZE + 25), bombTimer: 0.15, bombsDropped: 0 });
  updateHud();
  scheduleAutoSave();
}

function triggerUltraAttack() {
  const hero = getHero();
  if (!hero || !hero.alive || state.ultraEnergy < 100) return;
  state.ultraEnergy = 0;

  const stats = getHeroStats();
  const radius = 15.5;
  state.screenShake = 0.65;
  sfx.playUltra();
  if (typeof p2pSession !== 'undefined') p2pSession.sendActionTrigger('ultra');
  showEventBanner('ULTRA NOVA BLAST!');

  spawnShockwaveRing(hero.position.x, 0.25, hero.position.z, 0xec4899, radius * 1.15, 0.62);
  spawnShockwaveRing(hero.position.x, 0.55, hero.position.z, 0x38bdf8, radius * 0.9, 0.5);
  spawnBurst(hero.position.x, 1.4, hero.position.z, 0xfbbf24, 34, 18);

  for (const ch of [...state.characters]) {
    if (!ch.alive || ch.team !== 'enemy') continue;
    const dist = Math.hypot(
      ch.position.x - hero.position.x,
      ch.position.z - hero.position.z
    );
    if (dist <= radius) {
      let defeated = false;
      if (state.weaponTier === 6 && !ch.isBoss) {
        infectWithDaemon(ch);
        hero.heal(20);
      } else {
        defeated = ch.takeDamage(stats.ultraDamage, hero.position.x, hero.position.z);
      }
      spawnBurst(ch.position.x, 1.3, ch.position.z, 0xf43f5e, 14, 11);
      if (defeated) {
        handleEnemyDefeated(ch);
      }
    }
  }
  updateHud();
}

function handleEnemyDefeated(enemy) {
  state.botsDefeated += 1;
  // Phase 2: Defeating Mega Titan Boss spawns the flying DEMON EYE!
  if (enemy.isBoss && !enemy.isDemonEye && !state.characters.some((c) => c.alive && c.isDemonEye)) {
    spawnDemonEyeBoss(enemy.position.x, enemy.position.z).catch((e) => logger.error('DemonEye', e.message));
  }
  if (enemy.isDemonEye) {
    state.demonEyeDefeated = true;
    grantXpAndShards(1200, 15000);
    showEventBanner('DEMON EYE DEFEATED! DAEMON WEAPON UNLOCKED (500K)!');
    scheduleAutoSave();
  }
  state.ultraEnergy = Math.min(100, state.ultraEnergy + 22);
  spawnBurst(enemy.position.x, 1.2, enemy.position.z, 0xfbbf24, 24, 14);
  spawnShockwaveRing(enemy.position.x, 0.14, enemy.position.z, 0xf43f5e, 6, 0.4);
  grantXpAndShards(55, 35);
  updateQuestDisplay();

  // Always cleanly remove & dispose dead enemy (including final enemy of wave) and keep activeIndex valid!
  const deadIdx = state.characters.indexOf(enemy);
  if (deadIdx >= 0 && deadIdx !== state.activeIndex && !enemy.isPlayer && !enemy.isBodyguard) {
    scene.remove(enemy.root);
    if (enemy.dispose) enemy.dispose();
    state.characters.splice(deadIdx, 1);
    if (deadIdx < state.activeIndex) state.activeIndex -= 1;
  }

  state.waveKills += 1;
  const waveCfg = computeWaveConfig(state.wave);
  if (state.waveKills >= waveCfg.enemyCount) {
    state.wave += 1;
    state.waveKills = 0;
    const hero = getHero();
    if (hero) hero.heal(Math.round(hero.maxHp * 0.35));
    grantXpAndShards(120 + state.wave * 25, 75 + state.wave * 20);
    showEventBanner(`WAVE ${state.wave} START!`);
    spawnWaveEnemies(state.wave);
  } else {
    scheduleWhenActive(() => {
      if (countByTeam('enemy') < Math.min(MAX_ENEMIES, computeWaveConfig(state.wave).enemyCount)) {
        spawnRogueBot().catch(() => {});
      }
      updateHud();
    }, 2200);
  }
}

function renderEmoteButtons(spec) {
  dom.emoteButtons.textContent = '';
  for (const emote of spec.emotes) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'chip-btn';
    btn.textContent = emote.label;
    btn.addEventListener('click', () => {
      const hero = getHero();
      if (!hero) return;
      hero.triggerEmote(emote.key);
    });
    dom.emoteButtons.appendChild(btn);
  }
}

function renderUpgradeShop() {
  dom.weaponList.textContent = '';
  for (const w of WEAPON_TIERS) {
    const row = document.createElement('div');
    row.className = 'upgrade-item';

    const info = document.createElement('div');
    info.className = 'upgrade-info';
    const name = document.createElement('div');
    name.className = 'upgrade-name';
    name.textContent = `Lv.${w.tier} ${w.name}`;
    const desc = document.createElement('div');
    desc.className = 'upgrade-desc';
    desc.textContent = `${w.description} (DMG ${w.damage})`;
    info.append(name, desc);

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'upgrade-buy-btn';

    const owned = state.unlockedWeapons.has(w.tier);
    const equipped = state.weaponTier === w.tier;
    if (equipped) {
      btn.textContent = 'Equipped';
      btn.classList.add('equipped');
      btn.disabled = true;
    } else if (owned) {
      btn.textContent = 'Equip';
      btn.addEventListener('click', () => {
        state.weaponTier = w.tier;
        const hero = getHero();
        if (hero) hero.equipWeapon(w.id);
        sfx.playUpgrade();
        renderUpgradeShop();
        updateHud();
      });
    } else if (w.requiresDemonEye && !state.demonEyeDefeated) {
      btn.textContent = 'Defeat Demon Eye';
      btn.disabled = true;
    } else {
      btn.textContent = `${w.cost.toLocaleString()} Shards`;
      btn.disabled = state.shards < w.cost;
      btn.addEventListener('click', () => {
        if (state.shards < w.cost) return;
        state.shards -= w.cost;
        state.unlockedWeapons.add(w.tier);
        state.weaponTier = w.tier;
        const hero = getHero();
        if (hero) {
          hero.equipWeapon(w.id);
          spawnShockwaveRing(hero.position.x, 0.2, hero.position.z, w.color, 8, 0.55);
        }
        sfx.playUpgrade();
        showEventBanner(`UNLOCKED ${w.name.toUpperCase()}!`);
        renderUpgradeShop();
        updateHud();
      });
    }

    row.append(info, btn);
    dom.weaponList.appendChild(row);
  }

  dom.statUpgradeList.textContent = '';
  for (const def of STAT_UPGRADES) {
    const cur = state.upgrades[def.id] || 0;
    const cost = computeEscalatingCost(def.baseCost, cur, 1.38);

    const row = document.createElement('div');
    row.className = 'upgrade-item';
    const info = document.createElement('div');
    info.className = 'upgrade-info';
    const name = document.createElement('div');
    name.className = 'upgrade-name';
    name.textContent = `${def.name} (${cur}/${def.maxLevel})`;
    const desc = document.createElement('div');
    desc.className = 'upgrade-desc';
    desc.textContent = def.bonusText;
    info.append(name, desc);

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'upgrade-buy-btn';
    if (cost === null) {
      btn.textContent = 'MAX';
      btn.disabled = true;
    } else {
      const gate = canPurchaseUpgradeLevel(cur, state.level);
      if (!gate.allowed) {
        btn.textContent = `Req. Lv.${gate.requiredLevel}`;
        btn.disabled = true;
      } else {
        btn.textContent = `${cost} Shards`;
        btn.disabled = state.shards < cost;
      }
      btn.addEventListener('click', () => {
        if (state.shards < cost) return;
        state.shards -= cost;
        state.upgrades[def.id] = cur + 1;
        const hero = getHero();
        const stats = getHeroStats();
        if (hero && def.id === 'vitality') {
          hero.setMaxHp(stats.maxHp, true);
        }
        sfx.playUpgrade();
        renderUpgradeShop();
        updateHud();
      });
    }

    row.append(info, btn);
    dom.statUpgradeList.appendChild(row);
  }
  renderVehicleAndMapShop();
  applyUpgradeSearchFilter();
}

function updateHud() {
  const hero = getHero();
  const stats = getHeroStats();
  const nextXp = xpForLevel(state.level);

  dom.hudLevel.textContent = String(state.level);
  dom.hudShards.textContent = `${state.shards} Shards`;
  const activeClanTag = (typeof onlineProfile !== 'undefined' && onlineProfile.clanId)
    ? `[${onlineProfile.clanId}] `
    : '';
  dom.activeCharLabel.textContent = hero
    ? `${activeClanTag}${hero.name} · ${stats.weapon.name}`
    : 'No Hero';

  const hpPct = hero ? Math.max(0, Math.min(100, (hero.hp / hero.maxHp) * 100)) : 0;
  const xpPct = Math.max(0, Math.min(100, (state.xp / nextXp) * 100));
  const ultraPct = Math.max(0, Math.min(100, state.ultraEnergy));

  dom.barHp.style.width = `${hpPct.toFixed(1)}%`;
  dom.barXp.style.width = `${xpPct.toFixed(1)}%`;
  dom.barUltra.style.width = `${ultraPct.toFixed(1)}%`;
  const maxSh = computeMaxShield(state.upgrades.shield || 0);
  const shPct = maxSh > 0 ? Math.max(0, Math.min(100, (state.shield / maxSh) * 100)) : 0;
  if (dom.barShield) dom.barShield.style.width = `${shPct.toFixed(1)}%`;
  if (dom.hudWave) dom.hudWave.textContent = state.spawnShieldTimer > 0 ? `Shield ${state.spawnShieldTimer.toFixed(1)}s` : `Wave ${state.wave}`;
  if (dom.btnMissile) {
    dom.btnMissile.disabled = state.missileCooldown > 0;
    dom.btnMissile.textContent = state.missileCooldown > 0 ? `Missiles ${state.missileCooldown.toFixed(1)}s` : 'Missiles (R)';
  }
  if (dom.btnFeedPet) {
    const hasPet = Boolean(state.petOwned && state.pet);
    dom.btnFeedPet.classList.toggle('hidden', !hasPet);
    if (hasPet) {
      const pct = Math.round(state.pet.energy);
      dom.btnFeedPet.classList.toggle('tired', state.pet.tired);
      dom.btnFeedPet.textContent = state.pet.tired ? `Feed Pet! ${pct}%` : `Feed (${pct}%)`;
    }
  }
  updateStoryTutorial();

  const ultraReady = ultraPct >= 100;
  dom.btnUltra.disabled = !ultraReady;
  dom.btnUltra.textContent = ultraReady ? 'ULTRA READY!' : `Ultra ${Math.floor(ultraPct)}%`;

  dom.squadStatus.textContent = `Squad: ${countByTeam('ally')} Allies · Enemies: ${countByTeam('enemy')} Bots`;
  dom.btnSoldier.classList.toggle('active', Boolean(hero && hero.spec.id === 'soldier'));
  dom.btnXbot.classList.toggle('active', Boolean(hero && hero.spec.id === 'xbot'));
  updateQuestDisplay();
}

function openDialogue(target) {
  const pool =
    target.team === 'mentor' ? DIALOGUE_LINES.mentor : DIALOGUE_LINES.ally;
  state.dialoguePool = pool;
  state.dialogueIndex = 0;
  renderDialogue();
  dom.dialogueCard.classList.remove('hidden');
}

function renderDialogue() {
  if (!state.dialoguePool || state.dialoguePool.length === 0) return;
  const entry = state.dialoguePool[state.dialogueIndex % state.dialoguePool.length];
  dom.dialogueSpeaker.textContent = entry.speaker;
  dom.dialogueText.textContent = entry.text;
  dom.dialogueTip.textContent = entry.tip;
}

function toggleCameraMode() {
  state.followCamera = !state.followCamera;
  dom.btnCameraMode.textContent = state.followCamera
    ? 'Camera: Follow'
    : 'Camera: Free';
  dom.btnCameraMode.classList.toggle('active', state.followCamera);
}

function cycleGraphics() {
  state.graphicsIdx = (state.graphicsIdx + 1) % state.graphicsCycle.length;
  const key = state.graphicsCycle[state.graphicsIdx];
  world.setGraphicsPreset(key);
  const label = `Graphics: ${GRAPHICS_PRESETS[key].label}`;
  dom.btnGraphics.textContent = label;
  dom.btnMenuGraphics.textContent = label;
  scheduleAutoSave();
}

function cycleLighting() {
  state.lightingIdx = (state.lightingIdx + 1) % state.lightingCycle.length;
  const mode = state.lightingCycle[state.lightingIdx];
  world.setLightingMode(mode);
  const pretty = mode.charAt(0).toUpperCase() + mode.slice(1);
  dom.btnLighting.textContent = `Sky: ${pretty}`;
  scheduleAutoSave();
}

function cycleActiveHero() {
  const controllable = [];
  for (let i = 0; i < state.characters.length; i++) {
    const ch = state.characters[i];
    if (ch.alive && (ch.team === 'hero' || ch.team === 'ally')) {
      controllable.push(i);
    }
  }
  if (controllable.length <= 1) return;

  const currentPos = controllable.indexOf(state.activeIndex);
  const nextIdx = controllable[(currentPos + 1) % controllable.length];
  const prev = getHero();
  if (prev) {
    prev.isPlayer = false;
    prev.team = 'ally';
  }
  state.activeIndex = nextIdx;
  const next = getHero();
  next.isPlayer = true;
  next.team = 'hero';
  next.equipWeapon(getHeroStats().weapon.id);
  state.lastTargetPos.copy(next.position);
  renderEmoteButtons(next.spec);
  updateHud();
}

async function replaceHeroModel(specKey) {
  const current = getHero();
  const x = current ? current.position.x : 0;
  const z = current ? current.position.z : 0;
  const yaw = current ? current.yaw : 0;
  const stats = getHeroStats();

  dom.loadingTitle.textContent = `Loading ${CHARACTER_CATALOG[specKey].label}...`;
  dom.loadingOverlay.classList.remove('hidden');
  try {
    const nextHero = await HumanCharacter.create(specKey, {
      name: CHARACTER_CATALOG[specKey].label,
      team: 'hero',
      isPlayer: true,
      maxHp: stats.maxHp,
      weaponId: stats.weapon.id,
      x,
      z,
      yaw,
    });
    scene.add(nextHero.root);
    if (current) {
      scene.remove(current.root);
      current.dispose();
      state.characters[state.activeIndex] = nextHero;
    } else {
      state.characters.push(nextHero);
      state.activeIndex = state.characters.length - 1;
    }
    state.lastTargetPos.copy(nextHero.position);
    renderEmoteButtons(nextHero.spec);
    updateHud();
    hideError();
  } catch (err) {
    showError(`Failed to switch hero: ${err.message}`);
  } finally {
    dom.loadingOverlay.classList.add('hidden');
  }
}

async function spawnSquadAlly() {
  if (countByTeam('ally') >= MAX_SQUAD_ALLIES) {
    showError(`Maximum squad size reached (${MAX_SQUAD_ALLIES} allies).`);
    return;
  }
  const hireCost = computeTeamHireCost(state.hiredAllies || countByTeam('ally'));
  if (state.shards < hireCost) {
    showEventBanner(`NEED ${hireCost} SHARDS TO HIRE ALLY`);
    return;
  }
  state.shards -= hireCost;
  state.hiredAllies = (state.hiredAllies || 0) + 1;
  scheduleAutoSave();
  const hero = getHero();
  const key = state.npcCounter % 2 === 0 ? 'xbot' : 'soldier';
  state.npcCounter += 1;
  const x = (hero ? hero.position.x : 0) + (Math.random() - 0.5) * 6;
  const z = (hero ? hero.position.z : 0) + (Math.random() - 0.5) * 6;

  const ally = await HumanCharacter.create(key, {
    name: `Ally #${state.npcCounter}`,
    team: 'ally',
    weaponId: state.weaponTier >= 2 ? 'plasma_rifle' : 'pulse_blade',
    x,
    z,
  });
  scene.add(ally.root);
  state.characters.push(ally);
  showEventBanner(`${ally.name} JOINED YOUR SQUAD!`);
  updateHud();
}

async function spawnRogueBot() {
  if (countByTeam('enemy') >= MAX_ENEMIES) {
    showError(`Maximum rogue bots active (${MAX_ENEMIES}).`);
    return;
  }
  const angle = Math.random() * Math.PI * 2;
  const dist = 22 + Math.random() * 20;
  const key = state.npcCounter % 2 === 0 ? 'soldier' : 'xbot';
  state.npcCounter += 1;
  const bot = await HumanCharacter.create(key, {
    name: `Rogue Bot #${state.npcCounter}`,
    team: 'enemy',
    weaponId: 'plasma_rifle',
    x: Math.cos(angle) * dist,
    z: Math.sin(angle) * dist,
  });
  scene.add(bot.root);
  state.characters.push(bot);
  updateHud();
}

const input = new InputController(
  {
    canvas: dom.canvas,
    joystickBase: dom.joystickBase,
    joystickStick: dom.joystickStick,
    btnSprint: dom.btnSprint,
    btnJump: dom.btnJump,
    btnAttack: dom.btnAttack,
    btnUltra: dom.btnUltra,
    btnTalk: dom.btnTalk,
  },
  {
    onToggleCamera: toggleCameraMode,
    onSwitchCharacter: cycleActiveHero,
    onToggleMenu: () => dom.btnToggleMenu.click(),
    onMissile: () => { const h = getHero(); if (h) fireMissileSalvo(h, true); },
    onToggleVehicle: toggleVehicleEntry,
    onToggleUpgrades: () => dom.btnOpenUpgrades.click(),
    onWeaponHotkey: (tier) => {
      if (!state.unlockedWeapons.has(tier)) return;
      const w = WEAPON_TIERS.find((item) => item.tier === tier);
      if (!w) return;
      state.weaponTier = tier;
      const hero = getHero();
      if (hero) hero.equipWeapon(w.id);
      sfx.playUpgrade();
      showEventBanner(`EQUIPPED ${w.name.toUpperCase()}`);
      renderUpgradeShop();
      updateHud();
    },
    onEscape: () => {
      if (!dom.dialogueCard.classList.contains('hidden')) {
        dom.dialogueCard.classList.add('hidden');
      } else if (!dom.upgradeDrawer.classList.contains('hidden')) {
        dom.upgradeDrawer.classList.add('hidden');
      } else if (!dom.drawer.classList.contains('hidden')) {
        dom.drawer.classList.add('hidden');
      } else if (state.started) {
        dom.mainMenu.classList.toggle('hidden');
      }
    },
  }
);

// UI bindings
dom.errorClose.addEventListener('click', hideError);
const RESUME_KEY = 'solaris_resume_state_v1';
let autoSaveTimer = null;

function captureCurrentSaveData() {
  const hero = getHero();
  return {
    version: APP_VERSION,
    started: state.started,
    selectedHeroKey: hero ? hero.spec.id : state.selectedHeroKey,
    level: state.level,
    xp: state.xp,
    shards: state.shards,
    ultraEnergy: state.ultraEnergy,
    weaponTier: state.weaponTier,
    unlockedWeapons: Array.from(state.unlockedWeapons),
    upgrades: { ...state.upgrades },
    botsDefeated: state.botsDefeated,
    crystalsCollected: state.crystalsCollected,
    questStage: state.questStage,
    wave: state.wave,
    crewLevel: state.crewLevel,
    bodyguardCount: state.bodyguardCount,
    normalBodyguardCount: state.normalBodyguardCount || 0,
    bodyguardMasteryLevel: state.bodyguardMasteryLevel || 0,
    hiredAllies: state.hiredAllies,
    squadVehicleCharges: typeof state.squadVehicleCharges === 'number' ? state.squadVehicleCharges : 100,
    ownedVehicles: state.vehicles.map((v) => ({
      type: v.type,
      hp: Math.round(v.hp),
      stowed: Boolean(v.stowed),
      parts: { ...v.parts },
    })),
    demonEyeDefeated: state.demonEyeDefeated,
    missileAutoHoming: state.missileAutoHoming,
    aimLockMode: state.aimLockMode,
    missileShellTier: state.missileShellTier,
    mapId: world.getMapId(),
    storyStep: state.storyStep,
    petOwned: state.petOwned,
    autoFeedPet: Boolean(state.autoFeedPet),
    petLevel: state.petLevel,
    petEnergy: state.pet ? Math.round(state.pet.energy) : state.petEnergy,
    x: hero ? hero.position.x : 0,
    z: hero ? hero.position.z : 0,
    lightingMode: world.getLightingMode(),
    graphicsPreset: world.getGraphicsPreset(),
  };
}

function setSaveStatus(message) {
  if (dom.saveStatusText) {
    dom.saveStatusText.textContent = message;
  }
}

function scheduleAutoSave() {
  if (autoSaveTimer) window.clearTimeout(autoSaveTimer);
  autoSaveTimer = window.setTimeout(() => {
    autoSaveTimer = null;
    const res = saveGameToBrowser(captureCurrentSaveData());
    if (res.ok) {
      setSaveStatus(`Auto-saved at ${new Date(res.savedAt).toLocaleTimeString()}`);
    } else {
      setSaveStatus(`Save warning: ${res.error}`);
    }
  }, 650);
}

function applySaveDataToState(data, restoreStarted = false) {
  if (!data) return;
  if (restoreStarted && typeof data.started === 'boolean') {
    state.started = data.started;
  }
  state.selectedHeroKey = data.selectedHeroKey === 'xbot' ? 'xbot' : 'soldier';
  state.level = Math.max(1, Number(data.level) || 1);
  state.xp = Math.max(0, Number(data.xp) || 0);
  state.shards = Math.max(0, Number(data.shards) || 0);
  state.ultraEnergy = Math.max(0, Math.min(100, Number(data.ultraEnergy) || 0));
  state.weaponTier = Number(data.weaponTier) || 1;
  state.unlockedWeapons = new Set(Array.isArray(data.unlockedWeapons) ? data.unlockedWeapons : [1]);
  state.upgrades = { attack: 0, jump: 0, speed: 0, vitality: 0, ...(data.upgrades || {}) };
  state.botsDefeated = Number(data.botsDefeated) || 0;
  state.crystalsCollected = Number(data.crystalsCollected) || 0;
  state.questStage = Number(data.questStage) || 0;
  state.wave = Math.max(1, Number(data.wave) || 1);
  state.crewLevel = Math.max(0, Number(data.crewLevel) || 0);
  state.bodyguardCount = Math.max(0, Math.min(6, Number(data.bodyguardCount) || 0));
  state.normalBodyguardCount = Math.max(0, Math.min(6, Number(data.normalBodyguardCount) || 0));
  state.bodyguardMasteryLevel = Math.max(0, Math.min(50, Number(data.bodyguardMasteryLevel) || 0));
  state.hiredAllies = Math.max(1, Number(data.hiredAllies) || 1);
  if (typeof data.squadVehicleCharges === 'number') state.squadVehicleCharges = Math.max(0, Math.min(100, data.squadVehicleCharges));
  state.demonEyeDefeated = Boolean(data.demonEyeDefeated);
  if (typeof data.missileAutoHoming === 'boolean') state.missileAutoHoming = data.missileAutoHoming;
  if (data.aimLockMode === 'closest' || data.aimLockMode === 'lowest_hp') state.aimLockMode = data.aimLockMode;
  state.missileShellTier = Math.max(1, Math.min(4, Number(data.missileShellTier) || 1));
  state.pendingVehicles = Array.isArray(data.ownedVehicles) ? data.ownedVehicles : [];
  if (dom.btnAutoHoming) {
    dom.btnAutoHoming.textContent = state.missileAutoHoming ? 'Auto-Homing: On' : 'Auto-Homing: Off';
    dom.btnAutoHoming.classList.toggle('active', state.missileAutoHoming);
  }
  if (dom.btnAimLock) {
    dom.btnAimLock.textContent = state.aimLockMode === 'lowest_hp' ? 'Aim Lock: Lowest HP' : 'Aim Lock: Closest';
  }
  if (data.mapId) world.setMap(data.mapId);
  if (typeof data.storyStep === 'number') state.storyStep = Math.max(0, Math.min(STORY_CHAPTERS.length, data.storyStep));
  if (typeof data.petOwned === 'boolean') state.petOwned = data.petOwned;
  if (typeof data.autoFeedPet === 'boolean') state.autoFeedPet = data.autoFeedPet;
  if (typeof data.petLevel === 'number') state.petLevel = Math.max(1, data.petLevel);
  if (typeof data.petEnergy === 'number') state.petEnergy = Math.max(0, Math.min(100, data.petEnergy));
  state.shield = computeMaxShield(state.upgrades.shield || 0);

  if (data.lightingMode) {
    const lIdx = state.lightingCycle.indexOf(data.lightingMode);
    if (lIdx >= 0) {
      state.lightingIdx = lIdx;
      world.setLightingMode(data.lightingMode);
      const pretty = data.lightingMode.charAt(0).toUpperCase() + data.lightingMode.slice(1);
      dom.btnLighting.textContent = `Sky: ${pretty}`;
    }
  }
  if (data.graphicsPreset && GRAPHICS_PRESETS[data.graphicsPreset]) {
    const gIdx = state.graphicsCycle.indexOf(data.graphicsPreset);
    if (gIdx >= 0) {
      state.graphicsIdx = gIdx;
      world.setGraphicsPreset(data.graphicsPreset);
      const label = `Graphics: ${GRAPHICS_PRESETS[data.graphicsPreset].label}`;
      dom.btnGraphics.textContent = label;
      dom.btnMenuGraphics.textContent = label;
    }
  }
}

function saveResumeState() {
  const payload = captureCurrentSaveData();
  saveGameToBrowser(payload);
  try {
    const envelope = buildSaveEnvelope(payload);
    window.sessionStorage.setItem(RESUME_KEY, JSON.stringify(envelope));
  } catch {
    // Ignore storage quota errors
  }
}

function loadAndClearResumeState() {
  try {
    const raw = window.sessionStorage.getItem(RESUME_KEY);
    if (!raw) return null;
    window.sessionStorage.removeItem(RESUME_KEY);
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

dom.btnUpdateReload.addEventListener('click', () => {
  updater.markReloadedForLatest();
  saveResumeState();
  dom.updateToast.classList.add('hidden');
  reloadWithCacheBust();
});
if (dom.btnCheckUpdate) {
  dom.btnCheckUpdate.addEventListener('click', () => {
    updater.forceCheck();
  });
}

if (dom.btnSaveNow) {
  dom.btnSaveNow.addEventListener('click', () => {
    const res = saveGameToBrowser(captureCurrentSaveData());
    if (res.ok) {
      setSaveStatus(`Saved manually at ${new Date(res.savedAt).toLocaleTimeString()}`);
      showEventBanner('GAME SAVED!');
    } else {
      showError(`Sorry, something went wrong saving to browser storage: ${res.error}`);
    }
  });
}

if (dom.btnExportSave) {
  dom.btnExportSave.addEventListener('click', () => {
    try {
      const info = exportSaveAsJsonFile(captureCurrentSaveData());
      setSaveStatus(`Exported ${info.filename} (${info.bytes} B)`);
      showEventBanner('SAVE EXPORTED AS JSON');
    } catch (err) {
      showError(`Sorry, something went wrong exporting your save: ${err.message}`);
    }
  });
}

if (dom.btnImportSave && dom.inputImportFile) {
  dom.btnImportSave.addEventListener('click', () => {
    dom.inputImportFile.value = '';
    dom.inputImportFile.click();
  });

  dom.inputImportFile.addEventListener('change', async (event) => {
    const file = event.target.files && event.target.files[0];
    if (!file) return;
    if (file.size > MAX_IMPORT_BYTES) {
      showError('Sorry, something went wrong — this JSON file is too large (max 64 KB). Your current game was kept safe.');
      return;
    }

    try {
      const rawText = await file.text();
      const result = sanitizeAndMigrateSave(rawText);
      if (result.status === 'error' || !result.data) {
        const reason = result.warnings[0] || 'Invalid save file.';
        showError(`Sorry, something went wrong — not all data could be restored (${reason}). Your current game was kept safe.`);
        setSaveStatus('Import failed: invalid JSON save');
        return;
      }

      applySaveDataToState(result.data, false);
      const stats = getHeroStats();
      const hero = getHero();
      if (hero) {
        hero.setMaxHp(stats.maxHp, true);
        hero.equipWeapon(stats.weapon.id);
        hero.position.set(result.data.x, 0, result.data.z);
        state.lastTargetPos.copy(hero.position);
      }
      saveGameToBrowser(captureCurrentSaveData());
      renderUpgradeShop();
      updateHud();

      if (result.status === 'partial') {
        const note = result.warnings.slice(0, 2).join(' ');
        showError(`Sorry, something went wrong — not everything could be restored, but most of your progress was recovered. ${note}`);
        setSaveStatus(`Imported with warnings (${result.warnings.length} adjusted)`);
      } else {
        hideError();
        setSaveStatus(`Imported v${result.sourceVersion || 'current'} save successfully`);
        showEventBanner('SAVE RESTORED!');
      }
    } catch {
      showError('Sorry, something went wrong — the save file could not be read. Your current game was kept safe.');
      setSaveStatus('Import failed: file read error');
    }
  });
}

if (dom.btnDeleteSave) {
  dom.btnDeleteSave.addEventListener('click', () => {
    clearBrowserSave();
    setSaveStatus('Browser save cleared');
    showEventBanner('SAVED DATA CLEARED');
  });
}

window.addEventListener('pagehide', () => {
  saveGameToBrowser(captureCurrentSaveData());
});
dom.btnUpdateDismiss.addEventListener('click', () => dom.updateToast.classList.add('hidden'));

dom.menuPickSoldier.addEventListener('click', () => {
  state.selectedHeroKey = 'soldier';
  dom.menuPickSoldier.classList.add('active');
  dom.menuPickXbot.classList.remove('active');
  replaceHeroModel('soldier');
});
dom.menuPickXbot.addEventListener('click', () => {
  state.selectedHeroKey = 'xbot';
  dom.menuPickXbot.classList.add('active');
  dom.menuPickSoldier.classList.remove('active');
  replaceHeroModel('xbot');
});
dom.btnPlayGame.addEventListener('click', () => {
  state.started = true;
  grantSpawnShield(SPAWN_SHIELD_DURATION);
  dom.mainMenu.classList.add('hidden');
  const hero = getHero();
  if (hero) {
    camera.position.set(hero.position.x, hero.position.y + 4.8, hero.position.z + 9.2);
    controls.target.set(hero.position.x, hero.position.y + 1.4, hero.position.z);
    state.lastTargetPos.copy(hero.position);
    controls.update();
  }
  sfx.playJump(false);
});
dom.btnMenuUpgrades.addEventListener('click', () => {
  dom.mainMenu.classList.add('hidden');
  renderUpgradeShop();
  dom.upgradeDrawer.classList.remove('hidden');
});
dom.btnMenuSquad.addEventListener('click', () => {
  dom.mainMenu.classList.add('hidden');
  dom.drawer.classList.remove('hidden');
});
dom.btnMenuGraphics.addEventListener('click', cycleGraphics);

dom.btnOpenMainMenu.addEventListener('click', () => {
  dom.drawer.classList.add('hidden');
  dom.upgradeDrawer.classList.add('hidden');
  dom.mainMenu.classList.remove('hidden');
});

dom.btnToggleMenu.addEventListener('click', () => {
  const hidden = dom.drawer.classList.toggle('hidden');
  dom.btnToggleMenu.setAttribute('aria-expanded', String(!hidden));
});

dom.btnOpenUpgrades.addEventListener('click', () => {
  renderUpgradeShop();
  dom.upgradeDrawer.classList.toggle('hidden');
});
dom.btnCloseUpgrades.addEventListener('click', () => {
  dom.upgradeDrawer.classList.add('hidden');
});

dom.btnSoldier.addEventListener('click', () => {
  const hero = getHero();
  if (hero && hero.spec.id !== 'soldier') replaceHeroModel('soldier');
});
dom.btnXbot.addEventListener('click', () => {
  const hero = getHero();
  if (hero && hero.spec.id !== 'xbot') replaceHeroModel('xbot');
});

dom.btnSpawnAlly.addEventListener('click', () => spawnSquadAlly().catch((e) => showError(e.message)));
dom.btnSpawnEnemy.addEventListener('click', () => spawnRogueBot().catch((e) => showError(e.message)));
dom.btnSwitchNpc.addEventListener('click', cycleActiveHero);
window.addEventListener('keydown', (e) => {
  if (e.code === 'Tab' && state.started) {
    e.preventDefault();
    const nowMs = performance.now();
    if (nowMs - state.lastTabTime < 360) {
      returnToPrimaryHero();
    } else {
      cycleActiveHero();
    }
    state.lastTabTime = nowMs;
  }
});
dom.btnCameraMode.addEventListener('click', toggleCameraMode);
dom.btnLighting.addEventListener('click', cycleLighting);
dom.btnGraphics.addEventListener('click', cycleGraphics);
dom.btnMute.addEventListener('click', () => {
  const muted = sfx.toggleMute();
  dom.btnMute.textContent = muted ? 'SFX: Off' : 'SFX: On';
});

dom.btnReset.addEventListener('click', () => {
  const hero = getHero();
  if (!hero) return;
  const safeReset = findSafeSpawnPosition(0, 0, world.colliders);
  hero.resetPose(safeReset.x, safeReset.z);
  camera.position.set(0, 5.2, 10.5);
  controls.target.set(0, 1.4, 0);
  state.lastTargetPos.set(0, 0, 0);
  controls.update();
  updateHud();
});

dom.btnDialogueNext.addEventListener('click', () => {
  state.dialogueIndex += 1;
  renderDialogue();
});
dom.btnDialogueClose.addEventListener('click', () => {
  dom.dialogueCard.classList.add('hidden');
});

if (dom.btnMissile) {
  dom.btnMissile.addEventListener('click', () => {
    const hero = getHero();
    if (hero) fireMissileSalvo(hero, true);
  });
}
if (dom.btnVehicle) {
  dom.btnVehicle.addEventListener('click', toggleVehicleEntry);
}
if (dom.btnFeedPet) {
  dom.btnFeedPet.addEventListener('click', feedActivePet);
}
if (dom.upgradeSearch) {
  dom.upgradeSearch.addEventListener('input', applyUpgradeSearchFilter);
}
if (dom.btnAutoHoming) {
  dom.btnAutoHoming.addEventListener('click', () => {
    state.missileAutoHoming = !state.missileAutoHoming;
    dom.btnAutoHoming.textContent = state.missileAutoHoming ? 'Auto-Homing: On' : 'Auto-Homing: Off';
    dom.btnAutoHoming.classList.toggle('active', state.missileAutoHoming);
    scheduleAutoSave();
  });
}
if (dom.btnAimLock) {
  dom.btnAimLock.addEventListener('click', () => {
    state.aimLockMode = state.aimLockMode === 'lowest_hp' ? 'closest' : 'lowest_hp';
    dom.btnAimLock.textContent = state.aimLockMode === 'lowest_hp' ? 'Aim Lock: Lowest HP' : 'Aim Lock: Closest';
    scheduleAutoSave();
  });
}
if (dom.btnStorySkip) {
  dom.btnStorySkip.addEventListener('click', () => {
    state.storyStep = STORY_CHAPTERS.length;
    dom.storyBanner.classList.add('hidden');
    showEventBanner('TUTORIAL SKIPPED');
    scheduleAutoSave();
  });
}
if (dom.btnBuyHeal) {
  dom.btnBuyHeal.addEventListener('click', () => {
    if (state.shards < 35) return;
    state.shards -= 35;
    const hero = getHero();
    if (hero) {
      hero.heal(Math.round(hero.maxHp * 0.65));
      spawnShockwaveRing(hero.position.x, 0.25, hero.position.z, 0x22c55e, 3.0, 0.35);
    }
    state.shield = computeMaxShield(state.upgrades.shield || 0);
    for (const ch of state.characters) {
      if (ch.alive && (ch.team === 'ally' || ch.isBodyguard)) {
        ch.heal(Math.round(ch.maxHp * 0.75));
        if (ch.isBodyguard) ch.bgShield = ch.bgMaxShield || 80;
        spawnShockwaveRing(ch.position.x, 0.25, ch.position.z, 0x22c55e, 2.4, 0.35);
      }
    }
    sfx.playCrystal();
    showEventBanner('MEDKIT, SHIELD & CREW RESTORED!');
    renderUpgradeShop();
    updateHud();
    scheduleAutoSave();
  });
}


window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// CI / Software update watcher
const updater = new UpdateWatcher(
  (message) => {
    dom.updateToastText.textContent = message;
    dom.updateToast.classList.remove('hidden');
  },
  (statusLabel) => {
    dom.ciStatusText.textContent = statusLabel;
    dom.menuCiBadge.textContent = statusLabel;
  }
);
updater.start();

// Safe read-only debug state
window.__APP_DEBUG__ = {
  getState: () => ({
    level: state.level,
    xp: state.xp,
    shards: state.shards,
    weaponTier: state.weaponTier,
    ultraEnergy: Math.round(state.ultraEnergy),
    allies: countByTeam('ally'),
    enemies: countByTeam('enemy'),
    petOwned: state.petOwned,
    petEnergy: Math.round(state.petEnergy),
    storyStep: state.storyStep,
    graphics: world.getGraphicsPreset(),
    lighting: world.getLightingMode(),
    started: state.started,
    simulationActive: isSimulationActive({
      started: state.started,
      upgradeOpen: !dom.upgradeDrawer.classList.contains('hidden'),
      dialogueOpen: !dom.dialogueCard.classList.contains('hidden'),
    }),
  }),
  getLogs: () => logger.getLogs(),
};

async function init() {
  logger.info('Init', 'Initializing save state, world, and rigged models');
  const rawSession = loadAndClearResumeState();
  let initialData = null;
  if (rawSession) {
    const parsedSession = sanitizeAndMigrateSave(rawSession, { silentLegacy: true });
    if (parsedSession.data) {
      initialData = parsedSession.data;
      applySaveDataToState(initialData, true);
      if (state.started) {
        dom.mainMenu.classList.add('hidden');
      }
      if (parsedSession.status === 'partial') {
        showError('Sorry, something went wrong — not everything could be restored after reloading, but most of your progress was recovered.');
      }
    }
  } else {
    const saved = loadGameFromBrowser();
    if (saved.status === 'ok' && saved.data) {
      initialData = saved.data;
      applySaveDataToState(initialData, false);
      logger.info('Save', 'Loaded browser save cleanly', { level: initialData.level, shards: initialData.shards, wave: initialData.wave });
      setSaveStatus(`Loaded save (Lv.${initialData.level} · ${initialData.shards} Shards)`);
    } else if (saved.status === 'partial' && saved.data) {
      initialData = saved.data;
      applySaveDataToState(initialData, false);
      const hint = saved.warnings[0] || 'Some fields were reset.';
      showError(`Sorry, something went wrong — not everything could be restored from your browser save, but most of your progress was recovered. ${hint}`);
      setSaveStatus(`Recovered save with warnings (${saved.warnings.length})`);
    } else if (saved.status === 'error') {
      showError('Sorry, something went wrong — your previous browser save could not be read. Starting fresh.');
      setSaveStatus('Previous save corrupted; starting fresh');
    }
  }

  try {
    const startStats = getHeroStats();
    const heroKey = state.selectedHeroKey || 'soldier';
    const hero = await HumanCharacter.create(heroKey, {
      name: CHARACTER_CATALOG[heroKey].label,
      team: 'hero',
      isPlayer: true,
      maxHp: startStats.maxHp,
      weaponId: startStats.weapon.id,
      x: findSafeSpawnPosition(initialData && Number.isFinite(initialData.x) ? initialData.x : 0, initialData && Number.isFinite(initialData.z) ? initialData.z : 0, world.colliders).x,
      z: findSafeSpawnPosition(initialData && Number.isFinite(initialData.x) ? initialData.x : 0, initialData && Number.isFinite(initialData.z) ? initialData.z : 0, world.colliders).z,
    });
    scene.add(hero.root);
    state.characters.push(hero);

    // Mentor NPC for quests & dialogue
    const mentor = await HumanCharacter.create('xbot', {
      name: 'Commander Nova',
      team: 'mentor',
      x: -4.8,
      z: -5.4,
      yaw: 0.7,
    });
    scene.add(mentor.root);
    state.characters.push(mentor);

    // Friendly starting squad ally
    const ally = await HumanCharacter.create('xbot', {
      name: 'Ally #1',
      team: 'ally',
      weaponId: 'pulse_blade',
      x: 4.0,
      z: -2.2,
    });
    scene.add(ally.root);
    state.characters.push(ally);

    // Starting Rogue Bots patrolling outer plaza
    const botSpots = [
      [18, -14],
      [-19, -15],
      [4, -26],
    ];
    for (let i = 0; i < botSpots.length; i++) {
      const [bx, bz] = botSpots[i];
      const bot = await HumanCharacter.create(i % 2 === 0 ? 'soldier' : 'xbot', {
        name: `Rogue Bot #${i + 1}`,
        team: 'enemy',
        weaponId: 'plasma_rifle',
        x: bx,
        z: bz,
      });
      scene.add(bot.root);
      state.characters.push(bot);
    }

    if (state.petOwned) {
      await spawnOrRestorePet();
    }
    const existingRocket = state.bodyguards.filter((b) => (b.guardRole || 'rocket') === 'rocket').length;
    for (let i = existingRocket; i < state.bodyguardCount; i++) {
      await spawnBodyguardBot('rocket', i);
    }
    const existingNormal = state.bodyguards.filter((b) => b.guardRole === 'normal').length;
    for (let i = existingNormal; i < (state.normalBodyguardCount || 0); i++) {
      await spawnBodyguardBot('normal', i);
    }
    // Restore purchased vehicles cleanly inside safe arena bounds!
    if (Array.isArray(state.pendingVehicles) && state.pendingVehicles.length > 0 && state.vehicles.length === 0) {
      for (const pv of state.pendingVehicles) {
        const safe = clampVehicleSpawnPosition(
          pv.type === 'jet' ? -6 : 6,
          4,
          world.colliders,
          ARENA_HALF_SIZE,
          8
        );
        const veh = new ArenaVehicle(pv.type, { x: safe.x, z: safe.z, parts: pv.parts });
        if (typeof pv.hp === 'number') veh.hp = Math.max(0, Math.min(veh.maxHp, pv.hp));
        veh.stowed = Boolean(pv.stowed);
        veh.root.visible = !veh.stowed;
        veh._syncDamageVisuals();
        scene.add(veh.root);
        state.vehicles.push(veh);
      }
      logger.info('Save', `Restored ${state.vehicles.length} owned vehicles from browser save`);
    }
    state.npcCounter = 4;
    state.lastTargetPos.copy(hero.position);
    renderEmoteButtons(hero.spec);
    renderUpgradeShop();
    updateHud();
    dom.loadingOverlay.classList.add('hidden');
  } catch (err) {
    logger.error('Init', 'Failed to initialize 3D Arena', err && err.stack ? err.stack : String(err));
    dom.loadingTitle.textContent = 'Load Error';
    dom.loadingDetail.textContent = err.message;
    showError(`3D Arena failed to start: ${err.message}`);
  } finally {
    dom.loadingOverlay.classList.add('hidden');
  }
}

init();

let lastTime = performance.now();
let hudAccum = 0;

function animate(now) {
  requestAnimationFrame(animate);
  const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
  lastTime = now;
  const elapsed = now * 0.001;

  const hero = getHero();
  const stats = getHeroStats();

  const simActive = isSimCurrentlyActive();

  if (!simActive) {
    state.wasSimActive = false;
    sfx.setPaused(true);
    if (typeof document !== 'undefined' && document.pointerLockElement === dom.canvas) {
      try { document.exitPointerLock(); } catch { /* ignore */ }
    }
    // Only animate gentle showcase orbit on the initial start screen; freeze simulation completely when paused!
    if (!state.started && hero) {
      hero.playAnimation(hero.spec.clips.idle, 0.15);
      hero.mixer.update(dt);
      hero._updateSharedVisuals(dt, elapsed, camera);
      const orbitAngle = elapsed * 0.28;
      camera.position.set(
        hero.position.x + Math.sin(orbitAngle) * 7.8,
        hero.position.y + 3.2,
        hero.position.z + Math.cos(orbitAngle) * 7.8
      );
      controls.target.set(hero.position.x, hero.position.y + 1.25, hero.position.z);
      world.update(dt, elapsed);
      controls.update();
    }
    renderer.render(scene, camera);
    return;
  }

  // Resume audio and grant fresh shield whenever resuming from pause!
  sfx.setPaused(false);
  if (!state.primaryHero && hero && hero.isPlayer) state.primaryHero = hero;
  if (typeof p2pSession !== 'undefined' && p2pSession.getActiveRoom()) {
    if (hero) {
      p2pSession.sendLeanState({
        x: hero.position.x,
        y: hero.position.y,
        z: hero.position.z,
        ry: hero.rotationY || 0,
        hp: hero.hp,
        maxHp: hero.maxHp,
        heroKey: hero.key || 'soldier',
        inVehicle: Boolean(state.activeVehicle && state.activeVehicle.alive),
        alive: hero.alive,
        guards: state.upgrades?.normalBodyguardCount || 0,
      }, 90);
    }
    const lerpAlpha = Math.min(1, dt * 12);
    for (const entry of remotePeerAvatars.values()) {
      entry.group.position.x += (entry.targetX - entry.group.position.x) * lerpAlpha;
      entry.group.position.y += (entry.targetY - entry.group.position.y) * lerpAlpha;
      entry.group.position.z += (entry.targetZ - entry.group.position.z) * lerpAlpha;
      entry.group.rotation.y += (entry.targetRy - entry.group.rotation.y) * lerpAlpha;
    }
  }
  // Smooth camera follow while driving/flying a vehicle
  if (state.activeVehicle && state.activeVehicle.alive) {
    const vp = state.activeVehicle.position;
    deltaTarget.set(vp.x - controls.target.x, (vp.y + 1.4) - controls.target.y, vp.z - controls.target.z);
    controls.target.add(deltaTarget);
    camera.position.add(deltaTarget);
  }
  // Auto-Fire when Hero Attack upgrade is maxed (>= 10)
  if (state.autoFireCooldown > 0) state.autoFireCooldown = Math.max(0, state.autoFireCooldown - dt);
  if (hero && hero.alive && (state.upgrades.attack || 0) >= 10 && state.autoFireCooldown <= 0) {
    const autoTarget = pickAimLockTarget(hero.position.x, hero.position.z, state.characters.filter((c) => c.alive && c.team === 'enemy'), state.aimLockMode || 'lowest_hp', 42);
    if (autoTarget) {
      const adx = autoTarget.position.x - hero.position.x;
      const adz = autoTarget.position.z - hero.position.z;
      const ad = Math.max(0.01, Math.hypot(adx, adz));
      fireProjectile(hero, adx / ad, adz / ad, true);
      state.autoFireCooldown = 0.28;
    }
  }
  // Auto-Rocket when Hero Missile upgrade is maxed (>= 10)
  if (hero && hero.alive && (state.upgrades.missile || 0) >= 10 && state.missileCooldown <= 0) {
    const hasE = state.characters.some((c) => c.alive && c.team === 'enemy' && Math.hypot(c.position.x - hero.position.x, c.position.z - hero.position.z) < 46);
    if (hasE) {
      fireMissileSalvo(hero, true);
      state.missileCooldown = 4.2;
    }
  }
  // Enforce mobile-safe active vehicle cap (explode/despawn excess unmanned vehicles)
  const maxVeh = getMaxActiveVehicles(isDesktopClient);
  const liveVeh = state.vehicles.filter((vv) => vv.alive);
  if (liveVeh.length > maxVeh) {
    const extra = liveVeh.find((vv) => vv !== state.activeVehicle);
    if (extra) {
      spawnBurst(extra.position.x, 1.0, extra.position.z, 0xf97316, 12, 10);
      extra.alive = false;
      scene.remove(extra.root);
    }
  }
  // Auto-feed pet if enabled and energy <= 20%
  if (state.autoFeedPet && state.petOwned && state.pet && state.pet.energy <= 20 && state.shards >= 25) {
    state.shards -= 25;
    state.pet.feed(100);
    state.petEnergy = 100;
  }
  // Update Giant Bomber & Jet Escort Airstrikes
  for (let ai = state.airstrikes.length - 1; ai >= 0; ai--) {
    const strike = state.airstrikes[ai];
    strike.z += 38 * dt;
    strike.mesh.position.z = strike.z;
    strike.bombTimer -= dt;
    if (strike.bombTimer <= 0 && strike.z > -ARENA_HALF_SIZE + 5 && strike.z < ARENA_HALF_SIZE - 5) {
      strike.bombTimer = 0.24;
      const bx = (Math.random() - 0.5) * 34;
      spawnShockwaveRing(bx, 0.3, strike.z, 0xf97316, 9.0, 0.45);
      spawnBurst(bx, 1.4, strike.z, 0xfbbf24, 18, 12);
      sfx.playUltra();
      for (const ch of [...state.characters]) {
        if (ch.alive && ch.team === 'enemy' && Math.hypot(ch.position.x - bx, ch.position.z - strike.z) < 12) {
          const dead = ch.takeDamage(ch.isBoss ? 220 : 9999, bx, strike.z);
          if (dead) handleEnemyDefeated(ch);
        }
      }
    }
    if (strike.z > ARENA_HALF_SIZE + 35) {
      scene.remove(strike.mesh);
      state.airstrikes.splice(ai, 1);
    }
  }
  if (!state.wasSimActive) {
    state.wasSimActive = true;
    grantSpawnShield(SPAWN_SHIELD_DURATION);
  }
  // Red vision damage vignette fade
  if (dom.damageVignette) {
    if (state.redVisionTimer > 0) {
      state.redVisionTimer = Math.max(0, state.redVisionTimer - dt);
      dom.damageVignette.classList.remove('hidden');
      dom.damageVignette.style.opacity = String(Math.min(1, state.redVisionTimer / 0.28));
    } else {
      dom.damageVignette.classList.add('hidden');
    }
  }
  // Mobile nearest-enemy directional red arrow
  if (dom.enemyPointer && hero && hero.alive && !isDesktopClient) {
    const nearest = pickAimLockTarget(hero.position.x, hero.position.z, state.characters.filter((c) => c.alive && c.team === 'enemy'), 'closest', 90);
    if (nearest) {
      const ang = Math.atan2(nearest.position.x - hero.position.x, nearest.position.z - hero.position.z);
      dom.enemyPointer.classList.remove('hidden');
      dom.enemyPointer.style.transform = `translate(-50%, -92px) rotate(${Math.round((-ang * 180) / Math.PI)}deg)`;
    } else {
      dom.enemyPointer.classList.add('hidden');
    }
  }

  // Passive ultra recharge & spawn protection shield tick
  state.ultraEnergy = Math.min(100, state.ultraEnergy + dt * 3.8);
  if (state.spawnShieldTimer > 0) {
    state.spawnShieldTimer = Math.max(0, state.spawnShieldTimer - dt);
  }
  if (state.vehicleRamCooldown > 0) {
    state.vehicleRamCooldown = Math.max(0, state.vehicleRamCooldown - dt);
  }
  if (hero && state.spawnShieldTimer > 0) {
    spawnShieldBubble.visible = true;
    spawnShieldBubble.position.set(hero.position.x, hero.position.y + 1.05, hero.position.z);
    const pulse = 1 + Math.sin(elapsed * 12) * 0.06;
    spawnShieldBubble.scale.setScalar(state.activeVehicle ? 2.1 * pulse : pulse);
    spawnShieldBubble.material.opacity = state.spawnShieldTimer < 1.0 ? 0.14 + Math.sin(elapsed * 22) * 0.1 : 0.24;
  } else {
    spawnShieldBubble.visible = false;
  }
  if (state.missileCooldown > 0) state.missileCooldown = Math.max(0, state.missileCooldown - dt);
  const maxShield = computeMaxShield(state.upgrades.shield || 0);
  if (state.shieldRegenDelay > 0) {
    state.shieldRegenDelay -= dt;
  } else if (state.shield < maxShield) {
    state.shield = Math.min(maxShield, state.shield + dt * (10 + (state.upgrades.shield || 0) * 4));
  }

  // Update vehicles & proximity enter button
  let closestVeh = null;
  let closestVehDist = 5.2;
  for (const v of state.vehicles) {
    if (v.stowed) {
      v.root.visible = false;
      continue;
    }
    // Rotate roof turret smoothly toward closest enemy!
    if (v.alive && v.turretHead) {
      let nearestE = null;
      let nearestD = 34;
      for (const ch of state.characters) {
        if (!ch.alive || ch.team !== 'enemy') continue;
        const dd = Math.hypot(ch.position.x - v.position.x, ch.position.z - v.position.z);
        if (dd < nearestD) {
          nearestD = dd;
          nearestE = ch;
        }
      }
      if (nearestE) {
        v.aimTurretAt(nearestE.position.x, nearestE.position.z, dt);
        // If crew-piloted (or parked with upgraded crew), turret fires automatically!
        if (!v.occupied && (state.crewLevel > 0 || v.crewPilot) && v.fireCooldown <= 0) {
          v.fireCooldown = v.type === 'jet' ? 0.55 : 0.72;
          const dx = (nearestE.position.x - v.position.x) / Math.max(0.01, nearestD);
          const dz = (nearestE.position.z - v.position.z) / Math.max(0.01, nearestD);
          fireProjectile({ team: 'ally', position: v.position, getMuzzleWorldPosition: (vec) => v.getMuzzleWorldPosition(vec) }, dx, dz, false);
        }
      }
    }
    const daemonVeh = state.weaponTier === 6;
    if (v.setDaemonMode) v.setDaemonMode(daemonVeh);
    // Autonomous Daemon-possessed vehicle drives & fires when exited!
    if (daemonVeh && v.alive && !v.occupied && !v.stowed) {
      let targetE = null;
      let bestD = 42;
      for (const ch of state.characters) {
        if (!ch.alive || ch.team !== 'enemy') continue;
        const dd = Math.hypot(ch.position.x - v.position.x, ch.position.z - v.position.z);
        if (dd < bestD) { bestD = dd; targetE = ch; }
      }
      if (targetE) {
        const dx = (targetE.position.x - v.position.x) / Math.max(0.01, bestD);
        const dz = (targetE.position.z - v.position.z) / Math.max(0.01, bestD);
        v.yaw = Math.atan2(dx, dz);
        v.root.rotation.y = v.yaw;
        if (bestD > 10) {
          v.position.x = Math.max(-(ARENA_HALF_SIZE - 5), Math.min(ARENA_HALF_SIZE - 5, v.position.x + dx * 9.5 * dt));
          v.position.z = Math.max(-(ARENA_HALF_SIZE - 5), Math.min(ARENA_HALF_SIZE - 5, v.position.z + dz * 9.5 * dt));
        }
        if (v.fireCooldown <= 0) {
          v.fireCooldown = 0.52;
          fireProjectile({ team: 'ally', daemonInfected: true, position: v.position, getMuzzleWorldPosition: (vec) => v.getMuzzleWorldPosition(vec) }, dx, dz, false);
        }
      }
    }
    v.updateVisuals(dt, elapsed, camera);
    if (v.alive && v !== state.activeVehicle && hero) {
      const vd = Math.hypot(v.position.x - hero.position.x, v.position.z - hero.position.z);
      if (vd > 44) {
        v.stowed = true;
        v.root.visible = false;
        logger.debug('Vehicle', `Auto-despawned distant ${v.name}`, { distance: vd.toFixed(1) });
        continue;
      }
      if (vd < closestVehDist) {
        closestVehDist = vd;
        closestVeh = v;
      }
    }
  }
  state.nearbyVehicle = closestVeh;
  if (dom.btnVehicle) {
    dom.btnVehicle.classList.toggle('hidden', !state.activeVehicle && !closestVeh);
  }

  // Medkit healing pickups
  if (hero && hero.alive) {
    for (const m of world.medkits) {
      if (!m.active) continue;
      if (Math.hypot(hero.position.x - m.x, hero.position.z - m.z) < 2.1) {
        m.active = false;
        m.respawnTimer = 20;
        m.mesh.visible = false;
        hero.heal(m.healAmount);
        state.shield = Math.min(maxShield, state.shield + 35);
        sfx.playCrystal();
        spawnBurst(m.x, m.baseY, m.z, 0x22c55e, 14, 8);
        showEventBanner('+55 HP MEDKIT!');
      }
    }
  }

  if (hero && hero.alive) {
    const move = input.getMovement();
    const wantsJump = input.consumeJump();
    const wantsAttack = input.consumeAttack();
    const wantsUltra = input.consumeUltra();
    const wantsTalk = input.consumeInteract();

    if (wantsAttack) triggerHeroAttack();
    if (wantsUltra) triggerUltraAttack();

    camera.getWorldDirection(camForward);
    camForward.y = 0;
    if (camForward.lengthSq() > 1e-6) camForward.normalize();
    else camForward.set(0, 0, -1);
    camRight.crossVectors(camForward, worldUp).normalize();

    const dirX = camRight.x * move.x - camForward.x * move.z;
    const dirZ = camRight.z * move.x - camForward.z * move.z;
    const dirLen = Math.hypot(dirX, dirZ);
    const nx = dirLen > 1e-5 ? dirX / dirLen : 0;
    const nz = dirLen > 1e-5 ? dirZ / dirLen : 0;

    if (state.activeVehicle && state.activeVehicle.alive) {
      const v = state.activeVehicle;
      const mob = v.getMobilityState();
      const mobFactor = mob === 'disabled' ? 0 : mob === 'damaged' ? 0.52 : 1.0;
      const vSpd = v.computeMaxSpeed() * mobFactor * move.magnitude;
      v.speed = vSpd;
      if (move.magnitude > 0.08 && mobFactor > 0) {
        v.yaw = Math.atan2(nx, nz);
        v.root.rotation.y = v.yaw;
        v.position.x += nx * vSpd * dt;
        v.position.z += nz * vSpd * dt;
        const limit = ARENA_HALF_SIZE - 4;
        const hitWall = Math.abs(v.position.x) > limit || Math.abs(v.position.z) > limit;
        v.position.x = Math.max(-limit, Math.min(limit, v.position.x));
        v.position.z = Math.max(-limit, Math.min(limit, v.position.z));

        if (hitWall && state.vehicleRamCooldown <= 0 && vSpd >= 4.0) {
          const ram = computeVehicleRamOutcome(vSpd, 'wall');
          state.vehicleRamCooldown = 0.55;
          const wrecked = v.takeDamage(ram.selfDamageToVehicle);
          state.screenShake = Math.max(state.screenShake, 0.35);
          spawnBurst(v.position.x, 1.0, v.position.z, 0xf97316, 12, 9);
          sfx.playHit();
          logger.warn('Vehicle', `Wall ram impact on ${v.name}`, { speed: vSpd.toFixed(1), dmg: ram.selfDamageToVehicle });
          if (wrecked) {
            toggleVehicleEntry();
            showEventBanner(`${v.name.toUpperCase()} WRECKED!`);
          }
        }

        if (state.vehicleRamCooldown <= 0 && vSpd >= 4.0) {
          for (const col of world.colliders) {
            if (col.active === false) continue;
            const dCol = Math.hypot(v.position.x - col.x, v.position.z - col.z);
            if (dCol < (col.r || 1.5) + 2.1) {
              const ram = computeVehicleRamOutcome(vSpd, 'pillar');
              state.vehicleRamCooldown = 0.6;
              const nxP = (v.position.x - col.x) / Math.max(0.01, dCol);
              const nzP = (v.position.z - col.z) / Math.max(0.01, dCol);
              v.position.x = col.x + nxP * ((col.r || 1.5) + 2.25);
              v.position.z = col.z + nzP * ((col.r || 1.5) + 2.25);
              const wrecked = v.takeDamage(ram.selfDamageToVehicle);
              state.screenShake = Math.max(state.screenShake, 0.4);
              spawnBurst(v.position.x, 1.2, v.position.z, 0xfbbf24, 14, 10);
              sfx.playHit();
              logger.warn('Vehicle', `Pillar/tower ram impact on ${v.name}`, { speed: vSpd.toFixed(1), dmg: ram.selfDamageToVehicle });
              if (wrecked) {
                toggleVehicleEntry();
                showEventBanner(`${v.name.toUpperCase()} WRECKED!`);
              }
              break;
            }
          }
        }

        for (const ch of state.characters) {
          if (!ch.alive || ch.team !== 'enemy') continue;
          const dBot = Math.hypot(ch.position.x - v.position.x, ch.position.z - v.position.z);
          const hitDist = ch.isBoss ? 3.5 : 2.6;
          if (dBot < hitDist && vSpd >= 3.2) {
            const ram = computeVehicleRamOutcome(vSpd, ch.isBoss ? 'boss' : 'enemy');
            const rx = (ch.position.x - v.position.x) / Math.max(0.01, dBot);
            const rz = (ch.position.z - v.position.z) / Math.max(0.01, dBot);
            ch.launch(rx * ram.knockbackSpeed, ram.launchVy, rz * ram.knockbackSpeed);
            const dead = ch.takeDamage(ram.ramDamageToTarget, v.position.x, v.position.z);
            spawnBurst(ch.position.x, 1.2, ch.position.z, ch.isBoss ? 0xf43f5e : 0x38bdf8, 16, 12);
            sfx.playSlam();
            state.screenShake = Math.max(state.screenShake, ch.isBoss ? 0.5 : 0.25);
            if (ram.selfDamageToVehicle > 0 && state.vehicleRamCooldown <= 0) {
              state.vehicleRamCooldown = 0.45;
              const wrecked = v.takeDamage(ram.selfDamageToVehicle);
              if (wrecked) {
                toggleVehicleEntry();
                showEventBanner(`${v.name.toUpperCase()} WRECKED!`);
              }
            }
            if (dead) handleEnemyDefeated(ch);
          }
        }
      }
      hero.position.set(v.position.x, v.position.y, v.position.z);
      hero.yaw = v.yaw;
      if (wantsAttack && v.fireCooldown <= 0) {
        v.fireCooldown = v.type === 'jet' ? 0.16 : 0.28;
        fireProjectile(hero, Math.sin(v.yaw), Math.cos(v.yaw), true);
      }
    }
    const motion = state.activeVehicle ? { jumpedType: null, slammed: false } : hero.updatePlayer(
      dt,
      elapsed,
      nx,
      nz,
      move.magnitude,
      move.sprint,
      wantsJump,
      world.colliders,
      camera,
      stats
    );

    if (move.magnitude > 0.25) {
      state.storyMoved = true;
    }
    if (motion.jumpedType) {
      state.storyJumped = true;
      sfx.playJump(motion.jumpedType === 'double');
      if (motion.jumpedType === 'double') {
        spawnShockwaveRing(hero.position.x, hero.position.y + 0.1, hero.position.z, 0x38bdf8, 3.2, 0.28);
      }
    }

    if (motion.slammed && shouldTriggerGroundSlam(4.2, 4.2)) {
      // Destroy incoming enemy projectiles within 9m on Ground Slam!
      for (let pi = state.projectiles.length - 1; pi >= 0; pi--) {
        const proj = state.projectiles[pi];
        if (proj.team !== 'enemy') continue;
        if (Math.hypot(proj.mesh.position.x - hero.position.x, proj.mesh.position.z - hero.position.z) < 9.0) {
          scene.remove(proj.mesh);
          proj.mesh.traverse((obj) => {
            if (obj.isMesh) {
              if (obj.geometry) obj.geometry.dispose();
              if (obj.material) obj.material.dispose();
            }
          });
          state.projectiles.splice(pi, 1);
        }
      }
      sfx.playSlam();
      state.screenShake = 0.4;
      spawnShockwaveRing(hero.position.x, 0.15, hero.position.z, 0x22c55e, 9.5, 0.45);
      spawnBurst(hero.position.x, 0.4, hero.position.z, 0x38bdf8, 18, 10);
      for (const ch of state.characters) {
        if (ch.alive && ch.team === 'enemy') {
          const d = Math.hypot(ch.position.x - hero.position.x, ch.position.z - hero.position.z);
          if (d < 9.5) {
            const dead = ch.takeDamage(Math.round(stats.damage * 1.4), hero.position.x, hero.position.z);
            if (dead) handleEnemyDefeated(ch);
          }
        }
      }
    }

    // Jump pads
    for (const pad of world.jumpPads) {
      const d = Math.hypot(hero.position.x - pad.x, hero.position.z - pad.z);
      if (d < pad.r && hero.position.y < 1.2 && hero.verticalVelocity <= 2) {
        hero.verticalVelocity = pad.boost;
        hero.grounded = false;
        hero.jumpsRemaining = 1;
        sfx.playJumpPad();
        spawnShockwaveRing(pad.x, 0.35, pad.z, 0x22c55e, 5.2, 0.35);
      }
    }

    // Energy crystal pickups
    for (const c of world.crystals) {
      if (!c.active) continue;
      const d = Math.hypot(hero.position.x - c.x, hero.position.z - c.z);
      if (d < 2.2) {
        c.active = false;
        c.respawnTimer = 18;
        c.mesh.visible = false;
        state.crystalsCollected += 1;
        state.ultraEnergy = Math.min(100, state.ultraEnergy + 15);
        hero.heal(16);
        sfx.playCrystal();
        spawnBurst(c.x, c.baseY, c.z, 0xfbbf24, 12, 8);
        grantXpAndShards(c.xp, c.value);
        updateQuestDisplay();
      }
    }

    // Nearby NPC dialogue detection
    let closestNpc = null;
    let closestDist = 5.5;
    for (const ch of state.characters) {
      if (!ch.alive || ch === hero || (ch.team !== 'mentor' && ch.team !== 'ally')) continue;
      const d = Math.hypot(ch.position.x - hero.position.x, ch.position.z - hero.position.z);
      if (d < closestDist) {
        closestDist = d;
        closestNpc = ch;
      }
    }
    state.nearbyTalkTarget = closestNpc;
    dom.btnTalk.classList.toggle('hidden', !closestNpc);
    if (wantsTalk && closestNpc) {
      openDialogue(closestNpc);
    }

    world.selectionRing.position.x = hero.position.x;
    world.selectionRing.position.z = hero.position.z;

    if (state.followCamera) {
      desiredTarget.set(hero.position.x, hero.position.y + 1.45, hero.position.z);
      deltaTarget.copy(hero.position).sub(state.lastTargetPos);
      camera.position.add(deltaTarget);
      controls.target.lerp(desiredTarget, Math.min(1, dt * 8));
      state.lastTargetPos.copy(hero.position);
    }
  }

  // Passive Healing Factor + Bodyguard healing aura & safe ring orbit rockets
  if (hero && hero.alive) {
    const passiveHeal = (state.upgrades.healFactor || 0) * 4;
    const activeGuards = state.bodyguards.filter((bg) => bg.alive);
    const bgBenefit = computeBodyguardBenefit(activeGuards.length);
    const totalHealPerSec = passiveHeal + bgBenefit.healPerSecond;
    if (totalHealPerSec > 0 && hero.hp < hero.maxHp) {
      hero.heal(totalHealPerSec * dt);
    }

    for (let i = 0; i < activeGuards.length; i++) {
      const bg = activeGuards[i];
      // Two spacious concentric rings so 12 guards never crowd or trap the player
      const isNormalBg = bg.guardRole === 'normal';
      const radius = state.activeVehicle ? (isNormalBg ? 9.4 : 13.0) : (isNormalBg ? 7.8 : 11.4);
      const slotAng = elapsed * 0.45 + (Math.PI * 2 * i) / Math.max(1, activeGuards.length);
      const gx = hero.position.x + Math.cos(slotAng) * radius;
      const gz = hero.position.z + Math.sin(slotAng) * radius;
      const dG = Math.hypot(gx - bg.position.x, gz - bg.position.z);
      if (dG > 1.2) {
        bg.position.x += ((gx - bg.position.x) / dG) * Math.min(dG, 8.5 * dt);
        bg.position.z += ((gz - bg.position.z) / dG) * Math.min(dG, 8.5 * dt);
      }
      bg.rocketTimer = (bg.rocketTimer || 1.6) - dt;
      if (bg.rocketTimer <= 0) {
        bg.rocketTimer = 2.6;
        fireMissileSalvo(bg, false);
      }
    }
  }

  // Charmed enemies fight for you until timer expires, then explode!
  for (const ch of state.characters) {
    if (!ch.alive) continue;
    if (ch.charmedTimer > 0) {
      ch.charmedTimer -= dt;
      if (ch.charmedTimer <= 0) {
        ch.alive = false;
        ch.hp = 0;
        spawnShockwaveRing(ch.position.x, 0.25, ch.position.z, 0xe11d48, 12.5, 0.65);
        spawnBurst(ch.position.x, 1.4, ch.position.z, 0xf97316, 36, 18);
        state.screenShake = Math.max(state.screenShake, 0.55);
        // Super Explosion spreads infection & blasts nearby enemies!
        for (const other of state.characters) {
          if (!other.alive || other === ch || other.team !== 'enemy') continue;
          const od = Math.hypot(other.position.x - ch.position.x, other.position.z - ch.position.z);
          if (od < 11) {
            if (!other.isBoss) {
              if (Math.random() <= computeDaemonSpreadChance(od, 11.5)) infectWithDaemon(other);
            } else {
              if (other === hero) damageHeroWithArmorAndShield(hero, 260, ch.position.x, ch.position.z); else other.takeDamage(260, ch.position.x, ch.position.z);
            }
          }
        }
        handleEnemyDefeated(ch);
      }
    }
    // Ally & Enemy Ults when charged
    if (ch !== hero && ch.team !== 'mentor' && !ch.isBoss) {
      ch.ultEnergy = Math.min(100, (ch.ultEnergy || 0) + dt * 5.5);
      if (ch.ultEnergy >= 100 && hero && hero.alive) {
        ch.ultEnergy = 0;
        if (ch.team === 'enemy' && Math.hypot(ch.position.x - hero.position.x, ch.position.z - hero.position.z) < 22) {
          fireMissileSalvo(ch, false);
        } else if (ch.team === 'ally') {
          const hasNearbyEnemy = state.characters.some(
            (e) => e.alive && e.team === 'enemy' && Math.hypot(e.position.x - ch.position.x, e.position.z - ch.position.z) < 22
          );
          if (hasNearbyEnemy) {
            spawnShockwaveRing(ch.position.x, 0.2, ch.position.z, 0x22c55e, 6, 0.35);
            fireMissileSalvo(ch, false);
          } else {
            ch.ultEnergy = 100;
          }
        }
      }
    }
  }

  // Soft unit-to-unit separation so characters never overlap inside each other
  for (let i = 0; i < state.characters.length; i++) {
    const a = state.characters[i];
    if (!a.alive || a.inVehicle) continue;
    for (let j = i + 1; j < state.characters.length; j++) {
      const b = state.characters[j];
      if (!b.alive || b.inVehicle) continue;
      const dx = b.position.x - a.position.x;
      const dz = b.position.z - a.position.z;
      const dist = Math.hypot(dx, dz);
      const minSep = (a.isBoss || b.isBoss) ? 3.2 : 1.7;
      if (dist < minSep) {
        const nx = dist > 0.001 ? dx / dist : Math.cos(i + j);
        const nz = dist > 0.001 ? dz / dist : Math.sin(i + j);
        const push = (minSep - dist) * 0.5;
        if (a !== hero) { a.position.x -= nx * push; a.position.z -= nz * push; }
        if (b !== hero) { b.position.x += nx * push; b.position.z += nz * push; }
      }
    }
  }

  // Mechanical Pet AI & fatigue update
  if (state.pet && hero && hero.alive) {
    state.pet.update(
      dt,
      hero,
      state.characters,
      (petObj, dx, dz, dmg) => {
        const mesh = buildProjectileGroup(2, 0x06b6d4, false);
        mesh.position.set(petObj.position.x, 0.85, petObj.position.z);
        mesh.rotation.y = Math.atan2(dx, dz);
        scene.add(mesh);
        state.projectiles.push({
          mesh,
          team: 'ally',
          fromHero: false,
          vx: dx * 34,
          vz: dz * 34,
          damage: dmg,
          color: 0x06b6d4,
          life: 1.4,
        });
      },
      () => {
        showEventBanner('BOLT-9 IS TIRED! FEED PET (25)');
        sfx.playHit();
        updateHud();
      }
    );
    state.petEnergy = state.pet.energy;
  }

  // Telegraphed giant orbital missiles update
  for (let i = state.orbitalStrikes.length - 1; i >= 0; i--) {
    const s = state.orbitalStrikes[i];
    s.timer -= dt;
    const progress = Math.max(0, Math.min(1, 1 - s.timer / s.maxTimer));
    s.innerFill.scale.setScalar(0.08 + progress * 0.92);
    s.outerRing.material.opacity = 0.55 + Math.abs(Math.sin(elapsed * 14)) * 0.4;
    s.missile.position.y = Math.max(0.8, 42 * (1 - progress));

    if (s.timer <= 0) {
      scene.remove(s.outerRing);
      scene.remove(s.innerFill);
      scene.remove(s.missile);
      s.outerRing.geometry.dispose();
      s.outerRing.material.dispose();
      s.innerFill.geometry.dispose();
      s.innerFill.material.dispose();
      s.missile.traverse((o) => {
        if (o.isMesh) {
          o.geometry.dispose();
          o.material.dispose();
        }
      });
      state.orbitalStrikes.splice(i, 1);

      state.screenShake = Math.max(state.screenShake, 0.85);
      sfx.playUltra();
      spawnShockwaveRing(s.x, 0.25, s.z, 0xf43f5e, s.radius * 1.4, 0.65);
      spawnBurst(s.x, 1.5, s.z, 0xf97316, 36, 18);

      if (hero && hero.alive) {
        const hd = Math.hypot(hero.position.x - s.x, hero.position.z - s.z);
        if (hd <= s.radius) {
          const dead = damageHeroWithArmorAndShield(hero, s.damage, s.x, s.z);
          if (dead) {
            showEventBanner('HERO REBOOTING...');
            scheduleWhenActive(() => {
              respawnHeroAndRestoreCrew();
            }, 1400);
          }
        }
      }
    }
  }

  // Mega Titan Boss Multi-Attack State Machine
  for (const ch of state.characters) {
    if (!ch.alive || !ch.isBoss || !hero || !hero.alive) continue;
    if (ch.isDemonEye) {
      // Flying Demon Eye hovers smoothly toward the player
      ch.position.y = 3.2 + Math.sin(elapsed * 2.8) * 1.1;
    } else if (Math.sin(elapsed * 1.7) > 0.92 && ch.grounded) {
      // Mega Boss leaps toward the hero!
      const bdx = hero.position.x - ch.position.x;
      const bdz = hero.position.z - ch.position.z;
      const bd = Math.max(0.01, Math.hypot(bdx, bdz));
      ch.launch((bdx / bd) * 11, 11.5, (bdz / bd) * 11);
    }
    ch.bossSpecialTimer = (ch.bossSpecialTimer || 3.5) - dt;
    if (ch.bossSpecialTimer <= 0) {
      const cycle = ch.bossAttackCycle % 3;
      ch.bossAttackCycle += 1;
      ch.bossSpecialTimer = Math.max(3.6, 5.8 - state.wave * 0.15);
      if (cycle === 0) {
        spawnOrbitalStrike(hero.position.x, hero.position.z, 46 + state.wave * 6, 6.2, 1.85);
      } else if (cycle === 1) {
        bossSummonMinions(ch).catch((e) => logger.error('Boss', e.message));
      } else {
        fireMissileSalvo(ch, false);
        showEventBanner('MEGA BOSS MISSILE BARRAGE!');
      }
    }
  }

  // Ensure arena always maintains enemies (never empty) without exceeding MAX_ENEMIES lag cap
  if (hero && hero.alive && Math.floor(elapsed * 2) % 6 === 0 && !state._spawningCheck) {
    const liveE = countByTeam('enemy');
    if (liveE < 3) {
      state._spawningCheck = true;
      spawnWaveEnemies(state.wave).finally(() => { state._spawningCheck = false; });
    }
  }

  // AI updates
  for (let i = 0; i < state.characters.length; i++) {
    const ch = state.characters[i];
    if (i === state.activeIndex || !ch.alive) {
      ch.root.visible = ch.alive && !(i === state.activeIndex && state.activeVehicle);
      continue;
    }
    ch.root.visible = true;
    ch.updateAi(dt, elapsed, world.colliders, camera, hero, state.characters, (shooter, dx, dz) => {
      const cfg = computeWaveConfig(state.wave);
      if (shooter.team === 'enemy' && (shooter.isBoss || Math.random() < cfg.missileChance)) {
        fireMissileSalvo(shooter, false);
      } else {
        fireProjectile(shooter, dx, dz, false);
      }
    });
  }

  // Projectiles update & collisions
  for (let i = state.projectiles.length - 1; i >= 0; i--) {
    const p = state.projectiles[i];
    p.life -= dt;
    // Homing guidance for missiles
    if (p.isMissile && (!p.fromHero || state.missileAutoHoming)) {
      let bestTarget = p.lockedTarget && p.lockedTarget.alive && canUnitDamage(p.team, p.lockedTarget.team)
        ? p.lockedTarget
        : null;
      let bestDist = bestTarget
        ? Math.hypot(bestTarget.position.x - p.mesh.position.x, bestTarget.position.z - p.mesh.position.z)
        : 36;
      if (bestTarget) {
        const nx = (bestTarget.position.x - p.mesh.position.x) / Math.max(0.01, bestDist);
        const nz = (bestTarget.position.z - p.mesh.position.z) / Math.max(0.01, bestDist);
        p.vx += (nx * p.speed - p.vx) * Math.min(1, dt * 6.5);
        p.vz += (nz * p.speed - p.vz) * Math.min(1, dt * 6.5);
        p.mesh.rotation.y = Math.atan2(p.vx, p.vz);
      }
    }

    p.mesh.position.x += p.vx * dt;
    p.mesh.position.z += p.vz * dt;

    let remove = p.life <= 0;
    // Destructible tower hit check
    if (!remove) {
      for (const t of world.towers) {
        if (t.collapsed) continue;
        const td = Math.hypot(p.mesh.position.x - t.x, p.mesh.position.z - t.z);
        if (td <= t.width * 0.72) {
          remove = true;
          t.hp -= p.damage;
          spawnBurst(p.mesh.position.x, p.mesh.position.y, p.mesh.position.z, 0xfbbf24, 10, 9);
          if (t.hp <= 0) {
            t.collapsed = true;
            t.beacon.visible = false;
            t.collider.r = 0.01;
            t.collider.active = false;
            state.screenShake = 0.75;
            sfx.playUltra();
            spawnShockwaveRing(t.x, 0.3, t.z, 0xf97316, 16, 0.8);
            spawnBurst(t.x, 4, t.z, 0xf97316, 32, 16);
            grantXpAndShards(110, 95);
            showEventBanner('TOWER DESTROYED! +95 Shards');
          }
          break;
        }
      }
    }
    if (!remove && isProjectileBlockedByWorld(p.mesh.position.x, p.mesh.position.z, world.colliders)) {
      remove = true;
      spawnBurst(p.mesh.position.x, p.mesh.position.y, p.mesh.position.z, p.color, 6, 6);
    }
    // Vehicle damage check
    if (!remove && p.team === 'enemy') {
      for (const v of state.vehicles) {
        if (!v.alive) continue;
        const vd = Math.hypot(v.position.x - p.mesh.position.x, v.position.z - p.mesh.position.z);
        if (vd < 2.2) {
          remove = true;
          if (v === state.activeVehicle && state.spawnShieldTimer > 0) { remove = true; break; }
          const wrecked = v.takeDamage(p.damage);
          spawnBurst(p.mesh.position.x, p.mesh.position.y, p.mesh.position.z, 0xf97316, 10, 8);
          if (wrecked) {
            if (state.activeVehicle === v) toggleVehicleEntry();
            showEventBanner(`${v.name.toUpperCase()} DISABLED!`);
          }
          break;
        }
      }
    }
    if (!remove) {
      for (const ch of state.characters) {
        if (!ch.alive) continue;
        const hit = canUnitDamage(p.team, ch.team);
        if (!hit) continue;

        const d = Math.hypot(
          ch.position.x - p.mesh.position.x,
          ch.position.z - p.mesh.position.z
        );
        if (d < 1.1) {
          remove = true;
          sfx.playHit();
          spawnBurst(p.mesh.position.x, p.mesh.position.y, p.mesh.position.z, p.color, 12, 9);
          spawnShockwaveRing(p.mesh.position.x, 0.16, p.mesh.position.z, p.color, 2.4, 0.22);
          let finalDmg = p.damage;
          if (p.fromHero && (state.upgrades.luckyCharm || 0) > 0) {
            const critChance = Math.min(0.65, (state.upgrades.luckyCharm || 0) * 0.05);
            if (Math.random() < critChance) {
              finalDmg = Math.round(finalDmg * 2);
              spawnBurst(ch.position.x, 1.8, ch.position.z, 0xfbbf24, 6, 6);
            }
          }
          let dead = false;
          if (p.isDaemonShot && ch.team === 'enemy' && !ch.isBoss) {
            // Infect WITHOUT instant killing so they fight their own team & spread the curse!
            const spreadChance = p.fromHero ? 1.0 : computeDaemonSpreadChance(1.5, 11.5);
            if (Math.random() <= spreadChance) {
              const newlyInfected = infectWithDaemon(ch);
              if (newlyInfected) {
                showEventBanner(`${ch.name} INFECTED! TIME-BOMB ACTIVE!`);
              }
            }
            if (hero && hero.alive) hero.heal(18);
          } else if (p.isDaemonShot && ch.daemonInfected && ch !== hero) {
            // Drain life into hero without killing early — explodes when timer finishes!
            if (hero && hero.alive) hero.heal(22);
            ch.charmedTimer = Math.max(0.25, (ch.charmedTimer || 2.0) - 1.1);
            spawnBurst(ch.position.x, 1.3, ch.position.z, 0xe11d48, 8, 6);
          } else {
            if (ch.isBodyguard && state.spawnShieldTimer > 0) { dead = false; spawnShockwaveRing(ch.position.x, ch.position.y + 0.8, ch.position.z, 0x38bdf8, 1.8, 0.2); } else { dead = ch === hero ? damageHeroWithArmorAndShield(ch, finalDmg, p.mesh.position.x, p.mesh.position.z) : ch.takeDamage(finalDmg, p.mesh.position.x, p.mesh.position.z); }
            if (p.fromHero && hero && hero.alive && state.weaponTier === 6) {
              hero.heal(Math.max(6, Math.round(finalDmg * 0.28)));
            }
          }
          if (ch.team === 'enemy') {
            if (p.fromHero) state.ultraEnergy = Math.min(100, state.ultraEnergy + 6);
            if (dead) handleEnemyDefeated(ch);
          } else if (ch === hero && dead) {
            showEventBanner('HERO REBOOTING...');
            scheduleWhenActive(() => {
              respawnHeroAndRestoreCrew();
            }, 1400);
          } else if (dead) {
            scheduleWhenActive(() => ch.resetPose(ch.position.x + 2, ch.position.z + 2), 4000);
          }
          break;
        }
      }
    }

    if (remove) {
      scene.remove(p.mesh);
      p.mesh.traverse((obj) => {
        if (obj.isMesh) {
          if (obj.geometry) obj.geometry.dispose();
          if (obj.material) obj.material.dispose();
        }
      });
      state.projectiles.splice(i, 1);
    }
  }

  // Visual effects update
  for (let i = state.effects.length - 1; i >= 0; i--) {
    const fx = state.effects[i];
    fx.life -= dt;
    if (fx.life <= 0) {
      scene.remove(fx.mesh);
      if (fx.type === 'ring') {
        fx.mesh.geometry.dispose();
        fx.mesh.material.dispose();
      }
      state.effects.splice(i, 1);
      continue;
    }

    const t = 1 - fx.life / fx.maxLife;
    if (fx.type === 'ring') {
      const s = 0.6 + fx.maxScale * t;
      fx.mesh.scale.setScalar(s);
      fx.mesh.material.opacity = 1 - t;
    } else if (fx.type === 'spark') {
      fx.vy -= 18 * dt;
      fx.mesh.position.x += fx.vx * dt;
      fx.mesh.position.y += fx.vy * dt;
      fx.mesh.position.z += fx.vz * dt;
      fx.mesh.scale.setScalar(Math.max(0.1, 1 - t));
    }
  }

  if (muzzleLightTimer > 0) {
    muzzleLightTimer -= dt;
    if (muzzleLightTimer <= 0) muzzleLight.intensity = 0;
  }

  // Subtle screen shake on Shot / Ultra / Ground Slam
  if (state.screenShake > 0) {
    state.screenShake = Math.max(0, state.screenShake - dt * 1.8);
    camera.position.x += (Math.random() - 0.5) * state.screenShake * 0.45;
    camera.position.y += (Math.random() - 0.5) * state.screenShake * 0.35;
  }

  world.update(dt, elapsed);
  controls.update();
  renderer.render(scene, camera);

  hudAccum += dt;
  if (hudAccum >= 0.1) {
    hudAccum = 0;
    updateHud();
  }
}

requestAnimationFrame(animate);

// --- Phase 3 & Phase 4: Online Profile, Cache-Busted Leaderboards, AI Clan War & P2P Session ---
const onlineProfile = loadOrCreateLocalUserProfile(window.localStorage);
let cachedOnlineData = null;

function syncProfileRecordFromGame() {
  const hero = getHero();
  const updated = createUserRecord({
    userId: onlineProfile.userId,
    username: dom.inputOnlineUsername ? dom.inputOnlineUsername.value || onlineProfile.username : onlineProfile.username,
    clanId: dom.inputOnlineClan ? dom.inputOnlineClan.value : onlineProfile.clanId,
    heroSkin: hero ? hero.spec.id : state.selectedHeroKey,
    weaponTier: state.weaponTier || 1,
    highScore: Math.max(onlineProfile.highScore || 0, Math.round(state.shards || 0)),
    level: state.level || 1,
    isPublic: dom.toggleOnlinePublic ? Boolean(dom.toggleOnlinePublic.checked) : onlineProfile.isPublic !== false,
  });
  Object.assign(onlineProfile, updated);
  try {
    window.localStorage.setItem(USER_PROFILE_STORAGE_KEY, JSON.stringify(onlineProfile));
  } catch (err) {
    logger.warn('Profile', 'Could not persist local online profile', { error: String(err) });
  }
  if (dom.onlineUserId) dom.onlineUserId.textContent = `ID: ${onlineProfile.userId}`;
  if (dom.inputOnlineUsername) dom.inputOnlineUsername.value = onlineProfile.username;
  if (dom.inputOnlineClan) dom.inputOnlineClan.value = onlineProfile.clanId;
  if (dom.toggleOnlinePublic) dom.toggleOnlinePublic.checked = onlineProfile.isPublic !== false;
  if (dom.linkOnlineSync) {
    const url = buildGitHubSyncUrl('JONIMONI09/solaris-arena-3d', onlineProfile);
    if (url) dom.linkOnlineSync.href = url;
  }
}

const liveClanChatMessages = [];
const remotePeerAvatars = new Map();

function buildRemoteNameplateSprite(labelText) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, 256, 64);
    ctx.fillStyle = 'rgba(8, 16, 36, 0.82)';
    ctx.fillRect(8, 12, 240, 40);
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 3;
    ctx.strokeRect(8, 12, 240, 40);
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#e0f2fe';
    ctx.fillText(labelText.slice(0, 22), 128, 33);
  }
  const tex = new THREE.CanvasTexture(canvas);
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(2.9, 0.72, 1);
  sprite.position.y = 2.45;
  return { sprite, tex, mat };
}

function createRemotePeerAvatar(peer) {
  const group = new THREE.Group();
  const isCyber = peer.heroKey === 'xbot';
  const bodyColor = isCyber ? 0xa855f7 : 0x38bdf8;

  const torsoGeo = new THREE.CylinderGeometry(0.32, 0.28, 1.05, 10);
  const torsoMat = new THREE.MeshStandardMaterial({ color: bodyColor, roughness: 0.35, metalness: 0.45 });
  const torso = new THREE.Mesh(torsoGeo, torsoMat);
  torso.position.y = 1.05;
  group.add(torso);

  const headGeo = new THREE.SphereGeometry(0.26, 10, 10);
  const headMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.3, metalness: 0.5 });
  const head = new THREE.Mesh(headGeo, headMat);
  head.position.y = 1.82;
  group.add(head);

  const visorGeo = new THREE.BoxGeometry(0.34, 0.1, 0.2);
  const visorMat = new THREE.MeshBasicMaterial({ color: isCyber ? 0xf472b6 : 0x22d3ee });
  const visor = new THREE.Mesh(visorGeo, visorMat);
  visor.position.set(0, 1.84, 0.18);
  group.add(visor);

  const ringGeo = new THREE.RingGeometry(0.56, 0.72, 24);
  ringGeo.rotateX(-Math.PI / 2);
  const ringMat = new THREE.MeshBasicMaterial({ color: bodyColor, side: THREE.DoubleSide, transparent: true, opacity: 0.78 });
  const ring = new THREE.Mesh(ringGeo, ringMat);
  ring.position.y = 0.04;
  group.add(ring);

  const label = peer.clanId ? `[${peer.clanId}] ${peer.username || 'Pilot'}` : (peer.username || 'Pilot');
  const plate = buildRemoteNameplateSprite(label);
  group.add(plate.sprite);

  group.position.set(peer.state?.x || 0, peer.state?.y || 0, peer.state?.z || 0);
  scene.add(group);
  return {
    group,
    label,
    plate,
    disposables: [torsoGeo, torsoMat, headGeo, headMat, visorGeo, visorMat, ringGeo, ringMat],
    targetX: peer.state?.x || 0,
    targetY: peer.state?.y || 0,
    targetZ: peer.state?.z || 0,
    targetRy: peer.state?.ry || 0,
  };
}

function disposeRemotePeerAvatar(peerId) {
  const entry = remotePeerAvatars.get(peerId);
  if (!entry) return;
  scene.remove(entry.group);
  if (entry.plate) {
    entry.plate.tex.dispose();
    entry.plate.mat.dispose();
  }
  for (const res of entry.disposables) {
    if (res && typeof res.dispose === 'function') res.dispose();
  }
  remotePeerAvatars.delete(peerId);
}

function updateP2pStatusUI(status) {
  if (dom.p2pStatus) {
    dom.p2pStatus.textContent = status.drawerText;
  }
  if (dom.hudP2pPill) {
    dom.hudP2pPill.textContent = status.hudText;
    dom.hudP2pPill.classList.toggle('hidden', !status.roomId || status.mode === 'offline');
  }
}

const p2pSession = createMultiplayerSession({
  localProfile: onlineProfile,
  onStatusChange: (status) => {
    updateP2pStatusUI(status);
  },
  onPeerUpdate: (peer) => {
    let entry = remotePeerAvatars.get(peer.peerId);
    const nextLabel = peer.clanId ? `[${peer.clanId}] ${peer.username || 'Pilot'}` : (peer.username || 'Pilot');
    if (!entry) {
      entry = createRemotePeerAvatar(peer);
      remotePeerAvatars.set(peer.peerId, entry);
    } else if (entry.label !== nextLabel) {
      entry.group.remove(entry.plate.sprite);
      entry.plate.tex.dispose();
      entry.plate.mat.dispose();
      entry.plate = buildRemoteNameplateSprite(nextLabel);
      entry.group.add(entry.plate.sprite);
      entry.label = nextLabel;
    }
    entry.targetX = peer.state?.x ?? 0;
    entry.targetY = peer.state?.y ?? 0;
    entry.targetZ = peer.state?.z ?? 0;
    entry.targetRy = peer.state?.ry ?? 0;
    entry.group.visible = peer.alive !== false;
  },
  onPeerLeave: (peerId) => {
    disposeRemotePeerAvatar(peerId);
  },
  onRemoteAction: (peer, pkt) => {
    const entry = remotePeerAvatars.get(peer.peerId);
    if (entry) {
      const p = entry.group.position;
      if (pkt.action === 'ultra') {
        spawnShockwaveRing(p.x, 0.35, p.z, 0xa855f7, 8.5, 0.45);
      } else if (pkt.action === 'missile') {
        spawnBurst(p.x, p.y + 1.4, p.z, 0xf97316, 12, 8);
      } else if (pkt.action === 'fire') {
        spawnBurst(p.x, p.y + 1.3, p.z, 0x38bdf8, 6, 5);
      }
    }
    logger.debug('Multiplayer', `Remote ${pkt.t} from ${peer.username}: ${pkt.action || pkt.emote || ''}`);
  },
  onChatMessage: (msg) => {
    liveClanChatMessages.push({
      id: `live-${msg.ts}`,
      userId: msg.userId,
      username: `[LIVE] ${msg.username}`,
      text: msg.text,
      createdAt: new Date(msg.ts).toISOString(),
    });
    if (liveClanChatMessages.length > 20) liveClanChatMessages.shift();
    if (cachedOnlineData) renderMyClanAndFriends(cachedOnlineData);
  },
});

async function spawnClanWarSquad(clanId) {
  if (!cachedOnlineData) return;
  const roster = getClanWarRoster(cachedOnlineData.usersDb, cachedOnlineData.clansDb, clanId, 5);
  if (roster.length === 0) {
    showEventBanner(`CLAN ${clanId} HAS NO MEMBERS YET`);
    return;
  }
  const hero = getHero();
  for (let i = 0; i < roster.length; i++) {
    const m = roster[i];
    const angle = (i / Math.max(1, roster.length)) * Math.PI * 2;
    const safe = findSafeSpawnPosition(
      (hero ? hero.position.x : 0) + Math.cos(angle) * 18,
      (hero ? hero.position.z : 0) + Math.sin(angle) * 18,
      world.colliders,
      ARENA_HALF_SIZE
    );
    const tierObj = WEAPON_TIERS.find((w) => w.tier === m.weaponTier) || WEAPON_TIERS[0];
    const bot = await HumanCharacter.create(m.heroSkin, {
      name: `[${clanId}] ${m.username}`,
      team: 'enemy',
      maxHp: 220 + m.level * 28,
      weaponId: tierObj.id,
      x: safe.x,
      z: safe.z,
    });
    scene.add(bot.root);
    state.characters.push(bot);
  }
  if (dom.onlineDrawer) dom.onlineDrawer.classList.add('hidden');
  showEventBanner(`CLAN WAR VS ${clanId} (${roster.length} FIGHTERS)!`);
  logger.info('ClanWar', `Spawned ${roster.length} AI fighters from clan ${clanId}`);
}

function renderOnlineLists(data) {
  if (dom.onlineSoloList) {
    dom.onlineSoloList.textContent = '';
    const players = data.leaderboard.topPlayers || [];
    if (players.length === 0) {
      const empty = document.createElement('p');
      empty.className = 'hint-text';
      empty.textContent = 'No synced players yet. Use Sync Score / Profile to appear here!';
      dom.onlineSoloList.appendChild(empty);
    } else {
      for (const p of players.slice(0, 25)) {
        const row = document.createElement('div');
        row.className = 'upgrade-item';
        const info = document.createElement('div');
        info.className = 'upgrade-info';
        const name = document.createElement('div');
        name.className = 'upgrade-name';
        name.textContent = `#${p.rank} ${sanitizeNickname(p.username, 'Pilot')}${p.clanId ? ` [${p.clanId}]` : ''}`;
        const desc = document.createElement('div');
        desc.className = 'upgrade-desc';
        desc.textContent = `${p.heroSkin} · Weapon T${p.weaponTier} · Score ${p.highScore}`;
        info.append(name, desc);
        row.appendChild(info);
        dom.onlineSoloList.appendChild(row);
      }
    }
  }

  if (dom.onlineClanList) {
    dom.onlineClanList.textContent = '';
    const clans = data.leaderboard.topClans || [];
    if (clans.length === 0) {
      const empty = document.createElement('p');
      empty.className = 'hint-text';
      empty.textContent = 'No clans registered yet. Enter a Clan ID and sync your profile!';
      dom.onlineClanList.appendChild(empty);
    } else {
      for (const c of clans.slice(0, 25)) {
        const row = document.createElement('div');
        row.className = 'upgrade-item';
        const info = document.createElement('div');
        info.className = 'upgrade-info';
        const name = document.createElement('div');
        name.className = 'upgrade-name';
        name.textContent = `#${c.rank} [${c.clanId}]`;
        const desc = document.createElement('div');
        desc.className = 'upgrade-desc';
        desc.textContent = `${c.memberCount} members · Total Score ${c.totalScore}`;
        info.append(name, desc);
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'upgrade-buy-btn';
        btn.textContent = 'Fight AI';
        btn.addEventListener('click', () => { spawnClanWarSquad(c.clanId); });
        row.append(info, btn);
        dom.onlineClanList.appendChild(row);
      }
    }
  }
}

async function refreshOnlineLeaderboard() {
  if (dom.onlineStatus) dom.onlineStatus.textContent = 'Fetching fresh online data...';
  const data = await fetchOnlineData('./data');
  cachedOnlineData = data;

function renderMyClanAndFriends(data) {
  if (dom.onlineFriendsList) {
    dom.onlineFriendsList.textContent = '';
    const { friends, incomingRequests } = getFriendSummaries(data.usersDb, onlineProfile.userId);
    for (const req of incomingRequests) {
      const row = document.createElement('div');
      row.className = 'upgrade-item';
      const info = document.createElement('div');
      info.className = 'upgrade-info';
      const name = document.createElement('div');
      name.className = 'upgrade-name';
      name.textContent = `Request: ${sanitizeNickname(req.username, req.userId)}`;
      const desc = document.createElement('div');
      desc.className = 'upgrade-desc';
      desc.textContent = `${req.userId} · Score ${req.highScore}`;
      info.append(name, desc);
      const acceptBtn = document.createElement('a');
      acceptBtn.className = 'upgrade-buy-btn';
      acceptBtn.target = '_blank';
      acceptBtn.rel = 'noopener noreferrer';
      acceptBtn.textContent = 'Accept';
      acceptBtn.href = buildGitHubSyncUrl('JONIMONI09/solaris-arena-3d', onlineProfile, {
        friendAction: { type: 'accept', targetUserId: req.userId },
      }) || '#';
      const decBtn = document.createElement('a');
      decBtn.className = 'upgrade-buy-btn';
      decBtn.target = '_blank';
      decBtn.rel = 'noopener noreferrer';
      decBtn.textContent = 'Decline';
      decBtn.href = buildGitHubSyncUrl('JONIMONI09/solaris-arena-3d', onlineProfile, {
        friendAction: { type: 'decline', targetUserId: req.userId },
      }) || '#';
      row.append(info, acceptBtn, decBtn);
      dom.onlineFriendsList.appendChild(row);
    }
    if (friends.length === 0 && incomingRequests.length === 0) {
      const empty = document.createElement('p');
      empty.className = 'hint-text';
      empty.textContent = 'No synced friends yet. Enter a SA3D-XXXXXXXX ID above!';
      dom.onlineFriendsList.appendChild(empty);
    } else {
      for (const f of friends) {
        const row = document.createElement('div');
        row.className = 'upgrade-item';
        const info = document.createElement('div');
        info.className = 'upgrade-info';
        const name = document.createElement('div');
        name.className = 'upgrade-name';
        name.textContent = `${sanitizeNickname(f.username, f.userId)}${f.clanId ? ` [${f.clanId}]` : ''}`;
        const desc = document.createElement('div');
        desc.className = 'upgrade-desc';
        desc.textContent = `Score ${f.highScore} · Lv.${f.level} · Weapon T${f.weaponTier}`;
        info.append(name, desc);
        const invBtn = document.createElement('button');
        invBtn.type = 'button';
        invBtn.className = 'upgrade-buy-btn';
        invBtn.textContent = 'Invite to P2P';
        invBtn.addEventListener('click', () => {
          const room = p2pSession.getActiveRoom() || `FRIEND-${onlineProfile.userId.slice(-6)}`;
          p2pSession.joinRoom(room);
          if (dom.p2pStatus) dom.p2pStatus.textContent = `Room ${room} ready (?room=${room.slice(0, 6)})`;
        });
        row.append(info, invBtn);
        dom.onlineFriendsList.appendChild(row);
      }
    }
  }

  if (dom.onlineMyClanInfo) {
    const cid = onlineProfile.clanId;
    const clan = cid && data.clansDb?.clans ? data.clansDb.clans[cid] : null;
    dom.onlineMyClanInfo.textContent = clan
      ? `[${clan.clanId}] ${clan.name || clan.clanId} · Tier ${clan.clanTier || 'Bronze'} · ${clan.joinMode === 'code' ? 'Code-Protected' : 'Open'} · ${clan.motto || ''}`
      : (cid ? `Clan [${cid}] pending first sync.` : 'No clan joined yet.');
  }

  if (dom.onlineClanMessages) {
    dom.onlineClanMessages.textContent = '';
    const boardMsgs = onlineProfile.clanId ? getClanMessages(data.clansDb, onlineProfile.clanId) : [];
    const combined = [...boardMsgs, ...liveClanChatMessages].slice(-20);
    if (combined.length === 0) {
      const empty = document.createElement('p');
      empty.className = 'hint-text';
      empty.textContent = 'No clan messages yet.';
      dom.onlineClanMessages.appendChild(empty);
    } else {
      for (const m of combined) {
        const row = document.createElement('div');
        row.className = 'upgrade-item';
        const info = document.createElement('div');
        info.className = 'upgrade-info';
        const name = document.createElement('div');
        name.className = 'upgrade-name';
        name.textContent = sanitizeNickname(m.username, 'Member');
        const desc = document.createElement('div');
        desc.className = 'upgrade-desc';
        desc.textContent = m.text;
        info.append(name, desc);
        row.appendChild(info);
        dom.onlineClanMessages.appendChild(row);
      }
    }
  }
}

if (dom.linkFriendAdd) {
  dom.linkFriendAdd.addEventListener('click', (e) => {
    const targetId = validateUserId(dom.inputFriendId?.value || '');
    if (!targetId) {
      e.preventDefault();
      if (dom.onlineStatus) dom.onlineStatus.textContent = 'Enter a valid SA3D-XXXXXXXX ID.';
      return;
    }
    dom.linkFriendAdd.href = buildGitHubSyncUrl('JONIMONI09/solaris-arena-3d', onlineProfile, {
      friendAction: { type: 'request', targetUserId: targetId },
    }) || '#';
  });
}
if (dom.linkClanPost) {
  dom.linkClanPost.addEventListener('click', (e) => {
    const text = (dom.inputClanBoardMsg?.value || '').trim();
    if (!onlineProfile.clanId || !text) {
      e.preventDefault();
      if (dom.onlineStatus) dom.onlineStatus.textContent = 'Join a clan and enter a message first.';
      return;
    }
    dom.linkClanPost.href = buildGitHubSyncUrl('JONIMONI09/solaris-arena-3d', onlineProfile, {
      clanAction: { type: 'postMessage', clanId: onlineProfile.clanId, text },
    }) || '#';
  });
}
if (dom.btnP2pChatSend) {
  dom.btnP2pChatSend.addEventListener('click', () => {
    const text = (dom.inputClanBoardMsg?.value || '').trim();
    if (!text) return;
    if (!p2pSession.getActiveRoom() && onlineProfile.clanId) {
      p2pSession.joinRoom(`CLAN-${onlineProfile.clanId}`);
    }
    if (p2pSession.sendChatMessage(text) && dom.inputClanBoardMsg) {
      dom.inputClanBoardMsg.value = '';
    }
  });
}

  renderOnlineLists(data);
  renderMyClanAndFriends(data);
  if (dom.onlineStatus) {
    dom.onlineStatus.textContent = data.ok
      ? `Live data updated (${new Date(data.fetchedAt).toLocaleTimeString()})`
      : `Loaded with fallback (${data.errors.join(', ') || 'offline'})`;
  }
}

if (dom.btnOpenOnline && dom.onlineDrawer) {
  dom.btnOpenOnline.addEventListener('click', () => {
    const isHidden = dom.onlineDrawer.classList.contains('hidden');
    dom.onlineDrawer.classList.toggle('hidden', !isHidden);
    if (isHidden) {
      dom.upgradeDrawer.classList.add('hidden');
      dom.drawer.classList.add('hidden');
      syncProfileRecordFromGame();
      refreshOnlineLeaderboard();
    }
  });
}
if (dom.btnCloseOnline && dom.onlineDrawer) {
  dom.btnCloseOnline.addEventListener('click', () => {
    dom.onlineDrawer.classList.add('hidden');
  });
}
if (dom.btnOnlineSave) {
  dom.btnOnlineSave.addEventListener('click', () => {
    const badClan = dom.inputOnlineClan && validateClanId(dom.inputOnlineClan.value) === null;
    if (badClan) {
      if (dom.onlineStatus) dom.onlineStatus.textContent = 'Invalid Clan ID (use 2-12 chars: A-Z, 0-9, hyphen).';
      return;
    }
    syncProfileRecordFromGame();
    if (dom.onlineStatus) dom.onlineStatus.textContent = 'Saved local profile & refreshed Sync link.';
  });
}
if (dom.btnOnlineRefresh) {
  dom.btnOnlineRefresh.addEventListener('click', () => { refreshOnlineLeaderboard(); });
}
if (dom.btnP2pJoin) {
  dom.btnP2pJoin.addEventListener('click', () => {
    const code = (dom.inputP2pRoom?.value || onlineProfile.clanId || 'LOBBY').trim().toUpperCase();
    const joined = p2pSession.joinRoom(code);
    if (!joined && dom.p2pStatus) {
      dom.p2pStatus.textContent = 'Enter a valid room or clan code.';
    }
  });
}
if (dom.btnP2pLeave) {
  dom.btnP2pLeave.addEventListener('click', () => {
    p2pSession.leaveRoom();
    if (dom.p2pStatus) dom.p2pStatus.textContent = 'Offline (local single-player).';
  });
}

// Auto-join room from shareable URL (?clan=NOVA or ?room=XXXXXX)
const autoRoom = parseRoomFromSearch(window.location.search);
if (autoRoom) {
  p2pSession.joinRoom(autoRoom.roomId);
  if (dom.p2pStatus) dom.p2pStatus.textContent = `Auto-joined ${autoRoom.label}`;
}
syncProfileRecordFromGame();
