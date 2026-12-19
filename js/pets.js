import * as THREE from '../vendor/three/three.module.js';
import { GLTFLoader } from '../vendor/three/GLTFLoader.js';

const loader = new GLTFLoader();

export class MechanicalPet {
  constructor(gltf, options = {}) {
    this.name = options.name || 'Bolt-9 Mech Pet';
    this.level = Math.max(1, Number(options.level) || 1);
    this.maxEnergy = 100;
    this.energy = options.energy !== undefined ? Math.max(0, Math.min(100, options.energy)) : 100;
    this.tired = this.energy <= 15;
    this.fireCooldown = 0;
    this.tiredAlerted = false;
    this.yaw = 0;

    this.root = new THREE.Group();
    this.model = gltf.scene;
    this.model.traverse((node) => {
      if (node.isMesh) {
        node.castShadow = true;
        node.receiveShadow = true;
        node.frustumCulled = false;
        if (node.material) {
          const mat = node.material.clone();
          node.material = mat;
          mat.side = THREE.DoubleSide;
          if (mat.color) {
            mat.color.lerp(new THREE.Color(0x06b6d4), 0.35);
          }
          mat.needsUpdate = true;
        }
      }
    });

    // Normalize cute companion height (~0.98 m)
    const box = new THREE.Box3().setFromObject(this.model);
    const size = new THREE.Vector3();
    box.getSize(size);
    const scale = size.y > 0.01 ? 0.98 / size.y : 0.25;
    this.model.scale.setScalar(scale);
    const sBox = new THREE.Box3().setFromObject(this.model);
    this.model.position.y -= sBox.min.y;
    this.root.add(this.model);

    // Subtle energy halo ring around pet base
    this.ring = new THREE.Mesh(
      new THREE.RingGeometry(0.36, 0.48, 24),
      new THREE.MeshBasicMaterial({
        color: 0x22d3ee,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.72,
      })
    );
    this.ring.rotation.x = -Math.PI / 2;
    this.ring.position.y = 0.04;
    this.root.add(this.ring);

    this.position = this.root.position;
    this.position.set(options.x || 2.2, 0, options.z || 1.8);

    this.mixer = new THREE.AnimationMixer(this.model);
    this.actions = new Map();
    for (const clip of gltf.animations) {
      this.actions.set(clip.name, this.mixer.clipAction(clip));
    }
    this.currentClip = null;
    this.play('Idle', 0.08);
  }

  static async create(options = {}) {
    const gltf = await loader.loadAsync('assets/models/RobotExpressive.glb');
    return new MechanicalPet(gltf, options);
  }

  play(clipName, fade = 0.18) {
    if (this.currentClip === clipName) return;
    const next = this.actions.get(clipName);
    if (!next) return;
    const prev = this.currentClip ? this.actions.get(this.currentClip) : null;
    next.reset().setEffectiveWeight(1).setEffectiveTimeScale(1).play();
    if (prev && prev !== next) prev.crossFadeTo(next, fade, true);
    this.currentClip = clipName;
  }

  feed() {
    this.energy = this.maxEnergy;
    this.tired = false;
    this.tiredAlerted = false;
    this.play('Jump', 0.1);
  }

  computeDamage() {
    return 14 + (this.level - 1) * 7;
  }

  update(dt, hero, enemies, onShoot, onTired) {
    if (this.fireCooldown > 0) this.fireCooldown -= dt;

    // Drain energy gradually while active
    if (!this.tired) {
      this.energy = Math.max(0, this.energy - dt * 1.45);
      if (this.energy <= 15) {
        this.tired = true;
        this.play('Sitting', 0.25);
        this.ring.material.color.setHex(0xf97316);
        if (!this.tiredAlerted && onTired) {
          this.tiredAlerted = true;
          onTired();
        }
      } else {
        this.ring.material.color.setHex(this.energy > 45 ? 0x22d3ee : 0xfbbf24);
      }
    }

    if (this.tired) {
      this.mixer.update(dt);
      return;
    }

    // Follow hero at close companion offset
    const targetX = hero.position.x + Math.cos(hero.yaw + 0.9) * 2.4;
    const targetZ = hero.position.z - Math.sin(hero.yaw + 0.9) * 2.4;
    const dx = targetX - this.position.x;
    const dz = targetZ - this.position.z;
    const dist = Math.hypot(dx, dz);

    if (dist > 0.7) {
      const spd = Math.min(11, 4.5 + dist * 1.1);
      const nx = dx / dist;
      const nz = dz / dist;
      this.position.x += nx * spd * dt;
      this.position.z += nz * spd * dt;
      this.yaw = Math.atan2(nx, nz);
      this.root.rotation.y = this.yaw;
      this.play(dist > 4.5 ? 'Running' : 'Walking', 0.16);
    } else {
      this.play('Idle', 0.2);
    }

    // Auto-attack nearest enemy within 26m
    let closest = null;
    let bestD = 26;
    for (const e of enemies) {
      if (!e.alive || e.team !== 'enemy') continue;
      const d = Math.hypot(e.position.x - this.position.x, e.position.z - this.position.z);
      if (d < bestD) {
        bestD = d;
        closest = e;
      }
    }

    if (closest && this.fireCooldown <= 0 && onShoot) {
      this.fireCooldown = Math.max(0.45, 1.15 - (this.level - 1) * 0.08);
      const ex = (closest.position.x - this.position.x) / Math.max(0.01, bestD);
      const ez = (closest.position.z - this.position.z) / Math.max(0.01, bestD);
      this.yaw = Math.atan2(ex, ez);
      this.root.rotation.y = this.yaw;
      this.play('Punch', 0.1);
      this.energy = Math.max(0, this.energy - 2.2);
      onShoot(this, ex, ez, this.computeDamage());
    }

    this.mixer.update(dt);
  }
}
