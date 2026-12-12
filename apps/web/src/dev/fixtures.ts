/**
 * Worst-case data for the dev-only data toggle (see ./DataToggle.tsx). Every value is something real offers contain
 * or the column limit allows (title VARCHAR(512), district VARCHAR(128), description TEXT). Different failures
 * are spread across rows, the way real data mixes them.
 */
import type { ListingDetail, ListingSummary, Recommendation } from '@estate/shared';

const PHOTO =
  'https://ireland.apollo.olxcdn.com/v1/files/eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJmbiI6ImtseWdqanl4bTRidDItRUNPU1lTVEVNIiwidyI6W3siZm4iOiJlbnZmcXFlMWF5NGsxLUFQTCIsInMiOiIxNiIsImEiOiIwIiwicCI6IjEwLC0xMCJ9XX0.PHATUUnU9-6WTJ6U1CS-8PaB8T2EoHz5OfoVm-5BrQY/image';
const BROKEN = 'https://ireland.apollo.olxcdn.com/v1/files/this-photo-was-removed-by-the-advertiser/image';

const none = {
  balcony: null,
  lift: null,
  parking: null,
  furnished: null,
  pets_allowed: null,
  students_welcome: null,
  air_conditioning: null,
  garden: null,
};
const base: ListingSummary = {
  id: 9001,
  title: '',
  transaction: 'RENT',
  propertyType: 'FLAT',
  pricePln: null,
  adminFeePln: null,
  utilitiesIncluded: null,
  utilitiesPln: null,
  totalMonthlyPln: null,
  pricePerM2: null,
  areaM2: null,
  rooms: null,
  floor: null,
  city: 'Kraków',
  district: null,
  street: null,
  image: PHOTO,
  locationExact: true,
  distanceKm: null,
  features: none,
  summary: null,
  condition: null,
  neighbourhoodTags: null,
  qualityFlags: [],
  duplicates: 0,
  isCrossListed: false,
};

export const WORST: ListingSummary[] = [
  {
    // Long, shouting title with an unbreakable run; long district; every badge at once.
    ...base,
    id: 9001,
    title:
      'SUPER OKAZJA!!! Przestronne 4-pokojowe mieszkanie z dwoma balkonami, garażem podziemnym i komórką lokatorską – BEZPOŚREDNIO/BEZ-PROWIZJI/OD-ZARAZ!!!',
    district: 'Prądnik Biały, Bronowice Wielkie, okolice Ronda Ofiar Katynia',
    pricePln: 28000,
    adminFeePln: 2600,
    utilitiesPln: 1450,
    totalMonthlyPln: 32050,
    areaM2: 186.5,
    rooms: 4,
    floor: 14,
    distanceKm: 0.4,
    duplicates: 3,
    isCrossListed: true,
    features: { ...none, balcony: true, furnished: true, lift: true, parking: true, pets_allowed: true },
    summary:
      'A 186.5 m² four-room flat on the 14th floor with two balconies, an underground garage space and a storage room, available immediately with no agency fee.',
  },
  {
    // Shortest real title, no photo, no district, nothing about size, every fee unknown.
    ...base,
    id: 9002,
    title: 'Pokój',
    propertyType: 'ROOM',
    city: 'Warszawa',
    image: null,
    pricePln: 900,
    totalMonthlyPln: 900,
    locationExact: false,
    qualityFlags: ['admin_fee_unknown', 'location_approximate', 'short_description'],
  },
  {
    // Photo that 404s; price asked on request (null); fee bigger than nothing.
    ...base,
    id: 9003,
    title: 'Kawalerka Kazimierz – cena do negocjacji, zapytaj',
    image: BROKEN,
    district: 'Kazimierz',
    pricePln: null,
    adminFeePln: 450,
    totalMonthlyPln: null,
    areaM2: 24,
    rooms: 1,
    floor: 0,
    summary: null,
  },
  {
    // Sale at the top of the market: seven-digit price, small area, long summary to clamp.
    ...base,
    id: 9004,
    transaction: 'SELL',
    title: 'Penthouse z tarasem 120 m² i widokiem na Wawel',
    district: 'Stare Miasto',
    pricePln: 12450000,
    pricePerM2: 48443,
    adminFeePln: 3200,
    areaM2: 257,
    rooms: 7,
    floor: 8,
    summary:
      'A seven-room penthouse in a restored tenement on the Old Town with a 120 m² roof terrace overlooking Wawel, two parking spaces, a private lift, a sauna and a wine cellar. The building was renovated in 2024 under conservation supervision and the flat is sold fully furnished with designer furniture. The seller also offers a separate studio flat on the ground floor for staff.',
  },
  {
    // Room where the "admin fee" equals the utilities (counted once), tiny room in a huge flat, distance far.
    ...base,
    id: 9005,
    propertyType: 'ROOM',
    city: 'Warszawa',
    district: 'Mokotów',
    title: 'Pokój 5 m² dla studenta, Pole Mokotowskie',
    pricePln: 1290,
    adminFeePln: 300,
    totalMonthlyPln: 1590,
    areaM2: 5.2,
    distanceKm: 14.8,
    utilitiesIncluded: null,
    qualityFlags: ['admin_fee_is_utilities', 'room_area_looks_like_flat_area'],
    features: { ...none, students_welcome: true, furnished: true },
  },
  {
    // Admin fee equal to the rent (left out), all fees otherwise unknown.
    ...base,
    id: 9006,
    title: 'Mieszkanie 2 pokoje',
    district: 'Nowa Huta',
    pricePln: 2000,
    adminFeePln: null,
    totalMonthlyPln: 2000,
    areaM2: 48,
    rooms: 2,
    floor: -1,
    qualityFlags: ['admin_fee_equals_or_exceeds_price'],
  },
];

export const WORST_REASONS: string[][] = [
  [
    '0.4 km from Wydział Elektroniki i Technik Informacyjnych Politechniki Warszawskiej',
    '32 050 zł a month in total, within your 35 000 zł',
    'Has what you require: balcony, furnished, lift, parking and pets allowed',
  ],
  ['Rent 900 zł; fees not stated, so it may go over your 1800 zł'],
  [],
];

export function worstDetail(id: number, real: ListingDetail | null): ListingDetail {
  const s = WORST.find((w) => w.id === id) ?? WORST[0]!;
  return {
    ...(real ?? ({} as ListingDetail)),
    ...s,
    url: 'https://www.otodom.pl/pl/oferta/super-okazja-przestronne-4-pokojowe-mieszkanie-z-dwoma-balkonami-garazem-podziemnym-i-komorka-lokatorska-bezposrednio-ID4EgY3',
    descriptionClean:
      'SUPER OKAZJA!!!\n\n\n\nMieszkanie po generalnym remoncie (2024).\nhttps://www.youtube.com/watch?v=dQw4w9WgXcQ&list=PLmieszkanie-wirtualny-spacer-krakow-pradnik-bialy\n\n' +
      'Opłaty: czynsz 28000 zł + czynsz administracyjny 2600 zł + media wg zużycia (ok. 1450 zł). Kaucja: dwukrotność czynszu.\n\n' +
      'Wyposażenie: '.concat(
        'lodówka, zmywarka, piekarnik, płyta indukcyjna, pralka, suszarka, mikrofalówka, ekspres do kawy, '.repeat(12),
      ) +
      '\n\n**Zapraszam do kontaktu** <b>tylko telefonicznie</b> &amp; mailowo.',
    images: s.image ? Array.from({ length: 41 }, () => s.image!) : [],
    depositPln: s.pricePln ? s.pricePln * 2 : null,
    totalFloors: 14,
    buildYear: 1898,
    market: 'SECONDARY',
    descriptionConflicts: [
      'Structured price_pln is 28000 but the text says the rent is 26500 zł/mies. after a discount for a 24-month contract',
      'Structured admin_fee_pln is 2600 but the text lists czynsz administracyjny 2600 zł including heating, while the structured data has no utilities',
      'Area 186.5 m² in the listing fields but the description mentions 168 m² of usable floor space',
    ],
    neighbourhoodTags: ['quiet', 'green', 'good_transport', 'shops_nearby', 'nightlife', 'near_university'],
    condition: 'good',
    duplicateListings: [
      { id: 9101, url: 'https://www.otodom.pl/pl/oferta/a', pricePln: 28000 },
      { id: 9102, url: 'https://www.otodom.pl/pl/oferta/b', pricePln: 29500 },
      { id: 9103, url: 'https://www.otodom.pl/pl/oferta/c', pricePln: null },
    ],
    provenance: real?.provenance ?? {},
    lat: s.locationExact ? 50.087 : null,
    lng: s.locationExact ? 19.92 : null,
  };
}

export const asRecommendations = (items: ListingSummary[]): Recommendation[] =>
  items.map((l, i) => ({ ...l, reasons: WORST_REASONS[i] ?? [] }));
