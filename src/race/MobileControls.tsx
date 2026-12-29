import { useRef, useState, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react';
import type { RaceMode } from '../types';

interface HoldButtonProps {
  onDown: () => void;
  onUp: () => void;
  className?: string;
  children: ReactNode;
  label: string;
}

/** Pointer-hold button: press to engage, release/cancel to disengage. */
function HoldButton({ onDown, onUp, className = '', children, label }: HoldButtonProps) {
  const [pressed, setPressed] = useState(false);
  const active = useRef(false);

  const handleDown = (e: ReactPointerEvent<HTMLButtonElement>) => {
    e.preventDefault();
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      /* not supported */
    }
    if (active.current) return;
    active.current = true;
    setPressed(true);
    onDown();
  };
  const handleUp = () => {
    if (!active.current) return;
    active.current = false;
    setPressed(false);
    onUp();
  };

  return (
    <button
      type="button"
      aria-label={label}
      className={`pointer-events-auto touch-none select-none grid place-items-center font-display font-black uppercase leading-none tracking-wide clip-corner border-2 transition-transform duration-75 ${
        pressed ? 'scale-95 brightness-125 ring-2 ring-white/70' : 'active:scale-95'
      } ${className}`}
      onPointerDown={handleDown}
      onPointerUp={handleUp}
      onPointerCancel={handleUp}
      onLostPointerCapture={handleUp}
      onContextMenu={(e) => e.preventDefault()}
    >
      {children}
    </button>
  );
}

interface TapButtonProps {
  onTap: () => void;
  className?: string;
  children: ReactNode;
  label: string;
}

/** Tap button for one-shot actions (kick / jump). */
function TapButton({ onTap, className = '', children, label }: TapButtonProps) {
  const [flash, setFlash] = useState(false);
  const handleDown = (e: ReactPointerEvent<HTMLButtonElement>) => {
    e.preventDefault();
    setFlash(true);
    window.setTimeout(() => setFlash(false), 140);
    onTap();
  };
  return (
    <button
      type="button"
      aria-label={label}
      className={`pointer-events-auto touch-none select-none grid place-items-center font-display font-black uppercase leading-none tracking-wide clip-corner border-2 transition-transform duration-75 ${
        flash ? 'scale-90 brightness-150' : 'active:scale-95'
      } ${className}`}
      onPointerDown={handleDown}
      onContextMenu={(e) => e.preventDefault()}
    >
      {children}
    </button>
  );
}

interface MobileControlsProps {
  mode: RaceMode;
  disabled?: boolean;
  onInput: (key: 'left' | 'right' | 'surge' | 'tuck', down: boolean) => void;
  onKick: () => void;
  onJump: () => void;
}

/**
 * Touch gamepad shown on phones/tablets (hidden on large pointer-fine screens).
 * Steer with the left pad; hold SURGE / TUCK on the right; tap KICK (and JUMP
 * in the steeplechase).
 */
export function MobileControls({ mode, disabled = false, onInput, onKick, onJump }: MobileControlsProps) {
  if (disabled) return null;
  const btn = 'h-[4.4rem] w-[4.4rem] text-[11px] gap-1 shadow-[0_4px_0_0_rgba(0,0,0,0.4)]';
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-30 lg:hidden safe-bottom">
      <div className="flex items-end justify-between gap-2 px-3 pb-4">
        {/* Steering pad */}
        <div className="flex items-end gap-2">
          <HoldButton
            label="Steer left"
            onDown={() => onInput('left', true)}
            onUp={() => onInput('left', false)}
            className={`${btn} bg-ink-850/85 text-chalk border-white/25`}
          >
            <svg viewBox="0 0 24 24" className="h-7 w-7" fill="currentColor" aria-hidden="true">
              <path d="M15.5 4.5 7 12l8.5 7.5V4.5Z" />
            </svg>
          </HoldButton>
          <HoldButton
            label="Steer right"
            onDown={() => onInput('right', true)}
            onUp={() => onInput('right', false)}
            className={`${btn} bg-ink-850/85 text-chalk border-white/25`}
          >
            <svg viewBox="0 0 24 24" className="h-7 w-7" fill="currentColor" aria-hidden="true">
              <path d="M8.5 4.5 17 12l-8.5 7.5V4.5Z" />
            </svg>
          </HoldButton>
        </div>

        {/* Action pad */}
        <div className="grid grid-cols-2 gap-2">
          <HoldButton
            label="Hold to surge"
            onDown={() => onInput('surge', true)}
            onUp={() => onInput('surge', false)}
            className={`${btn} bg-gold text-ink-900 border-ink-900/30`}
          >
            <span className="text-sm">SURGE</span>
            <span className="text-[9px] font-bold opacity-70">HOLD</span>
          </HoldButton>
          <TapButton onTap={onKick} label="Kick" className={`${btn} bg-flame text-white border-ink-900/30`}>
            <span className="text-sm">KICK</span>
            <span className="text-[9px] font-bold opacity-80">TAP</span>
          </TapButton>
          <HoldButton
            label="Hold to tuck"
            onDown={() => onInput('tuck', true)}
            onUp={() => onInput('tuck', false)}
            className={`${btn} bg-cyan/90 text-ink-900 border-ink-900/30`}
          >
            <span className="text-sm">TUCK</span>
            <span className="text-[9px] font-bold opacity-70">HOLD</span>
          </HoldButton>
          {mode === 'STEEPLE' ? (
            <TapButton onTap={onJump} label="Jump" className={`${btn} bg-lime text-ink-900 border-ink-900/30`}>
              <span className="text-sm">JUMP</span>
              <span className="text-[9px] font-bold opacity-70">TAP</span>
            </TapButton>
          ) : (
            <div aria-hidden="true" className="h-[4.4rem] w-[4.4rem] pointer-events-none" />
          )}
        </div>
      </div>
    </div>
  );
}
