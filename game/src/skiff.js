import * as THREE from '../vendor/three.module.min.js';
import { riverZ, terrainHeight } from './terrain.js';
import { placeModel } from './assets.js';

const clamp = THREE.MathUtils.clamp;
export const SKIFF_DOCKS = [
  { x: -200, z: 74, bank: 'south' }, { x: -60, z: 78, bank: 'south' }, { x: 150, z: 89, bank: 'south' },
  { x: -160, z: 18, bank: 'north' }, { x: 0, z: 26, bank: 'north' }, { x: 110, z: 32, bank: 'north' },
].map(d => ({ ...d, boardX: d.x, boardZ: riverZ(d.x) + 18 }));
const dockSpecs = SKIFF_DOCKS;

function makeMesh(parent, geometry, material, x, y, z, sx = 1, sy = 1, sz = 1) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(x, y, z); mesh.scale.set(sx, sy, sz);
  mesh.castShadow = true; mesh.receiveShadow = true; parent.add(mesh); return mesh;
}

export function createSkiff(scene, assets = null) {
  const wood = new THREE.MeshStandardMaterial({ color: 0x70462e, roughness: 0.76 });
  const lightWood = new THREE.MeshStandardMaterial({ color: 0xa8794c, roughness: 0.74 });
  const darkWood = new THREE.MeshStandardMaterial({ color: 0x49352b, roughness: 0.82 });
  const amber = new THREE.MeshStandardMaterial({ color: 0xffc16b, emissive: 0xff9a35, emissiveIntensity: 2.1, roughness: 0.32 });
  const skiff = new THREE.Group(); scene.add(skiff);
  // Scaled ~16 x ~5.5 hull; deck top stays at 0.55 above the skiff origin, matching the courier's riding feet.
  const boat = new THREE.Group(); boat.scale.set(1.45, 1.45, 1.45); skiff.add(boat);
  const hull = makeMesh(boat, new THREE.CylinderGeometry(0.5, 1.5, 11, 18, 2), wood, 0, 0.1, 0, 1.4, 1, 0.75);
  hull.rotation.x = Math.PI / 2;
  makeMesh(boat, new THREE.BoxGeometry(3.7, 0.16, 8.5), lightWood, 0, 0.38, 0, 1, 1, 1);
  makeMesh(boat, new THREE.ConeGeometry(2.05, 2.4, 4), wood, 0, 0.8, -4.75, 1.05, 1, 0.72).rotation.x = -Math.PI / 2;
  makeMesh(boat, new THREE.BoxGeometry(3.6, 0.5, 0.4), darkWood, 0, 0.68, 4.9);
  for (const side of [-1, 1]) {
    const rail = makeMesh(boat, new THREE.BoxGeometry(0.18, 0.42, 9.3), lightWood, side * 1.84, 0.52, 0);
    rail.rotation.z = side * -0.03;
  }
  makeMesh(boat, new THREE.BoxGeometry(2.9, 0.22, 0.7), lightWood, 0, 0.38, 0.35);
  // Stern lantern, post, and one visible oar.
  makeMesh(boat, new THREE.CylinderGeometry(0.075, 0.11, 1.5, 7), darkWood, 0, 1.0, 4.55);
  makeMesh(boat, new THREE.BoxGeometry(0.4, 0.1, 0.1), darkWood, 0, 1.75, 4.55);
  const lamp = makeMesh(boat, new THREE.OctahedronGeometry(0.27, 1), amber, 0, 1.5, 4.55);
  lamp.userData.glow = true;
  const skiffLight = new THREE.PointLight(0xffaf50, 1.4, 16); skiffLight.position.set(0, 1.5, 4.55); boat.add(skiffLight);
  const oar = makeMesh(boat, new THREE.CylinderGeometry(0.055, 0.075, 4.2, 7), lightWood, 2.3, 0.5, 0.2);
  oar.rotation.z = Math.PI / 2; oar.rotation.x = -0.22;
  makeMesh(boat, new THREE.BoxGeometry(0.18, 0.09, 0.78), lightWood, 4.08, 0.5, 0.2).rotation.z = 0.12;

  if (assets) {
    // Real rowboat model; if placed, the procedural hull stays built but hidden.
    const boatModel = placeModel(assets, 'pirate/boat-row-large', skiff, { scale: 5.0, y: -0.3, ry: 0 });
    if (boatModel) {
      boat.visible = false;
      // Stern lantern riding on the model hull: post, amber lamp, light.
      makeMesh(skiff, new THREE.CylinderGeometry(0.075, 0.11, 1.4, 7), darkWood, 0, 1.7, 5.4);
      const sternLamp = makeMesh(skiff, new THREE.OctahedronGeometry(0.27, 1), amber, 0, 2.9, 5.4);
      sternLamp.userData.glow = true;
      const sternLight = new THREE.PointLight(0xffaf50, 1.4, 16); sternLight.position.set(0, 2.9, 5.4); skiff.add(sternLight);
      // Cargo crate rides inside the skiff group so it moves with the boat.
      placeModel(assets, 'pirate/crate', skiff, { x: 0, y: 0.35, z: 3.2, height: 1.6, ry: 0.3 });
    }
  }

  const ringGeo = new THREE.TorusGeometry(3.6, 0.22, 8, 32);
  const ringMat = new THREE.MeshStandardMaterial({ color: 0xffc16b, emissive: 0xff9b36, emissiveIntensity: 1.8, roughness: 0.3, transparent: true, depthWrite: false });
  const postMat = new THREE.MeshStandardMaterial({ color: 0x68452e, roughness: 0.8 });
  const signMat = new THREE.MeshStandardMaterial({ color: 0xd0aa70, roughness: 0.76 });
  // One shared SKIFF label texture; each dock gets a sprite with a cloned material so opacities can differ.
  const labelCanvas = document.createElement('canvas'); labelCanvas.width = 512; labelCanvas.height = 128;
  const lctx = labelCanvas.getContext('2d');
  lctx.clearRect(0, 0, 512, 128);
  const plateR = 28;
  lctx.beginPath();
  lctx.moveTo(10 + plateR, 10); lctx.lineTo(502 - plateR, 10); lctx.arcTo(502, 10, 502, 10 + plateR, plateR);
  lctx.lineTo(502, 118 - plateR); lctx.arcTo(502, 118, 502 - plateR, 118, plateR);
  lctx.lineTo(10 + plateR, 118); lctx.arcTo(10, 118, 10, 118 - plateR, plateR);
  lctx.lineTo(10, 10 + plateR); lctx.arcTo(10, 10, 10 + plateR, 10, plateR); lctx.closePath();
  lctx.fillStyle = 'rgba(24,39,38,0.88)'; lctx.fill();
  lctx.lineWidth = 6; lctx.strokeStyle = '#ffc16b'; lctx.stroke();
  lctx.font = 'bold 72px Georgia'; lctx.fillStyle = '#ffe9bd'; lctx.textAlign = 'center'; lctx.textBaseline = 'middle';
  lctx.fillText('SKIFF', 256, 66);
  const labelTexture = new THREE.CanvasTexture(labelCanvas); labelTexture.colorSpace = THREE.SRGBColorSpace;

  let dockDecks = 0;
  const docks = dockSpecs.map((spec, index) => {
    const group = new THREE.Group();
    const landY = terrainHeight(spec.x, spec.z), deckY = spec.bank === 'south' ? 2.9 : landY + 0.38;
    group.position.set(spec.x, deckY, spec.z); scene.add(group);
    const ring = makeMesh(group, ringGeo, ringMat, 0, 0.38, 0, 1, 1, 1); ring.rotation.x = -Math.PI / 2; ring.castShadow = false;
    const deck = assets ? placeModel(assets, 'pirate/structure-platform-dock', group, { y: -3.3, height: 3.4, ry: 0 }) : null;
    if (deck) {
      dockDecks++;
      // Deck model replaces the plank/sign-board boxes; ring, sign post, glow, light and label remain.
      placeModel(assets, 'fantasy/lantern', group, { x: -3.6, y: 0, z: 1.9, height: 4.0 });
      if (index % 2 === 0) placeModel(assets, 'pirate/barrel', group, { x: 4.4, y: 0, z: -1.6, height: 2.2 });
      else placeModel(assets, 'pirate/crate', group, { x: 4.4, y: 0, z: -1.6, height: 2.0, ry: 0.4 });
    } else if (spec.bank === 'south') {
      const plankMats = [wood, lightWood, darkWood];
      for (let i = -2; i <= 2; i++) makeMesh(group, new THREE.BoxGeometry(7.6, 0.24, 1.15), plankMats[(i + 2) % plankMats.length], 0, -0.08, i * 1.08);
      for (const x of [-3.35, 3.35]) for (const z of [-2.05, 2.05]) {
        // Corner post reaches the local bank: the south deck is fixed at 2.9 while the bank
        // terrain can sit far below (or slightly above) it, so size the post per spot.
        const topY = 0.05, plainBottom = -2.75;
        const bottomY = Math.min(plainBottom, terrainHeight(spec.x + x, spec.z + z) - deckY + 0.15);
        makeMesh(group, new THREE.CylinderGeometry(0.16, 0.2, topY - bottomY, 7), postMat, x, (topY + bottomY) / 2, z);
      }
    } else {
      makeMesh(group, new THREE.BoxGeometry(5.4, 0.28, 3.8), signMat, 0, -0.16, 0);
      for (const x of [-2.25, 2.25]) makeMesh(group, new THREE.CylinderGeometry(0.17, 0.21, 0.8, 7), postMat, x, -0.46, 0);
      for (let i = -1; i <= 1; i++) makeMesh(group, new THREE.BoxGeometry(5.15, 0.08, 0.09), wood, 0, 0.01, i * 1.05);
    }

    // Pier extension
    const dir = spec.bank === 'south' ? -1 : 1;
    const plankMats = [wood, lightWood, darkWood];
    for (let i = 0; i < 5; i++) {
      const plankY = -0.08 - i * 0.17, plankZ = dir * (3.2 + i * 1.65);
      makeMesh(group, new THREE.BoxGeometry(5, 0.22, 1.7), plankMats[i % 3], 0, plankY, plankZ);
      if (i >= 2) for (const x of [-2.2, 2.2]) {
        // Pier post reaches the local bank/riverbed instead of a fixed 3u drop: the north
        // piers already reach the water, while the south banks can sink far below the deck.
        const topY = plankY + 0.1, plainBottom = plankY - 2.9;
        const bottomY = Math.min(plainBottom, terrainHeight(spec.x + x, spec.z + plankZ) - deckY + 0.15);
        makeMesh(group, new THREE.CylinderGeometry(0.16, 0.2, topY - bottomY, 7), postMat, x, (topY + bottomY) / 2, plankZ);
      }
    }

    // Every landing carries a recognizable sign and lantern, visible above the bank.
    makeMesh(group, new THREE.CylinderGeometry(0.09, 0.13, 2.25, 7), postMat, 2.7, 1.12, 1.65);
    makeMesh(group, new THREE.BoxGeometry(1.15, 0.64, 0.13), signMat, 2.7, 1.78, 1.65);
    makeMesh(group, new THREE.CylinderGeometry(0.28, 0.22, 0.11, 8), postMat, 2.7, 2.34, 1.65);
    const glow = makeMesh(group, new THREE.OctahedronGeometry(0.28, 1), amber, 2.7, 2.62, 1.65); glow.userData.glow = true;
    const dockLight = new THREE.PointLight(0xffaa4d, 1.6, 24); dockLight.position.set(2.7, 2.65, 1.65); group.add(dockLight);
    const label = new THREE.Sprite(new THREE.SpriteMaterial({ map: labelTexture, transparent: true, depthWrite: false, opacity: 0.75 }));
    label.position.set(2.5, 7.2, 0); label.scale.set(11, 2.75, 1); label.renderOrder = 6; group.add(label);
    return { ...spec, index, landY, deckY, group, ring, label };
  });

  const buoyGeo = new THREE.CylinderGeometry(0.34, 0.48, 0.9, 9);
  const cyan = new THREE.MeshStandardMaterial({ color: 0x2fb8ad, emissive: 0x2fb8ad, emissiveIntensity: 1.4, roughness: 0.35 });
  const gold = new THREE.MeshStandardMaterial({ color: 0xffc16b, emissive: 0xff9b36, emissiveIntensity: 2.0, roughness: 0.34 });
  const buoyTopGeo = new THREE.SphereGeometry(0.26, 10, 8);
  const buoys = [];
  const laneXs = [];
  for (let x = -260; x <= 140; x += 40) laneXs.push(x);
  laneXs.push(160);
  // Hulls instanced: one base + one top per lamp color (the per-buoy PointLight still
  // needs a group parent, so the light rides its own tiny group). Bobbing refreshes
  // the instance matrices each frame with the exact old motion.
  const goldIdx = [], cyanIdx = [];
  laneXs.forEach((x, i) => (i % 2 ? goldIdx : cyanIdx).push(i));
  const buoyBaseIM = new THREE.InstancedMesh(buoyGeo, darkWood, laneXs.length);
  const buoyGoldIM = new THREE.InstancedMesh(buoyTopGeo, gold, goldIdx.length);
  const buoyCyanIM = new THREE.InstancedMesh(buoyTopGeo, cyan, cyanIdx.length);
  for (const im of [buoyBaseIM, buoyGoldIM, buoyCyanIM]) { im.frustumCulled = false; im.castShadow = false; im.receiveShadow = true; scene.add(im); }
  laneXs.forEach((x, i) => {
    const z = riverZ(x) + 18, buoy = new THREE.Group(); scene.add(buoy);
    const halo = new THREE.PointLight(i % 2 ? 0xffb04b : 0x19e4e0, 0.8, 8); halo.position.y = 0.45; buoy.add(halo);
    buoys.push({ group: buoy, x, z, phase: i * 0.83, index: i, gold: i % 2 === 1, goldSlot: i % 2 ? goldIdx.indexOf(i) : -1, cyanSlot: i % 2 ? -1 : cyanIdx.indexOf(i) });
  });

  const wakeGeo = new THREE.RingGeometry(0.72, 1, 20);
  const wakeTemplate = new THREE.MeshBasicMaterial({ color: 0x7cefe6, transparent: true, opacity: 0.28, depthWrite: false, side: THREE.DoubleSide });
  const wakes = Array.from({ length: 16 }, () => {
    const material = wakeTemplate.clone(), mesh = new THREE.Mesh(wakeGeo, material);
    material.opacity = 0.28;
    mesh.rotation.x = -Math.PI / 2; mesh.visible = false; mesh.renderOrder = 3; mesh.castShadow = false; scene.add(mesh);
    return { mesh, material, age: 99 };
  });
  const splash = Array.from({ length: 4 }, () => {
    const material = wakeTemplate.clone(), mesh = new THREE.Mesh(wakeGeo, material);
    material.opacity = 0.28;
    mesh.rotation.x = -Math.PI / 2; mesh.visible = false; mesh.renderOrder = 3; mesh.castShadow = false; scene.add(mesh);
    return { mesh, material, age: 99 };
  });
  let wakeCursor = 0, splashCursor = 0, lastWake = null, targetDock = 1;
  let staged = false, stageX = 0, stageZ = 0, stageYaw = 0;
  function stageAt(x, z, yaw) {
    staged = true; stageX = x; stageZ = z; stageYaw = yaw;
    skiff.position.x = x; skiff.position.z = z; skiff.rotation.y = yaw; // y settles on the next update bob
  }
  function splashAt(x, z, y = 0.4) {
    const item = splash[splashCursor++ % splash.length]; item.age = 0; item.mesh.visible = true;
    item.mesh.position.set(x, y + 0.08, z); item.mesh.scale.setScalar(0.35); item.material.opacity = 0.45;
  }
  function setDock(index) { targetDock = clamp(index, 0, docks.length - 1); }
  function nearestDock(pos, maxDist = Infinity, boardPoint = false) {
    let nearest = -1, best = maxDist;
    docks.forEach((dock, i) => {
      const x = boardPoint ? dock.boardX : dock.x, z = boardPoint ? dock.boardZ : dock.z;
      const d = Math.hypot(pos.x - x, pos.z - z); if (d <= best) { nearest = i; best = d; }
    });
    return nearest;
  }
  function update(t, playerPos, yaw, waterY, riding) {
    let nearest = 0, nearestD = Infinity;
    docks.forEach((dock, i) => {
      dock.ring.material = ringMat;
      dock.ring.material.emissiveIntensity = 1.45 + (Math.sin(t * 3 + i) + 1) * 0.5;
      dock.ring.scale.setScalar(1 + Math.sin(t * 2.6 + i) * 0.1);
      const d = Math.hypot(playerPos.x - dock.x, playerPos.z - dock.z);
      if (d < nearestD) { nearestD = d; nearest = i; }
    });
    const labelPulse = 1 + Math.sin(t * 3) * 0.05;
    docks.forEach((dock, i) => {
      const near = i === nearest;
      dock.label.scale.set(near ? 11.5 * labelPulse : 8.5, near ? 2.9 * labelPulse : 2.15, 1);
      dock.label.material.opacity = near ? 1 : 0.65;
    });
    const buoyM = new THREE.Matrix4(), bq = new THREE.Quaternion(), bsv = new THREE.Vector3(), bpv = new THREE.Vector3();
    buoys.forEach(b => {
      const y = waterY + 0.38 + Math.sin(t * 2.2 + b.phase) * 0.12;
      b.group.position.set(b.x, y, b.z); // halo light rides the bob
      bpv.set(b.x, y, b.z); bsv.set(0.75, 0.7, 0.75);
      buoyBaseIM.setMatrixAt(b.index, buoyM.compose(bpv, bq, bsv));
      bpv.y += 0.5; bsv.set(1, 0.8, 1);
      (b.gold ? buoyGoldIM : buoyCyanIM).setMatrixAt(b.gold ? b.goldSlot : b.cyanSlot, buoyM.compose(bpv, bq, bsv));
    });
    buoyBaseIM.instanceMatrix.needsUpdate = true;
    buoyGoldIM.instanceMatrix.needsUpdate = true;
    buoyCyanIM.instanceMatrix.needsUpdate = true;
    const dock = docks[targetDock];
    if (riding) {
      skiff.position.set(playerPos.x, waterY + Math.sin(t * 2.1) * 0.09, playerPos.z);
      skiff.rotation.y = yaw;
      const moved = lastWake && Math.hypot(playerPos.x - lastWake.x, playerPos.z - lastWake.z) > 2.8;
      if (moved) {
        const item = wakes[wakeCursor++ % wakes.length]; item.age = 0; item.mesh.visible = true;
        item.mesh.position.set(playerPos.x + Math.sin(yaw) * 2.8, waterY + 0.06, playerPos.z + Math.cos(yaw) * 2.8);
        item.mesh.scale.setScalar(0.35); item.material.opacity = 0.4;
      }
      lastWake = { x: playerPos.x, z: playerPos.z };
    } else {
      if (staged) skiff.position.set(stageX, waterY + Math.sin(t * 2.1) * 0.09, stageZ), skiff.rotation.y = stageYaw;
      else skiff.position.set(dock.boardX, waterY + Math.sin(t * 2.1) * 0.09, dock.boardZ), skiff.rotation.y = 0;
      lastWake = null;
    }
    for (const item of [...wakes, ...splash]) {
      if (item.age >= 1.1) continue;
      item.age += 1 / 60;
      const f = Math.min(1, item.age / 1.1);
      item.mesh.scale.setScalar(0.35 + f * (item === splash[0] ? 2.2 : 1.25));
      item.material.opacity = item.mesh.visible ? (item.age < 0.9 ? 0.4 : 0.4 * (1.1 - item.age) / 0.2) : 0;
      if (item.age >= 1.1) item.mesh.visible = false;
    }
  }
  function setRidingVisual(riding) { skiff.visible = true; if (!riding) lastWake = null; }
  function boardAt(index, waterY) {
    setDock(index); staged = false; const dock = docks[index]; skiff.position.set(dock.boardX, waterY, dock.boardZ); splashAt(dock.boardX, dock.boardZ, waterY); lastWake = null;
  }
  function disembarkAt(index, waterY) { const dock = docks[index]; splashAt(dock.boardX, dock.boardZ, waterY); lastWake = null; }
  function reset(waterY) { targetDock = 1; staged = false; lastWake = null; skiff.visible = true; const dock = docks[targetDock]; skiff.position.set(dock.boardX, waterY, dock.boardZ); splash.forEach(item => { item.age = 99; item.mesh.visible = false; }); wakes.forEach(item => { item.age = 99; item.mesh.visible = false; }); }
  console.info('[skiff] deck models:', dockDecks, '/', dockSpecs.length);
  return { group: skiff, docks, nearestDock, setRidingVisual, update, setDock, boardAt, disembarkAt, reset, stageAt };
}
