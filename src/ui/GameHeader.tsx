import { useUiStore } from '../store/useUiStore';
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
 * The Race tab always brings the player to the career hub: the home screen
 * with the athlete's name, Quick Race, World Tour Globe and Advance Week.
 */
export function GameHeader({ active, overlay = false }: GameHeaderProps) {
  const navigate = useUiStore((s) => s.navigate);
  const openModal = useUiStore((s) => s.openModal);

  const handleNav = (screen: Exclude<HubSection, 'hub'>) => {
    // Race opens the career hub. Any other tab opens its screen, or returns
    // to the career hub when it is already the active tab.
    if (screen === 'globe' || screen === active) {
      navigate('hub');
      return;
    }
    navigate(screen);
  };

  return (
    <header
      className={`${overlay ? 'absolute' : 'sticky'} inset-x-0 top-0 z-40 border-b-4 border-ink-600 bg-ink-950 shadow-[0_4px_0_#030212] safe-top`}
    >
      <div className="mx-auto grid max-w-6xl grid-cols-[2.75rem_minmax(0,1fr)_2.75rem] items-center gap-1.5 px-3 py-2.5 sm:gap-4 sm:px-5 sm:py-3 short:grid-cols-[2rem_minmax(0,1fr)_2rem] short:gap-1 short:px-2 short:py-1.5">
        <div className="flex justify-start" aria-hidden="true" />

        <nav aria-label="Main menu" className="flex min-w-0 justify-center">
          <div className="grid w-full max-w-[36rem] grid-cols-4 gap-1 sm:gap-2.5">
            {NAV.map((item) => {
              const isActive = active === item.screen;
              const isRace = item.screen === 'globe';
              const tone = isActive
                ? 'border-ink-950 bg-gold text-ink-950 shadow-[0_4px_0_#9a6400]'
                : isRace
                  ? 'border-ink-950 bg-flame text-ink-950 shadow-[0_4px_0_#9e1438] hover:brightness-110'
                  : 'border-ink-950 bg-ink-800 text-chalk shadow-[0_4px_0_#030212] hover:bg-ink-700';
              return (
                <button
                  key={item.screen}
                  type="button"
                  onClick={() => handleNav(item.screen)}
                  aria-current={isActive ? 'page' : undefined}
                  title={isRace ? 'Career hub' : isActive ? 'Back to career home' : undefined}
                  className={`nav-btn flex min-h-[48px] min-w-0 items-center justify-center gap-1.5 rounded-xl border-2 px-1 font-pixel text-[13px] font-bold uppercase tracking-wide transition-[transform,translate,background-color,box-shadow] duration-100 active:translate-y-[3px] active:shadow-none sm:min-h-[56px] sm:gap-2 sm:px-2 sm:text-lg lg:px-4 lg:text-2xl short:min-h-[36px] short:gap-1.5 short:px-1 short:text-[13px] ${tone}`}
                >
                  <Icon name={item.icon} className="hidden h-4 w-4 shrink-0 sm:block lg:h-5 lg:w-5 short:h-3.5 short:w-3.5" />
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
            className="nav-btn grid h-11 w-11 place-items-center border-2 border-ink-600 bg-ink-800 text-chalk shadow-[0_3px_0_#030212] transition-colors hover:bg-ink-700 active:translate-y-[2px] active:shadow-none short:h-9 short:w-9"
          >
            <Icon name="settings" className="h-5 w-5 short:h-4 short:w-4" />
          </button>
        </div>
      </div>
    </header>
  );
}
