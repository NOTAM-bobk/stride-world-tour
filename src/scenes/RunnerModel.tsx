import { useEffect, useMemo, useRef } from 'react';
import type { RefObject } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import type { CelebrationId, FinishMood, GearLoadout, HairStyle } from '../types';
import { getOutfitVisuals, type OutfitVisuals } from '../data/gear';
import { clamp } from '../utils/hash';
import { getAthleteGeometry } from './runnerGeometries';
import {
  getHairBumpTexture,
  getJerseyTexture,
  getShoeTexture,
  getShortsTexture,
  getSleeveTexture,
  getSockTexture,
  type LayeredTexture,
} from './athleteTextures';

/** Light tint of a kit colour used for fabric sheen and piping. */
function sheenTint(hex: string): string {
  return `#${new THREE.Color(hex).lerp(new THREE.Color('#ffffff'), 0.45).getHexString()}`;
}

export const SKIN_TONES = ['#F7D7C4', '#EFC0A2', '#D9A07A', '#B97A55', '#8D5A3C', '#5F3B27'];
export const HAIR_COLORS = ['#1C1917', '#3B2314', '#6B4423', '#A16207', '#D6A25E', '#111827', '#7C2D12'];

export const CELEBRATIONS: { id: CelebrationId; name: string; blurb: string }[] = [
  { id: 'TAPE_BREAK', name: 'Tape Break Arms Out', blurb: 'Arms flung wide like you just broke the finish tape.' },
  { id: 'FIST_PUMP', name: 'Fist Pump', blurb: 'A sharp, rhythmic pump to the crowd.' },
  { id: 'SKY_POINT', name: 'Sky Point', blurb: 'One arm straight to the sky. Ice cold.' },
  { id: 'LOW_BOW', name: 'Low Bow', blurb: 'A gracious bow to the fans who roared.' },
  { id: 'AIRPLANE', name: 'Airplane', blurb: 'Arms out, leaning into the turn like a plane.' },
  { id: 'CHEST_THUMP', name: 'Chest Thump', blurb: 'Hand to heart, beating the crest.' },
  { id: 'KNEE_SLIDE', name: 'Knee Slide', blurb: 'Drops to the knees and slides across the line.' },
];

export const HAIR_STYLES: { id: HairStyle; name: string }[] = [
  { id: 'SHORT', name: 'Short' },
  { id: 'BUZZ', name: 'Buzz' },
  { id: 'CURLS', name: 'Curls' },
  { id: 'PONYTAIL', name: 'Ponytail' },
  { id: 'BRAIDS', name: 'Braids' },
  { id: 'LOCS', name: 'Locs' },
];

export interface RunnerLook {
  skin: string;
  hairColor: string;
  hairStyle: HairStyle;
  build: number;
  height: number;
  outfit: OutfitVisuals;
  bib: string;
}

export interface RunnerAnim {
  stridePhase: number;
  speed01: number;
  celebrate: CelebrationId | null;
  celebrateT: number;
  idleT: number;
  jumpT: number; // >= 0 while hopping a barrier
  jumpDur: number;
  /** 0 = fresh, 1 = spent. Heavy legs, dropped shoulders and a tired sway. */
  fatigue?: number;
  /** Bots after the line: hands on knees or collapse. CELEBRATE uses `celebrate`. */
  finishMood?: FinishMood | null;
  /** Seconds since crossing the line (drives finishMood). */
  finishT?: number;
}

const DEFAULT_ANIM: RunnerAnim = {
  stridePhase: 0,
  speed01: 0,
  celebrate: null,
  celebrateT: -1,
  idleT: 0,
  jumpT: -1,
  jumpDur: 0.36,
  fatigue: 0,
  finishMood: null,
  finishT: -1,
};

const CURL_SPOTS: [number, number, number, number][] = [
  [-0.082, 0.05, 0.01, 0.95], [-0.045, 0.085, 0.04, 1.05], [-0.01, 0.1, 0.055, 1.1],
  [0.03, 0.095, 0.045, 1.05], [0.07, 0.075, 0.02, 1.0], [0.095, 0.04, -0.02, 0.95],
  [0.06, 0.02, -0.07, 1.0], [0.02, 0.06, -0.09, 1.05], [-0.03, 0.085, -0.075, 1.1],
  [-0.075, 0.06, -0.055, 1.0], [-0.095, 0.02, -0.01, 0.95], [0, 0.115, -0.01, 1.05],
  [0.05, 0.09, -0.035, 1.0], [-0.055, 0.095, 0.0, 1.0],
];

/** Calf radius profile (knee-local y → radius), used to fit socks over the muscle bulge. */
const CALF_PTS: [number, number][] = [
  [-0.445, 0.033], [-0.38, 0.04], [-0.27, 0.053], [-0.15, 0.068], [-0.07, 0.066], [-0.01, 0.057], [0.01, 0.052],
];

function calfRadiusAt(y: number): number {
  if (y <= CALF_PTS[0][0]) return CALF_PTS[0][1];
  for (let i = 1; i < CALF_PTS.length; i++) {
    if (y <= CALF_PTS[i][0]) {
      const [y0, r0] = CALF_PTS[i - 1];
      const [y1, r1] = CALF_PTS[i];
      return r0 + ((r1 - r0) * (y - y0)) / (y1 - y0);
    }
  }
  return CALF_PTS[CALF_PTS.length - 1][1];
}

/** [x, z, zRotation, lengthScale] for each loc in the LOCS hairstyle. */
const LOC_SPOTS: [number, number, number, number][] = [
  [-0.092, -0.035, 0.36, 1.0], [-0.036, -0.088, 0.12, 1.08], [0.036, -0.088, -0.12, 1.08],
  [0.092, -0.035, -0.36, 1.0], [-0.072, -0.078, 0.26, 0.9], [0.072, -0.078, -0.26, 0.9],
];

export function lookForProfile(
  profile: {
    skinTone: number;
    hairStyle: HairStyle;
    hairColor: string;
    build: number;
    height: number;
    colorPrimary: string;
    colorSecondary: string;
    bibNumber: number;
  },
  gear: GearLoadout,
): RunnerLook {
  return {
    skin: SKIN_TONES[clamp(profile.skinTone, 0, SKIN_TONES.length - 1)],
    hairColor: profile.hairColor,
    hairStyle: profile.hairStyle,
    build: profile.build,
    height: profile.height,
    outfit: getOutfitVisuals(gear, profile.colorPrimary, profile.colorSecondary),
    bib: String(profile.bibNumber || 1),
  };
}

const BOT_GEAR: GearLoadout = { shoesId: 'shoes_1', jerseyId: 'jersey_1', socksId: 'socks_1', shortsId: 'shorts_1', nutritionId: 'nutrition_0' };
const BOT_HAIR: HairStyle[] = ['SHORT', 'BUZZ', 'CURLS', 'LOCS', 'SHORT', 'PONYTAIL', 'BRAIDS'];

export function lookForBot(bot: {
  colorPrimary: string;
  colorSecondary: string;
  skinTone: number;
  hairColor: string;
  name: string;
}): RunnerLook {
  const idx = (bot.name.length + bot.skinTone) % BOT_HAIR.length;
  return {
    skin: SKIN_TONES[clamp(bot.skinTone, 0, SKIN_TONES.length - 1)],
    hairColor: bot.hairColor,
    hairStyle: BOT_HAIR[idx],
    build: 1,
    height: 1,
    outfit: getOutfitVisuals(BOT_GEAR, bot.colorPrimary, bot.colorSecondary),
    bib: String(((bot.name.charCodeAt(0) + bot.name.length) % 89) + 10),
  };
}

function makeBibTexture(text: string): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  ctx.fillStyle = '#F7EDD3';
  ctx.fillRect(0, 0, 128, 128);
  ctx.strokeStyle = '#1E1712';
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, 120, 120);
  ctx.fillStyle = '#1E1712';
  ctx.font = `bold ${text.length > 2 ? 48 : 70}px Arial, Helvetica, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text.slice(0, 3), 64, 68);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

interface RunnerModelProps {
  look: RunnerLook;
  getAnim: () => RunnerAnim;
  hideBody?: boolean;
  register?: (group: THREE.Group | null) => void;
}

export function RunnerModel({ look, getAnim, hideBody, register }: RunnerModelProps) {
  const group = useRef<THREE.Group>(null);
  const body = useRef<THREE.Group>(null);
  const torso = useRef<THREE.Group>(null);
  const head = useRef<THREE.Group>(null);
  const armL = useRef<THREE.Group>(null);
  const armR = useRef<THREE.Group>(null);
  const elbowL = useRef<THREE.Group>(null);
  const elbowR = useRef<THREE.Group>(null);
  const legL = useRef<THREE.Group>(null);
  const legR = useRef<THREE.Group>(null);
  const kneeL = useRef<THREE.Group>(null);
  const kneeR = useRef<THREE.Group>(null);
  const animRef = useRef<RunnerAnim>(DEFAULT_ANIM);

  useEffect(() => {
    if (register) register(group.current);
    return () => {
      if (register) register(null);
    };
  }, [register]);

  const materials = useMemo(() => {
    const o = look.outfit;
    const std = (color: string, roughness = 0.82, extra: THREE.MeshStandardMaterialParameters = {}) =>
      new THREE.MeshStandardMaterial({ color, roughness, metalness: 0.02, ...extra });
    // Layered cloth: colour print layer + bump layer + soft fabric sheen.
    const cloth = (
      tex: LayeredTexture | null,
      fallback: string,
      sheen: string,
      physical: THREE.MeshPhysicalMaterialParameters = {},
    ): THREE.Material => {
      if (!tex) return std(fallback, 0.84);
      return new THREE.MeshPhysicalMaterial({
        color: '#ffffff',
        map: tex.map,
        bumpMap: tex.bump,
        bumpScale: 0.016,
        roughness: 0.86,
        metalness: 0,
        sheen: 0.55,
        sheenRoughness: 0.55,
        sheenColor: new THREE.Color(sheen),
        ...physical,
      });
    };
    const elite = o.jersey === 'mesh' || o.jersey === 'elite';
    const hairBump = getHairBumpTexture();
    return {
      skin: std(look.skin, 0.66, { metalness: 0.01 }),
      // jersey torso lathe: printed side panels, back sash, yoke and hem on a knit bump
      jersey: cloth(getJerseyTexture(o.jerseyColor, o.jerseyTrim, o.jersey), o.jerseyColor, sheenTint(o.jerseyColor)),
      // sculpted chest and trapezius pieces: plain kit colour with the same fabric sheen
      jerseyPlain: new THREE.MeshPhysicalMaterial({
        color: o.jerseyColor,
        roughness: 0.84,
        metalness: 0,
        sheen: 0.5,
        sheenRoughness: 0.55,
        sheenColor: new THREE.Color(sheenTint(o.jerseyColor)),
      }),
      sleeve: cloth(getSleeveTexture(o.jerseyColor, o.jerseyTrim, o.jersey), o.jerseyColor, sheenTint(o.jerseyColor)),
      trim: std(o.jerseyTrim, 0.7),
      // shorts: twill bump, side panels with team stripes and a hem band
      shorts: cloth(getShortsTexture(o.shortsColor, o.shortsTrim, o.shortStyle === 'tights'), o.shortsColor, sheenTint(o.shortsColor), {
        bumpScale: 0.018,
        sheen: 0.45,
      }),
      shortsTrim: std(o.shortsTrim, 0.7),
      // socks: ribbed knit bump with cuff and accent rings
      sock: cloth(getSockTexture(o.sockColor, o.jerseyTrim), o.sockColor, sheenTint(o.sockColor), {
        bumpScale: 0.022,
        sheen: 0.5,
      }),
      // shoes: knit mesh, heel counter, eyestay, toe cap and stripe overlays under a clearcoat
      shoe: cloth(getShoeTexture(o.shoes, o.jerseyTrim, o.swoosh ?? o.jerseyTrim, elite), o.shoes, '#ffffff', {
        bumpScale: 0.014,
        roughness: 0.6,
        sheen: 0.25,
        clearcoat: 0.35,
        clearcoatRoughness: 0.5,
      }),
      hair: std(look.hairColor, 0.82, hairBump ? { bumpMap: hairBump, bumpScale: 0.022 } : {}),
      eyeWhite: std('#F8F4EC', 0.35),
      iris: std('#3A2416', 0.35),
      lips: std('#9C5347', 0.6),
      dark: new THREE.MeshStandardMaterial({ color: '#1E1712', roughness: 0.6 }),
      sole: new THREE.MeshStandardMaterial({ color: '#1E1712', roughness: 0.9 }),
      glow: new THREE.MeshStandardMaterial({
        color: o.swoosh ?? '#FFC53D',
        emissive: new THREE.Color(o.swoosh ?? '#FFC53D'),
        emissiveIntensity: 0.55,
        roughness: 0.5,
      }),
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [look]);

  const bibTex = useMemo(() => makeBibTexture(look.bib), [look.bib]);

  const sleeveLen = Math.max(0.07, 0.27 * look.outfit.armCoverage);
  const sleeveGeo = useMemo(() => {
    const profile: [number, number][] = [
      [0.058, -sleeveLen - 0.018],
      [0.067, -sleeveLen * 0.55],
      [0.076, -0.03],
      [0.075, 0.006],
      [0.066, 0.03],
      [0.05, 0.046],
      [0.024, 0.058],
      [0.001, 0.062],
    ];
    return new THREE.LatheGeometry(
      profile.map(([r, y]) => new THREE.Vector2(r, y)),
      24,
    );
  }, [sleeveLen]);

  const isTights = look.outfit.shortStyle === 'tights';
  const shortsSleeve =
    look.outfit.shortStyle === 'baggy' ? 0.3 : look.outfit.shortStyle === 'split' ? 0.19 : look.outfit.shortStyle === 'half' ? 0.36 : 0.47;
  const shortsRadius = look.outfit.shortStyle === 'baggy' ? 0.124 : look.outfit.shortStyle === 'split' ? 0.1 : 0.094;
  const shortsTopR = isTights ? 0.093 : shortsRadius * 1.02;
  const shortsBottomR = isTights ? 0.059 : shortsRadius * 0.95;
  // Rolled-hem short leg: closed fabric tube with an inward lip so there is no see-through gap.
  const shortsLegGeo = useMemo(() => {
    const midR = (shortsBottomR + shortsTopR) / 2;
    const profile: [number, number][] = [
      [shortsBottomR * 0.74, 0],
      [shortsBottomR * 0.96, 0.004],
      [shortsBottomR * 1.03, 0.022],
      [shortsBottomR * 1.015, 0.05],
      [midR * 1.01, 0.05 + (shortsSleeve - 0.1) * 0.4],
      [shortsTopR * 0.98, shortsSleeve * 0.62],
      [shortsTopR * 0.96, shortsSleeve * 0.84],
      [shortsTopR * 0.9, shortsSleeve],
      [shortsTopR * 0.74, shortsSleeve + 0.012],
    ];
    return new THREE.LatheGeometry(
      profile.map(([r, y]) => new THREE.Vector2(r, y)),
      28,
    );
  }, [shortsBottomR, shortsTopR, shortsSleeve]);

  const sockH = clamp(look.outfit.sockHeight, 0.14, 0.36);
  const sockYTop = -0.44 + sockH;
  // Sock lathe that follows the calf bulge, with a rolled top edge.
  const sockGeo = useMemo(() => {
    const y0 = -0.442;
    const steps = 10;
    const topR = calfRadiusAt(sockYTop) + 0.0065;
    const pts: THREE.Vector2[] = [new THREE.Vector2(calfRadiusAt(y0) * 0.9, y0 - 0.004)];
    for (let i = 0; i <= steps; i++) {
      const y = y0 + ((sockYTop - y0) * i) / steps;
      pts.push(new THREE.Vector2(calfRadiusAt(y) + 0.0065, y));
    }
    pts.push(new THREE.Vector2(topR + 0.003, sockYTop + 0.004));
    pts.push(new THREE.Vector2(topR - 0.003, sockYTop + 0.008));
    return new THREE.LatheGeometry(pts, 24);
  }, [sockYTop]);

  useEffect(() => {
    return () => {
      (Object.values(materials) as THREE.Material[]).forEach((m) => m.dispose());
      if (bibTex) bibTex.dispose();
      sleeveGeo.dispose();
      shortsLegGeo.dispose();
      sockGeo.dispose();
    };
  }, [materials, bibTex, sleeveGeo, shortsLegGeo, sockGeo]);

  useFrame((_, delta) => {
    if (!group.current) return;
    group.current.visible = !hideBody;
    const a = getAnim();
    animRef.current = a;
    const dt = Math.min(0.05, delta || 0.016);
    const p = a.stridePhase;
    const run = clamp(a.speed01, 0, 1.12);
    const moving = run > 0.04;
    const fatigue = clamp(a.fatigue ?? 0, 0, 1);

    // --- Distance-running cycle ---
    // High knee drive on the way through, a folded heel kick behind, and a
    // slightly lower, shorter stride as fatigue builds. Every curve is smooth
    // at zero (squared half-waves, sin^2 bounce) so feet land without a jerk.
    const posSq = (x: number) => {
      const s = Math.max(0, Math.sin(x));
      return s * s;
    };
    // High-speed form: as the runner goes faster, the stride lengthens, the
    // knee drive and heel kick grow, the lean deepens and the arms drive
    // harder. The joints stay smooth so the cycle never snaps or stutters.
    const sprint = clamp((run - 0.55) / 0.57, 0, 1);
    const legAmp = (0.58 + 0.56 * run + 0.1 * sprint) * run * (1 - fatigue * 0.14);
    const liftL = posSq(p + 0.55);
    const liftR = posSq(p + 0.55 + Math.PI);
    const heelL = posSq(p + 0.2 + Math.PI);
    const heelR = posSq(p + 0.2);
    const kneeDrive = 1.45 + 0.35 * sprint - fatigue * 0.34;
    const heelKick = 0.95 + 0.35 * sprint;
    let torsoLean = 0.06 + (0.22 * run + 0.1 * sprint) * (1 - fatigue * 0.35) + fatigue * 0.06 + Math.sin(p * 2) * 0.016 * run;
    let torsoYaw = -Math.sin(p) * (0.15 + 0.07 * run) * run;
    let torsoRoll = Math.sin(p) * (0.03 + 0.02 * sprint) * run + fatigue * Math.sin(p * 0.5 + a.idleT * 0.6) * 0.09 + Math.sin(a.idleT * 1.7) * 0.012;
    let bodyY = Math.sin(p) ** 2 * (0.065 + 0.03 * sprint) * run * (1 - fatigue * 0.25) + Math.sin(a.idleT * 2.1) * 0.007;
    let headPitch = -torsoLean * 0.62 + fatigue * 0.1 + Math.sin(p * 2 + 0.6) * 0.02 * run;
    let headYaw = -torsoYaw * 0.55;
    let thL = moving ? -Math.sin(p) * legAmp - liftL * (0.26 + 0.08 * sprint) * run : 0;
    let thR = moving ? Math.sin(p) * legAmp - liftR * (0.26 + 0.08 * sprint) * run : 0;
    let knL = moving ? 0.16 + liftL * kneeDrive * run + heelL * heelKick * run : 0.04;
    let knR = moving ? 0.16 + liftR * kneeDrive * run + heelR * heelKick * run : 0.04;
    // Bent-elbow arm swing: hands drive cheek-to-hip, a little lower when tired.
    const armSwing = (0.68 + 0.24 * sprint - fatigue * 0.24) * run;
    const elbowBend = 0.4 + (1.06 + 0.22 * sprint) * run * (1 - fatigue * 0.2);
    let shLx = Math.sin(p) * armSwing - 0.06 * run;
    let shRx = -Math.sin(p) * armSwing - 0.06 * run;
    let shLz = -0.12 - 0.06 * run - 0.04 * sprint + fatigue * 0.03;
    let shRz = 0.12 + 0.06 * run + 0.04 * sprint - fatigue * 0.03;
    let elL = -elbowBend - posSq(-p) * (0.3 + 0.12 * sprint) * run;
    let elR = -elbowBend - posSq(p) * (0.3 + 0.12 * sprint) * run;
    let legSpread = 0.045;
    let bodyRotX = 0;
    let bodyRotZ = 0;

    // Barrier jump pose (overrides legs/arms briefly)
    if (a.jumpT >= 0) {
      const jt = clamp(a.jumpT / (a.jumpDur || 0.36), 0, 1);
      const k = Math.sin(jt * Math.PI);
      thL = -0.95 * k - 0.1;
      knL = 1.45 * k + 0.1;
      thR = -0.25 * k;
      knR = 1.1 * k + 0.1;
      shLx = -0.5 * k;
      shRx = 0.55 * k;
      elL = -1.1;
      elR = -1.1;
      torsoLean = 0.14 * k + 0.05;
    }

    // Signature celebration
    const celebrating = a.celebrate !== null && a.celebrateT >= 0;
    if (celebrating && a.celebrate) {
      const t = a.celebrateT;
      const ramp = clamp(t * 2.6, 0, 1);
      const bounce = Math.abs(Math.sin(t * 6.2)) * 0.06 * ramp;
      // reset to a planted stance, then layer the emote
      thL = 0.02;
      thR = -0.02;
      knL = 0.05;
      knR = 0.05;
      shLx = 0;
      shRx = 0;
      elL = -0.2;
      elR = -0.2;
      shLz = -0.14;
      shRz = 0.14;
      torsoLean = 0.03;
      torsoYaw = 0;
      torsoRoll = 0;
      headPitch = 0;
      headYaw = 0;
      bodyY = bounce;
      legSpread = 0.07;

      switch (a.celebrate) {
        case 'TAPE_BREAK': {
          const wave = Math.sin(t * 6.5) * 0.1 * ramp;
          shLz = -1.5 * ramp - wave;
          shRz = 1.5 * ramp + wave;
          shLx = 0.15;
          shRx = 0.15;
          elL = -0.12;
          elR = -0.12;
          torsoLean = -0.05 * ramp;
          torsoYaw = Math.sin(t * 1.8) * 0.16 * ramp;
          torsoRoll = -Math.sin(t * 3.1) * 0.05 * ramp;
          headPitch = -0.1;
          break;
        }
        case 'FIST_PUMP': {
          const pump = 0.5 + 0.5 * Math.sin(t * 9);
          shRx = -1.55 - pump * 0.55;
          elR = -1.35;
          shRz = 0.32;
          shLx = 0.1;
          shLz = -0.3;
          elL = -0.6;
          torsoYaw = -0.18 * ramp;
          torsoLean = 0.06;
          headPitch = -0.22;
          bodyY = bounce * 1.3;
          break;
        }
        case 'SKY_POINT': {
          shRx = -2.95 * ramp;
          elR = -0.05;
          shRz = 0.18;
          shLx = 0.15;
          shLz = -0.35;
          elL = -0.5;
          torsoLean = -0.12 * ramp + Math.sin(t * 1.5) * 0.01;
          torsoYaw = 0.12 * ramp;
          torsoRoll = -0.06 * ramp;
          headPitch = -0.5 * ramp;
          break;
        }
        case 'LOW_BOW': {
          const bow = (0.5 - 0.5 * Math.cos(Math.min(t, 2.2) * 1.45)) * ramp;
          torsoLean = 0.95 * bow;
          shLx = -0.9 * bow;
          shRx = -0.9 * bow;
          elL = -0.25 - 0.4 * bow;
          elR = -0.25 - 0.4 * bow;
          shLz = -0.3 * bow - 0.12;
          shRz = 0.3 * bow + 0.12;
          headPitch = 0.35 * bow;
          bodyY = 0;
          thL = 0.08 * bow;
          thR = 0.08 * bow;
          knL = 0.12 * bow;
          knR = 0.12 * bow;
          break;
        }
        case 'AIRPLANE': {
          const sway = Math.sin(t * 2.6) * 0.12 * ramp;
          shLz = -1.52 * ramp;
          shRz = 1.52 * ramp;
          shLx = 0;
          shRx = 0;
          elL = -0.06;
          elR = -0.06;
          torsoLean = 0.42 * ramp;
          torsoRoll = sway;
          headPitch = -0.42 * ramp;
          thL = 0.25 * ramp;
          thR = 0.25 * ramp;
          knL = 0.25 * ramp;
          knR = 0.15 * ramp;
          legSpread = 0.08;
          bodyY = 0.02;
          break;
        }
        case 'CHEST_THUMP': {
          const beat = 0.5 + 0.5 * Math.sin(t * 9.5);
          shRx = -0.95;
          shRz = -0.35;
          elR = -2.05 - beat * 0.2;
          shLx = 0.15;
          shLz = -0.28;
          elL = -0.7;
          torsoLean = 0.1 + beat * 0.03;
          torsoYaw = 0.1 * ramp;
          headPitch = -0.12;
          break;
        }
        case 'KNEE_SLIDE': {
          const slide = clamp(t * 2.4, 0, 1);
          bodyY = -0.4 * slide;
          torsoLean = -0.22 * slide;
          torsoRoll = Math.sin(t * 2.2) * 0.06 * slide;
          thL = -1.3 * slide;
          knL = 0.22 * slide;
          thR = 0.32 * slide;
          knR = 1.9 * slide;
          shLx = -1.95 * slide - Math.sin(t * 4) * 0.06;
          shRx = -1.95 * slide + Math.sin(t * 4) * 0.06;
          shLz = -0.35;
          shRz = 0.35;
          elL = -0.3;
          elR = -0.3;
          headPitch = -0.25 * slide;
          legSpread = 0.1;
          break;
        }
      }
    }

    // Tired finishers: double over with hands on knees, or drop to the ground.
    const finishMood = a.finishMood ?? null;
    const finishT = a.finishT ?? -1;
    if (!celebrating && finishMood && finishMood !== 'CELEBRATE' && finishT >= 0) {
      if (finishMood === 'HANDS_KNEES') {
        const ramp = clamp(finishT * 2.2, 0, 1);
        const breathe = Math.sin(finishT * 4.6) * 0.035;
        torsoYaw = 0;
        torsoRoll = 0;
        headYaw = 0;
        bodyY = -0.44 * ramp + Math.abs(breathe) * 0.3;
        torsoLean = 1.02 * ramp + breathe;
        headPitch = 0.42 * ramp - breathe * 0.4;
        thL = -0.18 * ramp;
        thR = -0.18 * ramp;
        knL = 1.42 * ramp;
        knR = 1.42 * ramp;
        shLx = -0.78 * ramp;
        shRx = -0.78 * ramp;
        shLz = -0.2;
        shRz = 0.2;
        elL = -0.55 * ramp - 0.1;
        elR = -0.55 * ramp - 0.1;
        legSpread = 0.11;
      } else {
        // COLLAPSE: knees buckle, then the runner rolls onto their back, chest heaving.
        const drop = clamp(finishT / 0.75, 0, 1);
        const fall = clamp((finishT - 0.7) / 1.0, 0, 1);
        const ease = fall * fall * (3 - 2 * fall);
        const onKnees = drop * (1 - ease);
        const heave = Math.sin(finishT * 3.9) * 0.04 * ease;
        bodyRotX = -1.38 * ease;
        bodyRotZ = 0.16 * Math.sin(finishT * 1.6) * ease;
        bodyY = -0.44 * onKnees + (0.12 + 0.015 * Math.sin(finishT * 4.2)) * ease;
        torsoLean = 0.38 * onKnees + (0.05 + heave) * ease;
        torsoYaw = 0;
        torsoRoll = 0.05 * Math.sin(finishT * 1.9) * ease;
        headPitch = 0.25 * onKnees - 0.18 * ease;
        headYaw = 0;
        thL = -0.85 * onKnees + (-0.78 + 0.08 * Math.sin(finishT * 2.4)) * ease;
        thR = -0.85 * onKnees + (-0.62 - 0.06 * Math.sin(finishT * 2.4)) * ease;
        knL = 1.5 * onKnees + (1.35 + 0.08 * Math.sin(finishT * 2.1)) * ease;
        knR = 1.5 * onKnees + 1.55 * ease;
        shLx = -0.95 * onKnees + (0.25 + heave) * ease;
        shRx = -0.95 * onKnees + (0.25 - heave) * ease;
        shLz = -0.16 - 0.3 * onKnees - 1.05 * ease;
        shRz = 0.16 + 0.3 * onKnees + 1.05 * ease;
        elL = -0.35 - 0.5 * onKnees - 0.22 * ease;
        elR = -0.35 - 0.5 * onKnees - 0.22 * ease;
        legSpread = 0.055 + 0.07 * ease;
      }
    }

    // Ease every joint toward its target. The targets are continuous, and the
    // filter rounds off pose changes (start, finish, celebrations, jumps)
    // while the limbs keep a fast response so the run cycle stays lively.
    const kBody = 1 - Math.exp(-30 * dt);
    const kLimb = 1 - Math.exp(-46 * dt);
    const lerp = (cur: number, tgt: number, k: number) => cur + (tgt - cur) * k;
    if (body.current) {
      body.current.position.y = lerp(body.current.position.y, bodyY, kBody);
      body.current.rotation.x = lerp(body.current.rotation.x, bodyRotX, kBody);
      body.current.rotation.z = lerp(body.current.rotation.z, bodyRotZ, kBody);
    }
    if (torso.current) {
      torso.current.rotation.x = lerp(torso.current.rotation.x, torsoLean, kBody);
      torso.current.rotation.y = lerp(torso.current.rotation.y, torsoYaw, kBody);
      torso.current.rotation.z = lerp(torso.current.rotation.z, torsoRoll, kBody);
    }
    if (head.current) {
      head.current.rotation.x = lerp(head.current.rotation.x, headPitch, kBody);
      head.current.rotation.y = lerp(head.current.rotation.y, headYaw, kBody);
    }
    if (legL.current) {
      legL.current.rotation.x = lerp(legL.current.rotation.x, thL, kLimb);
      legL.current.position.x = lerp(legL.current.position.x, -0.105 - legSpread * 0.4, kBody);
    }
    if (legR.current) {
      legR.current.rotation.x = lerp(legR.current.rotation.x, thR, kLimb);
      legR.current.position.x = lerp(legR.current.position.x, 0.105 + legSpread * 0.4, kBody);
    }
    if (kneeL.current) kneeL.current.rotation.x = lerp(kneeL.current.rotation.x, knL, kLimb);
    if (kneeR.current) kneeR.current.rotation.x = lerp(kneeR.current.rotation.x, knR, kLimb);
    if (armL.current) {
      armL.current.rotation.x = lerp(armL.current.rotation.x, shLx, kLimb);
      armL.current.rotation.z = lerp(armL.current.rotation.z, shLz, kLimb);
    }
    if (armR.current) {
      armR.current.rotation.x = lerp(armR.current.rotation.x, shRx, kLimb);
      armR.current.rotation.z = lerp(armR.current.rotation.z, shRz, kLimb);
    }
    if (elbowL.current) elbowL.current.rotation.x = lerp(elbowL.current.rotation.x, elL, kLimb);
    if (elbowR.current) elbowR.current.rotation.x = lerp(elbowR.current.rotation.x, elR, kLimb);
  });

  const o = look.outfit;
  const heightScale = 0.93 + clamp(look.height, 0, 2) * 0.065;
  const buildScale = 0.94 + clamp(look.build, 0, 2) * 0.07;
  const m = materials;
  const g = getAthleteGeometry();

  const sockCuffR = calfRadiusAt(sockYTop) + 0.0065 + 0.002;
  const sockStripeR = calfRadiusAt(sockYTop - 0.028) + 0.0065 + 0.0035;
  const shoeAccent = o.jersey === 'elite' || o.jersey === 'mesh' ? m.glow : m.trim;

  const renderLeg = (legRef: RefObject<THREE.Group>, kneeRef: RefObject<THREE.Group>, side: -1 | 1) => (
    <group ref={legRef} position={[side * 0.105, 0, 0]}>
      {/* sculpted quadriceps */}
      <mesh geometry={g.thigh} material={m.skin} castShadow />
      {/* shorts leg with rolled hem and trim band */}
      <mesh position={[0, -shortsSleeve - 0.008, 0]} geometry={shortsLegGeo} material={m.shorts} castShadow />
      {!isTights && (
        <mesh position={[0, -shortsSleeve - 0.008 + 0.024, 0]} material={m.shortsTrim}>
          <cylinderGeometry args={[shortsBottomR * 1.034, shortsBottomR * 1.06, 0.034, 28, 1, true]} />
        </mesh>
      )}
      <group ref={kneeRef} position={[0, -0.46, 0]}>
        <mesh geometry={g.knee} material={isTights ? m.shorts : m.skin} castShadow />
        {/* calf with gastrocnemius taper */}
        <mesh geometry={g.calf} material={isTights ? m.shorts : m.skin} castShadow />
        {/* ribbed sock with cuff and stripe */}
        <mesh geometry={sockGeo} material={m.sock} castShadow />
        <mesh position={[0, sockYTop + 0.006, 0]} rotation={[Math.PI / 2, 0, 0]} material={m.trim}>
          <torusGeometry args={[sockCuffR, 0.0075, 10, 28]} />
        </mesh>
        <mesh position={[0, sockYTop - 0.028, 0]} rotation={[Math.PI / 2, 0, 0]} material={m.trim}>
          <torusGeometry args={[sockStripeR, 0.0048, 8, 28]} />
        </mesh>
        {/* sculpted running shoe */}
        <group position={[0, -0.44, 0.055]}>
          <mesh geometry={g.shoeUpper} material={m.shoe} castShadow />
          <mesh geometry={g.shoeSole} material={m.sole} />
          <mesh geometry={g.shoeLaces} material={m.trim} />
          <mesh geometry={g.shoeStripe} material={shoeAccent} />
          <mesh geometry={g.shoeSpikes} material={m.sole} />
        </group>
      </group>
    </group>
  );

  const renderArm = (
    armRef: RefObject<THREE.Group>,
    elbowRef: RefObject<THREE.Group>,
    hand: THREE.BufferGeometry,
    side: -1 | 1,
  ) => (
    <group ref={armRef} position={[side * 0.25, 0.52, 0]}>
      {/* deltoid + upper arm */}
      <mesh geometry={g.armUpper} material={m.skin} castShadow />
      {/* draped sleeve with panel and cuff print */}
      <mesh material={m.sleeve} castShadow>
        <primitive object={sleeveGeo} attach="geometry" />
      </mesh>
      {o.armCoverage > 0.2 && (
        <mesh position={[0, -sleeveLen - 0.016, 0]} rotation={[Math.PI / 2, 0, 0]} material={m.trim}>
          <torusGeometry args={[0.06, 0.007, 8, 26]} />
        </mesh>
      )}
      <group ref={elbowRef} position={[0, -0.28, 0]}>
        {/* elbow + forearm */}
        <mesh geometry={g.forearm} material={m.skin} castShadow />
        {/* palm, fingers and thumb */}
        <mesh geometry={hand} material={m.skin} castShadow />
      </group>
    </group>
  );

  return (
    <group ref={group}>
      <group scale={[buildScale, heightScale, buildScale]}>
        <group ref={body}>
          {/* hips + torso pivot at hip height */}
          <group ref={torso} position={[0, 0.96, 0]}>
            {/* sculpted shorts seat */}
            <mesh geometry={g.pelvis} material={m.shorts} castShadow />

            {/* jersey torso: layered print on the lathe, sculpted chest and trapezius on top */}
            <mesh geometry={g.torso} position={[0, 0.08, 0]} material={m.jersey} castShadow />
            <mesh geometry={g.torsoDetail} position={[0, 0.08, 0]} material={m.jerseyPlain} castShadow />
            {/* jersey hem + collar trim */}
            <mesh geometry={g.hem} position={[0, 0.102, 0]} rotation={[Math.PI / 2, 0, 0]} material={m.trim} />
            <mesh geometry={g.collar} position={[0, 0.684, 0]} rotation={[Math.PI / 2, 0, 0]} material={m.trim} />
            {/* rounded side panels for higher tiers */}
            {(o.jersey === 'mesh' || o.jersey === 'elite') && <mesh geometry={g.sideStripes} material={m.trim} />}
            {o.swoosh && <mesh geometry={g.swoosh} material={m.glow} />}
            {/* curved bib that wraps the chest */}
            {bibTex && (
              <mesh geometry={g.bib} position={[0, 0.4, 0.152]} rotation={[0.1, 0, 0]}>
                <meshStandardMaterial map={bibTex} roughness={0.85} transparent />
              </mesh>
            )}
            {/* neck */}
            <mesh geometry={g.neck} position={[0, 0.7, 0]} material={m.skin} castShadow />

            {/* head */}
            <group ref={head} position={[0, 0.83, 0]}>
              {/* skull, jaw, cheeks, nose and ears */}
              <mesh geometry={g.head} material={m.skin} castShadow />
              {/* eyes, brows and mouth */}
              <mesh geometry={g.eyeWhites} material={m.eyeWhite} />
              <mesh geometry={g.iris} material={m.iris} />
              <mesh geometry={g.brows} material={m.hair} />
              <mesh geometry={g.mouth} material={m.lips} />
              {/* hair */}
              <group position={[0, 0.032, -0.008]} rotation={[-0.3, 0, 0]}>
                <mesh
                  geometry={g.hairCap}
                  material={m.hair}
                  castShadow
                  scale={look.hairStyle === 'BUZZ' ? [0.982, 0.972, 0.992] : [1, 1, 1]}
                />
                {look.hairStyle === 'SHORT' && (
                  <>
                    <mesh
                      geometry={g.strand}
                      material={m.hair}
                      position={[-0.05, 0.094, 0.074]}
                      rotation={[0.5, 0.1, 0.25]}
                      scale={[1.0, 0.85, 0.8]}
                    />
                    <mesh
                      geometry={g.strand}
                      material={m.hair}
                      position={[0.004, 0.103, 0.083]}
                      rotation={[0.55, 0, -0.05]}
                      scale={[1.1, 0.9, 0.8]}
                    />
                    <mesh
                      geometry={g.strand}
                      material={m.hair}
                      position={[0.058, 0.09, 0.072]}
                      rotation={[0.5, -0.1, -0.3]}
                      scale={[1.0, 0.85, 0.8]}
                    />
                  </>
                )}
                {look.hairStyle === 'CURLS' &&
                  CURL_SPOTS.map(([x, y, z, sc], i) => (
                    <mesh key={i} geometry={g.curl} material={m.hair} position={[x, y, z]} scale={sc} castShadow={i < 4} />
                  ))}
                {look.hairStyle === 'PONYTAIL' && (
                  <>
                    <mesh geometry={g.curl} material={m.hair} position={[0, 0.075, -0.085]} scale={[1.15, 1.0, 1.1]} />
                    <mesh geometry={g.ponytailTie} material={m.trim} position={[0, 0.04, -0.125]} rotation={[0.75, 0, 0]} />
                    <mesh
                      geometry={g.ponytail}
                      material={m.hair}
                      position={[0, 0.006, -0.175]}
                      rotation={[1.0, 0, 0]}
                      scale={[1.05, 1.1, 1.05]}
                    />
                    <mesh
                      geometry={g.ponytail}
                      material={m.hair}
                      position={[0, -0.075, -0.212]}
                      rotation={[0.62, 0, 0]}
                      scale={[0.9, 0.95, 0.9]}
                    />
                    <mesh
                      geometry={g.ponytail}
                      material={m.hair}
                      position={[0, -0.142, -0.226]}
                      rotation={[0.35, 0, 0]}
                      scale={[0.7, 0.8, 0.7]}
                    />
                  </>
                )}
                {look.hairStyle === 'BRAIDS' &&
                  ([-1, 1] as const).map((s) => (
                    <group key={s}>
                      <mesh
                        geometry={g.braid}
                        material={m.hair}
                        position={[s * 0.082, -0.075, -0.07]}
                        rotation={[0.24, 0, s * 0.12]}
                      />
                      <mesh
                        geometry={g.braid}
                        material={m.hair}
                        position={[s * 0.103, -0.045, -0.012]}
                        rotation={[0.2, 0, s * 0.3]}
                        scale={[0.82, 0.82, 0.82]}
                      />
                      <mesh geometry={g.bead} material={m.trim} position={[s * 0.097, -0.19, -0.094]} />
                      <mesh geometry={g.bead} material={m.trim} position={[s * 0.105, -0.158, -0.027]} />
                    </group>
                  ))}
                {look.hairStyle === 'LOCS' && (
                  <>
                    <mesh geometry={g.curl} material={m.hair} position={[0, 0.082, -0.045]} scale={[1.7, 1.22, 1.55]} castShadow />
                    <mesh geometry={g.curl} material={m.hair} position={[-0.068, 0.028, -0.072]} scale={[0.92, 0.82, 0.92]} />
                    <mesh geometry={g.curl} material={m.hair} position={[0.068, 0.028, -0.072]} scale={[0.92, 0.82, 0.92]} />
                    {LOC_SPOTS.map(([x, z, rz, len], i) => (
                      <mesh
                        key={i}
                        geometry={g.loc}
                        material={m.hair}
                        position={[x, -0.13, z]}
                        rotation={[0.2, 0, rz]}
                        scale={[1, len * 0.95, 1]}
                      />
                    ))}
                  </>
                )}
              </group>
            </group>

            {/* arms */}
            {renderArm(armL, elbowL, g.handL, -1)}
            {renderArm(armR, elbowR, g.handR, 1)}

            {/* legs */}
            {renderLeg(legL, kneeL, -1)}
            {renderLeg(legR, kneeR, 1)}
          </group>
        </group>
      </group>
    </group>
  );
}
