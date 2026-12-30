import { RaceEngine } from '../race/raceEngine';
import { useSettingsStore } from '../store/useSettingsStore';
import type { RaceOutcome, RaceSetup } from '../types';

/**
 * Instant race simulation: runs the real race engine headlessly on a fixed
 * 60 Hz step with a simple auto-pilot (cruise, jump barriers, kick late) and
 * returns the same outcome a live race would produce.
 */
export function simulateRace(setup: RaceSetup): RaceOutcome {
  const engine = new RaceEngine(setup, useSettingsStore.getState().ghosts);
  const dt = 1 / 60;
  const maxSteps = 60 * 420;
  let steps = 0;
  let kicked = false;
  while (engine.phase !== 'FINISHED' && steps < maxSteps) {
    steps += 1;
    const p = engine.player;
    const progress = p.s / Math.max(1, engine.course.totalMeters);

    if (setup.mode === 'STEEPLE') {
      const barrier = engine.course.barriers[p.nextBarrier];
      if (barrier && p.reactionResolved) {
        const toBarrier = barrier.s - p.s;
        // Take off inside the perfect jump window (about 4.2 m before the barrier).
        if (toBarrier > 3.4 && toBarrier < 4.9) engine.pressJump();
      }
    }
    if (!kicked && progress > 0.82 && p.kickGauge >= 90 && p.energy > 25) {
      kicked = true;
      engine.pressKick();
    }
    engine.step(dt);
  }
  return engine.finalize();
}
