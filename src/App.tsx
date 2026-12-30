import { useCallback, useEffect, useState } from 'react'
import { AthleteTab } from './screens/AthleteTab'
import { CreationScreen } from './screens/CreationScreen'
import { Hub } from './screens/Hub'
import { Landing } from './screens/Landing'
import { RaceScreen } from './screens/RaceScreen'
import { WorldTour } from './screens/WorldTour'
import { useGameStore } from './store/useGameStore'
import type { RaceSetup, TabId } from './types'
import { AppHeader } from './ui/AppHeader'
import { RaceChooser } from './ui/RaceChooser'

interface ActiveRace {
  setup: RaceSetup
  nonce: number
}

export default function App() {
  const athlete = useGameStore((state) => state.athlete)
  const [intro, setIntro] = useState<'landing' | 'creation'>('landing')
  const [tab, setTab] = useState<TabId>('hub')
  const [chooserOpen, setChooserOpen] = useState(false)
  const [race, setRace] = useState<ActiveRace | null>(null)
  const createdAt = athlete?.createdAt ?? null
  const racing = race !== null

  // A new career, a reset, or the end of a race always starts at the top of the page.
  useEffect(() => {
    if (typeof window === 'undefined') return
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior })
  }, [createdAt, racing])

  const launchRace = useCallback((setup: RaceSetup) => {
    setChooserOpen(false)
    setRace({ setup, nonce: Date.now() })
  }, [])

  const changeTab = useCallback((next: TabId) => {
    setTab(next)
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior })
  }, [])

  const exitRaceToHub = useCallback(() => {
    setRace(null)
    setTab('hub')
    window.scrollTo({ top: 0 })
  }, [])

  const exitRaceToAthlete = useCallback(() => {
    setRace(null)
    setTab('athlete')
    window.scrollTo({ top: 0 })
  }, [])

  const restartRace = useCallback(() => {
    setRace((current) => (current ? { ...current, nonce: Date.now() } : current))
  }, [])

  if (!athlete) {
    if (intro === 'creation') {
      return <CreationScreen onBack={() => setIntro('landing')} />
    }
    return <Landing onStart={() => setIntro('creation')} />
  }

  if (race) {
    return (
      <RaceScreen
        key={race.nonce}
        setup={race.setup}
        athlete={athlete}
        onExit={exitRaceToHub}
        onViewAthlete={exitRaceToAthlete}
        onRestart={restartRace}
      />
    )
  }

  return (
    <div className="app-shell">
      <a className="skip-link" href="#main-content">Skip to main content</a>
      <AppHeader athlete={athlete} tab={tab} onTab={changeTab} onRace={() => setChooserOpen(true)} />

      <main className="app-main" id="main-content">
        {tab === 'hub' && (
          <Hub athlete={athlete} onOfficial={launchRace} onRace={() => setChooserOpen(true)} onTab={changeTab} />
        )}
        {tab === 'tour' && <WorldTour athlete={athlete} onQuickRace={launchRace} />}
        {tab === 'athlete' && <AthleteTab athlete={athlete} />}
      </main>

      <footer className="app-footer">
        <span>STRIDE: World Tour</span>
        <span>Real runner names and teams come from Athletic.net performance lists. Career saves on this device.</span>
      </footer>

      {chooserOpen && (
        <RaceChooser athlete={athlete} onClose={() => setChooserOpen(false)} onLaunch={launchRace} />
      )}
    </div>
  )
}
