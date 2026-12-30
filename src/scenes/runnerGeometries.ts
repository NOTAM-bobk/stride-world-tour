import * as THREE from 'three';

/**
 * High-poly athlete geometry library.
 *
 * Every piece is built from smooth lathes, capsules, spheres and tori with 20-36 radial
 * segments, then merged per material into single buffer geometries. The buffers are
 * created once and shared by every runner (player, bots and preview models), so the
 * extra polygons cost memory once, not once per runner.
 */

type V3 = [number, number, number];
type Geo = THREE.BufferGeometry;

/** Apply position / rotation / scale to a geometry (scale first, then rotation). */
function xf<T extends Geo>(geo: T, pos: V3 = [0, 0, 0], rot: V3 = [0, 0, 0], scale: V3 = [1, 1, 1]): T {
  const m = new THREE.Matrix4().compose(
    new THREE.Vector3(pos[0], pos[1], pos[2]),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(rot[0], rot[1], rot[2], 'XYZ')),
    new THREE.Vector3(scale[0], scale[1], scale[2]),
  );
  geo.applyMatrix4(m);
  return geo;
}

/** Concatenate several geometries (position, normal, uv) into one smooth mesh buffer. */
function merge(parts: Geo[]): Geo {
  let count = 0;
  const flat = parts.map((p) => {
    const g = p.index ? p.toNonIndexed() : p.clone();
    count += g.getAttribute('position').count;
    return g;
  });
  const pos = new Float32Array(count * 3);
  const nor = new Float32Array(count * 3);
  const uv = new Float32Array(count * 2);
  let offset = 0;
  for (const g of flat) {
    const p = g.getAttribute('position');
    const n = g.getAttribute('normal');
    const u = g.getAttribute('uv');
    pos.set(p.array as Float32Array, offset * 3);
    if (n) nor.set(n.array as Float32Array, offset * 3);
    if (u) uv.set(u.array as Float32Array, offset * 2);
    offset += p.count;
    g.dispose();
  }
  parts.forEach((p) => p.dispose());
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  out.computeBoundingSphere();
  return out;
}

/** Lathe from a [radius, y] profile listed bottom to top (outward-facing smooth surface). */
function lathe(profile: [number, number][], segments: number): Geo {
  return new THREE.LatheGeometry(
    profile.map(([r, y]) => new THREE.Vector2(r, y)),
    segments,
  );
}

/* ----------------------------- limb profiles ----------------------------- */

const TORSO_PROFILE: [number, number][] = [
  [0.158, 0.0],
  [0.16, 0.04],
  [0.166, 0.12],
  [0.184, 0.22],
  [0.2, 0.32],
  [0.212, 0.42],
  [0.206, 0.5],
  [0.184, 0.545],
  [0.13, 0.582],
  [0.086, 0.6],
];

const PELVIS_PROFILE: [number, number][] = [
  [0.128, -0.1],
  [0.166, -0.065],
  [0.192, -0.02],
  [0.194, 0.035],
  [0.176, 0.065],
  [0.156, 0.1],
];

const ARM_PROFILE: [number, number][] = [
  [0.05, -0.3],
  [0.055, -0.22],
  [0.063, -0.12],
  [0.068, -0.05],
  [0.064, 0.01],
];

const FOREARM_PROFILE: [number, number][] = [
  [0.031, -0.265],
  [0.038, -0.22],
  [0.046, -0.16],
  [0.054, -0.085],
  [0.052, -0.03],
  [0.046, 0.01],
];

const THIGH_PROFILE: [number, number][] = [
  [0.056, -0.47],
  [0.064, -0.42],
  [0.076, -0.33],
  [0.088, -0.22],
  [0.092, -0.12],
  [0.088, -0.04],
  [0.08, 0.0],
];

const CALF_PROFILE: [number, number][] = [
  [0.033, -0.445],
  [0.04, -0.38],
  [0.053, -0.27],
  [0.068, -0.15],
  [0.066, -0.07],
  [0.057, -0.01],
  [0.052, 0.01],
];

function makeTorso(): { torso: Geo; torsoDetail: Geo } {
  // The lathe keeps clean wrap UVs for the layered jersey texture; the sculpted
  // chest and trapezius pieces are merged separately so the print is not stretched.
  const body = xf(lathe(TORSO_PROFILE, 36), [0, 0, 0], [0, 0, 0], [1, 1, 0.7]);
  const trapezius = xf(new THREE.SphereGeometry(0.1, 26, 18), [0, 0.585, -0.012], [0, 0, 0], [1.8, 0.44, 0.8]);
  const pecL = xf(new THREE.SphereGeometry(0.07, 22, 16), [-0.072, 0.45, 0.085], [0, 0, 0], [1.1, 0.82, 0.45]);
  const pecR = xf(new THREE.SphereGeometry(0.07, 22, 16), [0.072, 0.45, 0.085], [0, 0, 0], [1.1, 0.82, 0.45]);
  return { torso: body, torsoDetail: merge([trapezius, pecL, pecR]) };
}

function makeHead(): Geo {
  const skull = xf(new THREE.SphereGeometry(0.112, 36, 28), [0, 0.012, 0], [0, 0, 0], [1, 1.11, 0.97]);
  const jaw = xf(new THREE.SphereGeometry(0.082, 28, 22), [0, -0.048, 0.018], [0, 0, 0], [0.88, 0.82, 0.95]);
  const cheekL = xf(new THREE.SphereGeometry(0.032, 18, 14), [-0.048, -0.03, 0.062], [0, 0, 0], [1, 0.8, 0.38]);
  const cheekR = xf(new THREE.SphereGeometry(0.032, 18, 14), [0.048, -0.03, 0.062], [0, 0, 0], [1, 0.8, 0.38]);
  const nose = xf(new THREE.SphereGeometry(0.018, 18, 14), [0, -0.016, 0.105], [0, 0, 0], [0.82, 1.15, 1.05]);
  const earL = xf(new THREE.SphereGeometry(0.028, 18, 14), [-0.112, -0.006, -0.004], [0, 0, 0], [0.5, 1.05, 0.78]);
  const earR = xf(new THREE.SphereGeometry(0.028, 18, 14), [0.112, -0.006, -0.004], [0, 0, 0], [0.5, 1.05, 0.78]);
  return merge([skull, jaw, cheekL, cheekR, nose, earL, earR]);
}

function makeEyeWhites(): Geo {
  const l = xf(new THREE.SphereGeometry(0.024, 20, 16), [-0.042, 0.02, 0.097], [0, 0, 0], [1, 0.85, 0.55]);
  const r = xf(new THREE.SphereGeometry(0.024, 20, 16), [0.042, 0.02, 0.097], [0, 0, 0], [1, 0.85, 0.55]);
  return merge([l, r]);
}

function makeIris(): Geo {
  const l = xf(new THREE.SphereGeometry(0.0115, 16, 12), [-0.042, 0.019, 0.1065], [0, 0, 0], [1, 1, 0.5]);
  const r = xf(new THREE.SphereGeometry(0.0115, 16, 12), [0.042, 0.019, 0.1065], [0, 0, 0], [1, 1, 0.5]);
  return merge([l, r]);
}

function makeBrows(): Geo {
  const l = xf(new THREE.CapsuleGeometry(0.0045, 0.034, 5, 12), [-0.043, 0.048, 0.102], [0.12, 0, -0.14]);
  const r = xf(new THREE.CapsuleGeometry(0.0045, 0.034, 5, 12), [0.043, 0.048, 0.102], [0.12, 0, 0.14]);
  return merge([l, r]);
}

function makeMouth(): Geo {
  return xf(new THREE.CapsuleGeometry(0.0042, 0.032, 5, 12), [0, -0.056, 0.099], [0, 0, Math.PI / 2], [1, 1, 0.6]);
}

function makeHand(thumbX: number): Geo {
  const palm = xf(new THREE.SphereGeometry(0.036, 22, 16), [0, -0.3, 0.004], [0, 0, 0], [0.82, 1.32, 1.08]);
  const fingers = xf(new THREE.CapsuleGeometry(0.024, 0.05, 8, 16), [0, -0.36, 0.022], [0.32, 0, 0], [1.02, 1, 0.82]);
  const thumb = xf(new THREE.CapsuleGeometry(0.01, 0.03, 6, 12), [thumbX * 0.92, -0.298, 0.026], [0.35, 0, thumbX > 0 ? 0.5 : -0.5]);
  return merge([palm, fingers, thumb]);
}

function makeShoeUpper(): Geo {
  const heel = xf(new THREE.SphereGeometry(0.05, 28, 22), [0, 0.008, -0.058], [0, 0, 0], [0.99, 0.92, 1.08]);
  const instep = xf(new THREE.SphereGeometry(0.052, 28, 22), [0, 0.002, 0.032], [0, 0, 0], [1.0, 0.7, 1.95]);
  const toe = xf(new THREE.SphereGeometry(0.05, 28, 22), [0, -0.014, 0.122], [0, 0, 0], [1.02, 0.62, 1.2]);
  const collar = xf(new THREE.TorusGeometry(0.041, 0.011, 12, 28), [0, 0.03, -0.034], [0.32, 0, 0]);
  const tab = xf(new THREE.CapsuleGeometry(0.014, 0.035, 8, 14), [0, 0.038, -0.086], [0.25, 0, 0]);
  return remapShoeUV(merge([heel, instep, toe, collar, tab]));
}

/** Side-projected UVs (u: heel 0 → toe 1, v: sole line 0 → collar 1) for the layered shoe texture. */
function remapShoeUV(geo: Geo): Geo {
  const pos = geo.getAttribute('position');
  const uv = geo.getAttribute('uv') as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const u = (pos.getZ(i) + 0.115) / 0.28;
    const v = (pos.getY(i) + 0.048) / 0.125;
    uv.setXY(i, Math.min(1, Math.max(0, u)), Math.min(1, Math.max(0, v)));
  }
  uv.needsUpdate = true;
  return geo;
}

function makeShoeSole(): Geo {
  const sole = xf(new THREE.CapsuleGeometry(0.047, 0.19, 10, 28), [0, -0.04, 0.018], [Math.PI / 2, 0, 0], [1.08, 1, 0.42]);
  const heel = xf(new THREE.SphereGeometry(0.042, 24, 18), [0, -0.032, -0.078], [0, 0, 0], [1.12, 0.5, 1.35]);
  return merge([sole, heel]);
}

function makeShoeLaces(): Geo {
  const tongue = xf(new THREE.CapsuleGeometry(0.019, 0.05, 8, 16), [0, 0.033, -0.008], [0.62, 0, 0], [1.35, 1, 0.45]);
  const l1 = xf(new THREE.CapsuleGeometry(0.0036, 0.05, 5, 10), [0, 0.044, 0.004], [0, 0, Math.PI / 2]);
  const l2 = xf(new THREE.CapsuleGeometry(0.0036, 0.05, 5, 10), [0, 0.039, 0.03], [0, 0, Math.PI / 2]);
  const l3 = xf(new THREE.CapsuleGeometry(0.0036, 0.05, 5, 10), [0, 0.03, 0.056], [0, 0, Math.PI / 2]);
  return merge([tongue, l1, l2, l3]);
}

function makeShoeStripe(): Geo {
  const l = xf(new THREE.CapsuleGeometry(0.0065, 0.085, 6, 14), [-0.049, 0.006, 0.015], [0.35, 0, 0]);
  const r = xf(new THREE.CapsuleGeometry(0.0065, 0.085, 6, 14), [0.049, 0.006, 0.015], [0.35, 0, 0]);
  return merge([l, r]);
}

function makeShoeSpikes(): Geo {
  const parts: Geo[] = [];
  for (const z of [0.04, 0.075, 0.11]) {
    for (const x of [-0.026, 0.026]) {
      parts.push(xf(new THREE.ConeGeometry(0.0045, 0.016, 10), [x, -0.064, z], [Math.PI, 0, 0]));
    }
  }
  return merge(parts);
}

/** Slightly curved bib plane that hugs the chest. */
function makeBib(): Geo {
  const geo = new THREE.PlaneGeometry(0.175, 0.16, 14, 8);
  const pos = geo.getAttribute('position');
  const radius = 0.24;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    pos.setZ(i, -(x * x) / (2 * radius));
  }
  geo.computeVertexNormals();
  return geo;
}

const torusRing = (radius: number, tube: number, radial = 10, tubular = 36) =>
  new THREE.TorusGeometry(radius, tube, radial, tubular);

const sideStripe = (x: number) =>
  xf(new THREE.CapsuleGeometry(0.008, 0.36, 6, 14), [x, 0.375, 0], [0, 0, 0], [1, 1, 0.7]);

function buildAthlete() {
  return {
    /* torso & hips */
    ...makeTorso(),
    hem: xf(torusRing(0.16, 0.01, 10, 36), [0, 0, 0], [0, 0, 0], [1, 0.7, 1]),
    collar: xf(torusRing(0.084, 0.011, 10, 32), [0, 0, 0], [0, 0, 0], [1, 0.86, 1]),
    sideStripes: merge([sideStripe(-0.2), sideStripe(0.2)]),
    swoosh: xf(new THREE.CapsuleGeometry(0.0085, 0.05, 6, 14), [0.122, 0.49, 0.088], [0, 0.28, -0.55], [1, 1, 0.55]),
    pelvis: xf(lathe(PELVIS_PROFILE, 32), [0, 0, 0], [0, 0, 0], [1, 1, 0.74]),
    neck: new THREE.CylinderGeometry(0.05, 0.066, 0.15, 24),
    bib: makeBib(),

    /* head & face */
    head: makeHead(),
    eyeWhites: makeEyeWhites(),
    iris: makeIris(),
    brows: makeBrows(),
    mouth: makeMouth(),
    hairCap: xf(new THREE.SphereGeometry(0.121, 36, 24, 0, Math.PI * 2, 0, Math.PI * 0.52), [0, 0, 0], [0, 0, 0], [1.035, 1.0, 1.075]),
    curl: new THREE.SphereGeometry(0.05, 20, 14),
    strand: new THREE.CapsuleGeometry(0.03, 0.09, 8, 16),
    loc: new THREE.CapsuleGeometry(0.021, 0.21, 8, 14),
    braid: new THREE.CapsuleGeometry(0.027, 0.19, 8, 14),
    ponytail: new THREE.CapsuleGeometry(0.04, 0.17, 8, 16),
    ponytailTie: torusRing(0.042, 0.011, 10, 24),
    bead: new THREE.SphereGeometry(0.016, 16, 12),

    /* arms */
    armUpper: merge([
      xf(new THREE.SphereGeometry(0.068, 26, 20), [0, -0.006, 0], [0, 0, 0], [1, 1.04, 0.94]),
      lathe(ARM_PROFILE, 24),
    ]),
    forearm: merge([
      new THREE.SphereGeometry(0.05, 22, 16),
      lathe(FOREARM_PROFILE, 24),
    ]),
    handL: makeHand(0.03),
    handR: makeHand(-0.03),

    /* legs */
    thigh: lathe(THIGH_PROFILE, 28),
    knee: xf(new THREE.SphereGeometry(0.063, 24, 18), [0, 0, 0.004], [0, 0, 0], [1, 1.06, 1.0]),
    calf: lathe(CALF_PROFILE, 26),

    /* shoe */
    shoeUpper: makeShoeUpper(),
    shoeSole: makeShoeSole(),
    shoeLaces: makeShoeLaces(),
    shoeStripe: makeShoeStripe(),
    shoeSpikes: makeShoeSpikes(),
  };
}

let cached: ReturnType<typeof buildAthlete> | null = null;

/** Lazily build (once) and return the shared high-poly athlete geometry set. */
export function getAthleteGeometry(): ReturnType<typeof buildAthlete> {
  if (!cached) cached = buildAthlete();
  return cached;
}

/* ----------------------------- scenery helpers ----------------------------- */

/**
 * Solid cone with extra height rows. three r169's ConeGeometry drops one triangle of every
 * lateral quad below the tip when heightSegments > 1, so build it from a cylinder with a
 * tiny top radius instead (radiusTop > 0 keeps both triangles of every row).
 */
function solidCone(radius: number, height: number, radial: number, rows: number): Geo {
  return new THREE.CylinderGeometry(Math.max(0.012, radius * 0.035), radius, height, radial, rows, false);
}

/** Layered high-poly conifer foliage (four stacked 18-sided tiers with a rounded crown). */
export function makeConiferFoliage(): Geo {
  return merge([
    xf(solidCone(2.25, 2.5, 18, 2), [0, -1.65, 0]),
    xf(solidCone(1.8, 2.35, 18, 2), [0, -0.15, 0]),
    xf(solidCone(1.32, 2.2, 18, 2), [0, 1.15, 0]),
    xf(solidCone(0.82, 1.7, 16, 2), [0, 2.25, 0]),
    xf(new THREE.SphereGeometry(0.34, 16, 12), [0, 3.0, 0], [0, 0, 0], [1, 1.25, 1]),
  ]);
}

/** Rounded broadleaf canopy made of three overlapping high-poly spheres. */
export function makeBroadleafCanopy(): Geo {
  return merge([
    xf(new THREE.SphereGeometry(0.86, 20, 16), [0, 0, 0], [0, 0, 0], [1, 0.92, 1]),
    xf(new THREE.SphereGeometry(0.62, 18, 14), [0.58, 0.12, 0.18]),
    xf(new THREE.SphereGeometry(0.56, 18, 14), [-0.5, 0.02, -0.28]),
    xf(new THREE.SphereGeometry(0.5, 18, 14), [0.06, 0.34, -0.36]),
  ]);
}

/** Organic bush clump built from three merged spheres. */
export function makeBushClump(): Geo {
  return merge([
    xf(new THREE.SphereGeometry(0.82, 18, 14), [0, 0, 0], [0, 0, 0], [1, 0.82, 1]),
    xf(new THREE.SphereGeometry(0.6, 16, 12), [0.62, -0.08, 0.18], [0, 0, 0], [1, 0.86, 1]),
    xf(new THREE.SphereGeometry(0.54, 16, 12), [-0.54, -0.1, -0.26], [0, 0, 0], [1, 0.86, 1]),
  ]);
}

/** High-poly spectator: shoulders, torso and head merged into one instanced geometry, centred near y=0.33. */
export function makeSpectator(): Geo {
  const torso = xf(new THREE.CapsuleGeometry(0.155, 0.24, 8, 16), [0, -0.06, 0], [0, 0, 0], [1.12, 1, 0.78]);
  const shoulders = xf(new THREE.SphereGeometry(0.19, 18, 12), [0, 0.1, 0], [0, 0, 0], [1.12, 0.5, 0.74]);
  const head = xf(new THREE.SphereGeometry(0.105, 18, 14), [0, 0.305, 0.01], [0, 0, 0], [0.94, 1.08, 0.96]);
  return merge([torso, shoulders, head]);
}
