import * as THREE from 'three';
import { mulberry32 } from '../utils/hash';

/**
 * Procedural terrain and surface texture sets for the race worlds.
 *
 * Every set holds a colour map, a height (bump) map and a roughness map, baked once on
 * off-screen canvases from tileable fractal noise and cached. `repeatSet` clones a set
 * with its own UV repeat; clones share the same canvas source, so the GPU uploads each
 * image only once.
 */

export interface TexSet {
  map: THREE.CanvasTexture | null;
  bump: THREE.CanvasTexture | null;
  rough: THREE.CanvasTexture | null;
}

type RGB = [number, number, number];

/* ----------------------------- tileable noise ----------------------------- */

function hash2(x: number, y: number, seed: number): number {
  let n = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(seed | 0, 1274126177);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

/** Tileable value-noise fbm: w×h samples in [0,1], `cx`×`cy` cells on the first octave. */
function fbm(w: number, h: number, cx: number, cy: number, octaves: number, seed: number, gain = 0.5): Float32Array {
  const out = new Float32Array(w * h);
  const layers: { px: number; py: number; amp: number; s: number }[] = [];
  let amp = 1;
  let total = 0;
  for (let o = 0; o < octaves; o++) {
    layers.push({ px: Math.max(1, cx << o), py: Math.max(1, cy << o), amp, s: seed + o * 131 });
    total += amp;
    amp *= gain;
  }
  for (let y = 0; y < h; y++) {
    const fyBase = y / h;
    for (let x = 0; x < w; x++) {
      const fxBase = x / w;
      let v = 0;
      for (const L of layers) {
        const fx = fxBase * L.px;
        const fy = fyBase * L.py;
        const xi = Math.floor(fx);
        const yi = Math.floor(fy);
        const tx = fx - xi;
        const ty = fy - yi;
        const u = tx * tx * (3 - 2 * tx);
        const t = ty * ty * (3 - 2 * ty);
        const x0 = ((xi % L.px) + L.px) % L.px;
        const x1 = (x0 + 1) % L.px;
        const y0 = ((yi % L.py) + L.py) % L.py;
        const y1 = (y0 + 1) % L.py;
        const a = hash2(x0, y0, L.s);
        const b = hash2(x1, y0, L.s);
        const c = hash2(x0, y1, L.s);
        const d = hash2(x1, y1, L.s);
        v += L.amp * ((a + (b - a) * u) * (1 - t) + (c + (d - c) * u) * t);
      }
      out[y * w + x] = v / total;
    }
  }
  return out;
}

const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
/** Smooth 0→1 ramp between e0 and e1 (works for a reversed pair too). */
const smooth = (e0: number, e1: number, x: number) => {
  const t = clamp01((x - e0) / (e1 - e0));
  return t * t * (3 - 2 * t);
};

/* ----------------------------- painter ----------------------------- */

class Painter {
  r: Float32Array;
  g: Float32Array;
  b: Float32Array;
  bump: Float32Array;
  rough: Float32Array;

  constructor(
    public w: number,
    public h: number,
  ) {
    const n = w * h;
    this.r = new Float32Array(n);
    this.g = new Float32Array(n);
    this.b = new Float32Array(n);
    this.bump = new Float32Array(n);
    this.rough = new Float32Array(n);
  }

  /** Bake the channels into three canvas textures (colour in sRGB, data maps linear). */
  toSet(): TexSet {
    if (typeof document === 'undefined') return { map: null, bump: null, rough: null };
    const { w, h, r, g, b, bump, rough } = this;
    const n = w * h;
    const make = (fill: (d: Uint8ClampedArray) => void, srgb: boolean): THREE.CanvasTexture | null => {
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (!ctx) return null;
      const img = ctx.createImageData(w, h);
      fill(img.data);
      ctx.putImageData(img, 0, 0);
      const tex = new THREE.CanvasTexture(canvas);
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
      tex.anisotropy = 8;
      return tex;
    };
    const map = make((d) => {
      for (let i = 0, j = 0; i < n; i++, j += 4) {
        d[j] = r[i];
        d[j + 1] = g[i];
        d[j + 2] = b[i];
        d[j + 3] = 255;
      }
    }, true);
    const grey = (arr: Float32Array) => (d: Uint8ClampedArray) => {
      for (let i = 0, j = 0; i < n; i++, j += 4) {
        const v = arr[i] * 255;
        d[j] = v;
        d[j + 1] = v;
        d[j + 2] = v;
        d[j + 3] = 255;
      }
    };
    return { map, bump: make(grey(bump), false), rough: make(grey(rough), false) };
  }
}

/** Rasterize a soft elliptical stone with a lit top-left and a shaded rim (wraps across tile borders). */
function stampStone(
  p: Painter,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  col: RGB,
  bumpV: number,
  roughV: number,
): void {
  const { w, h } = p;
  const x0 = Math.floor(cx - rx - 1);
  const x1 = Math.ceil(cx + rx + 1);
  const y0 = Math.floor(cy - ry - 1);
  const y1 = Math.ceil(cy + ry + 1);
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const dx = (x - cx) / rx;
      const dy = (y - cy) / ry;
      const d = Math.sqrt(dx * dx + dy * dy);
      if (d > 1) continue;
      const px = ((x % w) + w) % w;
      const py = ((y % h) + h) % h;
      const a = smooth(1, 0.7, d);
      // light from the top-left, darker rim
      const lit = 0.86 + 0.26 * clamp01(1 - (dx * 0.5 + dy * 0.5 + 0.5));
      const rim = d > 0.8 ? 1 - (d - 0.8) * 1.1 : 1;
      const shade = lit * rim;
      const i = py * w + px;
      p.r[i] = mix(p.r[i], col[0] * shade, a);
      p.g[i] = mix(p.g[i], col[1] * shade, a);
      p.b[i] = mix(p.b[i], col[2] * shade, a);
      p.bump[i] = mix(p.bump[i], bumpV, a);
      p.rough[i] = mix(p.rough[i], roughV, a);
    }
  }
}

/* ----------------------------- surface painters ----------------------------- */

/** Granular rubberised track surface: outdoor terracotta, indoor championship blue. */
function paintTrack(indoor: boolean): TexSet {
  const S = 512;
  const p = new Painter(S, S);
  const mottle = fbm(S, S, 4, 4, 4, 11);
  const wear = fbm(S, S, 2, 22, 3, 23);
  const grain = fbm(S, S, 190, 190, 2, 37);
  const C = indoor
    ? { base: [44, 98, 202] as RGB, light: [78, 138, 232] as RGB, dark: [28, 66, 152] as RGB, fleckL: [138, 180, 246] as RGB, fleckD: [16, 40, 104] as RGB }
    : { base: [196, 74, 44] as RGB, light: [228, 108, 74] as RGB, dark: [148, 48, 28] as RGB, fleckL: [246, 172, 136] as RGB, fleckD: [92, 28, 18] as RGB };
  for (let i = 0; i < S * S; i++) {
    const x = i % S;
    const y = (i / S) | 0;
    const g = grain[i];
    const sp = hash2(x, y, 71);
    const t = clamp01((g - 0.3) / 0.4);
    let r = mix(C.dark[0], C.light[0], t);
    let gg = mix(C.dark[1], C.light[1], t);
    let b = mix(C.dark[2], C.light[2], t);
    r = mix(r, C.base[0], 0.35);
    gg = mix(gg, C.base[1], 0.35);
    b = mix(b, C.base[2], 0.35);
    const shade = 0.9 + (mottle[i] - 0.5) * 0.16 + (wear[i] - 0.5) * 0.08;
    r *= shade;
    gg *= shade;
    b *= shade;
    if (sp > 0.9) {
      const k = ((sp - 0.9) / 0.1) * 0.85;
      r = mix(r, C.fleckL[0], k);
      gg = mix(gg, C.fleckL[1], k);
      b = mix(b, C.fleckL[2], k);
    } else if (sp < 0.08) {
      const k = ((0.08 - sp) / 0.08) * 0.7;
      r = mix(r, C.fleckD[0], k);
      gg = mix(gg, C.fleckD[1], k);
      b = mix(b, C.fleckD[2], k);
    }
    p.r[i] = r;
    p.g[i] = gg;
    p.b[i] = b;
    p.bump[i] = clamp01(0.28 + g * 0.5 + (sp - 0.5) * 0.3);
    p.rough[i] = clamp01(0.74 + (1 - g) * 0.2 + (sp - 0.5) * 0.08);
  }
  return p.toSet();
}

/** Mown stadium pitch: two mowing bands per tile, patchy greens and blade grain. */
function paintTurf(): TexSet {
  const S = 512;
  const p = new Painter(S, S);
  const patches = fbm(S, S, 4, 4, 4, 101);
  const clumps = fbm(S, S, 10, 10, 3, 109);
  const blades = fbm(S, S, 210, 210, 2, 113);
  const A: RGB = [58, 134, 74];
  const B: RGB = [104, 148, 70];
  const C: RGB = [40, 106, 60];
  for (let i = 0; i < S * S; i++) {
    const y = (i / S) | 0;
    const band = y < S / 2 ? 0.93 : 1.07;
    const pt = smooth(0.35, 0.68, patches[i]) * 0.55;
    const cl = smooth(0.3, 0.7, clumps[i]);
    let r = mix(mix(C[0], A[0], cl), B[0], pt);
    let g = mix(mix(C[1], A[1], cl), B[1], pt);
    let b = mix(mix(C[2], A[2], cl), B[2], pt);
    const shade = band * (0.84 + blades[i] * 0.3);
    r *= shade;
    g *= shade;
    b *= shade;
    p.r[i] = r;
    p.g[i] = g;
    p.b[i] = b;
    p.bump[i] = clamp01(0.2 + blades[i] * 0.7);
    p.rough[i] = clamp01(0.9 + (1 - blades[i]) * 0.08);
  }
  return p.toSet();
}

/** Wild meadow grass: patchy greens with dry straw patches and fine blade grain. */
function paintMeadow(): TexSet {
  const S = 512;
  const p = new Painter(S, S);
  const patches = fbm(S, S, 3, 3, 4, 151);
  const clumps = fbm(S, S, 12, 12, 3, 157);
  const blades = fbm(S, S, 200, 200, 2, 163);
  const grain = fbm(S, S, 40, 40, 2, 167);
  const A: RGB = [50, 118, 64];
  const B: RGB = [86, 148, 74];
  const D: RGB = [134, 138, 72];
  const C: RGB = [38, 94, 54];
  for (let i = 0; i < S * S; i++) {
    const pt = smooth(0.36, 0.7, patches[i]);
    const dry = smooth(0.62, 0.86, patches[i] * 0.55 + grain[i] * 0.45);
    const cl = smooth(0.28, 0.72, clumps[i]);
    let r = mix(mix(C[0], A[0], cl), B[0], pt * 0.75);
    let g = mix(mix(C[1], A[1], cl), B[1], pt * 0.75);
    let b = mix(mix(C[2], A[2], cl), B[2], pt * 0.75);
    r = mix(r, D[0], dry * 0.5);
    g = mix(g, D[1], dry * 0.5);
    b = mix(b, D[2], dry * 0.5);
    const shade = 0.82 + blades[i] * 0.32 + (grain[i] - 0.5) * 0.1;
    r *= shade;
    g *= shade;
    b *= shade;
    p.r[i] = r;
    p.g[i] = g;
    p.b[i] = b;
    p.bump[i] = clamp01(0.2 + blades[i] * 0.65 + (grain[i] - 0.5) * 0.15);
    p.rough[i] = clamp01(0.92 + (1 - blades[i]) * 0.06);
  }
  return p.toSet();
}

/** Dark sealed arena floor that surrounds the indoor track stands. */
function paintArenaFloor(): TexSet {
  const S = 256;
  const p = new Painter(S, S);
  const mottle = fbm(S, S, 3, 3, 4, 181);
  const fine = fbm(S, S, 70, 70, 2, 191);
  for (let i = 0; i < S * S; i++) {
    const x = i % S;
    const y = (i / S) | 0;
    const sp = hash2(x, y, 193);
    const shade = 0.82 + (mottle[i] - 0.5) * 0.3 + (fine[i] - 0.5) * 0.16;
    p.r[i] = 14 * shade + (sp > 0.94 ? 10 : 0);
    p.g[i] = 26 * shade + (sp > 0.94 ? 12 : 0);
    p.b[i] = 44 * shade + (sp > 0.94 ? 16 : 0);
    p.bump[i] = clamp01(0.35 + (fine[i] - 0.5) * 0.5);
    p.rough[i] = clamp01(0.56 + (mottle[i] - 0.5) * 0.25 + (fine[i] - 0.5) * 0.12);
  }
  return p.toSet();
}

/** Navy synthetic indoor infield: fine brushed fibre with light flecks. */
function paintArenaTurf(): TexSet {
  const S = 256;
  const p = new Painter(S, S);
  const mottle = fbm(S, S, 4, 4, 3, 221);
  const fibre = fbm(S, S, 90, 26, 2, 227);
  for (let i = 0; i < S * S; i++) {
    const x = i % S;
    const y = (i / S) | 0;
    const sp = hash2(x, y, 229);
    const shade = 0.82 + (mottle[i] - 0.5) * 0.2 + (fibre[i] - 0.5) * 0.24;
    p.r[i] = 25 * shade + (sp > 0.95 ? 12 : 0);
    p.g[i] = 54 * shade + (sp > 0.95 ? 20 : 0);
    p.b[i] = 88 * shade + (sp > 0.95 ? 30 : 0);
    p.bump[i] = clamp01(0.25 + fibre[i] * 0.5);
    p.rough[i] = clamp01(0.84 + (1 - fibre[i]) * 0.1);
  }
  return p.toSet();
}

/** Packed tan dirt trail: worn centre, faint ruts, loose gravel edges and scattered pebbles. */
function paintTrail(): TexSet {
  const S = 512;
  const p = new Painter(S, S);
  const mottle = fbm(S, S, 6, 6, 4, 201);
  const fine = fbm(S, S, 160, 160, 2, 211);
  const streak = fbm(S, S, 10, 3, 3, 223);
  const L: RGB = [214, 176, 118];
  const M: RGB = [190, 150, 98];
  const ruts = new Float32Array(S * S);
  for (let i = 0; i < S * S; i++) {
    const x = i % S;
    const y = (i / S) | 0;
    const cx = Math.abs(x / S - 0.5) * 2; // 0 centre → 1 edge
    const worn = smooth(0.62, 0.05, cx);
    const t = clamp01(mottle[i] * 0.8 + fine[i] * 0.35 - 0.08);
    let r = mix(M[0], L[0], t);
    let g = mix(M[1], L[1], t);
    let b = mix(M[2], L[2], t);
    const shade = 1 - worn * 0.12 + (1 - worn) * 0.05 + (fine[i] - 0.5) * 0.14 + (streak[i] - 0.5) * 0.1;
    r *= shade;
    g *= shade;
    b *= shade;
    const rut = Math.exp(-Math.pow((cx - 0.35) / 0.07, 2));
    ruts[i] = rut;
    p.r[i] = r * (1 - rut * 0.08);
    p.g[i] = g * (1 - rut * 0.08);
    p.b[i] = b * (1 - rut * 0.08);
    p.bump[i] = clamp01(0.3 + fine[i] * 0.35 + (mottle[i] - 0.5) * 0.2 - rut * 0.12);
    p.rough[i] = clamp01(0.84 + (fine[i] - 0.5) * 0.14 - worn * 0.06);
  }
  const rng = mulberry32(4242);
  for (let k = 0; k < 340; k++) {
    const cx = rng() * S;
    const cy = rng() * S;
    const edge = Math.abs(cx / S - 0.5) * 2;
    const rad = (1.6 + rng() * rng() * 7.5) * (0.65 + edge * 0.9);
    const tone = 122 + rng() * 88;
    stampStone(p, cx, cy, rad, rad * (0.7 + rng() * 0.4), [tone + rng() * 14, tone, tone - 10 - rng() * 18], 0.55 + rng() * 0.45, 0.45 + rng() * 0.3);
  }
  return p.toSet();
}

/** Trail verge: dark packed soil with grass tufts creeping in from both edges. */
function paintVerge(): TexSet {
  const S = 512;
  const p = new Painter(S, S);
  const mottle = fbm(S, S, 5, 5, 4, 241);
  const fine = fbm(S, S, 150, 150, 2, 251);
  const wobble = fbm(S, S, 2, 12, 3, 257);
  const clumps = fbm(S, S, 16, 16, 3, 263);
  const blades = fbm(S, S, 190, 190, 2, 269);
  const soilL: RGB = [122, 96, 66];
  const soilD: RGB = [72, 54, 38];
  const grassA: RGB = [54, 118, 64];
  const grassB: RGB = [88, 144, 72];
  for (let i = 0; i < S * S; i++) {
    const x = i % S;
    const u = x / S;
    const edge = 0.06 + wobble[i] * 0.085;
    const d = Math.min(u, 1 - u);
    const grass = 1 - smooth(edge - 0.025, edge + 0.025, d);
    const st = clamp01(mottle[i] * 0.75 + fine[i] * 0.35 - 0.05);
    let r = mix(soilD[0], soilL[0], st);
    let g = mix(soilD[1], soilL[1], st);
    let b = mix(soilD[2], soilL[2], st);
    const soilShade = 0.86 + (fine[i] - 0.5) * 0.22;
    r *= soilShade;
    g *= soilShade;
    b *= soilShade;
    const ct = smooth(0.3, 0.7, clumps[i]);
    let gr = mix(grassA[0], grassB[0], ct);
    let gg = mix(grassA[1], grassB[1], ct);
    let gb = mix(grassA[2], grassB[2], ct);
    const gShade = 0.8 + blades[i] * 0.34;
    gr *= gShade;
    gg *= gShade;
    gb *= gShade;
    p.r[i] = mix(r, gr, grass);
    p.g[i] = mix(g, gg, grass);
    p.b[i] = mix(b, gb, grass);
    p.bump[i] = clamp01(mix(0.3 + fine[i] * 0.35, 0.25 + blades[i] * 0.6, grass));
    p.rough[i] = clamp01(mix(0.9, 0.95, grass));
  }
  const rng = mulberry32(977);
  for (let k = 0; k < 70; k++) {
    const cx = S * (0.5 + (rng() - 0.5) * 0.82);
    const cy = rng() * S;
    const rad = 1.5 + rng() * 3.5;
    const tone = 120 + rng() * 60;
    stampStone(p, cx, cy, rad, rad * 0.8, [tone, tone - 4, tone - 14], 0.6, 0.6);
  }
  return p.toSet();
}

/** Wet dark mud: glossy lumps with drying cracks. */
function paintMud(): TexSet {
  const S = 256;
  const p = new Painter(S, S);
  const lumps = fbm(S, S, 8, 8, 4, 281);
  const fine = fbm(S, S, 70, 70, 2, 283);
  const crackField = fbm(S, S, 9, 9, 3, 293);
  for (let i = 0; i < S * S; i++) {
    const crack = smooth(0.13, 0.0, Math.abs(crackField[i] - 0.5));
    const wet = smooth(0.35, 0.7, lumps[i]);
    const shade = 0.8 + (lumps[i] - 0.5) * 0.3 + (fine[i] - 0.5) * 0.16;
    let r = mix(78, 46, wet) * shade;
    let g = mix(50, 30, wet) * shade;
    let b = mix(30, 19, wet) * shade;
    r *= 1 - crack * 0.45;
    g *= 1 - crack * 0.45;
    b *= 1 - crack * 0.45;
    p.r[i] = r;
    p.g[i] = g;
    p.b[i] = b;
    p.bump[i] = clamp01(0.45 + (lumps[i] - 0.5) * 0.5 + (fine[i] - 0.5) * 0.25 - crack * 0.3);
    p.rough[i] = clamp01(0.26 + wet * 0.22 + crack * 0.25);
  }
  return p.toSet();
}

/** Snow-capped mountain face: forest foot, layered slate rock and a wavy snow cap (canvas top = peak). */
function paintMountain(): TexSet {
  const S = 512;
  const p = new Painter(S, S);
  const strata = fbm(S, S, 8, 3, 4, 501);
  const ledges = fbm(S, S, 5, 28, 3, 527);
  const broad = fbm(S, S, 5, 4, 4, 509);
  const fine = fbm(S, S, 90, 90, 2, 521);
  for (let i = 0; i < S * S; i++) {
    const y = (i / S) | 0;
    const v = y / S; // 0 peak → 1 base
    const wob = (broad[i] - 0.5) * 0.46;
    const snowEdge = 0.36 + wob;
    const snow = 1 - smooth(snowEdge - 0.1, snowEdge + 0.1, v);
    // few, soft rock ribs show through the snow cap
    const rib = smooth(0.64, 0.9, strata[i]) * smooth(0.06, 0.2, v);
    const snowAmt = clamp01(snow * (1 - rib * 0.35));
    // snow (soft blue-white, never pure white) with broad cloud-shadow patches
    const sShade = 0.86 + (fine[i] - 0.5) * 0.1 + (broad[i] - 0.5) * 0.16 + (strata[i] - 0.5) * 0.08;
    const sr = 226 * sShade;
    const sg = 235 * sShade;
    const sb = 245 * sShade;
    // slate rock with soft horizontal ledges and gentle vertical ribs
    const rk = (0.74 + (strata[i] - 0.5) * 0.2 + (fine[i] - 0.5) * 0.24 + (broad[i] - 0.5) * 0.16) * (0.9 + ledges[i] * 0.2);
    const rr = 100 * rk;
    const rg = 110 * rk;
    const rb = 124 * rk;
    // forest foot
    const forest = smooth(0.7 + wob * 0.3, 0.84 + wob * 0.3, v);
    const fk = 0.78 + (fine[i] - 0.5) * 0.5 + (broad[i] - 0.5) * 0.3;
    const fr = 42 * fk;
    const fg = 68 * fk;
    const fb = 54 * fk;
    let r = mix(mix(rr, fr, forest), sr, snowAmt);
    let g = mix(mix(rg, fg, forest), sg, snowAmt);
    let b = mix(mix(rb, fb, forest), sb, snowAmt);
    const shade = 0.92 + (broad[i] - 0.5) * 0.14;
    r *= shade;
    g *= shade;
    b *= shade;
    p.r[i] = r;
    p.g[i] = g;
    p.b[i] = b;
    p.bump[i] = clamp01(mix(mix(0.55 + ledges[i] * 0.35, 0.5 + fine[i] * 0.4, forest), 0.3 + fine[i] * 0.1, snowAmt));
    p.rough[i] = clamp01(mix(mix(0.86, 0.95, forest), 0.62, snowAmt));
  }
  return p.toSet();
}

/** Furrowed bark with dark cracks and a little moss. */
function paintBark(): TexSet {
  const S = 256;
  const p = new Painter(S, S);
  const ridges = fbm(S, S, 16, 3, 4, 601);
  const crackField = fbm(S, S, 12, 2, 3, 607);
  const moss = fbm(S, S, 4, 4, 3, 613);
  const fine = fbm(S, S, 80, 24, 2, 617);
  const light: RGB = [158, 134, 108];
  const dark: RGB = [72, 56, 42];
  const mossC: RGB = [88, 98, 64];
  for (let i = 0; i < S * S; i++) {
    const x = i % S;
    const y = (i / S) | 0;
    const sp = hash2(x, y, 619);
    const crack = smooth(0.0, 0.32, Math.abs(crackField[i] - 0.5) * 2);
    const t = clamp01(crack * 0.72 + (ridges[i] - 0.5) * 0.45 + (sp - 0.5) * 0.16 + (fine[i] - 0.5) * 0.2);
    let r = mix(dark[0], light[0], t);
    let g = mix(dark[1], light[1], t);
    let b = mix(dark[2], light[2], t);
    const m = smooth(0.58, 0.76, moss[i]) * (1 - t) * 0.7;
    r = mix(r, mossC[0], m);
    g = mix(g, mossC[1], m);
    b = mix(b, mossC[2], m);
    p.r[i] = r;
    p.g[i] = g;
    p.b[i] = b;
    p.bump[i] = clamp01(crack * 0.7 + ridges[i] * 0.3);
    p.rough[i] = clamp01(0.9 + (1 - crack) * 0.08);
  }
  return p.toSet();
}

/** Speckled grey granite with lichen patches. */
function paintRock(): TexSet {
  const S = 256;
  const p = new Painter(S, S);
  const patches = fbm(S, S, 5, 5, 3, 701);
  const grains = fbm(S, S, 150, 150, 2, 707);
  const lichen = fbm(S, S, 8, 8, 3, 709);
  for (let i = 0; i < S * S; i++) {
    const x = i % S;
    const y = (i / S) | 0;
    const sp = hash2(x, y, 719);
    const tone = 0.72 + (patches[i] - 0.5) * 0.32 + (grains[i] - 0.5) * 0.34 + (sp - 0.5) * 0.22;
    let r = 164 * tone;
    let g = 166 * tone;
    let b = 168 * tone;
    const l = smooth(0.6, 0.78, lichen[i]) * 0.6;
    r = mix(r, 134, l);
    g = mix(g, 146, l);
    b = mix(b, 118, l);
    p.r[i] = r;
    p.g[i] = g;
    p.b[i] = b;
    p.bump[i] = clamp01(0.4 + (grains[i] - 0.5) * 0.5 + (sp - 0.5) * 0.25);
    p.rough[i] = clamp01(0.82 + (1 - grains[i]) * 0.12);
  }
  return p.toSet();
}

/** Light neutral concrete: mottling, stains, pitting and formwork lines (multiplied by material colour). */
function paintConcrete(): TexSet {
  const S = 512;
  const p = new Painter(S, S);
  const mottle = fbm(S, S, 5, 4, 4, 751);
  const fine = fbm(S, S, 170, 170, 2, 757);
  const stain = fbm(S, S, 3, 6, 4, 761);
  for (let i = 0; i < S * S; i++) {
    const x = i % S;
    const y = (i / S) | 0;
    const sp = hash2(x, y, 769);
    const ly = y % (S / 4);
    const line = 1 - 0.08 * smooth(2.5, 0, Math.min(ly, S / 4 - ly));
    const pit = sp < 0.018 ? 0.78 : 1;
    const tone = (0.86 + (mottle[i] - 0.5) * 0.16 + (fine[i] - 0.5) * 0.12 + (stain[i] - 0.5) * 0.1) * line * pit;
    p.r[i] = 204 * tone;
    p.g[i] = 203 * tone;
    p.b[i] = 199 * tone;
    p.bump[i] = clamp01(0.5 + (fine[i] - 0.5) * 0.3 + (mottle[i] - 0.5) * 0.2 - (sp < 0.018 ? 0.35 : 0));
    p.rough[i] = clamp01(0.84 + (fine[i] - 0.5) * 0.12 + (stain[i] - 0.5) * 0.08);
  }
  return p.toSet();
}

/** Conifer needle detail (light, slightly cool green so instance colours stay in charge). */
function paintNeedles(): TexSet {
  const S = 256;
  const p = new Painter(S, S);
  const clump = fbm(S, S, 14, 10, 3, 801);
  const needle = fbm(S, S, 120, 34, 2, 809);
  for (let i = 0; i < S * S; i++) {
    const x = i % S;
    const y = (i / S) | 0;
    const sp = hash2(x, y, 811);
    const gap = smooth(0.43, 0.3, clump[i]);
    const t = clamp01(0.35 + clump[i] * 0.55 + (needle[i] - 0.5) * 0.38);
    const v = clamp01(0.5 + 0.54 * t - gap * 0.32 + (sp - 0.5) * 0.1);
    p.r[i] = 236 * v;
    p.g[i] = 252 * v;
    p.b[i] = 222 * v;
    p.bump[i] = clamp01(needle[i] * 0.6 + t * 0.3);
    p.rough[i] = clamp01(0.9 - needle[i] * 0.08);
  }
  return p.toSet();
}

/** Broadleaf canopy and bush detail: overlapping leaf blobs with shaded gaps. */
function paintLeaf(): TexSet {
  const S = 256;
  const p = new Painter(S, S);
  const clump = fbm(S, S, 18, 18, 2, 851);
  const fine = fbm(S, S, 110, 110, 2, 857);
  for (let i = 0; i < S * S; i++) {
    const x = i % S;
    const y = (i / S) | 0;
    const sp = hash2(x, y, 863);
    const blobs = smooth(0.44, 0.6, clump[i]);
    const v = clamp01(0.5 + blobs * 0.46 + (fine[i] - 0.5) * 0.2 + (sp - 0.5) * 0.08);
    p.r[i] = 240 * v;
    p.g[i] = 252 * v;
    p.b[i] = 214 * v;
    p.bump[i] = clamp01(blobs * 0.7 + fine[i] * 0.25);
    p.rough[i] = clamp01(0.9 - blobs * 0.06);
  }
  return p.toSet();
}

/* ----------------------------- cache & public getters ----------------------------- */

const baseCache = new Map<string, TexSet>();
const tiledCache = new Map<string, TexSet>();

function base(key: string, build: () => TexSet): TexSet {
  let set = baseCache.get(key);
  if (!set) {
    set = build();
    baseCache.set(key, set);
  }
  return set;
}

/** Clone a set with its own UV repeat (clones share the canvas source). */
export function repeatSet(set: TexSet, rx: number, ry: number): TexSet {
  const one = (t: THREE.CanvasTexture | null): THREE.CanvasTexture | null => {
    if (!t) return null;
    const c = t.clone();
    c.repeat.set(rx, ry);
    c.needsUpdate = true;
    return c;
  };
  return { map: one(set.map), bump: one(set.bump), rough: one(set.rough) };
}

function tiled(key: string, rx: number, ry: number): TexSet {
  const k = `${key}@${rx.toFixed(3)}x${ry.toFixed(3)}`;
  let set = tiledCache.get(k);
  if (!set) {
    set = repeatSet(base(key, () => buildBase(key)), rx, ry);
    tiledCache.set(k, set);
  }
  return set;
}

function buildBase(key: string): TexSet {
  switch (key) {
    case 'track-outdoor':
      return paintTrack(false);
    case 'track-indoor':
      return paintTrack(true);
    case 'turf':
      return paintTurf();
    case 'meadow':
      return paintMeadow();
    case 'arena-floor':
      return paintArenaFloor();
    case 'arena-turf':
      return paintArenaTurf();
    case 'trail':
      return paintTrail();
    case 'verge':
      return paintVerge();
    case 'mud':
      return paintMud();
    case 'mountain':
      return paintMountain();
    case 'bark':
      return paintBark();
    case 'rock':
      return paintRock();
    case 'concrete':
      return paintConcrete();
    case 'needles':
      return paintNeedles();
    case 'leaf':
      return paintLeaf();
    default:
      return { map: null, bump: null, rough: null };
  }
}

/** Track and apron ribbon: u already spans 24 tiles around the oval, so 1.7× makes ~10 m squares. */
export function getTrackTextures(indoor: boolean): TexSet {
  return tiled(indoor ? 'track-indoor' : 'track-outdoor', 1.7, 1);
}

/** Mown outfield pitch; ShapeGeometry UVs are in metres, so 1/6 gives 6 m squares. */
export function getTurfTextures(): TexSet {
  return tiled('turf', 1 / 6, 1 / 6);
}

/** Navy arena infield; ShapeGeometry UVs are in metres. */
export function getArenaTurfTextures(): TexSet {
  return tiled('arena-turf', 1 / 6, 1 / 6);
}

/** Outer ground: wild meadow for outdoor stadiums (460 m plane), dark floor for the arena. */
export function getGroundTextures(indoor: boolean): TexSet {
  return indoor ? tiled('arena-floor', 48, 48) : tiled('meadow', 66, 66);
}

/** Concrete for stands and walls; material colour sets the tint. */
export function getConcreteTextures(rx: number, ry: number): TexSet {
  return tiled('concrete', rx, ry);
}

/** Cross-country meadow terrain (280×230 m plane, 7 m tiles). */
export function getMeadowTextures(): TexSet {
  return tiled('meadow', 40, 32.857);
}

/** Packed dirt trail, grass-fringed verge and wet mud (ribbon UVs run in metres / 6). */
export function getTrailTextures(): TexSet {
  return tiled('trail', 1, 1);
}

export function getVergeTextures(): TexSet {
  return tiled('verge', 1, 1);
}

export function getMudTextures(): TexSet {
  return tiled('mud', 1, 1);
}

/** Snow-capped mountain face, one wrap per peak. */
export function getMountainTextures(): TexSet {
  return tiled('mountain', 1, 1);
}

export function getBarkTextures(): TexSet {
  return tiled('bark', 2, 1);
}

export function getRockTextures(): TexSet {
  return tiled('rock', 1, 1);
}

export function getNeedleTextures(rx = 5, ry = 2): TexSet {
  return tiled('needles', rx, ry);
}

export function getLeafTextures(rx = 4, ry = 3): TexSet {
  return tiled('leaf', rx, ry);
}
