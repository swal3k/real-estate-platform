import { describe, expect, it } from 'vitest';
import type { ExtractedListing } from '@estate/shared';
import { applyEnrichment, Enrichment, type Enrichment as E } from './enrichment.js';
import { normalizeListing } from './normalize.js';

const base = (over: Partial<ExtractedListing> = {}) =>
  normalizeListing({
    source: 'otodom',
    sourceId: '1',
    url: 'https://www.otodom.pl/pl/oferta/x',
    title: 'Pokój',
    descriptionClean: 'x'.repeat(400),
    images: [],
    transaction: 'RENT',
    propertyType: 'ROOM',
    pricePln: 1300,
    adminFeePln: null,
    depositPln: null,
    areaM2: 12,
    rooms: null,
    floor: null,
    totalFloors: null,
    buildYear: null,
    market: null,
    features: {
      balcony: true,
      lift: null,
      parking: null,
      furnished: null,
      pets_allowed: null,
      students_welcome: null,
      air_conditioning: null,
      garden: null,
    },
    city: 'Warszawa',
    district: 'Mokotów',
    street: null,
    lat: null,
    lng: null,
    locationExact: false,
    isCrossListed: false,
    advertiserType: null,
    createdAt: null,
    provenance: { pricePln: 'portal', 'features.balcony': 'portal' },
    ...over,
  });

const ai = (over: Partial<E> = {}): E => ({
  summary: 'A furnished room in a shared flat. Suits a student.',
  condition: 'good',
  features: {
    balcony: false,
    lift: true,
    parking: null,
    furnished: true,
    pets_allowed: false,
    students_welcome: true,
    air_conditioning: null,
    garden: null,
  },
  admin_fee_pln: null,
  deposit_pln: 1300,
  utilities_included: null,
  utilities_pln: 250,
  utilities_evidence: 'media ok. 250 zł',
  neighbourhood_tags: ['good_transport'],
  conflicts: [],
  ...over,
});

describe('applyEnrichment', () => {
  it('portal values win over AI; AI fills only unknowns and is marked as such', () => {
    const l = applyEnrichment(base(), ai());
    expect(l.features.balcony).toBe(true); // portal said yes, AI said no → portal wins
    expect(l.provenance['features.balcony']).toBe('portal');
    expect(l.features.lift).toBe(true);
    expect(l.provenance['features.lift']).toBe('ai');
    expect(l.features.parking).toBeNull();
  });

  it('stated utilities are added to the full monthly cost', () => {
    const l = applyEnrichment(base(), ai());
    expect(l.utilitiesPln).toBe(250);
    expect(l.totalMonthlyPln).toBe(1550);
  });

  it('utilities included: nothing added, no amount kept', () => {
    const l = applyEnrichment(base({ adminFeePln: 300 }), ai({ utilities_included: true, utilities_pln: 250 }));
    expect(l.utilitiesIncluded).toBe(true);
    expect(l.utilitiesPln).toBeNull();
    expect(l.totalMonthlyPln).toBe(1600);
  });

  it('an admin fee found in the text fills the gap and clears the flag', () => {
    const before = base();
    expect(before.qualityFlags).toContain('admin_fee_unknown');
    const l = applyEnrichment(before, ai({ admin_fee_pln: 400, utilities_pln: null }));
    expect(l.adminFeePln).toBe(400);
    expect(l.provenance.adminFeePln).toBe('ai');
    expect(l.qualityFlags).not.toContain('admin_fee_unknown');
    expect(l.totalMonthlyPln).toBe(1700);
  });

  it('a utilities amount equal to the portal admin fee is the same money, counted once', () => {
    const l = applyEnrichment(base({ pricePln: 1450, adminFeePln: 250 }), ai({ utilities_pln: 250 }));
    expect(l.utilitiesPln).toBeNull();
    expect(l.totalMonthlyPln).toBe(1700);
    expect(l.qualityFlags).toContain('admin_fee_is_utilities');
  });

  it('missing fields are not reported as conflicts', () => {
    const l = applyEnrichment(
      base(),
      ai({ conflicts: ['Text says 3rd floor, while floor is null (not a contradiction)', 'Text says 2 rooms, field says 3'] }),
    );
    expect(l.descriptionConflicts).toEqual(['Text says 2 rooms, field says 3']);
  });

  it('implausible AI amounts are dropped', () => {
    const l = applyEnrichment(base(), ai({ utilities_pln: 99_999, deposit_pln: -5 }));
    expect(l.utilitiesPln).toBeNull();
    expect(l.depositPln).toBeNull();
  });

  it('sales never get utilities or rent-style totals', () => {
    const l = applyEnrichment(base({ transaction: 'SELL', propertyType: 'FLAT', pricePln: 600_000, areaM2: 40 }), ai());
    expect(l.utilitiesPln).toBeNull();
    expect(l.totalMonthlyPln).toBeNull();
  });

  it('the schema accepts what the model is asked to return', () => {
    expect(Enrichment.safeParse(ai()).success).toBe(true);
    expect(Enrichment.safeParse({ ...ai(), condition: 'luxury' }).success).toBe(false);
  });
});
