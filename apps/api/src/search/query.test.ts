import { describe, expect, it } from 'vitest';
import { ListingsQuery, Preferences, queryToPreferences } from '@estate/shared';
import { buildListingsQuery, PRICE_EXPR } from './query.js';

const prefs = (p: Partial<Preferences>) => Preferences.parse(p);

describe('buildListingsQuery', () => {
  it('scenario A: flats in Kraków, 40-80 m²', () => {
    const q = buildListingsQuery(prefs({ transaction: 'RENT', propertyType: 'FLAT', city: 'Kraków', areaMin: 40, areaMax: 80 }));
    expect(q.where).toContain('l.property_type = ?');
    expect(q.where).toContain('l.area_m2 >= ?');
    expect(q.where).toContain('l.area_m2 <= ?');
    expect(q.params).toEqual(['RENT', 'FLAT', 'Kraków', 40, 80]);
  });

  it('budget applies to what the user pays (full monthly cost for rentals)', () => {
    const q = buildListingsQuery(prefs({ budgetMax: 3000 }));
    expect(q.where).toContain(`${PRICE_EXPR} <= ?`);
  });

  it('must-have features are hard filters on known values only', () => {
    const q = buildListingsQuery(prefs({ mustHave: ['balcony', 'pets_allowed'] }));
    expect(q.where).toContain('l.has_balcony = 1');
    expect(q.where).toContain('l.pets_allowed = 1');
  });

  it('near: distance only for exact locations, with params in placeholder order', () => {
    const q = buildListingsQuery(prefs({ near: { label: 'WEiTI', lat: 52.2192, lng: 21.0118, maxKm: 2 } }), 'relevance');
    expect(q.where).toContain('l.location_exact = 1');
    expect(q.params.slice(-3)).toEqual([21.0118, 52.2192, 2]);
    expect(q.orderBy.startsWith('soft_score DESC, distance_km ASC')).toBe(true);
  });

  it('free text uses FULLTEXT and sorts by match score', () => {
    const q = buildListingsQuery(prefs({ text: 'balkon metro' }));
    expect(q.where).toContain('AGAINST (?)');
    expect(q.orderBy.startsWith('soft_score DESC, text_score DESC')).toBe(true);
  });

  it('price sort puts unknown prices last', () => {
    expect(buildListingsQuery(prefs({}), 'price_asc').orderBy).toBe(`${PRICE_EXPR} IS NULL, ${PRICE_EXPR} ASC, l.id`);
  });

  it('always collapses duplicate groups', () => {
    expect(buildListingsQuery(prefs({})).where).toContain('dedupe_group_id');
  });
});

describe('ListingsQuery', () => {
  it('parses a URL query string into Preferences', () => {
    const q = ListingsQuery.parse({ city: 'krakow', type: 'FLAT', areaMin: '40', areaMax: '80', must: 'balcony,lift', page: '2' });
    expect(q.page).toBe(2);
    expect(queryToPreferences(q)).toMatchObject({ city: 'krakow', propertyType: 'FLAT', areaMin: 40, mustHave: ['balcony', 'lift'] });
  });

  it('rejects unknown features and oversized pages', () => {
    expect(ListingsQuery.safeParse({ must: 'jacuzzi' }).success).toBe(false);
    expect(ListingsQuery.safeParse({ pageSize: '500' }).success).toBe(false);
  });
});
