import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { ovalPoint, type Course, type TrackLayout } from '../race/course';
import type { RaceSetup, Weather } from '../types';
import { LIGHTING_PRESETS, SceneLights, Clouds } from './SkyDome';
import { heightFogColor, heightFogDensity } from './heightFog';
import { WeatherFX } from './WeatherFX';
import { infieldGeometry, ovalRibbon } from './trackGeometry';
import { ChevronTrail } from './ChevronTrail';
import { FinishArch } from './FinishArch';
import { makeScoreboardTexture } from './sceneTextures';
import { getArenaTurfTextures, getConcreteTextures, getGroundTextures, getTrackTextures, getTurfTextures } from './worldTextures';
import { mulberry32 } from '../utils/hash';
import { CROWD_VARIANTS, getCrowdGeometry, getCrowdTexture } from './pixelCrowd';

/* ----------------------------- Crowd ----------------------------- */

interface CrowdSeat {
  x: number;
  /** Bleacher step top: the pixel spectator's feet stand here. */
  y: number;
  z: number;
  sx: number;
  sy: number;
  occ: boolean;
  phase: number;
  speed: number;
}

const crowdDummy = new THREE.Object3D();
crowdDummy.rotation.order = 'YXZ';

interface CrowdProps {
  layout: TrackLayout;
  baseLat: number;
  tiers: number;
  tierDepth: number;
  rise: number;
  firstY: number;
  count: number;
  indoor: boolean;
  /** Race hype (0..1) from the engine: drives the bounce and sway. */
  getHype?: () => number;
}

/** Stadium crowd: camera-facing pixel-art spectator cards, one instanced mesh per variant. */
function CrowdInstances({ layout, baseLat, tiers, tierDepth, rise, firstY, count, indoor, getHype }: CrowdProps) {
  const meshes = useRef<(THREE.InstancedMesh | null)[]>([]);
  const geo = useMemo(() => getCrowdGeometry(), []);
  // Seats are dealt to variants round-robin, so each variant's count is fixed.
  const counts = useMemo(
    () => Array.from({ length: CROWD_VARIANTS }, (_, v) => Math.floor((count + CROWD_VARIANTS - 1 - v) / CROWD_VARIANTS)),
    [count],
  );
  const buckets = useMemo(() => {
    const rng = mulberry32(indoor ? 77123 : 44217);
    const out: CrowdSeat[][] = Array.from({ length: CROWD_VARIANTS }, () => []);
    for (let i = 0; i < count; i++) {
      const tier = Math.min(tiers - 1, Math.floor(rng() * tiers));
      const u = rng();
      const lat = baseLat + tier * tierDepth + 0.5 + rng() * (tierDepth - 1.0);
      const p = ovalPoint(u, lat - layout.width / 2, layout);
      const occupied = rng() < 0.87;
      out[i % CROWD_VARIANTS].push({
        x: p.x,
        y: firstY + tier * rise,
        z: p.z,
        sx: 0.9 + rng() * 0.22,
        sy: 0.85 + rng() * 0.3,
        occ: occupied,
        phase: rng() * Math.PI * 2,
        speed: 0.75 + rng() * 0.6,
      });
    }
    return out;
  }, [layout, baseLat, tiers, tierDepth, rise, firstY, count, indoor]);

  // The crowd faces the camera, bounces and sways all race long, and erupts as the hype rises.
  useFrame(({ clock, camera }) => {
    const t = clock.elapsedTime;
    const hype = Math.min(1, Math.max(0, getHype ? getHype() : 0.3));
    const amp = 0.045 + hype * 0.4;
    const freq = 2.8 + hype * 4.4;
    for (let v = 0; v < CROWD_VARIANTS; v++) {
      const m = meshes.current[v];
      const list = buckets[v];
      if (!m || !list) continue;
      for (let i = 0; i < list.length; i++) {
        const s = list[i];
        if (!s.occ) {
          crowdDummy.position.set(s.x, s.y, s.z);
          crowdDummy.rotation.set(0, 0, 0);
          crowdDummy.scale.set(0.0001, 0.0001, 0.0001);
        } else {
          const wave = Math.sin(t * freq * s.speed + s.phase + s.x * 0.14);
          const jump = Math.max(0, wave) * amp;
          crowdDummy.position.set(s.x, s.y + jump, s.z);
          crowdDummy.rotation.set(
            0,
            Math.atan2(camera.position.x - s.x, camera.position.z - s.z),
            Math.sin(t * freq * s.speed * 0.8 + s.phase) * (0.04 + hype * 0.16),
          );
          crowdDummy.scale.set(s.sx, s.sy * (1 + jump * 0.3), 1);
        }
        crowdDummy.updateMatrix();
        m.setMatrixAt(i, crowdDummy.matrix);
      }
      m.instanceMatrix.needsUpdate = true;
    }
  });

  return (
    <group>
      {counts.map((n, v) =>
        n > 0 ? (
          <instancedMesh
            key={`${v}-${n}`}
            ref={(inst) => {
              meshes.current[v] = inst;
            }}
            args={[undefined, undefined, n]}
            frustumCulled={false}
          >
            <primitive object={geo} attach="geometry" />
            <meshBasicMaterial map={getCrowdTexture(v)} alphaTest={0.5} toneMapped={false} side={THREE.DoubleSide} />
          </instancedMesh>
        ) : null,
      )}
    </group>
  );
}

/* ----------------------------- Steeplechase ----------------------------- */

function SteepleBarriers({ course, width }: { course: Course; width: number }) {
  const barLen = width - 0.7;
  const stripeCount = 6;
  // Jumps repeat every lap: draw one barrier per distinct track position.
  const spots: { s: number; water: boolean; key: string }[] = [];
  const seen = new Set<string>();
  for (const b of course.barriers) {
    const s = ((b.s % course.loopMeters) + course.loopMeters) % course.loopMeters;
    const key = `${Math.round(s * 10)}:${b.water ? 'w' : 'b'}`;
    if (seen.has(key)) continue;
    seen.add(key);
    spots.push({ s, water: b.water, key });
  }
  return (
    <group>
      {spots.map((b) => {
        const p = course.poseAt(b.s, width / 2);
        const angle = Math.atan2(p.tx, p.tz);
        return (
          <group key={b.key} position={[p.x, 0, p.z]} rotation={[0, angle, 0]}>
            {/* rounded barrier rail (capsule) wrapped with red tape stripes */}
            <mesh position={[0, 0.88, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
              <capsuleGeometry args={[0.07, barLen - 0.14, 8, 20]} />
              <meshStandardMaterial color="#F7EDD3" roughness={0.55} />
            </mesh>
            {Array.from({ length: stripeCount }).map((_, i) => (
              <mesh
                key={i}
                position={[-barLen / 2 + ((i + 0.5) * barLen) / stripeCount, 0.88, 0]}
                rotation={[0, Math.PI / 2, 0]}
              >
                <torusGeometry args={[0.073, 0.026, 12, 22]} />
                <meshStandardMaterial color="#B93E1B" roughness={0.6} />
              </mesh>
            ))}
            {/* posts with rounded feet */}
            {[-barLen / 2 + 0.25, -barLen / 6, barLen / 6, barLen / 2 - 0.25].map((x, i) => (
              <group key={i} position={[x, 0, 0]}>
                <mesh position={[0, 0.45, 0]} castShadow>
                  <cylinderGeometry args={[0.042, 0.052, 0.9, 18]} />
                  <meshStandardMaterial color="#1E1712" roughness={0.55} />
                </mesh>
                <mesh position={[0, 0.045, 0]} scale={[1, 1, 1.5]}>
                  <cylinderGeometry args={[0.2, 0.25, 0.09, 22]} />
                  <meshStandardMaterial color="#F7EDD3" roughness={0.65} />
                </mesh>
              </group>
            ))}
            {/* water pit on the infield side (local +X is inward) */}
            {b.water && (
              <group position={[width / 2 + 2.5, 0, 0]}>
                <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.05, 0]} receiveShadow>
                  <planeGeometry args={[3.4, 3.8]} />
                  <meshStandardMaterial
                    color="#2DB8E8"
                    emissive="#B9552A"
                    emissiveIntensity={0.55}
                    roughness={0.2}
                    metalness={0.15}
                    transparent
                    opacity={0.94}
                  />
                </mesh>
                {/* rounded rim tubes */}
                <mesh position={[-1.85, 0.07, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
                  <capsuleGeometry args={[0.075, 4.1, 8, 18]} />
                  <meshStandardMaterial color="#F7EDD3" roughness={0.65} />
                </mesh>
                <mesh position={[1.85, 0.07, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
                  <capsuleGeometry args={[0.075, 4.1, 8, 18]} />
                  <meshStandardMaterial color="#F7EDD3" roughness={0.65} />
                </mesh>
                <mesh position={[0, 0.07, 2.05]} rotation={[0, 0, Math.PI / 2]} castShadow>
                  <capsuleGeometry args={[0.075, 3.7, 8, 18]} />
                  <meshStandardMaterial color="#F7EDD3" roughness={0.65} />
                </mesh>
                <mesh position={[0, 0.07, -2.05]} rotation={[0, 0, Math.PI / 2]} castShadow>
                  <capsuleGeometry args={[0.075, 3.7, 8, 18]} />
                  <meshStandardMaterial color="#F7EDD3" roughness={0.65} />
                </mesh>
              </group>
            )}
          </group>
        );
      })}
    </group>
  );
}

/* ----------------------------- Floodlight tower ----------------------------- */

function FloodTower({ position, accent }: { position: [number, number, number]; accent: string }) {
  const [x, , z] = position;
  const rotY = Math.atan2(-x, -z);
  const height = 25;
  return (
    <group position={[x, 0, z]}>
      <mesh position={[0, height / 2, 0]} castShadow>
        <cylinderGeometry args={[0.32, 0.55, height, 20]} />
        <meshStandardMaterial color="#33281E" roughness={0.6} metalness={0.3} />
      </mesh>
      <mesh position={[0, height * 0.55, 0]}>
        <torusGeometry args={[0.37, 0.07, 12, 24]} />
        <meshStandardMaterial color={accent} roughness={0.5} />
      </mesh>
      <group position={[0, height + 0.4, 0]} rotation={[0.28, rotY, 0]}>
        <mesh castShadow>
          <boxGeometry args={[5.6, 2.4, 0.45]} />
          <meshStandardMaterial color="#34291F" roughness={0.6} />
        </mesh>
        {[-1.7, 0, 1.7].map((px) =>
          [-0.55, 0.55].map((py) => (
            <mesh key={`${px}-${py}`} position={[px, py, 0.25]}>
              <boxGeometry args={[1.35, 0.85, 0.08]} />
              <meshBasicMaterial color="#FFF8E2" toneMapped={false} />
            </mesh>
          )),
        )}
        <mesh position={[0, 0, 0.6]}>
          <sphereGeometry args={[3.0, 28, 18]} />
          <meshBasicMaterial color="#FFF3C8" transparent opacity={0.1} toneMapped={false} depthWrite={false} />
        </mesh>
      </group>
    </group>
  );
}

/* ----------------------------- Infield details ----------------------------- */

/** Low-poly infield props: field-event areas, podium, team tents, camera and cones. */
function InfieldDetails({ layout, accent, indoor }: { layout: TrackLayout; accent: string; indoor: boolean }) {
  const R = layout.innerRadius;
  const S = layout.straight;
  const k = indoor ? 0.62 : 1;
  const cream = '#F7EDD3';
  const frame = '#2A2018';
  const podiumSteps: { x: number; h: number; color: string }[] = [
    { x: 0, h: 0.62, color: '#FFC53D' },
    { x: -1.02, h: 0.44, color: '#C9CED6' },
    { x: 1.02, h: 0.3, color: '#C9793F' },
  ];
  const coneSpots: [number, number][] = [
    [-S * 0.4, R * 0.9],
    [-S * 0.05, R * 0.95],
    [S * 0.36, R * 0.93],
    [S * 0.44, R * 0.48],
    [-S * 0.44, -R * 0.55],
    [S * 0.46, -R * 0.18],
  ];
  return (
    <group>
      {/* Long jump runway, takeoff board and sand pit */}
      <group position={[S * 0.24, 0.02, R * 0.84]}>
        <mesh position={[-2.4 * k, 0.02, 0]} receiveShadow>
          <boxGeometry args={[6.4 * k, 0.04, 0.9 * k]} />
          <meshStandardMaterial color="#B5503A" roughness={0.85} />
        </mesh>
        <mesh position={[0.86 * k, 0.024, 0]}>
          <boxGeometry args={[0.12, 0.05, 0.86 * k]} />
          <meshStandardMaterial color={cream} roughness={0.7} />
        </mesh>
        <mesh position={[2.3 * k, 0.008, 0]}>
          <boxGeometry args={[2.96 * k, 0.02, 1.86 * k]} />
          <meshStandardMaterial color={frame} roughness={0.7} />
        </mesh>
        <mesh position={[2.3 * k, 0.02, 0]} receiveShadow>
          <boxGeometry args={[2.8 * k, 0.03, 1.7 * k]} />
          <meshStandardMaterial color="#E3B873" roughness={1} />
        </mesh>
      </group>

      {/* High jump mat, uprights and crossbar */}
      <group position={[-S * 0.24, 0.02, -R * 0.86]}>
        <mesh position={[0, 0.26 * k, 0]} castShadow receiveShadow>
          <boxGeometry args={[3.4 * k, 0.52 * k, 2.1 * k]} />
          <meshStandardMaterial color="#3B6FB6" roughness={0.85} />
        </mesh>
        <mesh position={[0, 0.53 * k, 0]}>
          <boxGeometry args={[3.2 * k, 0.05, 1.9 * k]} />
          <meshStandardMaterial color="#5A8FD6" roughness={0.8} />
        </mesh>
        {[-1.85, 1.85].map((x) => (
          <group key={x} position={[x * k, 0, -0.4 * k]}>
            <mesh position={[0, 1.15 * k, 0]} castShadow>
              <cylinderGeometry args={[0.05, 0.06, 2.3 * k, 10]} />
              <meshStandardMaterial color={cream} roughness={0.5} />
            </mesh>
            <mesh position={[0, 0.03, 0]}>
              <boxGeometry args={[0.42 * k, 0.06, 0.42 * k]} />
              <meshStandardMaterial color={frame} roughness={0.7} />
            </mesh>
          </group>
        ))}
        <mesh position={[0, 2.05 * k, -0.4 * k]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.03, 0.03, 3.7 * k, 8]} />
          <meshStandardMaterial color={accent} roughness={0.5} />
        </mesh>
      </group>

      {/* Medal podium on the infield edge by the finish straight */}
      <group position={[-S * 0.36, 0.02, R * 0.86]}>
        {podiumSteps.map((step) => (
          <group key={step.x} position={[step.x * k, 0, 0]}>
            <mesh position={[0, (step.h * k) / 2, 0]} castShadow receiveShadow>
              <boxGeometry args={[0.98 * k, step.h * k, 0.9 * k]} />
              <meshStandardMaterial color="#F2EBDE" roughness={0.8} />
            </mesh>
            <mesh position={[0, step.h * k + 0.02, 0]}>
              <boxGeometry args={[0.98 * k, 0.05, 0.9 * k]} />
              <meshStandardMaterial color={step.color} roughness={0.55} />
            </mesh>
          </group>
        ))}
      </group>

      {/* Team tents with benches and a cooler */}
      {([
        { x: S * 0.1, z: R * 0.87, color: accent },
        { x: -S * 0.06, z: R * 0.87, color: '#45D6C4' },
        { x: S * 0.3, z: -R * 0.87, color: accent },
      ]).map((tent, i) => (
        <group key={i} position={[tent.x, 0.02, tent.z]}>
          {[[-1.5, -1.05], [1.5, -1.05], [-1.5, 1.05], [1.5, 1.05]].map(([px, pz], j) => (
            <mesh key={j} position={[px * k, 1.1 * k, pz * k]} castShadow>
              <cylinderGeometry args={[0.035, 0.045, 2.2 * k, 8]} />
              <meshStandardMaterial color={cream} roughness={0.55} />
            </mesh>
          ))}
          <mesh position={[0, 2.16 * k, 0]}>
            <boxGeometry args={[3.1 * k, 0.06, 2.2 * k]} />
            <meshStandardMaterial color="#F2EBDE" roughness={0.8} />
          </mesh>
          <mesh position={[0, 2.58 * k, 0]} rotation={[0, Math.PI / 4, 0]} castShadow>
            <coneGeometry args={[2.35 * k, 0.85 * k, 4]} />
            <meshStandardMaterial color={tent.color} roughness={0.7} flatShading />
          </mesh>
          <mesh position={[0, 0.24 * k, 0.25 * k]} castShadow>
            <boxGeometry args={[2.2 * k, 0.42 * k, 0.5 * k]} />
            <meshStandardMaterial color="#5A4634" roughness={0.8} />
          </mesh>
          <mesh position={[-0.85 * k, 0.22 * k, -0.35 * k]} castShadow>
            <boxGeometry args={[0.62 * k, 0.42 * k, 0.46 * k]} />
            <meshStandardMaterial color="#2F8FA8" roughness={0.6} />
          </mesh>
        </group>
      ))}

      {/* Spare hurdles stacked near the back straight */}
      <group position={[S * 0.38, 0.02, R * 0.84]}>
        {[0, 0.55].map((dz, i) => (
          <group key={i} position={[0, 0, dz * k]}>
            {[-0.62, 0.62].map((hx) => (
              <mesh key={hx} position={[hx * k, 0.42 * k, 0]} castShadow>
                <cylinderGeometry args={[0.035, 0.045, 0.84 * k, 8]} />
                <meshStandardMaterial color={frame} roughness={0.6} />
              </mesh>
            ))}
            <mesh position={[0, 0.82 * k, 0]} castShadow>
              <boxGeometry args={[1.42 * k, 0.13 * k, 0.045]} />
              <meshStandardMaterial color={cream} roughness={0.55} />
            </mesh>
            <mesh position={[0, 0.82 * k, 0.03]}>
              <boxGeometry args={[1.42 * k, 0.05 * k, 0.02]} />
              <meshStandardMaterial color="#B93E1B" roughness={0.6} />
            </mesh>
          </group>
        ))}
      </group>

      {/* Broadcast camera on a tripod beside the finish line */}
      <group position={[-S * 0.5 + 2.6 * k, 0.02, R - 1.7 * k]} rotation={[0, -0.7, 0]}>
        {[0, (Math.PI * 2) / 3, (Math.PI * 4) / 3].map((a, i) => (
          <group key={i} rotation={[0, a, 0]}>
            <mesh position={[0, 0.55 * k, 0.19 * k]} rotation={[-0.33, 0, 0]} castShadow>
              <cylinderGeometry args={[0.028, 0.034, 1.2 * k, 6]} />
              <meshStandardMaterial color={frame} roughness={0.6} />
            </mesh>
          </group>
        ))}
        <mesh position={[0, 1.2 * k, 0]}>
          <cylinderGeometry args={[0.045, 0.045, 0.22 * k, 8]} />
          <meshStandardMaterial color="#4A3A2A" roughness={0.6} />
        </mesh>
        <mesh position={[0, 1.42 * k, 0.05]} castShadow>
          <boxGeometry args={[0.34 * k, 0.28 * k, 0.52 * k]} />
          <meshStandardMaterial color="#1E1712" roughness={0.5} />
        </mesh>
        <mesh position={[0, 1.42 * k, 0.36 * k]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.1 * k, 0.12 * k, 0.3 * k, 14]} />
          <meshStandardMaterial color="#3A3F4A" roughness={0.35} metalness={0.4} />
        </mesh>
        <mesh position={[0, 1.42 * k, 0.5 * k]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.085 * k, 0.085 * k, 0.03, 14]} />
          <meshStandardMaterial color="#45D6C4" emissive="#45D6C4" emissiveIntensity={0.4} roughness={0.2} />
        </mesh>
      </group>

      {/* Marker cones round the infield edge */}
      {coneSpots.map(([x, z], i) => (
        <group key={i} position={[x, 0.02, z]}>
          <mesh position={[0, 0.02, 0]}>
            <boxGeometry args={[0.36, 0.04, 0.36]} />
            <meshStandardMaterial color="#E8552F" roughness={0.7} />
          </mesh>
          <mesh position={[0, 0.22, 0]} castShadow>
            <coneGeometry args={[0.15, 0.4, 12]} />
            <meshStandardMaterial color="#E8552F" roughness={0.65} />
          </mesh>
          <mesh position={[0, 0.2, 0]}>
            <cylinderGeometry args={[0.095, 0.115, 0.07, 12]} />
            <meshStandardMaterial color={cream} roughness={0.6} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

/* ----------------------------- TrackScene ----------------------------- */

interface TrackSceneProps {
  setup: RaceSetup;
  course: Course;
  chevronColor?: string;
  /** Live weather from the race engine (clouds build, rain can start late). */
  getWeather?: () => Weather;
  /** Live crowd hype (0..1) from the race engine. */
  getHype?: () => number;
  /** True once a runner has crossed the line and broken the finish tape. */
  getTapeBroken?: () => boolean;
}

export function TrackScene({ setup, course, chevronColor = '#C6F135', getWeather, getHype, getTapeBroken }: TrackSceneProps) {
  const layout = course.layout as TrackLayout;
  const indoor = setup.mode === 'INDOOR';
  const lighting = setup.modeLighting;
  const preset = LIGHTING_PRESETS[lighting];
  const baseFog = heightFogColor(lighting, preset.fogColor, indoor ? 'arena' : 'track');
  const baseFogDensity = heightFogDensity(lighting, indoor ? 'arena' : 'track');
  const baseBackground = indoor ? '#120D09' : preset.top;

  const dims = useMemo(() => {
    const tiers = indoor ? 5 : 7;
    const tierDepth = indoor ? 2.0 : 2.3;
    const rise = indoor ? 0.86 : 0.95;
    const firstY = indoor ? 1.0 : 1.15;
    const baseLat = layout.width + (indoor ? 2.2 : 3.4);
    const outerLat = baseLat + tiers * tierDepth;
    return { tiers, tierDepth, rise, firstY, baseLat, outerLat };
  }, [layout, indoor]);

  const geos = useMemo(() => {
    const apron = ovalRibbon(layout, layout.width, 0.004, dims.outerLat > 0 ? layout.width + (indoor ? 2.2 : 3.4) : layout.width + 3.4, 0.004, 200);
    const track = ovalRibbon(layout, 0, 0.012, layout.width, 0.012, 220);
    const infield = infieldGeometry(layout);
    const laneLines: THREE.BufferGeometry[] = [];
    for (let k = 0; k <= layout.lanes; k++) {
      const lat = k * layout.laneWidth;
      laneLines.push(ovalRibbon(layout, Math.max(0, lat - 0.035), 0.022, Math.min(layout.width, lat + 0.035), 0.022, 220));
    }
    // Outer start line ticks
    const tiers: { top: THREE.BufferGeometry; riser: THREE.BufferGeometry; trim: THREE.BufferGeometry; color: string }[] = [];
    for (let i = 0; i < dims.tiers; i++) {
      const lat0 = dims.baseLat + i * dims.tierDepth;
      const lat1 = lat0 + dims.tierDepth;
      const y = dims.firstY + i * dims.rise;
      tiers.push({
        top: ovalRibbon(layout, lat0, y, lat1, y, 160),
        riser: ovalRibbon(layout, lat0, y - dims.rise, lat0, y, 160),
        trim: ovalRibbon(layout, lat0 - 0.07, y + 0.012, lat0 + 0.07, y + 0.012, 160),
        color: i % 2 === 0 ? '#3E2F22' : '#34281D',
      });
    }
    const backWall = ovalRibbon(layout, dims.outerLat, 0, dims.outerLat, dims.firstY + dims.tiers * dims.rise + 1.4, 160);
    const apron2 = ovalRibbon(layout, dims.baseLat - 0.1, 0.003, dims.baseLat + 0.1, 0.003, 160);
    return { apron, track, infield, laneLines, tiers, backWall, apron2 };
  }, [layout, dims, indoor]);

  useEffect(() => {
    return () => {
      geos.apron.dispose();
      geos.track.dispose();
      geos.infield.dispose();
      geos.laneLines.forEach((g) => g.dispose());
      geos.tiers.forEach((t) => {
        t.top.dispose();
        t.riser.dispose();
        t.trim.dispose();
      });
      geos.backWall.dispose();
      geos.apron2.dispose();
    };
  }, [geos]);

  const scoreTex = useMemo(
    () =>
      makeScoreboardTexture(
        setup.event.shortName,
        setup.venue.name,
        `${setup.venue.city} · ${setup.event.tag}`,
        setup.venue.accent,
      ),
    [setup.event.shortName, setup.venue.name, setup.venue.city, setup.event.tag, setup.venue.accent],
  );

  useEffect(() => () => scoreTex?.dispose(), [scoreTex]);

  const halfX = layout.straight / 2 + layout.centerRadius + layout.width / 2;
  const halfZ = layout.centerRadius + layout.width / 2;
  const outerHalfX = layout.straight / 2 + layout.centerRadius + dims.outerLat;
  const standEdgeZ = layout.centerRadius + dims.outerLat;
  const topY = dims.firstY + dims.tiers * dims.rise;

  const laneColor = '#F7EDD3';

  // Photoreal-style surface textures (colour + bump + roughness), cached per scene kind.
  const world = useMemo(
    () => ({
      track: getTrackTextures(indoor),
      infield: indoor ? getArenaTurfTextures() : getTurfTextures(),
      ground: getGroundTextures(indoor),
      concTier: getConcreteTextures(5.5, 0.77),
      concKerb: getConcreteTextures(5.5, 0.1),
      concWall: getConcreteTextures(5.5, 3),
    }),
    [indoor],
  );

  const floodTowers: [number, number, number][] = [
    [halfX + 30, 0, halfZ + 30],
    [-(halfX + 30), 0, halfZ + 30],
    [halfX + 30, 0, -(halfZ + 30)],
    [-(halfX + 30), 0, -(halfZ + 30)],
  ];

  return (
    <group>
      <SceneLights lighting={lighting} shadowRadius={indoor ? 80 : 112} getWeather={indoor ? undefined : getWeather} />
      {!indoor && (
        <Clouds
          tint={lighting === 'DUSK' ? '#FFD9C2' : lighting === 'TWILIGHT' ? '#F5C9A0' : '#FFFFFF'}
          getWeather={getWeather}
        />
      )}
      <fogExp2 attach="fog" args={[baseFog, baseFogDensity]} />
      <color attach="background" args={[baseBackground]} />
      {!indoor && (
        <WeatherFX
          weather={setup.weather}
          getWeather={getWeather}
          baseFogColor={baseFog}
          baseFogDensity={baseFogDensity}
          baseBackground={baseBackground}
        />
      )}

      {/* Outer ground */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.06, 0]} receiveShadow>
        <planeGeometry args={[460, 460]} />
        <meshStandardMaterial
          map={world.ground.map}
          bumpMap={world.ground.bump}
          bumpScale={indoor ? 0.04 : 0.14}
          roughnessMap={world.ground.rough}
          roughness={1}
        />
      </mesh>

      {/* Track surface */}
      <mesh geometry={geos.track} receiveShadow>
        <meshStandardMaterial map={world.track.map} bumpMap={world.track.bump} bumpScale={0.02} roughnessMap={world.track.rough} roughness={1} />
      </mesh>
      <mesh geometry={geos.apron} receiveShadow>
        <meshStandardMaterial
          map={world.track.map}
          bumpMap={world.track.bump}
          bumpScale={0.02}
          roughnessMap={world.track.rough}
          roughness={1}
          color={indoor ? '#E8DCC4' : '#EBE2DA'}
        />
      </mesh>

      {/* Lane lines */}
      {geos.laneLines.map((g, i) => (
        <mesh key={i} geometry={g}>
          <meshStandardMaterial color={laneColor} roughness={0.7} />
        </mesh>
      ))}

      {/* Infield */}
      <mesh geometry={geos.infield} position={[0, 0.002, 0]} receiveShadow>
        <meshStandardMaterial
          map={world.infield.map}
          bumpMap={world.infield.bump}
          bumpScale={0.05}
          roughnessMap={world.infield.rough}
          roughness={1}
        />
      </mesh>

      {/* Pitch markings */}
      <group>
        <mesh position={[0, 0.03, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[8.6, 8.86, 48]} />
          <meshBasicMaterial color="#FFFFFF" transparent opacity={indoor ? 0.28 : 0.5} toneMapped={false} />
        </mesh>
        <mesh position={[0, 0.03, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[0.16, layout.innerRadius * 2]} />
          <meshBasicMaterial color="#FFFFFF" transparent opacity={indoor ? 0.28 : 0.5} toneMapped={false} />
        </mesh>
        {indoor && (
          <>
            <mesh position={[0, 0.03, layout.innerRadius * 0.62]} rotation={[-Math.PI / 2, 0, 0]}>
              <planeGeometry args={[layout.straight * 0.9, 0.14]} />
              <meshBasicMaterial color="#FFFFFF" transparent opacity={0.26} toneMapped={false} />
            </mesh>
            <mesh position={[0, 0.03, -layout.innerRadius * 0.62]} rotation={[-Math.PI / 2, 0, 0]}>
              <planeGeometry args={[layout.straight * 0.9, 0.14]} />
              <meshBasicMaterial color="#FFFFFF" transparent opacity={0.26} toneMapped={false} />
            </mesh>
          </>
        )}
      </group>

      {/* infield props: field events, podium, tents, camera, cones */}
      <InfieldDetails layout={layout} accent={setup.venue.accent} indoor={indoor} />

      {/* start / finish checker line */}
      <group position={[-layout.straight / 2, 0.036, layout.centerRadius]}>
        {Array.from({ length: layout.lanes }).map((_, lane) =>
          [0, 1].map((col) => (
            <mesh
              key={`${lane}-${col}`}
              position={[col === 0 ? -0.3 : 0.3, 0, -layout.width / 2 + lane * layout.laneWidth + layout.laneWidth / 2]}
              rotation={[-Math.PI / 2, 0, 0]}
            >
              <planeGeometry args={[0.56, layout.laneWidth]} />
              <meshBasicMaterial
                color={(lane + col) % 2 === 0 ? '#F7EDD3' : '#34291F'}
                toneMapped={false}
                polygonOffset
                polygonOffsetFactor={-1}
              />
            </mesh>
          )),
        )}
      </group>

      {/* chevron trail */}
      <ChevronTrail chevrons={course.chevrons} color={chevronColor} />

      {/* barriers */}
      {setup.mode === 'STEEPLE' && <SteepleBarriers course={course} width={layout.width} />}

      {/* stands */}
      <group>
        {geos.tiers.map((t, i) => (
          <group key={i}>
            <mesh geometry={t.top} receiveShadow>
              <meshStandardMaterial
                color={t.color}
                map={world.concTier.map}
                bumpMap={world.concTier.bump}
                bumpScale={0.05}
                roughnessMap={world.concTier.rough}
                roughness={1}
                side={THREE.DoubleSide}
              />
            </mesh>
            <mesh geometry={t.riser}>
              <meshStandardMaterial
                color="#2A2018"
                map={world.concTier.map}
                bumpMap={world.concTier.bump}
                bumpScale={0.05}
                roughnessMap={world.concTier.rough}
                roughness={1}
                side={THREE.DoubleSide}
              />
            </mesh>
            {/* tier front trim */}
            <mesh geometry={t.trim}>
              <meshBasicMaterial color={i === 0 ? setup.venue.accent : '#4A3A2A'} toneMapped={false} />
            </mesh>
          </group>
        ))}
        <mesh geometry={geos.backWall}>
          <meshStandardMaterial
            color={indoor ? '#1E1712' : '#34291F'}
            map={world.concWall.map}
            bumpMap={world.concWall.bump}
            bumpScale={0.09}
            roughnessMap={world.concWall.rough}
            roughness={1}
            side={THREE.DoubleSide}
          />
        </mesh>
        <mesh geometry={geos.apron2}>
          <meshStandardMaterial
            color="#F2EBDE"
            map={world.concKerb.map}
            bumpMap={world.concKerb.bump}
            bumpScale={0.03}
            roughnessMap={world.concKerb.rough}
            roughness={1}
          />
        </mesh>
        <CrowdInstances
          layout={layout}
          baseLat={dims.baseLat}
          tiers={dims.tiers}
          tierDepth={dims.tierDepth}
          rise={dims.rise}
          firstY={dims.firstY}
          count={indoor ? 420 : 640}
          indoor={indoor}
          getHype={getHype}
        />
      </group>

      {/* outdoor roof over the main stand */}
      {!indoor && (
        <group>
          <mesh position={[0, topY + 5.0, standEdgeZ - 4.6]} castShadow>
            <boxGeometry args={[layout.straight + 46, 0.55, 9.6]} />
            <meshStandardMaterial color="#282019" roughness={0.7} metalness={0.15} />
          </mesh>
          <mesh position={[0, topY + 4.7, standEdgeZ - 9.42]}>
            <boxGeometry args={[layout.straight + 46, 0.22, 0.12]} />
            <meshBasicMaterial color={setup.venue.accent} toneMapped={false} />
          </mesh>
          {[-1, 1].map((sx) =>
            [layout.straight / 2 + 8, layout.straight / 2 + 30].map((dx) => (
              <mesh key={`${sx}-${dx}`} position={[sx * dx, (topY + 5.0) / 2, standEdgeZ - 0.8]} castShadow>
                <cylinderGeometry args={[0.35, 0.45, topY + 5.0, 8]} />
                <meshStandardMaterial color="#3A2C20" roughness={0.6} metalness={0.2} />
              </mesh>
            )),
          )}
          {/* bunting flags under the roof */}
          {Array.from({ length: 22 }).map((_, i) => {
            const colors = ['#E8552F', '#FFC53D', '#45D6C4', '#C6F135', '#F7EDD3', '#F25F6B', '#E8B06A'];
            const x = -layout.straight / 2 - 18 + (i * (layout.straight + 36)) / 21;
            return (
              <mesh key={i} position={[x, topY + 4.05 - Math.sin((i / 21) * Math.PI) * 0.35, standEdgeZ - 9.2]} rotation={[0, 0, Math.PI]}>
                <coneGeometry args={[0.42, 0.85, 3]} />
                <meshStandardMaterial color={colors[i % colors.length]} roughness={0.7} side={THREE.DoubleSide} />
              </mesh>
            );
          })}
        </group>
      )}

      {/* indoor arena shell */}
      {indoor && (
        <group>
          <mesh position={[0, 15.4, 0]}>
            <boxGeometry args={[150, 0.6, 86]} />
            <meshStandardMaterial color="#120D09" roughness={0.9} />
          </mesh>
          {[-24, -8, 8, 24].map((z) =>
            [-30, 0, 30].map((x) => (
              <mesh key={`${x}-${z}`} position={[x, 14.9, z]}>
                <boxGeometry args={[22, 0.25, 1.6]} />
                <meshBasicMaterial color="#FFF6DE" toneMapped={false} />
              </mesh>
            )),
          )}
          {/* hanging banners */}
          {[-36, -24, 24, 36].map((x, i) => (
            <mesh key={i} position={[x, 10.5, standEdgeZ - 0.4]}>
              <boxGeometry args={[7, 3.2, 0.14]} />
              <meshStandardMaterial color={i % 2 === 0 ? setup.venue.accent : '#F7EDD3'} roughness={0.7} />
            </mesh>
          ))}
        </group>
      )}

      {/* scoreboard at the far bend */}
      <group position={[-(outerHalfX + 9), topY + 4.4, 0]} rotation={[0, Math.PI / 2, 0]}>
        <mesh castShadow>
          <boxGeometry args={[21, 11.2, 0.8]} />
          <meshStandardMaterial color="#1E1712" roughness={0.6} />
        </mesh>
        {scoreTex && (
          <mesh position={[0, 0, 0.43]}>
            <planeGeometry args={[20.2, 10.4]} />
            <meshBasicMaterial map={scoreTex} toneMapped={false} />
          </mesh>
        )}
        {[-7, 7].map((x) => (
          <mesh key={x} position={[x, -topY - 2.2, -0.5]} castShadow>
            <boxGeometry args={[0.8, topY + 3, 0.8]} />
            <meshStandardMaterial color="#2A2018" roughness={0.7} />
          </mesh>
        ))}
      </group>

      {/* floodlights (outdoor) */}
      {!indoor &&
        floodTowers.map((pos, i) => <FloodTower key={i} position={pos} accent={setup.venue.accent} />)}

      {/* finish arch */}
      <FinishArch
        position={[-layout.straight / 2, 0, layout.centerRadius]}
        rotationY={Math.PI / 2}
        width={layout.width + 2.4}
        height={indoor ? 3.8 : 4.4}
        accent={setup.venue.accent}
        label={setup.mode === 'STEEPLE' ? 'FINISH' : setup.event.shortName}
        sub={`${setup.venue.city} · ${setup.meet.name}`}
        getTapeBroken={getTapeBroken}
      />
    </group>
  );
}
