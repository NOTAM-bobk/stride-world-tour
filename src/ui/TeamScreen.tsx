import { GameHeader } from './GameHeader';
import { Icon, type IconName } from './Icon';
import { Flag } from './Flag';
import { startMeet } from './startMeet';
import { useGameStore } from '../store/useGameStore';
import { useUiStore, type TeamTab } from '../store/useUiStore';
import { audioEngine } from '../audio/AudioEngine';
import { COACHES, COACH_MAP } from '../data/coaches';
import { SPONSORS, SPONSOR_MAP } from '../data/sponsors';
import { RANKS, RANK_ORDER } from '../data/ranks';
import { TEAM_TASKS } from '../data/team';
import { rivalChapter, rivalPayoffMoney, rivalPayoffXp } from '../data/rivalry';
import { ARCHETYPE_META } from '../simulation/aiBots';
import { buildRematchMeet, canEnterMeet } from '../simulation/calendarEngine';
import { formatMoney, formatXp } from '../utils/format';
import type { EventId, TeamTaskId } from '../types';

/** Full-screen team menu: coaches, sponsors and rivals. */
export function TeamScreen() {
  const career = useGameStore((s) => s.career);
  const hireCoach = useGameStore((s) => s.hireCoach);
  const acceptSponsor = useGameStore((s) => s.acceptSponsor);
  const dropSponsor = useGameStore((s) => s.dropSponsor);
  const teamTaskAction = useGameStore((s) => s.teamTask);
  const toast = useUiStore((s) => s.showToast);
  const tab = useUiStore((s) => s.teamTab);
  const setTab = useUiStore((s) => s.setTeamTab);

  if (!career) return null;
  const rank = RANKS[career.rank];
  const currentCoach = COACH_MAP[career.coachId] ?? COACH_MAP.volunteer;
  const activeSponsor = career.sponsor ? SPONSOR_MAP[career.sponsor.id] : null;
  const teamDone = career.weekly.teamDone ?? [];
  const teammates = career.teammates ?? [];

  const handleTeamTask = (taskId: TeamTaskId) => {
    const res = teamTaskAction(taskId);
    if (res.error) {
      toast(res.error, 'warn');
      audioEngine.playUI('warning');
      return;
    }
    audioEngine.playUI('xp');
    if (res.report) useUiStore.getState().showSessionReport(res.report);
  };

  const handleRematch = (rivalId: string, source?: { venueId?: string; eventId?: EventId }) => {
    const fresh = useGameStore.getState().career;
    if (!fresh) return;
    const meet = buildRematchMeet(fresh, rivalId, source);
    if (!meet) {
      toast('No rematch is available right now.', 'warn');
      return;
    }
    const res = startMeet(meet);
    if (!res.ok && res.reason) toast(res.reason, 'warn');
  };

  const handleHire = (coachId: string) => {
    const res = hireCoach(coachId);
    if (res.error) {
      toast(res.error, 'warn');
      audioEngine.playUI('warning');
    } else {
      audioEngine.playUI('confirm');
      toast(res.message ?? 'Coach hired', 'good');
    }
  };

  const handleAccept = (sponsorId: string) => {
    const res = acceptSponsor(sponsorId);
    if (res.error) {
      toast(res.error, 'warn');
      audioEngine.playUI('warning');
    } else {
      audioEngine.playUI('fanfare');
      toast(res.message ?? 'Sponsor signed', 'gold');
    }
  };

  const handleDrop = () => {
    const res = dropSponsor();
    if (res.error) toast(res.error, 'warn');
    else {
      audioEngine.playUI('click');
      toast('Contract released.', 'info');
    }
  };

  return (
    <div className="app-screen min-h-screen bg-ink-950">
      <GameHeader active="team" />
      <main className="app-main mx-auto max-w-5xl px-3 py-5 sm:px-5 sm:py-7 short:flex short:flex-col">
        {/* Tabs first: coaches, sponsors and rivals. Cash sits on the right. */}
        <div className="flex flex-wrap items-center justify-between gap-3 short:shrink-0 short:gap-2">
          <div className="flex flex-wrap gap-2 short:gap-1">
            {(
              [
                { id: 'coaches', label: 'Coaches', icon: 'users' },
                { id: 'sponsors', label: 'Sponsors', icon: 'briefcase' },
                { id: 'rivals', label: 'Rivals', icon: 'target' },
                { id: 'teammates', label: 'Teammates', icon: 'users' },
                { id: 'room', label: 'Team Room', icon: 'sparkle' },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                aria-pressed={tab === t.id}
                className={`inline-flex items-center gap-2 rounded-xl border-2 px-4 py-2.5 font-pixel text-base font-bold uppercase tracking-wide transition-[background-color,box-shadow,transform] duration-100 sm:text-lg short:gap-1 short:px-2 short:py-1 short:text-[10px] short:shadow-[0_2px_0_rgba(3,2,18,0.55)] ${t.id === 'room' ? 'hidden short:inline-flex' : ''} ${
                  tab === t.id
                    ? 'border-ink-950 bg-gold text-ink-950 shadow-[0_4px_0_#9a6400]'
                    : 'border-ink-600 bg-ink-800 text-chalk shadow-[0_4px_0_rgba(3,2,18,0.55)] hover:bg-ink-700'
                }`}
              >
                <Icon name={t.icon} className="h-4 w-4 short:h-3.5 short:w-3.5" /> {t.label}
              </button>
            ))}
          </div>
          <div className="rounded-xl border-2 border-ink-700 bg-ink-850 px-3.5 py-2 shadow-[0_4px_0_rgba(3,2,18,0.5)] short:hidden">
            <div className="text-[10px] font-bold uppercase tracking-wide text-chalk/65 short:text-[9px]">Cash</div>
            <div className="font-display text-2xl leading-none text-gold short:text-lg">{formatMoney(career.money)}</div>
          </div>
        </div>

        {(tab === 'coaches' || tab === 'room') && (
          <div className={`stagger mt-4 flex flex-col gap-3 short:mt-2 short:min-h-0 short:flex-1 ${tab === 'room' ? 'short:hidden' : 'rail rail-fill'}`}>
            {COACHES.map((coach) => {
              const current = coach.id === career.coachId;
              const locked = rank.index < coach.rankMin;
              const poor = career.money < coach.cost;
              return (
                <div
                  key={coach.id}
                  className={`rounded-xl border-2 p-4 shadow-[0_4px_0_rgba(3,2,18,0.5)] short:p-2.5 short:shadow-[0_2px_0_rgba(3,2,18,0.5)] ${
                    current ? 'border-lime/60 bg-lime/[0.07]' : locked ? 'border-ink-700 bg-ink-900/50 opacity-70' : 'border-ink-700 bg-ink-850'
                  }`}
                >
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between short:h-full short:flex-col short:gap-2">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="h-3 w-3 shrink-0 rounded-sm" style={{ background: coach.color }} />
                        <span className="font-display text-2xl leading-none tracking-wide short:text-base">{coach.name}</span>
                        <span className="rounded-md bg-ink-800 px-2 py-0.5 text-xs font-bold uppercase tracking-wide text-chalk/70">{coach.role}</span>
                        {current && (
                          <span className="rounded-md bg-lime px-2 py-0.5 text-xs font-bold uppercase tracking-wide text-ink-950">Current coach</span>
                        )}
                      </div>
                      <p className="mt-1.5 text-sm text-chalk/65 short:text-[11px] short:leading-snug">{coach.blurb}</p>
                      <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs font-bold short:mt-1 short:gap-x-2 short:text-[10px]">
                        <span className="text-cyan">+{Math.round(coach.xpBonus * 100)}% XP</span>
                        <span className="text-lime">−{Math.round((1 - coach.strainFactor) * 100)}% strain</span>
                        {coach.kickBonus > 0 && <span className="text-gold">+{Math.round(coach.kickBonus * 100)}% kick</span>}
                        {coach.recoveryBonus > 0 && <span className="text-chalk/70">+{coach.recoveryBonus} energy on hire</span>}
                        {coach.pacingAid && <span className="text-cyan">Pacing aid</span>}
                      </div>
                    </div>
                    <div className="shrink-0 sm:text-right short:mt-auto short:text-left">
                      {!current && (
                        <button
                          type="button"
                          className="btn-primary !px-4 !py-2.5 !text-xs short:w-full short:!px-2 short:!py-1.5 short:!text-[10px]"
                          disabled={locked || poor}
                          onClick={() => handleHire(coach.id)}
                        >
                          {locked ? `Requires ${RANKS[RANK_ORDER[coach.rankMin]].name}` : poor ? 'Not enough cash' : `Hire · ${formatMoney(coach.cost)}`}
                        </button>
                      )}
                      {current && coach.cost > 0 && <div className="text-xs font-bold uppercase tracking-wide text-chalk/65">Paid {formatMoney(coach.cost)}</div>}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {tab === 'sponsors' && (
          <div className="stagger rail rail-fill mt-4 flex flex-col gap-3 short:mt-2 short:min-h-0 short:flex-1">
            {activeSponsor && career.sponsor && (
              <div className="rounded-xl border-2 border-cyan/50 bg-cyan/[0.07] p-4 shadow-[0_4px_0_rgba(3,2,18,0.5)] short:p-2.5 short:shadow-[0_2px_0_rgba(3,2,18,0.5)]">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between short:h-full short:flex-col short:gap-2">
                  <div>
                    <div className="text-[11px] font-bold uppercase tracking-wide text-cyan">Active contract</div>
                    <div className="mt-0.5 font-display text-3xl leading-none tracking-wide short:text-lg">
                      {activeSponsor.name} <span className="text-lg text-chalk/60">· {activeSponsor.tier}</span>
                    </div>
                    <p className="mt-1.5 text-sm text-chalk/70 short:text-[11px]">{activeSponsor.objective.label}</p>
                  </div>
                  <button type="button" className="btn-ghost !px-3.5 !py-2 !text-xs" onClick={handleDrop}>
                    Drop contract
                  </button>
                </div>
                <div className="mt-3 flex items-center gap-3">
                  <div className="meter h-3 flex-1">
                    <span className="bg-cyan" style={{ width: `${Math.min(100, (career.sponsor.progress / activeSponsor.objective.count) * 100)}%` }} />
                  </div>
                  <span className="font-display text-2xl leading-none">
                    {Math.min(career.sponsor.progress, activeSponsor.objective.count)}/{activeSponsor.objective.count}
                  </span>
                </div>
                <div className="mt-2.5 flex flex-wrap gap-x-3 gap-y-1 text-xs font-bold">
                  <span className="text-lime">Completion bonus {formatMoney(activeSponsor.reward)}</span>
                  <span className="text-cyan">+{formatXp(activeSponsor.rewardXp)}</span>
                  <span className="text-chalk/70">Travel −{Math.round((1 - activeSponsor.discount) * 100)}%</span>
                  {activeSponsor.gearReward && <span className="text-gold">Gear reward</span>}
                </div>
              </div>
            )}
            {SPONSORS.map((s) => {
              const isActive = career.sponsor?.id === s.id;
              const locked = rank.index < s.rankMin;
              const blocked = !!career.sponsor;
              return (
                <div
                  key={s.id}
                  className={`rounded-xl border-2 p-4 shadow-[0_4px_0_rgba(3,2,18,0.5)] short:p-2.5 short:shadow-[0_2px_0_rgba(3,2,18,0.5)] ${
                    isActive ? 'border-cyan/50 bg-cyan/[0.07]' : locked ? 'border-ink-700 bg-ink-900/50 opacity-70' : 'border-ink-700 bg-ink-850'
                  }`}
                >
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between short:h-full short:flex-col short:gap-2">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="h-3 w-3 shrink-0 rounded-sm" style={{ background: s.color }} />
                        <span className="font-display text-2xl leading-none tracking-wide short:text-base">{s.name}</span>
                        <span className="rounded-md bg-ink-800 px-2 py-0.5 text-xs font-bold uppercase tracking-wide text-chalk/70">{s.tier}</span>
                      </div>
                      <p className="mt-1.5 text-sm text-chalk/65 short:text-[11px] short:leading-snug">{s.blurb}</p>
                      <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs font-bold short:mt-1 short:gap-x-2 short:text-[10px]">
                        <span className="text-lime">Signing {formatMoney(s.signingBonus)}</span>
                        <span className="text-gold">Reward {formatMoney(s.reward)}</span>
                        <span className="text-cyan">+{formatXp(s.rewardXp)}</span>
                        <span className="text-chalk/70">Travel −{Math.round((1 - s.discount) * 100)}%</span>
                        {s.gearReward && <span className="text-gold">Gear reward</span>}
                      </div>
                      <div className="mt-1.5 text-xs text-chalk/65">Goal: {s.objective.label}</div>
                    </div>
                    <div className="shrink-0 sm:text-right short:mt-auto short:text-left">
                      {isActive ? (
                        <span className="rounded-md bg-cyan px-2.5 py-1 text-xs font-bold uppercase tracking-wide text-ink-950">Signed</span>
                      ) : (
                        <button
                          type="button"
                          className="btn-primary !px-4 !py-2.5 !text-xs short:w-full short:!px-2 short:!py-1.5 short:!text-[10px]"
                          disabled={locked || blocked}
                          onClick={() => handleAccept(s.id)}
                        >
                          {locked ? `Requires ${RANKS[RANK_ORDER[s.rankMin]].name}` : blocked ? 'Finish current deal' : 'Accept offer'}
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {tab === 'rivals' && (
          <div className="stagger rail rail-fill rail-wide mt-4 flex flex-col gap-3 short:mt-2 short:min-h-0 short:flex-1">
            <p className="text-xs leading-relaxed text-chalk/60 short:hidden">
              One free rematch per week (no travel cost). Win it to settle the feud and claim the cash + XP payoff.
            </p>
            {career.rivals.length === 0 && <p className="text-sm text-chalk/55">No rivals yet. Keep racing and one will emerge.</p>}
            {career.rivals.map((r) => {
              const meta = ARCHETYPE_META[r.archetype];
              const lead = r.wins > r.losses ? 'You lead the series' : r.wins < r.losses ? 'Rival leads the series' : 'Series level';
              const heat = r.heat ?? 0;
              const chapter = rivalChapter(heat, !!r.payoffClaimed);
              const rematchMeet = buildRematchMeet(career, r.id, r.lastMeet ?? undefined);
              const rematchCheck = rematchMeet ? canEnterMeet(career, rematchMeet) : null;
              return (
                <div key={r.id} className="rounded-xl border-2 border-ink-700 bg-ink-850 p-4 shadow-[0_4px_0_rgba(3,2,18,0.5)] short:p-2.5 short:shadow-[0_2px_0_rgba(3,2,18,0.5)]" data-testid={`rival-card-${r.id}`}>
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <Flag code={r.countryCode} className="h-6 w-9" />
                      <div>
                        <div className="font-display text-3xl leading-none tracking-wide short:text-base">{r.name}</div>
                        <div className="mt-0.5 text-xs text-chalk/55">
                          {meta.label} · Rival since {RANKS[r.sinceRank].name}
                        </div>
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-[11px] font-bold uppercase tracking-wide text-chalk/65">Head to head</div>
                      <div className="font-display text-3xl leading-none short:text-xl">
                        <span className="text-lime">{r.wins}</span>
                        <span className="mx-1 text-chalk/35">–</span>
                        <span className="text-berry">{r.losses}</span>
                      </div>
                      <div className="text-[10px] font-bold uppercase tracking-wide text-chalk/60">{lead}</div>
                    </div>
                  </div>

                  <div className="mt-3 rounded-lg border border-white/10 bg-ink-900/70 p-3 short:mt-2 short:p-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="label text-berry">
                        Chapter {chapter.step + 1}: {chapter.title}
                      </span>
                      <span className="chip bg-white/10 text-chalk/75 num">Heat {heat}/100</span>
                    </div>
                    <div className="mt-1.5 h-2.5 overflow-hidden rounded-none border border-ink-600 bg-ink-950">
                      <div className="h-full rounded-none bg-gradient-to-r from-flame-400 to-gold" style={{ width: `${heat}%` }} />
                    </div>
                    <p className="mt-1.5 text-xs text-chalk/65">{chapter.blurb}</p>
                    {r.talk && <p className="mt-2 text-sm italic short:text-[11px] leading-snug text-chalk/85">“{r.talk}”</p>}
                    {!r.payoffClaimed ? (
                      <p className="mt-1.5 text-xs font-bold text-gold">
                        Payoff if you settle it: {formatMoney(rivalPayoffMoney(rank.index))} + {rivalPayoffXp(rank.index)} XP
                      </p>
                    ) : (
                      <p className="mt-1.5 text-xs font-bold text-lime">Payoff claimed — this rivalry is settled.</p>
                    )}
                  </div>

                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    {rematchMeet && rematchCheck?.ok && (
                      <button
                        type="button"
                        className="btn-lime !px-4 !py-2 !text-xs short:!px-2 short:!py-1.5 short:!text-[10px]"
                        title="Free rematch: no travel cost, does not use your weekly race"
                        onClick={() => handleRematch(r.id, r.lastMeet ?? undefined)}
                      >
                        <Icon name="target" className="h-4 w-4" /> Rematch {r.name}
                      </button>
                    )}
                    {rematchCheck && !rematchCheck.ok && <span className="text-[11px] text-chalk/55">{rematchCheck.reason}</span>}
                    {(r.rematches ?? 0) > 0 && (
                      <span className="text-[11px] font-bold text-chalk/55">Rematches run: {r.rematches}</span>
                    )}
                  </div>
                  <p className="mt-2 text-xs text-chalk/55 short:hidden">{meta.blurb}</p>
                </div>
              );
            })}
          </div>
        )}

        {tab === 'teammates' && (
          <div className="stagger rail rail-fill mt-4 flex flex-col gap-3 short:mt-2 short:min-h-0 short:flex-1" data-testid="teammates-tab">
            <p className="text-xs leading-relaxed text-chalk/60 short:hidden">
              Runners you teamed up with. Tap a runner in any race result and choose Team up to add them here.
            </p>
            {teammates.length === 0 && <p className="text-sm text-chalk/55">No teammates yet.</p>}
            {teammates.map((m) => {
              const meta = ARCHETYPE_META[m.archetype];
              return (
                <div
                  key={m.id}
                  className="rounded-xl border-2 border-ink-700 bg-ink-850 p-4 shadow-[0_4px_0_rgba(3,2,18,0.5)] short:p-2.5 short:shadow-[0_2px_0_rgba(3,2,18,0.5)]"
                  data-testid={`teammate-card-${m.id}`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <Flag code={m.countryCode} className="h-6 w-9" />
                      <div>
                        <div className="font-display text-3xl leading-none tracking-wide short:text-base">{m.name}</div>
                        <div className="mt-0.5 text-xs text-chalk/55">
                          {meta?.label ?? 'Runner'} · Teammate since {RANKS[m.sinceRank]?.name ?? m.sinceRank}
                        </div>
                      </div>
                    </div>
                    <span className="chip bg-cyan/15 text-cyan">
                      <Icon name="users" className="h-3.5 w-3.5" /> TEAMMATE
                    </span>
                  </div>
                  {meta && <p className="mt-2 text-xs text-chalk/55 short:hidden">{meta.blurb}</p>}
                </div>
              );
            })}
          </div>
        )}

        {/* Team Room: free weekly tasks open from week 1 */}
        <section className={`panel mt-4 p-4 sm:p-5 short:mt-2 short:p-2.5 ${tab === 'room' ? '' : 'short:hidden'}`} data-testid="team-room">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="label text-cyan">Free every week</div>
              <h2 className="h-display text-2xl sm:text-3xl short:text-lg">Team Room</h2>
            </div>
            <span className="chip bg-white/10 text-chalk/70 num">
              {teamDone.length}/{TEAM_TASKS.length} done this week
            </span>
          </div>
          <div className="stagger mt-3 grid gap-2.5 sm:grid-cols-2 short:mt-1.5 short:gap-1.5">
            {TEAM_TASKS.map((t) => {
              const done = teamDone.includes(t.id);
              const lowEnergy = t.energy < 0 && career.energy < -t.energy;
              return (
                <div
                  key={t.id}
                  className={`flex flex-col rounded-xl border-2 p-3.5 shadow-[0_4px_0_rgba(3,2,18,0.5)] short:p-2 ${
                    done ? 'border-lime/50 bg-lime/[0.06]' : 'border-ink-700 bg-ink-850'
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <span
                      className="grid h-10 w-10 shrink-0 place-items-center rounded-lg border-2"
                      style={{ background: `${t.color}1F`, borderColor: done ? '#4FBF83' : `${t.color}66`, color: t.color }}
                    >
                      <Icon name={(done ? 'check' : (t.icon as IconName))} className="h-5 w-5" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="font-display text-2xl leading-none tracking-wide short:text-base">{t.name}</div>
                      <p className="mt-1 text-xs leading-snug text-chalk/60 short:text-[10px]">{t.blurb}</p>
                    </div>
                  </div>
                  <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-bold">
                    <span className="text-cyan">+{t.xp} XP</span>
                    <span className={t.energy < 0 ? 'text-flame-400' : 'text-lime'}>
                      {t.energy < 0 ? `−${-t.energy}` : `+${t.energy}`} energy
                    </span>
                    <span className={t.strain > 0 ? 'text-gold' : 'text-cyan'}>
                      {t.strain > 0 ? `+${t.strain}` : `−${-t.strain}`} strain
                    </span>
                    <span className="text-chalk/55">{t.countsAs === 'TRAIN' ? 'Counts as training' : 'Counts as recovery'}</span>
                  </div>
                  <div className="mt-3 flex items-center justify-between gap-2">
                    <span className="text-[11px] text-chalk/60">
                      {done ? 'Back next week.' : lowEnergy ? 'Not enough energy.' : 'Does not use a training slot.'}
                    </span>
                    <button
                      type="button"
                      className="btn-primary !px-4 !py-2 !text-xs short:!px-2.5 short:!py-1 short:!text-[10px]"
                      disabled={done || lowEnergy}
                      onClick={() => handleTeamTask(t.id)}
                      data-testid={`team-task-${t.id}`}
                    >
                      {done ? 'Done' : 'Do it'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </main>
    </div>
  );
}
