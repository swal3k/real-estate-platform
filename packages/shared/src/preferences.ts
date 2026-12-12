import { z } from 'zod';
import { Feature, NeighbourhoodTag, PropertyType, Transaction } from './listing.js';

/**
 * One schema for "what the user wants". Produced by the chat (LLM or fallback parser), by onboarding,
 * and by editing filter chips; consumed by search and recommendations.
 * Vague words are resolved against data on the server (e.g. priceLevel "low" → 33rd percentile).
 */
export const Preferences = z.object({
  transaction: Transaction.default('RENT'),
  propertyType: PropertyType.optional(),
  city: z.string().min(1).optional(),
  near: z
    .object({ label: z.string(), lat: z.number().optional(), lng: z.number().optional(), maxKm: z.number().positive().default(3) })
    .optional(),
  budgetMax: z.number().int().positive().optional(),
  priceLevel: z.literal('low').optional(),
  areaMin: z.number().positive().optional(),
  areaMax: z.number().positive().optional(),
  roomsMin: z.number().int().positive().optional(),
  mustHave: z.array(Feature).default([]),
  niceToHave: z.array(Feature).default([]),
  neighbourhood: z.array(NeighbourhoodTag).default([]),
  /** "nice", "ładne": rank listings described as new or in good condition higher (soft, never filters). */
  preferGoodCondition: z.boolean().default(false),
  text: z.string().optional(),
});
export type Preferences = z.infer<typeof Preferences>;

export const SORTS = ['relevance', 'price_asc', 'price_desc', 'area_desc', 'newest'] as const;
export const Sort = z.enum(SORTS);
export type Sort = z.infer<typeof Sort>;

const csv = <T extends z.ZodTypeAny>(item: T) => z.preprocess((v) => (typeof v === 'string' ? (v ? v.split(',') : []) : v), z.array(item));
const num = z.coerce.number().positive();

/**
 * GET /api/listings query string. Flat and URL-friendly so a search is shareable/bookmarkable;
 * converted to Preferences on the server.
 */
export const ListingsQuery = z.object({
  transaction: Transaction.default('RENT'),
  type: PropertyType.optional(),
  city: z.string().min(1).optional(),
  budgetMax: z.coerce.number().int().positive().optional(),
  priceLevel: z.literal('low').optional(),
  areaMin: num.optional(),
  areaMax: num.optional(),
  roomsMin: z.coerce.number().int().positive().optional(),
  must: csv(Feature).default([]),
  nice: csv(Feature).default([]),
  tags: csv(NeighbourhoodTag).default([]),
  cond: z.literal('good').optional(),
  nearLabel: z.string().optional(),
  nearLat: z.coerce.number().optional(),
  nearLng: z.coerce.number().optional(),
  nearKm: num.optional(),
  q: z.string().trim().max(200).optional(),
  sort: Sort.default('relevance'),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(48).default(12),
});
export type ListingsQuery = z.infer<typeof ListingsQuery>;

export function queryToPreferences(q: ListingsQuery): Preferences {
  return Preferences.parse({
    transaction: q.transaction,
    propertyType: q.type,
    city: q.city,
    budgetMax: q.budgetMax,
    priceLevel: q.priceLevel,
    areaMin: q.areaMin,
    areaMax: q.areaMax,
    roomsMin: q.roomsMin,
    mustHave: q.must,
    niceToHave: q.nice,
    neighbourhood: q.tags,
    preferGoodCondition: q.cond === 'good',
    near:
      q.nearLabel || q.nearLat !== undefined
        ? { label: q.nearLabel ?? 'pin', lat: q.nearLat, lng: q.nearLng, maxKm: q.nearKm ?? 3 }
        : undefined,
    text: q.q || undefined,
  });
}

/** Inverse of queryToPreferences: the URL params for a set of preferences (defaults omitted). */
export function preferencesToParams(p: Preferences): Record<string, string> {
  const out: Record<string, string> = {};
  const set = (k: string, v: string | number | undefined | null) => {
    if (v !== undefined && v !== null && v !== '') out[k] = String(v);
  };
  if (p.transaction !== 'RENT') set('transaction', p.transaction);
  set('type', p.propertyType);
  set('city', p.city);
  set('budgetMax', p.budgetMax);
  set('priceLevel', p.priceLevel);
  set('areaMin', p.areaMin);
  set('areaMax', p.areaMax);
  set('roomsMin', p.roomsMin);
  set('must', p.mustHave.join(','));
  set('nice', p.niceToHave.join(','));
  set('tags', p.neighbourhood.join(','));
  if (p.preferGoodCondition) set('cond', 'good');
  if (p.near) {
    set('nearLabel', p.near.label);
    set('nearLat', p.near.lat);
    set('nearLng', p.near.lng);
    if (p.near.maxKm !== 3) set('nearKm', p.near.maxKm);
  }
  set('q', p.text);
  return out;
}

/** What the server did to vague or over-strict preferences, so the UI can show it to the user. */
export interface SearchResolution {
  /** "cheap" resolved to this cap: full monthly cost (rent) or price per m² (sale), cheapest third of comparable offers. */
  lowPriceCap: number | null;
  lowPriceMetric: 'monthly' | 'per_m2' | null;
  /** Filters loosened because nothing matched, in plain words. Empty when the exact search had results. */
  relaxed: string[];
  /**
   * Only when nothing matched even after loosening: what one dropped condition would give.
   * `patch` is applied to the URL params (null removes a param). Sorted by count, best first; only counts > 0.
   */
  suggestions: Suggestion[];
}

export interface Suggestion {
  label: string;
  count: number;
  patch: Record<string, string | null>;
}

export interface Clarification {
  question: string;
  options: { label: string; params: Record<string, string> }[];
}

/** POST /api/recommendations: the saved profile in, best offers out, each with why it was picked. */
export interface Recommendation extends ListingSummary {
  reasons: string[];
}
export interface RecommendationsResponse {
  items: Recommendation[];
  total: number;
  resolution: SearchResolution;
}

/** POST /api/interpret response. */
export interface Interpretation {
  preferences: Preferences;
  clarify: Clarification | null;
  /** How vague words were read, e.g. "“cheap” = cheapest third of flats in Kraków". */
  notes: string[];
  source: 'ai' | 'rules';
  eventId: number | null;
}

/** Card-level data for the results list. */
export interface ListingSummary {
  id: number;
  title: string;
  transaction: 'RENT' | 'SELL';
  propertyType: 'FLAT' | 'ROOM';
  pricePln: number | null;
  adminFeePln: number | null;
  utilitiesIncluded: boolean | null;
  utilitiesPln: number | null;
  totalMonthlyPln: number | null;
  pricePerM2: number | null;
  areaM2: number | null;
  rooms: number | null;
  floor: number | null;
  city: string | null;
  district: string | null;
  street: string | null;
  image: string | null;
  locationExact: boolean;
  distanceKm: number | null;
  features: Partial<Record<z.infer<typeof Feature>, boolean | null>>;
  summary: string | null;
  condition: 'new' | 'good' | 'to_renovate' | null;
  neighbourhoodTags: string[] | null;
  qualityFlags: string[];
  duplicates: number; // other listings of the same unit
  isCrossListed: boolean;
}

export interface ListingsResponse {
  items: ListingSummary[];
  total: number;
  page: number;
  pageSize: number;
  preferences: Preferences;
  resolution: SearchResolution;
}

export interface ListingDetail extends ListingSummary {
  url: string;
  descriptionClean: string;
  images: string[];
  depositPln: number | null;
  totalFloors: number | null;
  buildYear: number | null;
  market: 'PRIMARY' | 'SECONDARY' | null;
  descriptionConflicts: string[] | null;
  qualityScore: number;
  provenance: Record<string, string>;
  lat: number | null;
  lng: number | null;
  advertiserType: string | null;
  sourceCreatedAt: string | null;
  duplicateListings: { id: number; url: string; pricePln: number | null }[];
}
