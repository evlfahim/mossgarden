import { describe, it, expect } from 'vitest';
import { SilentSfx, EVENT_SOUND, createSfx } from '../src/ui/sfx';
import { createGame, plantAt, tendAll } from '../src/engine';

describe('SFX hooks', () => {
  it('SilentSfx is a no-op and toggles', () => {
    const s = new SilentSfx();
    expect(s.isEnabled?.()).toBe(false);
    s.setEnabled?.(true);
    expect(s.isEnabled?.()).toBe(true);
    expect(() => s.play('plant')).not.toThrow();
  });
  it('EVENT_SOUND covers all event types', () => {
    const s = createGame(1);
    s.currency = 100; plantAt(s, 0);
    for (const ev of s.events) expect(EVENT_SOUND[ev.type]).toBeDefined();
  });
  it('createSfx returns an object with play', () => {
    const sfx = createSfx();
    expect(typeof sfx.play).toBe('function');
    expect(() => sfx.play('plant')).not.toThrow();
  });
  it('tendAll pushes pest_death events that map to a sound', () => {
    const s = createGame(1);
    s.pests.push({ id: 1, kind: 'aphid', hp: 1, maxHp: 1, plotIndex: 0, age: 0 });
    tendAll(s);
    const death = s.events.find(e => e.type === 'pest_death');
    expect(death).toBeDefined();
    expect(EVENT_SOUND[death!.type]).toBe('tend');
  });
});
