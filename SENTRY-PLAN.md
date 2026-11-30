# MossGarden

> A browser idle/survival garden where visible plant growth, pest waves, and drought/blight pressure turn passive idle play into a tense tending loop.

Task: MossGarden: browser idle/survival where you tend a garden and repel pests; better than generic idle games by adding survival pressure and visible growth #game #web _(idea from Jarvis)_

## Why it is better than what exists
- squigglesdev/Garden-Project: adds enemies, speed controls, selling, and survival pressure it lists as missing
- JMBeresford/zen-garden-app: adds survival stakes and visible growth instead of pure zen accumulation
- ko9ma7/ButAa-Grow-A-Garden-Macro: goes beyond a Buy-Seeds macro into a full tending loop
- jalamb5/Idle-Garden and Username4D/grown: adds depth, save/prestige, and clearer progression

## Features
- Visible plant growth stages (sprout/leaf/bloom/fruit) with animated canvas rendering
- Idle tick economy with offline progress and speed controls
- Survival pressure: pest waves, drought, blight, and a health/vitality meter
- Upgrades, garden expansion, selling plants, and prestige reset
- Local save/load via localStorage with timestamped snapshots
- Touch and mouse support, optional SFX, and a headless core engine

## Stack
Vite + TypeScript + Canvas/DOM, Vitest for tests, no paid services; core logic in a framework-free engine module

## Becoming a plugin
Keep src/engine/ pure TypeScript with no DOM/canvas imports; UI subscribes to engine state and renders it. Wrap as a plugin by exporting createGame(seed), tick(state, dt), and snapshot/restore functions; a host can embed the canvas or call the engine headlessly.

## Steps
- [x] 1. Scaffold Vite+TypeScript app and Vitest; add npm test and npm run dev; verify a failing-then-passing smoke test
- [x] 2. Define core types (Plant, Plot, Pest, Upgrade, GameState) and a pure tick(state, dt) in src/engine
- [x] 3. Implement growth stages and idle currency accrual with deterministic tests
- [x] 4. Add pest waves and drought/blight events with vitality loss and recovery
- [x] 5. Add upgrades, expansion, selling, and prestige reset with economy tests
- [x] 6. Build canvas renderer for plots, growth stages, pests, and vitality meter
- [x] 7. Add UI controls: plant, tend, sell, speed toggle, pause, and prestige
- [x] 8. Implement localStorage save/load with timestamped snapshots and offline progress
- [x] 9. Add touch/mouse input and optional SFX hooks behind an interface
- [x] 10. Write integration tests for a full idle session and survival loss/recovery
- [x] 11. Polish README: how to run, how to test, how to embed as a plugin, and roadmap
- [x] 12. Final check: npm test, npm run build, and a manual browser smoke pass
- [x] 13. Add a plant cost in plantAt() and reject/no-op with feedback when currency is insufficient
- [x] 14. Add a sell confirmation (or a tend/sell toggle) before selling a planted plot, and show error feedback for failed actions
- [x] 15. Fix prestigeReset to reset rngState/nextId/time and keep or re-apply vitality upgrade bonuses, and use a distinct event type for upgrade purchases
- [x] 16. Fix main.ts welcome-back event to use a distinct event type instead of 'plant'
