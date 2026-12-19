import * as THREE from '../vendor/three/three.module.js';
import { ARENA_HALF_SIZE, GRAPHICS_PRESETS, MAX_ACTIVE_CRYSTALS } from './config.js';

export function buildWorld(scene, camera, renderer) {
  const worldGroup = new THREE.Group();
  scene.add(worldGroup);

  const colliders = [];
  const jumpPads = [];
  const crystals = [];

  // Open-world colorful ground
  const groundSize = ARENA_HALF_SIZE * 2 + 24;
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(groundSize, groundSize),
    new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.85,
      metalness: 0.08,
    })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  worldGroup.add(ground);

  // Vibrant grid overlay
  const grid = new THREE.GridHelper(ARENA_HALF_SIZE * 2, 48, 0x38bdf8, 0x334155);
  grid.position.y = 0.02;
  worldGroup.add(grid);

  // Central Hero Plaza rings
  const innerDisc = new THREE.Mesh(
    new THREE.CircleGeometry(7.2, 48),
    new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      roughness: 0.5,
      metalness: 0.35,
    })
  );
  innerDisc.rotation.x = -Math.PI / 2;
  innerDisc.position.y = 0.03;
  innerDisc.receiveShadow = true;
  worldGroup.add(innerDisc);

  const plazaRing = new THREE.Mesh(
    new THREE.RingGeometry(7.1, 7.65, 64),
    new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide })
  );
  plazaRing.rotation.x = -Math.PI / 2;
  plazaRing.position.y = 0.05;
  worldGroup.add(plazaRing);

  const outerPlazaRing = new THREE.Mesh(
    new THREE.RingGeometry(24.0, 24.7, 72),
    new THREE.MeshBasicMaterial({
      color: 0xec4899,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.65,
    })
  );
  outerPlazaRing.rotation.x = -Math.PI / 2;
  outerPlazaRing.position.y = 0.04;
  worldGroup.add(outerPlazaRing);

  // Perimeter neon energy walls
  const wallMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    emissive: 0x0284c7,
    emissiveIntensity: 0.45,
    roughness: 0.4,
    metalness: 0.55,
  });
  const wallH = 2.6;
  const wallT = 1.2;
  const span = ARENA_HALF_SIZE * 2 + wallT;
  const walls = [
    { x: 0, z: -ARENA_HALF_SIZE, w: span, d: wallT },
    { x: 0, z: ARENA_HALF_SIZE, w: span, d: wallT },
    { x: -ARENA_HALF_SIZE, z: 0, w: wallT, d: span },
    { x: ARENA_HALF_SIZE, z: 0, w: wallT, d: span },
  ];
  for (const w of walls) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w.w, wallH, w.d), wallMat);
    mesh.position.set(w.x, wallH * 0.5, w.z);
    mesh.receiveShadow = true;
    worldGroup.add(mesh);
  }

  // Colorful Cyber Towers (landmarks across the open world)
  const towerColors = [0x38bdf8, 0xec4899, 0xa855f7, 0x22c55e, 0xfbbf24];
  const towerCoords = [
    [-28, -28, 16, 4.2],
    [28, -28, 22, 4.5],
    [-28, 28, 18, 4.0],
    [28, 28, 25, 4.6],
    [-48, 0, 28, 5.2],
    [48, 0, 24, 5.0],
    [0, -48, 30, 5.4],
    [0, 48, 20, 4.8],
  ];

  towerCoords.forEach(([tx, tz, height, width], idx) => {
    const color = towerColors[idx % towerColors.length];
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(width, height, width),
      new THREE.MeshStandardMaterial({
        color: 0x1e293b,
        roughness: 0.48,
        metalness: 0.35,
      })
    );
    body.position.set(tx, height * 0.5, tz);
    body.castShadow = true;
    body.receiveShadow = true;
    worldGroup.add(body);

    const stripe = new THREE.Mesh(
      new THREE.BoxGeometry(width + 0.25, 0.55, width + 0.25),
      new THREE.MeshStandardMaterial({
        color,
        emissive: color,
        emissiveIntensity: 1.5,
      })
    );
    stripe.position.set(tx, height - 1.2, tz);
    worldGroup.add(stripe);

    const beacon = new THREE.Mesh(
      new THREE.OctahedronGeometry(1.1, 0),
      new THREE.MeshStandardMaterial({
        color,
        emissive: color,
        emissiveIntensity: 1.9,
      })
    );
    beacon.position.set(tx, height + 2.2, tz);
    worldGroup.add(beacon);

    colliders.push({ x: tx, z: tz, r: width * 0.68 });
  });

  // Neon pillars ringing the plaza
  const pillarColors = [0x38bdf8, 0xf43f5e, 0x22c55e, 0xfbbf24];
  const pillarCoords = [
    [-12, -12],
    [12, -12],
    [-12, 12],
    [12, 12],
    [-20, 0],
    [20, 0],
    [0, -20],
    [0, 20],
  ];

  pillarCoords.forEach(([px, pz], idx) => {
    const col = pillarColors[idx % pillarColors.length];
    const pillar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.7, 0.92, 4.4, 12),
      new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.5, metalness: 0.25 })
    );
    pillar.position.set(px, 2.2, pz);
    pillar.castShadow = true;
    pillar.receiveShadow = true;
    worldGroup.add(pillar);

    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.95, 0.11, 8, 20),
      new THREE.MeshStandardMaterial({
        color: col,
        emissive: col,
        emissiveIntensity: 1.6,
      })
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.set(px, 4.2, pz);
    worldGroup.add(ring);

    colliders.push({ x: px, z: pz, r: 1.05 });
  });

  // Grand Portal Gate on the North Axis
  const portalGroup = new THREE.Group();
  portalGroup.position.set(0, 0, -34);
  const archMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    metalness: 0.72,
    roughness: 0.28,
  });
  const leftPost = new THREE.Mesh(new THREE.BoxGeometry(1.4, 9.5, 1.4), archMat);
  leftPost.position.set(-4.6, 4.75, 0);
  portalGroup.add(leftPost);
  const rightPost = leftPost.clone();
  rightPost.position.x = 4.6;
  portalGroup.add(rightPost);
  const topBeam = new THREE.Mesh(new THREE.BoxGeometry(10.8, 1.4, 1.6), archMat);
  topBeam.position.set(0, 9.6, 0);
  portalGroup.add(topBeam);

  const portalCore = new THREE.Mesh(
    new THREE.TorusGeometry(3.6, 0.24, 12, 36),
    new THREE.MeshStandardMaterial({
      color: 0xa855f7,
      emissive: 0xa855f7,
      emissiveIntensity: 2.0,
    })
  );
  portalCore.position.set(0, 4.6, 0);
  portalGroup.add(portalCore);
  worldGroup.add(portalGroup);
  colliders.push({ x: -4.6, z: -34, r: 1.1 });
  colliders.push({ x: 4.6, z: -34, r: 1.1 });

  // Sky Jump Pads (green launch pads)
  const padCoords = [
    [-16, -8],
    [16, -8],
    [-16, 16],
    [16, 16],
    [0, -28],
    [0, 30],
  ];
  const padMat = new THREE.MeshStandardMaterial({
    color: 0x22c55e,
    emissive: 0x16a34a,
    emissiveIntensity: 1.4,
    roughness: 0.25,
  });

  for (const [jx, jz] of padCoords) {
    const base = new THREE.Mesh(new THREE.CylinderGeometry(1.9, 2.2, 0.24, 24), padMat);
    base.position.set(jx, 0.12, jz);
    worldGroup.add(base);

    const inner = new THREE.Mesh(
      new THREE.RingGeometry(0.95, 1.35, 24),
      new THREE.MeshBasicMaterial({ color: 0xbbf7d0, side: THREE.DoubleSide })
    );
    inner.rotation.x = -Math.PI / 2;
    inner.position.set(jx, 0.27, jz);
    worldGroup.add(inner);

    jumpPads.push({ x: jx, z: jz, r: 2.05, boost: 22.5, mesh: inner });
  }

  // Collectible glowing Energy Crystals
  const crystalGeo = new THREE.OctahedronGeometry(0.62, 0);
  const crystalPalette = [0x38bdf8, 0xfbbf24, 0xec4899, 0x22c55e];

  function spawnCrystal(index) {
    const angle = (index / MAX_ACTIVE_CRYSTALS) * Math.PI * 2 + Math.random() * 0.4;
    const radius = 14 + Math.random() * 34;
    const x = Math.cos(angle) * radius;
    const z = Math.sin(angle) * radius;
    const color = crystalPalette[index % crystalPalette.length];

    const mesh = new THREE.Mesh(
      crystalGeo,
      new THREE.MeshStandardMaterial({
        color,
        emissive: color,
        emissiveIntensity: 1.65,
        roughness: 0.15,
        metalness: 0.25,
      })
    );
    mesh.position.set(x, 1.15, z);
    worldGroup.add(mesh);

    crystals.push({
      x,
      z,
      baseY: 1.15,
      phase: Math.random() * Math.PI * 2,
      active: true,
      respawnTimer: 0,
      value: 20,
      xp: 25,
      mesh,
    });
  }

  for (let i = 0; i < MAX_ACTIVE_CRYSTALS; i++) {
    spawnCrystal(i);
  }

  // Lighting
  const hemiLight = new THREE.HemisphereLight(0xe0f2fe, 0x1e293b, 1.15);
  hemiLight.position.set(0, 60, 0);
  scene.add(hemiLight);

  const dirLight = new THREE.DirectionalLight(0xfffbeb, 1.9);
  dirLight.position.set(28, 48, 22);
  dirLight.castShadow = true;
  dirLight.shadow.mapSize.set(1024, 1024);
  dirLight.shadow.camera.near = 4;
  dirLight.shadow.camera.far = 140;
  const sd = 42;
  dirLight.shadow.camera.left = -sd;
  dirLight.shadow.camera.right = sd;
  dirLight.shadow.camera.top = sd;
  dirLight.shadow.camera.bottom = -sd;
  dirLight.shadow.bias = -0.0006;
  scene.add(dirLight);

  // Floating atmospheric energy motes
  const moteCount = 160;
  const motePos = new Float32Array(moteCount * 3);
  for (let i = 0; i < moteCount; i++) {
    motePos[i * 3] = (Math.random() - 0.5) * ARENA_HALF_SIZE * 1.65;
    motePos[i * 3 + 1] = 1.0 + Math.random() * 14;
    motePos[i * 3 + 2] = (Math.random() - 0.5) * ARENA_HALF_SIZE * 1.65;
  }
  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
  const moteMat = new THREE.PointsMaterial({
    color: 0x7dd3fc,
    size: 0.22,
    transparent: true,
    opacity: 0.55,
  });
  const motes = new THREE.Points(moteGeo, moteMat);
  scene.add(motes);

  // Active player selection ring
  const selectionRing = new THREE.Mesh(
    new THREE.RingGeometry(0.75, 1.02, 36),
    new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.92,
    })
  );
  selectionRing.rotation.x = -Math.PI / 2;
  selectionRing.position.y = 0.06;
  scene.add(selectionRing);

  let currentGraphics = 'balanced';
  let currentLighting = 'day';

  function applyAtmosphere() {
    const preset = GRAPHICS_PRESETS[currentGraphics] || GRAPHICS_PRESETS.balanced;
    let fogColor = 0x162447;

    if (currentLighting === 'sunset') {
      fogColor = 0x3b1d4a;
      scene.background = new THREE.Color(0x2b133d);
      hemiLight.color.setHex(0xfda4af);
      hemiLight.groundColor.setHex(0x1e1b4b);
      hemiLight.intensity = 1.05;
      dirLight.color.setHex(0xfdba74);
      dirLight.intensity = 1.9;
      ground.material.color.setHex(0x261a3b);
      moteMat.color.setHex(0xf9a8d4);
    } else if (currentLighting === 'night') {
      fogColor = 0x070b18;
      scene.background = new THREE.Color(0x070b18);
      hemiLight.color.setHex(0x60a5fa);
      hemiLight.groundColor.setHex(0x0f172a);
      hemiLight.intensity = 0.85;
      dirLight.color.setHex(0x93c5fd);
      dirLight.intensity = 1.15;
      ground.material.color.setHex(0x0f172a);
      moteMat.color.setHex(0x38bdf8);
    } else {
      fogColor = 0x1e3a5f;
      scene.background = new THREE.Color(0x1c416b);
      hemiLight.color.setHex(0xe0f2fe);
      hemiLight.groundColor.setHex(0x1e293b);
      hemiLight.intensity = 1.25;
      dirLight.color.setHex(0xfffbeb);
      dirLight.intensity = 2.0;
      ground.material.color.setHex(0x1e293b);
      moteMat.color.setHex(0xfef08a);
    }

    scene.fog = new THREE.Fog(fogColor, preset.fogNear, preset.fogFar);
    camera.far = preset.far;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, preset.pixelRatioCap));
    renderer.shadowMap.enabled = preset.shadows;
  }

  function setLightingMode(mode) {
    currentLighting = mode;
    applyAtmosphere();
  }

  function setGraphicsPreset(presetKey) {
    if (!GRAPHICS_PRESETS[presetKey]) return;
    currentGraphics = presetKey;
    applyAtmosphere();
  }

  applyAtmosphere();

  return {
    colliders,
    jumpPads,
    crystals,
    selectionRing,
    setLightingMode,
    setGraphicsPreset,
    getGraphicsPreset: () => currentGraphics,
    getLightingMode: () => currentLighting,
    update(dt, elapsed) {
      motes.rotation.y = elapsed * 0.015;
      portalCore.rotation.z = elapsed * 0.9;
      selectionRing.scale.setScalar(1 + Math.sin(elapsed * 4.5) * 0.07);

      for (const pad of jumpPads) {
        pad.mesh.scale.setScalar(0.95 + Math.sin(elapsed * 3.5) * 0.08);
      }

      for (const c of crystals) {
        if (!c.active) {
          c.respawnTimer -= dt;
          if (c.respawnTimer <= 0) {
            c.active = true;
            c.mesh.visible = true;
          }
          continue;
        }
        c.mesh.rotation.y = elapsed * 1.9 + c.phase;
        c.mesh.position.y = c.baseY + Math.sin(elapsed * 2.8 + c.phase) * 0.28;
      }
    },
  };
}
