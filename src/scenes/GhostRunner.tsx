import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import type { RaceEngine, SimGhost } from '../race/raceEngine';

function makeGhostLabelTexture(text: string, color: string): { tex: THREE.CanvasTexture; aspect: number } | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  const font = '800 34px "Pixelify Sans", Arial, sans-serif';
  ctx.font = font;
  const tw = Math.ceil(ctx.measureText(text).width);
  const h = 72;
  const w = Math.min(512, tw + 76);
  canvas.width = w;
  canvas.height = h;
  const c = canvas.getContext('2d');
  if (!c) return null;
  c.font = font;
  c.textBaseline = 'middle';
  c.fillStyle = 'rgba(8,17,32,0.86)';
  const r = 16;
  c.beginPath();
  c.moveTo(r, 0);
  c.lineTo(w - r, 0);
  c.quadraticCurveTo(w, 0, w, r);
  c.lineTo(w, h - r);
  c.quadraticCurveTo(w, h, w - r, h);
  c.lineTo(r, h);
  c.quadraticCurveTo(0, h, 0, h - r);
  c.lineTo(0, r);
  c.quadraticCurveTo(0, 0, r, 0);
  c.closePath();
  c.fill();
  c.lineWidth = 5;
  c.strokeStyle = color;
  c.stroke();
  c.fillStyle = color;
  c.beginPath();
  c.arc(24, h / 2, 8, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = '#F7EDD3';
  c.fillText(text, 44, h / 2 + 2);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return { tex, aspect: w / h };
}

/** Translucent hologram athlete that replays a ghost (PR / SB / WR). */
export function GhostRunner({ ghost, engine }: { ghost: SimGhost; engine: RaceEngine }) {
  const group = useRef<THREE.Group>(null);
  const body = useRef<THREE.Group>(null);
  const armL = useRef<THREE.Group>(null);
  const armR = useRef<THREE.Group>(null);
  const legL = useRef<THREE.Group>(null);
  const legR = useRef<THREE.Group>(null);

  const mat = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        color: ghost.color,
        transparent: true,
        opacity: 0.36,
        depthWrite: false,
        toneMapped: false,
      }),
    [ghost.color],
  );
  const coreMat = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        color: ghost.color,
        transparent: true,
        opacity: 0.85,
        depthWrite: false,
        toneMapped: false,
      }),
    [ghost.color],
  );
  const label = useMemo(() => makeGhostLabelTexture(ghost.label, ghost.color), [ghost.label, ghost.color]);

  useEffect(() => {
    return () => {
      mat.dispose();
      coreMat.dispose();
      label?.tex.dispose();
    };
  }, [mat, coreMat, label]);

  useFrame(({ clock }) => {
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
    g.rotation.y = Math.atan2(pose.tx, pose.tz);

    const p = clock.elapsedTime * 13.5 + ghost.time * 0.7;
    const swing = Math.sin(p);
    if (armL.current) armL.current.rotation.x = swing * 0.9;
    if (armR.current) armR.current.rotation.x = -swing * 0.9;
    if (legL.current) legL.current.rotation.x = -swing * 0.8;
    if (legR.current) legR.current.rotation.x = swing * 0.8;
    if (body.current) body.current.position.y = Math.abs(Math.sin(p)) * 0.05;
  });

  return (
    <group ref={group} visible={false}>
      {/* ground glow */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.035, 0]}>
        <circleGeometry args={[0.6, 40]} />
        <meshBasicMaterial color={ghost.color} transparent opacity={0.2} depthWrite={false} toneMapped={false} />
      </mesh>
      <group ref={body}>
        {/* torso + head + hips */}
        <mesh position={[0, 1.32, 0]} material={mat}>
          <capsuleGeometry args={[0.185, 0.4, 8, 20]} />
        </mesh>
        <mesh position={[0, 1.74, 0]} material={mat}>
          <sphereGeometry args={[0.135, 24, 18]} />
        </mesh>
        <mesh position={[0, 0.96, 0]} scale={[1, 0.72, 0.78]} material={mat}>
          <sphereGeometry args={[0.15, 20, 14]} />
        </mesh>
        {/* glowing bib */}
        <mesh position={[0, 1.4, 0.165]} material={coreMat}>
          <boxGeometry args={[0.2, 0.15, 0.05]} />
        </mesh>
        {/* arms */}
        <group ref={armL} position={[-0.255, 1.52, 0]}>
          <mesh position={[0, -0.26, 0]} material={mat}>
            <capsuleGeometry args={[0.06, 0.42, 6, 14]} />
          </mesh>
        </group>
        <group ref={armR} position={[0.255, 1.52, 0]}>
          <mesh position={[0, -0.26, 0]} material={mat}>
            <capsuleGeometry args={[0.06, 0.42, 6, 14]} />
          </mesh>
        </group>
        {/* legs */}
        <group ref={legL} position={[-0.1, 0.95, 0]}>
          <mesh position={[0, -0.42, 0]} material={mat}>
            <capsuleGeometry args={[0.075, 0.68, 6, 14]} />
          </mesh>
        </group>
        <group ref={legR} position={[0.1, 0.95, 0]}>
          <mesh position={[0, -0.42, 0]} material={mat}>
            <capsuleGeometry args={[0.075, 0.68, 6, 14]} />
          </mesh>
        </group>
      </group>
      {label && (
        <sprite position={[0, 2.5, 0]} scale={[label.aspect * 0.26, 0.26, 1]}>
          <spriteMaterial map={label.tex} transparent depthWrite={false} toneMapped={false} />
        </sprite>
      )}
    </group>
  );
}
