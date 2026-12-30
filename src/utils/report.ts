import type { AchievementUnlock, CareerState, ChangeRow, SessionReport } from '../types';
import { STAT_KEYS, STAT_META } from '../simulation/racePhysics';

let reportSeq = 0;

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

/**
 * Build the "what changed" popup for a training session, life activity or
 * team-room task by comparing the career before and after the action.
 */
export function buildSessionReport(
  before: CareerState,
  after: CareerState,
  kind: SessionReport['kind'],
  title: string,
  subtitle: string,
  notes: string[],
  unlocked: AchievementUnlock[] = [],
): SessionReport {
  const rows: ChangeRow[] = [];
  const xpDelta = after.totalXp - before.totalXp;
  rows.push({ label: 'XP', icon: 'sparkle', kind: 'xp', before: before.totalXp, after: after.totalXp, delta: xpDelta });
  const energyBefore = Math.round(before.energy);
  const energyAfter = Math.round(after.energy);
  rows.push({ label: 'Energy', icon: 'heart', kind: 'energy', before: energyBefore, after: energyAfter, delta: energyAfter - energyBefore });
  const strainBefore = round1(before.strain);
  const strainAfter = round1(after.strain);
  rows.push({ label: 'Strain', icon: 'shield', kind: 'strain', before: strainBefore, after: strainAfter, delta: round1(after.strain - before.strain) });
  const moneyBefore = Math.round(before.money);
  const moneyAfter = Math.round(after.money);
  rows.push({ label: 'Cash', icon: 'briefcase', kind: 'money', before: moneyBefore, after: moneyAfter, delta: moneyAfter - moneyBefore });
  const ratingBefore = before.rankProgress?.rating ?? 0;
  const ratingAfter = after.rankProgress?.rating ?? 0;
  rows.push({ label: 'Rating', icon: 'trend', kind: 'rating', before: ratingBefore, after: ratingAfter, delta: ratingAfter - ratingBefore });
  for (const key of STAT_KEYS) {
    if (after.stats[key] !== before.stats[key]) {
      rows.push({
        label: STAT_META[key].label,
        icon: 'trend',
        kind: 'stat',
        before: before.stats[key],
        after: after.stats[key],
        delta: after.stats[key] - before.stats[key],
      });
    }
  }
  if (after.gpa !== before.gpa) {
    rows.push({ label: 'GPA', icon: 'book', kind: 'gpa', before: before.gpa, after: after.gpa, delta: Math.round((after.gpa - before.gpa) * 100) / 100 });
  }
  return {
    id: ++reportSeq,
    kind,
    title,
    subtitle,
    rows,
    notes,
    unlocked,
  };
}
