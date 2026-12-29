import type { GearLoadout, GearSlot, GearSlotDef, GearTiers, RunnerStats, StatKey } from '../types';

export const EMPTY_GEAR: GearLoadout = {
  shoesId: 'shoes_0',
  jerseyId: 'jersey_0',
  socksId: 'socks_0',
  shortsId: 'shorts_0',
};

export const GEAR_SLOTS: GearSlotDef[] = [
  {
    slot: 'shoes',
    label: 'Shoes',
    icon: 'shoe',
    tiers: [
      {
        id: 'shoes_0',
        name: 'Trainers',
        cost: 0,
        bonus: {},
        blurb: 'Everyday cushioned trainers. Comfy, a little heavy.',
        swatch: '#94A3B8',
      },
      {
        id: 'shoes_1',
        name: 'Basic Spikes',
        cost: 120,
        bonus: { topSpeed: 2, acceleration: 2 },
        blurb: 'Your first pair of pins. Instant grip on the track.',
        swatch: '#F5F1E6',
      },
      {
        id: 'shoes_2',
        name: 'Carbon Racers',
        cost: 450,
        bonus: { topSpeed: 5, acceleration: 4, kick: 2 },
        blurb: 'A carbon plate snaps back with every stride.',
        swatch: '#C6F135',
      },
      {
        id: 'shoes_3',
        name: 'Super-Spikes / Aero XC',
        cost: 1100,
        bonus: { topSpeed: 8, acceleration: 6, kick: 3, jump: 2 },
        blurb: 'Top-shelf propulsion with aggressive mud lugs.',
        swatch: '#46D4F5',
      },
    ],
  },
  {
    slot: 'jersey',
    label: 'Jersey',
    icon: 'jersey',
    tiers: [
      {
        id: 'jersey_0',
        name: 'Cotton Tee',
        cost: 0,
        bonus: {},
        blurb: 'Heavy cotton tee. It soaks up sweat and heat.',
        swatch: '#CBD5E1',
      },
      {
        id: 'jersey_1',
        name: 'Team Singlet',
        cost: 100,
        bonus: { form: 2 },
        blurb: 'Light team singlet in your school colors.',
        swatch: '#F5F1E6',
      },
      {
        id: 'jersey_2',
        name: 'Aero Mesh',
        cost: 380,
        bonus: { form: 4, stamina: 2 },
        blurb: 'Breathable mesh panels keep you cool and efficient.',
        swatch: '#46D4F5',
      },
      {
        id: 'jersey_3',
        name: 'Pro Elite Kit',
        cost: 950,
        bonus: { form: 6, stamina: 4, kick: 2 },
        blurb: 'Wind-tunnel fabric worn by the pros.',
        swatch: '#FFC53D',
      },
    ],
  },
  {
    slot: 'socks',
    label: 'Socks',
    icon: 'sock',
    tiers: [
      {
        id: 'socks_0',
        name: 'Crew Socks',
        cost: 0,
        bonus: {},
        blurb: 'Standard cotton crew socks.',
        swatch: '#E2E8F0',
      },
      {
        id: 'socks_1',
        name: 'Quarter Socks',
        cost: 60,
        bonus: { recovery: 2 },
        blurb: 'Light quarter socks with a touch more support.',
        swatch: '#F5F1E6',
      },
      {
        id: 'socks_2',
        name: 'Compression Socks',
        cost: 220,
        bonus: { recovery: 4, kick: 2 },
        blurb: 'Graduated compression keeps the calves fresh.',
        swatch: '#C6F135',
      },
      {
        id: 'socks_3',
        name: 'Carbon-Weave Aero',
        cost: 600,
        bonus: { recovery: 6, kick: 4, form: 2 },
        blurb: 'Feather-light weave tuned for fast finishes.',
        swatch: '#7B5BE8',
      },
    ],
  },
  {
    slot: 'shorts',
    label: 'Shorts',
    icon: 'shorts',
    tiers: [
      {
        id: 'shorts_0',
        name: 'Gym Shorts',
        cost: 0,
        bonus: {},
        blurb: 'Baggy gym shorts that catch the wind.',
        swatch: '#64748B',
      },
      {
        id: 'shorts_1',
        name: '3" Split Shorts',
        cost: 90,
        bonus: { stamina: 2 },
        blurb: 'Classic racing splits. Freedom to stride.',
        swatch: '#0A1322',
      },
      {
        id: 'shorts_2',
        name: 'Pro Racing Tights',
        cost: 340,
        bonus: { stamina: 4, form: 2 },
        blurb: 'Compression tights that reduce muscle wobble.',
        swatch: '#1D4ED8',
      },
      {
        id: 'shorts_3',
        name: 'Elite Half-Tights',
        cost: 850,
        bonus: { stamina: 6, form: 4, topSpeed: 2 },
        blurb: 'Sleek half-tights with aero seams.',
        swatch: '#E8552F',
      },
    ],
  },
];

export const GEAR_SLOT_MAP: Record<GearSlot, GearSlotDef> = Object.fromEntries(
  GEAR_SLOTS.map((s) => [s.slot, s]),
) as Record<GearSlot, GearSlotDef>;

export function getGearTiers(loadout: GearLoadout): GearTiers {
  const tierOf = (slot: GearSlot, id: string) => {
    const idx = GEAR_SLOT_MAP[slot].tiers.findIndex((t) => t.id === id);
    return idx < 0 ? 0 : idx;
  };
  return {
    shoes: tierOf('shoes', loadout.shoesId),
    jersey: tierOf('jersey', loadout.jerseyId),
    socks: tierOf('socks', loadout.socksId),
    shorts: tierOf('shorts', loadout.shortsId),
  };
}

export function gearBonus(loadout: GearLoadout): Partial<RunnerStats> {
  const tiers = getGearTiers(loadout);
  const total: Partial<RunnerStats> = {};
  (Object.keys(tiers) as GearSlot[]).forEach((slot) => {
    const bonus = GEAR_SLOT_MAP[slot].tiers[tiers[slot]].bonus;
    (Object.keys(bonus) as StatKey[]).forEach((k) => {
      total[k] = (total[k] ?? 0) + (bonus[k] ?? 0);
    });
  });
  return total;
}

export function gearTierInfo(loadout: GearLoadout) {
  return getGearTiers(loadout);
}

export interface OutfitVisuals {
  shoes: string;
  sockHeight: number; // meters
  sockColor: string;
  shortStyle: 'baggy' | 'split' | 'tights' | 'half';
  shortsColor: string;
  shortsTrim: string;
  jersey: 'tee' | 'singlet' | 'mesh' | 'elite';
  jerseyColor: string;
  jerseyTrim: string;
  armCoverage: number; // 0..1 sleeve coverage
  swoosh: string | null;
}

export function getOutfitVisuals(loadout: GearLoadout, primary: string, secondary: string): OutfitVisuals {
  const t = getGearTiers(loadout);
  const shoeColors = ['#CBD5E1', '#F8FAFC', '#C6F135', '#46D4F5'];
  const sockColors = ['#F1F5F9', '#F5F1E6', '#C6F135', '#7B5BE8'];
  const sockHeights = [0.26, 0.2, 0.34, 0.22];
  return {
    shoes: shoeColors[t.shoes],
    sockHeight: sockHeights[t.socks],
    sockColor: sockColors[t.socks],
    shortStyle: (['baggy', 'split', 'tights', 'half'] as const)[t.shorts],
    shortsColor: t.shorts === 0 ? '#4B5563' : secondary,
    shortsTrim: primary,
    jersey: (['tee', 'singlet', 'mesh', 'elite'] as const)[t.jersey],
    jerseyColor: primary,
    jerseyTrim: secondary,
    armCoverage: t.jersey === 0 ? 0.85 : t.jersey === 1 ? 0.08 : t.jersey === 2 ? 0.38 : 0.18,
    swoosh: t.jersey >= 2 ? '#FFC53D' : null,
  };
}
