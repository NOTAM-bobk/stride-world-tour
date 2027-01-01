import type { CSSProperties, ReactNode } from 'react';

export type IconName =
  | 'play'
  | 'home'
  | 'globe'
  | 'trophy'
  | 'settings'
  | 'bolt'
  | 'heart'
  | 'shoe'
  | 'medal'
  | 'star'
  | 'x'
  | 'chevronRight'
  | 'chevronLeft'
  | 'chevronUp'
  | 'chevronDown'
  | 'pause'
  | 'camera'
  | 'ghost'
  | 'volume'
  | 'exit'
  | 'users'
  | 'briefcase'
  | 'book'
  | 'check'
  | 'lock'
  | 'refresh'
  | 'download'
  | 'upload'
  | 'clock'
  | 'wind'
  | 'thermo'
  | 'target'
  | 'arrowUp'
  | 'arrowDown'
  | 'sun'
  | 'cloud'
  | 'rain'
  | 'flag'
  | 'sparkle'
  | 'trend'
  | 'calendar'
  | 'shield'
  | 'zap'
  | 'info'
  | 'trash'
  | 'edit'
  | 'save'
  | 'dumbbell'
  | 'waves'
  | 'leaf'
  | 'brain'
  | 'apple'
  | 'gift'
  | 'car';

const PATHS: Record<IconName, ReactNode> = {
  play: <polygon points="6 4 20 12 6 20 6 4" fill="currentColor" stroke="none" />,
  home: (
    <>
      <path d="M3 11.5 12 4l9 7.5" />
      <path d="M5.5 10v9.5h13V10" />
      <path d="M10 19.5v-5.5h4v5.5" />
    </>
  ),
  globe: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M3 12h18" />
      <path d="M12 3c3 2.6 4.4 5.8 4.4 9s-1.4 6.4-4.4 9c-3-2.6-4.4-5.8-4.4-9S9 5.6 12 3Z" />
    </>
  ),
  trophy: (
    <>
      <path d="M7 4h10v5a5 5 0 0 1-10 0V4Z" />
      <path d="M7 6H4v1.5A3.5 3.5 0 0 0 7.5 11M17 6h3v1.5A3.5 3.5 0 0 1 16.5 11" />
      <path d="M12 14v3.5M8.5 20.5h7M10 17.5h4" />
    </>
  ),
  settings: (
    <>
      <circle cx="12" cy="12" r="3.2" />
      <path d="M12 2.8v2.6M12 18.6v2.6M2.8 12h2.6M18.6 12h2.6M5.5 5.5l1.9 1.9M16.6 16.6l1.9 1.9M18.5 5.5l-1.9 1.9M7.4 16.6l-1.9 1.9" />
    </>
  ),
  bolt: <polygon points="13 2.5 5 13.5 11 13.5 10 21.5 19 10 12.5 10 13 2.5" />,
  heart: <path d="M12 20s-7.5-4.6-7.5-10A4.4 4.4 0 0 1 12 7.2 4.4 4.4 0 0 1 19.5 10c0 5.4-7.5 10-7.5 10Z" />,
  shoe: (
    <>
      <path d="M3 17.5h18v-2.2c0-1.6-1.2-2.6-2.7-2.9-2-.4-3.6-1.2-5-2.6L11 7.5H5.5l1.1 3.4c-.9.6-2.1 1.1-3.6 1.4v5.2Z" />
      <path d="M3 19.5h18" />
    </>
  ),
  medal: (
    <>
      <circle cx="12" cy="14.5" r="5.5" />
      <path d="m8 3 3 6M16 3l-3 6M12 12v5" />
    </>
  ),
  star: <polygon points="12 3 14.7 8.7 21 9.5 16.3 13.9 17.5 20.2 12 17.2 6.5 20.2 7.7 13.9 3 9.5 9.3 8.7 12 3" />,
  x: <path d="M5.5 5.5l13 13M18.5 5.5l-13 13" />,
  chevronRight: <path d="m9 5 7 7-7 7" />,
  chevronLeft: <path d="m15 5-7 7 7 7" />,
  chevronUp: <path d="m5 15 7-7 7 7" />,
  chevronDown: <path d="m5 9 7 7 7-7" />,
  pause: (
    <>
      <rect x="6" y="4.5" width="4" height="15" rx="0.8" fill="currentColor" stroke="none" />
      <rect x="14" y="4.5" width="4" height="15" rx="0.8" fill="currentColor" stroke="none" />
    </>
  ),
  camera: (
    <>
      <path d="M3.5 8.5h3l1.6-2.5h7.8l1.6 2.5h3v10.5h-17V8.5Z" />
      <circle cx="12" cy="13.5" r="3.4" />
    </>
  ),
  ghost: (
    <>
      <path d="M5.5 20V11a6.5 6.5 0 0 1 13 0v9l-2.2-1.8L14 20l-2-1.8L10 20l-2.2-1.8L5.5 20Z" />
      <circle cx="9.6" cy="11" r="1" fill="currentColor" stroke="none" />
      <circle cx="14.4" cy="11" r="1" fill="currentColor" stroke="none" />
    </>
  ),
  volume: (
    <>
      <path d="M4 9.5h3l4.5-3.8v12.6L7 14.5H4v-5Z" />
      <path d="M15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a7.6 7.6 0 0 1 0 11" />
    </>
  ),
  exit: (
    <>
      <path d="M10 4H5v16h5" />
      <path d="M9.5 12H21M16.5 7.5 21 12l-4.5 4.5" />
    </>
  ),
  users: (
    <>
      <circle cx="9" cy="8" r="3.2" />
      <path d="M3 20a6 6 0 0 1 12 0" />
      <circle cx="17" cy="9" r="2.4" />
      <path d="M16.5 14.2A5 5 0 0 1 21 19" />
    </>
  ),
  briefcase: (
    <>
      <rect x="3" y="7.5" width="18" height="12.5" rx="1.6" />
      <path d="M9 7.5V5.2h6v2.3M3 13h18" />
    </>
  ),
  book: (
    <>
      <path d="M4 5.2c2.6-.8 5.4-.8 8 .8 2.6-1.6 5.4-1.6 8-.8v13.6c-2.6-.8-5.4-.8-8 .8-2.6-1.6-5.4-1.6-8-.8V5.2Z" />
      <path d="M12 6v13.6" />
    </>
  ),
  check: <path d="m4.5 12.5 5 5 10-11" />,
  lock: (
    <>
      <rect x="5" y="10.5" width="14" height="10" rx="1.6" />
      <path d="M8 10.5V8a4 4 0 0 1 8 0v2.5M12 14.5v2.5" />
    </>
  ),
  refresh: (
    <>
      <path d="M20 12a8 8 0 1 1-2.4-5.7" />
      <path d="M20 4v4.5h-4.5" />
    </>
  ),
  download: (
    <>
      <path d="M12 4v11M7.5 10.5 12 15l4.5-4.5M4.5 19.5h15" />
    </>
  ),
  upload: (
    <>
      <path d="M12 15.5V4.5M7.5 9 12 4.5 16.5 9M4.5 19.5h15" />
    </>
  ),
  clock: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 7.5V12l3.2 2" />
    </>
  ),
  wind: <path d="M3 8.5h10a2.8 2.8 0 1 0-2.8-2.8M3 12.5h15a2.9 2.9 0 1 1-2.9 2.9M3 16.5h7" />,
  thermo: (
    <>
      <path d="M10 14V5a2 2 0 1 1 4 0v9a4 4 0 1 1-4 0Z" />
      <path d="M12 11v5" />
    </>
  ),
  target: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <circle cx="12" cy="12" r="4.5" />
      <circle cx="12" cy="12" r="1" fill="currentColor" stroke="none" />
    </>
  ),
  arrowUp: <path d="M12 19.5V5M6.5 10.5 12 5l5.5 5.5" />,
  arrowDown: <path d="M12 4.5V19M6.5 13.5 12 19l5.5-5.5" />,
  sun: (
    <>
      <circle cx="12" cy="12" r="4.2" />
      <path d="M12 2.8v2.4M12 18.8v2.4M2.8 12h2.4M18.8 12h2.4M5.5 5.5l1.7 1.7M16.8 16.8l1.7 1.7M18.5 5.5l-1.7 1.7M7.2 16.8l-1.7 1.7" />
    </>
  ),
  cloud: <path d="M7 18.5h10.2a3.8 3.8 0 0 0 .5-7.6A5.6 5.6 0 0 0 7 9.6a4.5 4.5 0 0 0 0 8.9Z" />,
  rain: (
    <>
      <path d="M7 14.5h10.2a3.6 3.6 0 0 0 .5-7.2A5.3 5.3 0 0 0 7.2 6a4.3 4.3 0 0 0-.2 8.5Z" />
      <path d="M8.5 17.5l-1 2.5M12.5 17.5l-1 2.5M16.5 17.5l-1 2.5" />
    </>
  ),
  flag: (
    <>
      <path d="M5.5 21V4" />
      <path d="M5.5 4.8c4-1.8 8 1.8 13 0v9.4c-5 1.8-9-1.8-13 0" />
    </>
  ),
  sparkle: (
    <>
      <path d="M11 3.5 12.9 9l5.6 2-5.6 1.9L11 18.5l-1.9-5.6L3.5 11l5.6-2L11 3.5Z" />
      <path d="M19 15.5 19.9 18l2.6.9-2.6.9-.9 2.6-.9-2.6-2.6-.9 2.6-.9.9-2.5Z" />
    </>
  ),
  trend: (
    <>
      <path d="M3.5 17 9 11l4 4 7.5-8" />
      <path d="M15.5 7H20.5V12" />
    </>
  ),
  calendar: (
    <>
      <rect x="3.5" y="5.5" width="17" height="15" rx="1.6" />
      <path d="M3.5 10h17M8 3.5v4M16 3.5v4" />
    </>
  ),
  shield: <path d="M12 3 4.5 6v5.5c0 4.6 3.1 7.8 7.5 9.5 4.4-1.7 7.5-4.9 7.5-9.5V6L12 3Z" />,
  zap: <polygon points="13 2.5 5 13.5 11 13.5 10 21.5 19 10 12.5 10 13 2.5" />,
  info: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 11v5.5M12 7.8v.4" />
    </>
  ),
  trash: (
    <>
      <path d="M4.5 7h15M9.5 7V4.5h5V7M6.5 7l.8 13h9.4l.8-13M10 11v5.5M14 11v5.5" />
    </>
  ),
  edit: (
    <>
      <path d="M4.5 19.5h4l10.5-10.5-4-4L4.5 15.5v4Z" />
      <path d="m13.5 6.5 4 4" />
    </>
  ),
  save: (
    <>
      <path d="M5 4.5h11l3 3v12H5v-15Z" />
      <path d="M8 4.5V9h7V4.5M8 19.5v-5.5h8v5.5" />
    </>
  ),
  dumbbell: (
    <>
      <path d="M6.5 9v6M17.5 9v6M3.5 10v4M20.5 10v4M6.5 12h11" />
    </>
  ),
  waves: (
    <>
      <path d="M3 9c2-1.8 4-1.8 6 0s4 1.8 6 0 4-1.8 6 0" />
      <path d="M3 13c2-1.8 4-1.8 6 0s4 1.8 6 0 4-1.8 6 0" />
      <path d="M3 17c2-1.8 4-1.8 6 0s4 1.8 6 0 4-1.8 6 0" />
    </>
  ),
  leaf: (
    <>
      <path d="M5 19c0-8 5-13 14-14 1 9-4 14-12 14H5Z" />
      <path d="M5 19c3-5 7-8 11-10" />
    </>
  ),
  brain: (
    <>
      <path d="M9.5 5.5a3 3 0 0 0-3 3 2.8 2.8 0 0 0-1.5 4.8A3 3 0 0 0 8 18.5a3 3 0 0 0 4-.8V6.5a2.4 2.4 0 0 0-2.5-1Z" />
      <path d="M14.5 5.5a3 3 0 0 1 3 3 2.8 2.8 0 0 1 1.5 4.8A3 3 0 0 1 16 18.5a3 3 0 0 1-4-.8V6.5a2.4 2.4 0 0 1 2.5-1Z" />
    </>
  ),
  apple: (
    <>
      <path d="M12 7.5c-1.5-1.5-4-1.5-5.2.6C5.2 10.5 6.2 16 8.5 18c1.1.9 2.4.4 3.5-.3 1.1.7 2.4 1.2 3.5.3 2.3-2 3.3-7.5 1.7-9.9-1.2-2.1-3.7-2.1-5.2-.6Z" />
      <path d="M12 7.5c.1-2 1.2-3.4 3-4" />
    </>
  ),
  gift: (
    <>
      <rect x="4" y="9" width="16" height="11" rx="1.4" />
      <path d="M3 9h18M12 9v11M12 9c-1.4-3-5.2-3-5.2-1S9 9 12 9Zm0 0c1.4-3 5.2-3 5.2-1S15 9 12 9Z" />
    </>
  ),
  car: (
    <>
      <path d="M4 16.5v-3l2-4.5h12l2 4.5v3" />
      <path d="M3 16.5h18v2h-3v-2M6 18.5V16.5" />
      <circle cx="7" cy="16.5" r="1.6" />
      <circle cx="17" cy="16.5" r="1.6" />
    </>
  ),
};

interface IconProps {
  name: IconName;
  className?: string;
  strokeWidth?: number;
  style?: CSSProperties;
}

export function Icon({ name, className = 'h-5 w-5', strokeWidth = 2, style }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="square"
      strokeLinejoin="miter"
      className={className}
      style={style}
      aria-hidden="true"
    >
      {PATHS[name]}
    </svg>
  );
}
