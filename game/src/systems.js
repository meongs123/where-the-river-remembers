import * as THREE from '../vendor/three.module.min.js';
import { CONTRACTS, DISTRICTS, MAJOR_LANDMARKS, SHARD_COUNT, shardPositions } from './world-data.js';

export function createSystems(scene, terrainHeight, onEvent) {
  const allLocs = [...DISTRICTS, ...MAJOR_LANDMARKS];
  const placeOf = (id) => allLocs.find(l => l.id === id);

  const count = SHARD_COUNT;
  const positions = shardPositions();
  const geometry = new THREE.OctahedronGeometry(0.72, 0);
  const material = new THREE.MeshStandardMaterial({ color: 0xffc46b, emissive: 0xcc7a1a, emissiveIntensity: 0.9, flatShading: true });
  const mesh = new THREE.InstancedMesh(geometry, material, count);
  const matrix = new THREE.Matrix4();
  
  const baseYs = [];
  for (let i = 0; i < count; i++) {
    baseYs[i] = terrainHeight(positions[i].x, positions[i].z);
    matrix.setPosition(positions[i].x, baseYs[i] + 3.2, positions[i].z);
    mesh.setMatrixAt(i, matrix);
  }
  scene.add(mesh);

  const chevronCount = 40;
  const chevronGeo = new THREE.ConeGeometry(1.5, 3.4, 4);
  const chevronMat = new THREE.MeshBasicMaterial({ color: 0xffb84d, transparent: true, opacity: 0.92 });
  const chevronMesh = new THREE.InstancedMesh(chevronGeo, chevronMat, chevronCount);
  const chevronMatrix = new THREE.Matrix4();
  for (let i = 0; i < chevronCount; i++) {
    chevronMatrix.identity().scale(new THREE.Vector3(0, 0, 0));
    chevronMesh.setMatrixAt(i, chevronMatrix);
  }
  chevronMesh.instanceMatrix.needsUpdate = true;
  scene.add(chevronMesh);

  const state = {
    collected: new Set(),
    done: new Set(),
    activeId: CONTRACTS[0].id
  };

  const getContract = (id) => CONTRACTS.find(c => c.id === id);

  return {
    placeOf,
    setActive: (id) => { if (!state.done.has(id)) state.activeId = id; },
    active: () => {
      const c = getContract(state.activeId);
      return { ...c, from: placeOf(c.from), to: placeOf(c.to) };
    },
    update: (t, pos, target) => {
      for (let i = 0; i < count; i++) {
        if (state.collected.has(i)) continue;
        const p = positions[i];
        if (Math.hypot(p.x - pos.x, p.z - pos.z) < 7) {
          state.collected.add(i);
          matrix.identity().scale(new THREE.Vector3(0,0,0));
          mesh.setMatrixAt(i, matrix);
          mesh.instanceMatrix.needsUpdate = true;
          onEvent('shard', state.collected.size);
        } else {
          matrix.makeRotationY(t * 1.6 + i).setPosition(p.x, baseYs[i] + 3.2 + Math.sin(t*2+i)*0.5, p.z);
          mesh.setMatrixAt(i, matrix);
        }
      }
      mesh.instanceMatrix.needsUpdate = true;

      for (let i = 0; i < chevronCount; i++) {
        const d = 14 + i * 16;
        let show = false;
        if (target) {
          const dx = target.x - pos.x;
          const dz = target.z - pos.z;
          const dist = Math.hypot(dx, dz);
          if (d < dist) {
            show = true;
            const ux = dx / dist;
            const uz = dz / dist;
            const x = pos.x + ux * d;
            const z = pos.z + uz * d;
            const y = terrainHeight(x, z) + 2.2 + Math.sin(t * 3 + i) * 0.35;
            const s = 1 + 0.15 * Math.sin(t * 3 + i);
            const rot = new THREE.Euler(Math.PI / 2, Math.atan2(dx, dz), 0, 'YXZ');
            chevronMatrix.makeRotationFromEuler(rot);
            chevronMatrix.scale(new THREE.Vector3(s, s, s));
            chevronMatrix.setPosition(x, y, z);
          }
        }
        if (!show) {
          chevronMatrix.identity().scale(new THREE.Vector3(0, 0, 0));
        }
        chevronMesh.setMatrixAt(i, chevronMatrix);
      }
      chevronMesh.instanceMatrix.needsUpdate = true;
    },
    canDeliver: (pos) => {
      const to = placeOf(getContract(state.activeId).to);
      return Math.hypot(to.x - pos.x, to.z - pos.z) < 34;
    },
    deliver: () => {
      const c = getContract(state.activeId);
      state.done.add(c.id);
      const next = CONTRACTS.find(ct => !state.done.has(ct.id) && (placeOf(ct.from) === placeOf(c.to) || true)) || CONTRACTS.find(ct => !state.done.has(ct.id)) || c;
      state.activeId = next.id;
      onEvent('contract', c);
      return c;
    },
    reset: () => {
      state.collected.clear();
      state.done.clear();
      state.activeId = CONTRACTS[0].id;
      for (let i = 0; i < count; i++) {
        matrix.setPosition(positions[i].x, baseYs[i] + 3.2, positions[i].z);
        mesh.setMatrixAt(i, matrix);
      }
      mesh.instanceMatrix.needsUpdate = true;
      for (let i = 0; i < chevronCount; i++) {
        chevronMatrix.identity().scale(new THREE.Vector3(0, 0, 0));
        chevronMesh.setMatrixAt(i, chevronMatrix);
      }
      chevronMesh.instanceMatrix.needsUpdate = true;
    },
    active: () => {
      const c = getContract(state.activeId);
      if (!c) return null;
      return { ...c, from: placeOf(c.from), to: placeOf(c.to) };
    },
    counts: () => ({ shards: state.collected.size, shardTotal: count, contractsDone: state.done.size, contractTotal: CONTRACTS.length, activeId: state.activeId }),
    list: () => CONTRACTS.map(c => ({...c, fromName: placeOf(c.from)?.name, toName: placeOf(c.to)?.name, status: state.done.has(c.id) ? 'done' : (state.activeId === c.id ? 'active' : 'open')}))
  };
}
