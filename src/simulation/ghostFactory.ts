import type { CareerState, EventDef, GhostSpec } from '../types';
import { formatTime } from '../utils/format';
import { buildWorldRecordGhost } from './aiBots';

export { buildWorldRecordGhost };

/** Collects the saved PR/SB ghost profiles for an event (WR is added by the caller). */
export function createGhostSpecs(career: CareerState, event: EventDef): GhostSpec[] {
  const out: GhostSpec[] = [];
  const pr = career.ghostPR[event.id];
  if (pr && pr.samples.length > 1) {
    out.push({ kind: 'PR', label: `PR ${formatTime(pr.time)}`, time: pr.time, samples: pr.samples, color: '#46D4F5' });
  }
  const sb = career.ghostSB[event.id];
  if (sb && sb.samples.length > 1 && (!pr || Math.abs(sb.time - pr.time) > 0.01)) {
    out.push({ kind: 'SB', label: `SB ${formatTime(sb.time)}`, time: sb.time, samples: sb.samples, color: '#C6F135' });
  }
  return out;
}
