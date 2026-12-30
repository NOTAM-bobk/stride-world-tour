import * as THREE from 'three';

/**
 * Photographic textures (public/textures). Loaded once and cached; each call
 * returns a clone that shares the image but carries its own repeat.
 */
export type PhotoTex =
  | 'track'
  | 'track_grey'
  | 'turf'
  | 'meadow'
  | 'dirt'
  | 'mud'
  | 'rock'
  | 'sky_day'
  | 'sky_dusk'
  | 'sky_night'
  | 'mountains';

const NORMALS = new Set<string>(['track', 'turf', 'meadow', 'dirt', 'mud', 'rock']);

const loader = typeof document !== 'undefined' ? new THREE.TextureLoader() : null;
const cache = new Map<string, THREE.Texture>();
const BASE = `${import.meta.env.BASE_URL ?? '/'}textures/`;

const pending = new Map<string, THREE.Texture[]>();

function base(name: string, color: boolean): THREE.Texture | null {
  if (!loader) return null;
  const hit = cache.get(name);
  if (hit) return hit;
  const tex = loader.load(`${BASE}${name}.webp`, () => {
    (pending.get(name) ?? []).forEach((c) => {
      c.needsUpdate = true;
    });
    pending.delete(name);
  });
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  tex.colorSpace = color ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.name = name;
  cache.set(name, tex);
  return tex;
}

function withRepeat(t: THREE.Texture | null, rx: number, ry: number): THREE.Texture | null {
  if (!t) return null;
  const c = t.clone();
  c.repeat.set(rx, ry);
  // Clones share the source image; flag the upload once the image is ready.
  if (t.image && (t.image as HTMLImageElement).complete !== false && t.version > 0) c.needsUpdate = true;
  else {
    const list = pending.get(t.name) ?? [];
    list.push(c);
    pending.set(t.name, list);
  }
  return c;
}

/** Colour map (sRGB) with an optional repeat. */
export function photoMap(name: PhotoTex, rx = 1, ry = rx): THREE.Texture | null {
  return withRepeat(base(name, true), rx, ry);
}

/** Matching normal map (linear) when one exists. */
export function photoNormal(name: PhotoTex, rx = 1, ry = rx): THREE.Texture | null {
  const key = name === 'track_grey' ? 'track' : name;
  if (!NORMALS.has(key)) return null;
  return withRepeat(base(`${key}_n`, false), rx, ry);
}

/** Replace a geometry's UVs with a planar world-space XZ projection (metres per tile = `tile`). */
export function planarUV(geo: THREE.BufferGeometry, tile: number): THREE.BufferGeometry {
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const uv = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    uv[i * 2] = pos.getX(i) / tile;
    uv[i * 2 + 1] = pos.getZ(i) / tile;
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return geo;
}

/** Map lighting preset → panorama. */
export function skyFor(lighting: string): PhotoTex {
  if (lighting === 'NIGHT') return 'sky_night';
  if (lighting === 'DUSK' || lighting === 'TWILIGHT') return 'sky_dusk';
  return 'sky_day';
}

/** Kick off downloads early (e.g. while the player is on the globe). */
export function preloadPhotoTextures(): void {
  (['track', 'turf', 'meadow', 'dirt', 'mud', 'sky_day', 'mountains'] as PhotoTex[]).forEach((n) => {
    base(n, true);
    if (NORMALS.has(n)) base(`${n}_n`, false);
  });
}
