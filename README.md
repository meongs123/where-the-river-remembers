[![make.fun · best-open-world-game-20261224-0000](https://make.fun/badge/best-open-world-game-20261224-0000.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![rank](https://make.fun/badge/best-open-world-game-20261224-0000/meongs123/where-the-river-remembers/rank.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![reward](https://make.fun/badge/best-open-world-game-20261224-0000/meongs123/where-the-river-remembers/reward.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)

# Where the River Remembers — Causeway Flooded: Low 214m or Terrace 244m, 11 Districts, 48 Landmarks, 4 Vehicles

An open-world journey across a drowned river continent at dusk: chart 11 distinct districts as the tide rises and ebbs, ride skiff, gondola, cart, and horse between shores, and bring five distant lanterns back into view before darkness settles.

**Content:** 11 districts · 48 landmarks (10 major + 38 POI) · 48 contracts · 4 vehicles · 120 memory shards · 32 NPCs · 2080 × 1520 map

When the 60-second tide cycle floods the low causeway, the route turns red and the way forward becomes a choice — hold for the water to ebb, climb the high terrace, or board the river skiff for the next dock. The `M` continent atlas now pairs the full map with a Valley Ledger side panel, and the `B` contract board shows the active route first among 16 readable rows of the 48 delivery contracts, while the four vehicles (horse, skiff, gondola, cart) keep the 11 districts, 48 landmarks, and 120 memory shards reachable on more than one road.

## Goal
Light all 5 shore lanterns before the dusk timer runs out. The run begins with 185 seconds on the dusk clock, and each lantern lit adds +18 seconds (the fifth lantern wins the run). Dusk reaching zero with fewer than five lanterns lit ends the run.

## Open World Systems
- **11 named districts** — explore distinct settlements and landscapes across the continent.
- **48 landmarks** — 10 major landmarks and 38 points of interest (POIs) across the continent with discovery tracking.
- **48 delivery contracts** — open the contract board (`B`) to accept routes shown on the active contract panel and map; delivering a contract awards coins and extra dusk seconds.
- **120 memory shards** — scattered across the continent for exploration and ledger completion.
- **4 vehicles** — **River Skiff** (6 docks along the canal), **Sky Gondola** (Bellwood ⇄ Glass Heights), **Ember Cart** (Ember Market ⇄ Paper Harbor), and **Horse** (stables at Lantern Fork, Ember Market, Paper Harbor, and Sunspire Steppe; `E` mount, `Shift` gallop).
- **32 NPCs** — villagers and guards inhabiting the continent's settlements and routes.
- **Full map & ledger** — press `M` for the 2080 × 1520 continent map (districts, roads, landmarks, active contract route) and `L` for the Valley Ledger (progress, current district, vehicles, achievements).
- **Tide cycle** — a 60-second cycle that floods the low causeway during high water, pushing travelers onto the high terrace or skiff.
- **Tall trees** — towering trees shape the skyline and frame routes through the continent.
- **Trade with Mira** — visit Mira at the Ember Market (`E` when nearby) to spend coins on extra dusk time or a sprint oil boost.

## Controls
- **WASD / Arrow keys** — move
- **Shift** — sprint
- **Space** — jump
- **E / F** — interact / deliver contract / light lantern / board or leave vehicle / talk to Mira
- **M** — full continent map
- **B** — contract board
- **L** — valley ledger
- **N** — mute / unmute sound
- **G** — cycle graphics quality
- **R** — restart run
- **Click** — place a route marker
- **Drag** — orbit the camera
- **Mouse wheel** — zoom
- **C** — reset camera view

## Run locally
From the repository root:

```
node serve.ts
```

Then open the printed `http://localhost:8080` URL in a desktop browser.

## Graphics
Toggle between **Auto / High / Low** with `G` or the corner button: High enables selective bloom and SMAA, while Low disables post-processing for lighter GPUs.

## Assets & Credits
All third-party art is CC0 (public domain); full author, source, and per-file
credits are in [ASSETS.md](ASSETS.md) — Kenney packs (Fantasy Town Kit 2.0,
Pirate Kit 2.1, Nature Kit 2.1) and KayKit Character Pack: Adventurers 1.0,
plus vendored Three.js r160 addons (MIT). Additional assets include ambientCG CC0 textures and procedural textures generated in code.
