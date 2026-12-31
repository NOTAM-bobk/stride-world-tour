import { useCallback, useMemo, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { EMPTY_GEAR } from '../data/gear';
import { RANKS } from '../data/ranks';
import { useGameStore } from '../store/useGameStore';
import { useUiStore } from '../store/useUiStore';
import { defaultProfile } from '../simulation/progress';
import { RunnerModel, lookForProfile, type RunnerAnim } from '../scenes/RunnerModel';
import { Flag } from './Flag';
import { Icon } from './Icon';
import { GLBoundary, GLFallback, useGLGuard } from './webgl';
import { audioEngine } from '../audio/AudioEngine';

const TOUR_STATS: [string, string][] = [
  ['9', 'Events'],
  ['12', 'Venues'],
  ['7', 'Ranks'],
];

function HeroRunner() {
  const look = useMemo(() => lookForProfile(defaultProfile(), EMPTY_GEAR), []);
  const anim = useRef<RunnerAnim>({
    stridePhase: 0,
    speed01: 0.92,
    celebrate: null,
    celebrateT: -1,
    idleT: 0,
    jumpT: -1,
    jumpDur: 0.36,
  });
  const getAnim = useCallback(() => anim.current, []);
  const rig = useRef<THREE.Group>(null);
  const { camera } = useThree();

  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    anim.current.stridePhase = t * 13.5;
    anim.current.speed01 = 0.94;
    anim.current.idleT = t;
    if (rig.current) {
      rig.current.rotation.y = Math.sin(t * 0.45) * 0.32 - 0.1;
    }
    camera.lookAt(0, 1.04, 0);
  });

  return (
    <>
      <ambientLight intensity={0.6} />
      <directionalLight position={[2.5, 4, 4]} intensity={2.6} color="#FFF1DC" />
      <pointLight position={[-3, 2, -2.5]} intensity={26} color="#E8552F" distance={12} />
      <pointLight position={[3.2, 1.6, -2.2]} intensity={20} color="#45D6C4" distance={12} />
      <pointLight position={[0, 0.4, 3]} intensity={5} color="#FFC53D" distance={7} />

      {/* Clay track podium: one full disc that stays inside the frame */}
      <mesh position={[0, -0.06, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[1.62, 48]} />
        <meshStandardMaterial color="#2E2319" roughness={0.6} metalness={0.25} />
      </mesh>
      <mesh position={[0, 0.012, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[1.52, 1.6, 64]} />
        <meshBasicMaterial color="#F7EDD3" transparent opacity={0.22} toneMapped={false} />
      </mesh>
      <mesh position={[0, 0.012, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[1.3, 1.38, 64]} />
        <meshBasicMaterial color="#E8552F" toneMapped={false} />
      </mesh>
      <mesh position={[0, 0.012, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.9, 0.935, 64]} />
        <meshBasicMaterial color="#FFC53D" transparent opacity={0.8} toneMapped={false} />
      </mesh>
      {/* fake contact shadow */}
      <mesh position={[0, 0.02, 0.05]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.45, 24]} />
        <meshBasicMaterial color="#0B0705" transparent opacity={0.55} />
      </mesh>

      <group ref={rig} position={[0, 0.02, 0]}>
        <group scale={1.16}>
          <RunnerModel look={look} getAnim={getAnim} />
        </group>
      </group>
    </>
  );
}

export function TitleScreen() {
  const career = useGameStore((s) => s.career);
  const trophyRoom = useGameStore((s) => s.trophyRoom);
  const navigate = useUiStore((s) => s.navigate);
  const openModal = useUiStore((s) => s.openModal);
  const titleGl = useGLGuard();

  const hasActive = !!career && !career.retired;
  const retired = !!career?.retired;
  const hasSave = hasActive || retired;
  const rank = career ? RANKS[career.rank] : null;

  const startNew = () => {
    if (hasSave && !window.confirm('Starting a new career replaces your current one. Export a save from Settings first to keep it. Continue?')) {
      return;
    }
    audioEngine.unlock();
    audioEngine.playUI('confirm');
    navigate('create');
  };

  const continueCareer = () => {
    audioEngine.unlock();
    audioEngine.playUI('confirm');
    if (career?.retired) navigate('hall');
    else navigate('hub');
  };

  return (
    <div className="relative min-h-screen overflow-hidden bg-ink-950">
      {/* Dithered curtain + warm lane rings behind the stage */}
      <div className="pointer-events-none absolute inset-0 pixel-dither opacity-80" aria-hidden="true" />
      <div className="pointer-events-none absolute -right-48 top-1/2 hidden h-[48rem] w-[48rem] -translate-y-1/2 rounded-full border-[18px] border-ink-900 lg:block" aria-hidden="true" />
      <div className="pointer-events-none absolute -right-32 top-1/2 hidden h-[35rem] w-[35rem] -translate-y-1/2 rounded-full border-[10px] border-flame/20 lg:block" aria-hidden="true" />
      <div className="pointer-events-none absolute -right-20 top-1/2 hidden h-[23rem] w-[23rem] -translate-y-1/2 rounded-full border-[6px] border-gold/15 lg:block" aria-hidden="true" />

      <div className="relative mx-auto flex min-h-screen max-w-6xl flex-col px-4 pb-5 pt-4 sm:px-6 sm:pt-6">
        <header className="flex items-center justify-between gap-3">
          <span
            className="grid h-11 w-11 place-items-center rounded-lg border-2 border-ink-950 bg-gold text-ink-950 shadow-[0_4px_0_#8a6412]"
            aria-hidden="true"
          >
            <Icon name="medal" className="h-6 w-6" />
          </span>
          <button type="button" className="btn-ghost !px-3.5 !py-2.5 !text-xs" onClick={() => openModal('settings')}>
            <Icon name="settings" className="h-4 w-4" /> Settings
          </button>
        </header>

        <main className="grid flex-1 items-center gap-6 py-6 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)] lg:gap-10 lg:py-4">
          {/* Title + main menu */}
          <section className="relative z-10 flex flex-col items-start">
            <h1 className="h-display text-shadow-pixel text-[4.4rem] leading-[0.82] tracking-[0.02em] text-chalk sm:text-[6rem] lg:text-[7rem] xl:text-[7.75rem]">
              <span className="block">Road to</span>
              <span className="block text-gold">Olympics</span>
            </h1>
            <div className="mt-4 inline-flex -rotate-1 items-center rounded-lg border-2 border-ink-950 bg-flame px-4 py-1.5 shadow-[0_5px_0_#7E2A10] sm:mt-5">
              <span className="font-pixel text-xl font-bold uppercase leading-none tracking-wide text-white sm:text-2xl">
                World Tour
              </span>
            </div>
            <p className="mt-5 max-w-md text-base leading-snug text-chalk/75 sm:text-lg">
              From high-school JV to the Olympic final.
            </p>

            <div className="panel mt-6 w-full max-w-md p-3 sm:p-4">
              {hasActive && career && (
                <div className="mb-3 flex items-center gap-3 rounded-lg border-2 border-ink-700 bg-ink-900 px-3 py-2.5">
                  <Flag code={career.profile.countryCode} className="h-5 w-8 shrink-0" />
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-display text-2xl leading-none">{career.profile.name}</div>
                    <div className="mt-0.5 truncate text-xs font-bold uppercase tracking-wide text-chalk/60">
                      {rank?.name} · Year {career.year} · Week {career.week}
                    </div>
                  </div>
                </div>
              )}

              <div className="flex flex-col gap-2.5">
                {hasActive && (
                  <button type="button" className="btn-lime w-full !py-4 !text-lg" onClick={continueCareer}>
                    <Icon name="play" className="h-5 w-5" /> Continue Career
                  </button>
                )}
                {retired && (
                  <button type="button" className="btn-lime w-full !py-4 !text-lg" onClick={continueCareer}>
                    <Icon name="trophy" className="h-5 w-5" /> View Hall of Fame
                  </button>
                )}
                {!hasSave && (
                  <button type="button" className="btn-primary w-full !py-4 !text-lg" onClick={startNew}>
                    <Icon name="play" className="h-5 w-5" /> Start Career
                  </button>
                )}
                <div className={`grid gap-2.5 ${hasSave ? 'grid-cols-2' : 'grid-cols-1'}`}>
                  {hasSave && (
                    <button type="button" className="btn-ghost !py-3.5" onClick={startNew}>
                      <Icon name="sparkle" className="h-4 w-4" /> New Career
                    </button>
                  )}
                  <button type="button" className="btn-ghost !py-3.5" onClick={() => navigate('hall')}>
                    <Icon name="trophy" className="h-4 w-4 text-gold" /> Trophy Room
                    {trophyRoom.length > 0 && (
                      <span className="rounded-md bg-gold px-1.5 py-0.5 text-[11px] font-bold leading-none text-ink-950">
                        {trophyRoom.length}
                      </span>
                    )}
                  </button>
                </div>
              </div>
            </div>
          </section>

          {/* Attract-mode stage: 3D runner in a chunky arcade frame */}
          <section className="relative w-full">
            <div className="panel overflow-hidden">
              <div className="relative h-[280px] overflow-hidden bg-ink-900 sm:h-[360px] lg:h-[440px]">
                <div className="pointer-events-none absolute inset-0 pixel-dither opacity-70" aria-hidden="true" />
                <div
                  className="pointer-events-none absolute left-1/2 top-[44%] h-52 w-52 -translate-x-1/2 -translate-y-1/2 rounded-full border-[6px] border-gold/15 bg-gold/[0.06] sm:h-72 sm:w-72"
                  aria-hidden="true"
                />
                <div className="absolute inset-0">
                  <GLBoundary resetKey={titleGl.key} onError={titleGl.onError}>
                    <Canvas
                      key={titleGl.key}
                      dpr={[1, 1.8]}
                      gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
                      camera={{ fov: 30, position: [0.6, 1.5, 6.55], near: 0.1, far: 60 }}
                      onCreated={titleGl.onCreated}
                    >
                      <HeroRunner />
                    </Canvas>
                  </GLBoundary>
                  {titleGl.lost && (
                    <GLFallback
                      compact
                      zClass="z-20"
                      title="3D runner interrupted"
                      message="The browser lost the graphics connection (WebGL context lost). Restore the 3D view to see the runner again."
                      onRestore={titleGl.restore}
                    />
                  )}
                </div>
                <div className="pointer-events-none absolute inset-0 pixel-scan opacity-50" aria-hidden="true" />
              </div>

              <div className="grid grid-cols-3 border-t-2 border-ink-700 bg-ink-900">
                {TOUR_STATS.map(([value, label], i) => (
                  <div
                    key={label}
                    className={`flex items-baseline justify-center gap-2 px-2 py-3 ${i > 0 ? 'border-l-2 border-ink-700' : ''}`}
                  >
                    <span className="font-display text-3xl leading-none text-gold">{value}</span>
                    <span className="text-xs font-bold uppercase tracking-wide text-chalk/65">{label}</span>
                  </div>
                ))}
              </div>
            </div>
          </section>
        </main>

        <footer className="relative z-10 border-t-2 border-ink-800 pt-4 text-xs font-bold uppercase tracking-wide text-chalk/55">
          Progress saves automatically in this browser.
        </footer>
      </div>
    </div>
  );
}
