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

export function createContinent(scene, assets, terrainHeight, onDiscover) {
  const group = new THREE.Group(); scene.add(group);
  const discovered = new Set(); let currentDistrict = null;
  const H = (x, z) => terrainHeight(x, z);
  const stone = new THREE.MeshStandardMaterial({ color: 0x888888 });
  const darkWood = new THREE.MeshStandardMaterial({ color: 0x332211 });
  const terracotta = new THREE.MeshStandardMaterial({ color: 0xaa4422 });
  const brass = new THREE.MeshStandardMaterial({ color: 0xccaa00, metalness: 0.8, roughness: 0.2 });
  const crystalMat = new THREE.MeshStandardMaterial({ emissive: 0x2fb9d8, color: 0x9fe8ff, flatShading: true, transparent: true, opacity: 0.92 });
  const snowMat = new THREE.MeshStandardMaterial({ color: 0xffffff });
  const reedMat = new THREE.MeshStandardMaterial({ color: 0x448844 });

  // CRYSTAL SPIRE
  const spX = 560, spZ = -260; const spY = H(spX, spZ);
  cyl(group, stone, 26, 26, 3, spX, spY, spZ);
  for (let i = 0; i < 7; i++) {
    const geo = new THREE.OctahedronGeometry(1, 0);
    const m = new THREE.Mesh(geo, crystalMat);
    const s = 3 + Math.random() * 3;
    m.scale.set(s, 18 + Math.random() * 24, s);
    m.position.set(spX + Math.cos(i) * 5, spY + 3 + 10, spZ + Math.sin(i) * 5);
    m.rotation.set(Math.random(), Math.random(), Math.random());
    group.add(m);
  }
  const core = new THREE.Mesh(new THREE.SphereGeometry(1), new THREE.MeshBasicMaterial({ color: 0xffffff }));
  core.position.set(spX, spY + 16, spZ); group.add(core);

  // FROSTMERE SHRINE
  const fsX = -560, fsZ = -380; const fsY = H(fsX, fsZ);
  for (let i = 0; i < 9; i++) {
    const ang = (i / 9) * Math.PI * 2;
    cyl(group, stone, 2, 4, 8 + Math.random() * 5, fsX + Math.cos(ang) * 18, fsY, fsZ + Math.sin(ang) * 18);
  }
  cyl(group, darkWood, 1, 1, 14, fsX, fsY, fsZ);
  const lantern = new THREE.Mesh(new THREE.SphereGeometry(2.2), new THREE.MeshBasicMaterial({ color: 0xffcc00 }));
  lantern.position.set(fsX, fsY + 14, fsZ); group.add(lantern);

  // REEDMARSH GATE
  const rmX = -60, rmZ = 430; const rmY = H(rmX, rmZ);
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
      {x: rmX - 10, z: rmZ - 5, height: H(rmX - 10, rmZ - 5), ry: 0, tint: 0xffffff},
      {x: rmX + 10, z: rmZ - 5, height: H(rmX + 10, rmZ - 5), ry: 0, tint: 0xffffff},
      {x: rmX - 10, z: rmZ + 5, height: H(rmX - 10, rmZ + 5), ry: 0, tint: 0xffffff},
      {x: rmX + 10, z: rmZ + 5, height: H(rmX + 10, rmZ + 5), ry: 0, tint: 0xffffff}
    ];
    placeModelBatch(assets, 'fantasy/lantern', group, lPos);
  }

  MAJOR_LANDMARKS.forEach(l => addLabel(group, l.name, l.x, H(l.x, l.z) + 34, l.z, 25, 0xffffff));
  DISTRICTS.forEach(d => {
    if (!MAJOR_LANDMARKS.find(l => l.name === d.name)) {
      addLabel(group, d.name, d.x, H(d.x, d.z) + 42, d.z, 29, d.color);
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
          push('nature/tree_oak', p.x + Math.cos(a) * 7, p.z + Math.sin(a) * 7, 15, a);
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
    addLabel(group, p.name, p.x, H(p.x, p.z) + 13, p.z, 13, 0xd7a65c);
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
  const oliveTints = [0x9db380, 0x86a860, 0xb5c48a];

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
            const height = 13 + rng() * 7;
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
    while (count < 160) {
      const ang = rng() * Math.PI * 2;
      const r = 60 + rng() * 115;
      if (r < 55) continue;
      const x = -118 + Math.cos(ang) * r;
      const z = -58 + Math.sin(ang) * r;
      const tKey = treeKeys[Math.floor(rng() * treeKeys.length)];
      const tint = oliveTints[Math.floor(rng() * oliveTints.length)];
      pushBW(tKey, x, z, 13 + rng() * 7, rng() * Math.PI * 2, tint);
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
    while (count < 120) {
      const ang = rng() * Math.PI * 2;
      const r = 50 + rng() * 160;
      const x = -560 + Math.cos(ang) * r;
      const z = -380 + Math.sin(ang) * r;
      pushFM('nature/tree_pineTallA_detailed', x, z, 15 + rng() * 9, rng() * Math.PI * 2, 0xe8f2f8);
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
      const x = 560 + Math.cos(ang) * r;
      const z = -260 + Math.sin(ang) * r;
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
      const x = 560 + Math.cos(ang) * r;
      const z = -260 + Math.sin(ang) * r;
      const y = H(x, z);
      dummy.position.set(x, y + 2, z);
      dummy.scale.set(1 + rng() * 1.5, 3 + rng() * 5, 1 + rng() * 1.5);
      dummy.rotation.set(rng() * Math.PI, rng() * Math.PI, rng() * Math.PI);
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
      const x = -60 + Math.cos(ang) * r;
      const z = 430 + Math.sin(ang) * r;
      const y = H(x, z);
      dummy.position.set(x, y + 2.4, z);
      dummy.scale.set(1, 1, 1);
      dummy.rotation.set(0, rng() * Math.PI * 2, (rng() - 0.5) * 0.24);
      dummy.updateMatrix();
      marshMesh.setMatrixAt(i, dummy.matrix);
    }
    marshMesh.instanceMatrix.needsUpdate = true;
    group.add(marshMesh);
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
