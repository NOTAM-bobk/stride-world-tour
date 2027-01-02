import { useEffect, useMemo, useState } from 'react';
import type { ActionGroup, ActionId, WeeklyActionDef } from '../types';
import { RANKS, RANK_ORDER } from '../data/ranks';
import { EVENTS } from '../data/events';
import { WEEKLY_ACTIONS } from '../data/coaches';
import { momentumMilestoneMoney, momentumPercent, nextMomentumMilestone, weeklyMissionsFor } from '../data/missions';
import { dailyGoalsView, dailyStreakInfo } from '../data/daily';
import { useGameStore } from '../store/useGameStore';
import { useUiStore } from '../store/useUiStore';
import { audioEngine } from '../audio/AudioEngine';
import {
  buildOlympicFinalMeet,
  canEnterMeet,
  defaultMeetFor,
  generateWeekMeets,
  nextChampionshipInfo,
  nextOlympicYear,
  nextSeasonChangeInfo,
  olympicCountdownWeeks,
  phaseLabelForWeek,
} from '../simulation/calendarEngine';
import { HOF_THRESHOLD, hofSummary } from '../simulation/progress';
import { injuryBlurb, maxEnergyFor, strainStatus } from '../simulation/injuryEngine';
import { STAT_META } from '../simulation/racePhysics';
import { buildRaceSetup } from '../simulation/raceSetup';
import { useSettingsStore } from '../store/useSettingsStore';
import { Flag } from './Flag';
import { GameHeader } from './GameHeader';
import { startMeet } from './startMeet';
import { Icon, type IconName } from './Icon';
import { formatMoney, formatXp } from '../utils/format';

const ACTION_ICONS: Record<ActionId, IconName> = {
  intervals: 'bolt',
  tempo: 'trend',
  hills: 'arrowUp',
  longRun: 'flag',
  strides: 'wind',
  gym: 'dumbbell',
  altitude: 'trend',
  rest: 'heart',
  iceBath: 'sparkle',
  therapy: 'shield',
  pool: 'waves',
  yoga: 'leaf',
  nutrition: 'apple',
  classes: 'book',
  workShift: 'briefcase',
  psych: 'brain',
};

const ACTION_GROUPS: { id: ActionGroup; label: string; color: string }[] = [
  { id: 'TRAIN', label: 'Run & Strength', color: '#45D6C4' },
  { id: 'RECOVER', label: 'Recovery & Body', color: '#4FBF83' },
  { id: 'LIFE', label: 'Life & Career', color: '#FFC53D' },
];

function statGainText(a: WeeklyActionDef): string | null {
  if (!a.statGain) return null;
  const parts = (Object.keys(a.statGain) as (keyof typeof a.statGain)[])
    .filter((k) => (a.statGain?.[k] ?? 0) > 0)
    .map((k) => `+${a.statGain?.[k]} ${STAT_META[k].short}`);
  return parts.length ? parts.join(' · ') : null;
}

function actionDisabledReason(action: WeeklyActionDef, career: NonNullable<ReturnType<typeof useGameStore.getState>['career']>): string | null {
  if (career.retired) return 'Career complete';
  if (career.weekly.usedActions.includes(action.id)) return 'Done this week';
  const rank = RANKS[career.rank];
  if (action.minRank && rank.index < action.minRank) return `Unlocks at ${RANKS[RANK_ORDER[action.minRank]].name}`;
  if (action.id === 'classes' && !rank.student) return 'Not enrolled';
  if (action.id === 'workShift' && rank.jobPay <= 0) return 'No time for a job';
  if (action.id === 'therapy' && !career.activeInjury && career.strain < 40) return 'Strain is low';
  if (action.moneyCost > career.money) return `Need ${formatMoney(action.moneyCost)}`;
  if (action.energyCost > 0 && career.energy < action.energyCost) return 'Not enough energy';
  return null;
}

export function CareerHub() {
  const career = useGameStore((s) => s.career);
  const advanceWeek = useGameStore((s) => s.advanceWeek);
  const doAction = useGameStore((s) => s.doAction);
  const claimMission = useGameStore((s) => s.claimMission);
  const claimDaily = useGameStore((s) => s.claimDaily);
  const navigate = useUiStore((s) => s.navigate);
  const openModal = useUiStore((s) => s.openModal);
  const toast = useUiStore((s) => s.showToast);
  const setYearEndInfo = useUiStore((s) => s.setYearEndInfo);

  const meets = useMemo(() => (career ? generateWeekMeets(career) : []), [career]);
  const defaultRace = useMemo(() => (career ? defaultMeetFor(career) : null), [career]);
  const missions = useMemo(() => (career ? weeklyMissionsFor(career) : []), [career]);

  // Daily goals roll over at local midnight; refresh on mount, on window focus
  // and once a minute while the hub stays open. Also sync achievements for
  // older saves that predate them.
  useEffect(() => {
    const refresh = () => {
      const res = useGameStore.getState().refreshDaily();
      if (res.unlocked.length > 0) {
        useUiStore.getState().showToast(`Achievement unlocked: ${res.unlocked.map((a) => a.name).join(', ')}`, 'gold');
      }
    };
    refresh();
    const timer = window.setInterval(refresh, 60000);
    const onFocus = () => refresh();
    const onVis = () => {
      if (!document.hidden) refresh();
    };
    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onVis);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, []);

  // Phone (landscape) hub: goals and training share one pane behind tabs.
  const [phoneTab, setPhoneTab] = useState<'goals' | 'training'>('goals');
  const [phoneGroup, setPhoneGroup] = useState<ActionGroup>('TRAIN');

  // First-week tutorial for brand new careers: open once on the hub.
  useEffect(() => {
    if (!career || career.retired) return;
    if (career.year !== 1 || career.week !== 1 || (career.careerRaces ?? 0) > 0) return;
    if (career.tutorial && !career.tutorial.done && !useUiStore.getState().modal) {
      openModal('tutorial');
    }
  }, [career, openModal]);

  if (!career) return null;

  const { profile } = career;
  const rank = RANKS[career.rank];
  const phaseLabel = phaseLabelForWeek(career.week);
  const hof = hofSummary(career);
  const strain = strainStatus(career.strain);
  const maxEnergy = maxEnergyFor(career);
  const enterable = meets.filter((m) => canEnterMeet(career, m).ok).length;
  const champ = nextChampionshipInfo(career);
  const nextChange = nextSeasonChangeInfo(career);
  const olympicWeeks = olympicCountdownWeeks(career);
  const nextOlympics = nextOlympicYear(career.year);
  const pendingFinal = career.pendingOlympicFinal;
  const momentumWeeks = career.momentum?.weeks ?? 0;
  const momentumBest = career.momentum?.best ?? 0;
  const streakPct = momentumPercent(momentumWeeks);
  const nextStreak = nextMomentumMilestone(momentumWeeks);
  const nextStreakMoney = nextStreak ? momentumMilestoneMoney(nextStreak.weeks, rank.index) : 0;
  const claimedGoals = missions.filter((m) => m.claimed).length;
  const readyGoals = missions.filter((m) => m.done && !m.claimed).length;
  const dailyGoals = dailyGoalsView(career);
  const dailyInfo = dailyStreakInfo(career);

  const handleAdvance = () => {
    const prevYear = career.year;
    const res = advanceWeek();
    if (!res) return;
    audioEngine.playUI('confirm');
    const c = useGameStore.getState().career;
    if (!c) return;
    if (res.yearEndReview) {
      setYearEndInfo({
        year: c.year,
        lines: res.lines,
        age: c.age,
        canRetire: c.age >= 26,
        promotedTo: null,
      });
      openModal('yearEnd');
      return;
    }
    if (res.enteredYear > prevYear) {
      toast(`Year ${res.enteredYear} begins · age ${c.age}${res.lines.length ? ' · ' + res.lines.slice(0, 1)[0] : ''}`, 'gold');
      audioEngine.playUI('fanfare');
    } else if (res.lines.length > 0) {
      toast(res.lines.slice(0, 2).join(' · '), 'info');
    } else {
      toast(`Week ${res.enteredWeek}: ${phaseLabelForWeek(res.enteredWeek)}`, 'info');
    }
  };

  const handleAction = (id: ActionId) => {
    const res = doAction(id);
    if (res.error) {
      toast(res.error, 'warn');
      audioEngine.playUI('warning');
      return;
    }
    audioEngine.playUI('xp');
    if (res.report) {
      useUiStore.getState().showSessionReport(res.report);
    } else {
      toast(res.messages.join(' · ') || 'Done', res.messages.some((m) => m.toLowerCase().includes('overtraining')) ? 'warn' : 'good');
    }
  };

  const handleDailyClaim = (goalId: string) => {
    const res = claimDaily(goalId);
    if (res.error) {
      toast(res.error, 'warn');
      audioEngine.playUI('warning');
      return;
    }
    audioEngine.playUI('fanfare');
    toast(res.messages.join(' · ') || 'Daily reward claimed', 'gold');
  };

  const handleClaim = (id: string) => {
    const res = claimMission(id);
    if (res.error) {
      toast(res.error, 'warn');
      audioEngine.playUI('warning');
      return;
    }
    audioEngine.playUI('fanfare');
    toast(res.messages.join(' · ') || 'Goal reward claimed', 'gold');
  };

  const handleRunFinalNow = () => {
    const fresh = useGameStore.getState().career;
    if (!fresh?.pendingOlympicFinal) return;
    const meet = buildOlympicFinalMeet(fresh, fresh.pendingOlympicFinal);
    const setup = buildRaceSetup(fresh, meet, useSettingsStore.getState());
    audioEngine.playUI('confirm');
    useUiStore.getState().startRace(setup);
  };

  return (
    <div className="app-screen min-h-screen bg-ink-950">
      <GameHeader active="hub" />

      <main className="app-main mx-auto max-w-6xl px-3 pb-4 pt-2 sm:px-5 sm:py-6 short:grid short:grid-cols-[minmax(0,0.95fr)_minmax(0,1.25fr)] short:gap-2 short:overflow-hidden">
        {/* Phone: left column holds the athlete and this week; desktop stacks everything. */}
        <div className="contents short:flex short:min-h-0 short:flex-col short:gap-2 short:overflow-y-auto">
        {/* Scoreboard: athlete, condition, wallet */}
        <section className="shrink-0 overflow-hidden rounded-2xl border-2 border-ink-700 bg-ink-850 shadow-[0_5px_0_rgba(3,2,18,0.6)] short:shadow-[0_3px_0_rgba(3,2,18,0.6)]">
          <div className="flex h-2 sm:h-2.5 short:h-1" aria-hidden="true">
            <span className="flex-1" style={{ background: profile.colorPrimary }} />
            <span className="w-1/3" style={{ background: profile.colorSecondary }} />
          </div>
          <div className="grid gap-2.5 p-2.5 sm:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)_minmax(0,auto)] sm:items-center sm:gap-6 sm:p-5 short:grid-cols-1 short:gap-2 short:p-2">
            <div className="flex min-w-0 items-center gap-2.5 short:gap-2.5">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border-2 border-ink-600 bg-ink-900 sm:h-14 sm:w-14 short:h-8 short:w-8 short:border-[1.5px]">
                <Flag code={profile.countryCode} className="h-5 w-7 sm:h-7 sm:w-10 short:h-5 short:w-7" />
              </span>
              <div className="min-w-0">
                <div className="truncate font-display text-2xl leading-[0.9] sm:text-[2.1rem] short:text-xl">{profile.name}</div>
                <div className="truncate text-xs text-chalk/60 sm:text-sm short:hidden">{profile.school}</div>
                <div className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 sm:mt-1.5 sm:gap-x-2 sm:gap-y-1">
                  <span className="rounded-md px-1.5 py-0.5 font-pixel text-[10px] font-bold uppercase tracking-wide text-ink-950 sm:px-2 sm:text-xs" style={{ background: rank.color }}>
                    {rank.name}
                  </span>
                  <span className="text-[10px] font-bold text-chalk/55 sm:text-xs">Age {career.age} · Bib #{profile.bibNumber}</span>
                  <span className="hidden text-[10px] font-bold text-chalk/55 short:inline">· HoF {hof.score}/{HOF_THRESHOLD}</span>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-x-3 gap-y-1 sm:flex sm:flex-col sm:gap-2.5 short:grid short:grid-cols-2 short:gap-x-3 short:gap-y-1">
              <div>
                <div className="mb-0.5 flex items-baseline justify-between gap-2 sm:mb-1">
                  <span className="font-pixel text-[11px] font-bold uppercase tracking-wide text-chalk/65 sm:text-sm short:text-[9px]">Energy</span>
                  <span className="font-display text-lg leading-none sm:text-2xl short:text-base">
                    {Math.round(career.energy)}
                    <span className="text-xs text-chalk/65 sm:text-base"> / {maxEnergy}</span>
                  </span>
                </div>
                <div className="meter h-2.5 sm:h-3.5 short:h-2">
                  <span
                    className={career.energy < 25 ? 'bg-flame' : career.energy < 55 ? 'bg-gold' : 'bg-lime'}
                    style={{ width: `${Math.min(100, (career.energy / maxEnergy) * 100)}%` }}
                  />
                </div>
              </div>
              <div>
                <div className="mb-0.5 flex items-baseline justify-between gap-2 sm:mb-1">
                  <span className="font-pixel text-[11px] font-bold uppercase tracking-wide text-chalk/65 sm:text-sm short:text-[9px]">Strain</span>
                  <span className="font-pixel text-[11px] font-bold sm:text-sm short:text-[10px]" style={{ color: strain.color }}>
                    {Math.round(career.strain)} · {strain.label}
                  </span>
                </div>
                <div className="meter h-2.5 sm:h-3.5 short:h-2">
                  <span style={{ width: `${Math.min(100, career.strain)}%`, background: strain.color }} />
                </div>
              </div>
              {rank.student && (
                <div
                  className={`col-span-2 text-[10px] font-bold sm:col-span-1 sm:text-xs ${
                    career.weeksSinceClass >= 4 ? 'text-berry' : career.weeksSinceClass === 3 ? 'text-gold' : 'text-chalk/55'
                  }`}
                >
                  GPA {career.gpa.toFixed(2)} ·{' '}
                  {career.weeksSinceClass >= 4
                    ? 'Academic warning — attend class'
                    : career.weeksSinceClass === 3
                      ? 'Attend a class this week'
                      : 'Eligible'}
                </div>
              )}
            </div>

            <div className="grid grid-cols-3 gap-1.5 sm:w-[17rem] sm:gap-2 short:hidden">
              <div className="rounded-lg border-2 border-ink-700 bg-ink-900 px-2 py-1 sm:px-2.5 sm:py-1.5 short:px-2 short:py-1">
                <div className="text-[9px] font-bold uppercase tracking-wide text-chalk/65 sm:text-[10px]">Cash</div>
                <div className="font-display text-base leading-none text-gold sm:text-xl short:text-base">{formatMoney(career.money)}</div>
              </div>
              <div className="rounded-lg border-2 border-ink-700 bg-ink-900 px-2 py-1 sm:px-2.5 sm:py-1.5 short:px-2 short:py-1">
                <div className="text-[9px] font-bold uppercase tracking-wide text-chalk/65 sm:text-[10px]">XP</div>
                <div className="font-display text-base leading-none text-cyan sm:text-xl short:text-base">{formatXp(career.xp)}</div>
              </div>
              <div className="rounded-lg border-2 border-ink-700 bg-ink-900 px-2 py-1 sm:px-2.5 sm:py-1.5 short:px-2 short:py-1">
                <div className="text-[9px] font-bold uppercase tracking-wide text-chalk/65 sm:text-[10px]">HoF</div>
                <div className="font-display text-base leading-none sm:text-xl short:text-base">
                  {hof.score}
                  <span className="text-xs text-chalk/60 sm:text-sm">/{HOF_THRESHOLD}</span>
                </div>
              </div>
            </div>
          </div>

          {career.activeInjury && (
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 border-t-2 border-berry/40 bg-berry/10 px-4 py-2.5 text-xs text-chalk/75 sm:px-5 short:px-2 short:py-1 short:text-[10px]">
              <span className="flex items-center gap-1.5 font-bold uppercase tracking-wide text-berry">
                <Icon name="info" className="h-4 w-4" /> {career.activeInjury.name}
              </span>
              <span>
                {career.activeInjury.weeksRemaining} week(s) left · −{Math.round(career.activeInjury.speedPenalty * 100)}% speed ·{' '}
                {injuryBlurb(career.activeInjury)}
              </span>
            </div>
          )}
        </section>

        <div className="mt-2.5 sm:mt-4 short:mt-0">
          <section className="shrink-0 rounded-2xl border-2 border-ink-950 bg-chalk text-ink-950 shadow-[0_5px_0_rgba(3,2,18,0.6)] short:shadow-[0_3px_0_rgba(3,2,18,0.6)]">
              <div className="p-3 sm:p-5 short:p-2">
                <div className="flex flex-wrap items-start justify-between gap-2.5 sm:gap-3 short:flex-nowrap short:gap-2">
                  <div className="min-w-0">
                    <div className="font-pixel text-xs font-bold uppercase tracking-wide text-ink-950/60 sm:text-sm short:text-[10px]">
                      Year {career.year} · Week {career.week}
                    </div>
                    <h1 className="h-display mt-0.5 text-2xl text-ink-950/75 sm:text-5xl short:text-xl">{phaseLabel}</h1>
                  </div>
                  <div className="w-full rounded-xl border-2 border-ink-950/15 bg-ink-950/[0.06] px-3 py-2 sm:w-auto sm:max-w-[24rem] short:w-auto short:max-w-[11rem] short:shrink-0 short:px-2 short:py-1">
                    <div className="text-[10px] font-bold uppercase tracking-wide text-ink-950/55">Next championship</div>
                    <div className="font-display text-4xl leading-[0.9] sm:text-3xl short:text-lg">{champ.label}</div>
                    <div className="mt-1 text-xs font-bold text-ink-950/65 sm:mt-0.5 short:mt-0 short:text-[10px]">
                      Week {champ.week} · {champ.weeksAway === 0 ? 'This week' : `In ${champ.weeksAway} week${champ.weeksAway === 1 ? '' : 's'}`}
                    </div>
                    <div className="mt-0.5 text-[11px] font-bold text-ink-950/60 short:hidden">
                      {nextChange.label} in {nextChange.weeksAway} week{nextChange.weeksAway === 1 ? '' : 's'} (W{nextChange.week})
                    </div>
                    <button
                      type="button"
                      onClick={() => openModal('schedule')}
                      className="mt-1.5 inline-flex items-center gap-1 rounded-md short:mt-1 short:px-1.5 short:py-0.5 short:text-[9px] border-2 border-ink-950/25 bg-ink-950 px-2 py-1 font-pixel text-[10px] font-bold uppercase tracking-wide text-chalk transition-colors hover:bg-ink-800 active:translate-y-[1px]"
                      data-testid="hub-schedule-button"
                    >
                      <Icon name="calendar" className="h-3.5 w-3.5 text-cyan" /> Full Schedule
                    </button>
                  </div>
                </div>

                {olympicWeeks <= 12 && (
                  <div className="mt-2.5 inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-ink-950/70 short:mt-1 short:text-[10px]">
                    <Icon name="medal" className="h-4 w-4" /> Olympics Y{nextOlympics} · {olympicWeeks} week{olympicWeeks === 1 ? '' : 's'} away
                  </div>
                )}

                {pendingFinal && (
                  <div className="mt-3.5 flex flex-wrap items-center justify-between gap-3 rounded-xl border-2 border-ink-950 bg-gold px-3.5 py-3 text-ink-950 short:mt-1.5 short:gap-1.5 short:px-2 short:py-1.5">
                    <div className="min-w-0">
                      <div className="font-pixel text-xs font-bold uppercase tracking-wide">Olympic medal final unlocked</div>
                      <div className="font-display text-2xl leading-tight short:text-base">{EVENTS[pendingFinal.eventId].name} · Olympic Games</div>
                      <p className="text-xs font-semibold text-ink-950/70 short:hidden">Run the final this week or the chance slips away when you advance the week.</p>
                    </div>
                    <button type="button" className="btn-primary !py-3 short:!py-1.5 short:!text-[11px]" onClick={handleRunFinalNow}>
                      <Icon name="play" className="h-4 w-4" /> Run Olympic Final
                    </button>
                  </div>
                )}

                <div className="mt-3 grid grid-cols-[minmax(0,1fr)_auto] items-stretch gap-2 sm:mt-4 sm:grid-cols-[minmax(0,1.15fr)_auto_auto] sm:gap-2.5 short:mt-2 short:grid-cols-[minmax(0,1fr)_auto] short:gap-1.5">
                  {defaultRace?.meet && defaultRace.ok ? (
                    <button
                      type="button"
                      className="btn-lime !px-3 !py-2.5 !text-xs sm:!px-5 sm:!py-4 sm:!text-lg short:!px-2 short:!py-2 short:!text-xs"
                      title={`Start ${defaultRace.meet.name}`}
                      onClick={() => startMeet(defaultRace.meet!)}
                    >
                      <Icon name="play" className="h-4 w-4 sm:h-5 sm:w-5 short:h-4 short:w-4" /> Quick Race · {EVENTS[defaultRace.meet.eventId].shortName}
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="btn-lime !px-3 !py-2.5 !text-xs sm:!px-5 sm:!py-4 sm:!text-lg short:!px-2 short:!py-2 short:!text-xs"
                      onClick={() => navigate('globe')}
                    >
                      <Icon name="flag" className="h-4 w-4 sm:h-5 sm:w-5 short:h-4 short:w-4" /> Choose a Race
                    </button>
                  )}
                  <button
                    type="button"
                    className="btn-ghost h-10 w-10 self-center !p-0 sm:h-12 sm:w-12 short:h-8 short:w-8"
                    onClick={() => navigate('globe')}
                    aria-label="World Tour Globe"
                    title="World Tour Globe"
                  >
                    <Icon name="globe" className="h-5 w-5 short:h-4 short:w-4" />
                  </button>
                  <button
                    type="button"
                    className="btn-primary col-span-2 !px-3 !py-2.5 !text-xs sm:col-span-1 sm:!px-5 sm:!py-4 sm:!text-sm short:col-span-2 short:!px-2 short:!py-1.5 short:!text-[11px]"
                    onClick={handleAdvance}
                  >
                    Advance Week <Icon name="chevronRight" className="h-4 w-4" />
                  </button>
                </div>
                <div className="mt-2.5 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-xs text-ink-950/65 short:mt-1.5 short:text-[10px]">
                  <span>
                    <span className="font-bold text-ink-950">
                      {meets.length} meet{meets.length === 1 ? '' : 's'}
                    </span>{' '}
                    this week · {enterable} open
                  </span>
                  {defaultRace && !defaultRace.ok && defaultRace.reason ? <span>{defaultRace.reason}</span> : null}
                </div>
              </div>
            </section>
        </div>
        </div>

        <div className="mt-3 flex min-w-0 flex-col gap-3 sm:mt-4 sm:gap-4 short:mt-0 short:min-h-0 short:gap-1.5 short:overflow-y-auto">
          {/* Phone tabs: Goals and Training share the right-hand pane. */}
          <div className="hidden shrink-0 gap-1 short:flex" role="tablist" aria-label="Home sections">
            {(
              [
                { id: 'goals', label: 'Goals', icon: 'gift' as IconName, badge: readyGoals + dailyGoals.filter((g) => g.done && !g.claimed).length },
                { id: 'training', label: 'Training', icon: 'zap' as IconName, badge: 0 },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={phoneTab === t.id}
                onClick={() => setPhoneTab(t.id)}
                className={`relative flex flex-1 items-center justify-center gap-1.5 border-2 px-2 py-1 font-pixel text-[11px] font-bold uppercase tracking-wide shadow-[0_2px_0_#030212] ${
                  phoneTab === t.id ? 'border-ink-950 bg-gold text-ink-950' : 'border-ink-600 bg-ink-800 text-chalk'
                }`}
              >
                <Icon name={t.icon} className="h-3.5 w-3.5" /> {t.label}
                {t.id === 'training' && (
                  <span className={phoneTab === t.id ? 'text-ink-950/60' : 'text-chalk/50'}>
                    {career.weekly.usedActions.length}/{WEEKLY_ACTIONS.length}
                  </span>
                )}
                {t.badge > 0 && (
                  <span className="grid h-4 min-w-4 place-items-center bg-lime px-1 text-[9px] leading-none text-ink-950">{t.badge}</span>
                )}
              </button>
            ))}
          </div>
          {/* Weekly goals + momentum streak */}
            <section className={`panel p-4 sm:p-5 short:p-2 ${phoneTab === 'goals' ? '' : 'short:hidden'}`}>
              <div className="flex flex-wrap items-end justify-between gap-2">
                <h2 className="h-display text-3xl sm:text-4xl short:text-lg">Weekly Goals</h2>
                <div className="flex flex-wrap items-center gap-2">
                  {readyGoals > 0 && (
                    <span className="inline-flex items-center gap-1 rounded-md bg-lime px-2 py-0.5 text-[11px] font-bold uppercase tracking-wide text-ink-950">
                      <Icon name="gift" className="h-3.5 w-3.5" /> {readyGoals} reward{readyGoals === 1 ? '' : 's'} ready
                    </span>
                  )}
                  <span className="text-xs font-bold uppercase tracking-wide text-chalk/60">
                    {claimedGoals}/{missions.length} claimed
                  </span>
                </div>
              </div>

              <div className="stagger mt-3 grid gap-2.5 sm:grid-cols-3 short:mt-1.5 short:gap-1.5">
                {missions.map((m) => (
                  <div
                    key={m.id}
                    className={`flex flex-col rounded-xl border-2 p-3 short:p-1.5 ${
                      m.claimed
                        ? 'border-ink-800 bg-ink-900/50 opacity-70'
                        : m.done
                          ? 'border-gold/70 bg-gold/[0.08]'
                          : 'border-ink-700 bg-ink-900'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <span
                        className="grid h-8 w-8 shrink-0 short:h-6 short:w-6 place-items-center rounded-lg border-2"
                        style={{ background: `${m.color}1F`, borderColor: `${m.color}66`, color: m.color }}
                      >
                        <Icon name={m.icon as IconName} className="h-4 w-4" />
                      </span>
                      <div className="min-w-0">
                        <div className="truncate font-display text-xl leading-none tracking-wide short:text-sm">{m.name}</div>
                        <div className="mt-0.5 truncate text-[10px] font-bold uppercase tracking-wide text-chalk/55 short:text-[8px]">{m.detail}</div>
                      </div>
                    </div>
                    <p className="mt-2 flex-1 text-xs leading-snug text-chalk/60 short:hidden">{m.blurb}</p>
                    <div className="meter mt-2 h-2 short:mt-1 short:h-1.5">
                      <span
                        style={{
                          width: `${m.target > 0 ? Math.min(100, (m.progress / m.target) * 100) : 0}%`,
                          background: m.done ? '#C6F135' : m.color,
                        }}
                      />
                    </div>
                    <div className="mt-2 flex flex-wrap items-center gap-1 text-[11px] font-bold short:mt-1">
                      <span className="chip bg-cyan/15 text-cyan">+{m.xp} XP</span>
                      <span className="chip bg-gold/20 text-gold">+{formatMoney(m.money)}</span>
                    </div>
                    {m.claimed ? (
                      <div className="mt-2 flex items-center justify-center gap-1 rounded-lg border-2 border-turf/40 bg-turf/10 py-1.5 text-[11px] short:mt-1 short:py-0.5 short:text-[9px] font-bold uppercase tracking-wide text-lime">
                        <Icon name="check" className="h-3.5 w-3.5" /> Claimed
                      </div>
                    ) : m.done ? (
                      <button type="button" onClick={() => handleClaim(m.id)} className="btn-lime mt-2 !py-1.5 !text-xs short:mt-1 short:!py-1 short:!text-[10px]">
                        <Icon name="gift" className="h-3.5 w-3.5" /> Claim reward
                      </button>
                    ) : (
                      <div className="mt-2 rounded-lg border-2 border-dashed border-ink-700 py-1.5 text-center text-[11px] short:mt-1 short:py-0.5 short:text-[9px] font-bold uppercase tracking-wide text-chalk/60">
                        In progress
                      </div>
                    )}
                  </div>
                ))}
              </div>

              <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1.5 rounded-xl border-2 border-ink-700 bg-ink-900 px-3 py-2.5 short:mt-1.5 short:gap-x-2 short:px-2 short:py-1">
                <span className="flex items-center gap-1.5 font-pixel text-sm font-bold uppercase tracking-wide text-gold short:text-[10px]">
                  <Icon name="zap" className="h-4 w-4 short:h-3 short:w-3" /> Momentum
                </span>
                {momentumWeeks > 0 ? (
                  <span className="text-xs text-chalk/75 short:text-[10px]">
                    <span className="font-display text-xl leading-none text-gold">×{momentumWeeks}</span> week streak ·{' '}
                    <span className="font-bold text-lime">+{streakPct}% race XP</span>
                  </span>
                ) : (
                  <span className="text-xs text-chalk/65 short:text-[10px]">Race this week to start a streak.</span>
                )}
                <span className="ml-auto text-[11px] font-bold text-chalk/60 short:text-[9px]">
                  {nextStreak
                    ? `Next streak bonus at ${nextStreak.weeks} weeks: ${formatMoney(nextStreakMoney)}`
                    : 'All streak bonuses unlocked'}
                  {momentumBest > 0 ? ` · Best ×${momentumBest}` : ''}
                </span>
              </div>
            </section>

          {/* Daily goals + streak */}
            <section className={`panel p-4 sm:p-5 short:p-2 ${phoneTab === 'goals' ? '' : 'short:hidden'}`} data-testid="daily-goals">
              <div className="flex flex-wrap items-end justify-between gap-2">
                <h2 className="h-display text-3xl sm:text-4xl short:text-lg">Daily Goals</h2>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1 rounded-md border-2 border-gold/40 bg-gold/10 px-2.5 py-1 font-display text-lg leading-none text-gold short:px-1.5 short:py-0.5 short:text-xs">
                    <Icon name="zap" className="h-4 w-4" /> {dailyInfo.streak}-day streak
                  </span>
                  <span className="text-xs font-bold text-chalk/60 short:text-[9px]">
                    Best {dailyInfo.best}
                    {dailyInfo.next
                      ? ` · ${dailyInfo.next.days}-day reward: ${formatMoney(dailyInfo.next.money)} + ${dailyInfo.next.xp} XP`
                      : ' · all milestones reached'}
                  </span>
                </div>
              </div>
              <div className="stagger mt-3 grid gap-2.5 sm:grid-cols-2 short:mt-1.5 short:gap-1.5">
                {dailyGoals.map((g) => (
                  <div
                    key={g.id}
                    className={`flex flex-col rounded-xl border-2 p-3 short:p-1.5 ${
                      g.claimed
                        ? 'border-ink-800 bg-ink-900/50 opacity-70'
                        : g.done
                          ? 'border-gold/70 bg-gold/[0.08]'
                          : 'border-ink-700 bg-ink-900'
                    }`}
                  >
                    <div className="flex items-start gap-2.5">
                      <span
                        className="grid h-9 w-9 shrink-0 short:h-6 short:w-6 place-items-center rounded-lg border-2"
                        style={{ background: `${g.color}1F`, borderColor: `${g.color}66`, color: g.color }}
                      >
                        <Icon name={g.icon as IconName} className="h-4 w-4" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="font-display text-xl leading-none tracking-wide short:text-sm">{g.name}</div>
                        <p className="mt-1 text-xs leading-snug text-chalk/60 short:mt-0 short:truncate short:text-[10px]">{g.blurb}</p>
                      </div>
                      <span className="shrink-0 text-right text-xs font-bold num text-chalk/70">
                        {g.progress}/{g.target}
                      </span>
                    </div>
                    <div className="meter mt-2 h-2 short:mt-1 short:h-1.5">
                      <span
                        style={{
                          width: `${Math.min(100, (g.progress / Math.max(1, g.target)) * 100)}%`,
                          background: g.done ? '#C6F135' : g.color,
                        }}
                      />
                    </div>
                    <div className="mt-2 flex flex-wrap items-center justify-between gap-2 short:mt-1">
                      <div className="flex flex-wrap gap-1 text-[11px] font-bold">
                        <span className="chip bg-cyan/15 text-cyan">+{g.xp} XP</span>
                        <span className="chip bg-gold/20 text-gold">+{formatMoney(g.money)}</span>
                      </div>
                      {g.claimed ? (
                        <span className="inline-flex items-center gap-1 rounded-lg border-2 border-turf/40 bg-turf/10 px-2.5 py-1 text-[11px] short:px-1.5 short:py-0 short:text-[9px] font-bold uppercase tracking-wide text-lime">
                          <Icon name="check" className="h-3.5 w-3.5" /> Claimed
                        </span>
                      ) : g.done ? (
                        <button
                          type="button"
                          className="btn-lime !px-3.5 !py-1.5 !text-xs short:!px-2 short:!py-0.5 short:!text-[10px]"
                          onClick={() => handleDailyClaim(g.id)}
                          data-testid={`claim-daily-${g.id}`}
                        >
                          <Icon name="gift" className="h-3.5 w-3.5" /> Claim
                        </button>
                      ) : (
                        <span className="text-[11px] font-bold uppercase tracking-wide text-chalk/50 short:text-[9px]">In progress</span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </section>

          {/* Weekly training */}
            <section className={`panel p-4 sm:p-5 short:p-2 ${phoneTab === 'training' ? '' : 'short:hidden'}`}>
              <div className="flex flex-wrap items-end justify-between gap-2 short:hidden">
                <div>
                  <h2 className="h-display text-3xl sm:text-4xl">Weekly Training</h2>
                </div>
                <span className="font-display text-3xl leading-none text-gold">
                  {career.weekly.usedActions.length}
                  <span className="text-chalk/60">/{WEEKLY_ACTIONS.length}</span>
                </span>
              </div>
              {/* Phone: one training group at a time. */}
              <div className="hidden gap-1 short:flex" role="tablist" aria-label="Training groups">
                {ACTION_GROUPS.map((group) => {
                  const count = WEEKLY_ACTIONS.filter((a) => (a.group ?? 'TRAIN') === group.id).length;
                  const used = WEEKLY_ACTIONS.filter((a) => (a.group ?? 'TRAIN') === group.id && career.weekly.usedActions.includes(a.id)).length;
                  const on = phoneGroup === group.id;
                  return (
                    <button
                      key={group.id}
                      type="button"
                      role="tab"
                      aria-selected={on}
                      onClick={() => setPhoneGroup(group.id)}
                      className={`flex flex-1 items-center justify-center gap-1 border-2 px-1.5 py-1 font-pixel text-[10px] font-bold uppercase tracking-wide ${
                        on ? 'border-ink-950 bg-chalk text-ink-950' : 'border-ink-700 bg-ink-900 text-chalk/75'
                      }`}
                    >
                      <span className="h-2 w-2" style={{ background: group.color }} />
                      {group.label}
                      <span className={on ? 'text-ink-950/55' : 'text-chalk/45'}>
                        {used}/{count}
                      </span>
                    </button>
                  );
                })}
              </div>
              <div className="mt-4 flex flex-col gap-4 short:mt-1.5 short:gap-0">
                {ACTION_GROUPS.map((group) => {
                  const actions = WEEKLY_ACTIONS.filter((a) => (a.group ?? 'TRAIN') === group.id);
                  if (actions.length === 0) return null;
                  return (
                    <div key={group.id} className={phoneGroup === group.id ? '' : 'short:hidden'}>
                      <div className="mb-2 flex flex-wrap items-baseline gap-x-2 gap-y-0.5 short:hidden">
                        <span className="h-2.5 w-2.5 rounded-sm" style={{ background: group.color }} />
                        <h3 className="font-pixel text-base font-bold uppercase tracking-wide text-chalk/85 sm:text-lg">{group.label}</h3>
                      </div>
                      <div className="stagger grid gap-2.5 sm:grid-cols-2 short:grid-cols-3 short:gap-1.5">
                        {actions.map((a) => {
                          const reason = actionDisabledReason(a, career);
                          const used = career.weekly.usedActions.includes(a.id);
                          const coachRank = RANKS[career.rank];
                          const gain = statGainText(a);
                          let moneyText: string | null = null;
                          if (a.id === 'workShift') moneyText = `+${formatMoney(coachRank.jobPay)}`;
                          else if (a.moneyCost > 0) moneyText = `−${formatMoney(a.moneyCost)}`;
                          return (
                            <button
                              key={a.id}
                              type="button"
                              disabled={!!reason}
                              onClick={() => handleAction(a.id)}
                              title={a.blurb}
                              className={`flex items-start gap-3 rounded-xl border-2 p-3 text-left short:gap-1.5 short:p-1.5 transition-[background-color,border-color,transform] duration-100 ${
                                used
                                  ? 'border-turf/50 bg-turf/10 opacity-75'
                                  : reason
                                    ? 'border-ink-700 bg-ink-900/40 opacity-50'
                                    : 'border-ink-700 bg-ink-900 hover:border-ink-500 hover:bg-ink-800 active:translate-y-[2px]'
                              }`}
                            >
                              <span
                                className="grid h-11 w-11 shrink-0 place-items-center rounded-lg border-2 short:h-7 short:w-7"
                                style={{ background: `${a.color}1F`, borderColor: used ? '#4FBF83' : `${a.color}66`, color: a.color }}
                              >
                                <Icon name={used ? 'check' : ACTION_ICONS[a.id]} className="h-5 w-5 short:h-3.5 short:w-3.5" />
                              </span>
                              <span className="min-w-0 flex-1">
                                <span className="flex flex-wrap items-baseline justify-between gap-x-2 short:block">
                                  <span className="font-display text-2xl leading-none tracking-wide short:truncate short:text-sm">{a.name}</span>
                                  <span className="text-[10px] font-bold uppercase tracking-wide text-chalk/60 short:hidden">{a.focus}</span>
                                </span>
                                <span className="mt-1 block text-[13px] leading-snug text-chalk/60 short:hidden">{a.blurb}</span>
                                <span className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs font-bold short:mt-0.5 short:gap-x-1.5 short:gap-y-0 short:text-[9px] short:leading-tight">
                                  <span className={a.energyCost > 0 ? 'text-flame-400' : 'text-lime'}>
                                    {a.energyCost > 0 ? `−${a.energyCost}` : `+${-a.energyCost}`} energy
                                  </span>
                                  <span className={a.strain > 0 ? 'text-gold' : 'text-cyan'}>
                                    {a.strain > 0 ? '+' : ''}
                                    {a.strain} strain
                                  </span>
                                  <span className="text-cyan">+{a.xp} XP</span>
                                  {gain && <span className="text-lime">{gain}</span>}
                                  {moneyText && <span className="text-lime">{moneyText}</span>}
                                  {reason && <span className="text-chalk/60">{reason}</span>}
                                </span>
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
                          </section>
        </div>
      </main>
    </div>
  );
}
