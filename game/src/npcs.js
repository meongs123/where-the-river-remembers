import * as THREE from '../vendor/three.module.min.js';
import { terrainHeight } from './terrain.js';
import { CONTENT_COUNTS } from './world-data.js';
import { cloneCharacter, findClip } from './assets.js';

const geos = {
  robe: new THREE.CylinderGeometry(0.35, 0.65, 4.2, 8),
  head: new THREE.SphereGeometry(0.55, 10, 8),
  hatCone: new THREE.ConeGeometry(0.5, 1, 6),
  hatCyl: new THREE.CylinderGeometry(0.55, 0.55, 0.35, 10),
  satchel: new THREE.BoxGeometry(0.4, 0.3, 0.2),
};
const matCache = {};
function mat(color, opts = {}) {
  const key = color + JSON.stringify(opts);
  if (!matCache[key]) matCache[key] = new THREE.MeshStandardMaterial({ color, ...opts });
  return matCache[key];
}
function nameplate(name) {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 52;
  const g = c.getContext('2d');
  g.fillStyle = 'rgba(20,14,8,0.82)';
  g.beginPath(); g.roundRect(0, 0, 256, 52, 12); g.fill();
  g.strokeStyle = 'rgba(210,180,130,0.5)'; g.lineWidth = 2;
  g.beginPath(); g.roundRect(1, 1, 254, 50, 11); g.stroke();
  g.fillStyle = '#f3e6c8';
  g.font = '26px Georgia, serif';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(name, 128, 27);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthWrite: false, transparent: true, opacity: 1 }));
  sp.scale.set(6.4, 1.28, 1);
  sp.renderOrder = 5;
  return sp;
}
function emoteBubble() {
  const c = document.createElement('canvas');
  c.width = 64; c.height = 64;
  const g = c.getContext('2d');
  g.fillStyle = '#f3e6c8';
  g.beginPath(); g.arc(32, 32, 28, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#2a1f14';
  g.font = 'bold 34px Georgia, serif';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText('!', 32, 34);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthWrite: false, transparent: true }));
  sp.scale.set(1.6, 1.6, 1);
  sp.visible = false;
  sp.renderOrder = 5;
  return sp;
}
const COLORS = ['rust', 'sage', 'plum', 'ochre', 'slate', 'teal', 'plum', 'sage'];
const HATS = ['cone', 'cyl', 'cone', 'cone', 'cyl', 'cone', 'cyl', 'cone'];
// Subtle near-white tints so 8 NPCs of the same KayKit model read as a crowd, not a clone.
const TINTS = [0xffffff, 0xffd9b0, 0xbfe3ff, 0xffc4c4, 0xd8ffc4, 0xe6d0ff, 0xfff3b0, 0xc4fff4, 0x9fc4e8, 0xffe1a0];
const NPC_MODEL_KEYS = ['characters/Mage', 'characters/Barbarian'];
function buildNpc(name, x, z, index, assets) {
  const group = new THREE.Group();
  const character = assets ? cloneCharacter(assets, NPC_MODEL_KEYS[index % 2]) : null;
  let mixer = null;
  const actions = {};
  if (character) {
    // KayKit model: normalize to 5.7 world units, feet at group origin (group has no scale).
    const box = new THREE.Box3().setFromObject(character.group);
    const size = box.getSize(new THREE.Vector3());
    const s = size.y > 0 ? 5.7 / size.y : 1;
    character.group.scale.setScalar(s);
    character.group.position.y = -box.min.y * s;
    const modelRoot = new THREE.Group();
    modelRoot.rotation.y = Math.PI; // courier facing convention: group.rotation.y = atan2(-vx, -vz) in update
    modelRoot.add(character.group);
    group.add(modelRoot);
    // Per-NPC tint: clone shared materials once, multiply color.
    const tint = new THREE.Color(TINTS[index % TINTS.length]);
    const clonedMats = new Map();
    character.group.traverse(o => {
      if (!o.isMesh) return;
      if (!clonedMats.has(o.material)) clonedMats.set(o.material, o.material.clone());
      o.material = clonedMats.get(o.material);
    });
    for (const m of clonedMats.values()) m.color.multiply(tint);
    // cloneCharacter already sets castShadow/receiveShadow on model meshes.
    mixer = new THREE.AnimationMixer(character.group);
    const idle = findClip(character.clips, ['Idle']);
    const walk = findClip(character.clips, ['Walking_A', 'Walking_B', 'Walk']);
    if (idle) { actions.idle = mixer.clipAction(idle); actions.idle.play(); }
    if (walk) { actions.walk = mixer.clipAction(walk); actions.walk.setEffectiveTimeScale(0.55); }
  } else {
    // Procedural fallback when no model is available.
    const robe = new THREE.Mesh(geos.robe, mat(COLORS[index % COLORS.length]));
    robe.position.y = 2.1; group.add(robe);
    const head = new THREE.Mesh(geos.head, mat('skin'));
    head.position.y = 4.7; group.add(head);
    const hat = new THREE.Mesh(geos[HATS[index % HATS.length]], mat(HATS[index % HATS.length] === 'cone' ? 'straw' : 'hat'));
    hat.position.y = HATS[index % HATS.length] === 'cone' ? 5.4 : 5.35;
    group.add(hat);
    const satchel = new THREE.Mesh(geos.satchel, mat('leather'));
    satchel.position.set(0.55, 2.4, 0.25);
    satchel.rotation.z = -0.2;
    group.add(satchel);
    group.traverse(o => { o.castShadow = false; });
  }
  const plate = nameplate(name);
  // Stagger plate height on a +0.4 cycle of 3 so adjacent NPCs don't stack labels.
  plate.position.set(0, 6.8 + [0, 0.4, 0.8][index % 3], 0);
  group.add(plate);
  const emote = emoteBubble();
  emote.position.set(0, 8.0, 0);
  group.add(emote);
  group.position.set(x, 0, z);
  return { group, plate, emote, mixer, actions, hasModel: Boolean(character) };
}
export function createNpcs(scene, assets = null) {
  const anchors = [
    { x: 225, z: 72, offsets: [[-14, 10], [-5, 13], [6, 11], [15, 8], [0, -12]],
      names: ['Mira · lantern oil', 'Tomas · rope', 'Sella · paper boats', 'Bram · embers', 'Ivo · nets'] },
    { x: -235, z: 92, offsets: [[16, 10], [24, -6], [-4, 16]],
      names: ['Ana · tea', 'Pell · maps', 'Runa · bells'] },
    { x: 225, z: 94, offsets: [[-5, 1], [5, 1]], names: ['Soren · Ember Watch', 'Vera · Ember Watch'], wander: 2.2 },
    { x: 0, z: 118, offsets: [[-10, 8], [9, 6], [2, -14]], names: ['Wren · courier', 'Old Tam · well keeper', 'Lio · kite maker'] },
    { x: -118, z: -58, offsets: [[-12, 9], [11, 7]], names: ['Sister Bell · shrine', 'Fen · mushroom gatherer'] },
    { x: 128, z: -80, offsets: [[-13, 8], [12, 10]], names: ['Marta · miller', 'Joss · grain runner'] },
    { x: 2, z: -132, offsets: [[-11, 8], [10, 6]], names: ['Professor Vale · observatory', 'Iris · lens polisher'] },
    { x: 820, z: -380, offsets: [[-14, 10], [13, 8]], names: ['Dain · quarry boss', 'Sef · crystal cutter'] },
    { x: -820, z: -540, offsets: [[10, 9], [-11, 8]], names: ['Yara · snow shrine', 'Noor · aurora watcher'] },
    { x: -90, z: 620, offsets: [[-12, 8], [11, 9], [0, -14]], names: ['Moss · reed weaver', 'Pip · frog catcher', 'Juni · marsh guide'] },
    { x: 780, z: 430, offsets: [[-13, 9], [10, 11], [2, -13]], names: ['Kaito · steppe runner', 'Amara · sun cloth', 'Boro · cartwright'] },
    { x: -800, z: 380, offsets: [[-12, 10], [13, 7], [0, -14]], names: ['Lina · pearl diver', 'Ondre · beacon keeper', 'Miri · crane feeder'] },
  ];
  const npcs = [];
  let index = 0;
  for (const a of anchors) for (let i = 0; i < a.offsets.length; i++) {
    const x = a.x + a.offsets[i][0], z = a.z + a.offsets[i][1];
    const built = buildNpc(a.names[i], x, z, index++, assets);
    scene.add(built.group);
    npcs.push({
      group: built.group, plate: built.plate, emote: built.emote,
      mixer: built.mixer, actions: built.actions, current: built.actions.idle ? 'idle' : null,
      hasModel: built.hasModel,
      home: new THREE.Vector2(x, z),
      pos: new THREE.Vector2(x, z),
      target: new THREE.Vector2(x, z),
      state: 'pause',
      pauseT: Math.random() * 5,
      wanderR: a.wander ?? 7, speed: 3,
      emoteT: Math.random() * 12,
      emoteCd: 7 + Math.random() * 5,
      emoteOn: 0,
      bobPhase: Math.random() * Math.PI * 2,
    });
  }
  function update(t, dt, camera) {
    for (const n of npcs) {
      n.emoteT += dt;
      if (n.emoteOn > 0) {
        n.emoteOn -= dt;
        n.emote.visible = n.emoteOn > 0;
      }
      if (n.emoteT >= n.emoteCd) {
        n.emoteOn = 1.5;
        n.emote.visible = true;
        n.emoteT = 0;
        n.emoteCd = 7 + Math.random() * 5;
      }
      let vx = 0, vz = 0;
      if (n.state === 'move') {
        const dx = n.target.x - n.pos.x, dz = n.target.y - n.pos.y;
        const dist = Math.hypot(dx, dz);
        if (dist < 0.2) {
          n.state = 'pause';
          n.pauseT = 2 + Math.random() * 3;
        } else {
          vx = (dx / dist) * n.speed;
          vz = (dz / dist) * n.speed;
          n.pos.x += vx * dt;
          n.pos.y += vz * dt;
        }
      } else {
        n.pauseT -= dt;
        if (n.pauseT <= 0) {
          n.state = 'move';
          const ang = Math.random() * Math.PI * 2;
          const r = Math.random() * n.wanderR;
          n.target.set(n.home.x + Math.cos(ang) * r, n.home.y + Math.sin(ang) * r);
        }
      }
      if (n.mixer) {
        n.mixer.update(dt);
        const desired = n.state === 'move' && n.actions.walk ? 'walk' : 'idle';
        if (n.actions[desired] && n.current !== desired) {
          const prev = n.current ? n.actions[n.current] : null;
          if (prev) { prev.setEffectiveTimeScale(1); prev.fadeOut(0.2); }
          const next = n.actions[desired].reset();
          if (desired === 'walk') next.setEffectiveTimeScale(0.55);
          next.play();
          next.fadeIn(0.2);
          n.current = desired;
        }
      }
      if (vx !== 0 || vz !== 0) {
        n.group.rotation.y = Math.atan2(-vx, -vz);
      }
      // Modeled NPCs sit exactly on the terrain; the vertical bob is only for the procedural fallback.
      const y = terrainHeight(n.pos.x, n.pos.y);
      n.group.position.set(n.pos.x, n.hasModel ? y : y + Math.sin(t * 2 + n.bobPhase) * 0.12, n.pos.y);
      if (camera) {
        const distance = camera.position.distanceTo(n.group.position);
        const o = THREE.MathUtils.clamp(1 - (distance - 40) / 38, 0, 1);
        const plateScale = THREE.MathUtils.clamp(distance / 46, 0.62, 1.15);
        n.plate.scale.set(6.4 * plateScale, 1.28 * plateScale, 1);
        n.plate.material.opacity = o;
        n.emote.material.opacity = o;
        n.plate.visible = o > 0.02;
      }
    }
  }
  if (npcs.length !== CONTENT_COUNTS.npcs) throw new Error(`NPC count ${npcs.length} does not match content data ${CONTENT_COUNTS.npcs}`);
  return { update, count: npcs.length };
}
