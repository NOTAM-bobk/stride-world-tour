import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { makeBannerTexture } from './sceneTextures';

interface FinishArchProps {
  position: [number, number, number];
  rotationY?: number;
  width: number;
  height?: number;
  accent?: string;
  label?: string;
  sub?: string;
}

/** Start/finish gantry with a canvas-texture banner. Origin sits at the midpoint of the line. */
export function FinishArch({
  position,
  rotationY = 0,
  width,
  height = 4.2,
  accent = '#E8552F',
  label = 'FINISH',
  sub = 'ROAD TO OLYMPICS: WORLD TOUR',
}: FinishArchProps) {
  const texture = useMemo(() => makeBannerTexture(label, sub, accent), [label, sub, accent]);
  useEffect(() => () => texture?.dispose(), [texture]);
  const half = width / 2;
  const postR = 0.13;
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
        </group>
      ))}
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
