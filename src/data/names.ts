import type { Division } from '../types';

/** Bot and rival name pools. Kept international to match the world tour. */
export const MALE_FIRST_NAMES = [
  'Andre', 'Kofi', 'Luca', 'Mateo', 'Soren', 'Tariq', 'Daisuke', 'Emeka', 'Felix', 'Hugo',
  'Ibrahim', 'Jonas', 'Kenji', 'Liam', 'Milo', 'Nico', 'Omar', 'Pavel', 'Quinn', 'Rafael',
  'Sami', 'Theo', 'Umar', 'Viktor', 'Wes', 'Yuki', 'Zane', 'Aiden', 'Bram', 'Cyrus',
  'Dante', 'Eli', 'Finn', 'Gael', 'Hiro', 'Ivan', 'Jules', 'Adam', 'Bruno', 'Caleb',
  'Diego', 'Ethan', 'Idris', 'Kai', 'Leo', 'Marcus', 'Noah', 'Owen', 'Ravi', 'Samuel',
  'Tomas',
];

export const FEMALE_FIRST_NAMES = [
  'Amara', 'Bianca', 'Cleo', 'Dara', 'Esme', 'Freya', 'Gia', 'Hana', 'Ines', 'Jade',
  'Keira', 'Lena', 'Maya', 'Nadia', 'Ola', 'Priya', 'Rosa', 'Sana', 'Tessa', 'Uma',
  'Vera', 'Willa', 'Zuri', 'Aisha', 'Chiara', 'Elena', 'Fatima', 'Ingrid', 'Leila', 'Nia',
  'Sofia', 'Yara', 'Zoe', 'Imani', 'Selina', 'Ayla',
];

export const FIRST_NAMES = [...MALE_FIRST_NAMES, ...FEMALE_FIRST_NAMES];

/** First-name pool for the tour division: men's names for MALE, women's for FEMALE. */
export function firstNamesFor(division: Division | null | undefined): string[] {
  return division === 'FEMALE' ? FEMALE_FIRST_NAMES : MALE_FIRST_NAMES;
}

export const LAST_NAMES = [
  'Okafor', 'Mensah', 'Bianchi', 'Silva', 'Lindqvist', 'Haddad', 'Tanaka', 'Nwosu', 'Weber', 'Moreau',
  'Kimani', 'Berg', 'Sato', 'O’Brien', 'Costa', 'Rossi', 'Farah', 'Novak', 'Walsh', 'Mendes',
  'Aden', 'Laurent', 'Diallo', 'Petrov', 'Hayes', 'Mori', 'Cruz', 'Nakato', 'Romano', 'Vega',
  'Ferreira', 'Kowalski', 'Ibarra', 'Jensen', 'Boateng', 'Chavez', 'Delgado', 'Eriksen', 'Fujita', 'Grant',
  'Holm', 'Ionescu', 'Jarvis', 'Keller', 'Larsen', 'Mwangi', 'Nash', 'Ortega', 'Pires', 'Quintero',
  'Reyes', 'Sorensen', 'Toure', 'Ueda', 'Vargas', 'Whitaker', 'Xu', 'Yates', 'Zamora', 'Achebe',
];

export const RIVAL_BANTER: string[] = [
  'I saw your last split. Try to stay with me today.',
  'Same race, same lane, same result as last time.',
  'You have been training? Good. Show me on the last lap.',
  'I did not fly here to lose to you again.',
  'They are calling this a rivalry. I call it a warm-up.',
  'When the bell rings, do not look for me. I will be ahead.',
  'Your kick is cute. Mine ends races.',
  'One of us leaves with the record. I know who.',
];

export const BOT_KIT_COLORS: [string, string][] = [
  ['#E8552F', '#1E1712'],
  ['#2B955C', '#F7EDD3'],
  ['#C6F135', '#1E1712'],
  ['#45D6C4', '#F7EDD3'],
  ['#FFC53D', '#1E1712'],
  ['#F25F6B', '#F7EDD3'],
  ['#16A38A', '#1E1712'],
  ['#F7EDD3', '#E8552F'],
  ['#F97316', '#1E1712'],
  ['#E8B06A', '#1E1712'],
  ['#FFD86B', '#4A3A2A'],
  ['#B93E1B', '#F7EDD3'],
  ['#4FBF83', '#1E1712'],
  ['#45D6C4', '#34291F'],
  ['#F25F6B', '#1E1712'],
  ['#14B8A6', '#F7EDD3'],
];
