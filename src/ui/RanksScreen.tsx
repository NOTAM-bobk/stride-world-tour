import { useState } from 'react';
import { RANKS, RANK_LIST } from '../data/ranks';
import { useGameStore } from '../store/useGameStore';
import { useUiStore } from '../store/useUiStore';
import { PROMOTION_BONUS, promotionStatus, type PromotionCheck } from '../simulation/progress';
import { defaultMeetFor } from '../simulation/calendarEngine';
import { GameHeader } from './GameHeader';
import { startMeet } from './startMeet';
import { Icon } from './Icon';
import { formatMoney } from '../utils/format';
import type { RankDef } from '../types';

function requirementLines(rank: RankDef): string[] {
  const c = rank.criteria;
  if (!c) return ['Top of the ladder — no promotion needed. Chase medals, records and Olympic gold.'];
  const lines = [`Complete ${c.races} meet${c.races === 1 ? '' : 's'} at this level`, `Earn ${c.rating} rating points`];
  if (c.championships > 0) lines.push(`Race ${c.championships} championship event${c.championships === 1 ? '' : 's'}`);
  if (c.championshipBest !== null) lines.push(`Finish in the top ${c.championshipBest} at a championship`);
  return lines;
}

/** Promotion checklist with a progress bar for each requirement. */
function Checklist({ checks, boxed = false }: { checks: PromotionCheck[]; boxed?: boolean }) {
  return (
    <div className="flex flex-col gap-2">
      {checks.map((c) => (
        <div
          key={c.key}
          className={
            boxed
              ? `rounded-lg border-2 px-2.5 py-2 ${c.done ? 'border-turf/50 bg-turf/10' : 'border-ink-700 bg-ink-900/60'}`
              : ''
          }
        >
          <div className="flex items-center gap-2 text-xs">
            <span className={`grid h-5 w-5 shrink-0 place-items-center rounded-md ${c.done ? 'bg-lime text-ink-950' : 'bg-ink-700 text-chalk/60'}`}>
              <Icon name={c.done ? 'check' : 'lock'} className="h-3 w-3" />
            </span>
            <span className="flex-1 text-chalk/80">{c.label}</span>
            <span className={`font-display text-lg leading-none ${c.done ? 'text-lime' : 'text-chalk/65'}`}>{c.value}</span>
          </div>
          <div className="meter mt-1.5 ml-7 h-1.5">
            <span style={{ width: `${c.pct}%`, background: c.done ? '#C6FF3D' : '#3BE8FF' }} />
          </div>
        </div>
      ))}
    </div>
  );
}

/**
 * Full-screen career ladder: a seven-step ladder strip, the current rank
 * standing with promotion checklist and a vertical timeline of every rank.
 * Current and next rank cards start open; tap a card to expand or fold it.
 */
export function RanksScreen() {
  const career = useGameStore((s) => s.career);
  const navigate = useUiStore((s) => s.navigate);
  const toast = useUiStore((s) => s.showToast);
  const [toggled, setToggled] = useState<Record<string, boolean>>({});

  if (!career) return null;
  const total = RANK_LIST.length;
  const currentIdx = RANKS[career.rank].index;
  const promo = promotionStatus(career);
  const nextRank = promo.nextRank ? RANKS[promo.nextRank] : null;
  const promoBonus = nextRank ? PROMOTION_BONUS[nextRank.id] ?? 0 : 0;
  const ladderPct = total > 1 ? (currentIdx / (total - 1)) * 100 : 100;
  const promotionsLeft = total - 1 - currentIdx;
  const checksDone = promo.checks.filter((c) => c.done).length;
  const checksLeft = promo.checks.filter((c) => !c.done).length;
  const missingCheck = promo.checks.find((c) => !c.done) ?? null;

  const startNextMeet = () => {
    const fresh = useGameStore.getState().career;
    if (!fresh) return;
    const pick = defaultMeetFor(fresh);
    if (pick.meet && pick.ok) {
      const res = startMeet(pick.meet);
      if (res.ok) return;
    }
    const ui = useUiStore.getState();
    ui.navigate('globe');
    toast(pick.reason ? `${pick.reason} Pick another meet on the globe.` : 'Pick a meet on the globe.', 'warn');
  };

  return (
    <div className="app-screen min-h-screen bg-ink-950">
      <GameHeader active="ranks" />
      <main className="app-main mx-auto max-w-4xl px-3 py-5 sm:px-5 sm:py-7 short:flex short:flex-col">
        <div className="flex flex-wrap items-end justify-between gap-3 short:hidden">
          <div>
            <h1 className="h-display text-4xl sm:text-5xl short:text-3xl">Road to the Top</h1>
            <p className="mt-1 text-sm text-chalk/60">Seven ranks from high school JV to the Olympics. Meet the criteria to move up.</p>
          </div>
          <button type="button" className="btn-ghost !px-3.5 !py-2 !text-xs" onClick={() => navigate('hub')}>
            <Icon name="home" className="h-4 w-4" /> Home
          </button>
        </div>

        {/* Ladder strip */}
        <section className="panel mt-4 p-4 sm:p-5 short:mt-0 short:shrink-0 short:px-2.5 short:py-1.5">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="font-pixel text-sm font-bold uppercase tracking-wide text-chalk/70 short:text-[10px]">Road to the Top · Your climb</h2>
            <span className="text-xs font-bold text-chalk/70 short:text-[10px]">
              Step {currentIdx + 1} of {total} ·{' '}
              {promotionsLeft === 0 ? 'Top of the ladder' : `${promotionsLeft} promotion${promotionsLeft === 1 ? '' : 's'} to the top`}
            </span>
          </div>
          <div className="relative mt-4 pb-1 short:mt-1 short:pb-0">
            <div
              className="absolute left-[7.14%] right-[7.14%] top-[15px] h-1.5 rounded-none bg-ink-800 sm:top-[19px] short:top-[11px] short:h-1"
              aria-hidden="true"
            >
              <div
                className="h-full rounded-none transition-[width] duration-500"
                style={{ width: `${ladderPct}%`, background: 'linear-gradient(90deg, #28D17C, #C6FF3D 55%, #FFD23F)' }}
              />
            </div>
            <div className="relative grid grid-cols-7 gap-1">
              {RANK_LIST.map((r) => {
                const reached = r.index < currentIdx;
                const isCur = r.index === currentIdx;
                const isNext = r.index === currentIdx + 1;
                return (
                  <div key={r.id} className="flex min-w-0 flex-col items-center gap-1.5 short:gap-0.5">
                    <span
                      className={`relative z-10 grid h-9 w-9 place-items-center rounded-full border-2 font-display text-lg leading-none sm:h-11 sm:w-11 sm:text-xl short:h-6 short:w-6 short:text-sm ${
                        isCur
                          ? 'border-gold bg-gold text-ink-950'
                          : reached
                            ? 'border-turf bg-turf/25 text-lime'
                            : isNext
                              ? 'border-cyan/70 bg-ink-900 text-cyan'
                              : 'border-ink-700 bg-ink-900 text-chalk/55'
                      }`}
                    >
                      {reached ? (
                        <Icon name="check" className="h-4 w-4 sm:h-5 sm:w-5 short:h-3 short:w-3" />
                      ) : isCur ? (
                        <Icon name="star" className="h-4 w-4 sm:h-5 sm:w-5 short:h-3 short:w-3" />
                      ) : (
                        r.index + 1
                      )}
                      {isCur && (
                        <span
                          className="pointer-events-none absolute -inset-1.5 -z-10 rounded-full border-2 border-gold/40 motion-safe:animate-pulse"
                          aria-hidden="true"
                        />
                      )}
                    </span>
                    <span
                      className={`max-w-full truncate font-pixel text-[10px] font-bold uppercase tracking-wide short:text-[8px] ${
                        isCur ? 'text-gold' : reached ? 'text-lime/85' : isNext ? 'text-cyan/85' : 'text-chalk/55'
                      }`}
                    >
                      {r.short}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Phone: current standing and every rank become one sideways swipe rail. */}
        <div className="rail rail-fill rail-wide short:mt-2 short:min-h-0 short:flex-1">
        {/* Current standing */}
        <section className="panel mt-4 overflow-hidden short:mt-0">
          <div className="h-2.5 short:h-1" aria-hidden="true" style={{ background: RANKS[career.rank].color }} />
          <div className="p-4 sm:p-5 short:p-2.5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="text-[11px] font-bold uppercase tracking-wide text-chalk/60">Current rank</div>
                <div className="h-display text-4xl leading-none sm:text-5xl short:text-xl" style={{ color: RANKS[career.rank].color }}>
                  {RANKS[career.rank].name}
                </div>
                <p className="mt-1.5 max-w-xl text-sm text-chalk/65 short:hidden">{RANKS[career.rank].blurb}</p>
              </div>
              <div className="text-right">
                <div className="font-display text-5xl leading-none short:text-2xl">
                  {currentIdx + 1}
                  <span className="text-2xl text-chalk/45">/{total}</span>
                </div>
                <div className="text-[10px] font-bold uppercase tracking-wide text-chalk/60">Rank step</div>
              </div>
            </div>

            <div className="stagger mt-4 grid gap-4 md:grid-cols-2 short:mt-2 short:grid-cols-1 short:gap-2">
              <div>
                <div className="mb-1.5 text-[11px] font-bold uppercase tracking-wide text-chalk/60">
                  {promo.isMax ? 'You are at the top' : 'Promotion checklist'}
                </div>
                {promo.isMax ? (
                  <div className="rounded-lg border-2 border-gold/50 bg-gold/10 px-3 py-2.5 text-sm font-semibold text-gold">
                    Top of the ladder. Every meet is now about medals, records and your legacy.
                  </div>
                ) : (
                  <Checklist checks={promo.checks} boxed />
                )}
              </div>
              {nextRank ? (
                <div className="rounded-xl border-2 border-ink-700 bg-ink-900 p-3.5 short:p-2">
                  <div className="text-[11px] font-bold uppercase tracking-wide text-chalk/60">Next rank</div>
                  <div className="font-display text-3xl leading-none short:text-lg" style={{ color: nextRank.color }}>
                    {nextRank.name}
                  </div>
                  <p className="mt-1 text-xs leading-snug text-chalk/60 short:hidden">{nextRank.blurb}</p>
                  <div className="mt-2 flex flex-wrap gap-1.5 text-[11px] font-bold">
                    <span className="chip bg-white/10 text-chalk/75">XP ×{nextRank.xpMultiplier.toFixed(2)}</span>
                    {promoBonus > 0 && <span className="chip bg-lime/15 text-lime">Promotion bonus {formatMoney(promoBonus)}</span>}
                    <span className="chip bg-white/10 text-chalk/75">Field of {nextRank.fieldSize}</span>
                  </div>
                  <div
                    className={`mt-2.5 rounded-md px-2.5 py-1.5 text-xs font-bold ${
                      checksLeft === 0
                        ? 'bg-lime/15 text-lime'
                        : checksLeft === 1
                          ? 'bg-cyan/15 text-cyan'
                          : 'bg-ink-950 text-chalk/70'
                    }`}
                  >
                    {checksLeft === 0
                      ? 'All checks cleared — your next meet can promote you.'
                      : checksLeft === 1 && missingCheck
                        ? `One check left: ${missingCheck.label.toLowerCase()}`
                        : `${checksDone}/${promo.checks.length} checks done`}
                  </div>
                  {!career.retired && (
                    <button type="button" className="btn-lime mt-2.5 w-full !py-2.5 !text-sm short:mt-1.5 short:!py-1.5 short:!text-xs" onClick={startNextMeet}>
                      <Icon name="flag" className="h-4 w-4" /> Race next meet
                    </button>
                  )}
                </div>
              ) : (
                <div className="rounded-xl border-2 border-gold/40 bg-gold/[0.07] p-3.5 text-sm text-chalk/75">
                  You have reached the final rank. Win Olympic medals and set records to build your Hall of Fame case.
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Timeline */}
        <h2 className="mt-6 font-pixel text-sm font-bold uppercase tracking-wide text-chalk/70 short:hidden">Full rank timeline</h2>
        <ol className="rail-flatten stagger relative mt-2.5 flex flex-col gap-3">
          {RANK_LIST.map((rank) => {
            const isCurrent = rank.id === career.rank;
            const reached = rank.index <= currentIdx;
            const isNext = rank.index === currentIdx + 1;
            const log = career.promotedLog?.[rank.id];
            const bonus = PROMOTION_BONUS[rank.id] ?? 0;
            const expanded = toggled[rank.id] ?? (isCurrent || isNext);
            const status = isCurrent
              ? 'You are here'
              : reached
                ? `Reached${log ? ` · Y${log.year} W${log.week}` : ''}`
                : isNext
                  ? 'Next up'
                  : 'Locked';
            const statusTone = isCurrent
              ? 'bg-gold text-ink-950'
              : reached
                ? 'bg-lime/20 text-lime'
                : isNext
                  ? 'bg-cyan/15 text-cyan'
                  : 'bg-ink-800 text-chalk/65';
            return (
              <li key={rank.id} className="relative flex gap-3 sm:gap-4">
                {/* Node + connector (the ladder strip covers this on phones) */}
                <div className="relative flex w-10 shrink-0 flex-col items-center sm:w-12 short:hidden">
                  {rank.index < total - 1 && (
                    <span
                      className={`absolute left-1/2 top-10 h-[calc(100%+0.75rem)] w-1 -translate-x-1/2 rounded-full sm:top-12 ${
                        rank.index < currentIdx
                          ? 'bg-turf'
                          : rank.index === currentIdx
                            ? 'bg-gradient-to-b from-gold via-cyan/50 to-ink-700'
                            : 'bg-ink-800'
                      }`}
                      aria-hidden="true"
                    />
                  )}
                  <span
                    className={`relative z-10 grid h-10 w-10 place-items-center rounded-full border-2 font-display text-xl leading-none sm:h-12 sm:w-12 sm:text-2xl ${
                      isCurrent
                        ? 'border-gold bg-gold text-ink-950'
                        : reached
                          ? 'border-turf bg-turf/25 text-lime'
                          : isNext
                            ? 'border-cyan/70 bg-ink-900 text-cyan'
                            : 'border-ink-700 bg-ink-900 text-chalk/55'
                    }`}
                  >
                    {isCurrent ? (
                      <Icon name="star" className="h-5 w-5" />
                    ) : reached ? (
                      <Icon name="check" className="h-5 w-5" />
                    ) : isNext ? (
                      rank.index + 1
                    ) : (
                      <Icon name="lock" className="h-4 w-4" />
                    )}
                    {isCurrent && (
                      <span
                        className="pointer-events-none absolute -inset-1.5 -z-10 rounded-full border-2 border-gold/40 motion-safe:animate-pulse"
                        aria-hidden="true"
                      />
                    )}
                  </span>
                </div>

                {/* Card */}
                <div
                  className={`min-w-0 flex-1 overflow-hidden rounded-2xl border-2 shadow-[0_4px_0_rgba(3,2,18,0.5)] ${
                    isCurrent
                      ? 'border-gold/70 bg-ink-850'
                      : isNext
                        ? 'border-cyan/40 bg-ink-850'
                        : reached
                          ? 'border-ink-700 bg-ink-850'
                          : 'border-ink-800 bg-ink-900/60'
                  }`}
                >
                  <button
                    type="button"
                    aria-expanded={expanded}
                    onClick={() => setToggled((t) => ({ ...t, [rank.id]: !expanded }))}
                    className="flex w-full items-center justify-between gap-3 px-3.5 py-3 text-left transition-colors hover:bg-white/[0.03] sm:px-4 short:pointer-events-none short:px-2.5 short:py-2"
                  >
                    <span className="block min-w-0">
                      <span className="flex flex-wrap items-center gap-2">
                        <span className="h-3 w-3 shrink-0 rounded-sm" style={{ background: rank.color }} />
                        <span
                          className="font-display text-2xl leading-none tracking-wide sm:text-3xl short:text-lg"
                          style={{ color: reached || isNext ? rank.color : undefined }}
                        >
                          {rank.name}
                        </span>
                      </span>
                      <span className="mt-1.5 flex flex-wrap items-center gap-2">
                        <span className={`rounded-md px-2 py-0.5 font-pixel text-[10px] font-bold uppercase tracking-wide ${statusTone}`}>
                          {status}
                        </span>
                        {!expanded && <span className="text-xs text-chalk/60 short:hidden">XP ×{rank.xpMultiplier.toFixed(2)}</span>}
                      </span>
                    </span>
                    <span className="flex shrink-0 items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-chalk/60 short:hidden">
                      <span className="hidden sm:inline">{expanded ? 'Hide' : 'Details'}</span>
                      <Icon name={expanded ? 'chevronUp' : 'chevronDown'} className="h-4 w-4" />
                    </span>
                  </button>

                  {/* Phone cards always show details; there is room sideways. */}
                  {(
                    <div className={`border-t-2 border-ink-800 px-3.5 pb-3.5 pt-3 sm:px-4 short:px-2.5 short:pb-2.5 short:pt-2 ${expanded ? '' : 'hidden short:block'}`}>
                      <p className="text-sm leading-snug text-chalk/65 short:text-[11px]">{rank.blurb}</p>

                      {isCurrent && promo.checks.length > 0 ? (
                        <div className="mt-2.5">
                          <Checklist checks={promo.checks} />
                        </div>
                      ) : (
                        <div className="mt-2.5 grid gap-1.5 sm:grid-cols-2 short:mt-1.5 short:grid-cols-1 short:gap-1">
                          {requirementLines(rank).map((line) => (
                            <div key={line} className="flex items-start gap-1.5 text-xs leading-snug text-chalk/70">
                              <Icon
                                name={reached ? 'check' : isNext ? 'target' : 'lock'}
                                className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${reached ? 'text-lime' : isNext ? 'text-cyan' : 'text-chalk/55'}`}
                              />
                              <span>{line}</span>
                            </div>
                          ))}
                        </div>
                      )}

                      <div className="mt-3 flex flex-wrap gap-1.5 text-[11px] font-bold">
                        <span className="chip bg-cyan/15 text-cyan">XP ×{rank.xpMultiplier.toFixed(2)}</span>
                        <span className="chip bg-white/10 text-chalk/75">Field of {rank.fieldSize}</span>
                        <span className="chip bg-white/10 text-chalk/75">
                          {rank.travelDiscount < 1 ? `Travel ${Math.round((1 - rank.travelDiscount) * 100)}% off` : 'Full travel cost'}
                        </span>
                        {rank.jobPay > 0 && <span className="chip bg-lime/15 text-lime">Side job {formatMoney(rank.jobPay)}/week</span>}
                        {bonus > 0 && <span className="chip bg-gold/20 text-gold">Promotion bonus {formatMoney(bonus)}</span>}
                      </div>

                      <div className="mt-2.5 flex flex-wrap gap-x-3 gap-y-1 border-t-2 border-ink-800 pt-2.5 text-xs text-chalk/65">
                        {rank.perks.map((p) => (
                          <span key={p} className="inline-flex items-center gap-1">
                            <Icon name="star" className="h-3 w-3 text-gold" /> {p}
                          </span>
                        ))}
                      </div>

                      {isCurrent && !promo.isMax && nextRank && (
                        <div className="mt-2.5 text-xs font-bold text-chalk/65">
                          {checksLeft === 0
                            ? `All checks cleared. Finish your next meet to reach ${nextRank.name}.`
                            : `Beat this rank's checklist to unlock ${nextRank.name}.`}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </li>
            );
          })}
        </ol>
        </div>

        <footer className="mt-6 short:hidden flex flex-wrap items-center justify-between gap-2 border-t-2 border-ink-800 pb-4 pt-4 text-xs text-chalk/60">
          <span>Ratings reset when you move up. New events, venues and sponsors unlock at higher ranks.</span>
          <button type="button" className="font-bold uppercase tracking-wide text-chalk/60 hover:text-chalk" onClick={() => navigate('globe')}>
            Open World Tour Globe
          </button>
        </footer>
      </main>
    </div>
  );
}
