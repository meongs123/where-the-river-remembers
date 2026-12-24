import * as THREE from '../vendor/three.module.min.js';
import { GLTFLoader } from '../vendor/addons/loaders/GLTFLoader.min.js';
import * as SkeletonUtils from '../vendor/addons/utils/SkeletonUtils.min.js';

export const MANIFEST = {
  'characters/Barbarian': 'characters/Barbarian.glb',
  'characters/Mage': 'characters/Mage.glb',
  'characters/Rogue_Hooded': 'characters/Rogue_Hooded.glb',
  'fantasy/banner-green': 'fantasy/banner-green.glb',
  'fantasy/banner-red': 'fantasy/banner-red.glb',
  'fantasy/cart': 'fantasy/cart.glb',
  'fantasy/fence-gate': 'fantasy/fence-gate.glb',
  'fantasy/fence': 'fantasy/fence.glb',
  'fantasy/fountain-center': 'fantasy/fountain-center.glb',
  'fantasy/hedge': 'fantasy/hedge.glb',
  'fantasy/lantern': 'fantasy/lantern.glb',
  'fantasy/overhang': 'fantasy/overhang.glb',
  'fantasy/planks': 'fantasy/planks.glb',
  'fantasy/rock-large': 'fantasy/rock-large.glb',
  'fantasy/roof': 'fantasy/roof.glb',
  'fantasy/stall-green': 'fantasy/stall-green.glb',
  'fantasy/stall-red': 'fantasy/stall-red.glb',
  'fantasy/stall': 'fantasy/stall.glb',
  'fantasy/tree-high-round': 'fantasy/tree-high-round.glb',
  'fantasy/tree': 'fantasy/tree.glb',
  'fantasy/wall-door': 'fantasy/wall-door.glb',
  'fantasy/wall-window-small': 'fantasy/wall-window-small.glb',
  'fantasy/wall': 'fantasy/wall.glb',
  'fantasy/windmill': 'fantasy/windmill.glb',
  'nature/bridge_center_wood': 'nature/bridge_center_wood.glb',
  'nature/bridge_side_wood': 'nature/bridge_side_wood.glb',
  'nature/canoe': 'nature/canoe.glb',
  'nature/flower_redA': 'nature/flower_redA.glb',
  'nature/flower_yellowA': 'nature/flower_yellowA.glb',
  'nature/grass_large': 'nature/grass_large.glb',
  'nature/log': 'nature/log.glb',
  'nature/mushroom_red': 'nature/mushroom_red.glb',
  'nature/plant_bush': 'nature/plant_bush.glb',
  'nature/plant_bushLarge': 'nature/plant_bushLarge.glb',
  'nature/rock_largeA': 'nature/rock_largeA.glb',
  'nature/sign': 'nature/sign.glb',
  'nature/stone_largeA': 'nature/stone_largeA.glb',
  'nature/stump_round': 'nature/stump_round.glb',
  'nature/tree_default': 'nature/tree_default.glb',
  'nature/tree_oak': 'nature/tree_oak.glb',
  'nature/tree_pineRoundA': 'nature/tree_pineRoundA.glb',
  'nature/tree_pineTallA_detailed': 'nature/tree_pineTallA_detailed.glb',
  'nature/tree_tall': 'nature/tree_tall.glb',
  'pirate/barrel': 'pirate/barrel.glb',
  'pirate/boat-row-large': 'pirate/boat-row-large.glb',
  'pirate/boat-row-small': 'pirate/boat-row-small.glb',
  'pirate/bottle': 'pirate/bottle.glb',
  'pirate/chest': 'pirate/chest.glb',
  'pirate/crate': 'pirate/crate.glb',
  'pirate/flag': 'pirate/flag.glb',
  'pirate/grass-patch': 'pirate/grass-patch.glb',
  'pirate/mast': 'pirate/mast.glb',
  'pirate/rocks-a': 'pirate/rocks-a.glb',
  'pirate/rocks-b': 'pirate/rocks-b.glb',
  'pirate/rocks-c': 'pirate/rocks-c.glb',
  'pirate/structure-platform-dock': 'pirate/structure-platform-dock.glb',
  'pirate/structure': 'pirate/structure.glb',
  'pirate/tower-complete-large': 'pirate/tower-complete-large.glb',
  'pirate/tower-complete-small': 'pirate/tower-complete-small.glb'
};

const BATCH_SIZE = 8;

export async function loadAssets(onProgress = () => {}) {
  const loader = new GLTFLoader();
  const models = new Map();
  const failed = [];
  const keys = Object.keys(MANIFEST);
  const total = keys.length;
  for (let i = 0; i < total; i += BATCH_SIZE) {
    const batch = keys.slice(i, i + BATCH_SIZE);
    const results = await Promise.allSettled(batch.map(key =>
      loader.loadAsync(new URL('../assets/' + MANIFEST[key], import.meta.url).href)
    ));
    results.forEach((result, index) => {
      if (result.status === 'fulfilled') models.set(batch[index], result.value);
      else failed.push(batch[index]);
    });
    try { onProgress(models.size, total); } catch (error) { /* progress callbacks must never break loading */ }
  }
  return { models, loaded: models.size, failed };
}

export function placeModel(assets, key, parent, opts = {}) {
  if (!assets || !assets.models || !parent) return null;
  const entry = assets.models.get(key);
  if (!entry) return null;
  const clone = entry.scene.clone();
  const box = new THREE.Box3().setFromObject(clone);
  const size = box.getSize(new THREE.Vector3());
  const targetHeight = opts.height != null ? opts.height : (opts.scale || 1);
  // Flat disc models (fountain-center etc.) have negligible bbox height; scaling by height would
  // blow them up to a 16x16 slab. Fall back to a direct uniform scale instead.
  const scaleFactor = size.y < 0.05 ? (opts.scale || opts.height || 1) : (size.y > 0 ? targetHeight / size.y : 1);
  clone.scale.setScalar(scaleFactor);
  clone.position.set(opts.x || 0, (opts.y || 0) - box.min.y * scaleFactor, opts.z || 0);
  clone.rotation.y = opts.ry || 0;
  const materialMap = new Map();
  const fixedMaterials = new Set();
  clone.traverse(object => {
    if (object.name.includes('%ignore') || object.name === 'fountain-center_1') {
      object.visible = false;
      object.castShadow = false;
      object.receiveShadow = false;
      return;
    }
    if (!object.isMesh) return;
    object.castShadow = opts.shadow !== false;
    object.receiveShadow = opts.shadow !== false;
    if (!fixedMaterials.has(object.material)) {
      fixedMaterials.add(object.material);
      if (object.material.metalness > 0.15) {
        object.material.metalness = 0;
        object.material.roughness = Math.max(object.material.roughness ?? 0.9, 0.85);
      }
    }
    if (opts.tint) {
      if (!materialMap.has(object.material)) materialMap.set(object.material, object.material.clone());
      object.material = materialMap.get(object.material);
      if (object.material.color) {
        object.material.color.multiply(new THREE.Color(opts.tint));
      }
    }
  });
  clone.userData.size = {
    x: size.x * scaleFactor,
    y: size.y * scaleFactor,
    z: size.z * scaleFactor
  };
  parent.add(clone);
  return clone;
}

// ---- Instanced model batches --------------------------------------------------
// Replaces N cloned groups with one InstancedMesh per placement group. Placement
// math mirrors placeModel exactly: same height/scale factor, same y drop by the
// baked bbox min.y, same ry. Static props only - never use for animated things.
export function mergeGeometries(geoms) {
  if (geoms.length === 1) return geoms[0];
  const converted = geoms.map(g => g.index ? g.toNonIndexed() : g);
  const attrs = Object.keys(converted[0].attributes);
  for (const g of converted) for (const a of attrs) if (!g.attributes[a]) throw new Error(`mergeGeometries: attribute '${a}' missing`);
  const counts = converted.map(g => g.attributes.position.count);
  const total = counts.reduce((a, b) => a + b, 0);
  const out = new THREE.BufferGeometry();
  for (const name of attrs) {
    const template = converted[0].attributes[name], item = template.itemSize;
    const arr = new template.array.constructor(total * item);
    let offset = 0;
    converted.forEach((g, i) => { arr.set(g.attributes[name].array, offset); offset += counts[i] * item; });
    out.setAttribute(name, new THREE.BufferAttribute(arr, item));
  }
  converted.forEach((g, i) => { if (g !== geoms[i]) g.dispose(); });
  return out;
}
const modelBakeCache = new Map();
function bakeModel(assets, key) {
  if (modelBakeCache.has(key)) return modelBakeCache.get(key);
  const root = assets.models.get(key).scene;
  root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(root); // same box math placeModel uses
  const size = box.getSize(new THREE.Vector3());
  // Group baked node geometries by material: known models are single-material, but keep
  // it generic - one InstancedMesh per material. Attribute sets that disagree split too.
  const groups = new Map();
  root.traverse(o => {
    if (!o.isMesh || o.name.includes('%ignore')) return;
    const g = o.geometry.clone();
    g.applyMatrix4(o.matrixWorld); // node transform baked in; root's own matrix included, matching box space
    const sig = Object.keys(g.attributes).sort().join(',') + '|' + o.material.uuid;
    if (!groups.has(sig)) groups.set(sig, { material: o.material, geos: [] });
    groups.get(sig).geos.push(g);
  });
  const bake = { box, size, parts: [...groups.values()].map(p => ({ geo: mergeGeometries(p.geos), material: p.material })) };
  modelBakeCache.set(key, bake);
  return bake;
}
export function placeModelBatch(assets, key, parent, placements, opts = {}) {
  if (!assets || !assets.models || !parent || !placements || !placements.length) return null;
  if (!assets.models.has(key)) return null;
  const { box, size, parts } = bakeModel(assets, key);
  const flat = size.y < 0.05;
  const castShadow = opts.shadow !== false;
  const up = new THREE.Vector3(0, 1, 0);
  const q = new THREE.Quaternion(), sv = new THREE.Vector3(), pv = new THREE.Vector3(), m4 = new THREE.Matrix4();
  const created = [];
  for (const part of parts) {
    let mat = part.material;
    if (mat.metalness > 0.15) { mat.metalness = 0; mat.roughness = Math.max(mat.roughness ?? 0.9, 0.85); } // same fix as placeModel
    if (opts.tint) { mat = mat.clone(); mat.color.multiply(new THREE.Color(opts.tint)); }
    const mesh = new THREE.InstancedMesh(part.geo, mat, placements.length);
    placements.forEach((p, i) => {
      const s = flat ? (p.scale || p.height || 1) : (size.y > 0 ? (p.height != null ? p.height : (p.scale || 1)) / size.y : 1);
      q.setFromAxisAngle(up, p.ry || 0); sv.setScalar(s);
      pv.set(p.x || 0, (p.y || 0) - box.min.y * s, p.z || 0);
      mesh.setMatrixAt(i, m4.compose(pv, q, sv));
    });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.frustumCulled = false; // instances span the world; avoid per-IM culling mistakes
    mesh.castShadow = castShadow; mesh.receiveShadow = castShadow;
    parent.add(mesh);
    created.push(mesh);
  }
  return created.length === 1 ? created[0] : created;
}

export function cloneCharacter(assets, key) {
  if (!assets || !assets.models) return null;
  const entry = assets.models.get(key);
  if (!entry) return null;
  const group = SkeletonUtils.clone(entry.scene);
  const fixedMaterials = new Set();
  group.traverse(object => {
    if (object.isMesh) {
      object.castShadow = true;
      object.receiveShadow = true;
      if (!fixedMaterials.has(object.material)) {
        fixedMaterials.add(object.material);
        if (object.material.metalness > 0.15) {
          object.material.metalness = 0;
          object.material.roughness = Math.max(object.material.roughness ?? 0.9, 0.85);
        }
      }
    }
  });
  return { group, clips: entry.animations };
}

export function findClip(clips, names) {
  if (!clips || !names || !names.length) return null;
  for (const clip of clips) {
    if (names.includes(clip.name)) return clip;
  }
  const lowered = names.map(name => name.toLowerCase());
  for (const clip of clips) {
    const name = (clip.name || '').toLowerCase();
    if (lowered.some(candidate => name.includes(candidate))) return clip;
  }
  return null;
}
