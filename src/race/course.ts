import * as THREE from 'three';
import type { EventDef, RaceMode } from '../types';
import { clamp } from '../utils/hash';

/* ------------------------------------------------------------------ *
 * Course geometry
 * - Track: an oval (400m outdoor / 200m indoor arena). Progress `s` is
 *   mapped to a lap fraction; lateral coordinate `lat` runs from the inside
 *   curb (0) to the outside edge (width).
 * - Cross country: a spline trail on rolling terrain. It is a closed loop for
 *   some events and an open point-to-point path (start and finish in different
 *   places) for others. `lat` is signed (negative = inside / left of
 *   centerline, positive = outside / right).
 * ------------------------------------------------------------------ */

export interface Pose {
  x: number;
  y: number;
  z: number;
  tx: number;
  tz: number;
  nx: number;
  nz: number;
}

export interface TrackLayout {
  indoor: boolean;
  straight: number;
  innerRadius: number;
  centerRadius: number;
  width: number;
  lanes: number;
  laneWidth: number;
  loopMeters: number;
  straightFrac: number;
  curveFrac: number;
}

function makeTrackLayout(
  indoor: boolean,
  laneWidth: number,
  lanes: number,
  innerRadius: number,
  straight: number,
  loopMeters: number,
): TrackLayout {
  const width = laneWidth * lanes;
  const centerRadius = innerRadius + width / 2;
  const total = 2 * straight + 2 * Math.PI * centerRadius;
  return {
    indoor,
    straight,
    innerRadius,
    centerRadius,
    width,
    lanes,
    laneWidth,
    loopMeters,
    straightFrac: straight / total,
    curveFrac: (Math.PI * centerRadius) / total,
  };
}

const OUTDOOR_LAYOUT = makeTrackLayout(false, 1.22, 8, 36.5, 84.39, 400);
const INDOOR_LAYOUT = makeTrackLayout(true, 1.0, 6, 17.5, 35, 200);

export function getTrackLayout(indoor: boolean): TrackLayout {
  return indoor ? INDOOR_LAYOUT : OUTDOOR_LAYOUT;
}

export interface OvalPoint {
  x: number;
  z: number;
  tx: number;
  tz: number;
  nx: number;
  nz: number;
  onCurve: boolean;
}

/** Point on the oval centerline offset by `offset` (positive = outward). */
export function ovalPoint(uRaw: number, offset: number, layout: TrackLayout): OvalPoint {
  const u = ((uRaw % 1) + 1) % 1;
  const { straight: S, centerRadius: R, straightFrac: sf, curveFrac: cf } = layout;
  let x = 0;
  let z = 0;
  let tx = 1;
  let tz = 0;
  let nx = 0;
  let nz = 1;
  let onCurve = false;

  if (u < sf) {
    // Home straight: heading +x, outward is +z.
    const t = u / sf;
    x = -S / 2 + t * S;
    z = R;
    tx = 1;
    tz = 0;
    nx = 0;
    nz = 1;
  } else if (u < sf + cf) {
    // Right-hand bend: center (+S/2, 0), phi from +90deg to -90deg.
    const t = (u - sf) / cf;
    const phi = Math.PI / 2 - t * Math.PI;
    x = S / 2 + R * Math.cos(phi);
    z = R * Math.sin(phi);
    tx = Math.sin(phi);
    tz = -Math.cos(phi);
    nx = Math.cos(phi);
    nz = Math.sin(phi);
    onCurve = true;
  } else if (u < 2 * sf + cf) {
    // Back straight: heading -x, outward is -z.
    const t = (u - sf - cf) / sf;
    x = S / 2 - t * S;
    z = -R;
    tx = -1;
    tz = 0;
    nx = 0;
    nz = -1;
  } else {
    // Left-hand bend: center (-S/2, 0), phi from -90deg to -270deg.
    const t = (u - 2 * sf - cf) / cf;
    const phi = -Math.PI / 2 - t * Math.PI;
    x = -S / 2 + R * Math.cos(phi);
    z = R * Math.sin(phi);
    tx = Math.sin(phi);
    tz = -Math.cos(phi);
    nx = Math.cos(phi);
    nz = Math.sin(phi);
    onCurve = true;
  }

  return { x: x + nx * offset, z: z + nz * offset, tx, tz, nx, nz, onCurve };
}

/* ----------------------------- Cross country ----------------------------- */

export interface XcHill {
  x: number;
  z: number;
  height: number;
  radius: number;
}

/** Rolling terrain height, plus any big hills from the course definition. */
export function xcHeightAt(x: number, z: number, hills?: XcHill[]): number {
  let h =
    1.7 * Math.sin(x * 0.028 + 0.4) +
    1.25 * Math.cos(z * 0.036 - 0.3) +
    0.8 * Math.sin((x - z) * 0.05 + 1.1) +
    0.22 * Math.sin(x * 0.11) * Math.cos(z * 0.09);
  if (hills) {
    for (const hill of hills) {
      const dx = x - hill.x;
      const dz = z - hill.z;
      const d2 = dx * dx + dz * dz;
      const r2 = hill.radius * hill.radius;
      if (d2 < r2 * 6) h += hill.height * Math.exp(-d2 / (2 * r2));
    }
  }
  return h;
}

export type XcCourseKey = 'river' | 'ridge' | 'forest' | 'championship';

export interface XcCourseDef {
  name: string;
  /** True for start-to-finish courses (start and finish are different places). */
  open?: boolean;
  controls: [number, number][];
  mud: [number, number][];
  /** Big hills added on top of the rolling terrain on this course. */
  hills?: XcHill[];
}

/**
 * Four cross-country courses, all laid out on the same terrain. Each event's
 * `xcCourse` key picks the trail. Courses use fewer, longer bends instead of
 * tight switchbacks. The riverside and ridge courses are single loops; the
 * forest and championship courses are point-to-point (start and end in
 * different places). Ridge and championship include big hills.
 */
export const XC_COURSE_DEFS: Record<XcCourseKey, XcCourseDef> = {
  river: {
    name: 'Riverside Loop',
    controls: [
      [-64, 0],
      [-36, -44],
      [24, -46],
      [66, -14],
      [52, 38],
      [-20, 46],
    ],
    mud: [
      [0.16, 0.22],
      [0.55, 0.62],
      [0.84, 0.9],
    ],
  },
  ridge: {
    name: 'Ridge Hill Loop',
    hills: [
      { x: -30, z: -24, height: 13, radius: 30 },
      { x: 46, z: 26, height: 9, radius: 22 },
    ],
    controls: [
      [-70, 20],
      [-48, -18],
      [-14, -30],
      [28, -42],
      [68, -20],
      [64, 26],
      [12, 44],
    ],
    mud: [
      [0.2, 0.27],
      [0.6, 0.67],
      [0.86, 0.93],
    ],
  },
  forest: {
    name: 'Forest Point-to-Point',
    open: true,
    hills: [{ x: 30, z: -14, height: 5.5, radius: 22 }],
    controls: [
      [-96, 26],
      [-58, 6],
      [-14, 18],
      [28, -14],
      [64, -26],
      [98, 6],
    ],
    mud: [
      [0.18, 0.26],
      [0.52, 0.6],
      [0.8, 0.88],
    ],
  },
  championship: {
    name: 'Championship Point-to-Point',
    open: true,
    hills: [
      { x: -34, z: -20, height: 12, radius: 28 },
      { x: 36, z: 24, height: 14, radius: 30 },
    ],
    controls: [
      [-98, -22],
      [-66, -34],
      [-30, -22],
      [4, -6],
      [34, 26],
      [66, 36],
      [98, 10],
    ],
    mud: [
      [0.12, 0.2],
      [0.44, 0.52],
      [0.76, 0.84],
    ],
  },
};

const XC_SAMPLE_COUNT = 720;
export const XC_HALF_WIDTH = 2.7;

interface XCSample {
  x: number;
  y: number;
  z: number;
  tx: number;
  tz: number;
  nx: number;
  nz: number;
  turn: number;
  ideal: number;
}

function buildXCSamples(controls: [number, number][], open: boolean): XCSample[] {
  const curve = new THREE.CatmullRomCurve3(
    controls.map(([x, z]) => new THREE.Vector3(x, 0, z)),
    !open,
    'centripetal',
    0.5,
  );
  const pts = curve.getSpacedPoints(XC_SAMPLE_COUNT);
  const n = open ? XC_SAMPLE_COUNT + 1 : XC_SAMPLE_COUNT;
  const idx = (i: number) => (open ? Math.min(n - 1, Math.max(0, i)) : ((i % n) + n) % n);
  const base: { x: number; z: number; tx: number; tz: number }[] = [];
  for (let i = 0; i < n; i++) {
    const prev = pts[idx(i - 1)];
    const next = pts[idx(i + 1)];
    let tx = next.x - prev.x;
    let tz = next.z - prev.z;
    const len = Math.hypot(tx, tz) || 1;
    tx /= len;
    tz /= len;
    base.push({ x: pts[i].x, z: pts[i].z, tx, tz });
  }
  // Estimate segment length for turn-rate computation.
  let perim = 0;
  for (let i = 0; i < n; i++) {
    const a = base[i];
    const b = base[idx(i + 1)];
    perim += Math.hypot(b.x - a.x, b.z - a.z);
  }
  const ds = perim / Math.max(1, open ? n - 1 : n);
  const headings = base.map((p) => Math.atan2(p.tx, p.tz));
  const turns: number[] = [];
  for (let i = 0; i < n; i++) {
    const a = headings[idx(i - 1)];
    let diff = headings[idx(i + 1)] - a;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    turns.push(diff / (2 * ds));
  }
  // Smooth the turn rate and derive the ideal racing line.
  const smoothed: number[] = [];
  for (let i = 0; i < n; i++) {
    let sum = 0;
    let count = 0;
    for (let k = -14; k <= 14; k++) {
      sum += turns[idx(i + k)];
      count++;
    }
    smoothed.push(sum / count);
  }
  const maxOff = XC_HALF_WIDTH - 0.9;
  const rawIdeal = smoothed.map((t) => clamp(t * 30, -maxOff, maxOff));
  const ideal: number[] = [];
  for (let i = 0; i < n; i++) {
    let sum = 0;
    let count = 0;
    for (let k = -20; k <= 20; k++) {
      sum += rawIdeal[idx(i + k)];
      count++;
    }
    ideal.push(sum / count);
  }
  return base.map((p, i) => {
    const nx = -p.tz;
    const nz = p.tx;
    return {
      x: p.x,
      y: xcHeightAt(p.x, p.z),
      z: p.z,
      tx: p.tx,
      tz: p.tz,
      nx,
      nz,
      turn: smoothed[i],
      ideal: ideal[i],
    };
  });
}

const xcSampleCache = new Map<string, XCSample[]>();
function getXCSamples(key: XcCourseKey, def: XcCourseDef): XCSample[] {
  let samples = xcSampleCache.get(key);
  if (!samples) {
    samples = buildXCSamples(def.controls, !!def.open);
    xcSampleCache.set(key, samples);
  }
  return samples;
}

/* ----------------------------- Course API ----------------------------- */

export interface BarrierDef {
  s: number;
  water: boolean;
  index: number;
}

export interface MinimapPath {
  points: [number, number][];
  closed: boolean;
  kind: 'band' | 'line';
  width?: number;
}

export interface Course {
  kind: 'TRACK' | 'XC';
  indoor: boolean;
  /** True for a start-to-finish cross-country course. */
  open: boolean;
  loopMeters: number;
  totalMeters: number;
  latMin: number;
  latMax: number;
  latStartPlayer: number;
  layout: TrackLayout | null;
  poseAt(s: number, lat: number): Pose;
  /** Terrain height at a world position (cross-country only; 0 on track). */
  heightAt(x: number, z: number): number;
  curvatureAt(s: number): number; // 0 on straights / > 0 in bends (track); signed turn rate for XC
  bestLineLat(s: number): number | null;
  isBestLine(s: number, lat: number): boolean;
  gradientAt(s: number): number;
  mudAt(s: number, lat: number): number;
  chevrons: { x: number; y: number; z: number; angle: number; s: number }[];
  barriers: BarrierDef[];
  /** Loop fractions (0..1) covered by mud on cross-country courses. */
  mudRanges: [number, number][];
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
  toMap(x: number, z: number): { u: number; v: number };
  minimapPaths: MinimapPath[];
  surfaceAt(s: number, lat: number): 'track' | 'indoor' | 'grass' | 'mud';
}

class TrackCourse implements Course {
  kind = 'TRACK' as const;
  layout: TrackLayout;
  indoor: boolean;
  open = false;
  loopMeters: number;
  totalMeters: number;
  latMin = 0.5;
  latMax: number;
  latStartPlayer: number;
  chevrons: { x: number; y: number; z: number; angle: number; s: number }[] = [];
  barriers: BarrierDef[] = [];
  mudRanges: [number, number][] = [];
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
  minimapPaths: MinimapPath[] = [];

  constructor(private event: EventDef, indoor: boolean) {
    this.layout = getTrackLayout(indoor);
    this.indoor = indoor;
    this.loopMeters = this.layout.loopMeters;
    this.totalMeters = event.courseMeters;
    this.latMax = this.layout.width - 0.35;
    this.latStartPlayer = indoor ? this.layout.width * 0.58 : Math.min(this.latMax - 1.2, this.layout.width * 0.55);
    const halfX = this.layout.straight / 2 + this.layout.centerRadius + this.layout.width / 2;
    const halfZ = this.layout.centerRadius + this.layout.width / 2;
    this.bounds = { minX: -halfX, maxX: halfX, minZ: -halfZ, maxZ: halfZ };

    // Chevron trail along the inside curb through both bends.
    const step = 3.2;
    for (let s = 0; s < this.loopMeters; s += step) {
      const u = (s / this.loopMeters) % 1;
      const p = ovalPoint(u, 0.95 - this.layout.width / 2, this.layout);
      if (p.onCurve) {
        this.chevrons.push({ x: p.x, y: 0.035, z: p.z, angle: Math.atan2(p.tx, p.tz), s });
      }
    }

    // Steeplechase barriers: exactly `event.barriers` jumps spread across the
    // simulated race distance, with `event.waterJumps` water pits mixed in.
    if (event.isSteeple && event.barriers > 0) {
      const total = this.totalMeters;
      const count = event.barriers;
      const waterCount = Math.max(0, Math.min(count, event.waterJumps));
      const waterEvery = waterCount > 0 ? Math.max(1, Math.round(count / waterCount)) : 0;
      const waterOffset = waterCount > 0 ? Math.floor(waterEvery / 2) : -1;
      for (let i = 0; i < count; i++) {
        this.barriers.push({
          s: ((i + 0.62) / count) * total,
          water: waterCount > 0 && i % waterEvery === waterOffset,
          index: i,
        });
      }
    }

    // Minimap: inner & outer loops as a single band.
    const outerPts: [number, number][] = [];
    const innerPts: [number, number][] = [];
    const steps = 96;
    for (let i = 0; i < steps; i++) {
      const s = (i / steps) * this.loopMeters;
      const po = this.poseAt(s, this.latMax);
      const pi = this.poseAt(s, 0.3);
      const mo = this.toMap(po.x, po.z);
      const mi = this.toMap(pi.x, pi.z);
      outerPts.push([mo.u, mo.v]);
      innerPts.push([mi.u, mi.v]);
    }
    this.minimapPaths.push({ points: outerPts, closed: true, kind: 'band', width: 0.16 });
    this.minimapPaths.push({ points: innerPts, closed: true, kind: 'line' });
  }

  poseAt(s: number, lat: number): Pose {
    const u = ((s / this.loopMeters) % 1 + 1) % 1;
    const offset = lat - this.layout.width / 2;
    const p = ovalPoint(u, offset, this.layout);
    return { x: p.x, y: 0.02, z: p.z, tx: p.tx, tz: p.tz, nx: p.nx, nz: p.nz };
  }

  heightAt(): number {
    return 0;
  }

  curvatureAt(s: number): number {
    const u = ((s / this.loopMeters) % 1 + 1) % 1;
    const sf = this.layout.straightFrac;
    const cf = this.layout.curveFrac;
    const onCurve = (u >= sf && u < sf + cf) || u >= 2 * sf + cf;
    return onCurve ? 1 / this.layout.centerRadius : 0;
  }

  bestLineLat(s: number): number | null {
    return this.curvatureAt(s) > 0 ? 0.95 : null;
  }

  isBestLine(s: number, lat: number): boolean {
    return this.curvatureAt(s) > 0 && lat <= 1.85;
  }

  gradientAt(): number {
    return 0;
  }

  mudAt(): number {
    return 0;
  }

  toMap(x: number, z: number): { u: number; v: number } {
    const b = this.bounds;
    // Add a small margin so edge dots stay visible.
    const padX = (b.maxX - b.minX) * 0.05;
    const padZ = (b.maxZ - b.minZ) * 0.08;
    return {
      u: clamp((x - (b.minX - padX)) / (b.maxX - b.minX + padX * 2), 0, 1),
      v: clamp((z - (b.minZ - padZ)) / (b.maxZ - b.minZ + padZ * 2), 0, 1),
    };
  }

  surfaceAt(): 'track' | 'indoor' {
    return this.indoor ? 'indoor' : 'track';
  }
}

class XCCourse implements Course {
  kind = 'XC' as const;
  indoor = false;
  layout = null;
  loopMeters: number;
  totalMeters: number;
  latMin = -(XC_HALF_WIDTH - 0.5);
  latMax = XC_HALF_WIDTH - 0.5;
  latStartPlayer = 0.2;
  open: boolean;
  chevrons: { x: number; y: number; z: number; angle: number; s: number }[] = [];
  barriers: BarrierDef[] = [];
  mudRanges: [number, number][];
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
  minimapPaths: MinimapPath[] = [];
  private samples: XCSample[];
  private n: number;
  private hills: XcHill[];
  private worldPerim: number;

  constructor(private event: EventDef) {
    const courseKey: XcCourseKey = (event.xcCourse as XcCourseKey) ?? 'river';
    const def = XC_COURSE_DEFS[courseKey] ?? XC_COURSE_DEFS.river;
    this.open = !!def.open;
    this.hills = def.hills ?? [];
    this.totalMeters = event.courseMeters;
    // Every cross-country race is one lap: a single loop, or one start-to-finish run.
    this.loopMeters = this.open ? this.totalMeters : (event.xcLoopMeters ?? this.totalMeters);
    this.mudRanges = def.mud;
    this.samples = getXCSamples(XC_COURSE_DEFS[courseKey] ? courseKey : 'river', def);
    this.n = this.samples.length;
    let perim = 0;
    for (let i = 0; i < this.n; i++) {
      const a = this.samples[i];
      const b = this.samples[this.open ? Math.min(this.n - 1, i + 1) : (i + 1) % this.n];
      perim += Math.hypot(b.x - a.x, b.z - a.z);
    }
    this.worldPerim = Math.max(1, perim);
    let minX = Infinity;
    let maxX = -Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;
    for (const p of this.samples) {
      minX = Math.min(minX, p.x);
      maxX = Math.max(maxX, p.x);
      minZ = Math.min(minZ, p.z);
      maxZ = Math.max(maxZ, p.z);
    }
    const mx = 6;
    const mz = 6;
    this.bounds = { minX: minX - mx, maxX: maxX + mx, minZ: minZ - mz, maxZ: maxZ + mz };

    // Chevron trail along the ideal racing line; spacing follows the trail so
    // long one-lap courses do not get crowded with markers.
    const chevronStep = Math.max(2, this.loopMeters * 0.0075);
    for (let s = 2; s < this.loopMeters; s += chevronStep) {
      const ideal = this.bestLineLat(s) ?? 0;
      const p = this.poseAt(s, ideal);
      const c = this.centerAt(s);
      this.chevrons.push({ x: p.x, y: p.y + 0.035, z: p.z, angle: Math.atan2(c.tx, c.tz), s });
    }

    const line: [number, number][] = [];
    for (let i = 0; i < this.n; i += 8) {
      const p = this.samples[i];
      const m = this.toMap(p.x, p.z);
      line.push([m.u, m.v]);
    }
    if (this.open && this.n > 0) {
      const p = this.samples[this.n - 1];
      const m = this.toMap(p.x, p.z);
      line.push([m.u, m.v]);
    }
    this.minimapPaths.push({ points: line, closed: !this.open, kind: 'line' });
  }

  heightAt(x: number, z: number): number {
    return xcHeightAt(x, z, this.hills);
  }

  private lerpSample(a: XCSample, b: XCSample, t: number): XCSample {
    let tx = a.tx + (b.tx - a.tx) * t;
    let tz = a.tz + (b.tz - a.tz) * t;
    const len = Math.hypot(tx, tz) || 1;
    tx /= len;
    tz /= len;
    const x = a.x + (b.x - a.x) * t;
    const z = a.z + (b.z - a.z) * t;
    return {
      x,
      y: this.heightAt(x, z),
      z,
      tx,
      tz,
      nx: -tz,
      nz: tx,
      turn: a.turn + (b.turn - a.turn) * t,
      ideal: a.ideal + (b.ideal - a.ideal) * t,
    };
  }

  /** Point along the trail past either end (used by the chase and countdown cameras). */
  private beyond(base: XCSample, offset: number): XCSample {
    const x = base.x + base.tx * offset;
    const z = base.z + base.tz * offset;
    return {
      x,
      y: this.heightAt(x, z),
      z,
      tx: base.tx,
      tz: base.tz,
      nx: base.nx,
      nz: base.nz,
      turn: 0,
      ideal: base.ideal,
    };
  }

  private centerAt(s: number): XCSample {
    const n = this.n;
    if (this.open) {
      const worldPerMeter = this.worldPerim / this.loopMeters;
      if (s < 0) return this.beyond(this.samples[0], s * worldPerMeter);
      if (s > this.loopMeters) return this.beyond(this.samples[n - 1], (s - this.loopMeters) * worldPerMeter);
      const f = (s / this.loopMeters) * (n - 1);
      const i0 = Math.min(n - 2, Math.max(0, Math.floor(f)));
      const t = f - i0;
      return this.lerpSample(this.samples[i0], this.samples[i0 + 1], t);
    }
    const f = (((s / this.loopMeters) % 1 + 1) % 1) * n;
    const i0 = Math.floor(f) % n;
    const i1 = (i0 + 1) % n;
    const t = f - Math.floor(f);
    return this.lerpSample(this.samples[i0], this.samples[i1], t);
  }

  poseAt(s: number, lat: number): Pose {
    const c = this.centerAt(s);
    const x = c.x + c.nx * lat;
    const z = c.z + c.nz * lat;
    return { x, y: this.heightAt(x, z) + 0.07, z, tx: c.tx, tz: c.tz, nx: c.nx, nz: c.nz };
  }

  curvatureAt(s: number): number {
    return this.centerAt(s).turn;
  }

  bestLineLat(s: number): number | null {
    return this.centerAt(s).ideal;
  }

  isBestLine(s: number, lat: number): boolean {
    const ideal = this.centerAt(s).ideal;
    return Math.abs(lat - ideal) <= 1.05;
  }

  gradientAt(s: number): number {
    // Sample the terrain over the same world distance at any course length, so
    // a hill has the same effect on every course.
    const half = Math.max(1e-3, (5 * this.loopMeters) / this.worldPerim);
    const a = this.centerAt(s - half).y;
    const b = this.centerAt(s + half).y;
    return (b - a) / 16;
  }

  mudAt(s: number, lat: number): number {
    const u = this.open ? clamp(s / this.loopMeters, 0, 1) : ((s / this.loopMeters) % 1 + 1) % 1;
    for (const [a, b] of this.mudRanges) {
      if (u >= a && u <= b) {
        const edge = Math.min(u - a, b - u);
        const soft = clamp(edge / 0.012, 0, 1);
        const lateral = 0.75 + 0.25 * Math.cos(lat * 0.7);
        return soft * lateral;
      }
    }
    return 0;
  }

  toMap(x: number, z: number): { u: number; v: number } {
    const b = this.bounds;
    return {
      u: clamp((x - b.minX) / (b.maxX - b.minX), 0, 1),
      v: clamp((z - b.minZ) / (b.maxZ - b.minZ), 0, 1),
    };
  }

  surfaceAt(s: number, lat: number): 'grass' | 'mud' {
    return this.mudAt(s, lat) > 0.35 ? 'mud' : 'grass';
  }
}

const courseCache = new Map<string, Course>();

export function getCourse(mode: RaceMode, event: EventDef): Course {
  const key = `${mode}:${event.id}`;
  const cached = courseCache.get(key);
  if (cached) return cached;
  const course: Course = mode === 'XC' ? new XCCourse(event) : new TrackCourse(event, mode === 'INDOOR');
  courseCache.set(key, course);
  return course;
}

/** Builds a flat ribbon geometry that follows a course segment (for XC paths). */
export function buildPathRibbon(course: Course, latA: number, latB: number, segments = 260, yOffset = 0.03): THREE.BufferGeometry {
  const positions: number[] = [];
  const indices: number[] = [];
  const uvs: number[] = [];
  for (let i = 0; i <= segments; i++) {
    const s = (i / segments) * course.loopMeters;
    const a = course.poseAt(s, latA);
    const b = course.poseAt(s, latB);
    positions.push(a.x, a.y + yOffset, a.z, b.x, b.y + yOffset, b.z);
    uvs.push(0, i / segments, 1, i / segments);
    if (i < segments) {
      const base = i * 2;
      indices.push(base, base + 1, base + 2, base + 1, base + 3, base + 2);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}
