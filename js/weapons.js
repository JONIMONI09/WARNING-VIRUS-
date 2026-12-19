import * as THREE from '../vendor/three/three.module.js';
import { createCapeTexture } from './textures.js';

function metalMat(color, metalness = 0.78, roughness = 0.26) {
  return new THREE.MeshStandardMaterial({ color, metalness, roughness });
}

function glowMat(color, intensity = 1.65, opacity = 1) {
  return new THREE.MeshStandardMaterial({
    color,
    emissive: color,
    emissiveIntensity: intensity,
    roughness: 0.16,
    metalness: 0.1,
    transparent: opacity < 1,
    opacity,
  });
}

/**
 * Returns a weapon group whose handle sits at local origin (0,0,0)
 * and extends forward-upward so Mixamo RightHand holds it naturally.
 */
export function createWeaponMesh(tierId) {
  const pivot = new THREE.Group();
  pivot.name = `weapon_${tierId}`;
  const model = new THREE.Group();
  pivot.add(model);

  if (tierId === 'pulse_blade') {
    const grip = new THREE.Mesh(
      new THREE.CylinderGeometry(0.026, 0.03, 0.24, 12),
      metalMat(0x1e293b, 0.55, 0.45)
    );
    grip.position.y = 0.02;
    model.add(grip);

    const pommel = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.044, 0),
      glowMat(0x38bdf8, 1.7)
    );
    pommel.position.y = -0.11;
    model.add(pommel);

    const guard = new THREE.Mesh(
      new THREE.BoxGeometry(0.26, 0.045, 0.072),
      metalMat(0x94a3b8, 0.85, 0.22)
    );
    guard.position.y = 0.15;
    model.add(guard);

    const core = new THREE.Mesh(
      new THREE.BoxGeometry(0.052, 0.94, 0.02),
      glowMat(0x38bdf8, 2.0)
    );
    core.position.y = 0.64;
    model.add(core);

    const edge = new THREE.Mesh(
      new THREE.BoxGeometry(0.105, 0.9, 0.034),
      glowMat(0x7dd3fc, 1.0, 0.48)
    );
    edge.position.y = 0.63;
    model.add(edge);

    const tip = new THREE.Mesh(
      new THREE.ConeGeometry(0.06, 0.2, 4),
      glowMat(0xe0f2fe, 2.1)
    );
    tip.rotation.y = Math.PI / 4;
    tip.position.y = 1.18;
    model.add(tip);

    // Angle blade cleanly upward & forward away from torso
    model.rotation.set(-0.22, 0.15, -0.35);
    model.position.set(0.02, 0.04, 0.05);
  } else if (tierId === 'plasma_rifle') {
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(0.11, 0.18, 0.64),
      metalMat(0x1f2937, 0.72, 0.3)
    );
    body.position.set(0, 0.04, 0.24);
    model.add(body);

    const stock = new THREE.Mesh(
      new THREE.BoxGeometry(0.08, 0.14, 0.24),
      metalMat(0x475569, 0.6, 0.4)
    );
    stock.position.set(0, 0.02, -0.16);
    model.add(stock);

    const grip = new THREE.Mesh(
      new THREE.BoxGeometry(0.055, 0.18, 0.075),
      metalMat(0x0f172a, 0.45, 0.55)
    );
    grip.position.set(0, -0.1, 0.02);
    grip.rotation.x = 0.24;
    model.add(grip);

    const barrel = new THREE.Mesh(
      new THREE.CylinderGeometry(0.036, 0.04, 0.5, 12),
      metalMat(0x64748b, 0.85, 0.2)
    );
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.07, 0.74);
    model.add(barrel);

    const core = new THREE.Mesh(
      new THREE.CylinderGeometry(0.044, 0.044, 0.34, 12),
      glowMat(0x22c55e, 2.0)
    );
    core.rotation.x = Math.PI / 2;
    core.position.set(0, 0.06, 0.38);
    model.add(core);

    const scope = new THREE.Mesh(
      new THREE.CylinderGeometry(0.032, 0.036, 0.24, 12),
      metalMat(0x0f172a, 0.82, 0.18)
    );
    scope.rotation.x = Math.PI / 2;
    scope.position.set(0, 0.18, 0.26);
    model.add(scope);

    const muzzle = new THREE.Mesh(
      new THREE.TorusGeometry(0.052, 0.013, 8, 16),
      glowMat(0x86efac, 2.2)
    );
    muzzle.position.set(0, 0.07, 0.99);
    model.add(muzzle);

    model.rotation.set(0, -0.12, 0);
    model.position.set(0.02, 0.02, 0.08);
  } else if (tierId === 'ion_cannon') {
    const housing = new THREE.Mesh(
      new THREE.BoxGeometry(0.22, 0.22, 0.7),
      metalMat(0x312e81, 0.8, 0.24)
    );
    housing.position.set(0, 0.05, 0.28);
    model.add(housing);

    const barrel = new THREE.Mesh(
      new THREE.CylinderGeometry(0.092, 0.11, 0.44, 16),
      metalMat(0x6d28d9, 0.85, 0.2)
    );
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.05, 0.74);
    model.add(barrel);

    const orb = new THREE.Mesh(
      new THREE.SphereGeometry(0.1, 16, 16),
      glowMat(0xc084fc, 2.5)
    );
    orb.position.set(0, 0.05, 0.96);
    model.add(orb);

    for (let i = 0; i < 3; i++) {
      const coil = new THREE.Mesh(
        new THREE.TorusGeometry(0.14, 0.018, 8, 20),
        glowMat(0xa855f7, 2.0)
      );
      coil.position.set(0, 0.05, 0.36 + i * 0.2);
      model.add(coil);
    }

    const finL = new THREE.Mesh(
      new THREE.BoxGeometry(0.032, 0.14, 0.46),
      metalMat(0x818cf8, 0.78, 0.28)
    );
    finL.position.set(-0.15, 0.05, 0.34);
    model.add(finL);
    const finR = finL.clone();
    finR.position.x = 0.15;
    model.add(finR);

    model.position.set(0.02, 0.04, 0.06);
  } else {
    // Starbreaker Hammer (Tier 4 Mythic)
    const shaft = new THREE.Mesh(
      new THREE.CylinderGeometry(0.035, 0.042, 1.38, 12),
      metalMat(0x334155, 0.8, 0.28)
    );
    shaft.position.y = 0.56;
    model.add(shaft);

    const head = new THREE.Mesh(
      new THREE.BoxGeometry(0.4, 0.38, 0.58),
      metalMat(0xd97706, 0.9, 0.2)
    );
    head.position.y = 1.24;
    model.add(head);

    const coreFront = new THREE.Mesh(
      new THREE.CylinderGeometry(0.16, 0.16, 0.065, 16),
      glowMat(0xfbbf24, 2.6)
    );
    coreFront.rotation.x = Math.PI / 2;
    coreFront.position.set(0, 1.24, 0.3);
    model.add(coreFront);

    const coreBack = coreFront.clone();
    coreBack.position.z = -0.3;
    model.add(coreBack);

    const halo = new THREE.Mesh(
      new THREE.TorusGeometry(0.3, 0.024, 10, 24),
      glowMat(0xfef08a, 2.3)
    );
    halo.position.y = 1.24;
    model.add(halo);

    model.rotation.set(-0.18, 0.1, -0.32);
    model.position.set(0.02, 0.02, 0.04);
  }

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
  claspL.position.set(-0.22, -0.02, 0.03);
  const claspR = claspL.clone();
  claspR.position.x = 0.22;
  capeGroup.add(claspL, claspR);

  capeGroup.position.set(0, 1.46, -0.17);
  capeGroup.rotation.x = 0.14;
  return capeGroup;
}
