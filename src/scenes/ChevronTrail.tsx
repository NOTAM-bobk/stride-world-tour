import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { getChevronTexture } from './sceneTextures';

interface ChevronTrailProps {
  chevrons: { x: number; y: number; z: number; angle: number; s: number }[];
  color: string;
  visible?: boolean;
}

/** Instanced glowing chevrons along the ideal racing line. */
export function ChevronTrail({ chevrons, color, visible = true }: ChevronTrailProps) {
  const mesh = useRef<THREE.InstancedMesh>(null);
  const texture = useMemo(() => getChevronTexture(), []);
  const material = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        map: texture ?? undefined,
        color: new THREE.Color(color),
        transparent: true,
        opacity: 0.88,
        depthWrite: false,
        toneMapped: false,
        side: THREE.DoubleSide,
      }),
    [texture, color],
  );

  useEffect(() => {
    const m = mesh.current;
    if (!m) return;
    const dummy = new THREE.Object3D();
    chevrons.forEach((c, i) => {
      dummy.position.set(c.x, c.y + 0.03, c.z);
      dummy.rotation.set(-Math.PI / 2, 0, 0);
      // Lay the chevron flat, then spin around world Y so it points along travel.
      dummy.rotation.order = 'YXZ';
      dummy.rotation.set(-Math.PI / 2, c.angle, 0);
      dummy.scale.set(1.15, 1.15, 1.15);
      dummy.updateMatrix();
      m.setMatrixAt(i, dummy.matrix);
    });
    m.instanceMatrix.needsUpdate = true;
    m.computeBoundingSphere();
  }, [chevrons]);

  useEffect(() => () => material.dispose(), [material]);

  useFrame(({ clock }) => {
    material.opacity = 0.74 + Math.sin(clock.elapsedTime * 3.2) * 0.14;
  });

  if (!chevrons.length) return null;
  return (
    <instancedMesh
      ref={mesh}
      args={[undefined, undefined, chevrons.length]}
      material={material}
      visible={visible}
      frustumCulled={false}
      renderOrder={2}
    />
  );
}
