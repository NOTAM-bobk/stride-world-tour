import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import type { CelebrationId, GearLoadout, HairStyle } from '../types';
import { getOutfitVisuals, type OutfitVisuals } from '../data/gear';
import { clamp } from '../utils/hash';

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
}

const DEFAULT_ANIM: RunnerAnim = {
  stridePhase: 0,
  speed01: 0,
  celebrate: null,
  celebrateT: -1,
  idleT: 0,
  jumpT: -1,
  jumpDur: 0.36,
};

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

const BOT_GEAR: GearLoadout = { shoesId: 'shoes_1', jerseyId: 'jersey_1', socksId: 'socks_1', shortsId: 'shorts_1' };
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
  ctx.fillStyle = '#F8F4E8';
  ctx.fillRect(0, 0, 128, 128);
  ctx.strokeStyle = '#0A1322';
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, 120, 120);
  ctx.fillStyle = '#0A1322';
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
    const std = (color: string, roughness = 0.82) =>
      new THREE.MeshStandardMaterial({ color, roughness, metalness: 0.02 });
    return {
      skin: std(look.skin, 0.7),
      jersey: std(o.jerseyColor, 0.78),
      trim: std(o.jerseyTrim, 0.75),
      shorts: std(o.shortsColor, 0.8),
      shortsTrim: std(o.shortsTrim, 0.75),
      sock: std(o.sockColor, 0.85),
      shoe: std(o.shoes, 0.55),
      hair: std(look.hairColor, 0.9),
      dark: new THREE.MeshStandardMaterial({ color: '#10151f', roughness: 0.6 }),
      sole: new THREE.MeshStandardMaterial({ color: '#10151f', roughness: 0.9 }),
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

  useEffect(() => {
    return () => {
      (Object.values(materials) as THREE.Material[]).forEach((m) => m.dispose());
      if (bibTex) bibTex.dispose();
    };
  }, [materials, bibTex]);

  useFrame((_, delta) => {
    if (!group.current) return;
    group.current.visible = !hideBody;
    const a = getAnim();
    animRef.current = a;
    const dt = Math.min(0.05, delta || 0.016);
    const p = a.stridePhase;
    const run = clamp(a.speed01, 0, 1.12);
    const moving = run > 0.04;

    // Default running pose targets
    let torsoLean = 0.05 + 0.2 * run;
    let torsoYaw = -Math.sin(p) * 0.12 * run;
    let torsoRoll = Math.sin(p) * 0.045 * run + Math.sin(a.idleT * 1.7) * 0.012;
    let bodyY = Math.abs(Math.sin(p)) * 0.055 * run + Math.sin(a.idleT * 2.1) * 0.007;
    let headPitch = -torsoLean * 0.55;
    let headYaw = 0;
    let thL = moving ? -Math.sin(p) * (0.55 + 0.55 * run) * run : 0;
    let thR = moving ? Math.sin(p) * (0.55 + 0.55 * run) * run : 0;
    let knL = moving ? (0.14 + Math.max(0, Math.sin(p + 0.95)) * 1.25) * run : 0.04;
    let knR = moving ? (0.14 + Math.max(0, Math.sin(p + 0.95 + Math.PI)) * 1.25) * run : 0.04;
    let shLx = Math.sin(p) * 0.82 * run;
    let shRx = -Math.sin(p) * 0.82 * run;
    let shLz = -0.11 - 0.05 * run;
    let shRz = 0.11 + 0.05 * run;
    let elL = -(0.28 + 0.98 * run);
    let elR = -(0.28 + 0.98 * run);
    let legSpread = 0.045;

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

    // Smoothly apply rotations (direct is fine — targets are already continuous).
    const k = 1 - Math.exp(-18 * dt);
    const lerp = (cur: number, tgt: number) => cur + (tgt - cur) * k;
    if (body.current) body.current.position.y = lerp(body.current.position.y, bodyY);
    if (torso.current) {
      torso.current.rotation.x = lerp(torso.current.rotation.x, torsoLean);
      torso.current.rotation.y = torso.current.rotation.y + (torsoYaw - torso.current.rotation.y) * k;
      torso.current.rotation.z = torso.current.rotation.z + (torsoRoll - torso.current.rotation.z) * k;
    }
    if (head.current) {
      head.current.rotation.x = head.current.rotation.x + (headPitch - head.current.rotation.x) * k;
      head.current.rotation.y = head.current.rotation.y + (headYaw - head.current.rotation.y) * k;
    }
    if (legL.current) legL.current.rotation.x = thL;
    if (legR.current) legR.current.rotation.x = thR;
    if (kneeL.current) kneeL.current.rotation.x = knL;
    if (kneeR.current) kneeR.current.rotation.x = knR;
    if (armL.current) {
      armL.current.rotation.x = shLx;
      armL.current.rotation.z = shLz;
    }
    if (armR.current) {
      armR.current.rotation.x = shRx;
      armR.current.rotation.z = shRz;
    }
    if (elbowL.current) elbowL.current.rotation.x = elL;
    if (elbowR.current) elbowR.current.rotation.x = elR;
    if (legL.current) legL.current.position.x = -0.105 - legSpread * 0.4;
    if (legR.current) legR.current.position.x = 0.105 + legSpread * 0.4;
  });

  const o = look.outfit;
  const heightScale = 0.93 + clamp(look.height, 0, 2) * 0.065;
  const buildScale = 0.94 + clamp(look.build, 0, 2) * 0.07;
  const m = materials;

  const sleeveLen = Math.max(0.07, 0.27 * o.armCoverage);
  const shortsSleeve =
    o.shortStyle === 'baggy' ? 0.3 : o.shortStyle === 'split' ? 0.19 : o.shortStyle === 'half' ? 0.36 : 0.47;
  const shortsRadius = o.shortStyle === 'baggy' ? 0.128 : o.shortStyle === 'split' ? 0.104 : 0.095;
  const sockH = clamp(o.sockHeight, 0.14, 0.36);

  return (
    <group ref={group}>
      <group scale={[buildScale, heightScale, buildScale]}>
        <group ref={body}>
          {/* hips + torso pivot at hip height */}
          <group ref={torso} position={[0, 0.96, 0]}>
            {/* pelvis */}
            <mesh position={[0, 0.02, 0]} castShadow material={m.shorts}>
              <cylinderGeometry args={[0.165, 0.16, 0.2, 8]} />
            </mesh>

            {/* torso */}
            <mesh position={[0, 0.34, 0]} castShadow material={m.jersey}>
              <cylinderGeometry args={[0.205, 0.16, 0.5, 8]} />
            </mesh>
            <mesh position={[0, 0.57, 0]} scale={[1.18, 0.52, 0.74]} castShadow material={m.jersey}>
              <sphereGeometry args={[0.2, 12, 8]} />
            </mesh>
            {/* jersey hem trim */}
            <mesh position={[0, 0.1, 0]} material={m.trim}>
              <cylinderGeometry args={[0.163, 0.164, 0.045, 8]} />
            </mesh>
            {/* chest accent for higher tiers */}
            {(o.jersey === 'mesh' || o.jersey === 'elite') && (
              <>
                <mesh position={[-0.185, 0.35, 0]} material={m.trim}>
                  <boxGeometry args={[0.022, 0.44, 0.13]} />
                </mesh>
                <mesh position={[0.185, 0.35, 0]} material={m.trim}>
                  <boxGeometry args={[0.022, 0.44, 0.13]} />
                </mesh>
              </>
            )}
            {o.swoosh && (
              <mesh position={[0.13, 0.5, 0.135]} material={m.glow} rotation={[0, 0.2, -0.3]}>
                <boxGeometry args={[0.075, 0.022, 0.012]} />
              </mesh>
            )}
            {/* bib */}
            {bibTex && (
              <mesh position={[0, 0.37, 0.184]} rotation={[0.04, 0, 0]}>
                <planeGeometry args={[0.165, 0.15]} />
                <meshStandardMaterial map={bibTex} roughness={0.85} transparent />
              </mesh>
            )}
            {/* neck */}
            <mesh position={[0, 0.67, 0]} castShadow material={m.skin}>
              <cylinderGeometry args={[0.055, 0.062, 0.14, 8]} />
            </mesh>

            {/* head */}
            <group ref={head} position={[0, 0.83, 0]}>
              <mesh scale={[1, 1.08, 0.98]} castShadow material={m.skin}>
                <sphereGeometry args={[0.115, 14, 12]} />
              </mesh>
              {/* ears */}
              <mesh position={[-0.115, -0.005, 0]} material={m.skin}>
                <sphereGeometry args={[0.026, 6, 6]} />
              </mesh>
              <mesh position={[0.115, -0.005, 0]} material={m.skin}>
                <sphereGeometry args={[0.026, 6, 6]} />
              </mesh>
              {/* eyes */}
              <mesh position={[-0.043, 0.018, 0.102]} material={m.dark}>
                <sphereGeometry args={[0.015, 6, 6]} />
              </mesh>
              <mesh position={[0.043, 0.018, 0.102]} material={m.dark}>
                <sphereGeometry args={[0.015, 6, 6]} />
              </mesh>
              {/* hair */}
              <group position={[0, 0.025, 0]} rotation={[-0.24, 0, 0]}>
                <mesh scale={[look.hairStyle === 'BUZZ' ? 1.012 : 1.04, 0.92, 1.07]} castShadow material={m.hair}>
                  <sphereGeometry args={[0.117, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.52]} />
                </mesh>
                {look.hairStyle === 'CURLS' && (
                  <>
                    {[-0.075, -0.03, 0.03, 0.075].map((x, i) => (
                      <mesh key={i} position={[x, 0.085 - Math.abs(x) * 0.5, 0.035 - i * 0.012]} castShadow material={m.hair}>
                        <sphereGeometry args={[0.056, 8, 6]} />
                      </mesh>
                    ))}
                    <mesh position={[0, 0.1, -0.05]} material={m.hair}>
                      <sphereGeometry args={[0.06, 8, 6]} />
                    </mesh>
                  </>
                )}
                {look.hairStyle === 'PONYTAIL' && (
                  <>
                    <mesh position={[0, 0.05, -0.14]} rotation={[0.85, 0, 0]} material={m.hair}>
                      <capsuleGeometry args={[0.047, 0.2, 4, 8]} />
                    </mesh>
                    <mesh position={[0, 0.09, -0.11]} material={m.hair}>
                      <sphereGeometry args={[0.042, 8, 6]} />
                    </mesh>
                  </>
                )}
                {look.hairStyle === 'BRAIDS' && (
                  <>
                    {[-0.085, 0.085].map((x, i) => (
                      <mesh key={i} position={[x, -0.09, -0.07]} rotation={[0.22, 0, x > 0 ? 0.14 : -0.14]} material={m.hair}>
                        <capsuleGeometry args={[0.031, 0.22, 3, 6]} />
                      </mesh>
                    ))}
                  </>
                )}
                {look.hairStyle === 'LOCS' && (
                  <>
                    {[-0.09, -0.03, 0.03, 0.09].map((x, i) => (
                      <mesh key={i} position={[x, -0.07, -0.1 + Math.abs(x) * 0.25]} rotation={[0.18, 0, x * -0.6]} material={m.hair}>
                        <capsuleGeometry args={[0.027, 0.24, 3, 6]} />
                      </mesh>
                    ))}
                  </>
                )}
              </group>
            </group>

            {/* arms */}
            <group ref={armL} position={[-0.25, 0.52, 0]}>
              <mesh position={[0, -0.14, 0]} castShadow material={m.skin}>
                <capsuleGeometry args={[0.055, 0.18, 4, 8]} />
              </mesh>
              <mesh position={[0, -sleeveLen / 2 - 0.005, 0]} material={m.jersey}>
                <cylinderGeometry args={[0.068, 0.066, sleeveLen, 8]} />
              </mesh>
              {o.armCoverage > 0.2 && (
                <mesh position={[0, -sleeveLen + 0.012, 0]} material={m.trim}>
                  <cylinderGeometry args={[0.069, 0.069, 0.026, 8]} />
                </mesh>
              )}
              <group ref={elbowL} position={[0, -0.28, 0]}>
                <mesh position={[0, -0.12, 0]} castShadow material={m.skin}>
                  <capsuleGeometry args={[0.048, 0.17, 4, 8]} />
                </mesh>
                <mesh position={[0, -0.26, 0]} material={m.skin}>
                  <sphereGeometry args={[0.052, 8, 6]} />
                </mesh>
              </group>
            </group>
            <group ref={armR} position={[0.25, 0.52, 0]}>
              <mesh position={[0, -0.14, 0]} castShadow material={m.skin}>
                <capsuleGeometry args={[0.055, 0.18, 4, 8]} />
              </mesh>
              <mesh position={[0, -sleeveLen / 2 - 0.005, 0]} material={m.jersey}>
                <cylinderGeometry args={[0.068, 0.066, sleeveLen, 8]} />
              </mesh>
              {o.armCoverage > 0.2 && (
                <mesh position={[0, -sleeveLen + 0.012, 0]} material={m.trim}>
                  <cylinderGeometry args={[0.069, 0.069, 0.026, 8]} />
                </mesh>
              )}
              <group ref={elbowR} position={[0, -0.28, 0]}>
                <mesh position={[0, -0.12, 0]} castShadow material={m.skin}>
                  <capsuleGeometry args={[0.048, 0.17, 4, 8]} />
                </mesh>
                <mesh position={[0, -0.26, 0]} material={m.skin}>
                  <sphereGeometry args={[0.052, 8, 6]} />
                </mesh>
              </group>
            </group>

            {/* legs */}
            <group ref={legL} position={[-0.105, 0, 0]}>
              <mesh position={[0, -0.23, 0]} castShadow material={m.skin}>
                <capsuleGeometry args={[0.076, 0.3, 4, 8]} />
              </mesh>
              <mesh position={[0, -shortsSleeve / 2 + 0.025, 0]} castShadow material={m.shorts}>
                <cylinderGeometry args={[shortsRadius, shortsRadius * 0.94, shortsSleeve, 8]} />
              </mesh>
              {o.shortStyle !== 'tights' && (
                <mesh position={[0, -shortsSleeve + 0.04, 0]} material={m.shortsTrim}>
                  <cylinderGeometry args={[shortsRadius * 0.95, shortsRadius * 0.95, 0.028, 8]} />
                </mesh>
              )}
              <group ref={kneeL} position={[0, -0.46, 0]}>
                <mesh position={[0, -0.2, 0]} castShadow material={o.shortStyle === 'tights' ? m.shorts : m.skin}>
                  <capsuleGeometry args={[0.06, 0.28, 4, 8]} />
                </mesh>
                {/* sock */}
                <mesh position={[0, -0.42 + sockH / 2, 0]} material={m.sock}>
                  <cylinderGeometry args={[0.066, 0.06, sockH, 8]} />
                </mesh>
                {/* shoe */}
                <group position={[0, -0.45, 0.055]}>
                  <mesh position={[0, 0, 0.02]} castShadow material={m.shoe}>
                    <boxGeometry args={[0.112, 0.085, 0.26]} />
                  </mesh>
                  <mesh position={[0, 0.015, 0.14]} material={m.shoe}>
                    <sphereGeometry args={[0.058, 8, 6]} />
                  </mesh>
                  <mesh position={[0, -0.05, 0.02]} material={m.sole}>
                    <boxGeometry args={[0.12, 0.028, 0.28]} />
                  </mesh>
                  {o.jersey === 'elite' && (
                    <mesh position={[0, 0.026, -0.02]} material={m.trim}>
                      <boxGeometry args={[0.08, 0.012, 0.12]} />
                    </mesh>
                  )}
                </group>
              </group>
            </group>
            <group ref={legR} position={[0.105, 0, 0]}>
              <mesh position={[0, -0.23, 0]} castShadow material={m.skin}>
                <capsuleGeometry args={[0.076, 0.3, 4, 8]} />
              </mesh>
              <mesh position={[0, -shortsSleeve / 2 + 0.025, 0]} castShadow material={m.shorts}>
                <cylinderGeometry args={[shortsRadius, shortsRadius * 0.94, shortsSleeve, 8]} />
              </mesh>
              {o.shortStyle !== 'tights' && (
                <mesh position={[0, -shortsSleeve + 0.04, 0]} material={m.shortsTrim}>
                  <cylinderGeometry args={[shortsRadius * 0.95, shortsRadius * 0.95, 0.028, 8]} />
                </mesh>
              )}
              <group ref={kneeR} position={[0, -0.46, 0]}>
                <mesh position={[0, -0.2, 0]} castShadow material={o.shortStyle === 'tights' ? m.shorts : m.skin}>
                  <capsuleGeometry args={[0.06, 0.28, 4, 8]} />
                </mesh>
                <mesh position={[0, -0.42 + sockH / 2, 0]} material={m.sock}>
                  <cylinderGeometry args={[0.066, 0.06, sockH, 8]} />
                </mesh>
                <group position={[0, -0.45, 0.055]}>
                  <mesh position={[0, 0, 0.02]} castShadow material={m.shoe}>
                    <boxGeometry args={[0.112, 0.085, 0.26]} />
                  </mesh>
                  <mesh position={[0, 0.015, 0.14]} material={m.shoe}>
                    <sphereGeometry args={[0.058, 8, 6]} />
                  </mesh>
                  <mesh position={[0, -0.05, 0.02]} material={m.sole}>
                    <boxGeometry args={[0.12, 0.028, 0.28]} />
                  </mesh>
                  {o.jersey === 'elite' && (
                    <mesh position={[0, 0.026, -0.02]} material={m.trim}>
                      <boxGeometry args={[0.08, 0.012, 0.12]} />
                    </mesh>
                  )}
                </group>
              </group>
            </group>
          </group>
        </group>
      </group>
    </group>
  );
}
