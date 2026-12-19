import * as THREE from '../vendor/three/three.module.js';
import { createCapeTexture } from './textures.js?v=7.3.1';

function metalMat(color, metalness = 0.78, roughness = 0.26) {
  return new THREE.MeshStandardMaterial({ color, metalness, roughness });
}

function glowMat(color, intensity = 1.75, opacity = 1) {
  return new THREE.MeshStandardMaterial({
    color,
    emissive: color,
    emissiveIntensity: intensity,
    roughness: 0.14,
    metalness: 0.1,
    transparent: opacity < 1,
    opacity,
  });
}

/**
 * Returns a weapon group whose grip sits at local origin (0,0,0),
 * extends forward along +Z (for ranged) or upward/forward (for melee),
 * and exposes `userData.muzzle` (Object3D) at the exact firing tip.
 */
export function createWeaponMesh(tierId) {
  const pivot = new THREE.Group();
  pivot.name = `weapon_${tierId}`;
  const model = new THREE.Group();
  pivot.add(model);

  const muzzle = new THREE.Object3D();
  muzzle.name = 'muzzle_point';

  if (tierId === 'pulse_blade') {
    const grip = new THREE.Mesh(
      new THREE.CylinderGeometry(0.026, 0.03, 0.22, 12),
      metalMat(0x1e293b, 0.55, 0.45)
    );
    grip.rotation.x = Math.PI / 2;
    grip.position.set(0, 0, 0);
    model.add(grip);

    const collar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.038, 0.038, 0.05, 12),
      metalMat(0x64748b, 0.85, 0.24)
    );
    collar.rotation.x = Math.PI / 2;
    collar.position.set(0, 0, 0.1);
    model.add(collar);

    const pommel = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.044, 0),
      glowMat(0x38bdf8, 1.8)
    );
    pommel.position.set(0, 0, -0.13);
    model.add(pommel);

    const guard = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.068, 0.042),
      metalMat(0x94a3b8, 0.88, 0.2)
    );
    guard.position.set(0, 0, 0.13);
    model.add(guard);

    const core = new THREE.Mesh(
      new THREE.BoxGeometry(0.042, 0.022, 0.88),
      glowMat(0x38bdf8, 2.2)
    );
    core.position.set(0, 0, 0.58);
    model.add(core);

    const edge = new THREE.Mesh(
      new THREE.BoxGeometry(0.088, 0.032, 0.84),
      glowMat(0x7dd3fc, 1.15, 0.46)
    );
    edge.position.set(0, 0, 0.57);
    model.add(edge);

    const tip = new THREE.Mesh(
      new THREE.ConeGeometry(0.056, 0.18, 4),
      glowMat(0xe0f2fe, 2.3)
    );
    tip.rotation.x = Math.PI / 2;
    tip.rotation.z = Math.PI / 4;
    tip.position.set(0, 0, 1.1);
    model.add(tip);

    muzzle.position.set(0, 0, 1.16);
    model.add(muzzle);
    // Slight heroic upward angle
    model.rotation.set(-0.18, 0, 0);
  } else if (tierId === 'plasma_rifle') {
    const grip = new THREE.Mesh(
      new THREE.BoxGeometry(0.052, 0.16, 0.072),
      metalMat(0x0f172a, 0.45, 0.55)
    );
    grip.position.set(0, -0.02, 0);
    grip.rotation.x = 0.22;
    model.add(grip);

    const body = new THREE.Mesh(
      new THREE.BoxGeometry(0.11, 0.16, 0.58),
      metalMat(0x1f2937, 0.72, 0.28)
    );
    body.position.set(0, 0.08, 0.18);
    model.add(body);

    const stock = new THREE.Mesh(
      new THREE.BoxGeometry(0.078, 0.13, 0.22),
      metalMat(0x475569, 0.6, 0.38)
    );
    stock.position.set(0, 0.06, -0.18);
    model.add(stock);

    const barrel = new THREE.Mesh(
      new THREE.CylinderGeometry(0.032, 0.038, 0.48, 12),
      metalMat(0x64748b, 0.85, 0.2)
    );
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.1, 0.66);
    model.add(barrel);

    const core = new THREE.Mesh(
      new THREE.CylinderGeometry(0.04, 0.04, 0.32, 12),
      glowMat(0x22c55e, 2.2)
    );
    core.rotation.x = Math.PI / 2;
    core.position.set(0, 0.1, 0.32);
    model.add(core);

    const scope = new THREE.Mesh(
      new THREE.CylinderGeometry(0.028, 0.032, 0.22, 12),
      metalMat(0x0f172a, 0.84, 0.18)
    );
    scope.rotation.x = Math.PI / 2;
    scope.position.set(0, 0.2, 0.18);
    model.add(scope);

    const muzzleRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.048, 0.012, 8, 16),
      glowMat(0x86efac, 2.4)
    );
    muzzleRing.position.set(0, 0.1, 0.91);
    model.add(muzzleRing);

    muzzle.position.set(0, 0.1, 0.98);
    model.add(muzzle);
  } else if (tierId === 'ion_cannon') {
    const grip = new THREE.Mesh(
      new THREE.BoxGeometry(0.06, 0.16, 0.08),
      metalMat(0x0f172a, 0.45, 0.52)
    );
    grip.position.set(0, -0.02, 0);
    model.add(grip);

    const housing = new THREE.Mesh(
      new THREE.BoxGeometry(0.2, 0.2, 0.64),
      metalMat(0x312e81, 0.8, 0.24)
    );
    housing.position.set(0, 0.09, 0.22);
    model.add(housing);

    const barrel = new THREE.Mesh(
      new THREE.CylinderGeometry(0.086, 0.105, 0.42, 16),
      metalMat(0x6d28d9, 0.86, 0.18)
    );
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.09, 0.68);
    model.add(barrel);

    const orb = new THREE.Mesh(
      new THREE.SphereGeometry(0.095, 16, 16),
      glowMat(0xc084fc, 2.6)
    );
    orb.position.set(0, 0.09, 0.91);
    model.add(orb);

    for (let i = 0; i < 3; i++) {
      const coil = new THREE.Mesh(
        new THREE.TorusGeometry(0.13, 0.017, 8, 20),
        glowMat(0xa855f7, 2.1)
      );
      coil.position.set(0, 0.09, 0.3 + i * 0.2);
      model.add(coil);
    }

    const finL = new THREE.Mesh(
      new THREE.BoxGeometry(0.028, 0.13, 0.44),
      metalMat(0x818cf8, 0.78, 0.26)
    );
    finL.position.set(-0.14, 0.09, 0.28);
    model.add(finL);
    const finR = finL.clone();
    finR.position.x = 0.14;
    model.add(finR);

    muzzle.position.set(0, 0.09, 1.02);
    model.add(muzzle);
  } else {
    // Starbreaker Hammer (Tier 4 Mythic) aligned along +Z forward
    const shaft = new THREE.Mesh(
      new THREE.CylinderGeometry(0.032, 0.038, 1.24, 12),
      metalMat(0x334155, 0.8, 0.26)
    );
    shaft.rotation.x = Math.PI / 2;
    shaft.position.set(0, 0, 0.42);
    model.add(shaft);

    const head = new THREE.Mesh(
      new THREE.BoxGeometry(0.36, 0.5, 0.34),
      metalMat(0xd97706, 0.9, 0.2)
    );
    head.position.set(0, 0, 1.02);
    model.add(head);

    const coreTop = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.14, 0.06, 16),
      glowMat(0xfbbf24, 2.7)
    );
    coreTop.position.set(0, 0.26, 1.02);
    model.add(coreTop);

    const coreBot = coreTop.clone();
    coreBot.position.y = -0.26;
    model.add(coreBot);

    const halo = new THREE.Mesh(
      new THREE.TorusGeometry(0.28, 0.022, 10, 24),
      glowMat(0xfef08a, 2.4)
    );
    halo.rotation.x = Math.PI / 2;
    halo.position.set(0, 0, 1.02);
    model.add(halo);

    muzzle.position.set(0, 0, 1.24);
    model.add(muzzle);
    model.rotation.set(-0.16, 0, 0);
  }

  pivot.userData.muzzle = muzzle;
  return pivot;
}

export function createSuperheroCape(primaryHex = '#e11d48', edgeHex = '#fbbf24') {
  const geo = new THREE.PlaneGeometry(0.76, 1.28, 6, 8);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    const t = (0.64 - y) / 1.28; // 0 shoulders, 1 hem
    const x = pos.getX(i);
    // Taper narrow at shoulders, billow wider near hem with gentle wave
    pos.setX(i, x * (0.58 + t * 0.62));
    pos.setZ(i, -t * 0.22 + Math.sin(x * 5) * 0.03 * t);
  }
  geo.computeVertexNormals();
  geo.translate(0, -0.64, 0);

  const tex = createCapeTexture(primaryHex, edgeHex);
  const mat = new THREE.MeshStandardMaterial({
    map: tex,
    emissive: new THREE.Color(primaryHex),
    emissiveIntensity: 0.18,
    roughness: 0.55,
    metalness: 0.12,
    side: THREE.DoubleSide,
  });

  const capeGroup = new THREE.Group();
  const cloth = new THREE.Mesh(geo, mat);
  cloth.castShadow = true;
  capeGroup.add(cloth);

  // Metallic gold shoulder clasps
  const claspMat = metalMat(0xfbbf24, 0.9, 0.22);
  const claspGeo = new THREE.SphereGeometry(0.055, 10, 10);
  const claspL = new THREE.Mesh(claspGeo, claspMat);
  claspL.position.set(-0.22, 0.01, 0.02);
  const claspR = claspL.clone();
  claspR.position.x = 0.22;
  capeGroup.add(claspL, claspR);

  return capeGroup;
}
