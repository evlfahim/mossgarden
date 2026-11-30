import { describe, it, expect } from 'vitest';
import { ENGINE_VERSION } from '../src/engine';

describe('smoke', () => {
  it('engine module loads', () => {
    expect(ENGINE_VERSION).toBe(1);
  });
});
