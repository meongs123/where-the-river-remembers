[![make.fun · best-open-world-game-20261224-0000](https://make.fun/badge/best-open-world-game-20261224-0000.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![rank](https://make.fun/badge/best-open-world-game-20261224-0000/meongs123/where-the-river-remembers/rank.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![reward](https://make.fun/badge/best-open-world-game-20261224-0000/meongs123/where-the-river-remembers/reward.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)

# Where the River Remembers — Beat the Tide, Light Five Shores

A quiet journey through a drowned valley at dusk: follow old routes as the river breathes with the tide, choose when to cross, and bring five distant shores back into view by tending their lanterns.

## Goal
Light all five shore lanterns before the dusk timer runs out. Five of five wins; dusk at zero with fewer than five lit loses the run.

## Controls
- **WASD / Arrow keys** — move
- **Space** — jump
- **Shift** — sprint
- **E / F** — interact / board or leave the skiff
- **Talk to Mira** — open the trade panel at the Ember Market (E/F while near her)
- **M** — mute / unmute sound
- **G** — cycle graphics quality (Auto / High / Low)
- **Click** — place a route marker where you aim to travel
- **R** — restart the run

## Run locally
From the repository root:

```
node serve.ts
```

Then open the printed `http://localhost:8080` URL in a desktop browser.

## Systems
- **Dusk timer** — starts at 90 seconds. Each lantern lit adds +12 seconds (except after the fifth and final lantern).
- **Tide cycle** — a 60-second loop. The causeway is fully flooded from 18 s to 38 s of each cycle, when the low route is closed and you must use the high terrace, the bridge, or the skiff.
- **Lantern delivery** — the five lanterns may be lit in any order; the two nearest unlit lanterns are shown as NEXT / THEN.
- **Skiff** — crosses the canal lane between six dock rings; riding speed is 58 units/s, lane clamped to ±6.
- **Villagers** — ten NPCs wander the ember market and paper harbor, including two Ember Watch guards at the market gateway.
- **Graphics** — Auto/High/Low quality toggle; High adds selective bloom + SMAA, Low disables post-processing for weaker GPUs. Procedural PBR canvas textures (flagstone, marble, bark, leaf cutouts) dress the market gateway, banners, sky gondola and vines; ambientCG CC0 ground textures under the terrain.

## Assets & Credits
All third-party art is CC0 (public domain); full author, source, and per-file
credits are in [ASSETS.md](ASSETS.md) — Kenney packs (Fantasy Town Kit 2.0,
Pirate Kit 2.1, Nature Kit 2.1) and KayKit Character Pack: Adventurers 1.0,
plus vendored Three.js r160 addons (MIT). Additional assets include ambientCG CC0 textures and procedural textures generated in code.
