import * as THREE from 'three';

/**
 * Scenery geometry helpers.
 *
 * Low-poly trees, canopies and bushes are merged per kind and instanced across
 * the track and cross-country scenes. People are pixel-art sprites (see
 * pixelRunner.ts and pixelCrowd.ts), so no character meshes are built here.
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

/** Concatenate several geometries (position, normal, uv) into one buffer. */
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

/**
 * Solid cone with extra height rows. three r169's ConeGeometry drops one triangle of every
 * lateral quad below the tip when heightSegments > 1, so build it from a cylinder with a
 * tiny top radius instead (radiusTop > 0 keeps both triangles of every row).
 */
function solidCone(radius: number, height: number, radial: number, rows: number): Geo {
  return new THREE.CylinderGeometry(Math.max(0.012, radius * 0.035), radius, height, radial, rows, false);
}

/** Layered conifer foliage (four stacked tiers with a rounded crown). */
export function makeConiferFoliage(): Geo {
  return merge([
    xf(solidCone(2.25, 2.5, 18, 2), [0, -1.65, 0]),
    xf(solidCone(1.8, 2.35, 18, 2), [0, -0.15, 0]),
    xf(solidCone(1.32, 2.2, 18, 2), [0, 1.15, 0]),
    xf(solidCone(0.82, 1.7, 16, 2), [0, 2.25, 0]),
    xf(new THREE.SphereGeometry(0.34, 16, 12), [0, 3.0, 0], [0, 0, 0], [1, 1.25, 1]),
  ]);
}

/** Broadleaf canopy made of three overlapping spheres. */
export function makeBroadleafCanopy(): Geo {
  return merge([
    xf(new THREE.SphereGeometry(0.86, 20, 16), [0, 0, 0], [0, 0, 0], [1, 0.92, 1]),
    xf(new THREE.SphereGeometry(0.62, 18, 14), [0.58, 0.12, 0.18]),
    xf(new THREE.SphereGeometry(0.56, 18, 14), [-0.5, 0.02, -0.28]),
    xf(new THREE.SphereGeometry(0.5, 18, 14), [0.06, 0.34, -0.36]),
  ]);
}

/** Bush clump built from three merged spheres. */
export function makeBushClump(): Geo {
  return merge([
    xf(new THREE.SphereGeometry(0.82, 18, 14), [0, 0, 0], [0, 0, 0], [1, 0.82, 1]),
    xf(new THREE.SphereGeometry(0.6, 16, 12), [0.62, -0.08, 0.18], [0, 0, 0], [1, 0.86, 1]),
    xf(new THREE.SphereGeometry(0.54, 16, 12), [-0.54, -0.1, -0.26], [0, 0, 0], [1, 0.86, 1]),
  ]);
}
