import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import type { WebGLRenderer } from 'three';
import type { CameraMode, CelebrationId, RaceOutcome, RaceRewardSummary, RaceSetup } from '../types';
import { RaceEngine } from './raceEngine';
import { RaceWorld } from './RaceWorld';
import { RaceHUD } from './RaceHUD';
import { MobileControls, useHasKeyboard, useTouchControls, type TouchEffort } from './MobileControls';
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
import { GLBoundary, GLFallback, tryForceRestore, watchGLContext } from '../ui/webgl';

function ghostLabelFor(g: { pr: boolean; sb: boolean; wr: boolean }): string {
  const on: string[] = [];
  if (g.pr) on.push('PR');
  if (g.sb) on.push('SB');
  if (g.wr) on.push('WR');
  if (on.length === 0) return 'OFF';
  if (on.length === 3) return 'ALL';
  return on.join('+');
}

/** Post-race summary for an instant Simulate result (no 3D race session). */
function SimulatedResult({ setup, summary }: { setup: RaceSetup; summary: RaceRewardSummary }) {
  const onBack = () => {
    announcer.stop();
    useRaceStore.getState().reset();
    useUiStore.getState().clearRace();
    useUiStore.getState().navigate('hub');
  };
  const onOlympicFinal = () => {
    const career = useGameStore.getState().career;
    if (!career?.pendingOlympicFinal) return;
    const meet = buildOlympicFinalMeet(career, career.pendingOlympicFinal);
    const nextSetup = buildRaceSetup(career, meet, useSettingsStore.getState());
    announcer.stop();
    useRaceStore.getState().reset();
    useUiStore.getState().promptOlympicIntro(nextSetup);
  };
  return (
    <div className="fixed inset-0 z-0 overflow-y-auto bg-ink-950">
      <PostRaceScreen
        setup={setup}
        summary={summary}
        olympicFinalAvailable={!!summary.olympicFinalPending}
        onBack={onBack}
        onOlympicFinal={onOlympicFinal}
      />
    </div>
  );
}

/** Screen wrapper: keys the session so every new race gets a fresh engine. */
export function RaceScreen() {
  const setup = useUiStore((s) => s.raceSetup);
  const simulated = useUiStore((s) => s.simulated);
  const summary = useUiStore((s) => s.lastSummary);
  if (!setup) return null;
  if (simulated && summary) return <SimulatedResult setup={setup} summary={summary} />;
  const key = `${setup.meet.id}|${setup.year}|${setup.week}|${setup.olympicFinal ? 'F' : 'H'}|${setup.meet.rematch ? 'R' : 'N'}`;
  return <RaceSession key={key} setup={setup} />;
}

function RaceSession({ setup }: { setup: RaceSetup }) {
  const settings = useSettingsStore();
  const profile = useGameStore((s) => s.career?.profile ?? null);
  const [engine] = useState(() => new RaceEngine(setup, useSettingsStore.getState().ghosts));
  const [paused, setPaused] = useState(false);
  const [summary, setSummary] = useState<RaceRewardSummary | null>(null);
  const [camMode, setCamMode] = useState<CameraMode>(() => useSettingsStore.getState().cameraMode);
  const [glLost, setGlLost] = useState(false);
  const [glKey, setGlKey] = useState(0);
  const pausedRef = useRef(false);
  const glLostRef = useRef(false);
  const glRef = useRef<WebGLRenderer | null>(null);
  const unwatchGlRef = useRef<(() => void) | null>(null);
  const camModeRef = useRef<CameraMode>(camMode);
  const summaryRef = useRef<RaceRewardSummary | null>(null);
  const settledRef = useRef(false);
  const touchControls = useTouchControls();
  const hasKeyboard = useHasKeyboard();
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
  glLostRef.current = glLost;
  camModeRef.current = camMode;

  const ghostLabel = ghostLabelFor(settings.ghosts);

  const releaseInput = useCallback(() => {
    engine.input.left = false;
    engine.input.right = false;
    engine.input.surge = false;
    engine.input.tuck = false;
    engine.input.steer = 0;
  }, [engine]);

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

  // Drop WebGL listeners when the canvas is rebuilt or the race closes.
  useEffect(() => {
    return () => {
      unwatchGlRef.current?.();
      unwatchGlRef.current = null;
    };
  }, [glKey]);

  const togglePause = useCallback(() => {
    if (summaryRef.current || glLostRef.current) return;
    releaseInput();
    setPaused((p) => !p);
  }, [releaseInput]);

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

  /* ----------------------------- WebGL context loss ----------------------------- */

  const handleGlLost = useCallback(() => {
    releaseInput();
    pausedRef.current = true;
    glLostRef.current = true;
    setPaused(true);
    setGlLost(true);
  }, [releaseInput]);

  const restoreGL = useCallback(() => {
    // First ask the browser to restore the same context. If the canvas is
    // still dead a moment later, rebuild the renderer with a fresh canvas.
    const gl = glRef.current;
    if (gl) tryForceRestore(gl);
    window.setTimeout(() => {
      const restart = () => {
        unwatchGlRef.current?.();
        unwatchGlRef.current = null;
        glRef.current = null;
        setGlLost(false);
        setGlKey((k) => k + 1);
        useUiStore.getState().showToast('3D view restored. Press Resume to continue.', 'good');
      };
      if (!glRef.current) restart();
      else {
        // If the original context came back, the restored handler already
        // cleared the overlay; otherwise rebuild it now.
        try {
          if (glRef.current?.getContext().isContextLost()) restart();
        } catch {
          restart();
        }
      }
    }, 600);
  }, []);

  const handleGlRestored = useCallback(() => {
    setGlLost(false);
    useUiStore.getState().showToast('3D view restored. Press Resume to continue.', 'good');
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
      const key = e.key;
      if (code === 'Escape' || key === 'Escape' || code === 'KeyP' || key === 'p' || key === 'P') {
        e.preventDefault();
        e.stopPropagation();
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
      if (summaryRef.current || pausedRef.current || glLostRef.current) return;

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

    const onBlur = () => {
      releaseInput();
      if (!summaryRef.current) setPaused(true);
    };

    const onVisibility = () => {
      if (document.hidden && !summaryRef.current) {
        releaseInput();
        setPaused(true);
      }
    };

    // Capture phase so the pause key works before any HUD element can
    // swallow it.
    window.addEventListener('keydown', onKeyDown, true);
    window.addEventListener('keyup', onKeyUp, true);
    window.addEventListener('blur', onBlur);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('keydown', onKeyDown, true);
      window.removeEventListener('keyup', onKeyUp, true);
      window.removeEventListener('blur', onBlur);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [engine, setup.mode, togglePause, toggleCamera, cycleGhosts, releaseInput]);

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
    if (pausedRef.current || summaryRef.current || glLostRef.current) return;
    engine.pressKick();
  }, [engine]);
  const handleTouchJump = useCallback(() => {
    if (pausedRef.current || summaryRef.current || glLostRef.current) return;
    engine.pressJump();
  }, [engine]);

  const olympicFinalAvailable = !!summary?.olympicFinalPending;

  return (
    <div className="fixed inset-0 z-0 overflow-hidden bg-ink-950">
      <div className="absolute inset-0">
        <GLBoundary resetKey={glKey} onError={() => handleGlLost()}>
          <Canvas
            key={glKey}
            shadows
            dpr={[1, 1.75]}
            gl={{ antialias: true, powerPreference: 'high-performance' }}
            camera={{ fov: 60, near: 0.1, far: 900, position: [0, 8, 30] }}
            onCreated={({ gl }) => {
              gl.toneMappingExposure = 1.05;
              glRef.current = gl;
              unwatchGlRef.current?.();
              unwatchGlRef.current = watchGLContext(gl, {
                onLost: handleGlLost,
                onRestored: handleGlRestored,
              });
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
        </GLBoundary>
      </div>

      {!summary && <RaceHUD setup={setup} ghostLabel={ghostLabel} />}

      {touchControls && !summary && !paused && !glLost && (
        <MobileControls
          mode={setup.mode}
          resetToken={controlsResetToken}
          onSteer={handleTouchSteer}
          onEffort={handleTouchEffort}
          onKick={handleTouchKick}
          onJump={handleTouchJump}
        />
      )}

      {/* Top-right controls on their own layer above HUD and touch controls,
          so the Pause button is always clickable. */}
      {!summary && !paused && (
        <div className="pointer-events-none absolute inset-x-0 top-0 z-40 flex items-start justify-end gap-1.5 p-3 sm:gap-2 sm:p-5">
          <button
            type="button"
            onClick={togglePause}
            className="pointer-events-auto grid h-10 w-10 place-items-center border border-white/20 bg-ink-850/95 clip-btn hover:bg-white/10 sm:h-11 sm:w-11"
            aria-label="Pause race"
            title={hasKeyboard ? 'Pause (Esc)' : 'Pause'}
            data-testid="race-pause-button"
          >
            <Icon name="pause" className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={toggleCamera}
            className="pointer-events-auto grid h-10 w-10 place-items-center border border-white/20 bg-ink-850/95 clip-btn hover:bg-white/10 sm:h-11 sm:w-11"
            aria-label="Toggle camera"
            title={`Camera: ${camMode === 'THIRD_PERSON' ? 'Chase' : 'First person'}${hasKeyboard ? ' (C)' : ''}`}
          >
            <span className="relative grid place-items-center">
              <Icon name="camera" className="h-4 w-4" />
              <span className="absolute -bottom-2 text-[7px] font-black tracking-wider">
                {camMode === 'THIRD_PERSON' ? '3P' : '1P'}
              </span>
            </span>
          </button>
          <button
            type="button"
            onClick={cycleGhosts}
            className="pointer-events-auto grid h-10 w-10 place-items-center border border-white/20 bg-ink-850/95 clip-btn hover:bg-white/10 sm:h-11 sm:w-11"
            aria-label="Cycle ghosts"
            title={`Ghosts: ${ghostLabel}${hasKeyboard ? ' (G)' : ''}`}
          >
            <span className="relative grid place-items-center">
              <Icon name="ghost" className="h-4 w-4" />
              <span className="absolute -bottom-2 text-[7px] font-black tracking-wider">
                {ghostLabel === 'OFF' ? 'OFF' : ghostLabel === 'ALL' ? 'ALL' : ghostLabel.toUpperCase()}
              </span>
            </span>
          </button>
        </div>
      )}

      {/* Pause overlay */}
      {paused && !summary && !glLost && (
        <div
          className="absolute inset-0 z-50 grid place-items-center bg-ink-950/75 px-4 backdrop-blur-sm"
          onClick={(e) => {
            if (e.target === e.currentTarget) togglePause();
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Race paused"
            className="panel glass w-full max-w-sm p-6 text-center animate-pop-in"
            onClick={(e) => e.stopPropagation()}
          >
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
            {hasKeyboard && (
              <p className="mt-3 text-[11px] font-bold uppercase tracking-wider text-chalk/70">
                Press Esc or P to resume
              </p>
            )}
            <p className="mt-1 text-[11px] text-chalk/55">Quitting ends this race with no XP, money or results.</p>
          </div>
        </div>
      )}

      {/* WebGL context lost: explain and offer to rebuild the 3D view */}
      {glLost && !summary && (
        <GLFallback
          mode="fixed"
          zClass="z-[60]"
          title="3D view interrupted"
          message="The browser lost the graphics connection (WebGL context lost). Your race is paused and your progress is safe. Restore the 3D view to continue."
          onRestore={restoreGL}
          onQuit={quitToHub}
        />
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
