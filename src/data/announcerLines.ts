/**
 * Announcer line library. Each key maps to variants; the id passed to the
 * AnnouncerEngine and the optional MP3 manifest is `${key}:${index}`.
 */
export type AnnouncerKey =
  | 'raceStart'
  | 'draft'
  | 'bestLine'
  | 'barrierClean'
  | 'waterSplash'
  | 'bellLap'
  | 'kick'
  | 'finalStraight'
  | 'finishWin'
  | 'finishPR'
  | 'finishWR'
  | 'finishOlympicGold'
  | 'finishPodium'
  | 'finishNormal'
  | 'injuryWarn'
  | 'olympicIntro'
  | 'rivalIntro';

export const ANNOUNCER_LINES: Record<AnnouncerKey, string[]> = {
  raceStart: [
    "Set... and they're off!",
    'Clean start out of the blocks — early battle for the inside rail!',
    'The gun is up and the field explodes away!',
  ],
  rivalIntro: [
    'And there is the rivalry renewed — eyes locked before the gun even fires!',
    'Old rivals on the same start line. This one is personal.',
  ],
  draft: [
    'Smart running tucked right behind the leader — saving those legs!',
    'Sitting in the slipstream, letting the leader do the work!',
  ],
  bestLine: [
    'Hugging the tangent, not giving away a single meter!',
    'Razor-sharp line through the bend!',
  ],
  barrierClean: [
    'Clean over the barrier — great hurdle form!',
    'Up and over, not a stride wasted!',
  ],
  waterSplash: [
    'Big splash at the water pit, keeps the momentum rolling!',
    'Right across the water jump, powering on!',
  ],
  bellLap: [
    "There's the bell! One lap to go — now we find out who's got it!",
    'The bell rings and the gloves come off!',
  ],
  kick: [
    'HERE COMES THE KICK! Shifting into another gear down the home straight!',
    'The kick is on — the field is in trouble!',
  ],
  finalStraight: [
    'Shoulder to shoulder for the tape — who wants it more?!',
    'Down the home straight and the crowd is on its feet!',
  ],
  finishWin: [
    'ACROSS THE LINE! What a statement, taking the win!',
    'First to the tape! Composed, patient and ruthless at the finish!',
  ],
  finishPR: [
    'ACROSS THE LINE! That is a brand-new Personal Record!',
    'The clock says PR — a new personal best!',
  ],
  finishWR: [
    'HISTORY! A NEW WORLD RECORD!',
    'A WORLD RECORD! The stadium cannot believe what it just saw!',
  ],
  finishOlympicGold: [
    'OLYMPIC CHAMPION! Pure greatness!',
    'OLYMPIC GOLD! A night that will live forever!',
  ],
  finishPodium: [
    'Onto the podium! A medal performance under the brightest lights!',
    'A podium finish — the hard work is paying off!',
  ],
  finishNormal: [
    'Across the line — a finish to build on.',
    'That is a wrap — the clock does not lie, back to work.',
  ],
  injuryWarn: [
    'Looks a bit tight heading into the turn — might need a recovery week after this one.',
    'That stride looked heavy. The medical team will want a look at that.',
  ],
  olympicIntro: [
    'The Olympic Games! Eighty thousand voices, one race, a lifetime of dreaming.',
    'This is the Olympic final — the whole world is watching.',
  ],
};

export function announcerLineId(key: AnnouncerKey, index: number): string {
  return `${key}:${index}`;
}
