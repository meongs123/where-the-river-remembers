// Expanded continent world data & layouts.
export const WORLD_BOUNDS = { minX: -760, maxX: 760, minZ: -560, maxZ: 560 };

export const SPAWN = { x: 0, z: 118 };

export const LANDMARKS = [
  { id: 'bell-tower', name: 'Sunken Bell Tower', x: -118, z: -58, color: 0xffbd68 },
  { id: 'windmill', name: 'Windmill Terraces', x: 128, z: -80, color: 0xf4cb76 },
  { id: 'observatory', name: 'Glass Observatory', x: 2, z: -132, color: 0x9ce4d7 },
  { id: 'paper-harbor', name: 'Harbor of Paper Boats', x: -235, z: 92, color: 0xff9d70 },
  { id: 'ember-market', name: 'Ember Market', x: 225, z: 72, color: 0xffaa62 },
];

export const DISTRICTS = [
  { id: 'lantern-fork', name: 'Lantern Fork', x: 0, z: 118, radius: 150, color: 0x9aa84e, biome: 'meadow' },
  { id: 'ember-market', name: 'Ember Market', x: 225, z: 72, radius: 170, color: 0xffaa62, biome: 'town' },
  { id: 'paper-harbor', name: 'Paper Harbor', x: -235, z: 92, radius: 170, color: 0xff9d70, biome: 'harbor' },
  { id: 'bellwood', name: 'Bellwood', x: -118, z: -58, radius: 180, color: 0x39784b, biome: 'forest' },
  { id: 'windmill-terraces', name: 'Windmill Terraces', x: 128, z: -80, radius: 180, color: 0x777367, biome: 'terrace' },
  { id: 'glass-heights', name: 'Glass Heights', x: 2, z: -132, radius: 170, color: 0x9ce4d7, biome: 'heights' },
  { id: 'crystal-quarry', name: 'Crystal Quarry', x: 560, z: -260, radius: 230, color: 0x9fe8ff, biome: 'quarry' },
  { id: 'frostmere-peak', name: 'Frostmere Peak', x: -560, z: -380, radius: 240, color: 0xdff2ff, biome: 'snow' },
  { id: 'reedmarsh', name: 'Reedmarsh', x: -60, z: 430, radius: 230, color: 0x3d3d24, biome: 'marsh' },
];

export function districtAt(x, z) {
  let best = null, minDist = Infinity;
  for (const d of DISTRICTS) {
    const dist = Math.hypot(x - d.x, z - d.z);
    if (dist < d.radius) return d;
    if (dist < minDist) { minDist = dist; best = d; }
  }
  return best;
}

export const MAJOR_LANDMARKS = [
  ...LANDMARKS,
  { id: 'crystal-spire', name: 'Crystal Spire', x: 560, z: -260, color: 0x9fe8ff },
  { id: 'frostmere-shrine', name: 'Frostmere Shrine', x: -560, z: -380, color: 0xdff2ff },
  { id: 'reedmarsh-gate', name: 'Reedmarsh Gate', x: -60, z: 430, color: 0xa8e063 },
];

export const POIS = [
  { id: 'moth-shrine', name: 'Moth Shrine', x: 10, z: 200, kind: 'shrine' },
  { id: 'old-toll-arch', name: 'Old Toll Arch', x: 100, z: 150, kind: 'arch' },
  { id: 'ember-camp', name: 'Ember Camp', x: 300, z: 100, kind: 'camp' },
  { id: 'market-well', name: 'Market Well', x: 200, z: 20, kind: 'well' },
  { id: 'dock-north', name: 'North Dock', x: -200, z: 200, kind: 'dock' },
  { id: 'harbor-ruin', name: 'Harbor Ruin', x: -350, z: 100, kind: 'ruin' },
  { id: 'bell-tower-gate', name: 'Bell Tower Gate', x: -100, z: -100, kind: 'gate' },
  { id: 'forest-grove', name: 'Forest Grove', x: -200, z: -50, kind: 'grove' },
  { id: 'windmill-falls', name: 'Windmill Falls', x: 200, z: -100, kind: 'falls' },
  { id: 'terrace-tower', name: 'Terrace Tower', x: 150, z: -150, kind: 'tower' },
  { id: 'glass-arch', name: 'Glass Arch', x: 50, z: -200, kind: 'arch' },
  { id: 'heights-shrine', name: 'Heights Shrine', x: -50, z: -200, kind: 'shrine' },
  { id: 'crystal-well', name: 'Crystal Well', x: 600, z: -300, kind: 'well' },
  { id: 'quarry-dock', name: 'Quarry Dock', x: 700, z: -200, kind: 'dock' },
  { id: 'frost-camp', name: 'Frost Camp', x: -500, z: -300, kind: 'camp' },
  { id: 'peak-ruin', name: 'Peak Ruin', x: -600, z: -450, kind: 'ruin' },
  { id: 'reed-camp', name: 'Reed Camp', x: -100, z: 400, kind: 'camp' },
  { id: 'marsh-well', name: 'Marsh Well', x: -20, z: 500, kind: 'well' },
  { id: 'reed-gate', name: 'Reed Gate', x: 0, z: 450, kind: 'gate' },
  { id: 'fork-well', name: 'Fork Well', x: 50, z: 100, kind: 'well' },
  { id: 'market-arch', name: 'Market Arch', x: 300, z: 50, kind: 'arch' },
  { id: 'harbor-grove', name: 'Harbor Grove', x: -300, z: 50, kind: 'grove' },
  { id: 'bell-grove', name: 'Bell Grove', x: -50, z: -50, kind: 'grove' },
  { id: 'terrace-arch', name: 'Terrace Arch', x: 100, z: -50, kind: 'arch' },
  { id: 'heights-well', name: 'Heights Well', x: 0, z: -100, kind: 'well' },
  { id: 'quarry-tower', name: 'Quarry Tower', x: 500, z: -200, kind: 'tower' },
  { id: 'frost-grove', name: 'Frost Grove', x: -550, z: -350, kind: 'grove' },
  { id: 'marsh-dock', name: 'Marsh Dock', x: -50, z: 350, kind: 'dock' },
];

export const ROADS = [
  { id: 'r1', name: 'Fork-Market', points: [{x:0,z:118}, {x:25,z:110}, {x:50,z:100}, {x:75,z:95}, {x:100,z:90}, {x:130,z:85}, {x:160,z:80}, {x:190,z:75}, {x:225,z:72}] },
  { id: 'r2', name: 'Fork-Harbor', points: [{x:0,z:118}, {x:-30,z:112}, {x:-60,z:108}, {x:-90,z:105}, {x:-120,z:102}, {x:-150,z:99}, {x:-180,z:96}, {x:-210,z:94}, {x:-235,z:92}] },
  { id: 'r3', name: 'Market-Quarry', points: [{x:225,z:72}, {x:260,z:40}, {x:300,z:0}, {x:350,z:-40}, {x:400,z:-80}, {x:450,z:-130}, {x:500,z:-180}, {x:530,z:-220}, {x:560,z:-260}] },
  { id: 'r4', name: 'Harbor-Frost', points: [{x:-235,z:92}, {x:-220,z:40}, {x:-200,z:0}, {x:-180,z:-30}, {x:-150,z:-50}, {x:-118,z:-58}, {x:-200,z:-120}, {x:-300,z:-200}, {x:-420,z:-300}, {x:-560,z:-380}] },
  { id: 'r5', name: 'Heights-Frost', points: [{x:2,z:-132}, {x:-30,z:-150}, {x:-70,z:-180}, {x:-120,z:-210}, {x:-180,z:-240}, {x:-250,z:-270}, {x:-340,z:-310}, {x:-450,z:-350}, {x:-560,z:-380}] },
  { id: 'r6', name: 'Heights-Quarry', points: [{x:2,z:-132}, {x:30,z:-120}, {x:70,z:-110}, {x:128,z:-80}, {x:200,z:-110}, {x:280,z:-150}, {x:370,z:-190}, {x:470,z:-230}, {x:560,z:-260}] },
  { id: 'r7', name: 'Fork-Reed', points: [{x:0,z:118}, {x:-10,z:160}, {x:-20,z:210}, {x:-30,z:260}, {x:-40,z:320}, {x:-50,z:370}, {x:-60,z:430}] },
  { id: 'r8', name: 'Reed-Market', points: [{x:-60,z:430}, {x:-30,z:380}, {x:0,z:330}, {x:30,z:280}, {x:70,z:230}, {x:110,z:180}, {x:160,z:130}, {x:225,z:72}] },
  { id: 'r9', name: 'Reed-Harbor', points: [{x:-60,z:430}, {x:-80,z:380}, {x:-100,z:330}, {x:-130,z:280}, {x:-160,z:220}, {x:-190,z:160}, {x:-235,z:92}] },
];

const items = ['lantern oil', 'tide charts', 'ember spice', 'paper boats', 'crystal lenses', 'frost herbs', 'reed silk', 'glass beads', 'wind vanes', 'quarry stone'];
const locIds = DISTRICTS.map(d => d.id).concat(MAJOR_LANDMARKS.map(l => l.id));

export const CONTRACTS = Array.from({length: 36}, (_, i) => {
  const from = locIds[i % locIds.length];
  const to = locIds[(i + 4) % locIds.length];
  const stars = 1 + (i % 3);
  return {
    id: `contract-${i + 1}`,
    title: `Delivery #${i + 1}: ${items[i % items.length]}`,
    item: items[i % items.length],
    from,
    to,
    rewardCoins: stars,
    rewardSeconds: 8 + stars * 5,
    stars
  };
});

export const SHARD_COUNT = 90;
export function shardPositions() {
  const list = [];
  const basePoints = [...DISTRICTS, ...POIS, ...MAJOR_LANDMARKS];
  for (let i = 0; i < SHARD_COUNT; i++) {
    const bp = basePoints[i % basePoints.length];
    const angle = (i * 137.5) * (Math.PI / 180);
    const dist = 15 + (i * 7) % 45;
    const x = Math.max(-720, Math.min(720, bp.x + Math.cos(angle) * dist));
    const z = Math.max(-520, Math.min(520, bp.z + Math.sin(angle) * dist));
    list.push({ x: Math.round(x), z: Math.round(z) });
  }
  return list;
}

export const CONTENT_COUNTS = {
  districts: DISTRICTS.length, // 9
  landmarks: MAJOR_LANDMARKS.length + POIS.length, // 8 + 28 = 36
  contracts: CONTRACTS.length, // 36
  vehicles: 3, // target for later tasks
  shards: SHARD_COUNT, // 90
  npcs: 24 // target for later tasks
};

export const LOW_CAUSEWAY_ROUTE = [
  { x: 0, z: 118 }, { x: -18, z: 105 }, { x: -32, z: 82 }, { x: -41, z: 65 },
  { x: -45, z: 52 }, { x: -53, z: 34 }, { x: -69, z: 15 }, { x: -85, z: -8 },
  { x: -98, z: -27 }, { x: -118, z: -58 },
];

export const HIGH_TERRACE_ROUTE = [
  { x: 0, z: 118 }, { x: 20, z: 105 }, { x: 39, z: 83 }, { x: 51, z: 65 },
  { x: 55, z: 52 }, { x: 67, z: 33 }, { x: 84, z: 14 }, { x: 103, z: -5 },
  { x: 119, z: -25 }, { x: 124, z: -52 }, { x: 128, z: -80 },
];

export const PALETTE = {
  sky: 0x243e43, water: 0x087e7b, deepWater: 0x07545a,
  grass: 0x39784b, meadow: 0x9aa84e, sand: 0xc8b77f,
  terrace: 0x777367, path: 0xb98a5a, terracotta: 0xb96f51,
  amber: 0xffbc63, reed: 0x3d3d24,
};
