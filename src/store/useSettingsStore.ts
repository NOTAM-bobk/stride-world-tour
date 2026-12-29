import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { SettingsState } from '../types';

export const DEFAULT_SETTINGS: SettingsState = {
  masterVolume: 0.8,
  sfxVolume: 0.8,
  voiceVolume: 0.75,
  cameraMode: 'THIRD_PERSON',
  headBob: true,
  screenShake: true,
  colorblindLines: false,
  subtitlesOnly: false,
  announcerEnabled: true,
  difficulty: 'COMPETITIVE',
  ghosts: { pr: true, sb: false, wr: false },
};

interface SettingsStore extends SettingsState {
  setSetting: <K extends keyof SettingsState>(key: K, value: SettingsState[K]) => void;
  setGhost: (kind: keyof SettingsState['ghosts'], value: boolean) => void;
  cycleGhosts: () => keyof SettingsState['ghosts'] | 'ALL' | 'OFF';
  resetSettings: () => void;
  replaceSettings: (partial: Partial<SettingsState>) => void;
}

const GHOST_CYCLE: Array<{ pr: boolean; sb: boolean; wr: boolean }> = [
  { pr: true, sb: false, wr: false },
  { pr: false, sb: true, wr: false },
  { pr: false, sb: false, wr: true },
  { pr: true, sb: true, wr: true },
  { pr: false, sb: false, wr: false },
];

export const useSettingsStore = create<SettingsStore>()(
  persist(
    (set, get) => ({
      ...DEFAULT_SETTINGS,
      setSetting: (key, value) => set({ [key]: value } as Partial<SettingsStore>),
      setGhost: (kind, value) => set({ ghosts: { ...get().ghosts, [kind]: value } }),
      cycleGhosts: () => {
        const g = get().ghosts;
        const idx = GHOST_CYCLE.findIndex((c) => c.pr === g.pr && c.sb === g.sb && c.wr === g.wr);
        const next = GHOST_CYCLE[(idx + 1) % GHOST_CYCLE.length];
        set({ ghosts: next });
        if (next.pr && next.sb && next.wr) return 'ALL';
        if (!next.pr && !next.sb && !next.wr) return 'OFF';
        if (next.pr) return 'pr';
        if (next.sb) return 'sb';
        return 'wr';
      },
      resetSettings: () => set({ ...DEFAULT_SETTINGS, ghosts: { ...DEFAULT_SETTINGS.ghosts } }),
      replaceSettings: (partial) => {
        const base = { ...DEFAULT_SETTINGS };
        const next: Partial<SettingsStore> = {};
        if (partial && typeof partial === 'object') {
          (Object.keys(base) as (keyof SettingsState)[]).forEach((k) => {
            if (partial[k] !== undefined) {
              if (k === 'ghosts') {
                const g = partial.ghosts;
                if (g && typeof g === 'object') {
                  (next as Record<string, unknown>).ghosts = { ...base.ghosts, ...g };
                }
              } else {
                (next as Record<string, unknown>)[k] = partial[k];
              }
            }
          });
        }
        set(next);
      },
    }),
    { name: 'stride-settings-v1', version: 1 },
  ),
);
