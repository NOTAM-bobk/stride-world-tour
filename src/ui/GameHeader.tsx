import { useUiStore } from '../store/useUiStore';
import { useGameStore } from '../store/useGameStore';
import { formatMoney, formatXp } from '../utils/format';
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
 * Shared top bar for the career home and its full-screen menus: Race /
 * Athlete / Team / Hall buttons and the settings button on the right. On
 * phones the nav buttons sit on the left and are smaller; wider screens
 * centre them.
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
  const energy = useGameStore((s) => s.career?.energy);
  const money = useGameStore((s) => s.career?.money);
  const xp = useGameStore((s) => s.career?.xp);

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
      className={`${overlay ? 'absolute' : 'sticky'} inset-x-0 top-0 z-40 border-b-4 border-ink-600 bg-ink-950 shadow-[0_4px_0_#030212] safe-top short:border-b-2 short:shadow-[0_2px_0_#030212]`}
    >
      <div className="mx-auto flex max-w-6xl items-center gap-1.5 px-2 py-1.5 sm:grid sm:grid-cols-[2.75rem_minmax(0,1fr)_2.75rem] sm:gap-4 sm:px-5 sm:py-3 short:flex short:max-w-none short:gap-1.5 short:px-[max(0.6rem,env(safe-area-inset-left))] short:py-1">
        <div className="hidden sm:block" aria-hidden="true" />

        <nav aria-label="Main menu" className="flex min-w-0 flex-1 justify-start sm:justify-center short:flex-1 short:justify-start">
          <div className="flex min-w-0 items-center gap-1 sm:grid sm:w-full sm:max-w-[36rem] sm:grid-cols-4 sm:gap-2.5 short:flex short:w-auto short:gap-1">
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
                  className={`nav-btn flex min-h-[34px] min-w-0 items-center justify-center gap-1 rounded-xl border-2 px-2 font-pixel text-[11px] font-bold uppercase tracking-wide transition-[transform,translate,background-color,box-shadow] duration-100 active:translate-y-[3px] active:shadow-none sm:min-h-[56px] sm:gap-2 sm:px-2 sm:text-lg lg:px-4 lg:text-2xl short:min-h-[26px] short:gap-1 short:border-[1.5px] short:px-2 short:text-[10px] short:shadow-[0_2px_0_#030212] ${tone}`}
                >
                  <Icon name={item.icon} className="hidden h-4 w-4 shrink-0 sm:block lg:h-5 lg:w-5 short:h-3.5 short:w-3.5" />
                  <span className="whitespace-nowrap">{item.label}</span>
                </button>
              );
            })}
          </div>
        </nav>

        {/* Phone status strip: energy, cash and XP always in view, like an app bar. */}
        {energy !== undefined && (
          <div className="hidden shrink-0 items-center gap-1 short:flex" aria-label="Status">
            <span className="flex items-center gap-1 border-2 border-ink-700 bg-ink-900 px-1.5 py-0.5 font-display text-sm leading-none">
              <Icon name="zap" className="h-3 w-3 text-lime" />
              {Math.round(energy)}
            </span>
            <span className="border-2 border-ink-700 bg-ink-900 px-1.5 py-0.5 font-display text-sm leading-none text-gold">{formatMoney(money ?? 0)}</span>
            <span className="border-2 border-ink-700 bg-ink-900 px-1.5 py-0.5 font-display text-sm leading-none text-cyan">{formatXp(xp ?? 0)}</span>
          </div>
        )}

        <div className="flex shrink-0 justify-end">
          <button
            type="button"
            onClick={() => openModal('settings')}
            aria-label="Settings"
            title="Settings"
            className="nav-btn grid h-9 w-9 place-items-center border-2 border-ink-600 bg-ink-800 text-chalk shadow-[0_3px_0_#030212] transition-colors hover:bg-ink-700 active:translate-y-[2px] active:shadow-none sm:h-11 sm:w-11 short:h-[26px] short:w-[26px] short:border-[1.5px] short:shadow-none"
          >
            <Icon name="settings" className="h-4 w-4 sm:h-5 sm:w-5 short:h-3.5 short:w-3.5" />
          </button>
        </div>
      </div>
    </header>
  );
}
