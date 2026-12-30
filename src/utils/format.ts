import type { Season } from '../types'

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

export function formatTime(seconds: number, precision: 1 | 2 = 1): string {
  const safe = Number.isFinite(seconds) ? Math.max(0, seconds) : 0
  const factor = precision === 1 ? 10 : 100
  const total = Math.round(safe * factor)
  const whole = Math.floor(total / factor)
  const fraction = String(total % factor).padStart(precision, '0')
  const hours = Math.floor(whole / 3600)
  const minutes = Math.floor((whole % 3600) / 60)
  const secs = whole % 60
  if (hours > 0) {
    return `${hours}:${String(minutes).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${fraction}`
  }
  return `${minutes}:${String(secs).padStart(2, '0')}.${fraction}`
}

export function formatGap(delta: number): string {
  if (delta <= 0.005) return '—'
  return `+${delta.toFixed(delta >= 10 ? 1 : 2)}`
}

export function formatMoney(amount: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  }).format(Math.round(amount))
}

export function formatCompactMoney(amount: number): string {
  if (amount >= 10000) return `$${(amount / 1000).toFixed(amount % 1000 === 0 ? 0 : 1)}k`
  return `$${Math.round(amount).toLocaleString('en-US')}`
}

export function seasonForWeek(week: number): Season {
  if (week <= 14) return 'XC'
  if (week <= 18) return 'BREAK'
  if (week <= 32) return 'INDOOR'
  if (week <= 48) return 'OUTDOOR'
  return 'BREAK'
}

export function seasonName(season: Season): string {
  switch (season) {
    case 'XC':
      return 'Cross Country'
    case 'INDOOR':
      return 'Indoor Track'
    case 'OUTDOOR':
      return 'Outdoor Track'
    case 'BREAK':
      return 'Base & Break'
  }
}

export function seasonPhase(week: number): { title: string; label: string; index: number } {
  if (week <= 14) return { title: 'Fall Cross Country', label: 'Cross Country', index: 0 }
  if (week <= 18) return { title: 'Winter Base Block', label: 'Base block', index: 1 }
  if (week <= 32) return { title: 'Indoor Track', label: 'Indoor track', index: 2 }
  if (week <= 48) return { title: 'Outdoor Track', label: 'Outdoor track', index: 3 }
  return { title: 'Year-End Break', label: 'Break', index: 4 }
}

export function ordinal(place: number): string {
  const mod100 = place % 100
  if (mod100 >= 11 && mod100 <= 13) return `${place}th`
  switch (place % 10) {
    case 1:
      return `${place}st`
    case 2:
      return `${place}nd`
    case 3:
      return `${place}rd`
    default:
      return `${place}th`
  }
}

export function formatLapLabel(lap: number, totalLaps: number, surface: 'track' | 'grass'): string {
  const base = surface === 'grass' ? 'Loop' : 'Lap'
  const shownTotal = Number.isInteger(totalLaps) ? totalLaps : totalLaps.toFixed(2)
  return `${base} ${Math.min(lap, Math.ceil(totalLaps))} / ${shownTotal}`
}

export function titleCase(value: string): string {
  return value.replace(/\b\w/g, (c) => c.toUpperCase())
}
