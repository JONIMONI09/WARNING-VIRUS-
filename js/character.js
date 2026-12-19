import * as THREE from '../vendor/three/three.module.js';
import { GLTFLoader } from '../vendor/three/GLTFLoader.js';
import {
  ARENA_HALF_SIZE,
  CHARACTER_CATALOG,
  GRAVITY,
  JUMP_VELOCITY,
  PLAYER_RADIUS,
  RUN_SPEED,
  TURN_SPEED,
  WALK_SPEED,
} from './config.js';

const loader = new GLTFLoader();

function shortestAngleDiff(current, target) {
  let diff = ((target - current + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return diff;
}

export class HumanCharacter {
  constructor(spec, gltf, options = {}) {
    this.spec = spec;
    this.id = options.id || `${spec.id}-${Math.random().toString(36).slice(2, 7)}`;
    this.name = options.name || spec.label;
    this.isNpc = Boolean(options.isNpc);

    this.root = new THREE.Group();
    this.model = gltf.scene;
    this.model.traverse((node) => {
      if (node.isMesh) {
        node.castShadow = true;
        node.receiveShadow = true;
        if (node.material) {
          node.material.depthWrite = true;
        }
      }
    });

    // Normalize model height and ground feet exactly at y = 0
    const rawBox = new THREE.Box3().setFromObject(this.model);
    const rawSize = new THREE.Vector3();
    rawBox.getSize(rawSize);
    const scale = rawSize.y > 0.01 ? spec.height / rawSize.y : 1;
    this.model.scale.setScalar(scale);

    const scaledBox = new THREE.Box3().setFromObject(this.model);
    this.model.position.y -= scaledBox.min.y;
    this.model.rotation.y = spec.forwardOffset;

    this.root.add(this.model);

    // Physics state
    this.position = this.root.position;
    this.position.set(options.x || 0, 0, options.z || 0);
    this.yaw = options.yaw || 0;
    this.root.rotation.y = this.yaw;
    this.verticalVelocity = 0;
    this.grounded = true;
    this.speed = 0;

    // Animation mixer
    this.mixer = new THREE.AnimationMixer(this.model);
    this.actions = new Map();
    for (const clip of gltf.animations) {
      const action = this.mixer.clipAction(clip);
      this.actions.set(clip.name, action);
    }

    this.currentActionName = null;
    this.forcedEmote = null;
    this.playAnimation(spec.clips.idle, 0.05);

    // Autonomous NPC wander state
    this.aiTarget = null;
    this.aiWaitTimer = 0.5 + Math.random() * 2;
  }

  static async create(specKey, options = {}) {
    const spec = CHARACTER_CATALOG[specKey];
    if (!spec) {
      throw new Error(`Unbekannter Charaktertyp: ${specKey}`);
    }
    const gltf = await loader.loadAsync(spec.url);
    return new HumanCharacter(spec, gltf, options);
  }

  playAnimation(name, fadeDuration = 0.22) {
    if (!name || this.currentActionName === name) return;
    const nextAction = this.actions.get(name);
    if (!nextAction) return;

    const prevAction = this.currentActionName
      ? this.actions.get(this.currentActionName)
      : null;

    nextAction.reset();
    nextAction.enabled = true;
    nextAction.setEffectiveTimeScale(1);
    nextAction.setEffectiveWeight(1);
    nextAction.play();

    if (prevAction && prevAction !== nextAction) {
      prevAction.crossFadeTo(nextAction, fadeDuration, true);
    }
    this.currentActionName = name;
  }

  triggerEmote(clipName) {
    if (!this.actions.has(clipName)) return;
    this.forcedEmote = clipName;
    this.playAnimation(clipName, 0.18);
  }

  resetPose(x = 0, z = 0) {
    this.position.set(x, 0, z);
    this.yaw = 0;
    this.root.rotation.y = 0;
    this.verticalVelocity = 0;
    this.grounded = true;
    this.speed = 0;
    this.forcedEmote = null;
    this.playAnimation(this.spec.clips.idle, 0.15);
  }

  _applyCollisions(colliders) {
    const limit = ARENA_HALF_SIZE - PLAYER_RADIUS - 0.5;
    this.position.x = THREE.MathUtils.clamp(this.position.x, -limit, limit);
    this.position.z = THREE.MathUtils.clamp(this.position.z, -limit, limit);

    for (const c of colliders) {
      const dx = this.position.x - c.x;
      const dz = this.position.z - c.z;
      const minDist = PLAYER_RADIUS + c.r;
      const distSq = dx * dx + dz * dz;
      if (distSq < minDist * minDist && distSq > 1e-6) {
        const dist = Math.sqrt(distSq);
        const push = minDist - dist;
        this.position.x += (dx / dist) * push;
        this.position.z += (dz / dist) * push;
      }
    }
  }

  updatePlayer(dt, moveDirX, moveDirZ, magnitude, sprint, wantsJump, colliders) {
    const moving = magnitude > 0.08;

    if (moving) {
      this.forcedEmote = null;
      const targetSpeed = (sprint ? RUN_SPEED : WALK_SPEED) * magnitude;
      this.speed = THREE.MathUtils.lerp(this.speed, targetSpeed, Math.min(1, dt * 10));

      const targetYaw = Math.atan2(moveDirX, moveDirZ);
      this.yaw += shortestAngleDiff(this.yaw, targetYaw) * Math.min(1, dt * TURN_SPEED);
      this.root.rotation.y = this.yaw;

      const step = this.speed * dt;
      this.position.x += moveDirX * step;
      this.position.z += moveDirZ * step;
      this._applyCollisions(colliders);

      const desiredClip = sprint ? this.spec.clips.run : this.spec.clips.walk;
      this.playAnimation(desiredClip, 0.18);
    } else {
      this.speed = THREE.MathUtils.lerp(this.speed, 0, Math.min(1, dt * 12));
      if (!this.forcedEmote) {
        this.playAnimation(this.spec.clips.idle, 0.22);
      }
    }

    if (wantsJump && this.grounded) {
      this.verticalVelocity = JUMP_VELOCITY;
      this.grounded = false;
    }

    if (!this.grounded) {
      this.verticalVelocity -= GRAVITY * dt;
      this.position.y += this.verticalVelocity * dt;
      if (this.position.y <= 0) {
        this.position.y = 0;
        this.verticalVelocity = 0;
        this.grounded = true;
      }
    }

    this.mixer.update(dt);
  }

  updateNpc(dt, colliders) {
    if (this.aiWaitTimer > 0) {
      this.aiWaitTimer -= dt;
      this.speed = THREE.MathUtils.lerp(this.speed, 0, Math.min(1, dt * 8));
      this.playAnimation(this.spec.clips.idle, 0.25);
      this.mixer.update(dt);
      return;
    }

    if (!this.aiTarget) {
      const range = ARENA_HALF_SIZE - 6;
      this.aiTarget = {
        x: (Math.random() - 0.5) * range * 1.6,
        z: (Math.random() - 0.5) * range * 1.6,
      };
    }

    const dx = this.aiTarget.x - this.position.x;
    const dz = this.aiTarget.z - this.position.z;
    const dist = Math.hypot(dx, dz);

    if (dist < 1.2) {
      this.aiTarget = null;
      this.aiWaitTimer = 1.6 + Math.random() * 2.8;
      this.playAnimation(this.spec.clips.idle, 0.25);
    } else {
      const nx = dx / dist;
      const nz = dz / dist;
      const targetYaw = Math.atan2(nx, nz);
      this.yaw += shortestAngleDiff(this.yaw, targetYaw) * Math.min(1, dt * 5.5);
      this.root.rotation.y = this.yaw;

      const npcSpeed = WALK_SPEED * 0.72;
      this.speed = npcSpeed;
      this.position.x += nx * npcSpeed * dt;
      this.position.z += nz * npcSpeed * dt;
      this._applyCollisions(colliders);
      this.playAnimation(this.spec.clips.walk, 0.22);
    }

    this.mixer.update(dt);
  }

  dispose() {
    this.mixer.stopAllAction();
    this.root.traverse((obj) => {
      if (obj.isMesh) {
        if (obj.geometry) obj.geometry.dispose();
        if (obj.material) {
          const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
          for (const m of mats) {
            if (m.map) m.map.dispose();
            m.dispose();
          }
        }
      }
    });
  }
}
