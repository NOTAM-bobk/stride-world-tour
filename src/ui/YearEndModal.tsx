import { ModalShell } from './Modal';
import { Icon } from './Icon';
import { useUiStore } from '../store/useUiStore';
import { useGameStore } from '../store/useGameStore';
import { hofSummary, HOF_THRESHOLD } from '../simulation/progress';

export function YearEndModal({ onClose }: { onClose: () => void }) {
  const info = useUiStore((s) => s.yearEndInfo);
  const openModal = useUiStore((s) => s.openModal);
  const career = useGameStore((s) => s.career);
  if (!info || !career) return null;

  const hof = hofSummary(career);
  const pct = Math.min(100, Math.round((hof.score / HOF_THRESHOLD) * 100));
  const retired = career.retired;

  const handleRetireClick = () => {
    // Close the year-end sheet first so the retire confirmation sits on top cleanly.
    useUiStore.getState().closeModal();
    openModal('retire');
  };

  return (
    <ModalShell title={`Year ${info.year} in Review`} eyebrow="Season awards · Career check-in" onClose={onClose} headerAccent="#FFC53D">
      <div className="grid gap-3 sm:grid-cols-3 mb-5">
        <div className="border border-white/10 bg-white/[0.03] p-3 clip-corner">
          <div className="label">Hall of Fame case</div>
          <div className="font-display text-4xl font-black leading-none num text-gold">{hof.score}</div>
          <div className="text-xs text-chalk/50">of {HOF_THRESHOLD} points needed</div>
        </div>
        <div className="border border-white/10 bg-white/[0.03] p-3 clip-corner">
          <div className="label">Age</div>
          <div className="font-display text-4xl font-black leading-none num">{info.age}</div>
          <div className="text-xs text-chalk/50">{info.age >= 26 ? 'Retirement available' : 'Prime years ahead'}</div>
        </div>
        <div className="border border-white/10 bg-white/[0.03] p-3 clip-corner">
          <div className="label">Medals</div>
          <div className="font-display text-3xl font-black leading-none num">
            <span className="text-gold">{hof.olympicMedals.gold + hof.worldMedals.gold}</span>
            <span className="text-chalk/40 text-xl"> gold</span>
          </div>
          <div className="text-xs text-chalk/50">Olympic + World titles</div>
        </div>
      </div>

      <div className="mb-2 flex items-center justify-between text-xs font-bold uppercase tracking-wider text-chalk/50">
        <span>Progress to Hall of Fame ({HOF_THRESHOLD})</span>
        <span className="num">{hof.score}/{HOF_THRESHOLD}</span>
      </div>
      <div className="meter h-3 mb-5">
        <span className={hof.inducted ? 'bg-gold' : 'bg-cyan'} style={{ width: `${pct}%` }} />
      </div>

      {info.promotedTo && (
        <div className="mb-4 border border-gold/40 bg-gold/10 p-3.5 clip-corner">
          <div className="label text-gold">Rank update</div>
          <div className="font-display text-2xl font-extrabold uppercase">{info.promotedTo}</div>
        </div>
      )}

      <div className="mb-5">
        <div className="label mb-2">Season notes</div>
        <ul className="flex flex-col gap-1.5">
          {info.lines.map((line, i) => (
            <li key={i} className="flex items-start gap-2 text-sm text-chalk/80">
              <Icon name="check" className="mt-0.5 h-3.5 w-3.5 shrink-0 text-lime" />
              <span>{line}</span>
            </li>
          ))}
        </ul>
      </div>

      <div className="flex flex-col gap-2.5 sm:flex-row">
        <button type="button" className="btn-primary flex-1" onClick={onClose}>
          Continue <Icon name="chevronRight" className="h-4 w-4" />
        </button>
        {info.canRetire && !retired && (
          <button type="button" className="btn-ghost flex-1" onClick={handleRetireClick}>
            <Icon name="trophy" className="h-4 w-4" /> {hof.inducted ? 'Retire & submit Hall of Fame case' : 'Consider retirement'}
          </button>
        )}
      </div>
      {!info.canRetire && (
        <p className="mt-3 text-xs text-chalk/45">
          Retirement opens at age 26 at the year-end review. Keep building your case — every title, record and medal adds points.
        </p>
      )}
    </ModalShell>
  );
}

export function RetireModal({ onClose }: { onClose: () => void }) {
  const career = useGameStore((s) => s.career);
  const retire = useGameStore((s) => s.retire);
  const navigate = useUiStore((s) => s.navigate);
  const closeModal = useUiStore((s) => s.closeModal);
  const toast = useUiStore((s) => s.showToast);
  if (!career) return null;

  const hof = hofSummary(career);
  const pct = Math.min(100, Math.round((hof.score / HOF_THRESHOLD) * 100));
  const canRetire = career.age >= 26 && !career.retired;

  const confirm = () => {
    const res = retire();
    if (res.error) {
      toast(res.error, 'warn');
      return;
    }
    closeModal();
    toast(res.message ?? 'Career complete.', res.plaque ? 'gold' : 'info');
    navigate('hall');
  };

  return (
    <ModalShell title="Retire?" eyebrow="Hang up the spikes" onClose={onClose} headerAccent="#E8552F">
      {career.retired ? (
        <div>
          <p className="text-sm text-chalk/70">This career is already complete. Visit the Hall of Fame to see your legacy.</p>
          <button type="button" className="btn-primary mt-4" onClick={onClose}>
            Close
          </button>
        </div>
      ) : (
        <>
          <p className="text-sm leading-relaxed text-chalk/75 mb-4">
            Retirement ends <span className="font-bold text-chalk">{career.profile.name}</span>&apos;s career. If your Hall of Fame score
            reaches <span className="font-bold text-gold">{HOF_THRESHOLD}</span>, a plaque with your name goes into the Trophy Room for
            every future career to see. This cannot be undone.
          </p>
          <div className="border border-white/10 bg-white/[0.03] p-4 clip-corner mb-4">
            <div className="flex items-end justify-between mb-2">
              <span className="label">Hall of Fame score</span>
              <span className="font-display text-3xl font-black leading-none num text-gold">
                {hof.score}
                <span className="text-base text-chalk/40">/{HOF_THRESHOLD}</span>
              </span>
            </div>
            <div className="meter h-3">
              <span className={hof.inducted ? 'bg-gold' : 'bg-cyan'} style={{ width: `${pct}%` }} />
            </div>
            <div className="mt-2.5 flex flex-col gap-1">
              {hof.breakdown.length === 0 && <div className="text-xs text-chalk/45">No Hall of Fame points yet.</div>}
              {hof.breakdown.map((b) => (
                <div key={b.label} className="flex items-center justify-between text-xs">
                  <span className="text-chalk/60">{b.label}</span>
                  <span className="font-bold num text-chalk/80">+{b.points}</span>
                </div>
              ))}
            </div>
            <div className={`mt-3 chip ${hof.inducted ? 'bg-gold text-ink-900' : 'bg-white/10 text-chalk/65'}`}>
              {hof.inducted ? 'Hall of Fame plaque secured' : `${HOF_THRESHOLD - hof.score} points short of induction`}
            </div>
          </div>

          {canRetire ? (
            <div className="flex flex-col gap-2.5 sm:flex-row">
              <button type="button" className="btn-primary flex-1" onClick={confirm}>
                <Icon name="trophy" className="h-4 w-4" /> Retire & submit case
              </button>
              <button type="button" className="btn-ghost flex-1" onClick={onClose}>
                Keep Racing
              </button>
            </div>
          ) : (
            <>
              <p className="mb-3 text-sm font-semibold text-gold">
                You can retire from age 26. {career.profile.name} is {career.age}. Keep writing the story.
              </p>
              <button type="button" className="btn-ghost w-full" onClick={onClose}>
                Back to the season
              </button>
            </>
          )}
          <p className="mt-3 text-[11px] text-chalk/40">
            Your career autosaves in this browser. Export a save from Settings to keep a backup.
          </p>
        </>
      )}
    </ModalShell>
  );
}
