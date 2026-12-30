import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import type { Weather } from '../types';
import { clamp, mulberry32 } from '../utils/hash';
import { CLOUDINESS } from '../simulation/racePhysics';

const OVERCAST_SKY = new THREE.Color('#4E5A69');
const RAIN_SKY = new THREE.Color('#333C49');
const OVERCAST_FOG = new THREE.Color('#8B97A6');
const RAIN_FOG = new THREE.Color('#677382');
const CLOUD_LIGHT = new THREE.Color('#97A3B1');
const CLOUD_DARK = new THREE.Color('#5C6877');

const RAIN_COUNT = 900;
const RAIN_BOX = { halfX: 15, height: 17, halfZ: 15 };

interface WeatherFXProps {
  weather: Weather;
  /** Live weather from the race engine (clouds build and rain starts mid-race). */
  getWeather?: () => Weather;
  baseFogColor: string;
  baseFogDensity: number;
  baseBackground: string;
}

/**
 * Seasonal weather layer for outdoor races. Cloud cover slowly builds over the
 * race, darkening the sky and thickening the fog, while rain falls once the
 * rain value rises. The base sky, fog and clouds stay untouched for indoor meets.
 */
export function WeatherFX({ weather, getWeather, baseFogColor, baseFogDensity, baseBackground }: WeatherFXProps) {
  const { scene, camera } = useThree();
  const cloudGroup = useRef<THREE.Group>(null);
  const rainLines = useRef<THREE.LineSegments>(null);

  const baseFog = useMemo(() => new THREE.Color(baseFogColor), [baseFogColor]);
  const baseBg = useMemo(() => new THREE.Color(baseBackground), [baseBackground]);
  const overcastFog = useMemo(() => OVERCAST_FOG.clone(), []);

  const cloudGeo = useMemo(() => new THREE.SphereGeometry(1, 10, 8), []);
  const cloudSpots = useMemo(() => {
    const rng = mulberry32(7711);
    return Array.from({ length: 12 }, (_, i) => ({
      pos: [(-1 + (i % 4) * 0.66) * 150 + (rng() - 0.5) * 40, 58 + rng() * 26, (Math.floor(i / 4) - 1) * 160 + (rng() - 0.5) * 50] as [
        number,
        number,
        number,
      ],
      scale: [52 + rng() * 44, 13 + rng() * 9, 34 + rng() * 26] as [number, number, number],
    }));
  }, []);
  const cloudMats = useMemo(
    () =>
      cloudSpots.map(
        () =>
          new THREE.MeshBasicMaterial({
            color: '#8794A4',
            transparent: true,
            opacity: 0,
            depthWrite: false,
            fog: false,
          }),
      ),
    [cloudSpots],
  );

  const rainDrops = useMemo(() => {
    const rng = mulberry32(4219);
    return Array.from({ length: RAIN_COUNT }, () => ({
      x: (rng() * 2 - 1) * RAIN_BOX.halfX,
      y: rng() * RAIN_BOX.height,
      z: (rng() * 2 - 1) * RAIN_BOX.halfZ,
      len: 0.45 + rng() * 0.55,
      speed: 19 + rng() * 8,
    }));
  }, []);
  const rainPositions = useMemo(() => new Float32Array(RAIN_COUNT * 6), []);
  const rainMat = useMemo(
    () =>
      new THREE.LineBasicMaterial({
        color: '#D6ECFF',
        transparent: true,
        opacity: 0,
        depthWrite: false,
        toneMapped: false,
      }),
    [],
  );

  useEffect(() => {
    return () => {
      cloudGeo.dispose();
      cloudMats.forEach((m) => m.dispose());
      rainMat.dispose();
    };
  }, [cloudGeo, cloudMats, rainMat]);

  useFrame((_, delta) => {
    const dt = Math.min(0.05, delta || 0.016);
    const w = getWeather ? getWeather() : weather;
    const cloud = clamp(typeof w.cloud === 'number' ? w.cloud : (CLOUDINESS[w.kind] ?? 0), 0, 1);
    const rain = clamp(w.rain, 0, 1);

    const fog = scene.fog as THREE.FogExp2 | null;
    if (fog && 'color' in fog) {
      fog.color.copy(baseFog).lerp(overcastFog, clamp(cloud * 0.9, 0, 1)).lerp(RAIN_FOG, clamp(rain * 0.8, 0, 1));
      fog.density = baseFogDensity * (1 + cloud * 1.15 + rain * 1.3);
    }
    const bg = scene.background;
    if (bg instanceof THREE.Color) {
      bg.copy(baseBg).lerp(OVERCAST_SKY, clamp(cloud * 0.92, 0, 1)).lerp(RAIN_SKY, clamp(rain * 0.9, 0, 1));
    }

    // Drifting grey cloud deck that grows and darkens with cloud cover.
    if (cloudGroup.current) {
      const vis = clamp((cloud - 0.12) / 0.5, 0, 1);
      cloudGroup.current.visible = vis > 0.01;
      cloudGroup.current.rotation.y += dt * 0.006;
      cloudGroup.current.position.x = Math.sin(cloudGroup.current.rotation.y * 2) * 12;
      const cloudShade = clamp((cloud - 0.18) / 0.7, 0, 1) * 0.65 + rain * 0.45;
      for (const m of cloudMats) {
        m.opacity = vis * 0.66;
        m.color.copy(CLOUD_LIGHT).lerp(CLOUD_DARK, clamp(cloudShade, 0, 1));
      }
    }

    // Falling rain around the camera: starts light, then thickens as rain rises.
    const rainAmount = clamp((rain - 0.04) / 0.45, 0, 1);
    if (rainLines.current) {
      rainLines.current.visible = rainAmount > 0.015;
      rainMat.opacity = rainAmount * 0.62;
      if (rainAmount > 0.015) {
        const cx = camera.position.x;
        const cz = camera.position.z;
        const cy = Math.max(0, camera.position.y - 3);
        const wind = w.wind === 'HEAD' ? -4.5 : w.wind === 'TAIL' ? 3.5 : w.wind === 'CROSS' ? 6 : 1.5;
        for (let i = 0; i < RAIN_COUNT; i++) {
          const d = rainDrops[i];
          d.y -= d.speed * dt;
          d.x += wind * dt;
          if (d.y < 0) {
            d.y += RAIN_BOX.height;
          }
          if (d.x > RAIN_BOX.halfX) d.x -= RAIN_BOX.halfX * 2;
          if (d.x < -RAIN_BOX.halfX) d.x += RAIN_BOX.halfX * 2;
          const x = cx + d.x;
          const y = cy + d.y;
          const z = cz + d.z;
          const o = i * 6;
          rainPositions[o] = x;
          rainPositions[o + 1] = y;
          rainPositions[o + 2] = z;
          rainPositions[o + 3] = x - wind * 0.03;
          rainPositions[o + 4] = y + d.len;
          rainPositions[o + 5] = z;
        }
        const attr = rainLines.current.geometry.getAttribute('position') as THREE.BufferAttribute;
        attr.needsUpdate = true;
      }
    }
  });

  return (
    <>
      <group ref={cloudGroup} visible={false}>
        {cloudSpots.map((c, i) => (
          <mesh key={i} position={c.pos} scale={c.scale} geometry={cloudGeo} material={cloudMats[i]} />
        ))}
      </group>
      <lineSegments ref={rainLines} frustumCulled={false} visible={false} renderOrder={5}>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[rainPositions, 3]} />
        </bufferGeometry>
        <primitive object={rainMat} attach="material" />
      </lineSegments>
    </>
  );
}
