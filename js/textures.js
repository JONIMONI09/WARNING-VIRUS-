import * as THREE from '../vendor/three/three.module.js';

function makeCanvas(w, h) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  return canvas;
}

export function createPlazaGroundTexture() {
  const size = 512;
  const c = makeCanvas(size, size);
  const ctx = c.getContext('2d');

  // Bright futuristic concrete/slate base
  ctx.fillStyle = '#2d3b54';
  ctx.fillRect(0, 0, size, size);

  // Subtle stone noise
  for (let i = 0; i < 2400; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const shade = 40 + Math.floor(Math.random() * 28);
    ctx.fillStyle = `rgb(${shade}, ${shade + 12}, ${shade + 28})`;
    ctx.fillRect(x, y, 3, 3);
  }

  // Architectural tiles
  const step = 64;
  ctx.strokeStyle = '#475569';
  ctx.lineWidth = 3;
  for (let x = 0; x <= size; x += step) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, size);
    ctx.stroke();
  }
  for (let y = 0; y <= size; y += step) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(size, y);
    ctx.stroke();
  }

  // Alternating chamfered tile plates
  for (let y = 0; y < size; y += step) {
    for (let x = 0; x < size; x += step) {
      if ((x / step + y / step) % 2 === 0) {
        ctx.fillStyle = 'rgba(148, 163, 184, 0.14)';
        ctx.fillRect(x + 4, y + 4, step - 8, step - 8);
      }
      ctx.fillStyle = 'rgba(56, 189, 248, 0.25)';
      ctx.fillRect(x + 2, y + 2, 6, 2);
      ctx.fillRect(x + 2, y + 2, 2, 6);
    }
  }

  // Crisp glowing cyan grid accent every 256px
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.65)';
  ctx.lineWidth = 2;
  ctx.strokeRect(1, 1, size - 2, size - 2);

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(16, 16);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createTowerFacadeTexture(accentHex = '#38bdf8') {
  const w = 256;
  const h = 512;
  const c = makeCanvas(w, h);
  const ctx = c.getContext('2d');

  // Metallic dark steel-blue building skin
  const grad = ctx.createLinearGradient(0, 0, w, 0);
  grad.addColorStop(0, '#1e293b');
  grad.addColorStop(0.5, '#334155');
  grad.addColorStop(1, '#1e293b');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Horizontal floor bands
  const rows = 16;
  const cols = 6;
  const rowH = h / rows;
  const colW = w / cols;

  for (let r = 0; r < rows; r++) {
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, r * rowH, w, 4);

    for (let col = 0; col < cols; col++) {
      const lit = (r * 7 + col * 13) % 5 !== 0;
      const warm = (r + col * 3) % 7 === 0;
      if (lit) {
        ctx.fillStyle = warm ? 'rgba(253, 224, 71, 0.85)' : accentHex;
        ctx.globalAlpha = 0.52 + ((r * col) % 4) * 0.1;
      } else {
        ctx.fillStyle = '#0f172a';
        ctx.globalAlpha = 0.9;
      }
      ctx.fillRect(col * colW + 6, r * rowH + 8, colW - 12, rowH - 14);
      ctx.globalAlpha = 1;
    }
  }

  // Vertical trim mullions
  ctx.fillStyle = 'rgba(226, 232, 240, 0.16)';
  for (let col = 0; col <= cols; col++) {
    ctx.fillRect(col * colW - 1, 0, 2, h);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createPillarTexture(accentHex = '#38bdf8') {
  const size = 256;
  const c = makeCanvas(size, size);
  const ctx = c.getContext('2d');

  ctx.fillStyle = '#334155';
  ctx.fillRect(0, 0, size, size);

  // Horizontal armor grooves
  for (let y = 0; y < size; y += 32) {
    ctx.fillStyle = '#475569';
    ctx.fillRect(0, y + 3, size, 26);
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(0, y, size, 3);
  }

  // Glowing vertical power conduits
  ctx.fillStyle = accentHex;
  ctx.fillRect(28, 0, 8, size);
  ctx.fillRect(124, 0, 8, size);
  ctx.fillRect(220, 0, 8, size);

  // Bright top/bottom trim
  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(0, 12, size, 4);
  ctx.fillRect(0, size - 16, size, 4);

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createCapeTexture(primaryHex = '#e11d48', edgeHex = '#fbbf24') {
  const w = 256;
  const h = 384;
  const c = makeCanvas(w, h);
  const ctx = c.getContext('2d');

  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, primaryHex);
  grad.addColorStop(0.65, '#7e22ce');
  grad.addColorStop(1, '#312e81');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Gold superhero border stripes
  ctx.strokeStyle = edgeHex;
  ctx.lineWidth = 10;
  ctx.strokeRect(10, 6, w - 20, h - 18);

  // Center lightning / star emblem
  ctx.fillStyle = edgeHex;
  ctx.beginPath();
  ctx.moveTo(w * 0.5, h * 0.24);
  ctx.lineTo(w * 0.62, h * 0.42);
  ctx.lineTo(w * 0.53, h * 0.42);
  ctx.lineTo(w * 0.57, h * 0.62);
  ctx.lineTo(w * 0.39, h * 0.39);
  ctx.lineTo(w * 0.49, h * 0.39);
  ctx.closePath();
  ctx.fill();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createSkyDomeTexture(mode = 'day') {
  const w = 512;
  const h = 256;
  const c = makeCanvas(w, h);
  const ctx = c.getContext('2d');

  const grad = ctx.createLinearGradient(0, 0, 0, h);
  if (mode === 'sunset') {
    grad.addColorStop(0, '#1e1b4b');
    grad.addColorStop(0.38, '#7e22ce');
    grad.addColorStop(0.65, '#f97316');
    grad.addColorStop(0.84, '#fde047');
    grad.addColorStop(1, '#3b0764');
  } else if (mode === 'night') {
    grad.addColorStop(0, '#020617');
    grad.addColorStop(0.5, '#0f172a');
    grad.addColorStop(0.82, '#1e3a8a');
    grad.addColorStop(1, '#0c4a6e');
  } else {
    grad.addColorStop(0, '#0284c7');
    grad.addColorStop(0.45, '#38bdf8');
    grad.addColorStop(0.75, '#bae6fd');
    grad.addColorStop(1, '#fef9c3');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Subtle stars in night & sunset
  if (mode === 'night' || mode === 'sunset') {
    ctx.fillStyle = '#ffffff';
    for (let i = 0; i < (mode === 'night' ? 180 : 60); i++) {
      const x = Math.random() * w;
      const y = Math.random() * (h * 0.55);
      const r = Math.random() * 1.4 + 0.4;
      ctx.globalAlpha = 0.4 + Math.random() * 0.6;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  // Stylized bright sun / moon disk
  const sunX = w * 0.68;
  const sunY = mode === 'night' ? h * 0.25 : h * 0.52;
  const sunGlow = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, 54);
  if (mode === 'night') {
    sunGlow.addColorStop(0, 'rgba(224, 242, 254, 0.95)');
    sunGlow.addColorStop(0.3, 'rgba(125, 211, 252, 0.35)');
    sunGlow.addColorStop(1, 'rgba(56, 189, 248, 0)');
  } else {
    sunGlow.addColorStop(0, 'rgba(255, 255, 240, 0.98)');
    sunGlow.addColorStop(0.35, 'rgba(253, 224, 71, 0.45)');
    sunGlow.addColorStop(1, 'rgba(251, 146, 60, 0)');
  }
  ctx.fillStyle = sunGlow;
  ctx.beginPath();
  ctx.arc(sunX, sunY, 54, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
