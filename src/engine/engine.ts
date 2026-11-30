import type { GameState, GameEvent, Plot, Plant, Pest, GrowthStage } from './types';
import { GROWTH_STAGES, DEFAULT_CONFIG } from './types';
import type { EngineConfig } from './types';

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function randFrom(state: GameState): () => number {
  // deterministic per-call randomness derived from state.rngState
  const r = mulberry32(state.rngState);
  // advance rngState deterministically
  state.rngState = (state.rngState + 1) >>> 0;
  return r;
}

export function createGame(seed = 1, config: EngineConfig = DEFAULT_CONFIG): GameState {
  const plots: Plot[] = [];
  for (let i = 0; i < config.plotCount; i++) {
    plots.push({ index: i, unlocked: i < 2, plant: null });
  }
  return {
    time: 0,
    currency: 0,
    vitality: config.maxVitality,
    maxVitality: config.maxVitality,
    plots,
    pests: [],
    upgrades: [],
    speed: 1,
    paused: false,
    prestige: 0,
    rngState: seed >>> 0,
    nextId: 1,
    lastSpawn: 0,
    events: [],
  };
}

function pushEvent(state: GameState, type: GameEvent['type'], message: string) {
  state.events.push({ type, time: state.time, message });
  if (state.events.length > 50) state.events.splice(0, state.events.length - 50);
}

export function plantAt(state: GameState, plotIndex: number, kind = 'sunflower'): boolean {
  const plot = state.plots[plotIndex];
  if (!plot || !plot.unlocked || plot.plant) return false;
  const plant: Plant = { id: state.nextId++, kind, stage: 'sprout', growth: 0, plantedAt: state.time };
  plot.plant = plant;
  pushEvent(state, 'plant', `Planted ${kind} in plot ${plotIndex + 1}`);
  return true;
}

const STAGE_DURATION = 8; // seconds per stage at speed 1

// idle currency per second per plant, by growth stage
export const STAGE_INCOME: Record<GrowthStage, number> = {
  sprout: 0.1,
  leaf: 0.3,
  bloom: 0.6,
  fruit: 1.0,
};

export function tick(state: GameState, dt: number): GameState {
  if (state.paused) return state;
  const scaled = dt * state.speed;
  state.time += scaled;

  // growth
  for (const plot of state.plots) {
    const p = plot.plant;
    if (!p) continue;
    p.growth += scaled / STAGE_DURATION;
    if (p.growth >= 1) {
      const idx = GROWTH_STAGES.indexOf(p.stage);
      if (idx < GROWTH_STAGES.length - 1) {
        p.stage = GROWTH_STAGES[idx + 1] as GrowthStage;
        p.growth = 0;
        pushEvent(state, 'stage', `${p.kind} reached ${p.stage}`);
      } else {
        p.growth = 1; // fruit, stays
      }
    }
  }

  // idle currency accrual
  for (const plot of state.plots) {
    const p = plot.plant;
    if (!p) continue;
    state.currency += STAGE_INCOME[p.stage] * scaled;
  }

  // pest spawning (deterministic)
  const r = mulberry32(state.rngState);
  state.rngState = (state.rngState + 1) >>> 0;
  const spawnInterval = DEFAULT_CONFIG.pestSpawnInterval;
  if (state.time - state.lastSpawn >= spawnInterval) {
    state.lastSpawn = state.time;
    if (r() < 0.6) {
      const plot = state.plots.find((pl) => pl.unlocked && pl.plant);
      if (plot) {
        const kinds: Pest['kind'][] = ['aphid', 'slug', 'moth'];
        const kind = kinds[Math.floor(r() * kinds.length)];
        const pest: Pest = { id: state.nextId++, kind, hp: 2, maxHp: 2, plotIndex: plot.index, age: 0 };
        state.pests.push(pest);
        pushEvent(state, 'pest_spawn', `${kind} appeared in plot ${plot.index + 1}`);
      }
    }
  }

  // pest aging / vitality drain
  for (const pest of state.pests) {
    pest.age += scaled;
  }
  const pestDrain = state.pests.length * 0.4 * scaled;
  state.vitality = Math.max(0, state.vitality - pestDrain);
  // vitality recovery when no pests
  if (state.pests.length === 0) {
    state.vitality = Math.min(state.maxVitality, state.vitality + 1.5 * scaled);
  }

  return state;
}

export function snapshot(state: GameState): string {
  return JSON.stringify(state);
}

export function restore(json: string): GameState {
  const s = JSON.parse(json) as GameState;
  return s;
}
