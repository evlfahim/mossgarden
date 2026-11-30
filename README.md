# MossGarden

A browser idle/survival garden: tend plants through visible growth stages, repel pest waves, and survive drought and blight — passive idle play becomes a tense tending loop.

![Desktop screenshot](docs/screenshots/desktop.png)

![Mobile screenshot](docs/screenshots/mobile.png)

## Why MossGarden?

| | MossGarden | Garden-Project | zen-garden-app | ButAa-Grow-A-Garden-Macro | Idle-Garden / grown |
|---|---|---|---|---|---|
| Visible growth stages | ✅ sprout → leaf → bloom → fruit | ❌ | ❌ | ❌ | ❌ |
| Survival pressure (pests, drought, blight) | ✅ | ❌ | ❌ | ❌ | ❌ |
| Speed controls & selling | ✅ | ✅ | ❌ | ❌ | ❌ |
| Save / offline progress / prestige | ✅ | ❌ | ❌ | ❌ | ✅ |
| Headless, embeddable engine | ✅ | ❌ | ❌ | ❌ | ❌ |

In short: squigglesdev/Garden-Project adds enemies, speed controls, selling and survival pressure; JMBeresford/zen-garden-app adds survival stakes and visible growth instead of pure zen accumulation; ko9ma7/ButAa-Grow-A-Garden-Macro goes beyond a Buy-Seeds macro into a full tending loop; jalamb5/Idle-Garden and Username4D/grown add depth, save/prestige and clearer progression. MossGarden combines all of that in one small, dependency-light app.

## Features

- **Visible plant growth** — sprout / leaf / bloom / fruit stages, animated on canvas
- **Idle economy** — currency accrues over time, with offline progress (capped at 8h) and ×1/×2/×3 speed controls
- **Survival pressure** — pest waves, drought and blight drain a vitality meter; tending and clearing pests restore it
- **Upgrades & expansion** — growth, income and vitality upgrades; unlock more plots
- **Selling & prestige** — sell plants (with confirmation), prestige for a permanent income boost
- **Save/load** — timestamped localStorage snapshots, auto-saved every 5s and on tab close
- **Touch & mouse** — click/tap plots, optional SFX behind an interface
- **Headless core** — `src/engine/` is pure TypeScript with no DOM/canvas imports

## Install & run

```bash
npm install
npm run dev      # dev server
npm run build    # typecheck + production build
npm run preview  # preview the production build
```

## Tests

```bash
npm test         # Vitest suite (unit, controls, renderer, save, SFX, integration)
```

## How it works

- `src/engine/` — pure game logic: types, `tick`, economy, save/load (no DOM)
- `src/ui/` — canvas renderer, SFX, DOM controls (subscribe to engine state)
- `src/main.ts` — wires engine + renderer + controls together
- `test/` — Vitest unit, control, renderer, save, SFX and integration tests

## How to play

- Click a plot to plant a sunflower (costs 10🪙), tend it (clears pests), sell it, or unlock a locked plot. Planting with insufficient currency is rejected with an error event and a disabled button.
- Watch the vitality meter: pests, drought and blight drain it; tending and clearing pests restore it.
- Buy upgrades (growth, income, vitality), cycle speed (×1/×2/×3), pause, and prestige for a permanent income boost.
- Progress auto-saves to localStorage every 5s and on tab close; offline progress is applied on return (capped at 8h).

## Plugin embedding

The engine is framework-free and headless-friendly. Import from `src/engine` (or the package root):

```ts
import {
  createGame, tick, snapshot, restore,
  plantAt, tendPlot, tendAll, sellPlant, buyUpgrade, unlockPlot,
  prestigeReset, setSpeed, togglePause,
  saveGame, loadGame, applyOfflineProgress,
} from './src/engine';

let state = createGame(42);           // deterministic seed
state = tick(state, 0.016);           // advance the simulation
const json = snapshot(state);         // serialize
const restored = restore(json);       // bring it back

// persistence
saveGame(state, localStorage);
const loaded = loadGame(localStorage);
if (loaded) applyOfflineProgress(loaded.state, loaded.offlineSeconds);
```

A host can embed the canvas (see `src/ui/renderer.ts`) or drive the engine headlessly — no DOM required. `createGame(seed)` gives deterministic runs; `tick(state, dt)` is pure with respect to the passed state (it mutates and returns the same object for convenience).

## Roadmap

- More plant kinds and growth-stage visuals
- Additional pest types and wave patterns
- More upgrades and prestige tiers
- Achievements / milestones
- Plugin packaging (npm module + host-embed docs)

## License

Private / unlicensed.
