import * as THREE from 'three';
import type { EventDef, RaceMode } from '../types';
import { clamp } from '../utils/hash';

/* ------------------------------------------------------------------ *
 * Course geometry
 * - Track: an oval (400m outdoor / 200m indoor arena). Progress `s` is
 *   mapped to a lap fraction; lateral coordinate `lat` runs from the inside
 *   curb (0) to the outside edge (width).
 * - Cross country: a closed spline loop on rolling terrain. `lat` is signed
 *   (negative = inside / left of centerline, positive = outside / right).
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

/** Rolling terrain height used by the XC scene, path and runners. */
export function xcHeightAt(x: number, z: number): number {
  return (
    1.7 * Math.sin(x * 0.028 + 0.4) +
    1.25 * Math.cos(z * 0.036 - 0.3) +
    0.8 * Math.sin((x - z) * 0.05 + 1.1) +
    0.22 * Math.sin(x * 0.11) * Math.cos(z * 0.09)
  );
}

export type XcCourseKey = 'river' | 'ridge' | 'forest' | 'championship';

export interface XcCourseDef {
  name: string;
  controls: [number, number][];
  mud: [number, number][];
}

/**
 * Four distinct cross-country loops, all laid out on the same rolling
 * terrain. Each event's `xcCourse` key picks the trail, so 5K, 6K, 8K and
 * 10K races each have their own shape, corners and mud patches.
 */
export const XC_COURSE_DEFS: Record<XcCourseKey, XcCourseDef> = {
  river: {
    name: 'Riverside Loop',
    controls: [
      [-58, -20], [-26, -38], [14, -38], [44, -28], [64, -6], [52, 16],
      [26, 16], [8, 4], [-10, 14], [-28, 32], [-52, 34], [-72, 12],
    ],
    mud: [
      [0.14, 0.22],
      [0.52, 0.6],
      [0.83, 0.89],
    ],
  },
  ridge: {
    name: 'Ridge Loop',
    controls: [
      [-72, -6], [-56, -34], [-24, -52], [14, -54], [46, -42], [72, -18],
      [66, 12], [40, 28], [14, 20], [-8, 32], [-34, 44], [-60, 28],
    ],
    mud: [
      [0.18, 0.25],
      [0.56, 0.63],
      [0.86, 0.92],
    ],
  },
  forest: {
    name: 'Forest Loop',
    controls: [
      [-66, 26], [-78, 2], [-60, -22], [-34, -12], [-16, -34], [8, -48],
      [30, -30], [54, -42], [72, -18], [56, 6], [66, 30], [40, 38],
      [18, 22], [-2, 36], [-26, 24], [-46, 40],
    ],
    mud: [
      [0.08, 0.15],
      [0.34, 0.41],
      [0.6, 0.69],
      [0.86, 0.93],
    ],
  },
  championship: {
    name: 'Championship Loop',
    controls: [
      [-74, 10], [-64, -26], [-36, -48], [-2, -42], [24, -58], [56, -44],
      [78, -14], [70, 18], [46, 40], [14, 32], [-8, 16], [-24, 38], [-52, 42],
    ],
    mud: [
      [0.07, 0.13],
      [0.3, 0.38],
      [0.55, 0.64],
      [0.82, 0.9],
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

function buildXCSamples(controls: [number, number][]): XCSample[] {
  const curve = new THREE.CatmullRomCurve3(
    controls.map(([x, z]) => new THREE.Vector3(x, 0, z)),
    true,
    'centripetal',
    0.5,
  );
  const pts = curve.getSpacedPoints(XC_SAMPLE_COUNT);
  const n = XC_SAMPLE_COUNT;
  const base: { x: number; z: number; tx: number; tz: number }[] = [];
  for (let i = 0; i < n; i++) {
    const prev = pts[(i - 1 + n) % n];
    const next = pts[(i + 1) % n];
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
    const b = base[(i + 1) % n];
    perim += Math.hypot(b.x - a.x, b.z - a.z);
  }
  const ds = perim / n;
  const headings = base.map((p) => Math.atan2(p.tx, p.tz));
  const turns: number[] = [];
  for (let i = 0; i < n; i++) {
    const a = headings[(i - 1 + n) % n];
    let diff = headings[(i + 1) % n] - a;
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
      sum += turns[(i + k + n) % n];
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
      sum += rawIdeal[(i + k + n) % n];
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
    samples = buildXCSamples(def.controls);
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
  loopMeters: number;
  totalMeters: number;
  latMin: number;
  latMax: number;
  latStartPlayer: number;
  layout: TrackLayout | null;
  poseAt(s: number, lat: number): Pose;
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
  chevrons: { x: number; y: number; z: number; angle: number; s: number }[] = [];
  barriers: BarrierDef[] = [];
  mudRanges: [number, number][];
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
  minimapPaths: MinimapPath[] = [];
  private samples: XCSample[];
  private n: number;

  constructor(private event: EventDef) {
    const courseKey: XcCourseKey = (event.xcCourse as XcCourseKey) ?? 'river';
    const def = XC_COURSE_DEFS[courseKey] ?? XC_COURSE_DEFS.river;
    this.loopMeters = event.xcLoopMeters ?? 600;
    this.totalMeters = event.courseMeters;
    this.mudRanges = def.mud;
    this.samples = getXCSamples(XC_COURSE_DEFS[courseKey] ? courseKey : 'river', def);
    this.n = this.samples.length;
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

    // Chevron trail along the ideal racing line.
    for (let s = 2; s < this.loopMeters; s += 4.5) {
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
    this.minimapPaths.push({ points: line, closed: true, kind: 'line' });
  }

  private wrapIndex(f: number): number {
    const n = this.n;
    return ((f % n) + n) % n;
  }

  private centerAt(s: number): XCSample & { x: number; y: number; z: number } {
    const f = (((s / this.loopMeters) % 1 + 1) % 1) * this.n;
    const i0 = Math.floor(f) % this.n;
    const i1 = (i0 + 1) % this.n;
    const t = f - Math.floor(f);
    const a = this.samples[i0];
    const b = this.samples[i1];
    let tx = a.tx + (b.tx - a.tx) * t;
    let tz = a.tz + (b.tz - a.tz) * t;
    const len = Math.hypot(tx, tz) || 1;
    tx /= len;
    tz /= len;
    return {
      x: a.x + (b.x - a.x) * t,
      y: a.y + (b.y - a.y) * t,
      z: a.z + (b.z - a.z) * t,
      tx,
      tz,
      nx: -tz,
      nz: tx,
      turn: a.turn + (b.turn - a.turn) * t,
      ideal: a.ideal + (b.ideal - a.ideal) * t,
    };
  }

  poseAt(s: number, lat: number): Pose {
    const c = this.centerAt(s);
    const x = c.x + c.nx * lat;
    const z = c.z + c.nz * lat;
    return { x, y: xcHeightAt(x, z) + 0.07, z, tx: c.tx, tz: c.tz, nx: c.nx, nz: c.nz };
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
    const a = this.centerAt(s - 8).y;
    const b = this.centerAt(s + 8).y;
    return (b - a) / 16;
  }

  mudAt(s: number, lat: number): number {
    const u = ((s / this.loopMeters) % 1 + 1) % 1;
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
