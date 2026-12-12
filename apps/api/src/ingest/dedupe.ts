/**
 * Stage 4 - dedupe.
 *
 * The same flat is often posted several times (owner + agencies, or re-posted). We group listings that
 * describe the same unit with a cheap heuristic; the list shows the best listing of each group and the
 * offer page shows "listed N times".
 *
 * Two steps, learned from the data:
 *  1. Candidate: same transaction, property type, city and district; area within ±1 m²; price within ±3%;
 *     same rooms count and floor when both are known.
 *  2. Evidence, because similar numbers alone are not enough: rooms have standard prices and sizes
 *     (two 10 m2 rooms for 1 550 zl, 10 km apart), and developers sell identical units in one building.
 *     We require a shared photo, or two exact locations less than 150 m apart.
 */
import type { NormalizedListing } from '@estate/shared';

const AREA_TOLERANCE_M2 = 1;
const PRICE_TOLERANCE = 0.03;
const SAME_PLACE_M = 150;

/** otodom image URLs embed a signed token whose payload names the stored file: equal payload = same photo. */
export function imageKey(url: string): string {
  return url.split('/files/')[1]?.split('.')[1] ?? url;
}

export function distanceM(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const rad = (x: number) => (x * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * 6_371_000 * Math.asin(Math.sqrt(h));
}

export function isCandidate(a: NormalizedListing, b: NormalizedListing): boolean {
  if (a.transaction !== b.transaction || a.propertyType !== b.propertyType || a.city !== b.city) return false;
  if (a.district && b.district && a.district !== b.district) return false;
  if (a.areaM2 === null || b.areaM2 === null || a.pricePln === null || b.pricePln === null) return false;
  if (Math.abs(a.areaM2 - b.areaM2) > AREA_TOLERANCE_M2) return false;
  if (Math.abs(a.pricePln - b.pricePln) / Math.max(a.pricePln, b.pricePln) > PRICE_TOLERANCE) return false;
  if (a.rooms !== null && b.rooms !== null && a.rooms !== b.rooms) return false;
  if (a.floor !== null && b.floor !== null && a.floor !== b.floor) return false;
  return true;
}

export function isSameUnit(a: NormalizedListing, b: NormalizedListing): boolean {
  if (!isCandidate(a, b)) return false;
  const photos = new Set(a.images.map(imageKey));
  if (b.images.some((u) => photos.has(imageKey(u)))) return true;
  return (
    a.locationExact &&
    b.locationExact &&
    a.lat !== null &&
    a.lng !== null &&
    b.lat !== null &&
    b.lng !== null &&
    distanceM({ lat: a.lat, lng: a.lng }, { lat: b.lat, lng: b.lng }) < SAME_PLACE_M
  );
}

/**
 * Returns a copy of the listings with `dedupeGroupId` set for listings that have duplicates.
 * The group id is the smallest numeric source id in the group (stable across runs). Singletons keep null.
 */
export function dedupe(listings: NormalizedListing[]): NormalizedListing[] {
  const parent = listings.map((_, i) => i);
  const find = (i: number): number => (parent[i] === i ? i : (parent[i] = find(parent[i]!)));

  for (let i = 0; i < listings.length; i++) {
    for (let j = i + 1; j < listings.length; j++) {
      if (isSameUnit(listings[i]!, listings[j]!)) parent[find(i)] = find(j);
    }
  }

  const groups = new Map<number, number[]>();
  listings.forEach((_, i) => groups.set(find(i), [...(groups.get(find(i)) ?? []), i]));

  const out = listings.map((l) => ({ ...l, dedupeGroupId: null as number | null }));
  for (const members of groups.values()) {
    if (members.length < 2) continue;
    const groupId = Math.min(...members.map((i) => Number(listings[i]!.sourceId)));
    for (const i of members) out[i]!.dedupeGroupId = groupId;
  }
  return out;
}
