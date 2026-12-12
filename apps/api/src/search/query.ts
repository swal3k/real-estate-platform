/**
 * Builds the listings SQL from Preferences. Pure (no DB access) so it is unit-testable.
 *
 * - Hard filters (transaction, type, city, budget, area, rooms, must-have features, distance) go to WHERE.
 * - Price means what the user pays: full monthly cost for rentals, price for sales.
 * - Duplicates: only the best listing (highest quality score) of each dedupe group is returned.
 */
import type { Feature, Preferences, Sort } from '@estate/shared';

export const FEATURE_COLUMNS: Record<Feature, string> = {
  balcony: 'has_balcony',
  lift: 'has_lift',
  parking: 'has_parking',
  furnished: 'is_furnished',
  pets_allowed: 'pets_allowed',
  students_welcome: 'students_welcome',
  air_conditioning: 'has_air_conditioning',
  garden: 'has_garden',
};

/** What the user pays: full monthly cost when renting, price when buying. */
export const PRICE_EXPR = "IF(l.transaction = 'RENT', l.total_monthly_pln, l.price_pln)";

export interface BuiltQuery {
  where: string;
  params: unknown[];
  select: string; // extra computed columns
  selectParams: unknown[];
  orderBy: string;
}

/** Values the server resolved from data before building the query. */
export interface QueryContext {
  /** priceLevel "low" resolved to a cap (see resolveLowPriceCap). */
  lowPriceCap?: number | null;
}

export function buildListingsQuery(p: Preferences, sort: Sort = 'relevance', ctx: QueryContext = {}): BuiltQuery {
  const where: string[] = ['l.transaction = ?'];
  const params: unknown[] = [p.transaction];
  const select: string[] = [];
  const selectParams: unknown[] = [];

  if (p.propertyType) {
    where.push('l.property_type = ?');
    params.push(p.propertyType);
  }
  if (p.city) {
    // utf8mb4_0900_ai_ci: "krakow" = "Kraków"
    where.push('l.city = ?');
    params.push(p.city);
  }
  if (p.budgetMax !== undefined) {
    where.push(`${PRICE_EXPR} <= ?`);
    params.push(p.budgetMax);
  }
  if (p.priceLevel === 'low' && ctx.lowPriceCap) {
    // Rent: cheapest third by full monthly cost. Sale: cheapest third by price per m², so size does not decide "cheap".
    where.push(p.transaction === 'RENT' ? `${PRICE_EXPR} <= ?` : 'l.price_per_m2 <= ?');
    params.push(ctx.lowPriceCap);
  }
  if (p.areaMin !== undefined) {
    where.push('l.area_m2 >= ?');
    params.push(p.areaMin);
  }
  if (p.areaMax !== undefined) {
    where.push('l.area_m2 <= ?');
    params.push(p.areaMax);
  }
  if (p.roomsMin !== undefined) {
    where.push('l.rooms >= ?');
    params.push(p.roomsMin);
  }
  // Must-have = known to have it. Unknown (NULL) does not pass a hard filter; it may still rank via nice-to-have.
  for (const f of p.mustHave) where.push(`l.${FEATURE_COLUMNS[f]} = 1`);

  const near = p.near?.lat !== undefined && p.near?.lng !== undefined ? p.near : undefined;
  if (near) {
    // Approximate locations (radius > 0) have no meaningful distance: excluded from "near" searches.
    const dist = 'ST_Distance_Sphere(POINT(l.lng, l.lat), POINT(?, ?)) / 1000';
    select.push(`IF(l.location_exact, ${dist}, NULL) AS distance_km`);
    selectParams.push(near.lng, near.lat);
    where.push(`l.location_exact = 1 AND ${dist} <= ?`);
    params.push(near.lng, near.lat, near.maxKm);
  } else {
    select.push('NULL AS distance_km');
  }

  if (p.text) {
    select.push('MATCH(l.title, l.description_clean, l.district, l.street) AGAINST (?) AS text_score');
    selectParams.push(p.text);
    where.push('MATCH(l.title, l.description_clean, l.district, l.street) AGAINST (?)');
    params.push(p.text);
  } else {
    select.push('0 AS text_score');
  }

  // Soft signals: never filter, only rank. Each matched nice-to-have counts 1, neighbourhood tag 0.5 (unverified), condition 1.
  const soft: string[] = [];
  for (const f of p.niceToHave) soft.push(`(l.${FEATURE_COLUMNS[f]} <=> 1)`);
  for (const t of p.neighbourhood) {
    soft.push('0.5 * COALESCE(JSON_CONTAINS(l.neighbourhood_tags, JSON_QUOTE(?)), 0)');
    selectParams.push(t);
  }
  if (p.preferGoodCondition) soft.push("(l.`condition` IN ('new', 'good'))");
  select.push(`${soft.length ? soft.join(' + ') : '0'} AS soft_score`);

  // One listing per duplicate group: drop it if a better (or equally good, lower id) member exists.
  where.push(`NOT EXISTS (
    SELECT 1 FROM listings d
    WHERE d.dedupe_group_id = l.dedupe_group_id AND d.id <> l.id
      AND (d.quality_score > l.quality_score OR (d.quality_score = l.quality_score AND d.id < l.id)))`);

  return { where: where.join(' AND '), params, select: select.join(', '), selectParams, orderBy: orderBy(sort, !!p.text, !!near) };
}

function orderBy(sort: Sort, hasText: boolean, hasNear: boolean): string {
  const nullsLast = (expr: string, dir: 'ASC' | 'DESC') => `${expr} IS NULL, ${expr} ${dir}`;
  switch (sort) {
    case 'price_asc':
      return `${nullsLast(PRICE_EXPR, 'ASC')}, l.id`;
    case 'price_desc':
      return `${nullsLast(PRICE_EXPR, 'DESC')}, l.id`;
    case 'area_desc':
      return `${nullsLast('l.area_m2', 'DESC')}, l.id`;
    case 'newest':
      return `${nullsLast('l.source_created_at', 'DESC')}, l.id`;
    case 'relevance':
      // Soft preferences first, then text match, distance and data quality (complete listings are easier to judge).
      return ['soft_score DESC', hasText ? 'text_score DESC' : null, hasNear ? 'distance_km ASC' : null, 'l.quality_score DESC', 'l.id']
        .filter(Boolean)
        .join(', ');
  }
}
