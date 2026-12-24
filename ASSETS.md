# Asset Provenance & License Notes

All third-party art and code assets used by this game are documented here with author,
source, license, and per-file purpose. Every item is free to use in commercial and
non-commercial projects with **no attribution required** (CC0 / MIT), though we credit
the authors out of respect.

- Date checked: **2026-12-24**
- All model files are glTF **binary (GLB)**. Kenney packs reference a single shared
  external texture `Textures/colormap.png` relative to each GLB, which is co-located in
  `game/assets/<pack>/Textures/`.

---

## 1. Kenney — Fantasy Town Kit 2.0

- **Author:** Kenney (Kenney.nl / Kenney Assets)
- **Source page:** https://opengameart.org/content/fantasy-town-kit
- **License:** CC0 1.0 Universal Public Domain Dedication — license recorded here in
  ASSETS.md (no separate license file is shipped in `game/assets/`)
- **Texture:** `game/assets/fantasy/Textures/colormap.png` (shared atlas referenced by
  every fantasy GLB via relative `Textures/colormap.png`).

Files copied to `game/assets/fantasy/` and their intended use:

| File | Use |
|------|-----|
| `windmill.glb` | Landmark / town point-of-interest |
| `stall.glb`, `stall-green.glb`, `stall-red.glb` | Market stalls — NPC vendor stands |
| `lantern.glb` | Street lighting / decoration |
| `fence.glb`, `fence-gate.glb` | Boundary walls, pens, corral |
| `cart.glb` | Prop — market/delivery cart |
| `banner-red.glb`, `banner-green.glb` | Town banners / signage |
| `overhang.glb` | Building awnings / shop fronts |
| `planks.glb` | Wood floors / walkway |
| `hedge.glb` | Vegetation / garden trim |
| `tree.glb`, `tree-high-round.glb` | Trees / vegetation |
| `rock-large.glb` | Rock / terrain feature |
| `fountain-center.glb` | Landmark — town square fountain |
| `wall.glb` | House set — plain wall |
| `wall-window-small.glb` | House set — wall with window |
| `wall-door.glb` | House set — wall with doorway/door |
| `roof.glb` | House set — roof |

**House set note:** The fantasy pack has no single "wall-window" or roof-with-chimney
asset; the closest available variants are `wall-window-small.glb` (window) and a plain
`roof.glb` (no chimney variant exists in the pack). These were chosen as the nearest
match for a plain-wall / window-wall / doorway-wall / roof house kit.

---

## 2. Kenney — Pirate Kit 2.1

- **Author:** Kenney (Kenney.nl / Kenney Assets)
- **Source page:** https://opengameart.org/content/pirate-kit
- **License:** CC0 1.0 Universal Public Domain Dedication — license recorded here in
  ASSETS.md (no separate license file is shipped in `game/assets/`)
- **Texture:** `game/assets/pirate/Textures/colormap.png` (shared atlas referenced by
  every pirate GLB via relative `Textures/colormap.png`).

Files copied to `game/assets/pirate/` and their intended use:

| File | Use |
|------|-----|
| `tower-complete-large.glb` | Landmark — large watchtower / fort |
| `tower-complete-small.glb` | Landmark — small watchtower / fort |
| `structure.glb` | Generic building / structure |
| `boat-row-large.glb` | Boat — large rowboat (player/NPC watercraft) |
| `boat-row-small.glb` | Boat — small rowboat |
| `structure-platform-dock.glb` | Dock / pier platform |
| `crate.glb` | Prop — cargo crate |
| `barrel.glb` | Prop — barrel |
| `chest.glb` | Prop / loot — treasure chest |
| `bottle.glb` | Prop — bottle (flask / item) |
| `rocks-a.glb`, `rocks-b.glb`, `rocks-c.glb` | Rocks / shoreline terrain features |
| `grass-patch.glb` | Vegetation / ground cover |
| `mast.glb` | Boat / ship mast |
| `flag.glb` | Ship / pole flag |

---

## 3. Kenney — Nature Kit 2.1

- **Author:** Kenney (Kenney.nl / Kenney Assets)
- **Source page:** https://opengameart.org/content/nature-kit
- **License:** CC0 1.0 Universal Public Domain Dedication — license recorded here in
  ASSETS.md (no separate license file is shipped in `game/assets/`)

Files copied to `game/assets/nature/` (GLTF format) and their intended use:

| File | Use |
|------|-----|
| `tree_default.glb` | Tree / vegetation |
| `tree_oak.glb` | Tree (oak) / vegetation |
| `tree_tall.glb` | Tall tree / vegetation |
| `tree_pineTallA_detailed.glb` | Tall detailed pine / forest |
| `tree_pineRoundA.glb` | Round pine / forest |
| `plant_bush.glb` | Bush / vegetation |
| `plant_bushLarge.glb` | Large bush / vegetation |
| `grass_large.glb` | Grass / ground cover |
| `flower_redA.glb` | Flower / vegetation |
| `flower_yellowA.glb` | Flower / vegetation |
| `mushroom_red.glb` | Mushroom / forest detail |
| `rock_largeA.glb` | Rock / terrain |
| `stone_largeA.glb` | Stone / terrain |
| `sign.glb` | Signpost / waypoint marker |
| `canoe.glb` | Boat — canoe (watercraft) |
| `stump_round.glb` | Tree stump / forest floor |
| `log.glb` | Log / forest floor prop |
| `bridge_center_wood.glb` | Bridge — wood center span |
| `bridge_side_wood.glb` | Bridge — wood side span |

**Bridge note:** The nature pack has many bridge variants; the plain **wood** bridge
center + side pieces (`bridge_center_wood`, `bridge_side_wood`) were selected for
assembling a simple wooden bridge.

---

## 4. KayKit — Character Pack: Adventurers (1.0)

- **Author:** Kay Lousberg (KayKit)
- **Source page:** https://github.com/KayKit-Game-Assets/KayKit-Character-Pack-Adventures-1.0
  (also https://kaylousberg.itch.io/kaykit-adventurers)
- **License:** CC0 1.0 Universal Public Domain Dedication — license recorded here in
  ASSETS.md (no separate license file is shipped in `game/assets/`)
- **Download base (raw, pinned commit):**
  `https://raw.githubusercontent.com/KayKit-Game-Assets/KayKit-Character-Pack-Adventures-1.0/672074b73ba276876a19e8816ecdc5241817ab47/addons/kaykit_character_pack_adventures/Characters/gltf/`

Files copied to `game/assets/characters/` and their intended use:

| File | Use |
|------|-----|
| `Rogue_Hooded.glb` | Character — rogue (hooded) — **courier / player** |
| `Mage.glb` | Character — mage — NPC / party |
| `Barbarian.glb` | Character — barbarian — NPC / party |

Each KayKit GLB is a rigged, skinned character with a full animation library.
`Rogue_Hooded.glb` carries **76 named animation clips** (melee/ranged attacks for
1H/2H/dualwield, aiming, reloading, blocks, dodges, deaths, idle, interact, jump, run,
walk, sit, etc.). Bone/node names relevant to attaching a hand-held prop (e.g. a
lantern) include: `hand.l`, `hand.r`, `lowerarm.l`, `lowerarm.r`, `upperarm.l`,
`upperarm.r`, `head`, `spine`, plus slots `handslot.l`, `handslot.r`, IK targets
`handIK.l`, `handIK.r`, and named limbs `Rogue_ArmLeft`, `Rogue_ArmRight`,
`Rogue_Head_Hooded`.

---

## 5. Three.js r160 — Vendored Addons (MIT)

Three.js is released under the **MIT** license. The following addons are vendored
locally from the official r160 release (npm `three@0.160.0`, via unpkg) so the game has
no runtime CDN dependency:

- **Source / download (unpkg, MIT):**
  - `https://unpkg.com/three@0.160.0/examples/jsm/loaders/GLTFLoader.js`
  - `https://unpkg.com/three@0.160.0/examples/jsm/utils/BufferGeometryUtils.js`
  - `https://unpkg.com/three@0.160.0/examples/jsm/utils/SkeletonUtils.js`

Vendored files and their use:

| File | Use |
|------|-----|
| `game/vendor/addons/loaders/GLTFLoader.min.js` | Loads all GLB assets (buildings, props, characters) |
| `game/vendor/addons/utils/BufferGeometryUtils.min.js` | Geometry helpers used by the GLTF loader |
| `game/vendor/addons/utils/SkeletonUtils.min.js` | Skeleton cloning for instanced/animated characters |

**Import verification (r160):**
- `GLTFLoader.min.js` imports from `'three'` (multiline `import { … } from 'three';`
  closing on `} from 'three';`) and `import { toTrianglesDrawMode } from
  '../utils/BufferGeometryUtils.min.js';`
- `BufferGeometryUtils.min.js` and `SkeletonUtils.min.js` both import from `'three'`.

> Note: these addon modules use ES-module `import { … } from 'three'` — the game must
> resolve the bare specifier `three` (via import map / bundler) and keep the relative
> `../utils/…` paths intact, as vendored here.

---

## Summary of licenses

| Pack / asset | Author | License | License file in repo |
|--------------|--------|---------|----------------------|
| Fantasy Town Kit 2.0 | Kenney | CC0 1.0 | recorded here (CC0) |
| Pirate Kit 2.1 | Kenney | CC0 1.0 | recorded here (CC0) |
| Nature Kit 2.1 | Kenney | CC0 1.0 | recorded here (CC0) |
| KayKit Adventurers 1.0 | Kay Lousberg | CC0 1.0 | recorded here (CC0) |
| Three.js r160 addons | three.js authors | MIT | vendored under `game/vendor/addons/` |

All of the above may be used in this game without attribution; credits above are
voluntary.
