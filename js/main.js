import * as THREE from '../vendor/three/three.module.js';
import { OrbitControls } from '../vendor/three/OrbitControls.js';
import {
  CHARACTER_CATALOG,
  DIALOGUE_LINES,
  GRAPHICS_PRESETS,
  MAX_ENEMIES,
  MAX_SQUAD_ALLIES,
  STAT_UPGRADES,
  WEAPON_TIERS,
} from './config.js';
import {
  applyXpGain,
  canUnitDamage,
  computeHeroStats,
  getUpgradeCost,
  isProjectileBlockedByWorld,
  isSimulationActive,
  shouldTriggerGroundSlam,
  xpForLevel,
} from './logic.js';
import { buildWorld } from './world.js';
import { HumanCharacter } from './character.js';
import { InputController } from './input.js';
import { sfx } from './audio.js';
import { UpdateWatcher, reloadWithCacheBust } from './updater.js';
import {
  MAX_IMPORT_BYTES,
  clearBrowserSave,
  exportSaveAsJsonFile,
  loadGameFromBrowser,
  sanitizeAndMigrateSave,
  saveGameToBrowser,
} from './storage.js';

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
  eventBanner: document.getElementById('event-banner'),
  errorBanner: document.getElementById('error-banner'),
  errorText: document.getElementById('error-text'),
  errorClose: document.getElementById('btn-error-close'),
  hudLevel: document.getElementById('hud-level'),
  hudShards: document.getElementById('hud-shards'),
  hudQuest: document.getElementById('hud-quest'),
  activeCharLabel: document.getElementById('active-char-label'),
  barHp: document.getElementById('bar-hp'),
  barXp: document.getElementById('bar-xp'),
  barUltra: document.getElementById('bar-ultra'),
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
};

const camForward = new THREE.Vector3();
const camRight = new THREE.Vector3();
const worldUp = new THREE.Vector3(0, 1, 0);
const desiredTarget = new THREE.Vector3();
const deltaTarget = new THREE.Vector3();

function getHero() {
  return state.characters[state.activeIndex] || null;
}

function getHeroStats() {
  return computeHeroStats(state.level, state.upgrades, state.weaponTier);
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
  const speed = isEnemy ? 24 : isHeroShot ? stats.weapon.projectileSpeed : 30;
  const damage = isEnemy ? 10 : isHeroShot ? stats.damage : 16;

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
    vx: dirX * speed,
    vz: dirZ * speed,
    damage,
    color,
    life: 1.65,
  });

  if (isHeroShot) {
    shooter.triggerAttackRecoil();
    state.screenShake = Math.max(state.screenShake, tier >= 3 ? 0.22 : 0.09);
    sfx.playAttack(stats.weapon.tier);
  }
}

function grantXpAndShards(xpAmount, shardAmount) {
  state.shards += shardAmount;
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
    showEventBanner(`LEVEL ${state.level}! FULL HEAL + POWER UP`);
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

function triggerHeroAttack() {
  const hero = getHero();
  if (!hero || !hero.alive || hero.attackCooldown > 0) return;
  const stats = getHeroStats();
  hero.attackCooldown = stats.cooldown;

  // Smart aim toward nearest enemy inside generous forward arc
  let dirX = Math.sin(hero.yaw);
  let dirZ = Math.cos(hero.yaw);
  let bestDist = 30;
  for (const ch of state.characters) {
    if (!ch.alive || ch.team !== 'enemy') continue;
    const dx = ch.position.x - hero.position.x;
    const dz = ch.position.z - hero.position.z;
    const d = Math.hypot(dx, dz);
    if (d < bestDist) {
      bestDist = d;
      dirX = dx / d;
      dirZ = dz / d;
      hero.yaw = Math.atan2(dirX, dirZ);
      hero.root.rotation.y = hero.yaw;
    }
  }

  fireProjectile(hero, dirX, dirZ, true);
  state.ultraEnergy = Math.min(100, state.ultraEnergy + 4);
}

function triggerUltraAttack() {
  const hero = getHero();
  if (!hero || !hero.alive || state.ultraEnergy < 100) return;
  state.ultraEnergy = 0;

  const stats = getHeroStats();
  const radius = 15.5;
  state.screenShake = 0.65;
  sfx.playUltra();
  showEventBanner('ULTRA NOVA BLAST!');

  spawnShockwaveRing(hero.position.x, 0.25, hero.position.z, 0xec4899, radius * 1.15, 0.62);
  spawnShockwaveRing(hero.position.x, 0.55, hero.position.z, 0x38bdf8, radius * 0.9, 0.5);
  spawnBurst(hero.position.x, 1.4, hero.position.z, 0xfbbf24, 34, 18);

  for (const ch of state.characters) {
    if (!ch.alive || ch.team !== 'enemy') continue;
    const dist = Math.hypot(
      ch.position.x - hero.position.x,
      ch.position.z - hero.position.z
    );
    if (dist <= radius) {
      const defeated = ch.takeDamage(stats.ultraDamage, hero.position.x, hero.position.z);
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
  state.ultraEnergy = Math.min(100, state.ultraEnergy + 22);
  spawnBurst(enemy.position.x, 1.2, enemy.position.z, 0xfbbf24, 24, 14);
  spawnShockwaveRing(enemy.position.x, 0.14, enemy.position.z, 0xf43f5e, 6, 0.4);
  grantXpAndShards(55, 35);
  updateQuestDisplay();

  // Respawn rogue bot on outer perimeter after short delay
  window.setTimeout(() => {
    const angle = Math.random() * Math.PI * 2;
    const dist = 28 + Math.random() * 24;
    enemy.resetPose(Math.cos(angle) * dist, Math.sin(angle) * dist);
    updateHud();
  }, 4500);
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
    } else {
      btn.textContent = `${w.cost} Shards`;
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
    const cost = getUpgradeCost(def.id, cur);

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
      btn.textContent = `${cost} Shards`;
      btn.disabled = state.shards < cost;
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
}

function updateHud() {
  const hero = getHero();
  const stats = getHeroStats();
  const nextXp = xpForLevel(state.level);

  dom.hudLevel.textContent = String(state.level);
  dom.hudShards.textContent = `${state.shards} Shards`;
  dom.activeCharLabel.textContent = hero
    ? `${hero.name} · ${stats.weapon.name}`
    : 'No Hero';

  const hpPct = hero ? Math.max(0, Math.min(100, (hero.hp / hero.maxHp) * 100)) : 0;
  const xpPct = Math.max(0, Math.min(100, (state.xp / nextXp) * 100));
  const ultraPct = Math.max(0, Math.min(100, state.ultraEnergy));

  dom.barHp.style.width = `${hpPct.toFixed(1)}%`;
  dom.barXp.style.width = `${xpPct.toFixed(1)}%`;
  dom.barUltra.style.width = `${ultraPct.toFixed(1)}%`;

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
    window.sessionStorage.setItem(RESUME_KEY, JSON.stringify(payload));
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
  saveResumeState();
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
  hero.resetPose(0, 0);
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
    graphics: world.getGraphicsPreset(),
    lighting: world.getLightingMode(),
    started: state.started,
    simulationActive: isSimulationActive({
      started: state.started,
      upgradeOpen: !dom.upgradeDrawer.classList.contains('hidden'),
      dialogueOpen: !dom.dialogueCard.classList.contains('hidden'),
    }),
  }),
};

async function init() {
  const rawSession = loadAndClearResumeState();
  let initialData = null;
  if (rawSession) {
    const parsedSession = sanitizeAndMigrateSave(rawSession);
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
      x: initialData && Number.isFinite(initialData.x) ? initialData.x : 0,
      z: initialData && Number.isFinite(initialData.z) ? initialData.z : 0,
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

    state.npcCounter = 4;
    state.lastTargetPos.copy(hero.position);
    renderEmoteButtons(hero.spec);
    renderUpgradeShop();
    updateHud();
    dom.loadingOverlay.classList.add('hidden');
  } catch (err) {
    dom.loadingTitle.textContent = 'Load Error';
    dom.loadingDetail.textContent = err.message;
    showError(`3D Arena failed to start: ${err.message}`);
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

  const simActive = isSimulationActive({
    started: state.started,
    upgradeOpen: !dom.upgradeDrawer.classList.contains('hidden'),
    dialogueOpen: !dom.dialogueCard.classList.contains('hidden'),
  });

  if (!simActive) {
    // Keep hero showcase alive in background WITHOUT running combat, AI shooting, or damage!
    if (hero) {
      hero.playAnimation(hero.spec.clips.idle, 0.15);
      hero.mixer.update(dt);
      hero._updateSharedVisuals(dt, elapsed, camera);
      if (!state.started) {
        const orbitAngle = elapsed * 0.28;
        camera.position.set(
          hero.position.x + Math.sin(orbitAngle) * 7.8,
          hero.position.y + 3.2,
          hero.position.z + Math.cos(orbitAngle) * 7.8
        );
        controls.target.set(hero.position.x, hero.position.y + 1.25, hero.position.z);
      }
    }
    world.update(dt, elapsed);
    controls.update();
    renderer.render(scene, camera);
    return;
  }

  // Passive ultra recharge (only while actively playing)
  state.ultraEnergy = Math.min(100, state.ultraEnergy + dt * 3.8);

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

    const motion = hero.updatePlayer(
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

    if (motion.jumpedType) {
      sfx.playJump(motion.jumpedType === 'double');
      if (motion.jumpedType === 'double') {
        spawnShockwaveRing(hero.position.x, hero.position.y + 0.1, hero.position.z, 0x38bdf8, 3.2, 0.28);
      }
    }

    if (motion.slammed && shouldTriggerGroundSlam(4.2, 4.2)) {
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

  // AI updates
  for (let i = 0; i < state.characters.length; i++) {
    const ch = state.characters[i];
    if (i === state.activeIndex || !ch.alive) {
      ch.root.visible = ch.alive;
      continue;
    }
    ch.root.visible = true;
    ch.updateAi(dt, elapsed, world.colliders, camera, hero, state.characters, (shooter, dx, dz) => {
      fireProjectile(shooter, dx, dz, false);
    });
  }

  // Projectiles update & collisions
  for (let i = state.projectiles.length - 1; i >= 0; i--) {
    const p = state.projectiles[i];
    p.life -= dt;
    p.mesh.position.x += p.vx * dt;
    p.mesh.position.z += p.vz * dt;

    let remove = p.life <= 0;
    if (!remove && isProjectileBlockedByWorld(p.mesh.position.x, p.mesh.position.z, world.colliders)) {
      remove = true;
      spawnBurst(p.mesh.position.x, p.mesh.position.y, p.mesh.position.z, p.color, 6, 6);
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
          const dead = ch.takeDamage(p.damage, p.mesh.position.x, p.mesh.position.z);
          if (ch.team === 'enemy') {
            if (p.fromHero) state.ultraEnergy = Math.min(100, state.ultraEnergy + 6);
            if (dead) handleEnemyDefeated(ch);
          } else if (ch === hero && dead) {
            showEventBanner('HERO REBOOTING...');
            window.setTimeout(() => {
              hero.resetPose(0, 0);
              updateHud();
            }, 1400);
          } else if (dead) {
            window.setTimeout(() => ch.resetPose(ch.position.x + 2, ch.position.z + 2), 4000);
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
