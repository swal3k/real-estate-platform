/**
 * Rule-based reading of a search sentence (English or Polish). Used when there are no Anthropic credentials or the
 * model call fails, so the chat always works. Deliberately simple: it catches the common phrasings, the chips let the
 * user fix the rest.
 */
import type { Feature, NeighbourhoodTag } from '@estate/shared';

/** The fields both interpreters produce; mapped to Preferences in one place (interpret.ts). */
export interface Reading {
  transaction: 'RENT' | 'SELL' | null;
  propertyType: 'FLAT' | 'ROOM' | null;
  city: 'Kraków' | 'Warszawa' | null;
  /** A city outside the data (e.g. Gdańsk); reported to the user, never used as a filter. */
  otherCity?: string | null;
  near: string | null;
  budgetMaxPln: number | null;
  cheap: boolean;
  areaMin: number | null;
  areaMax: number | null;
  areaAbout: number | null;
  roomsMin: number | null;
  mustHave: Feature[];
  niceToHave: Feature[];
  neighbourhood: NeighbourhoodTag[];
  preferGoodCondition: boolean;
}

const FEATURE_WORDS: [Feature, RegExp][] = [
  ['balcony', /balcon|balkon|taras|terrace/],
  ['lift', /\blift|elevator|wind[ay]\b/],
  ['parking', /parking|garage|gara[żz]/],
  ['furnished', /furnish|umeblow/],
  ['pets_allowed', /\bpets?\b|\bdogs?\b|\bcats?\b|zwierz|\bpsem\b|\bpies\b|\bkot/],
  ['students_welcome', /student/],
  ['air_conditioning', /air.?con|klimatyz/],
  ['garden', /garden|ogr[óo]d/],
];

const TAG_WORDS: [NeighbourhoodTag, RegExp][] = [
  ['quiet', /quiet|calm|cich|spokojn/],
  ['green', /green|park|ziele/],
  ['good_transport', /transport|metro|tram|tramwaj|komunikac/],
  ['shops_nearby', /shops?\b|sklep/],
  ['nightlife', /nightlife|bars|pubs|night ?life/],
  ['near_university', /universit|uczelni|campus|kampus|politechni/],
];

/** Large Polish cities we hold no offers for; stems cover inflected forms ("w Gdańsku"). */
const OTHER_CITIES =
  /\b(?:gda[nń]sk|gdyni|sopot|wroc[lł]aw|pozna[nń]|[lł][oó]d[zź]|katowic|lublin|szczecin|bydgoszcz|toru[nń]|rzesz[oó]w|bia[lł]ystok|olsztyn|kielc|opol)\p{L}*/iu;

/** "3 500" / "3.500" -> 3500; with a thousands suffix "3.5k" / "3,5 tys" -> 3500. */
const amount = (s: string, thousands: boolean) =>
  thousands ? Math.round(parseFloat(s.replace(/\s/g, '').replace(',', '.')) * 1000) : Number(s.replace(/[\s.,]/g, ''));

export function readByRules(input: string): Reading {
  const t = input.toLowerCase();
  const r: Reading = {
    transaction: null,
    propertyType: null,
    city: null,
    near: null,
    budgetMaxPln: null,
    cheap: false,
    areaMin: null,
    areaMax: null,
    areaAbout: null,
    roomsMin: null,
    mustHave: [],
    niceToHave: [],
    neighbourhood: [],
    preferGoodCondition: false,
  };

  if (/\b(buy|purchase|kupi|kupn|na sprzeda|for sale|own)/.test(t)) r.transaction = 'SELL';
  else if (/\b(rent|let|wynaj|najem|a month|monthly|\/month|miesi[eę]czn)/.test(t) || /\b(room|pok[óo]j)\b/.test(t)) r.transaction = 'RENT';

  if (/\b(room|pok[óo]j(?!e|u|ow)|stancj)/.test(t)) r.propertyType = 'ROOM';
  else if (/flat|apartment|mieszkan|kawalerk|studio/.test(t)) r.propertyType = 'FLAT';

  if (/krak[oó]w|krakow|cracow/.test(t)) r.city = 'Kraków';
  else if (/warsz|warsaw|wawa/.test(t)) r.city = 'Warszawa';
  else {
    const other = input.match(OTHER_CITIES);
    if (other) r.otherCity = other[0];
  }

  const near = input.match(
    /\b(?:near|close to|next to|by|blisko|koło|kolo|przy|obok)\s+([\p{Lu}][\p{L}\d.\- ]{1,40}?)(?=[,.;]|\s+(?:in|w|and|i|with|z|do|up|under|below|for|dla|max|poniżej)\b|\s+\d|$)/u,
  );
  if (near) r.near = near[1]!.trim();

  const range = t.match(/(\d{2,3})\s*(?:-|–|to|do)\s*(\d{2,3})\s*(?:m2|m²|m\b|sqm|metr)/);
  const area = t.match(/(at least|min\.?|minimum|od|over|ponad)?\s*(\d{2,3})\s*(?:m2|m²|m\b|sqm|square|metr)/);
  if (range) [r.areaMin, r.areaMax] = [Number(range[1]), Number(range[2])];
  else if (area?.[1]) r.areaMin = Number(area[2]);
  else if (area) r.areaAbout = Number(area[2]);

  const budget = t.match(/(?:up to|max(?:imum)?|under|below|budget|do|poniżej|maks\.?)\s*(\d[\d\s.,]*)\s*(k|tys)?/);
  if (budget) {
    const v = amount(budget[1]!, !!budget[2]);
    if (v >= 300) r.budgetMaxPln = v; // "do 46 m2" is a size, not a budget
  }
  const zl = t.match(/(\d[\d\s.,]*)\s*(k|tys)?\s*(?:zł|zl|pln)/);
  if (!r.budgetMaxPln && zl && amount(zl[1]!, !!zl[2]) >= 300) r.budgetMaxPln = amount(zl[1]!, !!zl[2]);

  if (/cheap|affordable|budget|inexpensive|tani|tanie|tanio|niedrog|low.?cost/.test(t)) r.cheap = true;

  const rooms = t.match(/(\d)\s*(?:-|\s)?(?:rooms?|bedrooms?|pokoj|pokoi|pok\.)/);
  if (rooms && r.propertyType !== 'ROOM') r.roomsMin = Number(rooms[1]);

  const strict = /\b(must|need|needs|required|have to|koniecznie|musi|wymagan)/.test(t);
  for (const [f, re] of FEATURE_WORDS) if (re.test(t)) (strict ? r.mustHave : r.niceToHave).push(f);
  for (const [tag, re] of TAG_WORDS) if (re.test(t)) r.neighbourhood.push(tag);
  if (/\bnice|pretty|lovely|cosy|cozy|good condition|ładn|fajn|przytuln|zadban|wyremontowan/.test(t)) r.preferGoodCondition = true;

  return r;
}
