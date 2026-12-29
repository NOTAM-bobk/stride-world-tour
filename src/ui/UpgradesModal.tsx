import { useState } from 'react';
import { ModalShell } from './Modal';
import { Icon } from './Icon';
import { useGameStore } from '../store/useGameStore';
import { useUiStore } from '../store/useUiStore';
import { audioEngine } from '../audio/AudioEngine';
import { STAT_KEYS, STAT_META } from '../simulation/racePhysics';
import { MAX_STAT, effectiveStats, statUpgradeCost } from '../simulation/progress';
import { GEAR_SLOTS, gearBonus, getGearTiers } from '../data/gear';
import { formatMoney, formatXp } from '../utils/format';
import type { StatKey } from '../types';

export function UpgradesModal({ onClose }: { onClose: () => void }) {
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
    <ModalShell title="Training & Gear" eyebrow="Spend XP on stats · cash on kit" onClose={onClose} wide headerAccent="#C6F135">
      {/* Currency bar + tabs */}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-1.5">
          {(
            [
              { id: 'stats', label: 'Stats', icon: 'bolt' },
              { id: 'gear', label: 'Gear Locker', icon: 'shoe' },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`inline-flex items-center gap-2 px-4 py-2.5 font-display text-lg font-extrabold uppercase tracking-wide clip-btn border transition-colors ${
                tab === t.id ? 'bg-lime text-ink-900 border-lime' : 'bg-white/5 border-white/15 text-chalk/70 hover:bg-white/10'
              }`}
            >
              <Icon name={t.icon} className="h-4 w-4" /> {t.label}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2">
          <span className="chip bg-cyan/15 text-cyan num">
            <Icon name="sparkle" className="h-3.5 w-3.5" /> {formatXp(career.xp)} available
          </span>
          <span className="chip bg-lime/15 text-lime num">
            <Icon name="briefcase" className="h-3.5 w-3.5" /> {formatMoney(career.money)}
          </span>
        </div>
      </div>

      {tab === 'stats' ? (
        <div className="grid gap-2.5 sm:grid-cols-2">
          {STAT_KEYS.map((key) => {
            const meta = STAT_META[key];
            const base = career.stats[key];
            const gearPlus = bonus[key] ?? 0;
            const value = eff[key];
            const cost = statUpgradeCost(base);
            const maxed = base >= MAX_STAT;
            const canAfford = career.xp >= cost;
            return (
              <div key={key} className="border border-white/10 bg-white/[0.03] p-3 clip-corner">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="h-2.5 w-2.5 rounded-full" style={{ background: meta.color }} />
                      <span className="font-display text-xl font-extrabold uppercase leading-none">{meta.label}</span>
                      {gearPlus > 0 && <span className="chip bg-lime/15 text-lime !px-1.5 !py-0.5 !text-[10px]">+{gearPlus} gear</span>}
                    </div>
                    <p className="mt-1 text-xs leading-snug text-chalk/55">{meta.blurb}</p>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="font-display text-3xl font-black leading-none num" style={{ color: meta.color }}>
                      {value}
                    </div>
                    {gearPlus > 0 && <div className="text-[10px] font-bold text-chalk/45 num">base {base}</div>}
                  </div>
                </div>
                <div className="mt-2.5 meter h-2">
                  <span style={{ width: `${Math.min(100, (base / MAX_STAT) * 100)}%`, background: meta.color }} />
                </div>
                <div className="mt-2.5 flex items-center justify-between gap-2">
                  <span className="text-xs text-chalk/50">
                    {maxed ? 'Maxed out' : `Next level costs ${cost} XP`}
                  </span>
                  <button
                    type="button"
                    className="btn-cyan !px-3.5 !py-1.5 !text-xs"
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
        <div className="flex flex-col gap-3">
          {GEAR_SLOTS.map((slotDef) => {
            const current = tiers[slotDef.slot];
            const next = slotDef.tiers[current + 1];
            return (
              <div key={slotDef.slot} className="border border-white/10 bg-white/[0.03] p-3.5 clip-corner">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span className="grid h-9 w-9 place-items-center bg-white/10 clip-corner">
                      <Icon name={slotDef.slot === 'shoes' ? 'shoe' : 'shield'} className="h-4.5 w-4.5" />
                    </span>
                    <div>
                      <div className="label text-[9px]">{slotDef.label}</div>
                      <div className="font-display text-xl font-extrabold uppercase leading-none">{slotDef.tiers[current].name}</div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="flex gap-1">
                      {[0, 1, 2].map((i) => (
                        <span
                          key={i}
                          className={`h-2 w-7 rounded-sm ${i <= current ? 'bg-lime' : 'bg-ink-600'}`}
                          title={`Tier ${i + 1}`}
                        />
                      ))}
                    </div>
                    {next ? (
                      <button
                        type="button"
                        className="btn-cyan !px-3.5 !py-1.5 !text-xs"
                        disabled={career.money < next.cost}
                        onClick={() => onBuyGear(slotDef.slot)}
                      >
                        Buy {next.name} · {formatMoney(next.cost)}
                      </button>
                    ) : (
                      <span className="chip bg-lime/15 text-lime">Top tier</span>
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
                        className={`rounded-sm border p-2.5 ${
                          owned
                            ? 'border-lime/60 bg-lime/10'
                            : isNext
                              ? 'border-cyan/40 bg-cyan/[0.06]'
                              : 'border-white/10 bg-ink-950/40 opacity-70'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="flex items-center gap-1.5 text-sm font-bold">
                            <span className="h-3 w-3 rounded-full ring-1 ring-white/30" style={{ background: tier.swatch }} />
                            {tier.name}
                          </span>
                          {owned && <span className="text-[10px] font-black uppercase tracking-wider text-lime">Equipped</span>}
                        </div>
                        <div className="mt-1 text-[11px] leading-snug text-chalk/55">{tier.blurb}</div>
                        <div className="mt-1.5 text-[11px] font-bold text-cyan">{bonusText}</div>
                        {!owned && (
                          <div className="mt-1 text-[11px] text-chalk/45 num">{i === 0 ? 'Starter kit' : formatMoney(tier.cost)}</div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
          <p className="text-xs text-chalk/45">
            Better gear changes how your runner looks on the start line — singlets, split shorts, socks and super spikes.
          </p>
        </div>
      )}
    </ModalShell>
  );
}
