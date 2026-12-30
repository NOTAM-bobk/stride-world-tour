import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  Camera,
  ChevronLeft,
  ChevronRight,
  Mic,
  Pause,
  Play,
  RotateCcw,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react'
import { AnnouncerEngine } from '../audio/AnnouncerEngine'
import type { AnnouncerCaption } from '../audio/AnnouncerEngine'
import { audioEngine } from '../audio/AudioEngine'
import {
  bellLine,
  chaserLine,
  draftLine,
  finishLine,
  kickLine,
  kickoffLine,
  leaderLine,
  lineupLine,
  rivalLine,
  startLine,
} from '../data/announcerLines'
import type { BoothRunner } from '../data/announcerLines'
import { EVENTS } from '../data/events'
import { RANKS } from '../data/ranks'
import { VENUE_BY_ID } from '../data/venues'
import { RaceScene } from '../scenes/RaceScene'
import type { CameraMode } from '../scenes/RaceScene'
import { buildRaceHud } from '../simulation/hud'
import type { RaceHudData } from '../simulation/hud'
import { createRaceSim } from '../simulation/raceEngine'
import type { RaceInputState, RaceSim, SimEvent, SimRunner } from '../simulation/raceEngine'
import type { AthleteState, RaceOutcome, RaceSetup } from '../types'
import { useGameStore } from '../store/useGameStore'
import { PostRaceOverlay } from '../ui/PostRaceOverlay'
import { formatLapLabel, formatTime } from '../utils/format'

const GAME_CODES = new Set([
  'KeyW',
  'KeyA',
  'KeyS',
  'KeyD',
  'KeyK',
  'KeyC',
  'KeyP',
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
  'ShiftLeft',
  'ShiftRight',
  'Space',
  'Escape',
])

const EMPTY_INPUT: RaceInputState = {
  surge: false,
  tuck: false,
  kick: false,
  steer: 0,
  jump: false,
}

interface Callout {
  id: number
  text: string
  tone: 'go' | 'kick' | 'draft' | 'bell' | 'finish' | 'warn' | 'lead'
}

interface RaceScreenProps {
  setup: RaceSetup
  athlete: AthleteState
  onExit: () => void
  onViewAthlete: () => void
  onRestart: () => void
}

function toBooth(runner: SimRunner): BoothRunner {
  return {
    name: runner.name,
    team: runner.team,
    countryCode: runner.countryCode,
    archetype: runner.archetype,
  }
}

function getRunner(sim: RaceSim, id: string | null | undefined): SimRunner | null {
  if (!id) return null
  return sim.runners.find((runner) => runner.id === id) ?? null
}

export function RaceScreen({ setup, athlete, onExit, onViewAthlete, onRestart }: RaceScreenProps) {
  const completeRace = useGameStore((state) => state.completeRace)
  const [initialAthlete] = useState(athlete)
  const [sim] = useState(() => createRaceSim(initialAthlete, setup))
  const event = EVENTS[setup.eventId]
  const venue = VENUE_BY_ID[setup.venueId]
  const rank = RANKS[setup.rank]
  const [reducedMotion] = useState(
    () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  )
  const [countdown, setCountdown] = useState<number | null>(3)
  const [active, setActive] = useState(false)
  const [paused, setPaused] = useState(false)
  const [muted, setMuted] = useState(false)
  const [cameraMode, setCameraMode] = useState<CameraMode>('third')
  const [hud, setHud] = useState<RaceHudData>(() => buildRaceHud(sim))
  const [caption, setCaption] = useState<AnnouncerCaption>({
    text: kickoffLine(venue, event, initialAthlete.name, setup.rank),
    speaking: false,
  })
  const [callout, setCallout] = useState<Callout | null>(null)
  const [outcome, setOutcome] = useState<RaceOutcome | null>(null)
  const inputRef = useRef<RaceInputState>({ ...EMPTY_INPUT })
  const keysRef = useRef<Set<string>>(new Set())
  const cheerRef = useRef(0.4)
  const announcerRef = useRef<AnnouncerEngine | null>(null)
  const calloutTimer = useRef<number | null>(null)
  const goTimer = useRef<number | null>(null)
  const completedRef = useRef(false)
  const chatterIndex = useRef(0)

  const showCallout = useCallback((text: string, tone: Callout['tone']) => {
    if (calloutTimer.current !== null) window.clearTimeout(calloutTimer.current)
    setCallout({ id: Date.now() + Math.random(), text, tone })
    calloutTimer.current = window.setTimeout(() => setCallout(null), 2700)
  }, [])

  const syncInput = useCallback(() => {
    const keys = keysRef.current
    const input = inputRef.current
    input.surge = keys.has('KeyW') || keys.has('ArrowUp')
    input.tuck = keys.has('KeyS') || keys.has('ArrowDown')
    const left = keys.has('KeyA') || keys.has('ArrowLeft')
    const right = keys.has('KeyD') || keys.has('ArrowRight')
    input.steer = (right ? 1 : 0) - (left ? 1 : 0)
    input.kick = keys.has('ShiftLeft') || keys.has('ShiftRight') || keys.has('KeyK')
    input.jump = keys.has('Space')
  }, [])

  // Announcer and audio boot. The race starts from a click, so the browser allows the booth to talk.
  useEffect(() => {
    const engine = new AnnouncerEngine(setCaption)
    announcerRef.current = engine
    const field = sim.runners.filter((runner) => !runner.isPlayer).map(toBooth)
    engine.speak(lineupLine(field, sim.event), 2)
    void audioEngine.start()
    audioEngine.setMuted(false)
    audioEngine.setCrowd(0.4)
    return () => {
      engine.stop()
      announcerRef.current = null
      audioEngine.stop()
      if (typeof window !== 'undefined' && window.speechSynthesis) {
        window.speechSynthesis.resume()
      }
    }
  }, [sim])

  // Countdown, starter pistol, and the live flag.
  useEffect(() => {
    let step = 3
    setCountdown(3)
    const interval = window.setInterval(() => {
      step -= 1
      if (step > 0) {
        setCountdown(step)
      } else {
        window.clearInterval(interval)
        setCountdown(0)
        setActive(true)
        audioEngine.playPistol()
        goTimer.current = window.setTimeout(() => setCountdown(null), 760)
      }
    }, 900)
    return () => {
      window.clearInterval(interval)
      if (goTimer.current !== null) window.clearTimeout(goTimer.current)
    }
  }, [])

  useEffect(() => {
    audioEngine.setMuted(muted)
    announcerRef.current?.setSpeechEnabled(!muted)
  }, [muted])

  useEffect(() => {
    if (paused) {
      keysRef.current.clear()
      Object.assign(inputRef.current, EMPTY_INPUT)
      if (typeof window !== 'undefined' && window.speechSynthesis) window.speechSynthesis.pause()
    } else if (typeof window !== 'undefined' && window.speechSynthesis) {
      window.speechSynthesis.resume()
    }
  }, [paused])

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null
      if (target && /INPUT|TEXTAREA|SELECT/.test(target.tagName)) return
      if (outcome) return
      if (event.code === 'Escape' || event.code === 'KeyP') {
        event.preventDefault()
        setPaused((value) => !value)
        return
      }
      if (event.code === 'KeyC') {
        event.preventDefault()
        setCameraMode((mode) => (mode === 'third' ? 'first' : 'third'))
        return
      }
      if (paused) return
      if (GAME_CODES.has(event.code)) {
        event.preventDefault()
        keysRef.current.add(event.code)
        syncInput()
      }
    }
    const handleKeyUp = (event: KeyboardEvent) => {
      if (GAME_CODES.has(event.code)) {
        keysRef.current.delete(event.code)
        syncInput()
      }
    }
    const handleBlur = () => {
      keysRef.current.clear()
      syncInput()
    }
    window.addEventListener('keydown', handleKeyDown)
    window.addEventListener('keyup', handleKeyUp)
    window.addEventListener('blur', handleBlur)
    return () => {
      window.removeEventListener('keydown', handleKeyDown)
      window.removeEventListener('keyup', handleKeyUp)
      window.removeEventListener('blur', handleBlur)
    }
  }, [outcome, paused, syncInput])

  useEffect(() => {
    return () => {
      if (calloutTimer.current !== null) window.clearTimeout(calloutTimer.current)
      if (goTimer.current !== null) window.clearTimeout(goTimer.current)
    }
  }, [])

  const handleSimEvent = useCallback(
    (simEvent: SimEvent, race: RaceSim) => {
      const announcer = announcerRef.current
      switch (simEvent.type) {
        case 'start': {
          showCallout('AND THEY’RE OFF', 'go')
          announcer?.speak(startLine(race.venue, race.player.name), 3)
          break
        }
        case 'bell': {
          const leader = getRunner(race, simEvent.leaderId)
          const second = getRunner(race, simEvent.secondId)
          audioEngine.ringBell(2)
          showCallout('BELL LAP', 'bell')
          if (leader) announcer?.speak(bellLine(toBooth(leader), second ? toBooth(second) : undefined, race.event), 3)
          break
        }
        case 'kick': {
          const rivalRow = race.getLeaderboard().find((row) => !row.isPlayer)
          const rival = rivalRow ? getRunner(race, rivalRow.id) : null
          showCallout('KICK', 'kick')
          announcer?.speak(kickLine(race.player.name, rival ? toBooth(rival) : undefined), 3)
          break
        }
        case 'draftStart': {
          const target = getRunner(race, simEvent.targetId)
          if (target) {
            showCallout(`DRAFT · ${target.name.split(' ').slice(-1)[0].toUpperCase()}`, 'draft')
            announcer?.speak(draftLine(toBooth(target)), 1)
          }
          break
        }
        case 'leaderChange': {
          const leader = getRunner(race, simEvent.leaderId)
          if (!leader) break
          if (leader.isPlayer) {
            showCallout('TAKE THE LEAD', 'lead')
            announcer?.speak(`${leader.name} takes the lead! Listen to this crowd!`, 2)
          } else {
            announcer?.speak(leaderLine(toBooth(leader), hud.lap, race.event), 1)
          }
          break
        }
        case 'redline':
          showCallout('EMPTY TANK · EASE OFF', 'warn')
          break
        case 'finish': {
          if (simEvent.runnerId !== 'player') break
          const sorted = [...race.runners].sort(
            (a, b) => (a.finishGameTime ?? Number.POSITIVE_INFINITY) - (b.finishGameTime ?? Number.POSITIVE_INFINITY),
          )
          const winner = sorted[0] ?? null
          const second = sorted[1] ?? null
          const place = race.player.place ?? simEvent.place
          showCallout(place === 1 ? 'WINNER' : 'FINISH', 'finish')
          audioEngine.playFinishSting()
          announcer?.speak(
            finishLine(
              race.player.name,
              place,
              winner ? toBooth(winner) : null,
              second ? toBooth(second) : null,
              race.venue,
              race.event,
            ),
            3,
          )
          break
        }
        case 'complete':
          break
      }
    },
    [hud.lap, showCallout],
  )

  const handleComplete = useCallback(() => {
    if (completedRef.current) return
    completedRef.current = true
    const place = sim.player.place ?? 1
    const result = completeRace(setup, place, sim.buildResultRows())
    if (result) {
      setOutcome(result)
      setPaused(false)
    }
  }, [completeRace, setup, sim])

  // The booth keeps finding a new competitor to talk about while the race is live.
  useEffect(() => {
    if (!active || paused || outcome) return
    const interval = window.setInterval(() => {
      const announcer = announcerRef.current
      if (!announcer) return
      const order = sim.getLeaderboard()
      if (!order.length) return
      const nonPlayer = order.filter((row) => !row.isPlayer)
      const rivalRow = nonPlayer[chatterIndex.current % Math.max(1, nonPlayer.length)]
      const rival = rivalRow ? getRunner(sim, rivalRow.id) : null
      const leaderRow = order[0]
      const leader = leaderRow ? getRunner(sim, leaderRow.id) : null
      chatterIndex.current += 1
      if (leaderRow?.isPlayer && rival) {
        announcer.speak(chaserLine(toBooth(rival), 2, sim.player.name), 1)
      } else if (rival && chatterIndex.current % 3 === 0) {
        announcer.speak(rivalLine(toBooth(rival), sim.player.name), 1)
      } else if (rival) {
        const position = order.findIndex((row) => row.id === rivalRow?.id) + 1
        announcer.speak(chaserLine(toBooth(rival), position, sim.player.name), 1)
      } else if (leader && !leader.isPlayer) {
        announcer.speak(leaderLine(toBooth(leader), hud.lap, sim.event), 1)
      }
    }, 6800)
    return () => window.clearInterval(interval)
  }, [active, paused, outcome, sim, hud.lap])

  const togglePause = useCallback(() => {
    if (!outcome) setPaused((value) => !value)
  }, [outcome])

  const toggleMute = useCallback(() => setMuted((value) => !value), [])
  const toggleCamera = useCallback(
    () => setCameraMode((mode) => (mode === 'third' ? 'first' : 'third')),
    [],
  )

  const leaveTo = useCallback(
    (destination: 'hub' | 'athlete') => {
      announcerRef.current?.stop()
      audioEngine.stop()
      if (typeof window !== 'undefined' && window.speechSynthesis) window.speechSynthesis.resume()
      if (destination === 'athlete') onViewAthlete()
      else onExit()
    },
    [onExit, onViewAthlete],
  )

  const restartRace = useCallback(() => {
    announcerRef.current?.stop()
    audioEngine.stop()
    if (typeof window !== 'undefined' && window.speechSynthesis) window.speechSynthesis.resume()
    onRestart()
  }, [onRestart])

  const setSteer = useCallback((value: number) => {
    inputRef.current.steer = value
  }, [])

  const setHold = useCallback((field: 'surge' | 'tuck' | 'kick', value: boolean) => {
    inputRef.current[field] = value
  }, [])

  const playerName = initialAthlete.name
  const playerTag = `#${(sim.player.lane + 1).toString().padStart(2, '0')}`
  const totalLaps = event.distance / event.lapDistance
  const fieldNames = useMemo(
    () => sim.runners.filter((runner) => !runner.isPlayer).map((runner) => `${runner.name} · ${runner.team}`),
    [sim],
  )
  const progressPercent = Math.round(hud.progress * 100)
  const clockText = formatTime(hud.clock, 1)
  const staminaLow = hud.stamina < 24
  const kickReady = hud.kickReady

  return (
    <div className="race-screen">
      <RaceScene
        sim={sim}
        athlete={initialAthlete}
        active={active}
        paused={paused}
        cameraMode={cameraMode}
        inputRef={inputRef}
        cheerRef={cheerRef}
        reducedMotion={reducedMotion}
        onHud={setHud}
        onSimEvent={handleSimEvent}
        onComplete={handleComplete}
      />

      <div className="race-vignette" aria-hidden="true" />

      <header className="race-topbar">
        <div className="race-broadcast-bug">
          <div className="race-brandline">
            <span className="race-live">
              <span className="live-dot" aria-hidden="true" />
              Live
            </span>
            <span className="race-brandname">STRIDE <span>World Tour</span></span>
          </div>
          <div className="race-eventline">
            <strong>{event.name}</strong>
            <span>{rank.name} · {venue.city}</span>
          </div>
        </div>

        <div className="race-clock-panel" aria-label={`Race clock ${clockText}`}>
          <span className="race-clock-label">{formatLapLabel(hud.lap, totalLaps, event.surface)}</span>
          <strong className="race-clock">{clockText}</strong>
          <div className="race-progress-track" aria-hidden="true">
            <div className="race-progress-fill" style={{ width: `${progressPercent}%` }} />
          </div>
          <span className="race-mobile-place">{hud.position} of {hud.fieldSize}</span>
        </div>

        <div className="race-controls">
          <button
            type="button"
            className="icon-button"
            onClick={toggleCamera}
            aria-label={cameraMode === 'third' ? 'Switch to first person camera' : 'Switch to third person camera'}
            title={cameraMode === 'third' ? 'Camera: chase (C)' : 'Camera: first person (C)'}
          >
            <Camera size={18} aria-hidden="true" />
          </button>
          <button
            type="button"
            className="icon-button"
            onClick={toggleMute}
            aria-label={muted ? 'Unmute sound' : 'Mute sound'}
            aria-pressed={muted}
            title={muted ? 'Sound off' : 'Sound on'}
          >
            {muted ? <VolumeX size={18} aria-hidden="true" /> : <Volume2 size={18} aria-hidden="true" />}
          </button>
          <button type="button" className="icon-button" onClick={togglePause} aria-label="Pause race" title="Pause (P)">
            <Pause size={18} aria-hidden="true" />
          </button>
        </div>
      </header>

      <aside className="race-leaderboard" aria-label="Live race order">
        <div className="race-leaderboard__head">
          <span>Live order</span>
          <span className="race-place">
            {hud.position}<small>/{hud.fieldSize}</small>
          </span>
        </div>
        <ol>
          {hud.leaderboard.map((row) => (
            <li key={row.id} className={row.isPlayer ? 'is-player' : undefined}>
              <span className="order-place">{row.place}</span>
              <span className="order-swatch" style={{ backgroundColor: row.isPlayer ? initialAthlete.colors.primary : '#9fb4c6' }} aria-hidden="true" />
              <span className="order-name">
                {row.isPlayer ? playerName : row.name}
                <small>{row.isPlayer ? 'You' : row.team}</small>
              </span>
              <span className="order-gap">{row.place === 1 ? 'Lead' : `+${row.gap.toFixed(1)}m`}</span>
            </li>
          ))}
        </ol>
      </aside>

      {callout && (
        <div key={callout.id} className={`race-callout tone-${callout.tone}`} role="status">
          <span>{callout.text}</span>
        </div>
      )}

      <div className="race-bottom">
        <div className="announcer-banner" aria-live="polite" aria-atomic="true">
          <div className="announcer-meta">
            <Mic size={14} aria-hidden="true" />
            <span>Track announcer</span>
            <span className={`audio-bars ${caption.speaking ? 'is-speaking' : ''}`} aria-hidden="true">
              <i /><i /><i /><i />
            </span>
          </div>
          <p>{caption.text}</p>
        </div>

        <div className="race-telemetry">
          <div className="race-player-card">
            <div className="player-bib" aria-hidden="true">
              <span>{playerTag}</span>
              <i />
            </div>
            <div>
              <span className="player-label">You</span>
              <strong>{playerName}</strong>
              <span className="player-team">{initialAthlete.team} · {initialAthlete.countryCode}</span>
            </div>
          </div>

          <div className="race-meters">
            <div className="meter">
              <div className="meter-head">
                <span>Stamina</span>
                <span>{Math.round(hud.stamina)}%</span>
              </div>
              <div className="meter-track">
                <div className={`meter-fill meter-stamina ${staminaLow ? 'is-low' : ''}`} style={{ width: `${hud.stamina}%` }} />
              </div>
            </div>
            <div className="meter">
              <div className="meter-head">
                <span>Kick</span>
                <span>{kickReady ? 'Ready' : `${Math.round(hud.kickMeter)}%`}</span>
              </div>
              <div className={`meter-track ${kickReady ? 'is-ready' : ''}`}>
                <div className="meter-fill meter-kick" style={{ width: `${hud.kickMeter}%` }} />
              </div>
            </div>
            <div className="meter-status">
              <span className={`status-chip ${hud.drafting ? 'is-on' : ''}`}>
                {hud.drafting ? `Draft · ${hud.draftTargetName?.split(' ').slice(-1)[0]}` : 'No draft'}
              </span>
              <span className={`status-chip ${hud.kicking ? 'is-kick' : ''}`}>{hud.kicking ? 'Kick active' : 'Hold surge to move'}</span>
              <span className="meter-hint">{progressPercent}% of race</span>
            </div>
          </div>
        </div>

        {active && !hud.playerFinished && !paused && !outcome && (
          <div className="touch-controls" aria-label="Touch race controls">
            <div className="touch-group">
              <button
                type="button"
                className="touch-button touch-steer"
                aria-label="Steer inward"
                onPointerDown={(e) => {
                  e.preventDefault()
                  e.currentTarget.setPointerCapture(e.pointerId)
                  setSteer(-1)
                }}
                onPointerUp={() => setSteer(0)}
                onPointerCancel={() => setSteer(0)}
                onPointerLeave={() => setSteer(0)}
              >
                <ChevronLeft size={25} aria-hidden="true" />
              </button>
              <button
                type="button"
                className="touch-button touch-steer"
                aria-label="Steer outward"
                onPointerDown={(e) => {
                  e.preventDefault()
                  e.currentTarget.setPointerCapture(e.pointerId)
                  setSteer(1)
                }}
                onPointerUp={() => setSteer(0)}
                onPointerCancel={() => setSteer(0)}
                onPointerLeave={() => setSteer(0)}
              >
                <ChevronRight size={25} aria-hidden="true" />
              </button>
            </div>
            <div className="touch-group touch-pace">
              <button
                type="button"
                className="touch-button touch-pace-button"
                onPointerDown={(e) => {
                  e.preventDefault()
                  e.currentTarget.setPointerCapture(e.pointerId)
                  setHold('tuck', true)
                }}
                onPointerUp={() => setHold('tuck', false)}
                onPointerCancel={() => setHold('tuck', false)}
                onPointerLeave={() => setHold('tuck', false)}
              >
                Tuck
              </button>
              <button
                type="button"
                className="touch-button touch-pace-button is-surge"
                onPointerDown={(e) => {
                  e.preventDefault()
                  e.currentTarget.setPointerCapture(e.pointerId)
                  setHold('surge', true)
                }}
                onPointerUp={() => setHold('surge', false)}
                onPointerCancel={() => setHold('surge', false)}
                onPointerLeave={() => setHold('surge', false)}
              >
                Surge
              </button>
            </div>
            <button
              type="button"
              className={`touch-button touch-kick ${kickReady ? 'is-ready' : ''}`}
              aria-label="Kick"
              onPointerDown={(e) => {
                e.preventDefault()
                e.currentTarget.setPointerCapture(e.pointerId)
                setHold('kick', true)
              }}
              onPointerUp={() => setHold('kick', false)}
              onPointerCancel={() => setHold('kick', false)}
              onPointerLeave={() => setHold('kick', false)}
            >
              Kick
            </button>
          </div>
      
        )}

        <div className="race-keyboard-hints">
          <span><kbd>W</kbd> surge</span>
          <span><kbd>S</kbd> tuck</span>
          <span><kbd>A</kbd><kbd>D</kbd> steer</span>
          <span><kbd>Shift</kbd> kick</span>
          <span><kbd>C</kbd> camera</span>
          <span><kbd>P</kbd> pause</span>
        </div>
      </div>

      {countdown !== null && (
        <div className="countdown-layer" aria-live="assertive">
          <div className="countdown-card">
            <p className="meta-line">
              <span className="mode-dot is-official" aria-hidden="true" />
              {rank.name} · {venue.name} · {venue.city}
            </p>
            <h2>{event.name}</h2>
            <div key={countdown} className="countdown-number">{countdown === 0 ? 'GO' : countdown}</div>
            <p className="countdown-note">Lane 3 · {initialAthlete.name} · {initialAthlete.team}</p>
            <div className="countdown-field">
              <span>In the field</span>
              <p>{fieldNames.join(' · ')}</p>
            </div>
          </div>
        </div>
      )}

      {paused && !outcome && (
        <div className="overlay-backdrop" role="dialog" aria-modal="true" aria-labelledby="pause-title">
          <div className="pause-panel">
            <span className="meta-line">
              <span className="mode-dot is-quick" aria-hidden="true" />
              Race paused
            </span>
            <h2 id="pause-title">Take a breath.</h2>
            <p>The clock is frozen. The crowd will wait.</p>
            <div className="pause-actions">
              <button type="button" className="btn btn-primary" onClick={() => setPaused(false)} autoFocus>
                <Play size={17} aria-hidden="true" />
                Resume
              </button>
              <button type="button" className="btn btn-secondary" onClick={restartRace}>
                <RotateCcw size={17} aria-hidden="true" />
                Restart race
              </button>
              <button type="button" className="btn btn-ghost" onClick={() => leaveTo('hub')}>
                <X size={17} aria-hidden="true" />
                Exit to hub
              </button>
            </div>
            <div className="pause-utility">
              <button type="button" className="text-button" onClick={toggleCamera}>
                <Camera size={16} aria-hidden="true" />
                {cameraMode === 'third' ? 'First-person camera' : 'Chase camera'}
              </button>
              <button type="button" className="text-button" onClick={toggleMute}>
                {muted ? <VolumeX size={16} aria-hidden="true" /> : <Volume2 size={16} aria-hidden="true" />}
                {muted ? 'Sound off' : 'Sound on'}
              </button>
            </div>
          </div>
        </div>
      )}

      {outcome && (
        <PostRaceOverlay
          outcome={outcome}
          playerName={playerName}
          onExit={() => leaveTo('hub')}
          onViewAthlete={() => leaveTo('athlete')}
          onRestart={restartRace}
        />
      )}

    </div>
  )
}

