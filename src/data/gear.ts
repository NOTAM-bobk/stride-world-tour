import type { GearLoadout, GearSlot, GearSlotDef, GearTiers, RunnerStats, StatKey } from '../types';

export const EMPTY_GEAR: GearLoadout = {
  shoesId: 'shoes_0',
  jerseyId: 'jersey_0',
  socksId: 'socks_0',
  shortsId: 'shorts_0',
  nutritionId: 'nutrition_0',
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
        name: 'Nike Zoom Rival Multi',
        cost: 120,
        bonus: { topSpeed: 2, acceleration: 2 },
        blurb: 'Nike entry spikes for track and cross country. Instant grip.',
        swatch: '#F7EDD3',
      },
      {
        id: 'shoes_2',
        name: 'adidas Adizero Adios Pro 4',
        cost: 450,
        bonus: { topSpeed: 5, acceleration: 4, kick: 2 },
        blurb: 'Lightstrike Pro foam and carbon rods snap back with every stride.',
        swatch: '#FFD86B',
      },
      {
        id: 'shoes_3',
        name: 'Nike ZoomX Dragonfly',
        cost: 1100,
        bonus: { topSpeed: 8, acceleration: 6, kick: 3, jump: 2 },
        blurb: 'Nike distance spike with ZoomX foam and a full-length Pebax plate.',
        swatch: '#C6F135',
      },
      {
        id: 'shoes_4',
        name: 'ASICS Metaspeed Sky Paris',
        cost: 2200,
        bonus: { topSpeed: 10, acceleration: 7, kick: 4, jump: 2, stamina: 2 },
        blurb: 'Full-length carbon plate tuned for runners who lengthen their stride.',
        swatch: '#45D6C4',
      },
      {
        id: 'shoes_5',
        name: 'Nike Vaporfly 4',
        cost: 3600,
        bonus: { topSpeed: 12, acceleration: 8, kick: 5, jump: 3, stamina: 3 },
        blurb: 'ZoomX foam, a carbon plate and a feather-light upper. Race day, solved.',
        swatch: '#E8552F',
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
        name: 'Nike AeroSwift Singlet',
        cost: 100,
        bonus: { form: 2 },
        blurb: 'Featherweight Nike singlet that moves sweat away fast.',
        swatch: '#F7EDD3',
      },
      {
        id: 'jersey_2',
        name: 'adidas Adizero Jersey',
        cost: 380,
        bonus: { form: 4, stamina: 2 },
        blurb: 'adidas racing jersey with breathable mesh panels.',
        swatch: '#45D6C4',
      },
      {
        id: 'jersey_3',
        name: 'Nike Dri-FIT ADV AeroSwift',
        cost: 950,
        bonus: { form: 6, stamina: 4, kick: 2 },
        blurb: "Nike's lightest racing kit, shaped with wind-tunnel data.",
        swatch: '#FFC53D',
      },
      {
        id: 'jersey_4',
        name: 'On Race Tank',
        cost: 1750,
        bonus: { form: 8, stamina: 5, kick: 3 },
        blurb: "On's ultralight race tank with bonded seams and a mesh back.",
        swatch: '#C6F135',
      },
      {
        id: 'jersey_5',
        name: 'Tracksmith Twilight Singlet',
        cost: 2700,
        bonus: { form: 10, stamina: 7, kick: 4, recovery: 2 },
        blurb: "Tracksmith's race-day singlet in light, quick-dry fabric.",
        swatch: '#F25F6B',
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
        name: 'Nike Elite Lightweight Crew',
        cost: 60,
        bonus: { recovery: 2 },
        blurb: "Nike's sweat-wicking running crew with arch support.",
        swatch: '#F7EDD3',
      },
      {
        id: 'socks_2',
        name: 'CEP Compression Run Socks',
        cost: 220,
        bonus: { recovery: 4, kick: 2 },
        blurb: 'Medical-grade compression keeps the calves fresh.',
        swatch: '#C6F135',
      },
      {
        id: 'socks_3',
        name: 'Feetures Elite Light Cushion',
        cost: 600,
        bonus: { recovery: 6, kick: 4, form: 2 },
        blurb: 'Anatomical fit and targeted compression, with a lifetime guarantee.',
        swatch: '#45D6C4',
      },
      {
        id: 'socks_4',
        name: 'Balega Blister Resist',
        cost: 1200,
        bonus: { recovery: 7, kick: 4, form: 3 },
        blurb: 'Mohair and Drynamix blend that keeps heat and blisters away.',
        swatch: '#FFC53D',
      },
      {
        id: 'socks_5',
        name: 'Injinji Ultra Run Crew',
        cost: 2000,
        bonus: { recovery: 8, kick: 5, form: 4, stamina: 2 },
        blurb: 'Five-toe design lets every toe splay and push off freely.',
        swatch: '#E8552F',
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
        name: 'Nike Dri-FIT Stride 5" Shorts',
        cost: 90,
        bonus: { stamina: 2 },
        blurb: 'Lightweight Nike running shorts with a brief liner. Freedom to stride.',
        swatch: '#1E1712',
      },
      {
        id: 'shorts_2',
        name: '2XU MCS Run Compression Shorts',
        cost: 340,
        bonus: { stamina: 4, form: 2 },
        blurb: '2XU compression shorts that steady the quads and hamstrings.',
        swatch: '#2B955C',
      },
      {
        id: 'shorts_3',
        name: 'Nike AeroSwift Half Tight',
        cost: 850,
        bonus: { stamina: 6, form: 4, topSpeed: 2 },
        blurb: "Nike's pro half tight in stretchy, aero AeroSwift fabric.",
        swatch: '#E8552F',
      },
      {
        id: 'shorts_4',
        name: 'Soar Running Half Tights',
        cost: 1600,
        bonus: { stamina: 8, form: 5, topSpeed: 3 },
        blurb: "Soar's race-cut half tights in Italian performance fabric.",
        swatch: '#45D6C4',
      },
      {
        id: 'shorts_5',
        name: 'On Performance Half Tights',
        cost: 2600,
        bonus: { stamina: 10, form: 6, topSpeed: 4, recovery: 2 },
        blurb: "On's compressive race tights with bonded pockets and flat seams.",
        swatch: '#FFC53D',
      },
    ],
  },
  {
    slot: 'nutrition',
    label: 'Nutrition',
    icon: 'apple',
    tiers: [
      {
        id: 'nutrition_0',
        name: 'Water & Banana',
        cost: 0,
        bonus: {},
        blurb: 'Plain water and a banana. The original race fuel.',
        swatch: '#F7EDD3',
      },
      {
        id: 'nutrition_1',
        name: 'Gatorade Endurance Formula',
        cost: 80,
        bonus: { stamina: 2 },
        blurb: 'Electrolyte drink with extra sodium for long, hot efforts.',
        swatch: '#E8552F',
      },
      {
        id: 'nutrition_2',
        name: 'GU Energy Gel',
        cost: 220,
        bonus: { stamina: 3, kick: 2 },
        blurb: 'The classic race gel: fast carbs, electrolytes and amino acids.',
        swatch: '#FFC53D',
      },
      {
        id: 'nutrition_3',
        name: 'Maurten Gel 100',
        cost: 500,
        bonus: { stamina: 4, kick: 3, recovery: 1 },
        blurb: 'Hydrogel fuel with 25 g of carbs that is easy on the stomach.',
        swatch: '#45D6C4',
      },
      {
        id: 'nutrition_4',
        name: 'Precision Fuel & Hydration PF 90 Gel',
        cost: 1000,
        bonus: { stamina: 5, kick: 4, form: 2 },
        blurb: 'High-carb gel with 90 g of carbs per serve, for hard efforts.',
        swatch: '#C6F135',
      },
      {
        id: 'nutrition_5',
        name: 'SiS Beta Fuel Gel',
        cost: 1800,
        bonus: { stamina: 6, kick: 5, form: 3, recovery: 2 },
        blurb: 'Science in Sport carb gel in a 1:0.8 ratio, with 40 g of carbs per gel.',
        swatch: '#F25F6B',
      },
      {
        id: 'nutrition_6',
        name: 'Bicarb (Sodium Bicarbonate)',
        cost: 2400,
        bonus: { stamina: 4, form: 3, kick: 7 },
        blurb: 'Sodium bicarbonate shots buffer acid in the legs. Built for hard, fast finishes and a blistering closing kick.',
        swatch: '#8FD3FF',
      },
    ],
  },
];

export const GEAR_SLOT_MAP: Record<GearSlot, GearSlotDef> = Object.fromEntries(
  GEAR_SLOTS.map((s) => [s.slot, s]),
) as Record<GearSlot, GearSlotDef>;

export function getGearTiers(loadout: GearLoadout): GearTiers {
  const tierOf = (slot: GearSlot, id: string | undefined) => {
    const idx = GEAR_SLOT_MAP[slot].tiers.findIndex((t) => t.id === id);
    return idx < 0 ? 0 : idx;
  };
  return {
    shoes: tierOf('shoes', loadout.shoesId),
    jersey: tierOf('jersey', loadout.jerseyId),
    socks: tierOf('socks', loadout.socksId),
    shorts: tierOf('shorts', loadout.shortsId),
    nutrition: tierOf('nutrition', loadout.nutritionId),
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
  // One entry per gear tier (tier 0 is the free starter kit).
  const shoeColors = ['#CBD5E1', '#F8FAFC', '#FFD86B', '#C6F135', '#45D6C4', '#E8552F'];
  const sockColors = ['#F1F5F9', '#F7EDD3', '#C6F135', '#45D6C4', '#FFC53D', '#E8552F'];
  const sockHeights = [0.26, 0.2, 0.34, 0.22, 0.28, 0.2];
  const shortStyles = ['baggy', 'split', 'tights', 'half', 'half', 'tights'] as const;
  const jerseys = ['tee', 'singlet', 'mesh', 'elite', 'elite', 'mesh'] as const;
  const armCoverage = [0.85, 0.08, 0.38, 0.18, 0.12, 0.2];
  return {
    shoes: shoeColors[t.shoes],
    sockHeight: sockHeights[t.socks],
    sockColor: sockColors[t.socks],
    shortStyle: shortStyles[t.shorts],
    shortsColor: t.shorts === 0 ? '#4B5563' : secondary,
    shortsTrim: primary,
    jersey: jerseys[t.jersey],
    jerseyColor: primary,
    jerseyTrim: secondary,
    armCoverage: armCoverage[t.jersey],
    swoosh: t.jersey >= 2 ? '#FFC53D' : null,
  };
}
