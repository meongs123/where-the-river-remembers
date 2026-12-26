import * as THREE from '../vendor/three.module.min.js';

export function createVehicles(scene, terrainHeight, onEvent) {
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0x777777, roughness: 0.85 });
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x70462e, roughness: 0.76 });
  const lightWood = new THREE.MeshStandardMaterial({ color: 0xa8794c, roughness: 0.74 });
  const darkWood = new THREE.MeshStandardMaterial({ color: 0x49352b, roughness: 0.82 });
  const terracottaMat = new THREE.MeshStandardMaterial({ color: 0xa94e38, roughness: 0.7 });
  const canvasMat = new THREE.MeshStandardMaterial({ color: 0xebd7b2, roughness: 0.85, side: THREE.DoubleSide });
  const amberMat = new THREE.MeshStandardMaterial({ color: 0xffc16b, emissive: 0xff9a35, emissiveIntensity: 2.1, roughness: 0.32 });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xc9944a, metalness: 0.55, roughness: 0.38 });
  const ringMat = new THREE.MeshStandardMaterial({ color: 0xffc16b, emissive: 0xff9b36, emissiveIntensity: 1.8, roughness: 0.3, transparent: true, depthWrite: false });
  const ringGeo = new THREE.TorusGeometry(3.6, 0.22, 8, 32);
  // Shared ground-contact collar parts for the cart stop posts: soil disc + 2 stones.
  const collarSoilMat = new THREE.MeshStandardMaterial({ color: 0x3a2c20, roughness: 1 });
  const collarStoneMat = new THREE.MeshStandardMaterial({ color: 0x9a958c, roughness: 0.9 });
  const collarDiscGeo = new THREE.CylinderGeometry(0.95, 1.1, 0.16, 12);
  const collarStoneGeo = new THREE.DodecahedronGeometry(0.3, 0);
  const frac = v => ((v % 1) + 1) % 1;

  function makeMesh(parent, geo, mat, x, y, z, sx = 1, sy = 1, sz = 1) {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z); m.scale.set(sx, sy, sz);
    m.castShadow = true; m.receiveShadow = true;
    parent.add(m); return m;
  }

  function makeLabel(text) {
    const canvas = document.createElement('canvas');
    canvas.width = 512; canvas.height = 128;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = 'rgba(24,39,38,0.88)';
    ctx.beginPath(); ctx.roundRect(10, 10, 492, 108, 24); ctx.fill();
    ctx.lineWidth = 6; ctx.strokeStyle = '#ffe3b2'; ctx.stroke();
    ctx.font = 'bold 56px Georgia'; ctx.fillStyle = '#ffe9bd'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(text, 256, 66);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, transparent: true, depthWrite: false }));
    sprite.scale.set(16, 4, 1);
    return sprite;
  }

  // A) SKY GONDOLA
  const gondolaStations = [
    { x: -148, z: -34, name: 'Bellwood' },
    { x: 32, z: -108, name: 'Glass Heights' }
  ];
  const gondolaTowers = gondolaStations.map((s, idx) => {
    const group = new THREE.Group();
    const y = terrainHeight(s.x, s.z);
    group.position.set(s.x, y, s.z);
    scene.add(group);
    makeMesh(group, new THREE.CylinderGeometry(2.5, 3, 15, 12), stoneMat, 0, 7.5, 0);
    makeMesh(group, new THREE.BoxGeometry(7, 0.5, 7), woodMat, 0, 15, 0);
    makeMesh(group, new THREE.ConeGeometry(4, 4, 12), terracottaMat, 0, 17.5, 0);
    const ring = makeMesh(group, ringGeo, ringMat, 0, 15.3, 0);
    ring.rotation.x = -Math.PI / 2;
    const label = makeLabel('SKY GONDOLA');
    label.position.set(0, 19.5, 0);
    group.add(label);
    return { ...s, group, ring, topY: y + 15, label };
  });

  const t1 = new THREE.Vector3(gondolaTowers[0].x, gondolaTowers[0].topY, gondolaTowers[0].z);
  const t2 = new THREE.Vector3(gondolaTowers[1].x, gondolaTowers[1].topY, gondolaTowers[1].z);
  const mid = t1.clone().add(t2).multiplyScalar(0.5);
  mid.y -= 12;
  const gondolaCurve = new THREE.QuadraticBezierCurve3(t1, mid, t2);
  const cablePoints = gondolaCurve.getPoints(30);
  const cableGeo = new THREE.BufferGeometry().setFromPoints(cablePoints);
  const cableLine = new THREE.Line(cableGeo, new THREE.LineBasicMaterial({ color: 0x222222 }));
  scene.add(cableLine);

  const gondolaCabin = new THREE.Group();
  gondolaCabin.name = 'moving-vehicle'; // distance-cull collector in main.js skips ancestors named 'moving-vehicle'
  scene.add(gondolaCabin);
  gondolaCabin.scale.setScalar(1.45); // cabin reads small vs the towers; scale about the group origin keeps staged/riding positions unchanged
  const cabinBody = new THREE.Group();
  gondolaCabin.add(cabinBody);
  makeMesh(cabinBody, new THREE.BoxGeometry(2.2, 1.8, 2.2), woodMat, 0, 1, 0);
  makeMesh(cabinBody, new THREE.SphereGeometry(1.1, 10, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), woodMat, 0, 0.4, 0, 1, 0.5, 1);
  makeMesh(cabinBody, new THREE.ConeGeometry(1.5, 1.2, 8), terracottaMat, 0, 2.5, 0);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      makeMesh(cabinBody, new THREE.CylinderGeometry(0.08, 0.08, 2.2, 6), brassMat, sx * 0.9, 1.1, sz * 0.9);
    }
  }
  makeMesh(cabinBody, new THREE.CylinderGeometry(0.12, 0.12, 4, 8), brassMat, 0, 3.8, 0);
  const cabinLamp = makeMesh(cabinBody, new THREE.OctahedronGeometry(0.3, 1), amberMat, 0, 0.2, 1.2);
  cabinLamp.userData.glow = true;

  // B) EMBER CART
  const cartStops = [
    { x: 250, z: 102, name: 'Ember Market' },
    { x: -254, z: 118, name: 'Paper Harbor' }
  ];
  const cartPathPoints = [
    new THREE.Vector3(250, terrainHeight(250, 102) + 1.6, 102),
    new THREE.Vector3(120, terrainHeight(120, 104) + 1.6, 104),
    new THREE.Vector3(0, terrainHeight(0, 118) + 1.6, 118),
    new THREE.Vector3(-120, terrainHeight(-120, 112) + 1.6, 112),
    new THREE.Vector3(-254, terrainHeight(-254, 118) + 1.6, 118)
  ];
  const cartCurve = new THREE.CatmullRomCurve3(cartPathPoints);
  const cartCurveLen = cartCurve.getLength();

  cartStops.forEach((s, stopIdx) => {
    const group = new THREE.Group();
    const y = terrainHeight(s.x, s.z);
    group.position.set(s.x, y, s.z);
    scene.add(group);
    makeMesh(group, new THREE.CylinderGeometry(0.15, 0.15, 2.5, 6), stoneMat, 2, 1.25, 0);
    makeMesh(group, new THREE.BoxGeometry(1.2, 0.6, 0.1), woodMat, 2, 2.2, 0);
    // Ground-contact collar at the stop post base: soil disc + 2 stones at the post's own terrain height.
    const postY = terrainHeight(s.x + 2, s.z) - y; // local terrain delta under the post
    const collar = (geo, mat, px, py, pz, sx = 1, sy = 1, sz = 1) => {
      const m = new THREE.Mesh(geo, mat); m.position.set(px, py, pz); m.scale.set(sx, sy, sz);
      m.castShadow = false; m.receiveShadow = true; group.add(m); return m;
    };
    collar(collarDiscGeo, collarSoilMat, 2, postY + 0.04, 0);
    for (let k = 0; k < 2; k++) {
      const a = frac(stopIdx * 31 + s.x * 7.3 + s.z * 3.1 + k * 5.9) * Math.PI * 2 + k * Math.PI;
      const r = 1.25 + frac(stopIdx * 17 + s.x * 3.7 + s.z * 9.1 + k * 2.3) * 0.5, sc = 0.8 + 0.45 * frac(stopIdx * 29 + s.x * 5.1 + s.z * 4.3 + k * 7.7);
      collar(collarStoneGeo, collarStoneMat, 2 + Math.cos(a) * r, postY + 0.05, Math.sin(a) * r, sc, sc * 0.6, sc * 1.1);
    }
    const ring = makeMesh(group, ringGeo, ringMat, 0, 0.2, 0);
    ring.rotation.x = -Math.PI / 2;
    const label = makeLabel('EMBER CART');
    label.position.set(2, 3.2, 0);
    group.add(label);
  });

  const cartGroup = new THREE.Group();
  cartGroup.name = 'moving-vehicle'; // distance-cull collector in main.js skips ancestors named 'moving-vehicle'
  scene.add(cartGroup);
  cartGroup.scale.setScalar(1.55); // body reads tiny next to the courier/horse; group positions (staged/idle/riding) are unaffected
  const cartBody = new THREE.Group();
  cartGroup.add(cartBody);
  makeMesh(cartBody, new THREE.BoxGeometry(2.4, 1.1, 3.6), woodMat, 0, 0.8, 0);
  for (const sx of [-1.2, 1.2]) {
    makeMesh(cartBody, new THREE.BoxGeometry(0.15, 0.5, 3.8), lightWood, sx, 1.4, 0);
  }
  const canopyGeo = new THREE.CylinderGeometry(1.3, 1.3, 3.4, 12, 1, true, 0, Math.PI);
  const canopy = makeMesh(cartBody, canopyGeo, canvasMat, 0, 2.0, 0);
  canopy.rotation.z = Math.PI / 2;
  const wheelGeo = new THREE.TorusGeometry(0.5, 0.1, 8, 16);
  const wheels = [];
  for (const wx of [-1.3, 1.3]) {
    for (const wz of [-1.2, 1.2]) {
      const w = makeMesh(cartBody, wheelGeo, darkWood, wx, 0.5, wz);
      w.rotation.y = Math.PI / 2;
      wheels.push(w);
    }
  }
  const cartLamp1 = makeMesh(cartBody, new THREE.OctahedronGeometry(0.25, 1), amberMat, -1, 1.2, 1.9);
  const cartLamp2 = makeMesh(cartBody, new THREE.OctahedronGeometry(0.25, 1), amberMat, 1, 1.2, 1.9);
  cartLamp1.userData.glow = true; cartLamp2.userData.glow = true;
  makeMesh(cartBody, new THREE.BoxGeometry(0.8, 0.6, 0.8), lightWood, 0.5, 1.5, -0.5);
  makeMesh(cartBody, new THREE.CylinderGeometry(0.3, 0.35, 0.8, 8), darkWood, -0.5, 1.5, 0.5);
  const cartSign = makeLabel('EMBER CART');
  cartSign.position.set(0, 3.0, 0);
  cartGroup.add(cartSign);

  let riding = false;
  let staged = false;
  let kind = null;
  function hideStagedLabels() { cartSign.visible = false; gondolaTowers[0].label.visible = false; }
  function showStagedLabels() { cartSign.visible = true; gondolaTowers[0].label.visible = true; }
  let gondolaAt = 0;
  let cartAt = 0;
  let rideProgress = 0;
  let rideDuration = 14;

  function setVehiclePositionsIdle() {
    if (!riding) {
      if (gondolaAt === 0) gondolaCabin.position.copy(t1);
      else gondolaCabin.position.copy(t2);
      if (cartAt === 0) cartGroup.position.copy(cartPathPoints[0]);
      else cartGroup.position.copy(cartPathPoints[cartPathPoints.length - 1]);
    }
  }
  setVehiclePositionsIdle();

  return {
    nearVehicle(playerPos) {
      if (riding) return null;
      const gStation = gondolaStations[gondolaAt];
      if (Math.hypot(playerPos.x - gStation.x, playerPos.z - gStation.z) <= 18) {
        return { kind: 'gondola', label: 'Ride Sky Gondola' };
      }
      const cStop = cartStops[cartAt];
      if (Math.hypot(playerPos.x - cStop.x, playerPos.z - cStop.z) <= 18) {
        return { kind: 'cart', label: 'Ride Ember Cart' };
      }
      return null;
    },
    board(k) {
      if (riding) return;
      staged = false;
      showStagedLabels();
      cableLine.visible = true;
      riding = true;
      kind = k;
      rideProgress = 0;
      rideDuration = kind === 'gondola' ? 14 : (cartCurveLen / 58);
      onEvent('board', kind);
    },
    update(dt, t) {
      gondolaTowers.forEach((gt, i) => {
        gt.ring.material.emissiveIntensity = 1.45 + (Math.sin(t * 3 + i) + 1) * 0.5;
      });

      if (!riding) {
        if (!staged) setVehiclePositionsIdle(); // staged: cart/tower/cabin stay parked
        gondolaCabin.position.y += Math.sin(t * 2) * 0.02; // gondola bob kept in both modes
        return { riding: false, pos: null, kind: null };
      }

      rideProgress += dt / rideDuration;
      if (rideProgress >= 1) {
        riding = false;
        const arrKind = kind;
        if (arrKind === 'gondola') {
          gondolaAt = gondolaAt === 0 ? 1 : 0;
          gondolaCabin.position.copy(gondolaAt === 0 ? t1 : t2);
        } else {
          cartAt = cartAt === 0 ? 1 : 0;
          cartGroup.position.copy(cartAt === 0 ? cartPathPoints[0] : cartPathPoints[cartPathPoints.length - 1]);
        }
        onEvent('arrive', arrKind);
        const arrivalStation = arrKind === 'gondola' ? gondolaStations[gondolaAt] : cartStops[cartAt];
        const pos = new THREE.Vector3(arrivalStation.x + 3, terrainHeight(arrivalStation.x + 3, arrivalStation.z), arrivalStation.z);
        kind = null;
        return { riding: false, pos, kind: arrKind };
      }

      if (kind === 'gondola') {
        const p = gondolaCurve.getPoint(gondolaAt === 0 ? rideProgress : (1 - rideProgress));
        gondolaCabin.position.copy(p);
        gondolaCabin.position.y += Math.sin(t * 4) * 0.04;
        const seat = p.clone().add(new THREE.Vector3(0, 1.2, 0));
        return { riding: true, pos: seat, kind: 'gondola' };
      } else {
        const p = cartCurve.getPoint(cartAt === 0 ? rideProgress : (1 - rideProgress));
        cartGroup.position.copy(p);
        cartGroup.position.y = terrainHeight(p.x, p.z) + 1.6 + Math.sin(t * 8) * 0.05;
        wheels.forEach(w => { w.rotation.x += dt * 15; });
        const seat = p.clone().add(new THREE.Vector3(0, 2.0, 0)); // 1.4 pre-scale; body is 1.55x taller now
        return { riding: true, pos: seat, kind: 'cart' };
      }
    },
    stageVehicles(cartPos, gondolaTowerPos) {
      // QC staging hook: park the ember cart and gondola tower+cabin together so all
      // vehicles fit one frame. Each pos is [x, z, yaw].
      staged = true;
      hideStagedLabels(); // 16x4 name sprites dominate the frame and hide the cart body
      cableLine.visible = false; // the far end of the cable would read as a stray line in frame
      cartGroup.position.set(cartPos[0], terrainHeight(cartPos[0], cartPos[1]) + 1.6, cartPos[1]);
      cartGroup.rotation.y = cartPos[2];
      const gx = gondolaTowerPos[0], gz = gondolaTowerPos[1], gy = terrainHeight(gx, gz);
      gondolaTowers[0].group.position.set(gx, gy, gz);
      gondolaCabin.position.set(gx + 7, gy + 12.5, gz); // beside the tower top: cabin hangs clear of the roof cone (cone spans y+15.5..y+19.5) so the silhouette reads against the sky
    },
    reset() {
      riding = false;
      kind = null;
      gondolaAt = 0;
      cartAt = 0;
      rideProgress = 0;
      staged = false;
      showStagedLabels();
      cableLine.visible = true;
      const s0 = gondolaStations[0];
      gondolaTowers[0].group.position.set(s0.x, terrainHeight(s0.x, s0.z), s0.z); // tower0 back to Bellwood
      setVehiclePositionsIdle();
    },
    state() {
      const r = n => Math.round(n * 10) / 10;
      return { riding, kind, gondolaAt, cartAt, staged, stagedLabelsVisible: cartSign.visible,
        cart: [r(cartGroup.position.x), r(cartGroup.position.y), r(cartGroup.position.z)],
        cabin: [r(gondolaCabin.position.x), r(gondolaCabin.position.y), r(gondolaCabin.position.z)] };
    }
  };
}
