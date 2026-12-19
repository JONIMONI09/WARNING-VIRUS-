import * as THREE from '../vendor/three/three.module.js';
import { GLTFLoader } from '../vendor/three/GLTFLoader.js';
import {
  ARENA_HALF_SIZE,
  BASE_JUMP_VELOCITY,
  BASE_RUN_SPEED,
  BASE_WALK_SPEED,
  CHARACTER_CATALOG,
  GRAVITY,
  PLAYER_RADIUS,
  TURN_SPEED,
} from './config.js';
import { clampPlayerPosition } from './logic.js';
import { createSuperheroCape, createWeaponMesh } from './weapons.js';

const loader = new GLTFLoader();
const tmpScale = new THREE.Vector3();

function shortestAngleDiff(current, target) {
  let diff = ((target - current + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return diff;
}

function findRightHandBone(root) {
  let found = null;
  root.traverse((obj) => {
    if (found) return;
    if (obj.isBone || obj.type === 'Object3D') {
      if (
        obj.name === 'mixamorig:RightHand' ||
        obj.name === 'mixamorigRightHand' ||
        obj.name === 'RightHand'
      ) {
        found = obj;
      }
    }
  });
  return found;
}

export class HumanCharacter {
  constructor(spec, gltf, options = {}) {
    this.spec = spec;
    this.id = options.id || `${spec.id}-${Math.random().toString(36).slice(2, 7)}`;
    this.name = options.name || spec.label;
    this.team = options.team || 'hero'; // 'hero' | 'ally' | 'enemy' | 'mentor'
    this.isPlayer = Boolean(options.isPlayer);

    this.maxHp = options.maxHp || (this.team === 'enemy' ? 95 : 140);
    this.hp = this.maxHp;
    this.alive = true;
    this.hitFlashTimer = 0;

    this.root = new THREE.Group();
    this.model = gltf.scene;
    this.materials = [];
    this.model.traverse((node) => {
      if (node.isMesh) {
        node.castShadow = true;
        node.receiveShadow = true;
        // Prevent disappearing Mixamo SkinnedMeshes when bone poses exit bind-pose bounds
        node.frustumCulled = false;
        if (node.material) {
          // Clone material per character so hit flashes & team tints don't leak across characters
          node.material = node.material.clone();
          node.material.depthWrite = true;
          node.material.side = THREE.DoubleSide;
          if (node.material.map) {
            node.material.map.colorSpace = THREE.SRGBColorSpace;
            node.material.map.needsUpdate = true;
          }
          if (typeof node.material.metalness === 'number') {
            node.material.metalness = Math.min(node.material.metalness, 0.45);
          }
          if (typeof node.material.roughness === 'number') {
            node.material.roughness = Math.max(node.material.roughness, 0.42);
          }
          if (this.team === 'enemy' && node.material.color) {
            node.material.color.lerp(new THREE.Color(0xef4444), 0.42);
          } else if (this.team === 'ally' && node.material.color) {
            node.material.color.lerp(new THREE.Color(0x22c55e), 0.28);
          } else if (this.team === 'mentor' && node.material.color) {
            node.material.color.lerp(new THREE.Color(0xfbbf24), 0.35);
          }
          node.material.needsUpdate = true;
          this.materials.push(node.material);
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

    // Team ring under character
    const ringColor =
      this.team === 'enemy'
        ? 0xf43f5e
        : this.team === 'ally'
          ? 0x22c55e
          : this.team === 'mentor'
            ? 0xfbbf24
            : 0x38bdf8;
    this.teamRing = new THREE.Mesh(
      new THREE.RingGeometry(0.62, 0.82, 28),
      new THREE.MeshBasicMaterial({
        color: ringColor,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.78,
      })
    );
    this.teamRing.rotation.x = -Math.PI / 2;
    this.teamRing.position.y = 0.04;
    this.root.add(this.teamRing);

    // Superhero cape for hero & mentor
    this.cape = null;
    if (this.team === 'hero' || this.team === 'mentor') {
      this.cape = createSuperheroCape(this.team === 'mentor' ? 0xfbbf24 : 0xec4899);
      this.root.add(this.cape);
    }

    // Floating compact world HP bar (for enemies & allies)
    this.hpBarGroup = null;
    this.hpFill = null;
    if (this.team === 'enemy' || this.team === 'ally') {
      this.hpBarGroup = new THREE.Group();
      this.hpBarGroup.position.y = spec.height + 0.38;
      const bg = new THREE.Mesh(
        new THREE.PlaneGeometry(1.1, 0.14),
        new THREE.MeshBasicMaterial({ color: 0x0f172a, side: THREE.DoubleSide })
      );
      this.hpFill = new THREE.Mesh(
        new THREE.PlaneGeometry(1.02, 0.09),
        new THREE.MeshBasicMaterial({
          color: this.team === 'enemy' ? 0xf43f5e : 0x22c55e,
          side: THREE.DoubleSide,
        })
      );
      this.hpFill.position.z = 0.01;
      this.hpBarGroup.add(bg, this.hpFill);
      this.root.add(this.hpBarGroup);
    }

    // Physics state
    this.position = this.root.position;
    this.position.set(options.x || 0, 0, options.z || 0);
    this.yaw = options.yaw || 0;
    this.root.rotation.y = this.yaw;
    this.verticalVelocity = 0;
    this.grounded = true;
    this.peakHeight = 0;
    this.jumpsRemaining = 2;
    this.speed = 0;
    this.knockVx = 0;
    this.knockVz = 0;
    this.attackCooldown = 0;
    this.attackAnimTimer = 0;

    // Weapon bone attachment
    this.rightHandBone = findRightHandBone(this.model);
    this.weaponMesh = null;
    this.weaponTierId = null;
    if (this.team !== 'mentor') {
      this.equipWeapon(options.weaponId || (this.team === 'enemy' ? 'plasma_rifle' : 'pulse_blade'));
    }

    // Animation mixer
    this.mixer = new THREE.AnimationMixer(this.model);
    this.actions = new Map();
    for (const clip of gltf.animations) {
      this.actions.set(clip.name, this.mixer.clipAction(clip));
    }
    this.currentActionName = null;
    this.forcedEmote = null;
    this.playAnimation(spec.clips.idle, 0.05);

    // AI state
    this.aiTarget = null;
    this.aiWaitTimer = 0.4 + Math.random() * 1.4;
  }

  static async create(specKey, options = {}) {
    const spec = CHARACTER_CATALOG[specKey];
    if (!spec) {
      throw new Error(`Unknown character type: ${specKey}`);
    }
    const gltf = await loader.loadAsync(spec.url);
    return new HumanCharacter(spec, gltf, options);
  }

  equipWeapon(tierId) {
    if (this.weaponTierId === tierId && this.weaponMesh) return;
    if (this.weaponMesh && this.weaponMesh.parent) {
      this.weaponMesh.parent.remove(this.weaponMesh);
    }
    const mesh = createWeaponMesh(tierId);
    this.root.updateMatrixWorld(true);

    if (this.rightHandBone) {
      this.rightHandBone.getWorldScale(tmpScale);
      const safeScale = Math.max(0.001, tmpScale.y);
      mesh.scale.setScalar(1 / safeScale);
      this.rightHandBone.add(mesh);
    } else {
      mesh.position.set(0.45, 1.05, 0.35);
      this.root.add(mesh);
    }

    this.weaponMesh = mesh;
    this.weaponTierId = tierId;
  }

  playAnimation(name, fadeDuration = 0.2) {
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
    this.playAnimation(clipName, 0.16);
  }

  triggerAttackRecoil() {
    this.attackAnimTimer = 0.18;
  }

  takeDamage(amount, fromX = 0, fromZ = 0) {
    if (!this.alive) return false;
    this.hp = Math.max(0, this.hp - amount);
    this.hitFlashTimer = 0.16;

    const dx = this.position.x - fromX;
    const dz = this.position.z - fromZ;
    const dist = Math.hypot(dx, dz) || 1;
    this.knockVx += (dx / dist) * 7.5;
    this.knockVz += (dz / dist) * 7.5;

    if (this.hp <= 0) {
      this.alive = false;
      return true;
    }
    return false;
  }

  heal(amount) {
    this.hp = Math.min(this.maxHp, this.hp + amount);
  }

  setMaxHp(newMax, fullHeal = false) {
    this.maxHp = newMax;
    if (fullHeal) {
      this.hp = newMax;
    } else {
      this.hp = Math.min(this.hp, newMax);
    }
  }

  resetPose(x = 0, z = 0) {
    this.position.set(x, 0, z);
    this.yaw = 0;
    this.root.rotation.y = 0;
    this.verticalVelocity = 0;
    this.grounded = true;
    this.peakHeight = 0;
    this.jumpsRemaining = 2;
    this.speed = 0;
    this.knockVx = 0;
    this.knockVz = 0;
    this.hp = this.maxHp;
    this.alive = true;
    this.forcedEmote = null;
    this.playAnimation(this.spec.clips.idle, 0.15);
  }

  _updateSharedVisuals(dt, elapsed, camera) {
    if (this.hitFlashTimer > 0) {
      this.hitFlashTimer -= dt;
      for (const m of this.materials) {
        if (m.emissive) {
          m.emissive.setHex(0xffffff);
          m.emissiveIntensity = 0.65;
        }
      }
    } else {
      for (const m of this.materials) {
        if (m.emissive) {
          m.emissiveIntensity = 0;
        }
      }
    }

    if (this.cape) {
      const flutter = 0.18 + Math.min(0.65, this.speed * 0.065);
      this.cape.rotation.x = flutter + Math.sin(elapsed * 9) * (0.04 + this.speed * 0.008);
    }

    if (this.attackAnimTimer > 0) {
      this.attackAnimTimer -= dt;
    }

    if (this.hpBarGroup && this.hpFill && camera) {
      this.hpBarGroup.lookAt(camera.position);
      const ratio = Math.max(0.001, this.hp / Math.max(1, this.maxHp));
      this.hpFill.scale.x = ratio;
      this.hpFill.position.x = -0.51 * (1 - ratio);
    }

    // Apply knockback decay
    if (Math.abs(this.knockVx) > 0.05 || Math.abs(this.knockVz) > 0.05) {
      this.position.x += this.knockVx * dt;
      this.position.z += this.knockVz * dt;
      const damp = Math.max(0, 1 - dt * 8);
      this.knockVx *= damp;
      this.knockVz *= damp;
    }
  }

  updatePlayer(
    dt,
    elapsed,
    moveDirX,
    moveDirZ,
    magnitude,
    sprint,
    wantsJump,
    colliders,
    camera,
    stats
  ) {
    if (this.attackCooldown > 0) this.attackCooldown -= dt;

    const moving = magnitude > 0.08;
    const walkSpd = stats ? stats.walkSpeed : BASE_WALK_SPEED;
    const runSpd = stats ? stats.runSpeed : BASE_RUN_SPEED;
    const jumpVel = stats ? stats.jumpVelocity : BASE_JUMP_VELOCITY;

    if (moving) {
      this.forcedEmote = null;
      const targetSpeed = (sprint ? runSpd : walkSpd) * magnitude;
      this.speed = THREE.MathUtils.lerp(this.speed, targetSpeed, Math.min(1, dt * 11));

      const targetYaw = Math.atan2(moveDirX, moveDirZ);
      this.yaw += shortestAngleDiff(this.yaw, targetYaw) * Math.min(1, dt * TURN_SPEED);
      this.root.rotation.y = this.yaw;

      const step = this.speed * dt;
      this.position.x += moveDirX * step;
      this.position.z += moveDirZ * step;
      const clamped = clampPlayerPosition(this.position.x, this.position.z, colliders);
      this.position.x = clamped.x;
      this.position.z = clamped.z;

      this.playAnimation(sprint ? this.spec.clips.run : this.spec.clips.walk, 0.16);
    } else {
      this.speed = THREE.MathUtils.lerp(this.speed, 0, Math.min(1, dt * 12));
      if (!this.forcedEmote) {
        this.playAnimation(this.spec.clips.idle, 0.2);
      }
    }

    let jumpedType = null;
    if (wantsJump && this.jumpsRemaining > 0) {
      const isDouble = !this.grounded;
      this.verticalVelocity = isDouble ? jumpVel * 0.92 : jumpVel;
      this.grounded = false;
      this.jumpsRemaining -= 1;
      jumpedType = isDouble ? 'double' : 'normal';
    }

    let slammed = false;
    if (!this.grounded) {
      this.peakHeight = Math.max(this.peakHeight, this.position.y);
      this.verticalVelocity -= GRAVITY * dt;
      this.position.y += this.verticalVelocity * dt;
      if (this.position.y <= 0) {
        this.position.y = 0;
        if (this.peakHeight >= 4.2) {
          slammed = true;
        }
        this.verticalVelocity = 0;
        this.grounded = true;
        this.peakHeight = 0;
        this.jumpsRemaining = 2;
      }
    }

    this._updateSharedVisuals(dt, elapsed, camera);
    this.mixer.update(dt);
    return { jumpedType, slammed };
  }

  updateAi(dt, elapsed, colliders, camera, hero, allCharacters, onShoot) {
    if (this.attackCooldown > 0) this.attackCooldown -= dt;

    if (this.team === 'mentor') {
      const dx = hero.position.x - this.position.x;
      const dz = hero.position.z - this.position.z;
      const targetYaw = Math.atan2(dx, dz);
      this.yaw += shortestAngleDiff(this.yaw, targetYaw) * Math.min(1, dt * 4);
      this.root.rotation.y = this.yaw;
      this.speed = 0;
      this.playAnimation(this.spec.clips.idle, 0.25);
      this._updateSharedVisuals(dt, elapsed, camera);
      this.mixer.update(dt);
      return;
    }

    // Find nearest target of opposing team
    let target = null;
    let bestDist = Infinity;
    for (const other of allCharacters) {
      if (!other.alive || other === this) continue;
      const isOpposing =
        (this.team === 'enemy' && (other.team === 'hero' || other.team === 'ally')) ||
        (this.team === 'ally' && other.team === 'enemy');
      if (!isOpposing) continue;
      const d = Math.hypot(
        other.position.x - this.position.x,
        other.position.z - this.position.z
      );
      if (d < bestDist) {
        bestDist = d;
        target = other;
      }
    }

    if (this.team === 'ally' && (!target || bestDist > 26)) {
      // Follow hero in formation
      const dx = hero.position.x - this.position.x;
      const dz = hero.position.z - this.position.z;
      const dist = Math.hypot(dx, dz);
      if (dist > 4.8) {
        const nx = dx / dist;
        const nz = dz / dist;
        const targetYaw = Math.atan2(nx, nz);
        this.yaw += shortestAngleDiff(this.yaw, targetYaw) * Math.min(1, dt * 6);
        this.root.rotation.y = this.yaw;
        const spd = BASE_WALK_SPEED * 1.1;
        this.speed = spd;
        this.position.x += nx * spd * dt;
        this.position.z += nz * spd * dt;
        this.playAnimation(this.spec.clips.walk, 0.2);
      } else {
        this.speed = 0;
        this.playAnimation(this.spec.clips.idle, 0.2);
      }
    } else if (target && bestDist < 34) {
      const dx = target.position.x - this.position.x;
      const dz = target.position.z - this.position.z;
      const dist = Math.max(0.01, bestDist);
      const nx = dx / dist;
      const nz = dz / dist;
      const targetYaw = Math.atan2(nx, nz);
      this.yaw += shortestAngleDiff(this.yaw, targetYaw) * Math.min(1, dt * 6.5);
      this.root.rotation.y = this.yaw;

      const desiredRange = this.team === 'enemy' ? 12 : 10;
      if (dist > desiredRange) {
        const spd = this.team === 'enemy' ? BASE_WALK_SPEED * 0.92 : BASE_WALK_SPEED * 1.05;
        this.speed = spd;
        this.position.x += nx * spd * dt;
        this.position.z += nz * spd * dt;
        this.playAnimation(this.spec.clips.walk, 0.2);
      } else {
        this.speed = 0;
        this.playAnimation(this.spec.clips.idle, 0.2);
      }

      if (dist < 22 && this.attackCooldown <= 0 && onShoot) {
        this.attackCooldown = this.team === 'enemy' ? 1.45 : 0.72;
        onShoot(this, nx, nz);
      }
    } else {
      // Casual patrol
      if (this.aiWaitTimer > 0) {
        this.aiWaitTimer -= dt;
        this.speed = 0;
        this.playAnimation(this.spec.clips.idle, 0.25);
      } else {
        if (!this.aiTarget) {
          const r = ARENA_HALF_SIZE - 16;
          this.aiTarget = {
            x: (Math.random() - 0.5) * r * 1.4,
            z: (Math.random() - 0.5) * r * 1.4,
          };
        }
        const dx = this.aiTarget.x - this.position.x;
        const dz = this.aiTarget.z - this.position.z;
        const d = Math.hypot(dx, dz);
        if (d < 1.5) {
          this.aiTarget = null;
          this.aiWaitTimer = 1.4 + Math.random() * 2.2;
        } else {
          const nx = dx / d;
          const nz = dz / d;
          this.yaw += shortestAngleDiff(this.yaw, Math.atan2(nx, nz)) * Math.min(1, dt * 5);
          this.root.rotation.y = this.yaw;
          const spd = BASE_WALK_SPEED * 0.65;
          this.speed = spd;
          this.position.x += nx * spd * dt;
          this.position.z += nz * spd * dt;
          this.playAnimation(this.spec.clips.walk, 0.22);
        }
      }
    }

    const clamped = clampPlayerPosition(this.position.x, this.position.z, colliders);
    this.position.x = clamped.x;
    this.position.z = clamped.z;

    this._updateSharedVisuals(dt, elapsed, camera);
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
