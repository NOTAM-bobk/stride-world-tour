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
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-ink-950/85 p-0 sm:p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="presentation"
    >
      <div
        className={`panel relative my-auto w-full animate-rise-in ${wide ? 'max-w-4xl' : 'max-w-2xl'}`}
        role="dialog"
        aria-modal="true"
        aria-label={title}
      >
        <div className="sticky top-0 z-10 flex items-center justify-between gap-3 rounded-t-2xl border-b-2 border-ink-700 bg-ink-900 px-4 py-3.5 sm:px-6 sm:py-4">
          <div className="min-w-0">
            {eyebrow && (
              <div className="mb-0.5 font-pixel text-xs font-bold uppercase tracking-wide text-gold" style={headerAccent ? { color: headerAccent } : undefined}>
                {eyebrow}
              </div>
            )}
            <h2 className="h-display truncate text-2xl sm:text-3xl">{title}</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border-2 border-ink-600 bg-ink-800 hover:bg-ink-700"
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
      className="flex w-full items-center justify-between gap-3 rounded-xl border-2 border-ink-700 bg-ink-900 px-3.5 py-3 text-left transition-colors hover:bg-ink-800"
    >
      <span className="min-w-0">
        <span className="block text-sm font-bold">{label}</span>
        {hint && <span className="block text-xs text-chalk/55">{hint}</span>}
      </span>
      <span className={`relative h-7 w-12 shrink-0 rounded-full border-2 transition-colors ${checked ? 'border-lime bg-lime' : 'border-ink-600 bg-ink-950'}`}>
        <span
          className={`absolute top-0.5 h-5 w-5 rounded-full bg-chalk transition-transform ${checked ? 'translate-x-[1.35rem]' : 'translate-x-0.5'}`}
        />
      </span>
    </button>
  );
}
