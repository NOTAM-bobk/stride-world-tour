import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react';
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

function detectTouchControls(): boolean {
  if (typeof window === 'undefined') return false;
  const coarse = window.matchMedia?.('(pointer: coarse)').matches ?? false;
  const touch = 'ontouchstart' in window && navigator.maxTouchPoints > 0;
  // Touch laptops keep their mouse + keyboard controls unless the window is small.
  return coarse || (touch && Math.min(window.innerWidth, window.innerHeight) < 1024);
}

let touchSnapshot: boolean | null = null;
const touchListeners = new Set<() => void>();
let touchMedia: MediaQueryList | null = null;

function readTouchControls(): boolean {
  if (touchSnapshot === null) touchSnapshot = detectTouchControls();
  return touchSnapshot;
}

function refreshTouchControls(): void {
  const next = detectTouchControls();
  if (next === touchSnapshot) return;
  touchSnapshot = next;
  touchListeners.forEach((notify) => notify());
}

function onTouchDeviceChange(): void {
  refreshTouchControls();
}

function subscribeTouchControls(notify: () => void): () => void {
  touchListeners.add(notify);
  if (touchListeners.size === 1) {
    touchMedia = typeof window.matchMedia === 'function' ? window.matchMedia('(pointer: coarse)') : null;
    touchMedia?.addEventListener?.('change', onTouchDeviceChange);
    window.addEventListener('resize', onTouchDeviceChange);
    window.addEventListener('orientationchange', onTouchDeviceChange);
    // The device may have changed while nothing was listening.
    refreshTouchControls();
  }
  return () => {
    touchListeners.delete(notify);
    if (touchListeners.size === 0) {
      touchMedia?.removeEventListener?.('change', onTouchDeviceChange);
      touchMedia = null;
      window.removeEventListener('resize', onTouchDeviceChange);
      window.removeEventListener('orientationchange', onTouchDeviceChange);
    }
  };
}

/**
 * True when the race should show on-screen touch controls. Every caller shares
 * one listener set and one value. Reacts to device changes (rotation, resized
 * window, tablet keyboard detach) so the controls never stay stuck on or off.
 */
export function useTouchControls(): boolean {
  return useSyncExternalStore(subscribeTouchControls, readTouchControls, () => false);
}

/* ----------------------------- Keyboard detection ----------------------------- */

function detectKeyboard(): boolean {
  if (typeof window === 'undefined') return true;
  // A fine pointer (mouse, trackpad, stylus hover) means the device has a keyboard.
  const fine = window.matchMedia?.('(any-pointer: fine)').matches ?? false;
  if (fine) return true;
  // No fine pointer: call it a keyboard device only when it has no touch input at all.
  const touch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
  return !touch;
}

let keyboardSnapshot: boolean | null = null;
const keyboardListeners = new Set<() => void>();
let keyboardMedia: MediaQueryList | null = null;

function readKeyboard(): boolean {
  if (keyboardSnapshot === null) keyboardSnapshot = detectKeyboard();
  return keyboardSnapshot;
}

function refreshKeyboard(): void {
  const next = detectKeyboard();
  if (next === keyboardSnapshot) return;
  keyboardSnapshot = next;
  keyboardListeners.forEach((notify) => notify());
}

function onKeyboardDeviceChange(): void {
  refreshKeyboard();
}

function subscribeKeyboard(notify: () => void): () => void {
  keyboardListeners.add(notify);
  if (keyboardListeners.size === 1) {
    keyboardMedia = typeof window.matchMedia === 'function' ? window.matchMedia('(any-pointer: fine)') : null;
    keyboardMedia?.addEventListener?.('change', onKeyboardDeviceChange);
    window.addEventListener('resize', onKeyboardDeviceChange);
    refreshKeyboard();
  }
  return () => {
    keyboardListeners.delete(notify);
    if (keyboardListeners.size === 0) {
      keyboardMedia?.removeEventListener?.('change', onKeyboardDeviceChange);
      keyboardMedia = null;
      window.removeEventListener('resize', onKeyboardDeviceChange);
    }
  };
}

/**
 * True on devices with a keyboard (desktops and laptops). Keyboard shortcut
 * hints are shown only when this is true; phones and tablets hide them.
 */
export function useHasKeyboard(): boolean {
  return useSyncExternalStore(subscribeKeyboard, readKeyboard, () => true);
}

/* ----------------------------- Action button ----------------------------- */

interface TapButtonProps {
  onTap: () => void;
  className?: string;
  children: ReactNode;
  label: string;
}

/** Chunky arcade action button for one-shot actions (kick / jump). */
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
      className={`pointer-events-auto relative grid touch-none select-none place-items-center rounded-none border-[3px] border-ink-950 font-display uppercase leading-none tracking-wide shadow-[inset_0_4px_0_0_rgba(255,255,255,0.42),inset_0_-4px_0_0_rgba(0,0,0,0.22),0_5px_0_0_#030212] transition-[translate,filter,box-shadow] duration-75 ${
        flash
          ? 'translate-y-[3px] brightness-110 shadow-[inset_0_4px_0_0_rgba(255,255,255,0.6),inset_0_-4px_0_0_rgba(0,0,0,0.22),0_2px_0_0_#030212] ring-4 ring-white/80'
          : 'active:translate-y-[3px] active:shadow-[inset_0_4px_0_0_rgba(255,255,255,0.42),inset_0_-4px_0_0_rgba(0,0,0,0.22),0_2px_0_0_#030212]'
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
  /** Bump to release effort (used when the start gun fires). */
  resetToken?: number;
}

/**
 * Drag circle. Drag left/right to steer the runner (analog), push up to
 * SURGE and pull down to TUCK. The knob follows the thumb while held and
 * springs back to the centre on release.
 *
 * Release handling listens on the window for the active pointer, so a drag
 * can never stay stuck when the browser cancels the touch, the pointer
 * capture is lost, or the tab loses focus.
 */
function VirtualStick({ onSteer, onEffort, resetToken = 0 }: VirtualStickProps) {
  const padRef = useRef<HTMLDivElement>(null);
  const pointerId = useRef<number | null>(null);
  const effortRef = useRef<TouchEffort | null>(null);
  /** After a reset the thumb must come back near centre before effort re-arms. */
  const lockRef = useRef(false);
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
      if (lockRef.current) {
        if (Math.abs(y) < EFFORT_OFF) lockRef.current = false;
        applyEffort(null);
        return;
      }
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
    lockRef.current = false;
    setActive(false);
    setKnob({ x: 0, y: 0 });
    onSteer(0);
    applyEffort(null);
  }, [onSteer, applyEffort]);

  // Latest callbacks for the window listeners below.
  const applyRef = useRef(apply);
  applyRef.current = apply;
  const endRef = useRef(end);
  endRef.current = end;

  // While a drag is active, track the pointer on the window. This is the
  // safety net: pointer capture, pointercancel, alt-tab or a system gesture
  // can end a touch at any time, and the stick must always let go.
  useEffect(() => {
    if (!active) return;
    const onMove = (e: PointerEvent) => {
      if (e.pointerId !== pointerId.current) return;
      applyRef.current(e.clientX, e.clientY);
    };
    const onUp = (e: PointerEvent) => {
      if (e.pointerId !== pointerId.current) return;
      endRef.current();
    };
    const release = () => endRef.current();
    const onVisibility = () => {
      if (document.hidden) endRef.current();
    };
    window.addEventListener('pointermove', onMove, true);
    window.addEventListener('pointerup', onUp, true);
    window.addEventListener('pointercancel', onUp, true);
    window.addEventListener('blur', release);
    window.addEventListener('pagehide', release);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('pointermove', onMove, true);
      window.removeEventListener('pointerup', onUp, true);
      window.removeEventListener('pointercancel', onUp, true);
      window.removeEventListener('blur', release);
      window.removeEventListener('pagehide', release);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [active]);

  // The race engine drops a pre-held effort when the gun fires. Clear the
  // stick's effort state at the same moment so the control, the HUD and the
  // engine agree, and require a fresh push for the start boost.
  const seenReset = useRef(resetToken);
  useEffect(() => {
    if (seenReset.current === resetToken) return;
    seenReset.current = resetToken;
    if (pointerId.current !== null) lockRef.current = true;
    applyEffort(null);
  }, [resetToken, applyEffort]);

  const handleDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (pointerId.current !== null) return;
    e.preventDefault();
    pointerId.current = e.pointerId;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      /* pointer capture is optional: window listeners still track the drag */
    }
    setActive(true);
    apply(e.clientX, e.clientY);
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
      ? 'border-gold shadow-[inset_0_3px_0_0_rgba(255,255,255,0.75),inset_0_-3px_0_0_rgba(3,2,18,0.22),0_3px_0_0_#9a6400]'
      : effort === 'tuck'
        ? 'border-cyan shadow-[inset_0_3px_0_0_rgba(255,255,255,0.75),inset_0_-3px_0_0_rgba(3,2,18,0.22),0_3px_0_0_#0e7a96]'
        : active
          ? 'border-lime shadow-[inset_0_3px_0_0_rgba(255,255,255,0.75),inset_0_-3px_0_0_rgba(3,2,18,0.22),0_3px_0_0_#5c8a10]'
          : 'border-ink-700 shadow-[inset_0_3px_0_0_rgba(255,255,255,0.75),inset_0_-3px_0_0_rgba(3,2,18,0.22),0_4px_0_0_#030212]';

  return (
    <div
      ref={padRef}
      role="group"
      aria-label="Movement stick. Drag left or right to steer. Push up to surge. Pull down to tuck."
      className={`pointer-events-auto relative touch-none select-none rounded-none border-[3px] bg-ink-900 pixel-scan h-[clamp(8rem,36vw,8.75rem)] w-[clamp(8rem,36vw,8.75rem)] short:h-[6.5rem] short:w-[6.5rem] [-webkit-touch-callout:none] ${
        effort === 'surge'
          ? 'border-gold shadow-[inset_3px_3px_0_0_rgba(255,210,63,0.28),inset_-3px_-3px_0_0_rgba(3,2,18,0.55),0_5px_0_0_#030212]'
          : effort === 'tuck'
            ? 'border-cyan shadow-[inset_3px_3px_0_0_rgba(59,232,255,0.28),inset_-3px_-3px_0_0_rgba(3,2,18,0.55),0_5px_0_0_#030212]'
            : active
              ? 'border-lime shadow-[inset_3px_3px_0_0_rgba(198,255,61,0.28),inset_-3px_-3px_0_0_rgba(3,2,18,0.55),0_5px_0_0_#030212]'
              : 'border-ink-500 shadow-[inset_3px_3px_0_0_rgba(160,150,255,0.22),inset_-3px_-3px_0_0_rgba(3,2,18,0.55),0_5px_0_0_#030212]'
      }`}
      onPointerDown={handleDown}
      onContextMenu={(e) => e.preventDefault()}
    >
      <span aria-hidden="true" className="pointer-events-none absolute inset-2 border-2 border-dashed border-ink-600/80" />

      {/* Steer hints */}
      <Icon
        name="chevronLeft"
        className={`pointer-events-none absolute left-[7%] top-1/2 h-4 w-4 -translate-y-1/2 ${steerLeft ? 'text-lime' : 'text-chalk/60'}`}
      />
      <Icon
        name="chevronRight"
        className={`pointer-events-none absolute right-[7%] top-1/2 h-4 w-4 -translate-y-1/2 ${steerRight ? 'text-lime' : 'text-chalk/60'}`}
      />

      {/* Knob */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute grid h-[40%] w-[40%] place-items-center rounded-full border-[3px] bg-chalk ${active ? '' : 'transition-[left,top] duration-150 ease-out'} ${knobSkin}`}
        style={{
          left: `${50 + knob.x * STICK_TRAVEL * 100}%`,
          top: `${50 - knob.y * STICK_TRAVEL * 100}%`,
          transform: 'translate(-50%, -50%)',
        }}
      >
        <svg viewBox="0 0 24 24" className="h-[48%] w-[48%] text-ink-900/55" fill="currentColor" aria-hidden="true">
          <path d="M12 3.2 8.6 7.4h2.3v3.1h2.2V7.4h2.3L12 3.2ZM12 20.8l3.4-4.2h-2.3v-3.1h-2.2v3.1H8.6L12 20.8ZM3.2 12l4.2-3.4v2.3h3.1v2.2H7.4v2.3L3.2 12ZM20.8 12l-4.2 3.4v-2.3h-3.1v-2.2h3.1V8.6L20.8 12Z" />
        </svg>
      </div>

      {/* Effort zones: when engaged the word rides on the knob */}
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute left-1/2 z-10 -translate-x-1/2 font-pixel text-[11px] font-bold uppercase leading-none tracking-wide transition-colors short:text-[9px] ${
          effort === 'surge' ? 'top-[22%] -translate-y-1/2 text-ink-950' : 'top-[7%] text-chalk/55'
        }`}
      >
        Surge
      </span>
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute left-1/2 z-10 -translate-x-1/2 font-pixel text-[11px] font-bold uppercase leading-none tracking-wide transition-colors short:text-[9px] ${
          effort === 'tuck' ? 'bottom-[22%] -translate-y-1/2 text-ink-950' : 'bottom-[7%] text-chalk/55'
        }`}
      >
        Tuck
      </span>
    </div>
  );
}

/* ----------------------------- Mobile controls ----------------------------- */

interface MobileControlsProps {
  mode: RaceMode;
  disabled?: boolean;
  resetToken?: number;
  onSteer: (value: number) => void;
  onEffort: (effort: TouchEffort | null) => void;
  onKick: () => void;
  onJump: () => void;
}

/**
 * Touch gamepad shown on phones and tablets: an arcade joystick pad on the
 * left moves the runner (drag left/right to steer, push up = SURGE, pull down
 * = TUCK); chunky arcade action buttons on the right fire KICK, plus JUMP in
 * the steeplechase.
 */
export function MobileControls({ mode, disabled = false, resetToken = 0, onSteer, onEffort, onKick, onJump }: MobileControlsProps) {
  if (disabled) return null;
  const big =
    'h-[clamp(4.75rem,23vw,5.75rem)] w-[clamp(4.75rem,23vw,5.75rem)] short:h-16 short:w-16 gap-0.5 text-ink-950';
  const small = 'h-[clamp(3.25rem,16vw,4.25rem)] w-[clamp(3.25rem,16vw,4.25rem)] short:h-12 short:w-12 text-ink-950';
  return (
    <div
      className="pointer-events-none fixed inset-x-0 bottom-0 z-30 touch-none select-none safe-bottom [-webkit-touch-callout:none]"
      onContextMenu={(e) => e.preventDefault()}
    >
      <div className="flex items-end justify-between gap-2 px-2.5 pb-3 sm:px-4 short:px-2 short:pb-2">
        <VirtualStick onSteer={onSteer} onEffort={onEffort} resetToken={resetToken} />

        {/* Action buttons */}
        <div className="flex items-end gap-2">
          {mode === 'STEEPLE' && (
            <TapButton onTap={onKick} label="Kick" className={`${small} bg-gold`}>
              <Icon name="bolt" className="h-4 w-4" />
              <span className="text-xs">Kick</span>
            </TapButton>
          )}
          {mode === 'STEEPLE' ? (
            <TapButton onTap={onJump} label="Jump" className={`${big} bg-lime`}>
              <span className="text-xl">Jump</span>
              <span className="font-pixel text-[11px] font-bold opacity-70">Tap</span>
            </TapButton>
          ) : (
            <TapButton onTap={onKick} label="Kick" className={`${big} bg-gold`}>
              <Icon name="bolt" className="h-5 w-5 short:h-4 short:w-4" />
              <span className="text-lg short:text-sm">Kick</span>
              <span className="font-pixel text-[11px] font-bold opacity-70 short:text-[9px]">Tap</span>
            </TapButton>
          )}
        </div>
      </div>
    </div>
  );
}
