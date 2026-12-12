/**
 * "Why this offer?" lines for recommendations, built only from known listing data. Pure (unit-tested).
 * Ordered by what the profile weighs most: place, money, must-haves, then nice-to-haves. At most three.
 */
import type { Feature, ListingSummary, Preferences, SearchResolution } from '@estate/shared';

const FEATURE_WORDS: Record<Feature, string> = {
  balcony: 'balcony',
  lift: 'lift',
  parking: 'parking',
  furnished: 'furnished',
  pets_allowed: 'pets allowed',
  students_welcome: 'students welcome',
  air_conditioning: 'air conditioning',
  garden: 'garden',
};
const TAG_WORDS: Record<string, string> = {
  quiet: 'quiet',
  green: 'green areas',
  good_transport: 'good transport',
  shops_nearby: 'shops nearby',
  nightlife: 'nightlife',
  near_university: 'a university nearby',
};

// pl-PL groups thousands with a (narrow) no-break space; reasons use plain spaces.
const zl = (n: number) =>
  `${Math.round(n)
    .toLocaleString('pl-PL')
    .replace(/\u202f|\u00a0/g, ' ')} zł`;
const list = (xs: string[]) => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}` : xs[0]!);

export function reasonsFor(l: ListingSummary, p: Preferences, r: SearchResolution): string[] {
  const out: string[] = [];
  const rent = l.transaction === 'RENT';
  const price = rent ? l.totalMonthlyPln : l.pricePln;

  if (p.near && l.distanceKm !== null) out.push(`${l.distanceKm} km from ${p.near.label.split(',')[0]}`);

  // "In total" only when nothing is left unknown; otherwise say what is known, so a reason never hides missing fees.
  const fullyKnown =
    l.adminFeePln !== null &&
    (l.utilitiesIncluded === true || l.utilitiesPln !== null || l.qualityFlags.includes('admin_fee_is_utilities'));
  if (price !== null && p.budgetMax !== undefined && price <= p.budgetMax) {
    out.push(
      !rent
        ? `${zl(price)}, within your ${zl(p.budgetMax)}`
        : fullyKnown
          ? `${zl(price)} a month in total, within your ${zl(p.budgetMax)}`
          : `Rent ${zl(price)}; fees not stated, so it may go over your ${zl(p.budgetMax)}`,
    );
  } else if (p.priceLevel === 'low' && r.lowPriceCap !== null) {
    out.push(
      rent
        ? `Among the cheapest third${p.city ? ` in ${p.city}` : ''} by full monthly cost`
        : `Among the cheapest third${p.city ? ` in ${p.city}` : ''} by price per m²`,
    );
  }

  const must = p.mustHave.filter((f) => l.features[f] === true);
  if (must.length) out.push(`Has what you require: ${list(must.map((f) => FEATURE_WORDS[f]))}`);

  const nice = p.niceToHave.filter((f) => l.features[f] === true);
  if (nice.length) out.push(`Also ${list(nice.map((f) => FEATURE_WORDS[f]))}`);

  if (p.preferGoodCondition && (l.condition === 'new' || l.condition === 'good')) {
    out.push(l.condition === 'new' ? 'Described as new or newly finished' : 'Described as in good condition');
  }
  const tags = p.neighbourhood.filter((t) => l.neighbourhoodTags?.includes(t));
  if (tags.length) out.push(`The advertiser mentions ${list(tags.map((t) => TAG_WORDS[t] ?? t))}`);

  // A fully known monthly cost is listed as a reason on its own.
  if (rent && fullyKnown) {
    out.push('Full monthly cost is known, utilities included');
  }
  return out.slice(0, 3);
}
