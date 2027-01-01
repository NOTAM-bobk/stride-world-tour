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
          className="inline-flex items-center gap-5 font-pixel text-sm font-bold uppercase tracking-[0.16em] text-chalk/70 short:gap-3.5 short:text-[11px]"
        >
          {word}
          <span className="inline-block h-1.5 w-1.5 rotate-45 bg-flame-400" />
        </span>
      ))}
    </div>
  );
  return (
    <div className="marquee mt-6 w-full max-w-md border-2 border-ink-600 bg-ink-900/80 py-2.5 shadow-[0_4px_0_#030212] short:mt-2.5 short:py-1.5">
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
      {/* Night arcade backdrop: pixel stars, grid floor and a dithered curtain */}
      <div className="pointer-events-none absolute inset-0 pixel-stars opacity-80" aria-hidden="true" />
      <div
        className="pixel-grid pointer-events-none absolute inset-0 opacity-70 [mask-image:linear-gradient(180deg,transparent_10%,#000_60%,#000_100%)]"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute -bottom-56 left-1/2 h-[36rem] w-[72rem] -translate-x-1/2 rounded-full bg-[radial-gradient(ellipse_at_center,rgba(72,64,159,0.55)_0%,transparent_65%)]"
        aria-hidden="true"
      />
      <div className="pointer-events-none absolute inset-0 pixel-dither opacity-60" aria-hidden="true" />

      <div className="relative mx-auto flex min-h-screen max-w-6xl flex-col px-4 pb-5 pt-4 sm:px-6 sm:pt-6 short:px-5 short:pb-2.5 short:pt-2">
        <header className="flex items-center gap-3 short:hidden">
          <span
            className="grid h-11 w-11 place-items-center border-2 border-ink-950 bg-gold text-ink-950 shadow-[0_4px_0_#9a6400]"
            aria-hidden="true"
          >
            <Icon name="medal" className="h-6 w-6" />
          </span>
        </header>

        <main className="grid flex-1 grid-cols-1 items-center gap-8 py-8 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)] lg:gap-12 lg:py-4 short:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)] short:gap-5 short:py-2">
          {/* Title + tagline */}
          <section className="relative z-10 flex min-w-0 flex-col items-start">
            <h1 className="h-display text-shadow-pixel text-[4.4rem] leading-[0.82] tracking-[0.02em] text-chalk sm:text-[6rem] lg:text-[7rem] xl:text-[7.75rem] short:text-[3.3rem]">
              <span className="title-drop block">Road to</span>
              <span className="title-drop title-drop-2 block text-gold">Olympics</span>
            </h1>
            <div className="ribbon-pop mt-4 inline-flex -rotate-1 items-center border-[3px] border-ink-950 bg-flame px-4 py-1.5 shadow-[0_5px_0_#9e1438] sm:mt-5 short:mt-2.5 short:px-3 short:py-1">
              <span className="font-pixel text-xl font-bold uppercase leading-none tracking-wide text-ink-950 sm:text-2xl short:text-lg">
                World Tour
              </span>
            </div>
            <p className="mt-5 max-w-md text-base leading-snug text-chalk/75 sm:text-lg short:mt-2.5 short:text-sm">
              From high-school JV to the Olympic final.
            </p>
            <Ticker />
          </section>

          {/* Main menu */}
          <section className="slide-in-right slide-in-right-2 relative z-10 flex w-full min-w-0 justify-center lg:justify-end">
            <div className="panel w-full max-w-md p-4 sm:p-5 short:p-3">
              {hasActive && career && (
                <div className="mb-3 flex items-center gap-3 border-2 border-ink-600 bg-ink-900 px-3 py-2.5 shadow-[0_4px_0_#030212] short:mb-2 short:gap-2.5 short:px-2.5 short:py-2">
                  <Flag code={career.profile.countryCode} className="h-5 w-8 shrink-0 short:h-4 short:w-6" />
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-display text-2xl leading-none short:text-xl">{career.profile.name}</div>
                    <div className="mt-0.5 truncate text-xs font-bold uppercase tracking-wide text-chalk/60 short:text-[10px]">
                      {rank?.name} · Year {career.year} · Week {career.week}
                    </div>
                  </div>
                </div>
              )}

              <div className="flex flex-col gap-2.5 short:gap-2">
                {hasActive && (
                  <button type="button" className="btn-lime w-full !py-4 !text-lg short:!py-2.5 short:!text-base" onClick={continueCareer}>
                    <Icon name="play" className="h-5 w-5 short:h-4 short:w-4" /> Continue Career
                  </button>
                )}
                {retired && (
                  <button type="button" className="btn-lime w-full !py-4 !text-lg short:!py-2.5 short:!text-base" onClick={continueCareer}>
                    <Icon name="trophy" className="h-5 w-5 short:h-4 short:w-4" /> View Hall of Fame
                  </button>
                )}
                {!hasSave && (
                  <button type="button" className="btn-primary w-full !py-4 !text-lg short:!py-2.5 short:!text-base" onClick={startNew}>
                    <Icon name="play" className="h-5 w-5 short:h-4 short:w-4" /> Start Career
                  </button>
                )}
                <div className={`grid gap-2.5 short:gap-2 ${hasSave ? 'grid-cols-2' : 'grid-cols-1'}`}>
                  {hasSave && (
                    <button type="button" className="btn-ghost !py-3.5 short:!py-2 short:!text-xs" onClick={startNew}>
                      <Icon name="sparkle" className="h-4 w-4 short:h-3.5 short:w-3.5" /> New Career
                    </button>
                  )}
                  <button type="button" className="btn-ghost !py-3.5 short:!py-2 short:!text-xs" onClick={() => navigate('hall')}>
                    <Icon name="trophy" className="h-4 w-4 text-gold short:h-3.5 short:w-3.5" /> Trophy Room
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

        <footer className="relative z-10 border-t-2 border-ink-700 pt-4 text-xs font-bold uppercase tracking-wide text-chalk/55 short:pt-2 short:text-[10px]">
          Progress saves automatically in this browser.
        </footer>
      </div>
    </div>
  );
}
