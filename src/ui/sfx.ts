import type { GameEventType } from '../engine/types';

export type SfxName = 'plant' | 'tend' | 'sell' | 'stage' | 'pest' | 'drought' | 'blight' | 'prestige' | 'upgrade' | 'welcome' | 'error';

/** Optional sound hook — UI subscribes to engine events and calls play(). */
export interface Sfx {
  play(name: SfxName): void;
  setEnabled?(enabled: boolean): void;
  isEnabled?(): boolean;
}

export const EVENT_SOUND: Record<GameEventType, SfxName> = {
  plant: 'plant',
  stage: 'stage',
  pest_spawn: 'pest',
  pest_death: 'tend',
  drought: 'drought',
  blight: 'blight',
  wave: 'pest',
  prestige: 'prestige',
  upgrade: 'upgrade',
  welcome: 'welcome',
  error: 'error',
};

export class SilentSfx implements Sfx {
  enabled = false;
  play(_name?: SfxName): void {}
  setEnabled(e: boolean): void { this.enabled = e; }
  isEnabled(): boolean { return this.enabled; }
}

/** Tiny WebAudio beep synth; no assets, no dependencies. Safe no-op without AudioContext. */
export class WebAudioSfx implements Sfx {
  private ctx: AudioContext | null = null;
  private enabled = true;
  constructor(private readonly storageKey = 'mossgarden.sfx') {
    try {
      this.enabled = localStorage.getItem(storageKey) !== 'off';
    } catch { /* storage unavailable */ }
  }
  private ensure(): AudioContext | null {
    if (typeof AudioContext === 'undefined') return null;
    if (!this.ctx) {
      try { this.ctx = new AudioContext(); } catch { return null; }
    }
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    return this.ctx;
  }
  play(name: SfxName): void {
    if (!this.enabled) return;
    const ctx = this.ensure();
    if (!ctx) return;
    const freq: Record<SfxName, number> = {
      plant: 520, tend: 660, sell: 440, stage: 780, pest: 220,
      drought: 180, blight: 140, prestige: 880, upgrade: 600, welcome: 700, error: 120,
    };
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = name === 'error' ? 'sawtooth' : 'sine';
    osc.frequency.value = freq[name] ?? 440;
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.12);
    osc.connect(gain).connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.13);
  }
  setEnabled(e: boolean): void {
    this.enabled = e;
    try { localStorage.setItem(this.storageKey, e ? 'on' : 'off'); } catch { /* ignore */ }
  }
  isEnabled(): boolean { return this.enabled; }
}

export function createSfx(): Sfx {
  return typeof AudioContext !== 'undefined' ? new WebAudioSfx() : new SilentSfx();
}
