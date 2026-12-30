export interface OvalConstants {
  straightHalf: number
  radius: number
  laneWidth: number
}

export const TRACK_OVAL: OvalConstants = {
  straightHalf: 46,
  radius: 34,
  laneWidth: 1.3,
}

export const XC_OVAL: OvalConstants = {
  straightHalf: 48,
  radius: 30,
  laneWidth: 1.15,
}

export interface PathSample {
  x: number
  z: number
  /** Unit tangent in the XZ plane, pointing in the running direction. */
  tx: number
  tz: number
}

/**
 * Counter-clockwise oval starting on the home straight (bottom of a top-down view).
 * `u` is normalized progress around the loop. Positive `lateral` moves outward.
 */
export function sampleOval(u: number, lateral: number, oval: OvalConstants = TRACK_OVAL): PathSample {
  const S = oval.straightHalf
  const R = oval.radius + lateral
  const straight = S * 2
  const curve = Math.PI * (oval.radius + lateral)
  const total = straight * 2 + Math.PI * (oval.radius + lateral) * 2
  let s = (((u % 1) + 1) % 1) * total
  if (s < straight) {
    return { x: -S + s, z: R, tx: 1, tz: 0 }
  }
  s -= straight
  if (s < curve) {
    const angle = s / R
    return {
      x: S + R * Math.cos(angle),
      z: R * Math.sin(angle),
      tx: -Math.sin(angle),
      tz: Math.cos(angle),
    }
  }
  s -= curve
  if (s < straight) {
    return { x: S - s, z: -R, tx: -1, tz: 0 }
  }
  s -= straight
  const angle = Math.PI + s / R
  return {
    x: -S + R * Math.cos(angle),
    z: R * Math.sin(angle),
    tx: -Math.sin(angle),
    tz: Math.cos(angle),
  }
}

export function ovalPerimeter(oval: OvalConstants = TRACK_OVAL): number {
  return 4 * oval.straightHalf + 2 * Math.PI * oval.radius
}

export function venueOval(surface: 'track' | 'grass'): OvalConstants {
  return surface === 'grass' ? XC_OVAL : TRACK_OVAL
}

export function laneOffset(laneIndex: number, oval: OvalConstants = TRACK_OVAL): number {
  return (laneIndex - 2.5) * oval.laneWidth
}

/** Camera-friendly placement: returning the point slightly above the ground. */
export function sampleRunnerTransform(
  distanceMeters: number,
  lapDistance: number,
  lateral: number,
  oval: OvalConstants = TRACK_OVAL,
): PathSample & { u: number } {
  const u = distanceMeters / lapDistance
  const sample = sampleOval(u, lateral, oval)
  return { ...sample, u }
}
