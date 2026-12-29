import { useState } from 'react';
import { ModalShell } from './Modal';
import { Icon } from './Icon';
import { Flag } from './Flag';
import { useGameStore } from '../store/useGameStore';
import { useUiStore } from '../store/useUiStore';
import { audioEngine } from '../audio/AudioEngine';
import { COACHES, COACH_MAP } from '../data/coaches';
import { SPONSORS, SPONSOR_MAP } from '../data/sponsors';
import { RANKS, RANK_ORDER } from '../data/ranks';
import { ARCHETYPE_META } from '../simulation/aiBots';
import { formatMoney, formatXp } from '../utils/format';

type TeamTab = 'coaches' | 'sponsors' | 'rivals';

export function TeamModal({ onClose }: { onClose: () => void }) {
  const career = useGameStore((s) => s.career);
  const hireCoach = useGameStore((s) => s.hireCoach);
  const acceptSponsor = useGameStore((s) => s.acceptSponsor);
  const dropSponsor = useGameStore((s) => s.dropSponsor);
  const toast = useUiStore((s) => s.showToast);
  const [tab, setTab] = useState<TeamTab>('coaches');

  if (!career) return null;
  const rank = RANKS[career.rank];
  const currentCoach = COACH_MAP[career.coachId] ?? COACH_MAP.volunteer;
  const activeSponsor = career.sponsor ? SPONSOR_MAP[career.sponsor.id] : null;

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
    <ModalShell title="Your Team" eyebrow="Coaches · Sponsors · Rivals" onClose={onClose} wide headerAccent="#7B5BE8">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-1.5">
          {(
            [
              { id: 'coaches', label: 'Coaches', icon: 'users' },
              { id: 'sponsors', label: 'Sponsors', icon: 'briefcase' },
              { id: 'rivals', label: 'Rivals', icon: 'target' },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`inline-flex items-center gap-2 px-4 py-2.5 font-display text-lg font-extrabold uppercase tracking-wide clip-btn border transition-colors ${
                tab === t.id ? 'bg-violet text-white border-violet' : 'bg-white/5 border-white/15 text-chalk/70 hover:bg-white/10'
              }`}
            >
              <Icon name={t.icon} className="h-4 w-4" /> {t.label}
            </button>
          ))}
        </div>
        <span className="chip bg-lime/15 text-lime num">
          <Icon name="briefcase" className="h-3.5 w-3.5" /> {formatMoney(career.money)}
        </span>
      </div>

      {tab === 'coaches' && (
        <div className="flex flex-col gap-2.5">
          {COACHES.map((coach) => {
            const current = coach.id === career.coachId;
            const locked = rank.index < coach.rankMin;
            const poor = career.money < coach.cost;
            return (
              <div
                key={coach.id}
                className={`border p-3.5 clip-corner ${
                  current ? 'border-lime/60 bg-lime/[0.07]' : locked ? 'border-white/10 bg-ink-950/40 opacity-70' : 'border-white/10 bg-white/[0.03]'
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="h-2.5 w-2.5 rounded-full" style={{ background: coach.color }} />
                      <span className="font-display text-xl font-extrabold uppercase leading-none">{coach.name}</span>
                      <span className="chip bg-white/10 text-chalk/70">{coach.role}</span>
                      {current && <span className="chip bg-lime text-ink-900">Current coach</span>}
                    </div>
                    <p className="mt-1.5 text-sm text-chalk/65">{coach.blurb}</p>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      <span className="chip bg-cyan/15 text-cyan">+{Math.round(coach.xpBonus * 100)}% XP</span>
                      <span className="chip bg-lime/15 text-lime">−{Math.round((1 - coach.strainFactor) * 100)}% strain</span>
                      {coach.kickBonus > 0 && <span className="chip bg-gold/20 text-gold">+{Math.round(coach.kickBonus * 100)}% kick</span>}
                      {coach.recoveryBonus > 0 && <span className="chip bg-white/10 text-chalk/75">+{coach.recoveryBonus} energy on hire</span>}
                      {coach.pacingAid && <span className="chip bg-violet/25 text-violet">Pacing aid</span>}
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    {!current && (
                      <button
                        type="button"
                        className="btn-primary !px-4 !py-2 !text-xs"
                        disabled={locked || poor}
                        onClick={() => handleHire(coach.id)}
                      >
                        {locked ? `Requires ${RANKS[RANK_ORDER[coach.rankMin]].name}` : poor ? 'Not enough cash' : `Hire · ${formatMoney(coach.cost)}`}
                      </button>
                    )}
                    {current && coach.cost > 0 && <div className="label mt-1">Paid {formatMoney(coach.cost)}</div>}
                  </div>
                </div>
              </div>
            );
          })}
          <p className="text-xs text-chalk/45">
          Coaches are paid once and stay in your corner. Current: <span className="font-bold text-chalk/70">{currentCoach.name}</span>.
          </p>
        </div>
      )}

      {tab === 'sponsors' && (
        <div className="flex flex-col gap-3">
          {activeSponsor && career.sponsor && (
            <div className="border border-violet/50 bg-violet/10 p-4 clip-corner">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="label text-violet">Active contract</div>
                  <div className="font-display text-2xl font-extrabold uppercase leading-none mt-0.5">
                    {activeSponsor.name} <span className="text-chalk/40 text-lg">· {activeSponsor.tier}</span>
                  </div>
                  <p className="mt-1.5 text-sm text-chalk/70">{activeSponsor.objective.label}</p>
                </div>
                <button type="button" className="btn-ghost !px-3.5 !py-2 !text-xs" onClick={handleDrop}>
                  Drop contract
                </button>
              </div>
              <div className="mt-3 flex items-center gap-3">
                <div className="meter h-3 flex-1">
                  <span
                    className="bg-violet"
                    style={{ width: `${Math.min(100, (career.sponsor.progress / activeSponsor.objective.count) * 100)}%` }}
                  />
                </div>
                <span className="font-display text-lg font-extrabold num">
                  {Math.min(career.sponsor.progress, activeSponsor.objective.count)}/{activeSponsor.objective.count}
                </span>
              </div>
              <div className="mt-2.5 flex flex-wrap gap-1.5">
                <span className="chip bg-lime/15 text-lime">Completion bonus {formatMoney(activeSponsor.reward)}</span>
                <span className="chip bg-cyan/15 text-cyan">+{formatXp(activeSponsor.rewardXp)}</span>
                <span className="chip bg-white/10 text-chalk/75">Travel −{Math.round((1 - activeSponsor.discount) * 100)}%</span>
                {activeSponsor.gearReward && <span className="chip bg-gold/20 text-gold">Gear reward</span>}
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
                className={`border p-3.5 clip-corner ${
                  isActive ? 'border-violet/50 bg-violet/[0.07]' : locked ? 'border-white/10 bg-ink-950/40 opacity-70' : 'border-white/10 bg-white/[0.03]'
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="h-2.5 w-2.5 rounded-full" style={{ background: s.color }} />
                      <span className="font-display text-xl font-extrabold uppercase leading-none">{s.name}</span>
                      <span className="chip bg-white/10 text-chalk/70">{s.tier}</span>
                    </div>
                    <p className="mt-1.5 text-sm text-chalk/65">{s.blurb}</p>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      <span className="chip bg-lime/15 text-lime">Signing {formatMoney(s.signingBonus)}</span>
                      <span className="chip bg-gold/20 text-gold">Reward {formatMoney(s.reward)}</span>
                      <span className="chip bg-cyan/15 text-cyan">+{formatXp(s.rewardXp)}</span>
                      <span className="chip bg-white/10 text-chalk/75">Travel −{Math.round((1 - s.discount) * 100)}%</span>
                      {s.gearReward && <span className="chip bg-violet/25 text-violet">Gear upgrade reward</span>}
                    </div>
                    <div className="mt-1.5 text-xs text-chalk/50">Goal: {s.objective.label}</div>
                  </div>
                  <div className="shrink-0">
                    {isActive ? (
                      <span className="chip bg-violet text-white">Signed</span>
                    ) : (
                      <button
                        type="button"
                        className="btn-primary !px-4 !py-2 !text-xs"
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
        <div className="flex flex-col gap-3">
          {career.rivals.length === 0 && <p className="text-sm text-chalk/55">No rivals yet. Keep racing and one will emerge.</p>}
          {career.rivals.map((r) => {
            const meta = ARCHETYPE_META[r.archetype];
            const lead = r.wins > r.losses ? 'You lead the series' : r.wins < r.losses ? 'Rival leads the series' : 'Series level';
            return (
              <div key={r.id} className="border border-white/10 bg-white/[0.03] p-4 clip-corner">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <Flag code={r.countryCode} className="h-6 w-9" />
                    <div>
                      <div className="font-display text-2xl font-extrabold uppercase leading-none">{r.name}</div>
                      <div className="mt-0.5 text-xs text-chalk/55">
                        {meta.label} · Rival since {RANKS[r.sinceRank].name}
                      </div>
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="label">Head to head</div>
                    <div className="font-display text-2xl font-extrabold leading-none num">
                      <span className="text-lime">{r.wins}</span>
                      <span className="text-chalk/35 mx-1">–</span>
                      <span className="text-berry">{r.losses}</span>
                    </div>
                    <div className="text-[10px] font-bold uppercase tracking-wider text-chalk/45">{lead}</div>
                  </div>
                </div>
                <p className="mt-2.5 text-sm text-chalk/65">{meta.blurb}</p>
              </div>
            );
          })}
        </div>
      )}
    </ModalShell>
  );
}
