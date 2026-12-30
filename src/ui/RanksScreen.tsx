import { RANKS, RANK_LIST } from '../data/ranks';
import { useGameStore } from '../store/useGameStore';
import { useUiStore } from '../store/useUiStore';
import { PROMOTION_BONUS, promotionStatus } from '../simulation/progress';
import { GameHeader } from './GameHeader';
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

/**
 * Full-screen career ladder: every rank in order on a timeline, with the
 * player's current position, promotion checklist, rewards and perks.
 */
export function RanksScreen() {
  const career = useGameStore((s) => s.career);
  const navigate = useUiStore((s) => s.navigate);

  if (!career) return null;
  const currentIdx = RANKS[career.rank].index;
  const promo = promotionStatus(career);
  const nextRank = promo.nextRank ? RANKS[promo.nextRank] : null;
  const promoBonus = nextRank ? PROMOTION_BONUS[nextRank.id] ?? 0 : 0;

  return (
    <div className="min-h-screen bg-ink-950">
      <GameHeader active="ranks" />
      <main className="mx-auto max-w-4xl px-3 py-5 sm:px-5 sm:py-7">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <div className="font-pixel text-sm font-bold uppercase tracking-wide text-gold">Rank Ladder</div>
            <h1 className="h-display text-4xl sm:text-5xl">Road to the Top</h1>
            <p className="mt-1 text-sm text-chalk/60">Seven ranks from high school JV to the Olympic Games. Meet the criteria to move up.</p>
          </div>
          <button type="button" className="btn-ghost !px-3.5 !py-2 !text-xs" onClick={() => navigate('hub')}>
            <Icon name="chevronLeft" className="h-4 w-4" /> Back to home
          </button>
        </div>

        {/* Current standing */}
        <section className="panel mt-4 overflow-hidden">
          <div className="h-2.5" aria-hidden="true" style={{ background: RANKS[career.rank].color }} />
          <div className="p-4 sm:p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="text-[11px] font-bold uppercase tracking-wide text-chalk/60">Current rank</div>
                <div className="h-display text-4xl leading-none sm:text-5xl" style={{ color: RANKS[career.rank].color }}>
                  {RANKS[career.rank].name}
                </div>
                <p className="mt-1.5 max-w-xl text-sm text-chalk/65">{RANKS[career.rank].blurb}</p>
              </div>
              <div className="text-right">
                <div className="font-display text-5xl leading-none">
                  {currentIdx + 1}
                  <span className="text-2xl text-chalk/45">/{RANK_LIST.length}</span>
                </div>
                <div className="text-[10px] font-bold uppercase tracking-wide text-chalk/60">Rank step</div>
              </div>
            </div>

            <div className="mt-4 grid gap-4 md:grid-cols-2">
              <div>
                <div className="mb-1.5 text-[11px] font-bold uppercase tracking-wide text-chalk/60">
                  {promo.isMax ? 'You are at the top' : 'Promotion checklist'}
                </div>
                {promo.isMax ? (
                  <div className="rounded-lg border-2 border-gold/50 bg-gold/10 px-3 py-2.5 text-sm font-semibold text-gold">
                    Top of the ladder. Every meet is now about medals, records and your legacy.
                  </div>
                ) : (
                  <div className="flex flex-col gap-1.5">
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
                        <span className="flex-1 text-chalk/80">{c.label}</span>
                        <span className={`font-display text-lg leading-none ${c.done ? 'text-lime' : 'text-chalk/65'}`}>{c.value}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
              {nextRank ? (
                <div className="rounded-xl border-2 border-ink-700 bg-ink-900 p-3.5">
                  <div className="text-[11px] font-bold uppercase tracking-wide text-chalk/60">Next rank</div>
                  <div className="font-display text-3xl leading-none" style={{ color: nextRank.color }}>
                    {nextRank.name}
                  </div>
                  <p className="mt-1 text-xs leading-snug text-chalk/60">{nextRank.blurb}</p>
                  <div className="mt-2 flex flex-wrap gap-1.5 text-[11px] font-bold">
                    <span className="chip bg-white/10 text-chalk/75">XP ×{nextRank.xpMultiplier.toFixed(2)}</span>
                    {promoBonus > 0 && <span className="chip bg-lime/15 text-lime">Promotion bonus {formatMoney(promoBonus)}</span>}
                    <span className="chip bg-white/10 text-chalk/75">Field of {nextRank.fieldSize}</span>
                  </div>
                  <div className={`mt-2.5 rounded-md px-2.5 py-1.5 text-xs font-bold ${promo.eligible ? 'bg-lime/15 text-lime' : 'bg-ink-950 text-chalk/60'}`}>
                    {promo.eligible ? 'Criteria met — finish your next meet to get promoted.' : `${promo.checks.filter((c) => c.done).length}/${promo.checks.length} checks done`}
                  </div>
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
        <ol className="relative mt-6 flex flex-col gap-3">
          {RANK_LIST.map((rank) => {
            const isCurrent = rank.id === career.rank;
            const reached = rank.index <= currentIdx;
            const isNext = rank.index === currentIdx + 1;
            const log = career.promotedLog?.[rank.id];
            const bonus = PROMOTION_BONUS[rank.id] ?? 0;
            const status = isCurrent ? 'Current rank' : reached ? `Reached${log ? ` · Year ${log.year}, Week ${log.week}` : ''}` : isNext ? 'Next up' : 'Locked';
            const statusTone = isCurrent
              ? 'bg-gold text-ink-950'
              : reached
                ? 'bg-lime/20 text-lime'
                : isNext
                  ? 'bg-cyan/15 text-cyan'
                  : 'bg-ink-800 text-chalk/55';
            return (
              <li key={rank.id} className="relative flex gap-3 sm:gap-4">
                {/* Node + connector */}
                <div className="relative flex w-9 shrink-0 flex-col items-center sm:w-11">
                  {rank.index < RANK_LIST.length - 1 && (
                    <span
                      className="absolute left-1/2 top-9 h-[calc(100%+0.75rem)] w-1 -translate-x-1/2 rounded-full"
                      style={{ background: rank.index < currentIdx ? '#C6F135' : '#1E3A5C' }}
                      aria-hidden="true"
                    />
                  )}
                  <span
                    className={`relative z-10 grid h-9 w-9 place-items-center rounded-xl border-2 font-display text-xl leading-none sm:h-11 sm:w-11 sm:text-2xl ${
                      isCurrent
                        ? 'border-gold bg-gold text-ink-950'
                        : reached
                          ? 'border-lime/60 bg-ink-900 text-lime'
                          : isNext
                            ? 'border-cyan/60 bg-ink-900 text-cyan'
                            : 'border-ink-700 bg-ink-900 text-chalk/45'
                    }`}
                  >
                    {reached && !isCurrent ? <Icon name="check" className="h-5 w-5" /> : rank.index + 1}
                  </span>
                </div>

                {/* Card */}
                <div
                  className={`min-w-0 flex-1 rounded-2xl border-2 p-3.5 shadow-[0_4px_0_rgba(2,6,14,0.45)] sm:p-4 ${
                    isCurrent
                      ? 'border-gold/70 bg-ink-850'
                      : isNext
                        ? 'border-cyan/40 bg-ink-850'
                        : reached
                          ? 'border-ink-700 bg-ink-850'
                          : 'border-ink-800 bg-ink-900/60'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="h-3 w-3 shrink-0 rounded-sm" style={{ background: rank.color }} />
                      <h2 className="font-display text-2xl leading-none tracking-wide sm:text-3xl" style={{ color: reached || isNext ? rank.color : undefined }}>
                        {rank.name}
                      </h2>
                    </div>
                    <span className={`rounded-md px-2 py-0.5 font-pixel text-[11px] font-bold uppercase tracking-wide ${statusTone}`}>{status}</span>
                  </div>
                  <p className="mt-1.5 text-sm leading-snug text-chalk/65">{rank.blurb}</p>

                  <div className="mt-2.5 grid gap-1.5 sm:grid-cols-2">
                    {isCurrent && promo.checks.length > 0
                      ? promo.checks.map((c) => (
                          <div key={c.key} className="flex items-start gap-1.5 text-xs leading-snug text-chalk/75">
                            <Icon name={c.done ? 'check' : 'lock'} className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${c.done ? 'text-lime' : 'text-chalk/50'}`} />
                            <span>
                              {c.label} <span className="font-bold text-chalk/90">({c.value})</span>
                            </span>
                          </div>
                        ))
                      : requirementLines(rank).map((line) => (
                          <div key={line} className="flex items-start gap-1.5 text-xs leading-snug text-chalk/70">
                            <Icon name={reached ? 'check' : isNext ? 'target' : 'lock'} className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${reached ? 'text-lime' : 'text-chalk/45'}`} />
                            <span>{line}</span>
                          </div>
                        ))}
                  </div>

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
                      Beat this rank's checklist to unlock <span style={{ color: nextRank.color }}>{nextRank.name}</span>.
                    </div>
                  )}
                </div>
              </li>
            );
          })}
        </ol>

        <footer className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t-2 border-ink-800 pb-4 pt-4 text-xs text-chalk/60">
          <span>Ratings reset when you move up. New events, venues and sponsors unlock at higher ranks.</span>
          <button type="button" className="font-bold uppercase tracking-wide text-chalk/60 hover:text-chalk" onClick={() => navigate('globe')}>
            Open World Tour Globe
          </button>
        </footer>
      </main>
    </div>
  );
}
