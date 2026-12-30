import type { HofPlaque, MedalCount } from '../types';
import { RANKS } from '../data/ranks';
import { useGameStore } from '../store/useGameStore';
import { useUiStore } from '../store/useUiStore';
import { HOF_THRESHOLD, hofSummary } from '../simulation/progress';
import { Flag } from './Flag';
import { GameHeader } from './GameHeader';
import { Icon } from './Icon';

function MedalPill({ label, medal, color }: { label: string; medal: MedalCount; color: string }) {
  return (
    <div className="rounded-xl border-2 border-ink-700 bg-ink-900 p-3">
      <div className="text-[11px] font-bold uppercase tracking-wide" style={{ color }}>{label}</div>
      <div className="mt-1.5 flex items-baseline gap-2 font-display leading-none">
        <span className="text-4xl" style={{ color }}>{medal.gold}</span>
        <span className="text-xl text-chalk/35">/</span>
        <span className="text-3xl text-chalk/70">{medal.silver}</span>
        <span className="text-xl text-chalk/35">/</span>
        <span className="text-3xl text-flame-400">{medal.bronze}</span>
      </div>
      <div className="mt-1 text-[10px] font-bold uppercase tracking-wide text-chalk/60">Gold · Silver · Bronze</div>
    </div>
  );
}

function Plaque({ plaque }: { plaque: HofPlaque }) {
  const peak = RANKS[plaque.peakRank];
  return (
    <article className="relative overflow-hidden rounded-2xl border-2 border-gold/60 bg-[#1D1A10] p-5 shadow-[0_5px_0_rgba(2,6,14,0.55)]">
      <div className="relative">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wide text-gold/80">Stride World Tour · Hall of Fame</div>
            <h3 className="h-display mt-1 text-3xl text-gold sm:text-4xl">{plaque.name}</h3>
            <div className="mt-1.5 flex items-center gap-2 text-xs text-chalk/65">
              <Flag code={plaque.countryCode} className="h-4 w-6" />
              <span>{plaque.school}</span>
              <span className="text-chalk/30">·</span>
              <span>Class of Year {plaque.inductedYear}</span>
            </div>
          </div>
          <div className="shrink-0 text-right">
            <div className="font-display text-6xl leading-none text-gold">{plaque.score}</div>
            <div className="text-[10px] font-bold uppercase tracking-wide text-gold/70">HoF points</div>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
          <div className="rounded-lg border-2 border-gold/20 bg-black/25 p-2.5">
            <div className="text-[10px] font-bold uppercase tracking-wide text-chalk/65">Peak rank</div>
            <div className="font-display text-xl uppercase leading-tight" style={{ color: peak.color }}>{peak.name}</div>
          </div>
          <div className="rounded-lg border-2 border-gold/20 bg-black/25 p-2.5">
            <div className="text-[10px] font-bold uppercase tracking-wide text-chalk/65">Seasons</div>
            <div className="font-display text-3xl leading-none">{plaque.careerYears}</div>
          </div>
          <div className="rounded-lg border-2 border-gold/20 bg-black/25 p-2.5">
            <div className="text-[10px] font-bold uppercase tracking-wide text-chalk/65">Career wins</div>
            <div className="font-display text-3xl leading-none text-lime">{plaque.wins}</div>
          </div>
          <div className="rounded-lg border-2 border-gold/20 bg-black/25 p-2.5">
            <div className="text-[10px] font-bold uppercase tracking-wide text-chalk/65">Records</div>
            <div className="font-display text-3xl leading-none text-cyan">
              {plaque.worldRecords + plaque.nationalRecords}
            </div>
          </div>
        </div>

        <div className="mt-3 flex flex-wrap gap-1.5">
          <span className="chip bg-gold/20 text-gold">Olympic {plaque.olympicMedals.gold}G {plaque.olympicMedals.silver}S {plaque.olympicMedals.bronze}B</span>
          <span className="chip bg-white/10 text-chalk/75">World {plaque.worldMedals.gold}G {plaque.worldMedals.silver}S {plaque.worldMedals.bronze}B</span>
          <span className="chip bg-cyan/15 text-cyan">{plaque.worldRecords} world record{plaque.worldRecords === 1 ? '' : 's'}</span>
          <span className="chip bg-white/10 text-chalk/75">{plaque.nationalRecords} national record{plaque.nationalRecords === 1 ? '' : 's'}</span>
        </div>

        <div className="mt-3 flex items-center gap-1.5">
          <span className="h-3 w-6 rounded-sm" style={{ background: plaque.colorPrimary }} />
          <span className="h-3 w-6 rounded-sm" style={{ background: plaque.colorSecondary }} />
          <span className="text-[10px] font-bold uppercase tracking-wider text-chalk/60">Career kit colors</span>
        </div>

        {plaque.breakdown.length > 0 && (
        <div className="mt-3.5 border-t-2 border-gold/20 pt-3">
            <div className="mb-1.5 text-[10px] font-bold uppercase tracking-wide text-gold/70">Points breakdown</div>
            <div className="grid gap-x-4 gap-y-1 sm:grid-cols-2">
              {plaque.breakdown.map((b) => (
                <div key={b.label} className="flex items-center justify-between text-[11px]">
                  <span className="text-chalk/55">{b.label}</span>
                  <span className="font-bold num text-gold/85">+{b.points}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </article>
  );
}

export function HallOfFameView() {
  const career = useGameStore((s) => s.career);
  const trophyRoom = useGameStore((s) => s.trophyRoom);
  const navigate = useUiStore((s) => s.navigate);
  const openModal = useUiStore((s) => s.openModal);

  const hof = career ? hofSummary(career) : null;
  const pct = hof ? Math.min(100, Math.round((hof.score / HOF_THRESHOLD) * 100)) : 0;
  const canRetire = !!career && !career.retired && career.age >= 26;

  return (
    <div className="min-h-screen bg-ink-950">
      <GameHeader active="hall" />
      <div className="mx-auto max-w-5xl px-3 py-5 sm:px-5 sm:py-7">
        <div className="mb-5">
          <div className="font-pixel text-sm font-bold uppercase tracking-wide text-gold">Legacy</div>
          <h1 className="h-display text-4xl sm:text-5xl">Hall of Fame &amp; Trophy Room</h1>
        </div>

        {/* Live career case */}
        {career && hof && (
          <section className="panel mb-7 p-4 sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="flex items-center gap-3.5">
                <Flag code={career.profile.countryCode} className="h-10 w-16" />
                <div>
                  <div className="font-pixel text-xs font-bold uppercase tracking-wide text-cyan">{career.retired ? 'Career complete' : 'Active career'}</div>
                  <div className="h-display text-3xl sm:text-4xl">{career.profile.name}</div>
                  <div className="mt-0.5 text-xs text-chalk/55">
                    {career.profile.school} · {RANKS[career.rank].name} · Age {career.age} · Year {career.year}, Week {career.week}
                  </div>
                </div>
              </div>
              <div className="text-right">
                <div className="text-[11px] font-bold uppercase tracking-wide text-chalk/55">Hall of Fame score</div>
                <div className={`font-display text-6xl leading-none ${hof.inducted ? 'text-gold' : 'text-chalk'}`}>
                  {hof.score}
                  <span className="text-2xl text-chalk/35">/{HOF_THRESHOLD}</span>
                </div>
                <div className={`mt-1 inline-flex rounded-md px-2 py-0.5 text-xs font-bold uppercase tracking-wide ${hof.inducted ? 'bg-gold text-ink-950' : 'bg-ink-800 text-chalk/70'}`}>
                  {hof.inducted ? 'Induction threshold reached' : `${HOF_THRESHOLD - hof.score} points to induction`}
                </div>
              </div>
            </div>

            <div className="meter mt-4 h-3.5">
              <span className={hof.inducted ? 'bg-gold' : 'bg-cyan'} style={{ width: `${pct}%` }} />
            </div>

            <div className="mt-4 grid gap-2 sm:grid-cols-3">
              <MedalPill label="Olympic medals" medal={hof.olympicMedals} color="#FFC53D" />
              <MedalPill label="World medals" medal={hof.worldMedals} color="#46D4F5" />
              <MedalPill label="All championship medals" medal={hof.medals} color="#C6F135" />
            </div>

            <div className="mt-4 grid gap-4 md:grid-cols-2">
              <div>
                <div className="mb-2 text-[11px] font-bold uppercase tracking-wide text-chalk/55">Career ledger</div>
                <div className="grid grid-cols-2 gap-2 text-xs sm:grid-cols-3">
                  {[
                    ['Peak rank', RANKS[hof.peakRank].name],
                    ['Seasons', String(hof.yearsActive)],
                    ['Career wins', String(hof.wins)],
                    ['World records', String(hof.worldRecords)],
                    ['National records', String(hof.nationalRecords)],
                    ['National titles', String(career.nationalTitles)],
                    ['Rivalries', `${hof.rivalSeriesWins}W – ${hof.rivalSeriesLosses}L`],
                    ['Races', String(career.careerRaces)],
                    ['Podiums', String(career.careerPodiums)],
                  ].map(([k, v]) => (
                    <div key={k} className="rounded-lg border-2 border-ink-700 bg-ink-900 px-2.5 py-2">
                      <div className="text-[10px] font-bold uppercase tracking-wide text-chalk/65">{k}</div>
                      <div className="font-bold text-chalk/90">{v}</div>
                    </div>
                  ))}
                </div>
              </div>
              <div>
                <div className="mb-2 text-[11px] font-bold uppercase tracking-wide text-chalk/55">Points breakdown</div>
                {hof.breakdown.length === 0 ? (
                  <div className="border border-dashed border-white/15 p-3 text-xs text-chalk/60">
                    No points yet. Win races, claim titles and set records to build your case.
                  </div>
                ) : (
                  <div className="flex flex-col gap-1">
                    {hof.breakdown.map((b) => (
                      <div key={b.label} className="flex items-center justify-between gap-3 text-xs">
                        <span className="text-chalk/60">{b.label}</span>
                        <span className="font-bold num text-cyan">+{b.points}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="mt-5 flex flex-wrap items-center gap-2.5 border-t-2 border-ink-800 pt-4">
              {!career.retired && (
                <button type="button" className="btn-primary !py-2.5 !text-xs" onClick={() => navigate('hub')}>
                  <Icon name="play" className="h-4 w-4" /> Back to Career
                </button>
              )}
              {career.retired ? (
                <span className="chip bg-white/10 text-chalk/70">
                  <Icon name="flag" className="h-3.5 w-3.5" /> Retired in Year {career.retiredYear ?? career.year}
                </span>
              ) : canRetire ? (
                <button type="button" className="btn-ghost !py-2.5 !text-xs" onClick={() => openModal('retire')}>
                  <Icon name="trophy" className="h-4 w-4 text-gold" /> Retire &amp; submit case
                </button>
              ) : (
                <span className="text-xs text-chalk/60">Retirement opens at age 26. Keep building the case.</span>
              )}
              {!career.retired && (
                <button type="button" className="btn-ghost !py-2.5 !text-xs ml-auto" onClick={() => openModal('retire')}>
                  <Icon name="info" className="h-4 w-4" /> End career early
                </button>
              )}
            </div>
          </section>
        )}

        {/* Trophy room */}
        <section>
          <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
            <div>
              <div className="font-pixel text-sm font-bold uppercase tracking-wide text-gold">Trophy Room</div>
              <h2 className="h-display text-3xl sm:text-4xl">Immortalized Plaques</h2>
            </div>
            <span className="text-xs font-bold uppercase tracking-wide text-chalk/65">
              {trophyRoom.length} plaque{trophyRoom.length === 1 ? '' : 's'} · {HOF_THRESHOLD} points to qualify
            </span>
          </div>

          {trophyRoom.length === 0 ? (
            <div className="grid gap-4 md:grid-cols-2">
              {[0, 1].map((i) => (
                <div
                  key={i}
                  className="flex min-h-[220px] flex-col items-center justify-center rounded-2xl border-2 border-dashed border-ink-600 bg-ink-900/40 p-6 text-center"
                >
                  <span className="grid h-14 w-14 place-items-center rounded-full border border-white/15 bg-ink-900 text-chalk/30">
                    <Icon name="trophy" className="h-7 w-7" />
                  </span>
                  <div className="h-display mt-3 text-2xl text-chalk/60">Plaque Waiting</div>
                  <p className="mt-1.5 max-w-xs text-xs leading-relaxed text-chalk/60">
                    Score <span className="font-bold text-gold/70">{HOF_THRESHOLD}+</span> Hall of Fame points and retire to hang your plaque here.
                    Olympic golds, world titles, records and rivalries all count.
                  </p>
                </div>
              ))}
            </div>
          ) : (
            <div className="grid gap-4 lg:grid-cols-2">
              {trophyRoom.map((p) => (
                <Plaque key={p.id} plaque={p} />
              ))}
            </div>
          )}
        </section>

        {!career && trophyRoom.length === 0 && (
          <div className="mt-6 text-center">
            <button type="button" className="btn-primary" onClick={() => navigate('create')}>
              <Icon name="play" className="h-4 w-4" /> Start Your First Career
            </button>
          </div>
        )}

        <footer className="mt-10 border-t border-white/10 pt-4 text-center text-[11px] text-chalk/35">
          Stride World Tour · Hall of Fame threshold {HOF_THRESHOLD} points · Plaques persist across careers in this browser.
        </footer>
      </div>
    </div>
  );
}
