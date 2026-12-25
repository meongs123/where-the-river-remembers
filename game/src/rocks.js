import * as THREE from '../vendor/three.module.min.js';

const geometryCache = [];
const materialCache = {
  rock: new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.95, metalness: 0.02 }),
  snow: new THREE.MeshStandardMaterial({ color: 0xe2edf4, vertexColors: true, roughness: 0.92, metalness: 0.01 }),
  wet: new THREE.MeshStandardMaterial({ color: 0x777b80, vertexColors: true, roughness: 0.55, metalness: 0.04 })
};
// Single material for every instanced boulder. Snow/wet distinction is already carried by the
// per-instance tint (pale / dark), so the instanced path shares one material instead of 3.
const boulderMaterial = new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.9 });
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

function hash(...values) {
  let n = 0x811c9dc5;
  for (const value of values) {
    const v = Math.floor(Number(value) * 1000) | 0;
    n ^= v;
    n = Math.imul(n, 0x01000193);
    n ^= n >>> 13;
  }
  n ^= n >>> 16; n = Math.imul(n, 0x7feb352d); n ^= n >>> 15;
  n = Math.imul(n, 0x846ca68b); n ^= n >>> 16;
  return (n >>> 0) / 4294967296;
}

function makeBoulderGeometry(variant) {
  const geometry = new THREE.IcosahedronGeometry(1, 1);
  const position = geometry.attributes.position;
  const colors = [];
  const directions = new Map();
  const variantOffset = variant * 17.173;
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i), y = position.getY(i), z = position.getZ(i);
    const length = Math.hypot(x, y, z) || 1;
    const dx = x / length, dy = y / length, dz = z / length;
    // Quantized unit direction is shared by duplicated/welded source vertices.
    const key = `${Math.round(dx * 10000)},${Math.round(dy * 10000)},${Math.round(dz * 10000)}`;
    let factor = directions.get(key);
    if (factor === undefined) {
      factor = 0.72 + hash(dx + variantOffset, dy - variantOffset, dz + variantOffset * 0.37) * 0.56;
      directions.set(key, factor);
    }
    let px = dx * factor, py = dy * factor * 0.78, pz = dz * factor;
    if (py < -0.55) py = -0.55 - (Math.abs(py) - 0.55) * 0.18;
    position.setXYZ(i, px, py, pz);
    const moss = clamp((py - 0.34) * 1.8, 0, 1);
    const crevice = factor < 0.88 ? (0.88 - factor) * 2.1 : 0;
    const r = THREE.MathUtils.lerp(1, 0.55, moss) * (1 - crevice * 0.38);
    const g = THREE.MathUtils.lerp(1, 0.72, moss) * (1 - crevice * 0.40);
    const b = THREE.MathUtils.lerp(1, 0.42, moss) * (1 - crevice * 0.42);
    colors.push(r, g, b);
  }
  position.needsUpdate = true;
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  const faceted = geometry.toNonIndexed();
  faceted.computeVertexNormals();
  faceted.computeBoundingSphere();
  faceted.name = `natural-boulder-${variant}`;
  return faceted;
}

export function boulderGeometries() {
  if (geometryCache.length !== 6) {
    for (let i = 0; i < 6; i++) geometryCache[i] = makeBoulderGeometry(i);
  }
  return geometryCache;
}

function spotColor(spot, salt = 0) {
  const supplied = spot.tint == null ? 0x988b79 : spot.tint;
  const base = new THREE.Color(supplied);
  const variation = 0.88 + hash(spot.x, spot.z, salt, spot.s) * 0.22;
  base.multiplyScalar(variation);
  return base;
}

function addInstance(groups, spot, index) {
  const s = Math.max(0.12, spot.s || 1);
  const variant = Math.floor(hash(spot.x, spot.z, index, s) * 3) % 3;
  const large = s >= 3.2;
  // One world-wide InstancedMesh per (variant, large): 6 batches. Instances span the map, so
  // frustum culling is off; the large/small split only drives the shadow pass.
  const key = `${variant}|${large ? 1 : 0}`;
  if (!groups.has(key)) groups.set(key, { variant, large, items: [] });
  groups.get(key).items.push({ ...spot, s, variant, index });
}

function appendSpot(groups, spot, index) {
  addInstance(groups, spot, index);
  if (!spot.cluster) return;
  const s = Math.max(0.12, spot.s || 1), angle = hash(spot.x, spot.z, index, 31) * Math.PI * 2;
  for (let j = 0; j < 2; j++) {
    const a = angle + j * (1.75 + hash(spot.x, spot.z, j, 41) * 0.55);
    const radius = s * (0.72 + hash(spot.x, spot.z, j, 53) * 0.28);
    const satellite = {
      ...spot,
      x: spot.x + Math.cos(a) * radius,
      z: spot.z + Math.sin(a) * radius,
      s: s * (0.32 + hash(spot.x, spot.z, j, 61) * 0.18),
      cluster: false,
      ry: (spot.ry || 0) + hash(spot.x, spot.z, j, 71) * Math.PI * 2
    };
    appendSpot(groups, satellite, index * 3 + j + 1);
  }
}

function flushGroups(parent, groups, heightAt) {
  const dummy = new THREE.Object3D();
  for (const batch of groups.values()) {
    const mesh = new THREE.InstancedMesh(geometryCache[batch.variant], boulderMaterial, batch.items.length);
    mesh.castShadow = batch.large;
    mesh.receiveShadow = true;
    batch.items.forEach((spot, i) => {
      const s = spot.s;
      const hx = hash(spot.x, spot.z, spot.index, 81), hz = hash(spot.x, spot.z, spot.index, 91);
      dummy.position.set(spot.x, (heightAt ? heightAt(spot.x, spot.z) : (spot.y || 0)) + s * 0.32, spot.z);
      dummy.rotation.set((hx - 0.5) * 0.35 + (spot.tilt || 0), spot.ry == null ? hash(spot.x, spot.z, spot.index, 101) * Math.PI * 2 : spot.ry, (hz - 0.5) * 0.35);
      dummy.scale.set(s * (0.85 + hx * 0.5), s * (0.62 + hz * 0.45), s * (0.85 + hash(spot.x, spot.z, spot.index, 111) * 0.5));
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      mesh.setColorAt(i, spotColor(spot, spot.index));
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.frustumCulled = false;
    parent.add(mesh);
  }
}

export function buildBoulders(parent, spots, heightAt) {
  if (!spots || spots.length === 0) return [];
  boulderGeometries();
  const groups = new Map();
  spots.forEach((spot, i) => appendSpot(groups, spot, i));
  flushGroups(parent, groups, heightAt);
  return [...groups.values()].map(batch => batch.items.length);
}

export function addBoulder(parent, x, y, z, s, ry = 0, mat = 'rock') {
  const geometries = boulderGeometries();
  const variant = Math.floor(hash(x, z, s, 127) * 6) % 6;
  const mesh = new THREE.Mesh(geometries[variant], materialCache[materialCache[mat] ? mat : 'rock']);
  const hx = hash(x, z, s, 131), hz = hash(x, z, s, 137);
  mesh.position.set(x, y + s * 0.32, z);
  mesh.rotation.set((hx - 0.5) * 0.28, ry, (hz - 0.5) * 0.28);
  mesh.scale.set(s * (0.85 + hx * 0.5), s * (0.62 + hz * 0.45), s * (0.85 + hash(x, z, s, 139) * 0.5));
  mesh.castShadow = true; mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}
