import * as THREE from '../vendor/three.module.min.js';
import { buildTerrain, buildWater, buildRoutes, terrainHeight } from './terrain.js';
import { LANDMARKS, SPAWN } from './world-data.js';
import { buildLandmarks, colliders } from './landmarks.js';
import { createPlayer } from './player.js';
import { createHud } from './hud.js';
import { createTide } from './tide.js';
import { createSkiff } from './skiff.js';
import { createNpcs } from './npcs.js';
import { loadAssets } from './assets.js';

const host = document.getElementById('game');
const scene = new THREE.Scene();
const skyCanvas = document.createElement('canvas'); skyCanvas.width = 2; skyCanvas.height = 256;
const skyCtx = skyCanvas.getContext('2d'), skyGradient = skyCtx.createLinearGradient(0, 0, 0, 256);
skyGradient.addColorStop(0, '#12353c'); skyGradient.addColorStop(0.48, '#8fae9a'); skyGradient.addColorStop(0.79, '#d9a085'); skyGradient.addColorStop(1, '#f9cda4');
skyCtx.fillStyle = skyGradient; skyCtx.fillRect(0, 0, 2, 256);
const skyTexture = new THREE.CanvasTexture(skyCanvas); skyTexture.colorSpace = THREE.SRGBColorSpace;
scene.background = skyTexture; scene.fog = new THREE.Fog(0x9b9584, 520, 1100);

const camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.1, 1800);
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
renderer.setPixelRatio(1); renderer.setSize(window.innerWidth, window.innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.28;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; host.appendChild(renderer.domElement);
scene.add(new THREE.HemisphereLight(0xffd0a1, 0x174746, 1.65));
const sun = new THREE.DirectionalLight(0xffbd82, 2.8);
sun.position.set(-180, 190, 160); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024);
sun.shadow.camera.left = -130; sun.shadow.camera.right = 130; sun.shadow.camera.top = 130; sun.shadow.camera.bottom = -130;
sun.shadow.camera.near = 1; sun.shadow.camera.far = 420; sun.shadow.bias = -0.00022; sun.shadow.normalBias = 0.025;
scene.add(sun); scene.add(sun.target);

let assets = { models: new Map(), loaded: 0, failed: ['all'] };
try {
  const loadingText = document.getElementById('loading-text');
  assets = await loadAssets((done, total) => { loadingText.textContent = `Loading the valley… ${done}/${total}`; });
} catch (error) { console.warn('Asset loading failed, starting with placeholder set:', error); }
const loadingOverlay = document.getElementById('loading');
if (loadingOverlay) loadingOverlay.classList.add('hidden');

const ground = buildTerrain(scene, assets), water = buildWater(scene);
buildRoutes(scene, assets);
const landmarks = buildLandmarks(scene, assets), player = createPlayer(scene, colliders, assets);
const hud = createHud(), tide = createTide(scene), skiff = createSkiff(scene, assets), npcs = createNpcs(scene, assets), keys = Object.create(null);
let mode = 'playing', riding = false, lit = Array(LANDMARKS.length).fill(false), duskRemaining = 90;
const DOCK_RADIUS = 14;
let elapsed = 0, tideOffset = 0, marker = null, markerObject = null, targetKey = '', fps = 0;
let fpsWindowFrames = 0, fpsWindowSeconds = 0, previousTidePhase = tide.state.phase;
const raycaster = new THREE.Raycaster(), pointer = new THREE.Vector2(), glowing = [];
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
function onPointerDown(event) {
  if (event.button !== 0 || mode !== 'playing') return;
  const rect = renderer.domElement.getBoundingClientRect();
  pointer.set((event.clientX - rect.left) / rect.width * 2 - 1, -((event.clientY - rect.top) / rect.height) * 2 + 1);
  raycaster.setFromCamera(pointer, camera);
  const skiffHits = raycaster.intersectObjects([skiff.group, ...skiff.docks.map(d => d.group)], true);
  if (skiffHits.length && skiff.nearestDock(player.position, DOCK_RADIUS, riding) >= 0) { interact(); return; }
  const hits = raycaster.intersectObject(ground, false);
  if (hits.length) setMarker(hits[0].point.x, hits[0].point.z);
}
renderer.domElement.addEventListener('pointerdown', onPointerDown);
function finish(nextMode) {
  if (mode !== 'playing') return;
  mode = nextMode;
  if (mode === 'won') hud.showOverlay('Five Shores Lit', `Time remaining: ${Math.ceil(duskRemaining)} seconds · Elapsed: ${elapsed.toFixed(1)} seconds`);
  else hud.showOverlay('The Tide Took the Light', `${lit.filter(Boolean).length} / 5 lanterns lit`);
}
function interact() {
  if (mode !== 'playing') return;
  const p = player.position;
  const dockIndex = skiff.nearestDock(p, DOCK_RADIUS, riding);
  if (dockIndex >= 0) {
    const dock = skiff.docks[dockIndex];
    if (riding) {
      riding = false; const landZ = dock.z + (dock.bank === 'south' ? 11 : -11); player.setPosition(dock.x, landZ); skiff.disembarkAt(dockIndex, tide.state.waterY);
      hud.showToast('Ashore · Press E at a SKIFF ring to board again', elapsed);
    } else {
      riding = true; skiff.setDock(dockIndex); player.setPosition(dock.boardX, dock.boardZ);
      player.position.y = tide.state.waterY + 0.55; skiff.boardAt(dockIndex, tide.state.waterY);
      hud.showToast('SKIFF AWAY · Press E at a glowing SKIFF ring to step ashore', elapsed);
    }
    skiff.setRidingVisual(riding);
    return;
  }
  if (riding) { hud.showToast('Sail to a glowing SKIFF ring, then press E to step ashore', elapsed); return; }
  const nearby = LANDMARKS.map((landmark, index) => ({ landmark, index, distance: Math.hypot(p.x - landmark.x, p.z - landmark.z) }))
    .filter(item => !lit[item.index] && item.distance <= 26).sort((a, b) => a.distance - b.distance)[0];
  if (!nearby) { hud.showToast('Press E at a glowing SKIFF ring to board, or at an unlit beacon to light it', elapsed); return; }
  lit[nearby.index] = true; landmarks.setCompleted(nearby.index);
  const finalLantern = lit.every(Boolean);
  hud.popup('LANTERN LIT +12s', '#ffe3b2');
  if (!finalLantern) duskRemaining += 12;
  if (finalLantern) finish('won');
}
function currentActionPrompt() {
  if (mode !== 'playing') return null;
  const p = player.position;
  const dockIndex = skiff.nearestDock(p, DOCK_RADIUS, riding);
  if (dockIndex >= 0) return riding ? 'Step Ashore' : 'Board Skiff';
  if (riding) return null;
  const nearby = LANDMARKS.map((landmark, index) => ({ landmark, index, distance: Math.hypot(p.x - landmark.x, p.z - landmark.z) }))
    .filter(item => !lit[item.index] && item.distance <= 26).sort((a, b) => a.distance - b.distance)[0];
  return nearby ? 'Light Lantern' : null;
}
function restart() {
  mode = 'playing'; riding = false; lit = Array(LANDMARKS.length).fill(false); duskRemaining = 90; elapsed = 0; tideOffset = 0;
  landmarks.reset(); player.reset(SPAWN.x, SPAWN.z); skiff.reset(tide.state.waterY); player.snapCamera(camera); clearMarker();
  targetKey = '';
  for (const key of Object.keys(keys)) keys[key] = false;
  previousTidePhase = ''; hud.hideOverlay(); hud.resetTransient();
}
hud.overlay.addEventListener('click', restart);
window.addEventListener('keydown', event => {
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(event.key)) event.preventDefault();
  if (event.code === 'KeyR') { restart(); return; }
  if (mode !== 'playing') return;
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
  const realDelta = clock.getDelta(), dt = Math.min(realDelta, 0.25);
  if (mode === 'playing') { elapsed += dt; duskRemaining = Math.max(0, duskRemaining - dt); }
  fpsWindowFrames++; fpsWindowSeconds += realDelta;
  if (fpsWindowSeconds >= 0.5) { fps = fpsWindowFrames / fpsWindowSeconds; fpsWindowFrames = 0; fpsWindowSeconds = 0; }
  syncTide();
  if (mode === 'playing') {
    let pending = dt;
    while (pending > 0) {
      const batch = Math.min(pending, 0.1), steps = Math.max(1, Math.ceil(batch / (1 / 60))), step = batch / steps;
      for (let i = 0; i < steps; i++) player.update(step, keys, camera, { flooded: tide.state.flooded, waterY: tide.state.waterY, riding });
      pending -= batch;
    }
    if (duskRemaining <= 0 && !lit.every(Boolean)) finish('lost');
  }
  const t = clock.elapsedTime, p = player.position;
  skiff.update(t, p, player.yaw, tide.state.waterY, riding);
  sun.position.set(p.x - 180, p.y + 190, p.z + 160); sun.target.position.set(p.x, p.y, p.z); sun.target.updateMatrixWorld();
  landmarks.update(t); npcs.update(t, dt); water.position.y = tide.state.waterY - 0.35;
  water.material.opacity = 0.82 + Math.sin(t * 1.25) * 0.035;
  water.material.color.setHSL(0.49 + Math.sin(t * 0.42) * 0.008, 0.38, 0.38 + Math.sin(t * 1.1) * 0.025);
  for (const lamp of glowing) lamp.material.emissiveIntensity = 1.45 + Math.sin(t * 2.3 + lamp.position.x * 0.05) * 0.3;
  const ranked = rankedUnlit(), nextIndex = ranked[0] ?? -1, thenIndex = ranked[1] ?? -1;
  const newTargetKey = `${nextIndex}:${thenIndex}`;
  if (newTargetKey !== targetKey) { landmarks.setTargets(nextIndex, thenIndex); targetKey = newTargetKey; }
  hud.setActionPrompt(currentActionPrompt());
  hud.update({ player: p, litCount: lit.filter(Boolean).length, litIds: lit.flatMap((value, index) => value ? [index] : []), nextIndex, thenIndex, duskRemaining, mode, elapsed, yaw: player.yaw, marker, tide: tide.state, riding, docks: skiff.docks });
  renderer.render(scene, camera);
}
function resize() {
  camera.aspect = window.innerWidth / window.innerHeight; camera.updateProjectionMatrix(); renderer.setSize(window.innerWidth, window.innerHeight);
}
window.addEventListener('resize', resize);
player.reset(SPAWN.x, SPAWN.z); player.snapCamera(camera);
window.__game = {
  scene, camera, renderer, terrainHeight,
  assets: { loaded: assets.loaded, failed: assets.failed },
  state() {
    const p = player.position, round = n => Math.round(n * 10) / 10, ranked = rankedUnlit();
    return { player: [round(p.x), round(p.y), round(p.z)], camera: camera.position.toArray().map(round), lit: lit.filter(Boolean).length,
      litIds: lit.flatMap((value, index) => value ? [LANDMARKS[index].id] : []), next: ranked.length ? LANDMARKS[ranked[0]].id : null,
      then: ranked.length > 1 ? LANDMARKS[ranked[1]].id : null, dusk: round(duskRemaining), mode,
      tide: { level: Math.round(tide.state.level * 100) / 100, flooded: tide.state.flooded, phase: tide.state.phase, secondsToFlood: Math.round(tide.state.secondsToFlood) },
      yaw: round(player.yaw), elapsed: round(elapsed), fps: round(fps), riding,
      dock: skiff.nearestDock(p, DOCK_RADIUS, riding), prompt: currentActionPrompt() };
  },
  setElapsed(seconds) { elapsed = Math.max(0, Number(seconds) || 0); syncTide(); },
  setTide(seconds) { tideOffset = Number(seconds) || 0; syncTide(); },
  setDusk(seconds) { duskRemaining = Math.max(0, Number(seconds) || 0); },
  teleport(x, z) { player.setPosition(x, z); player.snapCamera(camera); }
};
animate();
