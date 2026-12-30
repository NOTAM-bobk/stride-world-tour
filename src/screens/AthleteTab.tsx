import { useState } from 'react'
import {
  Award,
  Check,
  Coins,
  Medal,
  Plus,
  RotateCcw,
  Star,
  Target,
  TrendingUp,
  Trophy,
} from 'lucide-react'
import {
  ALL_COUNTRY_BY_CODE,
  GEAR_COSTS,
  GEAR_INFO,
  GEAR_ORDER,
  SPECIALTIES,
  STAT_META,
} from '../data/countries'
import { ALL_EVENT_IDS, EVENTS } from '../data/events'
import { RANKS, nextRank } from '../data/ranks'
import { athleteOverall, useGameStore } from '../store/useGameStore'
import type { AthleteState, GearSlot, RankId, StatKey } from '../types'
import { formatMoney, formatTime, ordinal } from '../utils/format'
import { effectiveStats, promotionProgress, statUpgradeCost } from '../utils/game'

interface AthleteTabProps {
  athlete: AthleteState
}

const STAT_ORDER: StatKey[] = [
  'topSpeed',
  'acceleration',
  'stamina',
  'form',
  'kick',
  'jump',
  'recovery',
]

const GEAR_FOR_STAT: Partial<Record<StatKey, GearSlot>> = {
  topSpeed: 'shoes',
  form: 'jersey',
  kick: 'socks',
  stamina: 'shorts',
}

const HOF_TARGET = 100

function hofLabel(score: number): string {
  if (score >= HOF_TARGET) return 'Hall of Fame ready'
  if (score >= 60) return 'Hall of Fame candidate'
  if (score >= 30) return 'Contender'
  if (score >= 10) return 'Building a resume'
  return 'Rookie season'
}

function rankProgressLabel(up: RankId | null, points: number, promoteAt: number): string {
  if (!up) return 'Top tier reached. Every medal now builds your Hall of Fame case.'
  return `${promoteAt - Math.min(points, promoteAt)} rank points to ${RANKS[up].name}.`
}

export function AthleteTab({ athlete }: AthleteTabProps) {
  const upgradeStat = useGameStore((state) => state.upgradeStat)
  const upgradeGear = useGameStore((state) => state.upgradeGear)
  const resetCareer = useGameStore((state) => state.resetCareer)
  const [notice, setNotice] = useState<{ kind: 'stat' | 'gear'; text: string } | null>(null)
  const [confirmReset, setConfirmReset] = useState(false)

  const country = ALL_COUNTRY_BY_CODE[athlete.countryCode] ?? {
    code: athlete.countryCode,
    name: athlete.countryCode,
    flag: '🏳️',
  }
  const rank = RANKS[athlete.rank]
  const up = nextRank(athlete.rank)
  const specialtyInfo = SPECIALTIES.find((item) => item.id === athlete.specialty) ?? SPECIALTIES[0]
  const effStats = effectiveStats(athlete.stats, athlete.gear)
  const overall = athleteOverall(athlete)
  const promoPct = Math.round(promotionProgress(athlete.rank, athlete.rankPoints) * 100)
  const { races, wins, podiums, officialRaces, quickRaces, bestPlace } = athlete.career
  const winRate = races > 0 ? Math.round((wins / races) * 100) : 0
  const podiumRate = races > 0 ? Math.round((podiums / races) * 100) : 0
  const medalTotal = athlete.medals.gold + athlete.medals.silver + athlete.medals.bronze
  const prCount = ALL_EVENT_IDS.filter((id) => athlete.prs[id] !== undefined).length
  const hofPct = Math.min(100, Math.round((athlete.hallOfFameScore / HOF_TARGET) * 100))
  const recentResults = athlete.results.slice(0, 6)

  const handleStatUpgrade = (key: StatKey) => {
    const label = STAT_META[key].label
    const current = athlete.stats[key]
    const cost = statUpgradeCost(current)
    const ok = upgradeStat(key)
    if (ok) {
      setNotice({ kind: 'stat', text: `${label} raised to ${Math.min(99, current + 2)}. −${cost} XP.` })
    } else {
      setNotice({
        kind: 'stat',
        text:
          current >= 99
            ? `${label} is already maxed at 99.`
            : `Not enough XP for ${label}. You need ${Math.max(0, cost - athlete.xp)} more XP.`,
      })
    }
  }

  const handleGearUpgrade = (slot: GearSlot) => {
    const info = GEAR_INFO[slot]
    const level = athlete.gear[slot]
    const cost = level >= 4 ? 0 : GEAR_COSTS[level]
    const ok = upgradeGear(slot)
    if (ok) {
      setNotice({
        kind: 'gear',
        text: `${info.name} upgraded to ${info.tiers[level]}. ${STAT_META[info.stat].label} +2. −${formatMoney(cost)}.`,
      })
    } else if (level >= 4) {
      setNotice({ kind: 'gear', text: `${info.name} is already at the top tier.` })
    } else {
      setNotice({
        kind: 'gear',
        text: `Not enough cash for ${info.name}. You need ${formatMoney(Math.max(0, cost - athlete.money))} more.`,
      })
    }
  }

  return (
    <div className="page athlete-page">
      <section className="profile-band" aria-labelledby="athlete-name">
        <div className="profile-jersey" style={{ backgroundColor: athlete.colors.primary }}>
          <div className="profile-jersey__top">
            <span>{country.flag} {country.code}</span>
            <span>{rank.shortName}</span>
          </div>
          <div className="profile-jersey__bib" aria-hidden="true">
            <span>01</span>
            <small>World Tour</small>
          </div>
          <div className="profile-jersey__name">
            <strong>{athlete.name}</strong>
            <span>{athlete.team}</span>
          </div>
          <div className="profile-jersey__stripe" style={{ backgroundColor: athlete.colors.secondary }}>
            <span>{athlete.division === 'women' ? 'Women’s field' : 'Men’s field'}</span>
            <span>{country.name}</span>
          </div>
        </div>

        <div className="profile-main">
          <p className="meta-line">
            <span className="mode-dot is-official" aria-hidden="true" />
            Athlete · Career record
          </p>
          <div className="profile-title">
            <div>
              <h1 id="athlete-name">{athlete.name}</h1>
              <p>{athlete.team} · {specialtyInfo.name} specialist · Age {athlete.age}</p>
            </div>
            <div className="ovr-badge" aria-label={`Overall rating ${overall}`}>
              <span>OVR</span>
              <strong>{overall}</strong>
            </div>
          </div>

          <div className="profile-tags">
            <span className="rank-badge" style={{ borderColor: rank.color }}>
              <i style={{ backgroundColor: rank.color }} aria-hidden="true" />
              {rank.name}
            </span>
            <span className="soft-chip">Year {athlete.year} · Week {athlete.week}</span>
            <span className="soft-chip">{athlete.division === 'women' ? 'Women’s field' : 'Men’s field'}</span>
          </div>

          <div className="profile-keystats" aria-label="Career highlights">
            <div className="key-stat">
              <span>Races</span>
              <strong>{races}</strong>
              <small>{officialRaces} official · {quickRaces} quick</small>
            </div>
            <div className="key-stat">
              <span>Wins</span>
              <strong>{wins}</strong>
              <small>{winRate}% win rate</small>
            </div>
            <div className="key-stat">
              <span>Podiums</span>
              <strong>{podiums}</strong>
              <small>{podiumRate}% of races</small>
            </div>
            <div className="key-stat">
              <span>Personal bests</span>
              <strong>{prCount}</strong>
              <small>of {ALL_EVENT_IDS.length} events</small>
            </div>
            <div className="key-stat">
              <span>Medals</span>
              <strong>{medalTotal}</strong>
              <small>{athlete.medals.gold}G · {athlete.medals.silver}S · {athlete.medals.bronze}B</small>
            </div>
            <div className="key-stat">
              <span>Hall of Fame</span>
              <strong>{athlete.hallOfFameScore}</strong>
              <small>of {HOF_TARGET} score</small>
            </div>
          </div>
        </div>
      </section>

      {notice && (
        <p className="inline-note athlete-notice" role="status">
          <Check size={16} aria-hidden="true" />
          {notice.text}
        </p>
      )}

      <div className="athlete-grid">
        <section className="panel attributes-panel" aria-labelledby="attributes-title">
          <header className="panel-head">
            <div>
              <p className="meta-line">Core attributes</p>
              <h2 id="attributes-title">Seven ways to get faster</h2>
            </div>
            <span className="panel-tag"><Star size={14} aria-hidden="true" />{athlete.xp.toLocaleString('en-US')} XP</span>
          </header>
          <p className="panel-note">
            Spend XP to add +2 to any attribute. Kit bonuses add on top and do not change the XP cost. Raise attributes here to race faster.
          </p>
          <ul className="attribute-list">
            {STAT_ORDER.map((key) => {
              const label = STAT_META[key].label
              const base = athlete.stats[key]
              const gearSlot = GEAR_FOR_STAT[key]
              const gearBonus = gearSlot ? (athlete.gear[gearSlot] - 1) * 2 : 0
              const effective = effStats[key]
              const cost = statUpgradeCost(base)
              const maxed = base >= 99
              const canAfford = athlete.xp >= cost
              return (
                <li key={key} className="attribute-row">
                  <div className="attribute-row__head">
                    <div>
                      <strong>{label}</strong>
                      <small>{STAT_META[key].blurb}</small>
                    </div>
                    <div className="attribute-row__value">
                      <strong>{effective}</strong>
                      {gearBonus > 0 && <small>+{gearBonus} kit</small>}
                    </div>
                  </div>
                  <div className="attribute-row__control">
                    <div className="meter-track">
                      <div className="meter-fill meter-attr" style={{ width: `${effective}%` }} />
                    </div>
                    <button
                      type="button"
                      className="upgrade-btn"
                      onClick={() => handleStatUpgrade(key)}
                      disabled={maxed || !canAfford}
                      title={
                        maxed
                          ? `${label} is maxed.`
                          : canAfford
                            ? `Add +2 to ${label} for ${cost} XP`
                            : `Need ${cost - athlete.xp} more XP for ${label}`
                      }
                    >
                      {maxed ? 'MAX' : <><Plus size={14} aria-hidden="true" />+2 · {cost} XP</>}
                    </button>
                  </div>
                </li>
              )
            })}
          </ul>
        </section>

        <section className="panel career-panel" aria-labelledby="career-title">
          <header className="panel-head">
            <div>
              <p className="meta-line">Career stats</p>
              <h2 id="career-title">The record so far</h2>
            </div>
            <span className="panel-tag panel-tag--quiet">All races</span>
          </header>

          <dl className="career-stats">
            <div>
              <dt>Official meets</dt>
              <dd>{officialRaces}</dd>
            </div>
            <div>
              <dt>Quick races</dt>
              <dd>{quickRaces}</dd>
            </div>
            <div>
              <dt>Wins</dt>
              <dd>{wins}</dd>
            </div>
            <div>
              <dt>Podium finishes</dt>
              <dd>{podiums}</dd>
            </div>
            <div>
              <dt>Win rate</dt>
              <dd>{winRate}%</dd>
            </div>
            <div>
              <dt>Podium rate</dt>
              <dd>{podiumRate}%</dd>
            </div>
            <div>
              <dt>Best finish</dt>
              <dd>{bestPlace === null ? '—' : ordinal(bestPlace)}</dd>
            </div>
            <div>
              <dt>Cash on hand</dt>
              <dd>{formatMoney(athlete.money)}</dd>
            </div>
          </dl>

          <div className="career-block">
            <div className="career-block__head">
              <span><TrendingUp size={15} aria-hidden="true" />Rank progress</span>
              <strong style={{ color: rank.color }}>{rank.name}</strong>
            </div>
            <div className="meter-head">
              <span>{up ? `Next: ${RANKS[up].name}` : 'Top tier'}</span>
              <span>{up ? `${athlete.rankPoints} / ${rank.promoteAt} pts` : `${athlete.rankPoints} pts`}</span>
            </div>
            <div className="meter-track">
              <div className="meter-fill meter-rank" style={{ width: `${promoPct}%`, backgroundColor: rank.color }} />
            </div>
            <p className="career-block__note">{rankProgressLabel(up, athlete.rankPoints, rank.promoteAt)}</p>
          </div>

          <div className="career-block">
            <div className="career-block__head">
              <span><Medal size={15} aria-hidden="true" />Medal cabinet</span>
              <small>{medalTotal} total</small>
            </div>
            <div className="medal-row">
              <div className="medal-item medal-gold">
                <span className="medal-dot" aria-hidden="true" />
                <strong>{athlete.medals.gold}</strong>
                <small>Gold</small>
              </div>
              <div className="medal-item medal-silver">
                <span className="medal-dot" aria-hidden="true" />
                <strong>{athlete.medals.silver}</strong>
                <small>Silver</small>
              </div>
              <div className="medal-item medal-bronze">
                <span className="medal-dot" aria-hidden="true" />
                <strong>{athlete.medals.bronze}</strong>
                <small>Bronze</small>
              </div>
            </div>
            <p className="career-block__note">Gold, silver, and bronze medals come from podium finishes at official meets.</p>
          </div>

          <div className="career-block">
            <div className="career-block__head">
              <span><Award size={15} aria-hidden="true" />Hall of Fame track</span>
              <strong>{athlete.hallOfFameScore} / {HOF_TARGET}</strong>
            </div>
            <div className="meter-track">
              <div className="meter-fill meter-hof" style={{ width: `${hofPct}%` }} />
            </div>
            <p className="career-block__note">
              {hofLabel(athlete.hallOfFameScore)}. Official podium finishes, personal bests, and promotions all add to your score.
            </p>
          </div>
        </section>
      </div>

      <div className="athlete-grid">
        <section className="panel pr-panel" aria-labelledby="pr-title">
          <header className="panel-head">
            <div>
              <p className="meta-line">Personal records</p>
              <h2 id="pr-title">Best marks by event</h2>
            </div>
            <span className="panel-tag panel-tag--quiet"><Target size={14} aria-hidden="true" />{prCount} / {ALL_EVENT_IDS.length}</span>
          </header>
          <ul className="pr-list">
            {ALL_EVENT_IDS.map((id) => {
              const mark = athlete.prs[id]
              return (
                <li key={id} className={mark === undefined ? 'is-empty' : undefined}>
                  <span className="pr-event">
                    {EVENTS[id].name}
                    <small>{EVENTS[id].surface === 'grass' ? 'Cross country' : 'Track'}</small>
                  </span>
                  <span className="pr-mark">{mark !== undefined ? formatTime(mark, 2) : '—'}</span>
                  <span className={`pr-tag ${mark !== undefined ? 'is-set' : ''}`}>{mark !== undefined ? 'PB' : 'No mark'}</span>
                </li>
              )
            })}
          </ul>
        </section>

        <section className="panel results-panel" aria-labelledby="results-title">
          <header className="panel-head">
            <div>
              <p className="meta-line">Race log</p>
              <h2 id="results-title">Recent results</h2>
            </div>
            <span className="panel-tag panel-tag--quiet">{athlete.results.length} saved</span>
          </header>

          {recentResults.length === 0 ? (
            <div className="empty-state">
              <span className="empty-state__icon" aria-hidden="true"><Trophy size={26} /></span>
              <h3>No races yet.</h3>
              <p>Run an official meet or a quick race and your finishes, times, and personal bests will show up here.</p>
            </div>
          ) : (
            <ul className="result-list">
              {recentResults.map((result) => (
                <li key={result.id} className="result-row">
                  <span className={`mode-pill mode-${result.mode}`}>
                    {result.mode === 'official' ? 'Official' : 'Quick'}
                  </span>
                  <div className="result-row__copy">
                    <strong>
                      {result.place === 1 ? 'Win' : `${ordinal(result.place)} place`} · {result.eventName}
                    </strong>
                    <span>{result.meetName}</span>
                    <small>{result.weekLabel} · {result.fieldSize}-runner field</small>
                  </div>
                  <div className="result-row__time">
                    <strong>{formatTime(result.time, 2)}</strong>
                    <span className={result.pr ? 'is-pr' : undefined}>
                      {result.pr ? 'New PB' : `+${result.xp} XP`}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <section className="panel locker-panel" aria-labelledby="locker-title">
        <header className="panel-head">
          <div>
            <p className="meta-line">Kit locker</p>
            <h2 id="locker-title">Gear upgrades</h2>
          </div>
          <span className="panel-tag"><Coins size={14} aria-hidden="true" />{formatMoney(athlete.money)} cash</span>
        </header>
        <p className="panel-note">Each gear tier adds +2 to one attribute. Buy upgrades with cash between races.</p>
        <div className="locker-grid">
          {GEAR_ORDER.map((slot) => {
            const info = GEAR_INFO[slot]
            const level = athlete.gear[slot]
            const maxed = level >= 4
            const cost = maxed ? 0 : GEAR_COSTS[level]
            const canBuy = !maxed && athlete.money >= cost
            return (
              <article key={slot} className="gear-item">
                <div className="gear-item__top">
                  <span className="gear-item__slot">{info.name}</span>
                  <span className="gear-pips" aria-label={`Tier ${level} of 4`}>
                    {[1, 2, 3, 4].map((n) => <i key={n} className={n <= level ? 'is-on' : ''} aria-hidden="true" />)}
                  </span>
                </div>
                <strong>{info.tiers[level - 1]}</strong>
                <small>{STAT_META[info.stat].label} +{(level - 1) * 2} from kit</small>
                <p>{info.blurb}</p>
                <button
                  type="button"
                  className="btn btn-small btn-secondary"
                  disabled={!canBuy}
                  onClick={() => handleGearUpgrade(slot)}
                  title={maxed ? `${info.name} is maxed.` : canBuy ? `Upgrade for ${formatMoney(cost)}` : `Need ${formatMoney(cost - athlete.money)} more`}
                >
                  {maxed ? 'Top tier' : `Upgrade · ${formatMoney(cost)}`}
                </button>
              </article>
            )
          })}
        </div>
      </section>

      <footer className="athlete-foot">
        <div>
          <strong>Start over</strong>
          <p>Reset this career and return to the title screen. This clears the saved athlete on this device.</p>
        </div>
        {confirmReset ? (
          <div className="confirm-reset">
            <button type="button" className="btn btn-small btn-danger" onClick={() => resetCareer()}>
              Yes, reset career
            </button>
            <button type="button" className="btn btn-small btn-ghost" onClick={() => setConfirmReset(false)}>
              Cancel
            </button>
          </div>
        ) : (
          <button type="button" className="btn btn-small btn-ghost" onClick={() => setConfirmReset(true)}>
            <RotateCcw size={15} aria-hidden="true" />
            Reset career
          </button>
        )}
      </footer>
    </div>
  )
}
