import { useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import { ArrowLeft, ArrowRight, Check } from 'lucide-react'
import {
  CELEBRATIONS,
  COUNTRIES,
  COUNTRY_BY_CODE,
  JERSEY_PRESETS,
  SPECIALTIES,
  STAT_META,
} from '../data/countries'
import { RANKS } from '../data/ranks'
import { useGameStore } from '../store/useGameStore'
import type { CelebrationId, SpecialtyId, StatKey } from '../types'
import { startingStats } from '../utils/game'

interface CreationScreenProps {
  onBack: () => void
}

const PREVIEW_STATS: StatKey[] = ['topSpeed', 'stamina', 'kick', 'form', 'acceleration', 'jump', 'recovery']

export function CreationScreen({ onBack }: CreationScreenProps) {
  const createAthlete = useGameStore((state) => state.createAthlete)
  const [name, setName] = useState('Jordan Vale')
  const [division, setDivision] = useState<'women' | 'men'>('women')
  const [countryCode, setCountryCode] = useState('USA')
  const [team, setTeam] = useState('Riverside High')
  const [specialty, setSpecialty] = useState<SpecialtyId>('mid')
  const [presetIndex, setPresetIndex] = useState(0)
  const [celebration, setCelebration] = useState<CelebrationId>('fist')

  const stats = useMemo(() => startingStats(specialty), [specialty])
  const overall = Math.round(Object.values(stats).reduce((sum, v) => sum + v, 0) / 7)
  const country = COUNTRY_BY_CODE[countryCode] ?? COUNTRIES[0]
  const colors = JERSEY_PRESETS[presetIndex]
  const specialtyInfo = SPECIALTIES.find((item) => item.id === specialty) ?? SPECIALTIES[0]
  const displayName = name.trim() || 'Jordan Vale'
  const displayTeam = team.trim() || 'Riverside High'
  const rank = RANKS.HS_JV

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    createAthlete({
      name: displayName,
      division,
      countryCode,
      team: displayTeam,
      colors: { primary: colors.primary, secondary: colors.secondary },
      specialty,
      celebration,
    })
    onBack()
  }

  return (
    <div className="creation-screen">
      <header className="creation-top">
        <div className="brand">
          <span className="brand-mark" aria-hidden="true">
            <i /><i /><i /><i />
          </span>
          <span className="brand-type">
            <strong>STRIDE</strong>
            <small>World Tour</small>
          </span>
        </div>
        <button type="button" className="text-button" onClick={onBack}>
          <ArrowLeft size={17} aria-hidden="true" />
          Back to title
        </button>
      </header>

      <div className="creation-layout">
        <form className="creation-form" onSubmit={handleSubmit}>
          <div className="creation-head">
            <p className="meta-line">
              <span className="mode-dot is-official" aria-hidden="true" />
              New career · Week 1
            </p>
            <h1>Build your runner.</h1>
            <p>
              You start at {displayTeam || 'your school'} as a <strong>{rank.name}</strong> athlete. Your kit, country, and specialty carry into every race.
            </p>
          </div>

          <section className="form-section" aria-labelledby="identity-title">
            <div className="form-section__head">
              <h2 id="identity-title">Identity</h2>
              <span>01</span>
            </div>
            <div className="form-grid form-grid--two">
              <label className="field">
                <span>Athlete name</span>
                <input
                  type="text"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  maxLength={28}
                  autoComplete="off"
                  placeholder="Jordan Vale"
                />
              </label>
              <label className="field">
                <span>School or club</span>
                <input
                  type="text"
                  value={team}
                  onChange={(event) => setTeam(event.target.value)}
                  maxLength={28}
                  autoComplete="off"
                  placeholder="Riverside High"
                />
              </label>
              <fieldset className="field field--fieldset">
                <legend>Division</legend>
                <div className="segmented" role="group" aria-label="Division">
                  <button
                    type="button"
                    className={division === 'women' ? 'is-active' : ''}
                    aria-pressed={division === 'women'}
                    onClick={() => setDivision('women')}
                  >
                    Women’s field
                  </button>
                  <button
                    type="button"
                    className={division === 'men' ? 'is-active' : ''}
                    aria-pressed={division === 'men'}
                    onClick={() => setDivision('men')}
                  >
                    Men’s field
                  </button>
                </div>
              </fieldset>
              <label className="field">
                <span>Country</span>
                <select value={countryCode} onChange={(event) => setCountryCode(event.target.value)}>
                  {COUNTRIES.map((item) => (
                    <option key={item.code} value={item.code}>
                      {item.flag} {item.name}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          </section>

          <section className="form-section" aria-labelledby="specialty-title">
            <div className="form-section__head">
              <h2 id="specialty-title">Specialty</h2>
              <span>02</span>
            </div>
            <div className="specialty-grid" role="group" aria-label="Main event specialty">
              {SPECIALTIES.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className={`specialty-option ${specialty === item.id ? 'is-active' : ''}`}
                  aria-pressed={specialty === item.id}
                  onClick={() => setSpecialty(item.id)}
                >
                  <span className="specialty-option__top">
                    <strong>{item.name}</strong>
                    {specialty === item.id && <Check size={17} aria-hidden="true" />}
                  </span>
                  <span className="specialty-option__blurb">{item.blurb}</span>
                  <small>{item.events}</small>
                </button>
              ))}
            </div>
          </section>

          <section className="form-section" aria-labelledby="kit-title">
            <div className="form-section__head">
              <h2 id="kit-title">Kit and celebration</h2>
              <span>03</span>
            </div>
            <fieldset className="field field--fieldset">
              <legend>Team colors</legend>
              <div className="swatch-grid" role="group" aria-label="Team color presets">
                {JERSEY_PRESETS.map((preset, index) => (
                  <button
                    key={preset.name}
                    type="button"
                    className={`swatch-option ${presetIndex === index ? 'is-active' : ''}`}
                    aria-pressed={presetIndex === index}
                    aria-label={`${preset.name} colors`}
                    onClick={() => setPresetIndex(index)}
                  >
                    <span className="swatch-option__chip" style={{ backgroundColor: preset.primary }}>
                      <i style={{ backgroundColor: preset.secondary }} />
                    </span>
                    <span>{preset.name}</span>
                  </button>
                ))}
              </div>
            </fieldset>
            <label className="field field--narrow">
              <span>Finish-line celebration</span>
              <select value={celebration} onChange={(event) => setCelebration(event.target.value as CelebrationId)}>
                {CELEBRATIONS.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name} — {item.blurb}
                  </option>
                ))}
              </select>
            </label>
          </section>

          <div className="creation-submit">
            <button type="submit" className="btn btn-primary btn-lg">
              Start career
              <ArrowRight size={20} aria-hidden="true" />
            </button>
            <p>Your career saves on this device as you play.</p>
          </div>
        </form>

        <aside className="creation-preview" aria-label="Runner preview">
          <div className="pass-card" style={{ backgroundColor: colors.primary }}>
            <div className="pass-card__top">
              <span>{country.flag} {country.code}</span>
              <span>{rank.shortName}</span>
            </div>
            <div className="pass-card__bib" aria-hidden="true">
              <span>01</span>
              <small>World Tour</small>
            </div>
            <div className="pass-card__name">
              <small>{division === 'women' ? 'Women’s field' : 'Men’s field'} · {specialtyInfo.name}</small>
              <strong>{displayName}</strong>
              <span>{displayTeam}</span>
            </div>
            <div className="pass-card__stripe" style={{ backgroundColor: colors.secondary }}>
              <span>STRIDE</span>
              <span>World Tour</span>
              <span>{country.name}</span>
            </div>
          </div>

          <div className="preview-panel">
            <div className="preview-panel__head">
              <div>
                <span className="meta-line">Starting profile</span>
                <strong>{specialtyInfo.name} specialist</strong>
              </div>
              <div className="preview-ovr">
                <span>OVR</span>
                <strong>{overall}</strong>
              </div>
            </div>
            <div className="preview-stats">
              {PREVIEW_STATS.map((key) => (
                <div key={key} className="preview-stat">
                  <div className="preview-stat__head">
                    <span>{STAT_META[key].label}</span>
                    <strong>{stats[key]}</strong>
                  </div>
                  <div className="preview-stat__track">
                    <i style={{ width: `${stats[key]}%` }} />
                  </div>
                </div>
              ))}
            </div>
            <p className="preview-note">
              {celebration === 'tape' && 'Celebration: arms out through the tape.'}
              {celebration === 'fist' && 'Celebration: a sharp fist pump to the crowd.'}
              {celebration === 'sky' && 'Celebration: one finger to the floodlights.'}
              {celebration === 'bow' && 'Celebration: a low bow to the stands.'}
            </p>
          </div>
        </aside>
      </div>
    </div>
  )
}
