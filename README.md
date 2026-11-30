# MossGarden

A browser idle/survival garden: tend plants, repel pests, survive drought and blight.

## Stack
Vite + TypeScript + Canvas/DOM, Vitest for tests. Core logic lives in `src/engine/` (pure TypeScript, no DOM).

## Commands
- `npm install` — install dependencies
- `npm run dev` — start dev server
- `npm test` — run Vitest suite
- `npm run build` — typecheck + production build

## Layout
- `src/engine/` — pure game logic (types, tick, economy)
- `src/ui/` — canvas renderer and DOM controls (subscribes to engine state)
- `test/` — Vitest tests

## Plugin embedding
The engine is framework-free: `createGame(seed)`, `tick(state, dt)`, and snapshot/restore functions will be exported from `src/engine` so a host can embed the canvas or drive the engine headlessly.
