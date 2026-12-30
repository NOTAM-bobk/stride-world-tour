import { CalendarDays, ChevronDown, Coins, Flag, Globe, Home, Star, User } from 'lucide-react'
import { RANKS } from '../data/ranks'
import type { AthleteState, TabId } from '../types'
import { formatCompactMoney, seasonForWeek, seasonPhase } from '../utils/format'

interface AppHeaderProps {
  athlete: AthleteState
  tab: TabId
  onTab: (tab: TabId) => void
  onRace: () => void
}

const TABS: { id: TabId; label: string; icon: typeof Home }[] = [
  { id: 'hub', label: 'Hub', icon: Home },
  { id: 'tour', label: 'World Tour', icon: Globe },
  { id: 'athlete', label: 'Athlete', icon: User },
]

export function AppHeader({ athlete, tab, onTab, onRace }: AppHeaderProps) {
  const phase = seasonPhase(athlete.week)
  const season = seasonForWeek(athlete.week)
  const seasonShort = season === 'XC' ? 'XC' : season === 'INDOOR' ? 'Indoor' : season === 'OUTDOOR' ? 'Outdoor' : 'Base'
  const rank = RANKS[athlete.rank]

  return (
    <>
      <header className="app-header">
        <div className="app-header__inner">
          <button type="button" className="brand" onClick={() => onTab('hub')} aria-label="STRIDE World Tour home">
            <span className="brand-mark" aria-hidden="true">
              <i /><i /><i /><i />
            </span>
            <span className="brand-type">
              <strong>STRIDE</strong>
              <small>World Tour</small>
            </span>
          </button>

          <nav className="desktop-tabs" aria-label="Main navigation">
            {TABS.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                className={`tab-button ${tab === id ? 'is-active' : ''}`}
                aria-current={tab === id ? 'page' : undefined}
                onClick={() => onTab(id)}
              >
                <Icon size={17} strokeWidth={1.8} aria-hidden="true" />
                {label}
              </button>
            ))}
          </nav>

          <div className="header-meta">
            <span className="meta-chip meta-chip--week" title={`${phase.title} · Week ${athlete.week}`}>
              <CalendarDays size={15} aria-hidden="true" />
              Y{athlete.year} · W{athlete.week} · {seasonShort}
            </span>
            <span className="meta-chip meta-chip--rank" title={`Current rank: ${rank.name}`}>
              <span className="rank-dot" style={{ backgroundColor: rank.color }} aria-hidden="true" />
              {rank.shortName}
            </span>
            <span className="meta-chip meta-chip--money" title="Cash for travel and gear">
              <Coins size={15} aria-hidden="true" />
              {formatCompactMoney(athlete.money)}
            </span>
            <span className="meta-chip meta-chip--xp" title="Experience points for athlete upgrades">
              <Star size={15} aria-hidden="true" />
              {athlete.xp.toLocaleString('en-US')} XP
            </span>
            <button
              type="button"
              className="race-cta"
              onClick={onRace}
              aria-haspopup="dialog"
              aria-label="Race menu: choose an official meet or a quick race"
            >
              <Flag size={17} strokeWidth={2} aria-hidden="true" />
              <span>Race</span>
              <ChevronDown size={15} strokeWidth={2.2} aria-hidden="true" />
            </button>
          </div>
        </div>
      </header>

      <nav className="mobile-nav" aria-label="Main navigation">
        {TABS.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            className={`mobile-tab ${tab === id ? 'is-active' : ''}`}
            aria-current={tab === id ? 'page' : undefined}
            onClick={() => onTab(id)}
          >
            <Icon size={20} strokeWidth={1.9} aria-hidden="true" />
            <span>{label}</span>
          </button>
        ))}
      </nav>
    </>
  )
}
