// Compact valley layout around a readable two-route fork.
export const WORLD_BOUNDS = { minX: -450, maxX: 450, minZ: -300, maxZ: 300 };
export const SPAWN = { x: 0, z: 118 };
export const LANDMARKS = [
  { id: 'bell-tower', name: 'Sunken Bell Tower', x: -118, z: -58, color: 0xffbd68 },
  { id: 'windmill', name: 'Windmill Terraces', x: 128, z: -80, color: 0xf4cb76 },
  { id: 'observatory', name: 'Glass Observatory', x: 2, z: -132, color: 0x9ce4d7 },
  { id: 'paper-harbor', name: 'Harbor of Paper Boats', x: -235, z: 92, color: 0xff9d70 },
  { id: 'ember-market', name: 'Ember Market', x: 225, z: 72, color: 0xffaa62 },
];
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
