import * as THREE from '../vendor/three.module.min.js';
import { LOW_CAUSEWAY_ROUTE } from './world-data.js';
import { terrainHeight } from './terrain.js';

const CYCLE = 60;
const clamp01 = value => Math.max(0, Math.min(1, value));
const smoothstep = value => value * value * (3 - 2 * value);

// Build a terrain-following ribbon (xz-plane strips) along a route of {x,z} points.
// Each vertex sits at terrainHeight(x,z) + yLift, so the water drapes over hills,
// ridges and causeway terrain instead of floating under the surface. Returns the
// geometry plus the per-vertex base Y values so update() can add a small tide rise.
function buildRibbon(route, width, yLift) {
  const positions = new Float32Array(route.length * 6);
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
    baseYs.set([yA, yB], i * 2);
    if (i < route.length - 1) {
      const a = i * 2, b = a + 1, c = a + 2, d = a + 3;
      indices.push(a, c, b, b, c, d);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return { geo, baseYs };
}

export function createTide(scene) {
  const state = { level: 0, waterY: 0.35, flooded: false, phase: 'low', secondsToFlood: 18, label: 'TIDE FLOODS IN 0:18' };

  const RISE = 0.25;      // ribbon rises slightly with tide level, above the terrain-following base

  // Flood ribbon: outer ring reads as white foam, the wide inner band is the vivid
  // teal-blue water body so the center of the road dominates over the stones.
  // Hidden when level ~ 0 (low phase), so no fake water on dry grass.
  // Each vertex is lifted terrain-following (+0.32 outer, +0.38 inner) so the water
  // stays visible even where the terrain is higher than the old flat y=1.70 ribbon.
  const outerMat = new THREE.MeshStandardMaterial({
    color: 0xf2fbfa,
    roughness: 0.55,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const innerMat = new THREE.MeshStandardMaterial({
    color: 0x089fd0,
    roughness: 0.4,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  const foam = new THREE.Group();
  const outerGeo = buildRibbon(LOW_CAUSEWAY_ROUTE, 11, 0.32);
  const outer = new THREE.Mesh(outerGeo.geo, outerMat);
  outer.renderOrder = 1;
  const innerGeo = buildRibbon(LOW_CAUSEWAY_ROUTE, 7.5, 0.38);
  const inner = new THREE.Mesh(innerGeo.geo, innerMat);
  inner.renderOrder = 1;
  foam.add(outer, inner);
  foam.visible = false;
  scene.add(foam);

  function update(elapsed) {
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
    outerMat.opacity = level * 0.55;
    innerMat.opacity = level * 0.92;
    // Terrain-following base offsets stay put; the ribbon only rises level*RISE above its base.
    const rise = level * RISE;
    const outerArr = outer.geometry.attributes.position.array;
    for (let v = 0; v < outerGeo.baseYs.length; v++) outerArr[v * 3 + 1] = outerGeo.baseYs[v] + rise;
    const innerArr = inner.geometry.attributes.position.array;
    for (let v = 0; v < innerGeo.baseYs.length; v++) innerArr[v * 3 + 1] = innerGeo.baseYs[v] + rise;
    outer.geometry.attributes.position.needsUpdate = true;
    inner.geometry.attributes.position.needsUpdate = true;
    foam.visible = level > 0.005;
    return state;
  }

  update(0);
  return { state, update };
}
