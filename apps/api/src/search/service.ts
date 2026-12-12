/**
 * Search with two pieces of judgement on top of the SQL:
 *  1. Vague price words are resolved against the data: "cheap" = cheapest third (33rd percentile) of comparable
 *     offers — same transaction, type and city — by full monthly cost (rent) or price per m² (sale).
 *  2. On zero results, soft filters are loosened one step at a time in a fixed order, and every step is
 *     reported to the user. Must-have features are never loosened.
 *  If loosening finds nothing either, the response carries suggestions (see suggest.ts).
 */
import type { Pool } from 'mysql2/promise';
import type { Preferences, SearchResolution, Sort } from '@estate/shared';
import { geocode } from '../geo/geocode.js';
import type { ValueRow } from '../db/rows.js';
import { searchListings } from './repository.js';
import { dropOneCandidates } from './suggest.js';

// No-break spaces: an amount never wraps between digits and "zł".
const fmt = (n: number) => `${Math.round(n).toLocaleString('pl-PL').replace(/\s/g, '\u00a0')}\u00a0zł`;

export function percentile(sorted: number[], p: number): number | null {
  if (!sorted.length) return null;
  const idx = Math.min(sorted.length - 1, Math.max(0, Math.ceil(p * sorted.length) - 1));
  return sorted[idx]!;
}

export async function resolveLowPriceCap(pool: Pool, p: Preferences): Promise<number | null> {
  if (p.priceLevel !== 'low') return null;
  const metric = p.transaction === 'RENT' ? 'total_monthly_pln' : 'price_per_m2';
  const where = ['transaction = ?', `${metric} IS NOT NULL`];
  const params: unknown[] = [p.transaction];
  if (p.propertyType) {
    where.push('property_type = ?');
    params.push(p.propertyType);
  }
  if (p.city) {
    where.push('city = ?');
    params.push(p.city);
  }
  const [rows] = await pool.query<ValueRow[]>(`SELECT ${metric} AS v FROM listings WHERE ${where.join(' AND ')} ORDER BY v`, params);
  return percentile(
    rows.map((r) => Number(r.v)),
    1 / 3,
  );
}

interface Step {
  applies: (p: Preferences, cap: number | null) => boolean;
  apply: (p: Preferences, cap: number | null) => { p: Preferences; cap: number | null; said: string };
}

/** Loosening order: the cheapest compromise first. Exported for tests. */
export const RELAX_STEPS: Step[] = [
  {
    // Full-text is a hard filter with no Polish stemming; a word nobody used should not empty the page.
    applies: (p) => !!p.text,
    apply: (p, cap) => ({ p: { ...p, text: undefined }, cap, said: `Ignored the words “${p.text}”: no listing that fits uses them` }),
  },
  {
    applies: (p) => p.near?.lat !== undefined,
    apply: (p, cap) => {
      const km = Math.round(p.near!.maxKm * 1.5 * 10) / 10;
      return {
        p: { ...p, near: { ...p.near!, maxKm: km } },
        cap,
        said: `Searched up to ${km} km from ${p.near!.label} instead of ${p.near!.maxKm} km`,
      };
    },
  },
  {
    applies: (p, cap) => p.budgetMax !== undefined || (p.priceLevel === 'low' && cap !== null),
    apply: (p, cap) => {
      if (p.budgetMax !== undefined) {
        const b = Math.round(p.budgetMax * 1.1);
        return { p: { ...p, budgetMax: b }, cap, said: `Raised the budget by 10% to ${fmt(b)}` };
      }
      const c = Math.round(cap! * 1.1);
      const unit = p.transaction === 'RENT' ? ' a month' : ' per m²';
      return { p, cap: c, said: `Counted as cheap up to ${fmt(c)}${unit} (10% above the cheapest third)` };
    },
  },
  {
    applies: (p) => p.areaMin !== undefined || p.areaMax !== undefined,
    apply: (p, cap) => {
      const min = p.areaMin !== undefined ? Math.round(p.areaMin * 0.9) : undefined;
      const max = p.areaMax !== undefined ? Math.round(p.areaMax * 1.1) : undefined;
      const range = min && max ? `${min}–${max} m²` : min ? `from ${min} m²` : `up to ${max} m²`;
      return { p: { ...p, areaMin: min, areaMax: max }, cap, said: `Widened the size to ${range}` };
    },
  },
];

export async function search(pool: Pool, prefs: Preferences, sort: Sort, page: number, pageSize: number) {
  // A link or the filters can carry only a place name; resolve it here so distance still works.
  if (prefs.near && prefs.near.lat === undefined) {
    const place = await geocode(pool, prefs.near.label, prefs.city);
    prefs = { ...prefs, near: place ? { ...prefs.near, lat: place.lat, lng: place.lng } : undefined };
  }
  const lowPriceCap = await resolveLowPriceCap(pool, prefs);
  const resolution: SearchResolution = {
    lowPriceCap,
    lowPriceMetric: lowPriceCap === null ? null : prefs.transaction === 'RENT' ? 'monthly' : 'per_m2',
    relaxed: [],
    suggestions: [],
  };
  const exact = await searchListings(pool, prefs, sort, page, pageSize, { lowPriceCap });
  if (exact.total > 0) return { ...exact, resolution };

  let p = prefs;
  let cap = lowPriceCap;
  const said: string[] = [];
  for (const step of RELAX_STEPS) {
    if (!step.applies(p, cap)) continue;
    const next = step.apply(p, cap);
    p = next.p;
    cap = next.cap;
    said.push(next.said);
    const r = await searchListings(pool, p, sort, page, pageSize, { lowPriceCap: cap });
    if (r.total > 0) return { ...r, resolution: { ...resolution, relaxed: said } };
  }
  // Loosening found nothing: return zero results with the count for each single condition removed.
  const counted = await Promise.all(
    dropOneCandidates(prefs).map(async (c) => {
      const r = await searchListings(pool, c.prefs, sort, 1, 1, { lowPriceCap: c.prefs.priceLevel === 'low' ? lowPriceCap : null });
      return { label: c.label, patch: c.patch, count: r.total };
    }),
  );
  const suggestions = counted
    .filter((c) => c.count > 0)
    .sort((a, b) => b.count - a.count)
    .slice(0, 4);
  return { ...exact, resolution: { ...resolution, suggestions } };
}
