import { useEffect, useRef } from 'react'
import { ArrowRight, Flag, RotateCcw, Trophy, User } from 'lucide-react'
import { EVENTS } from '../data/events'
import { RANKS, nextRank as nextRankInLadder } from '../data/ranks'
import { VENUE_BY_ID } from '../data/venues'
import type { RaceOutcome } from '../types'
import { formatGap, formatMoney, formatTime, ordinal } from '../utils/format'

interface PostRaceOverlayProps {
  outcome: RaceOutcome
  playerName: string
  onExit: () => void
  onViewAthlete: () => void
  onRestart: () => void
}

export function PostRaceOverlay({ outcome, playerName, onExit, onViewAthlete, onRestart }: PostRaceOverlayProps) {
  const event = EVENTS[outcome.setup.eventId]
  const venue = VENUE_BY_ID[outcome.setup.venueId]
  const rank = RANKS[outcome.setup.rank]
  const isOfficial = outcome.setup.mode === 'official'
  const placeWord = ordinal(outcome.place)

  const headline =
    outcome.place === 1
      ? isOfficial
        ? `Victory at ${venue?.name ?? 'the meet'}`
        : 'Quick race win'
      : outcome.place <= 3
        ? `${placeWord} place at ${venue?.name ?? 'the meet'}`
        : `${placeWord} place finish`

  const nextRank = outcome.promotedTo ? RANKS[outcome.promotedTo] : null
  const rankAfter = RANKS[outcome.promotedTo ?? outcome.setup.rank]
  const upAfter = nextRankInLadder(rankAfter.id)
  const pointsNote = isOfficial
    ? upAfter
      ? `${outcome.newRankPoints} pts toward ${RANKS[upAfter].name}`
      : `${outcome.newRankPoints} pts at the top tier`
    : 'Quick races do not move the calendar or rank points'
  const panelRef = useRef<HTMLDivElement>(null)

  // Move focus into the dialog without scrolling past the headline and rewards.
  useEffect(() => {
    panelRef.current?.focus({ preventScroll: true })
  }, [])

  return (
    <div className="results-backdrop" role="dialog" aria-modal="true" aria-labelledby="results-title">
      <div className="results-panel" ref={panelRef} tabIndex={-1}>
        <header className="results-head">
          <div className="results-head__copy">
            <p className="meta-line">
              <span className={`mode-dot ${isOfficial ? 'is-official' : 'is-quick'}`} aria-hidden="true" />
              {isOfficial ? 'Official meet result' : 'Quick race · practice'}
              <span aria-hidden="true">·</span>
              {rank.name}
            </p>
            <h2 id="results-title">{headline}</h2>
            <p className="results-sub">
              {event.name} · {outcome.setup.meetName} · {venue?.city}
            </p>
          </div>
          <div className="results-time">
            <span>Your time</span>
            <strong>{formatTime(outcome.time, 2)}</strong>
            {outcome.pr ? (
              <span className="pr-flag">New personal best</span>
            ) : outcome.prBefore !== undefined ? (
              <span className="muted-note">Personal best {formatTime(outcome.prBefore, 2)}</span>
            ) : null}
          </div>
        </header>

        {nextRank && (
          <div className="promotion-banner">
            <Trophy size={18} aria-hidden="true" />
            <p>
              <strong>Promoted to {nextRank.name}.</strong> {nextRank.blurb}
            </p>
          </div>
        )}

        <div className="reward-grid">
          <div className="reward-tile">
            <span className="reward-label">XP earned</span>
            <strong className="reward-value">+{outcome.xpEarned}</strong>
            <span className="reward-note">Spend XP in the Athlete tab</span>
          </div>
          <div className="reward-tile">
            <span className="reward-label">Prize money</span>
            <strong className="reward-value">{formatMoney(outcome.cashEarned)}</strong>
            <span className="reward-note">
              {outcome.travelCost > 0
                ? `Travel cost ${formatMoney(outcome.travelCost)} was deducted`
                : isOfficial
                  ? 'Paid by the meet'
                  : 'No prize money in quick races'}
            </span>
          </div>
          <div className="reward-tile">
            <span className="reward-label">Rank points</span>
            <strong className="reward-value">+{outcome.rankPointsEarned}</strong>
            <span className="reward-note">{pointsNote}</span>
          </div>
          <div className="reward-tile">
            <span className="reward-label">Personal best</span>
            <strong className="reward-value">{formatTime(outcome.time, 2)}</strong>
            <span className="reward-note">
              {outcome.pr
                ? outcome.prBefore !== undefined
                  ? `Previous best ${formatTime(outcome.prBefore, 2)}`
                  : 'First mark at this distance'
                : 'Personal best stays untouched'}
            </span>
          </div>
        </div>

        {outcome.injuryTriggered && (
          <p className="medical-note">
            <Flag size={16} aria-hidden="true" />
            The medical tent flagged a minor setback. Use Rest &amp; rehab on the Hub before the next hard effort.
          </p>
        )}

        <div className="results-table-wrap">
          <table className="results-table">
            <caption className="sr-only">
              Full {event.shortName} results for {outcome.setup.meetName}
            </caption>
            <thead>
              <tr>
                <th scope="col">Place</th>
                <th scope="col">Athlete</th>
                <th scope="col">Time</th>
                <th scope="col">Gap</th>
              </tr>
            </thead>
            <tbody>
              {outcome.rows.map((row) => (
                <tr key={row.id} className={row.isPlayer ? 'is-player' : undefined}>
                  <td>
                    <span className={`place-badge ${row.place <= 3 ? `is-top-${row.place}` : ''}`}>{row.place}</span>
                  </td>
                  <td>
                    <div className="result-athlete">
                      <span className="swatch" style={{ backgroundColor: row.colors.primary }} aria-hidden="true" />
                      <div>
                        <span className="result-name">
                          {row.name}
                          {row.isPlayer && <em className="you-tag">You</em>}
                        </span>
                        <span className="result-team">
                          {row.team} · {row.countryCode}
                        </span>
                      </div>
                    </div>
                  </td>
                  <td className="num">{formatTime(row.time, 2)}</td>
                  <td className="num muted-note">{row.place === 1 ? '—' : formatGap(row.gap)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <footer className="results-actions">
          <button type="button" className="btn btn-primary" onClick={onExit}>
            Back to hub
            <ArrowRight size={18} aria-hidden="true" />
          </button>
          <button type="button" className="btn btn-secondary" onClick={onViewAthlete}>
            <User size={18} aria-hidden="true" />
            View athlete
          </button>
          {!isOfficial && (
            <button type="button" className="btn btn-ghost" onClick={onRestart}>
              <RotateCcw size={17} aria-hidden="true" />
              Race again
            </button>
          )}
          <p className="results-footnote">
            {playerName} · {isOfficial ? 'Calendar advanced one week.' : 'Calendar unchanged.'}
          </p>
        </footer>
      </div>
    </div>
  )
}
