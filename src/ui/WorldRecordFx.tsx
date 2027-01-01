import { useEffect, useState, type CSSProperties } from 'react';
import { formatTime } from '../utils/format';
import { Flag } from './Flag';
import { Icon } from './Icon';

interface WorldRecordFxProps {
  eventName: string;
  time: number;
  meetName: string;
  countryCode: string;
  /** Called after the celebration has fully faded out. */
  onDone?: () => void;
}

const SPARK_COLORS = ['#FFD23F', '#FFE680', '#F6F1FF', '#3BE8FF', '#FFF8D6', '#FF7189'];
const SPARK_COUNT = 34;

interface Spark {
  dx: number;
  dy: number;
  rot: number;
  delay: number;
  dur: number;
  size: number;
  color: string;
  round: boolean;
}

/** Gold bursts that fly out of the centre of the record banner. Deterministic. */
function makeSparks(): Spark[] {
  const out: Spark[] = [];
  for (let i = 0; i < SPARK_COUNT; i++) {
    const angle = (i / SPARK_COUNT) * Math.PI * 2 + ((i * 37) % 11) * 0.05;
    const dist = 170 + ((i * 53) % 210);
    out.push({
      dx: Math.round(Math.cos(angle) * dist),
      dy: Math.round(Math.sin(angle) * dist * 0.72 + 90),
      rot: 240 + ((i * 97) % 620),
      delay: 0.05 + ((i * 13) % 9) * 0.022,
      dur: 1.15 + ((i * 7) % 6) * 0.1,
      size: 6 + ((i * 5) % 7),
      color: SPARK_COLORS[i % SPARK_COLORS.length],
      round: i % 4 === 0,
    });
  }
  return out;
}

const SPARKS = makeSparks();

/**
 * One-off world record celebration. It plays over the post-race screen:
 * a gold flash, turning rays, flying sparks and a record banner that slams
 * in, then the whole layer fades away on its own. Purely decorative.
 */
export function WorldRecordFx({ eventName, time, meetName, countryCode, onDone }: WorldRecordFxProps) {
  const [leaving, setLeaving] = useState(false);
  const [gone, setGone] = useState(false);

  useEffect(() => {
    const fade = window.setTimeout(() => setLeaving(true), 3600);
    const done = window.setTimeout(() => {
      setGone(true);
      onDone?.();
    }, 4100);
    return () => {
      window.clearTimeout(fade);
      window.clearTimeout(done);
    };
    // Run once per world record moment.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (gone) return null;

  return (
    <div
      className={`pointer-events-none fixed inset-0 z-[70] overflow-hidden ${leaving ? 'wr-out' : ''}`}
      aria-hidden="true"
      data-testid="world-record-fx"
    >
      <div
        className="wr-flash absolute inset-0"
        style={{ background: 'radial-gradient(circle at 50% 42%, rgba(255,230,128,0.9), rgba(255,210,63,0.3) 34%, transparent 68%)' }}
      />
      <div
        className="wr-rays absolute left-1/2 top-[42%] h-[170vmax] w-[170vmax] -translate-x-1/2 -translate-y-1/2"
        style={{
          background: 'repeating-conic-gradient(from 0deg, rgba(255,210,63,0.2) 0deg 6deg, transparent 6deg 15deg)',
          maskImage: 'radial-gradient(circle, #000 0%, transparent 60%)',
          WebkitMaskImage: 'radial-gradient(circle, #000 0%, transparent 60%)',
        }}
      />
      {SPARKS.map((s, i) => (
        <span
          key={i}
          className={`wr-spark${s.round ? ' rounded-full' : ''}`}
          style={
            {
              width: s.size,
              height: s.round ? s.size : s.size * 1.7,
              backgroundColor: s.color,
              animationDelay: `${s.delay}s`,
              animationDuration: `${s.dur}s`,
              ['--dx' as string]: `${s.dx}px`,
              ['--dy' as string]: `${s.dy}px`,
              ['--rot' as string]: `${s.rot}deg`,
            } as CSSProperties
          }
        />
      ))}

      <div className="absolute inset-x-0 top-[42%] flex -translate-y-1/2 justify-center px-4">
        <div className="wr-slam relative flex flex-col items-center rounded-2xl border-4 border-gold bg-ink-950/[0.94] px-6 py-5 text-center shadow-[0_10px_0_rgba(3,2,18,0.65),0_0_90px_rgba(255,210,63,0.45)] sm:px-12 sm:py-7">
          <div className="flex items-center gap-2 font-pixel text-xs font-bold uppercase tracking-[0.22em] text-gold sm:text-sm">
            <Icon name="trophy" className="h-4 w-4 sm:h-5 sm:w-5" /> History made
          </div>
          <div className="wr-shine mt-1 font-display text-6xl leading-[0.85] tracking-wide sm:text-8xl lg:text-9xl">
            WORLD RECORD
          </div>
          <div className="mt-2.5 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 font-display text-3xl leading-none sm:text-4xl">
            <Flag code={countryCode} className="h-5 w-8" />
            <span>{eventName}</span>
            <span className="num text-gold">{formatTime(time)}</span>
          </div>
          <div className="mt-1.5 font-pixel text-[11px] font-bold uppercase tracking-wide text-chalk/65 sm:text-sm">
            {meetName}
          </div>
        </div>
      </div>
    </div>
  );
}
