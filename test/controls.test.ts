import { describe, it, expect } from 'vitest';
import { createGame, tick, plantAt, cycleSpeed, togglePause, tendPlot, tendAll, growthMult } from '../src/engine';

describe('UI controls', () => {
  it('cycles speed 1->2->3->1', () => {
    const s = createGame(1);
    expect(s.speed).toBe(1);
    cycleSpeed(s); expect(s.speed).toBe(2);
    cycleSpeed(s); expect(s.speed).toBe(3);
    cycleSpeed(s); expect(s.speed).toBe(1);
  });
  it('pauses and resumes', () => {
    const s = createGame(1);
    togglePause(s);
    expect(s.paused).toBe(true);
    const t = s.time;
    tick(s, 1);
    expect(s.time).toBe(t);
    togglePause(s);
    tick(s, 1);
    expect(s.time).toBeGreaterThan(t);
  });
  it('tendPlot clears pests on that plot only', () => {
    const s = createGame(1);
    s.currency = 100; plantAt(s, 0); s.currency = 100; plantAt(s, 1);
    s.pests.push({ id: 99, kind: 'aphid', hp: 2, maxHp: 2, plotIndex: 0, age: 0 });
    s.pests.push({ id: 100, kind: 'slug', hp: 2, maxHp: 2, plotIndex: 1, age: 0 });
    const n = tendPlot(s, 0);
    expect(n).toBe(1);
    expect(s.pests.length).toBe(1);
    expect(s.pests[0].plotIndex).toBe(1);
  });
  it('tendAll clears all pests', () => {
    const s = createGame(1);
    s.pests.push({ id: 1, kind: 'aphid', hp: 2, maxHp: 2, plotIndex: 0, age: 0 });
    s.pests.push({ id: 2, kind: 'moth', hp: 2, maxHp: 2, plotIndex: 1, age: 0 });
    expect(tendAll(s)).toBe(2);
    expect(s.pests.length).toBe(0);
  });
  it('growthMult affects growth rate', () => {
    const s = createGame(1);
    s.currency = 100; plantAt(s, 0);
    const g0 = s.plots[0].plant!.growth;
    tick(s, 1);
    const g1 = s.plots[0].plant!.growth;
    expect(g1).toBeGreaterThan(g0);
    expect(growthMult(s)).toBe(1);
  });
});

describe('sell confirmation', () => {
  it('requestSell sets pendingSell; confirmSell sells', async () => {
    const { requestSell, confirmSell } = await import('../src/engine');
    const s = createGame(1);
    s.currency = 100; plantAt(s, 0);
    expect(requestSell(s, 0)).toBe(true);
    expect(s.pendingSell).toBe(0);
    expect(s.plots[0].plant).not.toBeNull();
    expect(confirmSell(s, 0)).toBe(true);
    expect(s.plots[0].plant).toBeNull();
    expect(s.pendingSell).toBeNull();
  });
  it('requestSell on empty plot errors', async () => {
    const { requestSell } = await import('../src/engine');
    const s = createGame(1);
    expect(requestSell(s, 0)).toBe(false);
    expect(s.events.some(e => e.type === 'error')).toBe(true);
  });
  it('failed actions push error events', async () => {
    const { buyUpgrade, unlockPlot, prestigeReset, sellPlant } = await import('../src/engine');
    const s = createGame(1);
    expect(buyUpgrade(s, 'growth')).toBe(false);
    expect(unlockPlot(s, 2)).toBe(false);
    expect(prestigeReset(s)).toBe(false);
    expect(sellPlant(s, 0)).toBe(false);
    expect(s.events.filter(e => e.type === 'error').length).toBeGreaterThanOrEqual(4);
  });
});
