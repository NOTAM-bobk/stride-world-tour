import type { AnnouncerKey } from '../data/announcerLines';
import { countryName } from '../data/countries';
import type {
  BotArchetype,
  CalloutKind,
  CameraMode,
  CelebrationId,
  FinishMood,
  GhostSample,
  HudRunnerDot,
  HudSnapshot,
  RaceOutcome,
  RaceResultRow,
  RaceSetup,
  Weather,
} from '../types';
import {
  DIFFICULTY_META,
  EFFORT_MULT,
  KICK_MIN_GAUGE,
  altitudeDrainFactor,
  displaySpeedKph,
  draftDrainFactor,
  eventBaseSpeed,
  kickSpeedMult,
  runnerPower,
  speedFactor,
  strideRateFor,
  toGameTime,
  toRealTime,
  weatherAtProgress,
  weatherDrainFactor,
  weatherSpeedFactor,
} from '../simulation/racePhysics';
import { interpolateGhost } from '../simulation/aiBots';
import { clamp, hashInt } from '../utils/hash';
import { getCourse, type Course } from './course';

export type RacePhase = 'COUNTDOWN' | 'RACING' | 'PHOTO_FINISH' | 'FINISHED';
export type EffortState = 'TUCK' | 'CRUISE' | 'SURGE' | 'KICK' | 'BONK';

export interface EngineInput {
  left: boolean;
  right: boolean;
  surge: boolean;
  tuck: boolean;
  /** Analog steering from a touch stick: -1 (full left) .. 1 (full right). Added to left/right. */
  steer: number;
}

export interface SimRunner {
  id: string;
  name: string;
  countryCode: string;
  isPlayer: boolean;
  isRival: boolean;
  archetype: BotArchetype;
  colorPrimary: string;
  colorSecondary: string;
  skinTone: number;
  hairColor: string;

  s: number;
  lat: number;
  v: number;
  targetSpeed: number;

  v0: number;
  power: number;
  accelStat: number;
  kickStat: number;
  jumpStat: number;
  staminaStat: number;
  formStat: number;
  injuryPenalty: number;
  maxSpeedSeen: number;

  energy: number;
  kickGauge: number;
  kicking: boolean;
  effort: EffortState;
  drafting: boolean;
  bestLine: boolean;
  draftStreak: number;
  lineStreak: number;
  draftSeconds: number;
  bestLineSeconds: number;
  kickUsed: boolean;
  perfectJumps: number;
  clumsyJumps: number;

  startBoost: number;
  speedBoostT: number;
  speedBoostMul: number;
  slowdownT: number;
  slowdownMul: number;
  jumpT: number;
  jumpDur: number;
  jumpWater: boolean;
  jumpAnimT: number;
  jumpAnimDur: number;

  nextBarrier: number;
  reaction: 'PERFECT' | 'GOOD' | 'NONE';
  reactionResolved: boolean;

  preferredLat: number;
  noiseSeed: number;
  stridePhase: number;
  stepCooldown: number;
  stepPhaseIndex: number;

  finished: boolean;
  finishTime: number;
  placement: number;
  splits: number[];
  lastLapStart: number;
  lastLap: number | null;
  bellTriggered: boolean;

  samples: GhostSample[];
  nextSampleT: number;
  celebrationT: number;
  /** Bots: how they react after the finish line. The player uses the chosen celebration. */
  finishMood: FinishMood | null;
  celebration: CelebrationId | null;
}

export interface SimGhost {
  kind: 'PR' | 'SB' | 'WR';
  label: string;
  time: number;
  samples: GhostSample[];
  color: string;
  enabled: boolean;
  s: number;
  lat: number;
  finished: boolean;
}

export interface EngineAnnouncement {
  key: AnnouncerKey;
  priority?: number;
  cooldownKey?: string;
  cooldownMs?: number;
  variant?: number;
  interrupt?: boolean;
  /** Custom spoken line (names in the field, lead changes, winner). */
  text?: string;
}

export type EngineSound = 'pistol' | 'beep' | 'bell' | 'jump' | 'splash' | 'stumble' | 'finish';

export interface EngineEventQueue {
  callouts: { text: string; kind: CalloutKind }[];
  announcements: EngineAnnouncement[];
  sounds: EngineSound[];
  footsteps: { surface: 'track' | 'indoor' | 'grass' | 'mud' | 'water'; intensity: number }[];
}

export interface GhostToggles {
  pr: boolean;
  sb: boolean;
  wr: boolean;
}

/** Visual effects queued by the engine and drained by the 3D layer. */
export interface EngineFx {
  kind: 'splash';
  /** Track distance (m) where the splash lands. */
  s: number;
  /** Lateral lane position of the runner. */
  lat: number;
  /** Number of droplets to spawn. */
  count: number;
}

const BOT_CELEBRATIONS: CelebrationId[] = ['TAPE_BREAK', 'FIST_PUMP', 'SKY_POINT', 'LOW_BOW', 'AIRPLANE', 'CHEST_THUMP', 'KNEE_SLIDE'];

export class RaceEngine {
  readonly setup: RaceSetup;
  readonly course: Course;
  readonly runners: SimRunner[] = [];
  readonly player: SimRunner;
  readonly ghosts: SimGhost[] = [];
  readonly events: EngineEventQueue = { callouts: [], announcements: [], sounds: [], footsteps: [] };
  readonly fx: EngineFx[] = [];

  phase: RacePhase = 'COUNTDOWN';
  countdownT = 0;
  elapsed = 0;
  photoT = 0;
  photoTriggered = false;
  playerDone = false;
  finishedOrder: SimRunner[] = [];
  input: EngineInput = { left: false, right: false, surge: false, tuck: false, steer: 0 };

  private pendingKick = false;
  private pendingJump = false;
  private calloutCooldowns = new Map<string, number>();
  private outcome: RaceOutcome | null = null;
  private totalMeters: number;
  private lapMeters: number;
  private totalLaps: number;
  private isXc: boolean;
  private isIndoor: boolean;
  private modeKey: 'INDOOR' | 'XC' | 'OUTDOOR';
  private diff: (typeof DIFFICULTY_META)[keyof typeof DIFFICULTY_META];
  private accelK: number;
  private crowdHype = 0;
  private nextFieldCueAt = 0;
  private lastLeaderId = '';
  private fieldIntroDone = false;

  constructor(setup: RaceSetup, ghostToggles: GhostToggles) {
    this.setup = setup;
    this.course = getCourse(setup.mode, setup.event);
    this.totalMeters = this.course.totalMeters;
    this.lapMeters = this.course.loopMeters;
    this.totalLaps = Math.max(1, Math.ceil(this.totalMeters / this.lapMeters - 1e-6));
    this.isXc = setup.mode === 'XC';
    this.isIndoor = setup.mode === 'INDOOR';
    this.modeKey = this.isIndoor ? 'INDOOR' : this.isXc ? 'XC' : 'OUTDOOR';
    this.diff = DIFFICULTY_META[setup.difficulty];
    this.accelK = (2.8 + setup.playerStats.acceleration * 0.035) * 1.0;

    // Weather is applied every tick from the current conditions, so building
    // clouds and late rain change the race as it unfolds.
    const playerPower = runnerPower(setup.playerStats);
    const playerV0 = eventBaseSpeed(setup.event) * speedFactor(playerPower);

    const mkRunner = (partial: Partial<SimRunner> & Pick<SimRunner, 'id' | 'name' | 'countryCode' | 'isPlayer' | 'archetype'>): SimRunner => ({
      isRival: false,
      colorPrimary: '#E8552F',
      colorSecondary: '#1E1712',
      skinTone: 2,
      hairColor: '#2B1B12',
      s: 0,
      lat: this.course.latStartPlayer,
      v: 0,
      targetSpeed: 0,
      v0: playerV0,
      power: 40,
      accelStat: 40,
      kickStat: 40,
      jumpStat: 40,
      staminaStat: 40,
      formStat: 40,
      injuryPenalty: 0,
      maxSpeedSeen: 0,
      energy: 100,
      kickGauge: 0,
      kicking: false,
      effort: 'CRUISE',
      drafting: false,
      bestLine: false,
      draftStreak: 0,
      lineStreak: 0,
      draftSeconds: 0,
      bestLineSeconds: 0,
      kickUsed: false,
      perfectJumps: 0,
      clumsyJumps: 0,
      startBoost: 0,
      speedBoostT: 0,
      speedBoostMul: 1,
      slowdownT: 0,
      slowdownMul: 1,
      jumpT: -1,
      jumpDur: 0.36,
      jumpWater: false,
      jumpAnimT: -1,
      jumpAnimDur: 0.34,
      nextBarrier: 0,
      reaction: 'NONE',
      reactionResolved: false,
      preferredLat: this.course.latStartPlayer,
      noiseSeed: 1,
      stridePhase: 0,
      stepCooldown: 0,
      stepPhaseIndex: 0,
      finished: false,
      finishTime: 0,
      placement: 0,
      splits: [],
      lastLapStart: 0,
      lastLap: null,
      bellTriggered: false,
      samples: [],
      nextSampleT: 0.5,
      celebrationT: 0,
      finishMood: null,
      celebration: null,
      ...partial,
    });

    // Player
    const profile = setup.playerGear; // only referenced to keep the type used; profile comes via setup fields
    void profile;
    this.player = mkRunner({
      id: 'player',
      name: setup.playerName,
      countryCode: setup.playerCountryCode,
      isPlayer: true,
      archetype: 'GRINDER',
      lat: this.course.latStartPlayer,
      preferredLat: this.course.latStartPlayer,
      v0: playerV0,
      power: playerPower,
      accelStat: setup.playerStats.acceleration,
      kickStat: setup.playerStats.kick,
      jumpStat: setup.playerStats.jump,
      staminaStat: setup.playerStats.stamina,
      formStat: setup.playerStats.form,
      injuryPenalty: setup.playerInjury?.speedPenalty ?? 0,
      energy: 100,
    });
    this.runners.push(this.player);

    // Bots: on the track every other runner holds lane one (a small stagger
    // keeps the pack readable); cross country keeps its spread across the trail.
    const laneOneLat = this.isXc ? null : this.course.latMin + (this.course.layout?.laneWidth ?? 1.2) / 2;
    setup.bots.forEach((bot, i) => {
      const latClamp = this.isXc
        ? clamp(bot.preferredLat, this.course.latMin + 0.25, this.course.latMax - 0.25)
        : clamp((laneOneLat ?? 1.1) + ((i % 5) - 2) * 0.14, this.course.latMin + 0.2, this.course.latMax - 0.25);
      this.runners.push(
        mkRunner({
          id: bot.id,
          name: bot.name,
          countryCode: bot.countryCode,
          isPlayer: false,
          isRival: bot.isRival,
          archetype: bot.archetype,
          colorPrimary: bot.colorPrimary,
          colorSecondary: bot.colorSecondary,
          skinTone: bot.skinTone,
          hairColor: bot.hairColor,
          lat: latClamp,
          preferredLat: latClamp,
          v0: bot.v0,
          power: bot.power,
          accelStat: 45,
          kickStat: 45,
          jumpStat: 45,
          staminaStat: 60,
          formStat: 60,
          noiseSeed: bot.noiseSeed + i * 17,
        }),
      );
    });

    // Ghosts
    for (const g of setup.ghosts) {
      this.ghosts.push({
        kind: g.kind,
        label: g.label,
        time: g.time,
        samples: g.samples,
        color: g.color,
        enabled: g.kind === 'PR' ? ghostToggles.pr : g.kind === 'SB' ? ghostToggles.sb : ghostToggles.wr,
        s: 0,
        lat: 1.5,
        finished: false,
      });
    }

    this.updateGhostPositions(0);
  }

  /* ----------------------------- public controls ----------------------------- */

  pressKick(): void {
    this.pendingKick = true;
  }

  pressJump(): void {
    this.pendingJump = true;
  }

  /** Half-width (metres) of the perfect jump window around the takeoff point (4.2 m before the barrier). */
  perfectJumpWindow(): number {
    return 1.9 * this.jumpWindowFactor(this.player.jumpStat);
  }

  private jumpWindowFactor(jumpStat: number): number {
    return (0.78 + jumpStat * 0.006) * this.diff.jumpWindow;
  }

  setGhosts(toggles: GhostToggles): void {
    for (const g of this.ghosts) {
      g.enabled = g.kind === 'PR' ? toggles.pr : g.kind === 'SB' ? toggles.sb : toggles.wr;
    }
  }

  get hudCrowdHype(): number {
    return this.crowdHype;
  }

  /** Weather at the current point in the race: clouds build and rain can start late. */
  currentWeather(): Weather {
    // Indoor meets are climate controlled: no clouds or rain during the race.
    if (this.isIndoor) return this.setup.weather;
    const span = Math.max(1, this.setup.event.baseDuration);
    const progress = this.phase === 'COUNTDOWN' ? 0 : clamp(this.elapsed / span, 0, 1);
    return weatherAtProgress(this.setup.weather, progress);
  }

  /* ----------------------------- helpers ----------------------------- */

  private canCallout(key: string, cooldown: number): boolean {
    const until = this.calloutCooldowns.get(key) ?? 0;
    if (this.elapsed < until) return false;
    this.calloutCooldowns.set(key, this.elapsed + cooldown);
    return true;
  }

  private pushCallout(text: string, kind: CalloutKind): void {
    this.events.callouts.push({ text, kind });
  }

  private pushAnnounce(key: AnnouncerKey, opts: Omit<EngineAnnouncement, 'key'> = {}): void {
    this.events.announcements.push({ key, ...opts });
  }

  /** Custom announcer line that names runners in the field. */
  private pushSay(text: string, opts: Omit<EngineAnnouncement, 'key' | 'text'> = {}): void {
    this.events.announcements.push({ key: 'raceStart', ...opts, text });
  }

  private ghostLatAt(s: number): number {
    if (this.isXc) return this.course.bestLineLat(s) ?? 0;
    return this.course.latMin + (this.course.layout?.laneWidth ?? 1.2) / 2;
  }

  private updateGhostPositions(clock: number): void {
    for (const g of this.ghosts) {
      const s = Math.min(this.totalMeters, interpolateGhost(g.samples, clock));
      g.s = s;
      g.finished = s >= this.totalMeters;
      g.lat = this.ghostLatAt(s);
    }
  }

  /* ----------------------------- stepping ----------------------------- */

  step(dtRaw: number): void {
    const dt = Math.min(0.05, Math.max(0, dtRaw));
    if (dt <= 0) return;
    if (this.phase === 'COUNTDOWN') {
      this.stepCountdown(dt);
      return;
    }
    if (this.phase === 'FINISHED') {
      this.stepAfterFinish(dt);
      return;
    }
    const isPhoto = this.phase === 'PHOTO_FINISH';
    const simDt = isPhoto ? dt * 0.28 : dt;
    if (isPhoto) {
      this.photoT += dt;
      this.crowdHype = 0.9;
    }
    this.advanceRace(simDt);

    if (this.phase === 'PHOTO_FINISH') {
      if (this.photoT >= 2.4) {
        if (this.playerDone) {
          // The player crossed the line during the photo finish: celebrate right away.
          this.phase = 'FINISHED';
        } else {
          // The leaders had a photo finish while the player is still racing: resume normal speed.
          this.phase = 'RACING';
        }
      }
    }
  }

  private stepCountdown(dt: number): void {
    this.countdownT += dt;
    if (this.countdownT >= 2.05) {
      this.phase = 'RACING';
      this.elapsed = 0;
      this.events.sounds.push(this.isIndoor ? 'beep' : 'pistol');
      this.pushAnnounce('raceStart', { priority: 2, cooldownKey: 'start', cooldownMs: 1000 });
      this.crowdHype = 0.55;
    }
  }

  private advanceRace(simDt: number): void {
    this.elapsed += simDt;
    const prevElapsed = this.elapsed - simDt;
    const all = this.runners;

    // Drafting pass (who is tucked directly behind someone?)
    for (const r of all) r.drafting = false;
    for (let i = 0; i < all.length; i++) {
      const a = all[i];
      if (a.finished) continue;
      for (let j = 0; j < all.length; j++) {
        if (i === j) continue;
        const b = all[j];
        const ds = b.s - a.s;
        if (ds > 0.8 && ds < 4.8 && Math.abs(b.lat - a.lat) <= 1.15) {
          a.drafting = true;
          break;
        }
      }
    }

    const finishers: { runner: SimRunner; finishTime: number; nextS: number }[] = [];
    const total = this.totalMeters;

    // Player
    if (!this.player.finished) {
      const res = this.updatePlayer(simDt);
      if (res.nextS >= total) {
        const denom = Math.max(1e-4, res.nextS - this.player.s);
        const frac = clamp((total - this.player.s) / denom, 0, 1);
        finishers.push({ runner: this.player, finishTime: prevElapsed + frac * simDt, nextS: res.nextS });
      } else {
        this.player.s = res.nextS;
        this.checkLapEvents(this.player, res.nextS);
      }
    }

    // Bots
    for (const r of all) {
      if (r.isPlayer || r.finished) continue;
      const res = this.updateBot(r, simDt, all);
      if (res.nextS >= total) {
        const denom = Math.max(1e-4, res.nextS - r.s);
        const frac = clamp((total - r.s) / denom, 0, 1);
        finishers.push({ runner: r, finishTime: prevElapsed + frac * simDt, nextS: res.nextS });
      } else {
        r.s = res.nextS;
      }
    }

    // Register finishes in true time order
    finishers.sort((a, b) => a.finishTime - b.finishTime);
    for (const f of finishers) {
      this.registerFinish(f.runner, f.finishTime, f.nextS);
    }
    // Finished runners ease down past the line, then react while the rest of the field comes home.
    for (const r of all) {
      if (!r.finished) continue;
      this.stepRunout(r, simDt);
      if (r.v <= 0) r.celebrationT += simDt;
    }

    // Ghosts follow the race clock (frozen at the player's finish)
    const ghostClock = this.playerDone ? this.player.finishTime : this.elapsed;
    this.updateGhostPositions(ghostClock);

    // Crowd hype
    const p = this.player;
    const closeFinish = p.finished ? true : total - p.s < 90;
    let hype = 0.25 + (p.s / total) * 0.15;
    if (p.kicking) hype = Math.max(hype, 0.85);
    if (p.effort === 'SURGE') hype = Math.max(hype, 0.5);
    if (closeFinish) hype = Math.max(hype, 0.7);
    if (this.phase === 'PHOTO_FINISH') hype = 1;
    this.crowdHype += (hype - this.crowdHype) * Math.min(1, simDt * 2);

    this.fieldCommentary();
  }

  /** Dynamic colour commentary that talks about the other runners in the race. */
  private fieldCommentary(): void {
    if (this.elapsed < this.nextFieldCueAt) return;
    const active = this.runners.filter((r) => !r.finished).sort((a, b) => b.s - a.s);
    if (active.length < 2) return;
    const p = this.player;
    const leader = active[0];
    const second = active[1];
    const third = active[2];
    const placeOf = (r: SimRunner) => active.indexOf(r) + 1;
    const ord = (n: number) => (n === 1 ? 'first' : n === 2 ? 'second' : n === 3 ? 'third' : n === 4 ? 'fourth' : n === 5 ? 'fifth' : `number ${n}`);
    const cname = (r: SimRunner) => countryName(r.countryCode);
    const rival = active.find((r) => r.isRival);
    let text = '';
    let delay = 5.4;

    if (this.lastLeaderId && leader.id !== this.lastLeaderId && this.elapsed > 3) {
      text = `${leader.name} of ${cname(leader)} has taken over the lead!`;
      delay = 4.4;
    } else if (!this.fieldIntroDone) {
      this.fieldIntroDone = true;
      const headliners = active.slice(0, 3).map((r) => `${r.name} of ${cname(r)}`);
      text = `In today's field: ${headliners.join(', ')}. ${leader.name} leads them away.`;
      delay = 4.6;
    } else if (leader.isPlayer) {
      text = third
        ? `${p.name} leads the way! ${second.name} of ${cname(second)} is chasing, with ${third.name} of ${cname(third)} in third.`
        : `${p.name} leads the way, with ${second.name} of ${cname(second)} chasing.`;
    } else if (p.kicking && placeOf(p) <= 3) {
      text = `${p.name} is kicking for home, chasing ${leader.name} of ${cname(leader)}!`;
      delay = 4.8;
    } else if (rival && placeOf(rival) > 0 && placeOf(rival) <= 4) {
      const rp = placeOf(rival);
      text = `${leader.name} of ${cname(leader)} sets the pace. ${second.name} of ${cname(second)} is second, and ${rival.name} of ${cname(rival)} is running ${ord(rp)}.`;
    } else {
      const options = [
        `${leader.name} of ${cname(leader)} leads the way, with ${second.name} of ${cname(second)} right on their heels.`,
        `${second.name} of ${cname(second)} is pressing ${leader.name} of ${cname(leader)} at the front.`,
        `${leader.name} of ${cname(leader)} controls the pace. ${p.name} is running ${ord(placeOf(p))}.`,
        third
          ? `${third.name} of ${cname(third)} sits third behind ${leader.name} and ${second.name}.`
          : `${second.name} of ${cname(second)} is second, chasing ${leader.name}.`,
      ];
      text = options[Math.floor(this.elapsed * 7.13) % options.length];
    }
    this.lastLeaderId = leader.id;
    this.nextFieldCueAt = this.elapsed + delay;
    this.pushSay(text, { priority: 1, cooldownKey: 'field-cue', cooldownMs: 2600 });
  }

  private updatePlayer(dt: number): { nextS: number } {
    const p = this.player;
    const course = this.course;
    const setup = this.setup;
    const diff = this.diff;
    const weatherNow = this.currentWeather();

    // ----- Start reaction -----
    if (!p.reactionResolved) {
      if (this.input.surge) {
        if (this.elapsed <= 0.5) {
          p.reaction = 'PERFECT';
          p.reactionResolved = true;
          p.startBoost = 1.7;
          this.pushCallout('PERFECT START!', 'gold');
        } else if (this.elapsed <= 0.95) {
          p.reaction = 'GOOD';
          p.reactionResolved = true;
          p.startBoost = 0.75;
          this.pushCallout('GOOD START', 'cyan');
        }
      }
      if (!p.reactionResolved && this.elapsed > 0.95) {
        p.reactionResolved = true;
        p.reaction = 'NONE';
      }
    }

    // ----- Steering -----
    const steerRate = 5.4;
    const steer = clamp(this.input.steer + (this.input.right ? 1 : 0) - (this.input.left ? 1 : 0), -1, 1);
    if (steer !== 0) p.lat += steer * steerRate * dt;
    p.lat = clamp(p.lat, course.latMin, course.latMax);

    // ----- Kick trigger -----
    if (this.pendingKick) {
      this.pendingKick = false;
      if (!p.kicking && p.kickGauge >= KICK_MIN_GAUGE && p.energy > 0) {
        const progress = p.s / this.totalMeters;
        const closing = progress >= 0.8;
        p.kicking = true;
        p.kickUsed = true;
        if (closing) {
          this.pushCallout('PERFECT KICK!', 'gold');
        } else {
          this.pushCallout('KICK!', 'cyan');
        }
        this.pushAnnounce('kick', { priority: 3, cooldownMs: 7000 });
      }
    }

    // ----- Steeplechase jump input -----
    if (this.pendingJump) {
      this.pendingJump = false;
      if (setup.mode === 'STEEPLE') this.tryPlayerJump(p);
    }

    // Missed barrier check (crossed the barrier line without jumping)
    if (setup.mode === 'STEEPLE') {
      const barriers = course.barriers;
      while (p.nextBarrier < barriers.length && p.s >= barriers[p.nextBarrier].s - 0.32) {
        this.applyClumsy(p, barriers[p.nextBarrier].water);
        p.nextBarrier += 1;
      }
    }

    // ----- Effort -----
    if (p.kicking && (p.energy <= 0 || p.kickGauge <= 0)) p.kicking = false;
    let effort: EffortState;
    if (p.energy <= 0) {
      effort = 'BONK';
      p.kicking = false;
    } else if (p.kicking) effort = 'KICK';
    else if (this.input.surge) effort = 'SURGE';
    else if (this.input.tuck) effort = 'TUCK';
    else effort = 'CRUISE';
    if (effort === 'BONK' && p.effort !== 'BONK') {
      this.pushCallout('BONK!', 'flame');
    }
    p.effort = effort;

    // ----- Line & draft checks -----
    const bestLine = course.isBestLine(p.s, p.lat);
    const drafting = p.drafting;
    p.bestLine = bestLine;

    // ----- Speed -----
    const progress = clamp(p.s / this.totalMeters, 0, 1);
    const closing = progress >= 0.8;
    let target = p.v0;
    if (effort === 'KICK') {
      target *= kickSpeedMult(p.kickStat, setup.coachKickBonus, closing, diff.kickBonus);
    } else if (effort === 'SURGE') {
      target *= EFFORT_MULT.SURGE;
    } else if (effort === 'TUCK') {
      target *= EFFORT_MULT.TUCK;
    } else if (effort === 'BONK') {
      target *= 0.84;
    }
    if (p.startBoost > 0) {
      target *= 1.045;
      p.startBoost = Math.max(0, p.startBoost - dt);
    }
    if (p.speedBoostT > 0) {
      target *= p.speedBoostMul;
      p.speedBoostT = Math.max(0, p.speedBoostT - dt);
    }
    if (p.slowdownT > 0) {
      target *= p.slowdownMul;
      p.slowdownT = Math.max(0, p.slowdownT - dt);
    }
    if (drafting) target *= 1.015;
    if (this.isXc) {
      const grad = course.gradientAt(p.s + 2);
      target *= 1 - clamp(grad * 1.25, -0.05, 0.055);
      const mud = course.mudAt(p.s, p.lat);
      if (mud > 0) {
        target *= 1 - mud * 0.055 * (1 - clamp(p.jumpStat * 0.004, 0, 0.3));
      }
    }
    if (p.energy > 0 && p.energy < 12) target *= 0.97;
    target *= weatherSpeedFactor(weatherNow, this.modeKey);
    target *= 1 - p.injuryPenalty;
    p.targetSpeed = target;
    const k = this.accelK * (effort === 'KICK' ? 1.7 : 1);
    p.v += (target - p.v) * Math.min(1, k * dt);
    p.maxSpeedSeen = Math.max(p.maxSpeedSeen, p.v);

    // ----- Energy -----
    const cruiseDrain =
      (100 / setup.event.baseDuration) *
      0.62 *
      clamp(1 - (p.staminaStat - 20) * 0.0045 - (p.formStat - 20) * 0.002, 0.42, 1.3);
    if (effort === 'TUCK') {
      p.energy = Math.min(100, p.energy + 1.0 * dt);
    } else if (effort !== 'BONK') {
      let drain = cruiseDrain * (effort === 'SURGE' ? 2.15 : effort === 'KICK' ? 1.35 : 1);
      if (drafting) drain *= draftDrainFactor(weatherNow, p.formStat, this.isXc);
      if (bestLine) drain *= 0.92;
      drain *= altitudeDrainFactor(setup.venue.elevation, this.modeKey, p.formStat, p.staminaStat);
      drain *= weatherDrainFactor(weatherNow, this.modeKey);
      drain *= diff.drain;
      p.energy = Math.max(0, p.energy - drain * dt);
      if (p.energy <= 0) {
        p.energy = 0;
        p.kicking = false;
      }
    }

    // ----- Kick gauge -----
    if (p.kicking) {
      const drainRate = 20 + p.kickStat * 0.03;
      p.kickGauge = Math.max(0, p.kickGauge - drainRate * dt);
      if (p.kickGauge <= 0) p.kicking = false;
    } else if (effort !== 'BONK') {
      const baseFill = 100 / (setup.event.baseDuration * 0.55);
      let fill = baseFill * (effort === 'CRUISE' ? 1 : effort === 'TUCK' ? 0.6 : 0.5);
      fill *= 1 + p.kickStat * 0.0035;
      if (drafting) fill *= 1.18;
      if (bestLine) fill *= 1.12;
      p.kickGauge = Math.min(100, p.kickGauge + fill * dt);
    }

    // ----- Callouts -----
    if (drafting) {
      p.draftStreak += dt;
      p.draftSeconds += dt;
      if (p.draftStreak > 0.35 && this.canCallout('draft', 4.5)) {
        this.pushCallout('+DRAFT', 'cyan');
        this.pushAnnounce('draft', { priority: 1, cooldownKey: 'draft-ann', cooldownMs: 12000 });
      }
    } else {
      p.draftStreak = 0;
    }
    if (bestLine) {
      p.lineStreak += dt;
      p.bestLineSeconds += dt;
      if (p.lineStreak > 1.1 && this.canCallout('line', 6)) {
        this.pushCallout('BEST LINE!', 'lime');
        this.pushAnnounce('bestLine', { priority: 1, cooldownKey: 'line-ann', cooldownMs: 14000 });
      }
    } else {
      p.lineStreak = 0;
    }
    if (p.energy > 0 && p.energy < 15 && this.canCallout('redline', 14)) {
      this.pushCallout('REDLINE!', 'flame');
    }
    const remaining = this.totalMeters - p.s;
    if (remaining <= 85 && remaining > 5 && this.canCallout('final', 999)) {
      this.pushAnnounce('finalStraight', { priority: 1, cooldownKey: 'final-ann', cooldownMs: 30000 });
    }

    // ----- Animation phase & footsteps -----
    const freq = strideRateFor(p.v);
    p.stridePhase += freq * dt * Math.PI * 2;
    p.stepCooldown = Math.max(0, p.stepCooldown - dt);
    const stepIdx = Math.floor(p.stridePhase / Math.PI);
    if (stepIdx !== p.stepPhaseIndex) {
      p.stepPhaseIndex = stepIdx;
      if (p.stepCooldown <= 0 && p.v > 2) {
        p.stepCooldown = 0.115;
        const surface = this.isXc
          ? (course.surfaceAt(p.s, p.lat) as 'grass' | 'mud')
          : this.isIndoor
            ? 'indoor'
            : 'track';
        this.events.footsteps.push({ surface, intensity: clamp(0.55 + p.v / 30, 0.6, 1.15) });
      }
    }

    // ----- Jump animation timer -----
    if (p.jumpT >= 0) {
      p.jumpT += dt;
      if (p.jumpT >= p.jumpDur) p.jumpT = -1;
    }

    // ----- Samples -----
    if (this.elapsed >= p.nextSampleT) {
      p.samples.push({ t: this.elapsed, s: p.s + p.v * dt });
      p.nextSampleT += 0.5;
    }

    return { nextS: p.s + p.v * dt };
  }

  private tryPlayerJump(p: SimRunner): void {
    const barriers = this.course.barriers;
    if (p.nextBarrier >= barriers.length) return;
    const b = barriers[p.nextBarrier];
    const dist = b.s - p.s;
    if (dist < -0.4 || dist > 10.5) return; // too early: press ignored
    const perfectWindow = this.perfectJumpWindow();
    const err = Math.abs(dist - 4.2);
    p.jumpT = 0;
    p.jumpDur = 0.38;
    p.jumpWater = b.water;
    p.nextBarrier += 1;
    if (b.water) {
      // Water-pit landing splash (bigger for a clean, fast jump).
      this.fx.push({ kind: 'splash', s: b.s + 1.3, lat: p.lat, count: err <= perfectWindow ? 34 : 24 });
    }
    if (err <= perfectWindow) {
      p.perfectJumps += 1;
      p.speedBoostT = 1.1;
      p.speedBoostMul = 1.045;
      this.pushCallout('PERFECT JUMP!', 'gold');
      this.events.sounds.push('jump');
      if (b.water) {
        this.events.sounds.push('splash');
        this.pushAnnounce('waterSplash', { priority: 1, cooldownKey: 'jump-ann', cooldownMs: 6500 });
      } else {
        this.pushAnnounce('barrierClean', { priority: 1, cooldownKey: 'jump-ann', cooldownMs: 6500 });
      }
    } else if (dist <= 9.6) {
      this.events.sounds.push('jump');
      if (b.water) {
        this.events.sounds.push('splash');
        this.pushAnnounce('waterSplash', { priority: 1, cooldownKey: 'jump-ann', cooldownMs: 6500 });
      } else {
        this.pushAnnounce('barrierClean', { priority: 1, cooldownKey: 'jump-ann', cooldownMs: 6500 });
      }
    } else {
      this.applyClumsy(p, b.water);
    }
  }

  private applyClumsy(p: SimRunner, water: boolean): void {
    p.clumsyJumps += 1;
    const save = clamp((p.jumpStat - 20) * 0.0025, 0, 0.22);
    p.slowdownT = 1.05;
    p.slowdownMul = (water ? 0.74 : 0.82) + save * 0.5;
    p.jumpT = 0;
    p.jumpDur = 0.3;
    p.jumpWater = water;
    this.pushCallout(water ? 'SPLASH!' : 'CLUMSY!', 'flame');
    this.events.sounds.push('stumble');
    if (water) {
      this.events.sounds.push('splash');
      this.fx.push({ kind: 'splash', s: p.s + 0.9, lat: p.lat, count: 40 });
    }
  }

  private botProfile(b: SimRunner, p: number): number {
    switch (b.archetype) {
      case 'FRONTRUNNER':
        return p < 0.42 ? 1.045 : p < 0.78 ? 1.005 : 0.962;
      case 'SIT_KICK':
        return p < 0.7 ? 0.965 : p < 0.86 ? 1.0 : 1.085;
      case 'RABBIT':
        return p < 0.34 ? 1.075 : p < 0.55 ? 0.995 : 0.925;
      case 'RIVAL':
        return p < 0.62 ? 0.992 : p < 0.82 ? 1.02 : 1.098;
      default:
        return 1.0 + 0.006 * Math.sin(p * Math.PI * 2);
    }
  }

  private updateBot(b: SimRunner, dt: number, all: SimRunner[]): { nextS: number } {
    const p = clamp(b.s / this.totalMeters, 0, 1);
    let mul = this.botProfile(b, p);
    mul +=
      0.011 * Math.sin(this.elapsed * 0.85 + (b.noiseSeed % 628) / 100) +
      0.006 * Math.sin(this.elapsed * 2.1 + (b.noiseSeed % 314) / 100);
    if (b.drafting) mul += 0.012;
    if (this.isXc) {
      const grad = this.course.gradientAt(b.s + 2);
      mul *= 1 - clamp(grad * 1.25, -0.05, 0.055);
    }
    let target = b.v0 * mul * weatherSpeedFactor(this.currentWeather(), this.modeKey);
    if (b.slowdownT > 0) {
      target *= b.slowdownMul;
      b.slowdownT = Math.max(0, b.slowdownT - dt);
    }
    const k = 3.4;
    b.v += (target - b.v) * Math.min(1, k * dt);
    b.maxSpeedSeen = Math.max(b.maxSpeedSeen, b.v);

    // Lateral steering: on the track everyone holds lane one; cross country
    // runners drift to pass and follow the ideal racing line.
    let tgtLat = b.preferredLat;
    if (this.isXc) {
      for (const o of all) {
        if (o === b) continue;
        const ds = o.s - b.s;
        if (ds > 0.4 && ds < 3.0 && Math.abs(o.lat - b.lat) < 0.75) {
          tgtLat = b.lat + (b.lat < this.course.latMax - 1.0 ? 0.9 : -0.9);
          break;
        }
      }
      const ideal = this.course.bestLineLat(b.s) ?? 0;
      tgtLat = ideal * 0.7 + b.preferredLat * 0.45;
    }
    tgtLat = clamp(tgtLat, this.course.latMin + 0.15, this.course.latMax - 0.15);
    b.lat += clamp(tgtLat - b.lat, -2.6 * dt, 2.6 * dt);

    // Steeplechase visual hops for bots
    if (this.modeIsSteeple()) {
      const barriers = this.course.barriers;
      if (b.nextBarrier < barriers.length) {
        const d = barriers[b.nextBarrier].s - b.s;
        if (d <= 3.4 && d > -1) {
          b.jumpAnimT = 0;
          b.jumpAnimDur = 0.34;
          if (barriers[b.nextBarrier].water) {
            this.fx.push({ kind: 'splash', s: barriers[b.nextBarrier].s + 1.2, lat: b.lat, count: 16 });
          }
          b.nextBarrier += 1;
        }
      }
      if (b.jumpAnimT >= 0) {
        b.jumpAnimT += dt;
        if (b.jumpAnimT >= b.jumpAnimDur) b.jumpAnimT = -1;
      }
    }

    b.stridePhase += strideRateFor(b.v) * dt * Math.PI * 2;
    return { nextS: b.s + b.v * dt };
  }

  private modeIsSteeple(): boolean {
    return this.setup.mode === 'STEEPLE';
  }

  private checkLapEvents(r: SimRunner, nextS: number): void {
    // Lap splits for the player
    if (r.isPlayer) {
      while (r.splits.length < this.totalLaps && nextS >= (r.splits.length + 1) * this.lapMeters) {
        r.splits.push(this.elapsed - r.lastLapStart);
        r.lastLap = this.elapsed - r.lastLapStart;
        r.lastLapStart = this.elapsed;
        if (r.splits.length < this.totalLaps) {
          this.pushCallout(`LAP ${r.splits.length + 1}`, 'white');
        }
      }
    }
    // Bell lap
    if (r.isPlayer && !r.bellTriggered) {
      const remaining = this.totalMeters - nextS;
      if (this.totalLaps > 1 && remaining <= this.lapMeters && remaining > 0) {
        r.bellTriggered = true;
        this.pushCallout('BELL LAP!', 'gold');
        this.events.sounds.push('bell');
        this.pushAnnounce('bellLap', { priority: 2, cooldownMs: 10000 });
        this.crowdHype = Math.max(this.crowdHype, 0.85);
      }
    }
  }

  /**
   * Finished runners do not stop dead on the line: they stride through the
   * finish and ease down over a couple of seconds. They only start reacting
   * (celebrating, dropping to their knees) once they have stopped.
   */
  private stepRunout(r: SimRunner, dt: number): void {
    if (r.v <= 0) return;
    r.v *= Math.exp(-1.2 * dt);
    if (r.v < 0.8 || r.s >= this.totalMeters + 24) r.v = 0;
    if (r.v <= 0) return;
    r.s += r.v * dt;
    r.stridePhase += strideRateFor(r.v) * dt * Math.PI * 2;
  }

  private registerFinish(r: SimRunner, finishTime: number, nextS?: number): void {
    if (r.finished) return;
    r.finished = true;
    // Keep any distance covered past the line this tick; the run-out takes it from here.
    r.s = Math.max(this.totalMeters, nextS ?? this.totalMeters);
    r.finishTime = Math.max(0, finishTime);
    r.kicking = false;
    r.placement = this.finishedOrder.length + 1;
    this.finishedOrder.push(r);
    // Final partial lap split
    if (r.isPlayer) {
      if (r.splits.length < this.totalLaps) {
        r.lastLap = r.finishTime - r.lastLapStart;
        r.splits.push(r.lastLap);
        r.lastLapStart = r.finishTime;
      }
      r.samples.push({ t: r.finishTime, s: this.totalMeters });
      this.playerDone = true;
      // Start the player's celebration on the line, the instant they cross it.
      this.phase = 'FINISHED';
      this.events.sounds.push('finish');
      this.pushCallout(r.placement === 1 ? 'VICTORY!' : `FINISH! ${r.placement}${r.placement === 1 ? 'ST' : r.placement === 2 ? 'ND' : r.placement === 3 ? 'RD' : 'TH'}`, r.placement === 1 ? 'gold' : 'white');
      const winner = this.finishedOrder[0];
      if (winner && winner.id !== r.id) {
        this.pushSay(`${winner.name} of ${countryName(winner.countryCode)} takes the win!`, { priority: 4, cooldownKey: 'winner', cooldownMs: 1500 });
      } else {
        this.pushSay(`${r.name} wins it!`, { priority: 4, cooldownKey: 'winner', cooldownMs: 1500 });
      }
    } else {
      // Bots react on the line: podium finishers mostly celebrate, while some
      // runners drop to their knees or collapse from exhaustion.
      const roll = hashInt('finish-mood', r.noiseSeed, r.placement, Math.round(r.finishTime * 100)) % 100;
      let mood: FinishMood;
      if (r.placement === 1) mood = roll < 78 ? 'CELEBRATE' : roll < 90 ? 'HANDS_KNEES' : 'COLLAPSE';
      else if (r.placement <= 3) mood = roll < 66 ? 'CELEBRATE' : roll < 86 ? 'HANDS_KNEES' : 'COLLAPSE';
      else mood = roll < 14 ? 'CELEBRATE' : roll < 52 ? 'HANDS_KNEES' : 'COLLAPSE';
      r.finishMood = mood;
      r.celebration =
        mood === 'CELEBRATE' ? BOT_CELEBRATIONS[hashInt('finish-celebration', r.noiseSeed, r.placement) % BOT_CELEBRATIONS.length] : null;
    }

    // Photo finish: the leading two cross within 0.35 realistic seconds of each other.
    // This fires no matter where the player finishes; slow motion ends early if the player is still running.
    if (!this.photoTriggered && this.finishedOrder.length === 2) {
      const first = this.finishedOrder[0];
      const second = this.finishedOrder[1];
      const gap = second.finishTime - first.finishTime;
      if (gap < toGameTime(this.setup.event, 0.35, this.setup.playerDivision)) {
        this.photoTriggered = true;
        if (this.phase === 'RACING') {
          this.phase = 'PHOTO_FINISH';
          this.photoT = 0;
        }
        this.pushCallout('PHOTO FINISH!', 'gold');
        this.crowdHype = 1;
      }
    }
  }

  /**
   * After the player crosses the line: the player celebrates straight away
   * while the rest of the field keeps running and crosses the line in their
   * own time, one by one.
   */
  private stepAfterFinish(dt: number): void {
    const all = this.runners;
    const total = this.totalMeters;
    this.elapsed += dt;
    const prevElapsed = this.elapsed - dt;
    for (const r of all) r.drafting = false;
    const finishers: { runner: SimRunner; finishTime: number; nextS: number }[] = [];
    for (const r of all) {
      if (r.isPlayer || r.finished) continue;
      const res = this.updateBot(r, dt, all);
      if (res.nextS >= total) {
        const denom = Math.max(1e-4, res.nextS - r.s);
        const frac = clamp((total - r.s) / denom, 0, 1);
        finishers.push({ runner: r, finishTime: prevElapsed + frac * dt, nextS: res.nextS });
      } else {
        r.s = res.nextS;
      }
    }
    finishers.sort((a, b) => a.finishTime - b.finishTime);
    for (const f of finishers) this.registerFinish(f.runner, f.finishTime, f.nextS);
    // Every finisher, the player included, eases down past the line before reacting;
    // the rest of the field is still running in.
    for (const r of all) {
      if (!r.finished) continue;
      this.stepRunout(r, dt);
      if (r.v <= 0) r.celebrationT += dt;
    }
  }

  /* ----------------------------- outcome & HUD ----------------------------- */

  finalize(): RaceOutcome {
    if (this.outcome) return this.outcome;
    const p = this.player;
    const total = this.totalMeters;
    // Runners still out on the course get a projected finish time from their
    // current position and pace, so the results list is complete.
    for (const r of this.runners) {
      if (r.finished) continue;
      const remaining = Math.max(0, total - r.s);
      r.finishTime = this.elapsed + remaining / Math.max(1.5, r.v);
    }
    const ordered = [...this.runners].sort((a, b) => a.finishTime - b.finishTime);
    // Assign placements for anyone who has not crossed the line yet.
    ordered.forEach((r, i) => {
      if (!r.finished) r.placement = i + 1;
    });
    const event = this.setup.event;
    const results: RaceResultRow[] = ordered.map((r) => ({
      id: r.id,
      name: r.name,
      countryCode: r.countryCode,
      placement: r.placement,
      time: toRealTime(event, r.finishTime, this.setup.playerDivision),
      isPlayer: r.isPlayer,
      isRival: r.isRival,
      colorPrimary: r.colorPrimary,
      colorSecondary: r.colorSecondary,
    }));
    const rival = this.runners.find((r) => r.isRival);
    const beatRival = rival ? p.placement < rival.placement : null;
    const photoFinish = this.photoTriggered;
    // Guarantee full lap-split list length
    const splits = [...p.splits];
    while (splits.length < this.totalLaps) splits.push(p.finishTime / this.totalLaps);
    this.outcome = {
      results,
      placement: p.placement,
      fieldSize: this.runners.length,
      time: toRealTime(event, p.finishTime, this.setup.playerDivision),
      splits: splits.slice(0, this.totalLaps).map((s) => toRealTime(event, s, this.setup.playerDivision)),
      samples: p.samples.length > 1 ? [...p.samples] : [],
      draftSeconds: p.draftSeconds,
      bestLineSeconds: p.bestLineSeconds,
      perfectJumps: p.perfectJumps,
      clumsyJumps: p.clumsyJumps,
      kickUsed: p.kickUsed,
      beatRival,
      photoFinish,
      leadChanges: 0,
      topSpeed: p.maxSpeedSeen,
    };
    return this.outcome;
  }

  buildHud(cameraMode: CameraMode): HudSnapshot {
    const p = this.player;
    const event = this.setup.event;
    const course = this.course;
    const total = this.totalMeters;
    const photo = this.phase === 'PHOTO_FINISH';
    const ghostClock = this.playerDone ? p.finishTime : this.elapsed;

    const countdownLabel =
      this.phase === 'COUNTDOWN'
        ? this.countdownT < 1.05
          ? 'ON YOUR MARKS'
          : this.countdownT < 1.85
            ? 'SET'
            : 'GO!'
        : '';
    const countdownSub =
      this.phase === 'COUNTDOWN'
        ? this.countdownT < 1.05
          ? 'Tap SURGE the instant the gun fires for a perfect start.'
          : this.countdownT < 1.85
            ? 'Stay relaxed. React on GO.'
            : 'Go go go!'
        : '';

    // Live position
    let position = 1;
    for (const r of this.runners) {
      if (r === p) continue;
      if (r.finished && !p.finished) {
        position++;
      } else if (r.finished && p.finished) {
        if (r.placement < p.placement) position++;
      } else if (!p.finished && r.s > p.s + 0.001) {
        position++;
      }
    }

    const lapMeters = this.lapMeters;
    const totalLaps = this.totalLaps;
    const lap = p.finished ? totalLaps : Math.min(totalLaps, Math.floor(clamp(p.s, 0, total - 0.001) / lapMeters) + 1);
    const clock = p.finished ? p.finishTime : this.elapsed;
    const currentLapTime = Math.max(0, clock - p.lastLapStart);

    let effort: HudSnapshot['effort'];
    if (p.finished) effort = 'CRUISE';
    else effort = p.effort;

    const redline = !p.finished && p.energy <= 15;
    const paceZone: HudSnapshot['paceZone'] = p.finished
      ? 'CRUISE'
      : effort === 'BONK' || p.energy <= 12
        ? 'REDLINE'
        : effort === 'TUCK'
          ? 'EASY'
          : effort === 'SURGE' || effort === 'KICK'
            ? 'PUSH'
            : 'CRUISE';

    const nextBarrierDist =
      this.setup.mode === 'STEEPLE' && p.nextBarrier < course.barriers.length && !p.finished
        ? Math.max(0, course.barriers[p.nextBarrier].s - p.s)
        : null;

    const dots: HudRunnerDot[] = this.runners.map((r) => {
      const pose = course.poseAt(r.s, r.lat);
      const m = course.toMap(pose.x, pose.z);
      return {
        id: r.id,
        u: m.u,
        v: m.v,
        isPlayer: r.isPlayer,
        isRival: r.isRival,
        color: r.isPlayer ? '#FFFFFF' : r.colorPrimary,
        finished: r.finished,
      };
    });

    const ghostDots: HudSnapshot['ghostDots'] = this.ghosts
      .filter((g) => g.enabled && g.samples.length > 1)
      .map((g) => {
        const s = Math.min(total, interpolateGhost(g.samples, ghostClock));
        const lat = this.ghostLatAt(s);
        const pose = course.poseAt(s, lat);
        const m = course.toMap(pose.x, pose.z);
        return { id: g.kind, u: m.u, v: m.v, color: g.color };
      });

    const finishedGhosts = ghostDots;

    return {
      phase: this.phase,
      countdownLabel,
      countdownSub,
      elapsed: this.phase === 'COUNTDOWN' ? 0 : toRealTime(event, clock, this.setup.playerDivision),
      position,
      fieldSize: this.runners.length,
      progress: p.finished ? 1 : clamp(p.s / total, 0, 1),
      energy: p.energy,
      kickGauge: p.kickGauge,
      kicking: p.kicking,
      effort,
      lap,
      totalLaps,
      lastLap: p.lastLap === null ? null : toRealTime(event, p.lastLap, this.setup.playerDivision),
      currentLapTime: toRealTime(event, currentLapTime, this.setup.playerDivision),
      drafting: p.drafting && !p.finished,
      bestLine: p.bestLine && !p.finished,
      redline,
      speedKph: p.finished ? 0 : displaySpeedKph(p.v, this.setup.event),
      paceZone,
      nextBarrier: nextBarrierDist,
      dots,
      ghostDots: finishedGhosts,
      cameraMode,
      photoFinish: photo || this.photoTriggered,
      startReactionHint: this.phase === 'RACING' && this.elapsed < 0.95 && !p.reactionResolved,
      injuryPenalty: p.injuryPenalty,
      weather: this.currentWeather(),
    };
  }
}

