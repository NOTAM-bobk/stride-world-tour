import type { RivalState, RivalTone } from '../types';
import { hashInt, roundTo } from '../utils/hash';

/**
 * Rival story: trash talk, feuds that heat up with every head-to-head, and a
 * cash + XP payoff when you settle the score in a rematch.
 */

export const RIVAL_CALLOUT_LINES: string[] = [
  'I read your race plan. It ends with me in front of you.',
  'They put us in the same field? Easy money.',
  'Keep my lane warm. I will take it at the bell.',
  'You had a good week of training. Cute. I had a better one.',
  'Everybody talks about your kick. Nobody talks about mine.',
  'Run your race. I will run mine. Mine is faster.',
];

export const RIVAL_GLOAT_LINES: string[] = [
  'Told you. Stay behind me where you belong.',
  'Nice effort. Next time bring a faster pair of legs.',
  'That is another one for the highlight reel. My reel.',
  'You can keep the applause. I will keep the win.',
  'Same race, same result. Some things never change.',
];

export const RIVAL_SALT_LINES: string[] = [
  'Fluke. The wind helped you. Run it back.',
  'Enjoy it. It will not happen twice.',
  'One win and you think you are him? Rematch. Now.',
  'I was saving my legs for the final. Ask me again next time.',
  'You got me today. I am already planning the answer.',
];

export const RIVAL_REMATCH_CALLOUTS: string[] = [
  'No excuses this time. Same event, no place to hide.',
  'You wanted a rematch. Bring everything you have.',
  'One more dance. Loser stops talking.',
  'The whole tour is watching. Do not blink.',
];

export const RIVAL_PAYOFF_LINES: string[] = [
  'You settled it. The trash talk stops and the rivalry becomes respect.',
  'Rematch won. The feud is over and the bragging rights are yours.',
  'You beat them when it mattered most. The score is settled.',
];

function pickLine(lines: string[], seed: number): string {
  return lines[Math.abs(seed) % lines.length];
}

export function initialRivalTalk(rival: Pick<RivalState, 'id' | 'seed'>): string {
  return pickLine(RIVAL_CALLOUT_LINES, hashInt('rival-callout', rival.id, rival.seed));
}

export function rivalTalkFor(
  rival: Pick<RivalState, 'id' | 'seed' | 'wins' | 'losses'>,
  result: 'W' | 'L',
  rematch: boolean,
): { talk: string; tone: RivalTone } {
  const base = hashInt('rival-talk', rival.id, rival.seed, rival.wins, rival.losses, rematch ? 'rematch' : 'meet');
  if (rematch) {
    return {
      talk: pickLine(RIVAL_REMATCH_CALLOUTS, base + (result === 'L' ? 1 : 0)),
      tone: result === 'W' ? 'salt' : 'gloat',
    };
  }
  if (result === 'W') return { talk: pickLine(RIVAL_SALT_LINES, base), tone: 'salt' };
  return { talk: pickLine(RIVAL_GLOAT_LINES, base), tone: 'gloat' };
}

export interface RivalChapter {
  step: number;
  title: string;
  blurb: string;
}

/** Four-step story arc built from rivalry heat. */
export function rivalChapter(heat: number, settled: boolean): RivalChapter {
  if (settled) {
    return { step: 4, title: 'Settled', blurb: 'The feud is over. You won the rematch when it counted.' };
  }
  if (heat >= 75) {
    return { step: 3, title: 'Grudge match', blurb: 'One rematch win settles it. The payoff is on the line.' };
  }
  if (heat >= 50) {
    return { step: 2, title: 'Feud', blurb: 'The trash talk is personal now. Beat them in a rematch to settle it.' };
  }
  if (heat >= 25) {
    return { step: 1, title: 'Bad blood', blurb: 'Words have been exchanged. Another meeting turns up the heat.' };
  }
  return { step: 0, title: 'War of words', blurb: 'Your rival is already talking. Line up against them to answer on the track.' };
}

/** Cash and XP paid when the player settles the rivalry in a rematch. */
export function rivalPayoffMoney(rankIndex: number): number {
  return roundTo(160 * (1 + Math.max(0, rankIndex) * 0.5), 5);
}

export function rivalPayoffXp(rankIndex: number): number {
  return 45 + Math.max(0, rankIndex) * 15;
}

export function rivalPayoffLine(rival: Pick<RivalState, 'id' | 'seed'>): string {
  return pickLine(RIVAL_PAYOFF_LINES, hashInt('rival-payoff', rival.id, rival.seed));
}
