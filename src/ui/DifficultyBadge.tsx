import type { MeetDifficulty } from '../types';
import { MEET_DIFFICULTY_META } from '../simulation/calendarEngine';

interface DifficultyBadgeProps {
  difficulty?: MeetDifficulty;
  size?: 'sm' | 'md';
  /** Show the full label (\"Very Hard\") instead of the compact one. */
  long?: boolean;
}

/** Small colour-coded chip that tells the player how hard a meet's field is. */
export function DifficultyBadge({ difficulty = 'NORMAL', size = 'sm', long = false }: DifficultyBadgeProps) {
  const meta = MEET_DIFFICULTY_META[difficulty] ?? MEET_DIFFICULTY_META.NORMAL;
  const sizing = size === 'sm' ? '!px-1.5 !py-0 !text-[9px]' : '!px-2 !py-0.5 !text-[10px]';
  return (
    <span
      className={`chip font-black uppercase tracking-wider ${meta.tone} ${sizing}`}
      title={`${meta.label} meet — ${meta.blurb}`}
    >
      {long ? meta.label : meta.short}
    </span>
  );
}
