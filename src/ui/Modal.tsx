import { useEffect, type ReactNode } from 'react';
import { Icon } from './Icon';

interface ModalShellProps {
  eyebrow?: string;
  title: string;
  onClose: () => void;
  children: ReactNode;
  wide?: boolean;
  headerAccent?: string;
}

export function ModalShell({ eyebrow, title, onClose, children, wide = false, headerAccent }: ModalShellProps) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-ink-950/80 p-0 backdrop-blur-sm sm:p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="presentation"
    >
      <div
        className={`panel glass relative my-auto w-full animate-rise-in ${wide ? 'max-w-4xl' : 'max-w-2xl'}`}
        role="dialog"
        aria-modal="true"
        aria-label={title}
      >
        <div className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-white/10 bg-ink-900/95 px-4 py-3.5 backdrop-blur sm:px-6 sm:py-4">
          <div className="min-w-0">
            {eyebrow && <div className="label mb-0.5" style={headerAccent ? { color: headerAccent } : undefined}>{eyebrow}</div>}
            <h2 className="h-display text-2xl sm:text-3xl truncate">{title}</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="grid h-9 w-9 shrink-0 place-items-center border border-white/15 bg-white/5 clip-btn hover:bg-white/15"
            aria-label="Close"
          >
            <Icon name="x" className="h-4 w-4" />
          </button>
        </div>
        <div className="p-4 sm:p-6">{children}</div>
      </div>
    </div>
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
      className="flex w-full items-center justify-between gap-3 border border-white/10 bg-white/[0.03] px-3 py-2.5 text-left clip-corner transition-colors hover:bg-white/[0.07]"
    >
      <span className="min-w-0">
        <span className="block text-sm font-semibold">{label}</span>
        {hint && <span className="block text-xs text-chalk/50">{hint}</span>}
      </span>
      <span className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${checked ? 'bg-lime' : 'bg-ink-600'}`}>
        <span
          className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform ${checked ? 'translate-x-[1.4rem]' : 'translate-x-0.5'}`}
        />
      </span>
    </button>
  );
}
