import type { Difficulty, Division, EventDef, EventId, RunnerStats, StatKey, Weather, WeatherKind } from '../types';
import { worldRecordFor } from '../data/events';
import { clamp } from '../utils/hash';

/**
 * Race physics formulas shared by the live engine, AI calibration and the
 * career progression code. Everything is deterministic and unit-friendly.
 */

export interface EffectiveStats extends RunnerStats {}

export const STAT_KEYS: StatKey[] = [
  'topSpeed',
  'acceleration',
  'stamina',
  'form',
  'kick',
  'jump',
  'recovery',
];

export const STAT_META: Record<StatKey, { label: string; short: string; blurb: string; color: string }> = {
  topSpeed: {
    label: 'Top Speed',
    short: 'SPD',
    blurb: 'Raises your top speed cap. Critical for 400m/800m and finishing kicks.',
    color: '#E8552F',
  },
  acceleration: {
    label: 'Acceleration',
    short: 'ACC',
    blurb: 'Sharper start burst, faster surge response and quicker exits from bends.',
    color: '#FF7E52',
  },
  stamina: {
    label: 'Stamina',
    short: 'STA',
    blurb: 'Grows your energy pool and slows how fast stamina drains.',
    color: '#C6F135',
  },
  form: {
    label: 'Form',
    short: 'FRM',
    blurb: 'Makes cruise pace cheaper, improves drafting and helps at altitude.',
    color: '#45D6C4',
  },
  kick: {
    label: 'Kick',
    short: 'KCK',
    blurb: 'Fills the kick gauge faster and makes every closing burst stronger.',
    color: '#F25F6B',
  },
  jump: {
    label: 'Jump',
    short: 'JMP',
    blurb: 'Widens the perfect jump window and cuts water-pit and mud slowdown.',
    color: '#FFC53D',
  },
  recovery: {
    label: 'Recovery',
    short: 'REC',
    blurb: 'Restores more weekly energy, lowers strain and shortens rehab time.',
    color: '#4FBF83',
  },
};

export const DIFFICULTY_META: Record<Difficulty, { label: string; blurb: string; drain: number; botPower: number; jumpWindow: number; kickBonus: number }> = {
  CASUAL: {
    label: 'Arcade Casual',
    blurb: 'Forgiving stamina drain, wider jump timing and a friendlier field.',
    drain: 0.82,
    botPower: -5,
    jumpWindow: 1.35,
    kickBonus: 0.15,
  },
  COMPETITIVE: {
    label: 'Competitive',
    blurb: 'The balanced default. Smart pacing and clean jumps are rewarded.',
    drain: 1.0,
    botPower: 0,
    jumpWindow: 1.0,
    kickBonus: 0,
  },
  PURIST: {
    label: 'Purist',
    blurb: 'Tighter pacing, sharper AI kickers and a narrower jump window.',
    drain: 1.1,
    botPower: 5,
    jumpWindow: 0.88,
    kickBonus: 0,
  },
};

/** Race power: how fast a runner is for a given stat spread. Range ~15..110. */
export function runnerPower(stats: RunnerStats): number {
  return (
    0.5 * stats.topSpeed +
    0.15 * stats.acceleration +
    0.1 * stats.stamina +
    0.1 * stats.form +
    0.15 * stats.kick
  );
}

/** Speed multiplier vs the event's par speed. */
export function speedFactor(power: number): number {
  return 0.86 + clamp(power, 0, 135) * 0.0036;
}

export function eventBaseSpeed(event: EventDef): number {
  return event.courseMeters / event.baseDuration;
}

/**
 * Stride cycles per second for a runner at world speed `v` (m/s). Fast
 * runners lengthen their stride, so cadence rises gently and caps at a
 * smooth, readable rate instead of spinning faster than the eye can follow.
 */
export function strideRateFor(v: number): number {
  return clamp(0.95 + Math.max(0, v) * 0.185, 0.95, 3.15);
}

/**
 * Realistic race clock. The simulation still runs a compact race (e.g. ~88 s
 * for a cross-country 5K), but the clock ticks fast and every displayed or
 * saved time is multiplied by `gameTimeScale` so a 5K finishes around 13–16
 * minutes, a 1500 m around 3:50, a 100 m-style sprint in ~10 s and so on.
 *
 * `baseDuration * PAR_WR_RATIO` is the game-clock time of a world-record run
 * (the original tuning), so the scale is simply realistic WR / game WR.
 */
export const PAR_WR_RATIO = 0.88;

export function gameTimeScale(event: EventDef, division: Division = 'MALE'): number {
  return worldRecordFor(event, division) / Math.max(0.001, event.baseDuration * PAR_WR_RATIO);
}

/** Convert game-clock seconds to realistic race seconds. */
export function toRealTime(event: EventDef, gameSeconds: number, division: Division = 'MALE'): number {
  return gameSeconds * gameTimeScale(event, division);
}

/** Convert realistic race seconds back to game-clock seconds. */
export function toGameTime(event: EventDef, realSeconds: number, division: Division = 'MALE'): number {
  return realSeconds / gameTimeScale(event, division);
}

/** Cloud cover 0..1 for each weather kind (also a fallback for old saves). */
export const CLOUDINESS: Record<WeatherKind, number> = {
  CLEAR: 0.05,
  WARM: 0.12,
  HOT: 0.05,
  COOL: 0.45,
  RAIN: 0.85,
  HEADWIND: 0.4,
  TAILWIND: 0.3,
  HUMID: 0.35,
  OVERCAST: 0.9,
  STORM: 1,
};

/**
 * Weather changes during a race: cloud cover slowly builds from the opening
 * straight, overcast skies start to drizzle late, and rain gets heavier.
 * It returns a new Weather object without touching the meet's base weather.
 */
export function weatherAtProgress(weather: Weather, progress: number): Weather {
  const p = clamp(progress, 0, 1);
  if (!p) return weather;
  const baseCloud = typeof weather.cloud === 'number' ? weather.cloud : (CLOUDINESS[weather.kind] ?? 0);
  const cloud = clamp(baseCloud + (0.92 - baseCloud) * Math.pow(p, 1.25), 0, 1);
  let rain = weather.rain;
  switch (weather.kind) {
    case 'RAIN':
      rain = Math.min(1, weather.rain * (0.8 + 0.3 * p));
      break;
    case 'STORM':
      rain = Math.min(1, weather.rain * (0.78 + 0.28 * p));
      break;
    case 'OVERCAST':
      rain = Math.max(weather.rain, p > 0.45 ? ((p - 0.45) / 0.55) * 0.65 : 0);
      break;
    case 'COOL':
    case 'HEADWIND':
      rain = Math.max(weather.rain, p > 0.55 ? ((p - 0.55) / 0.45) * 0.55 : 0);
      break;
    case 'CLEAR':
    case 'WARM':
    case 'HOT':
    case 'HUMID':
    case 'TAILWIND':
    default:
      rain = Math.max(weather.rain, p > 0.7 ? ((p - 0.7) / 0.3) * 0.55 : 0);
      break;
  }
  // Live sky label and icon for the HUD: clear skies turn grey, then it rains.
  let label = weather.label;
  let icon = weather.icon;
  if (weather.kind !== 'RAIN' && weather.kind !== 'STORM') {
    if (rain >= 0.34) {
      label = 'Rain getting heavier';
      icon = 'rain';
    } else if (rain >= 0.06) {
      label = 'Light rain';
      icon = 'rain';
    } else if (cloud - baseCloud >= 0.18) {
      label = cloud >= 0.55 ? 'Overcast skies' : 'Clouds building';
      icon = 'cloud';
    }
  }
  return { ...weather, cloud, rain, label, icon };
}

/**
 * Realistic cruise speed (km/h) for each event. The 3D race compresses long
 * races into short, watchable game-clock runs, so raw game metres per second
 * are not real running speeds. The HUD multiplies the current pace relative
 * to event par by these values, so a cross-country run reads ~17 km/h instead
 * of ~70 km/h.
 */
export const REAL_BASE_KPH: Record<EventId, number> = {
  '200m': 34,
  '400m': 31.5,
  '600m': 28.5,
  '800m': 26.5,
  '1000m': 25,
  '1500m': 24,
  '2000m_SC': 23,
  '3000m_SC': 22,
  '5000m': 21.5,
  '10000m': 20.5,
  XC_5K: 17.5,
  XC_6K: 17,
  XC_8K: 16.5,
  XC_10K: 16,
};

/** Convert a game-world speed (m/s) to a realistic running speed in km/h. */
export function displaySpeedKph(gameSpeed: number, event: EventDef): number {
  const par = eventBaseSpeed(event);
  if (!Number.isFinite(par) || par <= 0) return 0;
  const kph = (gameSpeed / par) * (REAL_BASE_KPH[event.id] ?? 18);
  return Math.max(0, kph);
}

export function cruiseSpeedFor(event: EventDef, power: number): number {
  return eventBaseSpeed(event) * speedFactor(power);
}

export const EFFORT_MULT = {
  TUCK: 0.85,
  CRUISE: 1.0,
  SURGE: 1.075,
} as const;

export const KICK_MIN_GAUGE = 30;

export function kickSpeedMult(kickStat: number, coachBonus: number, closing: boolean, difficultyBonus: number): number {
  const base = 1.2 + kickStat * 0.0018 + coachBonus + difficultyBonus;
  return base * (closing ? 1.08 : 1);
}

/** Drafting: energy drain multiplier while tucked behind another runner. */
export function draftDrainFactor(weather: Weather, form: number, isXc: boolean): number {
  let base = 0.73;
  if (weather.wind === 'HEAD') base = 0.64;
  else if (weather.wind === 'TAIL') base = 0.84;
  else if (weather.wind === 'CROSS') base = 0.76;
  if (isXc) base += 0.04;
  // Better form gets more out of the slipstream (down to ~20% saving floor).
  return clamp(base + Math.max(0, form - 30) * 0.0007, 0.62, 0.86);
}

export function altitudeDrainFactor(elevation: number, mode: string, form: number, stamina: number): number {
  if (mode === 'INDOOR') return 1;
  if (elevation < 600) return 1;
  const raw = (elevation / 4000) * 0.42;
  const mitigation = clamp((form + stamina) / 360, 0, 0.22);
  return 1 + raw * (1 - mitigation);
}

export function weatherDrainFactor(weather: Weather, mode: string): number {
  if (mode === 'INDOOR') return 1;
  let f = 1;
  f *= 1 + weather.heat * 0.11;
  if (weather.kind === 'HUMID') f *= 1.05;
  if (weather.kind === 'OVERCAST') f *= 1.01;
  if (weather.kind === 'RAIN') f *= 1.025;
  if (weather.kind === 'STORM') f *= 1.075;
  // Rain that builds during a clear race also makes the legs work harder.
  if (weather.kind !== 'RAIN' && weather.kind !== 'STORM' && weather.rain > 0.05) {
    f *= 1 + weather.rain * 0.06;
  }
  // Wet grass and mud sap the legs more in cross country.
  if (mode === 'XC' && weather.rain > 0.35) f *= 1.03;
  return f;
}

export function weatherSpeedFactor(weather: Weather, mode: string): number {
  if (mode === 'INDOOR') return 1;
  let f = 1;
  if (weather.wind === 'HEAD') f *= 0.992;
  if (weather.wind === 'TAIL') f *= 1.008;
  if (weather.kind === 'OVERCAST') f *= 0.998;
  if (weather.kind === 'RAIN') f *= 0.993;
  if (weather.kind === 'STORM') f *= 0.982;
  // Rain that starts late in a clear race slows the pace as it gets heavier.
  if (weather.kind !== 'RAIN' && weather.kind !== 'STORM' && weather.rain > 0.05) {
    f *= 1 - weather.rain * 0.02;
  }
  if (mode === 'XC' && weather.rain > 0.5) f *= 0.993;
  return f;
}

export function ratingPointsFor(placement: number, championship: boolean): number {
  const table = [12, 10, 8, 7, 6, 5, 4, 3, 2, 2, 1, 1, 1, 1, 1, 1];
  const base = table[Math.min(placement - 1, table.length - 1)] ?? 1;
  return championship ? Math.ceil(base * 1.5) : base;
}

export function placementXp(placement: number, fieldSize: number): number {
  const table: Record<number, number> = { 1: 80, 2: 65, 3: 52, 4: 42, 5: 34, 6: 28 };
  const base = table[placement] ?? 16;
  const scale = fieldSize >= 12 ? 1.1 : 1;
  return Math.round((base + 15) * scale);
}

/** Prize-money share by finishing position; the pool is fully distributed. */
export function placementPurseShare(placement: number, fieldSize: number): number {
  const table = [0.34, 0.2, 0.13, 0.09, 0.06, 0.045, 0.035, 0.03, 0.025, 0.02, 0.015, 0.01];
  const active = table.slice(0, Math.min(fieldSize, table.length));
  const total = active.reduce((a, b) => a + b, 0);
  return (active[placement - 1] ?? 0) / total;
}

export function medalForPlacement(placement: number): 'gold' | 'silver' | 'bronze' | null {
  if (placement === 1) return 'gold';
  if (placement === 2) return 'silver';
  if (placement === 3) return 'bronze';
  return null;
}

/** Focus events for each specialty. */
export const FOCUS_EVENT_MAP: Record<string, string[]> = {
  SPRINT: ['200m', '400m', '600m'],
  MIDDLE: ['600m', '800m', '1000m', '1500m'],
  STEEPLE: ['2000m_SC', '3000m_SC'],
  DISTANCE: ['5000m', '10000m'],
  XC: ['XC_5K', 'XC_6K', 'XC_8K', 'XC_10K'],
};

export function isFocusEvent(focus: string, eventId: string): boolean {
  return (FOCUS_EVENT_MAP[focus] ?? []).includes(eventId);
}
