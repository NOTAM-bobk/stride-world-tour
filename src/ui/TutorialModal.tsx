import { useState } from 'react';
import { ModalShell } from './Modal';
import { Icon, type IconName } from './Icon';
import { useGameStore } from '../store/useGameStore';
import { useUiStore } from '../store/useUiStore';
import { defaultMeetFor } from '../simulation/calendarEngine';
import { startMeet } from './startMeet';
import { audioEngine } from '../audio/AudioEngine';
import { useHasKeyboard } from '../race/MobileControls';

type ControlTab = 'keyboard' | 'touch';

const STEPS = ['Welcome', 'Controls', 'Race Day', 'Ready'] as const;

const KEY_ROWS: { keys: string[]; label: string; hint?: string }[] = [
  { keys: ['A', 'D'], label: 'Steer', hint: 'Arrow keys ← → also work' },
  { keys: ['W'], label: 'Surge', hint: 'Hold for speed. Watch the energy bar.' },
  { keys: ['S'], label: 'Tuck', hint: 'Hold to save energy and slipstream' },
  { keys: ['Shift'], label: 'Kick', hint: 'Final sprint — save it for the last stretch' },
  { keys: ['Space'], label: 'Jump', hint: 'Steeplechase only: clear the barrier' },
  { keys: ['C'], label: 'Camera', hint: 'Chase or first person' },
  { keys: ['Esc'], label: 'Pause', hint: 'P also works' },
];

const TOUCH_ROWS: { icon: IconName; label: string; hint: string }[] = [
  { icon: 'target', label: 'Steer', hint: 'Drag the left stick left / right' },
  { icon: 'bolt', label: 'Surge', hint: 'Push the stick up and hold' },
  { icon: 'wind', label: 'Tuck', hint: 'Pull the stick down and hold' },
  { icon: 'zap', label: 'Kick', hint: 'Tap KICK on the right to sprint home' },
  { icon: 'arrowUp', label: 'Jump', hint: 'Tap JUMP at steeplechase barriers' },
  { icon: 'pause', label: 'Pause', hint: 'Tap the pause button in the top-right corner' },
];

/** Short guided tour for new players in their first week. */
export function TutorialModal() {
  const [step, setStep] = useState(0);
  const hasKeyboard = useHasKeyboard();
  const [tab, setTab] = useState<ControlTab>(() => (hasKeyboard ? 'keyboard' : 'touch'));
  // Keyboard shortcuts are shown only on devices with a keyboard.
  const controlTab: ControlTab = hasKeyboard ? tab : 'touch';
  const controlTabs: ControlTab[] = hasKeyboard ? ['keyboard', 'touch'] : ['touch'];

  const closeTutorial = () => {
    useGameStore.getState().finishTutorial();
    useUiStore.getState().closeModal();
  };

  const startFirstRace = () => {
    useGameStore.getState().finishTutorial();
    useUiStore.getState().closeModal();
    const career = useGameStore.getState().career;
    if (!career) return;
    const pick = defaultMeetFor(career);
    if (pick.meet && pick.ok) {
      audioEngine.playUI('confirm');
      startMeet(pick.meet);
    } else {
      useUiStore.getState().navigate('globe');
      useUiStore.getState().showToast(pick.reason ?? 'Pick a meet on the globe to start your first race.', 'info');
    }
  };

  return (
    <ModalShell title="First-Week Tutorial" eyebrow="Rookie Guide" onClose={closeTutorial} wide headerAccent="#C6F135">
      {/* Step dots */}
      <div className="mb-4 flex flex-wrap items-center gap-2" aria-label={`Step ${step + 1} of ${STEPS.length}`}>
        {STEPS.map((label, i) => (
          <span
            key={label}
            className={`rounded-full px-2.5 py-1 text-[10px] font-black uppercase tracking-wider ${
              i === step ? 'bg-lime text-ink-950' : i < step ? 'bg-lime/20 text-lime' : 'bg-white/10 text-chalk/50'
            }`}
          >
            {i + 1}. {label}
          </span>
        ))}
      </div>

      {step === 0 && (
        <div className="animate-fade-in">
          <h3 className="h-display text-3xl">Welcome to the Tour.</h3>
          <p className="mt-2 text-sm leading-relaxed text-chalk/75">
            You are a young runner with a dream: climb from high-school meets to the Olympic stage. Each week you can train, do
            life stuff, take a team-room task, then line up and race. Here is your first week in one minute.
          </p>
          <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
            {[
              { icon: 'flag', title: '1. Race', text: 'Open the home hub and press Quick Race, or pick a meet on the globe. Your first race is ready now.' },
              { icon: 'bolt', title: '2. Train', text: 'Spend energy in the Train tab to earn XP, raise stats and add rating.' },
              { icon: 'users', title: '3. Team', text: 'Do a free Squad Session or Pep Talk in the team room each week.' },
              { icon: 'sparkle', title: '4. Daily goals', text: 'Claim two small goals on the home screen. Keep the streak going!' },
            ].map((c) => (
              <div key={c.title} className="flex items-start gap-3 border border-white/10 bg-white/[0.035] p-3 clip-corner">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-lime/40 bg-lime/10 text-lime">
                  <Icon name={c.icon as IconName} className="h-4 w-4" />
                </span>
                <div>
                  <div className="font-display text-xl leading-none">{c.title}</div>
                  <p className="mt-1 text-xs leading-snug text-chalk/65">{c.text}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {step === 1 && (
        <div className="animate-fade-in">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="h-display text-3xl">Race Controls</h3>
            <div className="flex gap-1.5" role="tablist" aria-label="Control type">
              {controlTabs.map((t) => (
                <button
                  key={t}
                  type="button"
                  role="tab"
                  aria-selected={controlTab === t}
                  onClick={() => setTab(t)}
                  className={`rounded-lg border-2 px-3 py-1.5 font-pixel text-xs font-bold uppercase tracking-wide ${
                    controlTab === t ? 'border-lime bg-lime text-ink-950' : 'border-ink-600 bg-ink-800 text-chalk/75 hover:bg-ink-700'
                  }`}
                >
                  <Icon name={t === 'keyboard' ? 'book' : 'target'} className="mr-1 inline h-3.5 w-3.5" />
                  {t === 'keyboard' ? 'Keyboard' : 'Touch'}
                </button>
              ))}
            </div>
          </div>

          {controlTab === 'keyboard' ? (
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              {KEY_ROWS.map((r) => (
                <div key={r.label} className="flex items-center gap-3 border border-white/10 bg-white/[0.035] px-3 py-2.5 clip-corner">
                  <div className="flex shrink-0 gap-1">
                    {r.keys.map((k) => (
                      <kbd key={k} className="min-w-[2rem] rounded-md border-2 border-ink-600 bg-ink-800 px-2 py-1 text-center font-display text-sm font-black uppercase text-chalk">
                        {k}
                      </kbd>
                    ))}
                  </div>
                  <div className="min-w-0">
                    <div className="font-display text-lg leading-none">{r.label}</div>
                    {r.hint && <div className="mt-0.5 text-[11px] leading-snug text-chalk/60">{r.hint}</div>}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              {TOUCH_ROWS.map((r) => (
                <div key={r.label} className="flex items-center gap-3 border border-white/10 bg-white/[0.035] px-3 py-2.5 clip-corner">
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-cyan/40 bg-cyan/10 text-cyan">
                    <Icon name={r.icon} className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    <div className="font-display text-lg leading-none">{r.label}</div>
                    <div className="mt-0.5 text-[11px] leading-snug text-chalk/60">{r.hint}</div>
                  </div>
                </div>
              ))}
            </div>
          )}
          <p className="mt-3 text-xs leading-relaxed text-chalk/60">
            On touch screens the joystick sits bottom-left and the KICK / JUMP buttons sit bottom-right. The pause button is
            always in the top-right corner. The gun fires after the countdown: do not hold Surge before it, or you lose a step.
          </p>
        </div>
      )}

      {step === 2 && (
        <div className="animate-fade-in">
          <h3 className="h-display text-3xl">How Race Day Works</h3>
          <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
            {[
              { icon: 'bolt', title: 'Energy & Strain', text: 'Surge burns energy, Tuck saves it. Kick spends what is left. Hard weeks raise strain, so rest when you need to.' },
              { icon: 'trend', title: 'Rating & Rank', text: 'Good finishes earn rating. Fill the bar to move up to the next rank and unlock bigger meets.' },
              { icon: 'target', title: 'Rivals', text: 'Rivals talk trash and remember every race. Beat them in a rematch to settle the feud and claim a cash + XP payoff.' },
              { icon: 'ghost', title: 'Ghosts & Records', text: 'Race your PR and season-best ghosts, chase world records, and collect a personal record in every event.' },
              { icon: 'heart', title: 'After Every Session', text: 'A popup shows exactly what changed: XP, energy, strain, cash and rating.' },
              { icon: 'trophy', title: 'Stats & Achievements', text: 'The Career Stats page keeps your past races, PRs, season standings and achievements.' },
            ].map((c) => (
              <div key={c.title} className="flex items-start gap-3 border border-white/10 bg-white/[0.035] p-3 clip-corner">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-cyan/40 bg-cyan/10 text-cyan">
                  <Icon name={c.icon as IconName} className="h-4 w-4" />
                </span>
                <div>
                  <div className="font-display text-xl leading-none">{c.title}</div>
                  <p className="mt-1 text-xs leading-snug text-chalk/65">{c.text}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {step === 3 && (
        <div className="animate-fade-in text-center">
          <div className="mx-auto grid h-16 w-16 place-items-center rounded-full border-2 border-lime/50 bg-lime/10 text-lime">
            <Icon name="flag" className="h-7 w-7" />
          </div>
          <h3 className="h-display mt-3 text-3xl">You are ready to race.</h3>
          <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-chalk/70">
            Your first meet is open now. You can replay this tutorial any time from Settings. Good luck out there!
          </p>
          <div className="mx-auto mt-5 flex max-w-sm flex-col gap-2">
            <button type="button" className="btn-lime w-full !py-4 !text-base" onClick={startFirstRace} data-testid="tutorial-start-race">
              <Icon name="play" className="h-4 w-4" /> Start My First Race
            </button>
            <button type="button" className="btn-ghost w-full !py-3" onClick={closeTutorial}>
              Close and look around
            </button>
          </div>
        </div>
      )}

      {/* Footer nav */}
      <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-4">
        <button type="button" className="text-xs font-bold uppercase tracking-wider text-chalk/55 hover:text-chalk" onClick={closeTutorial}>
          Skip tutorial
        </button>
        <div className="flex gap-2">
          {step > 0 && (
            <button type="button" className="btn-ghost !px-4 !py-2.5 !text-xs" onClick={() => setStep((s) => Math.max(0, s - 1))}>
              Back
            </button>
          )}
          {step < STEPS.length - 1 && (
            <button type="button" className="btn-primary !px-5 !py-2.5 !text-xs" onClick={() => setStep((s) => Math.min(STEPS.length - 1, s + 1))}>
              Next <Icon name="chevronRight" className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>
    </ModalShell>
  );
}
