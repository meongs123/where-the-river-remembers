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
