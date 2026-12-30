import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import type { CameraMode, CelebrationId, RaceOutcome, RaceRewardSummary, RaceSetup } from '../types';
import { RaceEngine } from './raceEngine';
import { RaceWorld } from './RaceWorld';
import { RaceHUD } from './RaceHUD';
import { MobileControls, useTouchControls, type TouchEffort } from './MobileControls';
import { PostRaceScreen } from './PostRaceScreen';
import { useSettingsStore } from '../store/useSettingsStore';
import { useRaceStore } from '../store/useRaceStore';
import { useGameStore } from '../store/useGameStore';
import { useUiStore } from '../store/useUiStore';
import { announcer } from '../audio/AnnouncerEngine';
import { buildOlympicFinalMeet } from '../simulation/calendarEngine';
import { buildRaceSetup } from '../simulation/raceSetup';
import { defaultProfile } from '../simulation/progress';
import { lookForProfile, type RunnerLook } from '../scenes/RunnerModel';
import { Icon } from '../ui/Icon';

function ghostLabelFor(g: { pr: boolean; sb: boolean; wr: boolean }): string {
  const on: string[] = [];
  if (g.pr) on.push('PR');
  if (g.sb) on.push('SB');
  if (g.wr) on.push('WR');
  if (on.length === 0) return 'OFF';
  if (on.length === 3) return 'ALL';
  return on.join('+');
}

/** Screen wrapper: keys the session so every new race gets a fresh engine. */
export function RaceScreen() {
  const setup = useUiStore((s) => s.raceSetup);
  if (!setup) return null;
  const key = `${setup.meet.id}|${setup.year}|${setup.week}|${setup.olympicFinal ? 'F' : 'H'}`;
  return <RaceSession key={key} setup={setup} />;
}

function RaceSession({ setup }: { setup: RaceSetup }) {
  const settings = useSettingsStore();
  const profile = useGameStore((s) => s.career?.profile ?? null);
  const [engine] = useState(() => new RaceEngine(setup, useSettingsStore.getState().ghosts));
  const [paused, setPaused] = useState(false);
  const [summary, setSummary] = useState<RaceRewardSummary | null>(null);
  const [camMode, setCamMode] = useState<CameraMode>(() => useSettingsStore.getState().cameraMode);
  const pausedRef = useRef(false);
  const camModeRef = useRef<CameraMode>(camMode);
  const summaryRef = useRef<RaceRewardSummary | null>(null);
  const settledRef = useRef(false);
  const touchControls = useTouchControls();
  const racePhase = useRaceStore((s) => s.hud?.phase ?? null);
  const [controlsResetToken, setControlsResetToken] = useState(0);
  const prevRacePhase = useRef<string | null>(null);

  // The engine clears a pre-held effort when the gun fires. Tell the touch
  // stick so its knob, the HUD chip and the engine stay in step.
  useEffect(() => {
    if (prevRacePhase.current === 'COUNTDOWN' && racePhase === 'RACING') {
      setControlsResetToken((n) => n + 1);
    }
    prevRacePhase.current = racePhase;
  }, [racePhase]);

  summaryRef.current = summary;
  pausedRef.current = paused;
  camModeRef.current = camMode;

  const ghostLabel = ghostLabelFor(settings.ghosts);

  const playerLook = useMemo<RunnerLook>(() => {
    const p = profile ?? defaultProfile();
    return lookForProfile(
      {
        skinTone: p.skinTone,
        hairStyle: p.hairStyle,
        hairColor: p.hairColor,
        build: p.build,
        height: p.height,
        colorPrimary: p.colorPrimary,
        colorSecondary: p.colorSecondary,
        bibNumber: p.bibNumber || 1,
      },
      setup.playerGear,
    );
  }, [profile, setup.playerGear]);

  const celebration: CelebrationId = profile?.celebration ?? 'FIST_PUMP';

  /* ----------------------------- Lifecycle ----------------------------- */

  useEffect(() => {
    useRaceStore.getState().reset();
    announcer.stop();
    const t = window.setTimeout(() => {
      if (setup.meet.olympic) {
        announcer.announce('olympicIntro', {
          priority: 2,
          cooldownKey: 'intro',
          cooldownMs: 800,
          variant: setup.meet.stage === 'FINAL' ? 1 : 0,
        });
      } else if (setup.rival) {
        announcer.announce('rivalIntro', { priority: 2, cooldownKey: 'intro', cooldownMs: 800 });
      }
    }, 350);
    return () => window.clearTimeout(t);
  }, [setup]);

  useEffect(() => {
    engine.setGhosts(settings.ghosts);
  }, [engine, settings.ghosts]);

  const togglePause = useCallback(() => {
    if (summaryRef.current) return;
    setPaused((p) => !p);
  }, []);

  const toggleCamera = useCallback(() => {
    const next: CameraMode = camModeRef.current === 'THIRD_PERSON' ? 'FIRST_PERSON' : 'THIRD_PERSON';
    camModeRef.current = next;
    setCamMode(next);
    useSettingsStore.getState().setSetting('cameraMode', next);
  }, []);

  const cycleGhosts = useCallback(() => {
    const store = useSettingsStore.getState();
    store.cycleGhosts();
    const g = useSettingsStore.getState().ghosts;
    engine.setGhosts(g);
    useUiStore.getState().showToast(`Ghost runners: ${ghostLabelFor(g)}`, 'info');
  }, [engine]);

  const quitToHub = useCallback(() => {
    announcer.stop();
    useRaceStore.getState().reset();
    useUiStore.getState().clearRace();
    useUiStore.getState().navigate('hub');
  }, []);

  /* ----------------------------- Finish ----------------------------- */

  const handleFinish = useCallback(
    (outcome: RaceOutcome) => {
      if (settledRef.current) return;
      settledRef.current = true;
      const result = useGameStore.getState().finishRace(setup, outcome);
      if (!result) return;
      useUiStore.getState().setRaceSummary(setup, result);
      setSummary(result);
      const key =
        result.placement === 1 && setup.olympicFinal
          ? 'finishOlympicGold'
          : result.worldRecord
            ? 'finishWR'
            : result.placement === 1
              ? 'finishWin'
              : result.pr
                ? 'finishPR'
                : result.placement <= 3
                  ? 'finishPodium'
                  : 'finishNormal';
      announcer.announce(key, { priority: 5, interrupt: true, cooldownKey: 'finish', cooldownMs: 600 });
    },
    [setup],
  );

  const handleBack = useCallback(() => {
    announcer.stop();
    useRaceStore.getState().reset();
    useUiStore.getState().clearRace();
    useUiStore.getState().navigate('hub');
  }, []);

  const handleOlympicFinal = useCallback(() => {
    const career = useGameStore.getState().career;
    if (!career?.pendingOlympicFinal) return;
    const meet = buildOlympicFinalMeet(career, career.pendingOlympicFinal);
    const nextSetup = buildRaceSetup(career, meet, useSettingsStore.getState());
    announcer.stop();
    useRaceStore.getState().reset();
    // Show the Olympic final flavour card first; confirming starts the race.
    useUiStore.getState().promptOlympicIntro(nextSetup);
  }, []);

  /* ----------------------------- Keyboard ----------------------------- */

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const code = e.code;
      if (code === 'Escape' || code === 'KeyP') {
        e.preventDefault();
        if (!e.repeat) togglePause();
        return;
      }
      if (code === 'KeyC') {
        if (!e.repeat) toggleCamera();
        return;
      }
      if (code === 'KeyG') {
        if (!e.repeat && !summaryRef.current) cycleGhosts();
        return;
      }
      const gameKeys = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space', 'KeyA', 'KeyD', 'KeyW', 'KeyS', 'KeyE', 'ShiftLeft', 'ShiftRight', 'KeyF', 'KeyJ', 'KeyK'];
      if (!gameKeys.includes(code)) return;
      if (code === 'Space' || code.startsWith('Arrow')) e.preventDefault();
      if (e.repeat) return;
      if (summaryRef.current || pausedRef.current) return;

      switch (code) {
        case 'ArrowLeft':
        case 'KeyA':
          engine.input.left = true;
          break;
        case 'ArrowRight':
        case 'KeyD':
          engine.input.right = true;
          break;
        case 'ArrowUp':
        case 'KeyW':
          engine.input.surge = true;
          break;
        case 'ArrowDown':
        case 'KeyS':
        case 'KeyE':
          engine.input.tuck = true;
          break;
        case 'ShiftLeft':
        case 'ShiftRight':
        case 'KeyK':
        case 'KeyF':
          engine.pressKick();
          break;
        case 'Space':
          if (setup.mode === 'STEEPLE') engine.pressJump();
          else engine.pressKick();
          break;
        case 'KeyJ':
          engine.pressJump();
          break;
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      switch (e.code) {
        case 'ArrowLeft':
        case 'KeyA':
          engine.input.left = false;
          break;
        case 'ArrowRight':
        case 'KeyD':
          engine.input.right = false;
          break;
        case 'ArrowUp':
        case 'KeyW':
          engine.input.surge = false;
          break;
        case 'ArrowDown':
        case 'KeyS':
        case 'KeyE':
          engine.input.tuck = false;
          break;
      }
    };

    const releaseAll = () => {
      engine.input.left = false;
      engine.input.right = false;
      engine.input.surge = false;
      engine.input.tuck = false;
      engine.input.steer = 0;
    };

    const onVisibility = () => {
      if (document.hidden && !summaryRef.current) {
        releaseAll();
        setPaused(true);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', releaseAll);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', releaseAll);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [engine, setup.mode, togglePause, toggleCamera, cycleGhosts]);

  /* ----------------------------- Touch input ----------------------------- */

  const handleTouchSteer = useCallback(
    (value: number) => {
      engine.input.steer = value;
    },
    [engine],
  );
  const handleTouchEffort = useCallback(
    (effort: TouchEffort | null) => {
      engine.input.surge = effort === 'surge';
      engine.input.tuck = effort === 'tuck';
    },
    [engine],
  );
  const handleTouchKick = useCallback(() => {
    if (pausedRef.current || summaryRef.current) return;
    engine.pressKick();
  }, [engine]);
  const handleTouchJump = useCallback(() => {
    if (pausedRef.current || summaryRef.current) return;
    engine.pressJump();
  }, [engine]);

  const olympicFinalAvailable = !!summary?.olympicFinalPending;

  return (
    <div className="fixed inset-0 z-0 overflow-hidden bg-ink-950">
      <div className="absolute inset-0">
        <Canvas
          shadows
          dpr={[1, 1.75]}
          gl={{ antialias: true, powerPreference: 'high-performance' }}
          camera={{ fov: 60, near: 0.1, far: 900, position: [0, 8, 30] }}
          onCreated={({ gl }) => {
            gl.toneMappingExposure = 1.05;
          }}
        >
          <RaceWorld
            engine={engine}
            setup={setup}
            playerLook={playerLook}
            celebration={celebration}
            settings={settings}
            pausedRef={pausedRef}
            camModeRef={camModeRef}
            onFinish={handleFinish}
          />
        </Canvas>
      </div>

      {!summary && (
        <RaceHUD setup={setup} ghostLabel={ghostLabel} onPause={togglePause} onToggleCamera={toggleCamera} onCycleGhosts={cycleGhosts} />
      )}

      {touchControls && !summary && !paused && (
        <MobileControls
          mode={setup.mode}
          resetToken={controlsResetToken}
          onSteer={handleTouchSteer}
          onEffort={handleTouchEffort}
          onKick={handleTouchKick}
          onJump={handleTouchJump}
        />
      )}

      {/* Pause overlay */}
      {paused && !summary && (
        <div className="absolute inset-0 z-30 grid place-items-center bg-ink-950/70 px-4 backdrop-blur-sm">
          <div className="panel glass w-full max-w-sm p-6 text-center animate-pop-in">
            <div className="label text-cyan mb-1">Race Paused</div>
            <h2 className="h-display text-4xl">{setup.event.name}</h2>
            <p className="mt-1 mb-4 text-sm text-chalk/65">
              {setup.venue.name} · {setup.meet.name}
            </p>
            <div className="flex flex-col gap-2.5">
              <button type="button" className="btn-lime w-full" onClick={togglePause}>
                <Icon name="play" className="h-4 w-4" /> Resume Race
              </button>
              <button type="button" className="btn-ghost w-full" onClick={cycleGhosts}>
                <Icon name="ghost" className="h-4 w-4" /> Ghosts: {ghostLabel}
              </button>
              <button type="button" className="btn-ghost w-full" onClick={toggleCamera}>
                <Icon name="camera" className="h-4 w-4" /> Camera: {camMode === 'THIRD_PERSON' ? 'Chase' : 'First Person'}
              </button>
              <button type="button" className="btn-ghost w-full" onClick={quitToHub}>
                <Icon name="exit" className="h-4 w-4" /> Quit to Hub
              </button>
            </div>
            <p className="mt-3 text-[11px] text-chalk/60">Quitting ends this race with no XP, money or results.</p>
          </div>
        </div>
      )}

      {/* Post-race summary */}
      {summary && (
        <PostRaceScreen
          setup={setup}
          summary={summary}
          olympicFinalAvailable={olympicFinalAvailable}
          onBack={handleBack}
          onOlympicFinal={handleOlympicFinal}
        />
      )}
    </div>
  );
}
