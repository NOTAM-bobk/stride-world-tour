import { useMemo, useState } from 'react'
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  Coins,
  HeartPulse,
  MapPin,
  Star,
  Trophy,
  Users,
} from 'lucide-react'
import { STAT_META, WEEKLY_SESSIONS } from '../data/countries'
import { EVENTS } from '../data/events'
import { RANKS, nextRank } from '../data/ranks'
import { ROSTER_BY_RANK } from '../data/roster'
import { VENUE_BY_ID, VENUES } from '../data/venues'
import { useGameStore } from '../store/useGameStore'
import type { AthleteState, RaceSetup, TabId, WeeklySession, WeeklySessionId } from '../types'
import {
  formatCompactMoney,
  formatMoney,
  seasonForWeek,
  seasonName,
  seasonPhase,
} from '../utils/format'
import { getOfficialMeet, promotionProgress } from '../utils/game'

interface HubProps {
  athlete: AthleteState
  onOfficial: (setup: RaceSetup) => void
  onRace: () => void
  onTab: (tab: TabId) => void
}

const WEEKS = Array.from({ length: 52 }, (_, index) => index + 1)

const PHASES = [
  { label: 'Cross Country', weeks: 14, season: 'XC' },
  { label: 'Base', weeks: 4, season: 'BREAK' },
  { label: 'Indoor', weeks: 14, season: 'INDOOR' },
  { label: 'Outdoor', weeks: 16, season: 'OUTDOOR' },
  { label: 'Break', weeks: 4, season: 'BREAK' },
]

function sessionEffect(session: WeeklySession): string {
  const parts: string[] = []
  if (session.stat && session.statGain) parts.push(`${STAT_META[session.stat].label} +${session.statGain}`)
  if (session.energy < 0) parts.push(`Energy −${Math.abs(session.energy)}`)
  if (session.energy > 0) parts.push(`Energy +${session.energy}`)
  if (session.strain > 0) parts.push(`Strain +${session.strain}`)
  if (session.strain < 0) parts.push(`Strain −${Math.abs(session.strain)}`)
  if (session.xp > 0) parts.push(`+${session.xp} XP`)
  return parts.join(' · ')
}

export function Hub({ athlete, onOfficial, onRace, onTab }: HubProps) {
  const runWeeklySession = useGameStore((state) => state.runWeeklySession)
  const [sessionNote, setSessionNote] = useState<string | null>(null)
  const rank = RANKS[athlete.rank]
  const up = nextRank(athlete.rank)
  const phase = seasonPhase(athlete.week)
  const meet = useMemo(
    () => getOfficialMeet(athlete.rank, athlete.week, athlete.year),
    [athlete.rank, athlete.week, athlete.year],
  )
  const event = EVENTS[meet.eventId]
  const venue = VENUE_BY_ID[meet.venueId] ?? VENUES[0]
  const field = ROSTER_BY_RANK[athlete.rank]
  const firstName = athlete.name.split(' ')[0]
  const weeklyInfo = athlete.weeklySession
    ? WEEKLY_SESSIONS.find((session) => session.id === athlete.weeklySession) ?? null
    : null
  const promoPct = Math.round(promotionProgress(athlete.rank, athlete.rankPoints) * 100)
  const energy = Math.round(athlete.energy)
  const strain = Math.round(athlete.strain)

  const officialSetup: RaceSetup = {
    mode: 'official',
    eventId: meet.eventId,
    venueId: meet.venueId,
    meetName: meet.meetName,
    rank: athlete.rank,
    travelCost: 0,
  }

  const handleSession = (id: WeeklySessionId) => {
    const result = runWeeklySession(id)
    setSessionNote(result.message)
  }

  return (
    <div className="page hub-page">
      <section className="hub-hero" aria-labelledby="hub-title">
        <div className="hub-hero__main">
          <p className="meta-line">
            <span className="mode-dot is-official" aria-hidden="true" />
            Year {athlete.year} · Week {athlete.week} · Age {athlete.age}
          </p>
          <h1 id="hub-title">
            {phase.title}.
            <span>Your move, {firstName}.</span>
          </h1>
          <p className="hub-hero__lede">
            {meet.meetName} is on your calendar this week. Run the official meet to move the season forward, or pick a quick race to sharpen up without touching the clock.
          </p>
          <div className="hub-rank">
            <span className="rank-badge" style={{ borderColor: rank.color }}>
              <i style={{ backgroundColor: rank.color }} aria-hidden="true" />
              {rank.name}
            </span>
            <div className="rank-meter">
              <div className="meter-head">
                <span>{up ? `Promotion to ${RANKS[up].name}` : 'Top tier of the World Tour'}</span>
                <span>{up ? `${athlete.rankPoints} / ${rank.promoteAt} pts` : `${athlete.rankPoints} pts`}</span>
              </div>
              <div className="meter-track">
                <div className="meter-fill meter-rank" style={{ width: `${promoPct}%`, backgroundColor: rank.color }} />
              </div>
            </div>
          </div>
        </div>

        <div className="hub-hero__status" aria-label="Runner condition">
          <div className="status-stat">
            <span>Energy</span>
            <strong>{energy}</strong>
            <div className="meter-track">
              <div className={`meter-fill meter-energy ${energy < 30 ? 'is-low' : ''}`} style={{ width: `${energy}%` }} />
            </div>
          </div>
          <div className="status-stat">
            <span>Strain</span>
            <strong>{strain}</strong>
            <div className="meter-track">
              <div className={`meter-fill meter-strain ${strain > 70 ? 'is-low' : ''}`} style={{ width: `${strain}%` }} />
            </div>
          </div>
          <div className="status-stat status-stat--text">
            <span>Cash</span>
            <strong>{formatCompactMoney(athlete.money)}</strong>
            <small>Travel &amp; gear</small>
          </div>
        </div>
      </section>

      {athlete.injury && (
        <div className="hub-alert" role="status">
          <HeartPulse size={18} aria-hidden="true" />
          <p>
            <strong>Medical tent:</strong> {athlete.injury.name} · {athlete.injury.weeksRemaining} week
            {athlete.injury.weeksRemaining === 1 ? '' : 's'} left. Speed is down about{' '}
            {Math.round(athlete.injury.speedPenalty * 100)}%. A <strong>Rest &amp; rehab</strong> session speeds up recovery.
          </p>
        </div>
      )}

      <div className="hub-grid">
        <section className="panel meet-panel" aria-labelledby="meet-title">
          <header className="panel-head">
            <div>
              <p className="meta-line">On your calendar</p>
              <h2 id="meet-title">This week’s official meet</h2>
            </div>
            <span className="panel-tag">{seasonName(meet.season)}</span>
          </header>

          <div className="meet-main">
            <h3>{meet.meetName}</h3>
            <p className="meet-event">
              {event.name}
              <span aria-hidden="true">·</span>
              {venue.name}, {venue.city} {venue.flag}
            </p>
            <p className="meet-blurb">{event.blurb}</p>

            <div className="meet-chips">
              <span><Users size={15} aria-hidden="true" />6-runner field</span>
              <span><MapPin size={15} aria-hidden="true" />{event.surface === 'grass' ? 'Grass course' : '400 m track'}</span>
              <span><Coins size={15} aria-hidden="true" />Purse {formatMoney(venue.purse)}</span>
              <span><Star size={15} aria-hidden="true" />XP ×{venue.xpMultiplier.toFixed(2)}</span>
            </div>

            <div className="meet-field">
              <span className="field-label">In the field · {rank.name}</span>
              <ul>
                {field.map((runner) => (
                  <li key={runner.id}>
                    <span className="runner-dot" style={{ backgroundColor: runner.colors.primary }} aria-hidden="true" />
                    <span className="meet-runner-name">{runner.name}</span>
                    <small>{runner.team}</small>
                  </li>
                ))}
                <li className="is-you">
                  <span className="runner-dot" style={{ backgroundColor: athlete.colors.primary }} aria-hidden="true" />
                  <span className="meet-runner-name">You</span>
                  <small>{athlete.team}</small>
                </li>
              </ul>
            </div>

            <div className="meet-actions">
              <button type="button" className="btn btn-primary" onClick={() => onOfficial(officialSetup)}>
                Enter official meet
                <ArrowRight size={18} aria-hidden="true" />
              </button>
              <button type="button" className="btn btn-secondary" onClick={onRace}>
                Compare race options
              </button>
            </div>
          </div>

          <footer className="meet-foot">
            <Trophy size={16} aria-hidden="true" />
            <span>Official meet: moves the calendar one week and pays prize money, rank points, and medals.</span>
          </footer>
        </section>

        <section className="panel week-panel" aria-labelledby="week-title">
          <header className="panel-head">
            <div>
              <p className="meta-line">Training week</p>
              <h2 id="week-title">{weeklyInfo ? 'Session logged' : 'Pick one session'}</h2>
            </div>
            <span className="panel-tag panel-tag--quiet">1 per week</span>
          </header>

          <div className="week-meters">
            <div className="meter">
              <div className="meter-head">
                <span>Energy</span>
                <span>{energy} / 100</span>
              </div>
              <div className="meter-track">
                <div className={`meter-fill meter-energy ${energy < 30 ? 'is-low' : ''}`} style={{ width: `${energy}%` }} />
              </div>
            </div>
            <div className="meter">
              <div className="meter-head">
                <span>Strain</span>
                <span>{strain} / 100</span>
              </div>
              <div className="meter-track">
                <div className={`meter-fill meter-strain ${strain > 70 ? 'is-low' : ''}`} style={{ width: `${strain}%` }} />
              </div>
            </div>
          </div>

          {sessionNote && (
            <p className="inline-note" role="status">
              <Check size={16} aria-hidden="true" />
              {sessionNote}
            </p>
          )}

          {weeklyInfo ? (
            <div className="session-done">
              <span className="session-done__check" aria-hidden="true"><Check size={20} /></span>
              <div>
                <strong>{weeklyInfo.name}</strong>
                <p>{weeklyInfo.blurb}</p>
                <small>{weeklyInfo.duration}{sessionEffect(weeklyInfo) ? ` · ${sessionEffect(weeklyInfo)}` : ''}</small>
              </div>
              <p className="session-done__note">
                Your official meet unlocks a fresh week and a new session. Quick races do not reset the week.
              </p>
            </div>
          ) : (
            <div className="session-list">
              {WEEKLY_SESSIONS.map((session, index) => (
                <button
                  key={session.id}
                  type="button"
                  className="session-option"
                  title={session.blurb}
                  onClick={() => handleSession(session.id)}
                >
                  <span className="session-option__num" aria-hidden="true">
                    {String(index + 1).padStart(2, '0')}
                  </span>
                  <span className="session-option__copy">
                    <strong>{session.name}<small>{session.duration}</small></strong>
                    <span>{sessionEffect(session)}</span>
                  </span>
                  <ArrowRight size={17} aria-hidden="true" />
                </button>
              ))}
            </div>
          )}
        </section>
      </div>

      <div className="hub-lower">
        <section className="panel news-panel" aria-labelledby="news-title">
          <header className="panel-head">
            <div>
              <p className="meta-line">The circuit</p>
              <h2 id="news-title">Around the tour</h2>
            </div>
          </header>
          <ul className="news-list">
            {athlete.news.slice(0, 5).map((item, index) => (
              <li key={`${index}-${item.slice(0, 18)}`}>{item}</li>
            ))}
          </ul>
        </section>

        <section className="panel season-panel" aria-labelledby="season-title">
          <header className="panel-head">
            <div>
              <p className="meta-line">52-week calendar</p>
              <h2 id="season-title">Your season at a glance</h2>
            </div>
            <button type="button" className="text-button" onClick={() => onTab('tour')}>
              Open World Tour
              <ArrowUpRight size={16} aria-hidden="true" />
            </button>
          </header>

          <ol className="season-strip" aria-label="Season map, weeks 1 to 52">
            {WEEKS.map((week) => {
              const season = seasonForWeek(week)
              const classes = [
                'season-cell',
                `season-${season.toLowerCase()}`,
                week === athlete.week ? 'is-current' : '',
                week < athlete.week ? 'is-past' : '',
              ].filter(Boolean).join(' ')
              return (
                <li
                  key={week}
                  className={classes}
                  title={`Week ${week} · ${seasonName(season)}${week === athlete.week ? ' · This week' : ''}`}
                >
                  <span className="sr-only">Week {week}, {seasonName(season)}</span>
                </li>
              )
            })}
          </ol>

          <div className="season-legend" aria-hidden="true">
            {PHASES.map((phaseItem) => (
              <span key={`${phaseItem.label}-${phaseItem.season}`}>
                <i className={`legend-swatch season-${phaseItem.season.toLowerCase()}`} />
                {phaseItem.label} <small>{phaseItem.weeks}w</small>
              </span>
            ))}
          </div>
          <p className="season-note">
            Week {athlete.week} is marked. Every official meet moves you one week to the right; quick races leave the marker where it is.
          </p>
        </section>
      </div>
    </div>
  )
}
