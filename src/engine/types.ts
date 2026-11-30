export type GrowthStage = 'sprout' | 'leaf' | 'bloom' | 'fruit';

export const GROWTH_STAGES: GrowthStage[] = ['sprout', 'leaf', 'bloom', 'fruit'];

export interface Plant {
  id: number;
  kind: string;
  stage: GrowthStage;
  /** 0..1 progress within current stage */
  growth: number;
  plantedAt: number;
}

export interface Plot {
  index: number;
  unlocked: boolean;
  plant: Plant | null;
}

export type PestKind = 'aphid' | 'slug' | 'moth';

export interface Pest {
  id: number;
  kind: PestKind;
  hp: number;
  maxHp: number;
  plotIndex: number;
  age: number;
}

export interface Upgrade {
  id: string;
  name: string;
  level: number;
  maxLevel: number;
  baseCost: number;
}

export type GameEventType = 'plant' | 'stage' | 'pest_spawn' | 'pest_death' | 'drought' | 'blight' | 'wave' | 'prestige';

export interface GameEvent {
  type: GameEventType;
  time: number;
  message: string;
}

export interface GameState {
  /** seconds elapsed (scaled by speed) */
  time: number;
  currency: number;
  vitality: number;
  maxVitality: number;
  plots: Plot[];
  pests: Pest[];
  upgrades: Upgrade[];
  speed: 1 | 2 | 3;
  paused: boolean;
  prestige: number;
  /** deterministic PRNG state (mulberry32) */
  rngState: number;
  nextId: number;
  lastSpawn: number;
  events: GameEvent[];
  /** seconds remaining of active drought */
  droughtRemaining: number;
  /** seconds remaining of active blight */
  blightRemaining: number;
  nextWave: number;
  nextDrought: number;
  nextBlight: number;
}

export interface EngineConfig {
  plotCount: number;
  maxVitality: number;
  pestSpawnInterval: number; // seconds between pest spawn attempts
}

export const DEFAULT_CONFIG: EngineConfig = {
  plotCount: 4,
  maxVitality: 100,
  pestSpawnInterval: 12,
};
