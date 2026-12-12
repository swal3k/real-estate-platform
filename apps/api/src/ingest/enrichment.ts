/**
 * What the AI reads from a listing description, and how it is merged with portal data.
 * Pure module (no SDK import) so the merge rules are unit-tested without calling the API.
 *
 * Merge rules:
 *  1. Portal fields always win. AI only fills values the portal left unknown (null).
 *  2. Every value the AI fills is marked `ai` in provenance and shown as such in the UI.
 *  3. Amounts are only taken when the description states them. The prompt forbids estimates.
 */
import { z } from 'zod/v4';
import { FEATURES, NEIGHBOURHOOD_TAGS, type NormalizedListing } from '@estate/shared';

const tri = z.boolean().nullable();

export const Enrichment = z.object({
  summary: z.string().describe('Two neutral sentences in English: what the place is and who it suits. No marketing words.'),
  condition: z.enum(['new', 'good', 'to_renovate']).nullable(),
  features: z.object(Object.fromEntries(FEATURES.map((f) => [f, tri])) as Record<(typeof FEATURES)[number], typeof tri>),
  admin_fee_pln: z.number().nullable().describe('Monthly admin fee (czynsz administracyjny) if the text states an amount.'),
  deposit_pln: z.number().nullable(),
  utilities_included: z.boolean().nullable().describe('True only if the text says utilities/media are included in the price.'),
  utilities_pln: z.number().nullable().describe('Monthly utilities amount only if the text states one (e.g. "media ok. 250 zł").'),
  utilities_evidence: z.string().nullable().describe('Short verbatim quote from the description that supports the utilities answer.'),
  neighbourhood_tags: z.array(z.enum(NEIGHBOURHOOD_TAGS)),
  conflicts: z.array(z.string()).describe('Places where the description contradicts the structured fields. Empty if none.'),
});
export type Enrichment = z.infer<typeof Enrichment>;

/** Amounts the model returns are sanity-checked like portal values; implausible ones are dropped. */
const plausible = (v: number | null, max: number) => (v !== null && v > 0 && v <= max ? Math.round(v) : null);

export function applyEnrichment(l: NormalizedListing, e: Enrichment): NormalizedListing {
  const provenance = { ...l.provenance };
  const fill = <T>(field: string, portal: T | null, ai: T | null): T | null => {
    if (portal !== null) return portal;
    if (ai !== null) provenance[field] = 'ai';
    return ai;
  };

  const features = { ...l.features };
  for (const f of FEATURES) features[f] = fill(`features.${f}`, l.features[f] ?? null, e.features[f]);

  const isRent = l.transaction === 'RENT';
  const adminFeePln = fill('adminFeePln', l.adminFeePln, isRent ? plausible(e.admin_fee_pln, 3_000) : null);
  const depositPln = fill('depositPln', l.depositPln, plausible(e.deposit_pln, 50_000));
  const utilitiesIncluded = isRent ? fill('utilitiesIncluded', null, e.utilities_included) : null;
  let aiUtilities = isRent && !utilitiesIncluded ? plausible(e.utilities_pln, 2_000) : null;

  // Room landlords often type the utilities lump sum into the portal's admin-fee field. When the text's utilities
  // amount equals that fee (±5%), it is the same money: count it once, as the portal entered it.
  const feeIsUtilities = aiUtilities !== null && adminFeePln !== null && Math.abs(aiUtilities - adminFeePln) <= adminFeePln * 0.05;
  if (feeIsUtilities) aiUtilities = null;
  const utilitiesPln = fill('utilitiesPln', null, aiUtilities);

  const totalMonthlyPln =
    isRent && l.pricePln !== null ? Math.round(l.pricePln + (adminFeePln ?? 0) + (utilitiesPln ?? 0)) : l.totalMonthlyPln;

  // The admin fee may now be known; drop the stale flag.
  const qualityFlags = l.qualityFlags.filter((f) => !(f === 'admin_fee_unknown' && adminFeePln !== null));
  if (feeIsUtilities) qualityFlags.push('admin_fee_is_utilities');

  // The model sometimes reports missing fields as "conflicts" despite the prompt; keep real contradictions only.
  const conflicts = e.conflicts.filter((c) => !/not a contradiction|\bis null\b|field is missing/i.test(c));

  if (e.summary) provenance.summary = 'ai';
  if (e.condition) provenance.condition = 'ai';

  return {
    ...l,
    features,
    adminFeePln,
    depositPln,
    utilitiesIncluded,
    utilitiesPln,
    totalMonthlyPln,
    qualityFlags,
    summary: e.summary || null,
    condition: e.condition,
    neighbourhoodTags: e.neighbourhood_tags,
    descriptionConflicts: conflicts.length ? conflicts : null,
    provenance,
  };
}
