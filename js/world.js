import * as THREE from '../vendor/three/three.module.js';
import { ARENA_HALF_SIZE, GRAPHICS_PRESETS, MAP_CATALOG, MAX_ACTIVE_CRYSTALS } from './config.js?v=7.1.0';
import {
  createPillarTexture,
  createPlazaGroundTexture,
  createSkyDomeTexture,
  createTowerFacadeTexture,
} from './textures.js?v=7.1.0';

export function buildWorld(scene, camera, renderer) {
  const worldGroup = new THREE.Group();
  scene.add(worldGroup);

  const colliders = [];
  const jumpPads = [];
  const crystals = [];
  const towers = [];
  const medkits = [];

  // Procedural Sky Dome (day / sunset / night)
  let currentSkyTexture = createSkyDomeTexture('day');
  const skyDome = new THREE.Mesh(
    new THREE.SphereGeometry(165, 28, 18),
    new THREE.MeshBasicMaterial({
      map: currentSkyTexture,
      side: THREE.BackSide,
      fog: false,
      depthWrite: false,
    })
  );
  scene.add(skyDome);

  // Open-world textured plaza ground
  const groundSize = ARENA_HALF_SIZE * 2 + 24;
  const groundTexture = createPlazaGroundTexture();
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(groundSize, groundSize),
    new THREE.MeshStandardMaterial({
      map: groundTexture,
      color: 0xffffff,
      roughness: 0.72,
      metalness: 0.14,
    })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  worldGroup.add(ground);

  // Subtle accent grid overlay
  const grid = new THREE.GridHelper(ARENA_HALF_SIZE * 2, 36, 0x38bdf8, 0x475569);
  grid.position.y = 0.02;
  grid.material.transparent = true;
  grid.material.opacity = 0.25;
  worldGroup.add(grid);

  // Central Hero Plaza rings
  const innerDisc = new THREE.Mesh(
    new THREE.CircleGeometry(7.2, 48),
    new THREE.MeshStandardMaterial({
      color: 0x1e3a5f,
      roughness: 0.42,
      metalness: 0.38,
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
    color: 0x1e293b,
    emissive: 0x0284c7,
    emissiveIntensity: 0.55,
    roughness: 0.38,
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

  // Colorful Cyber Towers with procedural lit-window facade textures
  const towerColors = [0x38bdf8, 0xec4899, 0xa855f7, 0x22c55e, 0xfbbf24];
  const towerHexStrings = ['#38bdf8', '#ec4899', '#a855f7', '#22c55e', '#fbbf24'];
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
    const hex = towerHexStrings[idx % towerHexStrings.length];
    const facadeTex = createTowerFacadeTexture(hex);
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(width, height, width),
      new THREE.MeshStandardMaterial({
        map: facadeTex,
        color: 0xe2e8f0,
        roughness: 0.44,
        metalness: 0.32,
      })
    );
    body.position.set(tx, height * 0.5, tz);
    body.castShadow = true;
    body.receiveShadow = true;
    worldGroup.add(body);

    const stripe = new THREE.Mesh(
      new THREE.BoxGeometry(width + 0.28, 0.6, width + 0.28),
      new THREE.MeshStandardMaterial({
        color,
        emissive: color,
        emissiveIntensity: 1.55,
      })
    );
    stripe.position.set(tx, height - 1.2, tz);
    worldGroup.add(stripe);

    const beacon = new THREE.Mesh(
      new THREE.OctahedronGeometry(1.15, 0),
      new THREE.MeshStandardMaterial({
        color,
        emissive: color,
        emissiveIntensity: 1.9,
      })
    );
    beacon.position.set(tx, height + 2.2, tz);
    worldGroup.add(beacon);

    const colEntry = { x: tx, z: tz, r: width * 0.68, active: true };
    colliders.push(colEntry);
    const towerGroup = new THREE.Group();
    worldGroup.remove(body, stripe, beacon);
    body.position.set(0, height * 0.5, 0);
    stripe.position.set(0, height - 1.2, 0);
    beacon.position.set(0, height + 2.2, 0);
    towerGroup.add(body, stripe, beacon);
    towerGroup.position.set(tx, 0, tz);
    worldGroup.add(towerGroup);
    towers.push({
      id: idx,
      x: tx,
      z: tz,
      width,
      height,
      hp: 25000000000,
      maxHp: 25000000000,
      maxHp: 260,
      collapsed: false,
      collapseProgress: 0,
      collapseDirX: Math.cos(idx * 1.1),
      collapseDirZ: Math.sin(idx * 1.1),
      group: towerGroup,
      body,
      stripe,
      beacon,
      collider: colEntry,
    });
  });

  // Armored plaza pillars with procedural power-conduit textures
  const pillarColors = [0x38bdf8, 0xf43f5e, 0x22c55e, 0xfbbf24];
  const pillarHexStrings = ['#38bdf8', '#f43f5e', '#22c55e', '#fbbf24'];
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
    const hex = pillarHexStrings[idx % pillarHexStrings.length];
    const pillarTex = createPillarTexture(hex);
    const pillar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.7, 0.92, 4.4, 14),
      new THREE.MeshStandardMaterial({
        map: pillarTex,
        color: 0xf1f5f9,
        roughness: 0.44,
        metalness: 0.28,
      })
    );
    pillar.position.set(px, 2.2, pz);
    pillar.castShadow = true;
    pillar.receiveShadow = true;
    worldGroup.add(pillar);

    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.95, 0.12, 8, 22),
      new THREE.MeshStandardMaterial({
        color: col,
        emissive: col,
        emissiveIntensity: 1.65,
      })
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.set(px, 4.2, pz);
    worldGroup.add(ring);

    colliders.push({ x: px, z: pz, r: 1.05 });
  });

  // Stylized sci-fi trees around the open-world park ring
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x7c4a2d, roughness: 0.85 });
  const leafMats = [
    new THREE.MeshStandardMaterial({ color: 0x10b981, emissive: 0x065f46, emissiveIntensity: 0.22, roughness: 0.55 }),
    new THREE.MeshStandardMaterial({ color: 0x22c55e, emissive: 0x14532d, emissiveIntensity: 0.2, roughness: 0.55 }),
    new THREE.MeshStandardMaterial({ color: 0x14b8a6, emissive: 0x115e59, emissiveIntensity: 0.22, roughness: 0.55 }),
  ];
  const treeCoords = [
    [-22, -22], [22, -22], [-22, 22], [22, 22],
    [-34, -10], [34, -10], [-34, 10], [34, 10],
    [-10, -34], [10, -34], [-10, 34], [10, 34],
  ];
  treeCoords.forEach(([tx, tz], idx) => {
    const tree = new THREE.Group();
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.34, 2.2, 8), trunkMat);
    trunk.position.y = 1.1;
    trunk.castShadow = true;
    tree.add(trunk);

    const leafMat = leafMats[idx % leafMats.length];
    const cone1 = new THREE.Mesh(new THREE.ConeGeometry(1.45, 2.4, 8), leafMat);
    cone1.position.y = 2.9;
    cone1.castShadow = true;
    tree.add(cone1);

    const cone2 = new THREE.Mesh(new THREE.ConeGeometry(1.05, 1.9, 8), leafMat);
    cone2.position.y = 4.2;
    cone2.castShadow = true;
    tree.add(cone2);

    tree.position.set(tx, 0, tz);
    worldGroup.add(tree);
    colliders.push({ x: tx, z: tz, r: 0.55 });
  });

  // Plaza streetlights for depth & readability
  const lampPoleMat = new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.72, roughness: 0.3 });
  const lampBulbMat = new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xfde047, emissiveIntensity: 2.0 });
  const lampCoords = [[-8.5, -8.5], [8.5, -8.5], [-8.5, 8.5], [8.5, 8.5]];
  for (const [lx, lz] of lampCoords) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 4.6, 8), lampPoleMat);
    pole.position.set(lx, 2.3, lz);
    pole.castShadow = true;
    worldGroup.add(pole);

    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 12), lampBulbMat);
    bulb.position.set(lx, 4.75, lz);
    worldGroup.add(bulb);
  }

  // Grand Portal Gate on the North Axis
  const portalGroup = new THREE.Group();
  portalGroup.position.set(0, 0, -34);
  const archMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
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
    new THREE.TorusGeometry(3.6, 0.26, 12, 36),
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

  // Collectible Medkit healing orbs (always gives recovery options in arena)
  const medMat = new THREE.MeshStandardMaterial({
    color: 0x22c55e,
    emissive: 0x16a34a,
    emissiveIntensity: 1.7,
    roughness: 0.2,
  });
  const medPositions = [
    [-14, 0], [14, 0], [0, -14], [0, 14], [-26, -12], [26, 12],
  ];
  medPositions.forEach(([mx, mz]) => {
    const g = new THREE.Group();
    const bar1 = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.26, 0.26), medMat);
    const bar2 = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.95, 0.26), medMat);
    const halo = new THREE.Mesh(
      new THREE.TorusGeometry(0.68, 0.05, 8, 20),
      new THREE.MeshBasicMaterial({ color: 0x86efac, transparent: true, opacity: 0.7 })
    );
    g.add(bar1, bar2, halo);
    g.position.set(mx, 1.1, mz);
    worldGroup.add(g);
    medkits.push({
      x: mx,
      z: mz,
      baseY: 1.1,
      active: true,
      respawnTimer: 0,
      healAmount: 55,
      mesh: g,
    });
  });

  // Brighter balanced lighting so textured towers, pillars & armor pop clearly
  const hemiLight = new THREE.HemisphereLight(0xe0f2fe, 0x334155, 1.45);
  hemiLight.position.set(0, 60, 0);
  scene.add(hemiLight);

  const dirLight = new THREE.DirectionalLight(0xfffbeb, 2.25);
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
  let currentMapId = 'solaris';

  function applyAtmosphere() {
    const preset = GRAPHICS_PRESETS[currentGraphics] || GRAPHICS_PRESETS.balanced;
    let fogColor = 0x38bdf8;

    const nextSky = createSkyDomeTexture(currentLighting);
    skyDome.material.map = nextSky;
    skyDome.material.needsUpdate = true;
    if (currentSkyTexture && currentSkyTexture !== nextSky) {
      currentSkyTexture.dispose();
    }
    currentSkyTexture = nextSky;

    if (currentLighting === 'sunset') {
      fogColor = 0x581c87;
      scene.background = new THREE.Color(0x3b1d4a);
      hemiLight.color.setHex(0xfda4af);
      hemiLight.groundColor.setHex(0x312e81);
      hemiLight.intensity = 1.25;
      dirLight.color.setHex(0xfdba74);
      dirLight.intensity = 2.15;
      ground.material.color.setHex(0xfde68a);
      moteMat.color.setHex(0xf9a8d4);
    } else if (currentLighting === 'night') {
      fogColor = 0x0c1933;
      scene.background = new THREE.Color(0x070b18);
      hemiLight.color.setHex(0x60a5fa);
      hemiLight.groundColor.setHex(0x1e293b);
      hemiLight.intensity = 1.05;
      dirLight.color.setHex(0x93c5fd);
      dirLight.intensity = 1.45;
      ground.material.color.setHex(0x94a3b8);
      moteMat.color.setHex(0x38bdf8);
    } else {
      const m = MAP_CATALOG.find((x) => x.id === currentMapId) || MAP_CATALOG[0];
      fogColor = m.fog;
      scene.background = new THREE.Color(m.sky);
      hemiLight.color.setHex(m.hemiTop);
      hemiLight.groundColor.setHex(m.hemiBot);
      hemiLight.intensity = 1.5;
      dirLight.color.setHex(m.dirColor);
      dirLight.intensity = 2.3;
      ground.material.color.setHex(m.groundTint);
      plazaRing.material.color.setHex(m.accent);
      moteMat.color.setHex(m.accent);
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

  function setMap(mapId) {
    if (!MAP_CATALOG.some((m) => m.id === mapId)) return;
    currentMapId = mapId;
    currentLighting = 'day';
    // Restore collapsed towers cleanly on map change
    for (const t of towers) {
      t.hp = t.maxHp;
      t.collapsed = false;
      t.collapseProgress = 0;
      t.group.position.set(t.x, 0, t.z);
      t.group.rotation.set(0, 0, 0);
      t.beacon.visible = true;
      t.collider.active = true;
      t.collider.r = t.width * 0.68;
    }
    applyAtmosphere();
  }

  return {
    colliders,
    jumpPads,
    crystals,
    towers,
    medkits,
    selectionRing,
    setLightingMode,
    setGraphicsPreset,
    setMap,
    getMapId: () => currentMapId,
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

      for (const m of medkits) {
        if (!m.active) {
          m.respawnTimer -= dt;
          if (m.respawnTimer <= 0) {
            m.active = true;
            m.mesh.visible = true;
          }
          continue;
        }
        m.mesh.rotation.y = elapsed * 1.6;
        m.mesh.position.y = m.baseY + Math.sin(elapsed * 3.0) * 0.22;
      }

      for (const t of towers) {
        if (t.collapsed && t.collapseProgress < 1) {
          t.collapseProgress = Math.min(1, t.collapseProgress + dt * 0.85);
          const ease = t.collapseProgress * t.collapseProgress;
          t.group.rotation.z = t.collapseDirX * ease * 1.38;
          t.group.rotation.x = t.collapseDirZ * ease * 1.38;
          t.group.position.y = -ease * (t.height * 0.42);
        }
      }
    },
  };
}
