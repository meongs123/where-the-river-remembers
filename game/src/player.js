import * as THREE from '../vendor/three.module.min.js';
import { SPAWN, WORLD_BOUNDS, LOW_CAUSEWAY_ROUTE, HIGH_TERRACE_ROUTE } from './world-data.js';
import { riverZ, terrainHeight } from './terrain.js';
import { cloneCharacter, findClip } from './assets.js';

// KayKit characters face +Z at rest; the courier faces -Z at yaw 0. QC: flip to 0 if mirrored.
const MODEL_YAW_OFFSET = Math.PI;

const clamp = THREE.MathUtils.clamp;
const boxGeo = new THREE.BoxGeometry(1, 1, 1);
function part(parent, geometry, material, position, scale, cast = true) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(...position); mesh.scale.set(...scale); mesh.castShadow = cast; mesh.receiveShadow = true; parent.add(mesh); return mesh;
}
function material(color, extra = {}) { return new THREE.MeshStandardMaterial({ color, roughness: 0.78, ...extra }); }
function routeDistance(x, z, route) {
  let best = Infinity;
  for (let i = 1; i < route.length; i++) {
    const a = route[i - 1], b = route[i], dx = b.x - a.x, dz = b.z - a.z;
    const t = clamp(((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz), 0, 1);
    best = Math.min(best, Math.hypot(x - a.x - dx * t, z - a.z - dz * t));
  }
  return best;
}
const smooth01 = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
function floorHeight(x, z) {
  let y = terrainHeight(x, z);
  const cd = routeDistance(x, z, LOW_CAUSEWAY_ROUTE);
  const cf = smooth01((9.5 - cd) / 3.7);
  if (cf > 0) {
    const causewayY = Math.max(terrainHeight(x, z), 0.55) + 0.48;
    y = Math.max(y, THREE.MathUtils.lerp(y, causewayY, cf));
  }
  const td = routeDistance(x, z, HIGH_TERRACE_ROUTE);
  const tf = smooth01((9.8 - td) / 3.6);
  y = Math.max(y, terrainHeight(x, z) + 0.16 * tf);
  const bx = Math.max(Math.abs(x - 55) - 3.5, 0), bz = Math.max(Math.abs(z - 52) - 26, 0);
  const bd = Math.hypot(bx, bz);
  const bf = smooth01((7 - bd) / 7);
  y = Math.max(y, THREE.MathUtils.lerp(y, 3.65, bf));
  return y;
}

export function createPlayer(scene, colliders = [], assets = null) {
  const group = new THREE.Group(); group.scale.setScalar(1.7); scene.add(group);
  const body = new THREE.Group(); group.add(body);
  const cloak = material(0x078c83), cloakEdge = material(0x123e3e), teal = material(0x217b73), skin = material(0xc98962), hair = material(0x49342c), terracotta = material(0xa94e38), cream = material(0xe8d7b1), brown = material(0x68432e), dark = material(0x342a27), brass = material(0xc9944a, { metalness: 0.55, roughness: 0.38 });
  part(body, new THREE.CylinderGeometry(1.12, 1.42, 3.25, 12, 1), cream, [0, 3.05, 0], [1, 1, 0.76]);
  // Three overlapping, tapered back panels form a rounded cloak with a dark edge silhouette.
  const cloakArc = [-Math.PI * 0.59, Math.PI * 1.18];
  for (const [y, h, top, bottom] of [[3.85, 1.05, 0.92, 1.28], [2.92, 1.12, 1.24, 1.56], [2.05, 0.82, 1.53, 1.76]]) {
    const edge = new THREE.CylinderGeometry(top, bottom, h, 16, 1, true, ...cloakArc);
    const face = new THREE.CylinderGeometry(top - 0.08, bottom - 0.08, h * 0.94, 16, 1, true, ...cloakArc);
    part(body, edge, cloakEdge, [0, y, 0.66], [1, 1, 0.82]);
    part(body, face, cloak, [0, y, 0.72], [1, 1, 0.82]);
  }
  const hem = new THREE.CylinderGeometry(1.69, 1.78, 0.12, 16, 1, true, ...cloakArc);
  part(body, hem, cream, [0, 1.63, 0.66], [1, 1, 0.82]);
  part(body, new THREE.CylinderGeometry(1.12, 1.3, 0.48, 14), teal, [0, 4.55, 0.08], [1.13, 1, 0.82]);
  const sway = new THREE.Group(); sway.position.set(0, 4.28, 0); body.add(sway);
  part(sway, new THREE.SphereGeometry(0.73, 14, 12), skin, [0, 1.38, 0], [0.82, 0.94, 0.78]);
  part(sway, new THREE.SphereGeometry(0.51, 12, 10), hair, [0, 1.88, 0.15], [0.9, 0.75, 0.85]);
  part(sway, new THREE.SphereGeometry(0.34, 12, 10), hair, [0, 2.12, 0.27], [0.9, 0.8, 0.9]);
  part(sway, new THREE.CylinderGeometry(0.98, 0.98, 0.16, 20), terracotta, [0, 2.06, 0], [1, 1, 0.8]);
  part(sway, new THREE.SphereGeometry(0.49, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2), terracotta, [0, 2.12, 0], [1, 0.65, 0.8]);
  const scarf = part(sway, new THREE.TorusGeometry(0.77, 0.17, 8, 20), cream, [0, 0.76, 0], [1, 0.72, 0.82]); scarf.rotation.x = Math.PI / 2;
  // Left-hip satchel and visible flap.
  part(sway, boxGeo, brown, [-1.02, -0.35, 0.22], [0.82, 1.12, 0.62]);
  part(sway, boxGeo, material(0x8b5b36), [-1.02, 0.05, 0.54], [0.84, 0.38, 0.12]);
  const leftArm = new THREE.Group(); leftArm.position.set(-1.12, 0.25, 0); sway.add(leftArm);
  part(leftArm, new THREE.CylinderGeometry(0.25, 0.3, 1.65, 9), teal, [0, -0.68, 0], [1, 1, 1]).rotation.z = -0.12;
  part(leftArm, new THREE.SphereGeometry(0.22, 10, 8), skin, [-0.08, -1.48, 0.03], [1, 1, 1]);
  const rightArm = new THREE.Group(); rightArm.position.set(1.12, 0.25, 0); sway.add(rightArm);
  part(rightArm, new THREE.CylinderGeometry(0.25, 0.3, 1.55, 9), teal, [0, -0.62, 0], [1, 1, 1]).rotation.z = 0.13;
  part(rightArm, new THREE.SphereGeometry(0.22, 10, 8), skin, [0.05, -1.38, 0], [1, 1, 1]);
  const lantern = new THREE.Group(); lantern.position.set(0.48, -1.48, 0.2); rightArm.add(lantern);
  const coreMat = new THREE.MeshBasicMaterial({ color: 0xff8a08, toneMapped: false });
  const frameMat = material(0x241d17, { metalness: 0.22, roughness: 0.58 });
  const haloCanvas = document.createElement('canvas'); haloCanvas.width = haloCanvas.height = 64;
  const haloCtx = haloCanvas.getContext('2d'), haloGradient = haloCtx.createRadialGradient(32, 32, 3, 32, 32, 32);
  haloGradient.addColorStop(0, 'rgba(255,126,12,0.9)'); haloGradient.addColorStop(0.35, 'rgba(255,92,0,0.42)'); haloGradient.addColorStop(1, 'rgba(255,92,0,0)');
  haloCtx.fillStyle = haloGradient; haloCtx.fillRect(0, 0, 64, 64);
  const haloTexture = new THREE.CanvasTexture(haloCanvas); haloTexture.colorSpace = THREE.SRGBColorSpace;
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTexture, color: 0xff7a08, transparent: true, opacity: 0.82, depthWrite: false, toneMapped: false }));
  halo.position.set(0, 0, -0.7); halo.scale.set(2.5, 2.5, 1); lantern.add(halo);
  part(lantern, new THREE.SphereGeometry(0.9, 16, 14), coreMat, [0, 0, 0], [0.88, 1.05, 0.82]);
  for (const x of [-0.67, 0.67]) for (const z of [-0.52, 0.52]) part(lantern, new THREE.CylinderGeometry(0.085, 0.085, 1.95, 6), frameMat, [x, 0, z], [1, 1, 1]);
  for (const y of [-0.91, 0.91]) part(lantern, new THREE.CylinderGeometry(0.82, 0.82, 0.17, 8), frameMat, [0, y, 0], [1, 1, 1]);
  const handle = part(lantern, new THREE.TorusGeometry(0.4, 0.07, 6, 12, Math.PI), brass, [0, 1.08, 0], [1, 1, 1]); handle.rotation.z = Math.PI;
  lantern.add(new THREE.PointLight(0xffb653, 3.4, 48, 2));
  const legs = [];
  for (const x of [-0.47, 0.47]) {
    const leg = new THREE.Group(); leg.position.set(x, 0.65, 0); body.add(leg); legs.push(leg);
    part(leg, new THREE.CylinderGeometry(0.24, 0.27, 1.05, 9), dark, [0, -0.05, 0], [1, 1, 1]);
    part(leg, boxGeo, brown, [0, -0.48, -0.18], [0.58, 0.34, 0.9]);
  }

  const footMarker = new THREE.Group(); footMarker.position.y = 0.055; group.add(footMarker);
  const markerMat = new THREE.MeshBasicMaterial({ color: 0xffd78e, toneMapped: false });
  const footRing = new THREE.Mesh(new THREE.TorusGeometry(1.12, 0.055, 6, 32), markerMat);
  footRing.rotation.x = -Math.PI / 2; footRing.renderOrder = 5; footMarker.add(footRing);
  const footBar = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.055, 0.12), markerMat);
  footBar.position.set(0, 0.008, -1.18); footBar.renderOrder = 5; footMarker.add(footBar);
  const plateCanvas = document.createElement('canvas'); plateCanvas.width = 480; plateCanvas.height = 120;
  const plateCtx = plateCanvas.getContext('2d');
  plateCtx.fillStyle = 'rgba(24,39,38,0.88)'; plateCtx.fillRect(8, 8, 464, 104);
  plateCtx.strokeStyle = '#d8b775'; plateCtx.lineWidth = 5; plateCtx.strokeRect(8, 8, 464, 104);
  plateCtx.fillStyle = '#f1dfb7'; plateCtx.font = 'bold 54px Georgia'; plateCtx.textAlign = 'center'; plateCtx.textBaseline = 'middle'; plateCtx.fillText('COURIER', 240, 61);
  const plateTexture = new THREE.CanvasTexture(plateCanvas); plateTexture.colorSpace = THREE.SRGBColorSpace;
  const nameplate = new THREE.Sprite(new THREE.SpriteMaterial({ map: plateTexture, transparent: true, depthTest: true, depthWrite: false }));
  nameplate.position.set(0, 4.05, 0); nameplate.scale.set(2.7, 0.68, 1); nameplate.renderOrder = 5; group.add(nameplate);
  // Character model (KayKit Rogue_Hooded, 76 clips); the procedural body above is the fallback.
  // Verified clip names from the GLB JSON: idle -> 'Idle', walk -> 'Walking_A', run -> 'Running_A'.
  const character = assets ? cloneCharacter(assets, 'characters/Rogue_Hooded') : null;
  let mixer = null, modelGroup = null;
  const actions = {};
  let currentActionName = null;
  if (character) {
    const box = new THREE.Box3().setFromObject(character.group);
    const boxSize = box.getSize(new THREE.Vector3());
    const modelScale = boxSize.y > 0 ? 3.45 / boxSize.y : 1;
    character.group.scale.setScalar(modelScale);
    character.group.position.y = -box.min.y * modelScale;
    modelGroup = new THREE.Group();
    modelGroup.add(character.group);
    modelGroup.rotation.y = MODEL_YAW_OFFSET;
    const handBone = character.group.getObjectByName('handslot.r') || character.group.getObjectByName('hand.r');
    lantern.removeFromParent();
    if (handBone) { handBone.add(lantern); lantern.position.set(0, 0, 0); lantern.scale.setScalar(0.5); }
    else { modelGroup.add(lantern); lantern.position.set(0.85, 1.7, -0.25); lantern.scale.setScalar(0.8); }
    group.add(modelGroup);
    body.visible = false;
    mixer = new THREE.AnimationMixer(character.group);
    const clipFor = { idle: findClip(character.clips, ['Idle']), walk: findClip(character.clips, ['Walking_A', 'Walking_B', 'Walking_C', 'Walk']), run: findClip(character.clips, ['Running_A', 'Running_B', 'Run']), jump: findClip(character.clips, ['Jump']) };
    for (const [name, clip] of Object.entries(clipFor)) if (clip) actions[name] = mixer.clipAction(clip);
    const start = actions.idle || actions.walk || actions.run;
    if (start) { start.play(); currentActionName = start === actions.idle ? 'idle' : start === actions.walk ? 'walk' : 'run'; }
  }
  function setAction(name) {
    if (!mixer) return;
    const chosen = actions[name] ? name : (actions.idle ? 'idle' : (actions.walk ? 'walk' : 'run'));
    if (!actions[chosen] || chosen === currentActionName) return;
    const previous = currentActionName && actions[currentActionName];
    if (previous) { previous.setEffectiveTimeScale(1); previous.fadeOut(0.18); }
    const next = actions[chosen].reset();
    next.setEffectiveTimeScale(1);
    next.play();
    next.fadeIn(0.18);
    currentActionName = chosen;
  }
  group.position.set(SPAWN.x, floorHeight(SPAWN.x, SPAWN.z), SPAWN.z);
  const velocity = new THREE.Vector2(), target = new THREE.Vector2();
  let walkPhase = 0, yaw = 0;
  let jumpH = 0, jumpV = 0, grounded = true, floorY = group.position.y;
  const cameraDefaults = { yaw: 0, pitch: 22 * Math.PI / 180, dist: 40 };
  const cameraRig = { yaw: cameraDefaults.yaw, pitch: cameraDefaults.pitch, dist: cameraDefaults.dist, targetYaw: cameraDefaults.yaw, targetPitch: cameraDefaults.pitch, targetDist: cameraDefaults.dist };
  const minX = WORLD_BOUNDS.minX + 25, maxX = WORLD_BOUNDS.maxX - 25;
  const minZ = WORLD_BOUNDS.minZ + 25, maxZ = WORLD_BOUNDS.maxZ - 25;
  function setPosition(x, z) { group.position.x = clamp(x, minX, maxX); group.position.z = clamp(z, minZ, maxZ); group.position.y = floorHeight(group.position.x, group.position.z); velocity.set(0, 0); jumpH = 0; jumpV = 0; grounded = true; floorY = group.position.y; }
  function update(dt, keys, camera, env = {}) {
    const p = group.position, oldX = p.x, oldZ = p.z;
    const ix = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0);
    const iz = (keys.KeyS || keys.ArrowDown ? 1 : 0) - (keys.KeyW || keys.ArrowUp ? 1 : 0);
    const inputLen = Math.hypot(ix, iz), inputX = inputLen > 1 ? ix / inputLen : ix, inputZ = inputLen > 1 ? iz / inputLen : iz;
    const camYaw = env.cam?.yaw ?? cameraRig.yaw, sinCam = Math.sin(camYaw), cosCam = Math.cos(camYaw);
    const nxInput = inputX * cosCam + inputZ * sinCam, nzInput = -inputX * sinCam + inputZ * cosCam;
    const wet = terrainHeight(p.x, p.z) < 0.4 && routeDistance(p.x, p.z, LOW_CAUSEWAY_ROUTE) > 7 && routeDistance(p.x, p.z, HIGH_TERRACE_ROUTE) > 8 && !(Math.abs(p.x - 55) < 4 && Math.abs(p.z - 52) < 26);
    const inFloodCurrent = Boolean(env.flooded && !env.riding && Math.abs(p.x - 55) >= 5 && p.z >= riverZ(p.x) - 2 && p.z <= riverZ(p.x) + 32);
    const riding = Boolean(env.riding), horse = Boolean(env.horse);
    const speed = riding ? 58 : horse ? (keys.ShiftLeft || keys.ShiftRight ? 86 : 54) * (wet && !inFloodCurrent ? 0.85 : 1) * (inFloodCurrent ? 0.35 : 1) : (keys.ShiftLeft || keys.ShiftRight ? 62 : 30) * (env.boost ? 1.4 : 1) * (wet && !inFloodCurrent ? 0.65 : 1) * (inFloodCurrent ? 0.18 : 1);
    target.set(nxInput * speed, nzInput * speed);
    velocity.lerp(target, 1 - Math.exp(-dt * (inputLen ? 7.5 : 12)));
    let nx = clamp(p.x + velocity.x * dt, riding ? -260 : minX, riding ? 160 : maxX);
    let nz = clamp(p.z + velocity.y * dt + (inFloodCurrent ? 7 * dt : 0), riding ? -535 : minZ, riding ? 535 : maxZ);
    if (riding) {
      const center = riverZ(nx) + 18;
      nz = clamp(nz, center - 6, center + 6);
    } else {
      for (const c of colliders) { const dx = nx - c.x, dz = nz - c.z, d = Math.hypot(dx, dz), min = c.r + 1.35; if (d < min) { const inv = d > 0.001 ? 1 / d : 0; nx = c.x + (d > 0.001 ? dx * inv : 1) * min; nz = c.z + (d > 0.001 ? dz * inv : 0) * min; } }
    }
    p.x = nx; p.z = nz;
    if (riding) {
      p.y = env.waterY + 0.55;
      jumpH = 0; grounded = true; floorY = p.y;
    } else if (horse) {
      floorY = floorHeight(p.x, p.z);
      jumpH = 0; jumpV = 0; grounded = true;
      p.y = floorY + 4.8;
    } else {
      const targetY = floorHeight(p.x, p.z);
      const maxStep = dt * 26;
      if (Math.abs(targetY - floorY) > 6) floorY = targetY;
      else floorY += clamp(targetY - floorY, -maxStep, maxStep);
      if (keys.Space && grounded && !horse) { grounded = false; jumpV = 15.5; }
      if (!grounded) {
        jumpV -= 44 * dt; jumpH += jumpV * dt;
        if (jumpH <= 0) { jumpH = 0; jumpV = 0; grounded = true; }
      }
      p.y = floorY + jumpH;
    }
    const actualSpeed = Math.hypot(velocity.x, velocity.y);
    if (inputLen > 0.02) { const desiredYaw = Math.atan2(-nxInput, -nzInput); let diff = ((desiredYaw - yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI; yaw += diff * (1 - Math.exp(-dt * 9)); }
    group.rotation.y = yaw;
    const distanceMoved = Math.hypot(p.x - oldX, p.z - oldZ);
    walkPhase += Math.min(distanceMoved * 0.45, dt * 14);
    if (mixer) {
      mixer.update(dt);
      let desired = (riding || horse) ? 'idle' : (actualSpeed >= 36 ? 'run' : actualSpeed >= 1.5 ? 'walk' : 'idle');
      if (!grounded && actions.jump) desired = 'jump';
      setAction(desired);
      if (currentActionName === 'jump') actions.jump.setEffectiveTimeScale(1.15);
      else if (currentActionName === 'walk' || currentActionName === 'run') actions[currentActionName].setEffectiveTimeScale(clamp(actualSpeed / 30, 0.7, 1.9));
    } else {
      const moving = Math.min(1, actualSpeed / 18), bob = Math.sin(walkPhase * 2) * 0.08 * moving + Math.sin(walkPhase * 0.7) * 0.035;
      sway.position.y = 4.28 + bob; sway.rotation.z = Math.sin(walkPhase) * 0.04 * moving;
      legs.forEach((leg, i) => { leg.rotation.x = Math.sin(walkPhase + i * Math.PI) * 0.75 * moving; });
      leftArm.rotation.x = Math.sin(walkPhase + Math.PI) * 0.28 * moving; rightArm.rotation.x = -0.12 + Math.sin(walkPhase) * 0.2 * moving;

    }
    if (env.cam) {
      const rig = env.cam, blend = 1 - Math.exp(-dt * 8);
      let yawDiff = ((rig.targetYaw - rig.yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
      rig.yaw += yawDiff * blend;
      rig.pitch += (rig.targetPitch - rig.pitch) * blend;
      rig.dist += (rig.targetDist - rig.dist) * blend;
      cameraRig.yaw = rig.yaw; cameraRig.pitch = rig.pitch; cameraRig.dist = rig.dist;
    }
    const rig = env.cam || cameraRig, camTarget = new THREE.Vector3(p.x, floorY + (horse ? 7.5 : 6), p.z);
    const horizontal = Math.cos(rig.pitch), sinYaw = Math.sin(rig.yaw), cosYaw = Math.cos(rig.yaw);
    let effectiveDist = rig.dist, camX, camY, camZ;
    for (let i = 0; i < 4; i++) {
      camX = p.x + sinYaw * horizontal * effectiveDist;
      camY = camTarget.y + Math.sin(rig.pitch) * effectiveDist;
      camZ = p.z + cosYaw * horizontal * effectiveDist;
      if (camY >= terrainHeight(camX, camZ) + 3.5) break;
      effectiveDist *= 0.72;
    }
    camY = Math.max(camY, terrainHeight(camX, camZ) + 3.5);
    camera.position.set(camX, camY, camZ); camera.lookAt(camTarget);
  }
  function reset(x, z) { setPosition(x, z); yaw = 0; walkPhase = 0; group.rotation.y = 0; sway.position.y = 4.28; sway.rotation.z = 0; legs.forEach(leg => { leg.rotation.x = 0; }); leftArm.rotation.x = 0; rightArm.rotation.x = -0.12; if (mixer) setAction('idle'); }
  function resetCamera(camera, rig = cameraRig) {
    rig.yaw = rig.targetYaw = cameraDefaults.yaw; rig.pitch = rig.targetPitch = cameraDefaults.pitch; rig.dist = rig.targetDist = cameraDefaults.dist;
    const p = group.position, h = Math.cos(rig.pitch), target = new THREE.Vector3(p.x, p.y + 6, p.z);
    let x = p.x + Math.sin(rig.yaw) * h * rig.dist, y = target.y + Math.sin(rig.pitch) * rig.dist, z = p.z + Math.cos(rig.yaw) * h * rig.dist;
    for (let i = 0, d = rig.dist; i < 4; i++) { y = target.y + Math.sin(rig.pitch) * d; x = p.x + Math.sin(rig.yaw) * h * d; z = p.z + Math.cos(rig.yaw) * h * d; if (y >= terrainHeight(x, z) + 3.5) break; d *= 0.72; }
    y = Math.max(y, terrainHeight(x, z) + 3.5); camera.position.set(x, y, z); camera.lookAt(target);
  }
  return { group, get position() { return group.position; }, get yaw() { return yaw; }, get grounded() { return grounded; }, get jumpH() { return jumpH; }, get currentAction() { return currentActionName; }, hasModel: Boolean(character), update, setPosition, reset, cameraRig, resetCamera };
}
