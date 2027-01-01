import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { makeBannerTexture } from './sceneTextures';

interface FinishArchProps {
  position: [number, number, number];
  rotationY?: number;
  width: number;
  height?: number;
  accent?: string;
  label?: string;
  sub?: string;
  /** Returns true once a runner has crossed the line and broken the tape. */
  getTapeBroken?: () => boolean;
}

/** Height of the finish tape above the base of the arch. */
const TAPE_Y = 1.14;
/** Number of ribbon segments in each half of the tape. */
const TAPE_SEGMENTS = 10;

/**
 * Finish tape stretched across the line between the gantry posts. It sways
 * gently while the race is live, then snaps and hangs down in two fluttering
 * halves when the first runner breaks it.
 */
function FinishTape({ span, accent, getBroken }: { span: number; accent: string; getBroken?: () => boolean }) {
  const leftRef = useRef<THREE.Group>(null);
  const rightRef = useRef<THREE.Group>(null);
  const half = Math.max(0.4, span / 2);
  const segLen = half / TAPE_SEGMENTS;
  const segs = useMemo(
    () =>
      Array.from({ length: TAPE_SEGMENTS }, (_, i) => {
        const t = (i + 0.5) / TAPE_SEGMENTS;
        return { t, x: t * half, y: -0.2 * t * t, ang: Math.atan(0.4 * t) };
      }),
    [half],
  );
  const ribbonColor = (i: number) => (i % 2 === 0 ? '#F7EDD3' : accent);

  useFrame(({ clock }, delta) => {
    const L = leftRef.current;
    const R = rightRef.current;
    if (!L || !R) return;
    const t = clock.elapsedTime;
    const dt = Math.min(0.05, delta || 0.016);
    const broken = getBroken ? getBroken() : false;
    const cur = (L.userData.droop as number | undefined) ?? 0;
    const next = cur + ((broken ? 1 : 0) - cur) * (1 - Math.exp(-8 * dt));
    L.userData.droop = next;
    R.userData.droop = next;
    const idle = broken ? 0 : Math.sin(t * 2.2) * 0.03 + Math.sin(t * 4.9) * 0.012;
    if (next < 0.001) {
      L.rotation.z = idle;
      R.rotation.z = -idle;
      return;
    }
    const droop = next * 1.3 + Math.sin(t * 8.5) * 0.06 * next;
    const flutter = Math.sin(t * 6.3 + 0.8) * 0.07 * next;
    L.rotation.z = -droop + flutter;
    R.rotation.z = droop - flutter;
  });

  const halfRibbon = (sign: 1 | -1, ref: React.MutableRefObject<THREE.Group | null>) => (
    <group ref={ref} position={[sign * half, TAPE_Y, 0]}>
      {segs.map((s, i) => (
        <mesh key={i} position={[sign * s.x, s.y, 0]} rotation={[0, 0, sign > 0 ? -s.ang : s.ang]}>
          <boxGeometry args={[segLen * 1.04, 0.13, 0.028]} />
          <meshStandardMaterial color={ribbonColor(i)} roughness={0.55} />
        </mesh>
      ))}
    </group>
  );

  return (
    <group>
      {halfRibbon(-1, leftRef)}
      {halfRibbon(1, rightRef)}
    </group>
  );
}

/** Start/finish gantry with a canvas-texture banner and a breakable finish tape. Origin sits at the midpoint of the line. */
export function FinishArch({
  position,
  rotationY = 0,
  width,
  height = 4.2,
  accent = '#E8552F',
  label = 'FINISH',
  sub = 'ROAD TO OLYMPICS: WORLD TOUR',
  getTapeBroken,
}: FinishArchProps) {
  const texture = useMemo(() => makeBannerTexture(label, sub, accent), [label, sub, accent]);
  useEffect(() => () => texture?.dispose(), [texture]);
  const half = width / 2;
  const postR = 0.13;
  const tapeSpan = width - postR * 2 - 0.06;
  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      {/* posts */}
      {[-half, half].map((x, i) => (
        <group key={i} position={[x, 0, 0]}>
          <mesh position={[0, height / 2, 0]} castShadow>
            <cylinderGeometry args={[postR, postR, height, 22]} />
            <meshStandardMaterial color="#F7EDD3" roughness={0.5} />
          </mesh>
          <mesh position={[0, height / 2, 0]}>
            <cylinderGeometry args={[postR + 0.012, postR + 0.012, height * 0.3, 22]} />
            <meshStandardMaterial color={accent} roughness={0.5} />
          </mesh>
          <mesh position={[0, 0.16, 0]}>
            <cylinderGeometry args={[postR + 0.16, postR + 0.22, 0.32, 24]} />
            <meshStandardMaterial color="#1E1712" roughness={0.7} />
          </mesh>
          {/* tape mount on the inside of the post */}
          <mesh position={[-Math.sign(x) * (postR + 0.03), TAPE_Y, 0]}>
            <boxGeometry args={[0.07, 0.24, 0.12]} />
            <meshStandardMaterial color="#1E1712" roughness={0.6} />
          </mesh>
        </group>
      ))}
      {/* finish tape across the line */}
      <FinishTape span={tapeSpan} accent={accent} getBroken={getTapeBroken} />
      {/* banner */}
      <group position={[0, height - 0.28, 0]}>
        <mesh castShadow>
          <boxGeometry args={[width + 0.35, 0.72, 0.16]} />
          <meshStandardMaterial color="#1E1712" roughness={0.6} />
        </mesh>
        {texture && (
          <>
            <mesh position={[0, 0, 0.085]}>
              <planeGeometry args={[width + 0.25, 0.64]} />
              <meshBasicMaterial map={texture} toneMapped={false} />
            </mesh>
            <mesh position={[0, 0, -0.085]} rotation={[0, Math.PI, 0]}>
              <planeGeometry args={[width + 0.25, 0.64]} />
              <meshBasicMaterial map={texture} toneMapped={false} />
            </mesh>
          </>
        )}
      </group>
    </group>
  );
}
