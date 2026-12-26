import * as THREE from '../vendor/three.module.min.js';
import { buildTerrain, buildWater, buildRoutes, terrainHeight, riverZ, updateWater, updateGrassWind } from './terrain.js';
import { LANDMARKS, SPAWN, CONTENT_COUNTS } from './world-data.js';
import { createContinent } from './continent.js';
import { createSystems } from './systems.js';
import { buildLandmarks, colliders } from './landmarks.js';
import { createDressing } from './dressing.js';
import { createPlayer } from './player.js';
import { createHud } from './hud.js';
import { createTide } from './tide.js';
import { createSkiff } from './skiff.js';
import { createNpcs } from './npcs.js';
import { createTrade } from './trade.js';
import { createVehicles } from './vehicles.js';
import { createHorses } from './horse.js';
import { loadAssets } from './assets.js';
import { createAudio } from './audio.js';
import { EffectComposer } from '../vendor/addons/postprocessing/EffectComposer.min.js';
import { RenderPass } from '../vendor/addons/postprocessing/RenderPass.min.js';
import { UnrealBloomPass } from '../vendor/addons/postprocessing/UnrealBloomPass.min.js';
import { SMAAPass } from '../vendor/addons/postprocessing/SMAAPass.min.js';
import { OutputPass } from '../vendor/addons/postprocessing/OutputPass.min.js';

const host = document.getElementById('game');
const scene = new THREE.Scene();
const skyCanvas = document.createElement('canvas'); skyCanvas.width = 2; skyCanvas.height = 256;
const skyCtx = skyCanvas.getContext('2d'), skyGradient = skyCtx.createLinearGradient(0, 0, 0, 256);
skyGradient.addColorStop(0, '#4f9db8'); skyGradient.addColorStop(0.48, '#8fc7ae'); skyGradient.addColorStop(0.79, '#f2cf8e'); skyGradient.addColorStop(1, '#ffd9a0');
skyCtx.fillStyle = skyGradient; skyCtx.fillRect(0, 0, 2, 256);
const skyTexture = new THREE.CanvasTexture(skyCanvas); skyTexture.colorSpace = THREE.SRGBColorSpace;
scene.background = skyTexture; scene.fog = new THREE.FogExp2(0xa9c6b4, 0.00145);

const camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.1, 1800);
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
renderer.setPixelRatio(1); renderer.setSize(window.innerWidth, window.innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.58;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; host.appendChild(renderer.domElement);
const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const bloomPass = new UnrealBloomPass(new THREE.Vector2(window.innerWidth, window.innerHeight), 0.22, 0.2, 0.88);
const smaaPass = new SMAAPass(window.innerWidth * renderer.getPixelRatio(), window.innerHeight * renderer.getPixelRatio());
smaaPass.enabled = false;
composer.addPass(bloomPass); composer.addPass(smaaPass); composer.addPass(new OutputPass());
const hemi = new THREE.HemisphereLight(0xffd0a1, 0x688a62, 1.85);
scene.add(hemi);
const sun = new THREE.DirectionalLight(0xffbd82, 4.1);
sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.left = -85; sun.shadow.camera.right = 85; sun.shadow.camera.top = 85; sun.shadow.camera.bottom = -85;
sun.shadow.camera.near = 1; sun.shadow.camera.far = 420; sun.shadow.bias = -0.00022; sun.shadow.normalBias = 0.8; sun.shadow.radius = 4;
const sunDir = new THREE.Vector3(-52, 130, -205).normalize(); let sunLast = null; // NW azimuth (N14°W), 31.6° elevation: shadows run ~1.6x object height toward S14°E (camera-right in the chase view) and stay inside the ±85 shadow box; disc descends into the northwest horizon
scene.add(sun); scene.add(sun.target);

// Dusk sky: color stops pair as [day, dusk] and lerp over the 185-second dusk window.
const DUSK_STOPS = [0, 0.48, 0.79, 1];
const DUSK_COLORS = {
  sky: [['#4f9db8', '#3a3670'], ['#8fc7ae', '#6a558f'], ['#f2cf8e', '#b45f76'], ['#ffd9a0', '#e07f52']],
  fog: ['#a9c6b4', '#d98a63'],
  sun: ['#ffbd82', '#ff8a5c'],
  hemi: [['#ffd0a1', '#6a5a9f'], ['#688a62', '#4a3f5f']],
};
function hexRgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function lerpColorCss(a, b, t) {
  if (t <= 0) return a;
  if (t >= 1) return b;
  const A = hexRgb(a), B = hexRgb(b);
  const channel = i => Math.round(A[i] + (B[i] - A[i]) * t);
  return `rgb(${channel(0)}, ${channel(1)}, ${channel(2)})`;
}
let lastDuskT = -1;
function updateDusk(t) {
  if (Math.abs(t - lastDuskT) < 0.008) return;
  lastDuskT = t;
  const gradient = skyCtx.createLinearGradient(0, 0, 0, 256);
  DUSK_COLORS.sky.forEach(([from, to], i) => gradient.addColorStop(DUSK_STOPS[i], lerpColorCss(from, to, t)));
  skyCtx.fillStyle = gradient; skyCtx.fillRect(0, 0, 2, 256);
  skyTexture.needsUpdate = true;
  scene.fog.color.set(lerpColorCss(DUSK_COLORS.fog[0], DUSK_COLORS.fog[1], t));
  sun.color.set(lerpColorCss(DUSK_COLORS.sun[0], DUSK_COLORS.sun[1], t));
  sun.intensity = 4.1 - 1.75 * t;
  hemi.color.set(lerpColorCss(DUSK_COLORS.hemi[0][0], DUSK_COLORS.hemi[0][1], t));
  hemi.groundColor.set(lerpColorCss(DUSK_COLORS.hemi[1][0], DUSK_COLORS.hemi[1][1], t));
  hemi.intensity = 1.85 - 0.34 * t;
  renderer.toneMappingExposure = 1.58 - 0.24 * t; // day exposure unchanged: sun up (3.75->4.1) vs hemi down (2.45->1.85) keeps lit ground near old brightness while shadowed ground falls further
  sunSprite.position.copy(sunAltDir).lerp(sunHorizonDir, t).normalize().multiplyScalar(SUN_DIST);
  const sunScale = 150 - 35 * t; sunSprite.scale.set(sunScale, sunScale, 1);
  sunSprite.material.color.copy(SUN_DISC_DAY).lerp(SUN_DISC_DUSK, t);
  for (const cl of clouds) cl.material.color.copy(CLOUD_DAY).lerp(CLOUD_DUSK, t);
  if (courierLantern) courierLantern.intensity = 1.1 + 3.4 * t;
}
const FIREFLY_COUNT = 70;
const fireflyBase = new Float32Array(FIREFLY_COUNT * 3);
const fireflyBob = new Float32Array(FIREFLY_COUNT);
const fireflyPhase = new Float32Array(FIREFLY_COUNT);
for (let i = 0; i < FIREFLY_COUNT; i++) {
  fireflyBase[i * 3] = (Math.random() * 2 - 1) * 120;
  fireflyBase[i * 3 + 1] = 1 + Math.random() * 13;
  fireflyBase[i * 3 + 2] = (Math.random() * 2 - 1) * 120;
  fireflyBob[i] = Math.random();
  fireflyPhase[i] = Math.random() * Math.PI * 2;
}
const fireflyPositions = new Float32Array(fireflyBase);
const fireflyGeometry = new THREE.BufferGeometry();
fireflyGeometry.setAttribute('position', new THREE.Float32BufferAttribute(fireflyPositions, 3));
// Round soft sprite: canvas radial gradient, additive + depthWrite false so points read as glows, not squares.
const fireflyCanvas = document.createElement('canvas'); fireflyCanvas.width = fireflyCanvas.height = 64;
{
  const fctx = fireflyCanvas.getContext('2d');
  const fgrad = fctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  fgrad.addColorStop(0, 'rgba(255,244,200,1)'); fgrad.addColorStop(0.35, 'rgba(255,214,138,0.85)'); fgrad.addColorStop(1, 'rgba(255,200,100,0)');
  fctx.fillStyle = fgrad; fctx.fillRect(0, 0, 64, 64);
}
const fireflyTexture = new THREE.CanvasTexture(fireflyCanvas); fireflyTexture.colorSpace = THREE.SRGBColorSpace;
const fireflies = new THREE.Points(fireflyGeometry, new THREE.PointsMaterial({
  color: 0xffd98a, size: 1.9, sizeAttenuation: true, map: fireflyTexture,
  transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
fireflies.renderOrder = 3;
scene.add(fireflies);

// Living sky: sun disc, drifting clouds, star field. All sprite/point-based, tint driven by dusk t.
function makeRadialTexture(size, stops) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  for (const [offset, color] of stops) g.addColorStop(offset, color);
  ctx.fillStyle = g; ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
const sunSprite = new THREE.Sprite(new THREE.SpriteMaterial({
  map: makeRadialTexture(256, [[0, 'rgba(255,252,240,1)'], [0.25, 'rgba(255,236,200,0.95)'], [0.55, 'rgba(255,170,100,0.5)'], [1, 'rgba(255,120,60,0)']]),
  depthWrite: false, fog: false, transparent: true, opacity: 0.88,
}));
sunSprite.renderOrder = -1; // draws first in the transparent pass; depthTest still lets terrain occlude it
scene.add(sunSprite);
const SUN_DIST = 1300; // inside camera far (1800), past fog far (1100) so the fog:false material stays visible
const sunAltDir = sunDir.clone();
const sunHorizonDir = new THREE.Vector3(sunDir.x, 0, sunDir.z).normalize();
const SUN_DISC_DAY = new THREE.Color('#ffb25e'), SUN_DISC_DUSK = new THREE.Color('#d6302a');
const cloudCanvas = document.createElement('canvas'); cloudCanvas.width = 512; cloudCanvas.height = 256;
{
  const ctx = cloudCanvas.getContext('2d');
  for (const [x, y, r] of [[256, 150, 130], [130, 170, 90], [390, 170, 95], [256, 110, 80], [330, 120, 60], [180, 120, 55]]) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, 'rgba(255,255,255,0.8)'); g.addColorStop(0.55, 'rgba(255,255,255,0.3)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  }
}
const cloudTexture = new THREE.CanvasTexture(cloudCanvas); cloudTexture.colorSpace = THREE.SRGBColorSpace;
const clouds = [];
const CLOUD_DAY = new THREE.Color('#fff6e8'), CLOUD_DUSK = new THREE.Color('#c89bd4');
for (let i = 0; i < 12; i++) {
  const spr = new THREE.Sprite(new THREE.SpriteMaterial({ map: cloudTexture, transparent: true, depthWrite: false, fog: false, opacity: 0.5 }));
  const ang = (i / 12) * Math.PI * 2 + Math.random() * 0.5;
  const rad = 380 + Math.random() * 260; // ring over the valley, high/far so spawn view and landmarks stay clear
  spr.position.set(Math.cos(ang) * rad, 150 + Math.random() * 140, Math.sin(ang) * rad);
  const w = 100 + Math.random() * 80; spr.scale.set(w, w * 0.45, 1);
  spr.userData.drift = 0.4 + Math.random() * 0.6; // ~0.4-1.0 units/sec, very slow
  scene.add(spr); clouds.push(spr);
}
const starPositions = new Float32Array(250 * 3);
for (let i = 0; i < 250; i++) {
  const az = Math.random() * Math.PI * 2, el = Math.random() * 1.45;
  starPositions[i * 3] = Math.cos(az) * Math.cos(el) * 1500;
  starPositions[i * 3 + 1] = 40 + Math.sin(el) * 1500; // dome radius 1500 < camera far 1800, low ring 40 above horizon
  starPositions[i * 3 + 2] = Math.sin(az) * Math.cos(el) * 1500;
}
const starGeometry = new THREE.BufferGeometry();
starGeometry.setAttribute('position', new THREE.Float32BufferAttribute(starPositions, 3));
const stars = new THREE.Points(starGeometry, new THREE.PointsMaterial({ color: 0xffffff, size: 1.6, sizeAttenuation: false, transparent: true, opacity: 0, depthWrite: false, fog: false }));
scene.add(stars);

let assets = { models: new Map(), loaded: 0, failed: ['all'] };
try {
  const loadingText = document.getElementById('loading-text');
  const loadingFill = document.getElementById('progress-fill');
  assets = await loadAssets((done, total) => {
    const p = Math.round((done / total) * 100);
    loadingText.textContent = `Loading the valley… ${p}%`;
    if (loadingFill) loadingFill.style.width = `${p}%`;
  });
} catch (error) { console.warn('Asset loading failed, starting with placeholder set:', error); }
const loadingOverlay = document.getElementById('loading');
if (loadingOverlay) loadingOverlay.classList.add('hidden');

const ground = buildTerrain(scene, assets), water = buildWater(scene);
const continent = createContinent(scene, assets, terrainHeight, (name, kind) => hud.showToast(`Discovered: ${name} (${kind})`));
const systems = createSystems(scene, terrainHeight, (kind, data) => {
  if (kind === 'shard') { hud.popup(`MEMORY SHARD ${data}/${CONTENT_COUNTS.shards}`, '#ffd98a'); audio.bell(); }
});
const vehicles = createVehicles(scene, terrainHeight, (kind, data) => {
  if (kind === 'arrive') hud.popup(`Arrived${data ? ': ' + data : ''}`, '#ffd98a');
});
let vehicleRiding = false, mountedHorse = -1;
const landmarks = buildLandmarks(scene, assets);
// Stage 10 distance culling: collect targets right here — player/horses/dressing/skiff/npcs do
// not exist yet, so nothing animated/dynamic from those is gathered. The only movers built so
// far are the vehicles' gondolaCabin/cartGroup, skipped below via their 'moving-vehicle' names.
const cullables = collectDistanceCullables(scene);
let cullLastX = SPAWN.x, cullLastZ = SPAWN.z, cullLastT = -1;
runDistanceCull(cullLastX, cullLastZ); // first pass at collect time, using the spawn reference
const player = createPlayer(scene, colliders, assets);

// Small static props in distant districts read as fog silhouettes anyway (FogExp2 0.00145,
// camera far 1800); hiding them beyond their cull distance removes the 700+ draw-call tail
// without changing what the player can see. Large things (maxDim > 40: terrain, water, sky,
// big landmark masses) stay fully visible. Toggle only objects that were visible at collect
// time, so runtime-visible state set elsewhere (markers, etc.) is untouched.
function collectDistanceCullables(scene) {
  scene.updateMatrixWorld(true); // Box3.setFromObject needs current world matrices
  const out = [];
  const box = new THREE.Box3(), size = new THREE.Vector3(), center = new THREE.Vector3();
  scene.traverse(o => {
    let a = o.parent;
    while (a) { if (a.name === 'moving-vehicle') return; a = a.parent; } // vehicles move between stops
    if (!o.visible) return; // only toggle objects that were visible at collect time
    if (o.isSprite) {
      if (o.scale.x > 60) return; // sun/clouds: scene-level sky, never culled
      const w = o.matrixWorld;
      out.push({ obj: o, x: w.elements[12], z: w.elements[14], dist2: (o.scale.x > 12 ? 650 : 260) ** 2 });
      return;
    }
    if (!o.isMesh || o.isInstancedMesh || o.isSkinnedMesh) return; // world-wide instanced batches & skinned rigs aren't collected
    box.setFromObject(o);
    box.getSize(size);
    box.getCenter(center);
    const maxDim = Math.max(size.x, size.y, size.z);
    if (maxDim > 40) return;
    let dist;
    if (o.userData.beacon || o.userData.glow) dist = 1400;
    else if (maxDim <= 3) { dist = 260; o.castShadow = false; } // tiny-prop shadows are invisible; skip shadow-pass work
    else if (maxDim <= 7) dist = 420;
    else if (maxDim <= 16) dist = 700;
    else dist = 1100;
    out.push({ obj: o, x: center.x, z: center.z, dist2: dist * dist });
  });
  return out;
}
function runDistanceCull(cx, cz) {
  for (let i = 0; i < cullables.length; i++) {
    const c = cullables[i];
    const dx = cx - c.x, dz = cz - c.z;
    c.obj.visible = dx * dx + dz * dz <= c.dist2;
  }
}
function updateDistanceCull() {
  const p = player.position, tNow = clock.elapsedTime;
  const dx = p.x - cullLastX, dz = p.z - cullLastZ;
  if (tNow - cullLastT < 0.4 && dx * dx + dz * dz <= 24 * 24) return; // recheck at most every 0.4s; force when the player moved >24u
  cullLastX = p.x; cullLastZ = p.z; cullLastT = tNow;
  runDistanceCull(p.x, p.z);
}
const horses = createHorses(scene, terrainHeight);
const dressing = createDressing(scene, terrainHeight);
let courierLantern = null; player.group.traverse(o => { if (!courierLantern && o.isPointLight) courierLantern = o; });
if (courierLantern) courierLantern.color.set(0xffb45e), courierLantern.distance = 58, courierLantern.intensity = 1.1;
const audio = createAudio();
const hud = createHud(), tide = createTide(scene), skiff = createSkiff(scene, assets), npcs = createNpcs(scene, assets), keys = Object.create(null);
const trade = createTrade({
  onTime() { if (coins >= 1) { coins--; duskRemaining += 15; trade.setCoins(coins); hud.popup('+15 DETIK', '#ffe3b2'); audio.bell(); } },
  onHint() { hud.showToast(tide.state.flooded ? 'Causeway banjir — ambil terrace tinggi atau skiff di ring SKIFF' : `Causeway aman, banjir dalam ${Math.round(tide.state.secondsToFlood)} detik — lari sekarang`, elapsed); },
  onOil() { if (coins >= 1) { coins--; boostUntil = elapsed + 20; trade.setCoins(coins); hud.popup('SPRINT +40%', '#ffd98a'); audio.bell(); } },
  onClose() { closeTrade(); }
});
function closeTrade() { tradeOpen = false; trade.close(); }
function nearMira() { const p = player.position; return Math.hypot(p.x - 211, p.z - 82) <= 16 && !riding && mountedHorse < 0; }
let mode = 'playing', riding = false, lit = Array(LANDMARKS.length).fill(false), duskRemaining = 185;
let coins = 0, boostUntil = 0, tradeOpen = false, floodSeconds = 0, skiffRides = 0, horseRides = 0;
const DOCK_RADIUS = 14;
let elapsed = 0, tideOffset = 0, marker = null, markerObject = null, targetKey = '', fps = 0;
let fpsWindowFrames = 0, fpsWindowSeconds = 0, previousTidePhase = tide.state.phase;
let ambienceAccumulator = 0;
const raycaster = new THREE.Raycaster(), pointer = new THREE.Vector2(), glowing = [];
const cameraRig = player.cameraRig;
const cameraPointers = new Map();
let cameraGesture = null, pinchStartDistance = 0, pinchStartZoom = 40;
scene.traverse(obj => { if (obj.userData.glow) glowing.push(obj); });

function rankedUnlit() {
  const p = player.position;
  return LANDMARKS.map((landmark, index) => ({ index, distance: Math.hypot(p.x - landmark.x, p.z - landmark.z) }))
    .filter(item => !lit[item.index]).sort((a, b) => a.distance - b.distance).map(item => item.index);
}
function clearMarker() {
  if (markerObject) scene.remove(markerObject);
  marker = null; markerObject = null;
}
function setMarker(x, z) {
  clearMarker(); marker = { x, z };
  markerObject = new THREE.Group(); markerObject.position.set(x, terrainHeight(x, z) + 0.3, z); scene.add(markerObject);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(2.7, 0.18, 8, 24), new THREE.MeshStandardMaterial({ color: 0xffc15e, emissive: 0xff8b2d, emissiveIntensity: 1.7, roughness: 0.32 }));
  ring.rotation.x = Math.PI / 2; ring.position.y = 0.2; ring.castShadow = true; markerObject.add(ring);
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.1, 2.5, 7), new THREE.MeshStandardMaterial({ color: 0x6e442d }));
  pole.position.set(0, 1.25, 0); pole.castShadow = true; markerObject.add(pole);
  const pennant = new THREE.Mesh(new THREE.ConeGeometry(0.6, 0.95, 3), new THREE.MeshStandardMaterial({ color: 0xe56d43, emissive: 0x612318, emissiveIntensity: 0.3 }));
  pennant.position.set(0.42, 2.15, 0); pennant.rotation.z = -Math.PI / 2; markerObject.add(pennant);
  const light = new THREE.PointLight(0xffaa4f, 0.8, 14); light.position.y = 2; markerObject.add(light);
}
function screensOpen() { return Boolean(hud.isScreenOpen && hud.isScreenOpen()); }
function performCanvasClick(clientX, clientY) {
  const rect = renderer.domElement.getBoundingClientRect();
  pointer.set((clientX - rect.left) / rect.width * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1);
  raycaster.setFromCamera(pointer, camera);
  const skiffHits = raycaster.intersectObjects([skiff.group, ...skiff.docks.map(d => d.group)], true);
  if (skiffHits.length && skiff.nearestDock(player.position, DOCK_RADIUS, riding) >= 0) { interact(); return; }
  const horseHits = raycaster.intersectObject(horses.group, true);
  if (horseHits.length && horses.nearHorse(player.position)) { interact(); return; }
  if (systems.canDeliver(player.position)) {
    const c = systems.deliver();
    coins += c.rewardCoins; duskRemaining += c.rewardSeconds;
    hud.popup(`CONTRACT DONE +${c.rewardSeconds}s +${c.rewardCoins} coins`);
    audio.bell(); return;
  }
  const hits = raycaster.intersectObject(ground, false);
  if (hits.length) setMarker(hits[0].point.x, hits[0].point.z);
}
function onPointerDown(event) {
  if (mode !== 'playing' || tradeOpen || screensOpen()) return;
  if (event.pointerType === 'mouse' && event.button !== 0 && event.button !== 2) return;
  event.preventDefault();
  const canvas = renderer.domElement;
  try { canvas.setPointerCapture(event.pointerId); } catch {}
  cameraPointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
  if (!cameraGesture) cameraGesture = { id: event.pointerId, x: event.clientX, y: event.clientY, button: event.button, moved: false, multi: false };
  else cameraGesture.multi = true;
  if (cameraPointers.size === 2) {
    const pts = [...cameraPointers.values()];
    pinchStartDistance = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
    pinchStartZoom = cameraRig.targetDist;
    cameraGesture.multi = true;
  }
}
function onPointerMove(event) {
  if (!cameraPointers.has(event.pointerId)) return;
  event.preventDefault();
  const prev = cameraPointers.get(event.pointerId);
  cameraPointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
  if (cameraPointers.size >= 2) {
    if (cameraGesture) cameraGesture.multi = true;
    const pts = [...cameraPointers.values()].slice(0, 2);
    const distance = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
    if (pinchStartDistance > 0 && distance > 0) cameraRig.targetDist = THREE.MathUtils.clamp(pinchStartZoom * pinchStartDistance / distance, 22, 72);
    return;
  }
  if (!cameraGesture || cameraGesture.id !== event.pointerId || cameraGesture.multi) return;
  if (Math.hypot(event.clientX - cameraGesture.x, event.clientY - cameraGesture.y) >= 5) cameraGesture.moved = true;
  if (cameraGesture.moved) {
    cameraRig.targetYaw -= (event.clientX - prev.x) * 0.005;
    cameraRig.targetPitch = THREE.MathUtils.clamp(cameraRig.targetPitch - (event.clientY - prev.y) * 0.005, 10 * Math.PI / 180, 65 * Math.PI / 180);
  }
}
function onPointerUp(event) {
  if (!cameraPointers.has(event.pointerId)) return;
  const gesture = cameraGesture;
  const totalMovement = gesture ? Math.hypot(event.clientX - gesture.x, event.clientY - gesture.y) : Infinity;
  if (gesture && totalMovement >= 5) gesture.moved = true;
  const click = gesture && totalMovement < 5 && !gesture.moved && !gesture.multi && gesture.id === event.pointerId && gesture.button === 0 && cameraPointers.size === 1;
  cameraPointers.delete(event.pointerId);
  try { renderer.domElement.releasePointerCapture(event.pointerId); } catch {}
  if (!cameraPointers.size) { cameraGesture = null; pinchStartDistance = 0; }
  else if (cameraGesture) cameraGesture.multi = true;
  if (click && mode === 'playing' && !tradeOpen && !screensOpen()) performCanvasClick(event.clientX, event.clientY);
}
function onPointerCancel(event) {
  cameraPointers.delete(event.pointerId);
  if (!cameraPointers.size) { cameraGesture = null; pinchStartDistance = 0; }
  else if (cameraGesture) cameraGesture.multi = true;
}
const canvas = renderer.domElement;
canvas.addEventListener('pointerdown', onPointerDown);
canvas.addEventListener('pointermove', onPointerMove);
canvas.addEventListener('pointerup', onPointerUp);
canvas.addEventListener('pointercancel', onPointerCancel);
canvas.addEventListener('contextmenu', event => event.preventDefault());
canvas.addEventListener('wheel', event => { event.preventDefault(); cameraRig.targetDist = THREE.MathUtils.clamp(cameraRig.targetDist + event.deltaY * 0.025, 22, 72); }, { passive: false });
window.addEventListener('pointerdown', () => audio.unlock());
function finish(nextMode) {
  if (mode !== 'playing') return;
  mode = nextMode;
  if (mode === 'won') {
    const rank = duskRemaining >= 68 ? 'S' : duskRemaining >= 40 ? 'A' : duskRemaining >= 18 ? 'B' : 'C';
    let best = elapsed;
    try {
      const stored = Number(localStorage.getItem('wtr-best-seconds'));
      if (Number.isFinite(stored) && stored > 0) best = Math.min(best, stored);
      localStorage.setItem('wtr-best-seconds', String(best));
    } catch { /* storage unavailable */ }
    audio.win();
    hud.showOverlay(`Five Shores Lit — Rank ${rank}`, `Sisa dusk ${Math.ceil(duskRemaining)} detik · Waktu ${elapsed.toFixed(1)} detik · Kena banjir ${floodSeconds.toFixed(0)} detik · Naik skiff ${skiffRides}x · Terbaik ${best.toFixed(1)} detik`);
  }
  else { audio.lose(); hud.showOverlay('The Tide Took the Light', `${lit.filter(Boolean).length} / 5 lanterns lit`); }
}
function interact() {
  if (mode !== 'playing') return;
  const p = player.position;
  if (mountedHorse >= 0) {
    const h = horses.horses[mountedHorse], side = player.yaw + Math.PI / 2;
    horses.dismount(mountedHorse);
    player.setPosition(h.group.position.x + Math.cos(side) * 4.5, h.group.position.z + Math.sin(side) * 4.5);
    mountedHorse = -1;
    hud.showToast('Dismounted · E near a HORSE stable to ride again', elapsed);
    return;
  }
  const dockIndex = skiff.nearestDock(p, DOCK_RADIUS, riding);
  if (dockIndex >= 0) {
    const dock = skiff.docks[dockIndex];
    if (riding) {
      riding = false; const landZ = dock.z + (dock.bank === 'south' ? 11 : -11); player.setPosition(dock.x, landZ); skiff.disembarkAt(dockIndex, tide.state.waterY);
      audio.splash();
      hud.showToast('Ashore · Press E at a SKIFF ring to board again', elapsed);
    } else {
      riding = true; skiffRides++; skiff.setDock(dockIndex); player.setPosition(dock.boardX, dock.boardZ);
      player.position.y = tide.state.waterY + 0.55; skiff.boardAt(dockIndex, tide.state.waterY);
      audio.splash();
      hud.showToast('SKIFF AWAY · Press E at a glowing SKIFF ring to step ashore', elapsed);
    }
    skiff.setRidingVisual(riding);
    return;
  }
  if (riding) { hud.showToast('Sail to a glowing SKIFF ring, then press E to step ashore', elapsed); return; }
  const horseNear = horses.nearHorse(p);
  if (!vehicleRiding && horseNear) {
    const h = horses.horses[horseNear.index];
    player.setPosition(h.group.position.x, h.group.position.z);
    mountedHorse = horseNear.index; horses.setMounted(mountedHorse, player.position, player.yaw); horseRides++;
    hud.showToast('HORSE AWAY · Shift gallop · E dismount', elapsed);
    return;
  }
  if (systems.canDeliver(p)) { const c = systems.deliver(); coins += c.rewardCoins; duskRemaining += c.rewardSeconds; hud.popup(`CONTRACT DONE +${c.rewardSeconds}s +${c.rewardCoins} coins`, '#ffe3b2'); audio.bell(); return; }
  const nearby = LANDMARKS.map((landmark, index) => ({ landmark, index, distance: Math.hypot(p.x - landmark.x, p.z - landmark.z) }))
    .filter(item => !lit[item.index] && item.distance <= 26).sort((a, b) => a.distance - b.distance)[0];
  if (nearby) {
    lit[nearby.index] = true; landmarks.setCompleted(nearby.index);
    coins += 1;
    audio.bell();
    const finalLantern = lit.every(Boolean);
    hud.popup(finalLantern ? 'LANTERN LIT · +1 koin' : 'LANTERN LIT +18s · +1 koin', '#ffe3b2');
    if (!finalLantern) duskRemaining += 18;
    if (finalLantern) finish('won');
    return;
  }
  const vNear = vehicles.nearVehicle(p);
  if (!riding && mountedHorse < 0 && vNear) {
    vehicles.board(vNear.kind);
    vehicleRiding = true;
    hud.showToast(vNear.label, elapsed);
    return;
  }
  if (nearMira()) { tradeOpen = true; trade.open(coins); return; }
  hud.showToast('Press E at a glowing SKIFF ring to board, or at an unlit beacon to light it', elapsed);
}
function currentActionPrompt() {
  if (mode !== 'playing') return null;
  const p = player.position;
  const dockIndex = skiff.nearestDock(p, DOCK_RADIUS, riding);
  if (riding) return dockIndex >= 0 ? 'Step Ashore' : null;
  if (mountedHorse >= 0) return 'Dismount Horse';
  if (systems.canDeliver(p)) return 'Deliver Contract';
  const nearby = LANDMARKS.map((landmark, index) => ({ landmark, index, distance: Math.hypot(p.x - landmark.x, p.z - landmark.z) }))
    .filter(item => !lit[item.index] && item.distance <= 26).sort((a, b) => a.distance - b.distance)[0];
  if (nearby) return 'Light Lantern';
  const horseNear = horses.nearHorse(p);
  if (horseNear) return horseNear.label;
  const vNear = vehicles.nearVehicle(p);
  if (vNear) return vNear.label;
  if (dockIndex >= 0) return 'Board Skiff';
  if (nearMira()) return 'Talk to Mira';
  return null;
}
function restart() {
  mode = 'playing'; riding = false; mountedHorse = -1; horseRides = 0; lit = Array(LANDMARKS.length).fill(false); duskRemaining = 185; elapsed = 0; tideOffset = 0;
  coins = 0; boostUntil = 0; floodSeconds = 0; skiffRides = 0; closeTrade();
  lastDuskT = -1; ambienceAccumulator = 0;
  vehicles.reset(); vehicleRiding = false; horses.reset();
  systems.reset();
  landmarks.reset(); player.reset(SPAWN.x, SPAWN.z); skiff.reset(tide.state.waterY); player.resetCamera(camera); clearMarker();
  targetKey = '';
  for (const key of Object.keys(keys)) keys[key] = false;
  previousTidePhase = ''; hud.hideOverlay(); hud.resetTransient();
}
hud.overlay.addEventListener('click', restart);
window.addEventListener('select-contract',e=>systems.setActive(e.detail));
window.addEventListener('keydown', event => {
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(event.key)) event.preventDefault();
  audio.unlock();
  if(event.code==='KeyN'){audio.toggleMute();return;} if(event.code==='KeyM'){hud.toggleScreen('map');return;} if(event.code==='KeyB'){hud.toggleScreen('board');return;} if(event.code==='KeyL'){hud.toggleScreen('ledger');return;}
  if (event.code === 'Escape') { hud.toggleScreen(null); closeTrade(); return; }
  if (event.code === 'KeyR') { restart(); return; }
  if (event.code === 'KeyC') { player.resetCamera(camera); return; }
  if (event.code === 'KeyG') { cycleGraphics(); return; }
  if (mode !== 'playing') return;
  if (tradeOpen && (event.code === 'KeyE' || event.code === 'KeyF')) return;
  if (!keys[event.code] && (event.code === 'KeyE' || event.code === 'KeyF')) interact();
  keys[event.code] = true;
});
window.addEventListener('keyup', event => { keys[event.code] = false; });
window.addEventListener('blur', () => { for (const key of Object.keys(keys)) keys[key] = false; });

const clock = new THREE.Clock();
function syncTide() {
  tide.update(elapsed + tideOffset);
  if (tide.state.phase !== previousTidePhase) {
    if (tide.state.phase === 'flooded') hud.popup('ROUTE FLOODED', '#ff7a5c');
    if (tide.state.phase === 'ebbing') hud.popup('TIDE EBBING', '#9ce4d7');
    previousTidePhase = tide.state.phase;
  }
}
function animate() {
  requestAnimationFrame(animate);
  const realDelta = clock.getDelta(), dt = Math.min(realDelta, 0.25), frozen = tradeOpen;
  let horseSpeed01 = 0;
  if (mode === 'playing' && !frozen && !(hud.isScreenOpen && hud.isScreenOpen())) {
    elapsed += dt;
    systems.update(elapsed, player.position, systems.active()?.to);
    duskRemaining = Math.max(0, duskRemaining - dt);
  }
  fpsWindowFrames++; fpsWindowSeconds += realDelta;
  if (fpsWindowSeconds >= 0.5) { fps = fpsWindowFrames / fpsWindowSeconds; fpsWindowFrames = 0; fpsWindowSeconds = 0; }
  syncTide();
  if (mode === 'playing' && !frozen && !(hud.isScreenOpen && hud.isScreenOpen())) {
    const oldHorseX = player.position.x, oldHorseZ = player.position.z;
    let pending = dt;
    while (pending > 0) {
      const batch = Math.min(pending, 0.1), steps = Math.max(1, Math.ceil(batch / (1 / 60))), step = batch / steps;
      for (let i = 0; i < steps; i++) player.update(step, keys, camera, { flooded: tide.state.flooded, waterY: tide.state.waterY, riding, horse: mountedHorse >= 0, boost: elapsed < boostUntil, cam: cameraRig });
      pending -= batch;
    }
    horseSpeed01 = dt > 0 ? Math.min(1, Math.hypot(player.position.x - oldHorseX, player.position.z - oldHorseZ) / (86 * dt)) : 0;
    if (!riding && mountedHorse < 0 && tide.state.flooded) {
      const fp = player.position, rz = riverZ(fp.x);
      if (fp.z >= rz - 2 && fp.z <= rz + 32) floodSeconds += dt;
    }
    if (duskRemaining <= 0 && !lit.every(Boolean)) finish('lost');
  }
  const t = clock.elapsedTime, p = player.position;
  if (graphicsMode === 'auto' && !graphicsAutoDecided && t - graphicsAutoStart > 6) {
    graphicsAutoAccum += Math.min(realDelta, 0.1); graphicsAutoFrames++;
    if (graphicsAutoAccum >= 4) {
      graphicsAutoFps[graphicsAutoWindow] = graphicsAutoFrames / graphicsAutoAccum;
      graphicsAutoWindow++; graphicsAutoAccum = 0; graphicsAutoFrames = 0;
      if (graphicsAutoWindow === 2) {
        graphicsAutoDecided = true;
        if (graphicsAutoFps[0] < 40 && graphicsAutoFps[1] < 40 && (graphicsAutoFps[0] + graphicsAutoFps[1]) / 2 < 38) { graphicsAutoDropped = true; const s = effectiveSettings(); applyGraphicsSettings(s.bloom, s.pixelRatio, s.shadowSize); }
      }
    }
  }
  skiff.update(t, p, player.yaw, tide.state.waterY, riding);
  const v = vehicles.update(dt, elapsed);
  if (v.pos) { player.setPosition(v.pos.x, v.pos.z); player.group.position.y = v.pos.y; }
  vehicleRiding = v.riding;
  horses.update(dt, t, p, player.yaw, mountedHorse, horseSpeed01);
  if (!sunLast || sunLast.distanceToSquared(p) > 36) {
    const sx = Math.round(p.x / 4) * 4, sy = Math.round(p.y / 4) * 4, sz = Math.round(p.z / 4) * 4;
    sun.target.position.set(sx, sy, sz); sun.target.updateMatrixWorld();
    sun.position.set(sx + sunDir.x * 220, sy + sunDir.y * 220, sz + sunDir.z * 220);
    sunLast = p.clone();
  }
  updateDistanceCull();
  const duskNow = Math.min(1, Math.max(0, 1 - duskRemaining / 185));
  updateDusk(duskNow);
  fireflies.position.set(p.x, p.y, p.z);
  {
    // Bobbing paths: each firefly drifts on a slow circular Lissajous around its base; write the
    // offset positions back into the attribute (base kept in fireflyBase).
    const fp = fireflies.geometry.attributes.position, arr = fp.array;
    for (let i = 0; i < FIREFLY_COUNT; i++) {
      const ix = i * 3, s = 0.3 + fireflyBob[i] * 0.9, ph = fireflyPhase[i], amp = 2.5 + fireflyBob[i] * 4;
      arr[ix] = fireflyBase[ix] + Math.cos(t * s + ph) * amp;
      arr[ix + 1] = fireflyBase[ix + 1] + Math.sin(t * s * 1.3 + ph * 1.7) * 0.9;
      arr[ix + 2] = fireflyBase[ix + 2] + Math.sin(t * s * 0.8 + ph * 0.6) * amp;
    }
    fp.needsUpdate = true;
  }
  fireflies.material.opacity = (graphicsBloomOn ? 1 : 0.9) * Math.min(1, Math.max(0, (duskNow - 0.45) / 0.55)); // 0 before dusk t 0.45; up to 1 (color boosted in applyGraphicsSettings) with bloom on, 0.9 without
  stars.position.set(p.x, p.y, p.z);
  stars.material.opacity = 0.8 * Math.min(1, Math.max(0, (duskNow - 0.65) / 0.35));
  for (const cl of clouds) { cl.position.x += cl.userData.drift * dt; if (cl.position.x > 820) cl.position.x = -820; }
  ambienceAccumulator += dt;
  if (ambienceAccumulator >= 0.25) {
    ambienceAccumulator = 0;
    const river01 = Math.min(1, Math.max(0, 1 - Math.abs(p.z - (52 + 8 * Math.sin(p.x * 0.008))) / 90));
    const wind01 = Math.min(1, Math.max(0, (terrainHeight(p.x, p.z) - 10) / 18));
    audio.setAmbience(river01, wind01);
  }
  landmarks.update(t); dressing.update(t); continent.update(t, p); npcs.update(t, dt, camera); water.position.y = tide.state.waterY - 0.35;
  updateWater(t, tide.state.level);
  water.material.opacity = 0.92 + Math.sin(t * 1.25) * 0.025;
  water.material.color.setHSL(0.52, 0.72, 0.10 + Math.sin(t * 1.1) * 0.02); // deeper teal-blue water base
  updateGrassWind(t);
  // With bloom on, raise the flicker floor so lantern flames / beacon orbs stay above the 0.85
  // luminance threshold; without bloom keep the original 1.45 ± 0.3 so the non-bloom look is unchanged.
  const glowBase = graphicsBloomOn ? 1.35 : 1.45, glowAmp = graphicsBloomOn ? 0.35 : 0.3;
  for (const lamp of glowing) lamp.material.emissiveIntensity = glowBase + Math.sin(t * 2.3 + lamp.position.x * 0.05) * glowAmp;
  const ranked = rankedUnlit(), nextIndex = ranked[0] ?? -1, thenIndex = ranked[1] ?? -1;
  const newTargetKey = `${nextIndex}:${thenIndex}`;
  if (newTargetKey !== targetKey) { landmarks.setTargets(nextIndex, thenIndex); targetKey = newTargetKey; }
  hud.setActionPrompt(currentActionPrompt());
  hud.update({ 
    player: p, 
    litCount: lit.filter(Boolean).length, 
    litIds: lit.flatMap((value, index) => value ? [index] : []), 
    nextIndex, 
    thenIndex, 
    duskRemaining, 
    mode, 
    elapsed, 
    yaw: player.yaw, 
    marker, 
    tide: tide.state, 
    riding, 
    docks: skiff.docks,
    contractList: systems.list(),
    activeContract: systems.active(),
    contracts: systems.counts(),
    district: continent.district,
    discovered: continent.discovered.size,
    coins
  });
  if (graphicsBloomOn) composer.render(); else renderer.render(scene, camera);
}
function resize() {
  camera.aspect = window.innerWidth / window.innerHeight; camera.updateProjectionMatrix(); renderer.setSize(window.innerWidth, window.innerHeight);
  composer.setSize(window.innerWidth, window.innerHeight); // resizes bloom pass internal targets (pass.setSize) too
  bloomPass.setSize(window.innerWidth * renderer.getPixelRatio(), window.innerHeight * renderer.getPixelRatio()); // bloom resolution at effective pixel size
  if (smaaPass.setSize) smaaPass.setSize(window.innerWidth * renderer.getPixelRatio(), window.innerHeight * renderer.getPixelRatio());
}
// Graphics quality toggle: Auto / High / Low, cycled via #graphics-btn or the G key, persisted in localStorage.
// High: bloom on, pixelRatio min(dpr,2), 2048 shadows. Low: bloom off, pixelRatio 1, 1024 shadows.
// Auto: starts with bloom on, pixelRatio min(dpr,1.5), 2048 shadows; ignore first 6s, then check two 4s windows.
// Drop if both < 40 FPS avg and combined < 38.
const GRAPHICS_MODES = ['auto', 'high', 'low'];
let graphicsMode = 'auto';
try { const storedGraphics = localStorage.getItem('wtr-graphics'); if (GRAPHICS_MODES.includes(storedGraphics)) graphicsMode = storedGraphics; } catch { /* storage unavailable */ }
let graphicsBloomOn = false, graphicsPixelRatio = 1, graphicsAutoDecided = false, graphicsAutoDropped = false, graphicsAutoStart = 0, graphicsAutoWindow = 0, graphicsAutoAccum = 0, graphicsAutoFrames = 0, graphicsAutoFps = [0, 0];
function setSunShadowMapSize(size) {
  if (sun.shadow.mapSize.x === size) return;
  sun.shadow.mapSize.set(size, size);
  sun.shadow.map?.dispose(); sun.shadow.map = null; // dispose so WebGL reallocates the shadow map at the new size
}
function effectiveSettings() {
  if (graphicsMode === 'high') return { bloom: true, pixelRatio: Math.min(window.devicePixelRatio, 2), shadowSize: 2048 };
  if (graphicsMode === 'low') return { bloom: false, pixelRatio: 1, shadowSize: 1024 };
  return graphicsAutoDropped ? { bloom: false, pixelRatio: 1, shadowSize: 1024 } : { bloom: true, pixelRatio: Math.min(window.devicePixelRatio, 1.5), shadowSize: 2048 };
}
function applyGraphicsSettings(bloom, pixelRatio, shadowSize) {
  graphicsBloomOn = bloom; graphicsPixelRatio = pixelRatio;
  smaaPass.enabled = bloom;
  renderer.setPixelRatio(pixelRatio); composer.setPixelRatio(pixelRatio);
  setSunShadowMapSize(shadowSize);
  composer.setSize(window.innerWidth, window.innerHeight);
  bloomPass.setSize(window.innerWidth * pixelRatio, window.innerHeight * pixelRatio);
  // Fireflies are additive points with no emissive property; with bloom on, boost them past the 0.85
  // threshold (white color + full opacity), and restore the warm 0xffd98a tint at 0.9 opacity when off.
  fireflies.material.color.set(bloom ? 0xffffff : 0xffd98a);
}
function applyGraphics(mode) {
  graphicsMode = GRAPHICS_MODES.includes(mode) ? mode : 'auto';
  if (graphicsMode === 'auto') { graphicsAutoStart = clock.elapsedTime; graphicsAutoWindow = 0; graphicsAutoAccum = 0; graphicsAutoFrames = 0; graphicsAutoDecided = false; graphicsAutoDropped = false; }
  try { localStorage.setItem('wtr-graphics', graphicsMode); } catch { /* storage unavailable */ }
  const s = effectiveSettings();
  applyGraphicsSettings(s.bloom, s.pixelRatio, s.shadowSize);
  graphicsButton.textContent = `Graphics: ${graphicsMode[0].toUpperCase() + graphicsMode.slice(1)}`;
}
function cycleGraphics() {
  applyGraphics(GRAPHICS_MODES[(GRAPHICS_MODES.indexOf(graphicsMode) + 1) % GRAPHICS_MODES.length]);
}
const graphicsButton = document.getElementById('graphics-btn');
graphicsButton.addEventListener('click', event => { event.stopPropagation(); cycleGraphics(); });
applyGraphics(graphicsMode);
window.addEventListener('resize', resize);
player.reset(SPAWN.x, SPAWN.z); player.resetCamera(camera);
window.__game = {
  scene, camera, renderer, terrainHeight,
  assets: { loaded: assets.loaded, failed: assets.failed },
  audio: { get state() { return audio.state; }, get muted() { return audio.muted; } },
  state() {
    const p = player.position, round = n => Math.round(n * 10) / 10, ranked = rankedUnlit();
    return { player: [round(p.x), round(p.y), round(p.z)], camera: camera.position.toArray().map(round), lit: lit.filter(Boolean).length,
      litIds: lit.flatMap((value, index) => value ? [LANDMARKS[index].id] : []), next: ranked.length ? LANDMARKS[ranked[0]].id : null,
      then: ranked.length > 1 ? LANDMARKS[ranked[1]].id : null, dusk: round(duskRemaining), mode,
      contracts: systems.counts(), shards: systems.counts().shards, district: continent.district, discovered: Array.from(continent.discovered),
      tide: { level: Math.round(tide.state.level * 100) / 100, flooded: tide.state.flooded, phase: tide.state.phase, secondsToFlood: Math.round(tide.state.secondsToFlood) },
      yaw: round(player.yaw), elapsed: round(elapsed), fps: round(fps), riding,
      coins, tradeOpen, boost: elapsed < boostUntil, skiffRides, horseRides, horse: horses.state(), floodSeconds: round(floodSeconds),
      camYaw: round(cameraRig.yaw * 180 / Math.PI), camPitch: round(cameraRig.pitch * 180 / Math.PI), camDist: round(cameraRig.dist), dragging: Boolean(cameraGesture?.moved),
      dock: skiff.nearestDock(p, DOCK_RADIUS, riding), prompt: currentActionPrompt(),
      vehicle: vehicles.state(),
      graphics: { mode: graphicsMode, effective: graphicsBloomOn ? 'high' : 'low', bloom: graphicsBloomOn, pixelRatio: graphicsPixelRatio, autoDropped: graphicsAutoDropped } };
  },
  giveCoins(n) { coins += Math.max(0, Math.floor(Number(n) || 0)); if (tradeOpen) trade.setCoins(coins); },
  setElapsed(seconds) { elapsed = Math.max(0, Number(seconds) || 0); syncTide(); },
  setTide(seconds) { tideOffset = Number(seconds) || 0; syncTide(); },
  setDusk(seconds) { duskRemaining = Math.max(0, Number(seconds) || 0); },
  setGraphics(mode) { applyGraphics(typeof mode === 'string' ? mode : 'auto'); },
  contracts: systems.list,
  deliverContract: () => interact(),
  teleport(x, z) { player.setPosition(x, z); player.resetCamera(camera); },
  mountHorse() { interact(); },
  resetCamera() { player.resetCamera(camera); },
  // QC vehicle staging: park all four vehicles (horse, ember cart, skiff, gondola tower+cabin)
  // around the courier in one frame. opts = {horse:[x,z,yaw], cart:[x,z,yaw], skiff:[x,z,yaw], gondola:[x,z,yaw]}.
  stageVehicles(opts) {
    const r = n => Math.round(n * 10) / 10;
    vehicles.stageVehicles(opts.cart, opts.gondola);
    skiff.stageAt(opts.skiff[0], opts.skiff[1], opts.skiff[2]);
    skiff.group.position.y = tide.state.waterY; // waterline immediately; bob takes over on next update
    const horse = horses.horses[0].group;
    horse.position.set(opts.horse[0], terrainHeight(opts.horse[0], opts.horse[1]), opts.horse[1]);
    horse.rotation.y = opts.horse[2];
    const vs = vehicles.state();
    return {
      horse: [r(horse.position.x), r(horse.position.y), r(horse.position.z)],
      cart: vs.cart,
      skiff: [r(skiff.group.position.x), r(skiff.group.position.y), r(skiff.group.position.z)],
      gondola: vs.cabin
    };
  }
};
animate();
