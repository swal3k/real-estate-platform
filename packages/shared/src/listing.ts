import { z } from 'zod';

export const Transaction = z.enum(['RENT', 'SELL']);
export const PropertyType = z.enum(['FLAT', 'ROOM']);

/** Boolean features we expose as filters. Portal fields fill them first; AI only fills gaps (see provenance). */
export const FEATURES = [
  'balcony',
  'lift',
  'parking',
  'furnished',
  'pets_allowed',
  'students_welcome',
  'air_conditioning',
  'garden',
] as const;
export const Feature = z.enum(FEATURES);
export type Feature = z.infer<typeof Feature>;

/** Where a value came from: shown on the offer page so users can see which values are trustworthy. */
export const Provenance = z.enum(['portal', 'description', 'ai', 'derived']);
export type Provenance = z.infer<typeof Provenance>;

/**
 * A listing after deterministic extraction (before AI enrichment).
 * `null` always means "unknown", never "zero".
 */
export const ExtractedListing = z.object({
  source: z.literal('otodom'),
  sourceId: z.string(),
  url: z.string().url(),
  title: z.string(),
  descriptionClean: z.string(),
  images: z.array(z.string().url()),
  transaction: Transaction,
  propertyType: PropertyType,
  pricePln: z.number().positive().nullable(),
  adminFeePln: z.number().nonnegative().nullable(),
  depositPln: z.number().nonnegative().nullable(),
  areaM2: z.number().positive().nullable(),
  rooms: z.number().int().positive().nullable(),
  floor: z.number().int().nullable(),
  totalFloors: z.number().int().positive().nullable(),
  buildYear: z.number().int().nullable(),
  market: z.enum(['PRIMARY', 'SECONDARY']).nullable(),
  features: z.record(Feature, z.boolean().nullable()),
  city: z.string().nullable(),
  district: z.string().nullable(),
  street: z.string().nullable(),
  lat: z.number().nullable(),
  lng: z.number().nullable(),
  locationExact: z.boolean(),
  isCrossListed: z.boolean(),
  advertiserType: z.string().nullable(),
  createdAt: z.string().nullable(),
  provenance: z.record(z.string(), Provenance),
});
export type ExtractedListing = z.infer<typeof ExtractedListing>;

export const QUALITY_FLAGS = [
  'price_out_of_range',
  'area_out_of_range',
  'room_area_looks_like_flat_area',
  'reclassified_room_as_flat',
  'admin_fee_equals_or_exceeds_price',
  'admin_fee_high',
  'admin_fee_unknown',
  'admin_fee_is_utilities',
  'location_approximate',
  'short_description',
] as const;
export const QualityFlag = z.enum(QUALITY_FLAGS);
export type QualityFlag = z.infer<typeof QualityFlag>;

export const Condition = z.enum(['new', 'good', 'to_renovate']);
export const NEIGHBOURHOOD_TAGS = ['quiet', 'green', 'good_transport', 'shops_nearby', 'nightlife', 'near_university'] as const;
export const NeighbourhoodTag = z.enum(NEIGHBOURHOOD_TAGS);
export type NeighbourhoodTag = z.infer<typeof NeighbourhoodTag>;

/** After normalize (+ optional AI enrichment). This is what gets loaded into MySQL. */
export const NormalizedListing = ExtractedListing.extend({
  totalMonthlyPln: z.number().int().positive().nullable(),
  pricePerM2: z.number().int().positive().nullable(),
  utilitiesIncluded: z.boolean().nullable(),
  utilitiesPln: z.number().int().nonnegative().nullable(),
  qualityScore: z.number().int().min(0).max(100),
  qualityFlags: z.array(QualityFlag),
  // Filled by the enrich stage; null when it has not run.
  summary: z.string().nullable(),
  condition: Condition.nullable(),
  neighbourhoodTags: z.array(NeighbourhoodTag).nullable(),
  descriptionConflicts: z.array(z.string()).nullable(),
  dedupeGroupId: z.number().int().nullable(),
});
export type NormalizedListing = z.infer<typeof NormalizedListing>;
