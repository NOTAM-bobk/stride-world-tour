import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { useThree } from '@react-three/fiber';
import type { RaceSetup } from '../types';
import { photoMap, skyFor } from './photoTextures';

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

export function SkyDome({ preset }: { preset: LightingPreset }) {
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

  useEffect(() => () => material.dispose(), [material]);

  return (
    <mesh material={material} renderOrder={-10} frustumCulled={false}>
      <sphereGeometry args={[480, 32, 20]} />
    </mesh>
  );
}

/** Photographic sky panorama; also feeds image-based lighting to PBR materials. */
export function PhotoSky({ lighting }: { lighting: LightingMode }) {
  const scene = useThree((st) => st.scene);
  const tex = useMemo(() => {
    const t = photoMap(skyFor(lighting));
    if (t) {
      t.wrapS = THREE.RepeatWrapping;
      t.wrapT = THREE.ClampToEdgeWrapping;
      t.mapping = THREE.EquirectangularReflectionMapping;
    }
    return t;
  }, [lighting]);
  const tint = lighting === 'TWILIGHT' ? '#C9BCF2' : '#FFFFFF';

  useEffect(() => {
    if (!tex) return;
    const prev = scene.environment;
    const prevI = scene.environmentIntensity;
    scene.environment = tex;
    scene.environmentIntensity = lighting === 'NIGHT' ? 0.35 : 0.55;
    return () => {
      scene.environment = prev;
      scene.environmentIntensity = prevI;
    };
  }, [scene, tex, lighting]);

  if (!tex) return null;
  return (
    <mesh renderOrder={-10} frustumCulled={false} scale={[-1, 1, 1]}>
      <sphereGeometry args={[480, 48, 24]} />
      <meshBasicMaterial map={tex} color={tint} side={THREE.BackSide} depthWrite={false} fog={false} toneMapped={false} />
    </mesh>
  );
}

export function SunDisc({ preset }: { preset: LightingPreset }) {
  const pos = useMemo(() => {
    const v = new THREE.Vector3(...preset.sunPos).normalize().multiplyScalar(430);
    return [v.x, v.y, v.z] as [number, number, number];
  }, [preset]);
  return (
    <group position={pos}>
      <mesh>
        <sphereGeometry args={[24, 24, 16]} />
        <meshBasicMaterial color={preset.sun} fog={false} toneMapped={false} />
      </mesh>
      <mesh>
        <sphereGeometry args={[46, 24, 16]} />
        <meshBasicMaterial color={preset.sun} fog={false} transparent opacity={0.18} toneMapped={false} />
      </mesh>
      <mesh>
        <sphereGeometry args={[84, 24, 16]} />
        <meshBasicMaterial color={preset.sun} fog={false} transparent opacity={0.07} toneMapped={false} />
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

export function Clouds({ tint = '#FFFFFF', show = false }: { tint?: string; show?: boolean }) {
  if (!show) return null;
  return (
    <group>
      {CLOUD_SPOTS.map((c, i) => (
        <mesh key={i} position={c.pos} scale={c.scale}>
          <sphereGeometry args={[1, 12, 8]} />
          <meshBasicMaterial color={tint} transparent opacity={0.82} fog={false} />
        </mesh>
      ))}
    </group>
  );
}

interface SceneLightsProps {
  lighting: LightingMode;
  shadowRadius?: number;
  showSky?: boolean;
}

export function SceneLights({ lighting, shadowRadius = 110, showSky = true }: SceneLightsProps) {
  const preset = LIGHTING_PRESETS[lighting];
  return (
    <>
      {showSky && <PhotoSky lighting={lighting} />}
      <hemisphereLight args={[preset.hemiSky, preset.hemiGround, preset.hemiIntensity * 0.7]} />
      <ambientLight intensity={0.12} color="#ffffff" />
      <directionalLight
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
