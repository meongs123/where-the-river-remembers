import * as THREE from '../vendor/three.module.min.js';
import { WORLD_BOUNDS, LANDMARKS, LOW_CAUSEWAY_ROUTE, HIGH_TERRACE_ROUTE, ROADS, PALETTE } from './world-data.js';
import { placeModel, placeModelBatch, mergeGeometries } from './assets.js';
import { flagstone } from './proc-textures.js';
import { buildBoulders } from './rocks.js';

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

// Bumpy hill layer (kept out of plateau/road targets so those stay smooth).
const bumps = (x, z) => 2.2 * Math.sin(x * 0.016 + z * 0.009) + 1.65 * Math.sin(z * 0.023 - x * 0.011);
// Smooth terrain: valley base + all outer shaping (no bumps, no major/road flattening).
// Plateau and road-flatten targets follow this field, so outer plateaus sit on their
// mountains instead of carving bowls/walls, and roads climb slopes rather than slots.
function smoothTerrain(x, z) {
  const northRise = 21 * smooth(-90, 14, -z);
  const eastRise = 22 * smooth(125, 410, x);
  const ridge = 29 * smooth(205, 296, -z) * (0.5 + 0.5 * Math.sin(x * 0.014 + 1.2));
  const channelDistance = Math.abs(z - riverZ(x));
  const channel = 5.2 * (1 - smooth(22, 62, channelDistance));
  let h = -channel + northRise + eastRise + ridge;
  const spawnDist = Math.hypot(x, z - 118);
  h = THREE.MathUtils.lerp(h, 3.1, 1 - smooth(0, 118, spawnDist));
  h += 35 * smooth(300, 560, -x) * smooth(220, 420, -z);
  h += 3 * smooth(420, 650, x);
  h = THREE.MathUtils.lerp(h, 1.2, smooth(260, 430, z) * 0.75);
  // stage 8 outer shaping (all zero inside the core valley, |x|<420 & |z|<320)
  h += 12 * (1 - smooth(40, 340, Math.hypot(x + 820, z + 540))); // frostmere peak: NW snow plateau
  h += 26 * (1 - smooth(40, 300, Math.hypot(x - 820, z + 380))); // crystal shelf east
  const steppeF = (1 - smooth(240, 580, Math.hypot(x - 780, z - 430))) * (1 - smooth(380, 700, z)); // rolling dry hills SE
  h += steppeF * 8 * (0.5 + 0.5 * Math.sin(x * 0.018) * Math.sin(z * 0.014 + 0.6));
  const lowland = smooth(60, 140, z); // outer south lowlands only; 0 in the valley, ramps from z=60 so the z=0..60 band stays walkable
  h = THREE.MathUtils.lerp(h, 1.2, lowland * (1 - smooth(300, 580, Math.hypot(x + 90, z - 620))) * 0.6); // reedmarsh: low flat wet
  h = THREE.MathUtils.lerp(h, 0.5, lowland * (1 - smooth(300, 580, Math.hypot(x + 800, z - 380))) * 0.5); // lagoon: low shore SW
  const rimE = 26 * smooth(960, 1040, Math.abs(x)), rimS = 26 * smooth(680, 760, Math.abs(z)); // enclosed mountain/forest rim
  h += Math.max(rimE, rimS);
  return h;
}
export function terrainHeight(x, z) {
  let h = smoothTerrain(x, z) + bumps(x, z);
  const majors = [
    {x: 820, z: -380}, {x: -820, z: -540}, {x: -90, z: 620},
    {x: 780, z: 430}, {x: -800, z: 380},
    {x: -118, z: -58}, {x: 128, z: -80}, {x: 2, z: -132}, {x: -235, z: 92}, {x: 225, z: 72}, {x: 0, z: 118}
  ];
  for (const p of majors) {
    const r = Math.hypot(x - p.x, z - p.z);
    h = THREE.MathUtils.lerp(h, smoothTerrain(p.x, p.z) + bumps(p.x, p.z) + 1.5, 1 - smooth(26, 60, r));
  }
  let d = Infinity;
  for (const r of ROADS) d = Math.min(d, routeDistance(x, z, r.points));
  // wider, stronger road flattening keeps the long stage-8 roads walkable (no cliff steps)
  const roadTarget = smoothTerrain(x, z)
    - THREE.MathUtils.lerp(0, (riverZ(x) - 52) * 0.5, smooth(405, 435, Math.abs(z))); // de-valley the outer road corridors
  h = THREE.MathUtils.lerp(h, roadTarget, (1 - smooth(4, 16, d)) * 0.9);
  const spawnDist = Math.hypot(x, z - 118);
  if (spawnDist < 118) h = THREE.MathUtils.lerp(h, 3.1, 1 - smooth(0, 118, spawnDist)); // keep spawn behaviour exact
  // Raise the Lagoon-Frost road's western river crossing into a dry causeway.
  // Raise-only blend: lifts the wet bed (target 4.5 > waterline 1.6) but leaves
  // the banks' natural south-north slope intact, so the road climbs it without
  // cliffs or dips, and the 50u sustained-grade window stays under 0.35.
  const crossingWeight = (1 - smooth(35, 60, Math.abs(x + 700)))
    * (1 - smooth(25, 50, Math.abs(z - riverZ(x))));
  h = h + Math.max(0, 4.5 - h) * crossingWeight;
  return h;
}
// stage 8: shallow water discs (lagoon + steppe oasis + quarry lake), cheap translucent circles.
export function buildShallowDiscs(scene) {
  const mat = new THREE.MeshBasicMaterial({ color: 0x19a6cf, transparent: true, opacity: 0.62, depthWrite: false }); // saturated blue-teal, matches the river water family
  for (const [x, z, s] of [[-800, 380, 46], [-740, 440, 30], [-860, 320, 26], [780, 330, 24], [680, 480, 18], [920, -460, 30]]) {
    const y = Math.max(0.22, terrainHeight(x, z) + 0.18);
    const disc = new THREE.Mesh(new THREE.CircleGeometry(s, 28).rotateX(-Math.PI / 2), mat);
    disc.position.set(x, y, z); disc.renderOrder = 1; scene.add(disc);
  }
  return mat;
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
  const verts = [], uvs = [], colors = [], indices = [];
  const cross = [-0.5, -0.36, 0.36, 0.5], alphas = [0, 1, 1, 0];
  for (let i = 0; i < points.length; i++) {
    const p = points[i], before = points[Math.max(0, i - 1)], after = points[Math.min(points.length - 1, i + 1)];
    const dx = after.x - before.x, dz = after.z - before.z, len = Math.hypot(dx, dz) || 1;
    const nx = -dz / len, nz = dx / len;
    for (let j = 0; j < 4; j++) {
      const x = p.x + nx * width * cross[j], z = p.z + nz * width * cross[j];
      verts.push(x, terrainHeight(x, z) + lift, z); uvs.push(i / (points.length - 1), cross[j] + 0.5);
      colors.push(1, 1, 1, alphas[j]);
    }
    if (i < points.length - 1) {
      const a = i * 4;
      for (let j = 0; j < 3; j++) { const b = a + j; indices.push(b, b + 1, b + 4, b + 1, b + 5, b + 4); }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 4));
  g.setIndex(indices); g.computeVertexNormals();
  return g;
}

// ambientCG CC0 512px color maps, paths relative to the page base (game/index.html).
function loadMap(name) {
  const map = new THREE.TextureLoader().load(`assets/textures/${name}.jpg`);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = 8;
  return map;
}
function polyLength(points) {
  let len = 0;
  for (let i = 1; i < points.length; i++) len += Math.hypot(points[i].x - points[i - 1].x, points[i].z - points[i - 1].z);
  return len;
}

export function buildTerrain(scene, assets = null) {
  sceneModelBatches._parent = scene;
  for (const r of ROADS) {
    const roadMat = new THREE.MeshStandardMaterial({ color: 0xb98a5a, roughness: 1, vertexColors: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    scene.add(new THREE.Mesh(ribbonGeometry(r.points, 8, 0.12), roadMat));
  }
  const cols = 340, rows = 250; // stage 8: max resolution for the expanded bounds (perf)
  const geo = new THREE.PlaneGeometry(WORLD_BOUNDS.maxX - WORLD_BOUNDS.minX, WORLD_BOUNDS.maxZ - WORLD_BOUNDS.minZ, cols, rows);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position, colors = [];
  const grassMap = loadMap('grass');
  // Plane UVs span 0..1 across the whole world: one grass tile per 24 world units (soft detail, not noise).
  grassMap.repeat.set((WORLD_BOUNDS.maxX - WORLD_BOUNDS.minX) / 24, (WORLD_BOUNDS.maxZ - WORLD_BOUNDS.minZ) / 24);
  // Pale zone tints: they multiply the grass map and a >1 material color, so keep them bright/cheer.
  const sand = new THREE.Color(0xe8d9ae), grass = new THREE.Color(0x9fd97e), meadow = new THREE.Color(0xb5e58e);
  const sage = new THREE.Color(0xaed69a), warmMeadow = new THREE.Color(0xd3e29a);
  const rock = new THREE.Color(0x696579), path = new THREE.Color(0xb98a5a);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i), h = terrainHeight(x, z);
    pos.setY(i, h);
    const bank = 1 - smooth(8, 14, Math.abs(z - riverZ(x)));
    const terrace = smooth(18, 36, h) * smooth(92, 175, x);
    const noise = Math.sin(x * 0.041 + Math.sin(z * 0.027)) * Math.cos(z * 0.036 - x * 0.019);
    const patch = smooth(0.3, 0.6, noise);
    let c = grass.clone().lerp(meadow, 0.28 + patch * 0.42).lerp(warmMeadow, Math.max(0, noise - 0.18) * 0.24).lerp(sage, Math.max(0, -noise) * 0.44).lerp(sand, bank * 0.7).lerp(rock, terrace * 0.82);
    if (h > 38 || (x < -200 && z < -200)) c.lerp(new THREE.Color(0xeaf4ff), 0.6); // snow NW high
    if (Math.hypot(x - 820, z + 380) < 280) c.lerp(new THREE.Color(0x8a6a4a), 0.4); // warm quarry rock east
    else if (z > 300 && x > -400 && x < 300) c.lerp(new THREE.Color(0x2f4a26), 0.5); // deep marsh green south-center
    else if (x > 520 && z > 240) c.lerp(new THREE.Color(0xd8a35a), 0.4); // steppe amber dry SE
    else if (Math.hypot(x + 800, z - 380) < 260 && z < 0) c.lerp(new THREE.Color(0xbfd9c8), 0.45); // lagoon pale sand/teal SW
    else if (x < -380 && z < -240 && h > 25) c.lerp(new THREE.Color(0xddeaff), 0.35); // frost high NW fields
    if (Math.abs(x) > 960 || Math.abs(z) > 680) c.lerp(new THREE.Color(0x2d4f2d), 0.45); // forest-dark rim
    else if (Math.hypot(x + 118, z + 58) < 180) c.lerp(new THREE.Color(0x2d4f2d), 0.3);
      const d = Math.min(routeDistance(x, z, LOW_CAUSEWAY_ROUTE), routeDistance(x, z, HIGH_TERRACE_ROUTE));
    c.lerp(new THREE.Color(0x7a5f45), (1 - smooth(2.6, 7.5, d)) * 0.55);
    c.lerp(new THREE.Color(0xc49a68), (1 - smooth(0.8, 3.2, d)) * 0.5);
    colors.push(c.r, c.g, c.b);
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3)); pos.needsUpdate = true; geo.computeVertexNormals();
  buildShallowDiscs(scene);
  // Bright map-tint (values >1 compensate the dark photographic grass map x vertex colors); if the texture loads slowly or fails, terrain still renders light.
  const groundMat = new THREE.MeshStandardMaterial({ vertexColors: true, map: grassMap, color: new THREE.Color(1.55, 1.6, 1.45), roughness: 1, metalness: 0 });
  const ground = new THREE.Mesh(geo, groundMat);
  ground.receiveShadow = true; scene.add(ground);
  scatterNature(scene, assets);
  return ground;
}

// Living water: procedural canvas textures (no external files), two scrolling streak
// layers, flowing bank foam, fresnel/flood tint via onBeforeCompile (fog & lights stay
// consistent because the base mesh remains a MeshStandardMaterial).
function makeCanvasTexture(draw) {
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = 128;
  draw(canvas.getContext('2d'));
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}
function drawStreaks(g, seed, rows, alpha) {
  g.fillStyle = '#000'; g.fillRect(0, 0, 128, 128);
  const rnd = seeded(seed);
  g.fillStyle = '#fff';
  for (let i = 0; i < rows; i++) {
    const x = rnd() * 128, y = rnd() * 128, len = 14 + rnd() * 60, th = 1 + rnd() * 2;
    g.globalAlpha = alpha * (0.4 + rnd() * 0.6);
    for (const xx of [x, x - 128, x + 128]) { g.fillRect(xx - len, y, len, th); g.fillRect(xx, y, len, th); } // x-wrap so scrolling tiles seamlessly
  }
  g.globalAlpha = 1;
}
function drawFoamSpeckles(g, seed) {
  g.fillStyle = '#4d4d4d'; g.fillRect(0, 0, 128, 128); // dim base keeps the ribbon visible between speckles
  const rnd = seeded(seed);
  g.fillStyle = '#fff';
  for (let i = 0; i < 140; i++) {
    const x = rnd() * 128, y = rnd() * 128, r = 1 + rnd() * 2.6;
    g.globalAlpha = 0.35 + rnd() * 0.55;
    for (const [xx, yy] of [[x, y], [x - 128, y], [x + 128, y], [x, y - 128], [x, y + 128]]) {
      g.beginPath(); g.arc(xx, yy, r, 0, Math.PI * 2); g.fill();
    }
  }
  g.globalAlpha = 1;
}
let waterAnim = null;
// Scene-level InstancedMesh batches: registry is filled during scatter/routes and flushed
// after each phase. Placements use the exact same opts objects placeModel took.
const sceneModelBatches = new Map();
function registerSceneModel(key, p, opts = {}) {
  const id = key + '|' + (opts.tint || 0) + '|' + (opts.shadow !== false ? 1 : 0);
  if (!sceneModelBatches.has(id)) sceneModelBatches.set(id, { key, opts: { tint: opts.tint, shadow: opts.shadow }, placements: [] });
  sceneModelBatches.get(id).placements.push(p);
}
function flushSceneModelBatches(assets) {
  for (const b of sceneModelBatches.values()) {
    if (!placeModelBatch(assets, b.key, sceneModelBatches._parent, b.placements, b.opts)) {
      for (const p of b.placements) placeModel(assets, b.key, sceneModelBatches._parent, p, b.opts); // model missing: keep old behaviour
    }
  }
  sceneModelBatches.clear();
}

export function buildWater(scene) {
  // channel tessellation: 180 segments over 2080u span = 11.6u spacing (Gerstner crests invisible);
  // 694 segments = 3.0u spacing so per-vertex displacement reads as a surface
  const points = [];
  for (let i = 0; i <= 694; i++) {
    const x = WORLD_BOUNDS.minX + (WORLD_BOUNDS.maxX - WORLD_BOUNDS.minX) * i / 694;
    points.push({ x, z: riverZ(x) });
  }
  const offsets = [-24, -16, -8, 0, 8, 16, 24];
  const verts = [], uvs = [], indices = [], alphas = [];
  for (let i = 0; i < points.length; i++) {
    const p = points[i], before = points[Math.max(0, i - 1)], after = points[Math.min(points.length - 1, i + 1)];
    const dx = after.x - before.x, dz = after.z - before.z, len = Math.hypot(dx, dz) || 1;
    const nx = -dz / len, nz = dx / len;
    for (const offset of offsets) {
      const x = p.x + nx * offset, z = p.z + nz * offset;
      const h = terrainHeight(x, z);
      verts.push(x, 0.42, z); uvs.push(i / (points.length - 1), offset / 48 + 0.5);
      const a = clamp((2.6 - h) / 1.7, 0, 1);
      alphas.push(a * a * (3 - 2 * a));
    }
  }
  for (let i = 0; i < points.length - 1; i++) {
    for (let j = 0; j < offsets.length - 1; j++) {
      const a = i * offsets.length + j, b = a + 1, c = a + offsets.length, d = c + 1;
      indices.push(a, b, c, b, d, c);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setAttribute('aAlpha', new THREE.Float32BufferAttribute(alphas, 1));
  geo.setIndex(indices); geo.computeVertexNormals();

  // Gerstner displacement shader: aAlpha keeps stage14 center alpha (effective 0.96 at channel bed,
  // >= 0.85 floor), EDGE_FADE softens the bank edges via uv.y just like the old smoothstep pair
  const mat = makeWaterShaderMaterial({ opacity: 0.96, useAlphaAttr: true, edgeFade: true });
  const uFlood = { value: 0 }; // placeholder: updateWater still assigns uFlood.value, now a no-op for the base mesh
  const water = new THREE.Mesh(geo, mat); water.receiveShadow = true; scene.add(water);
  
  const layers = [];
  const addStreakLayer = (draw, repeatX, color, opacity, y) => {
    const tex = makeCanvasTexture(draw);
    tex.repeat.set(repeatX, 1);
    const m = new THREE.MeshStandardMaterial({ color, alphaMap: tex, transparent: true, opacity, depthWrite: false, roughness: 0.12, metalness: 0, side: THREE.DoubleSide });
    m.customProgramCacheKey = () => 'water-streak-' + color;
    m.onBeforeCompile = shader => {
      shader.vertexShader = 'attribute float aAlpha;\nvarying float vWaterAlpha;\n' + shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vWaterAlpha = aAlpha;');
      shader.fragmentShader = 'varying float vWaterAlpha;\n' + shader.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.a *= mix(0.9, 1.0, vWaterAlpha);');
    };
    const mesh = new THREE.Mesh(geo.clone(), m);
    mesh.position.y = y; mesh.renderOrder = 2; water.add(mesh);
    layers.push({ tex, m, base: new THREE.Color(color) });
  };
  // half-opacity streaks: Gerstner crests + ripple grad now carry most of the motion
  addStreakLayer(g => drawStreaks(g, 0x9e5, 26, 0.5), 18, 0xcdeef0, 0.08, 0.02);
  addStreakLayer(g => drawStreaks(g, 0x51c, 52, 0.35), 44, 0xb8dde8, 0.06, 0.045);
  
  const lanePoints = [];
  for (let x = WORLD_BOUNDS.minX; x <= WORLD_BOUNDS.maxX; x += 20) lanePoints.push({ x, z: riverZ(x) + 18 });
  const laneGeo = ribbonGeometry(lanePoints, 7, 0);
  const lane = new THREE.Mesh(laneGeo, new THREE.MeshStandardMaterial({ color: 0x41e8ff, emissive: 0x0f6d80, emissiveIntensity: 0.5, roughness: 0.25, transparent: true, opacity: 0.32, depthWrite: false, side: THREE.DoubleSide }));
  lane.renderOrder = 1; scene.add(lane);
  
  const texFoam = makeCanvasTexture(g => drawFoamSpeckles(g, 0xf01));
  texFoam.repeat.set(32, 1);
  const foamMats = [];
  for (const edge of [-1, 1]) {
    const bankPoints = points.map(p => ({ x: p.x, z: p.z + edge * 17 }));
    const foamMat = new THREE.MeshStandardMaterial({ color: 0xf0ede4, alphaMap: texFoam, roughness: 0.82, transparent: true, opacity: 0.34, side: THREE.DoubleSide });
    const foam = new THREE.Mesh(ribbonGeometry(bankPoints, 2.2, 0.22), foamMat);
    foam.renderOrder = 1; scene.add(foam); foamMats.push(foamMat);
  }
  const sparkleGeos = [];
  for (let i = 0; i < 56; i++) {
    const x = -920 + i * 34, z = riverZ(x) + ((i % 3) - 1) * 7;
    sparkleGeos.push(ribbonGeometry([{ x, z }, { x: x + 7 + (i % 4) * 2, z: riverZ(x + 7) + ((i % 3) - 1) * 7 }], 0.9 + (i % 3) * 0.35, 0.48));
  }
  const sparkle = new THREE.MeshStandardMaterial({ color: 0xa5e8f5, emissive: 0x35c8e8, emissiveIntensity: 0.45, transparent: true, opacity: 0.30, roughness: 0.2, side: THREE.DoubleSide });
  scene.add(new THREE.Mesh(mergeGeometries(sparkleGeos), sparkle));
  waterAnim = { uFlood, layers, texFoam, foamMats };
  return water;
}

// Per-frame water animation; called from main.js animate. flood = tide.level (0..1).
export function updateWater(t, flood = 0) {
  if (!waterAnim) return;
  const { uFlood, layers, texFoam, foamMats } = waterAnim;
  uFlood.value = flood;
  layers[0].tex.offset.x = (t * 0.0062) % 1;                    // broad streaks drift one way
  layers[1].tex.offset.x = ((-t * 0.0115) % 1 + 1) % 1;         // fine streaks counter-drift
  texFoam.offset.x = (t * 0.014) % 1;                            // foam flows along the banks
  for (const layer of layers) layer.m.color.copy(layer.base).multiplyScalar(1 - 0.3 * flood);
  foamMats.forEach((m, i) => { m.opacity = 0.34 + 0.06 * Math.sin(t * 1.35 + i * 1.9); });
}

function lanternPost(scene, x, z, scale = 1, assets = null) {
  if (assets && assets.models.has('fantasy/lantern')) {
    const y = terrainHeight(x, z);
    registerSceneModel('fantasy/lantern', { x, y, z, height: 4.6 * scale });
    const glow = new THREE.Mesh(new THREE.OctahedronGeometry(0.3 * scale, 1), new THREE.MeshStandardMaterial({ color: 0xffc16b, emissive: 0xff9c3c, emissiveIntensity: 1.8, roughness: 0.35 }));
    glow.position.set(x, y + 4.35 * scale, z);
    glow.userData.glow = true;
    scene.add(glow);
    return;
  }
  const wood = material(0x60432d), brass = material(0xb67b43), glowMat = new THREE.MeshStandardMaterial({ color: 0xffc16b, emissive: 0xff9c3c, emissiveIntensity: 1.8, roughness: 0.35 });
  const y = terrainHeight(x, z);
  addMesh(scene, new THREE.CylinderGeometry(0.18, 0.26, 2.2, 7), wood, x, y + 1.1 * scale, z, scale, scale, scale);
  addMesh(scene, new THREE.CylinderGeometry(0.34, 0.28, 0.13, 8), brass, x, y + 2.12 * scale, z, scale, scale, scale);
  const lamp = addMesh(scene, new THREE.OctahedronGeometry(0.34, 1), glowMat, x, y + 2.52 * scale, z, scale, scale, scale);
  lamp.userData.glow = true;
}

export function buildRoutes(scene, assets = null) {
  sceneModelBatches._parent = scene;
  const stoneColors = [0xbfae8e, 0xcbb995, 0xb2a184].map(c => material(c));
  const stoneGeo = new THREE.CylinderGeometry(1, 1, 0.2, 7);
  const lowTrailPoints = [];
  for (let i = 0; i < LOW_CAUSEWAY_ROUTE.length - 1; i++) {
    const a = LOW_CAUSEWAY_ROUTE[i], b = LOW_CAUSEWAY_ROUTE[i + 1], steps = Math.max(2, Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 7));
    for (let j = 0; j < steps; j++) { const t = j / steps; lowTrailPoints.push({ x: THREE.MathUtils.lerp(a.x, b.x, t), z: THREE.MathUtils.lerp(a.z, b.z, t) }); }
  }
  lowTrailPoints.push(LOW_CAUSEWAY_ROUTE.at(-1));
  // Gravel causeway: lightest route — pale tint, ~13-unit square tiles along the ribbon.
  const fs = flagstone();
  const gravelMap = fs.map.clone(), gravelNormal = fs.normalMap.clone(), gravelRough = fs.roughnessMap.clone();
  for (const m of [gravelMap, gravelNormal, gravelRough]) { m.repeat.set(polyLength(lowTrailPoints) / 10, 5.5 / 10); m.needsUpdate = true; }
  const gravelMat = new THREE.MeshStandardMaterial({ map: gravelMap, normalMap: gravelNormal, roughnessMap: gravelRough, color: 0xe6d0a8, normalScale: new THREE.Vector2(1.3, 1.3), roughness: 1, metalness: 0, transparent: true, vertexColors: true, depthWrite: false });
  scene.add(new THREE.Mesh(ribbonGeometry(lowTrailPoints, 5.5, 0.14), gravelMat));
  LOW_CAUSEWAY_ROUTE.forEach((p, i) => {
    const y = terrainHeight(p.x, p.z);
    const r = 3.9 + (i % 3) * 0.35;
    const deckY = Math.max(y, 0.55);
    addMesh(scene, stoneGeo, stoneColors[i % stoneColors.length], p.x, deckY - 0.04, p.z, r, 0.55, r * (0.92 + (i % 2) * 0.12), (i * 0.63) % 2);
    if (i % 2 === 0) addMesh(scene, stoneGeo, stoneColors[(i + 1) % 3], p.x + 3.6, deckY - 0.04, p.z + 1.2, 1.8, 0.45, 1.35, i * 0.4);
    if (i === 1) lanternPost(scene, p.x - 4.7, p.z + 1.5, 0.78, assets);
  });
  lanternPost(scene, -52, 50, 0.9, assets); lanternPost(scene, -38, 54, 0.9, assets);
  for (let i = 0; i < 20; i++) {
    const t = i / 19, x = THREE.MathUtils.lerp(-69, -31, t), z = riverZ(x) + 4 * Math.sin(t * Math.PI * 2);
    addMesh(scene, new THREE.CylinderGeometry(1, 1, 0.24, 7), stoneColors[i % stoneColors.length], x, 0.55, z, 2.65, 0.7, 2.4, i * 0.47);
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
  // Stepped terrace ribbon: wider grass-blend band under a narrower raised tan center (dirt-mapped).
  const terraceLen = polyLength(trailPoints);
  const terraceDirtMap = loadMap('dirt');
  terraceDirtMap.repeat.set(terraceLen / 18, 7.6 / 18);
  const terraceDirtMat = new THREE.MeshStandardMaterial({ map: terraceDirtMap, color: new THREE.Color(1.1, 0.9, 0.65), roughness: 1, metalness: 0, transparent: true, vertexColors: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
  scene.add(new THREE.Mesh(ribbonGeometry(trailPoints, 7.6, 0.12), terraceDirtMat));

  const dirtMap = loadMap('dirt');
  dirtMap.repeat.set(terraceLen / 11, 5.2 / 11);
  const dirtMat = new THREE.MeshStandardMaterial({ map: dirtMap, color: new THREE.Color(1.45, 1.22, 0.9), roughness: 1, transparent: true, vertexColors: true, depthWrite: false });
  scene.add(new THREE.Mesh(ribbonGeometry(trailPoints, 5.2, 0.34), dirtMat));
  HIGH_TERRACE_ROUTE.forEach((p, i) => { if (i % 3 === 0) lanternPost(scene, p.x - 5, p.z + 1, 0.78, assets); });

  // Raised timber bridge spans the river at the terrace fork.
  const bridge = { x: 55, z: 52 }, deckY = 3.35;
  const plankMats = [material(0xa97a4c), material(0x96683e), material(0x7f5834)], bridgeRail = material(0xc9a06b);
  for (let i = -8; i <= 8; i++) {
    const z = bridge.z + i * 2.8;
    addMesh(scene, new THREE.BoxGeometry(7.2, 0.28, 2.72), plankMats[(i + 24) % plankMats.length], bridge.x, deckY, z);
    if (i % 3 === 0) for (const side of [-1, 1]) {
      addMesh(scene, new THREE.BoxGeometry(0.42, 1.4, 0.42), bridgeRail, bridge.x + side * 3.2, deckY + 0.78, z);
    }
  }
  for (const side of [-1, 1]) addMesh(scene, new THREE.BoxGeometry(0.36, 0.34, 48), bridgeRail, bridge.x + side * 3.2, deckY + 0.86, bridge.z);
  if (assets) {
    for (const z of [34, 44, 54, 64, 74]) for (const side of [-1, 1]) placeModel(assets, 'nature/bridge_side_wood', scene, { x: bridge.x + side * 3.5, y: -0.35, z, height: 3.9, tint: 0xb98a5e, ry: Math.PI / 2 });
    for (const z of [36, 46, 56, 66]) for (const side of [-1, 1]) registerSceneModel('fantasy/fence', { x: bridge.x + side * 3.6, y: deckY + 0.14, z, height: 2.3, ry: Math.PI / 2 });
  }
  lanternPost(scene, bridge.x - 6, bridge.z - 24, 0.85, assets); lanternPost(scene, bridge.x + 6, bridge.z + 24, 0.85, assets);
  flushSceneModelBatches(assets);
}

function scatterNature(scene, assets) {
  const rand = seeded();
  const rockSpots = [];
  const rockStyle = (x, z) => {
    if (Math.abs(z - riverZ(x)) < 60) return { mat: 'wet', tint: 0x6f6a63 };
    if (x > 480 && z < -160) return { mat: 'rock', tint: 0x5d5560 };
    if (z < -300) return { mat: 'snow', tint: 0xdfe8ee };
    if (x > 420 && z > 180) return { mat: 'rock', tint: 0xb09472 };
    if (z > 300) return { mat: 'rock', tint: 0x7d8a6d };
    return { mat: 'rock', tint: 0x988b79 };
  };
  const addRockSpot = (x, z, s, extra = {}) => rockSpots.push({ x, z, s, ...rockStyle(x, z), cluster: true, ...extra });
  const cliffCandidates = [
    [-520,-360,7],[-640,-450,8],[-700,-300,6],
    [640,-300,7],[700,-470,8],[960,-300,7],[900,-520,8],
    [560,300,6],[660,560,8],[920,560,7],
    [-620,300,7],[-940,470,8],[-260,520,6],[80,660,7],
    [150,-20,5],[152,-60,4],
    [-160,riverZ(-160)+26,4, 'wet'],[300,riverZ(300)-28,5,'wet'],[-420,riverZ(-420)+24,4,'wet']
  ];
  const safeCliffs = [];
  for (const [x, z, s, matOverride] of cliffCandidates) {
    const majorClear = [{x:820,z:-380},{x:-820,z:-540},{x:-90,z:620},{x:780,z:430},{x:-800,z:380},{x:-118,z:-58},{x:128,z:-80},{x:2,z:-132},{x:-235,z:92},{x:225,z:72},{x:0,z:118}]
      .every(p => Math.hypot(x - p.x, z - p.z) >= 40);
    const roadsClear = ROADS.every(r => routeDistance(x, z, r.points) > 16);
    const localRouteClear = routeDistance(x, z, LOW_CAUSEWAY_ROUTE) > 16 && routeDistance(x, z, HIGH_TERRACE_ROUTE) > 16;
    if (!majorClear || !roadsClear || !localRouteClear) continue;
    const spot = { x, z, s, ...rockStyle(x, z), cluster: true };
    if (matOverride === 'wet') Object.assign(spot, { mat: 'wet', tint: 0x6f6a63 });
    safeCliffs.push(spot);
  }
  rockSpots.push(...safeCliffs);
  if (assets) {
    // GLB models remain for vegetation; rocks use shared faceted procedural boulder instances.
    let placed = 0;
    const put = (key, p) => { registerSceneModel(key, p, { tint: p.tint, shadow: p.shadow }); placed++; };
    const fieldExcluded = (x, z) =>
      Math.abs(z - riverZ(x)) < 28 || Math.hypot(x, z - 118) < 32 || (z > -240 && z < 210 && Math.abs(x) < 112) ||
      routeDistance(x, z, LOW_CAUSEWAY_ROUTE) < 26 || routeDistance(x, z, HIGH_TERRACE_ROUTE) < 26;
    for (let i = 0; i < 120; i++) {
      const x = -435 + rand() * 870, z = -285 + rand() * 570;
      if (fieldExcluded(x, z)) continue;
      const y = terrainHeight(x, z) - 0.15;
      if (i % 3 === 0) addRockSpot(x, z, (1.6 + rand() * 3.2) * 0.55, { ry: rand() * Math.PI * 2 });
      else if (i % 5 === 2) put('nature/plant_bush', { x, y, z, height: 2.2 + rand() * 1.2, ry: rand() * Math.PI * 2, shadow: false, tint: 0x8a6a44 });
      else put('nature/grass_large', { x, y, z, height: 2.0 + rand() * 1.4, ry: rand() * Math.PI * 2, shadow: false, tint: 0x9a6f42 });
    }
    // stage 8: outer-field scatter via the same instanced batches (bushes stay <=3.6)
    const zones = [
      { x0: -700, x1: -420, z0: -240, z1: -160 }, // north field (frost approach)
      { x0: 480, x1: 940, z0: 180, z1: 700 }, // steppe hills
      { x0: -940, x1: -480, z0: 180, z1: 700 }, // lagoon shore
      { x0: -300, x1: 260, z0: 240, z1: 700 }, // south field toward reedmarsh
    ];
    for (let i = 0; i < 45; i++) {
      const zone = zones[i % zones.length];
      const x = zone.x0 + rand() * (zone.x1 - zone.x0), z = zone.z0 + rand() * (zone.z1 - zone.z0);
      if (fieldExcluded(x, z)) continue;
      const y = terrainHeight(x, z) - 0.15;
      if (i % 3 === 0) addRockSpot(x, z, (1.6 + rand() * 2.6) * 0.55, { ry: rand() * Math.PI * 2 });
      else if (i % 5 === 2) put('nature/plant_bush', { x, y, z, height: 2.2 + rand() * 1.2, ry: rand() * Math.PI * 2, shadow: false, tint: 0x8a6a44 });
      else put('nature/grass_large', { x, y, z, height: 2.0 + rand() * 1.2, ry: rand() * Math.PI * 2, shadow: false, tint: 0x9a6f42 });
    }
    const routes = [LOW_CAUSEWAY_ROUTE, HIGH_TERRACE_ROUTE];
    for (let i = 0; i < 90; i++) {
      const route = routes[i % routes.length], index = Math.floor(rand() * (route.length - 1)), a = route[index], b = route[index + 1], t = rand();
      const dx = b.x - a.x, dz = b.z - a.z, len = Math.hypot(dx, dz) || 1, side = rand() < 0.5 ? -1 : 1, offset = side * (8 + rand() * 13);
      const x = a.x + dx * t + dz / len * offset, z = a.z + dz * t - dx / len * offset, y = terrainHeight(x, z) - 0.15;
      put('nature/grass_large', { x, y, z, height: 1.7 + rand() * 1.1, ry: rand() * Math.PI * 2, shadow: false, tint: 0x9a6f42 });
      if (i % 3 === 0) put((i / 3) % 2 === 0 ? 'nature/flower_redA' : 'nature/flower_yellowA', { x, y, z, height: 1.5, ry: rand() * Math.PI * 2 });
      if (i % 9 === 0) put('nature/mushroom_red', { x, y, z, height: 1.3, ry: rand() * Math.PI * 2 });
    }
    for (let i = 0; i < 46; i++) {
      const a = rand() * Math.PI * 2, r = 7 + rand() * 32, x = Math.cos(a) * r, z = 118 + Math.sin(a) * r, y = terrainHeight(x, z) - 0.15;
      put('nature/grass_large', { x, y, z, height: 1.8 + rand(), ry: rand() * Math.PI * 2, shadow: false, tint: 0x9a6f42 });
      if (i % 4 === 0) put((i / 4) % 2 === 0 ? 'nature/flower_redA' : 'nature/flower_yellowA', { x, y, z, height: 1.5, ry: rand() * Math.PI * 2 });
      if (i % 11 === 0) put('nature/plant_bush', { x, y, z, height: 2.4, ry: rand() * Math.PI * 2, shadow: false, tint: 0x8a6a44 });
    }
    for (let i = 0; i < 90; i++) {
      const x = -960 + rand() * 1920, z = riverZ(x) + (rand() < 0.5 ? -1 : 1) * (20 + rand() * 15);
      if (z < -140 || z > 140) continue; // keep the wide river grass band off the marsh/lagoon lowlands
      put('nature/grass_large', { x, y: terrainHeight(x, z) - 0.15, z, height: 2.6 + rand() * 1.6, ry: rand() * 0.3, tint: 0x9a6f42, shadow: false });
    }
    for (let i = 0; i < 18; i++) {
      const x = -435 + rand() * 870, z = -285 + rand() * 570;
      if (fieldExcluded(x, z)) continue;
      const y = terrainHeight(x, z) - 0.15;
      put(i % 2 === 0 ? 'nature/stump_round' : 'nature/log', { x, y, z, height: i % 2 === 0 ? 2.2 : 1.8, ry: rand() * Math.PI * 2 });
    }
    scatterTreeBelts(rand);
    console.info('[terrain] model scatter placements:', placed, '/ 484 attempts, instanced in', sceneModelBatches.size, 'draw calls');
    buildBoulders(scene, rockSpots, terrainHeight);
    flushSceneModelBatches(assets);
    addTreeBaseInstances(scene);
    addGrassTufts(scene, rand, collectTreeBaseSlots());
    return;
  }
  const reedMat = material(PALETTE.reed), grassMats = [material(0x1c4d1e), material(0x245c22), material(0x173f1a)];
  for (let i = 0; i < 170; i++) {
    const x = -700 + rand() * 1400, z = -420 + rand() * 840; // stage 8: wider field, stays off the mountain rims
    if (Math.abs(z - riverZ(x)) < 28 || Math.hypot(x, z - 118) < 32 || (z > -240 && z < 210 && Math.abs(x) < 112)) continue;
    if (routeDistance(x, z, LOW_CAUSEWAY_ROUTE) < 26 || routeDistance(x, z, HIGH_TERRACE_ROUTE) < 26) continue;
    const y = terrainHeight(x, z), s = 0.45 + rand() * 2.1;
    if (i % 3 === 0) {
      addRockSpot(x, z, s, { cluster: true, ry: rand() * Math.PI * 2 });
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
    const x = -900 + rand() * 1800, z = riverZ(x) + (rand() < 0.5 ? -1 : 1) * (20 + rand() * 15);
    if (z < -140 || z > 140) continue; // stage 8: reeds hug the wide river, off the lowlands
    const y = terrainHeight(x, z), n = 3 + Math.floor(rand() * 4);
    for (let k = 0; k < n; k++) {
      const rx = x + (rand() - 0.5) * 5, rz = z + (rand() - 0.5) * 5, h = 1.2 + rand() * 2.5;
      addScatter(scene, new THREE.ConeGeometry(0.2 + rand() * 0.14, h, 5), reedMat, rx, terrainHeight(rx, rz) + h / 2, rz, 1, 1, 1, rand() * 0.3);
    }
  }
  buildBoulders(scene, rockSpots, terrainHeight);
  addGrassTufts(scene, rand);
}

// Tree ground-contact: deterministic belts of trees (keys/tints follow the continent's tree
// scatter, positions offset so the layers interleave). Trees are instanced batches like the
// rest of the scatter; treeBasePlacements keeps position+scale alive so the contact detail
// (addTreeBaseInstances: root flare, soil mound, 2 stones) and the grass-collar tufts can be
// stacked on top after flushSceneModelBatches clears the registry.
const treeBasePlacements = [];
function scatterTreeBelts(rand) {
  const belts = [
    { x: -118, z: -58, r0: 60, r1: 130, n: 48, key: 'nature/tree_oak', tint: 0x657b3d, h: 10 }, // Bellwood ring
    { x: -820, z: -540, r0: 50, r1: 160, n: 34, key: 'nature/tree_pineTallA_detailed', tint: 0xc2d4d8, h: 24 }, // Frostmere pines
    { x: 780, z: 430, r0: 40, r1: 160, n: 32, key: 'nature/tree_tall', tint: 0xa9904e, h: 22 }, // Sunspire steppe edge
    { x: -800, z: 380, r0: 40, r1: 130, n: 28, key: 'nature/tree_default', tint: 0x6e9189, h: 10 }, // lagoon shore
  ];
  const majors = [{x:820,z:-380},{x:-820,z:-540},{x:-90,z:620},{x:780,z:430},{x:-800,z:380},{x:-118,z:-58},{x:128,z:-80},{x:2,z:-132},{x:-235,z:92},{x:225,z:72},{x:0,z:118}];
  const frac = v => ((v % 1) + 1) % 1;
  let planted = 0;
  for (const belt of belts) {
    let tries = 0;
    while (planted < belt.n && tries++ < belt.n * 12) {
      const a = rand() * Math.PI * 2, r = belt.r0 + rand() * (belt.r1 - belt.r0);
      const x = belt.x + Math.cos(a) * r, z = belt.z + Math.sin(a) * r;
      let clear = Math.hypot(x, z - 118) > 36 && Math.abs(z - riverZ(x)) > 22;
      for (const m of majors) { if (Math.hypot(x - m.x, z - m.z) < 46) { clear = false; break; } }
      if (clear && (routeDistance(x, z, LOW_CAUSEWAY_ROUTE) < 20 || routeDistance(x, z, HIGH_TERRACE_ROUTE) < 20)) clear = false;
      if (clear && (Math.abs(terrainHeight(x + 4, z) - terrainHeight(x - 4, z)) > 7 || Math.abs(terrainHeight(x, z + 4) - terrainHeight(x, z - 4)) > 7)) clear = false;
      if (!clear) continue;
      const p = { x, y: terrainHeight(x, z) - 0.3, z, height: belt.h + rand() * 7, ry: rand() * Math.PI * 2, tint: belt.tint };
      registerSceneModel(belt.key, p, { tint: belt.tint });
      treeBasePlacements.push(p);
      planted++;
    }
  }
  console.info('[terrain] tree-base scatter:', treeBasePlacements.length, 'placements (4 tree batches)');
}

// One InstancedMesh per contact layer = 4 draw calls total, all world-wide so frustumCulled
// is off; main.js's distance-cull collector skips InstancedMeshes entirely, so none of
// these (nor the tree batches) are ever wrongly culled by it.
function addTreeBaseInstances(scene) {
  const n = treeBasePlacements.length;
  if (!n) return;
  const flareMat = material(0x6b4a32), moundMat = material(0x3a2c20, 1), stoneMat = material(0x9a958c, 0.9);
  const flareGeo = new THREE.ConeGeometry(1, 1, 8).scale(1.7, 0.9, 1.7); // radius ~1.7 x height ~0.9 flare cone
  const moundGeo = new THREE.SphereGeometry(2.7, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.16, 1);
  const stoneGeo = new THREE.DodecahedronGeometry(0.75, 0);
  const frac = v => ((v % 1) + 1) % 1;
  const dummy = new THREE.Object3D();
  const addIM = (name, geo, mat, fill) => {
    const im = new THREE.InstancedMesh(geo, mat, n);
    im.name = name;
    treeBasePlacements.forEach((p, i) => { fill(p, dummy); im.setMatrixAt(i, dummy.matrix); });
    im.instanceMatrix.needsUpdate = true;
    im.castShadow = false; im.frustumCulled = false;
    scene.add(im);
  };
  addIM('tree-base-flare', flareGeo, flareMat, (p, d) => {
    const j = 0.85 + 0.3 * frac(p.x * 13.7 + p.z * 7.1); // scale jitter, sunk 0.15 below the trunk seat
    d.position.set(p.x, p.y + 0.15, p.z); d.rotation.set(0, p.ry, 0); d.scale.set(j, j, j);
  });
  addIM('tree-base-mound', moundGeo, moundMat, (p, d) => {
    d.position.set(p.x, p.y + 0.34, p.z); d.rotation.set(0, p.ry, 0); d.scale.set(1, 1, 1); // terrain + 0.04
  });
  const stone = (k) => (p, d) => {
    const a = p.ry + k * Math.PI + frac(p.x * 3.1 + p.z * 5.7 + k * 4.3) * Math.PI * 0.6;
    const r = 1.8 + frac(p.x * 9.3 + p.z * 4.1 + k * 2.7) * 1.0, s = 0.55 + 0.4 * frac(p.x * 6.1 + p.z * 8.9 + k);
    const sx = p.x + Math.cos(a) * r, sz = p.z + Math.sin(a) * r;
    d.position.set(sx, terrainHeight(sx, sz) + 0.08, sz);
    d.rotation.set(0.15, a + k, 0.1); d.scale.set(s, s * 0.6, s * 1.1);
  };
  addIM('tree-base-stoneA', stoneGeo, stoneMat, stone(0));
  addIM('tree-base-stoneB', stoneGeo, stoneMat, stone(1));
  console.info('[terrain] tree-base instances:', n, 'trees x 4 contact layers');
}
// Grass collar: 3 extra tuft slots ringed at radius ~3.2 around each tree base, folded into
// the existing wind-animated tuft InstancedMeshes (no new draw calls).
function collectTreeBaseSlots() {
  const out = [];
  for (const p of treeBasePlacements) {
    for (let k = 0; k < 3; k++) {
      const a = p.ry + k * (Math.PI * 2 / 3) + 0.4;
      out.push([p.x + Math.cos(a) * 3.2, p.z + Math.sin(a) * 3.2, 0.5 + (p.ry + k) % 0.5, 1]);
    }
  }
  return out;
}

// Instanced grass tufts: one blade geometry, three InstancedMeshes (one per green material)
// = 3 draw calls for ~1500 blades. Excluded from route ribbons, water, the spawn/market
// plaza and the causeway by the same distance rules the model scatter uses.
const grassWindTime = { value: 0 };
export function updateGrassWind(t) { grassWindTime.value = t; }
function makeTuftMaterial(color, idx) {
  const m = new THREE.MeshStandardMaterial({ color, roughness: 0.92 });
  m.customProgramCacheKey = () => 'grassWind-' + idx;
  m.onBeforeCompile = shader => {
    shader.uniforms.uGrassTime = grassWindTime; // shared time uniform, driven from main.js animate
    shader.vertexShader = 'uniform float uGrassTime;\n' + shader.vertexShader.replace(
      '#include <project_vertex>', `
vec4 mvPosition = vec4( transformed, 1.0 );
#ifdef USE_INSTANCING
	mvPosition = instanceMatrix * mvPosition;
#endif
	{
		float gwLift = smoothstep( 0.05, 0.95, transformed.y ); // local blade height: base pinned, tip full sway
		float gwPhase = mvPosition.x * 0.35 + mvPosition.z * 0.27; // phase from instance world position
		mvPosition.x += sin( uGrassTime * 1.6 + gwPhase ) * 0.09 * gwLift;
		mvPosition.z += cos( uGrassTime * 1.25 + gwPhase ) * 0.065 * gwLift;
	}
mvPosition = modelViewMatrix * mvPosition;
gl_Position = projectionMatrix * mvPosition;`);
  };
  return m;
}
function addGrassTufts(scene, rand, extraSlots = []) {
  const bladeGeo = new THREE.ConeGeometry(0.32, 1, 4, 1);
  bladeGeo.translate(0, 0.5, 0); // base at y=0 so wind lift weights the blade tip, not the root
  const mats = [makeTuftMaterial(0x1c4d1e, 0), makeTuftMaterial(0x245c22, 1), makeTuftMaterial(0x173f1a, 2)]; // existing darkened greens, keep variation
  const tuftExcluded = (x, z) =>
    Math.abs(z - riverZ(x)) < 28 || Math.hypot(x, z - 118) < 32 ||
    routeDistance(x, z, LOW_CAUSEWAY_ROUTE) < 12 || routeDistance(x, z, HIGH_TERRACE_ROUTE) < 12;
  const slots = [];
  const routes = [LOW_CAUSEWAY_ROUTE, HIGH_TERRACE_ROUTE];
  for (let i = 0; i < 1150; i++) { // corridor bands hugging both routes, off the ribbons
    const route = routes[i % routes.length], idx = Math.floor(rand() * (route.length - 1)), a = route[idx], b = route[idx + 1], t = rand();
    const dx = b.x - a.x, dz = b.z - a.z, len = Math.hypot(dx, dz) || 1, side = rand() < 0.5 ? -1 : 1, off = side * (13 + rand() * 13);
    const x = a.x + dx * t + dz / len * off, z = a.z + dz * t - dx / len * off;
    if (tuftExcluded(x, z)) continue;
    slots.push([x, z, 0.7 + rand() * 0.9, 1 + Math.floor(rand() * 2)]);
  }
  for (let i = 0; i < 620; i++) { // ring around spawn/plaza (plaza interior excluded)
    const a = rand() * Math.PI * 2, r = 34 + rand() * 36, x = Math.cos(a) * r, z = 118 + Math.sin(a) * r;
    if (tuftExcluded(x, z)) continue;
    slots.push([x, z, 0.7 + rand() * 0.9, 1 + Math.floor(rand() * 2)]);
  }
  for (let i = 0; i < 240; i++) { // ring around the Ember Market landmark
    const a = rand() * Math.PI * 2, r = 8 + rand() * 18, x = 225 + Math.cos(a) * r, z = 72 + Math.sin(a) * r;
    if (tuftExcluded(x, z)) continue;
    slots.push([x, z, 0.7 + rand() * 0.9, 1 + Math.floor(rand() * 2)]);
  }
  for (const [x, z, h, n] of extraSlots) slots.push([x, z, h, n]); // tree-base grass-collar tufts
  const byMat = [[], [], []];
  let total = 0;
  for (const [x, z, h, n] of slots) for (let k = 0; k < n; k++) byMat[total++ % 3].push([x, z, h]);
  const dummy = new THREE.Object3D();
  let placed = 0;
  byMat.forEach((list, i) => {
    const mesh = new THREE.InstancedMesh(bladeGeo, mats[i], list.length);
    list.forEach((p, j) => {
      const [px, pz, ph] = p;
      dummy.position.set(px, terrainHeight(px, pz) - 0.04, pz);
      dummy.scale.set(0.75 + rand() * 0.5, ph, 0.75 + rand() * 0.5);
      dummy.rotation.y = rand() * Math.PI;
      dummy.updateMatrix(); mesh.setMatrixAt(j, dummy.matrix);
    });
    mesh.castShadow = false; mesh.instanceMatrix.needsUpdate = true;
    mesh.frustumCulled = false; // instances span the map; distance cull handles the rest
    scene.add(mesh); placed += list.length;
  });
  console.info('[terrain] instanced grass tufts:', placed, 'blades in 3 draw calls');
}

// ---------------------------------------------------------------- water shader factory
// Animated water: 3 Gerstner waves (vertex displacement + analytic normals),
// procedural ripple normal perturbation, Schlick fresnel, clamped Blinn specular, crest SSS, fog.

// Wave table: wavelength (world units), steepness Q (= a*k), varied travel direction.
// Speed = sqrt(9.8 * k) * 0.55. Vertical amplitude a_i = steepness/k, whole set rescaled
// so the maximum constructive crest sum is <= 0.14 world units.
const GERSTNER_WAVES = [[14, 0.16, 1, 0], [7, 0.13, 0.4, 1], [3.5, 0.10, 1, -0.5]].map(([wl, Q, dx, dz]) => {
  const len = Math.hypot(dx, dz), k = 2 * Math.PI / wl, a = Q / k;
  return { k, a, dx: dx / len, dz: dz / len, omega: Math.sqrt(9.8 * k) * 0.55 };
});
const WATER_MAX_CREST = 0.14;
const WATER_CREST_SCALE = WATER_MAX_CREST / GERSTNER_WAVES.reduce((s, w) => s + w.a, 0);
const WATER_CREST_SUM = WATER_MAX_CREST; // after scaling, max constructive height

// Shared uniform registry: every material created by makeWaterShaderMaterial registers its
// uniforms here so a single time update drives all water shader meshes.
export const waterShaderUniforms = [];
export function updateWaterShaderTime(t) {
  for (const u of waterShaderUniforms) u.uTime.value = t;
}

export function makeWaterShaderMaterial(opts = {}) {
  const W = GERSTNER_WAVES.map(w => ({ ...w, a: w.a * WATER_CREST_SCALE }));
  const waveDef = (i, suffix) =>
    `const float ${suffix}_Q = ${W[i].a.toFixed(5)};\n` +
    `const float ${suffix}_K = ${W[i].k.toFixed(5)};\n` +
    `const float ${suffix}_W = ${W[i].omega.toFixed(5)};\n` +
    `const vec2 ${suffix}_D = vec2(${W[i].dx.toFixed(4)}, ${W[i].dz.toFixed(4)});`;

  const gsum = `\tfloat sx = 0.0, sz = 0.0, cx = 0.0, cz = 0.0, height = 0.0;\n` + [1, 2, 3].map(i =>
    `\t{ float th${i} = GW${i}_K * (GW${i}_D.x * pos.x + GW${i}_D.y * pos.z) + GW${i}_W * uTime;\n` +
    `\t\tfloat ca = cos(th${i}), sa = sin(th${i});\n` +
    `\t\tpos.x += GW${i}_Q * GW${i}_D.x * ca;\n` +
    `\t\tpos.z += GW${i}_Q * GW${i}_D.y * ca;\n` +
    `\t\theight += GW${i}_Q * sa;\n` +
    `\t\tsx += GW${i}_Q * GW${i}_K * GW${i}_D.x * sa;\n` +
    `\t\tsz += GW${i}_Q * GW${i}_K * GW${i}_D.y * sa;\n` +
    `\t\tcx += GW${i}_Q * GW${i}_K * GW${i}_D.x * ca;\n` +
    `\t\tcz += GW${i}_Q * GW${i}_K * GW${i}_D.y * ca;\n\t}\n`).join('');
  const vertexShader = `#ifdef USE_ALPHA_ATTR\nattribute float aAlpha;\n#endif\n` +
    `varying vec3 vWorldPos;\nvarying vec3 vNormalW;\nvarying float vCrest;\nvarying vec2 vWaterUv;\n` +
    `#ifdef USE_ALPHA_ATTR\nvarying float vAlpha;\n#endif\n` +
    `#include <fog_pars_vertex>\nuniform float uTime;\n` +
    [1, 2, 3].map(i => waveDef(i - 1, 'GW' + i)).join('\n') + `\n` +
    `const float WATER_MAX_CREST = ${WATER_CREST_SUM.toFixed(4)};\n` +
    `void main() {\n` +
    `\tvec3 pos = position;\n` + gsum +
    `\t// analytic surface normal from displacement derivatives (upward on a flat patch)\n` +
    `\tvec3 dxdP = vec3(1.0 - sx, cx, -sx);\n\tvec3 dzdP = vec3(-sz, cz, 1.0 - sz);\n` +

    `\tvec3 gNormal = normalize(cross(dzdP, dxdP));\n` +
    `\tvNormalW = normalize((modelMatrix * vec4(gNormal, 0.0)).xyz);\n` +
    `\tvWorldPos = (modelMatrix * vec4(pos, 1.0)).xyz;\n` +
    `\tvCrest = clamp(height / WATER_MAX_CREST * 0.5 + 0.5, 0.0, 1.0);\n` +
    `\tvWaterUv = uv;\n` +
    `#ifdef USE_ALPHA_ATTR\n\tvAlpha = aAlpha;\n#endif\n` +
    `\tvec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);\n` +
    `\t#include <fog_vertex>\n` +
    `\tgl_Position = projectionMatrix * mvPosition;\n}\n`;

  const fragmentShader = `#include <fog_pars_fragment>\n` +
    `uniform vec3 uDeepColor;\nuniform vec3 uShallowColor;\nuniform vec3 uSunColor;\nuniform vec3 uSunDir;\n` +
    `uniform float uTime;\nuniform float uOpacity;\n` +
    `varying vec3 vWorldPos;\nvarying vec3 vNormalW;\nvarying float vCrest;\nvarying vec2 vWaterUv;\n` +
    `#ifdef USE_ALPHA_ATTR\nvarying float vAlpha;\n#endif\n` +
    `float hash21(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453123); }\n` +
    `// two-layer sin-hash gradient noise: scale 0.35 scrolling +, scale 0.9 scrolling -\n` +
    `vec2 rippleGrad(vec2 p) {\n` +
    `\tvec2 g1 = p * 0.35 + vec2(uTime * 0.20, uTime * 0.06);\n` +
    `\tvec2 g2 = p * 0.90 - vec2(uTime * 0.14, uTime * 0.22);\n` +
    `\tvec2 grad = vec2(cos(g1.x) * sin(g1.y), sin(g1.x) * cos(g1.y)) * 0.21;\n` +
    `\tgrad += vec2(cos(g2.x) * sin(g2.y), sin(g2.x) * cos(g2.y)) * 0.09;\n` +
    `\tfloat cell = hash21(floor(p * 0.5)); // break the tiling\n` +
    `\treturn grad * (0.75 + 0.5 * cell);\n}\n` +
    `void main() {\n` +
    `\tvec3 V = normalize(cameraPosition - vWorldPos);\n` +
    `\tvec3 N = normalize(vNormalW + vec3(rippleGrad(vWorldPos.xz).x, 0.0, rippleGrad(vWorldPos.xz).y));\n` +
    `\tfloat fres = pow(1.0 - clamp(dot(N, V), 0.0, 1.0), 5.0); // Schlick\n` +
    `\tvec3 col = mix(uDeepColor, uShallowColor, fres * 0.9);\n` +
    `\tvec3 L = normalize(uSunDir);\n` +
    `\tfloat spec = pow(clamp(dot(N, normalize(L + V)), 0.0, 1.0), 220.0);\n` +
    `\tcol += min(uSunColor * spec * 1.5, vec3(0.55)); // clamped warm-white glint, never a white-out\n` +
    `\tcol += vec3(0.1216, 0.8392, 0.7216) * (vCrest * vCrest) * clamp(dot(-V, L), 0.0, 1.0) * 0.35; // crest SSS\n` +
    `\tfloat alpha = uOpacity;\n` +
    `\t#ifdef USE_ALPHA_ATTR\n\t\talpha *= mix(0.55, 1.0, vAlpha);\n` +
    `\t\t#ifdef EDGE_FADE\n\t\t\talpha *= smoothstep(0.0, 0.18, vWaterUv.y) * smoothstep(1.0, 0.82, vWaterUv.y);\n\t\t#endif\n` +
    `\t#endif\n` +
    `\tgl_FragColor = vec4(col, alpha);\n` +
    `\t#include <fog_fragment>\n}\n`;

  const uniforms = {
    uTime: { value: 0 },
    uOpacity: { value: opts.opacity ?? 0.9 },
    uDeepColor: { value: new THREE.Color(0x075e94) },
    uShallowColor: { value: new THREE.Color(0x2fb3c9) },
    uSunColor: { value: new THREE.Color(0xffbd82) },
    uSunDir: { value: new THREE.Vector3(-52, 130, -205).normalize() },
    ...THREE.UniformsLib.fog,
  };

  const defines = {};
  if (opts.useAlphaAttr) { defines.USE_ALPHA_ATTR = 1; defines.EDGE_FADE = 1; }

  const material = new THREE.ShaderMaterial({
    vertexShader, fragmentShader, uniforms, defines,
    transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: true,
  });
  material.color = new THREE.Color(); // ShaderMaterial lacks .color; main.js animates water.material.color
  waterShaderUniforms.push(uniforms);
  return material;
}
