import { useMemo, useState } from 'react'
import type { CSSProperties } from 'react'
import { ArrowRight, ExternalLink, Lock, MapPin, Unlock } from 'lucide-react'
import { EVENTS } from '../data/events'
import { RANKS } from '../data/ranks'
import { VENUES, VENUE_BY_ID, venueRankAllowed } from '../data/venues'
import { GlobeScene } from '../scenes/GlobeScene'
import type { AthleteState, EventId, RaceSetup } from '../types'
import { formatMoney } from '../utils/format'
import { getOfficialMeet } from '../utils/game'

interface WorldTourProps {
  athlete: AthleteState
  onQuickRace: (setup: RaceSetup) => void
}

function coordLabel(lat: number, lon: number): string {
  const latPart = `${Math.abs(lat).toFixed(2)}°${lat >= 0 ? 'N' : 'S'}`
  const lonPart = `${Math.abs(lon).toFixed(2)}°${lon >= 0 ? 'E' : 'W'}`
  return `${latPart} · ${lonPart}`
}

export function WorldTour({ athlete, onQuickRace }: WorldTourProps) {
  const rank = RANKS[athlete.rank]
  const meet = useMemo(
    () => getOfficialMeet(athlete.rank, athlete.week, athlete.year),
    [athlete.rank, athlete.week, athlete.year],
  )
  const [selectedId, setSelectedId] = useState(meet.venueId)
  const selectedVenue = VENUE_BY_ID[selectedId] ?? VENUES[0]
  const [eventId, setEventId] = useState<EventId>(() =>
    selectedVenue.events.includes(meet.eventId) ? meet.eventId : selectedVenue.events[0] ?? '1500m',
  )

  const venue = VENUE_BY_ID[selectedId] ?? VENUES[0]
  const event = EVENTS[eventId]
  const unlocked = venueRankAllowed(venue, rank.tier)
  const requiredRank = RANKS[venue.requiredRank]
  const affordable = athlete.money >= venue.travelCost
  const shortfall = Math.max(0, venue.travelCost - athlete.money)
  const canRace = unlocked && affordable
  const openCount = VENUES.filter((item) => venueRankAllowed(item, rank.tier)).length

  const selectVenue = (id: string) => {
    const next = VENUE_BY_ID[id]
    if (!next && id !== 'local-field') return
    const nextVenue = next ?? VENUES[0]
    setSelectedId(nextVenue.id)
    if (!nextVenue.events.includes(eventId)) {
      setEventId(nextVenue.events[0] ?? '1500m')
    }
  }

  const launchQuickRace = () => {
    if (!canRace) return
    onQuickRace({
      mode: 'quick',
      eventId,
      venueId: venue.id,
      meetName: `${venue.city} Quick Race · ${event.shortName}`,
      rank: athlete.rank,
      travelCost: venue.travelCost,
    })
  }

  let actionLabel = `Quick race at ${venue.city}`
  if (!unlocked) actionLabel = `Requires ${requiredRank.name}`
  else if (!affordable) actionLabel = `Need ${formatMoney(shortfall)} more for travel`

  return (
    <div className="page tour-page">
      <header className="page-head tour-head">
        <div>
          <p className="meta-line">
            <span className="mode-dot is-quick" aria-hidden="true" />
            World Tour
          </p>
          <h1>Twelve stops. One route to the top.</h1>
          <p className="page-lede">
            Spin the globe and pick a venue. A quick race here earns XP and counts for personal bests, and your season calendar stays exactly where it is.
          </p>
        </div>
        <div className="tour-head__tier">
          <span>Current tier</span>
          <strong style={{ color: rank.color }}>{rank.name}</strong>
          <small>{openCount} of {VENUES.length} venues unlocked</small>
        </div>
      </header>

      <div className="tour-layout">
        <section className="globe-panel" aria-label="Interactive globe of meet locations">
          <div className="globe-canvas">
            <GlobeScene selectedVenue={venue} onSelect={selectVenue} playerTier={rank.tier} />
          </div>
          <span className="globe-hint">Drag to spin · click a pin</span>
          <div className="globe-legend">
            <span><i className="legend-pin is-open" aria-hidden="true" />Open to you</span>
            <span><i className="legend-pin is-locked" aria-hidden="true" />Rank needed</span>
          </div>
          <div className="globe-caption">
            <span className="globe-caption__flag" aria-hidden="true">{venue.flag}</span>
            <div>
              <strong>{venue.city}</strong>
              <small>{venue.country}</small>
            </div>
            <span className="globe-caption__coords">{coordLabel(venue.lat, venue.lon)}</span>
          </div>
        </section>

        <section className="panel venue-panel" aria-labelledby="venue-title">
          <div className="venue-panel__head">
            <div>
              <p className="meta-line">
                <MapPin size={14} aria-hidden="true" />
                {venue.city}, {venue.country}
              </p>
              <h2 id="venue-title">{venue.name}</h2>
            </div>
            <span className={`lock-pill ${unlocked ? 'is-open' : 'is-locked'}`}>
              {unlocked ? <Unlock size={14} aria-hidden="true" /> : <Lock size={14} aria-hidden="true" />}
              {unlocked ? `Open · ${rank.shortName}+` : `Requires ${requiredRank.shortName}`}
            </span>
          </div>

          <p className="venue-blurb">{venue.blurb}</p>

          <dl className="venue-facts">
            <div>
              <dt>Surface</dt>
              <dd>{event.surface === 'grass' ? 'Grass course' : '400 m track'}</dd>
            </div>
            <div>
              <dt>Elevation</dt>
              <dd>{venue.elevationFt.toLocaleString('en-US')} ft</dd>
            </div>
            <div>
              <dt>Conditions</dt>
              <dd>{venue.weather}, {venue.tempF}°F</dd>
            </div>
            <div>
              <dt>Purse</dt>
              <dd>{formatMoney(venue.purse)}</dd>
            </div>
            <div>
              <dt>XP rate</dt>
              <dd>×{venue.xpMultiplier.toFixed(2)}</dd>
            </div>
            <div>
              <dt>Travel</dt>
              <dd>{venue.travelCost === 0 ? 'Local · $0' : formatMoney(venue.travelCost)}</dd>
            </div>
          </dl>

          <div className="venue-race">
            <label className="field">
              <span>Event at this venue</span>
              <select value={eventId} onChange={(event_) => setEventId(event_.target.value as EventId)}>
                {venue.events.map((id) => (
                  <option key={id} value={id}>
                    {EVENTS[id].name}
                  </option>
                ))}
              </select>
            </label>
            <button type="button" className="btn btn-primary btn-block" disabled={!canRace} onClick={launchQuickRace}>
              {actionLabel}
              {canRace && <ArrowRight size={18} aria-hidden="true" />}
            </button>
            <p className="venue-race__note">
              {unlocked ? (
                affordable ? (
                  <>Quick race: XP ×{venue.xpMultiplier.toFixed(2)} for {event.shortName}. No calendar change, no rank points{venue.travelCost > 0 ? `, and travel of ${formatMoney(venue.travelCost)} comes out after the race` : ''}.</>
                ) : (
                  <>Travel costs {formatMoney(venue.travelCost)}. You have {formatMoney(athlete.money)}. Win official meets to build your travel fund, or pick a closer stop.</>
                )
              ) : (
                <>This stop opens at <strong>{requiredRank.name}</strong>. Enter official meets and earn rank points to move up a tier.</>
              )}
            </p>
          </div>
        </section>
      </div>

      <section className="tour-stops" aria-labelledby="stops-title">
        <div className="tour-stops__head">
          <div>
            <p className="meta-line">The full circuit</p>
            <h2 id="stops-title">All twelve stops</h2>
          </div>
          <p className="tour-stops__hint">Each bar shows the rank that unlocks the stop. Grey stops are still locked.</p>
        </div>
        <div className="stop-grid">
          {VENUES.map((item) => {
            const isOpen = venueRankAllowed(item, rank.tier)
            const need = RANKS[item.requiredRank]
            const isSelected = item.id === venue.id
            return (
              <button
                key={item.id}
                type="button"
                className={`stop-card ${isSelected ? 'is-selected' : ''} ${isOpen ? '' : 'is-locked'}`}
                aria-pressed={isSelected}
                onClick={() => selectVenue(item.id)}
                style={{ '--stop-color': isOpen ? need.color : '#51697d' } as CSSProperties}
              >
                <span className="stop-card__bar" aria-hidden="true" />
                <span className="stop-card__top">
                  <span className="stop-card__flag" aria-hidden="true">{item.flag}</span>
                  <span className="stop-card__city">{item.city}</span>
                  {!isOpen && <Lock size={14} aria-label="Locked" />}
                </span>
                <strong>{item.name}</strong>
                <small>
                  {need.shortName} · {item.travelCost === 0 ? 'Local' : formatMoney(item.travelCost)}
                </small>
                <span className="stop-card__status">{isOpen ? 'Open' : 'Locked'}</span>
              </button>
            )
          })}
        </div>
        <p className="tour-source">
          Fields use real runners from Athletic.net performance lists.
          <a href="https://www.athletic.net/track-and-field/" target="_blank" rel="noreferrer">
            View Athletic.net <ExternalLink size={13} aria-hidden="true" />
          </a>
        </p>
      </section>
    </div>
  )
}
