/** Race clock formatting. All times in seconds. */

export function formatTime(seconds: number, decimals = 2): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '--';
  if (seconds >= 60) {
    const m = Math.floor(seconds / 60);
    const s = seconds - m * 60;
    return `${m}:${s.toFixed(decimals).padStart(decimals > 0 ? decimals + 3 : 2, '0')}`;
  }
  return seconds.toFixed(decimals);
}

export function formatGap(seconds: number): string {
  if (!Number.isFinite(seconds)) return '--';
  return `+${seconds.toFixed(2)}`;
}

export function formatMoney(value: number): string {
  const sign = value < 0 ? '-' : '';
  return `${sign}$${Math.abs(Math.round(value)).toLocaleString('en-US')}`;
}

export function formatXp(value: number): string {
  return `${Math.round(value).toLocaleString('en-US')} XP`;
}

export function ordinal(n: number): string {
  const s = ['th', 'st', 'nd', 'rd'];
  const v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
}

export function placementLabel(n: number): string {
  if (n === 1) return '1st';
  if (n === 2) return '2nd';
  if (n === 3) return '3rd';
  return `${n}th`;
}

export function formatDateLabel(year: number, week: number): string {
  return `Y${year} · W${String(week).padStart(2, '0')}`;
}

export function formatHeight(cm: number): string {
  const totalIn = Math.round(cm / 2.54);
  const ft = Math.floor(totalIn / 12);
  const inch = totalIn % 12;
  return `${cm} cm (${ft}'${inch}")`;
}

export function formatElevation(m: number): string {
  if (m >= 1000) return `${(m / 1000).toFixed(2)} km`;
  return `${Math.round(m)} m`;
}

export function formatPacePerKph(kph: number): string {
  return `${Math.round(kph)} km/h`;
}
