import { useMemo } from 'react';
import type { HudSnapshot, RaceSetup } from '../types';
import { useRaceStore } from '../store/useRaceStore';
import { getCourse, type Course } from '../race/course';
import { formatTime } from '../utils/format';
import { KICK_MIN_GAUGE, toGameTime } from '../simulation/racePhysics';
import { RIVAL_BANTER } from '../data/names';
import { Icon } from '../ui/Icon';
import { useHasKeyboard, useTouchControls } from './MobileControls';

/* ----------------------------- Minimap ----------------------------- */

function toSvg(u: number, v: number): [number, number] {
  const padX = 14;
  const padY = 12;
  const w = 200 - padX * 2;
  const h = 132 - padY * 2;
  return [padX + u * w, padY + v * h];
}

function pathD(points: [number, number][], closed: boolean): string {
  if (!points.length) return '';
  const parts = points.map(([u, v], i) => {
    const [x, y] = toSvg(u, v);
    return `${i === 0 ? 'M' : 'L'}${x.toFixed(1)} ${y.toFixed(1)}`;
  });
  return parts.join(' ') + (closed ? ' Z' : '');
}

function Minimap({ course, hud }: { course: Course; hud: HudSnapshot }) {
  const isXc = course.kind === 'XC';
  return (
    <svg
      viewBox="0 0 200 132"
      className="block w-[13.5rem] xl:w-[15rem]"
      shapeRendering="crispEdges"
      role="img"
      aria-label="Course minimap"
    >
      <rect x="0" y="0" width="200" height="132" fill="#07061A" />
      {/* pixel radar grid */}
      {[20, 40, 60, 80, 100, 120, 140, 160, 180].map((x) => (
        <line key={`v${x}`} x1={x} y1="0" x2={x} y2="132" stroke="#655BC9" strokeOpacity="0.22" strokeWidth="1" />
      ))}
      {[20, 40, 60, 80, 100, 120].map((y) => (
        <line key={`h${y}`} x1="0" y1={y} x2="200" y2={y} stroke="#655BC9" strokeOpacity="0.22" strokeWidth="1" />
      ))}
      {/* gold corner brackets */}
      <path d="M2 10V2h8M190 2h8v8M2 122v8h8M198 122v8h-8" fill="none" stroke="#FFD23F" strokeWidth="2" strokeOpacity="0.7" />
      {course.minimapPaths.map((p, i) => {
        const d = pathD(p.points, p.closed);
        if (p.kind === 'band') {
          return (
            <g key={i}>
              <path d={d} fill="none" stroke={isXc ? '#1F5A45' : '#302B73'} strokeWidth={isXc ? 8 : 14} strokeLinejoin="round" />
              <path d={d} fill="none" stroke={isXc ? '#4FBF83' : '#655BC9'} strokeWidth="1.5" strokeLinejoin="round" opacity="0.9" />
            </g>
          );
        }
        return (
          <path
            key={i}
            d={d}
            fill="none"
            stroke={isXc ? '#C6FF3D' : '#F6F1FF'}
            strokeWidth="1.5"
            strokeDasharray={isXc ? '3 4' : undefined}
            strokeLinejoin="round"
            opacity={isXc ? 0.75 : 0.8}
          />
        );
      })}
      {/* ghost markers */}
      {hud.ghostDots.map((g) => {
        const [x, y] = toSvg(g.u, g.v);
        return (
          <g key={g.id}>
            <rect x={x - 4.5} y={y - 4.5} width="9" height="9" fill="none" stroke={g.color} strokeWidth="1" opacity="0.65" />
            <rect x={x - 2} y={y - 2} width="4" height="4" fill={g.color} />
          </g>
        );
      })}
      {/* runners: chips on the radar */}
      {hud.dots
        .filter((d) => !d.isPlayer)
        .map((d) => {
          const [x, y] = toSvg(d.u, d.v);
          const r = d.isRival ? 4 : 3;
          return (
            <rect
              key={d.id}
              x={x - r}
              y={y - r}
              width={r * 2}
              height={r * 2}
              fill={d.color}
              stroke={d.isRival ? '#FFD23F' : '#07061A'}
              strokeWidth={d.isRival ? 2 : 1.5}
              opacity={d.finished ? 0.55 : 1}
            />
          );
        })}
      {/* player */}
      {hud.dots
        .filter((d) => d.isPlayer)
        .map((d) => {
          const [x, y] = toSvg(d.u, d.v);
          return (
            <g key={d.id}>
              <rect x={x - 8} y={y - 8} width="16" height="16" fill="none" stroke="#FFFFFF" strokeWidth="1.5" opacity="0.7" />
              <rect x={x - 4} y={y - 4} width="8" height="8" fill="#FFFFFF" stroke="#07061A" strokeWidth="2" />
            </g>
          );
        })}
    </svg>
  );
}

/* ----------------------------- Helpers ----------------------------- */

function calloutClass(kind: string): string {
  switch (kind) {
    case 'gold':
      return 'text-gold';
    case 'cyan':
      return 'text-cyan';
    case 'lime':
      return 'text-lime';
    case 'flame':
      return 'text-flame-400';
    default:
      return 'text-chalk';
  }
}

function effortChip(effort: HudSnapshot['effort']): string {
  switch (effort) {
    case 'TUCK':
      return 'bg-cyan text-ink-950';
    case 'CRUISE':
      return 'bg-lime text-ink-950';
    case 'SURGE':
      return 'bg-gold text-ink-950';
    case 'KICK':
      return 'bg-flame-400 text-ink-950 animate-pulse';
    default:
      return 'bg-berry text-ink-950 animate-pulse';
  }
}

function posColor(pos: number): string {
  if (pos === 1) return 'text-gold';
  if (pos === 2) return 'text-chalk';
  if (pos === 3) return 'text-flame-400';
  return 'text-cyan';
}

/** Arcade pace band zones: Easy (Recover), Cruise (Efficient), Push (Drain), Redline (Lactic Burn). */
const PACE_BANDS: { id: HudSnapshot['paceZone']; label: string; role: string; hint: string; bar: string; text: string }[] = [
  { id: 'EASY', label: 'Easy', role: 'Recover', hint: 'Tuck behind the pack: energy comes back.', bar: 'bg-cyan', text: 'text-cyan' },
  { id: 'CRUISE', label: 'Cruise', role: 'Efficient', hint: 'Steady pace: energy holds and the kick gauge charges.', bar: 'bg-lime', text: 'text-lime' },
  { id: 'PUSH', label: 'Push', role: 'Drain', hint: 'Surge or kick: faster, but energy drains much quicker.', bar: 'bg-gold', text: 'text-gold' },
  { id: 'REDLINE', label: 'Redline', role: 'Lactic Burn', hint: 'Energy is almost empty: ease off or you will bonk.', bar: 'bg-flame-400', text: 'text-flame-400' },
];

/* ----------------------------- HUD ----------------------------- */

interface RaceHUDProps {
  setup: RaceSetup;
  ghostLabel: string;
}

export function RaceHUD({ setup, ghostLabel }: RaceHUDProps) {
  const hud = useRaceStore((s) => s.hud);
  const callouts = useRaceStore((s) => s.callouts);
  const caption = useRaceStore((s) => s.caption);
  const touchControls = useTouchControls();
  const hasKeyboard = useHasKeyboard();
  const course = useMemo(() => getCourse(setup.mode, setup.event), [setup]);
  const rivalBanter = useMemo(() => {
    if (!setup.rival) return null;
    if (setup.rival.talk) return setup.rival.talk;
    let h = 0;
    for (let i = 0; i < setup.rival.name.length; i++) h = (h * 31 + setup.rival.name.charCodeAt(i)) % 9973;
    return RIVAL_BANTER[h % RIVAL_BANTER.length];
  }, [setup.rival]);

  if (!hud) return null;

  // Keyboard shortcut hints appear only on devices with a keyboard.
  const keyboardHints = hasKeyboard && !touchControls;
  const kicking = hud.kicking;
  const redline = hud.redline;
  const kickReady = hud.kickGauge >= KICK_MIN_GAUGE;
  const racing = hud.phase === 'RACING' || hud.phase === 'PHOTO_FINISH';
  const energyClass = kicking ? 'bg-gold' : redline ? 'bg-flame-400 animate-pulse' : hud.energy > 50 ? 'bg-lime' : 'bg-gold';
  const kickClass = kicking ? 'bg-white animate-pulse' : kickReady ? 'bg-gold' : 'bg-gold/40';
  const barrierDist = hud.nextBarrier;
  const jumpWindow = barrierDist !== null && barrierDist <= 6.4 && barrierDist >= 2.0;
  const multiLap = hud.totalLaps > 1;
  const pace = PACE_BANDS.find((z) => z.id === hud.paceZone) ?? PACE_BANDS[1];

  return (
    <div className="pointer-events-none absolute inset-0 z-10 select-none overflow-hidden">
      {/* Redline + kick effects */}
      {redline && racing && <div className="absolute inset-0 redline-vignette animate-pulse" />}
      {kicking && <div className="absolute inset-0 speed-lines" />}
      {hud.phase === 'PHOTO_FINISH' && (
        <div className="absolute inset-0 border-8 border-white/80 shadow-[inset_0_0_0_4px_#07061A] animate-pulse" />
      )}

      {/* Top-left: position + clock, with lap and status chips below */}
      <div className="absolute left-3 top-3 sm:left-5 sm:top-5 flex flex-col items-start gap-2 max-w-[70vw] sm:max-w-none short:left-2 short:top-2 short:max-w-none short:gap-1">
        {hud.phase !== 'COUNTDOWN' && (
          <div className="hud-panel overflow-hidden" data-testid="race-position-time">
            <div className="pixel-checker h-1.5 w-full" aria-hidden="true" />
            <div className="flex items-center gap-3 px-3 py-1.5 sm:gap-4 sm:px-5 sm:py-2 short:gap-2.5 short:px-2.5 short:py-1">
              <div className="text-center">
                <div className="label text-[7px] text-gold/90 sm:text-[9px]">POSITION</div>
                <div className={`font-display text-2xl sm:text-4xl short:text-xl font-black leading-none num ${posColor(hud.position)}`}>
                  {hud.position}
                  <span className="text-xs sm:text-lg text-chalk/60">/{hud.fieldSize}</span>
                </div>
              </div>
              <div className="h-6 w-[3px] bg-ink-700 sm:h-9 short:h-5" />
              <div className="text-center">
                <div className="label text-[7px] text-cyan/90 sm:text-[9px]">TIME</div>
                <div className="font-display text-2xl sm:text-4xl short:text-xl font-black leading-none num">{formatTime(hud.elapsed)}</div>
              </div>
            </div>
          </div>
        )}
        <div className="flex items-center gap-1.5 flex-wrap short:gap-1">
          {multiLap && (
            <span className="hud-chip bg-cyan text-ink-950">
              LAP {hud.lap}/{hud.totalLaps}
            </span>
          )}
          {multiLap && hud.lastLap !== null && (
            <span className="hidden sm:inline-flex hud-chip bg-ink-800 text-chalk/85 num short:hidden">
              <Icon name="clock" className="h-3.5 w-3.5" /> {formatTime(hud.lastLap)}
            </span>
          )}
          {setup.olympicFinal && (
            <span className="hud-chip bg-gold text-ink-950">
              <Icon name="medal" className="h-3.5 w-3.5" /> OLYMPIC FINAL
            </span>
          )}
          {hud.injuryPenalty > 0 && (
            <span className="hidden sm:inline-flex hud-chip bg-berry text-ink-950 short:hidden">INJURY −{Math.round(hud.injuryPenalty * 100)}%</span>
          )}
        </div>
      </div>

      {/* Top-right controls live in RaceScreen on their own top layer, so no
          HUD overlay can ever sit on top of the Pause button. */}

      {/* Callouts */}
      <div className="absolute left-1/2 top-[17%] sm:top-[19%] short:top-[15%] -translate-x-1/2 flex flex-col items-center gap-1 w-full px-4">
        {callouts.map((c) => (
          <div
            key={c.id}
            className={`animate-callout font-display text-4xl sm:text-6xl short:text-3xl font-black uppercase italic tracking-wide text-shadow-hero whitespace-nowrap ${calloutClass(c.kind)}`}
          >
            {c.text}
          </div>
        ))}
      </div>

      {/* Countdown */}
      {hud.phase === 'COUNTDOWN' && (
        <div className="absolute inset-0 flex flex-col items-center justify-center px-4 text-center">
          <div className="absolute inset-0 bg-ink-950/40" />
          <div className="pixel-scan pointer-events-none absolute inset-0" aria-hidden="true" />
          <div key={hud.countdownLabel} className="relative flex flex-col items-center animate-pop-in">
            <div className="hud-chip mb-2 bg-cyan px-3 py-1 text-ink-950 short:mb-1 short:text-[9px]">
              {setup.event.name} · {setup.event.surfaceLabel}
            </div>
            <div
              className={`font-display font-black uppercase leading-[0.85] text-shadow-pixel ${
                hud.countdownLabel === 'GO!'
                  ? 'text-lime text-8xl sm:text-9xl short:text-6xl'
                  : 'text-chalk text-6xl sm:text-8xl short:text-5xl'
              }`}
            >
              {hud.countdownLabel}
            </div>
            <div className="hud-panel mt-4 max-w-md px-4 py-2 text-sm font-semibold text-chalk/90 sm:text-base short:mt-2 short:px-3 short:py-1 short:text-xs">
              {keyboardHints ? hud.countdownSub : hud.countdownSub.replace('Tap SURGE', 'Push the stick up')}
            </div>
            {setup.firstRace && (
              <div className="hud-panel mt-4 inline-flex max-w-md flex-col items-center gap-1 px-4 py-2.5 text-[11px] font-bold uppercase tracking-wide text-chalk/85 sm:text-xs short:mt-2 short:px-3 short:py-1.5 short:text-[10px]">
                <span className="font-pixel text-[10px] font-bold uppercase tracking-[0.18em] text-gold">Controls</span>
                {keyboardHints ? (
                  <>
                    <span>
                      <kbd className="kbd">A</kbd>
                      <kbd className="kbd">D</kbd> steer · <kbd className="kbd">W</kbd> hold surge · <kbd className="kbd">S</kbd> tuck
                    </span>
                    <span>
                      <kbd className="kbd">Shift</kbd> kick{setup.mode === 'STEEPLE' ? ' · Space jump' : ''} · <kbd className="kbd">Esc</kbd> pause
                    </span>
                  </>
                ) : (
                  <>
                    <span>Drag stick left / right to steer</span>
                    <span>Push up = Surge · Pull down = Tuck</span>
                    <span>Tap Kick to finish · Jump at barriers · Pause top right</span>
                  </>
                )}
              </div>
            )}
          </div>
          {setup.rival && (
            <div className="hud-panel relative mt-6 max-w-md px-4 py-2.5 text-sm short:mt-2.5 short:max-w-[calc(100vw-15.5rem)] short:px-3 short:py-1.5 short:text-xs">
              <span className="font-pixel text-xs font-bold uppercase tracking-wider text-gold">Rival Watch</span>
              <span className="text-chalk/75"> — {setup.rival.name} ({setup.rival.countryCode}) is in this field</span>
              {rivalBanter && <div className="mt-1 text-xs italic leading-snug text-chalk/60">“{rivalBanter}”</div>}
            </div>
          )}
        </div>
      )}

      {/* First-race controls coach: stays up for the first few seconds of the run */}
      {setup.firstRace && hud.phase === 'RACING' && toGameTime(setup.event, hud.elapsed, setup.playerDivision) < 8 && (
        <div className="absolute left-1/2 top-[5.9rem] sm:top-[7rem] short:top-[3.7rem] -translate-x-1/2 w-[94vw] max-w-md short:w-auto short:max-w-md lg:max-w-2xl">
          <div className="hud-panel px-3 py-2 text-center text-[11px] font-bold uppercase tracking-wide text-chalk/90 sm:text-xs short:px-2.5 short:py-1 short:text-[10px]">
            {keyboardHints
              ? 'A / D steer · hold W surge · S tuck · Shift kick · C camera · Esc pause'
              : 'Stick: left/right steer · up Surge · down Tuck · tap KICK to sprint home'}
          </div>
        </div>
      )}

      {/* Start reaction hint */}
      {hud.startReactionHint && (
        <div className="absolute left-1/2 top-[54%] -translate-x-1/2 animate-pop-in">
          <div className="flex items-center gap-1.5 border-[3px] border-ink-950 bg-lime px-5 py-2 font-display text-2xl font-black uppercase italic tracking-wide text-ink-950 shadow-[0_6px_0_0_#5c8a10] sm:text-3xl short:text-xl">
            <Icon name="bolt" className="h-5 w-5 short:h-4 short:w-4" />
            {keyboardHints ? 'TAP SURGE!' : 'PUSH UP!'}
          </div>
        </div>
      )}

      {/* Steeplechase barrier prompt */}
      {setup.mode === 'STEEPLE' && barrierDist !== null && racing && (
        <div className="absolute left-1/2 top-[31%] lg:top-auto lg:bottom-[9.2rem] -translate-x-1/2">
          <div
            className={`hud-panel px-4 py-2 text-center ${
              jumpWindow ? 'border-gold bg-gold text-ink-950 animate-pulse' : ''
            }`}
          >
            <div className="font-display text-xl sm:text-2xl font-black uppercase leading-none">
              {jumpWindow ? 'JUMP NOW!' : `BARRIER IN ${Math.ceil(barrierDist)} m`}
            </div>
            <div className={`font-pixel text-[10px] font-bold uppercase tracking-wider sm:text-[11px] ${jumpWindow ? 'text-ink-950/80' : 'text-chalk/60'}`}>
              {jumpWindow ? (keyboardHints ? 'Tap JUMP / SPACE' : 'Tap JUMP!') : 'Get ready to jump'}
            </div>
          </div>
        </div>
      )}

      {/* Gauges */}
      <div className="absolute bottom-[10.75rem] left-3 short:hidden lg:bottom-5 lg:left-5">
        <div className="hud-panel w-[15rem] overflow-hidden sm:w-[17rem]">
          <div className="flex items-center justify-between bg-ink-950 px-3 py-1">
            <span className="font-pixel text-[9px] font-bold uppercase tracking-[0.18em] text-gold">Runner Status</span>
            <span className="flex items-center gap-1" aria-hidden="true">
              <span className={`h-1.5 w-1.5 ${redline ? 'bg-flame-400 animate-pulse' : 'bg-lime'}`} />
              <span className={`h-1.5 w-1.5 ${redline ? 'bg-flame-400 animate-pulse' : 'bg-ink-600'}`} />
              <span className={`h-1.5 w-1.5 ${redline ? 'bg-flame-400 animate-pulse' : 'bg-ink-600'}`} />
            </span>
          </div>
          <div className="px-3.5 py-3">
            <div className="mb-1 flex items-center justify-between">
              <span className="label flex items-center gap-1.5">
                <Icon name="heart" className="h-3.5 w-3.5 text-flame" /> Energy
              </span>
              <span className={`font-display text-lg font-extrabold leading-none num ${redline ? 'text-flame-400' : 'text-chalk'}`}>
                {Math.round(hud.energy)}%
              </span>
            </div>
            <div className="meter h-3.5">
              <span style={{ width: `${Math.max(0, Math.min(100, hud.energy))}%` }} className={energyClass} />
            </div>

            <div className="mb-1 mt-2.5 flex items-center justify-between">
              <span className="label flex items-center gap-1.5">
                <Icon name="bolt" className="h-3.5 w-3.5 text-gold" /> Kick
              </span>
              <span className={`font-display text-base font-extrabold leading-none ${kickReady ? 'text-gold' : 'text-chalk/60'}`}>
                {kicking ? 'KICKING!' : kickReady ? 'READY' : 'CHARGING'}
              </span>
            </div>
            <div className="meter h-2.5">
              <span style={{ width: `${Math.max(0, Math.min(100, hud.kickGauge))}%` }} className={kickClass} />
              <span className="absolute inset-y-0 w-[2px] bg-white/70" style={{ left: `${KICK_MIN_GAUGE}%` }} />
            </div>

            {/* Pace band: Easy (Recover) / Cruise (Efficient) / Push (Drain) / Redline (Lactic Burn) */}
            <div className="mt-2.5">
              <div className="mb-1 flex items-center justify-between gap-2">
                <span className="label text-[9px]">Pace Band</span>
                <span className={`truncate text-[10px] font-black uppercase tracking-wider ${pace.text}`}>
                  {pace.label} · {pace.role}
                </span>
              </div>
              <div className="flex h-3 items-end gap-1" role="img" aria-label={`Pace band: ${pace.label} (${pace.role}). ${pace.hint}`}>
                {PACE_BANDS.map((z) => (
                  <span
                    key={z.id}
                    className={`flex-1 border-2 border-ink-950 transition-all duration-150 ${
                      z.id === hud.paceZone
                        ? `${z.bar} h-3 shadow-[inset_0_2px_0_0_rgba(255,255,255,0.4)]`
                        : 'h-2 bg-ink-800'
                    }`}
                  />
                ))}
              </div>
              <div className="mt-0.5 grid grid-cols-4 gap-1 text-center text-[8px] font-bold uppercase tracking-wide">
                {PACE_BANDS.map((z) => (
                  <span key={z.id} className={z.id === hud.paceZone ? z.text : 'text-chalk/35'}>
                    {z.label}
                  </span>
                ))}
              </div>
              <div className="mt-0.5 text-[9px] leading-tight text-chalk/65">{pace.hint}</div>
            </div>

            <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
              <span className={`hud-chip ${effortChip(hud.effort)}`}>{hud.effort}</span>
              {hud.drafting && <span className="hud-chip bg-cyan text-ink-950">DRAFTING</span>}
              {hud.bestLine && <span className="hud-chip bg-lime text-ink-950">BEST LINE</span>}
              <span className="ml-auto hud-chip bg-ink-800 text-chalk/85 num">
                <Icon name="trend" className="h-3 w-3" /> {Math.round(hud.speedKph)} km/h
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Phone landscape: compact meters sit between the touch stick and the action button */}
      <div
        className={`hud-panel pointer-events-none absolute bottom-2 left-1/2 z-10 hidden w-[min(24rem,calc(100vw-16rem))] -translate-x-1/2 px-2.5 py-1.5 short:block ${
          hud.phase === 'COUNTDOWN' ? 'short:!hidden' : ''
        }`}
        data-testid="race-compact-gauges"
      >
        <div className="flex items-end gap-3">
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-2">
              <span className="label flex items-center gap-1 text-[9px]">
                <Icon name="heart" className="h-3 w-3 text-flame" /> Energy
              </span>
              <span className={`font-display text-base font-extrabold leading-none num ${redline ? 'text-flame-400' : 'text-chalk'}`}>
                {Math.round(hud.energy)}%
              </span>
            </div>
            <div className="meter mt-0.5 h-2.5">
              <span style={{ width: `${Math.max(0, Math.min(100, hud.energy))}%` }} className={energyClass} />
            </div>
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-2">
              <span className="label flex items-center gap-1 text-[9px]">
                <Icon name="bolt" className="h-3 w-3 text-gold" /> Kick
              </span>
              <span className={`font-display text-base font-extrabold leading-none ${kickReady ? 'text-gold' : 'text-chalk/60'}`}>
                {kicking ? 'KICK!' : kickReady ? 'READY' : `${Math.round(hud.kickGauge)}%`}
              </span>
            </div>
            <div className="meter relative mt-0.5 h-2.5">
              <span style={{ width: `${Math.max(0, Math.min(100, hud.kickGauge))}%` }} className={kickClass} />
              <span className="absolute inset-y-0 w-[2px] bg-white/70" style={{ left: `${KICK_MIN_GAUGE}%` }} />
            </div>
          </div>
        </div>
        <div className="mt-1 flex items-center gap-1.5 text-[9px] font-bold uppercase tracking-wide">
          <span className="flex flex-1 items-end gap-0.5" aria-hidden="true">
            {PACE_BANDS.map((z) => (
              <span
                key={z.id}
                className={`h-1.5 flex-1 border border-ink-950 ${z.id === hud.paceZone ? z.bar : 'bg-ink-800'}`}
              />
            ))}
          </span>
          <span className={pace.text}>{pace.label}</span>
          {hud.effort !== pace.label.toUpperCase() && <span className="text-chalk/65">{hud.effort}</span>}
          <span className="num ml-auto text-chalk/80">{Math.round(hud.speedKph)} km/h</span>
        </div>
      </div>

      {/* Minimap */}
      <div className="absolute bottom-5 right-5 hidden lg:block">
        <div className="hud-panel p-2.5">
          <div className="flex items-center justify-between px-1 pb-1.5">
            <span className="font-pixel text-[9px] font-bold uppercase tracking-[0.16em] text-gold">Course Map</span>
            <span className="font-pixel text-[9px] font-bold uppercase tracking-wide text-chalk/55">
              {setup.mode === 'XC' ? 'Cross Country' : setup.mode === 'INDOOR' ? 'Indoor Track' : 'Track'}
            </span>
          </div>
          <div className="border-2 border-ink-700">
            <Minimap course={course} hud={hud} />
          </div>
          <div className="flex items-center justify-between px-1 pt-1.5 text-[10px] font-bold uppercase tracking-wider text-chalk/55">
            <span className="flex items-center gap-1.5">
              <span className="inline-block h-2 w-2 border border-ink-950 bg-white" /> You
            </span>
            <span className="flex items-center gap-1.5">
              <span className="inline-block h-2 w-2 border border-ink-950 bg-gold" /> Rival
            </span>
            <span className="flex items-center gap-1.5">
              <Icon name="ghost" className="h-3 w-3" /> {ghostLabel}
            </span>
          </div>
        </div>
      </div>

      {/* Announcer caption (hidden while the countdown fills the screen) */}
      {caption && hud.phase !== 'COUNTDOWN' && (
        <div
          key={caption.id}
          className="absolute left-1/2 bottom-[23.25rem] short:bottom-[5.2rem] lg:bottom-[4.9rem] -translate-x-1/2 w-[92vw] short:w-[min(26rem,calc(100vw-17rem))] max-w-[26rem] short:max-w-none xl:max-w-xl animate-rise-in"
        >
          <div className="hud-panel flex items-start gap-2.5 border-l-gold px-4 py-2 short:px-3 short:py-1.5">
            <span className="hud-chip mt-0.5 shrink-0 bg-gold text-ink-950">LIVE</span>
            <p className="text-sm font-semibold leading-snug text-chalk sm:text-base short:text-xs">{caption.text}</p>
          </div>
        </div>
      )}

      {/* Keyboard hints: only on devices with a keyboard. */}
      {keyboardHints && (
        <div className="hidden lg:flex absolute bottom-1.5 left-1/2 -translate-x-1/2 items-center gap-3 text-[10px] font-bold uppercase tracking-wider text-chalk/60 whitespace-nowrap">
        <span>
          <kbd className="kbd">A</kbd>
          <kbd className="kbd">D</kbd> steer
        </span>
        <span>
          <kbd className="kbd">W</kbd>
          <kbd className="kbd">↑</kbd> hold surge
        </span>
        <span>
          <kbd className="kbd">S</kbd>
          <kbd className="kbd">↓</kbd> tuck
        </span>
        <span>
          <kbd className="kbd">Shift</kbd>
          <kbd className="kbd">K</kbd> kick
        </span>
        {setup.mode === 'STEEPLE' && (
          <span>
            <kbd className="kbd">Space</kbd> jump
          </span>
        )}
        <span>
          <kbd className="kbd">C</kbd> camera
        </span>
        <span>
          <kbd className="kbd">G</kbd> ghosts
        </span>
        <span>
          <kbd className="kbd">Esc</kbd> pause
        </span>
        </div>
      )}
    </div>
  );
}
