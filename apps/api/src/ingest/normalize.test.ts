import { describe, expect, it } from 'vitest';
import type { ExtractedListing, NormalizedListing } from '@estate/shared';
import { dedupe, isSameUnit } from './dedupe.js';
import { normalizeListing } from './normalize.js';

const img = (file: string) => `https://ireland.apollo.olxcdn.com/v1/files/hdr.${file}.sig/image`;

const listing = (over: Partial<ExtractedListing> = {}): ExtractedListing => ({
  source: 'otodom',
  sourceId: '1',
  url: 'https://www.otodom.pl/pl/oferta/x',
  title: 'Flat',
  descriptionClean: 'x'.repeat(400),
  images: [img('a'), img('b'), img('c')],
  transaction: 'RENT',
  propertyType: 'FLAT',
  pricePln: 3200,
  adminFeePln: 650,
  depositPln: null,
  areaM2: 52,
  rooms: 3,
  floor: 3,
  totalFloors: 4,
  buildYear: 2022,
  market: null,
  features: {} as ExtractedListing['features'],
  city: 'Kraków',
  district: 'Dębniki',
  street: null,
  lat: 50.0154,
  lng: 19.8935,
  locationExact: true,
  isCrossListed: false,
  advertiserType: 'PRIVATE',
  createdAt: null,
  provenance: { pricePln: 'portal', areaM2: 'portal', adminFeePln: 'portal' },
  ...over,
});

describe('normalizeListing', () => {
  it('full monthly cost = rent + admin fee', () => {
    const n = normalizeListing(listing());
    expect(n.totalMonthlyPln).toBe(3850);
    expect(n.pricePerM2).toBe(62);
    expect(n.provenance.totalMonthlyPln).toBe('derived');
  });

  it('unknown admin fee: total is the rent alone and the gap is flagged, not guessed', () => {
    const n = normalizeListing(listing({ adminFeePln: null }));
    expect(n.totalMonthlyPln).toBe(3200);
    expect(n.qualityFlags).toContain('admin_fee_unknown');
  });

  it('admin fee equal to rent is a typing error → unknown', () => {
    const n = normalizeListing(listing({ pricePln: 2700, adminFeePln: 2700 }));
    expect(n.adminFeePln).toBeNull();
    expect(n.qualityFlags).toContain('admin_fee_equals_or_exceeds_price');
  });

  it('a big, expensive "room" is reclassified as a flat', () => {
    const n = normalizeListing(listing({ propertyType: 'ROOM', rooms: null, areaM2: 60, pricePln: 7000 }));
    expect(n.propertyType).toBe('FLAT');
    expect(n.provenance.propertyType).toBe('derived');
  });

  it('a cheap room with a flat-sized area keeps the type but loses the area', () => {
    const n = normalizeListing(listing({ propertyType: 'ROOM', rooms: null, areaM2: 155, pricePln: 1300 }));
    expect(n.propertyType).toBe('ROOM');
    expect(n.areaM2).toBeNull();
    expect(n.qualityFlags).toContain('room_area_looks_like_flat_area');
  });

  it('implausible rent becomes unknown', () => {
    const n = normalizeListing(listing({ pricePln: 99, adminFeePln: null }));
    expect(n.pricePln).toBeNull();
    expect(n.totalMonthlyPln).toBeNull();
    expect(n.qualityFlags).toContain('price_out_of_range');
  });

  it('quality score drops for missing fields', () => {
    expect(normalizeListing(listing()).qualityScore).toBe(100);
    expect(normalizeListing(listing({ locationExact: false, buildYear: null })).qualityScore).toBe(80);
  });
});

describe('dedupe', () => {
  const n = (over: Partial<ExtractedListing>): NormalizedListing => normalizeListing(listing(over));

  it('same numbers but different districts are different rooms (real case: Mokotów vs Bemowo)', () => {
    const a = n({ sourceId: '1', propertyType: 'ROOM', rooms: null, areaM2: 10, pricePln: 1550, district: 'Mokotów' });
    const b = n({ sourceId: '2', propertyType: 'ROOM', rooms: null, areaM2: 10, pricePln: 1550, district: 'Bemowo', images: [img('x')] });
    expect(isSameUnit(a, b)).toBe(false);
  });

  it('identical developer units without shared photos or exact location are not merged', () => {
    const a = n({ sourceId: '1', transaction: 'SELL', pricePln: 463_410, areaM2: 38.04, locationExact: false });
    const b = n({ sourceId: '2', transaction: 'SELL', pricePln: 463_431, areaM2: 38.05, locationExact: false, images: [img('z')] });
    expect(isSameUnit(a, b)).toBe(false);
  });

  it('a shared photo makes it the same unit', () => {
    const a = n({ sourceId: '68725780', transaction: 'SELL', pricePln: 567_529, areaM2: 38.05, locationExact: false });
    const b = n({
      sourceId: '68726178',
      transaction: 'SELL',
      pricePln: 567_414,
      areaM2: 38.05,
      locationExact: false,
      images: [img('b'), img('q')],
    });
    expect(isSameUnit(a, b)).toBe(true);
    const out = dedupe([a, b, n({ sourceId: '3', pricePln: 9000, adminFeePln: null })]);
    expect(out.map((l) => l.dedupeGroupId)).toEqual([68725780, 68725780, null]);
  });

  it('two exact locations a few metres apart with matching numbers are the same unit', () => {
    const a = n({ sourceId: '1' });
    const b = n({ sourceId: '2', pricePln: 3250, lat: 50.0155, images: [img('y')] });
    expect(isSameUnit(a, b)).toBe(true);
  });
});
