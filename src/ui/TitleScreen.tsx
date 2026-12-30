import { useCallback, useMemo, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { EMPTY_GEAR } from '../data/gear';
import { useGameStore } from '../store/useGameStore';
import { useUiStore } from '../store/useUiStore';
import { defaultProfile } from '../simulation/progress';
import { RunnerModel, lookForProfile, type RunnerAnim } from '../scenes/RunnerModel';
import { Flag } from './Flag';
import { Icon } from './Icon';
import { GLBoundary, GLFallback, useGLGuard } from './webgl';
import { audioEngine } from '../audio/AudioEngine';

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
    camera.lookAt(0, 1.02, 0);
  });

  return (
    <>
      <ambientLight intensity={0.55} />
      <directionalLight position={[2.5, 4, 4]} intensity={2.6} color="#FFF4E4" />
      <pointLight position={[-3, 2, -2.5]} intensity={26} color="#E8552F" distance={12} />
      <pointLight position={[3.2, 1.6, -2.2]} intensity={22} color="#46D4F5" distance={12} />
      <pointLight position={[0, 0.4, 3]} intensity={5} color="#FFC53D" distance={7} />

      {/* Podium: one full track disc that stays inside the frame */}
      <mesh position={[0, -0.06, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[1.62, 48]} />
        <meshStandardMaterial color="#10233C" roughness={0.55} metalness={0.3} />
      </mesh>
      <mesh position={[0, 0.012, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[1.3, 1.38, 64]} />
        <meshBasicMaterial color="#E8552F" toneMapped={false} />
      </mesh>
      <mesh position={[0, 0.012, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.9, 0.935, 64]} />
        <meshBasicMaterial color="#C6F135" transparent opacity={0.75} toneMapped={false} />
      </mesh>
      {/* fake contact shadow */}
      <mesh position={[0, 0.02, 0.05]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.45, 24]} />
        <meshBasicMaterial color="#04080F" transparent opacity={0.5} />
      </mesh>

      <group ref={rig} position={[0, 0.02, 0]}>
        <group scale={1.12}>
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
  const toast = useUiStore((s) => s.showToast);
  const titleGl = useGLGuard();

  const hasActive = !!career && !career.retired;
  const hasCareer = !!career;
  const retired = !!career?.retired;

  const startNew = () => {
    if (hasCareer && !window.confirm('Starting a new career replaces your current career. Export a save first from Settings if you want to keep it. Continue?')) {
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
      {/* Lane rings behind the runner: flat track lanes, no glow. */}
      <div className="pointer-events-none absolute inset-0" aria-hidden="true">
        <div className="absolute -right-56 top-1/2 hidden h-[46rem] w-[46rem] -translate-y-1/2 rounded-full border-[14px] border-ink-800 lg:block" />
        <div className="absolute -right-20 top-1/2 hidden h-[32rem] w-[32rem] -translate-y-1/2 rounded-full border-[8px] border-flame/25 lg:block" />
      </div>

      <div className="relative mx-auto flex min-h-screen max-w-6xl flex-col px-4 pb-6 pt-4 sm:px-6 sm:pt-6">
        <header className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="grid h-10 w-10 place-items-center rounded-xl border-2 border-ink-950 bg-gold text-ink-950 shadow-[0_3px_0_#8a6412]">
              <Icon name="bolt" className="h-5 w-5" />
            </span>
            <span className="font-display text-2xl leading-none tracking-wide">
              Stride <span className="hidden text-flame sm:inline">/</span>{' '}
              <span className="hidden sm:inline">World Tour</span>
            </span>
          </div>
          <button type="button" className="btn-ghost !px-3.5 !py-2.5 !text-xs" onClick={() => openModal('settings')}>
            <Icon name="settings" className="h-4 w-4" /> Settings
          </button>
        </header>

        <main className="grid flex-1 items-center gap-4 py-6 lg:grid-cols-[1.02fr_0.98fr]">
          <section className="relative z-10">
            <div className="inline-flex items-center gap-2 rounded-lg border-2 border-ink-700 bg-ink-850 px-3 py-1.5 font-pixel text-xs font-bold uppercase tracking-wide text-gold">
              <Icon name="flag" className="h-4 w-4" /> Arcade track &amp; field career
            </div>
            <h1 className="h-display mt-3 text-[5.5rem] leading-[0.8] text-chalk sm:text-[8rem] lg:text-[9rem]">
              STRIDE<span className="text-flame">.</span>
            </h1>
            <div className="mt-2 inline-flex -rotate-1 items-center rounded-xl border-2 border-ink-950 bg-flame px-4 py-1.5 shadow-[0_5px_0_#8f2b12]">
              <span className="font-display text-2xl leading-none tracking-wide text-white sm:text-3xl">World Tour</span>
            </div>
            <p className="mt-5 max-w-md text-base leading-relaxed text-chalk/70 sm:text-lg">
              From high school JV to the Olympic final. Build a runner, pick your events, outkick rivals and turn
              a 52-week calendar into a Hall of Fame career.
            </p>

            <div className="mt-6 flex max-w-md flex-col gap-3">
              {hasActive && (
                <button type="button" className="btn-lime w-full !py-4 !text-lg" onClick={continueCareer}>
                  <Icon name="play" className="h-5 w-5" /> Continue Career
                  <span className="ml-auto hidden font-sans text-xs font-bold normal-case tracking-normal opacity-75 sm:inline">
                    {career!.profile.name} · Yr {career!.year} Wk {career!.week}
                  </span>
                </button>
              )}
              {retired && (
                <button type="button" className="btn-lime w-full !py-4 !text-lg" onClick={continueCareer}>
                  <Icon name="trophy" className="h-5 w-5" /> View Hall of Fame
                </button>
              )}
              {!hasActive && !retired && (
                <button type="button" className="btn-primary w-full !py-4 !text-lg" onClick={startNew}>
                  <Icon name="play" className="h-5 w-5" /> Start Your Career
                </button>
              )}
              <div className="grid grid-cols-2 gap-3">
                {hasActive && (
                  <button type="button" className="btn-ghost !py-3.5" onClick={startNew}>
                    <Icon name="sparkle" className="h-4 w-4" /> New Career
                  </button>
                )}
                <button
                  type="button"
                  className={`btn-ghost !py-3.5 ${hasActive ? '' : 'col-span-2'}`}
                  onClick={() => navigate('hall')}
                >
                  <Icon name="trophy" className="h-4 w-4 text-gold" /> Trophy Room
                  {trophyRoom.length > 0 && (
                    <span className="rounded-md bg-gold px-1.5 py-0.5 text-[11px] font-bold leading-none text-ink-950">{trophyRoom.length}</span>
                  )}
                </button>
              </div>
            </div>

            {hasActive && (
              <button
                type="button"
                className="mt-3 flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-chalk/60 hover:text-chalk/80"
                onClick={() => {
                  toast('Export or import a save from Settings.', 'info');
                  openModal('settings');
                }}
              >
                <Icon name="download" className="h-3.5 w-3.5" /> Export / import save
              </button>
            )}
          </section>

          {/* 3D runner */}
          <section className="relative h-[300px] sm:h-[420px] lg:h-[540px]">
            <div className="absolute inset-0">
              <GLBoundary resetKey={titleGl.key} onError={titleGl.onError}>
                <Canvas
                  key={titleGl.key}
                  dpr={[1, 1.8]}
                  gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
                  camera={{ fov: 30, position: [0.65, 1.55, 7.06], near: 0.1, far: 60 }}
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
          </section>
        </main>

        <footer className="relative z-10 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t-2 border-ink-800 pt-4 text-xs font-bold uppercase tracking-wide text-chalk/60">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <span className="text-chalk/75">9 events</span>
            <span className="text-chalk/75">12 venues</span>
            <span className="text-chalk/75">7 ranks</span>
            <span>400m to 10,000m · Steeplechase · Cross Country · Olympics</span>
          </div>
          <div className="flex items-center gap-3">
            {hasActive && (
              <span className="inline-flex items-center gap-1.5 normal-case text-chalk/60">
                <Flag code={career!.profile.countryCode} className="h-3.5 w-5" /> {career!.profile.name}
              </span>
            )}
            <span className="normal-case">Autosaves in this browser</span>
          </div>
        </footer>
      </div>
    </div>
  );
}
