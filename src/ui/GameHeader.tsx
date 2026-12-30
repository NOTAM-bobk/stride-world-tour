import { useState } from 'react';
import { useGameStore } from '../store/useGameStore';
import { useUiStore } from '../store/useUiStore';
import { defaultMeetFor } from '../simulation/calendarEngine';
import { EVENTS } from '../data/events';
import { startMeet, simulateMeet } from './startMeet';
import { Icon, type IconName } from './Icon';

export type HubSection = 'hub' | 'globe' | 'train' | 'team' | 'hall' | 'ranks' | 'life' | 'stats';

const NAV: { screen: Exclude<HubSection, 'hub'>; label: string; icon: IconName }[] = [
  { screen: 'globe', label: 'Race', icon: 'flag' },
  { screen: 'train', label: 'Athlete', icon: 'users' },
  { screen: 'team', label: 'Team', icon: 'users' },
  { screen: 'hall', label: 'Hall', icon: 'trophy' },
];

interface GameHeaderProps {
  active: HubSection;
  /** Float over a full-screen scene (the globe) instead of sticking to the page. */
  overlay?: boolean;
}

/**
 * Shared top bar for the career home and its full-screen menus: big centred
 * Race / Athlete / Team / Hall buttons and the settings button on the right.
 * There is no back arrow in the top-left. To go home from a tab, tap the
 * active tab again. Sub-screens without a tab (ranks, life) have a Home
 * button in the page itself.
 *
 * Race opens two actions for the default (first open) meet: Run Live or
 * Simulate (instant result). When no meet is open it opens the globe and says why.
 */
export function GameHeader({ active, overlay = false }: GameHeaderProps) {
  const career = useGameStore((s) => s.career);
  const navigate = useUiStore((s) => s.navigate);
  const openModal = useUiStore((s) => s.openModal);
  const [raceMenuOpen, setRaceMenuOpen] = useState(false);

  const defaultPick = career ? defaultMeetFor(career) : null;
  const defaultMeet = defaultPick?.meet && defaultPick.ok ? defaultPick.meet : null;

  const handleNav = (screen: Exclude<HubSection, 'hub'>) => {
    if (screen !== 'globe') {
      // Tap the active tab to close it and return to the career home.
      if (screen === active) navigate('hub');
      else navigate(screen);
      return;
    }
    // On the globe itself, tapping the active Race tab returns to career home.
    if (active === 'globe') {
      navigate('hub');
      return;
    }
    const fresh = useGameStore.getState().career;
    if (!fresh) {
      navigate('globe');
      return;
    }
    const pick = defaultMeetFor(fresh);
    if (pick.meet && pick.ok) {
      setRaceMenuOpen(true);
      return;
    }
    const ui = useUiStore.getState();
    if (ui.screen !== 'globe') {
      navigate('globe');
      if (pick.reason) ui.showToast(`${pick.reason} Pick another meet on the globe.`, 'warn');
    } else if (pick.reason) {
      ui.showToast(pick.reason, 'warn');
    }
  };

  const runLive = () => {
    setRaceMenuOpen(false);
    if (!defaultMeet) return;
    const res = startMeet(defaultMeet);
    if (!res.ok) navigate('globe');
  };

  const runSimulate = () => {
    setRaceMenuOpen(false);
    if (!defaultMeet) return;
    const res = simulateMeet(defaultMeet);
    if (!res.ok) navigate('globe');
  };

  const chooseAnother = () => {
    setRaceMenuOpen(false);
    navigate('globe');
  };

  return (
    <>
      <header
        className={`${overlay ? 'absolute' : 'sticky'} inset-x-0 top-0 z-40 border-b-2 border-ink-700 bg-ink-950 safe-top`}
      >
        <div className="mx-auto grid max-w-6xl grid-cols-[2.75rem_minmax(0,1fr)_2.75rem] items-center gap-1.5 px-3 py-2.5 sm:gap-4 sm:px-5 sm:py-3">
          <div className="flex justify-start" aria-hidden="true" />

          <nav aria-label="Main menu" className="flex min-w-0 justify-center">
            <div className="grid w-full max-w-[36rem] grid-cols-4 gap-1 sm:gap-2.5">
              {NAV.map((item) => {
                const isActive = active === item.screen;
                const isRace = item.screen === 'globe';
                const tone = isActive
                  ? 'border-ink-950 bg-gold text-ink-950 shadow-[0_4px_0_#8a6412]'
                  : isRace
                    ? 'border-flame-600 bg-flame text-white shadow-[0_4px_0_#8f2b12] hover:bg-flame-400'
                    : 'border-ink-600 bg-ink-800 text-chalk shadow-[0_4px_0_rgba(2,6,14,0.55)] hover:bg-ink-700';
                return (
                  <button
                    key={item.screen}
                    type="button"
                    onClick={() => handleNav(item.screen)}
                    aria-current={isActive ? 'page' : undefined}
                    title={isRace ? 'Race: run live or simulate' : isActive ? 'Back to career home' : undefined}
                    className={`flex min-h-[48px] min-w-0 items-center justify-center gap-1.5 rounded-xl border-2 px-1 font-pixel text-[13px] font-bold uppercase tracking-wide transition-[transform,background-color,box-shadow] duration-100 active:translate-y-[3px] active:shadow-none sm:min-h-[56px] sm:gap-2 sm:px-2 sm:text-lg lg:px-4 lg:text-2xl ${tone}`}
                  >
                    <Icon name={item.icon} className="hidden h-4 w-4 shrink-0 sm:block lg:h-5 lg:w-5" />
                    <span className="whitespace-nowrap">{item.label}</span>
                  </button>
                );
              })}
            </div>
          </nav>

          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => openModal('settings')}
              aria-label="Settings"
              title="Settings"
              className="grid h-11 w-11 place-items-center rounded-xl border-2 border-ink-600 bg-ink-800 text-chalk shadow-[0_3px_0_rgba(2,6,14,0.5)] transition-colors hover:bg-ink-700 active:translate-y-[2px] active:shadow-none"
            >
              <Icon name="settings" className="h-5 w-5" />
            </button>
          </div>
        </div>
      </header>

      {/* Race action sheet: two ways to race the default meet. */}
      {raceMenuOpen && defaultMeet && (
        <div
          className="fixed inset-0 z-[65] grid place-items-center bg-ink-950/75 px-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label="Race actions"
          onClick={(e) => {
            if (e.target === e.currentTarget) setRaceMenuOpen(false);
          }}
        >
          <div className="panel glass w-full max-w-md p-5 animate-pop-in" onClick={(e) => e.stopPropagation()}>
            <div className="label text-cyan mb-1">Race day</div>
            <h2 className="h-display text-3xl leading-none sm:text-4xl">{EVENTS[defaultMeet.eventId].name}</h2>
            <p className="mt-1.5 text-sm text-chalk/65">
              {defaultMeet.name} · {defaultMeet.subtitle}
            </p>
            <div className="mt-4 flex flex-col gap-2.5">
              <button type="button" className="btn-lime w-full !py-3.5 !text-lg" onClick={runLive}>
                <Icon name="play" className="h-5 w-5" /> Run Live Race
              </button>
              <button type="button" className="btn-primary w-full !py-3.5 !text-lg" onClick={runSimulate}>
                <Icon name="flag" className="h-5 w-5" /> Simulate · Instant Result
              </button>
              <button type="button" className="btn-ghost w-full" onClick={chooseAnother}>
                <Icon name="globe" className="h-4 w-4" /> Choose Another Meet
              </button>
            </div>
            <p className="mt-3 text-[11px] font-bold uppercase tracking-wider text-chalk/55">
              Simulate runs the race in the background and shows the result card.
            </p>
          </div>
        </div>
      )}
    </>
  );
}
