import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react';
import type { RaceMode } from '../types';
import { Icon } from '../ui/Icon';

export type TouchEffort = 'surge' | 'tuck';

/** How far the knob can travel, as a fraction of the pad width (0..0.5). */
const STICK_TRAVEL = 0.28;
/** Centre dead zone for steering (normalized units). */
const STEER_DEAD = 0.14;
/** Push up/down past this to engage SURGE / TUCK. */
const EFFORT_ON = 0.55;
/** Return inside this to release the effort zone (hysteresis stops flicker). */
const EFFORT_OFF = 0.36;

/** True when the race should show on-screen touch controls. */
export function useTouchControls(): boolean {
  return useMemo(() => {
    if (typeof window === 'undefined') return false;
    const coarse = window.matchMedia?.('(pointer: coarse)').matches ?? false;
    const touch = 'ontouchstart' in window && navigator.maxTouchPoints > 0;
    // Touch laptops keep their mouse + keyboard controls unless the window is small.
    return coarse || (touch && Math.min(window.innerWidth, window.innerHeight) < 1024);
  }, []);
}

/* ----------------------------- Action button ----------------------------- */

interface TapButtonProps {
  onTap: () => void;
  className?: string;
  children: ReactNode;
  label: string;
}

/** Round action button for one-shot actions (kick / jump). */
function TapButton({ onTap, className = '', children, label }: TapButtonProps) {
  const [flash, setFlash] = useState(false);
  const flashTimer = useRef<number | null>(null);

  useEffect(
    () => () => {
      if (flashTimer.current !== null) window.clearTimeout(flashTimer.current);
    },
    [],
  );

  const handleDown = (e: ReactPointerEvent<HTMLButtonElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    e.preventDefault();
    setFlash(true);
    if (flashTimer.current !== null) window.clearTimeout(flashTimer.current);
    flashTimer.current = window.setTimeout(() => setFlash(false), 140);
    onTap();
  };

  return (
    <button
      type="button"
      aria-label={label}
      className={`pointer-events-auto touch-none select-none grid place-items-center rounded-full font-display font-black uppercase leading-none tracking-wide border-2 shadow-[0_5px_0_0_rgba(0,0,0,0.45),inset_0_2px_0_rgba(255,255,255,0.4)] transition-[transform,filter] duration-75 ${
        flash ? 'scale-90 brightness-125 ring-4 ring-white/60' : 'active:scale-95'
      } ${className}`}
      onPointerDown={handleDown}
      onContextMenu={(e) => e.preventDefault()}
    >
      {children}
    </button>
  );
}

/* ----------------------------- Drag stick ----------------------------- */

interface VirtualStickProps {
  onSteer: (value: number) => void;
  onEffort: (effort: TouchEffort | null) => void;
}

/**
 * Drag circle. Drag left/right to steer the runner (analog), push up to
 * SURGE and pull down to TUCK. The knob follows the thumb while held and
 * springs back to the centre on release.
 */
function VirtualStick({ onSteer, onEffort }: VirtualStickProps) {
  const padRef = useRef<HTMLDivElement>(null);
  const pointerId = useRef<number | null>(null);
  const effortRef = useRef<TouchEffort | null>(null);
  const [active, setActive] = useState(false);
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const [effort, setEffort] = useState<TouchEffort | null>(null);

  const applyEffort = useCallback(
    (next: TouchEffort | null) => {
      if (effortRef.current === next) return;
      effortRef.current = next;
      setEffort(next);
      onEffort(next);
    },
    [onEffort],
  );

  const apply = useCallback(
    (clientX: number, clientY: number) => {
      const el = padRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const travel = rect.width * STICK_TRAVEL;
      let dx = clientX - (rect.left + rect.width / 2);
      let dy = clientY - (rect.top + rect.height / 2);
      const len = Math.hypot(dx, dy);
      if (len > travel) {
        dx = (dx / len) * travel;
        dy = (dy / len) * travel;
      }
      const x = dx / travel; // right positive
      const y = -dy / travel; // up positive
      setKnob({ x, y });

      // Analog steering with a small centre dead zone.
      const mag = Math.abs(x);
      onSteer(mag < STEER_DEAD ? 0 : Math.sign(x) * ((mag - STEER_DEAD) / (1 - STEER_DEAD)));

      // Effort zones with hysteresis so a shaky thumb does not flicker pace.
      const cur = effortRef.current;
      let next = cur;
      if (cur === 'surge') {
        if (y < EFFORT_OFF) next = y < -EFFORT_ON ? 'tuck' : null;
      } else if (cur === 'tuck') {
        if (y > -EFFORT_OFF) next = y > EFFORT_ON ? 'surge' : null;
      } else if (y > EFFORT_ON) {
        next = 'surge';
      } else if (y < -EFFORT_ON) {
        next = 'tuck';
      }
      applyEffort(next);
    },
    [onSteer, applyEffort],
  );

  const end = useCallback(() => {
    if (pointerId.current === null) return;
    pointerId.current = null;
    setActive(false);
    setKnob({ x: 0, y: 0 });
    onSteer(0);
    applyEffort(null);
  }, [onSteer, applyEffort]);

  const handleDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (pointerId.current !== null) return;
    e.preventDefault();
    pointerId.current = e.pointerId;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      /* not supported */
    }
    setActive(true);
    apply(e.clientX, e.clientY);
  };

  const handleMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (pointerId.current !== e.pointerId) return;
    e.preventDefault();
    apply(e.clientX, e.clientY);
  };

  const handleUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (pointerId.current !== e.pointerId) return;
    end();
  };

  // Drop any held input if the controls unmount (pause, finish).
  useEffect(
    () => () => {
      onSteer(0);
      onEffort(null);
    },
    [onSteer, onEffort],
  );

  const steerLeft = active && knob.x < -STEER_DEAD;
  const steerRight = active && knob.x > STEER_DEAD;
  const knobSkin =
    effort === 'surge'
      ? 'border-gold shadow-[0_0_22px_rgba(255,197,61,0.6)]'
      : effort === 'tuck'
        ? 'border-cyan shadow-[0_0_22px_rgba(70,212,245,0.6)]'
        : active
          ? 'border-lime shadow-[0_0_22px_rgba(198,241,53,0.5)]'
          : 'border-ink-900/25 shadow-[0_4px_10px_rgba(0,0,0,0.45)]';

  return (
    <div
      ref={padRef}
      role="group"
      aria-label="Movement stick. Drag left or right to steer. Push up to surge. Pull down to tuck."
      className={`pointer-events-auto relative touch-none select-none rounded-full border-2 bg-ink-950/55 backdrop-blur-sm h-[clamp(8rem,36vw,8.75rem)] w-[clamp(8rem,36vw,8.75rem)] [-webkit-touch-callout:none] ${
        effort === 'surge'
          ? 'border-gold/80 shadow-[inset_0_0_34px_rgba(255,197,61,0.24)]'
          : effort === 'tuck'
            ? 'border-cyan/80 shadow-[inset_0_0_34px_rgba(70,212,245,0.22)]'
            : active
              ? 'border-lime/70 shadow-[inset_0_0_34px_rgba(198,241,53,0.16)]'
              : 'border-white/25 shadow-[inset_0_0_28px_rgba(0,0,0,0.55)]'
      }`}
      onPointerDown={handleDown}
      onPointerMove={handleMove}
      onPointerUp={handleUp}
      onPointerCancel={handleUp}
      onLostPointerCapture={handleUp}
      onContextMenu={(e) => e.preventDefault()}
    >
      <span aria-hidden="true" className="pointer-events-none absolute inset-2 rounded-full border border-dashed border-white/10" />

      {/* Effort zones */}
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute left-1/2 top-[6%] -translate-x-1/2 text-[8px] font-black uppercase leading-none tracking-[0.16em] transition-colors ${
          effort === 'surge' ? 'text-gold' : 'text-chalk/45'
        }`}
      >
        Surge
      </span>
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute bottom-[6%] left-1/2 -translate-x-1/2 text-[8px] font-black uppercase leading-none tracking-[0.16em] transition-colors ${
          effort === 'tuck' ? 'text-cyan' : 'text-chalk/45'
        }`}
      >
        Tuck
      </span>

      {/* Steer hints */}
      <Icon
        name="chevronLeft"
        className={`pointer-events-none absolute left-[7%] top-1/2 h-4 w-4 -translate-y-1/2 transition-colors ${
          steerLeft ? 'text-lime' : 'text-chalk/35'
        }`}
      />
      <Icon
        name="chevronRight"
        className={`pointer-events-none absolute right-[7%] top-1/2 h-4 w-4 -translate-y-1/2 transition-colors ${
          steerRight ? 'text-lime' : 'text-chalk/35'
        }`}
      />

      {/* Knob */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute grid h-[40%] w-[40%] place-items-center rounded-full border-2 bg-gradient-to-b from-white via-chalk to-[#CFC9B8] ${
          active ? '' : 'transition-[left,top] duration-150 ease-out'
        } ${knobSkin}`}
        style={{
          left: `${50 + knob.x * STICK_TRAVEL * 100}%`,
          top: `${50 - knob.y * STICK_TRAVEL * 100}%`,
          transform: 'translate(-50%, -50%)',
        }}
      >
        <svg viewBox="0 0 24 24" className="h-[46%] w-[46%] text-ink-900/45" fill="currentColor" aria-hidden="true">
          <path d="M12 3.2 8.6 7.4h2.3v3.1h2.2V7.4h2.3L12 3.2ZM12 20.8l3.4-4.2h-2.3v-3.1h-2.2v3.1H8.6L12 20.8ZM3.2 12l4.2-3.4v2.3h3.1v2.2H7.4v2.3L3.2 12ZM20.8 12l-4.2 3.4v-2.3h-3.1v-2.2h3.1V8.6L20.8 12Z" />
        </svg>
      </div>
    </div>
  );
}

/* ----------------------------- Mobile controls ----------------------------- */

interface MobileControlsProps {
  mode: RaceMode;
  disabled?: boolean;
  onSteer: (value: number) => void;
  onEffort: (effort: TouchEffort | null) => void;
  onKick: () => void;
  onJump: () => void;
}

/**
 * Touch gamepad shown on phones and tablets: a drag circle on the left moves
 * the runner (drag left/right to steer, push up = SURGE, pull down = TUCK);
 * round action buttons on the right fire KICK, plus JUMP in the steeplechase.
 */
export function MobileControls({ mode, disabled = false, onSteer, onEffort, onKick, onJump }: MobileControlsProps) {
  if (disabled) return null;
  const big =
    'h-[clamp(4.75rem,23vw,5.75rem)] w-[clamp(4.75rem,23vw,5.75rem)] gap-0.5 text-ink-900 border-ink-900/40 bg-gradient-to-b';
  const small = 'h-[clamp(3.25rem,16vw,4.25rem)] w-[clamp(3.25rem,16vw,4.25rem)] text-ink-900 border-ink-900/40 bg-gradient-to-b';
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-30 safe-bottom select-none [-webkit-touch-callout:none]">
      <div className="flex items-end justify-between gap-2 px-2.5 pb-3 sm:px-4">
        <VirtualStick onSteer={onSteer} onEffort={onEffort} />

        {/* Action buttons */}
        <div className="flex items-end gap-2">
          {mode === 'STEEPLE' && (
            <TapButton onTap={onKick} label="Kick" className={`${small} from-gold to-[#F0A81E]`}>
              <Icon name="bolt" className="h-4 w-4" />
              <span className="text-xs">Kick</span>
            </TapButton>
          )}
          {mode === 'STEEPLE' ? (
            <TapButton onTap={onJump} label="Jump" className={`${big} from-lime to-[#A6D424]`}>
              <span className="text-lg">Jump</span>
              <span className="text-[9px] font-bold opacity-65">Tap</span>
            </TapButton>
          ) : (
            <TapButton onTap={onKick} label="Kick" className={`${big} from-gold to-[#F0A81E]`}>
              <Icon name="bolt" className="h-5 w-5" />
              <span className="text-base">Kick</span>
              <span className="text-[9px] font-bold opacity-65">Tap</span>
            </TapButton>
          )}
        </div>
      </div>
    </div>
  );
}
