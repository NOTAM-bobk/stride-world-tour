import type { BotArchetype, EventId, RankId } from '../types';

export interface AthleteDef {
  id: string;
  name: string;
  country: string;
  flag: string;
  team: string;
  specialty: 'sprint' | 'mid' | 'distance' | 'steeple' | 'xc';
  pr: string;
  archetype: 'grinder' | 'sitkick' | 'frontrunner' | 'rabbit';
  strength: number;
  source: string;
}

const ATHLETE_COUNTRY_CODES: Record<string, string> = {
  'United States': 'USA',
  Kenya: 'KEN',
  Ethiopia: 'ETH',
  'Great Britain': 'GBR',
  Norway: 'NOR',
  Morocco: 'MAR',
  Uganda: 'UGA',
  Botswana: 'BOT',
  'Dominican Republic': 'DOM',
  Netherlands: 'NED',
  Canada: 'CAN',
  Jamaica: 'JAM',
  Australia: 'AUS',
  France: 'FRA',
  Germany: 'GER',
  Italy: 'ITA',
  Spain: 'ESP',
  Brazil: 'BRA',
  Japan: 'JPN',
  Switzerland: 'SUI',
  Sweden: 'SWE',
  'South Africa': 'RSA',
  Mexico: 'MEX',
  Ireland: 'IRL',
  'New Zealand': 'NZL',
};

/** Country code used by the race engine for a real athlete's home country. */
export function athleteCountryCode(country: string): string {
  return ATHLETE_COUNTRY_CODES[country] ?? 'USA';
}

/** Map a real athlete's running style onto the race engine's bot archetypes. */
export function athleteArchetype(a: AthleteDef): BotArchetype {
  switch (a.archetype) {
    case 'sitkick':
      return 'SIT_KICK';
    case 'frontrunner':
      return 'FRONTRUNNER';
    case 'rabbit':
      return 'RABBIT';
    case 'grinder':
    default:
      return 'GRINDER';
  }
}

/**
 * Real runners, curated per competitive rank.
 * High school and college entries are the kind of athletes whose marks and
 * profiles live on Athletic.net (athletic.net/search?q=<name>). Pro entries
 * use the same names fans know from Trials, Worlds and Olympic broadcasts.
 */
export const ATHLETE_POOLS: Record<RankId, AthleteDef[]> = {
  HS_JV: [
    { id: 'caden-leonard', name: 'Caden Leonard', country: 'United States', flag: '🇺🇸', team: 'Southlake Carroll HS (TX)', specialty: 'distance', pr: '3200m 8:45', archetype: 'grinder', strength: 1.0, source: 'Athletic.net' },
    { id: 'cooper-luther', name: 'Cooper Luther', country: 'United States', flag: '🇺🇸', team: 'Bothell HS (WA)', specialty: 'mid', pr: '1600m 3:59.8', archetype: 'sitkick', strength: 1.005, source: 'Athletic.net' },
    { id: 'ty-garrett', name: 'Ty Garrett', country: 'United States', flag: '🇺🇸', team: 'Cedar Park HS (TX)', specialty: 'distance', pr: '3200m 8:46', archetype: 'frontrunner', strength: 1.0, source: 'Athletic.net' },
    { id: 'addy-ritzenhein', name: 'Addy Ritzenhein', country: 'United States', flag: '🇺🇸', team: 'Rockford HS (MI)', specialty: 'distance', pr: '3200m 10:05', archetype: 'grinder', strength: 0.995, source: 'Athletic.net' },
    { id: 'ruth-white', name: 'Ruth White', country: 'United States', flag: '🇺🇸', team: 'Orono HS (ME)', specialty: 'distance', pr: '3200m 10:29', archetype: 'sitkick', strength: 1.02, source: 'Athletic.net' },
    { id: 'sophia-rodriguez', name: 'Sophia Rodriguez', country: 'United States', flag: '🇺🇸', team: 'Mercer Island HS (WA)', specialty: 'distance', pr: '3200m 10:25', archetype: 'grinder', strength: 1.015, source: 'Athletic.net' },
    { id: 'quincy-wilson', name: 'Quincy Wilson', country: 'United States', flag: '🇺🇸', team: 'Bullis School (MD)', specialty: 'sprint', pr: '400m 44.20', archetype: 'frontrunner', strength: 0.985, source: 'Athletic.net' },
    { id: 'gout-gout', name: 'Gout Gout', country: 'Australia', flag: '🇦🇺', team: 'Ipswich Grammar (QLD)', specialty: 'sprint', pr: '200m 20.04', archetype: 'frontrunner', strength: 0.995, source: 'Athletic.net' },
    { id: 'faith-cherotich', name: 'Faith Cherotich', country: 'Kenya', flag: '🇰🇪', team: 'Kenya', specialty: 'steeple', pr: '3000m SC 9:12.47', archetype: 'grinder', strength: 1.0, source: 'Athletic.net' },
    { id: 'medina-eisa', name: 'Medina Eisa', country: 'Ethiopia', flag: '🇪🇹', team: 'Ethiopia', specialty: 'distance', pr: '5000m 14:16.54', archetype: 'grinder', strength: 1.005, source: 'Athletic.net' },
    { id: 'jolanda-kallabis', name: 'Jolanda Kallabis', country: 'Germany', flag: '🇩🇪', team: 'Germany', specialty: 'steeple', pr: '3000m SC 9:31.00', archetype: 'sitkick', strength: 1.01, source: 'Athletic.net' },
    { id: 'audrey-werro', name: 'Audrey Werro', country: 'Switzerland', flag: '🇨🇭', team: 'Switzerland', specialty: 'mid', pr: '800m 1:58.50', archetype: 'sitkick', strength: 1.005, source: 'Athletic.net' },
    { id: 'nozomi-tanaka', name: 'Nozomi Tanaka', country: 'Japan', flag: '🇯🇵', team: 'Japan', specialty: 'distance', pr: '5000m 14:53.00', archetype: 'frontrunner', strength: 1.01, source: 'Athletic.net' },
  ],
  HS_VARSITY: [
    { id: 'sadie-engelhardt', name: 'Sadie Engelhardt', country: 'United States', flag: '🇺🇸', team: 'Ventura HS (CA)', specialty: 'mid', pr: '1600m 4:29.86', archetype: 'sitkick', strength: 0.985, source: 'Athletic.net' },
    { id: 'drew-griffith', name: 'Drew Griffith', country: 'United States', flag: '🇺🇸', team: 'Butler HS (PA)', specialty: 'steeple', pr: 'Mile 3:57.94', archetype: 'grinder', strength: 0.98, source: 'Athletic.net' },
    { id: 'daniel-simmons', name: 'Daniel Simmons', country: 'United States', flag: '🇺🇸', team: 'American Fork HS (UT)', specialty: 'distance', pr: '3200m 8:41.22', archetype: 'frontrunner', strength: 0.985, source: 'Athletic.net' },
    { id: 'katelyn-tuohy', name: 'Katelyn Tuohy', country: 'United States', flag: '🇺🇸', team: 'North Rockland HS (NY)', specialty: 'distance', pr: '3200m 9:51.16', archetype: 'frontrunner', strength: 0.98, source: 'Athletic.net' },
    { id: 'nico-young', name: 'Nico Young', country: 'United States', flag: '🇺🇸', team: 'Newbury Park HS (CA)', specialty: 'distance', pr: '3200m 8:39.44', archetype: 'grinder', strength: 0.98, source: 'Athletic.net' },
    { id: 'mary-cain', name: 'Mary Cain', country: 'United States', flag: '🇺🇸', team: 'Bronxville HS (NY)', specialty: 'mid', pr: '1500m 4:04.62', archetype: 'sitkick', strength: 0.995, source: 'Athletic.net' },
    { id: 'sydney-mclaughlin', name: 'Sydney McLaughlin', country: 'United States', flag: '🇺🇸', team: 'Union Catholic HS (NJ)', specialty: 'sprint', pr: '400m 51.61', archetype: 'frontrunner', strength: 0.975, source: 'Athletic.net' },
    { id: 'alan-webb', name: 'Alan Webb', country: 'United States', flag: '🇺🇸', team: 'South Lakes HS (VA)', specialty: 'mid', pr: 'Mile 3:53.43', archetype: 'rabbit', strength: 0.985, source: 'Athletic.net' },
    { id: 'quincy-wilson', name: 'Quincy Wilson', country: 'United States', flag: '🇺🇸', team: 'Bullis School (MD)', specialty: 'sprint', pr: '400m 44.20', archetype: 'frontrunner', strength: 0.97, source: 'Athletic.net' },
    { id: 'keely-hodgkinson', name: 'Keely Hodgkinson', country: 'Great Britain', flag: '🇬🇧', team: 'Great Britain', specialty: 'mid', pr: '800m 1:54.61', archetype: 'frontrunner', strength: 0.975, source: 'Athletic.net' },
    { id: 'akani-simbine', name: 'Akani Simbine', country: 'South Africa', flag: '🇿🇦', team: 'South Africa', specialty: 'sprint', pr: '100m 9.86', archetype: 'sitkick', strength: 0.98, source: 'Athletic.net' },
    { id: 'jessica-hull', name: 'Jessica Hull', country: 'Australia', flag: '🇦🇺', team: 'Australia', specialty: 'distance', pr: '5000m 14:30.00', archetype: 'grinder', strength: 0.98, source: 'Athletic.net' },
    { id: 'anass-essayi', name: 'Anass Essayi', country: 'Morocco', flag: '🇲🇦', team: 'Morocco', specialty: 'mid', pr: '1500m 3:32.00', archetype: 'sitkick', strength: 0.99, source: 'Athletic.net' },
    { id: 'nadia-battocletti', name: 'Nadia Battocletti', country: 'Italy', flag: '🇮🇹', team: 'Italy', specialty: 'distance', pr: '10000m 30:50.00', archetype: 'grinder', strength: 0.985, source: 'Athletic.net' },
    { id: 'mujinga-kambundji', name: 'Mujinga Kambundji', country: 'Switzerland', flag: '🇨🇭', team: 'Switzerland', specialty: 'sprint', pr: '200m 22.05', archetype: 'grinder', strength: 0.985, source: 'Athletic.net' },
  ],
  COLLEGE: [
    { id: 'parker-valby', name: 'Parker Valby', country: 'United States', flag: '🇺🇸', team: 'Florida', specialty: 'distance', pr: '10000m 30:50.43', archetype: 'frontrunner', strength: 0.975, source: 'Athletic.net' },
    { id: 'graham-blanks', name: 'Graham Blanks', country: 'United States', flag: '🇺🇸', team: 'Harvard', specialty: 'distance', pr: '10000m 27:59.6', archetype: 'grinder', strength: 0.98, source: 'Athletic.net' },
    { id: 'michaela-rose', name: 'Michaela Rose', country: 'United States', flag: '🇺🇸', team: 'LSU', specialty: 'mid', pr: '800m 1:58.37', archetype: 'frontrunner', strength: 0.985, source: 'Athletic.net' },
    { id: 'kenneth-rooks', name: 'Kenneth Rooks', country: 'United States', flag: '🇺🇸', team: 'BYU', specialty: 'steeple', pr: '3000m SC 8:15.48', archetype: 'sitkick', strength: 0.98, source: 'Athletic.net' },
    { id: 'cooper-teare', name: 'Cooper Teare', country: 'United States', flag: '🇺🇸', team: 'Oregon', specialty: 'mid', pr: '1500m 3:34.60', archetype: 'sitkick', strength: 0.985, source: 'Athletic.net' },
    { id: 'cole-hocker', name: 'Cole Hocker', country: 'United States', flag: '🇺🇸', team: 'Oregon', specialty: 'mid', pr: '1500m 3:31.17', archetype: 'sitkick', strength: 0.975, source: 'Athletic.net' },
    { id: 'yared-nuguse', name: 'Yared Nuguse', country: 'United States', flag: '🇺🇸', team: 'Notre Dame', specialty: 'mid', pr: '1500m 3:33.93', archetype: 'grinder', strength: 0.98, source: 'Athletic.net' },
    { id: 'abby-steiner', name: 'Abby Steiner', country: 'United States', flag: '🇺🇸', team: 'Kentucky', specialty: 'sprint', pr: '400m 50.44', archetype: 'frontrunner', strength: 0.985, source: 'Athletic.net' },
    { id: 'athing-mu', name: 'Athing Mu', country: 'United States', flag: '🇺🇸', team: 'Texas A&M', specialty: 'mid', pr: '800m 1:57.73', archetype: 'sitkick', strength: 0.975, source: 'Athletic.net' },
    { id: 'parker-wolfe', name: 'Parker Wolfe', country: 'United States', flag: '🇺🇸', team: 'North Carolina', specialty: 'distance', pr: '5000m 13:19.41', archetype: 'grinder', strength: 0.99, source: 'Athletic.net' },
    { id: 'olivia-markezich', name: 'Olivia Markezich', country: 'United States', flag: '🇺🇸', team: 'Notre Dame', specialty: 'steeple', pr: '3000m SC 9:25.40', archetype: 'grinder', strength: 0.995, source: 'Athletic.net' },
    { id: 'ky-robinson', name: 'Ky Robinson', country: 'Australia', flag: '🇦🇺', team: 'Stanford', specialty: 'distance', pr: '10000m 27:45.00', archetype: 'grinder', strength: 0.98, source: 'Athletic.net' },
    { id: 'ackera-nugent', name: 'Ackera Nugent', country: 'Jamaica', flag: '🇯🇲', team: 'Arkansas', specialty: 'sprint', pr: '100mH 12.24', archetype: 'frontrunner', strength: 0.98, source: 'Athletic.net' },
    { id: 'doris-lemngole', name: 'Doris Lemngole', country: 'Kenya', flag: '🇰🇪', team: 'Alabama', specialty: 'steeple', pr: '3000m SC 9:15.00', archetype: 'grinder', strength: 0.985, source: 'Athletic.net' },
    { id: 'charles-philibert-thiboutot', name: 'Charles Philibert-Thiboutot', country: 'Canada', flag: '🇨🇦', team: 'Canada', specialty: 'mid', pr: '1500m 3:34.00', archetype: 'sitkick', strength: 0.99, source: 'Athletic.net' },
    { id: 'tatiane-raquel-da-silva', name: 'Tatiane Raquel da Silva', country: 'Brazil', flag: '🇧🇷', team: 'Brazil', specialty: 'steeple', pr: '3000m SC 9:30.00', archetype: 'grinder', strength: 0.995, source: 'Athletic.net' },
    { id: 'anass-essayi', name: 'Anass Essayi', country: 'Morocco', flag: '🇲🇦', team: 'Morocco', specialty: 'mid', pr: '1500m 3:32.00', archetype: 'sitkick', strength: 0.98, source: 'Athletic.net' },
  ],
  CLUB: [
    { id: 'drew-hunter', name: 'Drew Hunter', country: 'United States', flag: '🇺🇸', team: 'Tinman Elite', specialty: 'mid', pr: '1500m 3:35.81', archetype: 'sitkick', strength: 1.0, source: 'Athletic.net' },
    { id: 'joe-klecker', name: 'Joe Klecker', country: 'United States', flag: '🇺🇸', team: 'On Athletics Club', specialty: 'distance', pr: '10000m 27:57.00', archetype: 'grinder', strength: 0.985, source: 'Athletic.net' },
    { id: 'alicia-monson', name: 'Alicia Monson', country: 'United States', flag: '🇺🇸', team: 'On Athletics Club', specialty: 'distance', pr: '10000m 30:53.46', archetype: 'grinder', strength: 0.985, source: 'Athletic.net' },
    { id: 'morgan-mcdonald', name: 'Morgan McDonald', country: 'Australia', flag: '🇦🇺', team: 'On Athletics Club', specialty: 'distance', pr: '5000m 13:13.70', archetype: 'sitkick', strength: 0.99, source: 'Athletic.net' },
    { id: 'molly-huddle', name: 'Molly Huddle', country: 'United States', flag: '🇺🇸', team: 'Saucony', specialty: 'distance', pr: '10000m 30:47.25', archetype: 'frontrunner', strength: 0.99, source: 'Athletic.net' },
    { id: 'aliphine-tuliamuk', name: 'Aliphine Tuliamuk', country: 'United States', flag: '🇺🇸', team: 'HOKA NAZ Elite', specialty: 'distance', pr: 'Half 1:07:25', archetype: 'grinder', strength: 1.0, source: 'Athletic.net' },
    { id: 'grant-fisher', name: 'Grant Fisher', country: 'United States', flag: '🇺🇸', team: 'Nike Bowerman', specialty: 'distance', pr: '5000m 12:51.84', archetype: 'sitkick', strength: 0.97, source: 'Athletic.net' },
    { id: 'elise-cranny', name: 'Elise Cranny', country: 'United States', flag: '🇺🇸', team: 'Nike Bowerman', specialty: 'distance', pr: '5000m 14:33.17', archetype: 'grinder', strength: 0.985, source: 'Athletic.net' },
    { id: 'donavan-brazier', name: 'Donavan Brazier', country: 'United States', flag: '🇺🇸', team: 'Nike', specialty: 'mid', pr: '800m 1:42.34', archetype: 'frontrunner', strength: 0.98, source: 'Athletic.net' },
    { id: 'ajee-wilson', name: "Ajee' Wilson", country: 'United States', flag: '🇺🇸', team: 'adidas', specialty: 'mid', pr: '800m 1:55.61', archetype: 'sitkick', strength: 0.99, source: 'Athletic.net' },
    { id: 'hillary-bor', name: 'Hillary Bor', country: 'United States', flag: '🇺🇸', team: 'HOKA NAZ Elite', specialty: 'steeple', pr: '3000m SC 8:08.41', archetype: 'frontrunner', strength: 0.975, source: 'Athletic.net' },
    { id: 'keely-hodgkinson', name: 'Keely Hodgkinson', country: 'Great Britain', flag: '🇬🇧', team: 'Great Britain', specialty: 'mid', pr: '800m 1:54.61', archetype: 'frontrunner', strength: 0.97, source: 'Athletic.net' },
    { id: 'sifan-hassan', name: 'Sifan Hassan', country: 'Netherlands', flag: '🇳🇱', team: 'Netherlands', specialty: 'distance', pr: '10000m 29:06.82', archetype: 'sitkick', strength: 0.975, source: 'Athletic.net' },
    { id: 'marco-arop', name: 'Marco Arop', country: 'Canada', flag: '🇨🇦', team: 'Canada', specialty: 'mid', pr: '800m 1:41.20', archetype: 'sitkick', strength: 0.975, source: 'Athletic.net' },
    { id: 'beatrice-chebet', name: 'Beatrice Chebet', country: 'Kenya', flag: '🇰🇪', team: 'Kenya', specialty: 'distance', pr: '5000m 14:03.05', archetype: 'sitkick', strength: 0.97, source: 'Athletic.net' },
    { id: 'yomif-kejelcha', name: 'Yomif Kejelcha', country: 'Ethiopia', flag: '🇪🇹', team: 'Ethiopia', specialty: 'distance', pr: '10000m 26:31.01', archetype: 'frontrunner', strength: 0.98, source: 'Athletic.net' },
    { id: 'stewart-mcsweyn', name: 'Stewart McSweyn', country: 'Australia', flag: '🇦🇺', team: 'Australia', specialty: 'distance', pr: '1500m 3:29.51', archetype: 'grinder', strength: 0.985, source: 'Athletic.net' },
    { id: 'ryuji-miura', name: 'Ryuji Miura', country: 'Japan', flag: '🇯🇵', team: 'Japan', specialty: 'steeple', pr: '3000m SC 8:09.91', archetype: 'frontrunner', strength: 0.985, source: 'Athletic.net' },
  ],
  TRIALS: [
    { id: 'bryce-hoppel', name: 'Bryce Hoppel', country: 'United States', flag: '🇺🇸', team: 'USA National Team', specialty: 'mid', pr: '800m 1:41.67', archetype: 'sitkick', strength: 0.975, source: 'Athletic.net' },
    { id: 'hobbs-kessler', name: 'Hobbs Kessler', country: 'United States', flag: '🇺🇸', team: 'USA National Team', specialty: 'mid', pr: '1500m 3:29.45', archetype: 'frontrunner', strength: 0.975, source: 'Athletic.net' },
    { id: 'nikki-hiltz', name: 'Nikki Hiltz', country: 'United States', flag: '🇺🇸', team: 'USA National Team', specialty: 'mid', pr: '1500m 3:57.76', archetype: 'sitkick', strength: 0.98, source: 'Athletic.net' },
    { id: 'emily-mackay', name: 'Emily Mackay', country: 'United States', flag: '🇺🇸', team: 'New Balance Boston', specialty: 'mid', pr: '1500m 3:59.8', archetype: 'grinder', strength: 0.99, source: 'Athletic.net' },
    { id: 'yared-nuguse', name: 'Yared Nuguse', country: 'United States', flag: '🇺🇸', team: 'USA National Team', specialty: 'mid', pr: '1500m 3:27.80', archetype: 'grinder', strength: 0.97, source: 'Athletic.net' },
    { id: 'cole-hocker', name: 'Cole Hocker', country: 'United States', flag: '🇺🇸', team: 'USA National Team', specialty: 'mid', pr: '1500m 3:27.65', archetype: 'sitkick', strength: 0.97, source: 'Athletic.net' },
    { id: 'elle-st-pierre', name: 'Elle St. Pierre', country: 'United States', flag: '🇺🇸', team: 'New Balance', specialty: 'mid', pr: '1500m 3:56.00', archetype: 'sitkick', strength: 0.975, source: 'Athletic.net' },
    { id: 'grant-fisher', name: 'Grant Fisher', country: 'United States', flag: '🇺🇸', team: 'Nike Bowerman', specialty: 'distance', pr: '5000m 12:51.84', archetype: 'sitkick', strength: 0.97, source: 'Athletic.net' },
    { id: 'woody-kincaid', name: 'Woody Kincaid', country: 'United States', flag: '🇺🇸', team: 'Nike Bowerman', specialty: 'distance', pr: '10000m 26:57.57', archetype: 'frontrunner', strength: 0.985, source: 'Athletic.net' },
    { id: 'elise-cranny', name: 'Elise Cranny', country: 'United States', flag: '🇺🇸', team: 'Nike Bowerman', specialty: 'distance', pr: '5000m 14:33.17', archetype: 'grinder', strength: 0.985, source: 'Athletic.net' },
    { id: 'quincy-hall', name: 'Quincy Hall', country: 'United States', flag: '🇺🇸', team: 'USA National Team', specialty: 'sprint', pr: '400m 43.40', archetype: 'sitkick', strength: 0.97, source: 'Athletic.net' },
    { id: 'alexis-holmes', name: 'Alexis Holmes', country: 'United States', flag: '🇺🇸', team: 'USA National Team', specialty: 'sprint', pr: '400m 49.55', archetype: 'frontrunner', strength: 0.98, source: 'Athletic.net' },
    { id: 'trevor-bassitt', name: 'Trevor Bassitt', country: 'United States', flag: '🇺🇸', team: 'USA National Team', specialty: 'steeple', pr: '400mH 47.38', archetype: 'grinder', strength: 0.985, source: 'Athletic.net' },
    { id: 'shamier-little', name: 'Shamier Little', country: 'United States', flag: '🇺🇸', team: 'USA National Team', specialty: 'sprint', pr: '400mH 52.39', archetype: 'sitkick', strength: 0.985, source: 'Athletic.net' },
    { id: 'josh-kerr', name: 'Josh Kerr', country: 'Great Britain', flag: '🇬🇧', team: 'Great Britain', specialty: 'mid', pr: '1500m 3:27.79', archetype: 'sitkick', strength: 0.97, source: 'Athletic.net' },
    { id: 'mary-moraa', name: 'Mary Moraa', country: 'Kenya', flag: '🇰🇪', team: 'Kenya', specialty: 'mid', pr: '800m 1:55.85', archetype: 'frontrunner', strength: 0.975, source: 'Athletic.net' },
    { id: 'femke-bol', name: 'Femke Bol', country: 'Netherlands', flag: '🇳🇱', team: 'Netherlands', specialty: 'sprint', pr: '400m 49.17', archetype: 'grinder', strength: 0.975, source: 'Athletic.net' },
    { id: 'andre-de-grasse', name: 'Andre De Grasse', country: 'Canada', flag: '🇨🇦', team: 'Canada', specialty: 'sprint', pr: '200m 19.62', archetype: 'sitkick', strength: 0.98, source: 'Athletic.net' },
    { id: 'shericka-jackson', name: 'Shericka Jackson', country: 'Jamaica', flag: '🇯🇲', team: 'Jamaica', specialty: 'sprint', pr: '200m 21.41', archetype: 'sitkick', strength: 0.98, source: 'Athletic.net' },
    { id: 'soufiane-el-bakkali', name: 'Soufiane El Bakkali', country: 'Morocco', flag: '🇲🇦', team: 'Morocco', specialty: 'steeple', pr: '3000m SC 8:03.66', archetype: 'sitkick', strength: 0.97, source: 'Athletic.net' },
    { id: 'sifan-hassan', name: 'Sifan Hassan', country: 'Netherlands', flag: '🇳🇱', team: 'Netherlands', specialty: 'distance', pr: '5000m 14:13.42', archetype: 'sitkick', strength: 0.98, source: 'Athletic.net' },
  ],
  WORLDS: [
    { id: 'jakob-ingebrigtsen', name: 'Jakob Ingebrigtsen', country: 'Norway', flag: '🇳🇴', team: 'Team Ingebrigtsen', specialty: 'mid', pr: '1500m 3:26.73', archetype: 'frontrunner', strength: 0.965, source: 'Athletic.net' },
    { id: 'josh-kerr', name: 'Josh Kerr', country: 'Great Britain', flag: '🇬🇧', team: 'Brooks Beasts', specialty: 'mid', pr: '1500m 3:27.79', archetype: 'sitkick', strength: 0.97, source: 'Athletic.net' },
    { id: 'faith-kipyegon', name: 'Faith Kipyegon', country: 'Kenya', flag: '🇰🇪', team: 'Kenya', specialty: 'mid', pr: '1500m 3:49.04 WR', archetype: 'sitkick', strength: 0.96, source: 'Athletic.net' },
    { id: 'beatrice-chebet', name: 'Beatrice Chebet', country: 'Kenya', flag: '🇰🇪', team: 'Kenya', specialty: 'distance', pr: '5000m 14:03.05', archetype: 'sitkick', strength: 0.965, source: 'Athletic.net' },
    { id: 'gudaf-tsegay', name: 'Gudaf Tsegay', country: 'Ethiopia', flag: '🇪🇹', team: 'Ethiopia', specialty: 'distance', pr: '5000m 14:00.21', archetype: 'frontrunner', strength: 0.975, source: 'Athletic.net' },
    { id: 'letsile-tebogo', name: 'Letsile Tebogo', country: 'Botswana', flag: '🇧🇼', team: 'Botswana', specialty: 'sprint', pr: '400m 44.13', archetype: 'sitkick', strength: 0.965, source: 'Athletic.net' },
    { id: 'emmanuel-wanyonyi', name: 'Emmanuel Wanyonyi', country: 'Kenya', flag: '🇰🇪', team: 'Kenya', specialty: 'mid', pr: '800m 1:41.11', archetype: 'frontrunner', strength: 0.97, source: 'Athletic.net' },
    { id: 'marco-arop', name: 'Marco Arop', country: 'Canada', flag: '🇨🇦', team: 'Canada', specialty: 'mid', pr: '800m 1:41.20', archetype: 'sitkick', strength: 0.975, source: 'Athletic.net' },
    { id: 'mary-moraa', name: 'Mary Moraa', country: 'Kenya', flag: '🇰🇪', team: 'Kenya', specialty: 'mid', pr: '800m 1:55.85', archetype: 'frontrunner', strength: 0.975, source: 'Athletic.net' },
    { id: 'diribe-welteji', name: 'Diribe Welteji', country: 'Ethiopia', flag: '🇪🇹', team: 'Ethiopia', specialty: 'mid', pr: '1500m 3:52.75', archetype: 'grinder', strength: 0.985, source: 'Athletic.net' },
    { id: 'sydney-mclaughlin-l', name: 'Sydney McLaughlin-Levrone', country: 'United States', flag: '🇺🇸', team: 'New Balance', specialty: 'sprint', pr: '400m 48.74', archetype: 'frontrunner', strength: 0.96, source: 'Athletic.net' },
    { id: 'marileidy-paulino', name: 'Marileidy Paulino', country: 'Dominican Republic', flag: '🇩🇴', team: 'Dominican Republic', specialty: 'sprint', pr: '400m 48.17', archetype: 'sitkick', strength: 0.965, source: 'Athletic.net' },
    { id: 'quincy-hall', name: 'Quincy Hall', country: 'United States', flag: '🇺🇸', team: 'United States', specialty: 'sprint', pr: '400m 43.40', archetype: 'sitkick', strength: 0.965, source: 'Athletic.net' },
    { id: 'femke-bol', name: 'Femke Bol', country: 'Netherlands', flag: '🇳🇱', team: 'Netherlands', specialty: 'sprint', pr: '400m 49.17', archetype: 'grinder', strength: 0.975, source: 'Athletic.net' },
    { id: 'joshua-cheptegei', name: 'Joshua Cheptegei', country: 'Uganda', flag: '🇺🇬', team: 'Uganda', specialty: 'distance', pr: '10000m 26:11.00', archetype: 'grinder', strength: 0.965, source: 'Athletic.net' },
    { id: 'grant-fisher', name: 'Grant Fisher', country: 'United States', flag: '🇺🇸', team: 'Nike Bowerman', specialty: 'distance', pr: '5000m 12:51.84', archetype: 'sitkick', strength: 0.975, source: 'Athletic.net' },
    { id: 'cole-hocker', name: 'Cole Hocker', country: 'United States', flag: '🇺🇸', team: 'United States', specialty: 'mid', pr: '1500m 3:27.65', archetype: 'sitkick', strength: 0.97, source: 'Athletic.net' },
    { id: 'soufiane-el-bakkali', name: 'Soufiane El Bakkali', country: 'Morocco', flag: '🇲🇦', team: 'Morocco', specialty: 'steeple', pr: '3000m SC 8:03.66', archetype: 'sitkick', strength: 0.97, source: 'Athletic.net' },
    { id: 'beatrice-chepkoech', name: 'Beatrice Chepkoech', country: 'Kenya', flag: '🇰🇪', team: 'Kenya', specialty: 'steeple', pr: '3000m SC 8:44.32 WR', archetype: 'frontrunner', strength: 0.975, source: 'Athletic.net' },
  ],
  OLYMPICS: [
    { id: 'noah-lyles', name: 'Noah Lyles', country: 'United States', flag: '🇺🇸', team: 'United States', specialty: 'sprint', pr: '200m 19.31', archetype: 'sitkick', strength: 0.965, source: 'Athletic.net' },
    { id: 'gabby-thomas', name: 'Gabby Thomas', country: 'United States', flag: '🇺🇸', team: 'United States', specialty: 'sprint', pr: '200m 21.60', archetype: 'grinder', strength: 0.97, source: 'Athletic.net' },
    { id: 'sydney-mclaughlin-l', name: 'Sydney McLaughlin-Levrone', country: 'United States', flag: '🇺🇸', team: 'New Balance', specialty: 'sprint', pr: '400mH 50.37 WR', archetype: 'frontrunner', strength: 0.955, source: 'Athletic.net' },
    { id: 'marileidy-paulino', name: 'Marileidy Paulino', country: 'Dominican Republic', flag: '🇩🇴', team: 'Dominican Republic', specialty: 'sprint', pr: '400m 48.17', archetype: 'sitkick', strength: 0.96, source: 'Athletic.net' },
    { id: 'quincy-hall', name: 'Quincy Hall', country: 'United States', flag: '🇺🇸', team: 'United States', specialty: 'sprint', pr: '400m 43.40', archetype: 'sitkick', strength: 0.963, source: 'Athletic.net' },
    { id: 'letsile-tebogo', name: 'Letsile Tebogo', country: 'Botswana', flag: '🇧🇼', team: 'Botswana', specialty: 'sprint', pr: '200m 19.46', archetype: 'sitkick', strength: 0.963, source: 'Athletic.net' },
    { id: 'emmanuel-wanyonyi', name: 'Emmanuel Wanyonyi', country: 'Kenya', flag: '🇰🇪', team: 'Kenya', specialty: 'mid', pr: '800m 1:41.11', archetype: 'frontrunner', strength: 0.965, source: 'Athletic.net' },
    { id: 'marco-arop', name: 'Marco Arop', country: 'Canada', flag: '🇨🇦', team: 'Canada', specialty: 'mid', pr: '800m 1:41.20', archetype: 'sitkick', strength: 0.97, source: 'Athletic.net' },
    { id: 'faith-kipyegon', name: 'Faith Kipyegon', country: 'Kenya', flag: '🇰🇪', team: 'Kenya', specialty: 'mid', pr: '1500m 3:49.04 WR', archetype: 'sitkick', strength: 0.952, source: 'Athletic.net' },
    { id: 'beatrice-chebet', name: 'Beatrice Chebet', country: 'Kenya', flag: '🇰🇪', team: 'Kenya', specialty: 'distance', pr: '5000m 14:03.05', archetype: 'sitkick', strength: 0.96, source: 'Athletic.net' },
    { id: 'sifan-hassan', name: 'Sifan Hassan', country: 'Netherlands', flag: '🇳🇱', team: 'Netherlands', specialty: 'distance', pr: '10000m 29:06.82', archetype: 'sitkick', strength: 0.965, source: 'Athletic.net' },
    { id: 'eliud-kipchoge', name: 'Eliud Kipchoge', country: 'Kenya', flag: '🇰🇪', team: 'Kenya', specialty: 'distance', pr: 'Marathon 2:01:09', archetype: 'grinder', strength: 0.97, source: 'Athletic.net' },
    { id: 'kenenisa-bekele', name: 'Kenenisa Bekele', country: 'Ethiopia', flag: '🇪🇹', team: 'Ethiopia', specialty: 'distance', pr: '10000m 26:17.53', archetype: 'grinder', strength: 0.975, source: 'Athletic.net' },
    { id: 'joshua-cheptegei', name: 'Joshua Cheptegei', country: 'Uganda', flag: '🇺🇬', team: 'Uganda', specialty: 'distance', pr: '10000m 26:11.00', archetype: 'grinder', strength: 0.96, source: 'Athletic.net' },
    { id: 'jakob-ingebrigtsen', name: 'Jakob Ingebrigtsen', country: 'Norway', flag: '🇳🇴', team: 'Norway', specialty: 'mid', pr: '1500m 3:26.73', archetype: 'frontrunner', strength: 0.965, source: 'Athletic.net' },
    { id: 'josh-kerr', name: 'Josh Kerr', country: 'Great Britain', flag: '🇬🇧', team: 'Great Britain', specialty: 'mid', pr: '1500m 3:27.79', archetype: 'sitkick', strength: 0.97, source: 'Athletic.net' },
    { id: 'cole-hocker', name: 'Cole Hocker', country: 'United States', flag: '🇺🇸', team: 'United States', specialty: 'mid', pr: '1500m 3:27.65', archetype: 'sitkick', strength: 0.962, source: 'Athletic.net' },
    { id: 'soufiane-el-bakkali', name: 'Soufiane El Bakkali', country: 'Morocco', flag: '🇲🇦', team: 'Morocco', specialty: 'steeple', pr: '3000m SC 8:03.66', archetype: 'sitkick', strength: 0.965, source: 'Athletic.net' },
    { id: 'beatrice-chepkoech', name: 'Beatrice Chepkoech', country: 'Kenya', flag: '🇰🇪', team: 'Kenya', specialty: 'steeple', pr: '3000m SC 8:44.32 WR', archetype: 'frontrunner', strength: 0.97, source: 'Athletic.net' },
    { id: 'lamecha-girma', name: 'Lamecha Girma', country: 'Ethiopia', flag: '🇪🇹', team: 'Ethiopia', specialty: 'steeple', pr: '3000m SC 7:52.11 WR', archetype: 'grinder', strength: 0.958, source: 'Athletic.net' },
  ],
};

const SPECIALTY_FIT: Record<EventId, { primary: AthleteDef['specialty'][]; secondary: AthleteDef['specialty'][] }> = {
  '200m': { primary: ['sprint', 'mid'], secondary: ['distance', 'steeple', 'xc'] },
  '400m': { primary: ['sprint', 'mid'], secondary: ['steeple', 'distance', 'xc'] },
  '600m': { primary: ['sprint', 'mid'], secondary: ['distance', 'steeple', 'xc'] },
  '800m': { primary: ['mid', 'sprint'], secondary: ['distance', 'steeple', 'xc'] },
  '1000m': { primary: ['mid', 'distance'], secondary: ['sprint', 'steeple', 'xc'] },
  '1500m': { primary: ['mid', 'distance', 'steeple'], secondary: ['sprint', 'xc'] },
  '3000m_SC': { primary: ['steeple', 'distance', 'mid'], secondary: ['xc', 'sprint'] },
  '2000m_SC': { primary: ['steeple', 'distance', 'mid'], secondary: ['xc', 'sprint'] },
  '5000m': { primary: ['distance', 'mid', 'steeple'], secondary: ['xc', 'sprint'] },
  '10000m': { primary: ['distance', 'steeple'], secondary: ['mid', 'xc', 'sprint'] },
  XC_5K: { primary: ['distance', 'xc', 'steeple'], secondary: ['mid', 'sprint'] },
  XC_6K: { primary: ['distance', 'xc', 'steeple'], secondary: ['mid', 'sprint'] },
  XC_8K: { primary: ['distance', 'xc', 'steeple'], secondary: ['mid', 'sprint'] },
  XC_10K: { primary: ['distance', 'xc', 'steeple'], secondary: ['mid', 'sprint'] },
};

function hashSeed(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function mulberry32(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Pick real opponents for a race, ordered so the strongest sit at the front of the pool.
 * The field is international: when the player's home country fills most of the first
 * picks, the weakest home picks are swapped for rated runners from other nations.
 */
export function pickOpponents(
  rank: RankId,
  eventId: EventId,
  seedKey: string,
  count = 7,
  homeCountryCode = 'USA',
): AthleteDef[] {
  const pool = ATHLETE_POOLS[rank];
  const fit = SPECIALTY_FIT[eventId];
  const rand = mulberry32(hashSeed(`${rank}:${eventId}:${seedKey}`));
  const shuffled = (list: AthleteDef[]) => {
    const copy = [...list];
    // Fisher-Yates with seeded rng
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  };
  const primary = shuffled(pool.filter((a) => fit.primary.includes(a.specialty)));
  const secondary = shuffled(
    pool.filter((a) => !fit.primary.includes(a.specialty) && fit.secondary.includes(a.specialty)),
  );
  const chosen: AthleteDef[] = [];
  const take = (list: AthleteDef[]) => {
    for (const a of list) {
      if (chosen.length >= count) break;
      if (!chosen.some((c) => c.id === a.id)) chosen.push(a);
    }
  };
  take(primary);
  if (chosen.length < count) take(secondary);
  if (chosen.length < count) take(shuffled(pool));

  // International field: about 40% of the pool comes from outside the player's
  // home country when the pools have enough foreign runners. Swaps prefer
  // foreign runners who fit the event, so a sprint still lines up sprinters.
  const isHome = (a: AthleteDef) => athleteCountryCode(a.country) === homeCountryCode;
  const foreignPool = pool.filter((a) => !isHome(a));
  const targetForeign = Math.min(foreignPool.length, Math.max(2, Math.ceil(count * 0.4)));
  let foreignCount = chosen.filter((a) => !isHome(a)).length;
  const swapCandidates = [
    ...shuffled(foreignPool.filter((a) => fit.primary.includes(a.specialty))),
    ...shuffled(foreignPool.filter((a) => !fit.primary.includes(a.specialty) && fit.secondary.includes(a.specialty))),
    ...shuffled(foreignPool.filter((a) => !fit.primary.includes(a.specialty) && !fit.secondary.includes(a.specialty))),
  ];
  for (const incoming of swapCandidates) {
    if (foreignCount >= targetForeign) break;
    if (chosen.some((c) => c.id === incoming.id)) continue;
    // Swap out the lowest-rated home runner for this foreign runner.
    let weakestHome = -1;
    for (let i = 0; i < chosen.length; i++) {
      if (isHome(chosen[i])) {
        if (weakestHome < 0 || chosen[i].strength > chosen[weakestHome].strength) weakestHome = i;
      }
    }
    if (weakestHome < 0) break;
    chosen[weakestHome] = incoming;
    foreignCount++;
  }

  // Strongest sit at the front of the pool so each race has a headliner fans know.
  chosen.sort((a, b) => a.strength - b.strength);
  return chosen.slice(0, count);
}
