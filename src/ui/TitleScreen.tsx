import { useCallback, useMemo, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { EMPTY_GEAR } from '../data/gear';
import { useGameStore } from '../store/useGameStore';
import { useUiStore } from '../store/useUiStore';
import { useSettingsStore } from '../store/useSettingsStore';
import { defaultProfile } from '../simulation/progress';
import { RunnerModel, lookForProfile, type RunnerAnim } from '../scenes/RunnerModel';
import { Flag } from './Flag';
import { Icon } from './Icon';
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
    camera.lookAt(0, 1.12, 0);
  });

  return (
    <>
      <ambientLight intensity={0.55} />
      <directionalLight position={[2.5, 4, 4]} intensity={2.6} color="#FFF4E4" />
      <pointLight position={[-3, 2, -2.5]} intensity={26} color="#E8552F" distance={12} />
      <pointLight position={[3.2, 1.6, -2.2]} intensity={22} color="#46D4F5" distance={12} />
      <pointLight position={[0, 0.4, 3]} intensity={5} color="#FFC53D" distance={7} />

      {/* Podium */}
      <mesh position={[0, -0.06, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[2.05, 48]} />
        <meshStandardMaterial color="#0D1B30" roughness={0.55} metalness={0.3} />
      </mesh>
      <mesh position={[0, 0.012, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[1.62, 1.72, 64]} />
        <meshBasicMaterial color="#E8552F" toneMapped={false} />
      </mesh>
      <mesh position={[0, 0.012, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[1.15, 1.19, 64]} />
        <meshBasicMaterial color="#C6F135" transparent opacity={0.75} toneMapped={false} />
      </mesh>
      {/* fake contact shadow */}
      <mesh position={[0, 0.02, 0.05]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.55, 24]} />
        <meshBasicMaterial color="#04080F" transparent opacity={0.5} />
      </mesh>

      <group ref={rig} position={[0, 0.02, 0]}>
        <group scale={1.18}>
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
      {/* backdrop */}
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute inset-0 bg-[radial-gradient(1200px_700px_at_78%_38%,rgba(232,85,47,0.22),transparent_62%),radial-gradient(900px_600px_at_8%_92%,rgba(70,212,245,0.14),transparent_60%)]" />
        <div className="absolute inset-0 opacity-[0.07] [background-image:repeating-linear-gradient(115deg,transparent_0_46px,rgba(245,241,230,0.9)_46px_48px)]" />
        <div className="absolute -left-24 top-1/3 hidden h-[560px] w-[1500px] -rotate-[14deg] bg-flame/10 lg:block" />
        <div className="absolute -left-24 top-1/3 hidden h-[4px] w-[1500px] -rotate-[14deg] bg-lime/60 lg:block" />
      </div>

      <div className="relative mx-auto flex min-h-screen max-w-7xl flex-col px-5 pb-8 pt-6 sm:px-8">
        {/* top bar */}
        <header className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <span className="grid h-9 w-9 place-items-center bg-flame clip-corner">
              <Icon name="bolt" className="h-5 w-5 text-white" />
            </span>
            <span className="font-display text-xl font-extrabold uppercase tracking-wide">
              Stride <span className="text-flame">/</span> World Tour
            </span>
          </div>
          <button type="button" className="btn-ghost !px-3.5 !py-2 !text-xs" onClick={() => openModal('settings')}>
            <Icon name="settings" className="h-4 w-4" /> Settings
          </button>
        </header>

        {/* hero */}
        <main className="grid flex-1 items-center gap-6 py-8 lg:grid-cols-[1.05fr_0.95fr] lg:gap-4">
          <section className="relative z-10">
            <div className="mb-3 inline-flex items-center gap-2">
              <span className="chip bg-lime text-ink-900">Arcade Track &amp; Field Career</span>
              <span className="chip bg-white/10 text-chalk/70">Season 2026</span>
            </div>
            <h1 className="h-display text-[4.6rem] leading-[0.8] sm:text-[7rem] lg:text-[7.6rem]">
              STRIDE
              <span className="text-flame">.</span>
            </h1>
            <div className="mt-1 inline-flex -skew-x-6 items-center bg-chalk px-3 py-1">
              <span className="skew-x-6 font-display text-3xl font-black uppercase leading-none tracking-[0.08em] text-ink-900 sm:text-4xl">
                World Tour
              </span>
            </div>
            <p className="mt-5 max-w-lg text-base leading-relaxed text-chalk/75 sm:text-lg">
              From high school JV to the Olympic final. Build a runner, pick your events, outkick rivals and turn
              a 52-week calendar into a Hall of Fame career.
            </p>

            <div className="mt-7 flex max-w-md flex-col gap-3">
              {hasActive && (
                <button type="button" className="btn-lime w-full !py-4 !text-base" onClick={continueCareer}>
                  <Icon name="play" className="h-5 w-5" /> Continue Career
                  <span className="ml-auto hidden text-xs font-bold normal-case tracking-normal opacity-70 sm:inline">
                    {career!.profile.name} · Yr {career!.year} Wk {career!.week}
                  </span>
                </button>
              )}
              {retired && (
                <button type="button" className="btn-lime w-full !py-4 !text-base" onClick={continueCareer}>
                  <Icon name="trophy" className="h-5 w-5" /> View Hall of Fame
                </button>
              )}
              {!hasActive && !retired && (
                <button type="button" className="btn-primary w-full !py-4 !text-base" onClick={startNew}>
                  <Icon name="play" className="h-5 w-5" /> Start Your Career
                </button>
              )}
              <div className="grid grid-cols-2 gap-3">
                {hasActive && (
                  <button type="button" className="btn-ghost !py-3" onClick={startNew}>
                    <Icon name="sparkle" className="h-4 w-4" /> New Career
                  </button>
                )}
                <button
                  type="button"
                  className={`btn-ghost !py-3 ${hasActive ? '' : 'col-span-2'}`}
                  onClick={() => navigate('hall')}
                >
                  <Icon name="trophy" className="h-4 w-4 text-gold" /> Trophy Room
                  {trophyRoom.length > 0 && <span className="chip bg-gold text-ink-900 !px-1.5 !py-0">{trophyRoom.length}</span>}
                </button>
              </div>
            </div>

            {hasActive && (
              <button
                type="button"
                className="mt-3 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-chalk/45 hover:text-chalk/80"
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
          <section className="relative h-[320px] sm:h-[430px] lg:h-[560px]">
            <div className="absolute inset-0">
              <Canvas
                dpr={[1, 1.8]}
                gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
                camera={{ fov: 30, position: [0.65, 1.35, 6.2], near: 0.1, far: 60 }}
              >
                <HeroRunner />
              </Canvas>
            </div>
            {/* corner stat cards */}
            <div className="pointer-events-none absolute left-0 top-2 panel-sm glass px-3 py-2 animate-float-slow">
              <div className="label text-[9px]">Events</div>
              <div className="font-display text-2xl font-black leading-none">9</div>
            </div>
            <div className="pointer-events-none absolute right-0 bottom-24 panel-sm glass px-3 py-2 animate-float-slow [animation-delay:0.8s]">
              <div className="label text-[9px]">Global Venues</div>
              <div className="font-display text-2xl font-black leading-none text-cyan">12</div>
            </div>
            <div className="pointer-events-none absolute bottom-8 left-2 panel-sm glass px-3 py-2 animate-float-slow [animation-delay:1.6s]">
              <div className="label text-[9px]">Career Ladder</div>
              <div className="font-display text-2xl font-black leading-none text-lime">7 ranks</div>
            </div>
          </section>
        </main>

        {/* bottom strip */}
        <footer className="relative z-10 flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-4 text-xs text-chalk/45">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 font-bold uppercase tracking-wider">
            <span>400m → 10,000m</span>
            <span>Steeplechase</span>
            <span>Cross Country</span>
            <span>Olympic Games</span>
          </div>
          <div className="flex items-center gap-3">
            {hasActive && (
              <span className="inline-flex items-center gap-1.5">
                <Flag code={career!.profile.countryCode} className="h-3.5 w-5" /> {career!.profile.name}
              </span>
            )}
            <span>Autosaves to this browser</span>
          </div>
        </footer>
      </div>
    </div>
  );
}
