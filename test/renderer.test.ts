import { describe, it, expect } from 'vitest';
import { createGame, plantAt, tick } from '../src/engine';
import { render } from '../src/ui/renderer';

function mockCtx() {
  const calls: string[] = [];
  const grad = { addColorStop: () => {} };
  const ctx: any = new Proxy({}, {
    get(_t, prop) {
      if (prop === 'createLinearGradient') return () => grad;
      if (prop === 'measureText') return () => ({ width: 10 });
      if (prop === 'fillText' || prop === 'strokeText') return (s: string) => { calls.push(String(s)); };
      return (..._a: any[]) => {};
    },
    set() { return true; },
  });
  return { ctx, calls };
}

describe('renderer', () => {
  it('renders a fresh game without throwing and draws vitality text', () => {
    const s = createGame(1);
    const { ctx, calls } = mockCtx();
    render(ctx, s, { width: 800, height: 600 });
    expect(calls.some(c => c.includes('Vitality'))).toBe(true);
  });

  it('renders planted, grown, and pest-infested states', () => {
    const s = createGame(2);
    s.currency = 100; plantAt(s, 0);
    for (let i = 0; i < 100; i++) tick(s, 0.1);
    const { ctx } = mockCtx();
    expect(() => render(ctx, s, { width: 800, height: 600, time: 1.5 })).not.toThrow();
  });

  it('shows drought banner when active', () => {
    const s = createGame(3);
    s.droughtRemaining = 5;
    const { ctx, calls } = mockCtx();
    render(ctx, s, { width: 800, height: 600 });
    expect(calls.some(c => c.includes('DROUGHT'))).toBe(true);
  });
});
