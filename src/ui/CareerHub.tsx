import { useMemo } from 'react';
import type { ActionId, WeeklyActionDef } from '../types';
import { RANKS, RANK_ORDER } from '../data/ranks';
import { EVENTS } from '../data/events';
import { WEEKLY_ACTIONS, COACH_MAP } from '../data/coaches';
import { SPONSOR_MAP } from '../data/sponsors';
import { useGameStore } from '../store/useGameStore';
import { useUiStore } from '../store/useUiStore';
import { audioEngine } from '../audio/AudioEngine';
import {
  SEASON_META,
  buildOlympicFinalMeet,
  canEnterMeet,
  generateWeekMeets,
  nextChampionshipInfo,
  nextOlympicYear,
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
import { Icon, type IconName } from './Icon';
import { formatMoney, formatTime, formatXp, ordinal, placementLabel } from '../utils/format';

const ACTION_ICONS: Record<ActionId, IconName> = {
  intervals: 'bolt',
  tempo: 'trend',
  hills: 'arrowUp',
  longRun: 'flag',
  strides: 'wind',
  rest: 'heart',
  iceBath: 'sparkle',
  therapy: 'shield',
  classes: 'book',
  workShift: 'briefcase',
};

function actionDisabledReason(action: WeeklyActionDef, career: NonNullable<ReturnType<typeof useGameStore.getState>['career']>): string | null {
  if (career.retired) return 'Career complete';
  if (career.weekly.usedActions.includes(action.id)) return 'Done this week';
  const rank = RANKS[career.rank];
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
  const navigate = useUiStore((s) => s.navigate);
  const openModal = useUiStore((s) => s.openModal);
  const toast = useUiStore((s) => s.showToast);
  const setYearEndInfo = useUiStore((s) => s.setYearEndInfo);

  const meets = useMemo(() => (career ? generateWeekMeets(career) : []), [career]);

  if (!career) return null;

  const { profile } = career;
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
  const olympicWeeks = olympicCountdownWeeks(career);
  const nextOlympics = nextOlympicYear(career.year);
  const sponsor = career.sponsor ? SPONSOR_MAP[career.sponsor.id] : null;
  const rival = career.rivals[0] ?? null;
  const hofPct = Math.min(100, Math.round((hof.score / HOF_THRESHOLD) * 100));
  const pendingFinal = career.pendingOlympicFinal;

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
    toast(res.messages.join(' · ') || 'Done', res.messages.some((m) => m.toLowerCase().includes('overtraining')) ? 'warn' : 'good');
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
      <div className="pointer-events-none fixed inset-0 bg-[radial-gradient(900px_500px_at_90%_-5%,rgba(232,85,47,0.14),transparent_60%),radial-gradient(700px_500px_at_0%_100%,rgba(70,212,245,0.08),transparent_60%)]" />

      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-white/10 bg-ink-950/92 backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-3 gap-y-2 px-4 py-3 sm:px-6">
          <button
            type="button"
            className="flex items-center gap-2"
            onClick={() => navigate('title')}
            title="Back to title"
          >
            <span className="grid h-8 w-8 place-items-center bg-flame clip-corner">
              <Icon name="bolt" className="h-4.5 w-4.5 text-white" />
            </span>
            <span className="font-display text-lg font-extrabold uppercase tracking-wide leading-none">
              Stride <span className="text-flame">/</span> <span className="hidden sm:inline">World Tour</span>
            </span>
          </button>

          <div className="ml-auto flex items-center gap-1.5 lg:hidden">
            <span className="chip bg-white/10 text-chalk/80 num">{formatMoney(career.money)}</span>
            <button type="button" className="btn-ghost !px-2.5 !py-2 !text-xs" onClick={() => openModal('settings')} aria-label="Settings">
              <Icon name="settings" className="h-4 w-4" />
            </button>
          </div>
          <nav className="ml-auto hidden items-center gap-2 lg:flex">
            <button type="button" className="btn-lime !px-3.5 !py-2 !text-xs" onClick={() => navigate('globe')}>
              <Icon name="globe" className="h-4 w-4" /> Race
            </button>
            <button type="button" className="btn-ghost !px-3 !py-2 !text-xs" onClick={() => openModal('upgrades')}>
              <Icon name="bolt" className="h-4 w-4" /> Train
            </button>
            <button type="button" className="btn-ghost !px-3 !py-2 !text-xs" onClick={() => openModal('team')}>
              <Icon name="users" className="h-4 w-4" /> Team
            </button>
            <button type="button" className="btn-ghost !px-3 !py-2 !text-xs" onClick={() => navigate('hall')}>
              <Icon name="trophy" className="h-4 w-4" /> Hall
            </button>
            <button type="button" className="btn-ghost !px-3 !py-2 !text-xs" onClick={() => openModal('settings')} aria-label="Settings">
              <Icon name="settings" className="h-4 w-4" />
            </button>
          </nav>
        </div>
      </header>

      {/* Mobile tab bar */}
      <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-white/10 bg-ink-950/95 backdrop-blur lg:hidden safe-bottom" aria-label="Main">
        <div className="mx-auto grid max-w-md grid-cols-5">
          {(
            [
              { label: 'Home', icon: 'flag', onClick: () => window.scrollTo({ top: 0, behavior: 'smooth' }), active: true },
              { label: 'Race', icon: 'globe', onClick: () => navigate('globe'), primary: true },
              { label: 'Train', icon: 'bolt', onClick: () => openModal('upgrades') },
              { label: 'Team', icon: 'users', onClick: () => openModal('team') },
              { label: 'Hall', icon: 'trophy', onClick: () => navigate('hall') },
            ] as { label: string; icon: IconName; onClick: () => void; active?: boolean; primary?: boolean }[]
          ).map((t) => (
            <button
              key={t.label}
              type="button"
              onClick={t.onClick}
              className={`flex flex-col items-center gap-1 py-2.5 text-[10px] font-bold uppercase tracking-wider ${
                t.primary ? 'text-lime' : t.active ? 'text-chalk' : 'text-chalk/55'
              }`}
            >
              <span className={`grid h-8 w-8 place-items-center rounded-full ${t.primary ? 'bg-lime text-ink-900' : ''}`}>
                <Icon name={t.icon} className="h-5 w-5" />
              </span>
              {t.label}
            </button>
          ))}
        </div>
      </nav>

      <main className="relative mx-auto grid max-w-7xl gap-4 px-4 pt-5 pb-28 sm:px-6 lg:pb-5 lg:grid-cols-[300px_minmax(0,1fr)] xl:grid-cols-[318px_minmax(0,1fr)_318px] xl:gap-5">
        {/* LEFT COLUMN */}
        <div className="flex flex-col gap-4">
          {/* Athlete card */}
          <section className="panel glass p-4">
            <div className="flex items-start gap-3">
              <div className="grid h-12 w-12 shrink-0 place-items-center rounded-full border-2 border-white/15 bg-ink-950 text-2xl">
                <Flag code={profile.countryCode} className="h-6 w-9" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="font-display text-2xl font-extrabold uppercase leading-none truncate">{profile.name}</div>
                <div className="mt-1 truncate text-xs text-chalk/55">{profile.school}</div>
                <div className="mt-2 flex flex-wrap items-center gap-1.5">
                  <span className="chip text-ink-900" style={{ background: rank.color }}>{rank.short}</span>
                  <span className="chip bg-white/10 text-chalk/75">Age {career.age}</span>
                  <span className="chip bg-white/10 text-chalk/75">Bib #{profile.bibNumber}</span>
                </div>
              </div>
            </div>

            {/* energy & strain */}
            <div className="mt-4 flex flex-col gap-2.5">
              <div>
                <div className="mb-1 flex items-center justify-between">
                  <span className="label flex items-center gap-1.5"><Icon name="heart" className="h-3.5 w-3.5 text-flame" /> Energy</span>
                  <span className="text-xs font-bold num text-chalk/70">{Math.round(career.energy)} / {maxEnergy}</span>
                </div>
                <div className="meter h-2.5">
                  <span
                    className={career.energy < 25 ? 'bg-flame-400' : career.energy < 55 ? 'bg-gold' : 'bg-lime'}
                    style={{ width: `${Math.min(100, (career.energy / maxEnergy) * 100)}%` }}
                  />
                </div>
              </div>
              <div>
                <div className="mb-1 flex items-center justify-between">
                  <span className="label flex items-center gap-1.5"><Icon name="shield" className="h-3.5 w-3.5" style={{ color: strain.color }} /> Strain</span>
                  <span className="text-xs font-bold num" style={{ color: strain.color }}>{Math.round(career.strain)} · {strain.label}</span>
                </div>
                <div className="meter h-2.5">
                  <span style={{ width: `${Math.min(100, career.strain)}%`, background: strain.color }} />
                </div>
              </div>
            </div>

            {career.activeInjury && (
              <div className="mt-3 border border-berry/40 bg-berry/10 p-2.5 clip-corner">
                <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-berry">
                  <Icon name="info" className="h-4 w-4" /> {career.activeInjury.name}
                </div>
                <div className="mt-1 text-xs text-chalk/70">
                  {career.activeInjury.weeksRemaining} week(s) left · −{Math.round(career.activeInjury.speedPenalty * 100)}% speed · {injuryBlurb(career.activeInjury)}
                </div>
              </div>
            )}

            {rank.student && (
              <div className="mt-3 flex items-center justify-between border border-white/10 bg-white/[0.03] px-2.5 py-2 text-xs clip-corner">
                <span className="text-chalk/60">GPA <span className="font-bold text-chalk num">{career.gpa.toFixed(2)}</span></span>
                {career.weeksSinceClass >= 4 ? (
                  <span className="font-bold text-berry">Academic warning — attend class!</span>
                ) : career.weeksSinceClass === 3 ? (
                  <span className="font-bold text-gold">Attend a class this week</span>
                ) : (
                  <span className="text-chalk/45">Eligible</span>
                )}
              </div>
            )}

            {/* stats */}
            <div className="mt-4">
              <div className="mb-2 flex items-center justify-between">
                <span className="label">Attributes</span>
                <button
                  type="button"
                  className="text-[11px] font-bold uppercase tracking-wider text-cyan hover:text-white"
                  onClick={() => openModal('upgrades')}
                >
                  Upgrade →
                </button>
              </div>
              <div className="flex flex-col gap-1.5">
                {STAT_KEYS.map((k) => (
                  <div key={k} className="flex items-center gap-2">
                    <span className="w-20 shrink-0 text-[10px] font-bold uppercase tracking-wider text-chalk/50">{STAT_META[k].short}</span>
                    <div className="meter h-1.5 flex-1">
                      <span style={{ width: `${Math.min(100, eff[k])}%`, background: STAT_META[k].color }} />
                    </div>
                    <span className="w-6 text-right font-display text-sm font-extrabold leading-none num">{eff[k]}</span>
                  </div>
                ))}
              </div>
            </div>
          </section>

          {/* Rank progress */}
          <section className="panel glass p-4">
            <div className="flex items-center justify-between">
              <div>
                <div className="label">Current rank</div>
                <div className="font-display text-2xl font-extrabold uppercase leading-none" style={{ color: rank.color }}>{rank.name}</div>
              </div>
              <span className="font-display text-2xl font-black text-chalk/30 num">{rank.index + 1}/7</span>
            </div>
            
            <div className="mt-3 flex flex-col gap-1.5">
              {promo.checks.map((c) => (
                <div
                  key={c.key}
                  className={`flex items-center gap-2 border px-2.5 py-2 text-xs clip-corner ${
                    c.done ? 'border-lime/40 bg-lime/10' : 'border-white/10 bg-white/[0.03]'
                  }`}
                >
                  <span className={`grid h-5 w-5 shrink-0 place-items-center rounded-full ${c.done ? 'bg-lime text-ink-900' : 'bg-ink-700 text-chalk/40'}`}>
                    <Icon name={c.done ? 'check' : 'lock'} className="h-3 w-3" />
                  </span>
                  <span className="flex-1 text-chalk/75">{c.label}</span>
                  <span className={`font-bold num ${c.done ? 'text-lime' : 'text-chalk/55'}`}>{c.value}</span>
                </div>
              ))}
              {promo.isMax && (
                <div className="border border-gold/40 bg-gold/10 px-2.5 py-2 text-xs font-semibold text-gold clip-corner">
                  Top of the ladder. You are an Olympic legend — chase medals and records now.
                </div>
              )}
            </div>

            {!promo.isMax && promo.nextRank && (
              <div className="mt-3 flex items-center justify-between border-t border-white/10 pt-3 text-xs text-chalk/55">
                <span>Next: <span className="font-bold text-chalk/80">{RANKS[promo.nextRank].name}</span></span>
                <span>{promo.eligible ? 'Criteria met — keep racing!' : `${promo.checks.filter((c) => c.done).length}/${promo.checks.length} checks`}</span>
              </div>
            )}

            <div className="mt-3 border-t border-white/10 pt-3">
              <div className="mb-1 flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-chalk/50">
                <span className="flex items-center gap-1.5"><Icon name="trophy" className="h-3.5 w-3.5 text-gold" /> Hall of Fame case</span>
                <span className="num">{hof.score}/{HOF_THRESHOLD}</span>
              </div>
              <div className="meter h-2">
                <span className={hof.inducted ? 'bg-gold' : 'bg-cyan'} style={{ width: `${hofPct}%` }} />
              </div>
            </div>
          </section>
        </div>

        {/* CENTER COLUMN */}
        <div className="order-first flex min-w-0 flex-col gap-4 lg:order-none">
          {/* Week overview */}
          <section className="panel overflow-hidden">
            <div className="relative p-4 sm:p-5" style={{ background: `linear-gradient(120deg, ${seasonMeta.color}26, transparent 60%)` }}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="chip text-ink-900" style={{ background: seasonMeta.color }}>{seasonMeta.label}</span>
                    <span className="chip bg-white/10 text-chalk/75">{seasonMeta.phase}</span>
                    {career.weekly.raced && <span className="chip bg-lime/20 text-lime"><Icon name="check" className="h-3 w-3" /> Raced this week</span>}
                  </div>
                  <h1 className="h-display mt-2 text-4xl sm:text-5xl">
                    Year {career.year} <span className="text-chalk/35">·</span> Week {career.week}
                  </h1>
                  <p className="mt-1 text-sm text-chalk/65">{phaseLabel}</p>
                </div>
                <div className="text-right">
                  <div className="label">On the calendar</div>
                  <div className="mt-1 inline-flex items-center gap-2 border border-white/10 bg-ink-950/60 px-3 py-2 clip-corner">
                    <Icon name="flag" className="h-4 w-4 text-gold" />
                    <div className="text-left">
                      <div className="text-xs font-bold leading-tight">{champ.label}</div>
                      <div className="text-[10px] uppercase tracking-wider text-chalk/45">
                        {champ.weeksAway === 0 ? 'This week!' : `in ${champ.weeksAway} week${champ.weeksAway === 1 ? '' : 's'}`}
                      </div>
                    </div>
                  </div>
                  {olympicWeeks <= 12 && (
                    <div className="mt-2 text-[11px] font-bold uppercase tracking-wider text-gold">
                      Olympics Y{nextOlympics} · {olympicWeeks} week{olympicWeeks === 1 ? '' : 's'} away
                    </div>
                  )}
                </div>
              </div>

              {/* Pending Olympic final */}
              {pendingFinal && (
                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border border-gold/50 bg-gold/10 p-3.5 clip-corner animate-pop-in">
                  <div>
                    <div className="label text-gold flex items-center gap-1.5"><Icon name="medal" className="h-4 w-4" /> Olympic medal final unlocked</div>
                    <div className="font-display text-2xl font-extrabold uppercase leading-none mt-0.5">
                      {EVENTS[pendingFinal.eventId].name} · Olympic Games
                    </div>
                    <p className="mt-1 text-xs text-chalk/65">
                      Run it this week — it expires when you advance.
                    </p>
                  </div>
                  <button type="button" className="btn-lime !py-3" onClick={handleRunFinalNow}>
                    <Icon name="play" className="h-4 w-4" /> Run Olympic Final
                  </button>
                </div>
              )}

              {/* Race CTA */}
              <div className="mt-4 flex flex-col gap-2.5 sm:flex-row">
                <button type="button" className="btn-lime flex-1 !py-3.5 !text-base" onClick={() => navigate('globe')}>
                  <Icon name="globe" className="h-5 w-5" /> Find a Race
                  <span className="ml-auto hidden text-xs font-bold normal-case tracking-normal opacity-75 sm:inline">
                    {enterable} open this week
                  </span>
                </button>
                <button type="button" className="btn-primary !py-3.5 sm:!px-6" onClick={handleAdvance}>
                  Advance Week <Icon name="chevronRight" className="h-4 w-4" />
                </button>
              </div>
            </div>
          </section>

          {/* Weekly actions */}
          <section className="panel glass p-4 sm:p-5">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="h-display text-2xl sm:text-3xl">Weekly Training</h2>
              </div>
              <span className="chip bg-white/10 text-chalk/70">
                {career.weekly.usedActions.length} / {WEEKLY_ACTIONS.length} done
              </span>
            </div>
            <div className="grid gap-2 sm:grid-cols-2">
              {WEEKLY_ACTIONS.map((a) => {
                const reason = actionDisabledReason(a, career);
                const used = career.weekly.usedActions.includes(a.id);
                const coachRank = RANKS[career.rank];
                let moneyText: string | null = null;
                if (a.id === 'workShift') moneyText = `+${formatMoney(coachRank.jobPay)}`;
                else if (a.moneyCost > 0) moneyText = `−${formatMoney(a.moneyCost)}`;
                return (
                  <button
                    key={a.id}
                    type="button"
                    disabled={!!reason}
                    onClick={() => handleAction(a.id)}
                    className={`group flex items-start gap-3 border p-3 text-left clip-corner transition-all ${
                      used
                        ? 'border-lime/30 bg-lime/[0.06] opacity-70'
                        : reason
                          ? 'border-white/10 bg-ink-950/40 opacity-45'
                          : 'border-white/10 bg-white/[0.03] hover:border-white/25 hover:bg-white/[0.07] active:scale-[0.99]'
                    }`}
                  >
                    <span
                      className="grid h-10 w-10 shrink-0 place-items-center clip-corner"
                      style={{ background: `${a.color}26`, color: a.color }}
                    >
                      <Icon name={used ? 'check' : ACTION_ICONS[a.id]} className="h-5 w-5" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center justify-between gap-2">
                        <span className="font-display text-lg font-extrabold uppercase leading-none">{a.name}</span>
                        <span className="text-[10px] font-bold uppercase tracking-wider text-chalk/40">{a.focus}</span>
                      </span>
                      <span className="mt-1 hidden text-[11px] leading-snug text-chalk/55 sm:block">{a.blurb}</span>
                      <span className="mt-1.5 flex flex-wrap items-center gap-1">
                        <span className={`chip !px-1.5 !py-0.5 !text-[10px] ${a.energyCost > 0 ? 'bg-flame/15 text-flame-400' : 'bg-lime/15 text-lime'}`}>
                          {a.energyCost > 0 ? `−${a.energyCost}` : `+${-a.energyCost}`} energy
                        </span>
                        <span className={`chip !px-1.5 !py-0.5 !text-[10px] ${a.strain > 0 ? 'bg-gold/15 text-gold' : 'bg-cyan/15 text-cyan'}`}>
                          {a.strain > 0 ? '+' : ''}{a.strain} strain
                        </span>
                        <span className="chip bg-cyan/15 text-cyan !px-1.5 !py-0.5 !text-[10px]">+{a.xp} XP</span>
                        {moneyText && <span className="chip bg-lime/15 text-lime !px-1.5 !py-0.5 !text-[10px]">{moneyText}</span>}
                        {reason && (
                          <span className="chip bg-white/10 text-chalk/60 !px-1.5 !py-0.5 !text-[10px]">{reason}</span>
                        )}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
            <div className="mt-3 flex items-center gap-2 text-[11px] text-chalk/45">
              <Icon name="users" className="h-3.5 w-3.5" />
              Coach: <span className="font-bold text-chalk/70">{coach.name}</span> · +{Math.round(coach.xpBonus * 100)}% XP · −{Math.round((1 - coach.strainFactor) * 100)}% strain
              <button type="button" className="ml-auto font-bold uppercase tracking-wider text-cyan hover:text-white" onClick={() => openModal('team')}>
                Manage team →
              </button>
            </div>
          </section>

          {/* Recent results */}
          <section className="panel glass p-4 sm:p-5">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="h-display text-2xl">Recent Races</h2>
              <span className="label">{career.careerRaces} career races · {career.careerWins} wins</span>
            </div>
            {career.history.length === 0 ? (
              <div className="border border-dashed border-white/15 p-5 text-center text-sm text-chalk/45">
                No races yet.
              </div>
            ) : (
              <div className="flex flex-col gap-1.5">
                {career.history.slice(0, 5).map((r) => (
                  <div key={r.id} className="flex items-center gap-3 border border-white/10 bg-white/[0.03] px-3 py-2 clip-corner">
                    <span
                      className={`grid h-8 w-8 shrink-0 place-items-center font-display text-lg font-black clip-corner ${
                        r.placement === 1 ? 'bg-gold text-ink-900' : r.placement <= 3 ? 'bg-flame text-white' : 'bg-white/10 text-chalk/70'
                      }`}
                    >
                      {r.placement}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 text-sm font-bold">
                        <span className="truncate">{EVENTS[r.eventId].shortName} · {r.meetName}</span>
                        {r.pr && <span className="chip bg-lime text-ink-900 !px-1.5 !py-0 !text-[9px]">PR</span>}
                        {r.worldRecord && <span className="chip bg-gold text-ink-900 !px-1.5 !py-0 !text-[9px]">WR</span>}
                        {r.championship && <span className="chip bg-flame/25 text-flame-400 !px-1.5 !py-0 !text-[9px]">CHAMP</span>}
                      </div>
                      <div className="text-[11px] text-chalk/45">
                        Y{r.year} W{r.week} · {placementLabel(r.placement)} of {r.fieldSize} · {r.label}
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="font-display text-xl font-extrabold leading-none num">{formatTime(r.time)}</div>
                      <div className="text-[10px] font-bold text-cyan num">+{r.xp} XP</div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        {/* RIGHT COLUMN */}
        <div className="flex flex-col gap-4 lg:col-span-2 lg:grid lg:grid-cols-2 xl:col-span-1 xl:flex xl:flex-col">
          {/* Sponsor */}
          <section className="panel glass p-4">
            <div className="mb-2 flex items-center justify-between">
              <h2 className="h-display text-xl">Sponsor</h2>
              <button type="button" className="text-[11px] font-bold uppercase tracking-wider text-violet hover:text-white" onClick={() => openModal('team')}>
                {sponsor ? 'Contract →' : 'Offers →'}
              </button>
            </div>
            {sponsor && career.sponsor ? (
              <div>
                <div className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-full" style={{ background: sponsor.color }} />
                  <span className="font-display text-xl font-extrabold uppercase leading-none">{sponsor.name}</span>
                </div>
                <p className="mt-1 text-xs text-chalk/60">{sponsor.objective.label}</p>
                <div className="mt-2.5 flex items-center gap-2">
                  <div className="meter h-2.5 flex-1">
                    <span style={{ width: `${Math.min(100, (career.sponsor.progress / sponsor.objective.count) * 100)}%`, background: sponsor.color }} />
                  </div>
                  <span className="text-xs font-bold num">{Math.min(career.sponsor.progress, sponsor.objective.count)}/{sponsor.objective.count}</span>
                </div>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  <span className="chip bg-lime/15 text-lime">Reward {formatMoney(sponsor.reward)}</span>
                  <span className="chip bg-cyan/15 text-cyan">+{formatXp(sponsor.rewardXp)}</span>
                </div>
              </div>
            ) : (
              <div className="text-sm text-chalk/55">
                No sponsor yet.
              </div>
            )}
          </section>

          {/* Rival */}
          <section className="panel glass p-4">
            <div className="mb-2 flex items-center justify-between">
              <h2 className="h-display text-xl">Rival Watch</h2>
              <button type="button" className="text-[11px] font-bold uppercase tracking-wider text-gold hover:text-white" onClick={() => openModal('team')}>
                All rivals →
              </button>
            </div>
            {rival ? (
              <div>
                <div className="flex items-center gap-2.5">
                  <Flag code={rival.countryCode} className="h-5 w-8" />
                  <div className="min-w-0">
                    <div className="font-display text-xl font-extrabold uppercase leading-none truncate">{rival.name}</div>
                    <div className="text-[11px] text-chalk/50">{ARCHETYPE_META[rival.archetype].label}</div>
                  </div>
                  <div className="ml-auto text-right">
                    <div className="font-display text-2xl font-black leading-none num">
                      <span className="text-lime">{rival.wins}</span>
                      <span className="text-chalk/30 mx-0.5">–</span>
                      <span className="text-berry">{rival.losses}</span>
                    </div>
                    <div className="text-[9px] font-bold uppercase tracking-wider text-chalk/40">You – Them</div>
                  </div>
                </div>
                <p className="mt-2 hidden text-xs leading-snug text-chalk/55 lg:block">{ARCHETYPE_META[rival.archetype].blurb}</p>
              </div>
            ) : (
              <div className="text-sm text-chalk/55">No rival yet.</div>
            )}
          </section>

          {/* News */}
          <section className="panel glass hidden p-4 lg:block">
            <h2 className="h-display text-xl mb-2">Tour Wire</h2>
            <div className="flex flex-col gap-2.5">
              {career.news.slice(0, 6).map((n) => (
                <div key={n.id} className="flex items-start gap-2.5">
                  <span
                    className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${
                      n.tone === 'gold' ? 'bg-gold' : n.tone === 'good' ? 'bg-lime' : n.tone === 'warn' ? 'bg-flame' : 'bg-cyan'
                    }`}
                  />
                  <div className="min-w-0">
                    <p className="text-xs leading-snug text-chalk/75">{n.text}</p>
                    <div className="mt-0.5 text-[10px] font-bold uppercase tracking-wider text-chalk/35 num">Y{n.year} · W{n.week}</div>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Season summary card */}
          <section className="panel glass bg-gradient-to-br from-flame/15 to-transparent p-4">
            <div className="label text-flame-400">This season</div>
            <div className="mt-2 grid grid-cols-3 gap-2 text-center">
              <div className="border border-white/10 bg-ink-950/50 py-2 clip-corner">
                <div className="font-display text-2xl font-black leading-none num">{career.seasonRaces}</div>
                <div className="text-[9px] font-bold uppercase tracking-wider text-chalk/45">Races</div>
              </div>
              <div className="border border-white/10 bg-ink-950/50 py-2 clip-corner">
                <div className="font-display text-2xl font-black leading-none num text-gold">{career.seasonWins}</div>
                <div className="text-[9px] font-bold uppercase tracking-wider text-chalk/45">Wins</div>
              </div>
              <div className="border border-white/10 bg-ink-950/50 py-2 clip-corner">
                <div className="font-display text-2xl font-black leading-none num">{career.seasonPodiums}</div>
                <div className="text-[9px] font-bold uppercase tracking-wider text-chalk/45">Podiums</div>
              </div>
            </div>
            <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
              <span className="chip bg-white/10 text-chalk/70">XP {formatXp(career.xp)}</span>
              <span className="chip bg-white/10 text-chalk/70">{formatMoney(career.money)}</span>
              <span className="chip bg-white/10 text-chalk/70">{ordinal(career.bestRankIndex + 1)} rank peak</span>
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}
