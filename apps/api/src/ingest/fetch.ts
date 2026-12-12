/**
 * Stage 1 — fetch.
 *
 * Downloads search result pages for a few segments, then each offer page, and stores a
 * whitelisted subset of the offer JSON (`__NEXT_DATA__.props.pageProps.ad`) in data/raw/{id}.json.
 *
 * - Polite: one request at a time, 1.5 s apart. Already-downloaded offers are skipped,
 *   so re-running the stage is free.
 * - Privacy: we keep only fields we need (whitelist). Contact details, owner, agency,
 *   seller ids and the advertiser's other ads are never written to disk.
 */
import { mkdir, readdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { z } from 'zod';
import { RAW_DIR, type OtodomAd, type RawOffer, type SearchItem } from './raw.js';

const BASE = 'https://www.otodom.pl';
const DELAY_MS = 1500;
const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';

/** What we fetch and why: the persona is a student / young adult renting a flat or a room, or buying a first flat. */
export const SEGMENTS = [
  { name: 'warszawa-room-rent', path: '/pl/wyniki/wynajem/pokoj/mazowieckie/warszawa/warszawa/warszawa', take: 20 },
  { name: 'warszawa-flat-rent', path: '/pl/wyniki/wynajem/mieszkanie/mazowieckie/warszawa/warszawa/warszawa', take: 30 },
  { name: 'krakow-flat-rent', path: '/pl/wyniki/wynajem/mieszkanie/malopolskie/krakow/krakow/krakow', take: 20 },
  { name: 'krakow-flat-sell', path: '/pl/wyniki/sprzedaz/mieszkanie/malopolskie/krakow/krakow/krakow', take: 30 },
] as const;

/** Top-level keys of `ad` we keep. Everything else (contactDetails, owner, agency, userAdverts, …) is dropped. */
const AD_KEYS = [
  'id',
  'title',
  'slug',
  'url',
  'description',
  'createdAt',
  'modifiedAt',
  'market',
  'advertType',
  'adCategory',
  'characteristics',
  'location',
  'images',
  'features',
  'featuresByCategory',
  'featuresWithoutCategory',
  'additionalInformation',
  'topInformation',
  'property',
] as const;
/** Keys of `ad.target` we keep (it also carries seller_id, user_type, base64 title/photo). */
const TARGET_KEYS = [
  'Area',
  'Build_year',
  'Building_floors_num',
  'Building_type',
  'City',
  'Construction_status',
  'Deposit',
  'Equipment_types',
  'Extras_types',
  'Floor_no',
  'Heating',
  'Media_types',
  'OfferType',
  'Price',
  'ProperType',
  'Province',
  'Rent',
  'Rooms_num',
  'Security_types',
  'Windows_type',
  'hidePrice',
  'Roommates',
  'Room_type',
  'Preferred_gender',
  'Market',
  'Building_ownership',
  'Free_from',
  'Rent_to_students',
] as const;

/** The part of a search results page we rely on. Anything else otodom changes does not break the fetch. */
const SearchPage = z.object({
  props: z.object({
    pageProps: z.object({
      data: z.object({
        searchAds: z.object({
          items: z.array(
            z.object({
              id: z.union([z.number(), z.string()]),
              slug: z.string(),
              estate: z.string(),
              transaction: z.string(),
              isCrossListed: z.boolean().nullish(),
              isPromoted: z.boolean().nullish(),
              investmentUnitsNumber: z.number().nullish(),
            }),
          ),
        }),
      }),
    }),
  }),
});
const OfferPage = z.object({ props: z.object({ pageProps: z.object({ ad: z.record(z.string(), z.unknown()).nullish() }) }) });

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
let lastRequest = 0;

async function getNextData(url: string): Promise<unknown> {
  const wait = lastRequest + DELAY_MS - Date.now();
  if (wait > 0) await sleep(wait);
  lastRequest = Date.now();
  const res = await fetch(url, { headers: { 'User-Agent': UA, 'Accept-Language': 'pl-PL,pl;q=0.9' } });
  if (!res.ok) throw new Error(`${res.status} ${url}`);
  const html = await res.text();
  const m = html.match(/<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/);
  if (!m?.[1]) throw new Error(`no __NEXT_DATA__ in ${url}`);
  return JSON.parse(m[1]);
}

function pick<T extends object>(obj: T | undefined, keys: readonly string[]) {
  const out: Record<string, unknown> = {};
  if (!obj) return out;
  for (const k of keys) if (k in obj) out[k] = (obj as Record<string, unknown>)[k];
  return out;
}

export function toRawOffer(ad: OtodomAd, item: SearchItem, segment: string): RawOffer {
  return {
    segment,
    fetchedAt: new Date().toISOString(),
    searchItem: item,
    ad: { ...pick(ad, AD_KEYS), target: pick(ad.target as object | undefined, TARGET_KEYS) },
  };
}

async function main() {
  await mkdir(RAW_DIR, { recursive: true });
  const have = new Set((await readdir(RAW_DIR)).map((f) => f.replace(/\.json$/, '')));

  for (const seg of SEGMENTS) {
    const data = SearchPage.parse(await getNextData(`${BASE}${seg.path}?limit=72&by=LATEST&direction=DESC`));
    const items = data.props.pageProps.data.searchAds.items;
    // Developer investments list price/area *ranges* for many units: not a single offer, skipped (see REASONING.md).
    const offers: SearchItem[] = items
      .filter((i) => (i.estate === 'FLAT' || i.estate === 'ROOM') && !i.investmentUnitsNumber)
      .slice(0, seg.take)
      .map((i) => ({
        id: String(i.id),
        slug: i.slug,
        estate: i.estate as SearchItem['estate'],
        transaction: i.transaction as SearchItem['transaction'],
        isCrossListed: Boolean(i.isCrossListed),
        isPromoted: Boolean(i.isPromoted),
      }));
    console.log(`${seg.name}: ${items.length} on page, ${offers.length} selected`);

    for (const item of offers) {
      if (have.has(item.id)) continue;
      try {
        const ad = OfferPage.parse(await getNextData(`${BASE}/pl/oferta/${item.slug}`)).props.pageProps.ad;
        if (!ad) throw new Error('offer page without ad (expired?)');
        await writeFile(join(RAW_DIR, `${item.id}.json`), JSON.stringify(toRawOffer(ad, item, seg.name), null, 1));
        have.add(item.id);
        process.stdout.write('.');
      } catch (e) {
        console.warn(`\n  skip ${item.slug}: ${(e as Error).message}`);
      }
    }
    process.stdout.write('\n');
  }
  console.log(`raw offers on disk: ${have.size}`);
}

if (import.meta.url === `file://${process.argv[1]}`) main();
