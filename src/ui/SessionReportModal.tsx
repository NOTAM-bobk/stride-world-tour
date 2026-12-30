import { ModalShell } from './Modal';
import { Icon, type IconName } from './Icon';
import { useUiStore } from '../store/useUiStore';
import { formatMoney } from '../utils/format';
import type { ChangeRow } from '../types';

const KIND_ICON: Record<ChangeRow['kind'], IconName> = {
  xp: 'sparkle',
  money: 'briefcase',
  energy: 'heart',
  strain: 'shield',
  rating: 'trend',
  stat: 'dumbbell',
  gpa: 'book',
};

const KIND_COLOR: Record<ChangeRow['kind'], string> = {
  xp: 'text-cyan',
  money: 'text-lime',
  energy: 'text-gold',
  strain: 'text-flame-400',
  rating: 'text-gold',
  stat: 'text-lime',
  gpa: 'text-cyan',
};

function formatValue(row: ChangeRow, value: number): string {
  if (row.kind === 'money') return formatMoney(value);
  if (row.kind === 'gpa') return value.toFixed(2);
  if (row.kind === 'strain') return `${Math.round(value * 10) / 10}`;
  return `${Math.round(value * 10) / 10}`;
}

function formatDelta(row: ChangeRow): string {
  const sign = row.delta > 0 ? '+' : row.delta < 0 ? '−' : '';
  const abs = Math.abs(row.delta);
  if (row.kind === 'money') return `${sign}${formatMoney(abs)}`;
  if (row.kind === 'gpa') return `${sign}${abs.toFixed(2)}`;
  return `${sign}${Math.round(abs * 10) / 10}`;
}

/**
 * Clear before/after popup shown after every training session, life activity
 * or team-room task: XP, energy, strain, cash, rating and stat changes.
 */
export function SessionReportModal() {
  const report = useUiStore((s) => s.sessionReport);
  const showSessionReport = useUiStore((s) => s.showSessionReport);
  const navigate = useUiStore((s) => s.navigate);
  if (!report) return null;
  const close = () => showSessionReport(null);
  const kindLabel = report.kind === 'TRAINING' ? 'Training Report' : report.kind === 'LIFE' ? 'Life Report' : 'Team Report';

  return (
    <ModalShell title={report.title} eyebrow={kindLabel} onClose={close}>
      <p className="text-sm font-semibold text-chalk/65">{report.subtitle}</p>

      <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-4" data-testid="session-report-rows">
        {report.rows.map((row) => {
          const good = row.kind === 'strain' ? row.delta <= 0 : row.kind === 'money' ? row.delta >= 0 : row.delta >= 0;
          const color = row.delta === 0 ? 'text-chalk/70' : good ? KIND_COLOR[row.kind] : 'text-berry';
          return (
            <div key={`${row.kind}-${row.label}`} className="border border-white/10 bg-white/[0.035] p-3 clip-corner">
              <div className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-widest text-chalk/55">
                <Icon name={KIND_ICON[row.kind] ?? 'sparkle'} className={`h-3.5 w-3.5 ${color}`} /> {row.label}
              </div>
              <div className={`mt-1 font-display text-2xl font-black leading-none num ${color}`}>{formatDelta(row)}</div>
              <div className="mt-1 text-[11px] font-bold leading-snug text-chalk/60 num">
                {formatValue(row, row.before)} → {formatValue(row, row.after)}
              </div>
            </div>
          );
        })}
      </div>

      {report.unlocked.length > 0 && (
        <div className="mt-4 rounded-xl border-2 border-gold/40 bg-gold/[0.08] p-3">
          <div className="label text-gold mb-1.5">Achievements unlocked</div>
          <div className="flex flex-wrap gap-1.5">
            {report.unlocked.map((a) => (
              <span key={a.id} className="chip bg-gold/20 text-gold">
                <Icon name="trophy" className="h-3.5 w-3.5" /> {a.name} · +{a.xp} XP
                {a.money > 0 ? ` · +${formatMoney(a.money)}` : ''}
              </span>
            ))}
          </div>
        </div>
      )}

      {report.notes.length > 0 && (
        <ul className="mt-4 flex flex-col gap-1.5 text-sm text-chalk/75">
          {report.notes.map((n, i) => (
            <li key={i} className="flex items-start gap-2">
              <Icon name="check" className="mt-0.5 h-4 w-4 shrink-0 text-lime" />
              <span>{n}</span>
            </li>
          ))}
        </ul>
      )}

      <div className="mt-5 flex flex-col gap-2 sm:flex-row">
        <button type="button" className="btn-lime flex-1 !py-3.5" onClick={close} data-testid="session-report-ok">
          Continue
        </button>
        <button
          type="button"
          className="btn-ghost !py-3.5"
          onClick={() => {
            close();
            navigate('stats');
          }}
        >
          <Icon name="trend" className="h-4 w-4" /> Career Stats
        </button>
      </div>
    </ModalShell>
  );
}
