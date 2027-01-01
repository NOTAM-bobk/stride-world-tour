import type { CSSProperties } from 'react';
import { COUNTRY_MAP } from '../data/countries';

/** Tiny inline SVG flags for the 20 playable nations. 3:2 ratio, no external assets. */

function starPoints(cx: number, cy: number, outer: number, inner: number, n = 5): string {
  const pts: string[] = [];
  for (let i = 0; i < n * 2; i++) {
    const r = i % 2 === 0 ? outer : inner;
    const a = -Math.PI / 2 + (i * Math.PI) / n;
    pts.push(`${(cx + Math.cos(a) * r).toFixed(2)},${(cy + Math.sin(a) * r).toFixed(2)}`);
  }
  return pts.join(' ');
}

function flagContent(code: string) {
  switch (code) {
    case 'USA':
      return (
        <>
          <rect width="30" height="20" fill="#F5F1E6" />
          {[0, 2, 4, 6, 8, 10, 12].map((i) => (
            <rect key={i} y={i * (20 / 13)} width="30" height={20 / 13} fill="#B22234" />
          ))}
          <rect width="13" height={(20 / 13) * 7} fill="#1B3A6B" />
          {[0, 1, 2, 3].map((row) =>
            [0, 1, 2, 3, 4].map((col) => (
              <circle key={`${row}-${col}`} cx={1.5 + col * 2.6 + (row % 2) * 1.3} cy={1.3 + row * 2.4} r="0.62" fill="#F5F1E6" />
            )),
          )}
        </>
      );
    case 'JAM':
      return (
        <>
          <rect width="30" height="20" fill="#111827" />
          <polygon points="0,0 30,0 15,10" fill="#009B3A" />
          <polygon points="0,20 30,20 15,10" fill="#009B3A" />
          <path d="M0 0 L30 20 M0 20 L30 0" stroke="#FED100" strokeWidth="2.8" />
        </>
      );
    case 'KEN':
      return (
        <>
          <rect width="30" height="20" fill="#111827" />
          <rect y="6.4" width="30" height="1.2" fill="#F5F1E6" />
          <rect y="7.6" width="30" height="4.8" fill="#BB0000" />
          <rect y="12.4" width="30" height="1.2" fill="#F5F1E6" />
          <rect y="13.6" width="30" height="6.4" fill="#006600" />
          <ellipse cx="15" cy="10" rx="3.2" ry="4.4" fill="#F5F1E6" />
          <ellipse cx="15" cy="10" rx="1.9" ry="3.3" fill="#BB0000" />
          <path d="M8 10 H22 M15 3.5 V16.5" stroke="#F5F1E6" strokeWidth="0.8" />
          <circle cx="15" cy="10" r="0.7" fill="#F5F1E6" />
        </>
      );
    case 'ETH':
      return (
        <>
          <rect width="30" height="6.67" fill="#078930" />
          <rect y="6.67" width="30" height="6.67" fill="#FCDD09" />
          <rect y="13.33" width="30" height="6.67" fill="#DA121A" />
          <circle cx="15" cy="10" r="4.3" fill="#0F47AF" />
          <polygon points={starPoints(15, 10, 3.4, 1.45)} fill="#FCDD09" />
          <path d="M11.4 10 H18.6 M15 6.4 V13.6" stroke="#FCDD09" strokeWidth="0.6" />
        </>
      );
    case 'GBR':
      return (
        <>
          <rect width="30" height="20" fill="#012169" />
          <path d="M0 0 L30 20 M30 0 L0 20" stroke="#F5F1E6" strokeWidth="3.6" />
          <path d="M0 0 L30 20 M30 0 L0 20" stroke="#C8102E" strokeWidth="1.5" />
          <path d="M15 0 V20 M0 10 H30" stroke="#F5F1E6" strokeWidth="6" />
          <path d="M15 0 V20 M0 10 H30" stroke="#C8102E" strokeWidth="3.4" />
        </>
      );
    case 'FRA':
      return (
        <>
          <rect width="10" height="20" fill="#002395" />
          <rect x="10" width="10" height="20" fill="#F5F1E6" />
          <rect x="20" width="10" height="20" fill="#ED2939" />
        </>
      );
    case 'ITA':
      return (
        <>
          <rect width="10" height="20" fill="#009246" />
          <rect x="10" width="10" height="20" fill="#F5F1E6" />
          <rect x="20" width="10" height="20" fill="#CE2B37" />
        </>
      );
    case 'SUI':
      return (
        <>
          <rect width="30" height="20" fill="#DA291C" />
          <rect x="13.2" y="4" width="3.6" height="12" fill="#F5F1E6" />
          <rect x="9" y="8.2" width="12" height="3.6" fill="#F5F1E6" />
        </>
      );
    case 'SWE':
      return (
        <>
          <rect width="30" height="20" fill="#006AA7" />
          <rect x="9.5" width="4" height="20" fill="#FECC02" />
          <rect y="8" width="30" height="4" fill="#FECC02" />
        </>
      );
    case 'NOR':
      return (
        <>
          <rect width="30" height="20" fill="#BA0C2F" />
          <rect x="8" width="6" height="20" fill="#F5F1E6" />
          <rect y="7" width="30" height="6" fill="#F5F1E6" />
          <rect x="9.6" width="2.8" height="20" fill="#00205B" />
          <rect y="8.6" width="30" height="2.8" fill="#00205B" />
        </>
      );
    case 'JPN':
      return (
        <>
          <rect width="30" height="20" fill="#F5F1E6" />
          <circle cx="15" cy="10" r="5.6" fill="#BC002D" />
        </>
      );
    case 'AUS':
      return (
        <>
          <rect width="30" height="20" fill="#00247D" />
          <path d="M0 0 L13 9 M13 0 L0 9" stroke="#F5F1E6" strokeWidth="2" />
          <path d="M0 0 L13 9 M13 0 L0 9" stroke="#CF142B" strokeWidth="0.9" />
          <path d="M6.5 0 V9 M0 4.5 H13" stroke="#F5F1E6" strokeWidth="3" />
          <path d="M6.5 0 V9 M0 4.5 H13" stroke="#CF142B" strokeWidth="1.6" />
          <circle cx="8" cy="14.5" r="1.7" fill="#F5F1E6" />
          {[
            [20, 4],
            [25, 7],
            [22, 11],
            [26.5, 13.5],
            [17, 9.5],
          ].map(([x, y], i) => (
            <circle key={i} cx={x} cy={y} r="1" fill="#F5F1E6" />
          ))}
        </>
      );
    case 'CAN':
      return (
        <>
          <rect width="30" height="20" fill="#F5F1E6" />
          <rect width="7.5" height="20" fill="#D80621" />
          <rect x="22.5" width="7.5" height="20" fill="#D80621" />
          <polygon points="15,4 16.1,6.6 18.4,6 17.2,8.4 19,9.8 16.6,10.7 16.9,12.2 15,11.3 13.1,12.2 13.4,10.7 11,9.8 12.8,8.4 11.6,6 13.9,6.6" fill="#D80621" />
          <rect x="14.75" y="11.4" width="0.5" height="4.6" fill="#D80621" />
        </>
      );
    case 'BRA':
      return (
        <>
          <rect width="30" height="20" fill="#009C3B" />
          <polygon points="15,2.4 27,10 15,17.6 3,10" fill="#FFDF00" />
          <circle cx="15" cy="10" r="4.4" fill="#002776" />
          <path d="M11.2 9.2 Q15 7.6 19 10.4" stroke="#F5F1E6" strokeWidth="0.9" fill="none" />
          {[
            [13, 8.4],
            [16.6, 11.6],
            [17.4, 8.7],
            [13.6, 12.1],
          ].map(([x, y], i) => (
            <circle key={i} cx={x} cy={y} r="0.5" fill="#F5F1E6" />
          ))}
        </>
      );
    case 'GER':
      return (
        <>
          <rect width="30" height="6.67" fill="#111827" />
          <rect y="6.67" width="30" height="6.67" fill="#DD0000" />
          <rect y="13.33" width="30" height="6.67" fill="#FFCE00" />
        </>
      );
    case 'ESP':
      return (
        <>
          <rect width="30" height="20" fill="#AA151B" />
          <rect y="5" width="30" height="10" fill="#F1BF00" />
          <rect x="7.5" y="8.4" width="3.2" height="4.2" rx="0.6" fill="#AA151B" />
          <rect x="8.4" y="9.4" width="1.4" height="2.2" fill="#F1BF00" />
        </>
      );
    case 'NED':
      return (
        <>
          <rect width="30" height="6.67" fill="#AE1C28" />
          <rect y="6.67" width="30" height="6.67" fill="#F5F1E6" />
          <rect y="13.33" width="30" height="6.67" fill="#21468B" />
        </>
      );
    case 'RSA':
      return (
        <>
          <rect width="30" height="10" fill="#DE3831" />
          <rect y="10" width="30" height="10" fill="#002395" />
          <polygon points="0,2.5 12,10 0,17.5" fill="#111827" />
          <polygon points="0,5.2 8.6,10 0,14.8" fill="#FFB612" />
          <polygon points="13.4,10 30,4.6 30,15.4" fill="#007A4D" />
          <polygon points="0,6.4 10.5,10 0,13.6" fill="#111827" />
        </>
      );
    case 'MEX':
      return (
        <>
          <rect width="10" height="20" fill="#006847" />
          <rect x="10" width="10" height="20" fill="#F5F1E6" />
          <rect x="20" width="10" height="20" fill="#CE1126" />
          <ellipse cx="15" cy="10" rx="2.2" ry="1.6" fill="#8C5A2B" />
          <path d="M13.4 11 Q15 12.6 16.6 11" stroke="#3C7A3A" strokeWidth="0.9" fill="none" />
        </>
      );
    case 'MAR':
      return (
        <>
          <rect width="30" height="20" fill="#C1272D" />
          <polygon points={starPoints(15, 10, 4.6, 1.85)} fill="none" stroke="#006233" strokeWidth="0.95" />
        </>
      );
    case 'UGA':
      return (
        <>
          {['#111827', '#FCDC04', '#D90000', '#111827', '#FCDC04', '#D90000'].map((c, i) => (
            <rect key={i} y={i * (20 / 6)} width="30" height={20 / 6} fill={c} />
          ))}
          <circle cx="15" cy="10" r="4.7" fill="#F5F1E6" />
          <path d="M12.8 11.6 Q14.6 7.6 17.4 9.4 L18.8 8.2 L18 11.2 Q16.2 13 12.8 11.6 Z" fill="#6B7280" />
          <circle cx="16.6" cy="8.2" r="0.95" fill="#D90000" />
          <path d="M13.2 12.4 L12 13.2 M15.6 12.6 L15.2 13.6" stroke="#6B7280" strokeWidth="0.55" />
        </>
      );
    case 'BOT':
      return (
        <>
          <rect width="30" height="20" fill="#6DA9D2" />
          <rect y="7.4" width="30" height="5.2" fill="#F5F1E6" />
          <rect y="8.6" width="30" height="2.8" fill="#111827" />
        </>
      );
    case 'DOM':
      return (
        <>
          <rect width="15" height="10" fill="#002D62" />
          <rect x="15" width="15" height="10" fill="#CE1126" />
          <rect y="10" width="15" height="10" fill="#CE1126" />
          <rect x="15" y="10" width="15" height="10" fill="#002D62" />
          <rect x="13.6" width="2.8" height="20" fill="#F5F1E6" />
          <rect y="8.6" width="30" height="2.8" fill="#F5F1E6" />
          <rect x="13.7" y="8.8" width="2.6" height="2.4" fill="#00843D" />
        </>
      );
    case 'IRL':
      return (
        <>
          <rect width="10" height="20" fill="#169B62" />
          <rect x="10" width="10" height="20" fill="#F5F1E6" />
          <rect x="20" width="10" height="20" fill="#FF883E" />
        </>
      );
    case 'NZL':
      return (
        <>
          <rect width="30" height="20" fill="#00247D" />
          <path d="M0 0 L13 9 M13 0 L0 9" stroke="#F5F1E6" strokeWidth="2" />
          <path d="M0 0 L13 9 M13 0 L0 9" stroke="#CC142B" strokeWidth="0.9" />
          <path d="M6.5 0 V9 M0 4.5 H13" stroke="#F5F1E6" strokeWidth="3" />
          <path d="M6.5 0 V9 M0 4.5 H13" stroke="#CC142B" strokeWidth="1.6" />
          {[
            [22, 5],
            [25.5, 9],
            [21.5, 12],
            [24, 15.5],
          ].map(([x, y], i) => (
            <polygon key={i} points={starPoints(x, y, 1.9, 0.8)} fill="#CC142B" stroke="#F5F1E6" strokeWidth="0.45" />
          ))}
        </>
      );
    case 'POL':
      return (
        <>
          <rect width="30" height="10" fill="#F5F1E6" />
          <rect y="10" width="30" height="10" fill="#DC143C" />
        </>
      );
    case 'NGR':
      return (
        <>
          <rect width="10" height="20" fill="#008751" />
          <rect x="10" width="10" height="20" fill="#F5F1E6" />
          <rect x="20" width="10" height="20" fill="#008751" />
        </>
      );
    case 'ALG':
      return (
        <>
          <rect width="15" height="20" fill="#006233" />
          <rect x="15" width="15" height="20" fill="#F5F1E6" />
          <circle cx="15" cy="10" r="3.4" fill="#D21034" />
          <circle cx="16.5" cy="10" r="2.7" fill="#F5F1E6" />
          <polygon points="16.2,8.4 17.4,9.6 16.2,10.8" fill="#D21034" />
        </>
      );
    case 'ZAM':
      return (
        <>
          <rect width="30" height="20" fill="#198A00" />
          <rect x="22" y="11.5" width="2.8" height="8.5" fill="#DE2010" />
          <rect x="24.8" y="11.5" width="2.4" height="8.5" fill="#111827" />
          <rect x="27.2" y="11.5" width="2.8" height="8.5" fill="#EF7D00" />
          <path d="M18.4 7.6c2.2-1.8 3.8-1.4 5.4.8-2.6.2-4 1-5.4 2.4Z" fill="#EF7D00" />
        </>
      );
    case 'LCA':
      return (
        <>
          <rect width="30" height="20" fill="#66CCFF" />
          <polygon points="15,3 23,17 7,17" fill="#F5F1E6" />
          <polygon points="15,7 19.2,15.8 10.8,15.8" fill="#111827" />
          <polygon points="1.5,17 7.5,17 4.5,13" fill="#FCD856" />
          <polygon points="22.5,17 28.5,17 25.5,13" fill="#FCD856" />
        </>
      );
    case 'BRN':
      return (
        <>
          <rect width="30" height="20" fill="#CE1126" />
          <polygon points="0,0 11,0 6.5,2.2 11,4.4 6.5,6.6 11,8.9 6.5,11.1 11,13.3 6.5,15.5 11,17.8 6.5,20 0,20" fill="#F5F1E6" />
        </>
      );
    case 'ERI':
      return (
        <>
          <polygon points="0,0 30,0 0,10" fill="#12AD2B" />
          <polygon points="0,10 30,0 30,20 0,20" fill="#4189DD" />
          <polygon points="0,0 18,10 0,20" fill="#EA0437" />
          <circle cx="5.6" cy="10" r="2.4" fill="#FFC726" />
        </>
      );
    case 'BAH':
      return (
        <>
          <rect width="30" height="6.67" fill="#00778B" />
          <rect y="6.67" width="30" height="6.67" fill="#FFC72C" />
          <rect y="13.33" width="30" height="6.67" fill="#00778B" />
          <polygon points="0,0 11,10 0,20" fill="#111827" />
        </>
      );
    case 'GRN':
      return (
        <>
          <rect width="30" height="20" fill="#CE1126" />
          <polygon points="5,3 15,3 10,10" fill="#FCD116" />
          <polygon points="5,17 15,17 10,10" fill="#FCD116" />
          <polygon points="25,3 15,3 20,10" fill="#007A5E" />
          <polygon points="25,17 15,17 20,10" fill="#007A5E" />
          <circle cx="10" cy="10" r="2.2" fill="#CE1126" />
          <circle cx="10" cy="10" r="0.9" fill="#FCD116" />
          <circle cx="20" cy="10" r="1.6" fill="#FCD116" />
        </>
      );
    case 'TTO':
      return (
        <>
          <rect width="30" height="20" fill="#CE1126" />
          <path d="M0 0 L12 0 L30 20 L18 20 Z" fill="#F5F1E6" />
          <path d="M3 0 L11 0 L29 20 L21 20 Z" fill="#111827" />
        </>
      );
    case 'LBR':
      return (
        <>
          <rect width="30" height="20" fill="#F5F1E6" />
          {[0, 2, 4, 6, 8, 10].map((i) => (
            <rect key={i} y={(i * 20) / 11} width="30" height={20 / 11} fill="#BF0A30" />
          ))}
          <rect width="13" height={(20 / 11) * 6} fill="#002868" />
          <polygon points={starPoints(6.5, 5.4, 2.6, 1.1)} fill="#F5F1E6" />
        </>
      );
    default:
      return <rect width="30" height="20" fill="#34527D" />;
  }
}

interface FlagProps {
  code: string;
  className?: string;
  title?: string;
}

export function Flag({ code, className = 'h-4 w-6', title }: FlagProps) {
  const name = title ?? COUNTRY_MAP[code]?.name ?? code;
  const style: CSSProperties = { display: 'inline-block', flex: 'none' };
  return (
    <span
      className={`${className} inline-block overflow-hidden rounded-[3px] ring-1 ring-black/40 shadow-sm`}
      style={style}
      title={name}
      aria-label={name}
      role="img"
    >
      <svg viewBox="0 0 30 20" width="100%" height="100%" preserveAspectRatio="none" style={{ display: 'block' }}>
        {flagContent(code)}
      </svg>
    </span>
  );
}
