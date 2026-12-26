import * as THREE from '../vendor/three.module.min.js';
import { LOW_CAUSEWAY_ROUTE } from './world-data.js';
import { terrainHeight, makeWaterShaderMaterial, updateWaterShaderTime } from './terrain.js';

const CYCLE = 60;
const clamp01 = value => Math.max(0, Math.min(1, value));
const smoothstep = value => value * value * (3 - 2 * value);

// Build a terrain-following ribbon (xz-plane strips) along a route of {x,z} points.
// Each vertex sits at terrainHeight(x,z) + yLift, so the water drapes over hills,
// ridges and causeway terrain instead of floating under the surface. Returns the
// geometry plus the per-vertex base Y values so update() can add a small tide rise.
function buildRibbon(route, width, yLift, uvRepeat = 1) {
  const positions = new Float32Array(route.length * 6);
  const uvs = new Float32Array(route.length * 4);
  const baseYs = new Float32Array(route.length * 2);
  const indices = [];
  for (let i = 0; i < route.length; i++) {
    const p = route[i];
    const next = route[i + 1] || p;
    const prev = route[i - 1] || p;
    const tx = next.x - prev.x, tz = next.z - prev.z;
    const len = Math.hypot(tx, tz) || 1;
    const nx = -tz / len * width / 2;
    const nz = tx / len * width / 2;
    const yA = terrainHeight(p.x + nx, p.z + nz) + yLift;
    const yB = terrainHeight(p.x - nx, p.z - nz) + yLift;
    positions.set([p.x + nx, yA, p.z + nz, p.x - nx, yB, p.z - nz], i * 6);
    uvs.set([i / (route.length - 1) * uvRepeat, 0, i / (route.length - 1) * uvRepeat, 1], i * 4);
    baseYs.set([yA, yB], i * 2);
    if (i < route.length - 1) {
      const a = i * 2, b = a + 1, c = a + 2, d = a + 3;
      indices.push(a, c, b, b, c, d);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return { geo, baseYs };
}

// Dense ribbon for the inner water body: route resampled to ~2u spacing so the
// Gerstner displacement in the water shader has enough vertices to undulate,
// with across+1 vertices per row (uv v across the band, u along it).
// Same terrain-following base Y as buildRibbon, one baseY per vertex.
function buildRibbonDense(route, width, yLift, across = 7, step = 2) {
  const pts = [route[0]], alongs = [0];
  for (let i = 0; i < route.length - 1; i++) {
    const a = route[i], b = route[i + 1];
    const segLen = Math.hypot(b.x - a.x, b.z - a.z);
    let d = step;
    while (d < segLen) {
      const t = d / segLen;
      pts.push({ x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t });
      alongs.push(alongs[alongs.length - 1] + step);
      d += step;
    }
    pts.push(b);
    alongs.push(alongs[alongs.length - 1] + segLen);
  }
  const per = across + 1;
  const positions = new Float32Array(pts.length * per * 6);
  const uvs = new Float32Array(pts.length * per * 4);
  const baseYs = new Float32Array(pts.length * per);
  const indices = [];
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i];
    const next = pts[i + 1] || p;
    const prev = pts[i - 1] || p;
    const tx = next.x - prev.x, tz = next.z - prev.z;
    const len = Math.hypot(tx, tz) || 1;
    const nx = -tz / len, nz = tx / len; // unit left normal
    const along = alongs[i];
    for (let j = 0; j < per; j++) {
      const off = (j / across - 0.5) * width;
      const x = p.x + nx * off, z = p.z + nz * off;
      const y = terrainHeight(x, z) + yLift;
      const k = i * per + j;
      positions.set([x, y, z], k * 6);
      uvs.set([along / 10, j / across], k * 4);
      baseYs[k] = y;
    }
    if (i < pts.length - 1) {
      for (let j = 0; j < across; j++) {
        const a = i * per + j, b = a + 1, c = a + per, d = c + 1;
        indices.push(a, c, b, b, c, d);
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return { geo, baseYs };
}

// Procedural ripple-streak alpha map (self-contained canvas, no external files).
// Black = transparent (alphaMap reads the green channel); thin white-cyan dashes
// read as sun-lit ripple streaks drifting down the flood channel.
function makeStreakTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const g = canvas.getContext('2d');
  g.fillStyle = '#000'; g.fillRect(0, 0, 128, 128);
  let s = 0x51a7e;
  const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  g.fillStyle = '#d8f2fa';
  for (let i = 0; i < 22; i++) {
    const x = rnd() * 128, y = rnd() * 128, len = 10 + rnd() * 44, th = 1 + rnd() * 1.5;
    g.globalAlpha = 0.4 + rnd() * 0.6;
    for (const xx of [x, x - 128, x + 128]) { g.fillRect(xx - len, y, len, th); g.fillRect(xx, y, len, th); } // x-wrap so scrolling tiles seamlessly
  }
  g.globalAlpha = 1;
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

export function createTide(scene) {
  const state = { level: 0, waterY: 0.35, flooded: false, phase: 'low', secondsToFlood: 18, label: 'TIDE FLOODS IN 0:18' };

  const RISE = 0.25;      // ribbon rises slightly with tide level, above the terrain-following base

  // Flood ribbon: the saturated blue-teal inner band IS the water body (dominant,
  // nearly opaque at full flood); the wide outer ribbon survives only as a NARROW
  // low-opacity pale-cyan foam edge. A thin third layer on top carries scrolling
  // procedural ripple streaks (canvas alphaMap, RepeatWrapping, offset in update()).
  // Hidden when level ~ 0 (low phase), so no fake water on dry grass.
  // Each vertex is lifted terrain-following (+0.32 outer, +0.38 inner, +0.40 streaks)
  // so the water stays visible even where the terrain is higher than the old flat y=1.70 ribbon.
  // Unlit (MeshBasicMaterial) for the whole flood ribbon: a lit material keeps
  // losing to specular/fog/tone-map at grazing distance (near-white at 4.1 sun
  // alignment), so the body must read as blue water down the entire flooded road.
  // Ripple perception is carried by the streak layer, not by material shading.
  // Fog stays enabled so atmospheric perspective still applies.
  const outerMat = new THREE.MeshBasicMaterial({
    color: 0xd8f4f2, // pale cyan: reads as a foam edge, not the water body
    transparent: true,
    opacity: 0,
    depthWrite: false,
    side: THREE.DoubleSide,
    fog: true,
  });
  // Inner body uses the Gerstner-displaced water shader; opacity driven per-frame.
  const innerMat = makeWaterShaderMaterial({ opacity: 0 });
  const streakTex = makeStreakTexture();
  streakTex.repeat.set(10, 1); // 10 tiles along the ~220u route: one dash field per route segment
  const streakMat = new THREE.MeshBasicMaterial({
    color: 0xeafcff, // white-cyan highlights
    alphaMap: streakTex,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    side: THREE.DoubleSide,
    fog: true,
  });

  const foam = new THREE.Group();
  const outerGeo = buildRibbon(LOW_CAUSEWAY_ROUTE, 11, 0.32);
  const outer = new THREE.Mesh(outerGeo.geo, outerMat);
  outer.renderOrder = 1;
  const innerGeo = buildRibbonDense(LOW_CAUSEWAY_ROUTE, 9.5, 0.38);
  const inner = new THREE.Mesh(innerGeo.geo, innerMat);
  inner.renderOrder = 1;
  const streakGeo = buildRibbon(LOW_CAUSEWAY_ROUTE, 8.5, 0.40, 10);
  const streaks = new THREE.Mesh(streakGeo.geo, streakMat);
  streaks.renderOrder = 2; // above the inner band so streaks sit on the water, not under it
  foam.add(outer, inner, streaks);
  foam.visible = false;
  scene.add(foam);

  function update(elapsed) {
    updateWaterShaderTime(elapsed); // one shared clock for all water shader meshes
    const cycleTime = ((elapsed % CYCLE) + CYCLE) % CYCLE;
    let level = 0, phase = 'low';
    if (cycleTime >= 10 && cycleTime < 18) {
      phase = 'rising'; level = smoothstep(clamp01((cycleTime - 10) / 8));
    } else if (cycleTime >= 18 && cycleTime < 38) {
      phase = 'flooded'; level = 1;
    } else if (cycleTime >= 38 && cycleTime < 48) {
      phase = 'ebbing'; level = 1 - smoothstep(clamp01((cycleTime - 38) / 10));
    }
    state.level = level;
    state.waterY = 0.35 + level * 1.9;
    state.flooded = phase === 'flooded';
    state.phase = phase;
    state.secondsToFlood = state.flooded ? 0 : Math.ceil(cycleTime < 18 ? 18 - cycleTime : CYCLE + 18 - cycleTime);
    if (phase === 'flooded') state.label = 'CAUSEWAY FLOODED';
    else if (phase === 'ebbing') state.label = 'TIDE EBBING';
    else {
      const seconds = state.secondsToFlood;
      state.label = `TIDE FLOODS IN ${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
    }
    outerMat.opacity = level * 0.35;   // foam edge only, never dominates the road
    innerMat.uniforms.uOpacity.value = level * 0.97; // water body opacity in shader
    streakMat.opacity = level * 0.22;  // subtle ripple streaks on top of the body
    // Terrain-following base offsets stay put; the ribbons only rise level*RISE above their base.
    const rise = level * RISE;
    const outerArr = outer.geometry.attributes.position.array;
    for (let v = 0; v < outerGeo.baseYs.length; v++) outerArr[v * 3 + 1] = outerGeo.baseYs[v] + rise;
    const innerArr = inner.geometry.attributes.position.array;
    for (let v = 0; v < innerGeo.baseYs.length; v++) innerArr[v * 3 + 1] = innerGeo.baseYs[v] + rise;
    const streakArr = streaks.geometry.attributes.position.array;
    for (let v = 0; v < streakGeo.baseYs.length; v++) streakArr[v * 3 + 1] = streakGeo.baseYs[v] + rise;
    outer.geometry.attributes.position.needsUpdate = true;
    inner.geometry.attributes.position.needsUpdate = true;
    streaks.geometry.attributes.position.needsUpdate = true;
    streakTex.offset.x = (elapsed * 0.02) % 1; // ripple streaks drift along the route
    foam.visible = level > 0.005;
    return state;
  }

  update(0);
  return { state, update };
}
