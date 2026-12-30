import * as THREE from 'three';
import { mulberry32 } from '../utils/hash';

/**
 * Layered procedural materials for the athlete model.
 *
 * Every garment gets a colour layer (base cloth, side panels, sash, yoke, hem and
 * overlay pieces) and a bump layer (weave, mesh holes, twill, knit, ribbing, seams).
 * Materials combine these with fabric sheen and clearcoat, so each runner reads as
 * several stacked fabric layers instead of one flat colour.
 *
 * Textures are generated on 2D canvases and cached by colour key, so runners that
 * share a kit share the same GPU textures.
 */

export interface LayeredTexture {
  map: THREE.CanvasTexture;
  bump: THREE.CanvasTexture;
}

export type JerseyTier = 'tee' | 'singlet' | 'mesh' | 'elite';

const cache = new Map<string, LayeredTexture>();

function cached(key: string, build: () => LayeredTexture | null): LayeredTexture | null {
  const hit = cache.get(key);
  if (hit) return hit;
  const made = build();
  if (!made) return null;
  if (cache.size > 220) {
    for (const t of cache.values()) {
      t.map.dispose();
      t.bump.dispose();
    }
    cache.clear();
  }
  cache.set(key, made);
  return made;
}

/* ----------------------------- canvas helpers ----------------------------- */

interface Surface {
  c: HTMLCanvasElement;
  x: CanvasRenderingContext2D;
}

function surface(w: number, h: number): Surface | null {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const x = c.getContext('2d');
  if (!x) return null;
  return { c, x };
}

function toTexture(c: HTMLCanvasElement, srgb: boolean): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.ClampToEdgeWrapping;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** Mix a hex colour toward another hex colour (0..1). */
function mix(hex: string, toward: string, amount: number): string {
  const c = new THREE.Color(hex).lerp(new THREE.Color(toward), amount);
  return `#${c.getHexString()}`;
}

function alpha(hex: string, a: number): string {
  const c = new THREE.Color(hex);
  return `rgba(${Math.round(c.r * 255)},${Math.round(c.g * 255)},${Math.round(c.b * 255)},${a})`;
}

function hashKey(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** Scatter tiny light and dark fibres across the base layer. */
function speckle(x: CanvasRenderingContext2D, w: number, h: number, seed: number, count: number) {
  const rnd = mulberry32(seed);
  for (let i = 0; i < count; i++) {
    const a = 0.03 + rnd() * 0.05;
    x.fillStyle = rnd() > 0.5 ? `rgba(255,255,255,${a.toFixed(3)})` : `rgba(0,0,0,${a.toFixed(3)})`;
    x.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 2.5, 1 + rnd() * 3.5);
  }
}

/** Grayscale weave / mesh / twill relief canvas used as a bump layer. */
function weaveBump(w: number, h: number, tier: JerseyTier): HTMLCanvasElement | null {
  const s = surface(w, h);
  if (!s) return null;
  const { x } = s;
  x.fillStyle = '#808080';
  x.fillRect(0, 0, w, h);
  if (tier === 'mesh') {
    // breathable hole grid: dark pits ringed by raised yarn
    for (let gy = 4; gy < h; gy += 8) {
      for (let gx = 4; gx < w; gx += 8) {
        const ox = (Math.floor(gy / 8) % 2) * 4;
        x.fillStyle = 'rgba(0,0,0,0.6)';
        x.beginPath();
        x.arc(gx + ox, gy, 2, 0, Math.PI * 2);
        x.fill();
        x.fillStyle = 'rgba(255,255,255,0.4)';
        x.beginPath();
        x.arc(gx + ox, gy - 2.6, 1.4, 0, Math.PI * 2);
        x.fill();
      }
    }
  } else if (tier === 'elite') {
    x.save();
    x.translate(w / 2, h / 2);
    x.rotate(-Math.PI / 4);
    for (let i = -w * 1.5; i < w * 1.5; i += 5) {
      x.fillStyle = i % 10 === 0 ? 'rgba(255,255,255,0.3)' : 'rgba(0,0,0,0.24)';
      x.fillRect(i, -w * 1.5, 2, w * 3);
    }
    x.restore();
  } else {
    for (let y = 0; y < h; y += 4) {
      x.fillStyle = 'rgba(255,255,255,0.2)';
      x.fillRect(0, y, w, 1.5);
      x.fillStyle = 'rgba(0,0,0,0.18)';
      x.fillRect(0, y + 2, w, 1.5);
    }
    for (let xx = 0; xx < w; xx += 4) {
      x.fillStyle = 'rgba(0,0,0,0.12)';
      x.fillRect(xx, 0, 1.2, h);
      x.fillStyle = 'rgba(255,255,255,0.12)';
      x.fillRect(xx + 2, 0, 1.2, h);
    }
  }
  return s.c;
}

/** Diagonal twill relief canvas for shorts and tights. */
function twillBump(w: number, h: number): HTMLCanvasElement | null {
  const s = surface(w, h);
  if (!s) return null;
  const { x } = s;
  x.fillStyle = '#808080';
  x.fillRect(0, 0, w, h);
  x.save();
  x.translate(w / 2, h / 2);
  x.rotate(-Math.PI / 4);
  for (let i = -w * 1.5; i < w * 1.5; i += 4) {
    x.fillStyle = i % 8 === 0 ? 'rgba(255,255,255,0.28)' : 'rgba(0,0,0,0.24)';
    x.fillRect(i, -w * 1.5, 1.8, w * 3);
  }
  x.restore();
  return s.c;
}

/* --------------------------------- jersey --------------------------------- */

function buildJersey(primary: string, accent: string, tier: JerseyTier, seed: number): LayeredTexture | null {
  const A = surface(256, 256);
  const B = weaveBump(256, 256, tier);
  if (!A || !B) return null;
  const { x } = A;
  const W = 256;
  const H = 256;
  const piping = mix(accent, '#ffffff', 0.45);

  // Layer 1: primary knit with soft top light and speckled fibres.
  x.fillStyle = primary;
  x.fillRect(0, 0, W, H);
  speckle(x, W, H, seed, 1200);
  const light = x.createLinearGradient(0, 0, 0, H);
  light.addColorStop(0, 'rgba(255,255,255,0.08)');
  light.addColorStop(0.55, 'rgba(0,0,0,0)');
  light.addColorStop(1, 'rgba(0,0,0,0.12)');
  x.fillStyle = light;
  x.fillRect(0, 0, W, H);

  // Layer 2: side panels at u = 0.25 (right) and u = 0.75 (left), with piping.
  const pw = 0.085 * W;
  for (const cx of [0.25, 0.75]) {
    const x0 = cx * W - pw / 2;
    x.fillStyle = accent;
    x.fillRect(x0, 0, pw, H);
    x.fillStyle = 'rgba(0,0,0,0.1)';
    x.fillRect(x0, 0, pw, H);
    x.fillStyle = piping;
    x.fillRect(x0 - 3, 0, 4, H);
    x.fillRect(x0 + pw - 1, 0, 4, H);
    if (tier === 'mesh' || tier === 'elite') {
      x.fillStyle = alpha(piping, 0.85);
      x.fillRect(x0 + pw * 0.32, 0, 2.5, H);
      x.fillRect(x0 + pw * 0.68 - 2.5, 0, 2.5, H);
    }
  }

  // Layer 3: diagonal sash across the back (u 0.29..0.71), kept off the front seam.
  x.save();
  x.beginPath();
  x.rect(0.29 * W, 0, 0.42 * W, H);
  x.clip();
  x.translate(W / 2, H / 2);
  x.rotate(-0.62);
  const sw = 0.1 * W;
  x.fillStyle = accent;
  x.fillRect(-W, -sw / 2, W * 2, sw);
  x.fillStyle = 'rgba(0,0,0,0.08)';
  x.fillRect(-W, -sw / 2, W * 2, sw);
  x.fillStyle = piping;
  x.fillRect(-W, -sw / 2 - 4, W * 2, 4);
  x.fillRect(-W, sw / 2, W * 2, 4);
  x.restore();

  // Layer 4: chest pinstripes for mesh and elite kits.
  if (tier === 'mesh' || tier === 'elite') {
    for (const u of [0.075, 0.115, 0.885, 0.925]) {
      x.fillStyle = alpha(piping, 0.6);
      x.fillRect(u * W - 1.5, 0.24 * H, 3, 0.5 * H);
    }
  }

  // Layer 5: shoulder yoke (top of the lathe) with seam piping.
  const yoke = 0.21 * H;
  const yg = x.createLinearGradient(0, 0, 0, yoke);
  yg.addColorStop(0, accent);
  yg.addColorStop(1, mix(accent, '#000000', 0.14));
  x.fillStyle = yg;
  x.fillRect(0, 0, W, yoke);
  x.fillStyle = piping;
  x.fillRect(0, yoke - 1, W, 5);
  for (const sx of [0.18, 0.82]) {
    x.fillStyle = alpha(piping, 0.9);
    x.fillRect(sx * W - 2, 0, 4, yoke);
  }

  // Layer 6: hem band at the waist.
  x.fillStyle = piping;
  x.fillRect(0, H * 0.955, W, H * 0.045);

  // Bump layer: raised piping, side panels, yoke seam and hem.
  const bx = B.getContext('2d');
  if (bx) {
    for (const cx of [0.25, 0.75]) {
      const x0 = cx * W - pw / 2;
      bx.fillStyle = 'rgba(255,255,255,0.3)';
      bx.fillRect(x0, 0, pw, H);
      bx.fillStyle = 'rgba(255,255,255,0.7)';
      bx.fillRect(x0 - 3, 0, 4, H);
      bx.fillRect(x0 + pw - 1, 0, 4, H);
    }
    bx.fillStyle = 'rgba(255,255,255,0.65)';
    bx.fillRect(0, yoke - 1, W, 5);
    bx.fillRect(0, H * 0.955, W, H * 0.045);
  }

  return { map: toTexture(A.c, true), bump: toTexture(B, false) };
}

export function getJerseyTexture(primary: string, accent: string, tier: JerseyTier): LayeredTexture | null {
  return cached(`jersey|${primary}|${accent}|${tier}`, () => buildJersey(primary, accent, tier, hashKey(`j${primary}${accent}${tier}`)));
}

/* --------------------------------- sleeve --------------------------------- */

function buildSleeve(primary: string, accent: string, tier: JerseyTier, seed: number): LayeredTexture | null {
  const A = surface(128, 128);
  const B = weaveBump(128, 128, tier);
  if (!A || !B) return null;
  const { x } = A;
  const W = 128;
  const H = 128;
  const piping = mix(accent, '#ffffff', 0.45);

  x.fillStyle = primary;
  x.fillRect(0, 0, W, H);
  speckle(x, W, H, seed, 380);

  // Side panels continue the torso panels down the arm.
  const pw = 0.13 * W;
  for (const cx of [0.25, 0.75]) {
    const x0 = cx * W - pw / 2;
    x.fillStyle = accent;
    x.fillRect(x0, 0, pw, H);
    x.fillStyle = 'rgba(0,0,0,0.08)';
    x.fillRect(x0, 0, pw, H);
    x.fillStyle = piping;
    x.fillRect(x0 - 2, 0, 3, H);
    x.fillRect(x0 + pw - 1, 0, 3, H);
  }

  // Shoulder cap band (top of the sleeve lathe).
  const cap = 0.17 * H;
  x.fillStyle = accent;
  x.fillRect(0, 0, W, cap);
  x.fillStyle = piping;
  x.fillRect(0, cap - 1, W, 4);

  // Sleeve cuff band (bottom of the lathe).
  const cuff = 0.17 * H;
  x.fillStyle = accent;
  x.fillRect(0, H - cuff, W, cuff);
  x.fillStyle = 'rgba(0,0,0,0.18)';
  x.fillRect(0, H - cuff - 1, W, 4);
  x.fillStyle = piping;
  x.fillRect(0, H - cuff, W, 3);

  // Elite and mesh kits get a thin arm band.
  if (tier === 'mesh' || tier === 'elite') {
    x.fillStyle = alpha(piping, 0.85);
    x.fillRect(0, 0.5 * H - 3, W, 6);
  }

  const bx = B.getContext('2d');
  if (bx) {
    bx.fillStyle = 'rgba(255,255,255,0.65)';
    bx.fillRect(0, cap - 1, W, 4);
    bx.fillRect(0, H - cuff - 1, W, 5);
    bx.fillRect(0, H - cuff, W, 3);
  }

  return { map: toTexture(A.c, true), bump: toTexture(B, false) };
}

export function getSleeveTexture(primary: string, accent: string, tier: JerseyTier): LayeredTexture | null {
  return cached(`sleeve|${primary}|${accent}|${tier}`, () => buildSleeve(primary, accent, tier, hashKey(`s${primary}${accent}${tier}`)));
}

/* --------------------------------- shorts --------------------------------- */

function buildShorts(color: string, trim: string, tights: boolean, seed: number): LayeredTexture | null {
  const A = surface(256, 256);
  const B = twillBump(256, 256);
  if (!A || !B) return null;
  const { x } = A;
  const W = 256;
  const H = 256;

  // Layer 1: twill base cloth.
  x.fillStyle = color;
  x.fillRect(0, 0, W, H);
  speckle(x, W, H, seed, 1000);
  const light = x.createLinearGradient(0, 0, 0, H);
  light.addColorStop(0, 'rgba(255,255,255,0.07)');
  light.addColorStop(0.5, 'rgba(0,0,0,0)');
  light.addColorStop(1, 'rgba(0,0,0,0.16)');
  x.fillStyle = light;
  x.fillRect(0, 0, W, H);

  // Layer 2: side panels and stripes at u = 0.25 and u = 0.75.
  const panel = mix(color, '#000000', 0.24);
  for (const cx of [0.25, 0.75]) {
    x.fillStyle = panel;
    x.fillRect((cx - 0.055) * W, 0, 0.11 * W, H);
    x.fillStyle = 'rgba(255,255,255,0.1)';
    x.fillRect((cx - 0.055) * W, 0, 3, H);
    x.fillRect((cx + 0.055) * W - 3, 0, 3, H);
    x.fillStyle = trim;
    x.fillRect((cx - 0.017) * W, 0, 0.034 * W, H);
    x.fillStyle = 'rgba(0,0,0,0.12)';
    x.fillRect((cx + 0.017) * W - 2, 0, 3, H);
  }

  // Layer 3: hem band with a shadow seam above it (not on tights).
  if (!tights) {
    const hem = 0.085 * H;
    x.fillStyle = trim;
    x.fillRect(0, H - hem, W, hem);
    x.fillStyle = 'rgba(0,0,0,0.22)';
    x.fillRect(0, H - hem - 3, W, 4);
    x.fillStyle = 'rgba(255,255,255,0.16)';
    x.fillRect(0, H - hem, W, 3);
  } else {
    // Tights: a single narrow accent line near the ankle.
    x.fillStyle = alpha(trim, 0.9);
    x.fillRect(0, 0.1 * H, W, 0.022 * H);
  }

  const bx = B.getContext('2d');
  if (bx) {
    for (const cx of [0.25, 0.75]) {
      bx.fillStyle = 'rgba(255,255,255,0.45)';
      bx.fillRect((cx - 0.055) * W, 0, 3, H);
      bx.fillRect((cx + 0.055) * W - 3, 0, 3, H);
      bx.fillStyle = 'rgba(255,255,255,0.25)';
      bx.fillRect((cx - 0.017) * W, 0, 0.034 * W, H);
    }
    if (!tights) {
      bx.fillStyle = 'rgba(255,255,255,0.6)';
      bx.fillRect(0, H - 0.085 * H, W, 0.085 * H);
    }
  }

  return { map: toTexture(A.c, true), bump: toTexture(B, false) };
}

export function getShortsTexture(color: string, trim: string, tights: boolean): LayeredTexture | null {
  return cached(`shorts|${color}|${trim}|${tights ? 't' : 's'}`, () => buildShorts(color, trim, tights, hashKey(`p${color}${trim}`)));
}

/* ---------------------------------- socks ---------------------------------- */

function buildSock(color: string, accent: string, seed: number): LayeredTexture | null {
  const A = surface(128, 128);
  const B = surface(128, 128);
  if (!A || !B) return null;
  const { x } = A;
  const W = 128;
  const H = 128;

  // Layer 1: knit base with vertical rib shading.
  x.fillStyle = color;
  x.fillRect(0, 0, W, H);
  for (let xx = 0; xx < W; xx += 5) {
    x.fillStyle = 'rgba(0,0,0,0.1)';
    x.fillRect(xx, 0, 2, H);
    x.fillStyle = 'rgba(255,255,255,0.12)';
    x.fillRect(xx + 2.5, 0, 2, H);
  }
  speckle(x, W, H, seed, 160);

  // Layer 2: cuff band at the top (v > 0.86) and a thin accent ring below it.
  x.fillStyle = accent;
  x.fillRect(0, 0, W, 0.14 * H);
  x.fillStyle = 'rgba(0,0,0,0.2)';
  x.fillRect(0, 0.14 * H, W, 3);
  x.fillStyle = alpha(accent, 0.85);
  x.fillRect(0, 0.17 * H, W, 0.035 * H);

  // Bump layer: strong ribs and raised bands.
  const bx = B.x;
  for (let xx = 0; xx < W; xx += 4) {
    bx.fillStyle = 'rgba(255,255,255,0.55)';
    bx.fillRect(xx, 0, 2, H);
    bx.fillStyle = 'rgba(0,0,0,0.45)';
    bx.fillRect(xx + 2, 0, 2, H);
  }
  bx.fillStyle = 'rgba(255,255,255,0.7)';
  bx.fillRect(0, 0, W, 0.14 * H);
  bx.fillRect(0, 0.17 * H, W, 0.035 * H);

  return { map: toTexture(A.c, true), bump: toTexture(B.c, false) };
}

export function getSockTexture(color: string, accent: string): LayeredTexture | null {
  return cached(`sock|${color}|${accent}`, () => buildSock(color, accent, hashKey(`k${color}${accent}`)));
}

/* ---------------------------------- shoes ---------------------------------- */

function buildShoe(base: string, trim: string, accent: string, elite: boolean, seed: number): LayeredTexture | null {
  const A = surface(256, 256);
  const B = surface(256, 256);
  if (!A || !B) return null;
  const { x } = A;
  const bx = B.x;
  const W = 256;
  const H = 256;
  const overlay = mix(base, '#000000', 0.3);
  const overlayDeep = mix(base, '#000000', 0.46);

  // Layer 1: engineered knit base with a diamond mesh pattern.
  x.fillStyle = base;
  x.fillRect(0, 0, W, H);
  bx.fillStyle = '#808080';
  bx.fillRect(0, 0, W, H);
  for (let gy = 0, row = 0; gy < H + 8; gy += 7, row++) {
    for (let gx = (row % 2) * 3.5; gx < W + 8; gx += 7) {
      x.fillStyle = 'rgba(0,0,0,0.1)';
      x.beginPath();
      x.arc(gx, gy, 1.4, 0, Math.PI * 2);
      x.fill();
      x.fillStyle = 'rgba(255,255,255,0.14)';
      x.beginPath();
      x.arc(gx, gy - 1.8, 1.3, 0, Math.PI * 2);
      x.fill();
      bx.fillStyle = 'rgba(0,0,0,0.45)';
      bx.beginPath();
      bx.arc(gx, gy, 1.7, 0, Math.PI * 2);
      bx.fill();
      bx.fillStyle = 'rgba(255,255,255,0.5)';
      bx.beginPath();
      bx.arc(gx, gy - 2, 1.5, 0, Math.PI * 2);
      bx.fill();
    }
  }
  speckle(x, W, H, seed, 500);

  // Layer 2: heel counter overlay (left side = heel).
  const heelW = 0.2 * W;
  const hg = x.createLinearGradient(0, 0, heelW, 0);
  hg.addColorStop(0, overlayDeep);
  hg.addColorStop(0.85, overlay);
  hg.addColorStop(1, alpha(overlay, 0));
  x.fillStyle = hg;
  x.fillRect(0, 0, heelW, H);
  x.fillStyle = trim;
  x.fillRect(heelW - 2, 0, 3.5, H);
  // heel tab
  x.fillStyle = accent;
  x.fillRect(0.035 * W, 0.06 * H, 0.08 * W, 0.24 * H);
  x.fillStyle = 'rgba(0,0,0,0.2)';
  x.fillRect(0.035 * W + 0.08 * W - 3, 0.06 * H, 3, 0.24 * H);

  // Layer 3: eyestay lace panel (top, slightly toward the heel).
  x.fillStyle = overlayDeep;
  x.beginPath();
  x.roundRect(0.25 * W, 0.03 * H, 0.33 * W, 0.3 * H, 10);
  x.fill();
  x.strokeStyle = alpha(trim, 0.85);
  x.lineWidth = 3;
  x.stroke();
  x.fillStyle = alpha('#ffffff', 0.75);
  for (let i = 0; i < 4; i++) {
    x.fillRect(0.29 * W, (0.08 + i * 0.06) * H, 0.25 * W, 3.5);
  }

  // Layer 4: toe cap overlay (right side = toe).
  const toeX = 0.78 * W;
  const tg = x.createLinearGradient(toeX - 0.06 * W, 0, toeX + 0.03 * W, 0);
  tg.addColorStop(0, alpha(overlay, 0));
  tg.addColorStop(1, overlay);
  x.fillStyle = tg;
  x.fillRect(toeX - 0.06 * W, 0, W - toeX + 0.06 * W, H);
  x.fillStyle = overlayDeep;
  x.fillRect(toeX, 0, W - toeX, H);
  x.fillStyle = trim;
  x.fillRect(toeX - 2, 0, 4, H);

  // Layer 5: side stripe sweeping from heel to toe, plus a thin under-line.
  x.lineCap = 'round';
  x.strokeStyle = accent;
  x.lineWidth = 13;
  x.beginPath();
  x.moveTo(0.23 * W, 0.66 * H);
  x.quadraticCurveTo(0.42 * W, 0.62 * H, 0.69 * W, 0.4 * H);
  x.stroke();
  x.strokeStyle = trim;
  x.lineWidth = 5;
  x.beginPath();
  x.moveTo(0.27 * W, 0.74 * H);
  x.quadraticCurveTo(0.47 * W, 0.7 * H, 0.73 * W, 0.49 * H);
  x.stroke();
  // heel logo dot
  x.fillStyle = accent;
  x.beginPath();
  x.arc(0.135 * W, 0.52 * H, 0.028 * W, 0, Math.PI * 2);
  x.fill();

  // Layer 6: lower rand above the sole unit.
  const rand = 0.9 * H;
  x.fillStyle = trim;
  x.fillRect(0, rand, W, H - rand);
  x.fillStyle = 'rgba(0,0,0,0.25)';
  x.fillRect(0, rand, W, 4);
  x.fillStyle = mix(trim, '#000000', 0.25);
  x.fillRect(0, rand + (H - rand) * 0.55, W, (H - rand) * 0.45);

  // Bump layer: raised overlay boundaries and the stripe.
  bx.fillStyle = 'rgba(255,255,255,0.6)';
  bx.fillRect(heelW - 2, 0, 3.5, H);
  bx.fillRect(toeX - 2, 0, 4, H);
  bx.fillRect(0, rand, W, 5);
  bx.strokeStyle = 'rgba(255,255,255,0.65)';
  bx.lineWidth = 13;
  bx.lineCap = 'round';
  bx.beginPath();
  bx.moveTo(0.23 * W, 0.66 * H);
  bx.quadraticCurveTo(0.42 * W, 0.72 * H, 0.69 * W, 0.4 * H);
  bx.stroke();
  bx.strokeStyle = overlayStroke(elite);
  bx.lineWidth = 4;
  bx.beginPath();
  bx.roundRect(0.25 * W, 0.03 * H, 0.33 * W, 0.3 * H, 10);
  bx.stroke();

  return { map: toTexture(A.c, true), bump: toTexture(B.c, false) };
}

function overlayStroke(elite: boolean): string {
  return elite ? 'rgba(255,255,255,0.85)' : 'rgba(255,255,255,0.7)';
}

export function getShoeTexture(base: string, trim: string, accent: string, elite: boolean): LayeredTexture | null {
  return cached(`shoe|${base}|${trim}|${accent}|${elite ? 'e' : 'b'}`, () =>
    buildShoe(base, trim, accent, elite, hashKey(`h${base}${trim}${accent}`)),
  );
}

/* ----------------------------------- hair ----------------------------------- */

let hairBump: THREE.CanvasTexture | null | undefined;

/** Cached grayscale strand map that gives hair a layered, combed look. */
export function getHairBumpTexture(): THREE.CanvasTexture | null {
  if (hairBump !== undefined) return hairBump;
  const s = surface(64, 64);
  if (!s) {
    hairBump = null;
    return null;
  }
  const { x } = s;
  x.fillStyle = '#808080';
  x.fillRect(0, 0, 64, 64);
  const rnd = mulberry32(90210);
  for (let i = 0; i < 70; i++) {
    const x0 = rnd() * 64;
    const y0 = rnd() * 64;
    x.strokeStyle = rnd() > 0.5 ? 'rgba(255,255,255,0.35)' : 'rgba(0,0,0,0.32)';
    x.lineWidth = 0.8 + rnd() * 1.2;
    x.beginPath();
    x.moveTo(x0, y0);
    x.quadraticCurveTo(x0 + (rnd() - 0.5) * 10, y0 + 14, x0 + (rnd() - 0.5) * 16, y0 + 30);
    x.stroke();
  }
  hairBump = toTexture(s.c, false);
  hairBump.wrapT = THREE.RepeatWrapping;
  return hairBump;
}

/** Warm up the most common kit textures during idle time (title screen). */
export function warmAthleteTextures(primary: string, secondary: string): void {
  getJerseyTexture(primary, secondary, 'tee');
  getSleeveTexture(primary, secondary, 'tee');
  getShortsTexture('#4B5563', primary, false);
  getSockTexture('#F1F5F9', secondary);
  getShoeTexture('#CBD5E1', secondary, secondary, false);
  getHairBumpTexture();
}
