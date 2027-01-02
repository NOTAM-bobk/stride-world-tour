import { useMemo, useState } from 'react';
import { GameHeader } from './GameHeader';
import { Icon, type IconName } from './Icon';
import { Flag } from './Flag';
import { useGameStore } from '../store/useGameStore';
import { useUiStore } from '../store/useUiStore';
import { EVENTS, EVENT_ORDER } from '../data/events';
import { ACHIEVEMENTS, achievementCount } from '../data/achievements';
import { allSeasonStandings } from '../data/standings';
import { RANKS } from '../data/ranks';
import { formatMoney, formatTime, ordinal } from '../utils/format';
import { STAT_KEYS, STAT_META } from '../simulation/racePhysics';
import type { CareerState, RaceRecord } from '../types';

type StatsTab = 'overview' | 'races' | 'standings' | 'achievements';
type RaceFilter = 'all' | 'wins' | 'podiums' | 'prs' | 'championships';

const TABS: { id: StatsTab; label: string; icon: IconName }[] = [
  { id: 'overview', label: 'Overview', icon: 'trend' },
  { id: 'races', label: 'Past Races', icon: 'flag' },
  { id: 'standings', label: 'Standings', icon: 'trophy' },
  { id: 'achievements', label: 'Achievements', icon: 'medal' },
];

const FILTERS: { id: RaceFilter; label: string; test: (r: RaceRecord) => boolean }[] = [
  { id: 'all', label: 'All', test: () => true },
  { id: 'wins', label: 'Wins', test: (r) => r.placement === 1 },
  { id: 'podiums', label: 'Podiums', test: (r) => r.placement <= 3 },
  { id: 'prs', label: 'PRs', test: (r) => r.pr },
  { id: 'championships', label: 'Championships', test: (r) => r.championship },
];

function prCount(c: CareerState): number {
  return EVENT_ORDER.filter((id) => typeof c.prs?.[id] === 'number').length;
}

function placementTone(place: number): string {
  return place === 1 ? 'text-gold' : place === 2 ? 'text-chalk' : place === 3 ? 'text-flame-400' : 'text-cyan';
}

function BestMeet({ history }: { history: RaceRecord[] }) {
  const best = useMemo(() => {
    if (history.length === 0) return null;
    return [...history].sort((a, b) => a.placement - b.placement || Number(b.championship) - Number(a.championship) || a.time - b.time)[0];
  }, [history]);
  if (!best) return null;
  return (
    <div className="flex items-center justify-between gap-3 border border-white/10 bg-white/[0.035] px-3 py-2.5 short:px-2 short:py-0.5 clip-corner">
      <div className="min-w-0">
        <div className="text-[10px] font-black uppercase tracking-widest text-chalk/55">Best Meet</div>
        <div className="truncate font-display text-xl leading-tight">{best.meetName}</div>
        <div className="text-[11px] font-bold text-chalk/60">
          {EVENTS[best.eventId]?.shortName ?? best.eventId} · Year {best.year}, Week {best.week}
          {best.championship ? ' · Championship' : ''}
        </div>
      </div>
      <div className="text-right">
        <div className={`font-display text-3xl font-black leading-none ${placementTone(best.placement)}`}>{ordinal(best.placement)}</div>
        <div className="text-[11px] font-bold num text-chalk/60">{formatTime(best.time)}</div>
      </div>
    </div>
  );
}

export function StatsScreen() {
  const career = useGameStore((s) => s.career);
  const navigate = useUiStore((s) => s.navigate);
  const openModal = useUiStore((s) => s.openModal);
  const [tab, setTab] = useState<StatsTab>('overview');
  const [filter, setFilter] = useState<RaceFilter>('all');

  const history = useMemo(() => career?.history ?? [], [career]);
  const sortedHistory = useMemo(
    () => [...history].sort((a, b) => b.year - a.year || b.week - a.week),
    [history],
  );
  const wrRaces = useMemo(() => sortedHistory.filter((r) => r.worldRecord), [sortedHistory]);
  const standings = useMemo(() => (career ? allSeasonStandings(career) : []), [career]);
  if (!career) return null;
  const unlockedMap = career.achievements?.unlocked ?? {};
  const unlockedCount = achievementCount(career);
  const rank = RANKS[career.rank];
  const filtered = sortedHistory.filter(FILTERS.find((f) => f.id === filter)?.test ?? (() => true));
  const recentForm = sortedHistory.slice(0, 5);
  const winRate = career.careerRaces > 0 ? Math.round((career.careerWins / career.careerRaces) * 100) : 0;
  const podRate = career.careerRaces > 0 ? Math.round((career.careerPodiums / career.careerRaces) * 100) : 0;

  const tiles: { label: string; value: string; sub: string; tone: string; icon: IconName }[] = [
    { label: 'Races', value: `${career.careerRaces}`, sub: `${career.seasonRaces} this season`, tone: 'text-cyan', icon: 'flag' },
    { label: 'Wins', value: `${career.careerWins}`, sub: `${winRate}% win rate`, tone: 'text-gold', icon: 'trophy' },
    { label: 'Podiums', value: `${career.careerPodiums}`, sub: `${podRate}% podium rate`, tone: 'text-flame-400', icon: 'medal' },
    {
      label: 'World Records',
      value: `${career.worldRecords ?? 0}`,
      sub: `${career.nationalRecords ?? 0} national record${(career.nationalRecords ?? 0) === 1 ? '' : 's'}`,
      tone: 'text-gold',
      icon: 'trophy',
    },
    { label: 'Personal Records', value: `${prCount(career)}/${EVENT_ORDER.length}`, sub: 'Events with a PR', tone: 'text-lime', icon: 'trend' },
    { label: 'Career Income', value: formatMoney(career.totalEarned), sub: `Cash in hand ${formatMoney(career.money)}`, tone: 'text-lime', icon: 'briefcase' },
    { label: 'Hall of Fame', value: `${career.hallOfFameScore ?? 0}`, sub: 'Legacy points', tone: 'text-gold', icon: 'sparkle' },
  ];

  return (
    <div className="app-screen min-h-screen bg-ink-950">
      <GameHeader active="stats" />
      <main className="app-main mx-auto max-w-5xl px-3 py-5 sm:px-5 sm:py-7 short:flex short:flex-col">
        {/* Header (phones: the top bar already shows who and where) */}
        <div className="flex flex-wrap items-end justify-between gap-3 short:hidden">
          <div className="min-w-0">
            <div className="font-pixel text-sm font-bold uppercase tracking-wide text-gold">Career Stats</div>
            <h1 className="h-display text-4xl sm:text-5xl short:text-3xl">{career.profile.name}</h1>
            <p className="mt-1 text-sm text-chalk/60">
              {rank.name} · Age {career.age} · Year {career.year}, Week {career.week} · {career.profile.countryCode}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" className="btn-ghost !px-3.5 !py-2 !text-xs" onClick={() => navigate('hub')}>
              <Icon name="home" className="h-4 w-4" /> Home
            </button>
            <button type="button" className="btn-ghost !px-3.5 !py-2 !text-xs" onClick={() => openModal('settings')}>
              <Icon name="settings" className="h-4 w-4" /> Settings
            </button>
          </div>
        </div>

        {/* Tabs */}
        <div className="mt-4 flex flex-wrap gap-2 short:mt-0 short:shrink-0 short:gap-1">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              aria-pressed={tab === t.id}
              className={`inline-flex items-center gap-2 rounded-xl border-2 px-4 py-2.5 font-pixel text-base font-bold uppercase tracking-wide transition-[background-color,box-shadow,transform] duration-100 sm:text-lg short:gap-1 short:px-2 short:py-1 short:text-[10px] short:shadow-[0_2px_0_rgba(3,2,18,0.55)] ${
                tab === t.id
                  ? 'border-ink-950 bg-gold text-ink-950 shadow-[0_4px_0_#9a6400]'
                  : 'border-ink-600 bg-ink-800 text-chalk shadow-[0_4px_0_rgba(3,2,18,0.55)] hover:bg-ink-700'
              }`}
            >
              <Icon name={t.icon} className="h-4 w-4 short:h-3.5 short:w-3.5" /> {t.label}
            </button>
          ))}
        </div>

        {/* Overview */}
        {tab === 'overview' && (
          <div className="rail rail-fill rail-wide mt-4 flex flex-col gap-4 animate-rise-in short:mt-2 short:min-h-0 short:flex-1">
            <div className="stagger grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-4 short:grid-cols-2 short:content-start short:gap-1.5">
              {tiles.map((t) => (
                <div key={t.label} className="lift rounded-xl border-2 border-ink-700 bg-ink-850 p-3.5 shadow-[0_4px_0_rgba(3,2,18,0.5)] short:p-1.5 short:shadow-none">
                  <div className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-widest text-chalk/55">
                    <Icon name={t.icon} className={`h-3.5 w-3.5 ${t.tone}`} /> {t.label}
                  </div>
                  <div className={`mt-1 font-display text-3xl font-black leading-none num short:mt-0.5 short:text-lg ${t.tone}`}>{t.value}</div>
                  <div className="mt-1 truncate text-[11px] font-bold leading-snug text-chalk/60 short:mt-0 short:text-[9px]">{t.sub}</div>
                </div>
              ))}
            </div>

            <div className="rail-flatten grid gap-4 lg:grid-cols-[1.2fr_1fr]">
              {/* PR table */}
              <section className="panel glass p-4 sm:p-5 short:p-2.5">
                <div className="mb-3 flex items-center justify-between gap-2 short:mb-1">
                  <h2 className="h-display text-2xl flex items-center gap-2 short:text-base">
                    <Icon name="trend" className="h-5 w-5 text-lime" /> Personal Records
                  </h2>
                  <span className="label">PR / Season Best</span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm short:text-[11px]">
                    <thead>
                      <tr className="text-[10px] font-black uppercase tracking-widest text-chalk/50">
                        <th className="pb-1.5 pr-2">Event</th>
                        <th className="pb-1.5 px-2 text-right">PR</th>
                        <th className="pb-1.5 pl-2 text-right">Season Best</th>
                      </tr>
                    </thead>
                    <tbody>
                      {EVENT_ORDER.map((id) => {
                        const ev = EVENTS[id];
                        const pr = career.prs?.[id];
                        const sb = career.seasonBests?.[id];
                        const hasPr = typeof pr === 'number';
                        const hasSb = !!sb;
                        return (
                          <tr key={id} className={`border-t border-white/5 ${hasPr || hasSb ? '' : 'opacity-45'}`}>
                            <td className="py-1.5 pr-2 short:py-0.5">
                              <span className="font-bold text-chalk/90">{ev.shortName}</span>
                              <span className="ml-1.5 text-[11px] font-bold text-chalk/45">{ev.distance}m</span>
                            </td>
                            <td className="py-1.5 px-2 text-right font-display text-lg font-extrabold num text-lime short:py-0.5 short:text-sm">
                              {hasPr ? formatTime(pr) : '—'}
                            </td>
                            <td className="py-1.5 pl-2 text-right font-display text-lg font-extrabold num text-cyan short:py-0.5 short:text-sm">
                              {hasSb ? formatTime(sb!.time) : '—'}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </section>

              <div className="rail-flatten flex flex-col gap-3">
                <section className="panel glass p-4 sm:p-5 short:p-2.5" data-testid="stats-world-records">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="h-display flex items-center gap-2 text-2xl short:text-base">
                      <Icon name="trophy" className="h-5 w-5 text-gold" /> World Records
                    </h2>
                    <span className="font-display text-3xl font-black leading-none text-gold num" data-testid="stats-world-records-count">
                      {career.worldRecords ?? 0}
                    </span>
                  </div>
                  {wrRaces.length === 0 ? (
                    <p className="mt-2 text-xs leading-snug text-chalk/60">
                      No world records yet. Beat the world record mark in any event and it hangs here.
                    </p>
                  ) : (
                    <ul className="stagger mt-3 flex flex-col gap-2">
                      {wrRaces.map((r) => (
                        <li
                          key={r.id}
                          className="wr-row relative flex items-center gap-3 overflow-hidden rounded-lg border-2 border-gold/45 bg-gold/[0.08] px-3 py-2"
                        >
                          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-gold text-ink-950">
                            <Icon name="trophy" className="h-5 w-5" />
                          </span>
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-baseline gap-x-2">
                              <span className="font-display text-2xl leading-none tracking-wide text-gold">
                                {EVENTS[r.eventId]?.shortName ?? r.eventId}
                              </span>
                              <span className="num font-display text-2xl leading-none">{formatTime(r.time)}</span>
                            </div>
                            <div className="truncate text-[11px] font-bold text-chalk/60">
                              {r.meetName} · Year {r.year}, Week {r.week}
                            </div>
                          </div>
                          <span className="chip bg-gold text-ink-950">WR</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </section>

                {recentForm.length > 0 && (
                  <section className="panel glass p-4 sm:p-5 short:p-2.5">
                    <div className="label mb-2">Recent Form</div>
                    <div className="flex flex-wrap gap-1.5">
                      {recentForm.map((r) => (
                        <span key={r.id} className="chip bg-white/10 text-chalk/80">
                          <span className={`font-display font-black ${placementTone(r.placement)}`}>{ordinal(r.placement)}</span>
                          {EVENTS[r.eventId]?.shortName ?? r.eventId}
                        </span>
                      ))}
                    </div>
                    <div className="mt-3 grid grid-cols-2 gap-2">
                      <BestMeet history={history} />
                    </div>
                  </section>
                )}

                <section className="panel glass p-4 sm:p-5 short:p-2.5">
                  <div className="label mb-2">Athlete</div>
                  <div className="grid grid-cols-2 gap-1.5 text-xs font-bold sm:grid-cols-3">
                    {STAT_KEYS.map((k) => (
                      <div key={k} className="flex items-center justify-between gap-2 rounded-lg bg-white/[0.035] px-2.5 py-1.5">
                        <span className="text-chalk/60">{STAT_META[k].label}</span>
                        <span className="num text-chalk">{Math.round(career.stats[k])}</span>
                      </div>
                    ))}
                    <div className="flex items-center justify-between gap-2 rounded-lg bg-white/[0.035] px-2.5 py-1.5">
                      <span className="text-chalk/60">GPA</span>
                      <span className="num text-chalk">{career.gpa.toFixed(2)}</span>
                    </div>
                  </div>
                </section>
              </div>
            </div>
          </div>
        )}

        {/* Past races */}
        {tab === 'races' && (
          <div className="mt-4 animate-rise-in short:mt-2 short:flex short:min-h-0 short:flex-1 short:flex-col">
            <div className="mb-3 flex flex-wrap items-center gap-2 short:mb-1.5 short:shrink-0 short:gap-1">
              {FILTERS.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setFilter(f.id)}
                  aria-pressed={filter === f.id}
                  className={`rounded-lg border-2 px-3 py-1.5 font-pixel text-xs font-bold uppercase tracking-wide short:px-2 short:py-0.5 short:text-[9px] ${
                    filter === f.id ? 'border-cyan bg-cyan text-ink-900' : 'border-ink-600 bg-ink-800 text-chalk/75 hover:bg-ink-700'
                  }`}
                >
                  {f.label}
                </button>
              ))}
              <span className="ml-auto text-xs font-bold text-chalk/55">
                {filtered.length} race{filtered.length === 1 ? '' : 's'}
              </span>
            </div>

            {filtered.length === 0 ? (
              <div className="panel glass p-6 text-center text-sm text-chalk/60">
                {sortedHistory.length === 0 ? 'No races yet. Your first start is waiting on the globe.' : 'No races match this filter.'}
              </div>
            ) : (
              <ol className="rail rail-3 rail-xwide stagger flex flex-col gap-2 short:min-h-0 short:flex-1">
                {filtered.map((r) => {
                  const ev = EVENTS[r.eventId];
                  return (
                    <li key={r.id} className="rounded-xl border-2 border-ink-700 bg-ink-850 p-3 shadow-[0_4px_0_rgba(3,2,18,0.5)] short:p-1.5 short:shadow-none">
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                        <span className={`w-11 shrink-0 text-center font-display text-2xl font-black leading-none short:w-8 short:text-base ${placementTone(r.placement)}`}>
                          {ordinal(r.placement)}
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="truncate font-display text-xl leading-tight tracking-wide short:text-sm">{r.meetName || ev.name}</div>
                          <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] font-bold text-chalk/55 short:gap-x-1 short:text-[9px]">
                            <span>{ev?.shortName ?? r.eventId}</span>
                            <span>·</span>
                            <span>
                              Year {r.year}, Week {r.week}
                            </span>
                            <span>·</span>
                            <span>{r.label}</span>
                            <span>·</span>
                            <span>
                              {r.placement} of {r.fieldSize}
                            </span>
                          </div>
                        </div>
                        <div className="shrink-0 text-right">
                          <div className="font-display text-2xl font-black leading-none num short:text-base">{formatTime(r.time)}</div>
                          <div className="text-[10px] font-bold uppercase tracking-wide text-chalk/50 short:hidden">Time</div>
                        </div>
                      </div>
                      {(r.pr || r.sb || r.worldRecord || r.nationalRecord || r.championship || r.rivalBeaten !== null) && (
                        <div className="mt-2 flex flex-wrap gap-1 short:mt-0.5">
                          {r.pr && <span className="rounded bg-lime px-1.5 py-0.5 text-[9px] font-black uppercase leading-none text-ink-950">PR</span>}
                          {r.sb && <span className="rounded bg-turf-light px-1.5 py-0.5 text-[9px] font-black uppercase leading-none text-ink-950">SB</span>}
                          {r.worldRecord && <span className="rounded bg-gold px-1.5 py-0.5 text-[9px] font-black uppercase leading-none text-ink-950">WR</span>}
                          {r.nationalRecord && <span className="rounded bg-cyan px-1.5 py-0.5 text-[9px] font-black uppercase leading-none text-ink-950">NR</span>}
                          {r.championship && <span className="rounded bg-flame px-1.5 py-0.5 text-[9px] font-black uppercase leading-none text-white">Champ</span>}
                          {r.rivalBeaten === true && (
                            <span className="rounded bg-gold/25 px-1.5 py-0.5 text-[9px] font-black uppercase leading-none text-gold">Rival beaten</span>
                          )}
                          {r.rivalBeaten === false && (
                            <span className="rounded bg-berry/25 px-1.5 py-0.5 text-[9px] font-black uppercase leading-none text-berry">Rival won</span>
                          )}
                        </div>
                      )}
                    </li>
                  );
                })}
              </ol>
            )}
          </div>
        )}

        {/* Season standings */}
        {tab === 'standings' && (
          <div className="mt-4 flex flex-col gap-4 animate-rise-in short:mt-2 short:gap-2">
            {standings.length === 0 ? (
              <div className="panel glass p-6 text-center text-sm text-chalk/60">
                No standings yet. Race any meet to open the season table. Points go to the top 10 (10-8-7-6-5-4-3-2-1-1), and
                championship meets pay 1.5×. Olympic heats are skipped.
              </div>
            ) : (
              standings.map((season) => (
                <section key={season.year} className="panel glass overflow-hidden">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-ink-800 px-4 py-3 short:px-2.5 short:py-1.5">
                    <h2 className="h-display text-2xl short:text-base">Year {season.year} Season Standings</h2>
                    <span className="label">
                      {season.raceCount} race{season.raceCount === 1 ? '' : 's'}
                    </span>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm short:text-[11px]">
                      <thead>
                        <tr className="text-[10px] font-black uppercase tracking-widest text-chalk/50">
                          <th className="px-3 py-2 short:px-2 short:py-1">#</th>
                          <th className="px-3 py-2 short:px-2 short:py-1">Athlete</th>
                          <th className="px-3 py-2 short:px-2 short:py-1 text-right">Races</th>
                          <th className="px-3 py-2 short:px-2 short:py-1 text-right">Wins</th>
                          <th className="px-3 py-2 short:px-2 short:py-1 text-right">Podiums</th>
                          <th className="px-3 py-2 short:px-2 short:py-1 text-right">Best</th>
                          <th className="px-3 py-2 short:px-2 short:py-1 text-right">Points</th>
                        </tr>
                      </thead>
                      <tbody>
                        {season.rows.map((row) => {
                          const pos = row.position;
                          return (
                            <tr
                              key={row.id}
                              className={`border-t border-white/5 ${
                                row.isPlayer ? 'bg-lime/[0.12]' : row.isRival ? 'bg-gold/[0.05]' : ''
                              }`}
                            >
                              <td className="px-3 py-2.5 short:px-2 short:py-0.5">
                                <span className={`font-display text-xl font-black short:text-sm ${pos === 1 ? 'text-gold' : pos <= 3 ? 'text-chalk' : 'text-chalk/55'}`}>
                                  {pos}
                                </span>
                              </td>
                              <td className="px-3 py-2.5 short:px-2 short:py-0.5">
                                <span className="flex items-center gap-2">
                                  <Flag code={row.countryCode} className="h-4 w-6 shrink-0" />
                                  <span className={`truncate font-bold ${row.isPlayer ? 'text-lime' : 'text-chalk'}`}>{row.name}</span>
                                  {row.isPlayer && <span className="chip bg-lime !px-1.5 !py-0.5 !text-[9px] text-ink-950">YOU</span>}
                                  {row.isRival && <span className="chip bg-gold/25 !px-1.5 !py-0.5 !text-[9px] text-gold">RIVAL</span>}
                                </span>
                              </td>
                              <td className="px-3 py-2.5 short:px-2 short:py-0.5 text-right font-bold num text-chalk/75">{row.races}</td>
                              <td className="px-3 py-2.5 short:px-2 short:py-0.5 text-right font-bold num text-gold">{row.wins}</td>
                              <td className="px-3 py-2.5 short:px-2 short:py-0.5 text-right font-bold num text-chalk/75">{row.podiums}</td>
                              <td className="px-3 py-2.5 short:px-2 short:py-0.5 text-right font-bold num text-chalk/75">{row.best ?? '—'}</td>
                              <td className="px-3 py-2.5 short:px-2 short:py-0.5 text-right font-display text-xl font-black num text-cyan short:text-sm">{row.points}</td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </section>
              ))
            )}
          </div>
        )}

        {/* Achievements */}
        {tab === 'achievements' && (
          <div className="mt-4 animate-rise-in short:mt-2 short:flex short:min-h-0 short:flex-1 short:flex-col">
            <div className="panel glass mb-4 p-4 sm:p-5 short:mb-1.5 short:shrink-0 short:px-2.5 short:py-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="h-display text-2xl flex items-center gap-2 short:text-base">
                  <Icon name="medal" className="h-5 w-5 text-gold" /> Achievements
                </h2>
                <span className="font-display text-2xl font-black text-gold num short:text-base">
                  {unlockedCount}/{ACHIEVEMENTS.length}
                </span>
              </div>
              <div className="meter mt-2 h-3 short:mt-1 short:h-1.5">
                <span className="bg-gold" style={{ width: `${(unlockedCount / ACHIEVEMENTS.length) * 100}%` }} />
              </div>
              <p className="mt-1.5 text-xs text-chalk/60 short:hidden">Each achievement unlocks once and pays XP and cash into your career.</p>
            </div>
            <div className="rail rail-2 stagger grid gap-2.5 sm:grid-cols-2 short:min-h-0 short:flex-1">
              {ACHIEVEMENTS.map((a) => {
                const at = unlockedMap[a.id];
                const done = !!at;
                const [value, target] = a.progress(career);
                const pct = Math.max(0, Math.min(100, (value / Math.max(1, target)) * 100));
                return (
                  <div
                    key={a.id}
                    className={`rounded-xl border-2 p-3.5 shadow-[0_4px_0_rgba(3,2,18,0.5)] short:p-2 short:shadow-none ${
                      done ? 'border-gold/50 bg-gold/[0.06]' : 'border-ink-700 bg-ink-850'
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <span
                        className={`grid h-11 w-11 shrink-0 place-items-center rounded-lg border-2 short:h-7 short:w-7 ${done ? '' : 'opacity-45'}`}
                        style={{ background: `${a.color}1F`, borderColor: `${a.color}66`, color: a.color }}
                      >
                        <Icon name={a.icon as IconName} className="h-5 w-5" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-display text-xl leading-none tracking-wide short:text-sm">{a.name}</span>
                          {done && (
                            <span className="rounded bg-gold px-1.5 py-0.5 text-[9px] font-black uppercase leading-none text-ink-950">
                              Unlocked Y{at.year} W{at.week}
                            </span>
                          )}
                        </div>
                        <p className="mt-1 text-xs leading-snug text-chalk/65 phone-clamp short:text-[10px]">{a.blurb}</p>
                      </div>
                    </div>
                    <div className="mt-2.5 flex items-center gap-2 short:mt-1">
                      <div className="meter h-2 flex-1 short:h-1.5">
                        <span style={{ width: `${pct}%`, background: done ? '#FFC53D' : a.color }} />
                      </div>
                      <span className="text-[11px] font-bold num text-chalk/65">
                        {Math.round(value * 10) / 10}/{target}
                      </span>
                    </div>
                    <div className="mt-1.5 flex flex-wrap gap-x-3 text-[11px] font-bold short:mt-0.5 short:text-[9px]">
                      <span className="text-cyan">+{a.xp} XP</span>
                      {a.money > 0 && <span className="text-lime">+{formatMoney(a.money)}</span>}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
