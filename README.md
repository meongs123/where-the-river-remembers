[![make.fun · best-open-world-game-20261224-0000](https://make.fun/badge/best-open-world-game-20261224-0000.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![rank](https://make.fun/badge/best-open-world-game-20261224-0000/meongs123/where-the-river-remembers/rank.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![reward](https://make.fun/badge/best-open-world-game-20261224-0000/meongs123/where-the-river-remembers/reward.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)

# Where the River Remembers — 9 districts, 36 landmarks, 36 contracts, 3 vehicles

An open-world journey across a drowned river continent at dusk: chart nine distinct districts as the tide rises and ebbs, ride skiff, gondola, and cart between shores, and bring five distant lanterns back into view before darkness settles.

## Goal
Light all 5 shore lanterns before the dusk timer runs out. The run begins with 150 seconds on the dusk clock, and each lantern lit adds +15 seconds (except the final fifth lantern, which wins the run). Dusk reaching zero with fewer than five lanterns lit ends the run.

## Open World Systems
- **9 named districts** — Lantern Fork, Ember Market, Paper Harbor, Bellwood, Windmill Terraces, Glass Heights, Crystal Quarry, Frostmere Peak, and Reedmarsh.
- **36 landmarks** — 8 major landmarks and 28 points of interest (POIs) across the continent with discovery tracking.
- **36 delivery contracts** — open the contract board (`B`) to accept routes shown on the active contract panel and map; delivering a contract awards coins and extra dusk seconds.
- **90 memory shards** — scattered across the continent for exploration and ledger completion.
- **3 vehicles** — **River Skiff** (6 docks along the canal), **Sky Gondola** (Bellwood ⇄ Glass Heights), and **Ember Cart** (Ember Market ⇄ Paper Harbor).
- **24 NPCs** — villagers and guards inhabiting the continent's settlements and routes.
- **Full map & ledger** — press `M` for the full continent map (districts, roads, landmarks, active contract route) and `L` for the Valley Ledger (progress, current district, vehicles, achievements).
- **Tide cycle** — a 60-second cycle that floods the low causeway during high water, pushing travelers onto the high terrace, bridge, or skiff.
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
