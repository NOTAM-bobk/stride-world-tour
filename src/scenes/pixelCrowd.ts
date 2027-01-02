import * as THREE from 'three';

/**
 * Pixel-art arcade spectators for the stadium bleachers and the cross-country
 * course. Each variant is a small 16 x 24 pixel person drawn with flat colours
 * and an ink outline, shown on a camera-facing card.
 */

export const CROWD_VARIANTS = 8;
export const CROWD_TEX_W = 16;
export const CROWD_TEX_H = 24;
export const CROWD_METERS_PER_PIXEL = 0.04;
export const CROWD_WORLD_W = CROWD_TEX_W * CROWD_METERS_PER_PIXEL; // 0.64 m
export const CROWD_WORLD_H = CROWD_TEX_H * CROWD_METERS_PER_PIXEL; // 0.96 m

const INK = '#150C24';
const DEEP = [18, 10, 36] as const;
const LIGHT = [255, 248, 234] as const;

interface CrowdVariant {
  shirt: string;
  accent: string | null;
  pants: string;
  cap: string | null;
  skin: string;
  hair: string;
  hairstyle: 'short' | 'cap' | 'curls' | 'long';
  arms: 'down' | 'up' | 'cheer';
}

const VARIANTS: CrowdVariant[] = [
  { shirt: '#E8552F', accent: null, pants: '#2E3A6E', cap: null, skin: '#D9A07A', hair: '#3B2314', hairstyle: 'short', arms: 'down' },
  { shirt: '#45D6C4', accent: '#F7EDD3', pants: '#232746', cap: null, skin: '#F7D7C4', hair: '#A16207', hairstyle: 'short', arms: 'up' },
  { shirt: '#C6F135', accent: null, pants: '#3B4C8A', cap: '#E8552F', skin: '#B97A55', hair: '#1C1917', hairstyle: 'cap', arms: 'down' },
  { shirt: '#FFC53D', accent: '#B4431F', pants: '#4A3B2C', cap: null, skin: '#EFC0A2', hair: '#6B4423', hairstyle: 'curls', arms: 'cheer' },
  { shirt: '#F25F6B', accent: null, pants: '#2B955C', cap: null, skin: '#5F3B27', hair: '#1C1917', hairstyle: 'curls', arms: 'down' },
  { shirt: '#F7EDD3', accent: '#E8552F', pants: '#1F2937', cap: null, skin: '#F7D7C4', hair: '#D6A25E', hairstyle: 'long', arms: 'up' },
  { shirt: '#4FBF83', accent: null, pants: '#5B6472', cap: null, skin: '#8D5A3C', hair: '#111827', hairstyle: 'short', arms: 'down' },
  { shirt: '#7C5CFF', accent: '#FFC53D', pants: '#232746', cap: '#FFC53D', skin: '#B97A55', hair: '#3B2314', hairstyle: 'cap', arms: 'cheer' },
];

function parse(hex: string): [number, number, number] {
  const n = parseInt(hex.replace('#', ''), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function mix(a: [number, number, number], b: readonly [number, number, number], t: number): [number, number, number] {
  return [Math.round(a[0] + (b[0] - a[0]) * t), Math.round(a[1] + (b[1] - a[1]) * t), Math.round(a[2] + (b[2] - a[2]) * t)];
}
function dark(hex: string, t: number): [number, number, number] {
  return mix(parse(hex), DEEP, t);
}
function light(hex: string, t: number): [number, number, number] {
  return mix(parse(hex), LIGHT, t);
}

/** Draw one spectator variant into a 16 x 24 indexed buffer and return the canvas. */
export function makeCrowdCanvas(variantIndex: number): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const v = VARIANTS[((variantIndex % VARIANTS.length) + VARIANTS.length) % VARIANTS.length];
  const W = CROWD_TEX_W;
  const H = CROWD_TEX_H;
  const colors: string[] = [INK];
  const c = (rgb: [number, number, number] | string): number => {
    const hex = typeof rgb === 'string' ? rgb : `#${rgb.map((n) => n.toString(16).padStart(2, '0')).join('')}`;
    const i = colors.indexOf(hex);
    if (i > 0) return i;
    colors.push(hex);
    return colors.length - 1;
  };
  const C = {
    skin: c(v.skin),
    skinShade: c(dark(v.skin, 0.24)),
    hair: c(v.hair),
    hairShade: c(dark(v.hair, 0.3)),
    hairLight: c(light(v.hair, 0.3)),
    shirt: c(v.shirt),
    shirtShade: c(dark(v.shirt, 0.28)),
    shirtLight: c(light(v.shirt, 0.26)),
    accent: v.accent ? c(v.accent) : 0,
    pants: c(v.pants),
    pantsShade: c(dark(v.pants, 0.3)),
    cap: v.cap ? c(v.cap) : 0,
    capShade: v.cap ? c(dark(v.cap, 0.3)) : 0,
    white: c('#F8F1DC'),
    eye: c('#1B1028'),
  };
  const idx = new Uint8Array(W * H);
  const set = (x: number, y: number, col: number) => {
    if (x >= 0 && x < W && y >= 0 && y < H) idx[y * W + x] = col;
  };
  const rect = (x: number, y: number, w: number, h: number, col: number) => {
    for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) set(xx, yy, col);
  };

  // shoes
  rect(3, 22, 4, 2, C.white);
  rect(9, 22, 4, 2, C.white);
  rect(3, 23, 4, 1, C.eye);
  rect(9, 23, 4, 1, C.eye);
  // legs / pants
  rect(4, 16, 3, 6, C.pants);
  rect(9, 16, 3, 6, C.pants);
  rect(6, 16, 1, 6, C.pantsShade);
  rect(11, 16, 1, 6, C.pantsShade);

  // long hair behind the shoulders
  if (v.hairstyle === 'long') {
    rect(3, 3, 2, 8, C.hair);
    rect(11, 3, 2, 8, C.hair);
    rect(3, 8, 1, 2, C.hairShade);
    rect(12, 8, 1, 2, C.hairShade);
  }

  // torso (shirt)
  rect(4, 8, 8, 1, C.shirt);
  rect(3, 9, 10, 7, C.shirt);
  rect(12, 9, 1, 7, C.shirtShade);
  rect(3, 9, 1, 6, C.shirtLight);
  rect(3, 15, 10, 1, C.shirtShade);
  // sleeve cuffs / collar
  rect(4, 8, 8, 1, C.accent || C.shirtLight);
  if (v.accent) rect(3, 11, 10, 1, C.accent);

  // arms
  const drawnArm = (side: -1 | 1, state: 'down' | 'up') => {
    const x = side < 0 ? 2 : 13;
    if (state === 'down') {
      rect(x, 9, 2, 3, C.shirt);
      rect(x, 12, 2, 3, C.skin);
      set(side < 0 ? x : x + 1, 15, C.skinShade);
    } else {
      rect(x, 9, 2, 2, C.shirt);
      rect(x, 5, 2, 4, C.skin);
      rect(x - 1 + (side < 0 ? 0 : 1), 4, 2, 2, C.skin);
      set(side < 0 ? x : x + 1, 5, C.skinShade);
    }
  };
  if (v.arms === 'down') {
    drawnArm(-1, 'down');
    drawnArm(1, 'down');
  } else if (v.arms === 'up') {
    drawnArm(-1, 'down');
    drawnArm(1, 'up');
  } else {
    drawnArm(-1, 'up');
    drawnArm(1, 'up');
  }

  // head
  rect(5, 2, 6, 6, C.skin);
  set(5, 2, C.skin);
  set(10, 7, C.skinShade);
  rect(5, 7, 6, 1, C.skinShade);
  // eyes
  set(6, 4, C.eye);
  set(9, 4, C.eye);
  set(6, 5, C.eye);
  set(9, 5, C.eye);

  // hair / cap
  if (v.hairstyle === 'cap' && v.cap) {
    rect(5, 0, 6, 2, C.cap);
    rect(4, 2, 8, 1, C.capShade);
    rect(5, 0, 1, 2, c(light(v.cap, 0.3)));
    rect(10, 0, 1, 2, C.capShade);
  } else if (v.hairstyle === 'curls') {
    rect(5, 0, 6, 2, C.hair);
    rect(4, 1, 8, 2, C.hair);
    rect(4, 2, 1, 3, C.hair);
    rect(11, 2, 1, 3, C.hair);
    set(5, 0, C.hairLight);
    set(6, 0, C.hairLight);
    rect(10, 1, 1, 2, C.hairShade);
    set(4, 3, C.hairShade);
  } else if (v.hairstyle === 'long') {
    rect(5, 0, 6, 2, C.hair);
    rect(5, 2, 1, 2, C.hair);
    rect(10, 2, 1, 2, C.hair);
    set(6, 0, C.hairLight);
    set(7, 0, C.hairLight);
    rect(10, 1, 1, 2, C.hairShade);
  } else {
    rect(5, 0, 6, 2, C.hair);
    rect(5, 2, 1, 1, C.hair);
    rect(10, 2, 1, 1, C.hair);
    set(6, 0, C.hairLight);
    set(7, 0, C.hairLight);
    rect(10, 1, 1, 1, C.hairShade);
  }

  // ink outline around the silhouette
  const copy = idx.slice();
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = y * W + x;
      if (copy[i] !== 0) continue;
      if ((x > 0 && copy[i - 1]) || (x < W - 1 && copy[i + 1]) || (y > 0 && copy[i - W]) || (y < H - 1 && copy[i + W])) idx[i] = 1;
    }
  }

  // paint to a canvas
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  const img = ctx.createImageData(W, H);
  const rgb = colors.map((hex) => parse(hex));
  for (let i = 0; i < idx.length; i++) {
    const col = idx[i];
    if (!col) continue;
    const o = i * 4;
    img.data[o] = rgb[col][0];
    img.data[o + 1] = rgb[col][1];
    img.data[o + 2] = rgb[col][2];
    img.data[o + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  return canvas;
}

const texCache: (THREE.CanvasTexture | null)[] = [];
export function getCrowdTexture(variant: number): THREE.CanvasTexture | null {
  const i = ((variant % CROWD_VARIANTS) + CROWD_VARIANTS) % CROWD_VARIANTS;
  if (texCache[i] !== undefined) return texCache[i];
  const canvas = makeCrowdCanvas(i);
  if (!canvas) return null;
  const tex = new THREE.CanvasTexture(canvas);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.anisotropy = 1;
  tex.colorSpace = THREE.SRGBColorSpace;
  texCache[i] = tex;
  return tex;
}

let crowdGeo: THREE.PlaneGeometry | null = null;
/** Plane card with the spectator's feet on y = 0. */
export function getCrowdGeometry(): THREE.PlaneGeometry {
  if (!crowdGeo) {
    crowdGeo = new THREE.PlaneGeometry(CROWD_WORLD_W, CROWD_WORLD_H);
    crowdGeo.translate(0, CROWD_WORLD_H / 2, 0);
  }
  return crowdGeo;
}
