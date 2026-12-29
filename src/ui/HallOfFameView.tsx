import type { HofPlaque, MedalCount } from '../types';
import { RANKS } from '../data/ranks';
import { useGameStore } from '../store/useGameStore';
import { useUiStore } from '../store/useUiStore';
import { HOF_THRESHOLD, hofSummary } from '../simulation/progress';
import { Flag } from './Flag';
import { Icon } from './Icon';

function MedalPill({ label, medal, color }: { label: string; medal: MedalCount; color: string }) {
  return (
    <div className="border border-white/10 bg-ink-950/50 p-3 clip-corner">
      <div className="label text-[9px]" style={{ color }}>{label}</div>
      <div className="mt-1.5 flex items-baseline gap-2 font-display font-black leading-none">
        <span className="text-3xl" style={{ color }}>{medal.gold}</span>
        <span className="text-chalk/35 text-xl">/</span>
        <span className="text-2xl text-chalk/70">{medal.silver}</span>
        <span className="text-chalk/35 text-xl">/</span>
        <span className="text-2xl text-flame-400">{medal.bronze}</span>
      </div>
      <div className="mt-1 text-[10px] font-bold uppercase tracking-wider text-chalk/40">Gold · Silver · Bronze</div>
    </div>
  );
}

function Plaque({ plaque }: { plaque: HofPlaque }) {
  const peak = RANKS[plaque.peakRank];
  return (
    <article className="relative overflow-hidden border-2 border-gold/55 bg-gradient-to-br from-[#2A2312] via-[#15120A] to-[#0A1322] p-5 clip-corner">
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute inset-y-0 left-0 w-1/3 animate-plaque-shine bg-gradient-to-r from-transparent via-white/10 to-transparent" />
      </div>
      <div className="relative">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="label text-[9px] text-gold/80">Stride World Tour · Hall of Fame</div>
            <h3 className="h-display mt-1 text-3xl sm:text-4xl text-gold">{plaque.name}</h3>
            <div className="mt-1.5 flex items-center gap-2 text-xs text-chalk/65">
              <Flag code={plaque.countryCode} className="h-4 w-6" />
              <span>{plaque.school}</span>
              <span className="text-chalk/30">·</span>
              <span>Class of Year {plaque.inductedYear}</span>
            </div>
          </div>
          <div className="text-right shrink-0">
            <div className="font-display text-5xl font-black leading-none text-gold num">{plaque.score}</div>
            <div className="text-[10px] font-bold uppercase tracking-wider text-gold/70">HoF points</div>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
          <div className="border border-gold/20 bg-black/25 p-2.5 clip-corner">
            <div className="label text-[9px]">Peak rank</div>
            <div className="font-display text-lg font-extrabold uppercase leading-tight" style={{ color: peak.color }}>{peak.name}</div>
          </div>
          <div className="border border-gold/20 bg-black/25 p-2.5 clip-corner">
            <div className="label text-[9px]">Seasons</div>
            <div className="font-display text-2xl font-black leading-none num">{plaque.careerYears}</div>
          </div>
          <div className="border border-gold/20 bg-black/25 p-2.5 clip-corner">
            <div className="label text-[9px]">Career wins</div>
            <div className="font-display text-2xl font-black leading-none num text-lime">{plaque.wins}</div>
          </div>
          <div className="border border-gold/20 bg-black/25 p-2.5 clip-corner">
            <div className="label text-[9px]">Records</div>
            <div className="font-display text-2xl font-black leading-none num text-cyan">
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
          <span className="text-[10px] font-bold uppercase tracking-wider text-chalk/40">Career kit colors</span>
        </div>

        {plaque.breakdown.length > 0 && (
          <div className="mt-3.5 border-t border-gold/15 pt-3">
            <div className="label mb-1.5 text-[9px]">Points breakdown</div>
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
      <div className="pointer-events-none fixed inset-0 bg-[radial-gradient(1000px_600px_at_80%_0%,rgba(255,197,61,0.16),transparent_60%),radial-gradient(800px_500px_at_0%_100%,rgba(123,91,232,0.12),transparent_60%)]" />
      <div className="relative mx-auto max-w-6xl px-4 py-5 sm:px-6 sm:py-8">
        <header className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            className="btn-ghost !px-3.5 !py-2 !text-xs"
            onClick={() => navigate(career && !career.retired ? 'hub' : 'title')}
          >
            <Icon name="chevronLeft" className="h-4 w-4" /> {career && !career.retired ? 'Back to Hub' : 'Title'}
          </button>
          <div className="text-center">
            <div className="label text-gold">Legacy</div>
            <h1 className="h-display text-4xl sm:text-5xl">Hall of Fame &amp; Trophy Room</h1>
          </div>
          <button type="button" className="btn-ghost !px-3.5 !py-2 !text-xs" onClick={() => navigate('title')}>
            <Icon name="home" className="h-4 w-4" /> Title
          </button>
        </header>

        {/* Live career case */}
        {career && hof && (
          <section className="panel glass p-4 sm:p-6 mb-7">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="flex items-center gap-3.5">
                <Flag code={career.profile.countryCode} className="h-9 w-14" />
                <div>
                  <div className="label text-cyan">{career.retired ? 'Career complete' : 'Active career'}</div>
                  <div className="h-display text-3xl sm:text-4xl">{career.profile.name}</div>
                  <div className="mt-0.5 text-xs text-chalk/55">
                    {career.profile.school} · {RANKS[career.rank].name} · Age {career.age} · Year {career.year}, Week {career.week}
                  </div>
                </div>
              </div>
              <div className="text-right">
                <div className="label">Hall of Fame score</div>
                <div className={`font-display text-6xl font-black leading-none num ${hof.inducted ? 'text-gold' : 'text-chalk'}`}>
                  {hof.score}
                  <span className="text-2xl text-chalk/35">/{HOF_THRESHOLD}</span>
                </div>
                <div className={`mt-1 inline-flex chip ${hof.inducted ? 'bg-gold text-ink-900' : 'bg-white/10 text-chalk/70'}`}>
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
                <div className="label mb-2">Career ledger</div>
                <div className="grid grid-cols-2 gap-1.5 text-xs sm:grid-cols-3">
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
                    <div key={k} className="border border-white/10 bg-white/[0.03] px-2.5 py-2 clip-corner">
                      <div className="label text-[9px]">{k}</div>
                      <div className="font-bold text-chalk/85">{v}</div>
                    </div>
                  ))}
                </div>
              </div>
              <div>
                <div className="label mb-2">Points breakdown</div>
                {hof.breakdown.length === 0 ? (
                  <div className="border border-dashed border-white/15 p-3 text-xs text-chalk/45">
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

            <div className="mt-5 flex flex-wrap items-center gap-2.5 border-t border-white/10 pt-4">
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
                <span className="text-xs text-chalk/45">Retirement opens at age 26. Keep building the case.</span>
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
              <div className="label text-gold">Trophy Room</div>
              <h2 className="h-display text-3xl sm:text-4xl">Immortalized Plaques</h2>
            </div>
            <span className="chip bg-white/10 text-chalk/70">
              {trophyRoom.length} plaque{trophyRoom.length === 1 ? '' : 's'} · {HOF_THRESHOLD} points to qualify
            </span>
          </div>

          {trophyRoom.length === 0 ? (
            <div className="grid gap-4 md:grid-cols-2">
              {[0, 1].map((i) => (
                <div
                  key={i}
                  className="flex min-h-[220px] flex-col items-center justify-center border-2 border-dashed border-white/15 bg-white/[0.02] p-6 text-center clip-corner"
                >
                  <span className="grid h-14 w-14 place-items-center rounded-full border border-white/15 bg-ink-900 text-chalk/30">
                    <Icon name="trophy" className="h-7 w-7" />
                  </span>
                  <div className="h-display mt-3 text-2xl text-chalk/45">Plaque Waiting</div>
                  <p className="mt-1.5 max-w-xs text-xs leading-relaxed text-chalk/40">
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
