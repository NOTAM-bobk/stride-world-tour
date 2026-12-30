import { useState } from 'react';
import { GameHeader } from './GameHeader';
import { Icon } from './Icon';
import { useGameStore } from '../store/useGameStore';
import { useUiStore } from '../store/useUiStore';
import { audioEngine } from '../audio/AudioEngine';
import { STAT_KEYS, STAT_META } from '../simulation/racePhysics';
import { MAX_STAT, effectiveStats, statUpgradeCost } from '../simulation/progress';
import { GEAR_SLOTS, gearBonus, getGearTiers } from '../data/gear';
import { formatMoney, formatXp } from '../utils/format';
import type { StatKey } from '../types';

/** Full-screen training menu: XP attributes and cash gear. */
export function TrainScreen() {
  const career = useGameStore((s) => s.career);
  const upgradeStat = useGameStore((s) => s.upgradeStat);
  const buyGear = useGameStore((s) => s.buyGear);
  const toast = useUiStore((s) => s.showToast);
  const [tab, setTab] = useState<'stats' | 'gear'>('stats');

  if (!career) return null;
  const eff = effectiveStats(career.stats, career.gear);
  const bonus = gearBonus(career.gear);
  const tiers = getGearTiers(career.gear);

  const onUpgrade = (key: StatKey) => {
    const res = upgradeStat(key);
    if (res.error) {
      toast(res.error, 'warn');
      audioEngine.playUI('warning');
    } else {
      audioEngine.playUI('upgrade');
      toast(`${STAT_META[key].label} upgraded to ${career.stats[key] + 1}`, 'good');
    }
  };

  const onBuyGear = (slot: (typeof GEAR_SLOTS)[number]['slot']) => {
    const res = buyGear(slot);
    if (res.error) {
      toast(res.error, 'warn');
      audioEngine.playUI('warning');
    } else {
      audioEngine.playUI('upgrade');
      toast(res.message ?? 'Gear upgraded', 'good');
    }
  };

  return (
    <div className="min-h-screen bg-ink-950">
      <GameHeader active="train" />
      <main className="mx-auto max-w-5xl px-3 py-5 sm:px-5 sm:py-7">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <div className="font-pixel text-sm font-bold uppercase tracking-wide text-gold">Train</div>
            <h1 className="h-display text-4xl sm:text-5xl">Training &amp; Gear</h1>
            <p className="mt-1 text-sm text-chalk/60">Spend XP on attributes. Spend cash on kit.</p>
          </div>
          <div className="flex gap-2">
            <div className="rounded-xl border-2 border-ink-700 bg-ink-850 px-3.5 py-2 shadow-[0_4px_0_rgba(2,6,14,0.45)]">
              <div className="text-[10px] font-bold uppercase tracking-wide text-chalk/65">XP available</div>
              <div className="font-display text-2xl leading-none text-cyan">{formatXp(career.xp)}</div>
            </div>
            <div className="rounded-xl border-2 border-ink-700 bg-ink-850 px-3.5 py-2 shadow-[0_4px_0_rgba(2,6,14,0.45)]">
              <div className="text-[10px] font-bold uppercase tracking-wide text-chalk/65">Cash</div>
              <div className="font-display text-2xl leading-none text-gold">{formatMoney(career.money)}</div>
            </div>
          </div>
        </div>

        <div className="mt-4 flex gap-2">
          {(
            [
              { id: 'stats', label: 'Attributes', icon: 'bolt' },
              { id: 'gear', label: 'Gear Locker', icon: 'shoe' },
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
        </div>

        {tab === 'stats' ? (
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {STAT_KEYS.map((key) => {
              const meta = STAT_META[key];
              const base = career.stats[key];
              const gearPlus = bonus[key] ?? 0;
              const value = eff[key];
              const cost = statUpgradeCost(base);
              const maxed = base >= MAX_STAT;
              const canAfford = career.xp >= cost;
              return (
                <div key={key} className="rounded-xl border-2 border-ink-700 bg-ink-850 p-3.5 shadow-[0_4px_0_rgba(2,6,14,0.45)]">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="h-3 w-3 shrink-0 rounded-sm" style={{ background: meta.color }} />
                        <span className="font-display text-2xl leading-none tracking-wide">{meta.label}</span>
                        {gearPlus > 0 && (
                          <span className="rounded bg-lime/15 px-1.5 py-0.5 text-[10px] font-bold text-lime">+{gearPlus} gear</span>
                        )}
                      </div>
                      <p className="mt-1 text-xs leading-snug text-chalk/55">{meta.blurb}</p>
                    </div>
                    <div className="shrink-0 text-right">
                      <div className="font-display text-4xl leading-none" style={{ color: meta.color }}>{value}</div>
                      {gearPlus > 0 && <div className="text-[10px] font-bold text-chalk/60">base {base}</div>}
                    </div>
                  </div>
                  <div className="meter mt-2.5 h-2.5">
                    <span style={{ width: `${Math.min(100, (base / MAX_STAT) * 100)}%`, background: meta.color }} />
                  </div>
                  <div className="mt-2.5 flex items-center justify-between gap-2">
                    <span className="text-xs text-chalk/55">{maxed ? 'Maxed out' : `Next level costs ${cost} XP`}</span>
                    <button
                      type="button"
                      className="btn-cyan !px-3.5 !py-2 !text-xs"
                      disabled={maxed || !canAfford}
                      onClick={() => onUpgrade(key)}
                    >
                      <Icon name="arrowUp" className="h-3.5 w-3.5" /> {maxed ? 'MAX' : `Upgrade · ${cost} XP`}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="mt-4 flex flex-col gap-3">
            {GEAR_SLOTS.map((slotDef) => {
              const current = tiers[slotDef.slot];
              const next = slotDef.tiers[current + 1];
              return (
                <div key={slotDef.slot} className="rounded-xl border-2 border-ink-700 bg-ink-850 p-4 shadow-[0_4px_0_rgba(2,6,14,0.45)]">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <span className="grid h-11 w-11 place-items-center rounded-lg border-2 border-ink-600 bg-ink-900">
                        <Icon name={slotDef.slot === 'shoes' ? 'shoe' : 'shield'} className="h-5 w-5 text-chalk/80" />
                      </span>
                      <div>
                        <div className="text-[10px] font-bold uppercase tracking-wide text-chalk/60">{slotDef.label}</div>
                        <div className="font-display text-2xl leading-none tracking-wide">{slotDef.tiers[current].name}</div>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-3">
                      <div className="flex gap-1" aria-label={`Tier ${current + 1} of ${slotDef.tiers.length}`}>
                        {[0, 1, 2].map((i) => (
                          <span key={i} className={`h-2.5 w-7 rounded-sm ${i <= current ? 'bg-lime' : 'bg-ink-700'}`} />
                        ))}
                      </div>
                      {next ? (
                        <button
                          type="button"
                          className="btn-cyan !px-3.5 !py-2 !text-xs"
                          disabled={career.money < next.cost}
                          onClick={() => onBuyGear(slotDef.slot)}
                        >
                          Buy {next.name} · {formatMoney(next.cost)}
                        </button>
                      ) : (
                        <span className="rounded-md bg-lime/15 px-2.5 py-1 text-xs font-bold uppercase tracking-wide text-lime">Top tier</span>
                      )}
                    </div>
                  </div>
                  <div className="mt-3 grid gap-2 sm:grid-cols-3">
                    {slotDef.tiers.map((tier, i) => {
                      const owned = i === current;
                      const isNext = i === current + 1;
                      const bonusText = (Object.keys(tier.bonus) as StatKey[])
                        .map((k) => `${STAT_META[k].short} +${tier.bonus[k]}`)
                        .join(' · ');
                      return (
                        <div
                          key={tier.id}
                          className={`rounded-lg border-2 p-2.5 ${
                            owned
                              ? 'border-lime/60 bg-lime/10'
                              : isNext
                                ? 'border-cyan/50 bg-cyan/[0.06]'
                                : 'border-ink-700 bg-ink-900/50 opacity-70'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="flex items-center gap-1.5 text-sm font-bold">
                              <span className="h-3 w-3 rounded-full ring-1 ring-white/30" style={{ background: tier.swatch }} />
                              {tier.name}
                            </span>
                            {owned && <span className="text-[10px] font-bold uppercase tracking-wide text-lime">Equipped</span>}
                          </div>
                          <div className="mt-1 text-xs leading-snug text-chalk/55">{tier.blurb}</div>
                          <div className="mt-1.5 text-xs font-bold text-cyan">{bonusText}</div>
                          {!owned && <div className="mt-1 text-xs text-chalk/60">{i === 0 ? 'Starter kit' : formatMoney(tier.cost)}</div>}
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
            <p className="text-xs text-chalk/65">
              Better gear changes how your runner looks on the start line: singlets, split shorts, socks and super spikes.
            </p>
          </div>
        )}
      </main>
    </div>
  );
}
