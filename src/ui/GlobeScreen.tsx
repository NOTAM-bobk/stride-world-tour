import { useEffect, useMemo, useRef, useState } from 'react';
import type { Meet } from '../types';
import { VENUES, resolveVenue, pinColorForMeet, PIN_COLORS } from '../data/venues';
import { COUNTRIES, COUNTRY_MAP } from '../data/countries';
import { EVENTS } from '../data/events';
import { RANKS, RANK_ORDER } from '../data/ranks';
import { useGameStore } from '../store/useGameStore';
import { useUiStore } from '../store/useUiStore';
import {
  MEET_DIFFICULTY_META,
  SEASON_META,
  buildOlympicFinalMeet,
  canEnterMeet,
  generateWeekMeets,
  meetDifficulty,
  seasonForWeek,
} from '../simulation/calendarEngine';
import { DifficultyBadge } from './DifficultyBadge';
import {
  GLOBE_MAX_DIST,
  GLOBE_MIN_DIST,
  GlobeScene,
  createGlobeControl,
  focusGlobeOn,
  nudgeGlobe,
  resetGlobe,
  zoomGlobe,
  type GlobeControl,
  type GlobePin,
} from '../scenes/GlobeScene';
import { Flag } from './Flag';
import { GameHeader } from './GameHeader';
import { startMeet } from './startMeet';
import { Icon, type IconName } from './Icon';
import { formatElevation, formatMoney, formatTime } from '../utils/format';
import { clamp, mulberry32 } from '../utils/hash';
import { audioEngine } from '../audio/AudioEngine';

function weatherIcon(kind: string): IconName {
  if (kind === 'RAIN' || kind === 'STORM') return 'rain';
  if (kind === 'HEADWIND' || kind === 'TAILWIND') return 'wind';
  if (kind === 'CLEAR' || kind === 'WARM' || kind === 'HOT') return 'sun';
  return 'cloud';
}

function weatherTone(kind: string): string {
  if (kind === 'RAIN') return 'bg-cyan/15 text-cyan';
  if (kind === 'STORM') return 'bg-berry/20 text-berry';
  if (kind === 'HOT' || kind === 'HUMID') return 'bg-flame/20 text-flame-400';
  if (kind === 'HEADWIND') return 'bg-gold/20 text-gold';
  if (kind === 'TAILWIND') return 'bg-lime/15 text-lime';
  if (kind === 'OVERCAST') return 'bg-white/15 text-chalk/80';
  return 'bg-white/10 text-chalk/75';
}

interface MeetCardProps {
  meet: Meet;
  venueName: string;
  venueCity: string;
  venueCountry: string;
  venueCode: string;
  selected: boolean;
  entryOk: boolean;
  onSelect: () => void;
}

function MeetListCard({ meet, venueName, venueCity, venueCode, selected, entryOk, onSelect }: MeetCardProps) {
  const ev = EVENTS[meet.eventId];
  return (
    <button
      type="button"
      onClick={onSelect}
      className={`w-full rounded-xl border-2 p-3 text-left transition-colors ${
        selected
          ? 'border-gold bg-ink-800'
          : 'border-ink-700 bg-ink-900/90 hover:border-ink-500 hover:bg-ink-850'
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-chalk/55">
          <Flag code={venueCode} className="h-3.5 w-5" /> {venueCity}
        </span>
        <span className="flex items-center gap-1">
          {meet.olympic && <span className="chip bg-gold text-ink-900 !px-1.5 !py-0 !text-[9px]">OLYMPIC</span>}
          {meet.championship && !meet.olympic && <span className="chip bg-flame text-white !px-1.5 !py-0 !text-[9px]">CHAMP</span>}
          {!entryOk && <Icon name="lock" className="h-3.5 w-3.5 text-chalk/60" />}
        </span>
      </div>
      <div className="mt-1 font-display text-xl font-extrabold uppercase leading-none">{meet.name}</div>
      <div className="mt-1 text-xs text-chalk/55 truncate">{meet.subtitle}</div>
      <div className="mt-2 flex flex-wrap items-center gap-1.5">
        <span className="chip bg-white/10 text-chalk/80">{ev.shortName}</span>
        <span className="chip bg-white/10 text-chalk/65">{meet.stage === 'HEAT' ? 'Heat' : meet.stage === 'FINAL' ? 'Final' : ev.tag}</span>
        <span className={`chip ${weatherTone(meet.weather.kind)}`} title={meet.weather.label}>
          <Icon name={weatherIcon(meet.weather.kind)} className="h-3 w-3" /> {meet.weather.tempC}°C
        </span>
        <DifficultyBadge difficulty={meetDifficulty(meet)} />
        {meet.rivalInField && <span className="chip bg-gold/20 text-gold">Rival</span>}
      </div>
      <div className="mt-1.5 text-[10px] font-bold uppercase tracking-wider text-chalk/35">{venueName}</div>
    </button>
  );
}

export function GlobeScreen() {
  const career = useGameStore((s) => s.career);
  const openModal = useUiStore((s) => s.openModal);
  const control = useRef<GlobeControl>(createGlobeControl());
  const [selectedVenueId, setSelectedVenueId] = useState<string | null>(null);
  const [selectedMeetId, setSelectedMeetId] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const [hoveredPin, setHoveredPin] = useState<string | null>(null);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const pinch = useRef<{ dist: number; zoom: number } | null>(null);
  const moved = useRef(0);

  const homeCode = career?.profile.countryCode ?? 'USA';
  const homeCountry = COUNTRY_MAP[homeCode] ?? COUNTRIES[0];
  const home = useMemo(() => ({ lat: homeCountry.lat, lng: homeCountry.lng }), [homeCountry.lat, homeCountry.lng]);

  const meets = useMemo<Meet[]>(() => {
    if (!career) return [];
    const base = generateWeekMeets(career);
    if (career.pendingOlympicFinal) {
      const finalMeet = buildOlympicFinalMeet(career, career.pendingOlympicFinal);
      return [finalMeet, ...base.filter((m) => m.id !== finalMeet.id)];
    }
    return base;
  }, [career]);

  const pins = useMemo<GlobePin[]>(() => {
    if (!career) return [];
    const rankIdx = RANKS[career.rank].index;
    return VENUES.map((v) => {
      const resolved = resolveVenue(v, homeCode);
      const meet = meets.find((m) => m.venueId === v.id);
      if (meet) {
        return { venue: resolved, color: pinColorForMeet(resolved, meet.mode, meet.championship), active: true, locked: false };
      }
      const mode = v.modes.includes('OUTDOOR') ? 'OUTDOOR' : v.modes[0];
      return {
        venue: resolved,
        color: pinColorForMeet(resolved, mode, false),
        active: false,
        locked: rankIdx < v.rankMin,
      };
    });
  }, [career, meets, homeCode]);

  const selectedMeet = useMemo(() => meets.find((m) => m.id === selectedMeetId) ?? null, [meets, selectedMeetId]);
  const selectedVenue = useMemo(() => pins.find((p) => p.venue.id === selectedVenueId) ?? null, [pins, selectedVenueId]);

  const stars = useMemo(() => {
    const rng = mulberry32(20261229);
    return Array.from({ length: 70 }).map(() => ({
      left: `${(rng() * 100).toFixed(2)}%`,
      top: `${(rng() * 100).toFixed(2)}%`,
      size: rng() > 0.82 ? 2.4 : 1.4,
      opacity: 0.25 + rng() * 0.6,
    }));
  }, []);

  const selectMeet = (meet: Meet, fly = true) => {
    setSelectedMeetId(meet.id);
    setSelectedVenueId(meet.venueId);
    const venue = pins.find((p) => p.venue.id === meet.venueId)?.venue;
    if (venue && fly) {
      focusGlobeOn(control.current, venue.lat, venue.lng, 3.9);
      audioEngine.playUI('click');
    }
  };

  // Initial selection: first enterable meet, else the first meet.
  const didInit = useRef(false);
  useEffect(() => {
    if (didInit.current || !career) return;
    didInit.current = true;
    const first = meets.find((m) => canEnterMeet(career, m).ok) ?? meets[0];
    if (first) {
      const venue = pins.find((p) => p.venue.id === first.venueId)?.venue;
      setSelectedMeetId(first.id);
      setSelectedVenueId(first.venueId);
      if (venue) {
        control.current.targetRotX = null;
        control.current.targetRotY = null;
        window.setTimeout(() => {
          if (venue) focusGlobeOn(control.current, venue.lat, venue.lng, 4.0);
        }, 350);
      }
    } else {
      focusGlobeOn(control.current, home.lat, home.lng, 4.2);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [career]);

  // Drag / pinch / wheel handling via window listeners so R3F pin clicks still work.
  useEffect(() => {
    const release = () => {
      pointers.current.clear();
      pinch.current = null;
      const c = control.current;
      c.dragging = false;
      c.velX = 0;
      c.velY = 0;
      setDragging(false);
    };
    const move = (e: PointerEvent) => {
      const p = pointers.current.get(e.pointerId);
      if (!p) return;
      const dx = e.clientX - p.x;
      const dy = e.clientY - p.y;
      p.x = e.clientX;
      p.y = e.clientY;
      moved.current += Math.abs(dx) + Math.abs(dy);
      const c = control.current;
      if (pointers.current.size >= 2 && pinch.current) {
        const pts = [...pointers.current.values()];
        const d = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
        if (pinch.current.dist > 0) {
          c.targetDist = clamp(pinch.current.zoom * (pinch.current.dist / Math.max(1, d)), GLOBE_MIN_DIST, GLOBE_MAX_DIST);
        }
        return;
      }
      if (!c.dragging || moved.current < 4) return;
      c.rotY += dx * 0.0072;
      c.rotY = Math.atan2(Math.sin(c.rotY), Math.cos(c.rotY));
      c.rotX = clamp(c.rotX + dy * 0.005, -1.25, 1.25);
      c.velY = dx * 0.0062;
      c.velX = dy * 0.0042;
    };
    const up = (e: PointerEvent) => {
      pointers.current.delete(e.pointerId);
      const c = control.current;
      if (pointers.current.size === 0) {
        c.dragging = false;
        pinch.current = null;
        c.velY = clamp(c.velY, -0.2, 0.2);
        c.velX = clamp(c.velX, -0.12, 0.12);
        setDragging(false);
      } else if (pointers.current.size === 1) {
        pinch.current = null;
        c.dragging = true;
      }
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
    window.addEventListener('blur', release);
    return () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
      window.removeEventListener('blur', release);
    };
  }, []);

  // Keyboard: arrows rotate, +/- zoom, H homes, R resets.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable)) return;
      const c = control.current;
      switch (e.key) {
        case 'ArrowLeft':
          nudgeGlobe(c, -0.18, 0);
          break;
        case 'ArrowRight':
          nudgeGlobe(c, 0.18, 0);
          break;
        case 'ArrowUp':
          nudgeGlobe(c, 0, -0.1);
          break;
        case 'ArrowDown':
          nudgeGlobe(c, 0, 0.1);
          break;
        case '+':
        case '=':
          zoomGlobe(c, 0.86);
          break;
        case '-':
        case '_':
          zoomGlobe(c, 1.16);
          break;
        case 'r':
        case 'R':
          resetGlobe(c, home);
          break;
        case 'h':
        case 'H':
          focusGlobeOn(c, home.lat, home.lng, 3.7);
          break;
        default:
          return;
      }
      e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [home.lat, home.lng]);

  if (!career) return null;

  const season = seasonForWeek(career.week);
  const seasonMeta = SEASON_META[season];

  const handleGlobePointerDown = (e: React.PointerEvent) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    moved.current = 0;
    const c = control.current;
    if (pointers.current.size === 1) {
      c.dragging = true;
      c.targetRotX = null;
      c.targetRotY = null;
      c.velY = 0;
      c.velX = 0;
      setHoveredPin(null);
      setDragging(true);
    } else if (pointers.current.size === 2) {
      c.dragging = false;
      setDragging(false);
      const pts = [...pointers.current.values()];
      pinch.current = { dist: Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y), zoom: c.targetDist };
    }
  };

  const handleWheel = (e: React.WheelEvent) => {
    const c = control.current;
    c.targetDist = clamp(c.targetDist * Math.exp(e.deltaY * 0.0011), GLOBE_MIN_DIST, GLOBE_MAX_DIST);
    c.velY = 0;
  };

  const handlePinSelect = (venueId: string) => {
    setSelectedVenueId(venueId);
    const venueMeets = meets.filter((m) => m.venueId === venueId);
    let meet: Meet | null = null;
    if (venueMeets.length > 0) {
      // Several meets at one stop: first enterable, and clicking the pin again cycles to the next.
      const curIdx = venueMeets.findIndex((m) => m.id === selectedMeetId);
      meet =
        curIdx >= 0 && venueMeets.length > 1
          ? venueMeets[(curIdx + 1) % venueMeets.length]
          : venueMeets.find((m) => canEnterMeet(career, m).ok) ?? venueMeets[0];
    }
    setSelectedMeetId(meet?.id ?? null);
    audioEngine.playUI('click');
    const v = pins.find((p) => p.venue.id === venueId)?.venue;
    if (v) focusGlobeOn(control.current, v.lat, v.lng, 3.9);
  };

  const launchMeet = (meet: Meet) => {
    startMeet(meet);
  };

  const detailCard = (meet: Meet | null, compact: boolean) => {
    if (!meet && selectedVenue) {
      const v = selectedVenue.venue;
      const raw = VENUES.find((x) => x.id === v.id);
      const lockRank = raw && raw.rankMin > RANKS[career.rank].index ? RANKS[RANK_ORDER[raw.rankMin]] : null;
      const nextMeet = meets.find((m) => canEnterMeet(career, m).ok) ?? meets[0] ?? null;
      return (
        <div className="panel p-4 sm:p-5">
          <div className="font-pixel text-xs font-bold uppercase tracking-wide text-gold">Venue</div>
          <div className="mt-1.5 flex items-center gap-2.5">
            <Flag code={v.countryCode} className="h-5 w-8 shrink-0" />
            <div className="min-w-0">
              <h2 className="h-display text-3xl leading-[0.9]">{v.name}</h2>
              <p className="text-xs text-chalk/65">
                {v.city}, {v.country} · {v.capacity}
              </p>
            </div>
          </div>
          <p className="mt-3 text-sm leading-snug text-chalk/70">
            {lockRank
              ? `This stop unlocks at ${lockRank.name}. Keep climbing the rank ladder to race here.`
              : 'No meet runs here this week. Venues rotate every week — spin the globe or choose another pin.'}
          </p>
          {nextMeet && (
            <button
              type="button"
              className="btn-ghost mt-3.5 !px-3.5 !py-2 !text-xs"
              onClick={() => selectMeet(nextMeet)}
            >
              <Icon name="flag" className="h-4 w-4" /> Go to {nextMeet.name}
            </button>
          )}
        </div>
      );
    }
    if (!meet) {
      return (
        <div className="panel p-4">
          <div className="font-pixel text-xs font-bold uppercase tracking-wide text-gold">World Tour</div>
          <div className="h-display mt-1 text-2xl">Pick a destination</div>
          <p className="mt-1.5 text-sm text-chalk/60">Select a glowing pin or a meet to see the event, weather and entry requirements.</p>
        </div>
      );
    }
    const ev = EVENTS[meet.eventId];
    const venue = resolveVenue(VENUES.find((v) => v.id === meet.venueId) ?? VENUES[0], homeCode);
    const entry = canEnterMeet(career, meet);
    const w = meet.weather;
    const freeTravel = meet.travelCost <= 0;
    return (
      <div className="panel p-4 sm:p-5">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              {meet.olympic && <span className="chip bg-gold text-ink-900"><Icon name="medal" className="h-3 w-3" /> Olympic Games</span>}
              {meet.championship && !meet.olympic && <span className="chip bg-flame text-white"><Icon name="flag" className="h-3 w-3" /> Championship</span>}
              {meet.stage === 'HEAT' && <span className="chip bg-white/15 text-chalk">Heat</span>}
              {meet.stage === 'FINAL' && <span className="chip bg-gold/25 text-gold">Final</span>}
              <DifficultyBadge difficulty={meetDifficulty(meet)} size="md" long />
            </div>
            <h2 className="h-display mt-1.5 text-3xl sm:text-4xl leading-[0.9]">{meet.name}</h2>
            <p className="mt-1 text-sm text-chalk/60">{meet.subtitle}</p>
          </div>
        </div>

        <div className="mt-3 flex items-center gap-2.5 border-y-2 border-ink-700 py-2.5">
          <Flag code={venue.countryCode} className="h-5 w-8 shrink-0" />
          <div className="min-w-0">
            <div className="truncate text-sm font-bold">{venue.name}</div>
            <div className="truncate text-[11px] text-chalk/65">
              {venue.city}, {venue.country} · {venue.capacity} · Elev. {formatElevation(venue.elevation)}
            </div>
          </div>
          <span className="chip bg-white/10 text-chalk/75 ml-auto shrink-0">{ev.shortName}</span>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          <span className={`chip ${weatherTone(w.kind)}`}>
            <Icon name={weatherIcon(w.kind)} className="h-3.5 w-3.5" /> {w.tempC}°C · {w.label}
          </span>
          <span className="chip bg-white/10 text-chalk/70">
            <Icon name="wind" className="h-3.5 w-3.5" /> {w.windKph} km/h {w.wind !== 'CALM' ? w.wind.toLowerCase() : ''}
          </span>
          <span className="chip bg-white/10 text-chalk/70">{ev.fieldSize}-runner field</span>
          {w.rain > 0.3 && <span className="chip bg-cyan/15 text-cyan">Wet track</span>}
          {w.rain > 0.3 && <span className="chip bg-white/10 text-chalk/70">Rain slows pace</span>}
          {w.cloud !== undefined && w.cloud > 0.55 && w.rain < 0.3 && (
            <span className="chip bg-white/15 text-chalk/80">Clouds may build</span>
          )}
          {w.heat > 0.4 && <span className="chip bg-flame/20 text-flame-400">Heat stress</span>}
          {meet.rivalInField && <span className="chip bg-gold/20 text-gold"><Icon name="target" className="h-3 w-3" /> Rival in field</span>}
        </div>
        <p className="mt-1.5 text-[11px] leading-snug text-chalk/60">
          <span className="font-bold uppercase tracking-wide" style={{ color: MEET_DIFFICULTY_META[meetDifficulty(meet)].color }}>
            {MEET_DIFFICULTY_META[meetDifficulty(meet)].label} field:
          </span>{' '}
          {MEET_DIFFICULTY_META[meetDifficulty(meet)].blurb} Purse and XP are scaled by difficulty.
        </p>

        {!compact && (
          <>
            <p className="mt-3 text-sm leading-relaxed text-chalk/70">{ev.blurb}</p>
            <div className="mt-2 text-[11px] font-bold uppercase tracking-wider text-cyan">{ev.hook}</div>
          </>
        )}

        <div className="mt-3 grid grid-cols-3 gap-2">
          <div className="rounded-lg border-2 border-ink-700 bg-ink-900 p-2.5">
            <div className="text-[10px] font-bold uppercase tracking-wide text-chalk/65">Travel</div>
            <div className={`font-display text-2xl leading-none ${freeTravel ? 'text-lime' : 'text-chalk'}`}>
              {freeTravel ? 'Free' : formatMoney(meet.travelCost)}
            </div>
          </div>
          <div className="rounded-lg border-2 border-ink-700 bg-ink-900 p-2.5">
            <div className="text-[10px] font-bold uppercase tracking-wide text-chalk/65">Purse</div>
            <div className="font-display text-2xl leading-none text-lime">{formatMoney(meet.purse)}</div>
          </div>
          <div className="rounded-lg border-2 border-ink-700 bg-ink-900 p-2.5">
            <div className="text-[10px] font-bold uppercase tracking-wide text-chalk/65">XP</div>
            <div className="font-display text-2xl leading-none text-cyan">×{meet.xpMultiplier.toFixed(2)}</div>
          </div>
        </div>

        {!compact && (
          <div className="mt-2.5 flex flex-wrap items-center gap-1.5 text-[11px] text-chalk/65">
            <span className="chip bg-white/5 text-chalk/60">WR {formatTime(ev.wrSeconds)}</span>
            <span className="chip bg-white/5 text-chalk/60">NR {formatTime(ev.nrSeconds)}</span>
            <span className="chip bg-white/5 text-chalk/60">{ev.surfaceLabel}</span>
            {meet.olympic && <span className="chip bg-gold/10 text-gold">Top 6 reaches the final</span>}
            {meet.stage === 'FINAL' && <span className="chip bg-gold/10 text-gold">Medal on the line</span>}
          </div>
        )}

        <div className="mt-4">
          {entry.ok ? (
            <button
              type="button"
              className={`${meet.olympic || meet.championship ? 'btn-lime' : 'btn-primary'} w-full !py-3.5 !text-base`}
              onClick={() => launchMeet(meet)}
            >
              <Icon name="play" className="h-5 w-5" /> Start Race
              {meet.olympic && meet.stage === 'HEAT' ? ' · Olympic Heat' : meet.olympic && meet.stage === 'FINAL' ? ' · Olympic Final' : ''}
            </button>
          ) : (
            <div className="border border-gold/40 bg-gold/10 px-3 py-2.5 text-sm font-semibold text-gold clip-corner flex items-start gap-2">
              <Icon name="lock" className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{entry.reason}</span>
            </div>
          )}
          {entry.ok && meet.olympic && meet.stage === 'HEAT' && (
            <p className="mt-2 text-[11px] text-chalk/60">Finish in the top 6 to unlock the Olympic medal final in the same week.</p>
          )}
          {entry.ok && meet.stage !== 'FINAL' && (
            <p className="mt-2 text-[11px] text-chalk/60">
              Travel is paid when you finish the race. One meet per week — then train or advance the week.
            </p>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="fixed inset-0 z-0 overflow-hidden bg-[#040912]">
      {/* deep space backdrop */}
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_50%_45%,#12305A_0%,#081627_45%,#03060D_100%)]" />
      <div className="pointer-events-none absolute inset-0">
        {stars.map((s, i) => (
          <span
            key={i}
            className="absolute rounded-full bg-white"
            style={{ left: s.left, top: s.top, width: s.size, height: s.size, opacity: s.opacity }}
          />
        ))}
      </div>

      {/* globe canvas */}
      <div
        className={`absolute inset-0 ${hoveredPin ? 'cursor-pointer' : dragging ? 'cursor-grabbing' : 'cursor-grab'}`}
        style={{ touchAction: 'none' }}
        onPointerDown={handleGlobePointerDown}
        onWheel={handleWheel}
      >
        <GlobeScene
          pins={pins}
          selectedVenueId={selectedVenueId}
          home={home}
          onSelect={handlePinSelect}
          onHover={setHoveredPin}
          control={control.current}
        />
      </div>

      {/* Top bar */}
      <GameHeader active="globe" overlay />

      {/* Globe view controls: zoom, home, reset */}
      <div className="pointer-events-auto absolute right-3 top-[5.25rem] z-30 flex flex-col gap-1.5 lg:right-[25.5rem] lg:top-[5.5rem]">
        {[
          { key: 'in', label: 'Zoom in (+)', icon: 'plus' as const, run: () => zoomGlobe(control.current, 0.85) },
          { key: 'out', label: 'Zoom out (−)', icon: 'minus' as const, run: () => zoomGlobe(control.current, 1.18) },
          { key: 'home', label: 'Center on home (H)', icon: 'home' as const, run: () => focusGlobeOn(control.current, home.lat, home.lng, 3.7) },
          { key: 'reset', label: 'Reset globe view (R)', icon: 'refresh' as const, run: () => resetGlobe(control.current, home) },
        ].map((btn) => (
          <button
            key={btn.key}
            type="button"
            aria-label={btn.label}
            title={btn.label}
            onClick={() => {
              btn.run();
              audioEngine.playUI('click');
            }}
            className="grid h-10 w-10 place-items-center rounded-xl border-2 border-ink-600 bg-ink-900/90 text-chalk shadow-[0_3px_0_rgba(2,6,14,0.55)] backdrop-blur-sm transition-colors hover:bg-ink-700 active:translate-y-[2px] active:shadow-none"
          >
            {btn.icon === 'plus' ? (
              <span className="font-display text-3xl leading-none">+</span>
            ) : btn.icon === 'minus' ? (
              <span className="font-display text-3xl leading-none">−</span>
            ) : (
              <Icon name={btn.icon} className="h-5 w-5" />
            )}
          </button>
        ))}
      </div>

      {/* Desktop: left meet list */}
      <aside className="pointer-events-auto absolute left-5 top-[5.5rem] z-20 hidden max-h-[calc(100vh-7rem)] w-[330px] flex-col gap-2 overflow-y-auto no-scrollbar pr-1 lg:flex">
        <div className="panel-sm px-3 py-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="font-pixel text-xs font-bold uppercase tracking-wide text-chalk/70">This week's meets</span>
            <span className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => openModal('schedule')}
                className="inline-flex items-center gap-1 rounded-md border border-ink-600 bg-ink-900 px-2 py-0.5 font-pixel text-[10px] font-bold uppercase tracking-wide text-gold hover:bg-ink-700 hover:text-chalk"
                data-testid="globe-schedule-button"
              >
                <Icon name="calendar" className="h-3 w-3" /> Schedule
              </button>
              <span className="rounded-md bg-lime/15 px-2 py-0.5 text-xs font-bold text-lime">{meets.length}</span>
            </span>
          </div>
          <div className="mt-1.5 flex flex-wrap items-center gap-x-2 text-xs font-bold">
            <span style={{ color: seasonMeta.color }}>{seasonMeta.label} · Y{career.year} W{career.week}</span>
            <span className="text-gold">{formatMoney(career.money)}</span>
            <span className="text-flame-400">{Math.round(career.energy)}% energy</span>
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[10px] font-bold uppercase tracking-wide text-chalk/65">
            <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full" style={{ background: PIN_COLORS.local }} /> Local</span>
            <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full" style={{ background: PIN_COLORS.national }} /> National</span>
            <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full" style={{ background: PIN_COLORS.world }} /> World</span>
            <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full" style={{ background: PIN_COLORS.xc }} /> Cross Country</span>
          </div>
          <button
            type="button"
            className="mt-2 inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-chalk/55 hover:text-chalk"
            onClick={() => {
              resetGlobe(control.current, home);
              audioEngine.playUI('click');
            }}
          >
            <Icon name="refresh" className="h-3.5 w-3.5" /> Reset globe view
          </button>
        </div>
        {meets.map((m) => {
          const venue = resolveVenue(VENUES.find((v) => v.id === m.venueId) ?? VENUES[0], homeCode);
          return (
            <MeetListCard
              key={m.id}
              meet={m}
              venueName={venue.name}
              venueCity={venue.city}
              venueCountry={venue.country}
              venueCode={venue.countryCode}
              selected={selectedMeetId === m.id}
              entryOk={canEnterMeet(career, m).ok}
              onSelect={() => selectMeet(m)}
            />
          );
        })}
        <div className="panel-sm px-3 py-2 text-[11px] leading-snug text-chalk/60">
          Drag the globe to spin (or use arrow keys) · scroll, pinch or +/− to zoom · click a pin or label to inspect a venue.
        </div>
      </aside>

      {/* Desktop: right detail card */}
      <aside className="pointer-events-auto absolute bottom-5 right-5 z-20 hidden w-[370px] lg:block">
        {detailCard(selectedMeet, false)}
      </aside>

      {/* Mobile / tablet dock */}
      <div className="pointer-events-auto absolute inset-x-0 bottom-0 z-20 flex flex-col gap-2 border-t-2 border-ink-700 bg-ink-950 p-3 lg:hidden">
        <div className="flex items-center gap-2 text-xs font-bold">
          <span style={{ color: seasonMeta.color }}>{seasonMeta.label} · Y{career.year} W{career.week}</span>
          <span className="text-gold">{formatMoney(career.money)}</span>
          <span className="text-flame-400">{Math.round(career.energy)}% energy</span>
          <button
            type="button"
            className="ml-auto grid h-8 w-8 shrink-0 place-items-center rounded-lg border-2 border-ink-600 bg-ink-800"
            onClick={() => {
              focusGlobeOn(control.current, home.lat, home.lng, 3.7);
              audioEngine.playUI('click');
            }}
            title="Center on home"
            aria-label="Center on home"
          >
            <Icon name="home" className="h-4 w-4" />
          </button>
        </div>
        <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
          {meets.map((m) => {
            const venue = resolveVenue(VENUES.find((v) => v.id === m.venueId) ?? VENUES[0], homeCode);
            const active = selectedMeetId === m.id;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => selectMeet(m)}
                className={`flex shrink-0 items-center gap-2 rounded-lg border-2 px-3 py-2 ${
                  active ? 'border-gold bg-ink-800 text-gold' : 'border-ink-700 bg-ink-900 text-chalk/80'
                }`}
              >
                <Flag code={venue.countryCode} className="h-3.5 w-5" />
                <span className="text-left">
                  <span className="block font-display text-base font-extrabold uppercase leading-none">{EVENTS[m.eventId].shortName}</span>
                  <span className="block text-[10px] font-bold uppercase tracking-wider opacity-70">{venue.city}</span>
                </span>
                {m.olympic && <span className="chip bg-gold text-ink-900 !px-1.5 !py-0 !text-[9px]">OLY</span>}
              </button>
            );
          })}
        </div>
        <div className="max-h-[52vh] overflow-y-auto no-scrollbar">{detailCard(selectedMeet, true)}</div>
      </div>
    </div>
  );
}
