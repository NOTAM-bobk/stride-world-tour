import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import type { CelebrationId, FinishMood, GearLoadout, HairStyle } from '../types';
import { getOutfitVisuals, type OutfitVisuals } from '../data/gear';
import { clamp } from '../utils/hash';
import {
  RunnerSprite,
  getRunnerPlaneGeometry,
  getPixelShadowGeometry,
  getPixelShadowTexture,
  type RunnerSpriteAnim,
  type RunnerView,
} from './pixelRunner';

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

/** Animation state shared by the pixel runner, the viewers and the ghost runner. */
export type RunnerAnim = RunnerSpriteAnim;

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

/* ----------------------------- Pixel runner ----------------------------- */

const _wp = new THREE.Vector3();
const _parentQ = new THREE.Quaternion();
const _invQ = new THREE.Quaternion();
const _yawQ = new THREE.Quaternion();
const _fwd = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);

interface RunnerModelProps {
  look: RunnerLook;
  getAnim: () => RunnerAnim;
  hideBody?: boolean;
}

/**
 * Pixel-art arcade runner: a camera-facing sprite card that swaps between its
 * front and back view (chase camera sees the back and bib number, the athlete
 * viewer and celebrations show the face) and keeps a chunky pixel shadow on the
 * ground while jumping.
 */
export function RunnerModel({ look, getAnim, hideBody }: RunnerModelProps) {
  const root = useRef<THREE.Group>(null);
  const billboard = useRef<THREE.Group>(null);
  const shadow = useRef<THREE.Mesh>(null);

  const sprite = useMemo(() => new RunnerSprite(look), [look]);
  useEffect(() => () => sprite.dispose(), [sprite]);

  const material = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        map: sprite.texture,
        alphaTest: 0.5,
        toneMapped: false,
        side: THREE.DoubleSide,
      }),
    [sprite],
  );
  useEffect(() => () => material.dispose(), [material]);

  const shadowMat = useMemo(() => {
    const tex = getPixelShadowTexture();
    return new THREE.MeshBasicMaterial({
      color: '#07051A',
      alphaMap: tex,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
      toneMapped: false,
    });
  }, []);
  useEffect(() => () => shadowMat.dispose(), [shadowMat]);

  const scaleX = 0.95 + clamp(look.build, 0, 2) * 0.06;
  const scaleY = 0.94 + clamp(look.height, 0, 2) * 0.055;
  const shadowBase = 0.92 + clamp(look.build, 0, 2) * 0.05;

  useFrame((state) => {
    const g = root.current;
    if (!g) return;
    g.visible = !hideBody;
    if (hideBody) return;
    const anim = getAnim();

    // Stand the sprite card up toward the camera and pick the view it shows.
    const parent = g.parent;
    if (parent && billboard.current) {
      g.getWorldPosition(_wp);
      const cam = state.camera.position;
      const dx = cam.x - _wp.x;
      const dz = cam.z - _wp.z;
      parent.getWorldQuaternion(_parentQ);
      _fwd.set(0, 0, 1).applyQuaternion(_parentQ);
      const front = _fwd.x * dx + _fwd.z * dz > 0;
      _invQ.copy(_parentQ).invert();
      _yawQ.setFromAxisAngle(_up, Math.atan2(dx, dz));
      billboard.current.quaternion.copy(_invQ).multiply(_yawQ);
      sprite.draw(anim, (front ? 'front' : 'back') as RunnerView);
    }

    // Ground shadow stays on the floor and shrinks while the runner is in the air.
    const sh = shadow.current;
    if (sh) {
      const jumpY =
        anim.jumpT >= 0 ? Math.sin(clamp(anim.jumpT / Math.max(0.01, anim.jumpDur), 0, 1) * Math.PI) * 0.5 : 0;
      sh.position.y = 0.03 - jumpY;
      sh.scale.setScalar(shadowBase * (1 - jumpY * 0.65));
    }
  });

  return (
    <group ref={root}>
      <group ref={billboard} scale={[scaleX, scaleY, 1]}>
        <mesh geometry={getRunnerPlaneGeometry()} material={material} frustumCulled={false} />
      </group>
      <mesh ref={shadow} geometry={getPixelShadowGeometry()} material={shadowMat} renderOrder={1} />
    </group>
  );
}
