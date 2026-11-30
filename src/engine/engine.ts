import type { GameState, GameEvent, Plot, Plant, Pest, GrowthStage, Upgrade } from './types';
import { GROWTH_STAGES, DEFAULT_CONFIG, UPGRADE_DEFS } from './types';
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
  const r = mulberry32(state.rngState);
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
    droughtRemaining: 0,
    blightRemaining: 0,
    nextWave: 30,
    nextDrought: 45,
    nextBlight: 75,
    pendingSell: null,
  };
}

function pushEvent(state: GameState, type: GameEvent['type'], message: string) {
  state.events.push({ type, time: state.time, message });
  if (state.events.length > 50) state.events.splice(0, state.events.length - 50);
}

export function plantCost(): number {
  return DEFAULT_CONFIG.plantCost;
}

export function plantAt(state: GameState, plotIndex: number, kind = 'sunflower'): boolean {
  const plot = state.plots[plotIndex];
  if (!plot) { pushEvent(state, 'error', 'Invalid plot'); return false; }
  if (!plot.unlocked) { pushEvent(state, 'error', `Plot ${plotIndex + 1} is locked`); return false; }
  if (plot.plant) { pushEvent(state, 'error', `Plot ${plotIndex + 1} already planted`); return false; }
  const cost = plantCost();
  if (state.currency < cost) {
    pushEvent(state, 'error', `Not enough currency to plant (need ${cost})`);
    return false;
  }
  state.currency -= cost;
  const plant: Plant = { id: state.nextId++, kind, stage: 'sprout', growth: 0, plantedAt: state.time };
  plot.plant = plant;
  pushEvent(state, 'plant', `Planted ${kind} in plot ${plotIndex + 1}`);
  return true;
}

export function killPest(state: GameState, pestId: number): boolean {
  const idx = state.pests.findIndex(p => p.id === pestId);
  if (idx < 0) return false;
  const [pest] = state.pests.splice(idx, 1);
  pushEvent(state, 'pest_death', `${pest.kind} cleared from plot ${pest.plotIndex + 1}`);
  return true;
}

const STAGE_DURATION = 8; // seconds per stage at speed 1

export const STAGE_INCOME: Record<GrowthStage, number> = {
  sprout: 0.1,
  leaf: 0.3,
  bloom: 0.6,
  fruit: 1.0,
};

const WAVE_INTERVAL = 30;
const DROUGHT_INTERVAL = 45;
const BLIGHT_INTERVAL = 75;
const DROUGHT_DURATION = 12;
const BLIGHT_DURATION = 15;

export function tick(state: GameState, dt: number): GameState {
  if (state.paused) return state;
  const scaled = dt * state.speed;
  state.time += scaled;

  // growth
  for (const plot of state.plots) {
    const p = plot.plant;
    if (!p) continue;
    p.growth += (scaled * growthMult(state)) / STAGE_DURATION;
    if (p.growth >= 1) {
      const idx = GROWTH_STAGES.indexOf(p.stage);
      if (idx < GROWTH_STAGES.length - 1) {
        p.stage = GROWTH_STAGES[idx + 1] as GrowthStage;
        p.growth = 0;
        pushEvent(state, 'stage', `${p.kind} reached ${p.stage}`);
      } else {
        p.growth = 1;
      }
    }
  }

  // drought / blight timers
  if (state.droughtRemaining > 0) state.droughtRemaining = Math.max(0, state.droughtRemaining - scaled);
  if (state.blightRemaining > 0) state.blightRemaining = Math.max(0, state.blightRemaining - scaled);
  const drought = state.droughtRemaining > 0;
  const blight = state.blightRemaining > 0;

  // idle currency accrual (drought halves income)
  const droughtMult = drought ? 0.5 : 1;
  for (const plot of state.plots) {
    const p = plot.plant;
    if (!p) continue;
    state.currency += STAGE_INCOME[p.stage] * droughtMult * incomeMult(state) * scaled;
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

  // pest wave: burst of pests across planted plots
  if (state.time >= state.nextWave) {
    state.nextWave = state.time + WAVE_INTERVAL;
    const planted = state.plots.filter(p => p.unlocked && p.plant);
    const count = Math.min(planted.length, 2 + Math.floor(r() * 2));
    for (let i = 0; i < count; i++) {
      const plot = planted[Math.floor(r() * planted.length)];
      if (!plot) continue;
      const kinds: Pest['kind'][] = ['aphid', 'slug', 'moth'];
      const kind = kinds[Math.floor(r() * kinds.length)];
      state.pests.push({ id: state.nextId++, kind, hp: 2, maxHp: 2, plotIndex: plot.index, age: 0 });
    }
    if (count > 0) pushEvent(state, 'wave', `Pest wave! ${count} pests incoming`);
  }

  // drought event
  if (state.time >= state.nextDrought) {
    state.nextDrought = state.time + DROUGHT_INTERVAL;
    state.droughtRemaining = DROUGHT_DURATION;
    pushEvent(state, 'drought', 'Drought! Income halved');
  }

  // blight event
  if (state.time >= state.nextBlight) {
    state.nextBlight = state.time + BLIGHT_INTERVAL;
    state.blightRemaining = BLIGHT_DURATION;
    pushEvent(state, 'blight', 'Blight! Vitality draining');
  }

  // pest aging / vitality drain
  for (const pest of state.pests) pest.age += scaled;
  const pestDrain = state.pests.length * 0.4 * scaled;
  const blightDrain = blight ? 1.2 * scaled : 0;
  state.vitality = Math.max(0, state.vitality - pestDrain - blightDrain);
  // vitality recovery when no pests and no blight
  if (state.pests.length === 0 && !blight) {
    state.vitality = Math.min(state.maxVitality, state.vitality + 1.5 * scaled);
  }

  return state;
}

export function snapshot(state: GameState): string {
  return JSON.stringify(state);
}

export function restore(json: string): GameState {
  const s = JSON.parse(json) as GameState;
  if (s.pendingSell === undefined) s.pendingSell = null;
  return s;
}

// ---- upgrades / expansion / selling / prestige ----

export function upgradeCost(def: { baseCost: number }, level: number): number {
  return Math.round(def.baseCost * Math.pow(1.6, level));
}

export function getUpgrade(state: GameState, id: string): Upgrade | undefined {
  return state.upgrades.find(u => u.id === id);
}

export function buyUpgrade(state: GameState, id: string): boolean {
  const def = UPGRADE_DEFS.find(d => d.id === id);
  if (!def) { pushEvent(state, 'error', `Unknown upgrade ${id}`); return false; }
  let up = getUpgrade(state, id);
  if (!up) {
    up = { id, name: def.name, level: 0, maxLevel: def.maxLevel, baseCost: def.baseCost };
    state.upgrades.push(up);
  }
  if (up.level >= up.maxLevel) { pushEvent(state, 'error', `${def.name} is maxed`); return false; }
  const cost = upgradeCost(def, up.level);
  if (state.currency < cost) { pushEvent(state, 'error', `Not enough currency for ${def.name} (need ${cost})`); return false; }
  state.currency -= cost;
  up.level++;
  if (id === 'vitality') {
    state.maxVitality += 25;
    state.vitality += 25;
  }
  pushEvent(state, 'upgrade', `Upgraded ${def.name} to level ${up.level}`);
  return true;
}

export function unlockCost(state: GameState): number {
  const unlocked = state.plots.filter(p => p.unlocked).length;
  return Math.round(40 * Math.pow(2, unlocked - 2));
}

export function unlockPlot(state: GameState, plotIndex: number): boolean {
  const plot = state.plots[plotIndex];
  if (!plot) { pushEvent(state, 'error', 'Invalid plot'); return false; }
  if (plot.unlocked) { pushEvent(state, 'error', `Plot ${plotIndex + 1} already unlocked`); return false; }
  const cost = unlockCost(state);
  if (state.currency < cost) { pushEvent(state, 'error', `Not enough currency to unlock (need ${cost})`); return false; }
  state.currency -= cost;
  plot.unlocked = true;
  pushEvent(state, 'plant', `Plot ${plotIndex + 1} unlocked`);
  return true;
}

export const SELL_VALUE: Record<GrowthStage, number> = { sprout: 5, leaf: 12, bloom: 25, fruit: 50 };

export function requestSell(state: GameState, plotIndex: number): boolean {
  const plot = state.plots[plotIndex];
  if (!plot) { pushEvent(state, 'error', 'Invalid plot'); return false; }
  if (!plot.plant) { pushEvent(state, 'error', `Plot ${plotIndex + 1} has no plant to sell`); return false; }
  state.pendingSell = plotIndex;
  return true;
}

export function confirmSell(state: GameState, plotIndex: number): boolean {
  if (state.pendingSell !== plotIndex) {
    // allow direct confirm without pending state (e.g. keyboard/API use)
    return sellPlant(state, plotIndex);
  }
  state.pendingSell = null;
  return sellPlant(state, plotIndex);
}

export function cancelSell(state: GameState): void {
  state.pendingSell = null;
}

export function sellPlant(state: GameState, plotIndex: number): boolean {
  const plot = state.plots[plotIndex];
  if (!plot) { pushEvent(state, 'error', 'Invalid plot'); return false; }
  if (!plot.plant) { pushEvent(state, 'error', `Plot ${plotIndex + 1} has no plant to sell`); return false; }
  const value = SELL_VALUE[plot.plant.stage];
  state.currency += value;
  pushEvent(state, 'plant', `Sold ${plot.plant.kind} for ${value}`);
  plot.plant = null;
  return true;
}

export function prestigeCost(state: GameState): number {
  return 100 * (state.prestige + 1);
}

export function prestigeReset(state: GameState): boolean {
  const cost = prestigeCost(state);
  if (state.currency < cost) { pushEvent(state, 'error', `Not enough currency to prestige (need ${cost})`); return false; }
  state.currency = 0;
  state.prestige += 1;
  // keep vitality upgrades across prestige; re-apply their max-vitality bonus
  const vitalityUpgrades = state.upgrades.filter(u => u.id === 'vitality');
  const vitalityLevel = vitalityUpgrades.reduce((sum, u) => sum + u.level, 0);
  state.plots = state.plots.map((_, i) => ({ index: i, unlocked: i < 2, plant: null }));
  state.pests = [];
  state.upgrades = vitalityUpgrades;
  state.maxVitality = DEFAULT_CONFIG.maxVitality + 25 * vitalityLevel;
  state.vitality = state.maxVitality;
  state.droughtRemaining = 0;
  state.blightRemaining = 0;
  state.time = 0;
  state.rngState = (state.prestige * 0x9e3779b1) >>> 0;
  state.nextId = 1;
  state.lastSpawn = 0;
  state.nextWave = WAVE_INTERVAL;
  state.nextDrought = DROUGHT_INTERVAL;
  state.nextBlight = BLIGHT_INTERVAL;
  state.pendingSell = null;
  pushEvent(state, 'prestige', `Prestige ${state.prestige}! Garden reset`);
  return true;
}

export function growthMult(state: GameState): number {
  const up = getUpgrade(state, 'growth');
  return 1 + 0.25 * (up?.level ?? 0);
}

export function incomeMult(state: GameState): number {
  const up = getUpgrade(state, 'income');
  return (1 + 0.3 * (up?.level ?? 0)) * (1 + 0.25 * state.prestige);
}

// ---- UI control helpers ----

export function setSpeed(state: GameState, speed: 1 | 2 | 3): void {
  state.speed = speed;
}

export function cycleSpeed(state: GameState): void {
  state.speed = state.speed === 1 ? 2 : state.speed === 2 ? 3 : 1;
}

export function togglePause(state: GameState): void {
  state.paused = !state.paused;
}

export function tendPlot(state: GameState, plotIndex: number): number {
  const before = state.pests.length;
  const kept: Pest[] = [];
  for (const p of state.pests) {
    if (p.plotIndex === plotIndex) {
      pushEvent(state, 'pest_death', `${p.kind} cleared from plot ${plotIndex + 1}`);
    } else kept.push(p);
  }
  state.pests = kept;
  return before - state.pests.length;
}

export function tendAll(state: GameState): number {
  const n = state.pests.length;
  for (const p of state.pests) {
    pushEvent(state, 'pest_death', `${p.kind} cleared from plot ${p.plotIndex + 1}`);
  }
  state.pests = [];
  return n;
}
