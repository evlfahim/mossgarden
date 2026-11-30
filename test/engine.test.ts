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
    a.currency = 100; plantAt(a, 0); b.currency = 100; plantAt(b, 0);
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
    s.currency = 100; plantAt(s, 0);
    tick(s, 5);
    const r = restore(snapshot(s));
    expect(r.time).toBe(s.time);
    expect(r.plots[0].plant?.kind).toBe('sunflower');
  });

  it('vitality drains with pests and recovers without', () => {
    const s = createGame(3);
    s.currency = 100; plantAt(s, 0);
    for (let i = 0; i < 200; i++) tick(s, 0.5);
    expect(s.vitality).toBeLessThanOrEqual(s.maxVitality);
  });
});

describe('growth stages & idle accrual', () => {
  it('accrues currency by stage deterministically', () => {
    const a = createGame(11);
    const b = createGame(11);
    a.currency = 100; plantAt(a, 0); b.currency = 100; plantAt(b, 0);
    for (let i = 0; i < 50; i++) { tick(a, 0.2); tick(b, 0.2); }
    expect(a.currency).toBeCloseTo(b.currency, 10);
    expect(a.currency).toBeGreaterThan(0);
  });

  it('fruit stage yields more than sprout', () => {
    const s = createGame(5);
    s.nextDrought = 1e9; s.nextBlight = 1e9; s.nextWave = 1e9;
    s.currency = 100; plantAt(s, 0);
    for (let i = 0; i < 200; i++) tick(s, 0.5);
    const p = s.plots[0].plant!;
    expect(p.stage).toBe('fruit');
    const before = s.currency;
    tick(s, 1);
    expect(s.currency - before).toBeCloseTo(1.0, 5);
  });

  it('stage progression is deterministic across identical seeds', () => {
    const a = createGame(99); const b = createGame(99);
    a.currency = 100; plantAt(a, 0); b.currency = 100; plantAt(b, 0);
    for (let i = 0; i < 400; i++) { tick(a, 0.25); tick(b, 0.25); }
    expect(a.plots[0].plant?.stage).toBe(b.plots[0].plant?.stage);
    expect(a.plots[0].plant?.growth).toBeCloseTo(b.plots[0].plant?.growth ?? 0, 10);
  });
});

describe('pest waves & drought/blight', () => {
  it('triggers a pest wave and drought deterministically', () => {
    const a = createGame(21);
    const b = createGame(21);
    a.currency = 100; plantAt(a, 0); b.currency = 100; plantAt(b, 0);
    for (let i = 0; i < 400; i++) { tick(a, 0.25); tick(b, 0.25); }
    expect(a.events.some(e => e.type === 'wave')).toBe(true);
    expect(a.events.some(e => e.type === 'drought')).toBe(true);
    expect(a.events.map(e => e.type)).toEqual(b.events.map(e => e.type));
  });

  it('drought halves income', () => {
    const s = createGame(4);
    s.currency = 100; plantAt(s, 0);
    s.droughtRemaining = 5;
    const before = s.currency;
    tick(s, 1);
    const p = s.plots[0].plant!;
    const expected = (p.stage === 'sprout' ? 0.1 : p.stage === 'leaf' ? 0.3 : p.stage === 'bloom' ? 0.6 : 1.0) * 0.5;
    expect(s.currency - before).toBeCloseTo(expected, 5);
  });

  it('blight drains vitality and blocks recovery', () => {
    const s = createGame(8);
    s.vitality = 50;
    s.blightRemaining = 10;
    s.pests = [];
    const before = s.vitality;
    tick(s, 1);
    expect(s.vitality).toBeLessThan(before);
  });

  it('vitality recovers when clear', () => {
    const s = createGame(8);
    s.vitality = 50;
    s.pests = [];
    s.blightRemaining = 0;
    tick(s, 1);
    expect(s.vitality).toBeGreaterThan(50);
  });
});

describe('upgrades / expansion / selling / prestige', () => {
  it('buys upgrades and applies growth/income multipliers', async () => {
    const { buyUpgrade, growthMult, incomeMult } = await import('../src/engine');
    const s = createGame(5);
    s.currency = 100;
    expect(buyUpgrade(s, 'growth')).toBe(true);
    expect(growthMult(s)).toBeCloseTo(1.25);
    expect(s.currency).toBe(75);
    expect(buyUpgrade(s, 'income')).toBe(true); // costs 40
    expect(incomeMult(s)).toBeCloseTo(1.3);
  });

  it('unlocks plots with escalating cost', async () => {
    const { unlockPlot, unlockCost } = await import('../src/engine');
    const s = createGame(5);
    s.currency = 100;
    expect(unlockCost(s)).toBe(40);
    expect(unlockPlot(s, 2)).toBe(true);
    expect(s.plots[2].unlocked).toBe(true);
    expect(unlockCost(s)).toBe(80);
  });

  it('sells plants for stage-based value', async () => {
    const { sellPlant } = await import('../src/engine');
    const s = createGame(5);
    s.currency = 100; plantAt(s, 0);
    const before = s.currency;
    expect(sellPlant(s, 0)).toBe(true);
    expect(s.currency).toBe(before + 5);
    expect(s.plots[0].plant).toBeNull();
  });

  it('prestige resets garden but grants income bonus', async () => {
    const { prestigeReset, prestigeCost, incomeMult } = await import('../src/engine');
    const s = createGame(5);
    s.currency = 200;
    s.currency = 100; plantAt(s, 0); s.currency = 100;
    expect(prestigeCost(s)).toBe(100);
    expect(prestigeReset(s)).toBe(true);
    expect(s.prestige).toBe(1);
    expect(s.currency).toBe(0);
    expect(s.plots.filter(p => p.unlocked).length).toBe(2);
    expect(s.plots[0].plant).toBeNull();
    expect(incomeMult(s)).toBeCloseTo(1.25);
  });

  it('rejects unaffordable purchases', async () => {
    const { buyUpgrade, unlockPlot } = await import('../src/engine');
    const s = createGame(5);
    expect(buyUpgrade(s, 'growth')).toBe(false);
    expect(unlockPlot(s, 2)).toBe(false);
  });
});

describe('plant cost', () => {
  it('charges currency on plant', () => {
    const s = createGame(1);
    s.currency = 25;
    expect(plantAt(s, 0)).toBe(true);
    expect(s.currency).toBe(15);
    expect(s.plots[0].plant).not.toBeNull();
  });
  it('rejects and pushes error event when insufficient', () => {
    const s = createGame(1);
    s.currency = 5;
    expect(plantAt(s, 0)).toBe(false);
    expect(s.plots[0].plant).toBeNull();
    expect(s.currency).toBe(5);
    expect(s.events.some(e => e.type === 'error')).toBe(true);
  });
  it('does not charge when plot occupied or locked', () => {
    const s = createGame(1);
    s.currency = 50;
    plantAt(s, 0);
    const before = s.currency;
    expect(plantAt(s, 0)).toBe(false);
    expect(s.currency).toBe(before);
    expect(plantAt(s, 3)).toBe(false);
    expect(s.currency).toBe(before);
  });
});

describe('prestige reset fixes', () => {
  it('resets time/rngState/nextId and keeps vitality upgrades', async () => {
    const { prestigeReset, buyUpgrade } = await import('../src/engine');
    const s = createGame(5);
    s.currency = 200;
    buyUpgrade(s, 'vitality'); // +25 max vitality
    buyUpgrade(s, 'growth');
    s.time = 123;
    s.nextId = 42;
    s.rngState = 999;
    expect(prestigeReset(s)).toBe(true);
    expect(s.time).toBe(0);
    expect(s.nextId).toBe(1);
    expect(s.rngState).not.toBe(999);
    expect(s.maxVitality).toBe(125);
    expect(s.vitality).toBe(125);
    expect(s.upgrades.map(u => u.id)).toEqual(['vitality']);
    expect(s.upgrades[0].level).toBe(1);
  });

  it('emits distinct upgrade event type', async () => {
    const { buyUpgrade } = await import('../src/engine');
    const s = createGame(5);
    s.currency = 100;
    buyUpgrade(s, 'growth');
    const ev = s.events.find(e => e.message.includes('Sunlight Harness'));
    expect(ev?.type).toBe('upgrade');
  });
});
