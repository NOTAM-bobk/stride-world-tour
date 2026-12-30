import { useRef, useState, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react';
import type { RaceMode } from '../types';
import { useRaceStore } from '../store/useRaceStore';
import { KICK_MIN_GAUGE } from '../simulation/racePhysics';

type HoldKey = 'left' | 'right' | 'surge' | 'tuck';

function vibrate(ms: number) {
  try {
    navigator.vibrate?.(ms);
  } catch {
    /* unsupported */
  }
}

/* ----------------------------- Steering pad ----------------------------- */

/**
 * Drag-to-steer: put a thumb anywhere on the pad and slide left or right.
 * The knob follows the thumb; release to run straight.
 */
function SteerPad({ onInput }: { onInput: (key: HoldKey, down: boolean) => void }) {
  const [offset, setOffset] = useState(0);
  const origin = useRef<number | null>(null);
  const dir = useRef<-1 | 0 | 1>(0);
  const MAX = 46;
  const DEAD = 10;

  const setDir = (d: -1 | 0 | 1) => {
    if (d === dir.current) return;
    if (dir.current === -1) onInput('left', false);
    if (dir.current === 1) onInput('right', false);
    if (d === -1) onInput('left', true);
    if (d === 1) onInput('right', true);
    if (d !== 0) vibrate(8);
    dir.current = d;
  };

  const down = (e: ReactPointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      /* not supported */
    }
    const rect = e.currentTarget.getBoundingClientRect();
    const center = rect.left + rect.width / 2;
    // Pressing off-centre steers immediately, like tapping a side.
    origin.current = center;
    move(e);
  };
  const move = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (origin.current === null) return;
    const dx = Math.max(-MAX, Math.min(MAX, e.clientX - origin.current));
    setOffset(dx);
    setDir(dx < -DEAD ? -1 : dx > DEAD ? 1 : 0);
  };
  const up = () => {
    origin.current = null;
    setOffset(0);
    setDir(0);
  };

  return (
    <div
      role="slider"
      aria-label="Steer: slide left or right"
      aria-valuemin={-1}
      aria-valuemax={1}
      aria-valuenow={dir.current}
      className="pointer-events-auto touch-none select-none relative h-[5.5rem] w-[9.5rem] rounded-full bg-ink-950/55 border border-white/20 backdrop-blur-md"
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={up}
      onLostPointerCapture={up}
      onContextMenu={(e) => e.preventDefault()}
    >
      <svg viewBox="0 0 24 24" className={`absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 ${offset < -DEAD ? 'text-lime' : 'text-chalk/40'}`} fill="currentColor" aria-hidden="true">
        <path d="M15.5 4.5 7 12l8.5 7.5V4.5Z" />
      </svg>
      <svg viewBox="0 0 24 24" className={`absolute right-3 top-1/2 h-5 w-5 -translate-y-1/2 ${offset > DEAD ? 'text-lime' : 'text-chalk/40'}`} fill="currentColor" aria-hidden="true">
        <path d="M8.5 4.5 17 12l-8.5 7.5V4.5Z" />
      </svg>
      <div
        className="absolute left-1/2 top-1/2 h-14 w-14 rounded-full bg-chalk/90 shadow-[0_4px_14px_rgba(0,0,0,0.45)] border-2 border-white"
        style={{ transform: `translate(calc(-50% + ${offset}px), -50%)` }}
      />
    </div>
  );
}

/* ----------------------------- Buttons ----------------------------- */

interface PadButtonProps {
  label: string;
  className: string;
  children: ReactNode;
  onDown: () => void;
  onUp?: () => void;
  style?: React.CSSProperties;
}

/** Round touch button. With onUp it behaves as hold; without, as a tap. */
function PadButton({ label, className, children, onDown, onUp, style }: PadButtonProps) {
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
    vibrate(12);
    onDown();
  };
  const handleUp = () => {
    if (!active.current) return;
    active.current = false;
    setPressed(false);
    onUp?.();
  };
  return (
    <button
      type="button"
      aria-label={label}
      style={style}
      className={`pointer-events-auto touch-none select-none rounded-full grid place-items-center font-display font-black uppercase leading-none tracking-wide border-2 transition-transform duration-75 ${
        pressed ? 'scale-90 brightness-125' : ''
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

/* ----------------------------- Layout ----------------------------- */

interface MobileControlsProps {
  mode: RaceMode;
  disabled?: boolean;
  onInput: (key: HoldKey, down: boolean) => void;
  onKick: () => void;
  onJump: () => void;
}

/**
 * Touch layout: left thumb slides to steer (plus JUMP in the steeplechase);
 * right thumb holds PUSH to speed up or EASE to recover, and taps KICK when it glows.
 */
export function MobileControls({ mode, disabled = false, onInput, onKick, onJump }: MobileControlsProps) {
  const gauge = useRaceStore((s) => s.hud?.kickGauge ?? 0);
  const kicking = useRaceStore((s) => s.hud?.kicking ?? false);
  if (disabled) return null;
  const ready = gauge >= KICK_MIN_GAUGE;
  const charge = Math.max(0, Math.min(1, gauge / KICK_MIN_GAUGE));

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-30 lg:hidden safe-bottom">
      <div className="flex items-end justify-between px-4 pb-5">
        {/* Left thumb */}
        <div className="flex flex-col items-start gap-3">
          {mode === 'STEEPLE' && (
            <PadButton
              label="Jump"
              onDown={onJump}
              className="h-16 w-16 bg-lime text-ink-900 border-white/40 text-sm shadow-[0_4px_0_0_rgba(0,0,0,0.35)]"
            >
              JUMP
            </PadButton>
          )}
          <SteerPad onInput={onInput} />
        </div>

        {/* Right thumb */}
        <div className="relative h-[11rem] w-[10.5rem]">
          <PadButton
            label="Kick"
            onDown={onKick}
            className={`absolute right-1 top-0 h-[4.4rem] w-[4.4rem] text-sm border-white/40 ${
              kicking
                ? 'bg-white text-flame'
                : ready
                  ? 'bg-flame text-white animate-pulse shadow-[0_0_22px_4px_rgba(255,90,54,0.6)]'
                  : 'bg-ink-950/60 text-chalk/50 backdrop-blur-md'
            }`}
            style={
              ready || kicking
                ? undefined
                : { backgroundImage: `conic-gradient(rgba(255,90,54,0.55) ${charge * 360}deg, transparent 0deg)` }
            }
          >
            KICK
          </PadButton>
          <PadButton
            label="Hold to push the pace"
            onDown={() => onInput('surge', true)}
            onUp={() => onInput('surge', false)}
            className="absolute right-0 bottom-0 h-[5.75rem] w-[5.75rem] bg-gold text-ink-900 border-white/50 text-base shadow-[0_5px_0_0_rgba(0,0,0,0.35)]"
          >
            PUSH
          </PadButton>
          <PadButton
            label="Hold to ease off and recover energy"
            onDown={() => onInput('tuck', true)}
            onUp={() => onInput('tuck', false)}
            className="absolute left-0 bottom-1 h-[4rem] w-[4rem] bg-cyan text-ink-900 border-white/40 text-xs shadow-[0_4px_0_0_rgba(0,0,0,0.35)]"
          >
            EASE
          </PadButton>
        </div>
      </div>
    </div>
  );
}
