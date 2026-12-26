import * as THREE from '../vendor/three.module.min.js';
import { LANDMARKS, DISTRICTS, ROADS, LOW_CAUSEWAY_ROUTE, HIGH_TERRACE_ROUTE } from './world-data.js';
import { terrainHeight } from './terrain.js';
import { placeModel, placeModelBatch } from './assets.js';
import { flagstone } from './proc-textures.js';
import { addBoulder } from './rocks.js';

export const colliders = [];
// Group-level InstancedMesh batches (parent = the landmark group or the scene), so a run of
// repeated props in one builder becomes one call. Flushed at the end of buildLandmarks.
const modelBatches = [];
function registerModel(key, parent, p, opts = {}) {
  const shadow = opts.shadow, tint = opts.tint;
  let b = modelBatches.find(x => x.key === key && x.parent === parent && x.opts.tint === tint && x.opts.shadow === shadow);
  if (!b) modelBatches.push(b = { key, parent, opts: { tint, shadow }, placements: [] });
  b.placements.push(p);
}
function flushModelBatches(assets) {
  if (!assets) return;
  for (const b of modelBatches) {
    if (b.placements.length > 1) {
      if (!placeModelBatch(assets, b.key, b.parent, b.placements, b.opts)) {
        for (const p of b.placements) placeModel(assets, b.key, b.parent, p, b.opts); // model missing: old path
      }
    } else if (b.placements.length === 1) placeModel(assets, b.key, b.parent, b.placements[0], b.opts);
  }
  modelBatches.length = 0;
}
const mats = {};
function mat(name, color, roughness = 0.82, extra = {}) {
  if (!mats[name]) mats[name] = new THREE.MeshStandardMaterial({ color, roughness, ...extra });
  return mats[name];
}
const stone = mat('stone', 0x9c9588), pale = mat('pale', 0xd2c7ae), shadowStone = mat('shadowStone', 0x514c50);
const wood = mat('wood', 0x684832), lightWood = mat('lightWood', 0xb08a5c), roof = mat('roof', 0x9b503c);
const cream = mat('cream', 0xd8c49a), brass = mat('brass', 0xb98446, 0.38, { metalness: 0.62 });
const windowMat = mat('windows', 0xffbd62, 0.3, { emissive: 0xff8a30, emissiveIntensity: 1.65 });
const chimneySmokeMaterial = new THREE.MeshStandardMaterial({ color: 0xf4f1eb, transparent: true, opacity: 0.32, depthWrite: false, roughness: 1 });
const glowMats = [];
const unitBox = new THREE.BoxGeometry(1, 1, 1), unitSphere = new THREE.SphereGeometry(1, 12, 9);
const geoCache = new Map();
function cachedGeometry(key, create) { if (!geoCache.has(key)) geoCache.set(key, create()); return geoCache.get(key); }
function createGableRoofGeometry() {
  const positions = [], uvs = [], colors = [];
  const slope = [1, 1, 1], gable = [0.92, 0.85, 0.72];
  const tri = (a, b, c, ua, ub, uc, color) => {
    for (const [p, uv] of [[a, ua], [b, ub], [c, uc]]) { positions.push(...p); uvs.push(...uv); colors.push(...color); }
  };
  const quad = (a, b, c, d, ua, ub, uc, ud, color) => {
    tri(a, b, c, ua, ub, uc, color); tri(a, c, d, ua, uc, ud, color);
  };
  const e = 0.5;
  // Two broad shingle slopes, ridge along Z.
  quad([e,0,-e], [0,1,-e], [0,1,e], [e,0,e], [0,0], [3,0], [3,3], [0,3], slope);
  quad([0,1,-e], [-e,0,-e], [-e,0,e], [0,1,e], [0,0], [3,0], [3,3], [0,3], slope);
  // Plain warm gable ends use a tiny patch of the texture, not the shingle field.
  tri([-e,0,e], [e,0,e], [0,1,e], [0.02,0.98], [0.04,0.98], [0.03,0.96], gable);
  tri([e,0,-e], [-e,0,-e], [0,1,-e], [0.02,0.98], [0.04,0.98], [0.03,0.96], gable);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.computeVertexNormals(); geometry.name = 'gable-roof-prism';
  return geometry;
}
const gableRoofGeometry = cachedGeometry('gable-roof-prism', createGableRoofGeometry);
function createShingleTexture() {
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#cfc4b8'; ctx.fillRect(0, 0, 256, 256);
  const rowH = 32, shingleW = 64;
  for (let row = 0; row < 8; row++) {
    const offset = row % 2 ? -shingleW / 2 : 0;
    for (let col = -1; col < 5; col++) {
      const hash = (row * 37 + col * 71 + 193) & 255;
      const value = 196 + (hash % 25);
      ctx.fillStyle = `rgb(${value + 7},${value + 1},${value - 5})`;
      ctx.fillRect(offset + col * shingleW + 1, row * rowH + 1, shingleW - 2, rowH - 3);
      ctx.fillStyle = 'rgba(75,62,54,0.12)';
      ctx.fillRect(offset + col * shingleW + shingleW - 1, row * rowH + 3, 1, rowH - 5);
    }
    ctx.fillStyle = 'rgba(55,43,36,0.3)'; ctx.fillRect(0, (row + 1) * rowH - 2, 256, 2);
    ctx.fillStyle = 'rgba(255,255,255,0.13)'; ctx.fillRect(0, row * rowH + 1, 256, 1);
  }
  // Reserve the upper-left texture corner as a quiet patch for the plain gable UVs.
  ctx.fillStyle = '#cfc4b8'; ctx.fillRect(0, 0, 16, 16);
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.colorSpace = THREE.SRGBColorSpace; texture.anisotropy = 4;
  return texture;
}
const shingleTexture = createShingleTexture();
const roofMaterials = new Map();
function roofMaterial(color = 0xb85c3e) {
  if (!roofMaterials.has(color)) roofMaterials.set(color, new THREE.MeshStandardMaterial({
    map: shingleTexture, vertexColors: true, roughness: 0.9, color
  }));
  return roofMaterials.get(color);
}
function mesh(parent, geo, material, x, y, z, sx = 1, sy = 1, sz = 1, ry = 0) {
  const o = new THREE.Mesh(geo, material); o.position.set(x, y, z); o.scale.set(sx, sy, sz); o.rotation.y = ry;
  o.castShadow = true; o.receiveShadow = true; parent.add(o); return o;
}
function box(parent, material, x, y, z, sx, sy, sz, ry = 0) { return mesh(parent, unitBox, material, x, y, z, sx, sy, sz, ry); }
function cyl(parent, material, x, y, z, rt, rb, h, sides = 12, ry = 0) { const key = `c:${rt}:${rb}:${h}:${sides}`; return mesh(parent, cachedGeometry(key, () => new THREE.CylinderGeometry(rt, rb, h, sides)), material, x, y, z, 1, 1, 1, ry); }
function cone(parent, material, x, y, z, r, h, sides = 10, ry = 0) { const key = `n:${r}:${h}:${sides}`; return mesh(parent, cachedGeometry(key, () => new THREE.ConeGeometry(r, h, sides)), material, x, y, z, 1, 1, 1, ry); }
function glow(parent, color, x, y, z, radius = 1.15, height = 13) {
  const material = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.32, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
  const beam = mesh(parent, new THREE.CylinderGeometry(radius * 0.42, radius * 0.68, height, 8, 1, true), material, x, y + height / 2, z);
  beam.userData.beacon = true; beam.renderOrder = 4;
  const orb = mesh(parent, new THREE.IcosahedronGeometry(1.55, 1), new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 1.8, roughness: 0.22 }), x, y + height + 1.8, z);
  orb.userData.glow = true;
  const light = new THREE.PointLight(color, 2.8, 64, 2); light.position.set(x, y + height + 1.8, z); parent.add(light);
  return beam;
}
function lantern(parent, x, y, z, s = 1) {
  cyl(parent, brass, x, y + 0.55 * s, z, 0.07 * s, 0.1 * s, 1.1 * s, 7);
  const l = mesh(parent, cachedGeometry(`lantern:${s}`, () => new THREE.OctahedronGeometry(0.34 * s, 1)), windowMat, x, y + 1.3 * s, z);
  l.userData.lantern = true; glowMats.push(l);
}
function baseGroup(scene, landmark, height, verticalScale = 1) {
  const y = terrainHeight(landmark.x, landmark.z), g = new THREE.Group(); g.position.set(landmark.x, y, landmark.z); g.scale.y = verticalScale; scene.add(g);
  glow(g, landmark.color, 0, 2, 0, 1.15, Math.min(34, height * 0.5));
  return g;
}
function buildTowerModel(g, assets) {
  const main = placeModel(assets, 'pirate/tower-complete-large', g, { height: 50, ry: 0.4 });
  if (!main) return false;
  placeModel(assets, 'pirate/tower-complete-small', g, { x: -18, z: 11, height: 25, ry: -0.3 });
  addBoulder(g, 15, 0, 13, 3.4, 1.1);
  addBoulder(g, -13, 0, -10, 2.8, 2.2);
  registerModel('fantasy/lantern', g, { x: 12, z: 9, height: 6.4 });
  registerModel('fantasy/lantern', g, { x: -13, z: 8, height: 6.4 });
  // Bell hung on a timber frame beside the tower: two posts, crossbar, bell with rim and clapper.
  cyl(g, wood, 13.5, 5, -7, 0.35, 0.45, 10, 8); cyl(g, wood, 18.5, 5, -7, 0.35, 0.45, 10, 8);
  box(g, wood, 16, 10, -7, 6.2, 0.7, 0.7);
  cone(g, brass, 16, 6.8, -7, 2.6, 4.6, 12);
  cyl(g, brass, 16, 4.6, -7, 2.9, 2.9, 0.8, 14);
  mesh(g, unitSphere, brass, 16, 4.1, -7, 0.5, 0.5, 0.5);
  return true;
}
function buildTower(g, updates, assets) {
  if (assets && buildTowerModel(g, assets)) return;
  cyl(g, stone, 0, 12, 0, 8.4, 12, 24, 12); cyl(g, pale, 0, 24.5, 0, 7.7, 8.4, 1.3, 12);
  cyl(g, shadowStone, 0, 32, 0, 7.1, 7.6, 14, 12);
  // Four deep, arched belfry openings, framed by pale stone piers.
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 2, x = Math.sin(a) * 6.9, z = Math.cos(a) * 6.9;
    box(g, shadowStone, x, 32.7, z, 2.8, 9.2, 0.75, a);
    box(g, pale, x - Math.cos(a) * 1.5, 33, z + Math.sin(a) * 1.5, 0.42, 10, 0.8, a);
    box(g, pale, x + Math.cos(a) * 1.5, 33, z - Math.sin(a) * 1.5, 0.42, 10, 0.8, a);
  }
  cyl(g, pale, 0, 40, 0, 8, 7.1, 1.5, 12); cyl(g, roof, 0, 49, 0, 0.3, 7.4, 17, 12);
  // Hanging golden bell with stacked body, shoulder and clapper.
  cyl(g, brass, 0, 34, 0, 2.25, 1.7, 1.1, 12); cone(g, brass, 0, 30.9, 0, 2.5, 5.2, 12);
  cyl(g, brass, 0, 28.2, 0, 2.8, 2.1, 0.7, 12); cyl(g, wood, 0, 37, 0, 0.3, 0.3, 2.2, 8);
  for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; const f = box(g, pale, Math.sin(a) * 8.5, 12, Math.cos(a) * 8.5, 2.4, 20, 2.1, a); f.rotation.z = (i % 2 ? -1 : 1) * 0.08; }
  // Broken wall and stone approach steps.
  box(g, stone, -12, 5, 2, 8, 9, 1.4, -0.2); box(g, pale, -12, 10, 2, 8.3, 0.8, 1.8, -0.2);
  for (let i = 0; i < 6; i++) box(g, pale, 14 + i * 2.2, 0.35 + i * 0.28, 0, 3, 0.7, 7, -0.14);
  lantern(g, -13, 0, 8, 1.1); lantern(g, 12, 0, 9, 1.1);
}
function buildHouseModel(parent, assets, { x = 0, z = 0, h = 11, ry = 0, tint, roof = true, roofColor = 0xb85c3e } = {}) {
  const group = new THREE.Group(); group.position.set(x, 0, z); group.rotation.y = ry; parent.add(group);
  const front = placeModel(assets, 'fantasy/wall-door', group, { z: h * 0.5, height: h, ry: Math.PI / 2, tint });
  if (!front) return null;
  placeModel(assets, 'fantasy/wall', group, { z: -h * 0.5, height: h, ry: Math.PI / 2, tint });
  placeModel(assets, 'fantasy/wall-window-small', group, { x: h * 0.5, height: h, ry: 0, tint });
  placeModel(assets, 'fantasy/wall-window-small', group, { x: -h * 0.5, height: h, ry: 0, tint });
  if (roof) {
    const roofH = h * 0.38, roofBase = h - 0.25;
    mesh(group, gableRoofGeometry, roofMaterial(roofColor), 0, roofBase, 0, h * 1.18, roofH, h * 1.18);
    box(group, wood, 0, roofBase + roofH + 0.12, 0, 0.55, 0.5, h * 1.22);
  }
  return group;
}
// Kenney windmill GLB ships one static blade card: hub at g-local (0, 33.0, -0.46), facing -z,
// static blade reach ~23.9 units. Spin a matching 4-blade frame 0.3 ahead so it reads as one
// windmill with moving blades from spawn.
function addWindmillRotor(g, updates) {
  const R = 24, y0 = 1.5, hubHalf = 1.2, tipHalf = 5.8;
  const rotor = new THREE.Group(); rotor.position.set(0, 33.0, -0.46 - 0.3); g.add(rotor);
  const len = R - y0, lean = Math.atan2(tipHalf - hubHalf, len), railLen = Math.hypot(len, tipHalf - hubHalf);
  for (let k = 0; k < 4; k++) {
    const arm = new THREE.Group(); arm.rotation.z = k * Math.PI / 2; rotor.add(arm);
    for (const side of [-1, 1]) {
      const rail = box(arm, side < 0 ? wood : lightWood, side * (hubHalf + tipHalf) / 2, (y0 + R) / 2, 0, 0.55, railLen, 0.5);
      rail.rotation.z = -side * lean;
    }
    // Cream canvas slats between the rails, tapering with the blade, plus a tip cap.
    for (const sy of [6, 11, 16, 21]) box(arm, cream, 0, sy, 0, 2 * (hubHalf + (tipHalf - hubHalf) * (sy - y0) / len), 3.1, 0.22);
    box(arm, cream, 0, R - 0.35, 0, tipHalf * 2 - 0.4, 1.1, 0.3);
  }
  const cap = mesh(rotor, new THREE.CylinderGeometry(2.1, 2.3, 0.55, 14), wood, 0, 0, -0.15); cap.rotation.x = Math.PI / 2;
  const boss = mesh(rotor, new THREE.CylinderGeometry(0.7, 0.7, 0.9, 10), brass, 0, 0, -0.42); boss.rotation.x = Math.PI / 2;
  updates.push(t => { rotor.rotation.z = t * 0.3; });
}
function buildWindmillModel(g, updates, assets) {
  placeModel(assets, 'pirate/tower-complete-small', g, { height: 34, ry: 0.3 });
  const main = placeModel(assets, 'fantasy/windmill', g, { y: 11, height: 34, ry: Math.PI / 2 });
  if (!main) return false;
  addWindmillRotor(g, updates);
  buildHouseModel(g, assets, { x: -22, z: 5, h: 11, ry: 0.5 });
  buildHouseModel(g, assets, { x: 22, z: -5, h: 10, ry: -0.8, tint: 0xffe2c4 });
  for (let x = -30; x <= 30; x += 7.5) registerModel('fantasy/fence', g, { x, y: -0.45, z: 23, height: 3.1, ry: 0 });
  placeModel(assets, 'fantasy/cart', g, { x: 13, z: 16, height: 2.7, ry: 0.8 });
  placeModel(assets, 'fantasy/hedge', g, { x: -14, z: 16, height: 1.6, ry: 0.4 });
  placeModel(assets, 'fantasy/hedge', g, { x: 16, z: 20, height: 1.6, ry: -0.3 });
  return true;
}
function buildWindmill(g, updates, assets) {
  if (assets && buildWindmillModel(g, updates, assets)) return;
  cyl(g, cream, 0, 15, 0, 6.4, 9, 30, 12); cyl(g, pale, 0, 30, 0, 7.2, 6.3, 1.4, 12);
  cone(g, mat('thatch', 0x9b7650), 0, 38, 0, 8.4, 15, 12); cyl(g, wood, 0, 31.8, 0, 8.1, 8.1, 0.65, 16);
  for (let i = 0; i < 12; i++) { const a = i * Math.PI * 2 / 12; cyl(g, wood, Math.sin(a) * 7.5, 33, Math.cos(a) * 7.5, 0.12, 0.12, 2.1, 6, a); }
  box(g, wood, 0, 4, 6, 2.3, 8, 0.35); box(g, shadowStone, 0, 5, 6.25, 1, 5.5, 0.12);
  for (const [x, y] of [[-3, 13], [3, 21]]) box(g, windowMat, x, y, 5.4, 1.3, 2, 0.24);
  const pivot = new THREE.Group(); pivot.position.set(0, 28, 8); g.add(pivot); cyl(pivot, brass, 0, 0, 0, 1, 1, 1.2, 10);
  for (let i = 0; i < 4; i++) {
    const arm = new THREE.Group(); arm.rotation.z = i * Math.PI / 2; pivot.add(arm);
    box(arm, lightWood, 0, 9, 0, 1.15, 19, 0.8);
    box(arm, wood, -2.2, 9, 0, 0.35, 17, 0.5); box(arm, wood, 2.2, 9, 0, 0.35, 17, 0.5);
    for (let j = 1; j <= 5; j++) box(arm, pale, 0, j * 3, 0, 4.8, 0.38, 0.48);
  }
  updates.push(t => { pivot.rotation.z = t * 0.22; });
  // Two terrace cottages, planted on raised little ledges.
  for (const [x, z, sc] of [[-19, 3, 0.82], [19, -4, 0.72]]) {
    box(g, stone, x, 2.5 * sc, z, 14 * sc, 5 * sc, 11 * sc);
    box(g, cream, x, 6 * sc, z, 13 * sc, 7 * sc, 10 * sc);
    box(g, roof, x, 10.3 * sc, z, 16 * sc, 1.3 * sc, 12 * sc, 0.28);
    box(g, roof, x, 10.3 * sc, z, 16 * sc, 1.3 * sc, 12 * sc, -0.28);
    box(g, windowMat, x - 3 * sc, 6 * sc, z + 5.1 * sc, 1.4 * sc, 1.8 * sc, 0.2);
  }
  for (let i = 0; i < 7; i++) box(g, stone, -30 + i * 10, 0.85, 23, 10, 2.6 + (i % 2), 2.2);
}
function buildObservatoryModel(g, assets) {
  const house = buildHouseModel(g, assets, { h: 17, ry: 0.15, roof: false });
  if (!house) return false;
  // Smaller glass dome over the structure: faint cyan shell with brass equator and meridian ribs.
  const dome = mesh(g, new THREE.SphereGeometry(13, 28, 16, 0, Math.PI * 2, 0, Math.PI / 2), mat('glass', 0x9fd8d2, 0.12, { transparent: true, opacity: 0.35, metalness: 0.08, side: THREE.DoubleSide, depthWrite: false }), 0, 17.2, 0);
  dome.castShadow = false;
  const ring = mesh(g, new THREE.TorusGeometry(13, 0.6, 10, 56), brass, 0, 17.4, 0); ring.rotation.x = Math.PI / 2; ring.castShadow = false;
  const ribGeometry = new THREE.TorusGeometry(13, 0.35, 8, 32, Math.PI);
  for (let i = 0; i < 8; i++) {
    const rib = mesh(g, ribGeometry, brass, 0, 17.2, 0);
    rib.castShadow = false;
    rib.rotation.set(Math.PI / 2, 0, i * Math.PI / 8);
  }
  // Telescope: brass tube angled up out of the dome, dark eyepiece crowning it.
  const tube = cyl(g, brass, 5.6, 28.5, 0, 1.05, 1.35, 19, 12); tube.rotation.z = -0.85;
  const eyepiece = cyl(g, shadowStone, 13.2, 35.5, 0, 0.8, 0.8, 2.6, 10); eyepiece.rotation.z = -0.85;
  cyl(g, wood, 0, 21.5, 0, 1.6, 1.6, 5.5, 10);
  box(g, brass, -3.6, 24.5, 0, 2.6, 1.4, 0.9);
  placeModel(assets, 'fantasy/banner-red', g, { x: -15, z: 9, height: 11, ry: 0.5 });
  registerModel('fantasy/lantern', g, { x: 13, z: 10, height: 6.4 });
  registerModel('fantasy/lantern', g, { x: -13, z: -8, height: 6.4 });
  addBoulder(g, 16, 0, -9, 2.6, 1.4);
  for (let x = -16; x <= 16; x += 8) registerModel('fantasy/fence', g, { x, y: -0.45, z: 19, height: 3.1, ry: -x * 0.02 });
  return true;
}
function buildObservatory(g, updates, assets) {
  if (assets && buildObservatoryModel(g, assets)) return;
  cyl(g, stone, 0, 1.6, 0, 18, 19, 3.2, 20); cyl(g, shadowStone, 0, 8, 0, 14, 16, 16, 20); cyl(g, pale, 0, 16.5, 0, 16.6, 14, 1.2, 20);
  // Pale glass dome: faint cyan shell over bold brass meridian ribs and equator.
  const dome = mesh(g, new THREE.SphereGeometry(16.2, 28, 16, 0, Math.PI * 2, 0, Math.PI / 2), mat('glass', 0x9fd8d2, 0.12, { transparent: true, opacity: 0.35, metalness: 0.08, side: THREE.DoubleSide, depthWrite: false }), 0, 17, 0);
  dome.castShadow = false;
  const ring = mesh(g, new THREE.TorusGeometry(16.2, 0.75, 10, 56), brass, 0, 17.2, 0); ring.rotation.x = Math.PI / 2; ring.castShadow = false;
  const ribGeometry = new THREE.TorusGeometry(16.2, 0.45, 8, 32, Math.PI);
  for (let i = 0; i < 12; i++) {
    const rib = mesh(g, ribGeometry, brass, 0, 17, 0);
    rib.castShadow = false;
    rib.rotation.set(Math.PI / 2, 0, i * Math.PI / 12);
  }
  // Big telescope: brass tube angled up out of the dome, dark eyepiece crowning it.
  const tube = cyl(g, brass, 6.5, 30, 0, 1.9, 2.6, 28, 12); tube.rotation.z = -0.9; tube.rotation.y = 0.2;
  const eyepiece = cyl(g, shadowStone, 17.8, 39.2, -2.45, 1.1, 1.1, 3.2, 10); eyepiece.rotation.z = -0.9; eyepiece.rotation.y = 0.2;
  cyl(g, wood, 0, 20, 0, 2.2, 2.5, 4, 10); box(g, brass, 0, 21, 0, 8, 0.35, 0.5);
  for (let i = 0; i < 20; i++) { const a = i * Math.PI / 10; cyl(g, brass, Math.sin(a) * 18, 17.5, Math.cos(a) * 18, 0.15, 0.15, 3.2, 6); }
  box(g, shadowStone, 0, 4.8, 14.2, 4, 8, 0.4); box(g, windowMat, 0, 6, 14.45, 1.4, 2.2, 0.15);
  for (const x of [-5, 5]) box(g, pale, x, 8, 14, 1, 15, 1);
}
function buildHarborModel(g, updates, assets) {
  // Inlet basin disc, kept from the procedural layout.
  mesh(g, new THREE.CylinderGeometry(34, 30, 0.28, 32), mat('pond', 0x326f73, 0.24, { metalness: 0.16, transparent: true, opacity: 0.88 }), -15, 0.25, -4, 1.3, 1, 0.78);
  const docks = [];
  for (const x of [-10, -24, -38]) docks.push(placeModel(assets, 'pirate/structure-platform-dock', g, { x, z: 0, height: 3.6, ry: 0 }));
  if (docks.every(d => !d)) return false;
  // Moored boats that bob on the water.
  const boats = [
    ['pirate/boat-row-large', { x: -16, z: -17, scale: 3.4, y: -0.9, ry: 0.6 }],
    ['pirate/boat-row-small', { x: -31, z: 11, scale: 3.0, y: -0.9, ry: -0.5 }],
    ['nature/canoe', { x: -6, z: 15, scale: 5.5, y: 0.1, ry: 1.2 }]
  ];
  boats.forEach(([key, opts], i) => {
    const boat = placeModel(assets, key, g, { ...opts, y: 0.3 });
    if (!boat) return;
    const baseY = boat.position.y;
    updates.push(t => { boat.position.y = baseY + Math.sin(t * 1.7 + i * 2) * 0.3; boat.rotation.z = Math.sin(t + i) * 0.02; });
  });
  buildHouseModel(g, assets, { x: 19, z: -3, h: 12.5, ry: -0.35 });
  // Cargo cluster on the east bank.
  registerModel('pirate/crate', g, { x: 24, z: 13, height: 2.4, ry: 0.4 });
  registerModel('pirate/crate', g, { x: 27.5, z: 12, y: 2.3, height: 2.0 });
  registerModel('pirate/barrel', g, { x: 21, z: 16, height: 2.6 });
  registerModel('pirate/barrel', g, { x: -21, z: 13, height: 2.6 });
  placeModel(assets, 'pirate/chest', g, { x: 15, z: 13, height: 2.0, ry: -0.6 });
  placeModel(assets, 'pirate/bottle', g, { x: 24, z: 10.5, y: 2.35, height: 1.2 });
  placeModel(assets, 'pirate/mast', g, { x: -29, z: -3, height: 21 });
  placeModel(assets, 'pirate/flag', g, { x: -29, y: 14.5, z: -3, height: 6, ry: 0.4 });
  for (const [x, z] of [[28, 12], [-29, 7], [10, 14]]) registerModel('fantasy/lantern', g, { x, z, height: 6.6 });
  return true;
}
function buildHarbor(g, updates, assets) {
  if (assets && buildHarborModel(g, updates, assets)) return;
  // Inlet basin and pier extending toward the western water.
  mesh(g, new THREE.CylinderGeometry(34, 30, 0.28, 32), mat('pond', 0x326f73, 0.24, { metalness: 0.16, transparent: true, opacity: 0.88 }), -15, 0.25, -4, 1.3, 1, 0.78);
  for (let i = 0; i < 10; i++) {
    const x = -5 - i * 4.2; box(g, lightWood, x, 1.7, 0, 4, 0.45, 12, (i % 2) * 0.03);
    for (const z of [-4.8, 4.8]) cyl(g, wood, x, 0.2, z, 0.55, 0.8, 4.2, 8);
  }
  for (let i = 0; i < 3; i++) { const x = -12 - i * 9, z = -5 + i * 4; box(g, wood, x, 2, z, 4.2, 1.1, 3.4); box(g, pale, x, 2.7, z, 3.7, 0.3, 2.9); }
  // Little folded-paper hulls and triangular sails.
  for (let i = 0; i < 3; i++) {
    const boat = new THREE.Group(); boat.position.set(-7 - i * 13, 0.55, -16 + i * 13); g.add(boat);
    const sailColor = mat(`sail${i}`, [0xf1dfb8, 0xd7a77a, 0xe9e4ce][i]);
    mesh(boat, new THREE.ConeGeometry(1, 1, 3), sailColor, 0, 2.6, 0, 3.2, 4.5, 0.25, Math.PI / 2);
    box(boat, wood, 0, 0.4, 0, 5, 0.55, 2.2); box(boat, pale, 0, 0.75, 0, 4.2, 0.2, 1.7);
    cyl(boat, wood, 0, 1.8, 0, 0.12, 0.12, 3.2, 6); updates.push(t => { boat.position.y = 0.55 + Math.sin(t * 1.7 + i * 2) * 0.32; boat.rotation.z = Math.sin(t + i) * 0.025; });
  }
  // Hut, stacks, lantern lines.
  box(g, wood, 18, 4, -2, 13, 8, 10); box(g, cream, 18, 5, 8, 4, 3, 0.25);
  box(g, roof, 14, 9, -2, 8, 1.4, 12, -0.38); box(g, roof, 22, 9, -2, 8, 1.4, 12, 0.38);
  for (const [x, z] of [[-29, -2], [27, -12], [30, 12]]) { cyl(g, wood, x, 8, z, 0.35, 0.48, 16, 7); lantern(g, x, 8, z, 1.1); }
  for (let i = 0; i < 4; i++) { box(g, lightWood, 21 + (i % 2) * 3, 1.5 + Math.floor(i / 2) * 2.5, 13, 2.5, 2.4, 2.2); cyl(g, wood, -21 + i * 3, 2, 13, 1.2, 1.2, 4, 10); }
}
function buildMarketModel(g, assets) {
  const stalls = [
    placeModel(assets, 'fantasy/stall-green', g, { x: -20, z: -3, height: 12.5, ry: 0 }),
    placeModel(assets, 'fantasy/stall-red', g, { x: 0, z: 1, height: 13, ry: 0 }),
    placeModel(assets, 'fantasy/stall-green', g, { x: 20, z: -3, height: 12.5, tint: 0xffe0b8, ry: 0 })
  ];
  if (stalls.every(s => !s)) return false;
  placeModel(assets, 'fantasy/stall', g, { x: 0, z: 8.5, height: 3.4, ry: Math.PI / 2 });
  placeModel(assets, 'fantasy/cart', g, { x: 25, z: 11, height: 2.8, ry: -0.7 });
  placeModel(assets, 'fantasy/banner-green', g, { x: -28, z: -7, height: 11, ry: 0.4 });
  placeModel(assets, 'fantasy/banner-red', g, { x: 28, z: -7, height: 11, ry: -0.4 });
  // Goods scattered around the stalls.
  registerModel('pirate/crate', g, { x: -12, z: 7, height: 2.4, ry: 0.3 });
  registerModel('pirate/barrel', g, { x: -9.5, z: 8, height: 2.6 });
  registerModel('pirate/crate', g, { x: 12, z: 7, height: 2.4, ry: -0.4 });
  registerModel('pirate/barrel', g, { x: 9.5, z: 8.5, height: 2.6 });
  placeModel(assets, 'pirate/chest', g, { x: 20, z: 6, height: 2.0, ry: 0.8 });
  placeModel(assets, 'pirate/bottle', g, { x: -12, z: 7, y: 2.35, height: 1.2 });
  placeModel(assets, 'pirate/bottle', g, { x: 12, z: 7, y: 2.35, height: 1.2 });
  // Ember braziers: brass cylinder and emissive icosahedron, kept from the procedural set.
  for (const x of [-17, 0, 17]) {
    cyl(g, brass, x, 2.2, -9, 1.3, 1.5, 3.5, 9);
    const ember = mesh(g, new THREE.IcosahedronGeometry(1, 1), mat(`ember${x}`, 0xff8b39, 0.4, { emissive: 0xff4c16, emissiveIntensity: 2.1 }), x, 4.4, -9, 1.3, 1.5, 1.3);
    glowMats.push(ember);
  }
  // A dipped string of warm bulbs across the stalls.
  for (let i = 0; i < 7; i++) lantern(g, -25 + i * 8, 16 - Math.sin(i / 6 * Math.PI) * 3, -9, 0.48);
  placeModel(assets, 'fantasy/hedge', g, { x: -24, z: 14, height: 1.6, ry: 0.2 });
  placeModel(assets, 'fantasy/hedge', g, { x: 24, z: 16, height: 1.6, ry: -0.2 });
  // Cobble plaza under the stalls
  {
    const radius = 21, cz = 8;
    const geo = new THREE.CircleGeometry(radius, 48);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), z = pos.getZ(i);
      pos.setY(i, terrainHeight(g.position.x + x, g.position.z + cz + z) - g.position.y + 0.05);
    }
    pos.needsUpdate = true;
    const fs = flagstone();
    const plazaMap = fs.map.clone(), plazaNormal = fs.normalMap.clone(), plazaRough = fs.roughnessMap.clone();
    for (const m of [plazaMap, plazaNormal, plazaRough]) { m.repeat.set(2.6, 2.6); m.needsUpdate = true; }
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const ctx = c.getContext('2d');
    const grad = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    grad.addColorStop(0, 'rgb(255,255,255)');
    grad.addColorStop(0.62, 'rgb(255,255,255)');
    grad.addColorStop(0.95, 'rgb(0,0,0)');
    ctx.fillStyle = grad; ctx.fillRect(0, 0, 128, 128);
    const foundation = new THREE.Mesh(new THREE.CylinderGeometry(20.5, 21.5, 1.1, 36), new THREE.MeshStandardMaterial({ color: 0x9a8a72, roughness: 1 }));
    foundation.position.set(0, terrainHeight(g.position.x, g.position.z + cz) - g.position.y - 0.45, cz);
    foundation.scale.set(1.28, 1, 0.95);
    foundation.receiveShadow = true;
    g.add(foundation);
    const plazaMat = new THREE.MeshStandardMaterial({
      map: plazaMap,
      emissive: 0x6b5636,
      emissiveIntensity: 0.22,
      emissiveMap: plazaMap,
      normalMap: plazaNormal,
      normalScale: new THREE.Vector2(1.4, 1.4),
      roughnessMap: plazaRough,
      color: new THREE.Color(1.15, 1.05, 0.88),
      roughness: 1,
      alphaMap: new THREE.CanvasTexture(c),
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2
    });
    const plaza = new THREE.Mesh(geo, plazaMat);
    plaza.renderOrder = 1;
    plaza.position.set(0, 0, cz);
    plaza.receiveShadow = true;
    g.add(plaza);
  }
  return true;
}
function buildMarket(g, updates, assets) {
  if (assets && buildMarketModel(g, assets)) return;
  const stripe = [0xb85f43, 0xe7d3aa, 0xc47a4c, 0xf0dfbd];
  for (let s = 0; s < 3; s++) {
    const x = (s - 1) * 17, z = s === 1 ? 1 : -3;
    for (const dx of [-5.5, 5.5]) for (const dz of [-4, 4]) box(g, wood, x + dx, 6, z + dz, 0.7, 12, 0.7);
    for (let k = 0; k < 8; k++) box(g, mat(`stripe${k}`, stripe[(k + s) % 4]), x - 5 + k * 1.42, 12, z, 1.5, 0.45, 9, -0.16);
    box(g, lightWood, x, 4, z + 3.2, 12, 2.2, 2.1); box(g, wood, x, 2.7, z + 3.2, 12.6, 0.5, 2.7);
    for (let c = 0; c < 3; c++) { box(g, lightWood, x - 3.6 + c * 3.5, 2.5, z + 4.8, 2.4, 2.4, 1.8); box(g, pale, x - 3.6 + c * 3.5, 3.8, z + 4.8, 2.5, 0.25, 1.9); }
    cyl(g, brass, x, 2.2, z - 5.8, 1.3, 1.5, 3.5, 9); mesh(g, new THREE.IcosahedronGeometry(1, 1), mat(`ember${s}`, 0xff8b39, 0.4, { emissive: 0xff4c16, emissiveIntensity: 2.1 }), x, 4.4, z - 5.8, 1.3, 1.5, 1.3);
    glowMats.push(g.children[g.children.length - 1]);
  }
  for (const x of [-31, 31]) { cyl(g, wood, x, 12, -1, 0.35, 0.5, 24, 8); const flag = mesh(g, new THREE.ConeGeometry(1, 1, 3), mat('flag', 0xd16b48), x + 2, 19, -1, 3, 5, 0.3, -Math.PI / 2); flag.rotation.z = -Math.PI / 2; lantern(g, x, 10, 1, 1.3); }
  // A dipped string of warm bulbs across the stalls.
  for (let i = 0; i < 7; i++) lantern(g, -25 + i * 8, 16 - Math.sin(i / 6 * Math.PI) * 3, -9, 0.48);
}
function seeded(seed = 87231) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
const riverZ = x => 52 + 8 * Math.sin(x * 0.008);
function nearRoute(x, z, route, threshold) {
  for (let i = 1; i < route.length; i++) { const a = route[i - 1], b = route[i], dx = b.x - a.x, dz = b.z - a.z; const t = THREE.MathUtils.clamp(((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz), 0, 1); if (Math.hypot(x - a.x - dx * t, z - a.z - dz * t) < threshold) return true; }
  return false;
}
function nearRoad(x, z, threshold) { return ROADS.some(road => nearRoute(x, z, road.points, threshold)); }
const TREE_KEYS = ['nature/tree_oak', 'nature/tree_default', 'nature/tree_tall', 'nature/tree_pineTallA_detailed', 'nature/tree_pineRoundA', 'fantasy/tree', 'fantasy/tree-high-round'];
function buildTree(scene, x, z, r, h, autumn, rand, assets) {
  if (assets) {
    const key = TREE_KEYS[Math.floor(rand() * TREE_KEYS.length)];
    const tint = autumn ? 0xe8b07e : (key.startsWith('nature/') ? 0x9db380 : 0xd9a066);
    if (assets.models.has(key)) {
      registerModel(key, scene, { x, y: terrainHeight(x, z) - 0.3, z, height: h * 1.75, ry: rand() * Math.PI * 2, tint });
      return; // trees cast shadows; InstancedMesh keeps castShadow via the batch defaults
    }
  }
  const treeHeight = h * 1.75;
  const y = terrainHeight(x, z), group = new THREE.Group(); group.position.set(x, y, z); group.rotation.z = (rand() - 0.5) * 0.2; scene.add(group);
  cyl(group, mat('bark', 0x64452f), 0, treeHeight * 0.34, 0, r * 0.34, r * 0.52, treeHeight * 0.72, 7, rand() * 0.5);
  const greens = autumn ? [0xb87543, 0xd18a4e] : [0x346b4e, 0x50815a];
  for (let i = 0; i < 4; i++) { const s = r * (0.85 + rand() * 0.15); mesh(group, unitSphere, mat(`leaf-${greens[i % 2]}`, greens[i % 2]), (rand() - 0.5) * r * 0.7, treeHeight * (0.56 + i * 0.085), (rand() - 0.5) * r * 0.7, s * (0.85 + rand() * 0.2), s * (0.8 + rand() * 0.18), s * (0.85 + rand() * 0.2)); }
}
function buildWell(scene, x, z, ry, assets) {
  const y = terrainHeight(x, z), g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry; scene.add(g);
  const ring = mesh(g, cachedGeometry('wellRing', () => new THREE.TorusGeometry(2.35, 0.55, 9, 20)), stone, 0, 0.8, 0);
  ring.rotation.x = Math.PI / 2; ring.castShadow = false;
  const water = mesh(g, cachedGeometry('wellWater', () => new THREE.CircleGeometry(1.85, 14)), mat('wellWater', 0x24424c, 0.15, { metalness: 0.3 }), 0, 0.5, 0);
  water.rotation.x = -Math.PI / 2; water.castShadow = false;
  for (const sx of [-1.9, 1.9]) mesh(g, cachedGeometry('wellPost', () => new THREE.CylinderGeometry(0.24, 0.32, 4.6, 8)), stone, sx, 3, 0);
  const bar = mesh(g, cachedGeometry('wellBar', () => new THREE.CylinderGeometry(0.14, 0.14, 4.2, 8)), wood, 0, 4.15, 0); bar.rotation.z = Math.PI / 2; bar.castShadow = false;
  const roofL = box(g, roof, -1.45, 5.5, 0, 3.2, 0.4, 3.7); roofL.rotation.z = 0.4;
  const roofR = box(g, roof, 1.45, 5.5, 0, 3.2, 0.4, 3.7); roofR.rotation.z = -0.4;
  const rope = mesh(g, cachedGeometry('wellRope', () => new THREE.CylinderGeometry(0.05, 0.05, 1.4, 6)), wood, -0.9, 3.3, 0); rope.castShadow = false;
  const bucket = mesh(g, cachedGeometry('wellBucket', () => new THREE.CylinderGeometry(0.34, 0.44, 0.65, 10)), brass, -0.9, 2.35, 0); bucket.castShadow = false;
  const before = g.children.length; lantern(g, 2.9, 0.4, 0.9, 0.75);
  for (let i = before; i < g.children.length; i++) g.children[i].castShadow = false;
  colliders.push({ x, z, r: 3 });
}
// One entry per settlement district. House fronts face local +Z (door wall); ry=0 points +Z,
// positive ry turns the front toward +X. Placement retries nudge
// these ring slots deterministically around roads, water, existing props, and steep ground.
export const HOUSE_PLACEMENTS = [
  { district: 'Lantern Fork', x: 0, z: 118, count: 6, radius: 55, phase: -0.12, style: 'meadow', lanterns: true },
  { district: 'Ember Market', x: 225, z: 72, count: 7, radius: 67, phase: 0.22, style: 'market', lanterns: true },
  { district: 'Paper Harbor', x: -235, z: 92, count: 6, radius: 85, phase: -0.35, style: 'harbor', dry: true, lanterns: true },
  { district: 'Bellwood', x: -118, z: -58, count: 4, radius: 66, phase: 0.1, style: 'forest' },
  { district: 'Windmill Terraces', x: 128, z: -80, count: 3, radius: 68, phase: 0.4, style: 'terrace' },
  { district: 'Glass Heights', x: 2, z: -132, count: 2, radius: 66, phase: 0.1, style: 'stone' },
  { district: 'Reedmarsh', x: -90, z: 620, count: 3, radius: 70, phase: 0.3, style: 'stilt', dry: true },
  { district: 'Frostmere', x: -820, z: -540, count: 3, radius: 74, phase: 0.25, style: 'snow' },
  { district: 'Sunspire Steppe', x: 780, z: 430, count: 3, radius: 76, phase: 0.4, style: 'steppe' },
  { district: 'Pearlwater Lagoon', x: -800, z: 380, count: 3, radius: 73, phase: -1, style: 'fisher', dry: true },
  { district: 'Crystal Quarry', x: 820, z: -380, count: 2, radius: 74, phase: 0.2, style: 'quarry' },
];
const HOUSE_TINTS = [0xffffff, 0xffe8cc, 0xdcead2, 0xf2d8c8, 0xe8e2cc, 0xd2e4dc];
const HOUSE_STYLES = {
  meadow: { roof: [0xb85c3e] },
  market: { tint: [0xffe0bc, 0xf2d6b5, 0xe8caa8], roof: [0xa84f34, 0xc06a42] },
  harbor: { tint: [0xf0d4bb, 0xe7c9aa, 0xd8c2ad], roof: [0x9c5a44] },
  forest: { tint: [0xd7e2c8, 0xc8d6b8, 0xe0d5b7], roof: [0x6d7a44] },
  terrace: { tint: [0xe6d8bc, 0xd5c8ad, 0xc6c9bd], roof: [0xa8683f] },
  stone: { tint: [0xc9d2d4, 0xbfc8ca, 0xd5d0c2], roof: [0x5d6a78] },
  quarry: { tint: [0xc9d2d4, 0xbfc8ca, 0xd5d0c2], roof: [0x4c4550] },
  stilt: { tint: [0xd8c797, 0xcac08e, 0xe0d0a4], roof: [0xc9a85c], lift: 4.8, stilts: true },
  snow: { tint: [0xe7eef2, 0xdde7ec, 0xf1eee5], roof: [0xe8f0f6] },
  steppe: { tint: [0xd6ae77, 0xc99a63, 0xe0bd88], roof: [0xc79a5e], flatRoof: true },
  fisher: { tint: [0xc4dfd6, 0xb3d3cc, 0xd5e5d8], roof: [0x7d9b8a] },
};
const houseDetails = new Map();
function addHouseDetail(key, material, x, y, z, sx, sy, sz, ry = 0, geometry = unitBox, rx = 0, rz = 0) {
  const id = `${key}:${material.uuid}:${geometry.uuid}`;
  if (!houseDetails.has(id)) houseDetails.set(id, { material, geometry, placements: [] });
  houseDetails.get(id).placements.push({ x, y, z, sx, sy, sz, ry, rx, rz });
}
function flushHouseDetails(scene) {
  const dummy = new THREE.Object3D();
  for (const { material, geometry, placements } of houseDetails.values()) {
    // One world-wide InstancedMesh per (material, geometry) batch: instances span the map, so
    // frustum culling is off; non-instanced props are handled by main.js's distance cull.
    const instances = new THREE.InstancedMesh(geometry, material, placements.length);
    instances.castShadow = false; instances.receiveShadow = false;
    instances.frustumCulled = false;
    placements.forEach((p, i) => {
      dummy.position.set(p.x, p.y, p.z); dummy.rotation.set(p.rx, p.ry, p.rz); dummy.scale.set(p.sx, p.sy, p.sz); dummy.updateMatrix();
      instances.setMatrixAt(i, dummy.matrix);
    });
    instances.instanceMatrix.needsUpdate = true;
    scene.add(instances);
  }
  houseDetails.clear();
}
function buildCottage(scene, x, z, variant, rand, assets, options = {}) {
  const y = terrainHeight(x, z), ry = options.ry ?? rand() * Math.PI * 2;
  const style = HOUSE_STYLES[options.style] || {}, h = options.h || 12.5 + rand() * 3;
  const tint = options.tint ?? (Array.isArray(style.tint) ? style.tint[variant % style.tint.length] : style.tint) ?? HOUSE_TINTS[variant % HOUSE_TINTS.length];
  const roofColor = Array.isArray(style.roof) ? style.roof[variant % style.roof.length] : style.roof || 0xb85c3e;
  const lift = style.lift || 0;
  const world = (lx, lz) => [x + lx * Math.cos(ry) + lz * Math.sin(ry), z - lx * Math.sin(ry) + lz * Math.cos(ry)];
  if (assets) {
    const addModel = (key, lx, lz, py, height, modelRy = 0, modelTint) => {
      const [wx, wz] = world(lx, lz);
      registerModel(key, scene, { x: wx, y: y - 0.3 + lift + py, z: wz, height, ry: ry + modelRy, tint: modelTint, shadow: false });
    };
    addModel('fantasy/wall-door', 0, h * 0.5, 0, h, Math.PI / 2, tint);
    addModel('fantasy/wall', 0, -h * 0.5, 0, h, Math.PI / 2, tint);
    addModel('fantasy/wall-window-small', h * 0.5, 0, 0, h, 0, tint);
    addModel('fantasy/wall-window-small', -h * 0.5, 0, 0, h, 0, tint);
    for (const lx of [-h * 0.5, h * 0.5]) {
      const [wx, wz] = world(lx, 0);
      addHouseDetail('window-glow', windowMat, wx, y - 0.3 + lift + h * 0.62, wz, 0.16, 1.8, 1.35, ry);
    }
    const roofH = h * (style.flatRoof ? 0.20 : Math.min(0.42, 0.34 + (variant % 3) * 0.05));
    const roofBaseY = y - 0.3 + lift + h - 0.25;
    addHouseDetail('gable-roof', roofMaterial(roofColor), x, roofBaseY, z, h * 1.18, roofH, h * 1.18, ry, gableRoofGeometry);
    addHouseDetail('roof-ridge', wood, x, roofBaseY + roofH + 0.12, z, 0.55, 0.5, h * 1.22, ry);
    for (const side of [-1, 1]) {
      const [ex, ez] = world(side * h * 0.59, 0);
      addHouseDetail('roof-eave', wood, ex, roofBaseY + 0.05, ez, 0.35, 0.55, h * 1.2, ry);
    }
    if (options.extras !== false) {
      addModel('fantasy/fence', -7, 6, -0.5, 2.9, 0.3);
      addModel('fantasy/hedge', 7, 5, 0, 1.5);
      if (options.lanterns ?? options.core ?? true) addModel('fantasy/lantern', 5.5, 7, 0, 6.2);
    }
    if (style.stilts) {
      const postMat = mat('houseStilt', 0x684832), floorMat = mat('houseStiltFloor', 0xb08a5c);
      for (const lx of [-h * 0.36, h * 0.36]) for (const lz of [-h * 0.36, h * 0.36]) {
        const [wx, wz] = world(lx, lz); addHouseDetail('stilt-post', postMat, wx, y + 2.4, wz, 0.8, 4.8, 0.8, ry);
      }
      addHouseDetail('stilt-floor', floorMat, x, y + 4.45, z, h + 2, 0.75, h + 2, ry);
      for (const lx of [-h * 0.3, h * 0.3]) {
        const [wx, wz] = world(lx, -h * 0.25); addHouseDetail('stilt-stair', wood, wx, y + 2.1, wz, 0.45, 4.2, 0.45, ry);
      }
    }
    if (variant % 2 === 0) {
      const chimneyMat = mat('houseChimney', options.style === 'snow' ? 0xaeb5b9 : 0x887b70);
      const [cx, cz] = world(h * 0.26, -h * 0.2);
      const chimneyY = roofBaseY + roofH * 0.55;
      addHouseDetail('house-chimney', chimneyMat, cx, chimneyY, cz, 1.6, 4.4, 1.6, ry);
      addHouseDetail('house-chimney-cap', shadowStone, cx, chimneyY + 2.45, cz, 2, 0.5, 2, ry);
      for (let puff = 0; puff < 3; puff++) {
        const [sx, sz] = world(h * 0.26 + 0.65 + puff * 0.4, -h * 0.2 - puff * 0.18);
        addHouseDetail('chimney-smoke', chimneySmokeMaterial, sx, chimneyY + 2.9 + puff * 1.35, sz, 1.2 + puff * 0.6, 1.2 + puff * 0.6, 1.2 + puff * 0.6, 0, unitSphere);
      }
    }
    if (variant % 3 === 0) {
      const [dx, dz] = world(h * 0.3, 0);
      const dormerY = roofBaseY + roofH * 0.4;
      const dormerWall = mat('houseDormer', tint);
      addHouseDetail('dormer-body', dormerWall, dx, dormerY, dz, 2.2, 2.6, 2.6, ry);
      addHouseDetail('dormer-roof', roofMaterial(roofColor), dx, dormerY + 1.15, dz, 3, 1.4, 3.2, ry + Math.PI / 2, gableRoofGeometry);
      const [wx, wz] = world(h * 0.3, 1.42);
      addHouseDetail('dormer-window', windowMat, wx, dormerY, wz, 1.25, 1.45, 0.12, ry);
    }
  } else {
    const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry; g.scale.setScalar(0.82); scene.add(g);
    const w = 9 + rand() * 3.5, d = 7 + rand() * 2.5, bodyH = 5.5 + rand() * 1.8;
    box(g, stone, 0, 0.8, 0, w + 1, 1.6, d + 1); box(g, mat(`cottage${variant}`, [0xc6a77d, 0xb8c2a0, 0xd2b58e, 0xb68b71, 0xc7c1a7, 0x9fb4a7][variant % 6]), 0, bodyH / 2 + 1.4, 0, w, bodyH, d);
    mesh(g, gableRoofGeometry, roofMaterial([0xb85c3e, 0xa84f34, 0xa8683f, 0x9c5a44, 0x6d7a44, 0x7d9b8a][variant % 6]), 0, bodyH + 1.2, 0, w + 2.4, 3.2, d + 2.4);
    box(g, windowMat, 0, bodyH * 0.62 + 1, d / 2 + 0.18, 1.4, 1.8, 0.2);
  }
  colliders.push({ x, z, r: Math.max(9, h * 0.62) });
}
function buildSettlementHouses(scene, rand, assets) {
  const result = { total: 0, districts: Object.fromEntries(HOUSE_PLACEMENTS.map(p => [p.district, { placed: 0, skipped: 0 }])) };
  const occupied = [];
  HOUSE_PLACEMENTS.forEach((district, dIndex) => {
    for (let slot = 0; slot < district.count; slot++) {
      const baseAngle = district.phase + slot * Math.PI * 2 / district.count;
      let chosen = null;
      for (let attempt = 0; attempt < 96 && !chosen; attempt++) {
        const ring = Math.floor(attempt / 24), turn = attempt % 24;
        const angle = baseAngle + (turn - 11.5) * 0.07 + ring * 0.025;
        const radius = district.radius + ring * 5 + (turn % 3 - 1) * 2.5;
        const x = district.x + Math.sin(angle) * radius, z = district.z - Math.cos(angle) * radius;
        if (nearRoad(x, z, 18) || nearRoute(x, z, LOW_CAUSEWAY_ROUTE, 17) || nearRoute(x, z, HIGH_TERRACE_ROUTE, 17)) continue;
        if (district.dry && terrainHeight(x, z) <= 1.2) continue;
        if (colliders.some(c => Math.hypot(x - c.x, z - c.z) < c.r + 10)) continue;
        if (occupied.some(p => Math.hypot(x - p.x, z - p.z) < 20)) continue;
        const half = 6.2, heights = [terrainHeight(x - half, z - half), terrainHeight(x + half, z - half), terrainHeight(x - half, z + half), terrainHeight(x + half, z + half)];
        if (Math.max(...heights) - Math.min(...heights) > 6) continue;
        chosen = { x, z, angle };
      }
      if (!chosen) { result.districts[district.district].skipped++; continue; }
      occupied.push(chosen);
      const facing = Math.atan2(district.x - chosen.x, district.z - chosen.z);
      const variant = (dIndex + slot) % HOUSE_TINTS.length;
      buildCottage(scene, chosen.x, chosen.z, variant, rand, assets, { ry: facing, style: district.style, lanterns: district.lanterns ?? false, h: 11 + rand() * 5 });
      result.districts[district.district].placed++; result.total++;
    }
  });
  return result;
}
function buildDressing(scene, updates, assets) {
  const rand = seeded();
  let planted = 0, tries = 0;
  while (planted < 150 && tries++ < 4000) {
    const x = -900 + rand() * 1800, z = -640 + rand() * 1280;
    if (Math.abs(z - riverZ(x)) < 66 || nearRoute(x, z, LOW_CAUSEWAY_ROUTE, 46) || nearRoute(x, z, HIGH_TERRACE_ROUTE, 46) || nearRoad(x, z, 14)) continue;
    if (Math.hypot(x, z - 118) < 36 || (z > 50 && z < 210 && Math.abs(x) < 145) || (z < 135 && z > -220 && Math.abs(x) < 72)) continue;
    if (DISTRICTS.some(p => Math.hypot(x - p.x, z - p.z) < 40)) continue;
    if (LANDMARKS.some(p => Math.hypot(x - p.x, z - p.z) < 58)) continue;
    const r = 4 + rand() * 2.5, h = 10 + rand() * 7; buildTree(scene, x, z, r, h, rand() < 0.18, rand, assets);
    planted++;
  }
  const homes = [[-330,-70],[-250,-5],[-78,18],[82,10],[335,-95],[90,220],[640,330],[-640,300],[420,520],[-420,-420]];
  // Distinct midground silhouettes frame the fork without crowding its center.
  for (const [x, z, r, h] of [[-178,-18,7,16], [188,-32,7,16], [-218,-106,6,13], [220,-128,6,14], [-82,-176,5,12], [86,-196,5,13]]) buildTree(scene, x, z, r, h, false, rand, assets);
  const shrubMat = mat('midgroundShrub', 0x557650), shrubLight = mat('midgroundShrubLight', 0x71885b);
  for (const [x, z] of [[-160,-8],[164,-12],[-205,-80],[205,-90],[-92,-145],[96,-174]]) {
    if (assets) {
      placeModel(assets, 'nature/plant_bushLarge', scene, { x, y: terrainHeight(x, z), z, height: 3.6, tint: 0x8a9a68 });
      placeModel(assets, 'nature/plant_bush', scene, { x: x + 2.6, y: terrainHeight(x + 2.6, z - 0.8), z: z - 0.8, height: 2.6, tint: 0x8a9a68 });
      continue;
    }
    const y = terrainHeight(x, z);
    mesh(scene, unitSphere, shrubMat, x, y + 1.4, z, 4.2, 1.8, 3.2);
    mesh(scene, unitSphere, shrubLight, x + 2.2, y + 1.25, z - 0.8, 2.7, 1.5, 2.3);
  }
  homes.forEach(([x,z], i) => buildCottage(scene, x, z, i, rand, assets));
  const houseCounts = buildSettlementHouses(scene, rand, assets);
  flushHouseDetails(scene);
  // Fork marker near spawn; split arrow boards point down each branch.
  const y = terrainHeight(-20, 104), post = new THREE.Group(); post.position.set(-20, y, 104); scene.add(post);
  cyl(post, mat('darkWood', 0x7d5a38), 0, 5.5, 0, 0.52, 0.68, 11, 8);
  // Ground-contact collar at the fork post base: soil disc + 3 stones, like the tree bases.
  const collarDisc = mesh(post, cachedGeometry('poleCollarDisc', () => new THREE.CylinderGeometry(1.05, 1.2, 0.18, 12)), mat('poleCollarSoil', 0x3a2c20, 1), 0, 0.04, 0);
  for (const [sx, sz, sr] of [[1.35, 0.55, 0.85], [-1.15, 1.25, 1.0], [0.35, -1.45, 0.7]]) {
    const st = mesh(post, cachedGeometry('poleCollarStone', () => new THREE.DodecahedronGeometry(0.32, 0)), mat('poleCollarStoneMat', 0x9a958c, 0.9), sx, 0.06, sz, sr, sr * 0.62, sr * 1.05);
    st.castShadow = false;
  }
  collarDisc.castShadow = false;
  for (const [side, label] of [[-1, 'CAUSEWAY'], [1, 'TERRACE']]) {
    const x = side * 4.1; box(post, mat('board', 0xc7a06b, 0.8, { emissive: 0x2a1c0e, emissiveIntensity: 0.35 }), x, 7.5, 0, 8.2, 1.9, 0.48);
    const tip = mesh(post, new THREE.ConeGeometry(0.82, 1, 3), mat('board'), x + side * 4.45, 7.5, 0, 1.65, 1.9, 0.6, -side * Math.PI / 2); tip.rotation.z = -side * Math.PI / 2;
    const canvas = document.createElement('canvas'); canvas.width = 320; canvas.height = 80; const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#f3e5c3'; ctx.fillRect(0,0,320,80); ctx.strokeStyle = '#463829'; ctx.lineWidth = 6; ctx.strokeRect(3,3,314,74);
    ctx.fillStyle = '#463829'; ctx.font = 'bold 42px Georgia'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(label, 160, 40);
    const tex = new THREE.CanvasTexture(canvas); tex.colorSpace = THREE.SRGBColorSpace;
    const matS = new THREE.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: 0xffffff, emissiveIntensity: 0.22, side: THREE.FrontSide });
    for (const z of [0.28, -0.28]) {
      const sign = box(post, matS, x, 7.5, z, 7.6, 1.9, 0.05, (z < 0 ? Math.PI : 0));
    }
  }
  // Stone well waymarkers beside the fork, mid-terrace and the harbor approach.
  for (const [wx, wz, wry] of [[14, 96, 0.5], [92, 2, -0.8], [-196, 78, 1.15]]) buildWell(scene, wx, wz, wry, assets);
  if (assets) placeModel(assets, 'nature/sign', scene, { x: -14, y: terrainHeight(-14, 110), z: 110, height: 3.4, ry: 0.4 });
  // Low timber fences trace exposed segments of the upper terrace trail.
  for (let i = 5; i < HIGH_TERRACE_ROUTE.length - 1; i++) {
    const a = HIGH_TERRACE_ROUTE[i], b = HIGH_TERRACE_ROUTE[i + 1], dx = b.x - a.x, dz = b.z - a.z, len = Math.hypot(dx, dz), nx = dz / len, nz = -dx / len;
    const ax = a.x + nx * 6, az = a.z + nz * 6, bx = b.x + nx * 6, bz = b.z + nz * 6;
    if (assets) {
      const hasFence = assets.models.has('fantasy/fence');
      if (hasFence) {
        // Fence models spaced along the offset segment instead of posts and planks.
        const count = Math.max(1, Math.round(len / 5.5));
        for (let s = 0; s < count; s++) {
          const t = (s + 0.5) / count, px = THREE.MathUtils.lerp(ax, bx, t), pz = THREE.MathUtils.lerp(az, bz, t);
          registerModel('fantasy/fence', scene, { x: px, y: terrainHeight(px, pz) - 0.55, z: pz, height: 2.7, ry: -Math.atan2(dz, dx) });
        }
        continue;
      }
      // A model was missing: fall back to the procedural planks for this segment.
    }
    for (const t of [0, 1]) { const px = t ? bx : ax, pz = t ? bz : az; cyl(scene, wood, px, terrainHeight(px, pz) + 1.1, pz, 0.27, 0.34, 2.2, 7); }
    const segments = Math.max(1, Math.ceil(len / 5));
    for (let s = 0; s < segments; s++) {
      const t0 = s / segments, t1 = (s + 1) / segments;
      const x0 = THREE.MathUtils.lerp(ax, bx, t0), z0 = THREE.MathUtils.lerp(az, bz, t0), x1 = THREE.MathUtils.lerp(ax, bx, t1), z1 = THREE.MathUtils.lerp(az, bz, t1);
      const plank = box(scene, wood, (x0 + x1) / 2, (terrainHeight(x0, z0) + terrainHeight(x1, z1)) * 0.5 + 1.2, (z0 + z1) / 2, Math.hypot(x1 - x0, z1 - z0), 0.32, 0.32, Math.atan2(z1 - z0, x1 - x0));
      plank.rotation.z = Math.atan2(terrainHeight(x1, z1) - terrainHeight(x0, z0), Math.hypot(x1 - x0, z1 - z0));
    }
  }
  return houseCounts;
}
export function buildLandmarks(scene, assets = null) {
  colliders.length = 0; const updates = [], beaconsByLandmark = [], targets = [], builders = [buildTower, buildWindmill, buildObservatory, buildHarbor, buildMarket];
  const heights = [64, 68, 80, 48, 48], verticalScales = [1, 1, 1, 1, 1];
  LANDMARKS.forEach((p, i) => {
    const g = baseGroup(scene, p, heights[i], verticalScales[i]); beaconsByLandmark.push(g.children.find(o => o.userData.beacon));
    builders[i](g, updates, assets); colliders.push({ x: p.x, z: p.z, r: i === 2 ? 17 : 18 });
    const marker = new THREE.Group(); marker.position.set(p.x, terrainHeight(p.x, p.z) + 0.12, p.z); scene.add(marker);
    const ringMaterial = new THREE.MeshBasicMaterial({ color: 0xffbd4f, transparent: true, opacity: 0.95, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
    const ring = new THREE.Mesh(new THREE.RingGeometry(2.15, 2.42, 40), ringMaterial); ring.rotation.x = -Math.PI / 2; ring.renderOrder = 4; marker.add(ring);
    const pillarMaterial = new THREE.MeshBasicMaterial({ color: 0xffb849, transparent: true, opacity: 0.15, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, toneMapped: false });
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.65, 22, 12, 1, true), pillarMaterial);
    pillar.position.y = 11; pillar.renderOrder = 4; marker.add(pillar);
    marker.visible = false; targets.push({ marker, ring, pillar, completed: false });
  });
  const houses = buildDressing(scene, updates, assets);
  flushModelBatches(assets);
  const beacons = []; scene.traverse(o => { if (o.userData.beacon) beacons.push(o); });
  function setTargets(nextIndex, thenIndex) {
    targets.forEach((target, index) => {
      const next = index === nextIndex && !target.completed, then = index === thenIndex && !target.completed;
      target.marker.visible = next || then || target.completed;
      target.pillar.visible = next;
      target.ring.material.color.setHex(target.completed ? 0xffd16d : next ? 0xffbd4f : 0xd7dfc5);
      target.ring.material.opacity = target.completed ? 0.92 : then ? 0.64 : 0.95;
    });
  }
  function reset() {
    beaconsByLandmark.forEach((beacon, index) => {
      if (!beacon) return;
      delete beacon.userData.completed;
      beacon.material.color.setHex(LANDMARKS[index].color); beacon.material.opacity = 0.32;
      targets[index].completed = false; targets[index].marker.visible = false; targets[index].pillar.visible = false;
    });
  }
  return { setTargets, setCompleted(index) {
    const beacon = beaconsByLandmark[index], target = targets[index];
    if (beacon) { beacon.userData.completed = true; beacon.material.color.setHex(0xffc45f); beacon.material.opacity = 0.34; }
    if (target) { target.completed = true; target.pillar.visible = false; target.marker.visible = true; target.ring.material.color.setHex(0xffd16d); }
  }, houses, reset, update(timeSeconds) {
    for (const fn of updates) fn(timeSeconds);
    for (const target of targets) if (target.marker.visible && !target.completed && target.pillar.visible) {
      const pulse = 0.88 + (Math.sin(timeSeconds * 3.2) + 1) * 0.16;
      target.ring.scale.setScalar(pulse); target.ring.material.opacity = 0.72 + (Math.sin(timeSeconds * 3.2) + 1) * 0.12;
      target.pillar.material.opacity = 0.11 + (Math.sin(timeSeconds * 2.1) + 1) * 0.025;
    }
    for (const b of beacons) if (!b.userData.completed) b.material.opacity = 0.2 + (0.08 * (0.5 + 0.5 * Math.sin(timeSeconds * 1.8 + b.position.x)));
    for (const l of glowMats) if (l.parent) l.material.emissiveIntensity = 1.55 + Math.sin(timeSeconds * 3.1 + l.position.x * 0.7) * 0.28;
  } };
}
