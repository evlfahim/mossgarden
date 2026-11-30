# MossGarden

A browser idle/survival garden: tend plants through visible growth stages, repel pest waves, and survive drought and blight. Passive idle play becomes a tense tending loop.

## Stack

Vite + TypeScript + Canvas/DOM, Vitest for tests. Core logic lives in `src/engine/` — pure TypeScript with no DOM/canvas imports, so it can run headlessly or be embedded as a plugin.

## Commands

- `npm install` — install dependencies
- `npm run dev` — start the dev server
- `npm test` — run the Vitest suite
- `npm run build` — typecheck + production build
- `npm run preview` — preview the production build

## Layout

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
