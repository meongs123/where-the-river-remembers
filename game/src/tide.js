import * as THREE from '../vendor/three.module.min.js';
import { LOW_CAUSEWAY_ROUTE } from './world-data.js';

const CYCLE = 60;
const clamp01 = value => Math.max(0, Math.min(1, value));
const smoothstep = value => value * value * (3 - 2 * value);

// Build a flat ribbon geometry (xz-plane strips) along a route of {x,z} points.
function buildRibbon(route, width, y) {
  const positions = new Float32Array(route.length * 6);
  const indices = [];
  for (let i = 0; i < route.length; i++) {
    const p = route[i];
    const next = route[i + 1] || p;
    const prev = route[i - 1] || p;
    const tx = next.x - prev.x, tz = next.z - prev.z;
    const len = Math.hypot(tx, tz) || 1;
    const nx = -tz / len * width / 2;
    const nz = tx / len * width / 2;
    positions.set([p.x + nx, y, p.z + nz, p.x - nx, y, p.z - nz], i * 6);
    if (i < route.length - 1) {
      const a = i * 2, b = a + 1, c = a + 2, d = a + 3;
      indices.push(a, c, b, b, c, d);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

export function createTide(scene) {
  const state = { level: 0, waterY: 0.35, flooded: false, phase: 'low', secondsToFlood: 18, label: 'TIDE FLOODS IN 0:18' };

  const BASE_Y = 0.95; // just above the causeway stones
  const RISE = 0.75;    // ribbon rises slightly with tide level

  const outerMat = new THREE.MeshStandardMaterial({
    color: 0xe8dcc0,
    roughness: 0.55,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const innerMat = new THREE.MeshStandardMaterial({
    color: 0xfff6e0,
    roughness: 0.4,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  const foam = new THREE.Group();
  const outer = new THREE.Mesh(buildRibbon(LOW_CAUSEWAY_ROUTE, 7, BASE_Y), outerMat);
  outer.renderOrder = 1;
  const inner = new THREE.Mesh(buildRibbon(LOW_CAUSEWAY_ROUTE, 3.2, BASE_Y), innerMat);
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
    outerMat.opacity = level * 0.22;
    innerMat.opacity = level * 0.16;
    const y = BASE_Y + level * RISE;
    outer.geometry.attributes.position.array.forEach((_, i, arr) => { if (i % 3 === 1) arr[i] = y; });
    inner.geometry.attributes.position.array.forEach((_, i, arr) => { if (i % 3 === 1) arr[i] = y; });
    outer.geometry.attributes.position.needsUpdate = true;
    inner.geometry.attributes.position.needsUpdate = true;
    foam.visible = level > 0.005;
    return state;
  }

  update(0);
  return { state, update };
}
