import type { CountryDef } from '../types';

/** Starter country list — flag is rendered as a tiny inline SVG (see ui/Flag.tsx). */
export const COUNTRIES: CountryDef[] = [
  { code: 'USA', name: 'United States', lat: 38.9, lng: -77.04, colors: ['#D7263D', '#1B3A6B'], region: 'North America' },
  { code: 'JAM', name: 'Jamaica', lat: 18.0, lng: -76.79, colors: ['#FFC53D', '#111827'], region: 'Caribbean' },
  { code: 'KEN', name: 'Kenya', lat: -1.29, lng: 36.82, colors: ['#B91C1C', '#166534'], region: 'Africa' },
  { code: 'ETH', name: 'Ethiopia', lat: 9.03, lng: 38.74, colors: ['#15803D', '#FACC15'], region: 'Africa' },
  { code: 'GBR', name: 'Great Britain', lat: 51.51, lng: -0.13, colors: ['#1D4ED8', '#DC2626'], region: 'Europe' },
  { code: 'FRA', name: 'France', lat: 48.86, lng: 2.35, colors: ['#1E40AF', '#DC2626'], region: 'Europe' },
  { code: 'ITA', name: 'Italy', lat: 41.9, lng: 12.5, colors: ['#15803D', '#B91C1C'], region: 'Europe' },
  { code: 'SUI', name: 'Switzerland', lat: 47.38, lng: 8.54, colors: ['#DC2626', '#F5F1E6'], region: 'Europe' },
  { code: 'SWE', name: 'Sweden', lat: 59.33, lng: 18.07, colors: ['#005293', '#FECB00'], region: 'Europe' },
  { code: 'NOR', name: 'Norway', lat: 59.91, lng: 10.75, colors: ['#BA0C2F', '#00205B'], region: 'Europe' },
  { code: 'JPN', name: 'Japan', lat: 35.68, lng: 139.69, colors: ['#BC002D', '#F5F1E6'], region: 'Asia' },
  { code: 'AUS', name: 'Australia', lat: -33.87, lng: 151.21, colors: ['#00843D', '#FFCD00'], region: 'Oceania' },
  { code: 'CAN', name: 'Canada', lat: 45.42, lng: -75.7, colors: ['#D80621', '#111827'], region: 'North America' },
  { code: 'BRA', name: 'Brazil', lat: -15.79, lng: -47.88, colors: ['#009C3B', '#FFDF00'], region: 'South America' },
  { code: 'GER', name: 'Germany', lat: 52.52, lng: 13.4, colors: ['#111827', '#DD0000'], region: 'Europe' },
  { code: 'ESP', name: 'Spain', lat: 40.42, lng: -3.7, colors: ['#AA151B', '#F1BF00'], region: 'Europe' },
  { code: 'NED', name: 'Netherlands', lat: 52.37, lng: 4.9, colors: ['#AE1C28', '#21468B'], region: 'Europe' },
  { code: 'RSA', name: 'South Africa', lat: -25.75, lng: 28.19, colors: ['#007A4D', '#FFB612'], region: 'Africa' },
  { code: 'MEX', name: 'Mexico', lat: 19.43, lng: -99.13, colors: ['#006847', '#CE1126'], region: 'North America' },
  { code: 'MAR', name: 'Morocco', lat: 34.02, lng: -6.84, colors: ['#C1272D', '#006233'], region: 'Africa' },
];

/** Nations that show up in competition fields but are not playable home countries. */
const COMPETITION_NATIONS: CountryDef[] = [
  { code: 'UGA', name: 'Uganda', lat: 0.35, lng: 32.58, colors: ['#111827', '#FCDC04'], region: 'Africa' },
  { code: 'BOT', name: 'Botswana', lat: -24.63, lng: 25.9, colors: ['#6DA9D2', '#111827'], region: 'Africa' },
  { code: 'DOM', name: 'Dominican Republic', lat: 18.49, lng: -69.93, colors: ['#002D62', '#CE1126'], region: 'Caribbean' },
  { code: 'IRL', name: 'Ireland', lat: 53.35, lng: -6.26, colors: ['#169B62', '#FF883E'], region: 'Europe' },
  { code: 'NZL', name: 'New Zealand', lat: -41.29, lng: 174.78, colors: ['#111827', '#C8102E'], region: 'Oceania' },
  { code: 'ZAM', name: 'Zambia', lat: -15.39, lng: 28.32, colors: ['#198A00', '#EF7D00'], region: 'Africa' },
  { code: 'ALG', name: 'Algeria', lat: 36.75, lng: 3.06, colors: ['#006233', '#D21034'], region: 'Africa' },
  { code: 'BRN', name: 'Bahrain', lat: 26.23, lng: 50.59, colors: ['#CE1126', '#F5F1E6'], region: 'Asia' },
  { code: 'LCA', name: 'Saint Lucia', lat: 14.01, lng: -60.99, colors: ['#66CCFF', '#FCD856'], region: 'Caribbean' },
  { code: 'POL', name: 'Poland', lat: 52.23, lng: 21.01, colors: ['#F5F1E6', '#DC143C'], region: 'Europe' },
  { code: 'GRN', name: 'Grenada', lat: 12.06, lng: -61.75, colors: ['#CE1126', '#FCD116'], region: 'Caribbean' },
  { code: 'TTO', name: 'Trinidad and Tobago', lat: 10.66, lng: -61.5, colors: ['#CE1126', '#111827'], region: 'Caribbean' },
  { code: 'LBR', name: 'Liberia', lat: 6.3, lng: -10.8, colors: ['#BF0A30', '#002868'], region: 'Africa' },
  { code: 'NGR', name: 'Nigeria', lat: 9.08, lng: 7.4, colors: ['#008751', '#F5F1E6'], region: 'Africa' },
  { code: 'ERI', name: 'Eritrea', lat: 15.32, lng: 38.93, colors: ['#12AD2B', '#4189DD'], region: 'Africa' },
  { code: 'BAH', name: 'Bahamas', lat: 25.05, lng: -77.35, colors: ['#00778B', '#FFC72C'], region: 'Caribbean' },
];

export const COUNTRY_MAP: Record<string, CountryDef> = Object.fromEntries(
  [...COUNTRIES, ...COMPETITION_NATIONS].map((c) => [c.code, c]),
);

export function countryName(code: string): string {
  return COUNTRY_MAP[code]?.name ?? code;
}
