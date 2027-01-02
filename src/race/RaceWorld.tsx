import { useCallback, useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import type {
  CameraMode,
  CelebrationId,
  RaceOutcome,
  RaceSetup,
  SettingsState,
} from '../types';
import type { EngineAnnouncement, RaceEngine, SimRunner } from './raceEngine';
import { TrackScene } from '../scenes/TrackScene';
import { CrossCountryScene } from '../scenes/CrossCountryScene';
import { RunnerModel, lookForBot, type RunnerAnim, type RunnerLook } from '../scenes/RunnerModel';
import { GhostRunner } from '../scenes/GhostRunner';
import { SteepleFX } from '../scenes/SteepleFX';
import { SlipstreamFX } from '../scenes/SlipstreamFX';
import { useRaceStore } from '../store/useRaceStore';
import { audioEngine, type FootSurface } from '../audio/AudioEngine';
import { announcer } from '../audio/AnnouncerEngine';
import { clamp } from '../utils/hash';

/* ----------------------------- Event drain ----------------------------- */

function handleAnnouncement(a: EngineAnnouncement): void {
  announcer.announce(a.key, {
    priority: a.priority,
    cooldownKey: a.cooldownKey,
    cooldownMs: a.cooldownMs,
    variant: a.variant,
    interrupt: a.interrupt,
    text: a.text,
  });
}

function drainEvents(engine: RaceEngine): void {
  const ev = engine.events;
  const race = useRaceStore.getState();
  for (const c of ev.callouts.splice(0)) race.pushCallout(c.text, c.kind);
  for (const a of ev.announcements.splice(0)) handleAnnouncement(a);
  for (const s of ev.sounds.splice(0)) {
    switch (s) {
      case 'pistol':
        audioEngine.playPistol();
        break;
      case 'beep':
        audioEngine.playBeep();
        break;
      case 'bell':
        audioEngine.playBell();
        break;
      case 'jump':
        audioEngine.playJump();
        break;
      case 'splash':
        audioEngine.playSplash();
        break;
      case 'stumble':
        audioEngine.playUI('warning');
        break;
      case 'finish':
        audioEngine.playCrowdSwell();
        break;
    }
  }
  for (const f of ev.footsteps.splice(0)) audioEngine.playFootstep(f.surface as FootSurface, f.intensity);
}

/* ----------------------------- Runner entity ----------------------------- */

interface RunnerEntityProps {
  runner: SimRunner;
  engine: RaceEngine;
  look: RunnerLook;
  hideBody?: boolean;
  celebration?: { id: CelebrationId; active: boolean };
  /** Bots: hide the model when it sits right on top of the first-person camera. */
  firstPersonOccluder?: { camModeRef: React.MutableRefObject<CameraMode>; player: SimRunner };
}

function RunnerEntity({ runner, engine, look, hideBody = false, celebration, firstPersonOccluder }: RunnerEntityProps) {
  const group = useRef<THREE.Group>(null);
  const anim = useRef<RunnerAnim>({
    stridePhase: 0,
    speed01: 0,
    celebrate: null,
    celebrateT: -1,
    idleT: 0,
    jumpT: -1,
    jumpDur: 0.36,
    fatigue: 0,
    finishMood: null,
    finishT: -1,
  });
  const getAnim = useCallback(() => anim.current, []);
  const laneJitter = useMemo(() => {
    if (runner.isPlayer) return 0;
    let h = 0;
    for (let i = 0; i < runner.id.length; i++) h = (h * 31 + runner.id.charCodeAt(i)) % 997;
    return ((h % 5) - 2) * 0.035;
  }, [runner]);
  // Name pill DOM node and its eased opacity (bots fade in and out).
  const tagRef = useRef<HTMLDivElement | null>(null);
  const tagAlpha = useRef(runner.isPlayer ? 1 : 0);
  const tagVec = useMemo(() => new THREE.Vector3(), []);
  // Phone screens are small: keep the pack readable and show name pills only
  // for the player and the rival. Larger screens keep every runner's name.
  const keepTag =
    runner.isPlayer ||
    runner.isRival ||
    !(typeof window !== 'undefined' && window.matchMedia?.('(max-width: 1023px) and (max-height: 540px)').matches);

  useFrame((state, delta) => {
    const g = group.current;
    if (!g) return;
    const course = engine.course;
    const pose = course.poseAt(runner.s, clamp(runner.lat + laneJitter, course.latMin, course.latMax));
    const jumpT = runner.isPlayer ? runner.jumpT : runner.jumpAnimT;
    const jumpDur = runner.isPlayer ? runner.jumpDur : runner.jumpAnimDur;
    let y = pose.y;
    if (jumpT >= 0) y += Math.sin(clamp(jumpT / Math.max(0.01, jumpDur), 0, 1) * Math.PI) * 0.5;
    g.position.set(pose.x, y, pose.z);
    g.rotation.order = 'YXZ';
    g.rotation.y = Math.atan2(pose.tx, pose.tz);
    const curv = course.curvatureAt(runner.s);
    const v = Math.min(runner.v, 11);
    const lean = -clamp((Math.abs(curv) * v * v) / 9.8, 0, 0.22) * Math.sign(curv || 1);
    g.rotation.z = lean;

    const a = anim.current;
    a.idleT = state.clock.elapsedTime + laneJitter * 40;
    a.stridePhase = runner.stridePhase;
    // After the line the runner keeps striding while easing down, then settles before celebrating.
    a.speed01 = clamp(runner.v / Math.max(3, runner.v0 * 1.06), 0, 1.12);
    a.jumpT = jumpT;
    a.jumpDur = jumpDur;
    // Tiredness drives the heavy-legs and sway blending in the run cycle.
    const progress = clamp(runner.s / Math.max(1, engine.course.totalMeters), 0, 1);
    a.fatigue = runner.isPlayer
      ? clamp((1 - runner.energy / 100) * 0.85 + progress * progress * 0.2, 0, 1)
      : clamp((progress - 0.3) / 0.7, 0, 1) * 0.85;

    if (runner.isPlayer) {
      const celebrateNow =
        runner.finished && engine.phase === 'FINISHED' && runner.celebrationT > 0 && !!celebration?.active;
      a.celebrate = celebrateNow ? celebration!.id : null;
      a.celebrateT = celebrateNow ? runner.celebrationT : -1;
      a.finishMood = null;
      a.finishT = -1;
    } else if (runner.finished && runner.celebrationT > 0 && runner.finishMood) {
      // Bots celebrate, double over or collapse right after they cross the line.
      a.finishMood = runner.finishMood;
      a.finishT = runner.celebrationT;
      a.celebrate = runner.finishMood === 'CELEBRATE' ? runner.celebration : null;
      a.celebrateT = runner.finishMood === 'CELEBRATE' ? runner.celebrationT : -1;
    } else {
      a.finishMood = null;
      a.finishT = -1;
      a.celebrate = null;
      a.celebrateT = -1;
    }

    if (firstPersonOccluder) {
      const occ = firstPersonOccluder;
      const fpRacing = occ.camModeRef.current === 'FIRST_PERSON' && engine.phase === 'RACING';
      if (fpRacing) {
        const ds = runner.s - (occ.player.s + 0.22);
        const dlat = Math.abs(runner.lat + laneJitter - occ.player.lat);
        g.visible = !(ds > -0.8 && ds < 2.4 && dlat < 0.85);
      } else {
        g.visible = true;
      }
    }

    // Name pills fade with distance so they never block the view. Bots fade in
    // a few meters away, fade out far down the course, and hide off screen.
    // The player's own pill stays on in chase camera and hides in first person.
    const tag = tagRef.current;
    if (tag) {
      let want: number;
      if (runner.isPlayer) {
        want = hideBody ? 0 : 1;
      } else if (!keepTag) {
        want = 0;
      } else {
        tagVec.set(g.position.x, g.position.y + 2.0, g.position.z);
        const dist = state.camera.position.distanceTo(tagVec);
        tagVec.set(g.position.x, g.position.y + 2.55, g.position.z).project(state.camera);
        const onScreen =
          tagVec.z > -1 && tagVec.z < 1 && Math.abs(tagVec.x) < 1.12 && Math.abs(tagVec.y) < 1.12;
        const fadeIn = clamp((dist - 3.6) / 2.4, 0, 1);
        const fadeOut = 1 - clamp((dist - 28) / 16, 0, 1);
        want = onScreen ? fadeIn * fadeOut : 0;
      }
      const step = Math.min(0.05, delta || 0.016);
      const ease = 1 - Math.exp(-(want > tagAlpha.current ? 7 : 12) * step);
      tagAlpha.current += (want - tagAlpha.current) * ease;
      tag.style.opacity = tagAlpha.current.toFixed(3);
      tag.style.visibility = tagAlpha.current < 0.015 ? 'hidden' : 'visible';
    }
  });

  return (
    <group ref={group}>
      <RunnerModel look={look} getAnim={getAnim} hideBody={hideBody} />
      {!(hideBody && runner.isPlayer) && (
        <NameTag name={runner.name} isPlayer={runner.isPlayer} isRival={runner.isRival} innerRef={tagRef} />
      )}
    </group>
  );
}

interface NameTagProps {
  name: string;
  isPlayer: boolean;
  isRival: boolean;
  innerRef: React.MutableRefObject<HTMLDivElement | null>;
}

/** Name pill that floats above a runner; RunnerEntity fades its opacity in and out. */
function NameTag({ name, isPlayer, isRival, innerRef }: NameTagProps) {
  return (
    <Html position={[0, 2.55, 0]} center zIndexRange={[8, 0]} style={{ pointerEvents: 'none' }}>
      <div
        ref={innerRef}
        style={{ opacity: 0, visibility: 'hidden' }}
        className={`pointer-events-none select-none whitespace-nowrap rounded-md border-2 px-1.5 py-0.5 font-pixel text-[10px] font-bold uppercase leading-none tracking-wide shadow-[0_2px_0_rgba(3,2,18,0.6)] ${
          isPlayer
            ? 'border-ink-950 bg-gold text-ink-950'
            : isRival
              ? 'border-flame-400 bg-ink-950/90 text-flame-400'
              : 'border-white/25 bg-ink-950/80 text-chalk'
        }`}
      >
        {name}
      </div>
    </Html>
  );
}

/* ----------------------------- Camera + director ----------------------------- */

interface CamState {
  px: number;
  py: number;
  pz: number;
  lx: number;
  ly: number;
  lz: number;
  fov: number;
  init: boolean;
}

interface RaceDirectorProps {
  engine: RaceEngine;
  setup: RaceSetup;
  settings: SettingsState;
  pausedRef: React.MutableRefObject<boolean>;
  camModeRef: React.MutableRefObject<CameraMode>;
  onFinish: (outcome: RaceOutcome) => void;
}

function RaceDirector({ engine, setup, settings, pausedRef, camModeRef, onFinish }: RaceDirectorProps) {
  const { camera } = useThree();
  const cam = useRef<CamState>({ px: 0, py: 0, pz: 0, lx: 0, ly: 0, lz: 0, fov: 60, init: false });
  const hudTimer = useRef(0);
  const acc = useRef(0);
  const lastHudPhase = useRef(engine.phase);
  const finishWait = useRef(0);
  const sentFinish = useRef(false);
  const prevPhase = useRef(engine.phase);
  const onFinishRef = useRef(onFinish);
  onFinishRef.current = onFinish;
  const settingsRef = useRef(settings);
  settingsRef.current = settings;

  useEffect(() => {
    audioEngine.startRaceAmbience();
    return () => {
      audioEngine.stopRaceAmbience();
    };
  }, []);

  useFrame((state, delta) => {
    // The simulation runs on a fixed 60 Hz step and catches up with real
    // time, so the race clock keeps real speed when the frame rate drops.
    const FIXED_STEP = 1 / 60;
    const MAX_STEPS = 90; // catch up at most 1.5 s of race time per frame
    const rawDt = Math.min(1.5, delta || 0.016);
    const dt = Math.min(0.05, rawDt);
    const paused = pausedRef.current;
    const camObj = camera as THREE.PerspectiveCamera;
    const course = engine.course;
    const p = engine.player;
    const camMode = camModeRef.current;
    const cfg = settingsRef.current;

    if (!paused) {
      acc.current = Math.min(acc.current + rawDt, FIXED_STEP * MAX_STEPS);
      let steps = 0;
      while (acc.current >= FIXED_STEP && steps < MAX_STEPS) {
        engine.step(FIXED_STEP);
        acc.current -= FIXED_STEP;
        steps += 1;
      }
      if (engine.phase === 'FINISHED') acc.current = 0;
    } else {
      acc.current = 0;
    }

    // Require a fresh SURGE press once the gun fires (no pre-holding).
    if (prevPhase.current === 'COUNTDOWN' && engine.phase === 'RACING') {
      engine.input.surge = false;
      engine.input.tuck = false;
    }
    prevPhase.current = engine.phase;

    drainEvents(engine);

    // ---- Audio mix ----
    if (paused) {
      audioEngine.setCrowd(0, 0);
      audioEngine.setBreath(0);
    } else {
      const hype = engine.hudCrowdHype;
      const isXc = setup.mode === 'XC';
      if (engine.phase === 'FINISHED') {
        audioEngine.setCrowd(isXc ? 0.2 : 0.55, 0.6);
        audioEngine.setBreath(0);
      } else {
        audioEngine.setCrowd(isXc ? 0.28 + hype * 0.14 : 0.45 + hype * 0.45, hype);
        const breath = clamp((1 - p.energy / 100) * 0.85 + (p.effort === 'BONK' ? 0.25 : 0), 0, 1);
        audioEngine.setBreath(engine.phase === 'COUNTDOWN' ? 0.08 : breath);
      }
    }

    // ---- Camera ----
    if (!paused || !cam.current.init) {
      const c = cam.current;
      const phase = engine.phase;
      const pose = course.poseAt(p.s, p.lat);
      let tx = 0;
      let ty = 0;
      let tz = 0;
      let lx = 0;
      let ly = 0;
      let lz = 0;
      let tfov = 60;
      let k = 7.5;

      if (phase === 'COUNTDOWN') {
        const latC = clamp(p.lat + (course.latMax - course.latMin) * 0.34, course.latMin, course.latMax);
        const cp = course.poseAt(-7.6, latC);
        tx = cp.x;
        ty = cp.y + 1.75;
        tz = cp.z;
        lx = pose.x;
        ly = pose.y + 1.25;
        lz = pose.z;
        tfov = 50;
        k = 4;
      } else if (phase === 'PHOTO_FINISH') {
        const side = course.poseAt(p.s - 1.0, -6.4);
        tx = side.x;
        ty = side.y + 1.3;
        tz = side.z;
        lx = pose.x;
        ly = pose.y + 1.2;
        lz = pose.z;
        tfov = 44;
        k = 9;
      } else if (phase === 'FINISHED') {
        // Orbit the runner as they ease down past the line, then celebrate.
        const center = course.poseAt(p.s, p.lat);
        const ang = 0.7 + p.celebrationT * 0.42;
        const radius = 5.6;
        tx = center.x + Math.sin(ang) * radius;
        tz = center.z + Math.cos(ang) * radius;
        ty = center.y + 2.05 + Math.sin(p.celebrationT * 0.8) * 0.28;
        lx = center.x;
        ly = center.y + 1.2;
        lz = center.z;
        tfov = 48;
        k = 9;
      } else if (camMode === 'FIRST_PERSON' && !p.finished) {
        const head = course.poseAt(p.s + 0.22, p.lat);
        const bob = cfg.headBob
          ? Math.sin(p.stridePhase * 2) * 0.028 * clamp(p.v / 8.5, 0, 1.2) * (p.kicking || p.effort === 'SURGE' ? 1.5 : 1)
          : 0;
        tx = head.x;
        ty = head.y + 1.63 + bob;
        tz = head.z;
        const ahead = course.poseAt(p.s + 10, p.lat);
        lx = ahead.x;
        ly = ahead.y + 1.32;
        lz = ahead.z;
        tfov = 74 + (p.kicking ? 5 : 0) + (p.effort === 'SURGE' ? 2 : 0);
        k = 26;
      } else {
        const speedK = clamp(p.v / 9.5, 0, 1.35);
        const back = 5.8 + speedK * 1.7;
        const latC = clamp(p.lat + (course.kind === 'XC' ? 0.4 : 0.8), course.latMin, course.latMax);
        const behind = course.poseAt(p.s - back, latC);
        tx = behind.x;
        ty = behind.y + 2.55 + speedK * 0.55;
        tz = behind.z;
        const ahead = course.poseAt(p.s + 6.5, p.lat);
        lx = ahead.x;
        ly = ahead.y + 1.15;
        lz = ahead.z;
        tfov = 60 + (p.kicking ? 6 : 0) + (p.effort === 'SURGE' ? 1.5 : 0);
        k = p.finished || engine.elapsed < 0.45 ? 13 : 7.5;
      }

      const kp = 1 - Math.exp(-k * dt);
      const kl = 1 - Math.exp(-Math.min(32, k * 1.5) * dt);
      if (!c.init) {
        c.px = tx;
        c.py = ty;
        c.pz = tz;
        c.lx = lx;
        c.ly = ly;
        c.lz = lz;
        c.fov = tfov;
        c.init = true;
      } else {
        c.px += (tx - c.px) * kp;
        c.py += (ty - c.py) * kp;
        c.pz += (tz - c.pz) * kp;
        c.lx += (lx - c.lx) * kl;
        c.ly += (ly - c.ly) * kl;
        c.lz += (lz - c.lz) * kl;
        c.fov += (tfov - c.fov) * (1 - Math.exp(-6 * dt));
      }
      let shx = 0;
      let shy = 0;
      if (cfg.screenShake && p.slowdownT > 0.15 && !p.finished) {
        const t = state.clock.elapsedTime * 46;
        shx = Math.sin(t) * 0.07;
        shy = Math.cos(t * 1.3) * 0.05;
      }
      camObj.position.set(c.px + shx, c.py + shy, c.pz);
      camObj.lookAt(c.lx, c.ly, c.lz);
      if (Math.abs(camObj.fov - c.fov) > 0.02) {
        camObj.fov = c.fov;
        camObj.updateProjectionMatrix();
      }
    }

    // ---- HUD publish ----
    hudTimer.current -= dt;
    const phaseChanged = engine.phase !== lastHudPhase.current;
    if (hudTimer.current <= 0 || phaseChanged || paused) {
      hudTimer.current = 0.066;
      lastHudPhase.current = engine.phase;
      useRaceStore.getState().setHud(engine.buildHud(camMode));
    }

    // ---- Finish handoff (let the celebration play first) ----
    if (!paused && engine.phase === 'FINISHED' && !sentFinish.current) {
      finishWait.current += rawDt;
      if (finishWait.current >= 4.4) {
        sentFinish.current = true;
        onFinishRef.current(engine.finalize());
      }
    }
  });

  return null;
}

/* ----------------------------- RaceWorld ----------------------------- */

interface RaceWorldProps {
  engine: RaceEngine;
  setup: RaceSetup;
  playerLook: RunnerLook;
  celebration: CelebrationId;
  settings: SettingsState;
  pausedRef: React.MutableRefObject<boolean>;
  camModeRef: React.MutableRefObject<CameraMode>;
  onFinish: (outcome: RaceOutcome) => void;
}

export function RaceWorld({ engine, setup, playerLook, celebration, settings, pausedRef, camModeRef, onFinish }: RaceWorldProps) {
  const course = engine.course;
  const chevronColor = settings.colorblindLines ? '#45D6C4' : '#C6F135';
  const botEntities = useMemo(
    () =>
      engine.runners
        .filter((r) => !r.isPlayer)
        .map((runner) => ({ runner, look: lookForBot(runner) })),
    [engine],
  );
  const hideBody = settings.cameraMode === 'FIRST_PERSON';
  const getHype = () => engine.hudCrowdHype;
  const getTapeBroken = () => engine.runners.some((r) => r.finished);

  return (
    <>
      {setup.mode === 'XC' ? (
        <CrossCountryScene
          setup={setup}
          course={course}
          chevronColor={chevronColor}
          getWeather={() => engine.currentWeather()}
          getHype={getHype}
          getTapeBroken={getTapeBroken}
        />
      ) : (
        <TrackScene
          setup={setup}
          course={course}
          chevronColor={chevronColor}
          getWeather={() => engine.currentWeather()}
          getHype={getHype}
          getTapeBroken={getTapeBroken}
        />
      )}

      <RunnerEntity
        runner={engine.player}
        engine={engine}
        look={playerLook}
        hideBody={hideBody}
        celebration={{ id: celebration, active: true }}
      />
      {botEntities.map(({ runner, look }) => (
        <RunnerEntity
          key={runner.id}
          runner={runner}
          engine={engine}
          look={look}
          firstPersonOccluder={{ camModeRef, player: engine.player }}
        />
      ))}
      {engine.ghosts.map((ghost) => (
        <GhostRunner key={ghost.kind} ghost={ghost} engine={engine} />
      ))}

      {/* Steeplechase jump timing ring + water-pit splash */}
      {setup.mode === 'STEEPLE' && <SteepleFX engine={engine} />}
      {/* Slipstream air ribbons while drafting */}
      <SlipstreamFX engine={engine} />

      <RaceDirector
        engine={engine}
        setup={setup}
        settings={settings}
        pausedRef={pausedRef}
        camModeRef={camModeRef}
        onFinish={onFinish}
      />
    </>
  );
}
