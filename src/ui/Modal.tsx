import { useEffect, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Icon } from './Icon';

interface ModalShellProps {
  eyebrow?: string;
  title: string;
  onClose: () => void;
  children: ReactNode;
  wide?: boolean;
  headerAccent?: string;
  /** Phones: auto-shrink type and spacing inside the body (off for hand-tuned popups). */
  dense?: boolean;
}

/**
 * Shared modal dialog. It renders through a portal on <body> so it always
 * sits above every screen (Hall, Hub, race HUD), locks page scrolling while
 * open, closes on Escape / backdrop / the X button, and returns focus to the
 * control that opened it.
 */
export function ModalShell({ eyebrow, title, onClose, children, wide = false, headerAccent, dense = true }: ModalShellProps) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    const prevOverflow = document.body.style.overflow;
    const prevOverscroll = document.body.style.overscrollBehavior;
    document.body.style.overflow = 'hidden';
    document.body.style.overscrollBehavior = 'contain';

    // Focus the dialog so keyboard users land inside the modal.
    const focusTimer = window.setTimeout(() => {
      if (!dialogRef.current) return;
      const first = dialogRef.current.querySelector<HTMLElement>(
        'button:not([disabled]), [href], input:not([disabled]), select, textarea, [tabindex]:not([tabindex="-1"])',
      );
      (first ?? dialogRef.current).focus({ preventScroll: true });
    }, 20);

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.code === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onCloseRef.current();
        return;
      }
      if (e.key === 'Tab' && dialogRef.current) {
        // Keep tab focus inside the dialog.
        const items = Array.from(
          dialogRef.current.querySelectorAll<HTMLElement>(
            'button:not([disabled]), [href], input:not([disabled]), select, textarea, [tabindex]:not([tabindex="-1"])',
          ),
        ).filter((el) => el.offsetParent !== null || el === document.activeElement);
        if (items.length === 0) return;
        const first = items[0];
        const last = items[items.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    // Capture phase: close the top modal before any screen-level key handler.
    window.addEventListener('keydown', onKey, true);

    return () => {
      window.clearTimeout(focusTimer);
      window.removeEventListener('keydown', onKey, true);
      document.body.style.overflow = prevOverflow;
      document.body.style.overscrollBehavior = prevOverscroll;
      if (previous && typeof previous.focus === 'function' && document.contains(previous)) {
        previous.focus({ preventScroll: true });
      }
    };
  }, []);

  return createPortal(
    <div
      className="fixed inset-0 z-[80] flex items-start justify-center overflow-y-auto overscroll-contain bg-ink-950/85 p-0 animate-fade-in sm:p-4 short:items-center short:overflow-hidden short:px-[max(0.5rem,env(safe-area-inset-left))] short:py-1.5"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="presentation"
      data-modal-root="true"
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        className={`panel relative my-auto w-full animate-rise-in outline-none short:flex short:max-h-full short:flex-col ${wide ? 'max-w-4xl short:max-w-[46rem]' : 'max-w-2xl short:max-w-[32rem]'}`}
        role="dialog"
        aria-modal="true"
        aria-label={title}
      >
        <div className="sticky top-0 z-10 flex items-center justify-between gap-3 rounded-t-2xl border-b-2 border-ink-700 bg-ink-900 px-4 py-3.5 sm:px-6 sm:py-4 short:shrink-0 short:border-b short:px-2.5 short:py-1.5">
          <div className="min-w-0">
            {eyebrow && (
              <div className="mb-0.5 font-pixel text-xs font-bold uppercase tracking-wide text-gold short:mb-0 short:text-[8px]" style={headerAccent ? { color: headerAccent } : undefined}>
                {eyebrow}
              </div>
            )}
            <h2 className="h-display truncate text-2xl sm:text-3xl short:text-base">{title}</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border-2 border-ink-600 bg-ink-800 hover:bg-ink-700 short:h-7 short:w-7 short:rounded-lg"
            aria-label="Close dialog"
            data-testid="modal-close"
          >
            <Icon name="x" className="h-4 w-4" />
          </button>
        </div>
        <div className={`p-4 sm:p-6 short:min-h-0 short:overflow-y-auto short:overscroll-contain short:p-2.5 ${dense ? 'modal-dense' : ''}`}>{children}</div>
      </div>
    </div>,
    document.body,
  );
}

interface ToggleProps {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: string;
  hint?: string;
}

export function Toggle({ checked, onChange, label, hint }: ToggleProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className="flex w-full items-center justify-between gap-3 rounded-xl border-2 border-ink-700 bg-ink-900 px-3.5 py-3 text-left transition-colors hover:bg-ink-800 short:gap-2 short:px-2 short:py-1.5"
    >
      <span className="min-w-0">
        <span className="block text-sm font-bold short:text-xs">{label}</span>
        {hint && <span className="block text-xs text-chalk/55 short:truncate short:text-[10px]">{hint}</span>}
      </span>
      <span className={`relative h-7 w-12 shrink-0 rounded-full border-2 transition-colors short:scale-75 ${checked ? 'border-lime bg-lime' : 'border-ink-600 bg-ink-950'}`}>
        <span
          className={`absolute top-0.5 h-5 w-5 rounded-full bg-chalk transition-transform duration-200 ease-out ${checked ? 'translate-x-[1.35rem]' : 'translate-x-0.5'}`}
        />
      </span>
    </button>
  );
}
