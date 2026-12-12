import { describe, expect, it } from 'vitest';
import { Preferences, type ListingSummary, type SearchResolution } from '@estate/shared';
import { reasonsFor } from './reasons.js';

const listing = (over: Partial<ListingSummary> = {}): ListingSummary => ({
  id: 1,
  title: 'Room',
  transaction: 'RENT',
  propertyType: 'ROOM',
  pricePln: 1300,
  adminFeePln: 300,
  utilitiesIncluded: null,
  utilitiesPln: 100,
  totalMonthlyPln: 1700,
  pricePerM2: null,
  areaM2: 12,
  rooms: null,
  floor: null,
  city: 'Warszawa',
  district: 'Mokotów',
  street: null,
  image: null,
  locationExact: true,
  distanceKm: 1.2,
  features: {
    balcony: true,
    lift: null,
    parking: null,
    furnished: true,
    pets_allowed: false,
    students_welcome: null,
    air_conditioning: null,
    garden: null,
  },
  summary: null,
  condition: 'good',
  neighbourhoodTags: ['quiet'],
  qualityFlags: [],
  duplicates: 0,
  isCrossListed: false,
  ...over,
});
const none: SearchResolution = { lowPriceCap: null, lowPriceMetric: null, relaxed: [], suggestions: [] };
const prefs = (p: Partial<Preferences>) => Preferences.parse(p);

describe('reasonsFor', () => {
  it('place first, then money, then requirements; at most three', () => {
    const r = reasonsFor(
      listing(),
      prefs({
        near: { label: 'WEiTI, Warsaw University of Technology', lat: 1, lng: 1, maxKm: 3 },
        budgetMax: 1800,
        mustHave: ['balcony'],
        niceToHave: ['furnished'],
      }),
      none,
    );
    expect(r).toEqual(['1.2 km from WEiTI', '1700 zł a month in total, within your 1800 zł', 'Has what you require: balcony']);
  });

  it('only claims what is known: unknown and "no" features are never reasons', () => {
    const r = reasonsFor(listing(), prefs({ niceToHave: ['lift', 'pets_allowed'] }), none);
    expect(r.join(' ')).not.toMatch(/lift|pets/);
  });

  it('a fully known monthly cost is a reason of its own', () => {
    expect(reasonsFor(listing(), prefs({}), none)).toContain('Full monthly cost is known, utilities included');
    expect(reasonsFor(listing({ utilitiesPln: null }), prefs({}), none)).toEqual([]);
  });

  it('never says "in total" while fees are unknown', () => {
    const r = reasonsFor(listing({ adminFeePln: null, utilitiesPln: null, totalMonthlyPln: 1300 }), prefs({ budgetMax: 1800 }), none);
    expect(r).toEqual(['Rent 1300 zł; fees not stated, so it may go over your 1800 zł']);
  });

  it('cheap is explained relative to the city, without inventing a number', () => {
    const r = reasonsFor(listing(), prefs({ city: 'Warszawa', priceLevel: 'low' }), {
      ...none,
      lowPriceCap: 1600,
      lowPriceMetric: 'monthly',
    });
    expect(r[0]).toBe('Among the cheapest third in Warszawa by full monthly cost');
  });
});
