import * as THREE from '../vendor/three/three.module.js';
import { ARENA_HALF_SIZE } from './config.js';

export function buildWorld(scene) {
  const worldGroup = new THREE.Group();
  scene.add(worldGroup);

  const colliders = [];

  // Ground plane
  const groundSize = ARENA_HALF_SIZE * 2 + 12;
  const groundGeo = new THREE.PlaneGeometry(groundSize, groundSize);
  const groundMat = new THREE.MeshStandardMaterial({
    color: 0xdbe4ef,
    roughness: 0.88,
    metalness: 0.04,
  });
  const ground = new THREE.Mesh(groundGeo, groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  worldGroup.add(ground);

  // Subtle architectural grid
  const grid = new THREE.GridHelper(ARENA_HALF_SIZE * 2, 28, 0x64748b, 0x94a3b8);
  grid.position.y = 0.01;
  worldGroup.add(grid);

  // Center plaza ring
  const plazaRing = new THREE.Mesh(
    new THREE.RingGeometry(4.6, 5.05, 64),
    new THREE.MeshBasicMaterial({ color: 0x0ea5e9, side: THREE.DoubleSide })
  );
  plazaRing.rotation.x = -Math.PI / 2;
  plazaRing.position.y = 0.02;
  worldGroup.add(plazaRing);

  // Perimeter low curbs
  const wallMat = new THREE.MeshStandardMaterial({
    color: 0x475569,
    roughness: 0.72,
    metalness: 0.12,
  });
  const wallHeight = 0.9;
  const wallThickness = 0.7;
  const span = ARENA_HALF_SIZE * 2 + wallThickness;

  const walls = [
    { x: 0, z: -ARENA_HALF_SIZE, w: span, d: wallThickness },
    { x: 0, z: ARENA_HALF_SIZE, w: span, d: wallThickness },
    { x: -ARENA_HALF_SIZE, z: 0, w: wallThickness, d: span },
    { x: ARENA_HALF_SIZE, z: 0, w: wallThickness, d: span },
  ];
  for (const w of walls) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w.w, wallHeight, w.d), wallMat);
    mesh.position.set(w.x, wallHeight * 0.5, w.z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    worldGroup.add(mesh);
  }

  // Plaza pillars with glowing tops
  const pillarMat = new THREE.MeshStandardMaterial({
    color: 0x64748b,
    roughness: 0.55,
    metalness: 0.18,
  });
  const capMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0284c7,
    emissiveIntensity: 0.55,
    roughness: 0.3,
  });

  const pillarCoords = [
    [-9, -9],
    [9, -9],
    [-9, 9],
    [9, 9],
    [-16, 0],
    [16, 0],
    [0, -16],
    [0, 16],
  ];

  for (const [px, pz] of pillarCoords) {
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.78, 3.4, 16), pillarMat);
    pillar.position.set(px, 1.7, pz);
    pillar.castShadow = true;
    pillar.receiveShadow = true;
    worldGroup.add(pillar);

    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.72, 0.22, 16), capMat);
    cap.position.set(px, 3.5, pz);
    worldGroup.add(cap);

    colliders.push({ x: px, z: pz, r: 0.85 });
  }

  // Low training blocks / benches
  const blockMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    roughness: 0.65,
    metalness: 0.1,
  });
  const blocks = [
    { x: -5.5, z: -2.5, r: 1.05, w: 1.9, h: 0.65, d: 1.2 },
    { x: 5.5, z: 2.5, r: 1.05, w: 1.9, h: 0.65, d: 1.2 },
    { x: 0, z: 8.2, r: 1.2, w: 2.8, h: 0.55, d: 1.0 },
  ];
  for (const b of blocks) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(b.w, b.h, b.d), blockMat);
    mesh.position.set(b.x, b.h * 0.5, b.z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    worldGroup.add(mesh);
    colliders.push({ x: b.x, z: b.z, r: b.r });
  }

  // Lighting setup
  const hemiLight = new THREE.HemisphereLight(0xf0f9ff, 0x334155, 1.05);
  hemiLight.position.set(0, 30, 0);
  scene.add(hemiLight);

  const dirLight = new THREE.DirectionalLight(0xfffbeb, 1.85);
  dirLight.position.set(16, 28, 14);
  dirLight.castShadow = true;
  dirLight.shadow.mapSize.set(2048, 2048);
  dirLight.shadow.camera.near = 2;
  dirLight.shadow.camera.far = 85;
  const d = 30;
  dirLight.shadow.camera.left = -d;
  dirLight.shadow.camera.right = d;
  dirLight.shadow.camera.top = d;
  dirLight.shadow.camera.bottom = -d;
  dirLight.shadow.bias = -0.0005;
  scene.add(dirLight);

  // Subtle ambient dust motes
  const particleCount = 120;
  const positions = new Float32Array(particleCount * 3);
  for (let i = 0; i < particleCount; i++) {
    positions[i * 3] = (Math.random() - 0.5) * ARENA_HALF_SIZE * 1.8;
    positions[i * 3 + 1] = 0.6 + Math.random() * 8.5;
    positions[i * 3 + 2] = (Math.random() - 0.5) * ARENA_HALF_SIZE * 1.8;
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const dustMat = new THREE.PointsMaterial({
    color: 0xffffff,
    size: 0.11,
    transparent: true,
    opacity: 0.45,
  });
  const dust = new THREE.Points(dustGeo, dustMat);
  scene.add(dust);

  // Selection ring marking active player character
  const selectionRing = new THREE.Mesh(
    new THREE.RingGeometry(0.68, 0.88, 36),
    new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.9,
    })
  );
  selectionRing.rotation.x = -Math.PI / 2;
  selectionRing.position.y = 0.03;
  scene.add(selectionRing);

  function setLightingMode(mode) {
    if (mode === 'night') {
      scene.background = new THREE.Color(0x0b1120);
      scene.fog = new THREE.Fog(0x0b1120, 26, 76);
      hemiLight.color.setHex(0x60a5fa);
      hemiLight.groundColor.setHex(0x0f172a);
      hemiLight.intensity = 0.72;
      dirLight.color.setHex(0x93c5fd);
      dirLight.intensity = 1.05;
      groundMat.color.setHex(0x1e293b);
      capMat.emissiveIntensity = 1.65;
      dustMat.color.setHex(0x7dd3fc);
    } else {
      scene.background = new THREE.Color(0xcce4f6);
      scene.fog = new THREE.Fog(0xcce4f6, 30, 88);
      hemiLight.color.setHex(0xf0f9ff);
      hemiLight.groundColor.setHex(0x475569);
      hemiLight.intensity = 1.1;
      dirLight.color.setHex(0xfffbeb);
      dirLight.intensity = 1.85;
      groundMat.color.setHex(0xdbe4ef);
      capMat.emissiveIntensity = 0.5;
      dustMat.color.setHex(0xffffff);
    }
  }

  setLightingMode('day');

  return {
    colliders,
    selectionRing,
    setLightingMode,
    update(dt, elapsed) {
      dust.rotation.y = elapsed * 0.02;
      selectionRing.scale.setScalar(1 + Math.sin(elapsed * 4.2) * 0.06);
      void dt;
    },
  };
}
