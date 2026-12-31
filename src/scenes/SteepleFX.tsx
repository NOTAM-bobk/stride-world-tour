import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import type { RaceEngine } from '../race/raceEngine';
import { clamp } from '../utils/hash';

/** Must match the ideal takeoff distance in RaceEngine.tryPlayerJump (4.2 m before the barrier). */
const TAKEOFF_GAP = 4.2;
const MAX_PARTICLES = 180;
const RING_VISIBLE_FROM = 24;

const COLOR_APPROACH = 0x46d4f5;
const COLOR_PERFECT = 0xffc53d;
const COLOR_LATE = 0xe8552f;

function makeDropletTexture(): THREE.Texture | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 32;
  canvas.height = 32;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  const g = ctx.createRadialGradient(16, 16, 1, 16, 16, 15);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.45, 'rgba(214,244,255,0.85)');
  g.addColorStop(1, 'rgba(160,220,255,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(16, 16, 16, 0, Math.PI * 2);
  ctx.fill();
  return new THREE.CanvasTexture(canvas);
}

/**
 * Steeplechase presentation:
 * - a timing ring on the track at each barrier's takeoff point. It turns gold inside the
 *   perfect window, red when the window is gone, and a pulse ring contracts toward it;
 * - a water splash (droplet burst + foam ring) when a runner lands in the water pit.
 */
export function SteepleFX({ engine }: { engine: RaceEngine }) {
  const course = engine.course;
  const ringGroup = useRef<THREE.Group>(null);
  const baseRingMat = useRef<THREE.MeshBasicMaterial>(null);
  const pulseRing = useRef<THREE.Mesh>(null);
  const pulseRingMat = useRef<THREE.MeshBasicMaterial>(null);
  const zoneDisc = useRef<THREE.Mesh>(null);
  const zoneDiscMat = useRef<THREE.MeshBasicMaterial>(null);

  const points = useRef<THREE.Points>(null);
  const foam = useRef<THREE.Mesh>(null);
  const foamMat = useRef<THREE.MeshBasicMaterial>(null);
  const foamT = useRef(1);

  const positions = useMemo(() => {
    const arr = new Float32Array(MAX_PARTICLES * 3);
    for (let i = 0; i < MAX_PARTICLES; i++) arr[i * 3 + 1] = -50;
    return arr;
  }, []);
  const splash = useMemo(
    () => ({
      vel: new Float32Array(MAX_PARTICLES * 3),
      life: new Float32Array(MAX_PARTICLES),
    }),
    [],
  );
  const cursor = useRef(0);
  const rngState = useRef(97531);
  const sprayTex = useMemo(() => makeDropletTexture(), []);
  const pointMat = useMemo(
    () =>
      new THREE.PointsMaterial({
        map: sprayTex ?? undefined,
        color: '#E9FAFF',
        size: 0.34,
        transparent: true,
        opacity: 0.95,
        depthWrite: false,
        sizeAttenuation: true,
        toneMapped: false,
        blending: THREE.AdditiveBlending,
      }),
    [sprayTex],
  );

  useEffect(
    () => () => {
      pointMat.dispose();
      sprayTex?.dispose();
    },
    [pointMat, sprayTex],
  );

  useFrame(({ clock }, delta) => {
    const dt = Math.min(0.05, delta || 0.016);
    const time = clock.elapsedTime;
    const p = engine.player;
    const barriers = course.barriers;

    /* ---------------- Timing ring ahead of the next barrier ---------------- */
    const g = ringGroup.current;
    if (g) {
      const b = barriers[p.nextBarrier];
      const dist = b ? b.s - p.s : Infinity;
      const show =
        !!b &&
        !p.finished &&
        (engine.phase === 'RACING' || engine.phase === 'PHOTO_FINISH') &&
        dist > -0.6 &&
        dist < RING_VISIBLE_FROM;
      g.visible = show;
      if (show && b) {
        const pose = course.poseAt(b.s - TAKEOFF_GAP, clamp(p.lat, course.latMin, course.latMax));
        g.position.set(pose.x, pose.y + 0.06, pose.z);
        const halfWindow = engine.perfectJumpWindow();
        const err = dist - TAKEOFF_GAP; // 0 at the ideal takeoff point
        const inWindow = Math.abs(err) <= halfWindow;
        const late = err < -halfWindow;
        const approach = clamp((RING_VISIBLE_FROM - 2 - dist) / (RING_VISIBLE_FROM - 2 - TAKEOFF_GAP), 0, 1);
        const hex = inWindow ? COLOR_PERFECT : late ? COLOR_LATE : COLOR_APPROACH;

        if (baseRingMat.current) {
          baseRingMat.current.color.setHex(hex);
          baseRingMat.current.opacity = clamp((RING_VISIBLE_FROM - dist) / 4, 0.45, 1);
        }
        if (pulseRing.current && pulseRingMat.current) {
          // Contracting pulse ring: shrinks onto the takeoff ring as the runner closes in.
          const shrink = 1 + (1 - approach) * 2.1;
          pulseRing.current.scale.setScalar(inWindow ? 1 + Math.sin(time * 18) * 0.07 : shrink);
          pulseRingMat.current.color.setHex(hex);
          pulseRingMat.current.opacity = inWindow ? 1 : clamp(0.3 + approach * 0.6, 0, 0.9);
        }
        if (zoneDisc.current && zoneDiscMat.current) {
          zoneDisc.current.scale.setScalar(inWindow ? 1 + Math.sin(time * 18) * 0.05 : 0.92);
          zoneDiscMat.current.color.setHex(hex);
          zoneDiscMat.current.opacity = inWindow ? 0.36 : 0.1;
        }
      }
    }

    /* ---------------- Water splash bursts ---------------- */
    const rnd = (): number => {
      rngState.current = (rngState.current * 16807) % 2147483647;
      return rngState.current / 2147483647;
    };
    while (engine.fx.length) {
      const ev = engine.fx.shift();
      if (!ev || ev.kind !== 'splash') continue;
      const base = course.poseAt(clamp(ev.s, 0, course.totalMeters), clamp(ev.lat, course.latMin, course.latMax));
      const n = Math.min(ev.count, MAX_PARTICLES);
      for (let k = 0; k < n; k++) {
        const i = cursor.current;
        cursor.current = (cursor.current + 1) % MAX_PARTICLES;
        const j = i * 3;
        const along = (rnd() - 0.5) * 1.5;
        const across = (rnd() - 0.5) * 2.0;
        positions[j] = base.x + base.tx * along + base.nx * across;
        positions[j + 1] = 0.08 + rnd() * 0.14;
        positions[j + 2] = base.z + base.tz * along + base.nz * across;
        const up = 2.9 + rnd() * 2.5;
        const out = (rnd() - 0.5) * 2.6;
        const fwd = 0.5 + rnd() * 1.6;
        splash.vel[j] = base.tx * fwd + base.nx * out;
        splash.vel[j + 1] = up;
        splash.vel[j + 2] = base.tz * fwd + base.nz * out;
        splash.life[i] = 0.5 + rnd() * 0.5;
      }
      if (foam.current && foamMat.current) {
        foam.current.position.set(base.x, 0.1, base.z);
        foam.current.scale.setScalar(0.6);
        foamT.current = 0;
        foamMat.current.opacity = 0.95;
      }
    }

    for (let i = 0; i < MAX_PARTICLES; i++) {
      if (splash.life[i] <= 0) continue;
      const j = i * 3;
      splash.life[i] -= dt;
      if (splash.life[i] <= 0) {
        positions[j + 1] = -50;
        continue;
      }
      splash.vel[j + 1] -= 9.5 * dt;
      positions[j] += splash.vel[j] * dt;
      positions[j + 1] += splash.vel[j + 1] * dt;
      positions[j + 2] += splash.vel[j + 2] * dt;
      if (positions[j + 1] < 0.05) {
        positions[j + 1] = -50;
        splash.life[i] = 0;
      }
    }
    const geo = points.current?.geometry;
    if (geo) {
      (geo.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
    }

    if (foam.current && foamMat.current && foamT.current < 1) {
      foamT.current = Math.min(1, foamT.current + dt / 0.45);
      foam.current.scale.setScalar(0.6 + foamT.current * 2.6);
      foamMat.current.opacity = 0.95 * (1 - foamT.current);
    }
  });

  return (
    <group>
      {/* Jump timing ring at the takeoff point of the next barrier */}
      <group ref={ringGroup} visible={false}>
        <mesh rotation={[-Math.PI / 2, 0, 0]} renderOrder={3}>
          <ringGeometry args={[1.0, 1.16, 64]} />
          <meshBasicMaterial
            ref={baseRingMat}
            color="#45D6C4"
            transparent
            opacity={0.8}
            depthWrite={false}
            toneMapped={false}
            side={THREE.DoubleSide}
          />
        </mesh>
        <mesh ref={pulseRing} rotation={[-Math.PI / 2, 0, 0]} renderOrder={3}>
          <ringGeometry args={[0.9, 1.02, 64]} />
          <meshBasicMaterial
            ref={pulseRingMat}
            color="#45D6C4"
            transparent
            opacity={0.5}
            depthWrite={false}
            toneMapped={false}
            side={THREE.DoubleSide}
          />
        </mesh>
        <mesh ref={zoneDisc} rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.004, 0]} renderOrder={2}>
          <circleGeometry args={[0.98, 48]} />
          <meshBasicMaterial
            ref={zoneDiscMat}
            color="#FFC53D"
            transparent
            opacity={0.1}
            depthWrite={false}
            toneMapped={false}
            side={THREE.DoubleSide}
          />
        </mesh>
      </group>

      {/* Water-pit spray droplets */}
      <points ref={points} frustumCulled={false} renderOrder={4}>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[positions, 3]} />
        </bufferGeometry>
        <primitive object={pointMat} attach="material" />
      </points>

      {/* Expanding foam ring on impact with the water */}
      <mesh ref={foam} rotation={[-Math.PI / 2, 0, 0]} position={[0, -50, 0]} renderOrder={3}>
        <ringGeometry args={[0.52, 0.86, 40]} />
        <meshBasicMaterial
          ref={foamMat}
          color="#DDF6FF"
          transparent
          opacity={0}
          depthWrite={false}
          toneMapped={false}
          side={THREE.DoubleSide}
          blending={THREE.AdditiveBlending}
        />
      </mesh>
    </group>
  );
}
