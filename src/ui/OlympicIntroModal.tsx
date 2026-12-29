import { ModalShell } from './Modal';
import { Icon } from './Icon';
import { Flag } from './Flag';
import { useUiStore } from '../store/useUiStore';
import { ANNOUNCER_LINES } from '../data/announcerLines';
import { audioEngine } from '../audio/AudioEngine';

const RINGS: { cx: number; cy: number; color: string }[] = [
  { cx: 20, cy: 17, color: '#0081C8' },
  { cx: 42, cy: 17, color: '#FCB131' },
  { cx: 64, cy: 17, color: '#E5E7EB' },
  { cx: 31, cy: 29, color: '#00A651' },
  { cx: 53, cy: 29, color: '#EE334E' },
];

/** Flavour card shown before every Olympic race: the Opening Ceremony for the heat, the medal final for the final. */
export function OlympicIntroModal({ onClose }: { onClose: () => void }) {
  const setup = useUiStore((s) => s.pendingStart);
  const confirm = useUiStore((s) => s.confirmOlympicIntro);
  if (!setup) return null;

  const isFinal = setup.meet.stage === 'FINAL';
  const line = ANNOUNCER_LINES.olympicIntro[isFinal ? 1 : 0];

  return (
    <ModalShell
      title="The Olympic Games"
      eyebrow={isFinal ? 'Medal final · Olympic Games' : 'Opening Ceremony · Olympic Games'}
      onClose={onClose}
      headerAccent="#FFD86B"
    >
      <div className="mb-4 flex items-center justify-between gap-4 border border-gold/35 bg-gradient-to-r from-gold/20 via-gold/5 to-transparent p-4 clip-corner">
        <div className="min-w-0">
          <div className="label text-gold">Host city</div>
          <div className="h-display text-4xl leading-[0.9]">{setup.venue.city}</div>
          <div className="mt-1 truncate text-xs text-chalk/60">
            {setup.venue.name} · {setup.venue.capacity} seats · Elev. {setup.venue.elevation} m
          </div>
        </div>
        <svg viewBox="0 0 84 44" className="h-14 w-28 shrink-0" aria-hidden="true">
          {RINGS.map((r, i) => (
            <circle key={i} cx={r.cx} cy={r.cy} r={10} fill="none" stroke={r.color} strokeWidth={3.2} />
          ))}
        </svg>
      </div>

      <div className="mb-4 flex flex-wrap items-center gap-1.5">
        <span className="chip inline-flex items-center gap-1.5 bg-white/10 text-chalk/85">
          <Flag code={setup.playerCountryCode} className="h-3.5 w-5" /> {setup.playerCountry}
        </span>
        <span className="chip bg-gold/20 text-gold">{setup.event.name}</span>
        <span className="chip bg-white/10 text-chalk/75">{isFinal ? 'Medal final' : 'Round 1 heat'}</span>
        {setup.rival && (
          <span className="chip bg-white/10 text-chalk/75">
            Rival: {setup.rival.name} ({setup.rival.countryCode})
          </span>
        )}
      </div>

      <p className="text-base font-semibold leading-relaxed text-chalk">“{line}”</p>
      <p className="mt-2 text-sm leading-relaxed text-chalk/65">
        {isFinal
          ? 'One race decides the medals. Stay patient, pick your moment, and leave everything on the track.'
          : 'The whole world is watching. Finish in the top six to reach the medal final.'}
      </p>

      <div className="mt-5 flex flex-col gap-2.5 sm:flex-row">
        <button
          type="button"
          className="btn-lime flex-1"
          onClick={() => {
            audioEngine.playUI('confirm');
            confirm();
          }}
        >
          <Icon name="flag" className="h-4 w-4" /> {isFinal ? 'Line up for the final' : 'Enter the stadium'}
        </button>
        <button type="button" className="btn-ghost sm:w-36" onClick={onClose}>
          Not yet
        </button>
      </div>
    </ModalShell>
  );
}
