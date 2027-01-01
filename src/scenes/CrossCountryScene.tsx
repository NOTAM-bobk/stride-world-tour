import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import type { Course } from '../race/course';
import type { RaceSetup, Weather } from '../types';
import { LIGHTING_PRESETS, SceneLights, Clouds } from './SkyDome';
import { heightFogColor, heightFogDensity } from './heightFog';
import { WeatherFX } from './WeatherFX';
import { ChevronTrail } from './ChevronTrail';
import { FinishArch } from './FinishArch';
import { mulberry32 } from '../utils/hash';
import { makeBroadleafCanopy, makeBushClump, makeConiferFoliage, makeSpectator } from './runnerGeometries';
import { getBarkTextures, getLeafTextures, getMeadowTextures, getMountainTextures, getMudTextures, getNeedleTextures, getRockTextures, getTrailTextures, getVergeTextures } from './worldTextures';

function ribbonBetween(
  course: Course,
  s0: number,
  s1: number,
  latA: number,
  latB: number,
  segments: number,
  yOffset: number,
): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  for (let i = 0; i <= segments; i++) {
    const s = s0 + ((s1 - s0) * i) / segments;
    const a = course.poseAt(s, latA);
    const b = course.poseAt(s, latB);
    positions.push(a.x, a.y + yOffset, a.z, b.x, b.y + yOffset, b.z);
    // u across the ribbon (0..1), v along it at one tile per 6 m of trail.
    uvs.push(0, s / 6, 1, s / 6);
    if (i < segments) {
      const base = i * 2;
      indices.push(base, base + 1, base + 2, base + 1, base + 3, base + 2);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function Terrain({ heightAt }: { heightAt: (x: number, z: number) => number }) {
  const geo = useMemo(() => {
    const g = new THREE.PlaneGeometry(280, 230, 84, 68);
    g.rotateX(-Math.PI / 2);
    const pos = g.attributes.position as THREE.BufferAttribute;
    const colors = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const h = heightAt(x, z);
      pos.setY(i, h - 0.05);
      const noise = 0.5 + 0.5 * Math.sin(x * 0.13 + 1.3) * Math.cos(z * 0.11 - 0.6);
      const t = Math.min(1, Math.max(0, (h + 2.2) / 4.6)) * 0.55 + noise * 0.45;
      // Brightness only: the meadow texture supplies the colour. Higher ground reads lighter,
      // and the boundary darkens so the horizon fades naturally.
      const edge = Math.min(1, Math.min(140 - Math.abs(x), 115 - Math.abs(z)) / 30);
      const shade = Math.min(1.06, (0.8 + 0.16 * t + (t > 0.62 ? 0.05 : 0)) * (0.8 + 0.2 * edge));
      colors[i * 3] = shade;
      colors[i * 3 + 1] = shade;
      colors[i * 3 + 2] = shade;
    }
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    g.computeVertexNormals();
    return g;
  }, [heightAt]);

  useEffect(() => () => geo.dispose(), [geo]);
  const tex = useMemo(() => getMeadowTextures(), []);

  return (
    <mesh geometry={geo} receiveShadow>
      <meshStandardMaterial
        vertexColors
        map={tex.map}
        bumpMap={tex.bump}
        bumpScale={0.3}
        roughnessMap={tex.rough}
        roughness={1}
      />
    </mesh>
  );
}

function Forest({ course, heightAt }: { course: Course; heightAt: (x: number, z: number) => number }) {
  const trunkRef = useRef<THREE.InstancedMesh>(null);
  const leafRef = useRef<THREE.InstancedMesh>(null);
  const broadRef = useRef<THREE.InstancedMesh>(null);
  const bushRef = useRef<THREE.InstancedMesh>(null);
  const rockRef = useRef<THREE.InstancedMesh>(null);
  // High-poly instanced foliage: four-tier conifers, rounded broadleaf canopies and bush clumps.
  const coniferGeo = useMemo(() => makeConiferFoliage(), []);
  const broadGeo = useMemo(() => makeBroadleafCanopy(), []);
  const bushGeo = useMemo(() => makeBushClump(), []);
  const barkTex = useMemo(() => getBarkTextures(), []);
  const needleTex = useMemo(() => getNeedleTextures(5, 2), []);
  const leafTex = useMemo(() => getLeafTextures(4, 3), []);
  const bushTex = useMemo(() => getLeafTextures(3, 2.2), []);
  const rockTex = useMemo(() => getRockTextures(), []);
  useEffect(
    () => () => {
      coniferGeo.dispose();
      broadGeo.dispose();
      bushGeo.dispose();
    },
    [coniferGeo, broadGeo, bushGeo],
  );

  const pathPts = useMemo(() => {
    const pts: { x: number; z: number }[] = [];
    for (let i = 0; i < 160; i++) {
      const p = course.poseAt((i / 160) * course.loopMeters, 0);
      pts.push({ x: p.x, z: p.z });
    }
    return pts;
  }, [course]);

  useEffect(() => {
    const rng = mulberry32(99173);
    const distToPath = (x: number, z: number) => {
      let best = Infinity;
      for (const p of pathPts) {
        const d = (p.x - x) * (p.x - x) + (p.z - z) * (p.z - z);
        if (d < best) best = d;
      }
      return Math.sqrt(best);
    };
    const dummy = new THREE.Object3D();
    const col = new THREE.Color();
    const treeCount = 120;
    const coniferCount = 82;
    const trunks = trunkRef.current;
    const leaves = leafRef.current;
    const broad = broadRef.current;
    if (trunks && leaves && broad) {
      const greens = ['#1E5A3A', '#246B43', '#2E7D4E', '#3B8F58', '#1A4E34', '#2F6B3F'];
      const setTree = (placed: number) => {
        const x = (rng() - 0.5) * 220;
        const z = (rng() - 0.5) * 180;
        if (Math.abs(x) > 112 || Math.abs(z) > 94) return false;
        if (distToPath(x, z) < 9.5) return false;
        const y = heightAt(x, z);
        const scale = 0.75 + rng() * 0.9;
        const yaw = rng() * Math.PI;
        const conifer = placed < coniferCount;
        const bIdx = placed - coniferCount;
        // trunk
        dummy.position.set(x, y + (conifer ? 1.1 : 1.35) * scale, z);
        dummy.rotation.set(0, yaw, 0);
        if (conifer) dummy.scale.set(scale, scale, scale);
        else dummy.scale.set(scale * 0.8, scale * 1.3, scale * 0.8);
        dummy.updateMatrix();
        trunks.setMatrixAt(conifer ? placed : coniferCount + bIdx, dummy.matrix);
        col.set(placed % 3 === 0 ? '#F2EBE2' : '#E3D8CC');
        trunks.setColorAt(conifer ? placed : coniferCount + bIdx, col);
        // layered high-poly foliage
        if (conifer) {
          dummy.position.set(x, y + 2.9 * scale, z);
          const w = 0.85 + rng() * 0.45;
          dummy.scale.set(scale * w, scale * (0.9 + rng() * 0.5), scale * w);
          dummy.rotation.set(0, yaw, 0);
          dummy.updateMatrix();
          leaves.setMatrixAt(placed, dummy.matrix);
          col.set(greens[Math.floor(rng() * greens.length)]);
          col.multiplyScalar(0.85 + rng() * 0.3);
          leaves.setColorAt(placed, col);
        } else {
          dummy.position.set(x, y + 3.15 * scale, z);
          const w = 1.55 + rng() * 0.6;
          dummy.scale.set(scale * w, scale * w * (0.88 + rng() * 0.2), scale * w);
          dummy.rotation.set(0, yaw, 0);
          dummy.updateMatrix();
          broad.setMatrixAt(bIdx, dummy.matrix);
          col.set(greens[Math.floor(rng() * greens.length)]);
          col.multiplyScalar(0.9 + rng() * 0.3);
          broad.setColorAt(bIdx, col);
        }
        return true;
      };
      let placed = 0;
      let guard = 0;
      while (placed < treeCount && guard < 4000) {
        guard++;
        if (setTree(placed)) placed++;
      }
      for (const [mesh, n] of [
        [trunks, treeCount],
        [leaves, coniferCount],
        [broad, treeCount - coniferCount],
      ] as [THREE.InstancedMesh, number][]) {
        mesh.instanceMatrix.needsUpdate = true;
        if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
        (mesh.material as THREE.Material).needsUpdate = true;
        mesh.computeBoundingSphere();
        mesh.count = n;
      }
    }

    const bushes = bushRef.current;
    if (bushes) {
      let placed = 0;
      let guard = 0;
      while (placed < 80 && guard < 2000) {
        guard++;
        const x = (rng() - 0.5) * 200;
        const z = (rng() - 0.5) * 165;
        if (distToPath(x, z) < 4.2 || distToPath(x, z) > 40) continue;
        const y = heightAt(x, z);
        const sx = 0.6 + rng() * 1.1;
        dummy.position.set(x, y + 0.25 * sx, z);
        dummy.rotation.set(0, rng() * Math.PI, 0);
        dummy.scale.set(sx * 1.25, sx * 0.75, sx);
        dummy.updateMatrix();
        bushes.setMatrixAt(placed, dummy.matrix);
        col.set(rng() > 0.5 ? '#2F7A4B' : '#3C8A54');
        bushes.setColorAt(placed, col);
        placed++;
      }
      bushes.instanceMatrix.needsUpdate = true;
      if (bushes.instanceColor) bushes.instanceColor.needsUpdate = true;
      (bushes.material as THREE.Material).needsUpdate = true;
      bushes.computeBoundingSphere();
    }

    const rocks = rockRef.current;
    if (rocks) {
      let placed = 0;
      let guard = 0;
      while (placed < 36 && guard < 1500) {
        guard++;
        const x = (rng() - 0.5) * 190;
        const z = (rng() - 0.5) * 160;
        if (distToPath(x, z) < 3.6) continue;
        const y = heightAt(x, z);
        const s = 0.25 + rng() * 0.6;
        dummy.position.set(x, y + s * 0.3, z);
        dummy.rotation.set(rng() * 0.6, rng() * Math.PI, rng() * 0.6);
        dummy.scale.set(s * 1.3, s * 0.85, s);
        dummy.updateMatrix();
        rocks.setMatrixAt(placed, dummy.matrix);
        placed++;
      }
      rocks.instanceMatrix.needsUpdate = true;
      rocks.computeBoundingSphere();
    }
  }, [pathPts, heightAt]);

  return (
    <group>
      <instancedMesh ref={trunkRef} args={[undefined, undefined, 120]} frustumCulled={false} castShadow>
        <cylinderGeometry args={[0.19, 0.34, 2.2, 16]} />
        <meshStandardMaterial map={barkTex.map} bumpMap={barkTex.bump} bumpScale={0.09} roughnessMap={barkTex.rough} roughness={1} />
      </instancedMesh>
      <instancedMesh ref={leafRef} args={[undefined, undefined, 82]} frustumCulled={false} castShadow>
        <primitive object={coniferGeo} attach="geometry" />
        <meshStandardMaterial map={needleTex.map} bumpMap={needleTex.bump} bumpScale={0.1} roughnessMap={needleTex.rough} roughness={1} />
      </instancedMesh>
      <instancedMesh ref={broadRef} args={[undefined, undefined, 38]} frustumCulled={false} castShadow>
        <primitive object={broadGeo} attach="geometry" />
        <meshStandardMaterial map={leafTex.map} bumpMap={leafTex.bump} bumpScale={0.08} roughnessMap={leafTex.rough} roughness={1} />
      </instancedMesh>
      <instancedMesh ref={bushRef} args={[undefined, undefined, 80]} frustumCulled={false}>
        <primitive object={bushGeo} attach="geometry" />
        <meshStandardMaterial map={bushTex.map} bumpMap={bushTex.bump} bumpScale={0.08} roughnessMap={bushTex.rough} roughness={1} />
      </instancedMesh>
      <instancedMesh ref={rockRef} args={[undefined, undefined, 36]} frustumCulled={false}>
        <dodecahedronGeometry args={[1, 1]} />
        <meshStandardMaterial map={rockTex.map} bumpMap={rockTex.bump} bumpScale={0.08} roughnessMap={rockTex.rough} roughness={1} flatShading />
      </instancedMesh>
    </group>
  );
}

function Mountains() {
  const tex = useMemo(() => getMountainTextures(), []);
  const peaks = useMemo(() => {
    const rng = mulberry32(31337);
    const out: { x: number; z: number; h: number; r: number; color: string; rot: number }[] = [];
    // Near-white tints; the texture carries the rock, snow and forest colours.
    const colors = ['#FFFFFF', '#F2F6FA', '#E9F0F5', '#F8F2EC', '#EEF4F8'];
    for (let i = 0; i < 18; i++) {
      const angle = (i / 18) * Math.PI * 2 + rng() * 0.2;
      const dist = 235 + rng() * 50;
      out.push({
        x: Math.cos(angle) * dist,
        z: Math.sin(angle) * dist,
        h: 46 + rng() * 54,
        r: 46 + rng() * 34,
        color: colors[Math.floor(rng() * colors.length)],
        rot: rng() * Math.PI * 2,
      });
    }
    return out;
  }, []);
  return (
    <group>
      {peaks.map((p, i) => (
        <mesh key={i} position={[p.x, p.h / 2 - 6, p.z]} rotation={[0, p.rot, 0]}>
          {/* Cylinder with a tiny top radius: a real cone would hit a three r169 index bug that drops half of its triangles. */}
          <cylinderGeometry args={[Math.max(0.8, p.r * 0.03), p.r, p.h, 24, 6, true]} />
          <meshStandardMaterial
            color={p.color}
            map={tex.map}
            bumpMap={tex.bump}
            bumpScale={0.6}
            roughnessMap={tex.rough}
            roughness={1}
          />
        </mesh>
      ))}
    </group>
  );
}

function ChuteFlags({ course }: { course: Course }) {
  const colors = ['#E8552F', '#FFC53D', '#45D6C4', '#C6F135', '#F7EDD3', '#F25F6B', '#E8B06A'];
  const flags: { pos: [number, number, number]; rotY: number; color: string }[] = [];
  const step = Math.max(14, course.loopMeters * 0.03);
  for (let s = 6; s <= course.loopMeters - 12; s += step) {
    const p = course.poseAt(s, 4.0);
    const left = course.poseAt(s, -4.0);
    flags.push({ pos: [p.x, p.y, p.z], rotY: Math.atan2(p.tx, p.tz), color: colors[flags.length % colors.length] });
    flags.push({ pos: [left.x, left.y, left.z], rotY: Math.atan2(left.tx, left.tz), color: colors[(flags.length + 3) % colors.length] });
  }
  return (
    <group>
      {flags.map((f, i) => (
        <group key={i} position={f.pos} rotation={[0, f.rotY, 0]}>
          <mesh position={[0, 1.5, 0]} castShadow>
            <cylinderGeometry args={[0.045, 0.055, 3.0, 16]} />
            <meshStandardMaterial color="#F7EDD3" roughness={0.6} />
          </mesh>
          <mesh position={[0.42, 2.72, 0]} rotation={[0, 0, -Math.PI / 2]}>
            <coneGeometry args={[0.4, 0.9, 3]} />
            <meshStandardMaterial color={f.color} roughness={0.7} side={THREE.DoubleSide} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

/* ----------------------------- Spectators ----------------------------- */

interface XcSpot {
  x: number;
  y: number;
  z: number;
  rotY: number;
  sx: number;
  sy: number;
  phase: number;
  speed: number;
  cheer: number;
}

const xcCrowdDummy = new THREE.Object3D();
const XC_SPECTATOR_COUNT = 180;

/**
 * Trackside crowd for cross-country courses: people line the finish straight
 * and gather at viewing spots round the loop. They bounce harder as the race
 * hype rises, like the stadium crowd.
 */
function XcSpectators({ course, getHype }: { course: Course; getHype?: () => number }) {
  const mesh = useRef<THREE.InstancedMesh>(null);
  const spotsRef = useRef<XcSpot[]>([]);
  const spectatorGeo = useMemo(() => makeSpectator(), []);
  useEffect(() => () => spectatorGeo.dispose(), [spectatorGeo]);

  useEffect(() => {
    const m = mesh.current;
    if (!m) return;
    const rng = mulberry32(55271);
    const dummy = new THREE.Object3D();
    const color = new THREE.Color();
    const palette = ['#E8552F', '#FFC53D', '#45D6C4', '#C6F135', '#F7EDD3', '#F25F6B', '#E8B06A', '#FFD86B', '#4FBF83', '#FF7E52', '#B8AD9A', '#F97316'];
    const loop = course.loopMeters;
    // Viewing spots along the trail, with the finish straight packed tighter.
    // Point-to-point courses also draw a smaller crowd at the start.
    const zones = [0.0, 0.03, 0.06, 0.1, 0.16, 0.24, 0.33, 0.42, 0.51, 0.6, 0.69, 0.78, 0.86, 0.92, 0.96];
    const spots: XcSpot[] = [];
    for (let i = 0; i < XC_SPECTATOR_COUNT; i++) {
      const zone = zones[Math.floor(rng() * zones.length)];
      const nearFinish = zone > 0.9 || (!course.open && zone < 0.1);
      const nearStart = course.open && zone < 0.1;
      const near = nearFinish || nearStart;
      const u = (((zone + (rng() - 0.5) * (near ? 0.05 : 0.03)) % 1) + 1) % 1;
      const side = rng() < 0.5 ? -1 : 1;
      const lat = side * (4.6 + rng() * (near ? 2.6 : 1.9));
      const p = course.poseAt(u * loop, lat);
      const sx = 0.9 + rng() * 0.22;
      const sy = 0.8 + rng() * 0.44;
      // Stand outside the path, facing the runners.
      const rotY = Math.atan2(-p.nx * side, -p.nz * side) + (rng() - 0.5) * 0.5;
      const baseY = p.y + 0.34 * sy;
      dummy.position.set(p.x, baseY, p.z);
      dummy.rotation.set(0, rotY, 0);
      dummy.scale.set(sx, sy, sx);
      dummy.updateMatrix();
      m.setMatrixAt(i, dummy.matrix);
      spots.push({ x: p.x, y: baseY, z: p.z, rotY, sx, sy, phase: rng() * Math.PI * 2, speed: 0.8 + rng() * 0.8, cheer: near ? 1 : 0.55 });
      color.set(palette[Math.floor(rng() * palette.length)]);
      if (rng() < 0.3) color.multiplyScalar(0.74);
      m.setColorAt(i, color);
    }
    spotsRef.current = spots;
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
    (m.material as THREE.Material).needsUpdate = true;
    m.computeBoundingSphere();
  }, [course, spectatorGeo]);

  useFrame(({ clock }) => {
    const m = mesh.current;
    const spots = spotsRef.current;
    if (!m || !spots.length) return;
    const t = clock.elapsedTime;
    const hype = Math.min(1, Math.max(0, getHype ? getHype() : 0.25));
    const amp = 0.045 + hype * 0.28;
    const freq = 2.6 + hype * 4.2;
    for (let i = 0; i < spots.length; i++) {
      const s = spots[i];
      const wave = Math.sin(t * freq * s.speed + s.phase + s.x * 0.18);
      const jump = Math.max(0, wave) * amp * s.cheer;
      xcCrowdDummy.position.set(s.x, s.y + jump, s.z);
      xcCrowdDummy.rotation.set(0, s.rotY, Math.sin(t * freq * s.speed * 0.7 + s.phase) * (0.025 + hype * 0.11) * s.cheer);
      xcCrowdDummy.scale.set(s.sx, s.sy * (1 + jump * 0.35), s.sx);
      xcCrowdDummy.updateMatrix();
      m.setMatrixAt(i, xcCrowdDummy.matrix);
    }
    m.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh ref={mesh} args={[undefined, undefined, XC_SPECTATOR_COUNT]} frustumCulled={false} castShadow>
      <primitive object={spectatorGeo} attach="geometry" />
      <meshStandardMaterial roughness={0.9} />
    </instancedMesh>
  );
}

interface CrossCountrySceneProps {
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

export function CrossCountryScene({ setup, course, chevronColor = '#C6F135', getWeather, getHype, getTapeBroken }: CrossCountrySceneProps) {
  const lighting = setup.modeLighting === 'NIGHT' ? 'DUSK' : setup.modeLighting;
  const preset = LIGHTING_PRESETS[lighting];
  const baseFog = heightFogColor(lighting, preset.fogColor, 'xc');
  const baseFogDensity = heightFogDensity(lighting, 'xc');
  const loop = course.loopMeters;
  const open = course.open;
  const heightAt = useMemo(() => (x: number, z: number) => course.heightAt(x, z), [course]);

  const ribbons = useMemo(() => {
    const startPose = course.poseAt(0, 0);
    const endPose = course.poseAt(loop, 0);
    const startRot = Math.atan2(startPose.tx, startPose.tz);
    const endRot = Math.atan2(endPose.tx, endPose.tz);
    const edgeA = ribbonBetween(course, 0, loop, -3.15, 3.15, 300, 0.045);
    const path = ribbonBetween(course, 0, loop, -2.72, 2.72, 300, 0.085);
    // Loops share one line for start and finish; point-to-point courses get
    // a start line at the beginning and a finish line at the end.
    const startLine = open
      ? ribbonBetween(course, 0, 0.7, -2.6, 2.6, 2, 0.125)
      : ribbonBetween(course, loop - 0.35, loop + 0.35, -2.6, 2.6, 2, 0.125);
    const finishLine = open ? ribbonBetween(course, loop - 0.7, loop, -2.6, 2.6, 2, 0.125) : null;
    const mud = course.mudRanges.map(([a, b]) => ribbonBetween(course, a * loop, b * loop, -2.5, 2.5, 26, 0.115));
    return { edgeA, path, startLine, finishLine, mud, startPose, endPose, startRot, endRot };
  }, [course, loop, open]);

  useEffect(() => {
    return () => {
      ribbons.edgeA.dispose();
      ribbons.path.dispose();
      ribbons.startLine.dispose();
      ribbons.finishLine?.dispose();
      ribbons.mud.forEach((m) => m.dispose());
    };
  }, [ribbons]);

  const world = useMemo(
    () => ({ trail: getTrailTextures(), verge: getVergeTextures(), mud: getMudTextures() }),
    [],
  );

  return (
    <group>
      <SceneLights lighting={lighting} shadowRadius={135} getWeather={getWeather} />
      <Clouds tint={lighting === 'DUSK' ? '#FFD9C2' : '#FFFFFF'} getWeather={getWeather} />
      <fogExp2 attach="fog" args={[baseFog, baseFogDensity]} />
      <color attach="background" args={[preset.horizon]} />
      <WeatherFX
        weather={setup.weather}
        getWeather={getWeather}
        baseFogColor={baseFog}
        baseFogDensity={baseFogDensity}
        baseBackground={preset.horizon}
      />

      <Terrain heightAt={heightAt} />
      <Mountains />
      <Forest course={course} heightAt={heightAt} />
      <XcSpectators course={course} getHype={getHype} />

      {/* Path base, border and surface */}
      <mesh geometry={ribbons.edgeA} receiveShadow>
        <meshStandardMaterial map={world.verge.map} bumpMap={world.verge.bump} bumpScale={0.07} roughnessMap={world.verge.rough} roughness={1} />
      </mesh>
      <mesh geometry={ribbons.path} receiveShadow>
        <meshStandardMaterial map={world.trail.map} bumpMap={world.trail.bump} bumpScale={0.08} roughnessMap={world.trail.rough} roughness={1} />
      </mesh>
      {ribbons.mud.map((g, i) => (
        <mesh key={i} geometry={g} receiveShadow>
          <meshStandardMaterial
            map={world.mud.map}
            bumpMap={world.mud.bump}
            bumpScale={0.06}
            roughnessMap={world.mud.rough}
            roughness={1}
            metalness={0.05}
          />
        </mesh>
      ))}
      <mesh geometry={ribbons.startLine}>
        <meshBasicMaterial color="#F7EDD3" toneMapped={false} />
      </mesh>
      {ribbons.finishLine && (
        <mesh geometry={ribbons.finishLine}>
          <meshBasicMaterial color="#F7EDD3" toneMapped={false} />
        </mesh>
      )}

      <ChevronTrail chevrons={course.chevrons.map((c) => ({ ...c, y: c.y + 0.04 }))} color={chevronColor} />
      <ChuteFlags course={course} />

      <FinishArch
        position={[ribbons.startPose.x, ribbons.startPose.y + 0.1, ribbons.startPose.z]}
        rotationY={ribbons.startRot}
        width={7.6}
        height={4.0}
        accent={setup.venue.accent}
        label={open ? 'START' : 'FINISH'}
        sub={`${setup.venue.name} · ${setup.event.shortName}`}
        getTapeBroken={open ? undefined : getTapeBroken}
      />
      {open && (
        <FinishArch
          position={[ribbons.endPose.x, ribbons.endPose.y + 0.1, ribbons.endPose.z]}
          rotationY={ribbons.endRot}
          width={7.6}
          height={4.0}
          accent={setup.venue.accent}
          label="FINISH"
          sub={`${setup.venue.name} · ${setup.event.shortName}`}
          getTapeBroken={getTapeBroken}
        />
      )}
    </group>
  );
}
