import { useEffect, useMemo } from 'react';
import type { ActionGroup, ActionId, WeeklyActionDef } from '../types';
import { RANKS, RANK_ORDER } from '../data/ranks';
import { EVENTS } from '../data/events';
import { WEEKLY_ACTIONS, COACH_MAP } from '../data/coaches';
import { SPONSOR_MAP } from '../data/sponsors';
import { LIFE_ACTIVITIES, normalizeLife } from '../data/life';
import { momentumMilestoneMoney, momentumPercent, nextMomentumMilestone, weeklyMissionsFor } from '../data/missions';
import { dailyGoalsView, dailyStreakInfo } from '../data/daily';
import { rivalChapter } from '../data/rivalry';
import { useGameStore } from '../store/useGameStore';
import { useUiStore } from '../store/useUiStore';
import { audioEngine } from '../audio/AudioEngine';
import {
  SEASON_META,
  buildOlympicFinalMeet,
  canEnterMeet,
  defaultMeetFor,
  generateWeekMeets,
  nextChampionshipInfo,
  nextOlympicYear,
  nextSeasonChangeInfo,
  olympicCountdownWeeks,
  phaseLabelForWeek,
  seasonForWeek,
} from '../simulation/calendarEngine';
import { HOF_THRESHOLD, effectiveStats, hofSummary, promotionStatus } from '../simulation/progress';
import { injuryBlurb, maxEnergyFor, strainStatus } from '../simulation/injuryEngine';
import { STAT_KEYS, STAT_META } from '../simulation/racePhysics';
import { buildRaceSetup } from '../simulation/raceSetup';
import { ARCHETYPE_META } from '../simulation/aiBots';
import { useSettingsStore } from '../store/useSettingsStore';
import { Flag } from './Flag';
import { GameHeader } from './GameHeader';
import { startMeet } from './startMeet';
import { Icon, type IconName } from './Icon';
import { formatMoney, formatTime, formatXp, ordinal, placementLabel } from '../utils/format';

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

const ACTION_GROUPS: { id: ActionGroup; label: string; blurb: string; color: string }[] = [
  { id: 'TRAIN', label: 'Run & Strength', blurb: 'Hard sessions that build race fitness.', color: '#46D4F5' },
  { id: 'RECOVER', label: 'Recovery & Body', blurb: 'Bring strain down and get fresh for race day.', color: '#3FB57C' },
  { id: 'LIFE', label: 'Life & Career', blurb: 'School, paychecks and the mental game.', color: '#FFC53D' },
];

function statGainText(a: WeeklyActionDef): string | null {
  if (!a.statGain) return null;
  const parts = (Object.keys(a.statGain) as (keyof typeof a.statGain)[])
    .filter((k) => (a.statGain?.[k] ?? 0) > 0)
    .map((k) => `+${a.statGain?.[k]} ${STAT_META[k].short}`);
  return parts.length ? parts.join(' · ') : null;
}

const NEWS_COLOR: Record<string, string> = {
  gold: '#FFC53D',
  good: '#C6F135',
  warn: '#E8552F',
  info: '#46D4F5',
};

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
  const life = normalizeLife(career.life);
  const rank = RANKS[career.rank];
  const season = seasonForWeek(career.week);
  const seasonMeta = SEASON_META[season];
  const phaseLabel = phaseLabelForWeek(career.week);
  const promo = promotionStatus(career);
  const hof = hofSummary(career);
  const eff = effectiveStats(career.stats, career.gear);
  const strain = strainStatus(career.strain);
  const maxEnergy = maxEnergyFor(career);
  const coach = COACH_MAP[career.coachId] ?? COACH_MAP.volunteer;
  const enterable = meets.filter((m) => canEnterMeet(career, m).ok).length;
  const champ = nextChampionshipInfo(career);
  const nextChange = nextSeasonChangeInfo(career);
  const olympicWeeks = olympicCountdownWeeks(career);
  const nextOlympics = nextOlympicYear(career.year);
  const sponsor = career.sponsor ? SPONSOR_MAP[career.sponsor.id] : null;
  const rival = career.rivals[0] ?? null;
  const hofPct = Math.min(100, Math.round((hof.score / HOF_THRESHOLD) * 100));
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
  const checksLeft = promo.checks.filter((c) => !c.done).length;
  const missingCheck = promo.checks.find((c) => !c.done) ?? null;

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
    <div className="min-h-screen bg-ink-950">
      <GameHeader active="hub" />

      <main className="mx-auto max-w-6xl px-3 py-4 sm:px-5 sm:py-6">
        {/* Scoreboard: athlete, condition, wallet */}
        <section className="overflow-hidden rounded-2xl border-2 border-ink-700 bg-ink-850 shadow-[0_5px_0_rgba(2,6,14,0.55)]">
          <div className="flex h-2.5" aria-hidden="true">
            <span className="flex-1" style={{ background: profile.colorPrimary }} />
            <span className="w-1/3" style={{ background: profile.colorSecondary }} />
          </div>
          <div className="grid gap-4 p-4 sm:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)_minmax(0,auto)] sm:items-center sm:gap-6 sm:p-5">
            <div className="flex min-w-0 items-center gap-3.5">
              <span className="grid h-14 w-14 shrink-0 place-items-center rounded-xl border-2 border-ink-600 bg-ink-900">
                <Flag code={profile.countryCode} className="h-7 w-10" />
              </span>
              <div className="min-w-0">
                <div className="truncate font-display text-[2.1rem] leading-[0.9]">{profile.name}</div>
                <div className="truncate text-sm text-chalk/60">{profile.school}</div>
                <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span className="rounded-md px-2 py-0.5 font-pixel text-xs font-bold uppercase tracking-wide text-ink-950" style={{ background: rank.color }}>
                    {rank.name}
                  </span>
                  <span className="text-xs font-bold text-chalk/55">Age {career.age} · Bib #{profile.bibNumber}</span>
                </div>
              </div>
            </div>

            <div className="flex flex-col gap-2.5">
              <div>
                <div className="mb-1 flex items-baseline justify-between gap-2">
                  <span className="font-pixel text-sm font-bold uppercase tracking-wide text-chalk/65">Energy</span>
                  <span className="font-display text-2xl leading-none">
                    {Math.round(career.energy)}
                    <span className="text-base text-chalk/65"> / {maxEnergy}</span>
                  </span>
                </div>
                <div className="meter h-3.5">
                  <span
                    className={career.energy < 25 ? 'bg-flame' : career.energy < 55 ? 'bg-gold' : 'bg-lime'}
                    style={{ width: `${Math.min(100, (career.energy / maxEnergy) * 100)}%` }}
                  />
                </div>
              </div>
              <div>
                <div className="mb-1 flex items-baseline justify-between gap-2">
                  <span className="font-pixel text-sm font-bold uppercase tracking-wide text-chalk/65">Strain</span>
                  <span className="font-pixel text-sm font-bold" style={{ color: strain.color }}>
                    {Math.round(career.strain)} · {strain.label}
                  </span>
                </div>
                <div className="meter h-3.5">
                  <span style={{ width: `${Math.min(100, career.strain)}%`, background: strain.color }} />
                </div>
              </div>
              {rank.student && (
                <div
                  className={`text-xs font-bold ${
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

            <div className="grid grid-cols-3 gap-2 sm:w-[17rem]">
              <div className="rounded-lg border-2 border-ink-700 bg-ink-900 px-2.5 py-1.5">
                <div className="text-[10px] font-bold uppercase tracking-wide text-chalk/65">Cash</div>
                <div className="font-display text-xl leading-none text-gold">{formatMoney(career.money)}</div>
              </div>
              <div className="rounded-lg border-2 border-ink-700 bg-ink-900 px-2.5 py-1.5">
                <div className="text-[10px] font-bold uppercase tracking-wide text-chalk/65">XP</div>
                <div className="font-display text-xl leading-none text-cyan">{formatXp(career.xp)}</div>
              </div>
              <div className="rounded-lg border-2 border-ink-700 bg-ink-900 px-2.5 py-1.5">
                <div className="text-[10px] font-bold uppercase tracking-wide text-chalk/65">HoF</div>
                <div className="font-display text-xl leading-none">
                  {hof.score}
                  <span className="text-sm text-chalk/60">/{HOF_THRESHOLD}</span>
                </div>
              </div>
            </div>
          </div>

          {career.activeInjury && (
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 border-t-2 border-berry/40 bg-berry/10 px-4 py-2.5 text-xs text-chalk/75 sm:px-5">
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

        <div className="mt-4 grid gap-4 lg:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)] lg:items-start">
          {/* LEFT COLUMN: this week, training, recent races */}
          <div className="flex min-w-0 flex-col gap-4">
            <section className="rounded-2xl border-2 border-ink-950 bg-chalk text-ink-950 shadow-[0_5px_0_rgba(2,6,14,0.55)]">
              <div className="p-4 sm:p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className="rounded-md px-2 py-0.5 font-pixel text-xs font-bold uppercase tracking-wide text-ink-950"
                        style={{ background: seasonMeta.color }}
                      >
                        {seasonMeta.label}
                      </span>
                      {career.weekly.raced && (
                        <span className="inline-flex items-center gap-1 rounded-md bg-turf/15 px-2 py-0.5 text-xs font-bold uppercase tracking-wide text-turf-dark">
                          <Icon name="check" className="h-3.5 w-3.5" /> Raced this week
                        </span>
                      )}
                      {momentumWeeks > 0 && (
                        <span className="inline-flex items-center gap-1 rounded-md bg-ink-950 px-2 py-0.5 text-xs font-bold uppercase tracking-wide text-gold">
                          <Icon name="zap" className="h-3.5 w-3.5" /> Streak ×{momentumWeeks}
                        </span>
                      )}
                      {!promo.isMax && promo.nextRank && checksLeft === 1 && missingCheck && (
                        <span
                          title={`Still to do: ${missingCheck.label} (${missingCheck.value})`}
                          className="inline-flex items-center gap-1 rounded-md bg-lime px-2 py-0.5 text-xs font-bold uppercase tracking-wide text-ink-950"
                        >
                          <Icon name="trend" className="h-3.5 w-3.5" /> 1 check to {RANKS[promo.nextRank].short}
                        </span>
                      )}
                    </div>
                    <div className="mt-2 font-pixel text-sm font-bold uppercase tracking-wide text-ink-950/60">
                      Year {career.year} · Week {career.week}
                    </div>
                    <h1 className="h-display mt-0.5 text-5xl text-ink-950 sm:text-6xl">{phaseLabel}</h1>
                  </div>
                  <div className="rounded-xl border-2 border-ink-950/15 bg-ink-950/[0.06] px-3 py-2">
                    <div className="text-[10px] font-bold uppercase tracking-wide text-ink-950/55">Next championship</div>
                    <div className="font-pixel text-base font-bold leading-tight">{champ.label}</div>
                    <div className="text-xs font-bold text-ink-950/65">
                      Week {champ.week} · {champ.weeksAway === 0 ? 'This week' : `In ${champ.weeksAway} week${champ.weeksAway === 1 ? '' : 's'}`}
                    </div>
                    <div className="mt-1 text-[11px] font-bold text-ink-950/60">
                      {nextChange.label} in {nextChange.weeksAway} week{nextChange.weeksAway === 1 ? '' : 's'} (W{nextChange.week})
                    </div>
                    <button
                      type="button"
                      onClick={() => openModal('schedule')}
                      className="mt-1.5 inline-flex items-center gap-1 rounded-md border-2 border-ink-950/25 bg-ink-950 px-2 py-1 font-pixel text-[10px] font-bold uppercase tracking-wide text-chalk transition-colors hover:bg-ink-800 active:translate-y-[1px]"
                      data-testid="hub-schedule-button"
                    >
                      <Icon name="calendar" className="h-3.5 w-3.5 text-cyan" /> Full Schedule
                    </button>
                  </div>
                </div>

                {olympicWeeks <= 12 && (
                  <div className="mt-2.5 inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-ink-950/70">
                    <Icon name="medal" className="h-4 w-4" /> Olympics Y{nextOlympics} · {olympicWeeks} week{olympicWeeks === 1 ? '' : 's'} away
                  </div>
                )}

                {pendingFinal && (
                  <div className="mt-3.5 flex flex-wrap items-center justify-between gap-3 rounded-xl border-2 border-ink-950 bg-gold px-3.5 py-3 text-ink-950">
                    <div className="min-w-0">
                      <div className="font-pixel text-xs font-bold uppercase tracking-wide">Olympic medal final unlocked</div>
                      <div className="font-display text-2xl leading-tight">{EVENTS[pendingFinal.eventId].name} · Olympic Games</div>
                      <p className="text-xs font-semibold text-ink-950/70">Run the final this week or the chance slips away when you advance the week.</p>
                    </div>
                    <button type="button" className="btn-primary !py-3" onClick={handleRunFinalNow}>
                      <Icon name="play" className="h-4 w-4" /> Run Olympic Final
                    </button>
                  </div>
                )}

                <div className="mt-4 grid gap-2.5 sm:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)_auto]">
                  {defaultRace?.meet && defaultRace.ok ? (
                    <button
                      type="button"
                      className="btn-lime !py-4 !text-lg"
                      title={`Start ${defaultRace.meet.name}`}
                      onClick={() => startMeet(defaultRace.meet!)}
                    >
                      <Icon name="play" className="h-5 w-5" /> Quick Race · {EVENTS[defaultRace.meet.eventId].shortName}
                    </button>
                  ) : (
                    <button type="button" className="btn-lime !py-4 !text-lg" onClick={() => navigate('globe')}>
                      <Icon name="flag" className="h-5 w-5" /> Choose a Race
                    </button>
                  )}
                  <button type="button" className="btn-ghost !py-4" onClick={() => navigate('globe')}>
                    <Icon name="globe" className="h-5 w-5" /> World Tour Globe
                  </button>
                  <button type="button" className="btn-primary !py-4" onClick={handleAdvance}>
                    Advance Week <Icon name="chevronRight" className="h-4 w-4" />
                  </button>
                </div>
                <div className="mt-2.5 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-xs text-ink-950/65">
                  <span>
                    <span className="font-bold text-ink-950">
                      {meets.length} meet{meets.length === 1 ? '' : 's'}
                    </span>{' '}
                    this week · {enterable} open
                    {defaultRace?.meet && defaultRace.ok ? ` · Quick Race: ${defaultRace.meet.name}` : ''}
                  </span>
                  <span>
                    {defaultRace && !defaultRace.ok && defaultRace.reason
                      ? defaultRace.reason
                      : 'Advancing restores energy, recovers strain and clears weekly training.'}
                  </span>
                </div>
              </div>
            </section>

            {/* Weekly goals + momentum streak */}
            <section className="panel p-4 sm:p-5">
              <div className="flex flex-wrap items-end justify-between gap-2">
                <div>
                  <div className="font-pixel text-xs font-bold uppercase tracking-wide text-gold">This week's goals</div>
                  <h2 className="h-display text-3xl sm:text-4xl">Weekly Goals</h2>
                </div>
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

              <div className="mt-3 grid gap-2.5 sm:grid-cols-3">
                {missions.map((m) => (
                  <div
                    key={m.id}
                    className={`flex flex-col rounded-xl border-2 p-3 ${
                      m.claimed
                        ? 'border-ink-800 bg-ink-900/50 opacity-70'
                        : m.done
                          ? 'border-gold/70 bg-gold/[0.08]'
                          : 'border-ink-700 bg-ink-900'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <span
                        className="grid h-8 w-8 shrink-0 place-items-center rounded-lg border-2"
                        style={{ background: `${m.color}1F`, borderColor: `${m.color}66`, color: m.color }}
                      >
                        <Icon name={m.icon as IconName} className="h-4 w-4" />
                      </span>
                      <div className="min-w-0">
                        <div className="truncate font-display text-xl leading-none tracking-wide">{m.name}</div>
                        <div className="mt-0.5 text-[10px] font-bold uppercase tracking-wide text-chalk/55">{m.detail}</div>
                      </div>
                    </div>
                    <p className="mt-2 flex-1 text-xs leading-snug text-chalk/60">{m.blurb}</p>
                    <div className="meter mt-2 h-2">
                      <span
                        style={{
                          width: `${m.target > 0 ? Math.min(100, (m.progress / m.target) * 100) : 0}%`,
                          background: m.done ? '#C6F135' : m.color,
                        }}
                      />
                    </div>
                    <div className="mt-2 flex flex-wrap items-center gap-1 text-[11px] font-bold">
                      <span className="chip bg-cyan/15 text-cyan">+{m.xp} XP</span>
                      <span className="chip bg-gold/20 text-gold">+{formatMoney(m.money)}</span>
                    </div>
                    {m.claimed ? (
                      <div className="mt-2 flex items-center justify-center gap-1 rounded-lg border-2 border-turf/40 bg-turf/10 py-1.5 text-[11px] font-bold uppercase tracking-wide text-lime">
                        <Icon name="check" className="h-3.5 w-3.5" /> Claimed
                      </div>
                    ) : m.done ? (
                      <button type="button" onClick={() => handleClaim(m.id)} className="btn-lime mt-2 !py-1.5 !text-xs">
                        <Icon name="gift" className="h-3.5 w-3.5" /> Claim reward
                      </button>
                    ) : (
                      <div className="mt-2 rounded-lg border-2 border-dashed border-ink-700 py-1.5 text-center text-[11px] font-bold uppercase tracking-wide text-chalk/60">
                        In progress
                      </div>
                    )}
                  </div>
                ))}
              </div>

              <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1.5 rounded-xl border-2 border-ink-700 bg-ink-900 px-3 py-2.5">
                <span className="flex items-center gap-1.5 font-pixel text-sm font-bold uppercase tracking-wide text-gold">
                  <Icon name="zap" className="h-4 w-4" /> Momentum
                </span>
                {momentumWeeks > 0 ? (
                  <span className="text-xs text-chalk/75">
                    <span className="font-display text-xl leading-none text-gold">×{momentumWeeks}</span> week streak ·{' '}
                    <span className="font-bold text-lime">+{streakPct}% race XP</span>
                  </span>
                ) : (
                  <span className="text-xs text-chalk/65">Race this week to start a streak. Race every week for up to +20% XP.</span>
                )}
                <span className="ml-auto text-[11px] font-bold text-chalk/60">
                  {nextStreak
                    ? `Next streak bonus at ${nextStreak.weeks} weeks: ${formatMoney(nextStreakMoney)}`
                    : 'All streak bonuses unlocked'}
                  {momentumBest > 0 ? ` · Best ×${momentumBest}` : ''}
                </span>
              </div>
              <p className="mt-2 text-xs text-chalk/55">
                Goals reset every week. Finish one, then tap Claim reward for XP and cash. Skip a week without a race and the momentum streak resets.
              </p>
            </section>

            {/* Daily goals + streak */}
            <section className="panel p-4 sm:p-5" data-testid="daily-goals">
              <div className="flex flex-wrap items-end justify-between gap-2">
                <div>
                  <div className="font-pixel text-xs font-bold uppercase tracking-wide text-cyan">Today · resets at midnight</div>
                  <h2 className="h-display text-3xl sm:text-4xl">Daily Goals</h2>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1 rounded-md border-2 border-gold/40 bg-gold/10 px-2.5 py-1 font-display text-lg leading-none text-gold">
                    <Icon name="zap" className="h-4 w-4" /> {dailyInfo.streak}-day streak
                  </span>
                  <span className="text-xs font-bold text-chalk/60">
                    Best {dailyInfo.best}
                    {dailyInfo.next
                      ? ` · ${dailyInfo.next.days}-day reward: ${formatMoney(dailyInfo.next.money)} + ${dailyInfo.next.xp} XP`
                      : ' · all milestones reached'}
                  </span>
                </div>
              </div>
              <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
                {dailyGoals.map((g) => (
                  <div
                    key={g.id}
                    className={`flex flex-col rounded-xl border-2 p-3 ${
                      g.claimed
                        ? 'border-ink-800 bg-ink-900/50 opacity-70'
                        : g.done
                          ? 'border-gold/70 bg-gold/[0.08]'
                          : 'border-ink-700 bg-ink-900'
                    }`}
                  >
                    <div className="flex items-start gap-2.5">
                      <span
                        className="grid h-9 w-9 shrink-0 place-items-center rounded-lg border-2"
                        style={{ background: `${g.color}1F`, borderColor: `${g.color}66`, color: g.color }}
                      >
                        <Icon name={g.icon as IconName} className="h-4 w-4" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="font-display text-xl leading-none tracking-wide">{g.name}</div>
                        <p className="mt-1 text-xs leading-snug text-chalk/60">{g.blurb}</p>
                      </div>
                      <span className="shrink-0 text-right text-xs font-bold num text-chalk/70">
                        {g.progress}/{g.target}
                      </span>
                    </div>
                    <div className="meter mt-2 h-2">
                      <span
                        style={{
                          width: `${Math.min(100, (g.progress / Math.max(1, g.target)) * 100)}%`,
                          background: g.done ? '#C6F135' : g.color,
                        }}
                      />
                    </div>
                    <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap gap-1 text-[11px] font-bold">
                        <span className="chip bg-cyan/15 text-cyan">+{g.xp} XP</span>
                        <span className="chip bg-gold/20 text-gold">+{formatMoney(g.money)}</span>
                      </div>
                      {g.claimed ? (
                        <span className="inline-flex items-center gap-1 rounded-lg border-2 border-turf/40 bg-turf/10 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide text-lime">
                          <Icon name="check" className="h-3.5 w-3.5" /> Claimed
                        </span>
                      ) : g.done ? (
                        <button
                          type="button"
                          className="btn-lime !px-3.5 !py-1.5 !text-xs"
                          onClick={() => handleDailyClaim(g.id)}
                          data-testid={`claim-daily-${g.id}`}
                        >
                          <Icon name="gift" className="h-3.5 w-3.5" /> Claim
                        </button>
                      ) : (
                        <span className="text-[11px] font-bold uppercase tracking-wide text-chalk/50">In progress</span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
              <p className="mt-2 text-xs text-chalk/55">
                Daily goals use your real calendar day, not the career week. Claim both in one day to build the streak. Milestones
                pay bonus cash and XP at 3, 7, 14 and 30 days.
              </p>
            </section>

            {/* Weekly training */}
            <section className="panel p-4 sm:p-5">
              <div className="flex flex-wrap items-end justify-between gap-2">
                <div>
                  <h2 className="h-display text-3xl sm:text-4xl">Weekly Training</h2>
                  <p className="text-sm text-chalk/60">Pick each action once per week. Watch energy and strain.</p>
                </div>
                <span className="font-display text-3xl leading-none text-gold">
                  {career.weekly.usedActions.length}
                  <span className="text-chalk/60">/{WEEKLY_ACTIONS.length}</span>
                </span>
              </div>
              <div className="mt-4 flex flex-col gap-4">
                {ACTION_GROUPS.map((group) => {
                  const actions = WEEKLY_ACTIONS.filter((a) => (a.group ?? 'TRAIN') === group.id);
                  if (actions.length === 0) return null;
                  return (
                    <div key={group.id}>
                      <div className="mb-2 flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                        <span className="h-2.5 w-2.5 rounded-sm" style={{ background: group.color }} />
                        <h3 className="font-pixel text-base font-bold uppercase tracking-wide text-chalk/85 sm:text-lg">{group.label}</h3>
                        <span className="text-xs text-chalk/55">{group.blurb}</span>
                      </div>
                      <div className="grid gap-2.5 sm:grid-cols-2">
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
                              className={`flex items-start gap-3 rounded-xl border-2 p-3 text-left transition-[background-color,border-color,transform] duration-100 ${
                                used
                                  ? 'border-turf/50 bg-turf/10 opacity-75'
                                  : reason
                                    ? 'border-ink-700 bg-ink-900/40 opacity-50'
                                    : 'border-ink-700 bg-ink-900 hover:border-ink-500 hover:bg-ink-800 active:translate-y-[2px]'
                              }`}
                            >
                              <span
                                className="grid h-11 w-11 shrink-0 place-items-center rounded-lg border-2"
                                style={{ background: `${a.color}1F`, borderColor: used ? '#3FB57C' : `${a.color}66`, color: a.color }}
                              >
                                <Icon name={used ? 'check' : ACTION_ICONS[a.id]} className="h-5 w-5" />
                              </span>
                              <span className="min-w-0 flex-1">
                                <span className="flex flex-wrap items-baseline justify-between gap-x-2">
                                  <span className="font-display text-2xl leading-none tracking-wide">{a.name}</span>
                                  <span className="text-[10px] font-bold uppercase tracking-wide text-chalk/60">{a.focus}</span>
                                </span>
                                <span className="mt-1 block text-[13px] leading-snug text-chalk/60">{a.blurb}</span>
                                <span className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs font-bold">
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
              <div className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-chalk/65">
                <Icon name="heart" className="h-4 w-4 text-berry" />
                <span>More to do off the track? Date nights, getaways and big purchases live in</span>
                <button
                  type="button"
                  className="font-pixel text-sm font-bold uppercase tracking-wide text-gold hover:text-chalk"
                  onClick={() => navigate('life')}
                >
                  Life →
                </button>
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-chalk/65">
                <Icon name="users" className="h-4 w-4" />
                <span>
                  Coach <span className="font-bold text-chalk/80">{coach.name}</span> · +{Math.round(coach.xpBonus * 100)}% XP · −
                  {Math.round((1 - coach.strainFactor) * 100)}% strain
                </span>
                <button
                  type="button"
                  className="ml-auto font-pixel text-sm font-bold uppercase tracking-wide text-gold hover:text-chalk"
                  onClick={() => navigate('team')}
                >
                  Manage team →
                </button>
              </div>
            </section>

            {/* Recent races */}
            <section className="panel p-4 sm:p-5">
              <div className="flex flex-wrap items-end justify-between gap-2">
                <h2 className="h-display text-3xl sm:text-4xl">Recent Races</h2>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-bold uppercase tracking-wide text-chalk/60">
                    {career.careerRaces} career races · {career.careerWins} wins
                  </span>
                  <button type="button" className="btn-ghost !px-3 !py-1.5 !text-[11px]" onClick={() => navigate('stats')} data-testid="hub-stats-link">
                    <Icon name="trend" className="h-3.5 w-3.5" /> Career Stats
                  </button>
                </div>
              </div>
              {career.history.length === 0 ? (
                <div className="mt-3 rounded-xl border-2 border-dashed border-ink-600 p-5 text-center text-sm text-chalk/65">
                  No races yet. Open the globe and line up your first meet.
                </div>
              ) : (
                <div className="mt-3 flex flex-col gap-2">
                  {career.history.slice(0, 5).map((r) => (
                    <div key={r.id} className="flex items-center gap-3 rounded-lg border-2 border-ink-700 bg-ink-900 px-3 py-2">
                      <span
                        className={`grid h-9 w-9 shrink-0 place-items-center rounded-lg font-display text-xl leading-none ${
                          r.placement === 1 ? 'bg-gold text-ink-950' : r.placement <= 3 ? 'bg-flame text-white' : 'bg-ink-700 text-chalk/75'
                        }`}
                      >
                        {r.placement}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5 text-sm font-bold">
                          <span className="truncate">
                            {EVENTS[r.eventId].shortName} · {r.meetName}
                          </span>
                          {r.pr && <span className="rounded bg-lime px-1.5 py-0.5 text-[10px] font-black uppercase leading-none text-ink-950">PR</span>}
                          {r.worldRecord && <span className="rounded bg-gold px-1.5 py-0.5 text-[10px] font-black uppercase leading-none text-ink-950">WR</span>}
                          {r.championship && <span className="rounded bg-flame px-1.5 py-0.5 text-[10px] font-black uppercase leading-none text-white">Champ</span>}
                        </div>
                        <div className="text-xs text-chalk/65">
                          Y{r.year} W{r.week} · {placementLabel(r.placement)} of {r.fieldSize} · {r.label}
                        </div>
                      </div>
                      <div className="shrink-0 text-right">
                        <div className="num font-display text-2xl leading-none">{formatTime(r.time)}</div>
                        <div className="text-[11px] font-bold text-cyan">+{r.xp} XP</div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>

          {/* RIGHT COLUMN: runner, team, tour wire */}
          <div className="flex min-w-0 flex-col gap-4">
            <section className="panel p-4 sm:p-5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="h-display text-3xl">Runner</h2>
                <button type="button" className="font-pixel text-sm font-bold uppercase tracking-wide text-gold hover:text-chalk" onClick={() => navigate('train')}>
                  Train →
                </button>
              </div>
              <div className="mt-3 flex flex-col gap-1.5">
                {STAT_KEYS.map((k) => (
                  <div key={k} className="flex items-center gap-2.5">
                    <span className="w-9 shrink-0 font-pixel text-xs font-bold uppercase tracking-wide text-chalk/55">{STAT_META[k].short}</span>
                    <div className="meter h-2 flex-1">
                      <span style={{ width: `${Math.min(100, eff[k])}%`, background: STAT_META[k].color }} />
                    </div>
                    <span className="w-6 shrink-0 text-right font-display text-xl leading-none">{eff[k]}</span>
                  </div>
                ))}
              </div>

              <div className="mt-4 border-t-2 border-ink-800 pt-3">
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => navigate('ranks')}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      navigate('ranks');
                    }
                  }}
                  title="Open the full rank timeline"
                  className="group block w-full cursor-pointer rounded-xl text-left transition-colors hover:bg-ink-900/70 focus-visible:outline focus-visible:outline-2 focus-visible:outline-gold"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-[11px] font-bold uppercase tracking-wide text-chalk/65">Current rank</div>
                      <div className="font-display text-3xl leading-none" style={{ color: rank.color }}>
                        {rank.name}
                      </div>
                    </div>
                    <span className="font-display text-2xl leading-none text-chalk/35">
                      {rank.index + 1}/{RANK_ORDER.length}
                    </span>
                  </div>
                  <p className="mt-1 text-xs leading-snug text-chalk/55">{rank.blurb}</p>
                  <div className="mt-2.5 flex flex-col gap-1.5">
                    {promo.checks.map((c) => (
                      <div
                        key={c.key}
                        className={`flex items-center gap-2 rounded-lg border-2 px-2.5 py-1.5 text-xs ${
                          c.done ? 'border-turf/50 bg-turf/10' : 'border-ink-700 bg-ink-900/60'
                        }`}
                      >
                        <span className={`grid h-5 w-5 shrink-0 place-items-center rounded-md ${c.done ? 'bg-lime text-ink-950' : 'bg-ink-700 text-chalk/60'}`}>
                          <Icon name={c.done ? 'check' : 'lock'} className="h-3 w-3" />
                        </span>
                        <span className="flex-1 text-chalk/75">{c.label}</span>
                        <span className={`font-display text-lg leading-none ${c.done ? 'text-lime' : 'text-chalk/60'}`}>{c.value}</span>
                      </div>
                    ))}
                    {promo.isMax && (
                      <div className="rounded-lg border-2 border-gold/50 bg-gold/10 px-2.5 py-2 text-xs font-semibold text-gold">
                        Top of the ladder. Chase medals and records now.
                      </div>
                    )}
                  </div>
                  {!promo.isMax && promo.nextRank && (
                    <div className="mt-2.5 flex items-center justify-between gap-2 text-xs text-chalk/55">
                      <span>
                        Next: <span className="font-bold text-chalk/85">{RANKS[promo.nextRank].name}</span>
                      </span>
                      <span>{promo.eligible ? 'Criteria met' : `${promo.checks.filter((c) => c.done).length}/${promo.checks.length} checks`}</span>
                    </div>
                  )}
                  <div className="mt-2.5 flex items-center justify-between gap-2 rounded-lg border-2 border-ink-700 bg-ink-900 px-2.5 py-2 text-xs font-bold uppercase tracking-wide text-gold transition-colors group-hover:border-gold/60 group-hover:bg-gold/10">
                    <span className="flex items-center gap-1.5">
                      <Icon name="trend" className="h-3.5 w-3.5" /> View rank timeline
                    </span>
                    <span aria-hidden="true">→</span>
                  </div>
                </div>
              </div>

              <div className="mt-4 border-t-2 border-ink-800 pt-3">
                <div className="flex items-center justify-between gap-2 text-xs font-bold uppercase tracking-wide text-chalk/55">
                  <span className="flex items-center gap-1.5">
                    <Icon name="trophy" className="h-4 w-4 text-gold" /> Hall of Fame case
                  </span>
                  <span className="num text-chalk/80">
                    {hof.score}/{HOF_THRESHOLD}
                  </span>
                </div>
                <div className="meter mt-1.5 h-2.5">
                  <span className={hof.inducted ? 'bg-gold' : 'bg-cyan'} style={{ width: `${hofPct}%` }} />
                </div>
                <div className="mt-3 grid grid-cols-3 gap-2 text-center">
                  <div className="rounded-lg border-2 border-ink-700 bg-ink-900 py-1.5">
                    <div className="font-display text-2xl leading-none">{career.seasonRaces}</div>
                    <div className="text-[10px] font-bold uppercase tracking-wide text-chalk/60">Races</div>
                  </div>
                  <div className="rounded-lg border-2 border-ink-700 bg-ink-900 py-1.5">
                    <div className="font-display text-2xl leading-none text-gold">{career.seasonWins}</div>
                    <div className="text-[10px] font-bold uppercase tracking-wide text-chalk/60">Wins</div>
                  </div>
                  <div className="rounded-lg border-2 border-ink-700 bg-ink-900 py-1.5">
                    <div className="font-display text-2xl leading-none">{career.seasonPodiums}</div>
                    <div className="text-[10px] font-bold uppercase tracking-wide text-chalk/60">Podiums</div>
                  </div>
                </div>
                <div className="mt-2 text-xs text-chalk/65">
                  Season {career.year} · {formatXp(career.xp)} career XP · {ordinal(career.bestRankIndex + 1)} rank peak
                </div>
              </div>
            </section>

            <section className="panel p-4 sm:p-5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="h-display text-3xl">Life</h2>
                <button type="button" className="font-pixel text-sm font-bold uppercase tracking-wide text-gold hover:text-chalk" onClick={() => navigate('life')}>
                  Open Life →
                </button>
              </div>
              <div className="mt-3 grid grid-cols-2 gap-3">
                <div>
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="flex items-center gap-1 text-[11px] font-bold uppercase tracking-wide text-chalk/65">
                      <Icon name="heart" className="h-3.5 w-3.5 text-berry" /> Happiness
                    </span>
                    <span className="font-display text-2xl leading-none text-berry">{Math.round(life.happiness)}</span>
                  </div>
                  <div className="meter mt-1 h-2.5">
                    <span style={{ width: `${life.happiness}%`, background: '#E23D6D' }} />
                  </div>
                </div>
                <div>
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="flex items-center gap-1 text-[11px] font-bold uppercase tracking-wide text-chalk/65">
                      <Icon name="star" className="h-3.5 w-3.5 text-cyan" /> Fame
                    </span>
                    <span className="font-display text-2xl leading-none text-cyan">{Math.round(life.fame)}</span>
                  </div>
                  <div className="meter mt-1 h-2.5">
                    <span style={{ width: `${life.fame}%`, background: '#46D4F5' }} />
                  </div>
                </div>
              </div>
              <p className="mt-2 text-xs text-chalk/60">
                {life.owned.length} lifestyle item{life.owned.length === 1 ? '' : 's'} owned ·{' '}
                {LIFE_ACTIVITIES.filter((a) => !life.usedThisWeek.includes(a.id)).length} of {LIFE_ACTIVITIES.length} activities left this week.
              </p>
              <p className="mt-1 text-xs text-chalk/55">Date nights, family dinners, getaways, charity and big buys all shape your athlete's life.</p>
            </section>

            <section className="panel p-4 sm:p-5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="h-display text-3xl">Team</h2>
                <button type="button" className="font-pixel text-sm font-bold uppercase tracking-wide text-gold hover:text-chalk" onClick={() => navigate('team')}>
                  Open Team →
                </button>
              </div>
              <div className="mt-3 flex flex-col gap-3">
                <div>
                  <div className="text-[11px] font-bold uppercase tracking-wide text-chalk/60">Coach</div>
                  <div className="font-display text-xl leading-tight">{coach.name}</div>
                  <div className="text-xs text-chalk/55">
                    +{Math.round(coach.xpBonus * 100)}% XP · −{Math.round((1 - coach.strainFactor) * 100)}% strain
                  </div>
                </div>

                <div className="border-t-2 border-ink-800 pt-3">
                  <div className="text-[11px] font-bold uppercase tracking-wide text-chalk/60">Sponsor</div>
                  {sponsor && career.sponsor ? (
                    <>
                      <div className="mt-0.5 flex items-center gap-2">
                        <span className="h-3 w-3 rounded-sm" style={{ background: sponsor.color }} />
                        <span className="font-display text-xl leading-tight">{sponsor.name}</span>
                      </div>
                      <p className="text-xs text-chalk/55">{sponsor.objective.label}</p>
                      <div className="mt-1.5 flex items-center gap-2">
                        <div className="meter h-2.5 flex-1">
                          <span
                            style={{
                              width: `${Math.min(100, (career.sponsor.progress / sponsor.objective.count) * 100)}%`,
                              background: sponsor.color,
                            }}
                          />
                        </div>
                        <span className="font-display text-base leading-none">
                          {Math.min(career.sponsor.progress, sponsor.objective.count)}/{sponsor.objective.count}
                        </span>
                      </div>
                      <div className="mt-1 text-xs text-chalk/65">
                        Reward {formatMoney(sponsor.reward)} · +{formatXp(sponsor.rewardXp)}
                      </div>
                    </>
                  ) : (
                    <p className="mt-0.5 text-sm text-chalk/55">No sponsor yet. Sign a deal to earn bonuses and travel discounts.</p>
                  )}
                </div>

                <div className="border-t-2 border-ink-800 pt-3">
                  <div className="text-[11px] font-bold uppercase tracking-wide text-chalk/60">Rival</div>
                  {rival ? (
                    <div className="mt-0.5 flex items-center gap-2.5">
                      <Flag code={rival.countryCode} className="h-5 w-8 shrink-0" />
                      <div className="min-w-0 flex-1">
                        <div className="truncate font-display text-xl leading-tight">{rival.name}</div>
                        <div className="text-xs text-chalk/65">{ARCHETYPE_META[rival.archetype].label}</div>
                      </div>
                      <div className="shrink-0 text-right">
                        <div className="font-display text-2xl leading-none">
                          <span className="text-lime">{rival.wins}</span>
                          <span className="mx-0.5 text-chalk/35">–</span>
                          <span className="text-berry">{rival.losses}</span>
                        </div>
                        <div className="text-[10px] font-bold uppercase tracking-wide text-chalk/60">You – Them</div>
                      </div>
                    </div>
                  ) : (
                    <p className="mt-0.5 text-sm text-chalk/55">No rival yet. Keep racing and one will emerge.</p>
                  )}
                  {rival && (
                    <>
                      {rival.talk && <p className="mt-2 text-xs italic leading-snug text-chalk/75">“{rival.talk}”</p>}
                      <div className="mt-1.5 flex items-center justify-between gap-2 text-[11px] font-bold text-chalk/60">
                        <span>{rivalChapter(rival.heat ?? 0, !!rival.payoffClaimed).title}</span>
                        <span className="num">Heat {rival.heat ?? 0}/100</span>
                      </div>
                    </>
                  )}
                </div>
                <div className="mt-3 border-t-2 border-ink-800 pt-3 text-xs text-chalk/60">
                  Team Room: {Math.max(0, 2 - (career.weekly.teamDone?.length ?? 0))} free task(s) left this week.
                </div>
              </div>
            </section>

            <section className="panel p-4 sm:p-5">
              <h2 className="h-display text-3xl">Tour Wire</h2>
              <div className="mt-3 flex flex-col gap-2.5">
                {career.news.slice(0, 5).map((n) => (
                  <div key={n.id} className="border-l-4 pl-2.5" style={{ borderColor: NEWS_COLOR[n.tone] ?? NEWS_COLOR.info }}>
                    <p className="text-sm leading-snug text-chalk/75">{n.text}</p>
                    <div className="mt-0.5 text-[10px] font-bold uppercase tracking-wide text-chalk/60">
                      Year {n.year} · Week {n.week}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </div>
        </div>

        <footer className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t-2 border-ink-800 pb-4 pt-4 text-xs text-chalk/60">
          <span>Your career saves automatically in this browser.</span>
          <button type="button" className="font-bold uppercase tracking-wide text-chalk/60 hover:text-chalk" onClick={() => navigate('title')}>
            Title screen
          </button>
        </footer>
      </main>
    </div>
  );
}
