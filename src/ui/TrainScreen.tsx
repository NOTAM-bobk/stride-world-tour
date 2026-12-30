import { useState } from 'react';
import { GameHeader } from './GameHeader';
import { Icon } from './Icon';
import { Flag } from './Flag';
import { AthleteViewer } from './AthleteViewer';
import { useGameStore } from '../store/useGameStore';
import { useUiStore } from '../store/useUiStore';
import { audioEngine } from '../audio/AudioEngine';
import { STAT_KEYS, STAT_META } from '../simulation/racePhysics';
import { HOF_THRESHOLD, MAX_STAT, effectiveStats, hofSummary, statUpgradeCost } from '../simulation/progress';
import { GEAR_SLOTS, gearBonus, getGearTiers } from '../data/gear';
import { EVENTS, EVENT_ORDER, FOCUS_DEFS } from '../data/events';
import { RANKS } from '../data/ranks';
import { countryName } from '../data/countries';
import { CELEBRATIONS, HAIR_STYLES, SKIN_TONES } from '../scenes/RunnerModel';
import { formatMoney, formatTime, formatXp } from '../utils/format';
import type { StatKey } from '../types';

type TrainTab = 'athlete' | 'stats' | 'gear';

/** Full-screen training menu: 3D athlete card, XP attributes and cash gear. */
export function TrainScreen() {
  const career = useGameStore((s) => s.career);
  const upgradeStat = useGameStore((s) => s.upgradeStat);
  const buyGear = useGameStore((s) => s.buyGear);
  const toast = useUiStore((s) => s.showToast);
  const [tab, setTab] = useState<TrainTab>('athlete');

  if (!career) return null;
  const eff = effectiveStats(career.stats, career.gear);
  const bonus = gearBonus(career.gear);
  const tiers = getGearTiers(career.gear);
  const { profile } = career;
  const rank = RANKS[career.rank];
  const focusDef = FOCUS_DEFS.find((f) => f.id === profile.focus) ?? FOCUS_DEFS[0];
  const hof = hofSummary(career);
  const hairName = HAIR_STYLES.find((h) => h.id === profile.hairStyle)?.name ?? profile.hairStyle;
  const celName = CELEBRATIONS.find((c) => c.id === profile.celebration)?.name ?? profile.celebration;
  const prs = EVENT_ORDER.filter((id) => typeof career.prs[id] === 'number');
  const totalGearBonus = (Object.keys(bonus) as StatKey[]).reduce((s, k) => s + (bonus[k] ?? 0), 0);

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
            <div className="font-pixel text-sm font-bold uppercase tracking-wide text-gold">Athlete</div>
            <h1 className="h-display text-4xl sm:text-5xl">Athlete</h1>
            <p className="mt-1 text-sm text-chalk/60">Your athlete, career stats, attributes and kit locker in one place.</p>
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

        <div className="mt-4 flex flex-wrap gap-2">
          {(
            [
              { id: 'athlete', label: 'Athlete', icon: 'users' },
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

        {tab === 'athlete' && (
          <div className="mt-4 grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:items-start">
            <div className="flex flex-col gap-4">
              <AthleteViewer profile={profile} gear={career.gear} />

              <section className="panel p-4">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-display text-2xl leading-none tracking-wide">{profile.name}</span>
                  <span className="rounded-md px-2 py-0.5 font-pixel text-xs font-bold uppercase tracking-wide text-ink-950" style={{ background: rank.color }}>
                    {rank.name}
                  </span>
                  <span className="chip bg-white/10 text-chalk/75">Age {career.age}</span>
                </div>
                <div className="mt-2 flex items-center gap-2 text-sm text-chalk/65">
                  <Flag code={profile.countryCode} className="h-4 w-6" />
                  <span>{countryName(profile.countryCode)}</span>
                  <span className="text-chalk/35">·</span>
                  <span>{profile.division === 'MALE' ? "Men's Tour" : "Women's Tour"}</span>
                  <span className="text-chalk/35">·</span>
                  <span>Bib #{profile.bibNumber}</span>
                </div>
                <dl className="mt-3 grid grid-cols-2 gap-2 text-xs">
                  {[
                    ['Focus', focusDef.name, focusDef.color],
                    ['School / club', profile.school, undefined],
                    ['Hair', hairName, undefined],
                    ['Build', ['Lean', 'Athletic', 'Powerful'][Math.round(profile.build)] ?? 'Athletic', undefined],
                    ['Height', ['Compact', 'Average', 'Tall'][Math.round(profile.height)] ?? 'Average', undefined],
                    ['Celebration', celName, undefined],
                    ['Skin tone', `Tone ${Math.min(SKIN_TONES.length, Math.max(1, profile.skinTone + 1))}`, undefined],
                    ['Season', `Year ${career.year} · Week ${career.week}`, undefined],
                  ].map(([label, value, color]) => (
                    <div key={String(label)} className="rounded-lg border-2 border-ink-700 bg-ink-900 px-2.5 py-2">
                      <dt className="text-[10px] font-bold uppercase tracking-wide text-chalk/60">{label}</dt>
                      <dd className="mt-0.5 truncate font-bold text-chalk/90" style={color ? { color: String(color) } : undefined}>
                        {value}
                      </dd>
                    </div>
                  ))}
                </dl>
              </section>
            </div>

            <div className="flex flex-col gap-4">
              <section className="panel p-4 sm:p-5">
                <div className="flex flex-wrap items-end justify-between gap-2">
                  <div>
                    <h2 className="h-display text-3xl">Attributes</h2>
                    <p className="text-xs text-chalk/60">
                      Race-ready stats{totalGearBonus > 0 ? ` (includes +${totalGearBonus} from gear)` : ''}.
                    </p>
                  </div>
                  <button
                    type="button"
                    className="font-pixel text-sm font-bold uppercase tracking-wide text-gold hover:text-chalk"
                    onClick={() => setTab('stats')}
                  >
                    Upgrade stats →
                  </button>
                </div>
                <div className="mt-3 flex flex-col gap-2">
                  {STAT_KEYS.map((k) => {
                    const meta = STAT_META[k];
                    const gearPlus = bonus[k] ?? 0;
                    return (
                      <div key={k}>
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="flex items-center gap-1.5 font-bold">
                            <span className="h-2.5 w-2.5 rounded-sm" style={{ background: meta.color }} />
                            {meta.label}
                            {gearPlus > 0 && <span className="rounded bg-lime/15 px-1.5 py-0.5 text-[10px] font-bold text-lime">+{gearPlus} gear</span>}
                          </span>
                          <span className="font-display text-2xl leading-none" style={{ color: meta.color }}>
                            {eff[k]}
                            {gearPlus > 0 && <span className="ml-1 text-sm text-chalk/55">({career.stats[k]})</span>}
                          </span>
                        </div>
                        <div className="meter mt-1 h-2.5">
                          <span style={{ width: `${Math.min(100, (eff[k] / MAX_STAT) * 100)}%`, background: meta.color }} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>

              <section className="panel p-4 sm:p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="h-display text-3xl">Career Stats</h2>
                  <button
                    type="button"
                    className="font-pixel text-sm font-bold uppercase tracking-wide text-gold hover:text-chalk"
                    onClick={() => useUiStore.getState().navigate('stats')}
                  >
                    Full stats page →
                  </button>
                </div>
                <div className="mt-3 grid grid-cols-2 gap-2 text-center sm:grid-cols-4">
                  {[
                    ['Races', career.careerRaces, 'text-chalk'],
                    ['Wins', career.careerWins, 'text-gold'],
                    ['Podiums', career.careerPodiums, 'text-flame-400'],
                    ['HoF', `${hof.score}/${HOF_THRESHOLD}`, 'text-cyan'],
                  ].map(([label, value, color]) => (
                    <div key={String(label)} className="rounded-lg border-2 border-ink-700 bg-ink-900 py-2">
                      <div className={`font-display text-2xl leading-none ${color}`}>{value}</div>
                      <div className="mt-0.5 text-[10px] font-bold uppercase tracking-wide text-chalk/60">{label}</div>
                    </div>
                  ))}
                </div>
                <div className="mt-3 flex flex-wrap gap-1.5 text-[11px] font-bold">
                  <span className="chip bg-gold/20 text-gold">Olympic {career.olympicMedals.gold}G {career.olympicMedals.silver}S {career.olympicMedals.bronze}B</span>
                  <span className="chip bg-white/10 text-chalk/75">World {career.worldMedals.gold}G {career.worldMedals.silver}S {career.worldMedals.bronze}B</span>
                  <span className="chip bg-cyan/15 text-cyan">{career.worldRecords} world record{career.worldRecords === 1 ? '' : 's'}</span>
                  <span className="chip bg-white/10 text-chalk/75">{career.nationalTitles} national title{career.nationalTitles === 1 ? '' : 's'}</span>
                </div>

                <div className="mt-4 border-t-2 border-ink-800 pt-3">
                  <div className="text-[11px] font-bold uppercase tracking-wide text-chalk/60">Personal records</div>
                  {prs.length === 0 ? (
                    <p className="mt-1 text-xs text-chalk/60">No PRs yet. Run your first meet to set a mark.</p>
                  ) : (
                    <div className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1.5">
                      {prs.map((id) => (
                        <div key={id} className="flex items-center justify-between gap-2 text-xs">
                          <span className="truncate text-chalk/60">{EVENTS[id].shortName}</span>
                          <span className="num font-bold text-chalk/90">{formatTime(career.prs[id] as number)}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </section>

              <section className="panel p-4 sm:p-5">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="h-display text-3xl">Kit On Show</h2>
                  <button
                    type="button"
                    className="font-pixel text-sm font-bold uppercase tracking-wide text-gold hover:text-chalk"
                    onClick={() => setTab('gear')}
                  >
                    Open gear locker →
                  </button>
                </div>
                <div className="mt-3 grid grid-cols-2 gap-2">
                  {GEAR_SLOTS.map((slotDef) => {
                    const current = tiers[slotDef.slot];
                    const tier = slotDef.tiers[current];
                    return (
                      <div key={slotDef.slot} className="flex items-center gap-2 rounded-lg border-2 border-ink-700 bg-ink-900 px-2.5 py-2">
                        <span className="h-3 w-3 shrink-0 rounded-full ring-1 ring-white/30" style={{ background: tier.swatch }} />
                        <span className="min-w-0">
                          <span className="block text-[10px] font-bold uppercase tracking-wide text-chalk/60">{slotDef.label}</span>
                          <span className="block truncate text-sm font-bold">{tier.name}</span>
                        </span>
                      </div>
                    );
                  })}
                </div>
              </section>
            </div>
          </div>
        )}

        {tab === 'stats' && (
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
                      <p className="mt-1 text-xs leading-snug text-chalk/60">{meta.blurb}</p>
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
                    <span className="text-xs text-chalk/60">{maxed ? 'Maxed out' : `Next level costs ${cost} XP`}</span>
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
            <p className="text-xs text-chalk/65 sm:col-span-2">
              XP comes from races and weekly training. Some weekly sessions (Weight Room, Altitude Camp, Yoga, Mind Coach) also add +1 to a stat.
            </p>
          </div>
        )}

        {tab === 'gear' && (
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
                          <div className="mt-1 text-xs leading-snug text-chalk/60">{tier.blurb}</div>
                          <div className="mt-1.5 text-xs font-bold text-cyan">{bonusText}</div>
                          {!owned && <div className="mt-1 text-xs text-chalk/65">{i === 0 ? 'Starter kit' : formatMoney(tier.cost)}</div>}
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
