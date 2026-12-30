import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { xcHeightAt, type Course } from '../race/course';
import type { RaceSetup } from '../types';
import { LIGHTING_PRESETS, SceneLights } from './SkyDome';
import { photoMap, photoNormal, planarUV } from './photoTextures';
import { ChevronTrail } from './ChevronTrail';
import { FinishArch } from './FinishArch';
import { mulberry32 } from '../utils/hash';
import { makeBroadleafCanopy, makeBushClump, makeConiferFoliage } from './runnerGeometries';

const MUD_PATCHES: [number, number][] = [
  [0.14, 0.22],
  [0.52, 0.6],
  [0.83, 0.89],
];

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
    uvs.push(0, (i / segments) * 6, 1, (i / segments) * 6);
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

function Terrain() {
  const geo = useMemo(() => {
    const g = new THREE.PlaneGeometry(280, 230, 84, 68);
    g.rotateX(-Math.PI / 2);
    const pos = g.attributes.position as THREE.BufferAttribute;
    const colors = new Float32Array(pos.count * 3);
    const cA = new THREE.Color('#B9C9A8');
    const cB = new THREE.Color('#E6EFD9');
    const cC = new THREE.Color('#F2EBC8');
    const tmp = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const h = xcHeightAt(x, z);
      pos.setY(i, h - 0.05);
      const noise = 0.5 + 0.5 * Math.sin(x * 0.13 + 1.3) * Math.cos(z * 0.11 - 0.6);
      let t = Math.min(1, Math.max(0, (h + 2.2) / 4.6)) * 0.55 + noise * 0.45;
      tmp.copy(cA).lerp(cB, t);
      const warm = Math.min(1, Math.max(0, (h - 1.4) / 2.6));
      tmp.lerp(cC, warm * 0.45);
      // Darker edges near the boundary so the horizon fades naturally.
      const edge = Math.min(1, Math.min(140 - Math.abs(x), 115 - Math.abs(z)) / 30);
      tmp.multiplyScalar(0.82 + 0.18 * edge);
      colors[i * 3] = tmp.r;
      colors[i * 3 + 1] = tmp.g;
      colors[i * 3 + 2] = tmp.b;
    }
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    g.computeVertexNormals();
    return g;
  }, []);

  const map = useMemo(() => photoMap('meadow', 40, 33), []);
  const nrm = useMemo(() => photoNormal('meadow', 40, 33), []);
  useEffect(
    () => () => {
      geo.dispose();
      map?.dispose();
      nrm?.dispose();
    },
    [geo, map, nrm],
  );

  return (
    <mesh geometry={geo} receiveShadow>
      <meshStandardMaterial map={map} normalMap={nrm} vertexColors roughness={1} />
    </mesh>
  );
}

function Forest({ course }: { course: Course }) {
  const trunkRef = useRef<THREE.InstancedMesh>(null);
  const leafRef = useRef<THREE.InstancedMesh>(null);
  const broadRef = useRef<THREE.InstancedMesh>(null);
  const bushRef = useRef<THREE.InstancedMesh>(null);
  const rockRef = useRef<THREE.InstancedMesh>(null);
  // High-poly instanced foliage: four-tier conifers, rounded broadleaf canopies and bush clumps.
  const coniferGeo = useMemo(() => makeConiferFoliage(), []);
  const broadGeo = useMemo(() => makeBroadleafCanopy(), []);
  const bushGeo = useMemo(() => makeBushClump(), []);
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
        const y = xcHeightAt(x, z);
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
        col.set(placed % 3 === 0 ? '#5B3A22' : '#6B4527');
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
        const y = xcHeightAt(x, z);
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
        const y = xcHeightAt(x, z);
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
  }, [pathPts]);

  return (
    <group>
      <instancedMesh ref={trunkRef} args={[undefined, undefined, 120]} frustumCulled={false} castShadow>
        <cylinderGeometry args={[0.19, 0.34, 2.2, 16]} />
        <meshStandardMaterial roughness={0.95} />
      </instancedMesh>
      <instancedMesh ref={leafRef} args={[undefined, undefined, 82]} frustumCulled={false} castShadow>
        <primitive object={coniferGeo} attach="geometry" />
        <meshStandardMaterial roughness={0.92} />
      </instancedMesh>
      <instancedMesh ref={broadRef} args={[undefined, undefined, 38]} frustumCulled={false} castShadow>
        <primitive object={broadGeo} attach="geometry" />
        <meshStandardMaterial roughness={0.92} />
      </instancedMesh>
      <instancedMesh ref={bushRef} args={[undefined, undefined, 80]} frustumCulled={false}>
        <primitive object={bushGeo} attach="geometry" />
        <meshStandardMaterial roughness={0.95} />
      </instancedMesh>
      <instancedMesh ref={rockRef} args={[undefined, undefined, 36]} frustumCulled={false}>
        <dodecahedronGeometry args={[1, 1]} />
        <meshStandardMaterial color="#8C97A3" roughness={0.95} flatShading />
      </instancedMesh>
    </group>
  );
}

function Mountains({ tint }: { tint: string }) {
  const tex = useMemo(() => {
    const t = photoMap('mountains', 3, 1);
    if (t) t.wrapT = THREE.ClampToEdgeWrapping;
    return t;
  }, []);
  useEffect(() => () => tex?.dispose(), [tex]);
  return (
    <mesh position={[0, 26, 0]} renderOrder={-5}>
      <cylinderGeometry args={[262, 262, 92, 72, 1, true]} />
      <meshBasicMaterial map={tex} color={tint} transparent alphaTest={0.08} side={THREE.BackSide} fog={false} depthWrite={false} />
    </mesh>
  );
}

function ChuteFlags({ course }: { course: Course }) {
  const colors = ['#E8552F', '#FFC53D', '#46D4F5', '#C6F135', '#F5F1E6', '#E23D6D', '#7B5BE8'];
  const flags: { pos: [number, number, number]; rotY: number; color: string }[] = [];
  for (let s = 6; s <= course.loopMeters - 12; s += 18) {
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
            <meshStandardMaterial color="#F5F1E6" roughness={0.6} />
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

interface CrossCountrySceneProps {
  setup: RaceSetup;
  course: Course;
  chevronColor?: string;
}

export function CrossCountryScene({ setup, course, chevronColor = '#C6F135' }: CrossCountrySceneProps) {
  const lighting = setup.modeLighting === 'NIGHT' ? 'DUSK' : setup.modeLighting;
  const preset = LIGHTING_PRESETS[lighting];
  const loop = course.loopMeters;

  const ribbons = useMemo(() => {
    const centerLine = course.poseAt(0, 0);
    const startRot = Math.atan2(centerLine.tx, centerLine.tz);
    const edgeA = planarUV(ribbonBetween(course, 0, loop, -3.15, 3.15, 300, 0.045), 3);
    const path = planarUV(ribbonBetween(course, 0, loop, -2.72, 2.72, 300, 0.085), 3);
    const startLine = ribbonBetween(course, loop - 0.35, loop + 0.35, -2.6, 2.6, 2, 0.125);
    const mud = MUD_PATCHES.map(([a, b]) => planarUV(ribbonBetween(course, a * loop, b * loop, -2.5, 2.5, 26, 0.115), 2.5));
    return { edgeA, path, startLine, mud, centerLine, startRot };
  }, [course, loop]);

  useEffect(() => {
    return () => {
      ribbons.edgeA.dispose();
      ribbons.path.dispose();
      ribbons.startLine.dispose();
      ribbons.mud.forEach((m) => m.dispose());
    };
  }, [ribbons]);

  const pathTex = useMemo(
    () => ({ dirt: photoMap('dirt'), dirtN: photoNormal('dirt'), mud: photoMap('mud'), mudN: photoNormal('mud') }),
    [],
  );
  useEffect(() => () => Object.values(pathTex).forEach((t) => t?.dispose()), [pathTex]);

  const archPos: [number, number, number] = [ribbons.centerLine.x, ribbons.centerLine.y, ribbons.centerLine.z];

  return (
    <group>
      <SceneLights lighting={lighting} shadowRadius={135} />
      <fog attach="fog" args={[preset.fogColor, 75, 300]} />
      <color attach="background" args={[preset.horizon]} />

      <Terrain />
      <Mountains tint={lighting === 'DUSK' ? '#E0B0A0' : lighting === 'TWILIGHT' ? '#B8A8D8' : '#E6EEF4'} />
      <Forest course={course} />

      {/* Path base, border and surface */}
      <mesh geometry={ribbons.edgeA} receiveShadow>
        <meshStandardMaterial map={pathTex.dirt} normalMap={pathTex.dirtN} color="#8A7460" roughness={1} />
      </mesh>
      <mesh geometry={ribbons.path} receiveShadow>
        <meshStandardMaterial map={pathTex.dirt} normalMap={pathTex.dirtN} roughness={0.95} />
      </mesh>
      {ribbons.mud.map((g, i) => (
        <mesh key={i} geometry={g} receiveShadow>
          <meshStandardMaterial map={pathTex.mud} normalMap={pathTex.mudN} roughness={0.45} metalness={0.05} />
        </mesh>
      ))}
      <mesh geometry={ribbons.startLine}>
        <meshBasicMaterial color="#F8F4E8" toneMapped={false} />
      </mesh>

      <ChevronTrail chevrons={course.chevrons.map((c) => ({ ...c, y: c.y + 0.04 }))} color={chevronColor} />
      <ChuteFlags course={course} />

      <FinishArch
        position={[archPos[0], archPos[1] + 0.1, archPos[2]]}
        rotationY={ribbons.startRot}
        width={7.6}
        height={4.0}
        accent={setup.venue.accent}
        label="FINISH"
        sub={`${setup.venue.name} · ${setup.event.shortName}`}
      />
    </group>
  );
}
