/**
 * Places students search "near" most often. Free-text geocoders miss abbreviations like "WEiTI" or "AGH" and
 * Polish inflection ("blisko Politechniki"), so these are matched first. Coordinates were checked against
 * OpenStreetMap Nominatim by street address (2026-12-11).
 */
export interface KnownPlace {
  name: string;
  city: 'Warszawa' | 'Kraków';
  lat: number;
  lng: number;
  /** Matched against the accent-free, lower-cased query; Polish stems cover inflected forms. */
  aliases: RegExp;
}

export const KNOWN_PLACES: KnownPlace[] = [
  {
    name: 'WEiTI, Warsaw University of Technology',
    city: 'Warszawa',
    lat: 52.2189,
    lng: 21.0122,
    aliases:
      /\bweiti\b|elektroniki i technik informacyjnych|nowowiejska 15|electronics (?:and information technology )?(?:faculty|department)|faculty of electronics/,
  },
  {
    name: 'Warsaw University of Technology (main building)',
    city: 'Warszawa',
    lat: 52.2216,
    lng: 21.0074,
    aliases: /\bpw\b|politechni[a-z]*\b(?! krakowsk)|warsaw (?:university of technology|tech\b|polytechnic)/,
  },
  {
    name: 'University of Warsaw (main campus)',
    city: 'Warszawa',
    lat: 52.2407,
    lng: 21.0203,
    aliases: /\buw\b|uniwersytet\w* warszawsk|university of warsaw|krakowskie przedmiescie 26/,
  },
  {
    name: 'SGH Warsaw School of Economics',
    city: 'Warszawa',
    lat: 52.2091,
    lng: 21.0095,
    aliases: /\bsgh\b|szkol\w* glown\w* handlow|warsaw school of economics/,
  },
  {
    name: 'Medical University of Warsaw',
    city: 'Warszawa',
    lat: 52.2059,
    lng: 20.9855,
    aliases: /\bwum\b|uniwersytet[a-z]* medyczn[a-z]*\b(?!.*krak)|medical university of warsaw/,
  },
  {
    name: 'SGGW Warsaw University of Life Sciences',
    city: 'Warszawa',
    lat: 52.1604,
    lng: 21.0507,
    aliases: /\bsggw\b|szkol\w* glown\w* gospodarstwa|life sciences/,
  },
  { name: 'AGH University of Krakow', city: 'Kraków', lat: 50.0641, lng: 19.9231, aliases: /\bagh\b|akademi\w* gorniczo/ },
  {
    name: 'Jagiellonian University (Collegium Novum)',
    city: 'Kraków',
    lat: 50.0609,
    lng: 19.9332,
    aliases: /\buj\b|jagiellon|uniwersytet\w* jagiellonsk/,
  },
  {
    name: 'Cracow University of Technology',
    city: 'Kraków',
    lat: 50.0715,
    lng: 19.9439,
    aliases: /\bpk\b|politechni[a-z]*\b(?! warszawsk)|cracow university of technology/,
  },
  {
    name: 'Krakow University of Economics',
    city: 'Kraków',
    lat: 50.0685,
    lng: 19.9555,
    aliases: /\buek\b|uniwersytet\w* ekonomiczn|university of economics/,
  },
];

export const fold = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .replace(/ł/g, 'l')
    .trim();

/** First matching place; when the user named a city, places in that city win. */
export function findKnownPlace(query: string, city?: string): KnownPlace | null {
  const q = fold(query);
  const hits = KNOWN_PLACES.filter((p) => p.aliases.test(q));
  return hits.find((p) => !city || p.city === city) ?? hits[0] ?? null;
}
