import { useEffect, useMemo, useState } from 'react'
import { ArrowRight, Check, Plane, X } from 'lucide-react'
import { EVENTS, ALL_EVENT_IDS } from '../data/events'
import { RANKS } from '../data/ranks'
import { ROSTER_BY_RANK } from '../data/roster'
import { VENUES, VENUE_BY_ID, venueRankAllowed } from '../data/venues'
import type { AthleteState, EventId, RaceSetup } from '../types'
import { formatMoney, seasonForWeek, seasonName } from '../utils/format'
import { getOfficialMeet } from '../utils/game'

interface RaceChooserProps {
  athlete: AthleteState
  onClose: () => void
  onLaunch: (setup: RaceSetup) => void
}

export function RaceChooser({ athlete, onClose, onLaunch }: RaceChooserProps) {
  const rank = RANKS[athlete.rank]
  const meet = useMemo(
    () => getOfficialMeet(athlete.rank, athlete.week, athlete.year),
    [athlete.rank, athlete.week, athlete.year],
  )
  const officialEvent = EVENTS[meet.eventId]
  const officialVenue = VENUE_BY_ID[meet.venueId] ?? VENUES[0]
  const season = seasonForWeek(athlete.week)

  const unlockedVenues = useMemo(
    () => VENUES.filter((venue) => venueRankAllowed(venue, rank.tier)),
    [rank.tier],
  )

  const initialQuickVenue = useMemo(() => {
    const officialOk = venueRankAllowed(officialVenue, rank.tier) && officialVenue.events.includes(meet.eventId)
    if (officialOk) return officialVenue.id
    const fallback = unlockedVenues.find((venue) => venue.events.includes(meet.eventId))
    return fallback?.id ?? unlockedVenues[0]?.id ?? 'local-field'
  }, [officialVenue, meet.eventId, rank.tier, unlockedVenues])

  const [quickEventId, setQuickEventId] = useState<EventId>(meet.eventId)
  const [quickVenueId, setQuickVenueId] = useState(initialQuickVenue)
  const quickEvent = EVENTS[quickEventId]
  const quickVenue = VENUE_BY_ID[quickVenueId] ?? officialVenue
  const venueOptions = useMemo(
    () => unlockedVenues.filter((venue) => venue.events.includes(quickEventId)),
    [unlockedVenues, quickEventId],
  )
  const affordable = athlete.money >= quickVenue.travelCost
  const shortfall = Math.max(0, quickVenue.travelCost - athlete.money)

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [onClose])

  const chooseQuickEvent = (next: EventId) => {
    setQuickEventId(next)
    const options = unlockedVenues.filter((venue) => venue.events.includes(next))
    if (!options.some((venue) => venue.id === quickVenueId) && options[0]) {
      setQuickVenueId(options[0].id)
    }
  }

  const launchOfficial = () => {
    onLaunch({
      mode: 'official',
      eventId: meet.eventId,
      venueId: meet.venueId,
      meetName: meet.meetName,
      rank: athlete.rank,
      travelCost: 0,
    })
  }

  const launchQuick = () => {
    onLaunch({
      mode: 'quick',
      eventId: quickEventId,
      venueId: quickVenue.id,
      meetName: `${quickVenue.city} Quick Race · ${quickEvent.shortName}`,
      rank: athlete.rank,
      travelCost: quickVenue.travelCost,
    })
  }

  const officialField = ROSTER_BY_RANK[athlete.rank]

  return (
    <div
      className="modal-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <div className="race-chooser" role="dialog" aria-modal="true" aria-labelledby="race-chooser-title">
        <header className="race-chooser__head">
          <div>
            <p className="meta-line">
              <span className="mode-dot is-official" aria-hidden="true" />
              Race day
            </p>
            <h2 id="race-chooser-title">Two ways to toe the line.</h2>
            <p className="race-chooser__intro">
              Run the official meet on your calendar, or jump straight into a quick race. Both use a real field of runners.
            </p>
          </div>
          <button type="button" className="icon-button" onClick={onClose} aria-label="Close race menu">
            <X size={19} aria-hidden="true" />
          </button>
        </header>

        <div className="race-choice-grid">
          <article className="race-choice race-choice--official">
            <div className="choice-top">
              <span className="choice-index">01</span>
              <span className="choice-kicker">Official meet</span>
            </div>
            <h3>{meet.meetName}</h3>
            <p className="choice-meta">
              {officialEvent.name} · {officialVenue.name}, {officialVenue.city}
            </p>
            <div className="choice-field">
              <span className="choice-field__label">The field</span>
              <span>
                {rank.name} · {officialField.map((runner) => runner.name).join(', ')} + you
              </span>
            </div>
            <ul className="choice-points">
              <li><Check size={16} aria-hidden="true" />Advances your calendar one week</li>
              <li><Check size={16} aria-hidden="true" />Earns prize money, rank points, and medals</li>
              <li><Check size={16} aria-hidden="true" />Counts toward promotion</li>
            </ul>
            <button type="button" className="btn btn-primary btn-block" onClick={launchOfficial} autoFocus>
              Enter official meet
              <ArrowRight size={18} aria-hidden="true" />
            </button>
            <p className="choice-footnote">
              {seasonName(season)} · Week {athlete.week} ·{' '}
              {athlete.weeklySession ? 'Weekly session logged' : 'Weekly session still open'}
            </p>
          </article>

          <article className="race-choice race-choice--quick">
            <div className="choice-top">
              <span className="choice-index">02</span>
              <span className="choice-kicker">Quick race</span>
            </div>
            <h3>Race now, your way.</h3>
            <p className="choice-meta">Pick any event and any venue you have unlocked.</p>
            <div className="choice-form">
              <label>
                <span>Event</span>
                <select value={quickEventId} onChange={(event) => chooseQuickEvent(event.target.value as EventId)}>
                  {ALL_EVENT_IDS.map((id) => (
                    <option key={id} value={id}>
                      {EVENTS[id].name}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                <span>Venue</span>
                <select value={quickVenueId} onChange={(event) => setQuickVenueId(event.target.value)}>
                  {venueOptions.map((venue) => (
                    <option key={venue.id} value={venue.id}>
                      {venue.flag} {venue.city}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <div className="quick-summary">
              <span className="quick-summary__venue">{quickVenue.name}</span>
              <span>
                <Plane size={15} aria-hidden="true" />
                {quickVenue.travelCost === 0 ? 'No travel cost' : `Travel ${formatMoney(quickVenue.travelCost)}`}
              </span>
              <span>XP ×{quickVenue.xpMultiplier.toFixed(2)}</span>
              <span>{quickEvent.surface === 'grass' ? 'Grass course' : 'Track'}</span>
            </div>
            <ul className="choice-points">
              <li><Check size={16} aria-hidden="true" />Earns XP and counts for personal bests</li>
              <li><Check size={16} aria-hidden="true" />Calendar and rank points stay put</li>
              <li><Check size={16} aria-hidden="true" />No prize money or medals</li>
            </ul>
            <button type="button" className="btn btn-secondary btn-block" onClick={launchQuick} disabled={!affordable}>
              {affordable ? 'Start quick race' : `Need ${formatMoney(shortfall)} more for travel`}
              {affordable && <ArrowRight size={18} aria-hidden="true" />}
            </button>
            <p className="choice-footnote">
              Current cash {formatMoney(athlete.money)} · Travel is deducted after the race.
            </p>
          </article>
        </div>

        <footer className="race-chooser__foot">
          <span>Fields use real runners from Athletic.net performance lists.</span>
          <a href="https://www.athletic.net/track-and-field/" target="_blank" rel="noreferrer">
            View Athletic.net
          </a>
        </footer>
      </div>
    </div>
  )
}
