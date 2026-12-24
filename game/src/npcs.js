import * as THREE from '../vendor/three.module.min.js';
import { terrainHeight } from './terrain.js';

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
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthWrite: false }));
  sp.scale.set(11, 2.2, 1);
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
  sp.scale.set(1.4, 1.4, 1);
  sp.visible = false;
  sp.renderOrder = 5;
  return sp;
}
const COLORS = ['rust', 'sage', 'plum', 'ochre', 'slate', 'teal', 'plum', 'sage'];
const HATS = ['cone', 'cyl', 'cone', 'cone', 'cyl', 'cone', 'cyl', 'cone'];
function buildNpc(name, x, z) {
  const color = COLORS[buildNpc.i % COLORS.length]; buildNpc.i++;
  const group = new THREE.Group();
  const robe = new THREE.Mesh(geos.robe, mat(color));
  robe.position.y = 2.1; group.add(robe);
  const head = new THREE.Mesh(geos.head, mat('skin'));
  head.position.y = 4.7; group.add(head);
  const hat = new THREE.Mesh(geos[HATS[buildNpc.j % HATS.length]], mat(HATS[buildNpc.j % HATS.length] === 'cone' ? 'straw' : 'hat'));
  buildNpc.j++;
  hat.position.y = HATS[buildNpc.j % HATS.length] === 'cone' ? 5.4 : 5.35;
  group.add(hat);
  const satchel = new THREE.Mesh(geos.satchel, mat('leather'));
  satchel.position.set(0.55, 2.4, 0.25);
  satchel.rotation.z = -0.2;
  group.add(satchel);
  group.traverse(o => { o.castShadow = false; });
  const plate = nameplate(name);
  plate.position.set(0, 7.2, 0);
  group.add(plate);
  const emote = emoteBubble();
  emote.position.set(0, 8.4, 0);
  group.add(emote);
  group.position.set(x, 0, z);
  return { group, emote, x, z };
}
export function createNpcs(scene) {
  const anchors = [
    { x: 225, z: 72, offsets: [[-14, 10], [-5, 13], [6, 11], [15, 8], [0, -12]],
      names: ['Mira · lantern oil', 'Tomas · rope', 'Sella · paper boats', 'Bram · embers', 'Ivo · nets'] },
    { x: -235, z: 92, offsets: [[16, 10], [24, -6], [-4, 16]],
      names: ['Ana · tea', 'Pell · maps', 'Runa · bells'] },
  ];
  const npcs = [];
  for (const a of anchors) for (let i = 0; i < a.offsets.length; i++) {
    const x = a.x + a.offsets[i][0], z = a.z + a.offsets[i][1];
    const { group, emote } = buildNpc(a.names[i], x, z);
    scene.add(group);
    const npc = {
      group, emote,
      home: new THREE.Vector2(x, z),
      pos: new THREE.Vector2(x, z),
      target: new THREE.Vector2(x, z),
      state: 'pause',
      pauseT: Math.random() * 5,
      wanderR: 7, speed: 3,
      emoteT: Math.random() * 12,
      emoteCd: 7 + Math.random() * 5,
      emoteOn: 0,
      bobPhase: Math.random() * Math.PI * 2,
    };
    npcs.push(npc);
  }
  function update(t, dt) {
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
      if (vx !== 0 || vz !== 0) {
        n.group.rotation.y = Math.atan2(-vx, -vz);
      }
      const y = terrainHeight(n.pos.x, n.pos.y);
      n.group.position.set(n.pos.x, y + Math.sin(t * 2 + n.bobPhase) * 0.12, n.pos.y);
    }
  }
  return { update };
}
