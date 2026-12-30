import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import type { RaceSetup, Weather } from '../types';
import { clamp } from '../utils/hash';
import { CLOUDINESS } from '../simulation/racePhysics';

/** Live cloud cover 0..1 for an optional weather getter. */
function liveCloud(w?: Weather): number {
  if (!w) return 0;
  return clamp(w.cloud ?? CLOUDINESS[w.kind] ?? 0, 0, 1);
}

const SKY_OVERCAST = {
  top: new THREE.Color('#4B5766'),
  horizon: new THREE.Color('#8A96A5'),
  bottom: new THREE.Color('#6C7887'),
};
const SKY_RAIN = {
  top: new THREE.Color('#343E4B'),
  horizon: new THREE.Color('#707C8A'),
  bottom: new THREE.Color('#56616F'),
};

export type LightingMode = RaceSetup['modeLighting'];

export interface LightingPreset {
  top: string;
  horizon: string;
  bottom: string;
  sun: string;
  sunPos: [number, number, number];
  hemiSky: string;
  hemiGround: string;
  hemiIntensity: number;
  dirColor: string;
  dirIntensity: number;
  dirPos: [number, number, number];
  fogColor: string;
  showSun: boolean;
}

export const LIGHTING_PRESETS: Record<LightingMode, LightingPreset> = {
  DAY: {
    top: '#1F6ED4',
    horizon: '#B9E4FF',
    bottom: '#7FB7D9',
    sun: '#FFF6D8',
    sunPos: [160, 260, 140],
    hemiSky: '#D6ECFF',
    hemiGround: '#3E6B45',
    hemiIntensity: 0.95,
    dirColor: '#FFF3DC',
    dirIntensity: 2.1,
    dirPos: [70, 95, 45],
    fogColor: '#B9E4FF',
    showSun: true,
  },
  DUSK: {
    top: '#3A2B6E',
    horizon: '#FF9E6D',
    bottom: '#8A4E64',
    sun: '#FFD48A',
    sunPos: [-140, 60, -160],
    hemiSky: '#FFC8A8',
    hemiGround: '#3A3150',
    hemiIntensity: 0.8,
    dirColor: '#FFB777',
    dirIntensity: 2.0,
    dirPos: [-80, 34, 55],
    fogColor: '#F29B7E',
    showSun: true,
  },
  TWILIGHT: {
    top: '#16255F',
    horizon: '#E98CA6',
    bottom: '#3D3566',
    sun: '#FFE2C8',
    sunPos: [40, 46, -180],
    hemiSky: '#A8BCFF',
    hemiGround: '#2B2F56',
    hemiIntensity: 0.85,
    dirColor: '#FFD9C4',
    dirIntensity: 1.9,
    dirPos: [40, 36, -80],
    fogColor: '#C98FA8',
    showSun: true,
  },
  NIGHT: {
    top: '#050D1C',
    horizon: '#122A4F',
    bottom: '#0B1424',
    sun: '#F4F8FF',
    sunPos: [60, 200, 80],
    hemiSky: '#A9C7FF',
    hemiGround: '#152033',
    hemiIntensity: 0.95,
    dirColor: '#EAF2FF',
    dirIntensity: 1.9,
    dirPos: [30, 80, 25],
    fogColor: '#0B1424',
    showSun: false,
  },
};

const SKY_VERT = /* glsl */ `
  varying vec3 vDir;
  void main() {
    vDir = position;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const SKY_FRAG = /* glsl */ `
  uniform vec3 topColor;
  uniform vec3 horizonColor;
  uniform vec3 bottomColor;
  varying vec3 vDir;
  void main() {
    float h = normalize(vDir).y;
    vec3 col;
    if (h > 0.0) {
      col = mix(horizonColor, topColor, pow(h, 0.55));
    } else {
      col = mix(horizonColor, bottomColor, pow(-h, 0.5));
    }
    gl_FragColor = vec4(col, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export function SkyDome({ preset, getWeather }: { preset: LightingPreset; getWeather?: () => Weather }) {
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
        uniforms: {
          topColor: { value: new THREE.Color(preset.top) },
          horizonColor: { value: new THREE.Color(preset.horizon) },
          bottomColor: { value: new THREE.Color(preset.bottom) },
        },
        vertexShader: SKY_VERT,
        fragmentShader: SKY_FRAG,
      }),
    [preset],
  );
  const base = useMemo(
    () => ({
      top: new THREE.Color(preset.top),
      horizon: new THREE.Color(preset.horizon),
      bottom: new THREE.Color(preset.bottom),
    }),
    [preset],
  );

  useFrame(() => {
    const w = getWeather?.();
    const cloud = liveCloud(w);
    const rain = w ? clamp(w.rain, 0, 1) : 0;
    const grey = clamp(cloud * 0.9, 0, 1);
    const wet = clamp(rain * 0.85, 0, 1);
    const u = material.uniforms;
    u.topColor.value.copy(base.top).lerp(SKY_OVERCAST.top, grey).lerp(SKY_RAIN.top, wet);
    u.horizonColor.value.copy(base.horizon).lerp(SKY_OVERCAST.horizon, grey).lerp(SKY_RAIN.horizon, wet);
    u.bottomColor.value.copy(base.bottom).lerp(SKY_OVERCAST.bottom, grey).lerp(SKY_RAIN.bottom, wet);
  });

  useEffect(() => () => material.dispose(), [material]);

  return (
    <mesh material={material} renderOrder={-10} frustumCulled={false}>
      <sphereGeometry args={[480, 32, 20]} />
    </mesh>
  );
}

export function SunDisc({ preset, getWeather }: { preset: LightingPreset; getWeather?: () => Weather }) {
  const pos = useMemo(() => {
    const v = new THREE.Vector3(...preset.sunPos).normalize().multiplyScalar(430);
    return [v.x, v.y, v.z] as [number, number, number];
  }, [preset]);
  const group = useRef<THREE.Group>(null);
  const mats = useMemo(
    () => [
      new THREE.MeshBasicMaterial({ color: preset.sun, fog: false, toneMapped: false, transparent: true, opacity: 1 }),
      new THREE.MeshBasicMaterial({ color: preset.sun, fog: false, toneMapped: false, transparent: true, opacity: 0.18 }),
      new THREE.MeshBasicMaterial({ color: preset.sun, fog: false, toneMapped: false, transparent: true, opacity: 0.07 }),
    ],
    [preset],
  );
  useEffect(() => () => mats.forEach((m) => m.dispose()), [mats]);
  useFrame(() => {
    const w = getWeather?.();
    const fade = w ? clamp(1 - liveCloud(w) * 1.6 - clamp(w.rain, 0, 1) * 0.5, 0, 1) : 1;
    mats[0].opacity = fade;
    mats[1].opacity = 0.18 * fade;
    mats[2].opacity = 0.07 * fade;
    if (group.current) group.current.visible = fade > 0.01;
  });
  return (
    <group ref={group} position={pos}>
      <mesh material={mats[0]}>
        <sphereGeometry args={[24, 24, 16]} />
      </mesh>
      <mesh material={mats[1]}>
        <sphereGeometry args={[46, 24, 16]} />
      </mesh>
      <mesh material={mats[2]}>
        <sphereGeometry args={[84, 24, 16]} />
      </mesh>
    </group>
  );
}

const CLOUD_SPOTS: { pos: [number, number, number]; scale: [number, number, number] }[] = [
  { pos: [-140, 96, -210], scale: [34, 7, 16] },
  { pos: [-96, 100, -214], scale: [22, 6, 12] },
  { pos: [120, 86, -230], scale: [40, 8, 18] },
  { pos: [160, 90, -210], scale: [24, 6, 13] },
  { pos: [-40, 110, 230], scale: [38, 8, 16] },
  { pos: [10, 114, 236], scale: [24, 6, 12] },
  { pos: [190, 104, 90], scale: [30, 7, 15] },
  { pos: [-210, 108, 60], scale: [32, 8, 15] },
];

export function Clouds({ tint = '#FFFFFF', getWeather }: { tint?: string; getWeather?: () => Weather }) {
  const mats = useMemo(
    () => CLOUD_SPOTS.map(() => new THREE.MeshBasicMaterial({ color: tint, transparent: true, opacity: 0.82, fog: false })),
    [tint],
  );
  const base = useMemo(() => new THREE.Color(tint), [tint]);
  const grey = useMemo(() => new THREE.Color('#77828F'), []);
  useEffect(() => () => mats.forEach((m) => m.dispose()), [mats]);
  useFrame(() => {
    const w = getWeather?.();
    const cloud = liveCloud(w);
    const shade = clamp((cloud - 0.12) / 0.6, 0, 1);
    for (const m of mats) {
      m.color.copy(base).lerp(grey, shade);
      m.opacity = 0.82 * (1 - cloud * 0.45);
    }
  });
  return (
    <group>
      {CLOUD_SPOTS.map((c, i) => (
        <mesh key={i} position={c.pos} scale={c.scale} material={mats[i]}>
          <sphereGeometry args={[1, 12, 8]} />
        </mesh>
      ))}
    </group>
  );
}

interface SceneLightsProps {
  lighting: LightingMode;
  shadowRadius?: number;
  showSky?: boolean;
  /** Live weather from the race engine; clouds and rain dim the sky and lights. */
  getWeather?: () => Weather;
}

export function SceneLights({ lighting, shadowRadius = 110, showSky = true, getWeather }: SceneLightsProps) {
  const preset = LIGHTING_PRESETS[lighting];
  const hemiRef = useRef<THREE.HemisphereLight>(null);
  const ambRef = useRef<THREE.AmbientLight>(null);
  const dirRef = useRef<THREE.DirectionalLight>(null);
  useFrame(() => {
    const w = getWeather?.();
    if (!w) return;
    const cloud = liveCloud(w);
    const rain = clamp(w.rain, 0, 1);
    const dim = clamp(1 - cloud * 0.22 - rain * 0.16, 0.55, 1);
    if (hemiRef.current) hemiRef.current.intensity = preset.hemiIntensity * dim;
    if (ambRef.current) ambRef.current.intensity = 0.22 * (0.75 + 0.25 * dim);
    if (dirRef.current) dirRef.current.intensity = preset.dirIntensity * dim;
  });
  return (
    <>
      {showSky && <SkyDome preset={preset} getWeather={getWeather} />}
      {preset.showSun && <SunDisc preset={preset} getWeather={getWeather} />}
      <hemisphereLight ref={hemiRef} args={[preset.hemiSky, preset.hemiGround, preset.hemiIntensity]} />
      <ambientLight ref={ambRef} intensity={0.22} color="#ffffff" />
      <directionalLight
        ref={dirRef}
        position={preset.dirPos}
        intensity={preset.dirIntensity}
        color={preset.dirColor}
        castShadow
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
        shadow-camera-left={-shadowRadius}
        shadow-camera-right={shadowRadius}
        shadow-camera-top={shadowRadius}
        shadow-camera-bottom={-shadowRadius}
        shadow-camera-near={1}
        shadow-camera-far={320}
        shadow-bias={-0.0006}
        shadow-normalBias={0.03}
      />
    </>
  );
}
