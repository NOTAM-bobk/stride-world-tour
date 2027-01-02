import { GameHeader } from './GameHeader';
import { Icon } from './Icon';
import { Flag } from './Flag';
import { AthleteViewer } from './AthleteViewer';
import { LifeActivities, LifeMeters, LifestyleShop } from './LifeScreen';
import { useGameStore } from '../store/useGameStore';
import { useUiStore, type TrainTab } from '../store/useUiStore';
import { audioEngine } from '../audio/AudioEngine';
import { STAT_KEYS, STAT_META } from '../simulation/racePhysics';
import { HOF_THRESHOLD, MAX_STAT, effectiveStats, hofSummary, promotionStatus, statUpgradeCost } from '../simulation/progress';
import { GEAR_SLOTS, gearBonus, getGearTiers } from '../data/gear';
import { EVENTS, EVENT_ORDER, FOCUS_DEFS } from '../data/events';
import { RANKS, RANK_ORDER } from '../data/ranks';
import { LIFE_ACTIVITIES, normalizeLife } from '../data/life';
import { countryName } from '../data/countries';
import { CELEBRATIONS, HAIR_STYLES, SKIN_TONES } from '../scenes/RunnerModel';
import { formatMoney, formatTime, formatXp, ordinal } from '../utils/format';
import type { StatKey } from '../types';

const NEWS_COLOR: Record<string, string> = {
  gold: '#FFD23F',
  good: '#C6FF3D',
  warn: '#FF3D5A',
  info: '#3BE8FF',
};

/** Full-screen training menu: pixel athlete card, XP attributes and cash gear. */
export function TrainScreen() {
  const career = useGameStore((s) => s.career);
  const upgradeStat = useGameStore((s) => s.upgradeStat);
  const buyGear = useGameStore((s) => s.buyGear);
  const toast = useUiStore((s) => s.showToast);
  const navigate = useUiStore((s) => s.navigate);
  const tab = useUiStore((s) => s.trainTab);
  const setTab = useUiStore((s) => s.setTrainTab);

  if (!career) return null;
  const eff = effectiveStats(career.stats, career.gear);
  const bonus = gearBonus(career.gear);
  const tiers = getGearTiers(career.gear);
  const { profile } = career;
  const rank = RANKS[career.rank];
  const focusDef = FOCUS_DEFS.find((f) => f.id === profile.focus) ?? FOCUS_DEFS[0];
  const hof = hofSummary(career);
  const hofPct = Math.min(100, Math.round((hof.score / HOF_THRESHOLD) * 100));
  const promo = promotionStatus(career);
  const life = normalizeLife(career.life);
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
    <div className="app-screen min-h-screen bg-ink-950">
      <GameHeader active="train" />
      <main className="app-main mx-auto max-w-6xl px-3 py-4 sm:px-5 sm:py-5 short:flex short:flex-col">
        <div className="flex flex-wrap items-center justify-between gap-3 short:shrink-0 short:gap-1.5">
          <div className="flex flex-wrap gap-2 short:gap-1">
            {(
              [
                { id: 'athlete', label: 'Athlete', icon: 'users' },
                { id: 'stats', label: 'Attributes', icon: 'bolt' },
                { id: 'gear', label: 'Gear Locker', icon: 'shoe' },
                { id: 'lifestyle', label: 'Lifestyle', icon: 'briefcase' },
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
          </div>
          <div className="flex gap-2 short:hidden">
            <div className="rounded-xl border-2 border-ink-700 bg-ink-850 px-3.5 py-2 shadow-[0_4px_0_rgba(3,2,18,0.5)] short:px-2.5 short:py-1">
              <div className="text-[10px] font-bold uppercase tracking-wide text-chalk/65 short:text-[9px]">XP available</div>
              <div className="font-display text-2xl leading-none text-cyan short:text-lg">{formatXp(career.xp)}</div>
            </div>
            <div className="rounded-xl border-2 border-ink-700 bg-ink-850 px-3.5 py-2 shadow-[0_4px_0_rgba(3,2,18,0.5)] short:px-2.5 short:py-1">
              <div className="text-[10px] font-bold uppercase tracking-wide text-chalk/65 short:text-[9px]">Cash</div>
              <div className="font-display text-2xl leading-none text-gold short:text-lg">{formatMoney(career.money)}</div>
            </div>
          </div>
        </div>

        {tab === 'athlete' && (
          <div className="rail rail-fill mt-4 grid gap-4 animate-rise-in sm:grid-cols-2 sm:items-start short:mt-2 short:min-h-0 short:flex-1">
            <div className="rail-flatten flex flex-col gap-4">
              <AthleteViewer profile={profile} gear={career.gear} />

              <section className="panel p-4 short:p-2.5">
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

              <section className="panel p-4 sm:p-5 short:p-2.5">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="h-display text-3xl">Current Rank</h2>
                  <span className="font-display text-2xl leading-none text-chalk/45">
                    {rank.index + 1}/{RANK_ORDER.length}
                  </span>
                </div>
                <div className="mt-2 font-display text-4xl leading-none" style={{ color: rank.color }}>
                  {rank.name}
                </div>
                <p className="mt-1.5 text-xs leading-snug text-chalk/60">{rank.blurb}</p>
                <div className="mt-3 flex flex-col gap-1.5">
                  {promo.checks.map((c) => (
                    <div
                      key={c.key}
                      className={`flex items-center gap-2 rounded-lg border-2 px-2.5 py-1.5 text-xs ${
                        c.done ? 'border-turf/50 bg-turf/10' : 'border-ink-700 bg-ink-900/60'
                      }`}
                    >
                      <span className={`grid h-5 w-5 shrink-0 place-items-center rounded-md ${c.done ? 'bg-lime text-ink-950' : 'bg-ink-700 text-chalk/60'}`}>
                        <Icon name={c.done ? 'check' : 'lock'} className="h-3 w-3" />
                      </span>
                      <span className="flex-1 text-chalk/75">{c.label}</span>
                      <span className={`font-display text-lg leading-none ${c.done ? 'text-lime' : 'text-chalk/60'}`}>{c.value}</span>
                    </div>
                  ))}
                  {promo.isMax && (
                    <div className="rounded-lg border-2 border-gold/50 bg-gold/10 px-2.5 py-2 text-xs font-semibold text-gold">
                      Top of the ladder. Chase medals and records now.
                    </div>
                  )}
                </div>
                {!promo.isMax && promo.nextRank && (
                  <div className="mt-2.5 flex items-center justify-between gap-2 text-xs text-chalk/55">
                    <span>
                      Next: <span className="font-bold text-chalk/85">{RANKS[promo.nextRank].name}</span>
                    </span>
                    <span>{promo.eligible ? 'Criteria met' : `${promo.checks.filter((c) => c.done).length}/${promo.checks.length} checks`}</span>
                  </div>
                )}
                <button
                  type="button"
                  onClick={() => navigate('ranks')}
                  className="mt-3 flex w-full items-center justify-between gap-2 rounded-lg border-2 border-ink-700 bg-ink-900 px-3 py-2 text-xs font-bold uppercase tracking-wide text-gold transition-colors hover:border-gold/60 hover:bg-gold/10"
                >
                  <span className="flex items-center gap-1.5">
                    <Icon name="trend" className="h-3.5 w-3.5" /> View rank timeline
                  </span>
                  <span aria-hidden="true">→</span>
                </button>
              </section>

              <section className="panel p-4 sm:p-5 short:p-2.5">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="h-display text-3xl">Life</h2>
                  <button
                    type="button"
                    className="font-pixel text-sm font-bold uppercase tracking-wide text-gold hover:text-chalk"
                    onClick={() => setTab('lifestyle')}
                    data-testid="open-lifestyle-tab"
                  >
                    Open Lifestyle →
                  </button>
                </div>
                <div className="mt-3 grid grid-cols-2 gap-3">
                  <div>
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="flex items-center gap-1 text-[11px] font-bold uppercase tracking-wide text-chalk/65">
                        <Icon name="heart" className="h-3.5 w-3.5 text-berry" /> Happiness
                      </span>
                      <span className="font-display text-2xl leading-none text-berry">{Math.round(life.happiness)}</span>
                    </div>
                    <div className="meter mt-1 h-2.5">
                      <span style={{ width: `${life.happiness}%`, background: '#FF5C8A' }} />
                    </div>
                  </div>
                  <div>
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="flex items-center gap-1 text-[11px] font-bold uppercase tracking-wide text-chalk/65">
                        <Icon name="star" className="h-3.5 w-3.5 text-cyan" /> Fame
                      </span>
                      <span className="font-display text-2xl leading-none text-cyan">{Math.round(life.fame)}</span>
                    </div>
                    <div className="meter mt-1 h-2.5">
                      <span style={{ width: `${life.fame}%`, background: '#3BE8FF' }} />
                    </div>
                  </div>
                </div>
                <p className="mt-2 text-xs text-chalk/60">
                  {life.owned.length} lifestyle item{life.owned.length === 1 ? '' : 's'} owned ·{' '}
                  {LIFE_ACTIVITIES.filter((a) => !life.usedThisWeek.includes(a.id)).length} of {LIFE_ACTIVITIES.length} activities left this week.
                </p>
              </section>

              <section className="panel p-4 sm:p-5 short:p-2.5">
                <h2 className="h-display text-3xl">Tour Wire</h2>
                <div className="mt-3 flex flex-col gap-2.5">
                  {career.news.length === 0 ? (
                    <p className="text-sm text-chalk/60">No news yet. Race or advance the week to hear what the tour is saying.</p>
                  ) : (
                    career.news.slice(0, 5).map((n) => (
                      <div key={n.id} className="border-l-4 pl-2.5" style={{ borderColor: NEWS_COLOR[n.tone] ?? NEWS_COLOR.info }}>
                        <p className="text-sm leading-snug text-chalk/75">{n.text}</p>
                        <div className="mt-0.5 text-[10px] font-bold uppercase tracking-wide text-chalk/60">
                          Year {n.year} · Week {n.week}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </section>
            </div>

            <div className="rail-flatten flex flex-col gap-4">
              <section className="panel p-4 sm:p-5 short:p-2.5">
                <div className="flex flex-wrap items-end justify-between gap-2">
                  <div>
                    <h2 className="h-display text-3xl">Runner Stats</h2>
                    {totalGearBonus > 0 && <p className="text-xs text-chalk/60">Includes +{totalGearBonus} from gear.</p>}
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

              <section className="panel p-4 sm:p-5 short:p-2.5">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="h-display text-3xl">Hall of Fame Case</h2>
                  <span className="num text-sm font-bold text-chalk/80">
                    {hof.score}/{HOF_THRESHOLD}
                  </span>
                </div>
                <div className="meter mt-2 h-2.5">
                  <span className={hof.inducted ? 'bg-gold' : 'bg-cyan'} style={{ width: `${hofPct}%` }} />
                </div>
                <div className="mt-3 grid grid-cols-3 gap-2 text-center">
                  <div className="rounded-lg border-2 border-ink-700 bg-ink-900 py-1.5">
                    <div className="font-display text-2xl leading-none">{career.seasonRaces}</div>
                    <div className="text-[10px] font-bold uppercase tracking-wide text-chalk/60">Races</div>
                  </div>
                  <div className="rounded-lg border-2 border-ink-700 bg-ink-900 py-1.5">
                    <div className="font-display text-2xl leading-none text-gold">{career.seasonWins}</div>
                    <div className="text-[10px] font-bold uppercase tracking-wide text-chalk/60">Wins</div>
                  </div>
                  <div className="rounded-lg border-2 border-ink-700 bg-ink-900 py-1.5">
                    <div className="font-display text-2xl leading-none">{career.seasonPodiums}</div>
                    <div className="text-[10px] font-bold uppercase tracking-wide text-chalk/60">Podiums</div>
                  </div>
                </div>
                <div className="mt-2 text-xs text-chalk/65">
                  Season {career.year} · {formatXp(career.xp)} career XP · {ordinal(career.bestRankIndex + 1)} rank peak
                </div>
              </section>

              <section className="panel p-4 sm:p-5 short:p-2.5">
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

              <section className="panel p-4 sm:p-5 short:p-2.5">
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
          <div className="stagger mt-4 grid gap-3 animate-rise-in sm:grid-cols-2 short:mt-2 short:grid-cols-3 short:gap-1.5">
            {STAT_KEYS.map((key) => {
              const meta = STAT_META[key];
              const base = career.stats[key];
              const gearPlus = bonus[key] ?? 0;
              const value = eff[key];
              const cost = statUpgradeCost(base);
              const maxed = base >= MAX_STAT;
              const canAfford = career.xp >= cost;
              return (
                <div key={key} className="lift rounded-xl border-2 border-ink-700 bg-ink-850 p-3.5 shadow-[0_4px_0_rgba(3,2,18,0.5)] short:p-2 short:shadow-[0_2px_0_rgba(3,2,18,0.5)]" title={meta.blurb}>
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="h-3 w-3 shrink-0 rounded-sm" style={{ background: meta.color }} />
                        <span className="font-display text-2xl leading-none tracking-wide short:text-base">{meta.label}</span>
                        {gearPlus > 0 && (
                          <span className="rounded bg-lime/15 px-1.5 py-0.5 text-[10px] font-bold text-lime">+{gearPlus} gear</span>
                        )}
                      </div>
                      <p className="mt-1 text-xs leading-snug text-chalk/60 short:hidden">{meta.blurb}</p>
                    </div>
                    <div className="shrink-0 text-right">
                      <div className="font-display text-4xl leading-none short:text-2xl" style={{ color: meta.color }}>{value}</div>
                      {gearPlus > 0 && <div className="text-[10px] font-bold text-chalk/60">base {base}</div>}
                    </div>
                  </div>
                  <div className="meter mt-2.5 h-2.5 short:mt-1 short:h-1.5">
                    <span style={{ width: `${Math.min(100, (base / MAX_STAT) * 100)}%`, background: meta.color }} />
                  </div>
                  <div className="mt-2.5 flex items-center justify-between gap-2 short:mt-1.5 short:flex-col short:items-stretch short:gap-1">
                    <span className="text-xs text-chalk/60 short:hidden">{maxed ? 'Maxed out' : `Next level costs ${cost} XP`}</span>
                    <button
                      type="button"
                      className="btn-cyan !px-3.5 !py-2 !text-xs short:!px-2 short:!py-1.5 short:!text-[10px]"
                      disabled={maxed || !canAfford}
                      onClick={() => onUpgrade(key)}
                    >
                      <Icon name="arrowUp" className="h-3.5 w-3.5" /> {maxed ? 'MAX' : `Upgrade · ${cost} XP`}
                    </button>
                  </div>
                </div>
              );
            })}
            <p className="text-xs text-chalk/65 sm:col-span-2 short:col-span-3 short:text-[10px]">
              XP comes from races and training. Each level costs more XP than the last, so pick your upgrades with care.
              Some weekly sessions also add +1 to a stat.
            </p>
          </div>
        )}

        {tab === 'gear' && (
          <div className="rail rail-fill rail-wide mt-4 flex flex-col gap-3 animate-rise-in short:mt-2 short:min-h-0 short:flex-1">
            {GEAR_SLOTS.map((slotDef) => {
              const current = tiers[slotDef.slot];
              const next = slotDef.tiers[current + 1];
              return (
                <div key={slotDef.slot} className="rounded-xl border-2 border-ink-700 bg-ink-850 p-4 shadow-[0_4px_0_rgba(3,2,18,0.5)] short:p-2 short:shadow-none">
                  <div className="flex flex-wrap items-center justify-between gap-3 short:gap-1.5">
                    <div className="flex min-w-0 items-center gap-3 short:gap-2">
                      <span className="grid h-11 w-11 short:h-7 short:w-7 shrink-0 place-items-center rounded-lg border-2 border-ink-600 bg-ink-900">
                        <Icon
                          name={slotDef.slot === 'shoes' ? 'shoe' : slotDef.slot === 'nutrition' ? 'apple' : 'shield'}
                          className="h-5 w-5 text-chalk/80"
                        />
                      </span>
                      <div className="min-w-0">
                        <div className="text-[10px] font-bold uppercase tracking-wide text-chalk/60">{slotDef.label}</div>
                        <div className="break-words font-display text-xl leading-tight tracking-wide sm:text-2xl short:text-base">
                          {slotDef.tiers[current].name}
                        </div>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-3 short:w-full short:justify-between short:gap-1.5">
                      <div className="flex gap-1" aria-label={`Tier ${current + 1} of ${slotDef.tiers.length}`}>
                        {slotDef.tiers.map((_, i) => (
                          <span key={i} className={`h-2.5 w-5 rounded-sm sm:w-7 short:h-1.5 short:w-3 ${i <= current ? 'bg-lime' : 'bg-ink-700'}`} />
                        ))}
                      </div>
                      {next ? (
                        <button
                          type="button"
                          className="btn-cyan !px-3.5 !py-2 !text-xs short:!px-2 short:!py-1 short:!text-[10px]"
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
                  <div className="stagger mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3 short:mt-1.5 short:grid-cols-1 short:gap-1">
                    {slotDef.tiers.map((tier, i) => {
                      const owned = i === current;
                      const isNext = i === current + 1;
                      const bonusText = (Object.keys(tier.bonus) as StatKey[])
                        .map((k) => `${STAT_META[k].short} +${tier.bonus[k]}`)
                        .join(' · ');
                      return (
                        <div
                          key={tier.id}
                          className={`rounded-lg border-2 p-2.5 short:px-2 short:py-1 ${
                            owned
                              ? 'border-lime/60 bg-lime/10'
                              : isNext
                                ? 'border-cyan/50 bg-cyan/[0.06]'
                                : 'border-ink-700 bg-ink-900/50 opacity-70'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="flex items-center gap-1.5 text-sm font-bold short:text-[11px]">
                              <span className="h-3 w-3 rounded-full ring-1 ring-white/30" style={{ background: tier.swatch }} />
                              {tier.name}
                            </span>
                            {owned && <span className="text-[10px] font-bold uppercase tracking-wide text-lime">Equipped</span>}
                          </div>
                          <div className="mt-1 text-xs leading-snug text-chalk/60 short:hidden">{tier.blurb}</div>
                          <div className="mt-1.5 text-xs font-bold text-cyan short:mt-0 short:inline short:text-[9px]">{bonusText}</div>
                          {!owned && <div className="mt-1 text-xs text-chalk/65 short:ml-2 short:mt-0 short:inline short:text-[9px]">{i === 0 ? 'Starter kit' : formatMoney(tier.cost)}</div>}
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {tab === 'lifestyle' && (
          <div className="mt-4 flex flex-col gap-3 animate-rise-in short:mt-2 short:gap-1.5" data-testid="lifestyle-tab">
            <section className="panel p-4 sm:p-5 short:p-2.5">
              <h2 className="h-display text-3xl sm:text-4xl short:hidden">Life Off the Track</h2>
              <div className="mt-3 short:mt-0">
                <LifeMeters />
              </div>
            </section>
            <section className="panel p-4 sm:p-5 short:p-2.5">
              <div className="flex flex-wrap items-end justify-between gap-2">
                <div>
                  <h2 className="h-display text-3xl sm:text-4xl short:text-sm">Life Activities</h2>
                  <p className="text-sm text-chalk/60 short:hidden">Things to do outside training. Each one can be done once per week.</p>
                </div>
              </div>
              <div className="mt-3 short:mt-1">
                <LifeActivities rows={1} />
              </div>
            </section>
            <section className="panel p-4 sm:p-5 short:p-2.5">
              <div>
                <h2 className="h-display text-3xl sm:text-4xl short:text-sm">Lifestyle Shop</h2>
                <p className="text-sm text-chalk/60 short:hidden">One-time buys that give perks for the rest of your career.</p>
              </div>
              <div className="mt-3 short:mt-1">
                <LifestyleShop rows={1} />
              </div>
            </section>
          </div>
        )}
      </main>
    </div>
  );
}
