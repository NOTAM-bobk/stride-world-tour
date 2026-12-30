import * as THREE from 'three';
import { ovalPoint, type TrackLayout } from '../race/course';

/**
 * Flat/ramped ribbon following the oval at lateral offsets measured from the
 * inside curb (0) to outside (layout.width and beyond).
 */
export function ovalRibbon(
  layout: TrackLayout,
  latA: number,
  yA: number,
  latB: number,
  yB: number,
  segments = 180,
): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const halfW = layout.width / 2;
  for (let i = 0; i <= segments; i++) {
    const u = i / segments;
    const a = ovalPoint(u, latA - halfW, layout);
    const b = ovalPoint(u, latB - halfW, layout);
    positions.push(a.x, yA, a.z, b.x, yB, b.z);
    uvs.push(u * 24, 0, u * 24, 1);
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

/** Field inside the inner curb (a "stadium" shape: rectangle + two semicircles). */
export function infieldGeometry(layout: TrackLayout): THREE.BufferGeometry {
  const R = layout.innerRadius;
  const S = layout.straight;
  const shape = new THREE.Shape();
  shape.moveTo(-S / 2, -R);
  shape.lineTo(S / 2, -R);
  shape.absarc(S / 2, 0, R, -Math.PI / 2, Math.PI / 2, false);
  shape.lineTo(-S / 2, R);
  shape.absarc(-S / 2, 0, R, Math.PI / 2, Math.PI * 1.5, false);
  const geo = new THREE.ShapeGeometry(shape, 36);
  geo.rotateX(-Math.PI / 2);
  return geo;
}

export function outerOvalRadius(layout: TrackLayout): { halfX: number; halfZ: number } {
  return {
    halfX: layout.straight / 2 + layout.centerRadius + layout.width / 2,
    halfZ: layout.centerRadius + layout.width / 2,
  };
}
