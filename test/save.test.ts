import { describe, it, expect } from 'vitest';
import { createGame, plantAt, tick } from '../src/engine';
import { saveGame, loadGame, applyOfflineProgress, clearSave, SAVE_KEY } from '../src/engine/save';

function memStorage() {
  const m = new Map<string, string>();
  return {
    getItem: (k: string) => (m.has(k) ? m.get(k)! : null),
    setItem: (k: string, v: string) => { m.set(k, v); },
    removeItem: (k: string) => { m.delete(k); },
    _map: m,
  };
}

describe('save/load', () => {
  it('round-trips state with timestamp', () => {
    const s = createGame(7);
    s.currency = 100; plantAt(s, 0);
    tick(s, 5);
    const storage = memStorage();
    const data = saveGame(s, storage, 1000);
    expect(data.savedAt).toBe(1000);
    expect(storage._map.has(SAVE_KEY)).toBe(true);
    const loaded = loadGame(storage);
    expect(loaded).not.toBeNull();
    expect(loaded!.state.time).toBe(s.time);
    expect(loaded!.state.plots[0].plant?.kind).toBe('sunflower');
  });

  it('returns null when no save', () => {
    expect(loadGame(memStorage())).toBeNull();
  });

  it('returns null on corrupt JSON', () => {
    const storage = memStorage();
    storage.setItem(SAVE_KEY, 'not json');
    expect(loadGame(storage)).toBeNull();
  });

  it('applies offline progress deterministically', () => {
    const s = createGame(3);
    s.currency = 100; plantAt(s, 0);
    const before = s.currency;
    const applied = applyOfflineProgress(s, 10);
    expect(applied).toBe(10);
    expect(s.time).toBeGreaterThan(0);
    expect(s.currency).toBeGreaterThan(before);
  });

  it('caps offline progress', () => {
    const s = createGame(3);
    const applied = applyOfflineProgress(s, 100000);
    expect(applied).toBe(8 * 3600);
  });

  it('clearSave removes the save', () => {
    const storage = memStorage();
    saveGame(createGame(1), storage);
    clearSave(storage);
    expect(loadGame(storage)).toBeNull();
  });
});
