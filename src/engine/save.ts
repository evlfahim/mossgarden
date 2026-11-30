import type { GameState } from './types';
import { tick } from './engine';

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export interface SaveData {
  version: number;
  savedAt: number; // epoch ms
  state: GameState;
}

export const SAVE_KEY = 'mossgarden-save';
export const SAVE_VERSION = 1;
export const MAX_OFFLINE_SECONDS = 8 * 3600; // cap offline progress at 8h

export function saveGame(state: GameState, storage: StorageLike, now = Date.now()): SaveData {
  const data: SaveData = { version: SAVE_VERSION, savedAt: now, state: JSON.parse(JSON.stringify(state)) as GameState };
  storage.setItem(SAVE_KEY, JSON.stringify(data));
  return data;
}

export function loadGame(storage: StorageLike): { state: GameState; savedAt: number; offlineSeconds: number } | null {
  const raw = storage.getItem(SAVE_KEY);
  if (!raw) return null;
  try {
    const data = JSON.parse(raw) as SaveData;
    if (!data || data.version !== SAVE_VERSION || !data.state) return null;
    if ((data.state as GameState).pendingSell === undefined) (data.state as GameState).pendingSell = null;
    const offlineSeconds = Math.max(0, (Date.now() - data.savedAt) / 1000);
    return { state: data.state, savedAt: data.savedAt, offlineSeconds };
  } catch {
    return null;
  }
}

/** Apply offline progress in 1s chunks (deterministic, capped). Returns seconds applied. */
export function applyOfflineProgress(state: GameState, seconds: number): number {
  const capped = Math.min(Math.max(0, seconds), MAX_OFFLINE_SECONDS);
  const chunks = Math.floor(capped);
  for (let i = 0; i < chunks; i++) tick(state, 1);
  return chunks;
}

export function clearSave(storage: StorageLike): void {
  storage.removeItem(SAVE_KEY);
}
