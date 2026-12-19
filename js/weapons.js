import * as THREE from '../vendor/three/three.module.js';

function metalMat(color, metalness = 0.78, roughness = 0.28) {
  return new THREE.MeshStandardMaterial({ color, metalness, roughness });
}

function glowMat(color, intensity = 1.6, opacity = 1) {
  return new THREE.MeshStandardMaterial({
    color,
    emissive: color,
    emissiveIntensity: intensity,
    roughness: 0.18,
    metalness: 0.1,
    transparent: opacity < 1,
    opacity,
  });
}

export function createWeaponMesh(tierId) {
  const group = new THREE.Group();
  group.name = `weapon_${tierId}`;

  if (tierId === 'pulse_blade') {
    const grip = new THREE.Mesh(
      new THREE.CylinderGeometry(0.028, 0.032, 0.22, 12),
      metalMat(0x1e293b, 0.6, 0.45)
    );
    grip.position.y = 0.06;
    group.add(grip);

    const pommel = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.042, 0),
      glowMat(0x38bdf8, 1.5)
    );
    pommel.position.y = -0.07;
    group.add(pommel);

    const guard = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.042, 0.068),
      metalMat(0x475569)
    );
    guard.position.y = 0.18;
    group.add(guard);

    const core = new THREE.Mesh(
      new THREE.BoxGeometry(0.055, 0.92, 0.018),
      glowMat(0x38bdf8, 1.9)
    );
    core.position.y = 0.66;
    group.add(core);

    const edge = new THREE.Mesh(
      new THREE.BoxGeometry(0.095, 0.88, 0.032),
      glowMat(0x7dd3fc, 0.9, 0.45)
    );
    edge.position.y = 0.65;
    group.add(edge);

    const tip = new THREE.Mesh(
      new THREE.ConeGeometry(0.055, 0.18, 4),
      glowMat(0xe0f2fe, 2.0)
    );
    tip.rotation.y = Math.PI / 4;
    tip.position.y = 1.19;
    group.add(tip);

    group.rotation.x = Math.PI * 0.46;
  } else if (tierId === 'plasma_rifle') {
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(0.11, 0.18, 0.62),
      metalMat(0x1f2937, 0.72, 0.32)
    );
    body.position.set(0, 0.04, 0.24);
    group.add(body);

    const stock = new THREE.Mesh(
      new THREE.BoxGeometry(0.08, 0.14, 0.24),
      metalMat(0x334155, 0.55, 0.45)
    );
    stock.position.set(0, 0.02, -0.16);
    group.add(stock);

    const grip = new THREE.Mesh(
      new THREE.BoxGeometry(0.055, 0.18, 0.075),
      metalMat(0x0f172a, 0.4, 0.6)
    );
    grip.position.set(0, -0.11, 0.02);
    grip.rotation.x = 0.25;
    group.add(grip);

    const barrel = new THREE.Mesh(
      new THREE.CylinderGeometry(0.034, 0.038, 0.48, 12),
      metalMat(0x475569, 0.85, 0.22)
    );
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.07, 0.72);
    group.add(barrel);

    const core = new THREE.Mesh(
      new THREE.CylinderGeometry(0.042, 0.042, 0.32, 12),
      glowMat(0x22c55e, 1.8)
    );
    core.rotation.x = Math.PI / 2;
    core.position.set(0, 0.06, 0.38);
    group.add(core);

    const scope = new THREE.Mesh(
      new THREE.CylinderGeometry(0.032, 0.036, 0.24, 12),
      metalMat(0x0f172a, 0.8, 0.2)
    );
    scope.rotation.x = Math.PI / 2;
    scope.position.set(0, 0.18, 0.26);
    group.add(scope);

    const muzzle = new THREE.Mesh(
      new THREE.TorusGeometry(0.048, 0.012, 8, 16),
      glowMat(0x86efac, 2.1)
    );
    muzzle.position.set(0, 0.07, 0.96);
    group.add(muzzle);
  } else if (tierId === 'ion_cannon') {
    const housing = new THREE.Mesh(
      new THREE.BoxGeometry(0.22, 0.22, 0.68),
      metalMat(0x312e81, 0.78, 0.25)
    );
    housing.position.set(0, 0.05, 0.26);
    group.add(housing);

    const barrel = new THREE.Mesh(
      new THREE.CylinderGeometry(0.09, 0.11, 0.42, 16),
      metalMat(0x4c1d95, 0.82, 0.22)
    );
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.05, 0.72);
    group.add(barrel);

    const orb = new THREE.Mesh(
      new THREE.SphereGeometry(0.095, 16, 16),
      glowMat(0xc084fc, 2.4)
    );
    orb.position.set(0, 0.05, 0.94);
    group.add(orb);

    for (let i = 0; i < 3; i++) {
      const coil = new THREE.Mesh(
        new THREE.TorusGeometry(0.135, 0.018, 8, 20),
        glowMat(0xa855f7, 1.9)
      );
      coil.position.set(0, 0.05, 0.36 + i * 0.2);
      group.add(coil);
    }

    const finLeft = new THREE.Mesh(
      new THREE.BoxGeometry(0.03, 0.14, 0.44),
      metalMat(0x6366f1, 0.75, 0.3)
    );
    finLeft.position.set(-0.15, 0.05, 0.34);
    group.add(finLeft);

    const finRight = finLeft.clone();
    finRight.position.x = 0.15;
    group.add(finRight);
  } else {
    // Starbreaker Hammer (Tier 4 Mythic)
    const shaft = new THREE.Mesh(
      new THREE.CylinderGeometry(0.034, 0.04, 1.32, 12),
      metalMat(0x1f2937, 0.78, 0.3)
    );
    shaft.position.y = 0.54;
    group.add(shaft);

    const head = new THREE.Mesh(
      new THREE.BoxGeometry(0.38, 0.36, 0.56),
      metalMat(0xb45309, 0.88, 0.22)
    );
    head.position.y = 1.18;
    group.add(head);

    const coreFront = new THREE.Mesh(
      new THREE.CylinderGeometry(0.15, 0.15, 0.06, 16),
      glowMat(0xfbbf24, 2.5)
    );
    coreFront.rotation.x = Math.PI / 2;
    coreFront.position.set(0, 1.18, 0.29);
    group.add(coreFront);

    const coreBack = coreFront.clone();
    coreBack.position.z = -0.29;
    group.add(coreBack);

    const halo = new THREE.Mesh(
      new THREE.TorusGeometry(0.28, 0.022, 10, 24),
      glowMat(0xfef08a, 2.2)
    );
    halo.position.y = 1.18;
    group.add(halo);

    group.rotation.x = Math.PI * 0.42;
  }

  return group;
}

export function createSuperheroCape(color = 0xec4899) {
  const geo = new THREE.PlaneGeometry(0.72, 1.24, 4, 6);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    const t = (0.62 - y) / 1.24; // 0 at shoulders, 1 at bottom
    const x = pos.getX(i);
    pos.setX(i, x * (0.68 + t * 0.52));
    pos.setZ(i, -t * 0.16);
  }
  geo.computeVertexNormals();
  geo.translate(0, -0.62, 0);

  const mat = new THREE.MeshStandardMaterial({
    color,
    emissive: color,
    emissiveIntensity: 0.22,
    roughness: 0.55,
    metalness: 0.15,
    side: THREE.DoubleSide,
  });

  const cape = new THREE.Mesh(geo, mat);
  cape.castShadow = true;
  cape.position.set(0, 1.44, -0.18);
  cape.rotation.x = 0.2;
  return cape;
}
