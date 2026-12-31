import type { TeamTaskId } from '../types';

export interface TeamTaskDef {
  id: TeamTaskId;
  name: string;
  icon: string;
  color: string;
  blurb: string;
  xp: number;
  /** Energy change: negative drains, positive restores. */
  energy: number;
  strain: number;
  countsAs: 'TRAIN' | 'RECOVER';
}

/**
 * Free weekly team-room tasks. They are open from the first week so the Team
 * screen always has something useful to do, before coaches and sponsors open.
 */
export const TEAM_TASKS: TeamTaskDef[] = [
  {
    id: 'teamPractice',
    name: 'Squad Session',
    icon: 'users',
    color: '#45D6C4',
    blurb: 'Train with the whole team. A free extra session that earns XP and sharpens race form.',
    xp: 18,
    energy: -8,
    strain: 3,
    countsAs: 'TRAIN',
  },
  {
    id: 'pepTalk',
    name: "Captain's Pep Talk",
    icon: 'heart',
    color: '#C6F135',
    blurb: 'Sit down with the team captain. A free pick-me-up that restores energy and calms strain.',
    xp: 6,
    energy: 7,
    strain: -5,
    countsAs: 'RECOVER',
  },
];

export const TEAM_TASK_MAP: Record<string, TeamTaskDef> = Object.fromEntries(TEAM_TASKS.map((t) => [t.id, t]));
