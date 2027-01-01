import { useMemo, useState, type CSSProperties } from 'react';
import type { RaceResultRow, RaceRewardSummary, RaceSetup } from '../types';
import { RANKS } from '../data/ranks';
import { formatGap, formatMoney, formatTime, ordinal } from '../utils/format';
import { Flag } from '../ui/Flag';
import { WorldRecordFx } from '../ui/WorldRecordFx';
import { RunnerStatsModal } from './RunnerStatsModal';
import { Icon, type IconName } from '../ui/Icon';
import { useGameStore } from '../store/useGameStore';
import { useUiStore } from '../store/useUiStore';
import { useSettingsStore } from '../store/useSettingsStore';
import { buildRematchMeet, canEnterMeet, defaultMeetFor } from '../simulation/calendarEngine';
import { buildRaceSetup } from '../simulation/raceSetup';
import { useRaceStore } from '../store/useRaceStore';
import { announcer } from '../audio/AnnouncerEngine';
import { audioEngine } from '../audio/AudioEngine';
import { simulateMeet, startMeet } from '../ui/startMeet';

interface PostRaceScreenProps {
  setup: RaceSetup;
  summary: RaceRewardSummary;
  olympicFinalAvailable: boolean;
  onBack: () => void;
  onOlympicFinal: () => void;
}

const CONFETTI_COLORS = ['#FFD23F', '#FF3D5A', '#3BE8FF', '#C6FF3D', '#F6F1FF', '#FF4FA3', '#28D17C'];

interface ConfettiPiece {
  left: number;
  delay: number;
  dur: number;
  drift: number;
  spin: number;
  w: number;
  h: number;
  color: string;
  round: boolean;
}

function makeConfetti(count: number): ConfettiPiece[] {
  let seed = 20261229;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  return Array.from({ length: count }, (_, i) => ({
    left: rnd() * 100,
    delay: -rnd() * 4.5, // negative delay: the shower is already falling when the screen opens
    dur: 2.6 + rnd() * 2.4,
    drift: (rnd() * 2 - 1) * 90,
    spin: 360 + rnd() * 720,
    w: 5 + rnd() * 5,
    h: 8 + rnd() * 9,
    color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
    round: rnd() < 0.22,
  }));
}

const PODIUM_HEIGHTS: Record<number, string> = { 1: 'h-20 sm:h-24 short:h-16', 2: 'h-14 sm:h-16 short:h-11', 3: 'h-10 sm:h-12 short:h-9' };
const PODIUM_TONES: Record<number, string> = {
  1: 'from-gold via-gold/80 to-gold/35 border-gold',
  2: 'from-chalk/60 via-chalk/30 to-chalk/10 border-chalk/50',
  3: 'from-flame-400/80 via-flame-400/45 to-flame-600/20 border-flame-400/60',
};

/** Post-race podium for the top three, with confetti when the player medals. */
function Podium({ results, placement }: { results: RaceResultRow[]; placement: number }) {
  const top = results.slice(0, 3);
  const onPodium = placement >= 1 && placement <= top.length && top.some((r) => r.isPlayer);
  const count = onPodium ? (placement === 1 ? 48 : 28) : 0;
  const confetti = useMemo(() => makeConfetti(count), [count]);
  if (top.length < 3) return null;
  const order = [top[1], top[0], top[2]]; // 2nd, 1st, 3rd
  const ceremony =
    placement === 1
      ? 'Gold medal ceremony'
      : placement === 2
        ? 'Silver medal ceremony'
        : placement === 3
          ? 'Bronze medal ceremony'
          : 'Top three';

  return (
    <div className="relative panel glass overflow-hidden mb-4 lg:mb-5 px-3 sm:px-5 pt-3 pb-4">
      {confetti.length > 0 && (
        <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
          {confetti.map((c, i) => (
            <span
              key={i}
              className={`confetti-piece${c.round ? ' rounded-full' : ''}`}
              style={
                {
                  left: `${c.left}%`,
                  width: c.w,
                  height: c.h,
                  backgroundColor: c.color,
                  animationDuration: `${c.dur}s`,
                  animationDelay: `${c.delay}s`,
                  ['--drift' as string]: `${c.drift}px`,
                  ['--spin' as string]: `${c.spin}deg`,
                } as CSSProperties
              }
            />
          ))}
        </div>
      )}
      <div className="relative flex items-center justify-between mb-2">
        <h2 className="h-display text-xl sm:text-2xl flex items-center gap-2">
          <Icon name="trophy" className="h-4 w-4 text-gold" /> Podium
        </h2>
        <span className={`label text-[9px] sm:text-[10px] ${onPodium ? 'text-gold' : ''}`}>{ceremony}</span>
      </div>
      <div className="relative flex items-end justify-center gap-2 sm:gap-4 max-w-xl mx-auto">
        {order.map((r) => {
          if (!r) return null;
          const isP = r.isPlayer;
          return (
            <div key={r.id} className="flex-1 max-w-[11.5rem] min-w-0 flex flex-col items-center">
              <Flag code={r.countryCode} className="h-4 w-6 mb-1" />
              <div className="w-full text-center mb-1.5 min-w-0">
                <div
                  className={`font-display text-sm sm:text-lg font-extrabold uppercase tracking-wide truncate leading-tight ${
                    isP ? 'text-lime' : 'text-chalk/85'
                  }`}
                >
                  {r.name}
                </div>
                <div className="mt-0.5 text-[10px] sm:text-xs font-bold num text-chalk/55">
                  {formatTime(r.time)}
                  {isP ? ' · YOU' : ''}
                </div>
              </div>
              <div
                className={`relative w-full ${PODIUM_HEIGHTS[r.placement]} bg-gradient-to-b ${PODIUM_TONES[r.placement]} border-t-2 rounded-t-sm flex flex-col items-center justify-start pt-1.5 sm:pt-2 ${
                  isP ? 'ring-2 ring-lime shadow-[0_0_26px_rgba(198,241,53,0.3)]' : ''
                }`}
              >
                <span className={`font-display text-2xl sm:text-3xl font-black leading-none ${r.placement === 1 ? 'text-ink-900' : 'text-chalk'}`}>
                  {r.placement}
                </span>
                <span
                  className={`mt-1 text-[8px] sm:text-[9px] font-black uppercase tracking-widest ${
                    r.placement === 1 ? 'text-ink-900/70' : 'text-chalk/70'
                  }`}
                >
                  {r.placement === 1 ? 'Gold' : r.placement === 2 ? 'Silver' : 'Bronze'}
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/** Clear before/after strip: XP, cash, energy, strain and rating. */
function WhatChanged({ summary, setup }: { summary: RaceRewardSummary; setup: RaceSetup }) {
  const ch = summary.changes;
  const achievements = summary.achievements ?? [];
  if (!ch) return null;
  const energyBefore = Math.round(ch.energyBefore);
  const energyAfter = Math.round(ch.energyAfter);
  const energyDelta = energyAfter - energyBefore;
  const strainBefore = Math.round(ch.strainBefore);
  const strainAfter = Math.round(ch.strainAfter);
  const strainDelta = strainAfter - strainBefore;
  const tiles: { key: string; label: string; value: string; sub: string; tone: string; icon: IconName }[] = [
    {
      key: 'xp',
      label: 'XP',
      value: `+${ch.xp}`,
      sub: 'Earned this race',
      tone: 'text-cyan',
      icon: 'sparkle',
    },
    {
      key: 'cash',
      label: 'Cash',
      value: `${ch.money >= 0 ? '+' : '−'}${formatMoney(Math.abs(ch.money))}`,
      sub: ch.money >= 0 ? 'Prize, bonuses & payouts' : 'Travel & entry costs',
      tone: ch.money >= 0 ? 'text-lime' : 'text-berry',
      icon: 'briefcase',
    },
    {
      key: 'energy',
      label: 'Energy',
      value: `${energyAfter}`,
      sub: `${energyBefore} → ${energyAfter} (${energyDelta >= 0 ? '+' : '−'}${Math.abs(energyDelta)})`,
      tone: energyDelta < 0 ? 'text-gold' : 'text-lime',
      icon: 'heart',
    },
    {
      key: 'strain',
      label: 'Strain',
      value: `${strainAfter}`,
      sub: `${strainBefore} → ${strainAfter} (${strainDelta >= 0 ? '+' : '−'}${Math.abs(strainDelta)})`,
      tone: strainDelta > 0 ? 'text-flame-400' : 'text-lime',
      icon: 'shield',
    },
    {
      key: 'rating',
      label: 'Rating',
      value: `+${ch.ratingEarned}`,
      sub: `${ch.ratingBefore} → ${ch.ratingAfter}${ch.promoted ? ' · PROMOTED' : ''}`,
      tone: 'text-gold',
      icon: 'trend',
    },
  ];
  return (
    <div className="panel glass mb-4 lg:mb-5 p-4 sm:p-5 short:mb-3 short:p-3 animate-rise-in" data-testid="race-what-changed">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 short:mb-2">
        <h2 className="h-display text-2xl flex items-center gap-2 short:text-xl">
          <Icon name="trend" className="h-5 w-5 text-lime" /> What Changed
        </h2>
        <span className="label">{setup.meet.name}</span>
      </div>
      <div className="stagger grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-5 short:grid-cols-5 short:gap-2">
        {tiles.map((t) => (
          <div key={t.key} className="border border-white/10 bg-white/[0.035] p-3 clip-corner short:p-2">
            <div className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-widest text-chalk/55">
              <Icon name={t.icon} className={`h-3.5 w-3.5 ${t.tone}`} /> {t.label}
            </div>
            <div className={`mt-1 font-display text-2xl font-black leading-none num ${t.tone}`}>{t.value}</div>
            <div className="mt-1 text-[11px] font-bold leading-snug text-chalk/60">{t.sub}</div>
          </div>
        ))}
      </div>
      {achievements.length > 0 && (
        <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-white/10 pt-3">
          <span className="label text-gold mr-1">Achievements unlocked</span>
          {achievements.map((a) => (
            <span key={a.id} className="chip bg-gold/20 text-gold">
              <Icon name="trophy" className="h-3.5 w-3.5" /> {a.name} · +{a.xp} XP{a.money > 0 ? ` · +${formatMoney(a.money)}` : ''}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

export function PostRaceScreen({ setup, summary, olympicFinalAvailable, onBack, onOlympicFinal }: PostRaceScreenProps) {
  const career = useGameStore((s) => s.career);
  const rivalStory = summary.rivalStory ?? null;
  const rivalPayoff = summary.rivalPayoff ?? null;
  // Rematch offers appear only when a rival beat you in this race, not after every meet.
  const rematchInfo = useMemo(() => {
    if (!career || !rivalStory || summary.rivalBeaten !== false) return null;
    const meet = buildRematchMeet(career, rivalStory.rivalId, { venueId: setup.venue.id, eventId: setup.event.id });
    if (!meet) return null;
    const check = canEnterMeet(career, meet);
    return { meet, ok: check.ok, reason: check.ok ? null : check.reason };
  }, [career, rivalStory, summary.rivalBeaten, setup.venue.id, setup.event.id]);

  const startRematch = () => {
    const fresh = useGameStore.getState().career;
    if (!fresh || !rematchInfo?.ok) return;
    const meet = buildRematchMeet(fresh, rivalStory!.rivalId, { venueId: setup.venue.id, eventId: setup.event.id });
    if (!meet || !canEnterMeet(fresh, meet).ok) return;
    const nextSetup = buildRaceSetup(fresh, meet, useSettingsStore.getState());
    useUiStore.getState().startRace(nextSetup);
  };
  const pendingFinal = !!career?.pendingOlympicFinal;
  const canAdvanceAndRace = !olympicFinalAvailable && !pendingFinal;
  const [statsRunner, setStatsRunner] = useState<RaceResultRow | null>(null);

  /**
   * One tap between races: advance the week, then start the first open meet
   * of the new week the same way the last race ran (live or simulated).
   * With no open meet it stops on the hub and says why.
   */
  const advanceAndRace = () => {
    const store = useGameStore.getState();
    const before = store.career;
    if (!before || before.retired) return;
    const wasSimulated = useUiStore.getState().simulated;
    const res = store.advanceWeek();
    if (!res) return;
    const fresh = useGameStore.getState().career;
    if (!fresh) return;
    const ui = useUiStore.getState();
    announcer.stop();
    useRaceStore.getState().reset();

    if (res.yearEndReview) {
      ui.clearRace();
      ui.navigate('hub');
      ui.setYearEndInfo({
        year: fresh.year,
        lines: res.lines,
        age: fresh.age,
        canRetire: fresh.age >= 26,
        promotedTo: null,
      });
      ui.openModal('yearEnd');
      return;
    }

    if (res.enteredYear > before.year) {
      ui.showToast(`Year ${res.enteredYear} begins · age ${fresh.age}${res.lines.length ? ' · ' + res.lines.slice(0, 1)[0] : ''}`, 'gold');
      audioEngine.playUI('fanfare');
    } else if (res.lines.length > 0) {
      ui.showToast(res.lines.slice(0, 2).join(' · '), 'info');
    }

    const pick = defaultMeetFor(fresh);
    if (pick.meet && pick.ok) {
      const started = wasSimulated ? simulateMeet(pick.meet) : startMeet(pick.meet);
      if (started.ok) return;
    }
    ui.clearRace();
    ui.navigate('hub');
    ui.showToast(
      pick.reason ? `Week ${fresh.week} is ready. ${pick.reason}` : `Week ${fresh.week} is ready. Pick a meet on the globe.`,
      'info',
    );
  };

  const winnerTime = summary.results[0]?.time ?? summary.time;
  const promotedRank = summary.promotedTo ? RANKS[summary.promotedTo] : null;
  const placeColor =
    summary.placement === 1 ? 'text-gold' : summary.placement === 2 ? 'text-chalk' : summary.placement === 3 ? 'text-flame-400' : 'text-cyan';

  const badges: { text: string; cls: string; icon?: IconName }[] = [];
  if (summary.worldRecord) badges.push({ text: 'WORLD RECORD', cls: 'bg-gold text-ink-900', icon: 'trophy' });
  if (summary.nationalRecord) badges.push({ text: 'NATIONAL RECORD', cls: 'bg-cyan text-ink-900', icon: 'medal' });
  if (summary.pr)
    badges.push({
      text: summary.previousPr !== null ? `PR −${formatTime(Math.max(0, summary.previousPr - summary.time))}` : 'FIRST MARK',
      cls: 'bg-lime text-ink-900',
      icon: 'arrowDown',
    });
  if (summary.sb) badges.push({ text: 'SEASON BEST', cls: 'bg-turf-light text-ink-900' });
  if (summary.photoFinish) badges.push({ text: 'PHOTO FINISH', cls: 'bg-white text-ink-900', icon: 'camera' });
  if (summary.stage === 'HEAT') badges.push({ text: 'OLYMPIC HEAT', cls: 'bg-white/15 text-chalk' });
  if (summary.stage === 'FINAL') badges.push({ text: 'OLYMPIC FINAL', cls: 'bg-gold text-ink-900', icon: 'medal' });
  if (setup.meet.championship && !setup.meet.olympic) badges.push({ text: 'CHAMPIONSHIP', cls: 'bg-flame text-white', icon: 'flag' });
  if (setup.rival && summary.rivalBeaten !== null) {
    badges.push(
      summary.rivalBeaten
        ? { text: 'RIVAL BEATEN', cls: 'bg-gold/25 text-gold border border-gold/40', icon: 'target' }
        : { text: 'RIVAL GOT YOU', cls: 'bg-berry/25 text-berry border border-berry/40', icon: 'target' },
    );
  }

  return (
    <div className="fixed inset-0 z-40 overflow-y-auto bg-ink-950/[0.97] animate-fade-in">
      {summary.worldRecord && (
        <WorldRecordFx
          key={`${setup.meet.id}-${setup.event.id}-${summary.time}`}
          eventName={setup.event.name}
          time={summary.time}
          meetName={setup.meet.name}
          countryCode={setup.playerCountryCode}
        />
      )}
      <div className="mx-auto max-w-6xl px-4 py-5 sm:px-6 sm:py-8 short:px-4 short:py-4">
        {/* Header */}
        <div className="flex flex-wrap items-end justify-between gap-4 mb-5 short:mb-3 short:gap-3">
          <div className="min-w-0">
            <div className="label text-cyan mb-1">
              {setup.meet.name} · {setup.venue.city}
            </div>
            <h1 className="h-display text-5xl sm:text-7xl">
              {summary.placement === 1 ? 'Victory' : summary.placement <= 3 ? 'Podium' : 'Race Complete'}
              <span className="text-flame">.</span>
            </h1>
            <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
              {badges.map((b) => (
                <span key={b.text} className={`chip ${b.cls}${b.text === 'WORLD RECORD' ? ' wr-badge' : ''}`}>
                  {b.icon && <Icon name={b.icon} className="h-3.5 w-3.5" />}
                  {b.text}
                </span>
              ))}
            </div>
          </div>
          <div className="panel glass px-5 py-3.5 flex items-center gap-4 sm:gap-6 short:gap-4 short:px-4 short:py-2.5">
            <div className="text-center">
              <div className="label">Placing</div>
              <div className={`font-display text-5xl short:text-4xl font-black leading-none ${placeColor}`}>{ordinal(summary.placement)}</div>
              <div className="text-[11px] text-chalk/65 font-bold">of {summary.fieldSize}</div>
            </div>
            <div className="h-14 short:h-10 w-px bg-white/15" />
            <div className="text-center">
              <div className="label">Time</div>
              <div className="font-display text-5xl short:text-4xl font-black leading-none num">{formatTime(summary.time)}</div>
              <div className="text-[11px] text-chalk/65 font-bold">
                {setup.event.name} · {setup.event.distance}m
              </div>
            </div>
          </div>
        </div>

        <Podium results={summary.results} placement={summary.placement} />

        <WhatChanged summary={summary} setup={setup} />

        <div className="grid gap-4 lg:grid-cols-[1.12fr_1fr] lg:gap-5">
          {/* Left column: results */}
          <div className="flex flex-col gap-4">
            <div className="panel glass p-4 sm:p-5">
              <div className="flex items-center justify-between mb-3">
                <h2 className="h-display text-2xl">Results</h2>
                <span className="label">
                  {setup.event.surfaceLabel}
                </span>
              </div>
              <div className="stagger flex flex-col gap-1">
                {summary.results.map((r) => {
                  const rowTone = r.isPlayer
                    ? 'bg-flame/20 border-l-4 border-flame'
                    : r.isRival
                      ? 'bg-gold/10 border-l-4 border-gold'
                      : 'bg-white/[0.035]';
                  const rowBody = (
                    <>
                      <span className="w-6 text-right font-display text-xl font-black text-chalk/70 num">{r.placement}</span>
                      <Flag code={r.countryCode} className="h-4 w-6" />
                      <span className="flex-1 min-w-0 flex items-center gap-1.5">
                        <span className="font-bold truncate">{r.name}</span>
                        {r.isPlayer && <span className="chip bg-flame text-white !px-1.5 !py-0.5 !text-[9px]">YOU</span>}
                        {r.isRival && <span className="chip bg-gold text-ink-900 !px-1.5 !py-0.5 !text-[9px]">RIVAL</span>}
                      </span>
                      <span className="font-display text-lg sm:text-xl font-extrabold num">{formatTime(r.time)}</span>
                      <span className="w-14 sm:w-16 text-right text-xs text-chalk/65 font-bold num">
                        {r.placement === 1 ? '—' : formatGap(r.time - winnerTime)}
                      </span>
                    </>
                  );
                  if (r.isPlayer) {
                    return (
                      <div key={r.id} className={`flex items-center gap-2.5 sm:gap-3 px-2.5 py-2 rounded-sm ${rowTone}`}>
                        {rowBody}
                      </div>
                    );
                  }
                  return (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() => setStatsRunner(r)}
                      className={`flex w-full items-center gap-2.5 sm:gap-3 px-2.5 py-2 rounded-sm text-left transition-colors hover:bg-white/[0.09] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold ${rowTone}`}
                      aria-label={`View ${r.name} season stats`}
                      data-testid={`result-runner-${r.id}`}
                    >
                      {rowBody}
                      <Icon name="chevronRight" className="h-4 w-4 shrink-0 text-chalk/35" />
                    </button>
                  );
                })}
                <div className="mt-1 px-1 text-[11px] font-bold uppercase tracking-wide text-chalk/45">
                  Tap a runner to see their season stats.
                </div>
              </div>

              {summary.splits.length > 1 && (
                <div className="mt-4">
                  <div className="label mb-1.5">Splits</div>
                  <div className="flex flex-wrap gap-1.5">
                    {summary.splits.map((s, i) => (
                      <span key={i} className="chip bg-white/10 text-chalk/80 num">
                        L{i + 1} · {formatTime(s)}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {summary.fightLine && (
              <div className="panel glass p-4 sm:p-5 border-l-4 border-l-cyan">
                <div className="label text-cyan mb-1.5">The Story</div>
                <p className="text-base sm:text-lg font-semibold italic leading-snug text-chalk/90">“{summary.fightLine}”</p>
              </div>
            )}

            {rivalPayoff && (
              <div className="panel bg-gradient-to-r from-gold/25 via-gold/10 to-transparent border-gold/50 p-4 sm:p-5 animate-pop-in" data-testid="rival-payoff">
                <div className="label text-gold flex items-center gap-1.5">
                  <Icon name="trophy" className="h-4 w-4" /> Rivalry Payoff
                </div>
                <div className="h-display text-2xl sm:text-3xl text-gold mt-0.5">{rivalPayoff.title}</div>
                <p className="text-sm text-chalk/85 mt-1 italic leading-snug">“{rivalPayoff.text}”</p>
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  <span className="chip bg-lime/20 text-lime">+{formatMoney(rivalPayoff.money)}</span>
                  <span className="chip bg-cyan/20 text-cyan">+{rivalPayoff.xp} XP</span>
                </div>
              </div>
            )}

            {rivalStory && (
              <div
                className={`panel glass p-4 sm:p-5 border-l-4 ${rivalStory.payoffPaid ? 'border-l-gold' : 'border-l-berry'}`}
                data-testid="rival-story"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                  <div className="label text-berry">Rival Story · {rivalStory.chapter}</div>
                  <span className="chip bg-white/10 text-chalk/80 num">
                    Series {rivalStory.wins}–{rivalStory.losses}
                  </span>
                </div>
                <p className="text-base sm:text-lg font-semibold italic leading-snug text-chalk/90">“{rivalStory.talk}”</p>
                <p className="mt-1 text-xs text-chalk/60">
                  — {rivalStory.rivalName}, after the {rivalStory.rematch ? 'rematch' : 'race'}
                </p>
                <div className="mt-3">
                  <div className="mb-1 flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-chalk/60">
                    <span>Heat</span>
                    <span className="num">
                      {rivalStory.heat}/100{' '}
                      {rivalStory.heat > rivalStory.heatBefore ? `(+${rivalStory.heat - rivalStory.heatBefore})` : ''}
                    </span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-none border border-ink-600 bg-ink-950">
                    <div className="h-full rounded-none bg-gradient-to-r from-flame-400 to-gold" style={{ width: `${rivalStory.heat}%` }} />
                  </div>
                  <p className="mt-1.5 text-xs text-chalk/65">{rivalStory.chapterBlurb}</p>
                </div>
              </div>
            )}
          </div>

          {/* Right column: rewards */}
          <div className="flex flex-col gap-4">
            {promotedRank && (
              <div className="panel bg-gradient-to-r from-gold/25 via-gold/10 to-transparent border-gold/50 p-4 sm:p-5 animate-pop-in">
                <div className="label text-gold flex items-center gap-1.5">
                  <Icon name="arrowUp" className="h-4 w-4" /> Promotion
                </div>
                <div className="h-display text-3xl sm:text-4xl text-gold mt-0.5">Welcome to {promotedRank.name}</div>
                <p className="text-sm text-chalk/80 mt-1">{promotedRank.blurb}</p>
              </div>
            )}

            {summary.olympicFinalQualified && (
              <div className="panel bg-gradient-to-r from-gold/20 via-gold/5 to-transparent border-gold/40 p-4 sm:p-5 animate-pop-in">
                <div className="label text-gold flex items-center gap-1.5">
                  <Icon name="medal" className="h-4 w-4" /> Olympic Games
                </div>
                <div className="h-display text-2xl sm:text-3xl mt-0.5">You made the final!</div>
                <p className="text-sm text-chalk/75 mt-1">You booked a lane in the medal final.</p>
              </div>
            )}

            <div className="panel glass p-4 sm:p-5">
              <div className="flex items-center justify-between mb-2">
                <h2 className="h-display text-2xl flex items-center gap-2">
                  <Icon name="sparkle" className="h-5 w-5 text-cyan" /> Experience
                </h2>
                <span className="font-display text-4xl font-black text-cyan num">+{summary.xp}</span>
              </div>
              <ul className="flex flex-col gap-1.5">
                {summary.xpBreakdown
                  .filter((row) => row.value !== 0)
                  .map((row, i) => (
                    <li key={i} className="flex items-start justify-between gap-3 text-sm">
                      <span className="text-chalk/65">{row.label}</span>
                      <span className="font-bold num text-cyan shrink-0">+{row.value}</span>
                    </li>
                  ))}
              </ul>
              {summary.ratingEarned > 0 && (
                <div className="mt-3 flex items-center gap-2">
                  <span className="chip bg-cyan/15 text-cyan">
                    <Icon name="trend" className="h-3.5 w-3.5" /> +{summary.ratingEarned} rating
                  </span>
                </div>
              )}
            </div>

            <div className="panel glass p-4 sm:p-5">
              <div className="flex items-center justify-between mb-2">
                <h2 className="h-display text-2xl flex items-center gap-2">
                  <Icon name="briefcase" className="h-5 w-5 text-lime" /> Prize Money
                </h2>
                <span className={`font-display text-4xl font-black num ${summary.money >= 0 ? 'text-lime' : 'text-berry'}`}>
                  {summary.money >= 0 ? '+' : '−'}
                  {formatMoney(Math.abs(summary.money))}
                </span>
              </div>
              <ul className="flex flex-col gap-1.5">
                {summary.moneyBreakdown
                  .filter((row) => row.value !== 0)
                  .map((row, i) => (
                    <li key={i} className="flex items-start justify-between gap-3 text-sm">
                      <span className="text-chalk/65">{row.label}</span>
                      <span className={`font-bold num shrink-0 ${row.value < 0 ? 'text-berry' : 'text-lime'}`}>
                        {row.value < 0 ? '−' : '+'}
                        {formatMoney(Math.abs(row.value))}
                      </span>
                    </li>
                  ))}
              </ul>
              {summary.travelCost > 0 && (
                <div className="mt-2 text-xs text-chalk/60">Includes {formatMoney(summary.travelCost)} travel.</div>
              )}
            </div>

            {(summary.sponsorProgress !== null || summary.sponsorCompleted || summary.gearReward) && (
              <div className="panel glass border-l-4 border-l-cyan p-4">
                <div className="label text-cyan mb-1">Sponsor</div>
                {summary.sponsorCompleted ? (
                  <p className="text-sm font-semibold text-chalk">
                    <span className="text-cyan">{summary.sponsorCompleted}</span> objective complete — bonus paid!
                  </p>
                ) : summary.sponsorProgress !== null ? (
                  <p className="text-sm text-chalk/80">
                    Objective progress: <span className="font-bold num">{summary.sponsorProgress}</span>
                  </p>
                ) : null}
                {summary.gearReward && (
                  <div className="mt-1.5 chip bg-cyan/25 text-cyan">
                    <Icon name="shoe" className="h-3.5 w-3.5" /> Gear unlocked: {summary.gearReward}
                  </div>
                )}
              </div>
            )}

            {rematchInfo && (
              <div className="panel glass border-l-4 border-l-berry p-4" data-testid="rematch-panel">
                <div className="label text-berry mb-1">Rematch</div>
                {rematchInfo.ok ? (
                  <>
                    <p className="text-sm text-chalk/80 leading-snug">
                      Free rematch: no travel cost and it does not use your weekly race.
                      {rivalStory?.payoffPaid ? ' The feud is settled — this one is for pride.' : ' Win it to claim the payoff.'}
                    </p>
                    <button type="button" className="btn-lime mt-3 w-full !py-3 !text-sm" onClick={startRematch} data-testid="rematch-button">
                      <Icon name="target" className="h-4 w-4" /> Rematch {rivalStory?.rivalName}
                    </button>
                  </>
                ) : (
                  <p className="text-sm text-chalk/70 leading-snug">{rematchInfo.reason}</p>
                )}
              </div>
            )}

            <div className="grid grid-cols-1 gap-2.5 pt-1 sm:grid-cols-2">
              {olympicFinalAvailable && (
                <button type="button" className="btn-lime !py-4 !text-base sm:col-span-2" onClick={onOlympicFinal}>
                  Run Olympic Final <Icon name="chevronRight" className="h-4 w-4" />
                </button>
              )}
              {canAdvanceAndRace && (
                <button
                  type="button"
                  className="btn-lime w-full !py-4 !text-lg sm:col-span-2"
                  onClick={advanceAndRace}
                  data-testid="advance-week-race-button"
                >
                  <Icon name="flag" className="h-5 w-5" /> Advance Week &amp; Race <Icon name="chevronRight" className="h-4 w-4" />
                </button>
              )}
              <button type="button" className="btn-primary !py-4 !text-base" onClick={onBack}>
                Back to Hub
              </button>
              <button
                type="button"
                className="btn-ghost !py-4 !text-base"
                onClick={() => {
                  const ui = useUiStore.getState();
                  ui.clearRace();
                  ui.navigate('stats');
                }}
              >
                <Icon name="trend" className="h-4 w-4" /> Career Stats
              </button>
            </div>
          </div>
        </div>
      </div>

      {statsRunner && (
        <RunnerStatsModal
          setup={setup}
          result={statsRunner}
          playerPlacement={summary.placement}
          onClose={() => setStatsRunner(null)}
        />
      )}
    </div>
  );
}
