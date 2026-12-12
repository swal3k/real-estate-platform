/**
 * Stage 3 — normalize.
 *
 * Sanity checks that turn implausible values into "unknown" (null + flag) instead of letting them
 * pollute filters and sorting, plus derived fields (full monthly cost, price per m², quality score).
 * Thresholds come from looking at the fetched data, see REASONING.md.
 */
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { ExtractedListing, NormalizedListing, type QualityFlag } from '@estate/shared';
import { EXTRACTED_FILE } from './extract.js';

export const NORMALIZED_FILE = fileURLToPath(new URL('../../../../data/normalized.jsonl', import.meta.url));

/** Plausible ranges. Outside -> value becomes null and the listing is flagged. */
export const RANGES = {
  rentRoom: [300, 4_000],
  rentFlat: [800, 30_000],
  sellPricePerM2: [4_000, 60_000],
  areaRoom: [4, 40],
  areaFlat: [10, 400],
} as const;

/**
 * Otodom's "room" category also contains whole flats. A "room" that is both big and expensive
 * is a flat for our users (a student filtering rooms should not see a 7 000 zł apartment).
 */
const ROOM_AS_FLAT = { minArea: 35, minPrice: 3_000 };
const SHORT_DESCRIPTION = 200;

const inRange = (v: number, [lo, hi]: readonly [number, number]) => v >= lo && v <= hi;

export function normalizeListing(l: ExtractedListing): NormalizedListing {
  const flags: QualityFlag[] = [];
  const provenance = { ...l.provenance };
  let { propertyType, pricePln, areaM2, adminFeePln } = l;

  if (propertyType === 'ROOM' && (areaM2 ?? 0) >= ROOM_AS_FLAT.minArea && (pricePln ?? 0) >= ROOM_AS_FLAT.minPrice) {
    propertyType = 'FLAT';
    provenance.propertyType = 'derived';
    flags.push('reclassified_room_as_flat');
  }

  if (areaM2 !== null) {
    const range = propertyType === 'ROOM' ? RANGES.areaRoom : RANGES.areaFlat;
    if (!inRange(areaM2, range)) {
      flags.push(propertyType === 'ROOM' && areaM2 > range[1] ? 'room_area_looks_like_flat_area' : 'area_out_of_range');
      areaM2 = null;
      delete provenance.areaM2;
    }
  }

  if (pricePln !== null) {
    const ok =
      l.transaction === 'RENT'
        ? inRange(pricePln, propertyType === 'ROOM' ? RANGES.rentRoom : RANGES.rentFlat)
        : areaM2 === null || inRange(pricePln / areaM2, RANGES.sellPricePerM2);
    if (!ok) {
      flags.push('price_out_of_range');
      pricePln = null;
      delete provenance.pricePln;
    }
  }

  if (l.transaction === 'RENT') {
    if (adminFeePln !== null && pricePln !== null && adminFeePln >= pricePln) {
      // e.g. rent 2 700 + admin fee 2 700: the advertiser typed the rent into both fields.
      flags.push('admin_fee_equals_or_exceeds_price');
      adminFeePln = null;
      delete provenance.adminFeePln;
    } else if (adminFeePln !== null && pricePln !== null && adminFeePln > pricePln * 0.5) {
      flags.push('admin_fee_high');
    }
    if (adminFeePln === null) flags.push('admin_fee_unknown');
  }

  if (!l.locationExact) flags.push('location_approximate');
  if (l.descriptionClean.length < SHORT_DESCRIPTION) flags.push('short_description');

  // Full monthly cost: what a renter actually pays. Unknown utilities are added later by enrich, never guessed.
  const totalMonthlyPln = l.transaction === 'RENT' && pricePln !== null ? Math.round(pricePln + (adminFeePln ?? 0)) : null;
  if (totalMonthlyPln !== null) provenance.totalMonthlyPln = 'derived';
  const pricePerM2 = pricePln !== null && areaM2 !== null ? Math.round(pricePln / areaM2) : null;
  if (pricePerM2 !== null) provenance.pricePerM2 = 'derived';

  const base = { ...l, propertyType, pricePln, areaM2, adminFeePln, provenance };
  return NormalizedListing.parse({
    ...base,
    totalMonthlyPln,
    pricePerM2,
    utilitiesIncluded: null,
    utilitiesPln: null,
    qualityScore: qualityScore(base),
    qualityFlags: flags,
    summary: null,
    condition: null,
    neighbourhoodTags: null,
    descriptionConflicts: null,
    dedupeGroupId: null,
  });
}

/**
 * 0–100: how much a user can trust and compare this listing. Weighted completeness of the fields
 * that drive decisions; fields that do not apply (rooms count for a room, admin fee for a sale) are skipped.
 */
export function qualityScore(l: ExtractedListing): number {
  const checks: [weight: number, ok: boolean, applies?: boolean][] = [
    [20, l.pricePln !== null],
    [15, l.areaM2 !== null],
    [15, l.locationExact],
    [10, l.adminFeePln !== null, l.transaction === 'RENT'],
    [10, l.rooms !== null, l.propertyType === 'FLAT'],
    [10, l.descriptionClean.length >= 300],
    [5, l.floor !== null, l.propertyType === 'FLAT'],
    [5, l.buildYear !== null],
    [5, l.district !== null],
    [5, l.images.length >= 3],
  ];
  const applicable = checks.filter(([, , applies]) => applies !== false);
  const total = applicable.reduce((s, [w]) => s + w, 0);
  const got = applicable.reduce((s, [w, ok]) => s + (ok ? w : 0), 0);
  return Math.round((got / total) * 100);
}

async function main() {
  const lines = (await readFile(EXTRACTED_FILE, 'utf8')).trim().split('\n');
  const out = lines.map((line) => normalizeListing(ExtractedListing.parse(JSON.parse(line))));
  await writeFile(NORMALIZED_FILE, out.map((l) => JSON.stringify(l)).join('\n') + '\n');
  const flagCounts: Record<string, number> = {};
  for (const l of out) for (const f of l.qualityFlags) flagCounts[f] = (flagCounts[f] ?? 0) + 1;
  console.log(`normalized ${out.length} listings → data/normalized.jsonl`);
  console.log('flags:', flagCounts);
}

if (import.meta.url === `file://${process.argv[1]}`) main();
