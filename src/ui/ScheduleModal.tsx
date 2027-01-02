import { useMemo } from 'react';
import { ModalShell } from './Modal';
import { Icon } from './Icon';
import { Flag } from './Flag';
import { DifficultyBadge } from './DifficultyBadge';
import { useGameStore } from '../store/useGameStore';
import { useUiStore } from '../store/useUiStore';
import {
  SEASON_META,
  buildSeasonSchedule,
  isChampionshipWeek,
  meetDifficulty,
  nextChampionshipInfo,
  nextOlympicYear,
  nextSeasonChangeInfo,
  olympicCountdownWeeks,
  phaseLabelForWeek,
  seasonForWeek,
} from '../simulation/calendarEngine';
import { EVENTS } from '../data/events';
import { VENUES, resolveVenue } from '../data/venues';
import type { Season } from '../types';
import { formatMoney } from '../utils/format';

const SEASON_ORDER: Season[] = ['XC', 'BREAK', 'INDOOR', 'OUTDOOR'];
const SEASON_WEEKS: Record<Season, string> = {
  XC: 'Weeks 1–14',
  BREAK: 'Weeks 15–18 & 49–52',
  INDOOR: 'Weeks 19–32',
  OUTDOOR: 'Weeks 33–48',
};

function weeksLabel(n: number): string {
  if (n <= 0) return 'This week';
  return `In ${n} week${n === 1 ? '' : 's'}`;
}

/** Full-season planner: every upcoming week, its meets, fields and countdowns. */
export function ScheduleModal() {
  const career = useGameStore((s) => s.career);
  const closeModal = useUiStore((s) => s.closeModal);

  const schedule = useMemo(() => (career ? buildSeasonSchedule(career, 18) : []), [career]);

  if (!career) return null;

  const homeCode = career.profile.countryCode;
  const season = seasonForWeek(career.week);
  const seasonMeta = SEASON_META[season];
  const champ = nextChampionshipInfo(career);
  const champYear = champ.week < career.week ? career.year + 1 : career.year;
  const nextChange = nextSeasonChangeInfo(career);
  const olympicWeeks = olympicCountdownWeeks(career);
  const nextOlympics = nextOlympicYear(career.year);
  const currentWeek = schedule[0];
  const openMeets = currentWeek ? currentWeek.meets.length : 0;

  return (
    <ModalShell
      title="Season Schedule"
      eyebrow={`Year ${career.year} · Week ${career.week}`}
      onClose={closeModal}
      wide dense={false}
      headerAccent={seasonMeta.color}
    >
      <div className="flex flex-col gap-4 short:gap-1.5">
        {/* Countdown cards */}
        <div className="grid gap-2.5 sm:grid-cols-3 short:gap-1.5">
          <div className="rounded-xl border-2 border-gold/50 bg-gold/[0.08] p-3 short:px-2 short:py-1">
            <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wide text-gold">
              <Icon name="trophy" className="h-3.5 w-3.5" /> Next championship
            </div>
            <div className="mt-1 font-display text-xl font-extrabold uppercase leading-tight short:mt-0 short:truncate short:text-sm">{champ.label}</div>
            <div className="mt-0.5 text-xs font-bold text-chalk/70 short:mt-0 short:truncate short:text-[9px]">
              Year {champYear} · Week {champ.week} · {weeksLabel(champ.weeksAway)}
            </div>
          </div>
          <div className="rounded-xl border-2 border-cyan/50 bg-cyan/[0.06] p-3 short:px-2 short:py-1">
            <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wide text-cyan">
              <Icon name="calendar" className="h-3.5 w-3.5" /> Next schedule change
            </div>
            <div className="mt-1 font-display text-xl font-extrabold uppercase leading-tight short:mt-0 short:truncate short:text-sm">{nextChange.label}</div>
            <div className="mt-0.5 text-xs font-bold text-chalk/70 short:mt-0 short:truncate short:text-[9px]">
              Week {nextChange.week}
              {nextChange.year !== career.year ? ` · Year ${nextChange.year}` : ''} · {weeksLabel(nextChange.weeksAway)}
            </div>
          </div>
          <div className="rounded-xl border-2 border-lime/50 bg-lime/[0.06] p-3 short:px-2 short:py-1">
            <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wide text-lime">
              <Icon name="medal" className="h-3.5 w-3.5" /> Next Olympics
            </div>
            <div className="mt-1 font-display text-xl font-extrabold uppercase leading-tight short:mt-0 short:truncate short:text-sm">Year {nextOlympics}</div>
            <div className="mt-0.5 text-xs font-bold text-chalk/70 short:mt-0 short:truncate short:text-[9px]">
              {olympicWeeks} week{olympicWeeks === 1 ? '' : 's'} away · Outdoor final in Week 48
            </div>
          </div>
        </div>

        {/* 52-week season map */}
        <div className="rounded-xl border-2 border-ink-700 bg-ink-900 p-3 short:px-2 short:py-1.5">
          <div className="flex flex-wrap items-center justify-between gap-2 short:gap-1">
            <div className="font-pixel text-xs font-bold uppercase tracking-wide text-chalk/75 short:text-[9px]">Year {career.year} at a glance</div>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px] font-bold uppercase tracking-wide text-chalk/60 short:gap-x-2 short:text-[8px]">
              {SEASON_ORDER.map((s) => (
                <span key={s} className="flex items-center gap-1">
                  <span className="h-2 w-2 rounded-sm" style={{ background: SEASON_META[s].color }} /> {SEASON_META[s].label}
                </span>
              ))}
              <span className="flex items-center gap-1">
                <Icon name="trophy" className="h-3 w-3 text-gold" /> Championship
              </span>
            </div>
          </div>
          <div className="mt-2.5 grid grid-cols-[repeat(26,minmax(0,1fr))] gap-1 sm:grid-cols-[repeat(52,minmax(0,1fr))] short:mt-1 short:gap-[2px]">
            {Array.from({ length: 52 }, (_, i) => i + 1).map((w) => {
              const s = seasonForWeek(w);
              const meta = SEASON_META[s];
              const isNow = w === career.week;
              const isChamp = isChampionshipWeek(w);
              return (
                <div
                  key={w}
                  title={`Week ${w} · ${phaseLabelForWeek(w)}${isChamp ? ' · Championship week' : ''}`}
                  className={`relative h-5 rounded-sm border transition-colors short:h-3 ${
                    isNow ? 'border-chalk ring-1 ring-chalk/60' : 'border-transparent'
                  }`}
                  style={{ background: meta.color, opacity: s === 'BREAK' ? 0.3 : isNow ? 1 : 0.62 }}
                >
                  {isChamp && (
                    <span className="absolute inset-x-0 top-1/2 mx-auto h-1.5 w-1.5 -translate-y-1/2 rounded-full bg-ink-950 ring-1 ring-chalk/80" />
                  )}
                </div>
              );
            })}
          </div>
          <div className="mt-1.5 flex items-center justify-between text-[10px] font-bold uppercase tracking-wide text-chalk/45 short:mt-0.5 short:text-[8px]">
            <span>Week 1</span>
            <span>
              Current: Week {career.week} · {SEASON_WEEKS[season]}
            </span>
            <span>Week 52</span>
          </div>
        </div>

        {/* Upcoming weeks */}
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h3 className="h-display text-2xl short:text-sm">Next 18 Weeks <span className="hidden font-pixel text-[9px] text-chalk/50 short:inline">· swipe →</span></h3>
            <p className="text-xs text-chalk/60 short:hidden">
              Every scheduled week, its meets, field strength and difficulty. {openMeets} meet{openMeets === 1 ? '' : 's'} this week.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-bold uppercase tracking-wide text-chalk/60 short:gap-1">
            <span className="chip bg-lime/15 text-lime">Easy ×0.85</span>
            <span className="chip bg-cyan/15 text-cyan">Normal ×1.00</span>
            <span className="chip bg-gold/20 text-gold">Hard ×1.20</span>
            <span className="chip bg-flame/20 text-flame-400">Very Hard ×1.45</span>
          </div>
        </div>

        <div className="rail rail-wide flex flex-col gap-2.5">
          {schedule.map((wk) => {
            const meta = SEASON_META[wk.season];
            const countdown = wk.offset === 0 ? 'This week' : wk.offset === 1 ? 'Next week' : `In ${wk.offset} weeks`;
            return (
              <section
                key={`${wk.year}-${wk.week}`}
                className={`rounded-xl border-2 p-3 short:p-1.5 ${
                  wk.isCurrent
                    ? 'border-lime/70 bg-lime/[0.06]'
                    : wk.isChampionship
                      ? 'border-gold/60 bg-gold/[0.05]'
                      : 'border-ink-700 bg-ink-900/70'
                }`}
                data-testid={`schedule-week-${wk.week}`}
              >
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span
                    className={`rounded-md px-2 py-0.5 font-pixel text-[11px] font-bold uppercase tracking-wide short:px-1 short:text-[9px] ${
                      wk.offset === 0 ? 'bg-lime text-ink-950' : wk.isChampionship ? 'bg-gold text-ink-950' : 'bg-ink-700 text-chalk/80'
                    }`}
                  >
                    {countdown}
                  </span>
                  <span className="font-display text-xl font-extrabold uppercase leading-none short:text-sm">
                    Week {wk.week}
                    {wk.year !== career.year ? ` · Year ${wk.year}` : ''}
                  </span>
                  <span className="text-xs font-bold short:text-[10px]" style={{ color: meta.color }}>
                    {wk.phase}
                  </span>
                  <span className="ml-auto flex flex-wrap items-center gap-1.5">
                    {wk.isOlympic && <span className="chip bg-gold text-ink-900 !px-1.5 !py-0 !text-[9px]">OLYMPIC GAMES</span>}
                    {wk.isChampionship && !wk.isOlympic && (
                      <span className="chip bg-gold/20 text-gold !px-1.5 !py-0 !text-[9px]">
                        <Icon name="trophy" className="h-3 w-3" /> CHAMPIONSHIP
                      </span>
                    )}
                    {wk.isBreak && <span className="chip bg-white/10 text-chalk/60 !px-1.5 !py-0 !text-[9px]">NO MEETS</span>}
                  </span>
                </div>

                {wk.isBreak ? (
                  <p className="mt-2 text-xs text-chalk/60 short:mt-1 short:text-[10px]">
                    Transition week — no races. Train, recover and get ready for {SEASON_META[seasonForWeek(wk.week + 1 <= 52 ? wk.week + 1 : 1)].label.toLowerCase()}.
                  </p>
                ) : (
                  <div className="mt-2 grid gap-1.5 sm:grid-cols-2 short:mt-1 short:grid-cols-1 short:gap-1">
                    {wk.meets.map((m) => {
                      const venue = resolveVenue(VENUES.find((v) => v.id === m.venueId) ?? VENUES[0], homeCode);
                      const diff = meetDifficulty(m);
                      return (
                        <div
                          key={m.id}
                          className="flex items-center gap-2 rounded-lg border border-ink-700 bg-ink-900 px-2.5 py-1.5 short:gap-1.5 short:px-1.5 short:py-1"
                        >
                          <span className="w-10 shrink-0 font-display text-base font-black leading-none text-chalk short:w-8 short:text-xs">
                            {EVENTS[m.eventId].shortName}
                          </span>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5 text-xs font-bold">
                              <span className="truncate">{m.name}</span>
                              {m.olympic && <span className="rounded bg-gold px-1 text-[9px] font-black text-ink-900">OLY</span>}
                              {m.championship && !m.olympic && (
                                <span className="rounded bg-flame px-1 text-[9px] font-black text-white">CHAMP</span>
                              )}
                              {m.stage !== 'MAIN' && (
                                <span className="rounded bg-white/15 px-1 text-[9px] font-black uppercase text-chalk/80">{m.stage}</span>
                              )}
                            </div>
                            <div className="flex items-center gap-1 truncate text-[10px] text-chalk/55">
                              <Flag code={venue.countryCode} className="h-2.5 w-4" />
                              <span className="truncate">
                                {venue.city} · {formatMoney(m.purse)} purse · {m.stage === 'FINAL' ? 'Medal final' : EVENTS[m.eventId].tag}
                              </span>
                            </div>
                          </div>
                          <DifficultyBadge difficulty={diff} />
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            );
          })}
        </div>

        <p className="text-[11px] leading-snug text-chalk/50 short:hidden">
          Harder fields pay more prize money and XP.
        </p>
      </div>
    </ModalShell>
  );
}
