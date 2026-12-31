import { useEffect, useMemo, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import type { GearLoadout, RunnerProfile } from '../types';
import { RunnerModel, lookForProfile, type RunnerAnim, type RunnerLook } from '../scenes/RunnerModel';
import { Flag } from './Flag';
import { Icon } from './Icon';
import { GLBoundary, GLFallback, useGLGuard } from './webgl';

interface ViewState {
  yaw: number;
  vel: number;
  dragging: boolean;
  auto: boolean;
  celebrateT: number; // < 0 means idle
}

function AthleteStage({
  profile,
  look,
  animRef,
  view,
}: {
  profile: RunnerProfile;
  look: RunnerLook;
  animRef: React.MutableRefObject<RunnerAnim>;
  view: React.MutableRefObject<ViewState>;
}) {
  const { camera } = useThree();
  const rig = useRef<THREE.Group>(null);

  useFrame(({ clock }, delta) => {
    const dt = Math.min(0.05, delta || 0.016);
    const t = clock.elapsedTime;
    const a = animRef.current;
    a.idleT = t;
    a.speed01 = 0;
    a.stridePhase = 0;
    a.jumpT = -1;
    if (view.current.celebrateT >= 0) {
      a.celebrate = profile.celebration;
      a.celebrateT = view.current.celebrateT;
      view.current.celebrateT += dt;
      if (view.current.celebrateT > 4.6) {
        view.current.celebrateT = -1;
        a.celebrate = null;
        a.celebrateT = -1;
      }
    } else {
      a.celebrate = null;
      a.celebrateT = -1;
    }
    if (view.current.dragging) {
      view.current.vel = 0;
    } else if (Math.abs(view.current.vel) > 0.001) {
      view.current.yaw += view.current.vel;
      view.current.vel *= Math.pow(0.92, dt * 60);
    } else if (view.current.auto) {
      view.current.yaw += dt * 0.32;
    }
    if (rig.current) rig.current.rotation.y = view.current.yaw;
    camera.lookAt(0, 1.05, 0);
  });

  return (
    <>
      <ambientLight intensity={0.55} />
      <directionalLight
        position={[2.2, 3.8, 3.4]}
        intensity={2.5}
        color="#FFF4E4"
        castShadow
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
        shadow-camera-left={-2}
        shadow-camera-right={2}
        shadow-camera-top={2.4}
        shadow-camera-bottom={-1}
        shadow-camera-near={0.5}
        shadow-camera-far={12}
        shadow-bias={-0.0005}
      />
      <pointLight position={[-2.6, 1.9, -1.8]} intensity={18} color={profile.colorPrimary} distance={9} />
      <pointLight position={[2.6, 1.5, -1.8]} intensity={14} color="#45D6C4" distance={9} />

      {/* Pedestal */}
      <mesh position={[0, -0.04, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <circleGeometry args={[1.3, 48]} />
        <meshStandardMaterial color="#2A2018" roughness={0.7} metalness={0.2} />
      </mesh>
      <mesh position={[0, 0.0, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.9, 44]} />
        <meshStandardMaterial color="#34291F" roughness={0.55} metalness={0.3} />
      </mesh>
      <mesh position={[0, 0.012, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.76, 0.83, 56]} />
        <meshBasicMaterial color={profile.colorPrimary} toneMapped={false} />
      </mesh>
      <mesh position={[0, 0.014, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[1.02, 1.045, 56]} />
        <meshBasicMaterial color={profile.colorSecondary} transparent opacity={0.55} toneMapped={false} />
      </mesh>
      <mesh position={[0, 0.006, 0.08]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.42, 24]} />
        <meshBasicMaterial color="#080503" transparent opacity={0.45} />
      </mesh>

      <group ref={rig} position={[0, 0, 0]}>
        <group scale={1.0}>
          <RunnerModel look={look} getAnim={() => animRef.current} />
        </group>
      </group>
    </>
  );
}

interface AthleteViewerProps {
  profile: RunnerProfile;
  gear: GearLoadout;
}

/**
 * Full 3D athlete card for the Train screen: a lit turntable view of the
 * runner in their current kit, drag to spin and a button to play their
 * signature celebration.
 */
export function AthleteViewer({ profile, gear }: AthleteViewerProps) {
  const look = useMemo(() => lookForProfile(profile, gear), [profile, gear]);
  const animRef = useRef<RunnerAnim>({
    stridePhase: 0,
    speed01: 0,
    celebrate: null,
    celebrateT: -1,
    idleT: 0,
    jumpT: -1,
    jumpDur: 0.36,
  });
  const view = useRef<ViewState>({ yaw: -0.45, vel: 0, dragging: false, auto: true, celebrateT: -1 });
  const drag = useRef<{ id: number; x: number } | null>(null);
  const guard = useGLGuard();

  useEffect(() => {
    // Restart the slow turn when the athlete changes.
    view.current.auto = true;
    view.current.vel = 0;
  }, [profile.hairStyle, profile.skinTone, profile.bibNumber]);

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('button')) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { id: e.pointerId, x: e.clientX };
    view.current.dragging = true;
    view.current.auto = false;
    view.current.vel = 0;
  };

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    const dx = e.clientX - d.x;
    d.x = e.clientX;
    view.current.yaw += dx * 0.011;
    view.current.vel = dx * 0.006;
  };

  const endDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    if (drag.current && drag.current.id === e.pointerId) {
      drag.current = null;
      view.current.dragging = false;
      view.current.vel = 0;
    }
  };

  const celebrate = () => {
    view.current.celebrateT = 0;
  };

  return (
    <div
      className="relative h-[330px] cursor-grab touch-none select-none overflow-hidden rounded-2xl border-2 border-ink-700 bg-[radial-gradient(ellipse_at_50%_35%,#4A3220_0%,#251B13_55%,#120D09_100%)] shadow-[0_5px_0_rgba(12,7,3,0.55)] active:cursor-grabbing sm:h-[430px]"
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
    >
      <GLBoundary resetKey={guard.key} onError={guard.onError}>
        <Canvas
          key={guard.key}
          shadows
          dpr={[1, 1.8]}
          gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
          camera={{ fov: 30, position: [0, 1.32, 4.6], near: 0.1, far: 40 }}
          className="!absolute inset-0"
          onCreated={guard.onCreated}
        >
          <AthleteStage profile={profile} look={look} animRef={animRef} view={view} />
        </Canvas>
      </GLBoundary>
      {guard.lost && (
        <GLFallback
          compact
          zClass="z-20"
          title="3D athlete interrupted"
          message="The browser lost the graphics connection (WebGL context lost). Restore the 3D athlete to keep spinning."
          onRestore={guard.restore}
        />
      )}

      <div className="pointer-events-none absolute left-3.5 top-3 flex items-start gap-2.5">
        <div>
          <div className="font-pixel text-[11px] font-bold uppercase tracking-wide text-gold">3D Athlete</div>
          <div className="font-display text-3xl leading-none sm:text-4xl">{profile.name}</div>
          <div className="text-xs text-chalk/65">{profile.school}</div>
        </div>
      </div>
      <div className="pointer-events-none absolute right-3.5 top-3 flex items-center gap-1.5">
        <Flag code={profile.countryCode} className="h-4 w-6" />
        <span className="chip bg-white/10 text-chalk/85">#{profile.bibNumber}</span>
      </div>

      <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-end justify-between gap-2 bg-gradient-to-t from-ink-950/85 to-transparent px-3.5 pb-3 pt-8">
        <span className="text-[11px] font-bold uppercase tracking-wide text-chalk/60">Drag to turn</span>
        <button type="button" className="btn-primary pointer-events-auto !px-3.5 !py-2 !text-xs" onClick={celebrate}>
          <Icon name="sparkle" className="h-3.5 w-3.5" /> Celebrate
        </button>
      </div>
    </div>
  );
}

export default AthleteViewer;
