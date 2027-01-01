import type { BotArchetype, Division, EventId, RankId } from '../types';

export type AthleteGender = 'M' | 'F';
export type AthleteSpecialty = 'sprint' | 'mid' | 'distance' | 'steeple' | 'xc';
export type AthleteArchetype = 'grinder' | 'sitkick' | 'frontrunner' | 'rabbit';

export interface AthleteDef {
  id: string;
  name: string;
  gender: AthleteGender;
  country: string;
  team: string;
  specialty: AthleteSpecialty;
  pr: string;
  archetype: AthleteArchetype;
  strength: number;
  /** Real career level: which tour rank this athlete belongs to. */
  level: RankId;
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
  Zambia: 'ZAM',
  Algeria: 'ALG',
  Bahrain: 'BRN',
  'Saint Lucia': 'LCA',
  Poland: 'POL',
  Grenada: 'GRN',
  'Trinidad and Tobago': 'TTO',
  Liberia: 'LBR',
  Nigeria: 'NGR',
  Eritrea: 'ERI',
  Bahamas: 'BAH',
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

/** Tour levels from lowest to highest. */
export const RANK_LEVELS: RankId[] = ['HS_JV', 'HS_VARSITY', 'COLLEGE', 'CLUB', 'TRIALS', 'WORLDS', 'OLYMPICS'];

type Seed = [
  name: string,
  gender: AthleteGender,
  country: string,
  team: string,
  specialty: AthleteSpecialty,
  pr: string,
  archetype: AthleteArchetype,
  strength: number,
];

/**
 * Real runners, curated by tour level, gender and event type.
 * - HS_JV: current high-school underclassmen and JV-level talents
 * - HS_VARSITY: top US high-school stars
 * - COLLEGE: current NCAA runners
 * - CLUB: post-collegiate club and pro runners
 * - TRIALS: national-team and trials finalists
 * - WORLDS: world championship medalists and finalists
 * - OLYMPICS: Olympic medalists and champions
 * A female career only meets women; a male career only meets men. Each event
 * picks athletes whose specialty matches the distance (sprints, middle
 * distance, steeplechase, distance or cross country).
 */
const POOL_SEEDS: Record<RankId, Seed[]> = {
  HS_JV: [
    // Boys
    ['Cooper Luther', 'M', 'United States', 'Bothell HS (WA)', 'mid', '1600m 3:59.8', 'sitkick', 1.005],
    ['Ty Garrett', 'M', 'United States', 'Cedar Park HS (TX)', 'distance', '3200m 8:46', 'frontrunner', 1.0],
    ['Abdinasir Hassan', 'M', 'United States', 'Northfield HS (CO)', 'distance', '5000m 13:52.31', 'grinder', 0.988],
    ['Ruel Newberry', 'M', 'United States', 'Guyer HS (TX)', 'distance', '3000m 8:12.16', 'grinder', 0.996],
    ['Yohanes van Meerten', 'M', 'United States', 'Flagstaff HS (AZ)', 'distance', '3000m 8:12.16', 'frontrunner', 0.992],
    ['Oliver Horton', 'M', 'United States', 'Coronado HS (CO)', 'distance', '3000m 8:07.86', 'grinder', 0.99],
    ['Marcelo Mantecon', 'M', 'United States', 'Belen Jesuit HS (FL)', 'distance', '2M 8:38.32', 'frontrunner', 0.985],
    ['Quinn Sullivan', 'M', 'United States', 'Niwot HS (CO)', 'mid', '800m 1:49.08', 'sitkick', 0.995],
    ['Nicholas Ferguson', 'M', 'United States', 'Heights HS (TX)', 'mid', '800m 1:48.54', 'frontrunner', 0.992],
    ['Jay McDonald', 'M', 'United States', 'Summit HS (CO)', 'mid', '800m 1:48.64', 'sitkick', 0.994],
    ['Ben Gorsage', 'M', 'United States', 'Washington HS (IL)', 'mid', '800m 1:48.60', 'grinder', 0.993],
    ['Drew Beroset', 'M', 'United States', 'McCallie School (TN)', 'mid', '800m 1:49.59', 'sitkick', 0.998],
    ['Brooks Barbee', 'M', 'United States', 'Christ School (NC)', 'steeple', '2000m SC 5:49.59', 'grinder', 0.995],
    ['Matthew Jensen', 'M', 'United States', 'Bronxville HS (NY)', 'steeple', '3000m SC 9:27.56', 'frontrunner', 1.0],
    ['Leo Shostal', 'M', 'United States', 'Warwick Valley HS (NY)', 'steeple', '3000m SC 9:28.66', 'grinder', 1.006],
    ['Kevin Cooper', 'M', 'United States', 'Cypress Woods HS (TX)', 'sprint', '200m 20.72', 'frontrunner', 0.992],
    ['Davion Crumitie', 'M', 'United States', 'Rickards HS (FL)', 'sprint', '200m 20.66', 'sitkick', 0.99],
    ['Kaleb Samuels', 'M', 'United States', 'Shadow Creek HS (TX)', 'sprint', '200m 20.64', 'frontrunner', 0.994],
    ['Kaedyn Burroughs', 'M', 'United States', 'Wilson HS (CA)', 'sprint', '400m 47.10', 'grinder', 0.995],
    ['Jason Thomas', 'M', 'United States', 'Plantation HS (FL)', 'sprint', '400m 47.73', 'sitkick', 0.998],
    ['Kedric Wright Jr', 'M', 'United States', 'Palatka HS (FL)', 'sprint', '400m 47.23', 'frontrunner', 0.996],
    ['Koi Davis', 'M', 'United States', 'West Port HS (FL)', 'sprint', '400m 47.94', 'grinder', 1.0],
    // Girls
    ['Melanie Doggett', 'F', 'United States', 'Landmark Christian (GA)', 'sprint', '200m 22.48', 'frontrunner', 0.97],
    ['Camryn Dailey', 'F', 'United States', 'Franklinton HS (NC)', 'sprint', '200m 22.73', 'sitkick', 0.98],
    ['Clara Adams', 'F', 'United States', 'Wilson HS (CA)', 'sprint', '400m 51.61', 'grinder', 0.985],
    ['Taylor-Nicole Overton', 'F', 'United States', 'Vero Beach HS (FL)', 'sprint', '400m 51.64', 'frontrunner', 0.986],
    ['Olivia Harris', 'F', 'United States', 'Buford HS (GA)', 'sprint', '400m 52.05', 'sitkick', 0.99],
    ['Natalie Dumas', 'F', 'United States', 'Eastern HS (NJ)', 'sprint', '400m 52.14', 'grinder', 0.99],
    ['Paige Sheppard', 'F', 'United States', 'Union Catholic HS (NJ)', 'mid', '800m 2:00.65', 'sitkick', 0.975],
    ['Ellery Lincoln', 'F', 'United States', 'Lincoln HS (OR)', 'mid', '1500m 4:07.06', 'frontrunner', 0.978],
    ['Natasza Dudek', 'F', 'United States', 'Ann Arbor Pioneer (MI)', 'distance', '5K XC 16:50.1', 'grinder', 0.98],
    ['Leah Starkey', 'F', 'United States', 'Ocean Township HS (NJ)', 'distance', '5K XC 16:49.1', 'frontrunner', 0.982],
    ['Blair Bartlett', 'F', 'United States', 'Lawrenceville School (NJ)', 'distance', '5000m 15:28.07', 'grinder', 0.976],
    ['Averi Lowen', 'F', 'United States', 'Bowdon HS (GA)', 'distance', '2M 9:45.40', 'sitkick', 0.985],
    ['Mia Sirois', 'F', 'United States', 'Barrington HS (IL)', 'distance', '5000m 15:46.74', 'grinder', 0.988],
    ['Addy Ritzenhein', 'F', 'United States', 'Rockford HS (MI)', 'distance', '3200m 10:05', 'grinder', 0.995],
    ['Sophia Rodriguez', 'F', 'United States', 'Mercer Island HS (WA)', 'distance', '3200m 10:25', 'grinder', 1.0],
    ['Ruth White', 'F', 'United States', 'Orono HS (ME)', 'distance', '3200m 10:29', 'sitkick', 1.005],
    ['Caitlin Kasten', 'F', 'United States', 'Marvin Ridge HS (NC)', 'steeple', '2000m SC 6:26.30', 'sitkick', 0.99],
  ],
  HS_VARSITY: [
    // Boys
    ['Tate Taylor', 'M', 'United States', 'Harlan HS (TX)', 'sprint', '200m 19.75', 'frontrunner', 0.975],
    ['Blake Hamilton', 'M', 'United States', 'Tompkins HS (TX)', 'sprint', '200m 20.02', 'sitkick', 0.98],
    ['Jayden DeLeon', 'M', 'United States', 'Oakland Mills HS (MD)', 'sprint', '400m 44.47', 'sitkick', 0.975],
    ['Quincy Wilson', 'M', 'United States', 'Bullis School (MD)', 'sprint', '400m 44.20', 'frontrunner', 0.975],
    ['Cameron Tucker', 'M', 'United States', 'Robinson HS (NC)', 'sprint', '200m 20.66', 'grinder', 0.988],
    ['Josh Shelton', 'M', 'United States', 'Pearland HS (TX)', 'sprint', '400m 45.91', 'frontrunner', 0.985],
    ['Ejam Yohannes', 'M', 'United States', 'Loyola HS (CA)', 'sprint', '400m 45.73', 'sitkick', 0.99],
    ['Gout Gout', 'M', 'Australia', 'Ipswich Grammar (QLD)', 'sprint', '200m 20.04', 'frontrunner', 0.98],
    ['Jackson Spencer', 'M', 'United States', 'Herriman HS (UT)', 'distance', '5000m 13:54.70', 'grinder', 0.98],
    ['Caden Leonard', 'M', 'United States', 'Southlake Carroll HS (TX)', 'distance', '1500m 3:44.24', 'grinder', 0.985],
    ['Daniel Simmons', 'M', 'United States', 'American Fork HS (UT)', 'distance', '3200m 8:41.22', 'frontrunner', 0.985],
    ['Noah Bontrager', 'M', 'United States', 'Westview HS (IN)', 'mid', '800m 1:47.86', 'frontrunner', 0.982],
    ['Caleb Winders', 'M', 'United States', 'Bloomington North HS (IN)', 'mid', '800m 1:47.87', 'frontrunner', 0.984],
    ['Josh Sharp', 'M', 'United States', 'Upper Darby HS (PA)', 'mid', '800m 1:47.22', 'sitkick', 0.98],
    ['Henry Birge', 'M', 'United States', 'Patriot HS (VA)', 'mid', '800m 1:48.32', 'grinder', 0.99],
    ['Carter Smith', 'M', 'United States', 'Mifflin HS (PA)', 'mid', '1500m 3:41.95', 'sitkick', 0.988],
    ['Alan Webb', 'M', 'United States', 'South Lakes HS (VA)', 'mid', 'Mile 3:53.43', 'rabbit', 0.985],
    ['Ibrahim Ford', 'M', 'United States', 'Arkport HS (NY)', 'steeple', '3000m SC 9:05.51', 'frontrunner', 0.985],
    ['Nicholas Mazzeo', 'M', 'United States', 'Lower Merion HS (PA)', 'steeple', '2000m SC 5:37.60', 'sitkick', 0.99],
    ['Drew Griffith', 'M', 'United States', 'Butler HS (PA)', 'steeple', 'Mile 3:57.94', 'grinder', 0.983],
    // Girls
    ['Ataja Stephane-Vazquez', 'F', 'United States', 'Southeast Guilford HS (NC)', 'sprint', '400m 51.08', 'grinder', 0.978],
    ['Mia Maxwell', 'F', 'United States', 'Atascocita HS (TX)', 'sprint', '200m 22.37', 'sitkick', 0.975],
    ['Mariah Maxwell', 'F', 'United States', 'Atascocita HS (TX)', 'sprint', '200m 22.44', 'grinder', 0.978],
    ['Kaddel Howard', 'F', 'United States', 'Cedar Crest HS (PA)', 'sprint', '400m 51.48', 'frontrunner', 0.98],
    ['Sianni Wynn', 'F', 'United States', 'Pennsauken HS (NJ)', 'sprint', '200m 23.03', 'sitkick', 0.986],
    ['Sydney McLaughlin', 'F', 'United States', 'Union Catholic HS (NJ)', 'sprint', '400m 51.61', 'frontrunner', 0.975],
    ['Sadie Engelhardt', 'F', 'United States', 'Ventura HS (CA)', 'mid', '1600m 4:29.86', 'sitkick', 0.978],
    ['Mary Cain', 'F', 'United States', 'Bronxville HS (NY)', 'mid', '1500m 4:04.62', 'sitkick', 0.985],
    ['Ellie Barada', 'F', 'United States', 'Bloomington South HS (IN)', 'mid', '800m 2:02.72', 'grinder', 0.986],
    ['Mallory Weller', 'F', 'United States', 'Concordia HS (IN)', 'mid', '1500m 4:11.24', 'sitkick', 0.985],
    ['Braelyn Combe', 'F', 'United States', 'Santiago HS (CA)', 'mid', '1500m 4:09.96', 'frontrunner', 0.984],
    ['Katelyn Tuohy', 'F', 'United States', 'North Rockland HS (NY)', 'distance', '3200m 9:51.16', 'frontrunner', 0.98],
    ['Abby Hennessy', 'F', 'United States', 'Westford Academy (MA)', 'distance', '3000m 9:02.77', 'grinder', 0.984],
    ['Katy Zang', 'F', 'United States', 'Teays Valley HS (OH)', 'distance', '3000m 8:58.8', 'frontrunner', 0.98],
    ['Emma Hoffman', 'F', 'United States', 'Otsego HS (MI)', 'distance', '5000m 16:02.14', 'grinder', 0.99],
    ['Jaelyn Williams', 'F', 'United States', 'Eastlake HS (CA)', 'distance', '3000m 9:07.39', 'sitkick', 0.988],
    ['Kamilah Salim', 'F', 'United States', 'West Torrance HS (CA)', 'steeple', '3000m SC 10:23.84', 'grinder', 0.988],
  ],
  COLLEGE: [
    // Men
    ['Jaiden Reid', 'M', 'United States', 'LSU', 'sprint', '200m 19.63', 'frontrunner', 0.97],
    ['Israel Okon', 'M', 'United States', 'Auburn', 'sprint', '200m 19.99', 'sitkick', 0.978],
    ['Trelee Banks', 'M', 'United States', 'Indiana', 'sprint', '200m 20.02', 'grinder', 0.982],
    ['Samuel Ogazi', 'M', 'Nigeria', 'Alabama', 'sprint', '400m 43.38', 'frontrunner', 0.97],
    ['Jonathan Simms', 'M', 'United States', 'Georgia', 'sprint', '400m 43.92', 'sitkick', 0.975],
    ['Sidi Njie', 'M', 'United States', 'Georgia', 'sprint', '400m 44.20', 'grinder', 0.98],
    ['Colin Sahlman', 'M', 'United States', 'Northern Arizona', 'mid', '800m 1:44.22', 'frontrunner', 0.975],
    ['Tyrice Taylor', 'M', 'Jamaica', 'Arkansas', 'mid', '800m 1:44.30', 'sitkick', 0.98],
    ['Rivaldo Marshall', 'M', 'Jamaica', 'Arkansas', 'mid', '800m 1:44.93', 'grinder', 0.985],
    ['Allon Clay', 'M', 'United States', 'Penn State', 'mid', '800m 1:44.98', 'grinder', 0.988],
    ['Simeon Birnbaum', 'M', 'United States', 'Oregon', 'mid', '1500m 3:36.05', 'frontrunner', 0.976],
    ['Trent McFarland', 'M', 'United States', 'Michigan', 'mid', '1500m 3:33.17', 'sitkick', 0.974],
    ['Gary Martin', 'M', 'United States', 'Virginia', 'mid', '1500m 3:37.21', 'sitkick', 0.982],
    ['Marco Langon', 'M', 'United States', 'Villanova', 'mid', '1500m 3:32.79', 'grinder', 0.972],
    ['Geoffrey Kirwa', 'M', 'Kenya', 'Louisville', 'steeple', '3000m SC 8:17.46', 'frontrunner', 0.98],
    ['Habtom Samuel', 'M', 'Eritrea', 'New Mexico', 'distance', '5000m 12:57.22', 'grinder', 0.97],
    ['Rocky Hansen', 'M', 'United States', 'Wake Forest', 'distance', '5000m 13:39.91', 'frontrunner', 0.98],
    ['Elsingi Kipruto', 'M', 'Kenya', 'Louisville', 'distance', 'NCAA XC champion', 'grinder', 0.978],
    ['Denis Kipngetich', 'M', 'Kenya', 'Oklahoma State', 'distance', 'NCAA XC 3rd', 'frontrunner', 0.982],
    ['Dismus Lokira', 'M', 'Kenya', 'Alabama', 'distance', 'NCAA XC runner-up', 'grinder', 0.984],
    ['Solomon Kipchoge', 'M', 'Kenya', 'Washington State', 'distance', 'NCAA XC top 4', 'sitkick', 0.988],
    // Women
    ['Shawnti Jackson', 'F', 'United States', 'LSU', 'sprint', '200m 22.12', 'sitkick', 0.975],
    ['Camryn Dickson', 'F', 'United States', 'Texas A&M', 'sprint', '200m 22.18', 'frontrunner', 0.978],
    ['Dejanea Oakley', 'F', 'Jamaica', 'Georgia', 'sprint', '400m 48.79', 'frontrunner', 0.968],
    ['Madison Whyte', 'F', 'United States', 'USC', 'sprint', '400m 48.97', 'sitkick', 0.972],
    ['Javonya Valcourt', 'F', 'Bahamas', 'Tennessee', 'sprint', '400m 50.16', 'grinder', 0.98],
    ['Hayley Kitching', 'F', 'Great Britain', 'Penn State', 'mid', '800m 1:57.65', 'sitkick', 0.974],
    ['Lauren Tolbert', 'F', 'United States', 'Duke', 'mid', '800m 1:58.22', 'frontrunner', 0.98],
    ['Makayla Paige', 'F', 'United States', 'North Carolina', 'mid', '800m 1:58.30', 'grinder', 0.982],
    ['Rosemary Longisa', 'F', 'Kenya', 'Washington State', 'mid', '1500m 4:12.10', 'grinder', 0.98],
    ['Salma Elbadra', 'F', 'Morocco', 'South Carolina', 'mid', 'NCAA 1500m runner-up', 'sitkick', 0.982],
    ['Juliet Cherubet', 'F', 'Kenya', 'Oregon', 'mid', '1500m 4:12.89', 'sitkick', 0.984],
    ['Taylor Lovell', 'F', 'United States', 'BYU', 'steeple', '3000m SC 9:21.03', 'grinder', 0.975],
    ['Marion Jepngetich', 'F', 'Kenya', 'New Mexico', 'distance', '5000m 15:13.01', 'grinder', 0.972],
    ['Mercyline Kirwa', 'F', 'Kenya', 'Iowa State', 'distance', '10000m 31:54.88', 'sitkick', 0.97],
    ['Judy Chepkoech', 'F', 'Kenya', 'Florida', 'distance', '5000m 15:14.05', 'frontrunner', 0.978],
    ['Betty Kipkore', 'F', 'Kenya', 'Iowa State', 'distance', '5000m 15:14.43', 'grinder', 0.98],
    ['Doris Lemngole', 'F', 'Kenya', 'Alabama', 'distance', 'NCAA XC champion', 'grinder', 0.972],
    ['Jane Hedengren', 'F', 'United States', 'BYU', 'distance', 'NCAA XC runner-up', 'frontrunner', 0.976],
    ['Hannah Gapes', 'F', 'New Zealand', 'NC State', 'distance', 'NCAA XC champion', 'grinder', 0.974],
    ['Caren Kiplagat', 'F', 'Kenya', 'Alabama', 'distance', 'NCAA XC 3rd', 'frontrunner', 0.982],
    ['Isca Chelangat', 'F', 'Uganda', 'Arkansas', 'distance', 'NCAA XC 4th', 'grinder', 0.984],
  ],
  CLUB: [
    // Men
    ['Kyree King', 'M', 'United States', 'Nike', 'sprint', '200m 19.90', 'frontrunner', 0.985],
    ['Kendal Williams', 'M', 'United States', 'adidas', 'sprint', '200m 20.01', 'sitkick', 0.988],
    ['Cravont Charleston', 'M', 'United States', 'Tracksmith', 'sprint', '200m 20.02', 'grinder', 0.99],
    ['Vernon Norwood', 'M', 'United States', 'New Balance', 'sprint', '400m 43.99', 'sitkick', 0.98],
    ['Christopher Bailey', 'M', 'United States', 'New Balance', 'sprint', '400m 44.31', 'frontrunner', 0.985],
    ['Trevor Bassitt', 'M', 'United States', 'New Balance', 'sprint', '400m 44.33', 'grinder', 0.984],
    ['Olli Hoare', 'M', 'Australia', 'On Athletics Club', 'mid', '1500m 3:29.51', 'frontrunner', 0.978],
    ['Drew Hunter', 'M', 'United States', 'Tinman Elite', 'mid', '1500m 3:35.81', 'sitkick', 0.985],
    ['Sam Prakel', 'M', 'United States', 'adidas', 'mid', '1500m 3:33.41', 'grinder', 0.985],
    ['Vincent Ciattei', 'M', 'United States', 'Nike', 'mid', '1500m 3:33.78', 'sitkick', 0.988],
    ['Johnny Gregorek', 'M', 'United States', 'Nike', 'mid', '1500m 3:34.49', 'rabbit', 0.99],
    ['Benard Keter', 'M', 'United States', 'U.S. Army', 'steeple', '3000m SC 8:17.40', 'grinder', 0.985],
    ['Mason Ferlic', 'M', 'United States', 'Nike', 'steeple', '3000m SC 8:17.88', 'frontrunner', 0.988],
    ['Joe Klecker', 'M', 'United States', 'On Athletics Club', 'distance', '10000m 27:57.00', 'grinder', 0.98],
    ['Morgan McDonald', 'M', 'Australia', 'On Athletics Club', 'distance', '5000m 13:13.70', 'sitkick', 0.985],
    ['Sam Chelanga', 'M', 'United States', 'U.S. Army', 'distance', '10000m 27:28.48', 'frontrunner', 0.98],
    ['Frank Lara', 'M', 'United States', 'Roots Running', 'distance', '10000m 27:55.00', 'grinder', 0.988],
    // Women
    ['Dezerea Bryant', 'F', 'United States', 'Nike', 'sprint', '200m 22.01', 'sitkick', 0.985],
    ['Kyra Jefferson', 'F', 'United States', 'Nike', 'sprint', '200m 22.02', 'frontrunner', 0.986],
    ['Shakima Wimbley', 'F', 'United States', 'Nike', 'sprint', '400m 49.52', 'frontrunner', 0.985],
    ['Courtney Okolo', 'F', 'United States', 'Nike', 'sprint', '400m 49.71', 'sitkick', 0.98],
    ['Phyllis Francis', 'F', 'United States', 'Nike', 'sprint', '400m 49.30', 'grinder', 0.98],
    ['Brenda Martinez', 'F', 'United States', 'New Balance', 'mid', '800m 1:57.91', 'sitkick', 0.985],
    ['Heather MacLean', 'F', 'United States', 'New Balance', 'mid', '1500m 4:02.09', 'grinder', 0.984],
    ['Cory McGee', 'F', 'United States', 'New Balance', 'mid', '1500m 4:00.70', 'sitkick', 0.986],
    ['Josette Norris', 'F', 'United States', 'On Athletics Club', 'mid', '1500m 4:02.00', 'frontrunner', 0.99],
    ['Mel Lawrence', 'F', 'United States', 'Oiselle', 'steeple', '3000m SC 9:23.00', 'grinder', 0.99],
    ['Marisa Howard', 'F', 'United States', 'Idaho Afoot', 'steeple', '3000m SC 9:24.00', 'frontrunner', 0.992],
    ['Aliphine Tuliamuk', 'F', 'United States', 'HOKA NAZ Elite', 'distance', 'Half 1:07:25', 'grinder', 0.985],
    ['Molly Huddle', 'F', 'United States', 'Saucony', 'distance', '10000m 30:47.25', 'frontrunner', 0.985],
    ['Kellyn Taylor', 'F', 'United States', 'HOKA NAZ Elite', 'distance', 'Marathon 2:24:29', 'grinder', 0.99],
    ['Elly Henes', 'F', 'United States', 'On Athletics Club', 'distance', '5000m 14:58.00', 'grinder', 0.988],
    ['Sara Hall', 'F', 'United States', 'HOKA', 'distance', 'Marathon 2:20:32', 'frontrunner', 0.99],
  ],
  TRIALS: [
    // Men
    ['Fred Kerley', 'M', 'United States', 'Nike', 'sprint', '400m 43.64', 'sitkick', 0.972],
    ['Joseph Fahnbulleh', 'M', 'Liberia', 'Nike', 'sprint', '200m 19.76', 'frontrunner', 0.975],
    ['Jereem Richards', 'M', 'Trinidad and Tobago', 'adidas', 'sprint', '400m 44.13', 'sitkick', 0.978],
    ['Emmanuel Matadi', 'M', 'Liberia', 'Nike', 'sprint', '200m 20.08', 'grinder', 0.986],
    ['Machel Cedenio', 'M', 'Trinidad and Tobago', 'New Balance', 'sprint', '400m 44.01', 'sitkick', 0.985],
    ['Hobbs Kessler', 'M', 'United States', 'adidas', 'mid', '1500m 3:29.45', 'frontrunner', 0.978],
    ['Donavan Brazier', 'M', 'United States', 'Nike', 'mid', '800m 1:42.34', 'frontrunner', 0.976],
    ['Clayton Murphy', 'M', 'United States', 'Nike', 'mid', '800m 1:42.93', 'sitkick', 0.982],
    ['Brandon Miller', 'M', 'United States', 'Nike', 'mid', '800m 1:43.98', 'sitkick', 0.985],
    ['Cooper Teare', 'M', 'United States', 'Nike', 'mid', '1500m 3:34.60', 'grinder', 0.984],
    ['Eric Holt', 'M', 'United States', 'New Balance', 'mid', '1500m 3:35.00', 'grinder', 0.99],
    ['Duncan Hamilton', 'M', 'United States', 'Nike', 'steeple', '3000m SC 8:20.00', 'grinder', 0.99],
    ['Woody Kincaid', 'M', 'United States', 'Nike Bowerman', 'distance', '10000m 26:57.57', 'frontrunner', 0.978],
    ['Nico Young', 'M', 'United States', 'Nike', 'distance', '5000m 12:55.00', 'grinder', 0.98],
    ['Parker Wolfe', 'M', 'United States', 'Nike', 'distance', '5000m 13:19.41', 'grinder', 0.984],
    ['Abdihamid Nur', 'M', 'United States', 'Nike', 'distance', '5000m 13:05.00', 'frontrunner', 0.982],
    ['Conner Mantz', 'M', 'United States', 'Nike', 'distance', 'Marathon 2:07:47', 'grinder', 0.986],
    ['Clayton Young', 'M', 'United States', 'Asics', 'distance', 'Marathon 2:08:44', 'sitkick', 0.99],
    // Women
    ['Twanisha Terry', 'F', 'United States', 'Nike', 'sprint', '200m 22.17', 'frontrunner', 0.98],
    ['Tamara Clark', 'F', 'United States', 'adidas', 'sprint', '200m 21.96', 'sitkick', 0.978],
    ['Jenna Prandini', 'F', 'United States', 'Nike', 'sprint', '200m 21.89', 'grinder', 0.98],
    ['Kaylyn Brown', 'F', 'United States', 'Nike', 'sprint', '400m 49.50', 'frontrunner', 0.978],
    ['Aaliyah Butler', 'F', 'United States', 'Nike', 'sprint', '400m 49.71', 'frontrunner', 0.982],
    ['Quanera Hayes', 'F', 'United States', 'Nike', 'sprint', '400m 49.78', 'grinder', 0.986],
    ['Lynna Irby-Jackson', 'F', 'United States', 'adidas', 'sprint', '400m 49.80', 'sitkick', 0.988],
    ['Raevyn Rogers', 'F', 'United States', 'Nike', 'mid', '800m 1:56.81', 'sitkick', 0.98],
    ["Ajee' Wilson", 'F', 'United States', 'adidas', 'mid', '800m 1:55.61', 'sitkick', 0.982],
    ['Addy Wiley', 'F', 'United States', 'HOKA', 'mid', '1500m 4:01.00', 'grinder', 0.984],
    ['Emily Mackay', 'F', 'United States', 'New Balance Boston', 'mid', '1500m 3:59.8', 'grinder', 0.985],
    ['Sinclaire Johnson', 'F', 'United States', 'Nike', 'mid', '1500m 3:58.62', 'grinder', 0.984],
    ['Sage Hurta-Klecker', 'F', 'United States', 'On Athletics Club', 'mid', '1500m 4:01.00', 'grinder', 0.988],
    ['Val Constien', 'F', 'United States', 'Nike', 'steeple', '3000m SC 9:14.00', 'frontrunner', 0.982],
    ['Gabrielle Jennings', 'F', 'United States', 'New Balance', 'steeple', '3000m SC 9:20.00', 'grinder', 0.986],
    ['Courtney Wayment', 'F', 'United States', 'Nike', 'steeple', '3000m SC 9:15.00', 'frontrunner', 0.984],
    ['Elise Cranny', 'F', 'United States', 'Nike Bowerman', 'distance', '5000m 14:33.17', 'grinder', 0.98],
    ['Alicia Monson', 'F', 'United States', 'On Athletics Club', 'distance', '10000m 30:53.46', 'grinder', 0.98],
    ["Fiona O'Keeffe", 'F', 'United States', 'Nike', 'distance', 'Marathon 2:22:10', 'frontrunner', 0.985],
    ['Karissa Schweizer', 'F', 'United States', 'Nike Bowerman', 'distance', '10000m 30:38.00', 'grinder', 0.982],
    ['Weini Kelati', 'F', 'United States', 'Under Armour', 'distance', '10000m 30:33.00', 'grinder', 0.984],
  ],
  WORLDS: [
    // Men
    ['Andre De Grasse', 'M', 'Canada', 'Puma', 'sprint', '200m 19.62', 'sitkick', 0.972],
    ['Akani Simbine', 'M', 'South Africa', 'Nike', 'sprint', '200m 19.95', 'sitkick', 0.975],
    ['Ferdinand Omanyala', 'M', 'Kenya', 'Adidas', 'sprint', '200m 20.05', 'frontrunner', 0.978],
    ['Zharnel Hughes', 'M', 'Great Britain', 'Nike', 'sprint', '200m 19.73', 'frontrunner', 0.975],
    ['Wayde van Niekerk', 'M', 'South Africa', 'Nike', 'sprint', '400m 43.03', 'frontrunner', 0.97],
    ['Kirani James', 'M', 'Grenada', 'Nike', 'sprint', '400m 43.94', 'sitkick', 0.975],
    ['Erriyon Knighton', 'M', 'United States', 'adidas', 'sprint', '200m 19.49', 'frontrunner', 0.97],
    ['Bryce Hoppel', 'M', 'United States', 'adidas', 'mid', '800m 1:41.67', 'sitkick', 0.972],
    ['Gabriel Tual', 'M', 'France', 'Nike', 'mid', '800m 1:41.61', 'frontrunner', 0.98],
    ['Timothy Cheruiyot', 'M', 'Kenya', 'Nike', 'mid', '1500m 3:28.28', 'frontrunner', 0.974],
    ['Jake Wightman', 'M', 'Great Britain', 'New Balance', 'mid', '1500m 3:29.23', 'sitkick', 0.978],
    ['Getnet Wale', 'M', 'Ethiopia', 'adidas', 'steeple', '3000m SC 8:05.15', 'grinder', 0.98],
    ['Ryuji Miura', 'M', 'Japan', 'Asics', 'steeple', '3000m SC 8:09.91', 'frontrunner', 0.982],
    ['Amos Serem', 'M', 'Kenya', 'Nike', 'steeple', '3000m SC 8:10.00', 'frontrunner', 0.985],
    ['Hillary Bor', 'M', 'United States', 'HOKA NAZ Elite', 'steeple', '3000m SC 8:08.41', 'frontrunner', 0.978],
    ['Evan Jager', 'M', 'United States', 'Nike', 'steeple', '3000m SC 8:00.45', 'sitkick', 0.98],
    ['Kenenisa Bekele', 'M', 'Ethiopia', 'Nike', 'distance', '10000m 26:17.53', 'grinder', 0.975],
    ['Mohammed Ahmed', 'M', 'Canada', 'Nike', 'distance', '10000m 26:43.00', 'grinder', 0.978],
    ['Daniel Ebenyo', 'M', 'Kenya', 'Adidas', 'distance', '10000m 26:57.00', 'frontrunner', 0.982],
    ['Yomif Kejelcha', 'M', 'Ethiopia', 'Nike', 'distance', '10000m 26:31.01', 'frontrunner', 0.976],
    ['Jimmy Gressier', 'M', 'France', 'Nike', 'distance', '5000m 12:54.00', 'grinder', 0.986],
    ['Geoffrey Kamworor', 'M', 'Kenya', 'Nike', 'xc', 'Half 58:01', 'frontrunner', 0.98],
    // Women
    ['Dina Asher-Smith', 'F', 'Great Britain', 'Nike', 'sprint', '200m 21.88', 'sitkick', 0.975],
    ['Daryll Neita', 'F', 'Great Britain', 'Nike', 'sprint', '200m 22.01', 'frontrunner', 0.98],
    ['Shericka Jackson', 'F', 'Jamaica', 'Puma', 'sprint', '200m 21.41', 'sitkick', 0.965],
    ['Rhasidat Adeleke', 'F', 'Ireland', 'Nike', 'sprint', '400m 49.07', 'frontrunner', 0.97],
    ['Lieke Klaver', 'F', 'Netherlands', 'Nike', 'sprint', '400m 49.58', 'frontrunner', 0.976],
    ['Laviai Nielsen', 'F', 'Great Britain', 'Nike', 'sprint', '400m 49.87', 'grinder', 0.982],
    ['Candice McLeod', 'F', 'Jamaica', 'Puma', 'sprint', '400m 49.51', 'sitkick', 0.98],
    ['Nickisha Pryce', 'F', 'Jamaica', 'Puma', 'sprint', '400m 48.89', 'frontrunner', 0.972],
    ['Amber Anning', 'F', 'Great Britain', 'Nike', 'sprint', '400m 49.26', 'grinder', 0.974],
    ['Talitha Diggs', 'F', 'United States', 'adidas', 'sprint', '400m 49.93', 'frontrunner', 0.982],
    ['Diribe Welteji', 'F', 'Ethiopia', 'Nike', 'mid', '1500m 3:52.75', 'grinder', 0.974],
    ['Freweyni Hailu', 'F', 'Ethiopia', 'Nike', 'mid', '1500m 3:54.00', 'sitkick', 0.98],
    ['Nikki Hiltz', 'F', 'United States', 'lululemon', 'mid', '1500m 3:57.76', 'sitkick', 0.978],
    ['Elle St. Pierre', 'F', 'United States', 'New Balance', 'mid', '1500m 3:56.00', 'sitkick', 0.976],
    ['Jemma Reekie', 'F', 'Great Britain', 'Nike', 'mid', '800m 1:55.61', 'frontrunner', 0.978],
    ['Halimah Nakaayi', 'F', 'Uganda', 'Adidas', 'mid', '800m 1:57.26', 'grinder', 0.982],
    ['Natoya Goule-Toppin', 'F', 'Jamaica', 'Adidas', 'mid', '800m 1:56.15', 'frontrunner', 0.98],
    ['Habitam Alemu', 'F', 'Ethiopia', 'Nike', 'mid', '800m 1:56.71', 'grinder', 0.982],
    ['Beatrice Chepkoech', 'F', 'Kenya', 'Nike', 'steeple', '3000m SC 8:44.32', 'frontrunner', 0.972],
    ['Sembo Almayew', 'F', 'Ethiopia', 'Nike', 'steeple', '3000m SC 9:00.00', 'grinder', 0.98],
    ['Gesa Krause', 'F', 'Germany', 'Nike', 'steeple', '3000m SC 9:03.30', 'sitkick', 0.98],
    ['Courtney Frerichs', 'F', 'United States', 'Nike Bowerman', 'steeple', '3000m SC 8:57.77', 'grinder', 0.978],
    ['Emma Coburn', 'F', 'United States', 'New Balance', 'steeple', '3000m SC 9:02.35', 'sitkick', 0.978],
    ['Jackline Chepkoech', 'F', 'Kenya', 'Nike', 'steeple', '3000m SC 8:57.00', 'grinder', 0.982],
    ['Gudaf Tsegay', 'F', 'Ethiopia', 'Nike', 'distance', '5000m 14:00.21', 'frontrunner', 0.97],
    ['Hellen Obiri', 'F', 'Kenya', 'On', 'distance', '5000m 14:18.37', 'sitkick', 0.974],
    ['Letesenbet Gidey', 'F', 'Ethiopia', 'Nike', 'distance', '10000m 29:01.03', 'grinder', 0.97],
    ['Tsigie Gebreselama', 'F', 'Ethiopia', 'On', 'distance', '10000m 29:50.00', 'grinder', 0.982],
    ['Margaret Kipkemboi', 'F', 'Kenya', 'Nike', 'distance', '5000m 14:30.00', 'sitkick', 0.98],
    ['Agnes Ngetich', 'F', 'Kenya', 'Nike', 'xc', '10K road 28:46', 'frontrunner', 0.98],
  ],
  OLYMPICS: [
    // Men
    ['Noah Lyles', 'M', 'United States', 'adidas', 'sprint', '200m 19.31', 'sitkick', 0.965],
    ['Letsile Tebogo', 'M', 'Botswana', 'Nike', 'sprint', '200m 19.46', 'sitkick', 0.963],
    ['Quincy Hall', 'M', 'United States', 'adidas', 'sprint', '400m 43.40', 'sitkick', 0.965],
    ['Kenny Bednarek', 'M', 'United States', 'Nike', 'sprint', '200m 19.59', 'frontrunner', 0.968],
    ['Matthew Hudson-Smith', 'M', 'Great Britain', 'New Balance', 'sprint', '400m 43.44', 'frontrunner', 0.97],
    ['Muzala Samukonga', 'M', 'Zambia', 'Nike', 'sprint', '400m 43.74', 'frontrunner', 0.972],
    ['Emmanuel Wanyonyi', 'M', 'Kenya', 'adidas', 'mid', '800m 1:41.11', 'frontrunner', 0.965],
    ['Marco Arop', 'M', 'Canada', 'New Balance', 'mid', '800m 1:41.20', 'sitkick', 0.97],
    ['Djamel Sedjati', 'M', 'Algeria', 'Nike', 'mid', '800m 1:41.46', 'frontrunner', 0.968],
    ['Jakob Ingebrigtsen', 'M', 'Norway', 'Nike', 'mid', '1500m 3:26.73', 'frontrunner', 0.965],
    ['Cole Hocker', 'M', 'United States', 'Nike', 'mid', '1500m 3:27.65', 'sitkick', 0.962],
    ['Josh Kerr', 'M', 'Great Britain', 'Brooks', 'mid', '1500m 3:27.79', 'sitkick', 0.968],
    ['Yared Nuguse', 'M', 'United States', 'On', 'mid', '1500m 3:27.80', 'grinder', 0.966],
    ['Soufiane El Bakkali', 'M', 'Morocco', 'adidas', 'steeple', '3000m SC 8:03.66', 'sitkick', 0.965],
    ['Kenneth Rooks', 'M', 'United States', 'Nike', 'steeple', '3000m SC 8:06.41', 'grinder', 0.972],
    ['Abraham Kibiwot', 'M', 'Kenya', 'Nike', 'steeple', '3000m SC 8:06.64', 'frontrunner', 0.974],
    ['Lamecha Girma', 'M', 'Ethiopia', 'Nike', 'steeple', '3000m SC 7:52.11', 'grinder', 0.958],
    ['Joshua Cheptegei', 'M', 'Uganda', 'Nike', 'distance', '10000m 26:11.00', 'grinder', 0.96],
    ['Grant Fisher', 'M', 'United States', 'Nike Bowerman', 'distance', '5000m 12:51.84', 'sitkick', 0.962],
    ['Selemon Barega', 'M', 'Ethiopia', 'Nike', 'distance', '5000m 12:43.02', 'sitkick', 0.965],
    ['Berihu Aregawi', 'M', 'Ethiopia', 'Nike', 'distance', '5000m 12:40.45', 'frontrunner', 0.966],
    ['Eliud Kipchoge', 'M', 'Kenya', 'Nike', 'distance', 'Marathon 2:01:09', 'frontrunner', 0.968],
    // Women
    ['Gabby Thomas', 'F', 'United States', 'New Balance', 'sprint', '200m 21.60', 'grinder', 0.968],
    ['Julien Alfred', 'F', 'Saint Lucia', 'Puma', 'sprint', '200m 21.86', 'frontrunner', 0.966],
    ["Sha'Carri Richardson", 'F', 'United States', 'Nike', 'sprint', '200m 21.92', 'frontrunner', 0.97],
    ['Brittany Brown', 'F', 'United States', 'adidas', 'sprint', '200m 21.90', 'sitkick', 0.972],
    ['Marileidy Paulino', 'F', 'Dominican Republic', 'Adidas', 'sprint', '400m 48.17', 'sitkick', 0.96],
    ['Salwa Eid Naser', 'F', 'Bahrain', 'Nike', 'sprint', '400m 48.14', 'grinder', 0.965],
    ['Natalia Kaczmarek', 'F', 'Poland', 'Nike', 'sprint', '400m 48.98', 'frontrunner', 0.968],
    ['Sydney McLaughlin-Levrone', 'F', 'United States', 'New Balance', 'sprint', '400m 48.74', 'frontrunner', 0.955],
    ['Femke Bol', 'F', 'Netherlands', 'Nike', 'sprint', '400m 49.17', 'grinder', 0.965],
    ['Faith Kipyegon', 'F', 'Kenya', 'Nike', 'mid', '1500m 3:49.04', 'sitkick', 0.952],
    ['Keely Hodgkinson', 'F', 'Great Britain', 'Nike', 'mid', '800m 1:54.61', 'frontrunner', 0.96],
    ['Mary Moraa', 'F', 'Kenya', 'Adidas', 'mid', '800m 1:56.03', 'frontrunner', 0.968],
    ['Tsige Duguma', 'F', 'Ethiopia', 'Nike', 'mid', '800m 1:57.73', 'sitkick', 0.972],
    ['Jessica Hull', 'F', 'Australia', 'On', 'mid', '1500m 3:52.63', 'grinder', 0.968],
    ['Georgia Bell', 'F', 'Great Britain', 'New Balance', 'mid', '1500m 3:52.61', 'sitkick', 0.97],
    ['Sifan Hassan', 'F', 'Netherlands', 'Nike', 'distance', '10000m 29:06.82', 'sitkick', 0.965],
    ['Beatrice Chebet', 'F', 'Kenya', 'Nike', 'distance', '5000m 14:03.05', 'sitkick', 0.96],
    ['Nadia Battocletti', 'F', 'Italy', 'Nike', 'distance', '10000m 30:43.00', 'grinder', 0.966],
    ['Winfred Yavi', 'F', 'Bahrain', 'Nike', 'steeple', '3000m SC 8:44.75', 'frontrunner', 0.966],
    ['Peruth Chemutai', 'F', 'Uganda', 'Nike', 'steeple', '3000m SC 8:53.34', 'frontrunner', 0.968],
    ['Faith Cherotich', 'F', 'Kenya', 'Nike', 'steeple', '3000m SC 8:55.15', 'grinder', 0.97],
    ['Alice Finot', 'F', 'France', 'Nike', 'steeple', '3000m SC 8:58.67', 'sitkick', 0.972],
  ],
};

function slugName(name: string): string {
  return name
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function toAthlete(level: RankId, seed: Seed): AthleteDef {
  const [name, gender, country, team, specialty, pr, archetype, strength] = seed;
  return {
    id: `${level.toLowerCase().replace(/_/g, '-')}-${slugName(name)}`,
    name,
    gender,
    country,
    team,
    specialty,
    pr,
    archetype,
    strength,
    level,
    source: 'World Athletics',
  };
}

export const ATHLETE_POOLS = Object.fromEntries(
  RANK_LEVELS.map((level) => [level, POOL_SEEDS[level].map((seed) => toAthlete(level, seed))]),
) as Record<RankId, AthleteDef[]>;

export const ALL_ATHLETES: AthleteDef[] = RANK_LEVELS.flatMap((level) => ATHLETE_POOLS[level]);

/** Legacy and secondary event fits. Kept small: the primary list drives selection. */
export const SPECIALTY_LABELS: Record<AthleteSpecialty, string> = {
  sprint: 'sprinter',
  mid: 'middle-distance',
  steeple: 'steeplechaser',
  distance: 'distance',
  xc: 'cross-country',
};

/** Which specialties fit each event, in preference order. */
export const EVENT_SPECIALTY_FIT: Record<EventId, AthleteSpecialty[]> = {
  '200m': ['sprint'],
  '400m': ['sprint'],
  '600m': ['sprint', 'mid'],
  '800m': ['mid'],
  '1000m': ['mid'],
  '1500m': ['mid'],
  '2000m_SC': ['steeple'],
  '3000m_SC': ['steeple'],
  '5000m': ['distance'],
  '10000m': ['distance'],
  XC_5K: ['xc', 'distance'],
  XC_6K: ['xc', 'distance'],
  XC_8K: ['xc', 'distance'],
  XC_10K: ['xc', 'distance'],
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

function genderFor(division: Division): AthleteGender {
  return division === 'FEMALE' ? 'F' : 'M';
}

/** Levels ordered from the target level outward: exact level first, then the closest levels. */
export function levelOrderFrom(rank: RankId): RankId[] {
  const target = RANK_LEVELS.indexOf(rank);
  if (target < 0) return RANK_LEVELS;
  return RANK_LEVELS.map((id, index) => ({ id, index }))
    .sort((a, b) => Math.abs(a.index - target) - Math.abs(b.index - target) || b.index - a.index)
    .map((x) => x.id);
}

/** Real athletes of a tour level for the given gender, strongest first. */
export function athletesAtLevel(rank: RankId, division: Division): AthleteDef[] {
  const gender = genderFor(division);
  return ATHLETE_POOLS[rank].filter((a) => a.gender === gender);
}

/**
 * Pick a real rival at (or near) the given level, with the same gender as the
 * player's tour division. Returns null when every name is already taken.
 */
export function pickRivalAthlete(
  rank: RankId,
  division: Division,
  existingNames: string[],
  rng: () => number = Math.random,
): AthleteDef | null {
  const gender = genderFor(division);
  const used = new Set(existingNames.map((n) => n.trim().toLowerCase()));
  for (const level of levelOrderFrom(rank)) {
    const pool = ATHLETE_POOLS[level].filter((a) => a.gender === gender && !used.has(a.name.toLowerCase()));
    if (pool.length > 0) return pool[Math.floor(rng() * pool.length)];
  }
  return null;
}

/**
 * Pick real opponents for a race: same gender as the player's division, event
 * type that fits the distance, and the player's own level first. If a level
 * has too few runners for one event, the closest level fills the gap.
 */
export function pickOpponents(
  rank: RankId,
  eventId: EventId,
  seedKey: string,
  count = 7,
  homeCountryCode = 'USA',
  division: Division = 'MALE',
): AthleteDef[] {
  const gender = genderFor(division);
  const fit = EVENT_SPECIALTY_FIT[eventId];
  const rand = mulberry32(hashSeed(`${rank}:${eventId}:${gender}:${seedKey}`));
  const shuffled = (list: AthleteDef[]) => {
    const copy = [...list];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  };

  const isHome = (a: AthleteDef) => athleteCountryCode(a.country) === homeCountryCode;
  const targetForeign = Math.max(2, Math.ceil(count * 0.4));

  // Level first, then specialty preference inside that level. Inside each
  // level, mix in foreign runners when that level has them, so the field is
  // international without pulling stars down from higher levels.
  const chosen: AthleteDef[] = [];
  const taken = new Set<string>();
  let foreignCount = 0;
  for (const level of levelOrderFrom(rank)) {
    const levelPool: AthleteDef[] = [];
    for (const spec of fit) {
      for (const a of shuffled(ATHLETE_POOLS[level].filter((x) => x.gender === gender && x.specialty === spec))) {
        if (!taken.has(a.id)) levelPool.push(a);
      }
    }
    const foreign = levelPool.filter((a) => !isHome(a));
    const home = levelPool.filter(isHome);
    while (chosen.length < count && (foreign.length > 0 || home.length > 0)) {
      if (foreignCount < targetForeign && foreign.length > 0) {
        const a = foreign.shift()!;
        taken.add(a.id);
        chosen.push(a);
        foreignCount++;
        if (chosen.length < count && home.length > 0) {
          const h = home.shift()!;
          taken.add(h.id);
          chosen.push(h);
        }
      } else if (home.length > 0) {
        const h = home.shift()!;
        taken.add(h.id);
        chosen.push(h);
      } else {
        const a = foreign.shift()!;
        taken.add(a.id);
        chosen.push(a);
        foreignCount++;
      }
    }
    if (chosen.length >= count) break;
  }

  // Strongest sit at the front of the pool (lower strength value = stronger).
  chosen.sort((a, b) => a.strength - b.strength);
  return chosen.slice(0, count);
}
