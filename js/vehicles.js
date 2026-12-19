import * as THREE from '../vendor/three/three.module.js';
import { computeVehicleMobility } from './logic.js?v=7.6.2';

function mat(color, metalness = 0.65, roughness = 0.32) {
  return new THREE.MeshStandardMaterial({ color, metalness, roughness });
}

function glowMat(color, intensity = 1.9) {
  return new THREE.MeshStandardMaterial({
    color,
    emissive: color,
    emissiveIntensity: intensity,
    roughness: 0.16,
    metalness: 0.1,
  });
}

export class ArenaVehicle {
  constructor(type, options = {}) {
    this.type = type; // 'rover' | 'jet'
    this.id = options.id || `${type}-${Math.random().toString(36).slice(2, 7)}`;
    this.team = options.team || 'hero';
    this.name = type === 'jet' ? 'Solaris Sky Jet' : 'Vanguard Rover';

    // Individual upgradeable part levels (durability & performance)
    this.parts = {
      chassis: options.parts?.chassis || 1,
      engine: options.parts?.engine || 1,
      turret: options.parts?.turret || 1,
    };

    this.maxHp = this.computeMaxHp();
    this.hp = this.maxHp;
    this.alive = true;
    this.occupied = Boolean(options.occupied);
    this.yaw = options.yaw || 0;
    this.speed = 0;
    this.fireCooldown = 0;
    this.smokeTimer = 0;
    this.crewPilot = null;
    this.turretYaw = 0;
    this.daemonMode = false;

    this.root = new THREE.Group();
    this.bodyGroup = new THREE.Group();
    this.root.add(this.bodyGroup);

    this.wheels = [];
    this.turretHead = null;
    this.damageMaterials = [];
    this.muzzle = new THREE.Object3D();

    if (type === 'jet') {
      this._buildJet();
    } else {
      this._buildRover();
    }

    // Floating world HP bar
    this.hpBarGroup = new THREE.Group();
    this.hpBarGroup.position.y = type === 'jet' ? 3.4 : 2.35;
    const bg = new THREE.Mesh(
      new THREE.PlaneGeometry(2.2, 0.22),
      new THREE.MeshBasicMaterial({ color: 0x0f172a, side: THREE.DoubleSide })
    );
    this.hpFill = new THREE.Mesh(
      new THREE.PlaneGeometry(2.08, 0.14),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide })
    );
    this.hpFill.position.z = 0.01;
    this.hpBarGroup.add(bg, this.hpFill);
    this.root.add(this.hpBarGroup);

    this.root.position.set(options.x || 0, type === 'jet' ? 1.8 : 0, options.z || 0);
    this.root.rotation.y = this.yaw;
    this.position = this.root.position;
  }

  computeMaxHp() {
    const base = this.type === 'jet' ? 220 : 280;
    return Math.round(base + (this.parts.chassis - 1) * 90 + (this.parts.engine - 1) * 40);
  }

  computeMaxSpeed() {
    const base = this.type === 'jet' ? 22 : 16;
    return base + (this.parts.engine - 1) * 2.5;
  }

  computeDamage() {
    const base = this.type === 'jet' ? 42 : 34;
    return Math.round(base + (this.parts.turret - 1) * 14);
  }

  _registerDamageMat(m) {
    m.userData.baseColor = m.color ? m.color.getHex() : 0xffffff;
    this.damageMaterials.push(m);
    return m;
  }

  _buildRover() {
    const hullMat = this._registerDamageMat(mat(0x2563eb, 0.72, 0.28));
    const trimMat = this._registerDamageMat(mat(0x1e293b, 0.55, 0.4));

    const chassis = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.68, 3.3), hullMat);
    chassis.position.y = 0.78;
    chassis.castShadow = true;
    chassis.receiveShadow = true;
    this.bodyGroup.add(chassis);

    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.56, 1.55), trimMat);
    cabin.position.set(0, 1.32, -0.15);
    cabin.castShadow = true;
    this.bodyGroup.add(cabin);

    const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.36, 0.08), glowMat(0x38bdf8, 1.4));
    windshield.position.set(0, 1.34, 0.64);
    this.bodyGroup.add(windshield);

    // 4 heavy wheels
    const wheelGeo = new THREE.CylinderGeometry(0.46, 0.46, 0.38, 16);
    wheelGeo.rotateZ(Math.PI / 2);
    const wheelMat = this._registerDamageMat(mat(0x0f172a, 0.2, 0.85));
    const wheelCoords = [
      [-1.18, 0.46, 1.05],
      [1.18, 0.46, 1.05],
      [-1.18, 0.46, -1.05],
      [1.18, 0.46, -1.05],
    ];
    for (const [wx, wy, wz] of wheelCoords) {
      const w = new THREE.Mesh(wheelGeo, wheelMat);
      w.position.set(wx, wy, wz);
      w.castShadow = true;
      this.bodyGroup.add(w);
      this.wheels.push(w);
    }

    // Headlights
    const lightGeo = new THREE.BoxGeometry(0.32, 0.14, 0.08);
    const lightMat = glowMat(0xfef08a, 2.2);
    const hlL = new THREE.Mesh(lightGeo, lightMat);
    hlL.position.set(-0.68, 0.85, 1.66);
    const hlR = hlL.clone();
    hlR.position.x = 0.68;
    this.bodyGroup.add(hlL, hlR);

    // Roof turret
    this.turretHead = new THREE.Group();
    this.turretHead.position.set(0, 1.66, -0.1);
    const tBase = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.5, 0.26, 12), trimMat);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 1.55, 10), mat(0x94a3b8, 0.85, 0.2));
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.06, 0.82);
    this.muzzle.position.set(0, 0.06, 1.62);
    this.turretHead.add(tBase, barrel, this.muzzle);
    this.bodyGroup.add(this.turretHead);
  }

  _buildJet() {
    const hullMat = this._registerDamageMat(mat(0x0284c7, 0.82, 0.22));
    const wingMat = this._registerDamageMat(mat(0x1e293b, 0.72, 0.3));

    const fuselage = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.52, 4.4, 12), hullMat);
    fuselage.rotation.x = Math.PI / 2;
    fuselage.castShadow = true;
    this.bodyGroup.add(fuselage);

    const canopy = new THREE.Mesh(new THREE.SphereGeometry(0.42, 12, 10), glowMat(0x7dd3fc, 1.45));
    canopy.scale.set(0.9, 0.65, 1.9);
    canopy.position.set(0, 0.38, 0.45);
    this.bodyGroup.add(canopy);

    const wings = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.12, 1.65), wingMat);
    wings.position.set(0, 0, -0.25);
    wings.castShadow = true;
    this.bodyGroup.add(wings);

    const tailFin = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.05, 1.0), hullMat);
    tailFin.position.set(0, 0.58, -1.65);
    this.bodyGroup.add(tailFin);

    const thrusterGeo = new THREE.CylinderGeometry(0.2, 0.24, 0.32, 10);
    thrusterGeo.rotateX(Math.PI / 2);
    const thrusterMat = glowMat(0xf97316, 2.5);
    const tL = new THREE.Mesh(thrusterGeo, thrusterMat);
    tL.position.set(-0.32, 0, -2.28);
    const tR = tL.clone();
    tR.position.x = 0.32;
    this.bodyGroup.add(tL, tR);

    this.muzzle.position.set(0, -0.06, 2.35);
    this.bodyGroup.add(this.muzzle);
  }

  getMobilityState() {
    return computeVehicleMobility(this.hp, this.maxHp);
  }

  applyPartUpgrade(partKey) {
    if (!(partKey in this.parts)) return false;
    this.parts[partKey] += 1;
    const prevMax = this.maxHp;
    this.maxHp = this.computeMaxHp();
    this.hp = Math.min(this.maxHp, this.hp + Math.max(0, this.maxHp - prevMax));
    this._syncDamageVisuals();
    return true;
  }

  repairFull() {
    this.hp = this.maxHp;
    this.alive = true;
    this.bodyGroup.rotation.z = 0;
    this.bodyGroup.rotation.x = 0;
    this._syncDamageVisuals();
  }

  takeDamage(amount) {
    if (!this.alive) return false;
    this.hp = Math.max(0, this.hp - amount);
    this._syncDamageVisuals();
    if (this.hp <= 0) {
      this.alive = false;
      this.occupied = false;
      this.speed = 0;
      // Visually tilt wrecked vehicle
      this.bodyGroup.rotation.z = 0.28;
      this.bodyGroup.rotation.x = 0.14;
      if (this.type === 'jet') {
        this.position.y = 0.45;
      }
      return true;
    }
    return false;
  }

  setDaemonMode(enabled) {
    if (this.daemonMode === enabled) return;
    this.daemonMode = Boolean(enabled);
    this._syncDamageVisuals();
  }

  _syncDamageVisuals() {
    const ratio = this.hp / Math.max(1, this.maxHp);
    for (const m of this.damageMaterials) {
      if (!m.color) continue;
      m.color.setHex(this.daemonMode ? 0xe11d48 : m.userData.baseColor);
      if (ratio <= 0) {
        m.color.lerp(new THREE.Color(0x0f172a), 0.78);
      } else if (ratio < 0.25) {
        m.color.lerp(new THREE.Color(0x7f1d1d), 0.55);
      } else if (ratio < 0.55) {
        m.color.lerp(new THREE.Color(0x475569), 0.35);
      }
    }
  }

  getMuzzleWorldPosition(targetVec) {
    this.root.updateMatrixWorld(true);
    return this.muzzle.getWorldPosition(targetVec);
  }

  aimTurretAt(targetX, targetZ, dt) {
    if (!this.turretHead) return;
    const worldAngle = Math.atan2(targetX - this.position.x, targetZ - this.position.z);
    let desiredLocal = worldAngle - this.yaw;
    while (desiredLocal > Math.PI) desiredLocal -= Math.PI * 2;
    while (desiredLocal < -Math.PI) desiredLocal += Math.PI * 2;
    let diff = desiredLocal - this.turretHead.rotation.y;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    this.turretHead.rotation.y += diff * Math.min(1, dt * 8.5);
    this.turretYaw = this.yaw + this.turretHead.rotation.y;
  }

  updateVisuals(dt, elapsed, camera) {
    if (this.fireCooldown > 0) this.fireCooldown -= dt;
    if (this.type === 'rover' && this.wheels.length > 0 && Math.abs(this.speed) > 0.1) {
      for (const w of this.wheels) {
        w.rotation.x += this.speed * dt * 1.4;
      }
    }
    if (this.type === 'jet' && this.alive) {
      const targetY = this.occupied ? 3.2 : 1.7;
      this.position.y += (targetY + Math.sin(elapsed * 2.2) * 0.14 - this.position.y) * Math.min(1, dt * 4);
    }
    if (this.hpBarGroup && this.hpFill && camera) {
      this.hpBarGroup.lookAt(camera.position);
      const ratio = Math.max(0.001, this.hp / Math.max(1, this.maxHp));
      this.hpFill.scale.x = ratio;
      this.hpFill.position.x = -1.04 * (1 - ratio);
      const color = ratio > 0.5 ? 0x22c55e : ratio > 0.2 ? 0xfbbf24 : 0xf43f5e;
      this.hpFill.material.color.setHex(color);
    }
  }
}
