import { create } from 'zustand';
import type { Callout, CalloutKind, HudSnapshot } from '../types';

interface RaceStore {
  hud: HudSnapshot | null;
  callouts: Callout[];
  caption: { text: string; id: number } | null;
  setHud: (hud: HudSnapshot) => void;
  pushCallout: (text: string, kind: CalloutKind) => void;
  clearCallouts: () => void;
  setCaption: (caption: { text: string; id: number } | null) => void;
  reset: () => void;
}

let calloutId = 0;
let captionId = 0;

export const useRaceStore = create<RaceStore>((set, get) => ({
  hud: null,
  callouts: [],
  caption: null,
  setHud: (hud) => set({ hud }),
  pushCallout: (text, kind) => {
    const id = ++calloutId;
    const existing = get().callouts;
    // Avoid stacking duplicates of the same callout text.
    const filtered = existing.filter((c) => c.text !== text).slice(-2);
    set({ callouts: [...filtered, { id, text, kind }] });
    window.setTimeout(() => {
      const cur = get().callouts;
      if (cur.some((c) => c.id === id)) {
        set({ callouts: cur.filter((c) => c.id !== id) });
      }
    }, 1950);
  },
  clearCallouts: () => set({ callouts: [] }),
  setCaption: (caption) => set({ caption: caption ? { ...caption, id: ++captionId } : null }),
  reset: () => set({ hud: null, callouts: [], caption: null }),
}));
