import * as THREE from 'three';

function mulberry32(a) {
  return function() {
    let t = a += 0x6D2B79F5;
    t = Math.imul(t ^ t >>> 15, t | 1);
    t ^= t + Math.imul(t ^ t >>> 7, t | 61);
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

function createNoise2D(seed = 12345) {
  const rnd = mulberry32(seed);
  const p = new Uint8Array(512);
  for (let i = 0; i < 256; i++) p[i] = i;
  for (let i = 255; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    const tmp = p[i]; p[i] = p[j]; p[j] = tmp;
  }
  for (let i = 0; i < 256; i++) p[256 + i] = p[i];

  function fade(t) { return t * t * t * (t * (t * 6 - 15) + 10); }
  function lerp(t, a, b) { return a + t * (b - a); }
  function grad(hash, x, y) {
    const h = hash & 7;
    const u = h < 4 ? x : y;
    const v = h < 4 ? y : x;
    return ((h & 1) === 0 ? u : -u) + ((h & 2) === 0 ? v : -v);
  }

  return function(x, y) {
    const X = Math.floor(x) & 255;
    const Y = Math.floor(y) & 255;
    x -= Math.floor(x);
    y -= Math.floor(y);
    const u = fade(x);
    const v = fade(y);
    const A = p[X] + Y, B = p[X + 1] + Y;
    return lerp(v, lerp(u, grad(p[A], x, y), grad(p[B], x - 1, y)),
                   lerp(u, grad(p[A + 1], x, y - 1), grad(p[B + 1], x - 1, y - 1)));
  };
}

const noise = createNoise2D(42);

function makeTex(canvas, srgb = true) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

function heightToNormal(heightCanvas, strength = 5.0) {
  const w = heightCanvas.width;
  const h = heightCanvas.height;
  const ctx = heightCanvas.getContext('2d');
  const imgData = ctx.getImageData(0, 0, w, h);
  const data = imgData.data;

  const normalCanvas = document.createElement('canvas');
  normalCanvas.width = w;
  normalCanvas.height = h;
  const nCtx = normalCanvas.getContext('2d');
  const nImgData = nCtx.createImageData(w, h);
  const nData = nImgData.data;

  function getH(x, y) {
    const nx = (x + w) % w;
    const ny = (y + h) % h;
    return data[(ny * w + nx) * 4] / 255;
  }

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const tl = getH(x - 1, y - 1);
      const t  = getH(x,     y - 1);
      const tr = getH(x + 1, y - 1);
      const l  = getH(x - 1, y);
      const r  = getH(x + 1, y);
      const bl = getH(x - 1, y + 1);
      const b  = getH(x,     y + 1);
      const br = getH(x + 1, y + 1);

      const dX = (tr + 2 * r + br) - (tl + 2 * l + bl);
      const dY = (bl + 2 * b + br) - (tl + 2 * t + tr);

      const nz = 1.0 / strength;
      const len = Math.sqrt(dX * dX + dY * dY + nz * nz);

      const idx = (y * w + x) * 4;
      nData[idx]     = Math.floor(((dX / len) * 0.5 + 0.5) * 255);
      nData[idx + 1] = Math.floor(((dY / len) * 0.5 + 0.5) * 255);
      nData[idx + 2] = Math.floor(((nz / len) * 0.5 + 0.5) * 255);
      nData[idx + 3] = 255;
    }
  }

  nCtx.putImageData(nImgData, 0, 0);
  return normalCanvas;
}

export function flagstone() {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size; canvas.height = size;
  const ctx = canvas.getContext('2d');

  const hCanvas = document.createElement('canvas');
  hCanvas.width = size; hCanvas.height = size;
  const hCtx = hCanvas.getContext('2d');

  const rCanvas = document.createElement('canvas');
  rCanvas.width = size; rCanvas.height = size;
  const rCtx = rCanvas.getContext('2d');

  ctx.fillStyle = '#8a7a5f';
  ctx.fillRect(0, 0, size, size);
  hCtx.fillStyle = '#000';
  hCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#888';
  rCtx.fillRect(0, 0, size, size);

  const cols = 6;
  const rows = 6;
  const cellW = size / cols;
  const cellH = size / rows;
  const rng = mulberry32(1337);

  const points = [];
  for (let ry = 0; ry <= rows; ry++) {
    points[ry] = [];
    for (let rx = 0; rx <= cols; rx++) {
      const jx = (rx === 0 || rx === cols) ? 0 : (rng() - 0.5) * cellW * 0.6;
      const jy = (ry === 0 || ry === rows) ? 0 : (rng() - 0.5) * cellH * 0.6;
      points[ry][rx] = { x: rx * cellW + jx, y: ry * cellH + jy };
    }
  }

  for (let ry = 0; ry < rows; ry++) {
    for (let rx = 0; rx < cols; rx++) {
      const p0 = points[ry][rx];
      const p1 = points[ry][rx + 1];
      const p2 = points[ry + 1][rx + 1];
      const p3 = points[ry + 1][rx];

      const cx = (p0.x + p1.x + p2.x + p3.x) / 4;
      const cy = (p0.y + p1.y + p2.y + p3.y) / 4;

      const baseVal = 150 + Math.floor(rng() * 45);
      const rCol = baseVal + 30 + Math.floor((rng() - 0.5) * 20);
      const gCol = baseVal + 20 + Math.floor((rng() - 0.5) * 20);
      const bCol = baseVal - 20 + Math.floor((rng() - 0.5) * 20);

      ctx.save();
      hCtx.save();
      rCtx.save();

      const pathFn = (c) => {
        c.beginPath();
        c.moveTo(p0.x + (cx - p0.x) * 0.12, p0.y + (cy - p0.y) * 0.12);
        c.lineTo(p1.x + (cx - p1.x) * 0.12, p1.y + (cy - p1.y) * 0.12);
        c.lineTo(p2.x + (cx - p2.x) * 0.12, p2.y + (cy - p2.y) * 0.12);
        c.lineTo(p3.x + (cx - p3.x) * 0.12, p3.y + (cy - p3.y) * 0.12);
        c.closePath();
      };

      pathFn(ctx);
      ctx.fillStyle = `rgb(${rCol},${gCol},${bCol})`;
      ctx.fill();

      // speckle & cracks
      for (let i = 0; i < 30; i++) {
        const sx = cx + (rng() - 0.5) * cellW;
        const sy = cy + (rng() - 0.5) * cellH;
        ctx.fillStyle = rng() > 0.5 ? 'rgba(0,0,0,0.15)' : 'rgba(255,255,255,0.15)';
        ctx.fillRect(sx, sy, 2, 2);
      }

      pathFn(hCtx);
      hCtx.fillStyle = `rgb(${baseVal + 40},${baseVal + 40},${baseVal + 40})`;
      hCtx.fill();

      pathFn(rCtx);
      const rough = Math.floor(180 + rng() * 50);
      rCtx.fillStyle = `rgb(${rough},${rough},${rough})`;
      rCtx.fill();

      ctx.restore();
      hCtx.restore();
      rCtx.restore();
    }
  }

  // Gap darkening in height map
  ctx.strokeStyle = '#000';
  ctx.lineWidth = 9;
  hCtx.strokeStyle = '#000';
  hCtx.lineWidth = 9;
  for (let ry = 0; ry <= rows; ry++) {
    ctx.beginPath(); hCtx.beginPath();
    ctx.moveTo(points[ry][0].x, points[ry][0].y);
    for (let rx = 1; rx <= cols; rx++) {
      ctx.lineTo(points[ry][rx].x, points[ry][rx].y);
      hCtx.lineTo(points[ry][rx].x, points[ry][rx].y);
    }
    ctx.stroke(); hCtx.stroke();
  }
  for (let rx = 0; rx <= cols; rx++) {
    ctx.beginPath(); hCtx.beginPath();
    ctx.moveTo(points[0][rx].x, points[0][rx].y);
    for (let ry = 1; ry <= rows; ry++) {
      ctx.lineTo(points[ry][rx].x, points[ry][rx].y);
      hCtx.lineTo(points[ry][rx].x, points[ry][rx].y);
    }
    ctx.stroke(); hCtx.stroke();
  }

  const normalCanvas = heightToNormal(hCanvas, 6.0);

  return {
    map: makeTex(canvas, true),
    normalMap: makeTex(normalCanvas, false),
    roughnessMap: makeTex(rCanvas, false)
  };
}

export function marble() {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size; canvas.height = size;
  const ctx = canvas.getContext('2d');

  const hCanvas = document.createElement('canvas');
  hCanvas.width = size; hCanvas.height = size;
  const hCtx = hCanvas.getContext('2d');

  const rCanvas = document.createElement('canvas');
  rCanvas.width = size; rCanvas.height = size;
  const rCtx = rCanvas.getContext('2d');

  ctx.fillStyle = '#e8e6e1';
  ctx.fillRect(0, 0, size, size);
  hCtx.fillStyle = '#808080';
  hCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#555';
  rCtx.fillRect(0, 0, size, size);

  const rows = 8;
  const rowH = size / rows;
  const cols = 4;
  const colW = size / cols;
  const rng = mulberry32(999);

  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * (colW * 0.5);
    const y = r * rowH;

    for (let c = -1; c <= cols; c++) {
      const x = c * colW + offset;
      const bColor = 220 + Math.floor(rng() * 25);

      ctx.fillStyle = `rgb(${bColor}, ${bColor - 5}, ${bColor - 10})`;
      ctx.fillRect(x + 2, y + 2, colW - 4, rowH - 4);

      // Bevel & trim
      ctx.strokeStyle = 'rgba(255,255,255,0.4)';
      ctx.lineWidth = 2;
      ctx.strokeRect(x + 2, y + 2, colW - 4, rowH - 4);

      ctx.strokeStyle = 'rgba(0,0,0,0.2)';
      ctx.beginPath();
      ctx.moveTo(x + 2, y + rowH - 2);
      ctx.lineTo(x + colW - 2, y + rowH - 2);
      ctx.lineTo(x + colW - 2, y + 2);
      ctx.stroke();

      // Trim line
      ctx.strokeStyle = 'rgba(180,170,150,0.5)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x + 4, y + rowH - 6);
      ctx.lineTo(x + colW - 4, y + rowH - 6);
      ctx.stroke();

      // Moss at bottom
      ctx.fillStyle = 'rgba(60, 80, 50, 0.25)';
      ctx.fillRect(x + 2, y + rowH - 8, colW - 4, 6);

      // Height
      hCtx.fillStyle = '#a0a0a0';
      hCtx.fillRect(x + 3, y + 3, colW - 6, rowH - 6);
      hCtx.fillStyle = '#404040'; // mortar gap
      ctx.fillStyle = '#222';
      ctx.fillRect(x, y, colW, 2);
      ctx.fillRect(x, y, 2, rowH);
    }
  }

  // Veins
  ctx.strokeStyle = 'rgba(160, 140, 100, 0.25)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 5; i++) {
    ctx.beginPath();
    let vx = rng() * size;
    let vy = 0;
    ctx.moveTo(vx, vy);
    while (vy < size) {
      vx += (rng() - 0.5) * 40;
      vy += 30;
      ctx.lineTo(vx, vy);
    }
    ctx.stroke();
  }

  const normalCanvas = heightToNormal(hCanvas, 4.0);
  rCtx.fillStyle = '#666'; // smooth marble
  rCtx.fillRect(0, 0, size, size);

  return {
    map: makeTex(canvas, true),
    normalMap: makeTex(normalCanvas, false),
    roughnessMap: makeTex(rCanvas, false)
  };
}

export function bark() {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size; canvas.height = size;
  const ctx = canvas.getContext('2d');

  const hCanvas = document.createElement('canvas');
  hCanvas.width = size; hCanvas.height = size;
  const hCtx = hCanvas.getContext('2d');

  const rCanvas = document.createElement('canvas');
  rCanvas.width = size; rCanvas.height = size;
  const rCtx = rCanvas.getContext('2d');

  ctx.fillStyle = '#3a2212';
  ctx.fillRect(0, 0, size, size);
  hCtx.fillStyle = '#808080';
  hCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#c0c0c0';
  rCtx.fillRect(0, 0, size, size);

  const rng = mulberry32(555);

  // Vertical fibers using noise
  const imgData = ctx.getImageData(0, 0, size, size);
  const data = imgData.data;
  const hImgData = hCtx.getImageData(0, 0, size, size);
  const hData = hImgData.data;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const n = noise(x * 0.05, y * 0.02) * 40 + noise(x * 0.2, y * 0.1) * 15;
      const idx = (y * size + x) * 4;

      const r = Math.min(255, Math.max(0, 58 + n));
      const g = Math.min(255, Math.max(0, 34 + n * 0.8));
      const b = Math.min(255, Math.max(0, 18 + n * 0.5));

      data[idx] = r;
      data[idx + 1] = g;
      data[idx + 2] = b;

      const hVal = Math.min(255, Math.max(0, 128 + n * 2));
      hData[idx] = hVal;
      hData[idx + 1] = hVal;
      hData[idx + 2] = hVal;
    }
  }
  ctx.putImageData(imgData, 0, 0);
  hCtx.putImageData(hImgData, 0, 0);

  // Knots & cracks
  for (let i = 0; i < 4; i++) {
    const kx = rng() * size;
    const ky = rng() * size;
    const kw = 30 + rng() * 40;
    const kh = 15 + rng() * 20;

    ctx.save();
    ctx.translate(kx, ky);
    ctx.fillStyle = '#150a04';
    ctx.beginPath();
    ctx.ellipse(0, 0, kw, kh, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#050201';
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.restore();

    hCtx.save();
    hCtx.translate(kx, ky);
    hCtx.fillStyle = '#202020';
    hCtx.beginPath();
    hCtx.ellipse(0, 0, kw, kh, 0, 0, Math.PI * 2);
    hCtx.fill();
    hCtx.restore();
  }

  // Deep vertical cracks
  ctx.strokeStyle = '#110702';
  ctx.lineWidth = 3;
  hCtx.strokeStyle = '#101010';
  hCtx.lineWidth = 3;
  for (let i = 0; i < 8; i++) {
    const cx = rng() * size;
    ctx.beginPath(); hCtx.beginPath();
    ctx.moveTo(cx, 0);
    let currX = cx;
    for (let y = 20; y <= size; y += 20) {
      currX += (rng() - 0.5) * 6;
      ctx.lineTo(currX, y);
      hCtx.lineTo(currX, y);
    }
    ctx.stroke(); hCtx.stroke();
  }

  const normalCanvas = heightToNormal(hCanvas, 8.0);

  rCtx.fillStyle = '#a0a0a0';
  rCtx.fillRect(0, 0, size, size);

  return {
    map: makeTex(canvas, true),
    normalMap: makeTex(normalCanvas, false),
    roughnessMap: makeTex(rCanvas, false)
  };
}

export function leafCluster(tint = 'green') {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size; canvas.height = size;
  const ctx = canvas.getContext('2d');

  ctx.clearRect(0, 0, size, size);
  const rng = mulberry32(777);

  let baseHue = 110; // green
  if (tint === 'gold') baseHue = 45;
  if (tint === 'pink') baseHue = 330;

  for (let i = 0; i < 180; i++) {
    ctx.save();
    const x = rng() * size;
    const y = rng() * size;
    const w = 15 + rng() * 25;
    const h = 8 + rng() * 12;
    const rot = rng() * Math.PI * 2;

    ctx.translate(x, y);
    ctx.rotate(rot);

    const isGold = rng() < 0.12;
    const hOff = isGold ? 40 : (rng() - 0.5) * 20;
    const lOff = 26 + rng() * 20;

    ctx.fillStyle = `hsl(${baseHue + hOff}, 42%, ${lOff}%)`;
    ctx.beginPath();
    ctx.ellipse(0, 0, w, h, 0, 0, Math.PI * 2);
    ctx.fill();

    // Leaf center vein
    ctx.strokeStyle = `hsl(${baseHue + hOff}, 50%, ${lOff - 15}%)`;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-w * 0.8, 0);
    ctx.lineTo(w * 0.8, 0);
    ctx.stroke();

    ctx.restore();
  }

  return {
    map: makeTex(canvas, true)
  };
}
