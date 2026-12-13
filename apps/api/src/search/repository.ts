/** DB access for listings: runs built queries and maps rows to the shared API types. */
import type { Pool } from 'mysql2/promise';
import type { ListingDetail, ListingSummary, Preferences, Sort } from '@estate/shared';
import { FEATURES } from '@estate/shared';
import type { CountRow, DuplicateRow, ListingRow } from '../db/rows.js';
import { buildListingsQuery, FEATURE_COLUMNS, type QueryContext } from './query.js';

const num = (v: unknown) => (v === null || v === undefined ? null : Number(v));
const bool = (v: unknown) => (v === null || v === undefined ? null : Boolean(Number(v)));
const parse = <T>(v: unknown): T => (typeof v === 'string' ? JSON.parse(v) : (v as T));

function toSummary(r: ListingRow): ListingSummary {
  const images = parse<string[]>(r.images) ?? [];
  return {
    id: r.id,
    title: r.title,
    transaction: r.transaction,
    propertyType: r.property_type,
    pricePln: num(r.price_pln),
    adminFeePln: num(r.admin_fee_pln),
    utilitiesIncluded: bool(r.utilities_included),
    utilitiesPln: num(r.utilities_pln),
    totalMonthlyPln: num(r.total_monthly_pln),
    pricePerM2: num(r.price_per_m2),
    areaM2: num(r.area_m2),
    rooms: num(r.rooms),
    floor: num(r.floor),
    city: r.city,
    district: r.district,
    street: r.street,
    image: images[0] ?? null,
    locationExact: Boolean(r.location_exact),
    distanceKm: r.distance_km === null ? null : Math.round(Number(r.distance_km) * 10) / 10,
    features: Object.fromEntries(FEATURES.map((f) => [f, bool(r[FEATURE_COLUMNS[f]])])),
    summary: r.summary,
    condition: r.condition,
    neighbourhoodTags: parse<ListingSummary['neighbourhoodTags']>(r.neighbourhood_tags),
    qualityFlags: parse<ListingSummary['qualityFlags'] | null>(r.quality_flags) ?? [],
    duplicates: Number(r.duplicates ?? 0),
    isCrossListed: Boolean(r.is_cross_listed),
  };
}

const DUPLICATES = `(SELECT COUNT(*) FROM listings d2 WHERE d2.dedupe_group_id = l.dedupe_group_id AND d2.id <> l.id) AS duplicates`;

export async function searchListings(pool: Pool, prefs: Preferences, sort: Sort, page: number, pageSize: number, ctx: QueryContext = {}) {
  const q = buildListingsQuery(prefs, sort, ctx);
  const [[count]] = await pool.query<CountRow[]>(`SELECT COUNT(*) AS n FROM listings l WHERE ${q.where}`, q.params);
  const [rows] = await pool.query<ListingRow[]>(
    `SELECT l.*, ${q.select}, ${DUPLICATES} FROM listings l WHERE ${q.where} ORDER BY ${q.orderBy} LIMIT ? OFFSET ?`,
    [...q.selectParams, ...q.params, pageSize, (page - 1) * pageSize],
  );
  return { items: rows.map(toSummary), total: Number(count!.n) };
}

/** Summaries for a set of ids (saved offers), in no particular order; unknown ids are simply absent. */
export async function getListingsByIds(pool: Pool, ids: number[]): Promise<ListingSummary[]> {
  if (ids.length === 0) return [];
  const [rows] = await pool.query<ListingRow[]>(`SELECT l.*, NULL AS distance_km, ${DUPLICATES} FROM listings l WHERE l.id IN (?)`, [ids]);
  return rows.map(toSummary);
}

export async function getListing(pool: Pool, id: number): Promise<ListingDetail | null> {
  const [[r]] = await pool.query<ListingRow[]>(`SELECT l.*, NULL AS distance_km, ${DUPLICATES} FROM listings l WHERE l.id = ?`, [id]);
  if (!r) return null;
  const [dups] = r.dedupe_group_id
    ? await pool.query<DuplicateRow[]>('SELECT id, url, price_pln FROM listings WHERE dedupe_group_id = ? AND id <> ?', [
        r.dedupe_group_id,
        id,
      ])
    : [[] as DuplicateRow[]];
  return {
    ...toSummary(r),
    url: r.url,
    descriptionClean: r.description_clean,
    images: parse<string[]>(r.images) ?? [],
    depositPln: num(r.deposit_pln),
    totalFloors: num(r.total_floors),
    buildYear: num(r.build_year),
    market: r.market,
    descriptionConflicts: parse<string[] | null>(r.description_conflicts),
    qualityScore: Number(r.quality_score),
    provenance: parse<Record<string, string>>(r.provenance) ?? {},
    lat: num(r.lat),
    lng: num(r.lng),
    advertiserType: r.advertiser_type,
    sourceCreatedAt: r.source_created_at,
    duplicateListings: dups.map((d) => ({ id: d.id, url: d.url, pricePln: num(d.price_pln) })),
  };
}
