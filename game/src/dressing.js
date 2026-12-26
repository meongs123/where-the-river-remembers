import * as THREE from 'three';
import { flagstone, marble, bark, leafCluster } from './proc-textures.js';

export function createDressing(scene, terrainHeight) {
  const group = new THREE.Group();
  scene.add(group);

  // Seeded random
  let seed = 1337;
  const rnd = () => {
    seed = (seed * 9301 + 49297) % 233280;
    return seed / 233280;
  };

  // Materials
  const mTex = marble();
  const marbleMat = new THREE.MeshStandardMaterial({
    map: mTex.map, normalMap: mTex.normalMap, roughnessMap: mTex.roughnessMap, roughness: 0.85, color: 0xd8c8b0
  });

  const fTex = flagstone();
  const flagMat = new THREE.MeshStandardMaterial({
    map: fTex.map, normalMap: fTex.normalMap, roughnessMap: fTex.roughnessMap, roughness: 0.85
  });

  const bTex = bark();
  const barkMat = new THREE.MeshStandardMaterial({
    map: bTex.map, normalMap: bTex.normalMap, roughnessMap: bTex.roughnessMap, roughness: 0.85
  });

  const brassMat = new THREE.MeshStandardMaterial({ color: 0xaa8844, roughness: 0.3, metalness: 0.8 });
  const terracottaMat = new THREE.MeshStandardMaterial({ color: 0xc85a32, roughness: 0.8 });

  const crystalTealMat = new THREE.MeshStandardMaterial({
    color: 0x35c8b4, emissive: 0x35c8b4, emissiveIntensity: 1.1, roughness: 0.2, transparent: true, opacity: 0.9
  });
  const crystalAmberMat = new THREE.MeshStandardMaterial({
    color: 0xffa63c, emissive: 0xffa63c, emissiveIntensity: 1.6, roughness: 0.2, transparent: true, opacity: 0.9
  });

  const windowMat = new THREE.MeshStandardMaterial({
    color: 0x664411, emissive: 0xffb45e, emissiveIntensity: 1.3, roughness: 0.5
  });

  // Helper: lathe profile
  function createLathe(profilePoints, segments = 16) {
    const pts = profilePoints.map(p => new THREE.Vector2(p[0], p[1]));
    const geom = new THREE.LatheGeometry(pts, segments);
    return geom;
  }

  // Lathe profile for pillars (base flare -> shaft -> capital)
  const pillarProfile = [
    [1.8, 0], [1.6, 0.5], [1.3, 1], [1.1, 3], [1.1, 12], [1.4, 14], [1.6, 15]
  ];
  const pillarGeom = createLathe(pillarProfile, 18);

  // Crystals geometry
  const crystalGeom = new THREE.OctahedronGeometry(0.6, 0);

  // 1. Market Gateway at (225, z94) facing south
  const gwZ = 94;
  const gwTerrainY = terrainHeight ? terrainHeight(225, gwZ) : 0;
  
  const pillar1 = new THREE.Mesh(pillarGeom, marbleMat);
  pillar1.position.set(217, gwTerrainY, gwZ);
  pillar1.castShadow = true; pillar1.receiveShadow = true;
  group.add(pillar1);

  const pillar2 = new THREE.Mesh(pillarGeom, marbleMat);
  pillar2.position.set(233, gwTerrainY, gwZ);
  pillar2.castShadow = true; pillar2.receiveShadow = true;
  group.add(pillar2);

  // Crystals on pillars
  const c1 = new THREE.Mesh(crystalGeom, crystalTealMat);
  c1.position.set(217, gwTerrainY + 7, gwZ + 1.2);
  group.add(c1);
  const c2 = new THREE.Mesh(crystalGeom, crystalTealMat);
  c2.position.set(233, gwTerrainY + 7, gwZ + 1.2);
  group.add(c2);

  // Arch
  const archGeom = new THREE.TorusGeometry(8, 1.1, 10, 24, Math.PI);
  const archMesh = new THREE.Mesh(archGeom, marbleMat);
  archMesh.position.set(225, gwTerrainY + 15, gwZ);
  archMesh.castShadow = true;
  group.add(archMesh);

  // Keystone
  const keystoneGeom = new THREE.BoxGeometry(2.2, 2.2, 2.5);
  const keystone = new THREE.Mesh(keystoneGeom, marbleMat);
  keystone.position.set(225, gwTerrainY + 16.2, gwZ);
  keystone.rotation.z = Math.PI / 4;
  group.add(keystone);

  // Hanging lantern under arch
  const lanternGroup = new THREE.Group();
  lanternGroup.position.set(225, gwTerrainY + 14.3, gwZ);
  const lSphere = new THREE.Mesh(new THREE.SphereGeometry(0.4, 8, 8), crystalAmberMat);
  const lCap = new THREE.Mesh(new THREE.ConeGeometry(0.6, 0.4, 8), brassMat);
  lCap.position.y = 0.4;
  lanternGroup.add(lSphere, lCap);
  group.add(lanternGroup);


  // 2. Bridge south pillar pair smaller (x47 & 63, z78, lathe height 10)
  const bTerrainY = terrainHeight ? terrainHeight(55, 78) : 0;
  const smallPillarProfile = [
    [1.2, 0], [1.0, 0.4], [0.8, 2], [0.8, 8], [1.0, 9.5], [1.2, 10]
  ];
  const smallPillarGeom = createLathe(smallPillarProfile, 14);

  const bp1 = new THREE.Mesh(smallPillarGeom, marbleMat);
  bp1.position.set(47, bTerrainY, 78);
  bp1.castShadow = true; group.add(bp1);
  const bp2 = new THREE.Mesh(smallPillarGeom, marbleMat);
  bp2.position.set(63, bTerrainY, 78);
  bp2.castShadow = true; group.add(bp2);

  const bc1 = new THREE.Mesh(crystalGeom, crystalAmberMat);
  bc1.scale.set(0.7, 0.7, 0.7);
  bc1.position.set(47, bTerrainY + 5, 78 + 0.9);
  group.add(bc1);
  const bc2 = new THREE.Mesh(crystalGeom, crystalAmberMat);
  bc2.scale.set(0.7, 0.7, 0.7);
  bc2.position.set(63, bTerrainY + 5, 78 + 0.9);
  group.add(bc2);


  // 3. Banners
  // Canvas texture generator for banners
  const canvas = document.createElement('canvas');
  canvas.width = 128; canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#800020'; // deep red
  ctx.fillRect(0, 0, 128, 256);
  ctx.strokeStyle = '#ffd700'; // gold border
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, 120, 248);
  // gold diamond emblem
  ctx.fillStyle = '#ffd700';
  ctx.beginPath();
  ctx.moveTo(64, 80); ctx.lineTo(96, 128); ctx.lineTo(64, 176); ctx.lineTo(32, 128);
  ctx.closePath();
  ctx.fill();
  const bannerTex = new THREE.CanvasTexture(canvas);

  const bannerGeomBase = new THREE.PlaneGeometry(3.2, 5, 10, 8);
  const bannerMat = new THREE.MeshStandardMaterial({ map: bannerTex, side: THREE.DoubleSide, roughness: 0.7 });

  const bannerPositions = [
    { x: 208, z: 84 }, { x: 216, z: 84 }, { x: 224, z: 84 },
    { x: 232, z: 84 }, { x: 240, z: 84 }, { x: 225, z: gwZ - 1 }
  ];

  const bannerMeshes = [];
  bannerPositions.forEach((bp, idx) => {
    const geom = bannerGeomBase.clone();
    const mesh = new THREE.Mesh(geom, bannerMat);
    const ty = (terrainHeight ? terrainHeight(bp.x, bp.z) : 0) + 12;
    mesh.position.set(bp.x, ty, bp.z);
    mesh.userData = { phase: idx * 1.2 };
    group.add(mesh);
    bannerMeshes.push(mesh);
  });


  // 4. Glowing windows kiosks
  const kioskPositions = [{ x: 205, z: 60 }, { x: 245, z: 60 }];
  kioskPositions.forEach(kp => {
    const ky = terrainHeight ? terrainHeight(kp.x, kp.z) : 0;
    const wall = new THREE.Mesh(new THREE.BoxGeometry(10, 7, 0.6), barkMat);
    wall.position.set(kp.x, ky + 3.5, kp.z);
    wall.castShadow = true; wall.receiveShadow = true;
    group.add(wall);

    // 3 window planes
    [-2.5, 0, 2.5].forEach(wx => {
      const wPlane = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 2.2), windowMat);
      wPlane.position.set(kp.x + wx, ky + 4, kp.z + 0.35);
      group.add(wPlane);
    });

    // Pitched roof prism
    const roofGeom = new THREE.ConeGeometry(6, 3, 4);
    const roof = new THREE.Mesh(roofGeom, terracottaMat);
    roof.position.set(kp.x, ky + 8.5, kp.z);
    roof.rotation.y = Math.PI / 4;
    roof.scale.set(1, 0.6, 0.2);
    roof.castShadow = true;
    group.add(roof);
  });


  // 5. Street lanterns (8 total: market street x205..245 step10 z88, harbor x-255..-215 step10 z104)
  const lanternLampGeom = new THREE.SphereGeometry(0.45, 12, 12);
  const postGeom = createLathe([[0.4, 0], [0.2, 1], [0.2, 8.3]], 8);
  
  // Create sprite texture for glow
  const spriteCanvas = document.createElement('canvas');
  spriteCanvas.width = 64; spriteCanvas.height = 64;
  const sCtx = spriteCanvas.getContext('2d');
  const gradient = sCtx.createRadialGradient(32, 32, 0, 32, 32, 32);
  gradient.addColorStop(0, 'rgba(255, 180, 94, 1)');
  gradient.addColorStop(0.4, 'rgba(255, 160, 60, 0.4)');
  gradient.addColorStop(1, 'rgba(0, 0, 0, 0)');
  sCtx.fillStyle = gradient;
  sCtx.fillRect(0, 0, 64, 64);
  const spriteTex = new THREE.CanvasTexture(spriteCanvas);
  const spriteMat = new THREE.SpriteMaterial({ map: spriteTex, blending: THREE.AdditiveBlending, opacity: 0.26, depthWrite: false });

  const lanternPosts = [];
  const lanternZCoords = [
    { xs: [205, 215, 225, 235, 245], z: 88 },
    { xs: [-255, -245, -235, -225, -215], z: 104 }
  ];

  lanternZCoords.forEach(groupInfo => {
    groupInfo.xs.forEach(x => {
      const ty = terrainHeight ? terrainHeight(x, groupInfo.z) : 0;
      const post = new THREE.Mesh(postGeom, brassMat);
      post.position.set(x, ty, groupInfo.z);
      post.castShadow = true;
      group.add(post);

      const lamp = new THREE.Mesh(lanternLampGeom, crystalAmberMat);
      lamp.position.set(x, ty + 8.3, groupInfo.z);
      group.add(lamp);
      lanternPosts.push(lamp);

      const sprite = new THREE.Sprite(spriteMat);
      sprite.scale.set(3.2, 3.2, 1);
      sprite.position.set(x, ty + 8.3, groupInfo.z);
      group.add(sprite);
    });
  });

  // Ground-contact collars for the street-lantern posts: instanced soil discs + 2 stones
  // per post (2 draw calls total, like the tree-base contact layers).
  const frac = v => ((v % 1) + 1) % 1;
  const collarCount = lanternZCoords.reduce((n, gi) => n + gi.xs.length, 0);
  if (collarCount) {
    const collarCollars = [];
    lanternZCoords.forEach(gi => gi.xs.forEach(x => {
      const ty = terrainHeight ? terrainHeight(x, gi.z) : 0;
      collarCollars.push([x, ty, gi.z]);
    }));
    const discGeo = new THREE.CylinderGeometry(1.0, 1.15, 0.16, 12);
    const stoneGeo = new THREE.DodecahedronGeometry(0.26, 0);
    const soilMat = new THREE.MeshStandardMaterial({ color: 0x3a2c20, roughness: 1 });
    const stoneMat = new THREE.MeshStandardMaterial({ color: 0x9a958c, roughness: 0.9 });
    const discIM = new THREE.InstancedMesh(discGeo, soilMat, collarCollars.length);
    const stoneIM = new THREE.InstancedMesh(stoneGeo, stoneMat, collarCollars.length * 2);
    const dummy = new THREE.Object3D();
    collarCollars.forEach(([cx, cy, cz], i) => {
      dummy.rotation.set(0, 0, 0); dummy.scale.set(1, 1, 1);
      dummy.position.set(cx, cy + 0.04, cz);
      discIM.setMatrixAt(i, dummy.matrix);
      for (let k = 0; k < 2; k++) {
        const a = frac(cx * 7.3 + cz * 3.1 + k * 5.9) * Math.PI * 2 + k * Math.PI;
        const r = 1.25 + frac(cx * 3.7 + cz * 9.1 + k * 2.3) * 0.5, s = 0.8 + 0.45 * frac(cx * 5.1 + cz * 4.3 + k * 7.7);
        dummy.position.set(cx + Math.cos(a) * r, cy + 0.05, cz + Math.sin(a) * r);
        dummy.scale.set(s, s * 0.6, s * 1.1);
        stoneIM.setMatrixAt(i * 2 + k, dummy.matrix);
      }
    });
    for (const im of [discIM, stoneIM]) {
      im.instanceMatrix.needsUpdate = true;
      im.castShadow = false; im.receiveShadow = true; im.frustumCulled = false;
      group.add(im);
    }
  }


  const gondolaGroup = new THREE.Group();
  gondolaGroup.scale.set(2.5, 2.5, 2.5);
  const hullGeom = new THREE.SphereGeometry(1.6, 18, 12);
  hullGeom.scale(1, 0.6, 2.4);
  const hullMat = new THREE.MeshStandardMaterial({ color: 0xa86438, roughness: 0.75 });
  const hull = new THREE.Mesh(hullGeom, hullMat);
  hull.castShadow = true;
  gondolaGroup.add(hull);

  // Brass rings & canopy & crystal cluster under hull
  const ringGeom = new THREE.TorusGeometry(1.3, 0.08, 8, 16);
  const ring1 = new THREE.Mesh(ringGeom, brassMat);
  ring1.rotation.x = Math.PI / 2; ring1.position.z = 1;
  const ring2 = new THREE.Mesh(ringGeom, brassMat);
  ring2.rotation.x = Math.PI / 2; ring2.position.z = -1;
  gondolaGroup.add(ring1, ring2);

  const canopy = new THREE.Mesh(new THREE.ConeGeometry(1.6, 1.2, 4), terracottaMat);
  canopy.position.y = 2.1;
  gondolaGroup.add(canopy);

  // Crystal cluster under hull (5 octahedrons teal)
  for (let i = 0; i < 5; i++) {
    const cg = new THREE.Mesh(crystalGeom, crystalTealMat);
    cg.scale.set(0.9, 0.9, 0.9);
    cg.position.set((i - 2) * 0.4, -1.15, (i % 2) * 0.4 - 0.2);
    gondolaGroup.add(cg);
  }

  // Translucent amber energy sails
  const sailGeom = new THREE.PlaneGeometry(3, 2);
  const sailMat = new THREE.MeshBasicMaterial({ color: 0xffa63c, transparent: true, opacity: 0.65, side: THREE.DoubleSide });
  const sailL = new THREE.Mesh(sailGeom, sailMat);
  sailL.position.set(1.5, 1.2, 0); sailL.rotation.y = Math.PI / 2;
  const sailR = new THREE.Mesh(sailGeom, sailMat);
  sailR.position.set(-1.5, 1.2, 0); sailR.rotation.y = Math.PI / 2;
  gondolaGroup.add(sailL, sailR);

  group.add(gondolaGroup);


  // 7. Vines (InstancedMesh 95 instances)
  const vineGeom = new THREE.PlaneGeometry(1.7, 2.3);
  const leafTexData = leafCluster('green');
  const vineMat = new THREE.MeshStandardMaterial({
    map: leafTexData.map, side: THREE.DoubleSide, alphaTest: 0.55, roughness: 0.8,
    color: 0x9aa888
  });
  const vineCount = 95;
  const vineInstanced = new THREE.InstancedMesh(vineGeom, vineMat, vineCount);
  vineInstanced.castShadow = false;

  const dummy = new THREE.Object3D();
  for (let i = 0; i < vineCount; i++) {
    let vx = 0, vz = 0, vy = 10;
    const r = rnd();
    if (r < 0.25) {
      // Gateway arch
      vx = 225 + (rnd() - 0.5) * 16;
      vz = gwZ + (rnd() - 0.5) * 2;
      vy = gwTerrainY + 8 + rnd() * 8;
    } else if (r < 0.5) {
      // Bridge rails
      vx = rnd() < 0.5 ? 51.8 : 58.2;
      vz = 34 + rnd() * 38;
      vy = (terrainHeight ? terrainHeight(vx, vz) : 0) + 3.5;
    } else {
      // Market stall roofs
      vx = 208 + rnd() * 34;
      vz = 66 + rnd() * 14;
      vy = (terrainHeight ? terrainHeight(vx, vz) : 0) + 11;
    }
    dummy.position.set(vx, vy, vz);
    dummy.rotation.set(rnd() * Math.PI, rnd() * Math.PI, rnd() * Math.PI);
    const scale = 0.7 + rnd() * 0.7;
    dummy.scale.set(scale, scale, scale);
    dummy.updateMatrix();
    vineInstanced.setMatrixAt(i, dummy.matrix);
  }
  group.add(vineInstanced);


  // 8. Canopy accent trees (9 trees)
  const treeLocations = [
    { x: 195, z: 52, tint: 'green' },
    { x: 268, z: 104, tint: 'pink' },
    { x: 262, z: 58, tint: 'gold' },
    { x: -202, z: 68, tint: 'green' },
    { x: -262, z: 112, tint: 'gold' },
    { x: 640, z: 360, tint: 'gold' },
    { x: -660, z: 320, tint: 'green' },
    { x: -40, z: 540, tint: 'green' },
    { x: -640, z: -420, tint: 'pink' }
  ];

  const trunkGeom = new THREE.CylinderGeometry(0.9, 1.2, 15, 8);
  // Ground-contact detail for the accent trees: root flare, soil mound, radiating wedges, stones.
  const soilMat = new THREE.MeshStandardMaterial({ color: 0x3a2c20, roughness: 1 });
  const treeStoneMat = new THREE.MeshStandardMaterial({ color: 0x9a958c, roughness: 0.9 });
  const flareGeom = new THREE.ConeGeometry(1.7, 0.9, 8);
  const moundGeom = new THREE.CylinderGeometry(2.6, 2.9, 0.22, 14);
  const wedgeGeom = new THREE.ConeGeometry(0.7, 2.4, 5);
  wedgeGeom.rotateZ(-Math.PI / 2); // lay flat: tip toward local +X
  wedgeGeom.scale(1, 0.35, 0.6); // hug the ground
  wedgeGeom.translate(0.8, 0, 0); // root end near the trunk
  const stoneGeom = new THREE.DodecahedronGeometry(0.55, 0);
  treeLocations.forEach(tl => {
    const ty = terrainHeight ? terrainHeight(tl.x, tl.z) : 0;
    const trunk = new THREE.Mesh(trunkGeom, barkMat);
    trunk.position.set(tl.x, ty + 7.5, tl.z);
    trunk.rotation.z = (rnd() - 0.5) * 0.2;
    trunk.castShadow = true; group.add(trunk);

    const flare = new THREE.Mesh(flareGeom, barkMat); // root flare: sunk 0.15, covers the trunk base
    flare.position.set(tl.x, ty - 0.15, tl.z);
    flare.scale.setScalar(0.9 + rnd() * 0.35);
    flare.rotation.y = rnd() * Math.PI;
    flare.castShadow = false; flare.receiveShadow = true; group.add(flare);
    const mound = new THREE.Mesh(moundGeom, soilMat); // soil mound disc just above terrain
    mound.position.set(tl.x, ty + 0.04, tl.z);
    mound.scale.set(1, 1, 1 + rnd() * 0.2);
    mound.castShadow = false; mound.receiveShadow = true; group.add(mound);
    for (let w = 0; w < 3; w++) { // radiating root wedges, flattened cones pointing outward
      const wedge = new THREE.Mesh(wedgeGeom, barkMat);
      const a = rnd() * Math.PI * 2 + w * (Math.PI * 2 / 3);
      wedge.position.set(tl.x, ty + 0.1, tl.z);
      wedge.rotation.y = -a; // point the tip radially outward
      wedge.scale.set(0.8 + rnd() * 0.4, 1, 0.8 + rnd() * 0.4);
      wedge.castShadow = false; wedge.receiveShadow = true; group.add(wedge);
    }
    for (let s = 0; s < 2; s++) { // entry-point stones, radius 1.8-2.8
      const st = new THREE.Mesh(stoneGeom, treeStoneMat);
      const a = rnd() * Math.PI * 2, r = 1.8 + rnd() * 1.0;
      st.position.set(tl.x + Math.cos(a) * r, ty + 0.06, tl.z + Math.sin(a) * r);
      st.scale.set(0.7 + rnd() * 0.6, 0.4 + rnd() * 0.25, 0.7 + rnd() * 0.6);
      st.rotation.y = rnd() * Math.PI;
      st.castShadow = false; st.receiveShadow = true; group.add(st);
    }

    const leafData = leafCluster(tl.tint);
    const canopyMat = new THREE.MeshStandardMaterial({
      map: leafData.map, side: THREE.DoubleSide, alphaTest: 0.5, roughness: 0.8,
      color: 0x9aa888
    });
    const canopyPlaneGeom = new THREE.PlaneGeometry(11, 8);
    for (let i = 0; i < 5; i++) {
      const cp = new THREE.Mesh(canopyPlaneGeom, canopyMat);
      cp.position.set(tl.x, ty + 19 + (i * 0.5), tl.z);
      cp.rotation.y = (i * Math.PI) / 5;
      cp.rotation.x = 0.2;
      cp.castShadow = true; // alphaTest leaf planes: shadow pass honors alphaTest, so the canopy falls as dappled shadow
      group.add(cp);
    }
  });


  // 9. Low cloud wisps (6 sprites soft white radial)
  const cloudCanvas = document.createElement('canvas');
  cloudCanvas.width = 128; cloudCanvas.height = 64;
  const cCtx = cloudCanvas.getContext('2d');
  const cGrad = cCtx.createRadialGradient(64, 32, 0, 64, 32, 32);
  cGrad.addColorStop(0, 'rgba(255, 255, 255, 0.4)');
  cGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
  cCtx.fillStyle = cGrad;
  cCtx.fillRect(0, 0, 128, 64);
  const cloudTex = new THREE.CanvasTexture(cloudCanvas);
  const cloudMat = new THREE.SpriteMaterial({ map: cloudTex, transparent: true, opacity: 0.08, depthWrite: false });

  const clouds = [];
  for (let i = 0; i < 6; i++) {
    const sprite = new THREE.Sprite(cloudMat);
    sprite.scale.set(34, 10, 1);
    const cx = (rnd() - 0.5) * 360;
    const cy = 38 + rnd() * 10;
    const cz = 30 + rnd() * 30;
    sprite.position.set(cx, cy, cz);
    group.add(sprite);
    clouds.push({ sprite, baseX: cx, speed: 2 + rnd() * 3 });
  }


  // Update function
  return {
    update(t) {
      // 1. Banners wave
      bannerMeshes.forEach(mesh => {
        const phase = mesh.userData.phase;
        const posAttr = mesh.geometry.attributes.position;
        const uvAttr = mesh.geometry.attributes.uv;
        for (let i = 0; i < posAttr.count; i++) {
          const u = uvAttr.getX(i);
          const uvY = uvAttr.getY(i);
          // original local x is stored or derived, but PlaneGeometry centered at 0,0:
          const xVal = posAttr.getX(i);
          const zDisp = Math.sin(xVal * 1.4 + t * 2.2 + phase) * 0.18 * (1 - uvY);
          // We can approximate vertex z animation if we keep original base or recalculate. 
          // Actually PlaneGeometry stores original x,y,z=0. Let's just modify z using original x.
        }
        // Simplified correct wave via vertex iteration if we store base positions, or standard sin:
        const pos = mesh.geometry.attributes.position;
        for (let i = 0; i < pos.count; i++) {
          const uvY = 1.0 - (pos.getY(i) / 5 + 0.5); // approx uvY from height 5
          const xVal = pos.getX(i);
          const targetZ = Math.sin(xVal * 1.4 + t * 2.2 + phase) * 0.18 * uvY;
          pos.setZ(i, targetZ);
        }
        pos.needsUpdate = true;
      });

      // 2. Sky gondola movement (elliptical path)
      const omega = (2 * Math.PI) / 56;
      const angle = (t + 10) * omega;
      const gx = 70 + Math.cos(angle) * 150;
      const gz = 66 + Math.sin(angle) * 34;
      const gy = 36 + Math.sin(t * 0.5) * 3;
      gondolaGroup.position.set(gx, gy, gz);

      // Heading tangent & bank roll
      const nextAngle = angle + 0.01;
      const nextX = 70 + Math.cos(nextAngle) * 150;
      const nextZ = 58 + Math.sin(nextAngle) * 42;
      gondolaGroup.lookAt(nextX, gy, nextZ);
      gondolaGroup.rotation.z = Math.sin(t * 1.5) * 0.15; // bank roll

      // 3. Lantern glow flicker & crystal pulse
      const flicker = 1.4 + 0.35 * Math.sin(t * 2);
      crystalTealMat.emissiveIntensity = flicker;
      crystalAmberMat.emissiveIntensity = flicker;

      // 4. Clouds drift wrap
      clouds.forEach(c => {
        let currX = c.baseX + t * c.speed;
        if (currX > 180) currX -= 360;
        c.sprite.position.x = currX;
      });
    }
  };
}
