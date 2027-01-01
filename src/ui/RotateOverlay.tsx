/**
 * Full-screen gate for phones held upright. CSS shows it only on narrow
 * portrait touch screens (see `.rotate-gate` in index.css). It blocks taps
 * and tells the player to turn the phone to landscape.
 */
export function RotateOverlay() {
  return (
    <div
      className="rotate-gate"
      data-testid="rotate-gate"
      role="dialog"
      aria-modal="true"
      aria-label="Rotate your phone to landscape"
    >
      <div className="rotate-gate-card">
        <svg
          className="rotate-gate-icon mx-auto"
          viewBox="0 0 64 64"
          width="88"
          height="88"
          fill="none"
          stroke="currentColor"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <rect x="22" y="6" width="20" height="36" rx="4" />
          <path d="M29 37h6" />
          <path d="M8 36a24 24 0 0 1 3-11.5" />
          <path d="M5 21l6 4 4-6" />
          <path d="M56 28a24 24 0 0 1-3 11.5" />
          <path d="M59 43l-6-4-4 6" />
        </svg>
        <div className="rotate-gate-label">Landscape mode</div>
        <h1 className="rotate-gate-title">Rotate your phone</h1>
        <p className="rotate-gate-text">Turn your phone sideways to play.</p>
      </div>
    </div>
  );
}
