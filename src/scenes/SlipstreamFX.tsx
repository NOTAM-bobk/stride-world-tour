import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import type { RaceEngine } from '../race/raceEngine';
import { clamp } from '../utils/hash';

const MAX_RUNNERS = 16;
const RIBBONS_PER_RUNNER = 8;
const MAX_INSTANCES = MAX_RUNNERS * RIBBONS_PER_RUNNER;

function seedFor(id: string): number {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) % 9973;
  return h;
}

/**
 * Slipstream air ribbons: short white streaks that flow past a runner's shoulders and
 * fan out behind them while they sit in another runner's draft. Each streak is turned
 * toward the camera around its travel axis (a "cylindrical billboard") so it stays
 * visible from the chase camera, the first-person view and the photo-finish camera.
 */
export function SlipstreamFX({ engine }: { engine: RaceEngine }) {
  const mesh = useRef<THREE.InstancedMesh>(null);
  const timeRef = useRef(0);
  const material = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        color: '#FFFFFF',
        transparent: true,
        opacity: 0.58,
        depthWrite: false,
        toneMapped: false,
        side: THREE.DoubleSide,
      }),
    [],
  );
  const scratch = useMemo(
    () => ({
      tangent: new THREE.Vector3(),
      toCam: new THREE.Vector3(),
      side: new THREE.Vector3(),
      xAxis: new THREE.Vector3(),
      yAxis: new THREE.Vector3(),
      matrix: new THREE.Matrix4(),
    }),
    [],
  );

  useEffect(() => () => material.dispose(), [material]);

  useFrame((state, delta) => {
    const m = mesh.current;
    if (!m) return;
    const dt = Math.min(0.05, delta || 0.016);
    timeRef.current += dt;
    const t = timeRef.current;
    const course = engine.course;
    const drafting = engine.runners.filter((r) => r.drafting && !r.finished);
    if (!drafting.length) {
      if (m.visible) m.visible = false;
      return;
    }
    m.visible = true;
    const camPos = state.camera.position;
    const { tangent, toCam, side, xAxis, yAxis, matrix } = scratch;
    let idx = 0;
    for (let ri = 0; ri < drafting.length && ri < MAX_RUNNERS; ri++) {
      const r = drafting[ri];
      const seed = seedFor(r.id);
      const flow = 0.62 + clamp(r.v / 9.5, 0, 1.3) * 0.34;
      for (let k = 0; k < RIBBONS_PER_RUNNER; k++) {
        const phase = (t * flow + seed * 0.013 + k / RIBBONS_PER_RUNNER + (seed % 7) * 0.11) % 1;
        // Start near the runner's shoulders and stream backwards, widening into the slipstream cone.
        const sPos = r.s + 0.9 - phase * 5.6;
        const dir = k % 2 === 0 ? 1 : -1;
        const latOff = dir * (0.32 + phase * 0.78 + ((k * 29 + seed) % 10) * 0.014);
        const lat = clamp(r.lat + latOff, course.latMin, course.latMax);
        const pose = course.poseAt(sPos, lat);
        const height = 0.55 + (((k * 37 + seed) % 11) / 10) * 1.15 + phase * 0.18;
        const px = pose.x;
        const py = pose.y + height;
        const pz = pose.z;
        const fade = Math.sin(clamp(phase, 0, 1) * Math.PI); // fade in and out along the flow
        const width = 0.05 + fade * 0.075;
        const len = 0.55 + fade * 1.65;

        tangent.set(pose.tx, 0, pose.tz).normalize();
        toCam.set(camPos.x - px, camPos.y - py, camPos.z - pz);
        side.crossVectors(tangent, toCam);
        if (side.lengthSq() < 1e-6) side.set(0, 1, 0);
        side.normalize();
        xAxis.crossVectors(tangent, side).multiplyScalar(width);
        yAxis.copy(tangent).multiplyScalar(len);
        matrix.makeBasis(xAxis, yAxis, side);
        matrix.setPosition(px, py, pz);
        m.setMatrixAt(idx++, matrix);
      }
    }
    const zero = scratch.matrix.identity().makeScale(0, 0, 0).setPosition(0, -100, 0);
    for (let i = idx; i < MAX_INSTANCES; i++) m.setMatrixAt(i, zero);
    m.instanceMatrix.needsUpdate = true;
    material.opacity = 0.52 + Math.sin(t * 6) * 0.07;
  });

  return (
    <instancedMesh
      ref={mesh}
      args={[undefined, undefined, MAX_INSTANCES]}
      material={material}
      frustumCulled={false}
      visible={false}
      renderOrder={3}
    >
      <planeGeometry args={[1, 1]} />
    </instancedMesh>
  );
}
