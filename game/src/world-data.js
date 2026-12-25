// Expanded continent world data & layouts (stage 8: 2080x1520 open world).
export const WORLD_BOUNDS = { minX: -1040, maxX: 1040, minZ: -760, maxZ: 760 };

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
  { id: 'crystal-quarry', name: 'Crystal Quarry', x: 820, z: -380, radius: 260, color: 0x9fe8ff, biome: 'quarry' },
  { id: 'frostmere-peak', name: 'Frostmere Peak', x: -820, z: -540, radius: 270, color: 0xdff2ff, biome: 'snow' },
  { id: 'reedmarsh', name: 'Reedmarsh', x: -90, z: 620, radius: 260, color: 0x3d3d24, biome: 'marsh' },
  { id: 'sunspire-steppe', name: 'Sunspire Steppe', x: 780, z: 430, radius: 260, color: 0xe0a458, biome: 'steppe' },
  { id: 'pearlwater-lagoon', name: 'Pearlwater Lagoon', x: -800, z: 380, radius: 260, color: 0x7fd4c9, biome: 'lagoon' },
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
  { id: 'crystal-spire', name: 'Crystal Spire', x: 820, z: -380, color: 0x9fe8ff },
  { id: 'frostmere-shrine', name: 'Frostmere Shrine', x: -820, z: -540, color: 0xdff2ff },
  { id: 'reedmarsh-gate', name: 'Reedmarsh Gate', x: -90, z: 620, color: 0xa8e063 },
  { id: 'sunspire-monolith', name: 'Sunspire Monolith', x: 780, z: 430, color: 0xffc46b },
  { id: 'pearlwater-beacon', name: 'Pearlwater Beacon', x: -800, z: 380, color: 0xbfefff },
];

export const POIS = [
  { id: 'moth-shrine', name: 'Moth Shrine', x: 10, z: 200, kind: 'shrine' },
  { id: 'old-toll-arch', name: 'Old Toll Arch', x: 100, z: 150, kind: 'arch' },
  { id: 'ember-camp', name: 'Ember Camp', x: 300, z: 100, kind: 'camp' },
  { id: 'market-well', name: 'Market Well', x: 160, z: 20, kind: 'well' },
  { id: 'dock-north', name: 'North Dock', x: -200, z: 200, kind: 'dock' },
  { id: 'harbor-ruin', name: 'Harbor Ruin', x: -380, z: 140, kind: 'ruin' },
  { id: 'bell-tower-gate', name: 'Bell Tower Gate', x: -180, z: -120, kind: 'gate' },
  { id: 'forest-grove', name: 'Forest Grove', x: -200, z: -50, kind: 'grove' },
  { id: 'windmill-falls', name: 'Windmill Falls', x: 200, z: -100, kind: 'falls' },
  { id: 'terrace-tower', name: 'Terrace Tower', x: 150, z: -150, kind: 'tower' },
  { id: 'glass-arch', name: 'Glass Arch', x: 50, z: -200, kind: 'arch' },
  { id: 'heights-shrine', name: 'Heights Shrine', x: -50, z: -200, kind: 'shrine' },
  { id: 'crystal-well', name: 'Crystal Well', x: 880, z: -300, kind: 'well' },
  { id: 'quarry-dock', name: 'Quarry Dock', x: 940, z: -240, kind: 'dock' },
  { id: 'quarry-tower', name: 'Quarry Tower', x: 740, z: -440, kind: 'tower' },
  { id: 'frost-camp', name: 'Frost Camp', x: -760, z: -450, kind: 'camp' },
  { id: 'peak-ruin', name: 'Peak Ruin', x: -880, z: -430, kind: 'ruin' },
  { id: 'frost-grove', name: 'Frost Grove', x: -920, z: -420, kind: 'grove' },
  { id: 'reed-camp', name: 'Reed Camp', x: -230, z: 700, kind: 'camp' },
  { id: 'marsh-well', name: 'Marsh Well', x: 60, z: 700, kind: 'well' },
  { id: 'reed-gate', name: 'Reed Gate', x: 40, z: 560, kind: 'gate' },
  { id: 'marsh-dock', name: 'Marsh Dock', x: -160, z: 580, kind: 'dock' },
  { id: 'fork-well', name: 'Fork Well', x: 70, z: 180, kind: 'well' },
  { id: 'market-arch', name: 'Market Arch', x: 300, z: 10, kind: 'arch' },
  { id: 'harbor-grove', name: 'Harbor Grove', x: -300, z: 130, kind: 'grove' },
  { id: 'bell-grove', name: 'Bell Grove', x: -20, z: -30, kind: 'grove' },
  { id: 'terrace-arch', name: 'Terrace Arch', x: 40, z: -60, kind: 'arch' },
  { id: 'heights-well', name: 'Heights Well', x: 60, z: -40, kind: 'well' },
  // stage 8: new POIs in the steppe, lagoon, and the open field between core and outer districts
  { id: 'steppe-shrine', name: 'Steppe Shrine', x: 620, z: 520, kind: 'shrine' },
  { id: 'lagoon-dock', name: 'Lagoon Dock', x: -620, z: 430, kind: 'dock' },
  { id: 'long-road-camp', name: 'Long Road Camp', x: 240, z: 560, kind: 'camp' },
  { id: 'pinewatch-tower', name: 'Pinewatch Tower', x: -420, z: -180, kind: 'tower' },
  { id: 'amber-grove', name: 'Amber Grove', x: 400, z: 300, kind: 'grove' },
  { id: 'riverwatch-stairs', name: 'Riverwatch Stairs', x: -80, z: 330, kind: 'shrine' },
  { id: 'lagoon-grove', name: 'Lagoon Grove', x: -880, z: 500, kind: 'grove' },
  { id: 'steppe-camp', name: 'Steppe Camp', x: 860, z: 280, kind: 'camp' },
  { id: 'quarry-arch', name: 'Quarry Arch', x: 620, z: -120, kind: 'arch' },
  { id: 'frost-terrace', name: 'Frost Terrace', x: -540, z: -620, kind: 'tower' },
];

export const ROADS = [
  { id: 'r1', name: 'Fork-Market', points: [{x:0,z:118}, {x:25,z:110}, {x:50,z:100}, {x:75,z:95}, {x:100,z:90}, {x:130,z:85}, {x:160,z:80}, {x:190,z:75}, {x:225,z:72}] },
  { id: 'r2', name: 'Fork-Harbor', points: [{x:0,z:118}, {x:-30,z:112}, {x:-60,z:108}, {x:-90,z:105}, {x:-120,z:102}, {x:-150,z:99}, {x:-180,z:96}, {x:-210,z:94}, {x:-235,z:92}] },
  { id: 'r3', name: 'Market-Quarry', points: [{x:225,z:72}, {x:232,z:100}, {x:270,z:180}, {x:330,z:230}, {x:400,z:255}, {x:560,z:170}, {x:650,z:100}, {x:730,z:20}, {x:672,z:-160}, {x:672,z:-330}, {x:760,z:-365}, {x:820,z:-380}] },
  { id: 'r4', name: 'Harbor-Frost', points: [{x:-235,z:92}, {x:-220,z:40}, {x:-200,z:0}, {x:-180,z:-30}, {x:-150,z:-50}, {x:-118,z:-58}, {x:-200,z:-120}, {x:-300,z:-200}, {x:-450,z:-280}, {x:-580,z:-350}, {x:-700,z:-440}, {x:-820,z:-540}] },
  { id: 'r5', name: 'Heights-Frost', points: [{x:2,z:-132}, {x:-30,z:-150}, {x:-70,z:-180}, {x:-120,z:-210}, {x:-180,z:-240}, {x:-250,z:-270}, {x:-340,z:-310}, {x:-450,z:-350}, {x:-580,z:-430}, {x:-700,z:-490}, {x:-820,z:-540}] },
  { id: 'r6', name: 'Heights-Quarry', points: [{x:2,z:-132}, {x:30,z:-120}, {x:70,z:-110}, {x:128,z:-80}, {x:200,z:-110}, {x:280,z:-150}, {x:370,z:-190}, {x:470,z:-230}, {x:580,z:-280}, {x:700,z:-330}, {x:820,z:-380}] },
  { id: 'r7', name: 'Fork-Reed', points: [{x:0,z:118}, {x:-10,z:160}, {x:-20,z:210}, {x:-30,z:260}, {x:-40,z:320}, {x:-50,z:380}, {x:-60,z:450}, {x:-70,z:520}, {x:-80,z:570}, {x:-90,z:620}] },
  { id: 'r8', name: 'Reed-Market', points: [{x:-90,z:620}, {x:-50,z:560}, {x:0,z:480}, {x:40,z:400}, {x:80,z:320}, {x:120,z:240}, {x:160,z:160}, {x:210,z:140}, {x:235,z:105}, {x:225,z:72}] },
  { id: 'r9', name: 'Reed-Harbor', points: [{x:-90,z:620}, {x:-100,z:560}, {x:-110,z:480}, {x:-120,z:435}, {x:-130,z:390}, {x:-160,z:300}, {x:-190,z:210}, {x:-235,z:92}] },
  { id: 'r10', name: 'Reed-Steppe', points: [{x:-90,z:620}, {x:30,z:610}, {x:150,z:580}, {x:270,z:540}, {x:390,z:500}, {x:510,z:470}, {x:650,z:445}, {x:780,z:430}] },
  { id: 'r11', name: 'Market-Steppe', points: [{x:225,z:72}, {x:235,z:130}, {x:280,z:170}, {x:340,z:270}, {x:430,z:350}, {x:530,z:400}, {x:660,z:430}, {x:780,z:430}] },
  { id: 'r12', name: 'Steppe-Quarry', points: [{x:780,z:430}, {x:800,z:320}, {x:760,z:180}, {x:700,z:60}, {x:700,z:-120}, {x:700,z:-250}, {x:720,z:-330}, {x:780,z:-370}, {x:820,z:-380}] },
  { id: 'r13', name: 'Harbor-Lagoon', points: [{x:-235,z:92}, {x:-330,z:150}, {x:-430,z:210}, {x:-530,z:270}, {x:-580,z:300}, {x:-630,z:320}, {x:-720,z:350}, {x:-800,z:380}] },
  { id: 'r14', name: 'Lagoon-Reed', points: [{x:-800,z:380}, {x:-700,z:430}, {x:-580,z:480}, {x:-460,z:520}, {x:-340,z:555}, {x:-230,z:585}, {x:-160,z:605}, {x:-90,z:620}] },
  { id: 'r15', name: 'Lagoon-Frost', points: [{x:-800,z:380}, {x:-860,z:300}, {x:-920,z:180}, {x:-840,z:95}, {x:-775,z:90}, {x:-740,z:90}, {x:-704,z:90}, {x:-700,z:30}, {x:-700,z:-120}, {x:-700,z:-260}, {x:-740,z:-400}, {x:-820,z:-540}] },
  { id: 'r16', name: 'Steppe-Lagoon', points: [{x:780,z:430}, {x:600,z:530}, {x:400,z:600}, {x:200,z:650}, {x:0,z:680}, {x:-200,z:660}, {x:-420,z:610}, {x:-620,z:540}, {x:-760,z:460}, {x:-800,z:380}] },
];

const items = ['lantern oil', 'tide charts', 'ember spice', 'paper boats', 'crystal lenses', 'frost herbs', 'reed silk', 'glass beads', 'wind vanes', 'quarry stone', 'steppe grain', 'lagoon pearls', 'marsh reeds'];
export const locationIds = DISTRICTS.map(d => d.id).concat(MAJOR_LANDMARKS.map(l => l.id));
const locPoint = Object.fromEntries([...DISTRICTS, ...MAJOR_LANDMARKS].map(l => [l.id, l]));
export function locationDistance(aId, bId) {
  const a = locPoint[aId], b = locPoint[bId];
  return Math.round(Math.hypot(a.x - b.x, a.z - b.z));
}

// 48 delivery contracts, same shape as before; rewardSeconds scales with route distance (10-35),
// stars 1-3 by distance band. Deterministic (fixed cycle over the 21 location ids).
export const CONTRACTS = Array.from({ length: 48 }, (_, i) => {
  const from = locationIds[i % locationIds.length];
  const to = locationIds[(i + 4) % locationIds.length];
  const dist = locationDistance(from, to);
  const stars = dist > 1200 ? 3 : dist > 640 ? 2 : 1;
  return {
    id: `contract-${i + 1}`,
    title: `Delivery #${i + 1}: ${items[i % items.length]}`,
    item: items[i % items.length],
    from,
    to,
    rewardCoins: stars,
    rewardSeconds: Math.max(10, Math.min(35, 10 + Math.round(dist / 55))),
    stars
  };
});

export const SHARD_COUNT = 120;
export function shardPositions() {
  const list = [];
  const basePoints = [...DISTRICTS, ...MAJOR_LANDMARKS, ...POIS];
  for (const r of ROADS) {
    for (const p of r.points) {
      if (!basePoints.some(bp => Math.hypot(bp.x - p.x, bp.z - p.z) < 18)) basePoints.push({ x: p.x, z: p.z });
    }
  }
  for (let i = 0; i < SHARD_COUNT; i++) {
    const bp = basePoints[i % basePoints.length];
    const angle = (i * 137.5) * (Math.PI / 180);
    const dist = 15 + (i * 7) % 55;
    const x = Math.max(-1000, Math.min(1000, bp.x + Math.cos(angle) * dist)); // 40 inside bounds
    const z = Math.max(-720, Math.min(720, bp.z + Math.sin(angle) * dist));
    list.push({ x: Math.round(x), z: Math.round(z) });
  }
  return list;
}

export const CONTENT_COUNTS = {
  districts: DISTRICTS.length, // 11
  landmarks: MAJOR_LANDMARKS.length + POIS.length, // 10 + 38 = 48
  contracts: CONTRACTS.length, // 48
  vehicles: 3, // target for later tasks
  shards: SHARD_COUNT, // 120
  npcs: 32 // target for later tasks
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
