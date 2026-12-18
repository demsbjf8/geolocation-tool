import { countries, continents } from 'countries-list';

export const CONTINENTS = [
  { code: 'AF', name: continents.AF, magic: 'africa' },
  { code: 'AS', name: continents.AS, magic: 'asia' },
  { code: 'EU', name: continents.EU, magic: 'europe' },
  { code: 'NA', name: continents.NA, magic: 'north america' },
  { code: 'OC', name: continents.OC, magic: 'oceania' },
  { code: 'SA', name: continents.SA, magic: 'south america' }
];

const US_STATES: Record<string, string> = {
  'AL': 'Alabama', 'AK': 'Alaska', 'AZ': 'Arizona', 'AR': 'Arkansas', 'CA': 'California',
  'CO': 'Colorado', 'CT': 'Connecticut', 'DE': 'Delaware', 'FL': 'Florida', 'GA': 'Georgia',
  'HI': 'Hawaii', 'ID': 'Idaho', 'IL': 'Illinois', 'IN': 'Indiana', 'IA': 'Iowa',
  'KS': 'Kansas', 'KY': 'Kentucky', 'LA': 'Louisiana', 'ME': 'Maine', 'MD': 'Maryland',
  'MA': 'Massachusetts', 'MI': 'Michigan', 'MN': 'Minnesota', 'MS': 'Mississippi', 'MO': 'Missouri',
  'MT': 'Montana', 'NE': 'Nebraska', 'NV': 'Nevada', 'NH': 'New Hampshire', 'NJ': 'New Jersey',
  'NM': 'New Mexico', 'NY': 'New York', 'NC': 'North Carolina', 'ND': 'North Dakota', 'OH': 'Ohio',
  'OK': 'Oklahoma', 'OR': 'Oregon', 'PA': 'Pennsylvania', 'RI': 'Rhode Island', 'SC': 'South Carolina',
  'SD': 'South Dakota', 'TN': 'Tennessee', 'TX': 'Texas', 'UT': 'Utah', 'VT': 'Vermont',
  'VA': 'Virginia', 'WA': 'Washington', 'WV': 'West Virginia', 'WI': 'Wisconsin', 'WY': 'Wyoming',
  'DC': 'District of Columbia', 'PR': 'Puerto Rico', 'VI': 'U.S. Virgin Islands',
  'GU': 'Guam', 'AS': 'American Samoa', 'MP': 'Northern Mariana Islands'
};

export function getCountryName(code: string): string {
  return countries[code as keyof typeof countries]?.name || code;
}

export function getCountryContinent(code: string): string | null {
  const country = countries[code as keyof typeof countries];
  return country?.continent || null;
}

export function getStateName(code: string): string {
  return US_STATES[code] || code;
}

export interface StartLocation {
  type: 'continent' | 'country';
  code: string;
  name: string;
}

// Common names that differ from the ones used by countries-list.
const COUNTRY_ALIASES: Record<string, string> = {
  'usa': 'US', 'united states of america': 'US', 'america': 'US',
  'uk': 'GB', 'great britain': 'GB',
  'uae': 'AE',
  'czechia': 'CZ',
  'türkiye': 'TR', 'turkiye': 'TR',
  'myanmar': 'MM', 'burma': 'MM',
  'korea': 'KR',
  'holland': 'NL',
  "côte d'ivoire": 'CI', "cote d'ivoire": 'CI',
  'dr congo': 'CD', 'drc': 'CD',
  'swaziland': 'SZ',
  'cabo verde': 'CV',
  'macedonia': 'MK'
};

function normalizeName(name: string): string {
  return name.trim().toLowerCase().replace(/[\s_-]+/g, ' ');
}

/**
 * Resolves a continent name, country name or two-letter country code.
 * Continent codes are not accepted because AF, AS, NA and SA are also country codes.
 */
export function resolveLocation(input: string): StartLocation | null {
  const name = normalizeName(input);

  const continent = CONTINENTS.find(c => normalizeName(c.name) === name);
  if (continent) {
    return { type: 'continent', code: continent.code, name: continent.name };
  }

  const code =
    Object.entries(countries).find(([, c]) => normalizeName(c.name) === name)?.[0] ??
    Object.keys(countries).find(c => c.toLowerCase() === name) ??
    (Object.hasOwn(COUNTRY_ALIASES, name) ? COUNTRY_ALIASES[name] : undefined);

  return code ? { type: 'country', code, name: getCountryName(code) } : null;
}
