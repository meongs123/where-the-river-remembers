import * as THREE from '../vendor/three.module.min.js';
import { DISTRICTS, MAJOR_LANDMARKS, POIS, ROADS, districtAt } from './world-data.js';
import { placeModel, placeModelBatch } from './assets.js';

function mulberry32(a) {
  return function() {
    var t = a += 0x6D2B79F5;
    t = Math.imul(t ^ t >>> 15, t | 1);
    t ^= t + Math.imul(t ^ t >>> 7, t | 61);
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  }
}

function makeLabel(text, scale, accent) {
  const canvas = document.createElement('canvas');
  canvas.width = 512; canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = 'rgba(8,24,26,0.85)';
  ctx.beginPath(); ctx.roundRect(0,0,512,128,20); ctx.fill();
  ctx.strokeStyle = '#c5a059'; ctx.lineWidth = 6; ctx.stroke();
  ctx.fillStyle = '#fdf6e3'; ctx.font = 'bold 44px Georgia';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(text, 256, 64);
  const tex = new THREE.CanvasTexture(canvas);
  const mat = new THREE.SpriteMaterial({ map: tex, depthTest: true });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(scale, scale / 4, 1);
  return sprite;
}

function addLabel(group, text, x, y, z, scale, accent) {
  const sprite = makeLabel(text, scale, accent);
  sprite.position.set(x, y, z);
  group.add(sprite);
}

function box(group, mat, w, h, d, x, y, z, ry) {
  const geo = new THREE.BoxGeometry(w, h, d);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true; mesh.receiveShadow = true;
  mesh.position.set(x, y + h / 2, z);
  if (ry) mesh.rotation.y = ry;
  group.add(mesh);
  return mesh;
}

function cyl(group, mat, rT, rB, h, x, y, z) {
  const geo = new THREE.CylinderGeometry(rT, rB, h, 16);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true; mesh.receiveShadow = true;
  mesh.position.set(x, y + h / 2, z);
  group.add(mesh);
  return mesh;
}

function segmentDistance(x, z, a, b) {
  const dx = b.x - a.x, dz = b.z - a.z;
  const length2 = dx * dx + dz * dz;
  const t = length2 ? Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / length2)) : 0;
  return Math.hypot(x - (a.x + t * dx), z - (a.z + t * dz));
}

export function createContinent(scene, assets, terrainHeight, onDiscover) {
  const group = new THREE.Group(); scene.add(group);
  const discovered = new Set(); let currentDistrict = null;
  const H = (x, z) => terrainHeight(x, z);
  const stone = new THREE.MeshStandardMaterial({ color: 0x888888 });
  const darkWood = new THREE.MeshStandardMaterial({ color: 0x332211 });
  const terracotta = new THREE.MeshStandardMaterial({ color: 0xaa4422 });
  const brass = new THREE.MeshStandardMaterial({ color: 0xccaa00, metalness: 0.8, roughness: 0.2 });
  const crystalMat = new THREE.MeshStandardMaterial({ color: 0x9fe8ff, emissive: 0x2fb9d8, emissiveIntensity: 0.42, flatShading: true, transparent: true, opacity: 0.92 });
  const snowMat = new THREE.MeshStandardMaterial({ color: 0xffffff });
  const reedMat = new THREE.MeshStandardMaterial({ color: 0x526b42 });
  const byId = (items, id) => items.find(item => item.id === id);

  // CRYSTAL SPIRE: a stepped stone plinth supporting an upright shard cluster.
  const spire = byId(MAJOR_LANDMARKS, 'crystal-spire');
  const spX = spire.x, spZ = spire.z, spY = H(spX, spZ);
  cyl(group, stone, 23, 27, 3, spX, spY, spZ);
  cyl(group, stone, 18, 22, 3, spX, spY + 3, spZ);
  cyl(group, stone, 13, 17, 2, spX, spY + 6, spZ);
  const shardGeo = new THREE.OctahedronGeometry(1, 0);
  for (let i = 0; i < 8; i++) {
    const angle = (i / 7) * Math.PI * 2;
    const height = i === 0 ? 44 : 24 + Math.random() * 16;
    const radius = i === 0 ? 0 : 7 + Math.random() * 5;
    const width = 2.5 + Math.random() * 2.5;
    const shard = new THREE.Mesh(shardGeo, crystalMat);
    shard.scale.set(width, height * 0.5, width * (0.85 + Math.random() * 0.3));
    shard.position.set(spX + Math.cos(angle) * radius, spY + 8 + height * 0.5, spZ + Math.sin(angle) * radius);
    shard.rotation.set((Math.random() - 0.5) * 0.28, angle, (Math.random() - 0.5) * 0.28);
    group.add(shard);
  }
  const core = new THREE.Mesh(new THREE.SphereGeometry(1.15, 12, 8), new THREE.MeshBasicMaterial({ color: 0xd9ffff }));
  core.position.set(spX, spY + 11, spZ); group.add(core);

  // FROSTMERE SHRINE
  const frostShrine = byId(MAJOR_LANDMARKS, 'frostmere-shrine');
  const fsX = frostShrine.x, fsZ = frostShrine.z; const fsY = H(fsX, fsZ);
  for (let i = 0; i < 9; i++) {
    const ang = (i / 9) * Math.PI * 2;
    cyl(group, stone, 2, 4, 8 + Math.random() * 5, fsX + Math.cos(ang) * 18, fsY, fsZ + Math.sin(ang) * 18);
  }
  cyl(group, darkWood, 1, 1, 14, fsX, fsY, fsZ);
  const lantern = new THREE.Mesh(new THREE.SphereGeometry(2.2), new THREE.MeshBasicMaterial({ color: 0xffcc00 }));
  lantern.position.set(fsX, fsY + 14, fsZ); group.add(lantern);

  // REEDMARSH GATE
  const reedGateLandmark = byId(MAJOR_LANDMARKS, 'reedmarsh-gate');
  const rmX = reedGateLandmark.x, rmZ = reedGateLandmark.z; const rmY = H(rmX, rmZ);
  box(group, terracotta, 2.2, 22, 2.2, rmX - 9, rmY, rmZ, 0);
  box(group, terracotta, 2.2, 22, 2.2, rmX + 9, rmY, rmZ, 0);
  box(group, terracotta, 24, 2, 3, rmX, rmY + 20, rmZ, 0);
  box(group, terracotta, 24, 2, 3, rmX, rmY + 15, rmZ, 0);
  
  // Reeds
  for (let i = 0; i < 40; i++) {
    const angle = Math.random() * Math.PI * 2;
    const dist = 12 + Math.random() * 18;
    const rx = rmX + Math.cos(angle) * dist;
    const rz = rmZ + Math.sin(angle) * dist;
    const ry = H(rx, rz);
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.18, 5, 8), reedMat);
    cone.position.set(rx, ry + 2.5, rz);
    group.add(cone);
  }

  // Boardwalk
  for (let i = 0; i < 8; i++) {
    box(group, darkWood, 4, 0.5, 2, rmX, rmY, rmZ + 5 + i * 3, 0);
  }

  // Lanterns (if assets available)
  if (assets) {
    const lPos = [
      {x: rmX - 10, y: H(rmX - 10, rmZ - 5), z: rmZ - 5, height: 4.5, ry: 0, tint: 0xffffff},
      {x: rmX + 10, y: H(rmX + 10, rmZ - 5), z: rmZ - 5, height: 4.5, ry: 0, tint: 0xffffff},
      {x: rmX - 10, y: H(rmX - 10, rmZ + 5), z: rmZ + 5, height: 4.5, ry: 0, tint: 0xffffff},
      {x: rmX + 10, y: H(rmX + 10, rmZ + 5), z: rmZ + 5, height: 4.5, ry: 0, tint: 0xffffff}
    ];
    placeModelBatch(assets, 'fantasy/lantern', group, lPos);
  }

  // SUNSPIRE MONOLITH: stepped ochre monument, amber crown, and standing-stone ring.
  const monolith = byId(MAJOR_LANDMARKS, 'sunspire-monolith');
  const smX = monolith.x, smZ = monolith.z, smY = H(smX, smZ);
  const warmStone = new THREE.MeshStandardMaterial({ color: 0xb7783d, roughness: 0.86 });
  const amberCrystal = new THREE.MeshStandardMaterial({ color: 0xffc15b, emissive: 0xc66c18, emissiveIntensity: 0.38, flatShading: true });
  cyl(group, warmStone, 13, 16, 3, smX, smY, smZ);
  cyl(group, warmStone, 10, 13, 4, smX, smY + 3, smZ);
  const obelisk = new THREE.Mesh(new THREE.ConeGeometry(10, 34, 4), warmStone);
  obelisk.position.set(smX, smY + 24, smZ); obelisk.rotation.y = Math.PI / 4; group.add(obelisk);
  const monolithTip = new THREE.Mesh(new THREE.OctahedronGeometry(1, 0), amberCrystal);
  monolithTip.scale.set(3, 8, 3); monolithTip.position.set(smX, smY + 45, smZ); group.add(monolithTip);
  for (let i = 0; i < 6; i++) {
    const a = i * Math.PI / 3, sx = smX + Math.cos(a) * 21, sz = smZ + Math.sin(a) * 21;
    cyl(group, warmStone, 2, 3.2, 11 + (i % 2) * 2, sx, H(sx, sz), sz);
  }
  box(group, terracotta, 0.35, 12, 0.35, smX - 12, smY + 23, smZ + 2, 0);
  box(group, warmStone, 4.5, 3.5, 0.25, smX - 14.2, smY + 31, smZ + 2, 0);
  box(group, terracotta, 0.35, 10, 0.35, smX + 12, smY + 21, smZ - 2, 0);
  const steppeLantern = new THREE.Mesh(new THREE.SphereGeometry(1.1, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffb64d }));
  steppeLantern.position.set(smX + 15, smY + 5, smZ + 15); group.add(steppeLantern);

  // PEARLWATER BEACON: banded lighthouse with gallery, pearl crown, and dock.
  const beacon = byId(MAJOR_LANDMARKS, 'pearlwater-beacon');
  const pbX = beacon.x, pbZ = beacon.z, pbY = H(pbX, pbZ);
  const beaconWhite = new THREE.MeshStandardMaterial({ color: 0xe7e3d2, roughness: 0.7 });
  const beaconTeal = new THREE.MeshStandardMaterial({ color: 0x367f7e, roughness: 0.58 });
  cyl(group, beaconWhite, 5, 7, 5, pbX, pbY, pbZ);
  cyl(group, beaconTeal, 4.2, 5, 9, pbX, pbY + 5, pbZ);
  cyl(group, beaconWhite, 3.5, 4.2, 10, pbX, pbY + 14, pbZ);
  cyl(group, beaconTeal, 2.8, 3.5, 8, pbX, pbY + 24, pbZ);
  cyl(group, beaconWhite, 5.2, 5.2, 1.5, pbX, pbY + 32, pbZ);
  cyl(group, beaconTeal, 2.6, 3, 4, pbX, pbY + 33.5, pbZ);
  const pearl = new THREE.Mesh(new THREE.SphereGeometry(3.2, 16, 12), new THREE.MeshBasicMaterial({ color: 0xc9ffff }));
  pearl.position.set(pbX, pbY + 39.5, pbZ); group.add(pearl);
  for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4;
    cyl(group, beaconWhite, 0.25, 0.25, 2.2, pbX + Math.cos(a) * 5.5, pbY + 32, pbZ + Math.sin(a) * 5.5);
  }
  for (let i = 0; i < 9; i++) box(group, darkWood, 3.2, 0.55, 2.2, pbX - 3 - i * 3.2, H(pbX - 3 - i * 3.2, pbZ + 13), pbZ + 13, 0);

  MAJOR_LANDMARKS.forEach(l => addLabel(group, l.name, l.x, H(l.x, l.z) + 40, l.z, 25, 0xffffff));
  DISTRICTS.forEach(d => {
    if (!MAJOR_LANDMARKS.find(l => l.name === d.name)) {
      addLabel(group, d.name, d.x, H(d.x, d.z) + 48, d.z, 29, d.color);
    }
  });

  // POI prop clusters & Density & District Gates
  const rng = mulberry32(1234);
  const batches = {};
  const push = (key, x, z, height, ry, tint) => {
    if (!key) return;
    const fullKey = key + '|' + (tint || '');
    if (!batches[fullKey]) {
      batches[fullKey] = { key, tint: tint || null, placements: [] };
    }
    batches[fullKey].placements.push({ x, y: H(x, z), z, height, ry: ry || 0 });
  };

  (POIS || []).forEach(p => {
    const kind = p.kind || 'default';
    switch (kind) {
      case 'shrine':
        push('fantasy/lantern', p.x, p.z, 5, 0);
        for (let i = 0; i < 3; i++) {
          const a = (i / 3) * Math.PI * 2;
          push('nature/stone_largeA', p.x + Math.cos(a) * 4, p.z + Math.sin(a) * 4, 2.2, a);
        }
        push('fantasy/banner-green', p.x + 2, p.z + 2, 8, 0, 0x44aa66);
        break;
      case 'well':
        for (let i = 0; i < 4; i++) {
          const a = (i / 4) * Math.PI * 2;
          push('nature/stone_largeA', p.x + Math.cos(a) * 3, p.z + Math.sin(a) * 3, 2, a);
        }
        box(group, darkWood, 0.6, 5, 0.6, p.x - 1.2, H(p.x - 1.2, p.z), p.z);
        box(group, darkWood, 0.6, 5, 0.6, p.x + 1.2, H(p.x + 1.2, p.z), p.z);
        push('fantasy/lantern', p.x, p.z, 4.5, 0);
        break;
      case 'arch':
        push('fantasy/fence-gate', p.x, p.z, 9, rng() * Math.PI * 2);
        push('fantasy/lantern', p.x - 6, p.z, 4, 0);
        push('fantasy/lantern', p.x + 6, p.z, 4, 0);
        break;
      case 'camp':
        push('fantasy/cart', p.x, p.z, 3, 0);
        push('pirate/barrel', p.x + 2, p.z + 1, 2.4, 0);
        push('pirate/barrel', p.x - 2, p.z - 1, 2.4, 0);
        push('nature/log', p.x + 1, p.z - 2, 1.6, 0);
        push('fantasy/lantern', p.x - 1, p.z + 2, 4, 0);
        break;
      case 'ruin':
        push('pirate/rocks-a', p.x, p.z, 6, 0);
        push('fantasy/wall', p.x + 3, p.z, 8, 1.5);
        push('nature/stone_largeA', p.x - 3, p.z, 3, 0);
        break;
      case 'dock':
        push('fantasy/planks', p.x, p.z, 1.2, 0);
        push('pirate/barrel', p.x + 1, p.z, 2.4, 0);
        push('pirate/barrel', p.x - 1, p.z, 2.4, 0);
        push('pirate/crate', p.x, p.z + 2, 2.2, 0);
        push('fantasy/lantern', p.x, p.z - 2, 4, 0);
        break;
      case 'tower':
        push('pirate/tower-complete-small', p.x, p.z, 17, 0);
        push('fantasy/banner-red', p.x + 2, p.z, 9, 0, 0xaa3333);
        push('fantasy/lantern', p.x - 2, p.z, 4, 0);
        break;
      case 'grove':
        for (let i = 0; i < 3; i++) {
          const a = (i / 3) * Math.PI * 2;
          push('nature/tree_oak', p.x + Math.cos(a) * 7, p.z + Math.sin(a) * 7, 25, a);
        }
        for (let i = 0; i < 3; i++) {
          const a = (i / 3) * Math.PI * 2 + 0.5;
          push('nature/mushroom_red', p.x + Math.cos(a) * 3, p.z + Math.sin(a) * 3, 1.4, a);
        }
        push('fantasy/lantern', p.x, p.z, 4, 0);
        break;
      case 'falls':
        push('pirate/rocks-b', p.x - 4, p.z, 7, 0);
        push('pirate/rocks-b', p.x + 4, p.z, 7, 0);
        {
          const discGeo = new THREE.CircleGeometry(7, 16);
          discGeo.rotateX(-Math.PI / 2);
          const discMat = new THREE.MeshBasicMaterial({ color: 0x2e9db8, transparent: true, opacity: 0.8 });
          const discM = new THREE.Mesh(discGeo, discMat);
          discM.position.set(p.x, H(p.x, p.z) + 0.25, p.z);
          group.add(discM);
        }
        push('fantasy/lantern', p.x, p.z, 4, 0);
        break;
      case 'gate':
        push('fantasy/fence-gate', p.x, p.z, 10, 0);
        push('fantasy/banner-red', p.x - 3, p.z, 9, 0, 0xaa3333);
        push('fantasy/banner-green', p.x + 3, p.z, 9, 0, 0x44aa66);
        push('fantasy/lantern', p.x - 4, p.z, 4, 0);
        push('fantasy/lantern', p.x + 4, p.z, 4, 0);
        break;
      default:
        push('fantasy/lantern', p.x, p.z, 4, 0);
        push('nature/sign', p.x + 2, p.z, 3, 0);
        break;
    }
    addLabel(group, p.name, p.x, H(p.x, p.z) + 16, p.z, 13, 0xd7a65c);
  });

  if (assets) {
    Object.values(batches).forEach(b => {
      if (b.placements.length > 0) {
        placeModelBatch(assets, b.key, group, b.placements, b.tint ? { tint: b.tint } : undefined);
      }
    });
  }

  // Density generation
  const treeKeys = ['nature/tree_oak', 'nature/tree_default', 'fantasy/tree'];
  const oliveTints = [0x778b4a, 0x657b3d, 0x9b9a56];

  const shouldSkipRoadside = (x, z) => {
    for (const d of DISTRICTS || []) {
      const dx = d.x - x, dz = d.z - z;
      if (dx * dx + dz * dz < 55 * 55) return true;
    }
    const riverZ = 52 + 8 * Math.sin(x * 0.008);
    if (Math.abs(z - riverZ) < 18) return true;
    if (Math.abs(H(x + 4, z) - H(x - 4, z)) > 7) return true;
    return false;
  };

  const roadsideBatches = {};
  const pushRoadside = (key, x, z, height, ry, tint) => {
    const fullKey = key + '|' + (tint || '');
    if (!roadsideBatches[fullKey]) {
      roadsideBatches[fullKey] = { key, tint: tint || null, placements: [] };
    }
    roadsideBatches[fullKey].placements.push({ x, y: H(x, z), z, height, ry: ry || 0 });
  };

  (ROADS || []).forEach(road => {
    const pts = Array.isArray(road) ? road : (road.points || road.path || (road.x !== undefined ? [road] : []));
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[i], p1 = pts[i + 1];
      if (!p0 || !p1) continue;
      const dx = p1.x - p0.x, dz = p1.z - p0.z;
      const len = Math.sqrt(dx * dx + dz * dz);
      const dirX = dx / len, dirZ = dz / len;
      const perpX = -dirZ, perpZ = dirX;

      for (let d = 0; d < len; d += 24) {
        const cx = p0.x + dirX * d;
        const cz = p0.z + dirZ * d;
        [-1, 1].forEach(side => {
          const offsetDist = 16 + rng() * 18;
          const tx = cx + perpX * offsetDist * side;
          const tz = cz + perpZ * offsetDist * side;
          if (!shouldSkipRoadside(tx, tz) && rng() < 0.65) {
            const tKey = treeKeys[Math.floor(rng() * treeKeys.length)];
            const height = rng() < 0.2 ? 13 + rng() * 4 : 22 + rng() * 10;
            const tint = oliveTints[Math.floor(rng() * oliveTints.length)];
            pushRoadside(tKey, tx, tz, height, rng() * Math.PI * 2, tint);
          }
        });
      }

      for (let d = 0; d < len; d += 95) {
        const cx = p0.x + dirX * d;
        const cz = p0.z + dirZ * d;
        const side = (Math.floor(d / 95) % 2 === 0) ? 1 : -1;
        const lx = cx + perpX * 7 * side;
        const lz = cz + perpZ * 7 * side;
        pushRoadside('fantasy/lantern', lx, lz, 5.5, 0);
      }
    }
  });

  if (assets) {
    Object.values(roadsideBatches).forEach(b => {
      if (b.placements.length > 0) {
        placeModelBatch(assets, b.key, group, b.placements, b.tint ? { tint: b.tint } : undefined);
      }
    });
  }

  // Bellwood dense
  {
    const bwBatches = {};
    const pushBW = (key, x, z, height, ry, tint) => {
      const fullKey = key + '|' + (tint || '');
      if (!bwBatches[fullKey]) bwBatches[fullKey] = { key, tint: tint || null, placements: [] };
      bwBatches[fullKey].placements.push({ x, y: H(x, z), z, height, ry: ry || 0 });
    };
    let count = 0;
    while (count < 220) {
      const ang = rng() * Math.PI * 2;
      const r = 60 + rng() * 130;
      const x = -118 + Math.cos(ang) * r;
      const z = -58 + Math.sin(ang) * r;
      if (Math.hypot(x + 118, z + 58) < 26 || Math.hypot(x, z - 118) < 26 ||
          (ROADS || []).some(road => (road.points || []).some((pt, i, pts) => i < pts.length - 1 && segmentDistance(x, z, pt, pts[i + 1]) < 12))) continue;
      const tKey = treeKeys[Math.floor(rng() * treeKeys.length)];
      const tint = oliveTints[Math.floor(rng() * oliveTints.length)];
      pushBW(tKey, x, z, 22 + rng() * 10, rng() * Math.PI * 2, tint);
      count++;
    }
    if (assets) {
      Object.values(bwBatches).forEach(b => {
        if (b.placements.length > 0) placeModelBatch(assets, b.key, group, b.placements, b.tint ? { tint: b.tint } : undefined);
      });
    }
  }

  // Frostmere pines
  {
    const fmBatches = {};
    const pushFM = (key, x, z, height, ry, tint) => {
      const fullKey = key + '|' + (tint || '');
      if (!fmBatches[fullKey]) fmBatches[fullKey] = { key, tint: tint || null, placements: [] };
      fmBatches[fullKey].placements.push({ x, y: H(x, z), z, height, ry: ry || 0 });
    };
    let count = 0;
    while (count < 150) {
      const ang = rng() * Math.PI * 2;
      const r = 50 + rng() * 160;
      const frost = byId(DISTRICTS, 'frostmere-peak');
      const x = frost.x + Math.cos(ang) * r;
      const z = frost.z + Math.sin(ang) * r;
      pushFM('nature/tree_pineTallA_detailed', x, z, 24 + rng() * 10, rng() * Math.PI * 2, 0xc2d4d8);
      count++;
    }
    if (assets) {
      Object.values(fmBatches).forEach(b => {
        if (b.placements.length > 0) placeModelBatch(assets, b.key, group, b.placements, b.tint ? { tint: b.tint } : undefined);
      });
    }
  }

  // Quarry rocks & crystal shards
  {
    const qrBatches = {};
    const pushQR = (key, x, z, height, ry, tint) => {
      const fullKey = key + '|' + (tint || '');
      if (!qrBatches[fullKey]) qrBatches[fullKey] = { key, tint: tint || null, placements: [] };
      qrBatches[fullKey].placements.push({ x, y: H(x, z), z, height, ry: ry || 0 });
    };
    let count = 0;
    const rockKeys = ['pirate/rocks-c', 'nature/rock_largeA'];
    while (count < 90) {
      const ang = rng() * Math.PI * 2;
      const r = 40 + rng() * 160;
      const quarry = byId(DISTRICTS, 'crystal-quarry');
      const x = quarry.x + Math.cos(ang) * r;
      const z = quarry.z + Math.sin(ang) * r;
      const rKey = rockKeys[Math.floor(rng() * rockKeys.length)];
      pushQR(rKey, x, z, 5 + rng() * 6, rng() * Math.PI * 2);
      count++;
    }
    if (assets) {
      Object.values(qrBatches).forEach(b => {
        if (b.placements.length > 0) placeModelBatch(assets, b.key, group, b.placements, b.tint ? { tint: b.tint } : undefined);
      });
    }

    const shardGeo = new THREE.OctahedronGeometry(1, 0);
    const shardMesh = new THREE.InstancedMesh(shardGeo, crystalMat, 70);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < 70; i++) {
      const ang = rng() * Math.PI * 2;
      const r = 40 + rng() * 160;
      const quarry = byId(DISTRICTS, 'crystal-quarry');
      const x = quarry.x + Math.cos(ang) * r;
      const z = quarry.z + Math.sin(ang) * r;
      const y = H(x, z);
      dummy.position.set(x, y + 2, z);
      dummy.scale.set(1 + rng() * 1.5, 3 + rng() * 5, 1 + rng() * 1.5);
      dummy.rotation.set((rng() - 0.5) * 0.24, rng() * Math.PI * 2, (rng() - 0.5) * 0.24);
      dummy.updateMatrix();
      shardMesh.setMatrixAt(i, dummy.matrix);
    }
    shardMesh.instanceMatrix.needsUpdate = true;
    group.add(shardMesh);
  }

  // Marsh reeds
  {
    const marshGeo = new THREE.ConeGeometry(0.22, 5.5, 5);
    const marshMesh = new THREE.InstancedMesh(marshGeo, reedMat, 260);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < 260; i++) {
      const ang = rng() * Math.PI * 2;
      const r = 20 + rng() * 170;
      const marsh = byId(DISTRICTS, 'reedmarsh');
      const x = marsh.x + Math.cos(ang) * r;
      const z = marsh.z + Math.sin(ang) * r;
      const y = H(x, z);
      const reedHeight = 7 + rng() * 4;
      dummy.position.set(x, y + reedHeight * 0.48, z);
      dummy.scale.set(1, reedHeight / 5.5, 1);
      dummy.rotation.set(0, rng() * Math.PI * 2, (rng() - 0.5) * 0.24);
      dummy.updateMatrix();
      marshMesh.setMatrixAt(i, dummy.matrix);
    }
    marshMesh.instanceMatrix.needsUpdate = true;
    group.add(marshMesh);
  }

  // Expanded-map field belts: batched trees between the named districts and roads.
  {
    const fieldBatches = {};
    const pushFieldTree = (key, x, z, height, tint) => {
      const fullKey = key + '|' + tint;
      if (!fieldBatches[fullKey]) fieldBatches[fullKey] = { key, tint, placements: [] };
      fieldBatches[fullKey].placements.push({ x, y: H(x, z), z, height, ry: rng() * Math.PI * 2 });
    };
    const clearOfFeatures = (x, z) => {
      for (const d of DISTRICTS) if (Math.hypot(x - d.x, z - d.z) < 34) return false;
      for (const road of ROADS) {
        const points = road.points || [];
        for (let i = 0; i < points.length - 1; i++) if (segmentDistance(x, z, points[i], points[i + 1]) < 12) return false;
      }
      if (Math.abs(z - (52 + 8 * Math.sin(x * 0.008))) < 18) return false;
      if (Math.abs(H(x + 4, z) - H(x - 4, z)) > 7 || Math.abs(H(x, z + 4) - H(x, z - 4)) > 7) return false;
      return true;
    };
    const belts = [
      { count: 170, x0: -720, x1: -300, z0: -330, z1: 180, key: 'nature/tree_oak', tint: 0x657b3d },
      { count: 190, x0: 300, x1: 720, z0: 250, z1: 700, key: 'nature/tree_tall', tint: 0xa9904e },
      { count: 170, x0: -1010, x1: -550, z0: 180, z1: 700, key: 'nature/tree_tall', tint: 0x6e9189 },
      { count: 90, x0: -350, x1: 180, z0: 470, z1: 735, key: 'nature/tree_oak', tint: 0x647747 }
    ];
    for (const belt of belts) {
      let accepted = 0, attempts = 0;
      while (accepted < belt.count && attempts++ < belt.count * 12) {
        const x = belt.x0 + rng() * (belt.x1 - belt.x0);
        const z = belt.z0 + rng() * (belt.z1 - belt.z0);
        if (!clearOfFeatures(x, z)) continue;
        const height = rng() < 0.12 ? 13 + rng() * 3 : 22 + rng() * 10;
        pushFieldTree(belt.key, x, z, height, belt.tint);
        accepted++;
      }
    }
    if (assets) Object.values(fieldBatches).forEach(b => {
      if (b.placements.length) placeModelBatch(assets, b.key, group, b.placements, { tint: b.tint });
    });
  }

  // District gates
  (DISTRICTS || []).forEach(d => {
    if (d.id === 'lantern-fork') {
      const gx = 0, gz = 168;
      const gy = H(gx, gz);
      const dx = 0 - gx, dz = 118 - gz;
      const ang = Math.atan2(dx, dz);
      box(group, darkWood, 1.6, 15, 1.6, gx - 7, gy, gz, 0);
      box(group, darkWood, 1.6, 15, 1.6, gx + 7, gy, gz, 0);
      box(group, terracotta, 16, 2, 2, gx, gy + 15, gz, ang);
      pushRoadside('fantasy/banner-red', gx - 7, gz, 9, 0, 0xaa3333);
      pushRoadside('fantasy/banner-green', gx + 7, gz, 9, 0, 0x44aa66);
      pushRoadside('fantasy/lantern', gx - 8, gz, 4.5, 0);
      pushRoadside('fantasy/lantern', gx + 8, gz, 4.5, 0);
    } else {
      const spawnX = 0, spawnZ = 118;
      const dx = spawnX - d.x, dz = spawnZ - d.z;
      const len = Math.sqrt(dx * dx + dz * dz);
      if (len > 0.1) {
        const nx = dx / len, nz = dz / len;
        const radius = d.radius || 90;
        const gx = d.x + nx * radius * 0.72;
        const gz = d.z + nz * radius * 0.72;
        const gy = H(gx, gz);
        const perpX = -nz, perpZ = nx;
        const p1x = gx + perpX * 7, p1z = gz + perpZ * 7;
        const p2x = gx - perpX * 7, p2z = gz - perpZ * 7;
        box(group, darkWood, 1.6, 15, 1.6, p1x, H(p1x, p1z), p1z, 0);
        box(group, darkWood, 1.6, 15, 1.6, p2x, H(p2x, p2z), p2z, 0);
        box(group, terracotta, 16, 2, 2, gx, gy + 15, gz, Math.atan2(nx, nz));
        pushRoadside('fantasy/banner-red', p1x, p1z, 9, 0, 0xaa3333);
        pushRoadside('fantasy/banner-green', p2x, p2z, 9, 0, 0x44aa66);
        pushRoadside('fantasy/lantern', p1x + perpX * 1.5, p1z + perpZ * 1.5, 4.5, 0);
        pushRoadside('fantasy/lantern', p2x - perpX * 1.5, p2z - perpZ * 1.5, 4.5, 0);
      }
    }
  });
  if (assets) {
    Object.values(roadsideBatches).forEach(b => {
      if (b.placements.length > 0) {
        placeModelBatch(assets, b.key, group, b.placements, b.tint ? { tint: b.tint } : undefined);
      }
    });
  }

  // __NEXT__
  function update(t, playerPos) {
    const d = districtAt(playerPos.x, playerPos.z);
    if (d && d.id !== currentDistrict) {
      if (!discovered.has(d.id)) {
        discovered.add(d.id);
        onDiscover(d.name, 'district');
      }
      currentDistrict = d.id;
    }
    [...MAJOR_LANDMARKS, ...POIS].forEach(p => {
      const dx = p.x - playerPos.x;
      const dz = p.z - playerPos.z;
      if (Math.sqrt(dx * dx + dz * dz) < 26 && !discovered.has(p.id)) {
        discovered.add(p.id);
        onDiscover(p.name, p.kind || 'landmark');
      }
    });
    return { update, discovered, get district() { return currentDistrict } };
  }
  return { update, discovered, get district() { return currentDistrict } };
}
