import { useState } from 'react';
import { GameHeader } from './GameHeader';
import { Icon, type IconName } from './Icon';
import { useGameStore } from '../store/useGameStore';
import { useUiStore } from '../store/useUiStore';
import { audioEngine } from '../audio/AudioEngine';
import { LIFE_ACTIVITIES, LIFESTYLE_CATEGORY_META, LIFESTYLE_ITEMS, normalizeLife } from '../data/life';
import { RANKS, RANK_ORDER } from '../data/ranks';
import { STAT_KEYS, STAT_META } from '../simulation/racePhysics';
import { happinessXpBonus, lifestyleBonuses } from '../simulation/progress';
import { formatMoney } from '../utils/format';
import type { CareerState, LifeActivityDef, LifestyleDef } from '../types';

type LifeTab = 'activities' | 'lifestyle';

function activityBlockReason(def: LifeActivityDef, career: CareerState, used: string[]): string | null {
  if (career.retired) return 'Career complete';
  if (used.includes(def.id)) return 'Done this week';
  if (def.rankMin && RANKS[career.rank].index < def.rankMin) return `Requires ${RANKS[RANK_ORDER[def.rankMin]].name}`;
  if (def.cost > career.money) return `Need ${formatMoney(def.cost)}`;
  if (def.energyCost > 0 && career.energy < def.energyCost) return 'Not enough energy';
  return null;
}

function lifestyleBlockReason(def: LifestyleDef, career: CareerState, owned: string[]): string | null {
  if (career.retired) return 'Career complete';
  if (owned.includes(def.id)) return 'Owned';
  if (def.rankMin && RANKS[career.rank].index < def.rankMin) return `Requires ${RANKS[RANK_ORDER[def.rankMin]].name}`;
  if (def.cost > career.money) return 'Not enough cash';
  return null;
}

function effectChips(def: LifestyleDef): string[] {
  const out: string[] = [];
  if (def.statGain) {
    STAT_KEYS.forEach((k) => {
      const v = def.statGain?.[k] ?? 0;
      if (v > 0) out.push(`${STAT_META[k].label} +${v}`);
    });
  }
  if (def.weeklyStrain) out.push(`−${def.weeklyStrain} strain each week`);
  if (def.xpBonus) out.push(`+${Math.round(def.xpBonus * 100)}% XP`);
  if (def.prizeBonus) out.push(`+${Math.round(def.prizeBonus * 100)}% prize money`);
  if (def.injuryRelief) out.push(`Injuries heal ${def.injuryRelief} week faster`);
  if (def.fame) out.push(`+${def.fame} fame`);
  if (def.happiness) out.push(`+${def.happiness} happiness`);
  return out;
}

/** Full-screen life menu: BitLife-style activities, happiness, fame and a lifestyle shop. */
export function LifeScreen() {
  const career = useGameStore((s) => s.career);
  const doLifeActivity = useGameStore((s) => s.doLifeActivity);
  const buyLifestyle = useGameStore((s) => s.buyLifestyle);
  const toast = useUiStore((s) => s.showToast);
  const navigate = useUiStore((s) => s.navigate);
  const [tab, setTab] = useState<LifeTab>('activities');

  if (!career) return null;
  const life = normalizeLife(career.life);
  const bonuses = lifestyleBonuses(career);
  const happyXp = Math.round(happinessXpBonus(career) * 100);
  const rank = RANKS[career.rank];
  const moodLabel = life.happiness >= 75 ? 'Thriving' : life.happiness >= 50 ? 'Content' : life.happiness >= 30 ? 'Restless' : 'Miserable';
  const fameLabel = life.fame >= 70 ? 'Superstar' : life.fame >= 40 ? 'Rising star' : life.fame >= 15 ? 'Local name' : 'Unknown';

  const handleActivity = (def: LifeActivityDef) => {
    const res = doLifeActivity(def.id);
    if (res.error) {
      toast(res.error, 'warn');
      audioEngine.playUI('warning');
      return;
    }
    audioEngine.playUI(def.vacation || def.id === 'spaDay' ? 'confirm' : 'xp');
    if (res.report) useUiStore.getState().showSessionReport(res.report);
    else toast(res.messages.join(' · ') || `${def.name} done`, 'good');
  };

  const handleBuy = (def: LifestyleDef) => {
    const res = buyLifestyle(def.id);
    if (res.error) {
      toast(res.error, 'warn');
      audioEngine.playUI('warning');
      return;
    }
    audioEngine.playUI('fanfare');
    toast(res.message ?? `${def.name} purchased`, 'gold');
  };

  return (
    <div className="min-h-screen bg-ink-950">
      <GameHeader active="life" />
      <main className="mx-auto max-w-5xl px-3 py-5 sm:px-5 sm:py-7">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <div className="font-pixel text-sm font-bold uppercase tracking-wide text-gold">Life</div>
            <h1 className="h-display text-4xl sm:text-5xl">Life Off the Track</h1>
            <p className="mt-1 text-sm text-chalk/60">
              {career.profile.name} · age {career.age} · {rank.name}. Keep the person happy while the athlete chases gold.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" className="btn-ghost !px-3.5 !py-2 !text-xs" onClick={() => navigate('hub')}>
              <Icon name="home" className="h-4 w-4" /> Home
            </button>
            <div className="rounded-xl border-2 border-ink-700 bg-ink-850 px-3.5 py-2 shadow-[0_4px_0_rgba(2,6,14,0.45)]">
              <div className="text-[10px] font-bold uppercase tracking-wide text-chalk/65">Energy</div>
              <div className="font-display text-2xl leading-none text-lime">{Math.round(career.energy)}%</div>
            </div>
            <div className="rounded-xl border-2 border-ink-700 bg-ink-850 px-3.5 py-2 shadow-[0_4px_0_rgba(2,6,14,0.45)]">
              <div className="text-[10px] font-bold uppercase tracking-wide text-chalk/65">Cash</div>
              <div className="font-display text-2xl leading-none text-gold">{formatMoney(career.money)}</div>
            </div>
          </div>
        </div>

        {/* Life meters */}
        <section className="panel mt-4 p-4 sm:p-5">
          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <div className="mb-1 flex items-baseline justify-between gap-2">
                <span className="flex items-center gap-1.5 font-pixel text-sm font-bold uppercase tracking-wide text-chalk/70">
                  <Icon name="heart" className="h-4 w-4 text-berry" /> Happiness
                </span>
                <span className="font-display text-3xl leading-none text-berry">
                  {Math.round(life.happiness)}
                  <span className="ml-1.5 text-sm text-chalk/60">{moodLabel}</span>
                </span>
              </div>
              <div className="meter h-3.5">
                <span style={{ width: `${life.happiness}%`, background: '#E23D6D' }} />
              </div>
              <p className="mt-1.5 text-xs text-chalk/60">
                Mood nudges race and training XP by <span className="font-bold text-chalk/80">{happyXp >= 0 ? '+' : ''}{happyXp}%</span>. Date nights, family and getaways keep it high.
              </p>
            </div>
            <div>
              <div className="mb-1 flex items-baseline justify-between gap-2">
                <span className="flex items-center gap-1.5 font-pixel text-sm font-bold uppercase tracking-wide text-chalk/70">
                  <Icon name="star" className="h-4 w-4 text-cyan" /> Fame
                </span>
                <span className="font-display text-3xl leading-none text-cyan">
                  {Math.round(life.fame)}
                  <span className="ml-1.5 text-sm text-chalk/60">{fameLabel}</span>
                </span>
              </div>
              <div className="meter h-3.5">
                <span style={{ width: `${life.fame}%`, background: '#46D4F5' }} />
              </div>
              <p className="mt-1.5 text-xs text-chalk/60">
                Social posts, parties, charity runs and big purchases grow your name beyond the track.
              </p>
            </div>
          </div>
          <div className="mt-4 flex flex-wrap gap-1.5 border-t-2 border-ink-800 pt-3 text-[11px] font-bold">
            <span className="chip bg-white/10 text-chalk/75">
              <Icon name="briefcase" className="h-3 w-3" /> Lifestyle items owned: {life.owned.length}
            </span>
            {bonuses.xpBonus > 0 && <span className="chip bg-cyan/15 text-cyan">+{Math.round(bonuses.xpBonus * 100)}% XP</span>}
            {bonuses.prizeBonus > 0 && <span className="chip bg-gold/20 text-gold">+{Math.round(bonuses.prizeBonus * 100)}% prize money</span>}
            {bonuses.weeklyStrain > 0 && <span className="chip bg-lime/15 text-lime">−{bonuses.weeklyStrain} strain each week</span>}
            {bonuses.injuryRelief > 0 && <span className="chip bg-turf/20 text-turf-light">Injuries heal faster</span>}
          </div>
        </section>

        <div className="mt-4 flex flex-wrap gap-2">
          {(
            [
              { id: 'activities', label: 'Activities', icon: 'sparkle' },
              { id: 'lifestyle', label: 'Lifestyle Shop', icon: 'briefcase' },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              aria-pressed={tab === t.id}
              className={`inline-flex items-center gap-2 rounded-xl border-2 px-4 py-2.5 font-pixel text-base font-bold uppercase tracking-wide transition-[background-color,box-shadow,transform] duration-100 sm:text-lg ${
                tab === t.id
                  ? 'border-ink-950 bg-gold text-ink-950 shadow-[0_4px_0_#8a6412]'
                  : 'border-ink-600 bg-ink-800 text-chalk shadow-[0_4px_0_rgba(2,6,14,0.5)] hover:bg-ink-700'
              }`}
            >
              <Icon name={t.icon} className="h-4 w-4" /> {t.label}
            </button>
          ))}
          <span className="ml-auto self-center text-xs text-chalk/60">
            {tab === 'activities' ? 'Each activity can be done once per week.' : 'One-time buys. Yours for the whole career.'}
          </span>
        </div>

        {tab === 'activities' && (
          <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
            {LIFE_ACTIVITIES.map((def) => {
              const reason = activityBlockReason(def, career, life.usedThisWeek);
              const used = life.usedThisWeek.includes(def.id);
              return (
                <div
                  key={def.id}
                  className={`flex flex-col rounded-xl border-2 p-3.5 shadow-[0_4px_0_rgba(2,6,14,0.45)] ${
                    used ? 'border-lime/50 bg-lime/[0.06]' : reason ? 'border-ink-700 bg-ink-900/50 opacity-70' : 'border-ink-700 bg-ink-850'
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <span
                      className="grid h-11 w-11 shrink-0 place-items-center rounded-lg border-2"
                      style={{ background: `${def.color}1F`, borderColor: used ? '#3FB57C' : `${def.color}66`, color: def.color }}
                    >
                      <Icon name={(used ? 'check' : def.icon) as IconName} className="h-5 w-5" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="font-display text-2xl leading-none tracking-wide">{def.name}</div>
                      <p className="mt-1 text-[13px] leading-snug text-chalk/60">{def.blurb}</p>
                    </div>
                  </div>
                  <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-bold">
                    {def.cost > 0 ? <span className="text-gold">−{formatMoney(def.cost)}</span> : <span className="text-lime">Free</span>}
                    {def.energyCost !== 0 && (
                      <span className={def.energyCost > 0 ? 'text-flame-400' : 'text-lime'}>
                        {def.energyCost > 0 ? `−${def.energyCost}` : `+${-def.energyCost}`} energy
                      </span>
                    )}
                    {def.strain !== 0 && (
                      <span className={def.strain > 0 ? 'text-gold' : 'text-cyan'}>
                        {def.strain > 0 ? `+${def.strain}` : `−${-def.strain}`} strain
                      </span>
                    )}
                    {def.xp > 0 && <span className="text-cyan">+{def.xp} XP</span>}
                    {def.happiness > 0 && <span className="text-berry">+{def.happiness} happiness</span>}
                    {def.fame > 0 && <span className="text-cyan">+{def.fame} fame</span>}
                    {def.vacation && <span className="text-lime">Full recovery</span>}
                  </div>
                  <div className="mt-3 flex items-center justify-between gap-2">
                    <span className="text-xs text-chalk/60">
                      {used ? 'Come back next week for more.' : reason ?? 'Ready when you are.'}
                    </span>
                    <button
                      type="button"
                      className="btn-primary !px-4 !py-2 !text-xs"
                      disabled={!!reason}
                      onClick={() => handleActivity(def)}
                    >
                      {used ? 'Done' : reason ? 'Locked' : 'Do it'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {tab === 'lifestyle' && (
          <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
            {LIFESTYLE_ITEMS.map((def) => {
              const reason = lifestyleBlockReason(def, career, life.owned);
              const owned = life.owned.includes(def.id);
              const cat = LIFESTYLE_CATEGORY_META[def.category];
              const effects = effectChips(def);
              return (
                <div
                  key={def.id}
                  className={`flex flex-col rounded-xl border-2 p-3.5 shadow-[0_4px_0_rgba(2,6,14,0.45)] ${
                    owned ? 'border-lime/50 bg-lime/[0.06]' : reason ? 'border-ink-700 bg-ink-900/50 opacity-75' : 'border-ink-700 bg-ink-850'
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <span
                      className="grid h-11 w-11 shrink-0 place-items-center rounded-lg border-2"
                      style={{ background: `${def.color}1F`, borderColor: owned ? '#3FB57C' : `${def.color}66`, color: def.color }}
                    >
                      <Icon name={(owned ? 'check' : def.icon) as IconName} className="h-5 w-5" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-display text-2xl leading-none tracking-wide">{def.name}</span>
                        <span className="rounded-md px-1.5 py-0.5 font-pixel text-[10px] font-bold uppercase tracking-wide text-ink-950" style={{ background: cat.color }}>
                          {cat.label}
                        </span>
                      </div>
                      <p className="mt-1 text-[13px] leading-snug text-chalk/60">{def.blurb}</p>
                    </div>
                  </div>
                  {effects.length > 0 && (
                    <div className="mt-2.5 flex flex-wrap gap-1.5 text-[11px] font-bold">
                      {effects.map((e) => (
                        <span key={e} className="chip bg-white/10 text-chalk/80">{e}</span>
                      ))}
                    </div>
                  )}
                  <div className="mt-3 flex items-center justify-between gap-2">
                    <span className="text-xs text-chalk/60">
                      {owned ? 'Owned — perk active.' : reason ?? 'Available now.'}
                    </span>
                    {owned ? (
                      <span className="rounded-md bg-lime px-2.5 py-1 text-xs font-bold uppercase tracking-wide text-ink-950">Owned</span>
                    ) : (
                      <button
                        type="button"
                        className="btn-cyan !px-4 !py-2 !text-xs"
                        disabled={!!reason}
                        onClick={() => handleBuy(def)}
                      >
                        {reason && reason !== 'Not enough cash' ? reason : reason === 'Not enough cash' ? `Need ${formatMoney(def.cost)}` : `Buy · ${formatMoney(def.cost)}`}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        <footer className="mt-6 border-t-2 border-ink-800 pb-4 pt-4 text-xs text-chalk/60">
          Weekly activities reset when you advance the week. Lifestyle items stay with you and stack their perks.
        </footer>
      </main>
    </div>
  );
}
