import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import type { RaceEngine, SimGhost } from '../race/raceEngine';
import {
  createGhostSprite,
  getRunnerPlaneGeometry,
  getPixelShadowGeometry,
  getPixelShadowTexture,
  type RunnerSpriteAnim,
  type RunnerView,
} from './pixelRunner';

function makeGhostLabelTexture(text: string, color: string): { tex: THREE.CanvasTexture; aspect: number } | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  const font = '800 34px "Pixelify Sans", Arial, sans-serif';
  ctx.font = font;
  const tw = Math.ceil(ctx.measureText(text).width);
  const h = 72;
  const w = Math.min(512, tw + 78);
  canvas.width = w;
  canvas.height = h;
  const c = canvas.getContext('2d');
  if (!c) return null;
  c.font = font;
  c.textBaseline = 'middle';
  // Square pixel tag: ink panel, coloured frame and a square marker.
  c.fillStyle = '#0A0E1E';
  c.fillRect(0, 0, w, h);
  c.fillStyle = '#07051A';
  c.fillRect(0, h - 6, w, 6);
  c.lineWidth = 6;
  c.strokeStyle = color;
  c.strokeRect(4, 4, w - 8, h - 8);
  c.fillStyle = color;
  c.fillRect(18, h / 2 - 9, 18, 18);
  c.fillStyle = '#F7EDD3';
  c.fillText(text, 46, h / 2 + 2);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  tex.anisotropy = 4;
  return { tex, aspect: w / h };
}

/** Translucent pixel hologram athlete that replays a ghost (PR / SB / WR). */
export function GhostRunner({ ghost, engine }: { ghost: SimGhost; engine: RaceEngine }) {
  const group = useRef<THREE.Group>(null);
  const billboard = useRef<THREE.Group>(null);

  const sprite = useMemo(() => createGhostSprite(ghost.color), [ghost.color]);
  useEffect(() => () => sprite.dispose(), [sprite]);

  const mat = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        map: sprite.texture,
        transparent: true,
        depthWrite: false,
        alphaTest: 0.02,
        toneMapped: false,
        side: THREE.DoubleSide,
      }),
    [sprite],
  );
  useEffect(() => () => mat.dispose(), [mat]);

  const glowMat = useMemo(() => {
    const tex = getPixelShadowTexture();
    return new THREE.MeshBasicMaterial({
      color: ghost.color,
      alphaMap: tex,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
      toneMapped: false,
    });
  }, [ghost.color]);
  useEffect(() => () => glowMat.dispose(), [glowMat]);

  const label = useMemo(() => makeGhostLabelTexture(ghost.label, ghost.color), [ghost.label, ghost.color]);
  useEffect(() => () => label?.tex.dispose(), [label]);

  const anim = useMemo<RunnerSpriteAnim>(
    () => ({
      stridePhase: 0,
      speed01: 1,
      celebrate: null,
      celebrateT: -1,
      idleT: 0,
      jumpT: -1,
      jumpDur: 0.36,
      fatigue: 0.05,
    }),
    [],
  );

  useFrame(({ clock, camera }) => {
    const g = group.current;
    if (!g) return;
    const phase = engine.phase;
    if (!ghost.enabled || ghost.samples.length < 2 || phase === 'COUNTDOWN' || phase === 'FINISHED') {
      g.visible = false;
      return;
    }
    g.visible = true;
    const course = engine.course;
    const pose = course.poseAt(ghost.s, ghost.lat);
    g.position.set(pose.x, pose.y, pose.z);
    const heading = Math.atan2(pose.tx, pose.tz);
    g.rotation.y = heading;

    // Run cycle in step with the clock; the card faces the camera and shows the
    // back when it runs away from the viewer.
    const p = clock.elapsedTime * 13.5 + ghost.time * 0.7;
    anim.stridePhase = p;
    anim.idleT = clock.elapsedTime;
    const dx = camera.position.x - pose.x;
    const dz = camera.position.z - pose.z;
    const front = Math.sin(heading) * dx + Math.cos(heading) * dz > 0;
    if (billboard.current) billboard.current.rotation.y = Math.atan2(dx, dz) - heading;
    sprite.draw(anim, (front ? 'front' : 'back') as RunnerView);
  });

  return (
    <group ref={group} visible={false}>
      {/* pixel ground glow */}
      <mesh geometry={getPixelShadowGeometry()} material={glowMat} position={[0, 0.035, 0]} scale={1.15} renderOrder={1} />
      <group ref={billboard}>
        <mesh geometry={getRunnerPlaneGeometry()} material={mat} frustumCulled={false} renderOrder={3} />
      </group>
      {label && (
        <sprite position={[0, 2.35, 0]} scale={[label.aspect * 0.26, 0.26, 1]}>
          <spriteMaterial map={label.tex} transparent depthWrite={false} toneMapped={false} />
        </sprite>
      )}
    </group>
  );
}
