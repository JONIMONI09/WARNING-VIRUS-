import * as THREE from '../vendor/three/three.module.js';
import { OrbitControls } from '../vendor/three/OrbitControls.js';
import { CHARACTER_CATALOG } from './config.js';
import { buildWorld } from './world.js';
import { HumanCharacter } from './character.js';
import { InputController } from './input.js';

const dom = {
  canvas: document.getElementById('scene-canvas'),
  loadingOverlay: document.getElementById('loading-overlay'),
  loadingTitle: document.getElementById('loading-title'),
  loadingDetail: document.getElementById('loading-detail'),
  errorBanner: document.getElementById('error-banner'),
  errorText: document.getElementById('error-text'),
  errorClose: document.getElementById('btn-error-close'),
  activeCharLabel: document.getElementById('active-char-label'),
  statsReadout: document.getElementById('stats-readout'),
  btnMenu: document.getElementById('btn-toggle-menu'),
  drawer: document.getElementById('control-drawer'),
  btnSoldier: document.getElementById('btn-char-soldier'),
  btnXbot: document.getElementById('btn-char-xbot'),
  emoteButtons: document.getElementById('emote-buttons'),
  btnCameraMode: document.getElementById('btn-camera-mode'),
  btnLighting: document.getElementById('btn-lighting'),
  btnSpawnNpc: document.getElementById('btn-spawn-npc'),
  btnSwitchNpc: document.getElementById('btn-switch-npc'),
  btnReset: document.getElementById('btn-reset'),
  joystickBase: document.getElementById('joystick-base'),
  joystickStick: document.getElementById('joystick-stick'),
  btnSprint: document.getElementById('btn-action-sprint'),
  btnJump: document.getElementById('btn-action-jump'),
};

function showError(message) {
  dom.errorText.textContent = message;
  dom.errorBanner.classList.remove('hidden');
}

function hideError() {
  dom.errorBanner.classList.add('hidden');
}

// Renderer
const renderer = new THREE.WebGLRenderer({
  canvas: dom.canvas,
  antialias: true,
  powerPreference: 'high-performance',
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;

const scene = new THREE.Scene();

const camera = new THREE.PerspectiveCamera(
  52,
  window.innerWidth / window.innerHeight,
  0.1,
  140
);
camera.position.set(0, 4.2, 7.6);

const controls = new OrbitControls(camera, dom.canvas);
controls.enableDamping = true;
controls.dampingFactor = 0.08;
controls.minDistance = 2.4;
controls.maxDistance = 22;
controls.maxPolarAngle = Math.PI * 0.485;
controls.target.set(0, 1.25, 0);

const world = buildWorld(scene);

// Application state
const state = {
  characters: [],
  activeIndex: 0,
  followCamera: true,
  lightingMode: 'day',
  npcCounter: 0,
  lastTargetPos: new THREE.Vector3(),
};

const camForward = new THREE.Vector3();
const camRight = new THREE.Vector3();
const worldUp = new THREE.Vector3(0, 1, 0);
const desiredTarget = new THREE.Vector3();
const deltaTarget = new THREE.Vector3();

function getActiveCharacter() {
  return state.characters[state.activeIndex] || null;
}

function renderEmoteButtons(spec) {
  dom.emoteButtons.textContent = '';
  for (const emote of spec.emotes) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'chip-btn';
    btn.textContent = emote.label;
    btn.dataset.emote = emote.key;
    btn.addEventListener('click', () => {
      const ch = getActiveCharacter();
      if (!ch) return;
      ch.triggerEmote(emote.key);
      updateHudLabels();
    });
    dom.emoteButtons.appendChild(btn);
  }
}

function updateCharacterButtons() {
  const ch = getActiveCharacter();
  const isSoldier = ch && ch.spec.id === 'soldier';
  dom.btnSoldier.classList.toggle('active', Boolean(isSoldier));
  dom.btnXbot.classList.toggle('active', Boolean(ch && !isSoldier));
}

function updateHudLabels() {
  const ch = getActiveCharacter();
  if (!ch) {
    dom.activeCharLabel.textContent = 'Kein Charakter';
    dom.statsReadout.textContent = '0.0 m/s';
    return;
  }
  const clipLabel = ch.currentActionName || ch.spec.clips.idle;
  dom.activeCharLabel.textContent = `${ch.name} · ${clipLabel} (${state.characters.length})`;
  dom.statsReadout.textContent = `${ch.speed.toFixed(1)} m/s`;
}

function toggleCameraMode() {
  state.followCamera = !state.followCamera;
  dom.btnCameraMode.textContent = state.followCamera
    ? 'Kamera: Verfolgen'
    : 'Kamera: Frei';
  dom.btnCameraMode.classList.toggle('active', state.followCamera);
}

function cycleActiveCharacter() {
  if (state.characters.length <= 1) return;
  const prev = getActiveCharacter();
  if (prev) prev.isNpc = true;

  state.activeIndex = (state.activeIndex + 1) % state.characters.length;
  const next = getActiveCharacter();
  next.isNpc = false;
  next.forcedEmote = null;
  state.lastTargetPos.copy(next.position);

  renderEmoteButtons(next.spec);
  updateCharacterButtons();
  updateHudLabels();
}

async function replaceActiveModel(specKey) {
  const current = getActiveCharacter();
  const x = current ? current.position.x : 0;
  const z = current ? current.position.z : 0;
  const yaw = current ? current.yaw : 0;

  dom.loadingTitle.textContent = `Wechsle zu ${CHARACTER_CATALOG[specKey].label}...`;
  dom.loadingDetail.textContent = 'Lade rigbares 3D-Modell';
  dom.loadingOverlay.classList.remove('hidden');

  try {
    const nextChar = await HumanCharacter.create(specKey, {
      name: CHARACTER_CATALOG[specKey].label,
      x,
      z,
      yaw,
      isNpc: false,
    });
    scene.add(nextChar.root);

    if (current) {
      scene.remove(current.root);
      current.dispose();
      state.characters[state.activeIndex] = nextChar;
    } else {
      state.characters.push(nextChar);
      state.activeIndex = state.characters.length - 1;
    }

    state.lastTargetPos.copy(nextChar.position);
    renderEmoteButtons(nextChar.spec);
    updateCharacterButtons();
    updateHudLabels();
    hideError();
  } catch (err) {
    showError(`Modell konnte nicht geladen werden: ${err.message}`);
  } finally {
    dom.loadingOverlay.classList.add('hidden');
  }
}

async function spawnNpc() {
  if (state.characters.length >= 8) {
    showError('Maximal 8 gleichzeitige 3D-Menschen für flüssige Performance.');
    return;
  }

  const specKey = state.npcCounter % 2 === 0 ? 'xbot' : 'soldier';
  state.npcCounter += 1;
  const angle = Math.random() * Math.PI * 2;
  const radius = 3.5 + Math.random() * 5.5;
  const x = Math.cos(angle) * radius;
  const z = Math.sin(angle) * radius;

  dom.btnSpawnNpc.disabled = true;
  try {
    const npc = await HumanCharacter.create(specKey, {
      name: `${CHARACTER_CATALOG[specKey].label} #${state.npcCounter}`,
      x,
      z,
      yaw: Math.random() * Math.PI * 2,
      isNpc: true,
    });
    scene.add(npc.root);
    state.characters.push(npc);
    updateHudLabels();
    hideError();
  } catch (err) {
    showError(`NPC konnte nicht geladen werden: ${err.message}`);
  } finally {
    dom.btnSpawnNpc.disabled = false;
  }
}

const input = new InputController(
  dom.joystickBase,
  dom.joystickStick,
  dom.btnSprint,
  dom.btnJump,
  {
    onToggleCamera: toggleCameraMode,
    onSwitchCharacter: cycleActiveCharacter,
  }
);

// UI event bindings
dom.errorClose.addEventListener('click', hideError);

dom.btnMenu.addEventListener('click', () => {
  const isHidden = dom.drawer.classList.toggle('hidden');
  dom.btnMenu.setAttribute('aria-expanded', String(!isHidden));
});

dom.btnSoldier.addEventListener('click', () => {
  const ch = getActiveCharacter();
  if (ch && ch.spec.id === 'soldier') return;
  replaceActiveModel('soldier');
});

dom.btnXbot.addEventListener('click', () => {
  const ch = getActiveCharacter();
  if (ch && ch.spec.id === 'xbot') return;
  replaceActiveModel('xbot');
});

dom.btnCameraMode.addEventListener('click', toggleCameraMode);

dom.btnLighting.addEventListener('click', () => {
  state.lightingMode = state.lightingMode === 'day' ? 'night' : 'day';
  world.setLightingMode(state.lightingMode);
  dom.btnLighting.textContent =
    state.lightingMode === 'day' ? 'Licht: Tag' : 'Licht: Nacht';
});

dom.btnSpawnNpc.addEventListener('click', spawnNpc);
dom.btnSwitchNpc.addEventListener('click', cycleActiveCharacter);

dom.btnReset.addEventListener('click', () => {
  const ch = getActiveCharacter();
  if (!ch) return;
  ch.resetPose(0, 0);
  camera.position.set(0, 4.2, 7.6);
  controls.target.set(0, 1.25, 0);
  state.lastTargetPos.set(0, 0, 0);
  controls.update();
  updateHudLabels();
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// Expose safe read-only state hook for automated verification
window.__APP_DEBUG__ = {
  getState: () => ({
    characterCount: state.characters.length,
    activeName: getActiveCharacter()?.name || null,
    activeClip: getActiveCharacter()?.currentActionName || null,
    position: getActiveCharacter()
      ? {
          x: Number(getActiveCharacter().position.x.toFixed(2)),
          y: Number(getActiveCharacter().position.y.toFixed(2)),
          z: Number(getActiveCharacter().position.z.toFixed(2)),
        }
      : null,
    lightingMode: state.lightingMode,
    followCamera: state.followCamera,
  }),
};

// Initial load
async function init() {
  try {
    const hero = await HumanCharacter.create('soldier', {
      name: 'Soldat',
      x: 0,
      z: 0,
      isNpc: false,
    });
    scene.add(hero.root);
    state.characters.push(hero);

    // Spawn a second autonomous real 3D human right away
    const companion = await HumanCharacter.create('xbot', {
      name: 'X-Bot #1',
      x: 3.4,
      z: -2.6,
      yaw: -0.6,
      isNpc: true,
    });
    scene.add(companion.root);
    state.characters.push(companion);
    state.npcCounter = 1;

    state.lastTargetPos.copy(hero.position);
    renderEmoteButtons(hero.spec);
    updateCharacterButtons();
    updateHudLabels();
    dom.loadingOverlay.classList.add('hidden');
  } catch (err) {
    dom.loadingTitle.textContent = 'Ladefehler';
    dom.loadingDetail.textContent = err.message;
    showError(`3D-Start fehlgeschlagen: ${err.message}`);
  }
}

init();

// Main loop
let lastTime = performance.now();
let hudAccum = 0;

function animate(now) {
  requestAnimationFrame(animate);
  const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
  lastTime = now;
  const elapsed = now * 0.001;

  const active = getActiveCharacter();
  const move = input.getMovement();
  const wantsJump = input.consumeJump();

  if (active) {
    // Camera-relative movement direction on XZ plane
    camera.getWorldDirection(camForward);
    camForward.y = 0;
    if (camForward.lengthSq() > 1e-6) {
      camForward.normalize();
    } else {
      camForward.set(0, 0, -1);
    }
    camRight.crossVectors(camForward, worldUp).normalize();

    const dirX = camRight.x * move.x - camForward.x * move.z;
    const dirZ = camRight.z * move.x - camForward.z * move.z;
    const dirLen = Math.hypot(dirX, dirZ);
    const nx = dirLen > 1e-5 ? dirX / dirLen : 0;
    const nz = dirLen > 1e-5 ? dirZ / dirLen : 0;

    active.updatePlayer(
      dt,
      nx,
      nz,
      move.magnitude,
      move.sprint,
      wantsJump,
      world.colliders
    );

    world.selectionRing.position.x = active.position.x;
    world.selectionRing.position.z = active.position.z;

    if (state.followCamera) {
      desiredTarget.set(active.position.x, active.position.y + 1.25, active.position.z);
      deltaTarget.copy(active.position).sub(state.lastTargetPos);
      camera.position.add(deltaTarget);
      controls.target.lerp(desiredTarget, Math.min(1, dt * 8));
      state.lastTargetPos.copy(active.position);
    }
  }

  for (let i = 0; i < state.characters.length; i++) {
    if (i === state.activeIndex) continue;
    state.characters[i].updateNpc(dt, world.colliders);
  }

  world.update(dt, elapsed);
  controls.update();
  renderer.render(scene, camera);

  hudAccum += dt;
  if (hudAccum >= 0.12) {
    hudAccum = 0;
    updateHudLabels();
  }
}

requestAnimationFrame(animate);
