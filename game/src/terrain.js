import * as THREE from '../vendor/three.module.min.js';
import { WORLD_BOUNDS, LANDMARKS, LOW_CAUSEWAY_ROUTE, HIGH_TERRACE_ROUTE, PALETTE } from './world-data.js';
import { placeModel } from './assets.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const riverZ = x => 52 + 8 * Math.sin(x * 0.008);
const distPointSegment = (x, z, a, b) => {
  const dx = b.x - a.x, dz = b.z - a.z;
  const t = clamp(((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz), 0, 1);
  return Math.hypot(x - a.x - dx * t, z - a.z - dz * t);
};
const routeDistance = (x, z, route) => {
  let d = Infinity;
  for (let i = 1; i < route.length; i++) d = Math.min(d, distPointSegment(x, z, route[i - 1], route[i]));
  return d;
};

// Analytic valley floor: a shallow sinuous river trough, rising north/east shelves and soft clearings.
export function terrainHeight(x, z) {
  const channelDistance = Math.abs(z - riverZ(x));
  const channel = 5.2 * (1 - smooth(22, 62, channelDistance));
  const broadHills = 2.2 * Math.sin(x * 0.016 + z * 0.009) + 1.65 * Math.sin(z * 0.023 - x * 0.011);
  const northRise = 21 * smooth(-90, 14, -z);
  const eastRise = 43 * smooth(125, 410, x);
  const ridge = 29 * smooth(205, 296, -z) * (0.5 + 0.5 * Math.sin(x * 0.014 + 1.2));
  let h = -channel + broadHills + northRise + eastRise + ridge;
  const spawnEase = Math.max(0, 1 - Math.hypot(x, z - 118) / 42);
  h = THREE.MathUtils.lerp(h, 3.1, smooth(0.48, 1, spawnEase));
  for (const p of LANDMARKS) {
    const r = Math.hypot(x - p.x, z - p.z);
    const t = 1 - smooth(22, 52, r);
    const plateau = 2.2 * Math.sin(p.x * 0.016 + p.z * 0.009) + 1.65 * Math.sin(p.z * 0.023 - p.x * 0.011) + 21 * smooth(-90, 14, -p.z) + 43 * smooth(125, 410, p.x) + 29 * smooth(205, 296, -p.z) * (0.5 + 0.5 * Math.sin(p.x * 0.014 + 1.2)) + 1.5;
    h = THREE.MathUtils.lerp(h, plateau, t);
  }
  return h;
}

function seeded(seed = 0x51a7e) {
  let state = seed >>> 0;
  return () => { state = (state * 1664525 + 1013904223) >>> 0; return state / 4294967296; };
}
function material(color, roughness = 0.92) { return new THREE.MeshStandardMaterial({ color, roughness }); }
function addMesh(scene, geometry, mat, x, y, z, sx = 1, sy = 1, sz = 1, rotY = 0) {
  const mesh = new THREE.Mesh(geometry, mat);
  mesh.position.set(x, y, z); mesh.scale.set(sx, sy, sz); mesh.rotation.y = rotY;
  mesh.castShadow = true; mesh.receiveShadow = true; scene.add(mesh); return mesh;
}
function addScatter(scene, geometry, mat, x, y, z, sx = 1, sy = 1, sz = 1, rotY = 0) {
  const mesh = addMesh(scene, geometry, mat, x, y, z, sx, sy, sz, rotY);
  mesh.castShadow = false; return mesh;
}
function ribbonGeometry(points, width, lift = 0) {
  const verts = [], uvs = [], indices = [];
  for (let i = 0; i < points.length; i++) {
    const p = points[i], before = points[Math.max(0, i - 1)], after = points[Math.min(points.length - 1, i + 1)];
    const dx = after.x - before.x, dz = after.z - before.z, len = Math.hypot(dx, dz) || 1;
    const nx = -dz / len, nz = dx / len;
    for (const side of [-1, 1]) {
      const x = p.x + nx * width * 0.5 * side, z = p.z + nz * width * 0.5 * side;
      verts.push(x, terrainHeight(x, z) + lift, z); uvs.push(i / (points.length - 1), side * 0.5 + 0.5);
    }
    if (i < points.length - 1) { const a = i * 2; indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2)); g.setIndex(indices); g.computeVertexNormals();
  return g;
}

export function buildTerrain(scene, assets = null) {
  const cols = 240, rows = 160;
  const geo = new THREE.PlaneGeometry(WORLD_BOUNDS.maxX - WORLD_BOUNDS.minX, WORLD_BOUNDS.maxZ - WORLD_BOUNDS.minZ, cols, rows);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position, colors = [];
  const sand = new THREE.Color(PALETTE.sand), grass = new THREE.Color(0x2e7d3a), meadow = new THREE.Color(0x4f9d41);
  const sage = new THREE.Color(0x6f9d64), warmMeadow = new THREE.Color(0x87a83e);
  const rock = new THREE.Color(0x696579), path = new THREE.Color(0xb98a5a);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i), h = terrainHeight(x, z);
    pos.setY(i, h);
    const bank = 1 - smooth(8, 14, Math.abs(z - riverZ(x)));
    const terrace = smooth(18, 36, h) * smooth(92, 175, x);
    const noise = Math.sin(x * 0.041 + Math.sin(z * 0.027)) * Math.cos(z * 0.036 - x * 0.019);
    const patch = smooth(0.3, 0.6, noise);
    let c = grass.clone().lerp(meadow, 0.28 + patch * 0.42).lerp(warmMeadow, Math.max(0, noise - 0.18) * 0.24).lerp(sage, Math.max(0, -noise) * 0.44).lerp(sand, bank * 0.7).lerp(rock, terrace * 0.82);
    const d = Math.min(routeDistance(x, z, LOW_CAUSEWAY_ROUTE), routeDistance(x, z, HIGH_TERRACE_ROUTE));
    c.lerp(new THREE.Color(0x6d533e), 1 - smooth(3.0, 6.8, d));
    c.lerp(path, (1 - smooth(0.8, 2.8, d)) * 0.72);
    colors.push(c.r, c.g, c.b);
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3)); pos.needsUpdate = true; geo.computeVertexNormals();
  const ground = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }));
  ground.receiveShadow = true; scene.add(ground);
  scatterNature(scene, assets);
  return ground;
}

export function buildWater(scene) {
  const points = [];
  for (let i = 0; i <= 180; i++) {
    const x = WORLD_BOUNDS.minX + (WORLD_BOUNDS.maxX - WORLD_BOUNDS.minX) * i / 180;
    points.push({ x, z: riverZ(x) });
  }
  const geo = ribbonGeometry(points, 48, 0);
  // Ribbon terrain-following height is replaced with a level surface just above the buried riverbed.
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, 0.42);
  p.needsUpdate = true; geo.computeVertexNormals();
  const mat = new THREE.MeshStandardMaterial({ color: 0x0c7386, roughness: 0.18, metalness: 0.1, transparent: true, opacity: 0.96, side: THREE.DoubleSide });
  const water = new THREE.Mesh(geo, mat); water.receiveShadow = true; scene.add(water);
  // Bright-cyan skiff lane ribbon, flat on the water surface.
  const lanePoints = [];
  for (let x = -260; x <= 160; x += 20) lanePoints.push({ x, z: riverZ(x) + 18 });
  const laneGeo = ribbonGeometry(lanePoints, 7, 0);
  const lp = laneGeo.attributes.position;
  for (let i = 0; i < lp.count; i++) lp.setY(i, 0.42);
  lp.needsUpdate = true; laneGeo.computeVertexNormals();
  const lane = new THREE.Mesh(laneGeo, new THREE.MeshStandardMaterial({ color: 0x41e8ff, emissive: 0x0f6d80, emissiveIntensity: 0.5, roughness: 0.25, transparent: true, opacity: 0.32, depthWrite: false, side: THREE.DoubleSide }));
  lane.renderOrder = 1; scene.add(lane);
  for (const edge of [-1, 1]) {
    const bankPoints = points.map(p => ({ x: p.x, z: p.z + edge * 24 }));
    const foam = new THREE.Mesh(ribbonGeometry(bankPoints, 2.2, 0.22), new THREE.MeshStandardMaterial({ color: 0xc8eee0, roughness: 0.82, transparent: true, opacity: 0.78, side: THREE.DoubleSide }));
    foam.renderOrder = 1; scene.add(foam);
  }
  const sparkle = new THREE.MeshStandardMaterial({ color: 0x76d5c4, emissive: 0x176d68, emissiveIntensity: 0.35, transparent: true, opacity: 0.5, roughness: 0.2, side: THREE.DoubleSide });
  for (let i = 0; i < 28; i++) {
    const x = -420 + i * 31, z = riverZ(x) + ((i % 3) - 1) * 7;
    const streak = ribbonGeometry([{ x, z }, { x: x + 7 + (i % 4) * 2, z: riverZ(x + 7) + ((i % 3) - 1) * 7 }], 0.9 + (i % 3) * 0.35, 0.48);
    scene.add(new THREE.Mesh(streak, sparkle));
  }
  return water;
}

function lanternPost(scene, x, z, scale = 1, assets = null) {
  if (assets) {
    const y = terrainHeight(x, z);
    const lantern = placeModel(assets, 'fantasy/lantern', scene, { x, y, z, height: 4.6 * scale });
    if (lantern) {
      const glow = new THREE.Mesh(new THREE.OctahedronGeometry(0.3 * scale, 1), new THREE.MeshStandardMaterial({ color: 0xffc16b, emissive: 0xff9c3c, emissiveIntensity: 1.8, roughness: 0.35 }));
      glow.position.set(x, y + 4.35 * scale, z);
      glow.userData.glow = true;
      scene.add(glow);
      return;
    }
  }
  const wood = material(0x60432d), brass = material(0xb67b43), glowMat = new THREE.MeshStandardMaterial({ color: 0xffc16b, emissive: 0xff9c3c, emissiveIntensity: 1.8, roughness: 0.35 });
  const y = terrainHeight(x, z);
  addMesh(scene, new THREE.CylinderGeometry(0.18, 0.26, 2.2, 7), wood, x, y + 1.1 * scale, z, scale, scale, scale);
  addMesh(scene, new THREE.CylinderGeometry(0.34, 0.28, 0.13, 8), brass, x, y + 2.12 * scale, z, scale, scale, scale);
  const lamp = addMesh(scene, new THREE.OctahedronGeometry(0.34, 1), glowMat, x, y + 2.52 * scale, z, scale, scale, scale);
  lamp.userData.glow = true;
}

export function buildRoutes(scene, assets = null) {
  const dirt = material(0x927052), stoneMats = [0xd2c29d, 0xe2d0a5, 0xbeb394].map(c => material(c));
  const stoneGeo = new THREE.CylinderGeometry(1, 1, 0.2, 7);
  const lowTrailPoints = [];
  for (let i = 0; i < LOW_CAUSEWAY_ROUTE.length - 1; i++) {
    const a = LOW_CAUSEWAY_ROUTE[i], b = LOW_CAUSEWAY_ROUTE[i + 1], steps = Math.max(2, Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 7));
    for (let j = 0; j < steps; j++) { const t = j / steps; lowTrailPoints.push({ x: THREE.MathUtils.lerp(a.x, b.x, t), z: THREE.MathUtils.lerp(a.z, b.z, t) }); }
  }
  lowTrailPoints.push(LOW_CAUSEWAY_ROUTE.at(-1));
  scene.add(new THREE.Mesh(ribbonGeometry(lowTrailPoints, 5.5, 0.14), dirt));
  LOW_CAUSEWAY_ROUTE.forEach((p, i) => {
    const y = terrainHeight(p.x, p.z);
    const r = 5.6 + (i % 3) * 0.55;
    const deckY = Math.max(y, 0.55);
    addMesh(scene, stoneGeo, stoneMats[i % stoneMats.length], p.x, deckY + 0.12, p.z, r, 0.8, r * (0.92 + (i % 2) * 0.12), (i * 0.63) % 2);
    if (i % 2 === 0) addMesh(scene, stoneGeo, stoneMats[(i + 1) % 3], p.x + 3.6, deckY + 0.08, p.z + 1.2, 1.8, 0.45, 1.35, i * 0.4);
    if (i === 1) lanternPost(scene, p.x - 4.7, p.z + 1.5, 0.78, assets);
  });
  lanternPost(scene, -52, 50, 0.9, assets); lanternPost(scene, -38, 54, 0.9, assets);
  for (let i = 0; i < 20; i++) {
    const t = i / 19, x = THREE.MathUtils.lerp(-69, -31, t), z = riverZ(x) + 4 * Math.sin(t * Math.PI * 2);
    addMesh(scene, new THREE.CylinderGeometry(1, 1, 0.24, 7), stoneMats[i % stoneMats.length], x, 0.55, z, 2.65, 0.7, 2.4, i * 0.47);
  }
  const crossingGeometry = ribbonGeometry([{ x: -42, z: 72 }, { x: -45, z: 52 }, { x: -57, z: 29 }], 1.15, 0.62);
  for (let i = 0; i < crossingGeometry.attributes.position.count; i++) crossingGeometry.attributes.position.setY(i, 0.76);
  crossingGeometry.attributes.position.needsUpdate = true; crossingGeometry.computeVertexNormals();
  const crossingLine = new THREE.Mesh(crossingGeometry, material(0xe6d5ad));
  crossingLine.renderOrder = 2; scene.add(crossingLine);
  const trailPoints = [];
  for (let i = 0; i < HIGH_TERRACE_ROUTE.length - 1; i++) {
    const a = HIGH_TERRACE_ROUTE[i], b = HIGH_TERRACE_ROUTE[i + 1], steps = Math.max(2, Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 7));
    for (let j = 0; j < steps; j++) { const t = j / steps; trailPoints.push({ x: THREE.MathUtils.lerp(a.x, b.x, t), z: THREE.MathUtils.lerp(a.z, b.z, t) }); }
  }
  trailPoints.push(HIGH_TERRACE_ROUTE.at(-1));
  // Stepped terrace ribbon: wider sage-green band under a narrower raised tan center.
  scene.add(new THREE.Mesh(ribbonGeometry(trailPoints, 9.5, 0.18), material(0x7fa160)));
  scene.add(new THREE.Mesh(ribbonGeometry(trailPoints, 4.2, 0.3), material(0xc9a26b)));
  HIGH_TERRACE_ROUTE.forEach((p, i) => { if (i % 3 === 0) lanternPost(scene, p.x - 5, p.z + 1, 0.78, assets); });

  // Raised timber bridge spans the river at the terrace fork.
  const bridge = { x: 55, z: 52 }, deckY = 3.35;
  const plankMats = [material(0xc1905c), material(0xab7c4a), material(0x94693d)], bridgeRail = material(0xdcbd8e);
  for (let i = -8; i <= 8; i++) {
    const z = bridge.z + i * 2.8;
    addMesh(scene, new THREE.BoxGeometry(7.2, 0.28, 2.72), plankMats[(i + 24) % plankMats.length], bridge.x, deckY, z);
    if (i % 3 === 0) for (const side of [-1, 1]) {
      addMesh(scene, new THREE.BoxGeometry(0.42, 1.4, 0.42), bridgeRail, bridge.x + side * 3.2, deckY + 0.78, z);
    }
  }
  for (const side of [-1, 1]) addMesh(scene, new THREE.BoxGeometry(0.36, 0.34, 48), bridgeRail, bridge.x + side * 3.2, deckY + 0.86, bridge.z);
  if (assets) {
    for (const z of [34, 44, 54, 64, 74]) for (const side of [-1, 1]) placeModel(assets, 'nature/bridge_side_wood', scene, { x: bridge.x + side * 4.4, y: 0.7, z, scale: 3.4, ry: Math.PI / 2 });
    for (const z of [36, 46, 56, 66]) for (const side of [-1, 1]) placeModel(assets, 'fantasy/fence', scene, { x: bridge.x + side * 3.6, y: deckY + 0.1, z, height: 3.2, ry: Math.PI / 2 });
  }
  lanternPost(scene, bridge.x - 6, bridge.z - 24, 0.85, assets); lanternPost(scene, bridge.x + 6, bridge.z + 24, 0.85, assets);
}

function scatterNature(scene, assets) {
  const rand = seeded();
  if (assets) {
    // Real-model scatter: same exclusion rules, far fewer draw calls.
    const rockKeys = ['nature/rock_largeA', 'nature/stone_largeA', 'pirate/rocks-a', 'pirate/rocks-b', 'pirate/rocks-c', 'fantasy/rock-large'];
    let placed = 0;
    const put = (key, opts) => { if (placeModel(assets, key, scene, opts)) placed++;
    };
    const fieldExcluded = (x, z) =>
      Math.abs(z - riverZ(x)) < 28 || Math.hypot(x, z - 118) < 32 || (z > -240 && z < 210 && Math.abs(x) < 112) ||
      routeDistance(x, z, LOW_CAUSEWAY_ROUTE) < 26 || routeDistance(x, z, HIGH_TERRACE_ROUTE) < 26;
    for (let i = 0; i < 150; i++) {
      const x = -435 + rand() * 870, z = -285 + rand() * 570;
      if (fieldExcluded(x, z)) continue;
      const y = terrainHeight(x, z) - 0.15;
      if (i % 3 === 0) put(rockKeys[(i / 3) % rockKeys.length], { x, y, z, height: 1.6 + rand() * 3.2, ry: rand() * Math.PI * 2 });
      else if (i % 5 === 2) put('nature/plant_bush', { x, y, z, height: 2.2 + rand() * 1.2, ry: rand() * Math.PI * 2, shadow: false, tint: 0x8fca7d });
      else put('nature/grass_large', { x, y, z, height: 2.0 + rand() * 1.4, ry: rand() * Math.PI * 2, shadow: false, tint: 0x8fca7d });
    }
    const routes = [LOW_CAUSEWAY_ROUTE, HIGH_TERRACE_ROUTE];
    for (let i = 0; i < 90; i++) {
      const route = routes[i % routes.length], index = Math.floor(rand() * (route.length - 1)), a = route[index], b = route[index + 1], t = rand();
      const dx = b.x - a.x, dz = b.z - a.z, len = Math.hypot(dx, dz) || 1, side = rand() < 0.5 ? -1 : 1, offset = side * (8 + rand() * 13);
      const x = a.x + dx * t + dz / len * offset, z = a.z + dz * t - dx / len * offset, y = terrainHeight(x, z) - 0.15;
      put('nature/grass_large', { x, y, z, height: 1.7 + rand() * 1.1, ry: rand() * Math.PI * 2, shadow: false, tint: 0x8fca7d });
      if (i % 3 === 0) put((i / 3) % 2 === 0 ? 'nature/flower_redA' : 'nature/flower_yellowA', { x, y, z, height: 1.5, ry: rand() * Math.PI * 2 });
      if (i % 9 === 0) put('nature/mushroom_red', { x, y, z, height: 1.3, ry: rand() * Math.PI * 2 });
    }
    for (let i = 0; i < 46; i++) {
      const a = rand() * Math.PI * 2, r = 7 + rand() * 32, x = Math.cos(a) * r, z = 118 + Math.sin(a) * r, y = terrainHeight(x, z) - 0.15;
      put('nature/grass_large', { x, y, z, height: 1.8 + rand(), ry: rand() * Math.PI * 2, shadow: false, tint: 0x8fca7d });
      if (i % 4 === 0) put((i / 4) % 2 === 0 ? 'nature/flower_redA' : 'nature/flower_yellowA', { x, y, z, height: 1.5, ry: rand() * Math.PI * 2 });
      if (i % 11 === 0) put('nature/plant_bush', { x, y, z, height: 2.4, ry: rand() * Math.PI * 2, shadow: false, tint: 0x8fca7d });
    }
    for (let i = 0; i < 90; i++) {
      const x = -440 + rand() * 880, z = riverZ(x) + (rand() < 0.5 ? -1 : 1) * (20 + rand() * 15);
      if (z < -295 || z > 295) continue;
      put('nature/grass_large', { x, y: terrainHeight(x, z) - 0.15, z, height: 2.6 + rand() * 1.6, ry: rand() * 0.3, tint: 0xa9d68f, shadow: false });
    }
    for (let i = 0; i < 18; i++) {
      const x = -435 + rand() * 870, z = -285 + rand() * 570;
      if (fieldExcluded(x, z)) continue;
      const y = terrainHeight(x, z) - 0.15;
      put(i % 2 === 0 ? 'nature/stump_round' : 'nature/log', { x, y, z, height: i % 2 === 0 ? 2.2 : 1.8, ry: rand() * Math.PI * 2 });
    }
    console.info('[terrain] model scatter placements:', placed, '/ 394 attempts');
    return;
  }
  const rockGeo = new THREE.DodecahedronGeometry(1, 0), reedMat = material(PALETTE.reed), grassMats = [material(0x2e7d3a), material(0x3f8f45), material(0x4f9d41)];
  for (let i = 0; i < 170; i++) {
    const x = -435 + rand() * 870, z = -285 + rand() * 570;
    if (Math.abs(z - riverZ(x)) < 28 || Math.hypot(x, z - 118) < 32 || (z > -240 && z < 210 && Math.abs(x) < 112)) continue;
    if (routeDistance(x, z, LOW_CAUSEWAY_ROUTE) < 26 || routeDistance(x, z, HIGH_TERRACE_ROUTE) < 26) continue;
    const y = terrainHeight(x, z), s = 0.45 + rand() * 2.1;
    if (i % 3 === 0) {
      const rock = addMesh(scene, rockGeo, material([0x827b68, 0x9c8868, 0x6e7769][i % 3]), x, y + s * 0.38, z, s, s * (0.6 + rand() * 0.5), s * (0.7 + rand() * 0.6), rand() * 3);
      rock.rotation.set(rand() * 0.4, rand() * 3, rand() * 0.3);
    } else {
      const mat = grassMats[i % grassMats.length];
      for (let k = 0; k < 6; k++) {
        const gx = x + (rand() - 0.5) * 3.6, gz = z + (rand() - 0.5) * 3.6, h = 1.33 + rand() * 1.33;
        addScatter(scene, new THREE.ConeGeometry(0.385 + rand() * 0.245, h, 4), mat, gx, terrainHeight(gx, gz) + h * 0.5, gz, 1, 1, 1, rand() * Math.PI);
      }
      if (i % 4 === 1) addScatter(scene, new THREE.SphereGeometry(1, 9, 7), grassMats[(i + 1) % grassMats.length], x + 1.2, y + 0.28, z - 0.8, 3.2, 0.55, 2.4);
    }
  }
  const flowerMat = new THREE.MeshBasicMaterial({ color: 0xf4d56c });
  const routes = [LOW_CAUSEWAY_ROUTE, HIGH_TERRACE_ROUTE];
  for (let i = 0; i < 130; i++) {
    const route = routes[i % routes.length], index = Math.floor(rand() * (route.length - 1)), a = route[index], b = route[index + 1], t = rand();
    const dx = b.x - a.x, dz = b.z - a.z, len = Math.hypot(dx, dz) || 1, side = rand() < 0.5 ? -1 : 1, offset = side * (8 + rand() * 13);
    const x = a.x + dx * t + dz / len * offset, z = a.z + dz * t - dx / len * offset, y = terrainHeight(x, z);
    const tuftMat = grassMats[i % grassMats.length], h = 0.77 + rand() * 0.77;
    for (let k = 0; k < 4; k++) addScatter(scene, new THREE.ConeGeometry(0.315 + rand() * 0.21, h, 4), tuftMat, x + (rand() - 0.5) * 1.6, y + h / 2, z + (rand() - 0.5) * 1.6, 1, 1, 1, rand() * Math.PI);
    if (i % 3 === 0) addScatter(scene, new THREE.SphereGeometry(0.2, 7, 5), flowerMat, x, y + 0.16, z, 1.2, 0.7, 1.2);
  }
  for (let i = 0; i < 75; i++) {
    const a = rand() * Math.PI * 2, r = 7 + rand() * 32, x = Math.cos(a) * r, z = 118 + Math.sin(a) * r, y = terrainHeight(x, z);
    const h = 1.05 + rand() * 1.05;
    for (let k = 0; k < 5; k++) addScatter(scene, new THREE.ConeGeometry(0.35 + rand() * 0.21, h, 4), grassMats[i % grassMats.length], x + (rand() - 0.5) * 3, y + h / 2, z + (rand() - 0.5) * 3, 1, 1, 1, rand() * Math.PI);
    addScatter(scene, new THREE.SphereGeometry(0.19, 7, 5), flowerMat, x, y + 0.14, z, 1.2, 0.7, 1.2);
    if (i % 4 === 0) addScatter(scene, new THREE.SphereGeometry(1, 9, 7), grassMats[(i + 1) % grassMats.length], x - 1.4, y + 0.22, z + 1.1, 2.6, 0.42, 1.9);
  }
  for (let i = 0; i < 150; i++) {
    const x = -440 + rand() * 880, z = riverZ(x) + (rand() < 0.5 ? -1 : 1) * (20 + rand() * 15);
    if (z < -295 || z > 295) continue;
    const y = terrainHeight(x, z), n = 3 + Math.floor(rand() * 4);
    for (let k = 0; k < n; k++) {
      const rx = x + (rand() - 0.5) * 5, rz = z + (rand() - 0.5) * 5, h = 1.2 + rand() * 2.5;
      addScatter(scene, new THREE.ConeGeometry(0.2 + rand() * 0.14, h, 5), reedMat, rx, terrainHeight(rx, rz) + h / 2, rz, 1, 1, 1, rand() * 0.3);
    }
  }
}
