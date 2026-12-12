/**
 * Row shapes returned by mysql2 for our queries. mysql2 returns DECIMAL as string, BOOLEAN as 0/1,
 * and JSON columns already parsed; the repository maps these to the shared API types.
 */
import type { RowDataPacket } from 'mysql2/promise';

type Decimal = string | number;

export interface ListingRow extends RowDataPacket {
  id: number;
  source: string;
  url: string;
  title: string;
  description_clean: string;
  summary: string | null;
  images: string[] | string;
  transaction: 'RENT' | 'SELL';
  property_type: 'FLAT' | 'ROOM';
  price_pln: number | null;
  admin_fee_pln: number | null;
  utilities_included: number | null;
  utilities_pln: number | null;
  total_monthly_pln: number | null;
  deposit_pln: number | null;
  price_per_m2: number | null;
  area_m2: Decimal | null;
  rooms: number | null;
  floor: number | null;
  total_floors: number | null;
  build_year: number | null;
  market: 'PRIMARY' | 'SECONDARY' | null;
  condition: 'new' | 'good' | 'to_renovate' | null;
  neighbourhood_tags: string[] | string | null;
  city: string | null;
  district: string | null;
  street: string | null;
  lat: Decimal | null;
  lng: Decimal | null;
  location_exact: number;
  advertiser_type: string | null;
  is_cross_listed: number;
  quality_score: number | null;
  quality_flags: string[] | string | null;
  description_conflicts: string[] | string | null;
  dedupe_group_id: number | null;
  provenance: Record<string, string> | string;
  source_created_at: string | null;
  /** Computed by the search query: km from the "near" point, null without one. */
  distance_km: Decimal | null;
  /** Computed: other listings in the same duplicate group. */
  duplicates: number;
}

export interface DuplicateRow extends RowDataPacket {
  id: number;
  url: string;
  price_pln: number | null;
}

export interface CountRow extends RowDataPacket {
  n: number;
}

export interface ValueRow extends RowDataPacket {
  v: Decimal;
}
