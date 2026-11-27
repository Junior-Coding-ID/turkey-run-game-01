// hazards.js — the kitchen's two deterministic hazards.
// Oven heat pulse: 5.0 s cycle (0.8 s warning, 1.2 s active).
// Carving knife:   3.6 s cycle (0.6 s warning, 0.7 s active).
// Phase comes from the zone clock alone, so every run replays identically.

import { OVEN_CYCLE, OVEN_WARN, OVEN_ACTIVE, KNIFE_CYCLE, KNIFE_WARN, KNIFE_ACTIVE } from './config.js';

function phaseOf(t, cycle, warn, active) {
  const inCycle = t % cycle;
  if (inCycle < warn) return { phase: 'warn', progress: inCycle / warn };
  if (inCycle < warn + active) return { phase: 'active', progress: (inCycle - warn) / active };
  return { phase: 'idle', progress: (inCycle - warn - active) / (cycle - warn - active) };
}

export class Hazards {
  constructor() {
    this.oven = null; // {phase, progress, cycle, dangerRect}
    this.knife = null;
    this.prevOvenPhase = 'idle';
    this.prevKnifePhase = 'idle';
  }

  // Rebuild for the current zone (oven + knife exist only in the kitchen).
  resetForZone(zone) {
    this.oven = zone.oven
      ? { phase: 'idle', progress: 0, cycle: 0, dangerRect: { ...zone.oven.heat } }
      : null;
    this.knife = zone.knife
      ? { phase: 'idle', progress: 0, cycle: 0, dangerRect: { ...zone.knife } }
      : null;
    this.prevOvenPhase = 'idle';
    this.prevKnifePhase = 'idle';
  }

  update(zoneTime, audio) {
    if (this.oven) {
      const p = phaseOf(zoneTime, OVEN_CYCLE, OVEN_WARN, OVEN_ACTIVE);
      this.oven.phase = p.phase;
      this.oven.progress = p.progress;
      this.oven.cycle = Math.floor(zoneTime / OVEN_CYCLE);
      if (p.phase === 'active' && this.prevOvenPhase !== 'active') audio.ovenHiss();
      this.prevOvenPhase = p.phase;
    }
    if (this.knife) {
      const p = phaseOf(zoneTime, KNIFE_CYCLE, KNIFE_WARN, KNIFE_ACTIVE);
      this.knife.phase = p.phase;
      this.knife.progress = p.progress;
      this.knife.cycle = Math.floor(zoneTime / KNIFE_CYCLE);
      if (p.phase === 'active' && this.prevKnifePhase !== 'active') audio.knifeWhoosh();
      this.prevKnifePhase = p.phase;
    }
  }
}
