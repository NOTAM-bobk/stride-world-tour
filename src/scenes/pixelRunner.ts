import * as THREE from 'three';
import type { CelebrationId, FinishMood, HairStyle } from '../types';
import type { OutfitVisuals } from '../data/gear';
import { clamp } from '../utils/hash';

/**
 * Pixel-art arcade runner sprites.
 *
 * Every runner is drawn on a tiny 48 x 56 pixel buffer with an indexed palette:
 * chunky limbs, a two-tone shaded kit, a white race bib with pixel digits and a
 * dark ink outline around the silhouette. The buffer is redrawn from the race
 * animation pose (run cycle, jump, celebrations, finish moods) and uploaded to a
 * nearest-filtered texture, so runners read as flat 2D arcade people inside the
 * 3D race world.
 */

export interface RunnerSpriteLook {
  skin: string;
  hairColor: string;
  hairStyle: HairStyle;
  build: number;
  height: number;
  outfit: OutfitVisuals;
  bib: string;
}

export type RunnerView = 'front' | 'back';

export interface RunnerSpriteAnim {
  stridePhase: number;
  speed01: number;
  celebrate: CelebrationId | null;
  celebrateT: number;
  idleT: number;
  jumpT: number;
  jumpDur: number;
  fatigue?: number;
  finishMood?: FinishMood | null;
  finishT?: number;
}

/* ----------------------------- dimensions ----------------------------- */

export const SPRITE_W = 48;
export const SPRITE_H = 56;
/** Canvas row of the ground line (the lowest shoe pixel sits on row 49). */
export const SPRITE_GROUND = 50;
/** Metres per art pixel. */
export const SPRITE_METERS_PER_PIXEL = 0.04;
export const SPRITE_WORLD_W = SPRITE_W * SPRITE_METERS_PER_PIXEL;
export const SPRITE_WORLD_H = SPRITE_H * SPRITE_METERS_PER_PIXEL;

/** Plane geometry with the runner's feet on y = 0 and the body centred on x = 0. */
let planeGeo: THREE.PlaneGeometry | null = null;
export function getRunnerPlaneGeometry(): THREE.PlaneGeometry {
  if (!planeGeo) {
    planeGeo = new THREE.PlaneGeometry(SPRITE_WORLD_W, SPRITE_WORLD_H);
    planeGeo.translate(0, (SPRITE_GROUND - SPRITE_H / 2) * SPRITE_METERS_PER_PIXEL, 0);
  }
  return planeGeo;
}

/** Shared chunky pixel ground shadow (flat on the ground, 16 x 8 art pixels). */
let shadowGeo: THREE.PlaneGeometry | null = null;
let shadowTex: THREE.CanvasTexture | null = null;
export function getPixelShadowGeometry(): THREE.PlaneGeometry {
  if (!shadowGeo) {
    shadowGeo = new THREE.PlaneGeometry(16 * 0.055, 8 * 0.055);
    shadowGeo.rotateX(-Math.PI / 2);
  }
  return shadowGeo;
}
export function getPixelShadowTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  if (shadowTex) return shadowTex;
  const c = document.createElement('canvas');
  c.width = 16;
  c.height = 8;
  const x = c.getContext('2d');
  if (!x) return null;
  x.fillStyle = '#ffffff';
  for (let py = 0; py < 8; py++) {
    for (let px = 0; px < 16; px++) {
      const nx = (px - 7.5) / 7.6;
      const ny = (py - 3.5) / 3.7;
      if (nx * nx + ny * ny <= 1) x.fillRect(px, py, 1, 1);
    }
  }
  shadowTex = new THREE.CanvasTexture(c);
  shadowTex.magFilter = THREE.NearestFilter;
  shadowTex.minFilter = THREE.NearestFilter;
  shadowTex.generateMipmaps = false;
  return shadowTex;
}

/* ----------------------------- palette ----------------------------- */

type RGB = [number, number, number];
type RGBA = [number, number, number, number];

const INK = '#150C24';

const K = {
  none: 0,
  ink: 1,
  skin: 2,
  skinShade: 3,
  skinLight: 4,
  hair: 5,
  hairShade: 6,
  hairLight: 7,
  jersey: 8,
  jerseyShade: 9,
  jerseyLight: 10,
  trim: 11,
  trimShade: 12,
  shorts: 13,
  shortsShade: 14,
  shortsLight: 15,
  shortsTrim: 16,
  shortsTrimShade: 17,
  sock: 18,
  sockShade: 19,
  shoe: 20,
  shoeShade: 21,
  shoeSole: 22,
  shoeAccent: 23,
  bib: 24,
  bibShade: 25,
  white: 26,
  mouth: 27,
} as const;

function hexToRgb(hex: string): RGB {
  let h = hex.replace('#', '').trim();
  if (h.length === 3) {
    h = h
      .split('')
      .map((ch) => ch + ch)
      .join('');
  }
  const n = parseInt(h, 16);
  if (Number.isNaN(n)) return [255, 0, 255];
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function mixRgb(a: RGB, b: RGB, t: number): RGB {
  return [Math.round(a[0] + (b[0] - a[0]) * t), Math.round(a[1] + (b[1] - a[1]) * t), Math.round(a[2] + (b[2] - a[2]) * t)];
}

const DEEP: RGB = [18, 10, 36];
const LIGHT: RGB = [255, 248, 234];

function dark(hex: string, t: number): RGB {
  return mixRgb(hexToRgb(hex), DEEP, t);
}
function light(hex: string, t: number): RGB {
  return mixRgb(hexToRgb(hex), LIGHT, t);
}
function opaque(rgb: RGB): RGBA {
  return [rgb[0], rgb[1], rgb[2], 255];
}

function buildPalette(look: RunnerSpriteLook, ghost?: string): Uint8Array {
  const pal = new Uint8Array(256 * 4);
  const put = (slot: number, col: RGBA) => {
    const o = slot * 4;
    pal[o] = col[0];
    pal[o + 1] = col[1];
    pal[o + 2] = col[2];
    pal[o + 3] = col[3];
  };
  if (ghost) {
    const g = hexToRgb(ghost);
    const gc = (towardDeep: number, a: number): RGBA => {
      const m = mixRgb(g, DEEP, towardDeep);
      return [m[0], m[1], m[2], Math.round(clamp(a, 0, 1) * 255)];
    };
    const gl = (towardLight: number, a: number): RGBA => {
      const m = mixRgb(g, LIGHT, towardLight);
      return [m[0], m[1], m[2], Math.round(clamp(a, 0, 1) * 255)];
    };
    put(K.ink, gc(0.5, 0.96));
    put(K.skin, gc(0.12, 0.7));
    put(K.skinShade, gc(0.32, 0.5));
    put(K.skinLight, gl(0.1, 0.92));
    put(K.hair, gc(0.22, 0.66));
    put(K.hairShade, gc(0.42, 0.44));
    put(K.hairLight, gl(0.05, 0.9));
    put(K.jersey, gc(0.08, 0.74));
    put(K.jerseyShade, gc(0.28, 0.52));
    put(K.jerseyLight, gl(0.05, 0.9));
    put(K.trim, gc(0.02, 0.84));
    put(K.trimShade, gc(0.3, 0.6));
    put(K.shorts, gc(0.14, 0.68));
    put(K.shortsShade, gc(0.34, 0.48));
    put(K.shortsLight, gl(0.08, 0.86));
    put(K.shortsTrim, gl(0.02, 0.86));
    put(K.shortsTrimShade, gc(0.3, 0.6));
    put(K.sock, gl(0.1, 0.88));
    put(K.sockShade, gc(0.2, 0.6));
    put(K.shoe, gl(0.02, 0.88));
    put(K.shoeShade, gc(0.25, 0.6));
    put(K.shoeSole, gc(0.48, 0.9));
    put(K.shoeAccent, gl(0.55, 1));
    put(K.bib, gl(0.7, 0.96));
    put(K.bibShade, gl(0.3, 0.72));
    put(K.white, gl(0.85, 1));
    put(K.mouth, gc(0.45, 0.6));
    return pal;
  }

  const o = look.outfit;
  put(K.ink, [21, 12, 36, 255]);
  put(K.skin, opaque(hexToRgb(look.skin)));
  put(K.skinShade, opaque(dark(look.skin, 0.24)));
  put(K.skinLight, opaque(light(look.skin, 0.32)));
  put(K.hair, opaque(hexToRgb(look.hairColor)));
  put(K.hairShade, opaque(dark(look.hairColor, 0.32)));
  put(K.hairLight, opaque(light(look.hairColor, 0.34)));
  put(K.jersey, opaque(hexToRgb(o.jerseyColor)));
  put(K.jerseyShade, opaque(dark(o.jerseyColor, 0.28)));
  put(K.jerseyLight, opaque(light(o.jerseyColor, 0.26)));
  put(K.trim, opaque(hexToRgb(o.jerseyTrim)));
  put(K.trimShade, opaque(dark(o.jerseyTrim, 0.32)));
  put(K.shorts, opaque(hexToRgb(o.shortsColor)));
  put(K.shortsShade, opaque(dark(o.shortsColor, 0.28)));
  put(K.shortsLight, opaque(light(o.shortsColor, 0.24)));
  put(K.shortsTrim, opaque(hexToRgb(o.shortsTrim)));
  put(K.shortsTrimShade, opaque(dark(o.shortsTrim, 0.34)));
  put(K.sock, opaque(hexToRgb(o.sockColor)));
  put(K.sockShade, opaque(dark(o.sockColor, 0.24)));
  put(K.shoe, opaque(hexToRgb(o.shoes)));
  put(K.shoeShade, opaque(dark(o.shoes, 0.3)));
  put(K.shoeSole, [18, 11, 30, 255]);
  put(K.shoeAccent, opaque(hexToRgb(o.swoosh ?? o.jerseyTrim)));
  put(K.bib, [248, 241, 220, 255]);
  put(K.bibShade, [201, 185, 152, 255]);
  put(K.white, [255, 252, 242, 255]);
  put(K.mouth, opaque(mixRgb(hexToRgb(look.skin), [120, 34, 52], 0.62)));
  return pal;
}

/* ----------------------------- pixel buffer ----------------------------- */

const DIGIT_ROWS: Record<string, string[]> = {
  '0': ['111', '101', '101', '101', '111'],
  '1': ['010', '110', '010', '010', '111'],
  '2': ['111', '001', '111', '100', '111'],
  '3': ['111', '001', '111', '001', '111'],
  '4': ['101', '101', '111', '001', '001'],
  '5': ['111', '100', '111', '001', '111'],
  '6': ['111', '100', '111', '101', '111'],
  '7': ['111', '001', '010', '010', '010'],
  '8': ['111', '101', '111', '101', '111'],
  '9': ['111', '101', '111', '001', '111'],
};

/** Indexed pixel buffer with chunky strokes, limbs and a silhouette outline pass. */
class Pix {
  readonly w: number;
  readonly h: number;
  readonly idx: Uint8Array;

  constructor(w: number, h: number) {
    this.w = w;
    this.h = h;
    this.idx = new Uint8Array(w * h);
  }

  clear(): void {
    this.idx.fill(0);
  }

  set(x: number, y: number, c: number): void {
    x = Math.round(x);
    y = Math.round(y);
    if (x >= 0 && x < this.w && y >= 0 && y < this.h) this.idx[y * this.w + x] = c;
  }

  rect(x: number, y: number, w: number, h: number, c: number): void {
    x = Math.round(x);
    y = Math.round(y);
    w = Math.round(w);
    h = Math.round(h);
    if (w <= 0 || h <= 0) return;
    const x0 = Math.max(0, x);
    const x1 = Math.min(this.w, x + w);
    const y0 = Math.max(0, y);
    const y1 = Math.min(this.h, y + h);
    if (x1 <= x0) return;
    for (let yy = y0; yy < y1; yy++) {
      this.idx.fill(c, yy * this.w + x0, yy * this.w + x1);
    }
  }

  /** Stamp a square block centred on (x, y). */
  stamp(x: number, y: number, size: number, c: number): void {
    const off = size >> 1;
    this.rect(Math.round(x) - off, Math.round(y) - off, size, size, c);
  }

  /** Thick pixel line: stamps square blocks along the segment. */
  stroke(x0: number, y0: number, x1: number, y1: number, size: number, c: number): void {
    const steps = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) * 2));
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      this.stamp(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, size, c);
    }
  }

  /** Shaded limb: `size` pixels wide, one shade pixel along the right/bottom edge. */
  limb(x0: number, y0: number, x1: number, y1: number, size: number, base: number, shade: number): void {
    this.stroke(x0, y0, x1, y1, size, shade);
    this.stroke(x0 - 0.75, y0 - 0.75, x1 - 0.75, y1 - 0.75, Math.max(1, size - 1), base);
  }

  /** Add a 1 pixel ink outline around every non-empty pixel (4-neighbourhood). */
  outline(c: number): void {
    const src = this.idx.slice();
    const { w, h, idx } = this;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = y * w + x;
        if (src[i] !== 0) continue;
        if (
          (x > 0 && src[i - 1] !== 0) ||
          (x < w - 1 && src[i + 1] !== 0) ||
          (y > 0 && src[i - w] !== 0) ||
          (y < h - 1 && src[i + w] !== 0)
        ) {
          idx[i] = c;
        }
      }
    }
  }
}

/* ----------------------------- drawing helpers ----------------------------- */

const CX = SPRITE_W / 2; // 24: centre line sits between columns 23 and 24
type Side = -1 | 1;

function drawDigits(p: Pix, text: string, x: number, y: number, c: number): void {
  for (let i = 0; i < text.length; i++) {
    const rows = DIGIT_ROWS[text[i]];
    if (!rows) continue;
    const ox = x + i * 4;
    for (let r = 0; r < 5; r++) {
      for (let col = 0; col < 3; col++) {
        if (rows[r][col] === '1') p.set(ox + col, y + r, c);
      }
    }
  }
}

function drawBib(p: Pix, look: RunnerSpriteLook, leanX: number, top: number): void {
  const digits = (look.bib.replace(/\D/g, '') || '1').slice(-2);
  const dw = digits.length * 3 + (digits.length - 1);
  const pw = dw + 2;
  const x = Math.round(leanX) - Math.floor(pw / 2);
  p.rect(x, top, pw, 7, K.bib);
  p.rect(x, top + 6, pw, 1, K.bibShade);
  p.rect(x + pw - 1, top, 1, 6, K.bibShade);
  drawDigits(p, digits, x + 1, top + 1, K.ink);
}

function drawLeg(p: Pix, look: RunnerSpriteLook, side: Side, hipRow: number, leanX: number, rise: number, out: number): void {
  const o = look.outfit;
  const tights = o.shortStyle === 'tights';
  const base = tights ? K.shorts : K.skin;
  const shade = tights ? K.shortsShade : K.skinShade;
  const r = clamp(rise, 0, 9);
  const hipX = leanX + side * 3.5;
  const ankleRow = 46 - r;
  const ankleX = hipX + side * (0.8 + out - r * 0.1);
  const kneeY = hipRow + (ankleRow - hipRow) * 0.5 - r * 0.2;
  const kneeX = hipX + side * (1.2 + r * 0.2 + out * 0.5);

  // thigh and shin
  p.limb(hipX, hipRow, kneeX, kneeY, 5, base, shade);
  p.limb(kneeX, kneeY, ankleX, ankleRow - 1, 4, base, shade);

  // sock band at the bottom of the shin
  const sockRows = clamp(Math.round(o.sockHeight / 0.06), 3, 5);
  const sx = Math.round(ankleX) - 2;
  const sy = Math.round(ankleRow) - sockRows + 1;
  p.rect(sx, sy, 4, sockRows, K.sock);
  p.rect(sx + 3, sy, 1, sockRows, K.sockShade);
  p.rect(sx, sy, 4, 1, K.sockShade);

  // running shoe (lifted feet show the dark sole toward the chase camera)
  const fx = Math.round(ankleX) - 3;
  const fy = Math.round(ankleRow) + 1;
  if (r > 3.4) {
    p.rect(fx, fy, 6, 3, K.shoeSole);
    p.rect(fx, fy, 6, 1, K.shoeShade);
    p.set(fx + 1, fy + 2, K.shoe);
    p.set(fx + 4, fy + 2, K.shoe);
  } else {
    p.rect(fx, fy, 6, 3, K.shoe);
    p.rect(fx, fy + 2, 6, 1, K.shoeSole);
    p.rect(fx + 2, fy + 1, 2, 1, K.shoeAccent);
    p.rect(fx + 5, fy, 1, 2, K.shoeShade);
    p.set(fx, fy, 0);
    p.set(fx + 5, fy + 2, K.shoeSole);
  }
}

function drawShorts(p: Pix, look: RunnerSpriteLook, waist: number, leanX: number): void {
  const o = look.outfit;
  const tights = o.shortStyle === 'tights';
  const len = tights ? 3 : o.shortStyle === 'baggy' ? 6 : o.shortStyle === 'split' ? 4 : 5;
  const x = Math.round(leanX) - 6;
  // top block and the two short legs
  p.rect(x, waist, 12, 3, K.shorts);
  const legH = Math.max(0, len - 3);
  if (legH > 0) {
    p.rect(x, waist + 3, 5, legH, K.shorts);
    p.rect(x + 7, waist + 3, 5, legH, K.shorts);
    p.rect(x + 1, waist + 3, 1, legH, K.shortsLight);
  }
  // right shade edge
  p.rect(x + 11, waist, 1, 3 + legH, K.shortsShade);
  // waistband
  p.rect(x, waist, 12, 1, K.shortsTrim);
  p.rect(x + 11, waist, 1, 1, K.shortsTrimShade);
  // side stripes
  if (!tights) {
    p.rect(x, waist + 1, 1, 2 + legH, K.shortsTrim);
    p.rect(x + 11, waist + 1, 1, 2 + legH, K.shortsTrimShade);
  } else {
    p.rect(x, waist + 1, 1, 2, K.shortsTrim);
  }
}

function drawTorso(p: Pix, look: RunnerSpriteLook, tTop: number, waist: number, leanX: number): void {
  const o = look.outfit;
  const h = waist - tTop;
  if (h <= 0) return;
  const x = Math.round(leanX) - 5; // 10 wide base
  const xc = x - 1; // 12 wide shoulders
  const bare = o.jersey === 'singlet';
  p.rect(x, tTop, 10, h, K.jersey);
  const capH = Math.min(2, h);
  if (bare) {
    p.rect(xc, tTop, 1, capH, K.skin);
    p.rect(xc + 11, tTop, 1, capH, K.skinShade);
  } else {
    p.rect(xc, tTop, 12, capH, K.jersey);
    p.rect(xc + 11, tTop, 1, capH, K.jerseyShade);
  }
  // right shade edge and left highlight edge
  if (h > capH) {
    p.rect(x + 9, tTop + capH, 1, h - capH, K.jerseyShade);
    if (h > capH + 1) p.rect(x, tTop + capH, 1, h - capH - 1, K.jerseyLight);
  }
  // shoulder trim band
  const yokeRow = tTop + capH - 1;
  p.rect(x, yokeRow, 10, 1, K.trim);
  p.rect(x + 9, yokeRow, 1, 1, K.trimShade);
  // hem band
  if (h >= 4) {
    p.rect(x, waist - 1, 10, 1, K.trim);
    p.rect(x + 9, waist - 1, 1, 1, K.trimShade);
  }
  // race bib centred on the chest / back
  const bibTop = tTop + capH + 1;
  const room = waist - 1 - bibTop;
  if (room >= 7) drawBib(p, look, leanX, bibTop + Math.floor((room - 7) / 2));
}

function drawHairFront(p: Pix, look: RunnerSpriteLook, hx: number, hy: number, sway: number): void {
  const H = K.hair;
  const HS = K.hairShade;
  const HL = K.hairLight;
  const style = look.hairStyle;
  if (style === 'BUZZ') {
    p.rect(hx + 1, hy - 1, 8, 1, H);
    p.rect(hx, hy, 10, 1, H);
    p.rect(hx, hy + 1, 10, 1, HS);
    p.rect(hx, hy + 2, 1, 1, H);
    p.rect(hx + 9, hy + 2, 1, 1, H);
    p.rect(hx + 2, hy - 1, 4, 1, HL);
    return;
  }
  if (style === 'CURLS') {
    p.rect(hx + 1, hy - 3, 8, 1, H);
    p.rect(hx - 1, hy - 2, 12, 4, H);
    p.rect(hx - 1, hy + 2, 2, 3, H);
    p.rect(hx + 9, hy + 2, 2, 3, H);
    p.rect(hx, hy + 1, 2, 1, H);
    p.rect(hx + 8, hy + 1, 2, 1, H);
    p.rect(hx + 4, hy + 1, 2, 1, HS);
    p.rect(hx + 1, hy - 3, 3, 1, HL);
    p.rect(hx + 10, hy - 1, 1, 2, HS);
    p.set(hx - 1, hy - 1, HL);
    p.rect(hx + 2, hy, 2, 1, HS);
    return;
  }

  // SHORT / PONYTAIL / BRAIDS / LOCS cap
  p.rect(hx + 1, hy - 2, 8, 1, H);
  p.rect(hx, hy - 1, 10, 2, H);
  p.rect(hx, hy + 1, 3, 1, H);
  p.rect(hx + 6, hy + 1, 4, 1, H);
  p.set(hx + 4, hy + 1, H);
  p.rect(hx, hy + 2, 1, 3, H);
  p.rect(hx + 9, hy + 2, 1, 3, H);
  p.rect(hx + 9, hy - 1, 1, 2, HS);
  p.rect(hx, hy - 1, 1, 1, HS);
  p.rect(hx + 1, hy - 2, 4, 1, HL);
  p.set(hx + 2, hy - 1, HL);

  if (style === 'PONYTAIL') {
    const tx = hx + 9 + sway;
    p.rect(hx + 9, hy + 1, 2, 2, K.trim);
    p.rect(tx + 1, hy + 3, 2, 3, H);
    p.rect(tx + 2, hy + 6, 2, 4, H);
    p.rect(tx + 2, hy + 9, 1, 2, H);
    p.rect(tx + 2, hy + 4, 1, 4, HS);
    return;
  }
  if (style === 'BRAIDS') {
    for (const side of [0, 1]) {
      const bx = side === 0 ? hx - 2 : hx + 10;
      p.rect(bx, hy + 4, 2, 4, H);
      for (let i = 0; i < 5; i++) {
        const rx = bx + (i >= 3 ? sway : 0);
        p.rect(rx, hy + 8 + i * 2, 2, 2, i % 2 === 0 ? H : HS);
      }
      const tx = bx + sway;
      p.rect(tx, hy + 18, 2, 1, K.trim);
      p.rect(tx, hy + 19, 1, 2, H);
    }
    return;
  }
  if (style === 'LOCS') {
    for (const side of [0, 1]) {
      const bx = side === 0 ? hx - 2 : hx + 10;
      for (let i = 0; i < 4; i++) {
        p.rect(bx + (i >= 2 ? sway : 0), hy + 2 + i * 3, 2, 3, i % 2 === 0 ? H : HS);
      }
    }
  }
}

function drawHairBack(p: Pix, look: RunnerSpriteLook, hx: number, hy: number, sway: number): void {
  const H = K.hair;
  const HS = K.hairShade;
  const HL = K.hairLight;
  const style = look.hairStyle;

  if (style === 'BUZZ') {
    p.rect(hx + 1, hy - 1, 8, 1, H);
    p.rect(hx, hy, 10, 9, H);
    p.rect(hx, hy, 1, 9, HS);
    p.rect(hx + 9, hy, 1, 9, HS);
    p.rect(hx + 2, hy - 1, 4, 1, HL);
    p.rect(hx + 2, hy + 8, 6, 1, HS);
    return;
  }
  if (style === 'CURLS') {
    p.rect(hx + 1, hy - 3, 8, 1, H);
    p.rect(hx - 1, hy - 2, 12, 5, H);
    p.rect(hx, hy + 3, 10, 6, H);
    p.rect(hx + 1, hy + 9, 8, 1, H);
    p.rect(hx - 1, hy + 1, 2, 4, H);
    p.rect(hx + 9, hy + 1, 2, 4, H);
    p.rect(hx + 2, hy + 8, 2, 2, H);
    p.rect(hx + 6, hy + 8, 2, 2, H);
    p.rect(hx + 9, hy - 1, 2, 3, HS);
    p.rect(hx + 7, hy + 8, 2, 2, HS);
    p.rect(hx, hy + 2, 1, 4, HS);
    p.rect(hx + 1, hy - 3, 3, 1, HL);
    p.set(hx + 5, hy - 2, HL);
    p.rect(hx - 1, hy - 2, 1, 2, HL);
    return;
  }

  // SHORT / PONYTAIL / BRAIDS / LOCS: full hair cap down to the nape
  p.rect(hx + 1, hy - 2, 8, 1, H);
  p.rect(hx, hy - 1, 10, 9, H);
  p.rect(hx + 1, hy + 8, 8, 1, H);
  p.rect(hx + 9, hy - 1, 1, 9, HS);
  p.rect(hx + 1, hy + 8, 8, 1, HS);
  p.rect(hx + 1, hy - 2, 4, 1, HL);
  p.set(hx + 2, hy - 1, HL);
  p.rect(hx, hy - 1, 1, 2, HS);

  if (style === 'PONYTAIL') {
    const tx = hx + 3 + sway;
    p.rect(tx, hy, 4, 2, K.trim);
    p.rect(tx - 1, hy + 2, 5, 3, H);
    p.rect(tx, hy + 5, 4, 4, H);
    p.rect(tx + 1, hy + 9, 3, 3, H);
    p.rect(tx + 1 + sway, hy + 12, 2, 2, H);
    p.rect(tx + 3, hy + 2, 1, 4, HS);
    p.rect(tx + 3, hy + 6, 1, 4, HS);
    p.rect(tx + 2, hy + 10, 1, 4, HS);
    p.set(tx - 1, hy + 3, HL);
    return;
  }
  if (style === 'BRAIDS') {
    for (const bx0 of [hx + 1, hx + 7]) {
      const bx = bx0 + sway;
      for (let i = 0; i < 5; i++) {
        const rx = bx0 + (i >= 2 ? sway : 0);
        p.rect(rx, hy + 6 + i * 2, 2, 2, i % 2 === 0 ? H : HS);
      }
      p.rect(bx, hy + 16, 2, 1, K.trim);
      p.rect(bx, hy + 17, 1, 2, H);
    }
    return;
  }
  if (style === 'LOCS') {
    const locs: [number, number, number][] = [
      [hx + 1, 7, 0],
      [hx + 4, 9, 1],
      [hx + 7, 8, 0],
      [hx - 1, 3, 1],
      [hx + 10, 3, 1],
    ];
    for (const [lx, len, s] of locs) {
      const rx = lx + (len > 4 ? sway : 0);
      for (let i = 0; i < len; i += 2) {
        p.rect(rx, hy + 4 + i, 2, Math.min(2, len - i), (i / 2 + s) % 2 === 0 ? H : HS);
      }
    }
  }
}

function drawHead(p: Pix, look: RunnerSpriteLook, view: RunnerView, hx: number, hy: number, blink: boolean, sway: number): void {
  // skull with rounded corners
  p.rect(hx, hy, 10, 10, K.skin);
  p.set(hx, hy, 0);
  p.set(hx + 9, hy, 0);
  p.set(hx, hy + 9, 0);
  p.set(hx + 9, hy + 9, 0);

  if (view === 'front') {
    p.rect(hx + 1, hy + 3, 1, 2, K.skinLight);
    p.rect(hx + 8, hy + 6, 1, 2, K.skinShade);
    // brows
    p.rect(hx + 2, hy + 3, 2, 1, K.hairShade);
    p.rect(hx + 6, hy + 3, 2, 1, K.hairShade);
    // eyes
    if (blink) {
      p.rect(hx + 2, hy + 5, 2, 1, K.ink);
      p.rect(hx + 6, hy + 5, 2, 1, K.ink);
    } else {
      p.rect(hx + 2, hy + 4, 2, 2, K.ink);
      p.rect(hx + 6, hy + 4, 2, 2, K.ink);
      p.set(hx + 2, hy + 4, K.white);
      p.set(hx + 6, hy + 4, K.white);
    }
    // mouth
    p.rect(hx + 4, hy + 8, 2, 1, K.mouth);
    drawHairFront(p, look, hx, hy, sway);
  } else {
    drawHairBack(p, look, hx, hy, sway);
  }

  // ears
  p.rect(hx - 1, hy + 4, 1, 2, K.skin);
  p.rect(hx + 10, hy + 4, 1, 2, K.skinShade);
}

function solveArm(sx: number, sy: number, dx: number, dy: number, bend: number): { ex: number; ey: number; hx: number; hy: number } {
  const L = 7;
  const maxD = L * 2 - 0.5;
  let vx = dx;
  let vy = dy;
  let d = Math.hypot(vx, vy);
  if (d > maxD) {
    vx *= maxD / d;
    vy *= maxD / d;
    d = maxD;
  }
  if (d < 0.6) {
    vx = 0;
    vy = 0.6;
    d = 0.6;
  }
  const h = Math.sqrt(Math.max(0, L * L - (d * d) / 4));
  const mx = sx + vx / 2;
  const my = sy + vy / 2;
  const nx = -vy / d;
  const ny = vx / d;
  return { ex: mx + bend * h * nx, ey: my + bend * h * ny, hx: sx + vx, hy: sy + vy };
}

function drawArm(p: Pix, look: RunnerSpriteLook, side: Side, shoulderRow: number, leanX: number, dx: number, dy: number): void {
  const sx = Math.round(leanX + side * 6);
  const sy = shoulderRow;
  const arm = solveArm(sx, sy, dx, dy, -side);
  // upper arm skin
  p.limb(sx, sy, arm.ex, arm.ey, 4, K.skin, K.skinShade);
  const cov = clamp(look.outfit.armCoverage, 0, 1);
  if (cov > 0.12) {
    const f = Math.min(1, 0.42 + cov * 0.58);
    const mx = sx + (arm.ex - sx) * f;
    const my = sy + (arm.ey - sy) * f;
    p.limb(sx, sy - 0.5, mx, my, 4, K.jersey, K.jerseyShade);
  } else {
    // tank top strap
    p.stamp(sx - side * 0.5, sy - 0.5, 4, K.jersey);
  }
  // forearm
  p.limb(arm.ex, arm.ey, arm.hx, arm.hy, 3, K.skin, K.skinShade);
  // chunky fist
  const fx = Math.round(arm.hx) - 1;
  const fy = Math.round(arm.hy) - 1;
  p.rect(fx, fy, 3, 3, K.skin);
  p.set(fx, fy, 0);
  p.set(fx + 2, fy, 0);
  p.set(fx, fy + 2, 0);
  p.set(fx + 2, fy + 2, 0);
  p.set(fx + 2, fy + 1, K.skinShade);
  p.set(fx + 1, fy + 2, K.skinShade);
}

/** Bots who drop to the ground after the line: a full sprite lying on their back. */
function drawLying(p: Pix, look: RunnerSpriteLook, a: RunnerSpriteAnim): void {
  const o = look.outfit;
  const tights = o.shortStyle === 'tights';
  const base = tights ? K.shorts : K.skin;
  const shade = tights ? K.shortsShade : K.skinShade;
  const heave = Math.sin((a.finishT ?? 0) * 3.6) > 0.4 ? 1 : 0;

  // two legs stretched to the left (top leg and bottom leg)
  for (const [top, x0] of [
    [42, 4],
    [46, 7],
  ] as const) {
    p.rect(x0, top, 6, 3, K.shoe);
    p.rect(x0 + 1, top, 2, 1, K.shoeAccent);
    p.rect(x0, top + 2, 6, 1, K.shoeSole);
    p.rect(x0 + 6, top, 3, 3, K.sock);
    p.rect(x0 + 8, top, 1, 3, K.sockShade);
    p.limb(x0 + 9, top + 1, 20, top + 1, 4, base, shade);
  }
  // shorts
  p.rect(19, 42, 9, 7 + heave, K.shorts);
  p.rect(19, 42, 9, 1, K.shortsTrim);
  p.rect(19, 47 + heave, 9, 2, K.shortsShade);
  p.rect(26, 42, 2, 7 + heave, K.shortsTrimShade);
  p.rect(23, 45, 3, 1, K.shortsShade);

  // torso lying flat: jersey, bib, shading
  p.rect(28, 41, 11, 8 + heave, K.jersey);
  p.rect(28, 41, 11, 1, K.jerseyLight);
  p.rect(28, 48 + heave, 11, 1, K.jerseyShade);
  p.rect(37, 42, 2, 6 + heave, K.jerseyShade);
  p.rect(28, 42, 9, 1, K.trim);
  // bib on the chest
  {
    const digits = (look.bib.replace(/\D/g, '') || '1').slice(-2);
    const dw = digits.length * 3 + (digits.length - 1);
    const x = 28 + Math.floor((11 - (dw + 2)) / 2);
    p.rect(x, 43, dw + 2, 6, K.bib);
    p.rect(x, 48, dw + 2, 1, K.bibShade);
    drawDigits(p, digits, x + 1, 44, K.ink);
  }

  // head resting on the ground, face turned up (rotated 90 degrees)
  const hx = 38;
  const hy = 39;
  p.rect(hx, hy, 10, 10, K.skin);
  p.set(hx, hy + 9, 0);
  p.set(hx + 9, hy, 0);
  p.set(hx + 9, hy + 9, 0);
  // closed eyes and mouth
  p.rect(hx + 4, hy + 2, 1, 2, K.ink);
  p.rect(hx + 4, hy + 6, 1, 2, K.ink);
  p.rect(hx + 1, hy + 4, 1, 2, K.mouth);
  // hair on the far side of the head
  p.rect(hx + 7, hy + 1, 3, 8, K.hair);
  p.rect(hx + 4, hy, 4, 1, K.hair);
  p.rect(hx + 4, hy + 9, 4, 1, K.hair);
  p.rect(hx + 8, hy + 1, 2, 3, K.hairLight);
  p.rect(hx + 7, hy + 6, 1, 3, K.hairShade);

  // one arm draped over the chest, one resting on the ground above the head
  p.limb(36, 42, 33, 45, 3, K.skin, K.skinShade);
  p.rect(31, 44, 3, 3, K.skin);
  p.set(31, 44, 0);
  p.set(33, 46, 0);
  p.limb(36, 46 + heave, 41, 49, 3, K.skin, K.skinShade);
}

/* ----------------------------- runner frame ----------------------------- */

function drawRunner(p: Pix, look: RunnerSpriteLook, view: RunnerView, a: RunnerSpriteAnim): void {
  const o = look.outfit;
  const phase = a.stridePhase;
  const run = clamp(a.speed01, 0, 1.12);
  const moving = run > 0.04;
  const fatigue = clamp(a.fatigue ?? 0, 0, 1);
  const sprint = clamp((run - 0.55) / 0.57, 0, 1);
  const posSq = (x: number) => {
    const s = Math.max(0, Math.sin(x));
    return s * s;
  };
  const idleT = a.idleT;

  let bob = 0;
  let crouch = 0;
  let lean = 0;
  let torsoDrop = 0;
  let headDy = 0;
  let riseL = 0;
  let riseR = 0;
  let outL = 0;
  let outR = 0;
  let handLx = -1.8;
  let handLy = 13.5;
  let handRx = 1.8;
  let handRy = 13.5;
  let blink = false;

  if (moving) {
    const legAmp = run * (1 - fatigue * 0.2);
    const drive = 7.2 + 2.4 * sprint;
    const qL = phase;
    const qR = phase + Math.PI;
    riseL = Math.min(9, legAmp * (drive * posSq(qL + 0.55) + 2.2 * posSq(qL + 0.2 + Math.PI)));
    riseR = Math.min(9, legAmp * (drive * posSq(qR + 0.55) + 2.2 * posSq(qR + 0.2 + Math.PI)));
    bob = Math.round(posSq(phase) * (0.75 + 0.35 * sprint) * run * (1 - fatigue * 0.25));
    const swing = Math.sin(phase);
    const amp = (3.2 + 1.3 * sprint) * run * (1 - fatigue * 0.3);
    const baseY = 9.8 + fatigue * 1.8;
    handRy = baseY - swing * amp;
    handRx = 1.9 - (swing > 0 ? swing * 1.0 : 0) * run;
    handLy = baseY + swing * amp;
    handLx = -1.9 - (swing < 0 ? -swing * 1.0 : 0) * run;
    if (fatigue > 0.55) headDy += 1;
  } else {
    bob = Math.sin(idleT * 2.2) > 0.45 ? 1 : 0;
    blink = ((idleT + 0.35) % 3.4) < 0.14;
  }

  // Barrier jump: tuck the legs and swing the arms up.
  if (a.jumpT >= 0) {
    const jt = clamp(a.jumpT / Math.max(0.01, a.jumpDur || 0.36), 0, 1);
    const k = Math.sin(jt * Math.PI);
    riseL = 6.5 * k;
    riseR = 4.5 * k;
    outL = -0.5 * k;
    outR = 0.7 * k;
    lean = Math.round(k * 0.6);
    handLx = -4.5 - 3.0 * k;
    handLy = 12 - 5.5 * k;
    handRx = 4.0 + 1.5 * k;
    handRy = 12 - 9.5 * k;
    bob = Math.round(k * 1.2);
  }

  if (a.celebrate && a.celebrateT >= 0) {
    const t = a.celebrateT;
    const ramp = clamp(t * 2.6, 0, 1);
    const mixv = (from: number, to: number) => from + (to - from) * ramp;
    riseL = 0;
    riseR = 0;
    outL = 0;
    outR = 0;
    lean = 0;
    crouch = 0;
    torsoDrop = 0;
    bob = 0;
    handLx = -1.8;
    handLy = 13.5;
    handRx = 1.8;
    handRy = 13.5;
    switch (a.celebrate) {
      case 'TAPE_BREAK': {
        const wave = Math.sin(t * 6.5) * 1.5 * ramp;
        handLx = mixv(-1.8, -10.5);
        handLy = mixv(13.5, -9.5) + wave;
        handRx = mixv(1.8, 10.5);
        handRy = mixv(13.5, -9.5) - wave;
        bob = Math.round(Math.abs(Math.sin(t * 6.2)) * ramp * 1.2);
        break;
      }
      case 'FIST_PUMP': {
        const pump = 0.5 + 0.5 * Math.sin(t * 9);
        handRx = mixv(1.8, 4.2);
        handRy = mixv(13.5, -8 - pump * 4.5);
        handLx = mixv(-1.8, -2.6);
        handLy = mixv(13.5, 9.5);
        lean = Math.round(ramp * -0.6);
        bob = Math.round(pump * ramp * 1.4);
        if (ramp > 0.5) headDy = -1;
        break;
      }
      case 'SKY_POINT': {
        handRx = mixv(1.8, 0.8);
        handRy = mixv(13.5, -13.2);
        handLx = mixv(-1.8, -2.6);
        handLy = mixv(13.5, 9.5);
        if (ramp > 0.5) headDy = -1;
        lean = Math.round(ramp * -0.5);
        break;
      }
      case 'LOW_BOW': {
        const bow = (0.5 - 0.5 * Math.cos(Math.min(t, 2.2) * 1.45)) * ramp;
        torsoDrop = Math.round(bow * 6);
        if (bow > 0.25) headDy = 1;
        handLx = mixv(-1.8, -2.6);
        handLy = mixv(13.5, 10.5);
        handRx = -handLx;
        handRy = handLy;
        break;
      }
      case 'AIRPLANE': {
        const sway = Math.sin(t * 2.6) * ramp;
        handLx = mixv(-1.8, -13.2);
        handLy = mixv(13.5, 0) + sway * 1.4;
        handRx = mixv(1.8, 13.2);
        handRy = mixv(13.5, 0) - sway * 1.4;
        lean = Math.round(sway * 2.2);
        riseL = Math.round(2.2 * ramp);
        bob = Math.round(Math.abs(sway) * 0.8);
        break;
      }
      case 'CHEST_THUMP': {
        const beat = 0.5 + 0.5 * Math.sin(t * 9.5);
        handRx = mixv(1.8, -5.8);
        handRy = mixv(13.5, 3.6 - beat * 1.4);
        handLx = mixv(-1.8, -2.6);
        handLy = mixv(13.5, 10.5);
        bob = Math.round(beat * ramp * 0.9);
        if (ramp > 0.5 && beat > 0.6) headDy = 1;
        break;
      }
      case 'KNEE_SLIDE': {
        const slide = clamp(t * 2.4, 0, 1);
        crouch = Math.round(8 * slide);
        riseL = 5 * slide;
        riseR = 5 * slide;
        outL = 1.6 * slide;
        outR = 1.6 * slide;
        lean = Math.round(-Math.sin(t * 2.2) * 1.2 * slide);
        handLx = mixv(-1.8, -9.5);
        handLy = mixv(13.5, -6.5);
        handRx = mixv(1.8, 9.5);
        handRy = mixv(13.5, -6.5);
        break;
      }
    }
  } else if (a.finishMood === 'COLLAPSE' && (a.finishT ?? -1) >= 0) {
    drawLying(p, look, a);
    return;
  } else if (a.finishMood === 'HANDS_KNEES' && (a.finishT ?? -1) >= 0) {
    const ft = a.finishT ?? 0;
    const ramp = clamp(ft * 2.2, 0, 1);
    const breathe = Math.abs(Math.sin(ft * 4.6));
    crouch = Math.round(6 * ramp);
    torsoDrop = Math.round(6 * ramp);
    if (ramp > 0.2) headDy = 1;
    bob = Math.round(breathe * ramp * 0.8);
    handLx = -3;
    handLy = 9.5;
    handRx = 3;
    handRy = 9.5;
  }

  const dy = crouch - bob;
  const tTop = 18 + dy + torsoDrop;
  const waist = 30 + dy;
  const hipRow = 34 + dy;
  const headTop = 7 + dy + torsoDrop + headDy;
  const leanX = CX + lean;
  const hx = Math.round(CX - 5 + lean);
  const hy = Math.round(headTop);
  const shoulderRow = 20 + dy + torsoDrop;
  const sway = moving ? Math.round(Math.sin(phase)) : 0;

  // legs, shorts, torso, neck, head, arms (back to front)
  if (riseL > riseR) {
    drawLeg(p, look, 1, hipRow, leanX, riseR, outR);
    drawLeg(p, look, -1, hipRow, leanX, riseL, outL);
  } else {
    drawLeg(p, look, -1, hipRow, leanX, riseL, outL);
    drawLeg(p, look, 1, hipRow, leanX, riseR, outR);
  }
  drawShorts(p, look, waist, leanX);
  drawTorso(p, look, tTop, waist, leanX);

  // neck
  const nx = Math.round(leanX - 2);
  const nTop = hy + 9;
  if (tTop > nTop) p.rect(nx, nTop, 4, Math.min(tTop - nTop + 1, 3), K.skinShade);

  drawHead(p, look, view, hx, hy, blink, sway);

  drawArm(p, look, -1, shoulderRow, leanX, handLx, handLy);
  drawArm(p, look, 1, shoulderRow, leanX, handRx, handRy);
}

/* ----------------------------- sprite object ----------------------------- */

const DEFAULT_GHOST_LOOK: RunnerSpriteLook = {
  skin: '#F7D7C4',
  hairColor: '#1C1917',
  hairStyle: 'SHORT',
  build: 1,
  height: 1,
  outfit: {
    shoes: '#F8FAFC',
    sockHeight: 0.26,
    sockColor: '#F1F5F9',
    shortStyle: 'baggy',
    shortsColor: '#4B5563',
    shortsTrim: '#E8552F',
    jersey: 'tee',
    jerseyColor: '#E8552F',
    jerseyTrim: '#1E1712',
    armCoverage: 0.85,
    swoosh: null,
  },
  bib: '07',
};

/**
 * One runner's pixel sprite: draws the current pose into an indexed buffer and
 * keeps a nearest-filtered CanvasTexture in sync (skipping identical frames).
 */
export class RunnerSprite {
  readonly texture: THREE.CanvasTexture;
  readonly canvas: HTMLCanvasElement;
  private readonly look: RunnerSpriteLook;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly image: ImageData;
  private readonly pix: Pix;
  private readonly pal: Uint8Array;
  private hash = 0;

  constructor(look: RunnerSpriteLook, opts: { ghost?: string } = {}) {
    this.look = look;
    this.canvas = document.createElement('canvas');
    this.canvas.width = SPRITE_W;
    this.canvas.height = SPRITE_H;
    const ctx = this.canvas.getContext('2d');
    if (!ctx) throw new Error('2D canvas not available');
    this.ctx = ctx;
    this.image = ctx.createImageData(SPRITE_W, SPRITE_H);
    this.pix = new Pix(SPRITE_W, SPRITE_H);
    this.pal = buildPalette(look, opts.ghost);
    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.magFilter = THREE.NearestFilter;
    this.texture.minFilter = THREE.NearestFilter;
    this.texture.generateMipmaps = false;
    this.texture.anisotropy = 1;
    this.texture.colorSpace = THREE.SRGBColorSpace;
    const idle: RunnerSpriteAnim = {
      stridePhase: 0,
      speed01: 0,
      celebrate: null,
      celebrateT: -1,
      idleT: 0,
      jumpT: -1,
      jumpDur: 0.36,
    };
    this.draw(idle, 'front');
  }

  /** Redraw the sprite for the given pose. Uploads the texture only when pixels changed. */
  draw(anim: RunnerSpriteAnim, view: RunnerView): void {
    const p = this.pix;
    p.clear();
    drawRunner(p, this.look, view, anim);
    p.outline(K.ink);

    const idx = p.idx;
    const pal = this.pal;
    const data = this.image.data;
    let h = 2166136261;
    for (let i = 0; i < idx.length; i++) {
      const c = idx[i];
      h ^= c;
      h = Math.imul(h, 16777619);
      const s = c << 2;
      const d = i << 2;
      data[d] = pal[s];
      data[d + 1] = pal[s + 1];
      data[d + 2] = pal[s + 2];
      data[d + 3] = pal[s + 3];
    }
    h >>>= 0;
    if (h === this.hash) return;
    this.hash = h;
    this.ctx.putImageData(this.image, 0, 0);
    this.texture.needsUpdate = true;
  }

  dispose(): void {
    this.texture.dispose();
  }
}

/** Convenience factory for the translucent hologram opponents. */
export function createGhostSprite(color: string): RunnerSprite {
  return new RunnerSprite(DEFAULT_GHOST_LOOK, { ghost: color });
}
