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

/** Happiness and fame meters with the active lifestyle bonuses. */
export function LifeMeters() {
  const career = useGameStore((s) => s.career);
  if (!career) return null;
  const life = normalizeLife(career.life);
  const bonuses = lifestyleBonuses(career);
  const happyXp = Math.round(happinessXpBonus(career) * 100);
  const moodLabel = life.happiness >= 75 ? 'Thriving' : life.happiness >= 50 ? 'Content' : life.happiness >= 30 ? 'Restless' : 'Miserable';
  const fameLabel = life.fame >= 70 ? 'Superstar' : life.fame >= 40 ? 'Rising star' : life.fame >= 15 ? 'Local name' : 'Unknown';

  return (
    <div data-testid="life-meters">
      <div className="grid gap-4 md:grid-cols-2 short:gap-x-4 short:gap-y-1">
        <div>
          <div className="mb-1 flex items-baseline justify-between gap-2">
            <span className="flex items-center gap-1.5 font-pixel text-sm font-bold uppercase tracking-wide text-chalk/70 short:text-[10px]">
              <Icon name="heart" className="h-4 w-4 text-berry" /> Happiness
            </span>
            <span className="font-display text-3xl leading-none text-berry short:text-lg">
              {Math.round(life.happiness)}
              <span className="ml-1.5 text-sm text-chalk/60 short:text-[10px]">{moodLabel}</span>
            </span>
          </div>
          <div className="meter h-3.5 short:h-2">
            <span style={{ width: `${life.happiness}%`, background: '#FF5C8A' }} />
          </div>
          <p className="mt-1.5 text-xs text-chalk/60 short:mt-0.5 short:text-[10px]">
            Mood changes race and training XP by{' '}
            <span className="font-bold text-chalk/80">
              {happyXp >= 0 ? '+' : ''}
              {happyXp}%
            </span>
            .
          </p>
        </div>
        <div>
          <div className="mb-1 flex items-baseline justify-between gap-2">
            <span className="flex items-center gap-1.5 font-pixel text-sm font-bold uppercase tracking-wide text-chalk/70 short:text-[10px]">
              <Icon name="star" className="h-4 w-4 text-cyan" /> Fame
            </span>
            <span className="font-display text-3xl leading-none text-cyan short:text-lg">
              {Math.round(life.fame)}
              <span className="ml-1.5 text-sm text-chalk/60 short:text-[10px]">{fameLabel}</span>
            </span>
          </div>
          <div className="meter h-3.5 short:h-2">
            <span style={{ width: `${life.fame}%`, background: '#3BE8FF' }} />
          </div>
        </div>
      </div>
      <div className="mt-4 flex flex-wrap gap-1.5 border-t-2 border-ink-800 pt-3 text-[11px] font-bold short:mt-1.5 short:gap-1 short:pt-1.5">
        <span className="chip bg-white/10 text-chalk/75">
          <Icon name="briefcase" className="h-3 w-3" /> Lifestyle items owned: {life.owned.length}
        </span>
        {bonuses.xpBonus > 0 && <span className="chip bg-cyan/15 text-cyan">+{Math.round(bonuses.xpBonus * 100)}% XP</span>}
        {bonuses.prizeBonus > 0 && <span className="chip bg-gold/20 text-gold">+{Math.round(bonuses.prizeBonus * 100)}% prize money</span>}
        {bonuses.weeklyStrain > 0 && <span className="chip bg-lime/15 text-lime">−{bonuses.weeklyStrain} strain each week</span>}
        {bonuses.injuryRelief > 0 && <span className="chip bg-turf/20 text-turf-light">Injuries heal faster</span>}
      </div>
    </div>
  );
}

/** Things to do outside training. Each one can be done once per week. */
/** rows: how many card rows the phone swipe rail shows. */
export function LifeActivities({ rows = 2 }: { rows?: 1 | 2 } = {}) {
  const career = useGameStore((s) => s.career);
  const doLifeActivity = useGameStore((s) => s.doLifeActivity);
  const toast = useUiStore((s) => s.showToast);

  if (!career) return null;
  const life = normalizeLife(career.life);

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

  return (
    <div className={`stagger grid gap-2.5 sm:grid-cols-2 rail rail-narrow ${rows === 2 ? 'rail-2' : ''}`} data-testid="life-activities">
      {LIFE_ACTIVITIES.map((def) => {
        const reason = activityBlockReason(def, career, life.usedThisWeek);
        const used = life.usedThisWeek.includes(def.id);
        return (
          <div
            key={def.id}
            className={`flex flex-col rounded-xl border-2 p-3.5 shadow-[0_4px_0_rgba(3,2,18,0.5)] short:p-2 short:shadow-[0_2px_0_rgba(3,2,18,0.5)] ${
              used ? 'border-lime/50 bg-lime/[0.06]' : reason ? 'border-ink-700 bg-ink-900/50 opacity-70' : 'border-ink-700 bg-ink-850'
            }`}
          >
            <div className="flex items-start gap-3 short:gap-1.5">
              <span
                className="grid h-11 w-11 shrink-0 place-items-center rounded-lg border-2 short:h-7 short:w-7"
                style={{ background: `${def.color}1F`, borderColor: used ? '#4FBF83' : `${def.color}66`, color: def.color }}
              >
                <Icon name={(used ? 'check' : def.icon) as IconName} className="h-5 w-5 short:h-3.5 short:w-3.5" />
              </span>
              <div className="min-w-0 flex-1">
                <div className="font-display text-2xl leading-none tracking-wide short:truncate short:text-sm">{def.name}</div>
                <p className="mt-1 text-[13px] leading-snug text-chalk/60 phone-clamp short:mt-0.5 short:text-[10px]">{def.blurb}</p>
              </div>
            </div>
            <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-bold short:mt-1 short:gap-x-1.5 short:gap-y-0 short:text-[9px]">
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
            <div className="mt-3 flex items-center justify-between gap-2 short:mt-auto short:pt-1">
              <span className="truncate text-xs text-chalk/60 short:text-[9px]">{used ? 'Done this week.' : reason ?? ''}</span>
              <button
                type="button"
                className="btn-primary !px-4 !py-2 !text-xs short:shrink-0 short:!px-2 short:!py-1 short:!text-[10px]"
                disabled={!!reason}
                onClick={() => handleActivity(def)}
                data-testid={`life-activity-${def.id}`}
              >
                {used ? 'Done' : reason ? 'Locked' : 'Do it'}
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
}

/**
 * Lifestyle shop grid: one-time buys that give perks. Shown in the Life screen
 * (Lifestyle Shop tab) and in the Lifestyle tab inside Athlete.
 */
export function LifestyleShop({ rows = 2 }: { rows?: 1 | 2 } = {}) {
  const career = useGameStore((s) => s.career);
  const buyLifestyle = useGameStore((s) => s.buyLifestyle);
  const toast = useUiStore((s) => s.showToast);

  if (!career) return null;
  const life = normalizeLife(career.life);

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
    <div className={`stagger grid gap-2.5 sm:grid-cols-2 rail rail-narrow ${rows === 2 ? 'rail-2' : ''}`}>
      {LIFESTYLE_ITEMS.map((def) => {
        const reason = lifestyleBlockReason(def, career, life.owned);
        const owned = life.owned.includes(def.id);
        const cat = LIFESTYLE_CATEGORY_META[def.category];
        const effects = effectChips(def);
        return (
          <div
            key={def.id}
            className={`flex flex-col rounded-xl border-2 p-3.5 shadow-[0_4px_0_rgba(3,2,18,0.5)] short:p-2 short:shadow-[0_2px_0_rgba(3,2,18,0.5)] ${
              owned ? 'border-lime/50 bg-lime/[0.06]' : reason ? 'border-ink-700 bg-ink-900/50 opacity-75' : 'border-ink-700 bg-ink-850'
            }`}
          >
            <div className="flex items-start gap-3 short:gap-1.5">
              <span
                className="grid h-11 w-11 shrink-0 place-items-center rounded-lg border-2 short:h-7 short:w-7"
                style={{ background: `${def.color}1F`, borderColor: owned ? '#4FBF83' : `${def.color}66`, color: def.color }}
              >
                <Icon name={(owned ? 'check' : def.icon) as IconName} className="h-5 w-5 short:h-3.5 short:w-3.5" />
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-display text-2xl leading-none tracking-wide short:text-sm">{def.name}</span>
                  <span className="rounded-md px-1.5 py-0.5 font-pixel text-[10px] font-bold uppercase tracking-wide text-ink-950" style={{ background: cat.color }}>
                    {cat.label}
                  </span>
                </div>
                <p className="mt-1 text-[13px] leading-snug text-chalk/60 phone-clamp short:mt-0.5 short:text-[10px]">{def.blurb}</p>
              </div>
            </div>
            {effects.length > 0 && (
              <div className="mt-2.5 flex flex-wrap gap-1.5 text-[11px] font-bold short:mt-1 short:gap-1">
                {effects.map((e) => (
                  <span key={e} className="chip bg-white/10 text-chalk/80">{e}</span>
                ))}
              </div>
            )}
            <div className="mt-3 flex items-center justify-between gap-2 short:mt-auto short:pt-1">
              <span className="truncate text-xs text-chalk/60 short:text-[9px]">
                {owned ? 'Perk active.' : reason ?? ''}
              </span>
              {owned ? (
                <span className="rounded-md bg-lime px-2.5 py-1 text-xs font-bold uppercase short:px-1.5 short:py-0.5 short:text-[9px] tracking-wide text-ink-950">Owned</span>
              ) : (
                <button
                  type="button"
                  className="btn-cyan !px-4 !py-2 !text-xs short:shrink-0 short:!px-2 short:!py-1 short:!text-[10px]"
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
  );
}

/** Full-screen life menu: BitLife-style activities, happiness, fame and a lifestyle shop. */
export function LifeScreen() {
  const career = useGameStore((s) => s.career);
  const navigate = useUiStore((s) => s.navigate);
  const [tab, setTab] = useState<LifeTab>('activities');

  if (!career) return null;
  const rank = RANKS[career.rank];

  return (
    <div className="app-screen min-h-screen bg-ink-950">
      <GameHeader active="life" />
      <main className="app-main mx-auto max-w-5xl px-3 py-5 sm:px-5 sm:py-7 short:flex short:flex-col">
        <div className="flex flex-wrap items-end justify-between gap-3 short:gap-2">
          <div>
            <h1 className="h-display text-4xl sm:text-5xl short:text-xl">Life Off the Track</h1>
            <p className="mt-1 text-sm text-chalk/60 short:hidden">
              {career.profile.name} · Age {career.age} · {rank.name}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 short:hidden">
            <button type="button" className="btn-ghost !px-3.5 !py-2 !text-xs" onClick={() => navigate('hub')}>
              <Icon name="home" className="h-4 w-4" /> Home
            </button>
            <div className="rounded-xl border-2 border-ink-700 bg-ink-850 px-3.5 py-2 shadow-[0_4px_0_rgba(3,2,18,0.5)]">
              <div className="text-[10px] font-bold uppercase tracking-wide text-chalk/65">Energy</div>
              <div className="font-display text-2xl leading-none text-lime">{Math.round(career.energy)}%</div>
            </div>
            <div className="rounded-xl border-2 border-ink-700 bg-ink-850 px-3.5 py-2 shadow-[0_4px_0_rgba(3,2,18,0.5)]">
              <div className="text-[10px] font-bold uppercase tracking-wide text-chalk/65">Cash</div>
              <div className="font-display text-2xl leading-none text-gold">{formatMoney(career.money)}</div>
            </div>
          </div>
        </div>

        {/* Life meters */}
        <section className="panel mt-4 p-4 sm:p-5 short:mt-1.5 short:shrink-0 short:p-2">
          <LifeMeters />
        </section>

        <div className="mt-4 flex flex-wrap gap-2 short:mt-1.5 short:shrink-0 short:gap-1">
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
              className={`inline-flex items-center gap-2 rounded-xl border-2 px-4 py-2.5 font-pixel text-base font-bold uppercase tracking-wide transition-[background-color,box-shadow,transform] duration-100 sm:text-lg short:gap-1 short:px-2 short:py-1 short:text-[10px] short:shadow-[0_2px_0_rgba(3,2,18,0.55)] ${
                tab === t.id
                  ? 'border-ink-950 bg-gold text-ink-950 shadow-[0_4px_0_#9a6400]'
                  : 'border-ink-600 bg-ink-800 text-chalk shadow-[0_4px_0_rgba(3,2,18,0.55)] hover:bg-ink-700'
              }`}
            >
              <Icon name={t.icon} className="h-4 w-4 short:h-3.5 short:w-3.5" /> {t.label}
            </button>
          ))}
          <span className="ml-auto self-center text-xs text-chalk/60 short:text-[10px]">
            {tab === 'activities' ? 'Once per week.' : 'One-time buys.'}
          </span>
        </div>

        {tab === 'activities' && (
          <div className="mt-4 short:mt-1.5">
            <LifeActivities />
          </div>
        )}

        {tab === 'lifestyle' && (
          <div className="mt-4 short:mt-1.5">
            <LifestyleShop />
          </div>
        )}
      </main>
    </div>
  );
}
