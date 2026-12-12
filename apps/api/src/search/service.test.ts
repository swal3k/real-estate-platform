import { describe, expect, it } from 'vitest';
import { Preferences } from '@estate/shared';
import { buildListingsQuery, PRICE_EXPR } from './query.js';
import { percentile, RELAX_STEPS } from './service.js';

const prefs = (p: Partial<Preferences>) => Preferences.parse(p);

describe('price level', () => {
  it('cheap = 33rd percentile', () => {
    expect(percentile([1, 2, 3, 4, 5, 6, 7, 8, 9], 1 / 3)).toBe(3);
    expect(percentile([], 1 / 3)).toBeNull();
  });

  it('rent caps the full monthly cost, sale caps price per m²', () => {
    expect(buildListingsQuery(prefs({ priceLevel: 'low' }), 'relevance', { lowPriceCap: 2950 }).where).toContain(`${PRICE_EXPR} <= ?`);
    expect(buildListingsQuery(prefs({ transaction: 'SELL', priceLevel: 'low' }), 'relevance', { lowPriceCap: 13000 }).where).toContain(
      'l.price_per_m2 <= ?',
    );
  });
});

describe('soft preferences rank, never filter', () => {
  it('nice-to-have, neighbourhood and condition only enter soft_score', () => {
    const q = buildListingsQuery(prefs({ niceToHave: ['balcony'], neighbourhood: ['quiet'], preferGoodCondition: true }));
    expect(q.where).not.toContain('has_balcony');
    expect(q.select).toContain('(l.has_balcony <=> 1)');
    expect(q.selectParams).toEqual(['quiet']);
    expect(q.orderBy.startsWith('soft_score DESC')).toBe(true);
  });
});

describe('relaxation order', () => {
  const run = (p: Preferences, cap: number | null) => {
    const said: string[] = [];
    for (const s of RELAX_STEPS) if (s.applies(p, cap)) ({ p, cap, said: said[said.length] } = s.apply(p, cap));
    return { p, cap, said };
  };

  it('words, then distance, then budget, then size; must-haves untouched', () => {
    const start = prefs({
      text: 'jacuzzi',
      near: { label: 'WEiTI', lat: 52.2, lng: 21, maxKm: 2 },
      budgetMax: 2000,
      areaMin: 40,
      areaMax: 50,
      mustHave: ['pets_allowed'],
    });
    const { p, said } = run(start, null);
    expect(said).toHaveLength(4);
    expect(said[0]).toContain('jacuzzi');
    expect(p).toMatchObject({ text: undefined, budgetMax: 2200, areaMin: 36, areaMax: 55, mustHave: ['pets_allowed'] });
    expect(p.near?.maxKm).toBe(3);
  });

  it('"cheap" is loosened by raising the cap, not by inventing a budget', () => {
    const { p, cap, said } = run(prefs({ priceLevel: 'low' }), 2950);
    expect(p.budgetMax).toBeUndefined();
    expect(cap).toBe(3245);
    expect(said[0]).toContain('cheapest third');
  });
});
