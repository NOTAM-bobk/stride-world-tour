import { RANKS } from '../data/ranks';
import { useGameStore } from '../store/useGameStore';
import { useUiStore } from '../store/useUiStore';
import { Flag } from './Flag';
import { Icon } from './Icon';
import { audioEngine } from '../audio/AudioEngine';

const TICKER = ['Sprints', 'Middle distance', 'Steeplechase', 'Cross country', 'Olympic finals'];

/** Scrolling flavour ticker under the tagline. The second group is a copy for the seamless loop. */
function Ticker() {
  const group = (hidden: boolean) => (
    <div className="marquee-group" aria-hidden={hidden || undefined}>
      {TICKER.map((word) => (
        <span
          key={word}
          className="inline-flex items-center gap-5 font-pixel text-sm font-bold uppercase tracking-[0.16em] text-chalk/70"
        >
          {word}
          <span className="inline-block h-1.5 w-1.5 rotate-45 bg-flame-400" />
        </span>
      ))}
    </div>
  );
  return (
    <div className="marquee mt-6 w-full max-w-md rounded-lg border-2 border-ink-700 bg-ink-900/70 py-2.5">
      <div className="marquee-track">
        {group(false)}
        {group(true)}
      </div>
    </div>
  );
}

export function TitleScreen() {
  const career = useGameStore((s) => s.career);
  const trophyRoom = useGameStore((s) => s.trophyRoom);
  const navigate = useUiStore((s) => s.navigate);

  const hasActive = !!career && !career.retired;
  const retired = !!career?.retired;
  const hasSave = hasActive || retired;
  const rank = career ? RANKS[career.rank] : null;

  const startNew = () => {
    if (hasSave && !window.confirm('Starting a new career replaces your current one. Export a save from Settings first to keep it. Continue?')) {
      return;
    }
    audioEngine.unlock();
    audioEngine.playUI('confirm');
    navigate('create');
  };

  const continueCareer = () => {
    audioEngine.unlock();
    audioEngine.playUI('confirm');
    if (career?.retired) navigate('hall');
    else navigate('hub');
  };

  return (
    <div className="relative min-h-screen overflow-hidden bg-ink-950">
      {/* Dithered curtain + warm lane rings behind the menu side */}
      <div className="pointer-events-none absolute inset-0 pixel-dither opacity-80" aria-hidden="true" />
      <div
        className="ring-spin pointer-events-none absolute -right-48 top-1/2 hidden h-[48rem] w-[48rem] -translate-y-1/2 rounded-full border-[18px] border-dashed border-ink-900 lg:block"
        aria-hidden="true"
      />
      <div
        className="float-soft pointer-events-none absolute -right-32 top-1/2 hidden h-[35rem] w-[35rem] -translate-y-1/2 rounded-full border-[10px] border-flame/20 lg:block"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute -right-20 top-1/2 hidden h-[23rem] w-[23rem] -translate-y-1/2 rounded-full border-[6px] border-gold/15 lg:block"
        aria-hidden="true"
      />

      <div className="relative mx-auto flex min-h-screen max-w-6xl flex-col px-4 pb-5 pt-4 sm:px-6 sm:pt-6">
        <header className="flex items-center gap-3">
          <span
            className="grid h-11 w-11 place-items-center rounded-lg border-2 border-ink-950 bg-gold text-ink-950 shadow-[0_4px_0_#8a6412]"
            aria-hidden="true"
          >
            <Icon name="medal" className="h-6 w-6" />
          </span>
        </header>

        <main className="grid flex-1 grid-cols-1 items-center gap-8 py-8 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)] lg:gap-12 lg:py-4">
          {/* Title + tagline */}
          <section className="relative z-10 flex min-w-0 flex-col items-start">
            <h1 className="h-display text-shadow-pixel text-[4.4rem] leading-[0.82] tracking-[0.02em] text-chalk sm:text-[6rem] lg:text-[7rem] xl:text-[7.75rem]">
              <span className="title-drop block">Road to</span>
              <span className="title-drop title-drop-2 block text-gold">Olympics</span>
            </h1>
            <div className="ribbon-pop mt-4 inline-flex -rotate-1 items-center rounded-lg border-2 border-ink-950 bg-flame px-4 py-1.5 shadow-[0_5px_0_#7E2A10] sm:mt-5">
              <span className="font-pixel text-xl font-bold uppercase leading-none tracking-wide text-white sm:text-2xl">
                World Tour
              </span>
            </div>
            <p className="mt-5 max-w-md text-base leading-snug text-chalk/75 sm:text-lg">
              From high-school JV to the Olympic final.
            </p>
            <Ticker />
          </section>

          {/* Main menu */}
          <section className="slide-in-right slide-in-right-2 relative z-10 flex w-full min-w-0 justify-center lg:justify-end">
            <div className="panel w-full max-w-md p-4 sm:p-5">
              {hasActive && career && (
                <div className="mb-3 flex items-center gap-3 rounded-lg border-2 border-ink-700 bg-ink-900 px-3 py-2.5">
                  <Flag code={career.profile.countryCode} className="h-5 w-8 shrink-0" />
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-display text-2xl leading-none">{career.profile.name}</div>
                    <div className="mt-0.5 truncate text-xs font-bold uppercase tracking-wide text-chalk/60">
                      {rank?.name} · Year {career.year} · Week {career.week}
                    </div>
                  </div>
                </div>
              )}

              <div className="flex flex-col gap-2.5">
                {hasActive && (
                  <button type="button" className="btn-lime w-full !py-4 !text-lg" onClick={continueCareer}>
                    <Icon name="play" className="h-5 w-5" /> Continue Career
                  </button>
                )}
                {retired && (
                  <button type="button" className="btn-lime w-full !py-4 !text-lg" onClick={continueCareer}>
                    <Icon name="trophy" className="h-5 w-5" /> View Hall of Fame
                  </button>
                )}
                {!hasSave && (
                  <button type="button" className="btn-primary w-full !py-4 !text-lg" onClick={startNew}>
                    <Icon name="play" className="h-5 w-5" /> Start Career
                  </button>
                )}
                <div className={`grid gap-2.5 ${hasSave ? 'grid-cols-2' : 'grid-cols-1'}`}>
                  {hasSave && (
                    <button type="button" className="btn-ghost !py-3.5" onClick={startNew}>
                      <Icon name="sparkle" className="h-4 w-4" /> New Career
                    </button>
                  )}
                  <button type="button" className="btn-ghost !py-3.5" onClick={() => navigate('hall')}>
                    <Icon name="trophy" className="h-4 w-4 text-gold" /> Trophy Room
                    {trophyRoom.length > 0 && (
                      <span className="rounded-md bg-gold px-1.5 py-0.5 text-[11px] font-bold leading-none text-ink-950">
                        {trophyRoom.length}
                      </span>
                    )}
                  </button>
                </div>
              </div>
            </div>
          </section>
        </main>

        <footer className="relative z-10 border-t-2 border-ink-800 pt-4 text-xs font-bold uppercase tracking-wide text-chalk/55">
          Progress saves automatically in this browser.
        </footer>
      </div>
    </div>
  );
}
