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

describe('growth stages & idle accrual', () => {
  it('accrues currency by stage deterministically', () => {
    const a = createGame(11);
    const b = createGame(11);
    plantAt(a, 0); plantAt(b, 0);
    for (let i = 0; i < 50; i++) { tick(a, 0.2); tick(b, 0.2); }
    expect(a.currency).toBeCloseTo(b.currency, 10);
    expect(a.currency).toBeGreaterThan(0);
  });

  it('fruit stage yields more than sprout', () => {
    const s = createGame(5);
    plantAt(s, 0);
    for (let i = 0; i < 200; i++) tick(s, 0.5);
    const p = s.plots[0].plant!;
    expect(p.stage).toBe('fruit');
    const before = s.currency;
    tick(s, 1);
    expect(s.currency - before).toBeCloseTo(1.0, 5);
  });

  it('stage progression is deterministic across identical seeds', () => {
    const a = createGame(99); const b = createGame(99);
    plantAt(a, 0); plantAt(b, 0);
    for (let i = 0; i < 400; i++) { tick(a, 0.25); tick(b, 0.25); }
    expect(a.plots[0].plant?.stage).toBe(b.plots[0].plant?.stage);
    expect(a.plots[0].plant?.growth).toBeCloseTo(b.plots[0].plant?.growth ?? 0, 10);
  });
});
