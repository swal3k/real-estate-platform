/**
 * Stage 2 — extract.
 *
 * Deterministic mapping from otodom's offer JSON to our ExtractedListing. No AI here.
 * Rules:
 *  - `null` means unknown. A hidden or zero price is `null`, never 0.
 *  - A feature ticked by the advertiser is `true`. A feature that is *not* ticked is `null`
 *    (the advertiser may simply have skipped the checkbox), not `false`. AI may fill it later from the text.
 *  - Every value we set records its provenance.
 */
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ExtractedListing, FEATURES, type Feature, type Provenance } from '@estate/shared';
import { RAW_DIR, type RawOffer } from './raw.js';

export const EXTRACTED_FILE = fileURLToPath(new URL('../../../../data/extracted.jsonl', import.meta.url));

/** Larger radius means otodom only knows the area, not the address. */
const EXACT_RADIUS_M = 0;

const WORD_NUMBERS: Record<string, number> = {
  GROUND: 0,
  FIRST: 1,
  SECOND: 2,
  THIRD: 3,
  FOURTH: 4,
  FIFTH: 5,
  SIXTH: 6,
  SEVENTH: 7,
  EIGHTH: 8,
  NINTH: 9,
  TENTH: 10,
  ONE: 1,
  TWO: 2,
  THREE: 3,
  FOUR: 4,
  FIVE: 5,
  SIX: 6,
  SEVEN: 7,
  EIGHT: 8,
  NINE: 9,
  TEN: 10,
};

/** "floor_3" -> 3, "ground_floor" -> 0, "cellar" -> -1, "FIRST" -> 1. Open-ended values ("floor_higher_10", "garret") -> null. */
export function parseFloor(v: unknown): number | null {
  if (typeof v !== 'string' || !v) return null;
  const s = v.trim();
  if (s === 'ground_floor' || s === 'GROUND') return 0;
  if (s === 'cellar' || s === 'CELLAR') return -1;
  const m = s.match(/^floor_(\d+)$/);
  if (m) return Number(m[1]);
  return WORD_NUMBERS[s.toUpperCase()] ?? null;
}

/** "3" / "THREE" -> more" / "MORE" -> null (we don't invent a number). */
export function parseCount(v: unknown): number | null {
  if (typeof v === 'number') return Number.isInteger(v) && v > 0 ? v : null;
  if (typeof v !== 'string') return null;
  if (/^\d+$/.test(v.trim())) {
    const n = Number(v);
    return n > 0 ? n : null;
  }
  return WORD_NUMBERS[v.trim().toUpperCase()] ?? null;
}

/** Positive number or null. Handles "3 200", "3200.50", "52,3". 0 is treated as missing. */
export function parseAmount(v: unknown): number | null {
  if (v === null || v === undefined || v === '') return null;
  const n = typeof v === 'number' ? v : Number(String(v).replace(/\s/g, '').replace(',', '.'));
  return Number.isFinite(n) && n > 0 ? n : null;
}

const ENTITIES: Record<string, string> = { nbsp: ' ', amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", oacute: 'ó', sup2: '²' };

/** Offer descriptions are HTML. Keep paragraphs and bullet points as plain text, drop everything else. */
export function htmlToText(html: string): string {
  return html
    .replace(/<\s*br\s*\/?>/gi, '\n')
    .replace(/<\s*li[^>]*>/gi, '\n- ')
    .replace(/<\/\s*(p|div|ul|ol|h\d)\s*>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
    .replace(/&([a-z0-9]+);/gi, (m, name) => ENTITIES[name.toLowerCase()] ?? m)
    .replace(/[ \t\u00a0]+/g, ' ')
    .replace(/ *\n */g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

const PHONE = /(?:\+?48[\s-]?)?(?<!\d)\d{3}[\s-]?\d{3}[\s-]?\d{3}(?!\d)/g;
const EMAIL = /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g;

/**
 * Descriptions often contain the advertiser's phone number. The normalized seed is committed to a public repo,
 * so we mask contact data; users reach the advertiser through the original listing link.
 */
export function redactContacts(text: string): string {
  return text.replace(EMAIL, '[email removed]').replace(PHONE, '[phone removed]');
}

/** Portal checkbox values -> our features. Only positives are known. */
const PORTAL_FEATURES: Record<Feature, (extras: string[], equipment: string[]) => boolean> = {
  balcony: (x) => x.includes('balcony') || x.includes('terrace'),
  lift: (x) => x.includes('lift'),
  parking: (x) => x.includes('garage') || x.includes('parking'),
  furnished: (_x, e) => e.includes('furniture'),
  air_conditioning: (x) => x.includes('air_conditioning'),
  garden: (x) => x.includes('garden'),
  pets_allowed: () => false, // not a portal field
  students_welcome: () => false, // not a portal field
};

function characteristic(ad: RawOffer['ad'], key: string): string | undefined {
  return (ad.characteristics as { key: string; value: string }[] | undefined)?.find((c) => c.key === key)?.value;
}

function locationName(ad: RawOffer['ad'], level: string): string | null {
  const locs: { locationLevel: string; name: string }[] = ad.location?.reverseGeocoding?.locations ?? [];
  return locs.find((l) => l.locationLevel === level)?.name ?? null;
}

export function extractListing(raw: RawOffer): ExtractedListing {
  const { ad, searchItem } = raw;
  const t = ad.target ?? {};
  const provenance: Record<string, Provenance> = {};
  const portal = <T>(field: string, value: T): T => {
    if (value !== null && value !== undefined) provenance[field] = 'portal';
    return value;
  };

  const isRoom = searchItem.estate === 'ROOM';
  const hidden = t.hidePrice === '1' || t.hidePrice === 1 || t.hidePrice === true;
  const extras: string[] = t.Extras_types ?? [];
  const equipment: string[] = t.Equipment_types ?? [];

  const features = {} as Record<Feature, boolean | null>;
  for (const f of FEATURES) {
    features[f] = PORTAL_FEATURES[f](extras, equipment) ? portal(`features.${f}`, true) : null;
  }

  const lat = parseAmount(ad.location?.coordinates?.latitude);
  const lng = parseAmount(ad.location?.coordinates?.longitude);
  const radius = ad.location?.mapDetails?.radius;
  const market = characteristic(ad, 'market')?.toUpperCase() ?? (ad.market === 'PRIMARY' || ad.market === 'SECONDARY' ? ad.market : null);

  return ExtractedListing.parse({
    source: 'otodom',
    sourceId: String(ad.id ?? searchItem.id),
    url: `https://www.otodom.pl/pl/oferta/${ad.slug ?? searchItem.slug}`,
    title: String(ad.title ?? '').trim(),
    descriptionClean: redactContacts(htmlToText(String(ad.description ?? ''))),
    images: ((ad.images ?? []) as { url?: string; large?: string }[]).map((i) => i.large ?? i.url).filter((u): u is string => !!u),
    transaction: searchItem.transaction,
    propertyType: searchItem.estate,
    pricePln: portal('pricePln', hidden ? null : parseAmount(characteristic(ad, 'price') ?? t.Price)),
    adminFeePln: portal('adminFeePln', parseAmount(characteristic(ad, 'rent') ?? t.Rent)),
    depositPln: portal('depositPln', parseAmount(characteristic(ad, 'deposit') ?? t.Deposit)),
    areaM2: portal('areaM2', parseAmount(characteristic(ad, 'm') ?? t.Area)),
    rooms: portal('rooms', isRoom ? null : parseCount(characteristic(ad, 'rooms_num') ?? t.Rooms_num?.[0])),
    floor: portal('floor', parseFloor(characteristic(ad, 'floor_no') ?? t.Floor_no?.[0])),
    totalFloors: portal('totalFloors', parseCount(characteristic(ad, 'building_floors_num') ?? t.Building_floors_num)),
    buildYear: portal('buildYear', parseCount(characteristic(ad, 'build_year') ?? t.Build_year)),
    market: portal('market', market === 'PRIMARY' || market === 'SECONDARY' ? market : null),
    features,
    city: portal('city', locationName(ad, 'city_or_village')),
    district: portal('district', locationName(ad, 'district')),
    street: portal('street', ad.location?.address?.street?.name ?? null),
    lat: portal('lat', lat),
    lng: portal('lng', lng),
    locationExact: lat !== null && radius === EXACT_RADIUS_M,
    isCrossListed: searchItem.isCrossListed,
    advertiserType: ad.advertType ?? null,
    createdAt: ad.createdAt ?? null,
    provenance,
  });
}

async function main() {
  const files = (await readdir(RAW_DIR)).filter((f) => f.endsWith('.json'));
  const out: string[] = [];
  let failed = 0;
  for (const f of files) {
    const raw = JSON.parse(await readFile(join(RAW_DIR, f), 'utf8')) as RawOffer;
    try {
      out.push(JSON.stringify(extractListing(raw)));
    } catch (e) {
      failed++;
      console.warn(`extract failed for ${f}: ${(e as Error).message.slice(0, 300)}`);
    }
  }
  await writeFile(EXTRACTED_FILE, out.join('\n') + '\n');
  console.log(`extracted ${out.length} listings, ${failed} failed → data/extracted.jsonl`);
}

if (import.meta.url === `file://${process.argv[1]}`) main();
