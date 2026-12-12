import type { Feature, ListingSummary } from '@estate/shared';

const grouped = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });
const NBSP = '\u00a0';

/** 3850 -> "3 850 zł" (Polish grouping, no-break space so it never wraps). */
export function pln(v: number | null | undefined): string {
  if (v === null || v === undefined) return '—';
  return `${grouped.format(v).replace(/,/g, NBSP)}${NBSP}zł`;
}

/** 1284 -> "1 284" (Polish grouping with a no-break space). */
export function count(v: number): string {
  return grouped.format(v).replace(/,/g, NBSP);
}

export function area(v: number | null): string | null {
  if (v === null) return null;
  return `${Number.isInteger(v) ? v : v.toFixed(1)}${NBSP}m²`;
}

export function floorLabel(floor: number | null, total: number | null = null): string | null {
  if (floor === null) return null;
  const f = floor === 0 ? 'Ground floor' : floor < 0 ? 'Basement' : `Floor ${floor}`;
  return total ? `${f} of ${total}` : f;
}

export function roomsLabel(l: Pick<ListingSummary, 'propertyType' | 'rooms'>): string | null {
  if (l.propertyType === 'ROOM') return 'Room in shared flat';
  if (l.rooms === null) return null;
  return l.rooms === 1 ? 'Studio / 1 room' : `${l.rooms} rooms`;
}

/** What the user pays, headline number for a listing. */
export function headlinePrice(l: ListingSummary): number | null {
  return l.transaction === 'RENT' ? l.totalMonthlyPln : l.pricePln;
}

export const FEATURE_LABELS: Record<Feature, string> = {
  balcony: 'Balcony',
  lift: 'Lift',
  parking: 'Parking',
  furnished: 'Furnished',
  pets_allowed: 'Pets allowed',
  students_welcome: 'Students welcome',
  air_conditioning: 'Air conditioning',
  garden: 'Garden',
};

export const PROVENANCE_LABELS: Record<string, string> = {
  portal: 'Set by advertiser',
  description: 'From description',
  ai: 'Read from description by AI',
  derived: 'Calculated by us',
};

/** Data-quality flags, written for the person renting, not for us. */
export const FLAG_TEXT: Record<string, string> = {
  admin_fee_unknown: 'The advertiser did not state the admin fee (czynsz). The real monthly cost may be higher.',
  admin_fee_equals_or_exceeds_price:
    'The admin fee was the same as the rent, which looks like a typing error, so we left it out. Ask the advertiser.',
  admin_fee_high: 'The admin fee is more than half of the rent. It may include utilities; worth confirming.',
  admin_fee_is_utilities: 'The amount entered as the admin fee is the utilities charge described in the text, so we count it once.',
  location_approximate: 'Only the area is known, not the exact address. Distances are not shown for this offer.',
  reclassified_room_as_flat: 'Listed as a room, but the size and price match a whole flat, so we show it as a flat.',
  room_area_looks_like_flat_area: 'The stated size looked like the whole flat, not the room, so we hid it.',
  price_out_of_range: 'The price looked implausible, so we hid it.',
  area_out_of_range: 'The size looked implausible, so we hid it.',
  short_description: 'Very short description.',
};

export const CONDITION_LABELS: Record<string, string> = {
  new: 'New or newly finished',
  good: 'Good, ready to move in',
  to_renovate: 'Needs renovation',
};

export const TAG_LABELS: Record<string, string> = {
  quiet: 'Quiet',
  green: 'Green areas nearby',
  good_transport: 'Good public transport',
  shops_nearby: 'Shops nearby',
  nightlife: 'Nightlife',
  near_university: 'Near a university',
};
