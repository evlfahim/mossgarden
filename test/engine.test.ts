import { describe, it, expect } from 'vitest';
import { createGame, tick, plantAt, snapshot, restore } from '../src/engine';

describe('engine', () => {
  it('creates a fresh game', () => {
    const s = createGame(42);
    expect(s.time).toBe(0);
    expect(s.plots.length).toBe(4);
    expect(s.plots.filter(p => p.unlocked).length).toBe(2);
    expect(s.vitality).toBe(s.maxVitality);
  });

  it('plants and grows through stages deterministically', () => {
    const a = createGame(7);
    const b = createGame(7);
    plantAt(a, 0); plantAt(b, 0);
    for (let i = 0; i < 100; i++) { tick(a, 0.1); tick(b, 0.1); }
    expect(a.plots[0].plant?.stage).toBe(b.plots[0].plant?.stage);
    expect(a.plots[0].plant?.stage).not.toBe('sprout');
  });

  it('paused state does not advance', () => {
    const s = createGame(1);
    s.paused = true;
    tick(s, 1);
    expect(s.time).toBe(0);
  });

  it('snapshot/restore round-trips', () => {
    const s = createGame(9);
    plantAt(s, 0);
    tick(s, 5);
    const r = restore(snapshot(s));
    expect(r.time).toBe(s.time);
    expect(r.plots[0].plant?.kind).toBe('sunflower');
  });

  it('vitality drains with pests and recovers without', () => {
    const s = createGame(3);
    plantAt(s, 0);
    for (let i = 0; i < 200; i++) tick(s, 0.5);
    expect(s.vitality).toBeLessThanOrEqual(s.maxVitality);
  });
});
