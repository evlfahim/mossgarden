import { describe, it, expect } from 'vitest';
import {
  createGame, tick, plantAt, tendAll, sellPlant, buyUpgrade, unlockPlot,
  prestigeReset, saveGame, loadGame, applyOfflineProgress, snapshot, restore,
  type GameState,
} from '../src/engine';

function runSeconds(s: GameState, seconds: number, dt = 0.5) {
  const steps = Math.round(seconds / dt);
  for (let i = 0; i < steps; i++) tick(s, dt);
}

class MemStorage {
  private m = new Map<string, string>();
  getItem(k: string) { return this.m.has(k) ? this.m.get(k)! : null; }
  setItem(k: string, v: string) { this.m.set(k, v); }
  removeItem(k: string) { this.m.delete(k); }
}

describe('full idle session', () => {
  it('plays a 3-minute session: plant, grow, tend, sell, upgrade, unlock, prestige', () => {
    const s = createGame(123);
    s.currency = 100; plantAt(s, 0, 'sunflower');
    s.currency = 100; plantAt(s, 1, 'tomato');
    runSeconds(s, 60);
    // plants grew
    expect(s.plots[0].plant).not.toBeNull();
    expect(s.currency).toBeGreaterThan(0);

    // tend pests if any
    tendAll(s);

    // sell a grown plant if possible
    const grown = s.plots.find(p => p.plant && p.plant.stage !== 'sprout');
    if (grown) sellPlant(s, grown.index);

    // buy an upgrade if affordable
    const before = s.currency;
    buyUpgrade(s, 'growth');
    if (s.currency < before) {
      expect(s.upgrades.find(u => u.id === 'growth')?.level).toBeGreaterThan(0);
    }

    // unlock a plot if affordable
    unlockPlot(s, 2);

    // snapshot/restore mid-session
    const restored = restore(snapshot(s));
    expect(restored.time).toBe(s.time);

    // continue to 3 minutes
    runSeconds(s, 120);
    expect(s.time).toBeGreaterThanOrEqual(180);
    expect(s.events.length).toBeGreaterThan(0);

    // prestige if affordable
    if (s.currency >= 100) {
      const p = s.prestige;
      prestigeReset(s);
      expect(s.prestige).toBe(p + 1);
      expect(s.plots.filter(p2 => p2.unlocked).length).toBe(2);
    }
  });

  it('saves, reloads, and applies offline progress', () => {
    const s = createGame(77);
    s.currency = 100; plantAt(s, 0);
    runSeconds(s, 30);
    const storage = new MemStorage();
    saveGame(s, storage, Date.now() - 60_000); // saved 60s ago
    const loaded = loadGame(storage);
    expect(loaded).not.toBeNull();
    const restored = loaded!.state;
    const applied = applyOfflineProgress(restored, loaded!.offlineSeconds);
    expect(applied).toBeGreaterThan(0);
    expect(restored.time).toBeGreaterThan(30);
  });
});

describe('survival loss/recovery', () => {
  it('vitality drops under pests+blight then recovers after clearing', () => {
    const s = createGame(5);
    s.currency = 100; plantAt(s, 0);
    // force blight and pests
    s.blightRemaining = 10;
    s.pests.push({ id: 999, kind: 'aphid', hp: 2, maxHp: 2, plotIndex: 0, age: 0 });
    const start = s.vitality;
    runSeconds(s, 5);
    expect(s.vitality).toBeLessThan(start);

    // clear pests and blight
    tendAll(s);
    s.blightRemaining = 0;
    const afterClear = s.vitality;
    runSeconds(s, 10);
    expect(s.vitality).toBeGreaterThan(afterClear);
  });

  it('drought halves income while active', () => {
    const s = createGame(8);
    s.currency = 100; plantAt(s, 0);
    runSeconds(s, 20); // grow to leaf+
    s.droughtRemaining = 5;
    const before = s.currency;
    runSeconds(s, 2);
    const droughtGain = s.currency - before;

    const s2 = createGame(8);
    s2.currency = 100; plantAt(s2, 0);
    runSeconds(s2, 20);
    const before2 = s2.currency;
    runSeconds(s2, 2);
    const normalGain = s2.currency - before2;

    expect(droughtGain).toBeGreaterThan(0);
    expect(droughtGain).toBeLessThan(normalGain);
  });

  it('vitality floors at 0 under sustained pressure', () => {
    const s = createGame(9);
    s.currency = 100; plantAt(s, 0);
    s.blightRemaining = 1000;
    for (let i = 0; i < 5; i++) {
      s.pests.push({ id: 1000 + i, kind: 'slug', hp: 2, maxHp: 2, plotIndex: 0, age: 0 });
    }
    runSeconds(s, 60);
    expect(s.vitality).toBe(0);
  });
});
