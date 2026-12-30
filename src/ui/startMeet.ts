import type { Meet } from '../types';
import { canEnterMeet } from '../simulation/calendarEngine';
import { buildRaceSetup } from '../simulation/raceSetup';
import { simulateRace } from '../simulation/simulateRace';
import { useGameStore } from '../store/useGameStore';
import { useSettingsStore } from '../store/useSettingsStore';
import { useUiStore } from '../store/useUiStore';
import { audioEngine } from '../audio/AudioEngine';

export interface StartMeetResult {
  ok: boolean;
  reason: string | null;
}

/**
 * Single entry point for lining up a meet: checks entry, builds the race setup
 * and opens the race (or the Olympic opening card). Shared by the globe, the
 * hub quick-race button and the header Race button.
 */
export function startMeet(meet: Meet): StartMeetResult {
  const fresh = useGameStore.getState().career;
  if (!fresh) return { ok: false, reason: 'No active career' };
  const check = canEnterMeet(fresh, meet);
  if (!check.ok) {
    const reason = check.reason ?? 'Cannot enter this meet.';
    useUiStore.getState().showToast(reason, 'warn');
    audioEngine.playUI('warning');
    return { ok: false, reason };
  }
  const setup = buildRaceSetup(fresh, meet, useSettingsStore.getState());
  audioEngine.playUI('confirm');
  if (meet.olympic) {
    // Olympic meets start with the Opening Ceremony flavour card.
    useUiStore.getState().promptOlympicIntro(setup);
  } else {
    useUiStore.getState().startRace(setup);
  }
  return { ok: true, reason: null };
}

/**
 * Instant Simulate action: checks entry, runs the race engine headlessly and
 * opens the post-race summary straight away (no 3D race session).
 */
export function simulateMeet(meet: Meet): StartMeetResult {
  const fresh = useGameStore.getState().career;
  if (!fresh) return { ok: false, reason: 'No active career' };
  const check = canEnterMeet(fresh, meet);
  if (!check.ok) {
    const reason = check.reason ?? 'Cannot enter this meet.';
    useUiStore.getState().showToast(reason, 'warn');
    audioEngine.playUI('warning');
    return { ok: false, reason };
  }
  const setup = buildRaceSetup(fresh, meet, useSettingsStore.getState());
  let outcome;
  try {
    outcome = simulateRace(setup);
  } catch {
    useUiStore.getState().showToast('Could not simulate this race.', 'warn');
    return { ok: false, reason: 'Simulation failed' };
  }
  const result = useGameStore.getState().finishRace(setup, outcome);
  if (!result) {
    useUiStore.getState().showToast('Could not simulate this race.', 'warn');
    return { ok: false, reason: 'Simulation failed' };
  }
  audioEngine.playUI('confirm');
  useUiStore.getState().showSimResult(setup, result);
  return { ok: true, reason: null };
}
