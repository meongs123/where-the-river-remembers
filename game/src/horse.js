import * as THREE from '../vendor/three.module.min.js';

const STABLES = [
  { x: 14, z: 132, label: 'Lantern Fork' },
  { x: 205, z: 58, label: 'Ember Market' },
  { x: -330, z: 110, label: 'Paper Harbor' },
  { x: 758, z: 448, label: 'Sunspire Steppe' },
];
const boxGeo = new THREE.BoxGeometry(1, 1, 1);
const sphereGeo = new THREE.SphereGeometry(1, 18, 14);
const coneGeo = new THREE.ConeGeometry(1, 1, 8);
const cylGeo = new THREE.CylinderGeometry(1, 1, 1, 10);
const stirrupGeo = new THREE.TorusGeometry(0.33, 0.09, 7, 14);
const stablePostGeo = new THREE.BoxGeometry(0.34, 2.2, 0.34);
const stableRailGeo = new THREE.BoxGeometry(7.5, 0.24, 0.28);
const railMat = new THREE.MeshStandardMaterial({ color: 0x745037, roughness: 0.9 });
const hayMat = new THREE.MeshStandardMaterial({ color: 0xc49a4f, roughness: 0.95 });
const troughMat = new THREE.MeshStandardMaterial({ color: 0x6b4935, roughness: 0.82 });
const waterMat = new THREE.MeshStandardMaterial({ color: 0x4fa9a4, roughness: 0.24, metalness: 0.1 });
const coatMats = [0x875034, 0x393436, 0x9a4e30, 0xc49a5b].map(color => new THREE.MeshStandardMaterial({ color, roughness: 0.75 }));
const maneMats = [0x38251f, 0x211f23, 0x49251c, 0x68452d].map(color => new THREE.MeshStandardMaterial({ color, roughness: 0.82 }));
const sockMat = new THREE.MeshStandardMaterial({ color: 0xe7dfc9, roughness: 0.8 });
const blazeMat = new THREE.MeshStandardMaterial({ color: 0xf0dfbc, roughness: 0.8 });
const saddleMats = [0x078f91, 0xaa4432, 0x26805b, 0x9b672e].map(color => new THREE.MeshStandardMaterial({ color, roughness: 0.78 }));
const leatherMat = new THREE.MeshStandardMaterial({ color: 0x452b20, roughness: 0.76 });
const brassMat = new THREE.MeshStandardMaterial({ color: 0xc58a3b, metalness: 0.48, roughness: 0.4 });
const amberMat = new THREE.MeshStandardMaterial({ color: 0xffad3f, emissive: 0xff7a14, emissiveIntensity: 1.5, roughness: 0.32 });
const clamp = THREE.MathUtils.clamp;
// Shared ground-contact collar parts for the stable posts (built once, instanced per stable
// in addStableCollars): soil disc + 2 small stones per post, like the tree bases.
const collarDiscGeo = new THREE.CylinderGeometry(0.95, 1.1, 0.16, 12);
const collarStoneGeo = new THREE.DodecahedronGeometry(0.28, 0);
const collarSoilMat = new THREE.MeshStandardMaterial({ color: 0x3a2c20, roughness: 1 });
const collarStoneMat = new THREE.MeshStandardMaterial({ color: 0x9a958c, roughness: 0.9 });
const frac = v => ((v % 1) + 1) % 1;
const stableCollars = [];

function add(parent, geo, mat, pos, scale, cast = false) {
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(...pos); mesh.scale.set(...scale); mesh.castShadow = cast; mesh.receiveShadow = true;
  parent.add(mesh); return mesh;
}
function makeHorse(index) {
  const group = new THREE.Group(); group.name = `horse-${index}`;
  const coat = coatMats[index], maneMat = maneMats[index];
  const body = add(group, sphereGeo, coat, [0, 5.55, 0.05], [1.9, 1.45, 3.0], true); body.castShadow = true;
  add(group, sphereGeo, coat, [0, 5.5, -2.05], [1.55, 1.62, 1.45], true);
  add(group, sphereGeo, coat, [0, 5.5, 2.05], [1.58, 1.56, 1.5], true);
  // Upright, tapered neck and its articulated head keep the horse unmistakable in silhouette.
  const neck = new THREE.Group(); neck.position.set(0, 6.1, -2.25); group.add(neck);
  const ears = [];
  const neckMesh = add(neck, cylGeo, coat, [0, 1.15, -0.55], [1.08, 3.25, 1.18], true);
  neckMesh.rotation.x = -0.46;
  add(neck, sphereGeo, coat, [0, 2.33, -1.43], [0.79, 0.88, 0.85], true);
  add(neck, sphereGeo, coat, [0, 2.1, -2.07], [0.6, 0.46, 0.72], true);
  add(neck, sphereGeo, leatherMat, [0, 2.03, -2.53], [0.47, 0.34, 0.47], true);
  add(neck, sphereGeo, leatherMat, [-0.36, 2.34, -2.04], [0.07, 0.065, 0.06]);
  add(neck, sphereGeo, leatherMat, [0.36, 2.34, -2.04], [0.07, 0.065, 0.06]);
  // Ears, forelock, mane ridge and narrow blaze.
  for (const x of [-0.43, 0.43]) {
    const ear = add(neck, coneGeo, coat, [x, 3.8, -1.48], [0.25, 1.2, 0.22], true); ear.rotation.z = x < 0 ? 0.14 : -0.14; ears.push(ear);
  }
  add(neck, sphereGeo, maneMat, [0, 2.75, -1.05], [0.54, 0.37, 0.52]);
  for (let i = 0; i < 7; i++) {
    const y = 0.35 + i * 0.34, z = -0.14 - i * 0.18;
    const tuft = add(neck, boxGeo, maneMat, [0, 1.05 + y, -0.48 + z], [0.76, 0.5, 0.36]); tuft.rotation.x = -0.42;
  }
  if (index === 1 || index === 3) {
    const blaze = add(neck, boxGeo, blazeMat, [0, 2.15, -2.35], [0.2, 0.48, 0.12]); blaze.rotation.x = -0.18;
  }
  // Four two-joint legs with pivot groups for a readable gallop cycle.
  const legs = [];
  for (const front of [false, true]) for (const side of [-1, 1]) {
    const shoulder = new THREE.Group(); shoulder.position.set(side * 1.05, front ? 5.45 : 5.25, front ? -2.0 : 2.0); group.add(shoulder);
    const upperLen = front ? 2.65 : 2.45, lowerLen = front ? 2.65 : 2.65;
    add(shoulder, cylGeo, coat, [0, -upperLen / 2, 0], [0.52, upperLen, 0.58], true);
    const knee = new THREE.Group(); knee.position.y = -upperLen; shoulder.add(knee);
    add(knee, sphereGeo, coat, [0, 0, 0], [0.31, 0.34, 0.33], true);
    add(knee, cylGeo, (index === 1 && front && side === 1) || (index === 2 && !front && side === -1) ? sockMat : coat, [0, -lowerLen / 2, 0], [0.29, lowerLen, 0.32], true);
    add(knee, boxGeo, leatherMat, [0, -lowerLen + 0.08, -0.12], [0.52, 0.46, 0.76], true);
    legs.push({ shoulder, knee, front, side });
  }
  // Tail built from a few smooth tapered segments and animated at the root.
  const tail = new THREE.Group(); tail.position.set(0, 5.3, 3.0); group.add(tail);
  for (let i = 0; i < 4; i++) {
    const seg = add(tail, cylGeo, maneMat, [0, -0.42 - i * 0.42, 0.28 + i * 0.22], [0.34 - i * 0.045, 1.1, 0.38 - i * 0.035], true); seg.rotation.x = -0.46;
  }
  // Layered saddle blanket, seat, girths, stirrups and reins.
  add(group, sphereGeo, saddleMats[index], [0, 6.92, 0.1], [1.55, 0.34, 1.48]);
  add(group, sphereGeo, leatherMat, [0, 7.24, -0.05], [0.88, 0.34, 0.9]);
  for (const side of [-1, 1]) {
    add(group, boxGeo, leatherMat, [side * 1.37, 6.74, 0.12], [0.2, 0.28, 1.55]);
    const stirrup = add(group, stirrupGeo, brassMat, [side * 1.55, 5.45, -0.15], [0.8, 1.12, 0.58]);
    stirrup.rotation.x = Math.PI / 2;
    const rein = add(group, cylGeo, leatherMat, [side * 0.38, 6.65, -1.82], [0.055, 2.1, 0.055]); rein.rotation.x = -0.7;
    const strap = add(group, cylGeo, leatherMat, [side * 0.53, 7.15, -4.15], [0.07, 1.45, 0.07]); strap.rotation.z = Math.PI / 2;
  }
  // Bridle cheek straps and brow band.
  for (const side of [-1, 1]) {
    const cheek = add(neck, cylGeo, leatherMat, [side * 0.48, 2.18, -1.9], [0.055, 1.1, 0.055]); cheek.rotation.x = -0.55;
  }
  const brow = add(neck, cylGeo, brassMat, [0, 2.73, -1.8], [0.06, 1.05, 0.06]); brow.rotation.z = Math.PI / 2;
  // Lantern and light are present only on the horse currently being ridden.
  const lantern = new THREE.Group(); lantern.position.set(1.72, 6.74, -0.72); group.add(lantern);
  add(lantern, boxGeo, leatherMat, [0, 0, 0], [0.34, 0.48, 0.34]);
  add(lantern, sphereGeo, amberMat, [0, 0, 0], [0.2, 0.3, 0.2]);
  const light = new THREE.PointLight(0xffa344, 0, 22, 2); light.position.set(0, 0.05, 0); lantern.add(light);
  return { group, body, neck, tail, legs, ears, light, home: STABLES[index], phase: index * 1.43, index };
}

function addStable(scene, stable, terrainHeight) {
  const { x, z } = stable, y = 0; // caller sets each prop's terrain height
  const baseY = terrainHeight(x, z);
  // Keep each fence/sign post planted on the local ground: the group base sits at the
  // stable's own terrain height, so offset the post by the terrain delta at its own spot.
  const py = (dx, dz) => 1.1 + (terrainHeight(x + dx, z + dz) - baseY);
  const group = new THREE.Group(); group.position.set(x, y, z); scene.add(group);
  for (const dx of [-3.7, 3.7]) {
    add(group, stablePostGeo, railMat, [dx, py(dx, 3), 3], [1, 1, 1]);
    add(group, stablePostGeo, railMat, [dx, py(dx, -3), -3], [1, 1, 1]);
  }
  for (const zz of [2.35, 3.55]) {
    add(group, stableRailGeo, railMat, [0, zz, 3], [1, 1, 1]);
    add(group, stableRailGeo, railMat, [0, zz, -3], [1, 1, 1]);
  }
  add(group, boxGeo, hayMat, [-2.35, 0.72, -2.15], [1.5, 1.35, 1.35]);
  add(group, boxGeo, troughMat, [2.5, 0.62, 2.0], [2.1, 0.62, 0.9]);
  add(group, boxGeo, waterMat, [2.5, 0.96, 2.0], [1.82, 0.05, 0.66]);
  const post = add(group, boxGeo, railMat, [4.7, py(4.7, 0), 0], [0.34, 2.5, 0.34]);
  add(group, boxGeo, railMat, [4.7, 2.55, 0], [2.8, 1.05, 0.22]);
  const c = document.createElement('canvas'); c.width = 512; c.height = 160;
  const ctx = c.getContext('2d'); ctx.fillStyle = '#263b32'; ctx.fillRect(0, 0, 512, 160);
  ctx.strokeStyle = '#e4c783'; ctx.lineWidth = 9; ctx.strokeRect(8, 8, 496, 144);
  ctx.fillStyle = '#fff0c6'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = 'bold 74px Georgia'; ctx.fillText('HORSE', 256, 82);
  const texture = new THREE.CanvasTexture(c); texture.colorSpace = THREE.SRGBColorSpace;
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(2.5, 0.78), new THREE.MeshBasicMaterial({ map: texture, transparent: true, side: THREE.DoubleSide }));
  sign.position.set(4.7, 2.55, 0.14); group.add(sign);
  // Record collar slots at the 4 fence posts + sign post (world space, local terrain height).
  for (const [cx, cz] of [[x - 3.7, z + 3], [x + 3.7, z + 3], [x - 3.7, z - 3], [x + 3.7, z - 3], [x + 4.7, z]]) {
    stableCollars.push([cx, terrainHeight(cx, cz) + 0.04, cz]);
  }
  return group;
}

// Two InstancedMeshes (soil discs + stones) cover every stable post base in 2 draw calls.
function addStableCollars(scene) {
  const n = stableCollars.length;
  if (!n) return;
  const discIM = new THREE.InstancedMesh(collarDiscGeo, collarSoilMat, n);
  const stoneIM = new THREE.InstancedMesh(collarStoneGeo, collarStoneMat, n * 2);
  const dummy = new THREE.Object3D();
  stableCollars.forEach(([cx, cy, cz], i) => {
    dummy.rotation.set(0, 0, 0); dummy.scale.set(1, 1, 1);
    dummy.position.set(cx, cy, cz);
    discIM.setMatrixAt(i, dummy.matrix);
    for (let k = 0; k < 2; k++) {
      const a = frac(cx * 7.3 + cz * 3.1 + k * 5.9) * Math.PI * 2 + k * Math.PI;
      const r = 1.2 + frac(cx * 3.7 + cz * 9.1 + k * 2.3) * 0.55, s = 0.75 + 0.45 * frac(cx * 5.1 + cz * 4.3 + k * 7.7);
      dummy.position.set(cx + Math.cos(a) * r, cy + 0.01, cz + Math.sin(a) * r);
      dummy.scale.set(s, s * 0.6, s * 1.1);
      stoneIM.setMatrixAt(i * 2 + k, dummy.matrix);
    }
  });
  for (const im of [discIM, stoneIM]) {
    im.instanceMatrix.needsUpdate = true;
    im.castShadow = false; im.receiveShadow = true; im.frustumCulled = false;
    scene.add(im);
  }
}

export function createHorses(scene, terrainHeight) {
  const herd = new THREE.Group(); herd.name = 'rideable-horses'; scene.add(herd);
  const horses = STABLES.map((stable, i) => {
    const horse = makeHorse(i); horse.group.position.set(stable.x, terrainHeight(stable.x, stable.z), stable.z); herd.add(horse.group);
    addStable(scene, stable, terrainHeight).position.y = terrainHeight(stable.x, stable.z);
    return horse;
  });
  addStableCollars(scene);
  let mounted = -1, gallopPhase = 0, mountedYaw = 0;
  function nearHorse(p) {
    let best = null, distance = 13;
    for (const h of horses) {
      if (h.index === mounted) continue;
      const d = Math.hypot(p.x - h.group.position.x, p.z - h.group.position.z);
      if (d < distance) { distance = d; best = { index: h.index, label: 'Mount Horse' }; }
    }
    return best;
  }
  function setMounted(i, playerPos, playerYaw) {
    if (i < 0 || i >= horses.length) return null;
    mounted = i; mountedYaw = playerYaw;
    const h = horses[i];
    h.group.position.set(playerPos.x, terrainHeight(playerPos.x, playerPos.z), playerPos.z);
    h.group.rotation.y = playerYaw;
    return { x: h.group.position.x, z: h.group.position.z };
  }
  function dismount(i) { if (mounted === i) mounted = -1; if (horses[i]) horses[i].light.intensity = 0; }
  function reset() {
    mounted = -1; gallopPhase = 0; mountedYaw = 0;
    horses.forEach(h => { h.group.position.set(h.home.x, terrainHeight(h.home.x, h.home.z), h.home.z); h.group.rotation.set(0, 0, 0); h.light.intensity = 0; h.phase = h.index * 1.43; });
  }
  function update(dt, t, playerPos, playerYaw, mountedIndex, speed01) {
    mounted = mountedIndex;
    for (const h of horses) {
      const active = h.index === mountedIndex;
      h.light.intensity = active ? 1.4 : 0;
      if (active) {
        const diff = ((playerYaw - mountedYaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
        mountedYaw += diff * (1 - Math.exp(-dt * 7));
        h.group.position.set(playerPos.x, terrainHeight(playerPos.x, playerPos.z), playerPos.z);
        h.group.rotation.y = mountedYaw;
      }
      const motion = active ? clamp(speed01, 0, 1) : 0;
      if (active && motion > 0.04) gallopPhase += dt * (5 + motion * 8);
      const phase = active ? gallopPhase : t * 0.75 + h.phase;
      const amp = active ? motion : 0;
      h.group.position.y = terrainHeight(h.group.position.x, h.group.position.z) + (active ? Math.sin(phase * 2) * 0.12 * amp : Math.sin(phase) * 0.035);
      h.body.position.y = 5.55 + Math.sin(phase * 2) * (active ? 0.16 * amp : 0.045);
      h.body.rotation.x = active ? -0.07 * amp + Math.sin(phase) * 0.06 * amp : 0;
      h.neck.rotation.x = active ? -0.16 * amp + Math.sin(phase * 0.5) * 0.04 : Math.sin(phase * 0.7) * 0.09;
      h.neck.rotation.z = active ? Math.sin(phase * 0.5) * 0.035 * amp : 0;
      h.ears.forEach((ear, i) => { ear.rotation.z = (i === 0 ? 0.14 : -0.14) + Math.sin(t * 3.2 + h.phase + i * 2) * 0.08; });
      h.tail.rotation.x = Math.sin(phase * (active ? 1.3 : 0.65)) * (active ? 0.55 : 0.22);
      for (const [i, leg] of h.legs.entries()) {
        const offset = leg.front ? 0 : Math.PI;
        leg.shoulder.rotation.x = Math.sin(phase + offset) * (active ? 0.95 * amp : 0.06);
        leg.knee.rotation.x = Math.max(0, Math.sin(phase + offset + leg.side * 0.4)) * (active ? 0.9 * amp : 0.025);
        leg.shoulder.rotation.z = Math.sin(phase * 0.5 + i) * 0.025;
      }
    }
  }
  function state() { return { mounted, horses: horses.map(h => [Math.round(h.group.position.x * 10) / 10, Math.round(h.group.position.z * 10) / 10]), gallopPhase: Math.round(gallopPhase * 100) / 100 }; }
  return { group: herd, horses, nearHorse, update, setMounted, dismount, reset, state };
}
