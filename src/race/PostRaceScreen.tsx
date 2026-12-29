import type { RaceRewardSummary, RaceSetup } from '../types';
import { RANKS } from '../data/ranks';
import { formatGap, formatMoney, formatTime, ordinal } from '../utils/format';
import { Flag } from '../ui/Flag';
import { Icon, type IconName } from '../ui/Icon';

interface PostRaceScreenProps {
  setup: RaceSetup;
  summary: RaceRewardSummary;
  olympicFinalAvailable: boolean;
  onBack: () => void;
  onOlympicFinal: () => void;
}

export function PostRaceScreen({ setup, summary, olympicFinalAvailable, onBack, onOlympicFinal }: PostRaceScreenProps) {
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
      <div className="mx-auto max-w-6xl px-4 py-5 sm:px-6 sm:py-8">
        {/* Header */}
        <div className="flex flex-wrap items-end justify-between gap-4 mb-5">
          <div className="min-w-0">
            <div className="label text-cyan mb-1">
              Race Complete · {setup.meet.name} · {setup.venue.city}
            </div>
            <h1 className="h-display text-5xl sm:text-7xl">
              {summary.placement === 1 ? 'Victory' : summary.placement <= 3 ? 'Podium' : 'Race Complete'}
              <span className="text-flame">.</span>
            </h1>
            <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
              {badges.map((b) => (
                <span key={b.text} className={`chip ${b.cls}`}>
                  {b.icon && <Icon name={b.icon} className="h-3.5 w-3.5" />}
                  {b.text}
                </span>
              ))}
            </div>
          </div>
          <div className="panel glass px-5 py-3.5 flex items-center gap-4 sm:gap-6">
            <div className="text-center">
              <div className="label">Placing</div>
              <div className={`font-display text-5xl font-black leading-none ${placeColor}`}>{ordinal(summary.placement)}</div>
              <div className="text-[11px] text-chalk/50 font-bold">of {summary.fieldSize}</div>
            </div>
            <div className="h-14 w-px bg-white/15" />
            <div className="text-center">
              <div className="label">Time</div>
              <div className="font-display text-5xl font-black leading-none num">{formatTime(summary.time)}</div>
              <div className="text-[11px] text-chalk/50 font-bold">
                {setup.event.name} · {setup.event.distance}m
              </div>
            </div>
          </div>
        </div>

        <div className="grid gap-4 lg:grid-cols-[1.12fr_1fr] lg:gap-5">
          {/* Left column: results */}
          <div className="flex flex-col gap-4">
            <div className="panel glass p-4 sm:p-5">
              <div className="flex items-center justify-between mb-3">
                <h2 className="h-display text-2xl">Results</h2>
                <span className="label">
                  {setup.event.surfaceLabel} · {setup.weather.tempC}°C · {setup.weather.label}
                </span>
              </div>
              <div className="flex flex-col gap-1">
                {summary.results.map((r) => (
                  <div
                    key={r.id}
                    className={`flex items-center gap-2.5 sm:gap-3 px-2.5 py-2 rounded-sm ${
                      r.isPlayer
                        ? 'bg-flame/20 border-l-4 border-flame'
                        : r.isRival
                          ? 'bg-gold/10 border-l-4 border-gold'
                          : 'bg-white/[0.035]'
                    }`}
                  >
                    <span className="w-6 text-right font-display text-xl font-black text-chalk/70 num">{r.placement}</span>
                    <Flag code={r.countryCode} className="h-4 w-6" />
                    <span className="flex-1 min-w-0 flex items-center gap-1.5">
                      <span className="font-bold truncate">{r.name}</span>
                      {r.isPlayer && <span className="chip bg-flame text-white !px-1.5 !py-0.5 !text-[9px]">YOU</span>}
                      {r.isRival && <span className="chip bg-gold text-ink-900 !px-1.5 !py-0.5 !text-[9px]">RIVAL</span>}
                    </span>
                    <span className="font-display text-lg sm:text-xl font-extrabold num">{formatTime(r.time)}</span>
                    <span className="w-14 sm:w-16 text-right text-xs text-chalk/50 font-bold num">
                      {r.placement === 1 ? '—' : formatGap(r.time - winnerTime)}
                    </span>
                  </div>
                ))}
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
                <p className="text-sm text-chalk/75 mt-1">A top-six finish books your lane in the medal final. Rest up, then line up again.</p>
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
                <div className="mt-2 text-xs text-chalk/45">Includes {formatMoney(summary.travelCost)} travel.</div>
              )}
            </div>

            {(summary.sponsorProgress !== null || summary.sponsorCompleted || summary.gearReward) && (
              <div className="panel glass border-l-4 border-l-violet p-4">
                <div className="label text-violet mb-1">Sponsor</div>
                {summary.sponsorCompleted ? (
                  <p className="text-sm font-semibold text-chalk">
                    <span className="text-violet">{summary.sponsorCompleted}</span> objective complete — bonus paid!
                  </p>
                ) : summary.sponsorProgress !== null ? (
                  <p className="text-sm text-chalk/80">
                    Objective progress: <span className="font-bold num">{summary.sponsorProgress}</span>
                  </p>
                ) : null}
                {summary.gearReward && (
                  <div className="mt-1.5 chip bg-violet/25 text-violet">
                    <Icon name="shoe" className="h-3.5 w-3.5" /> Gear unlocked: {summary.gearReward}
                  </div>
                )}
              </div>
            )}

            <div className="flex flex-col gap-2.5 pt-1 sm:flex-row">
              {olympicFinalAvailable && (
                <button type="button" className="btn-lime flex-1 !py-4 !text-base" onClick={onOlympicFinal}>
                  Run Olympic Final <Icon name="chevronRight" className="h-4 w-4" />
                </button>
              )}
              <button type="button" className="btn-primary flex-1 !py-4 !text-base" onClick={onBack}>
                Back to Hub
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
