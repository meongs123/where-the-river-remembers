# Where the River Remembers — Beat the Tide, Light Five Shores

A quiet journey through a drowned valley at dusk: follow old routes as the river breathes with the tide, choose when to cross, and bring five distant shores back into view by tending their lanterns.

## Goal
Light all five shore lanterns before the dusk timer runs out. Five of five wins; dusk at zero with fewer than five lit loses the run.

## Controls
- **WASD / Arrow keys** — move
- **Shift** — sprint
- **E** — interact / board or leave the skiff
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
- **Villagers** — eight market and harbor NPCs wander the ember market and paper harbor.
