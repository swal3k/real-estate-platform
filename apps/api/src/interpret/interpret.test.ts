import { describe, expect, it } from 'vitest';
import { toInterpretation } from './interpret.js';
import { readByRules } from './rules.js';

const rules = (t: string) => toInterpretation(readByRules(t), 'rules');

describe('rule reader (works without an API key)', () => {
  it('scenario B: "nice, cheap flat, 40m in Kraków"', () => {
    const { preferences: p, clarify, notes } = rules('nice, cheap flat, 40m in Kraków');
    expect(p).toMatchObject({
      transaction: 'RENT',
      propertyType: 'FLAT',
      city: 'Kraków',
      priceLevel: 'low',
      areaMin: 34,
      areaMax: 46,
      preferGoodCondition: true,
    });
    expect(p.budgetMax).toBeUndefined();
    expect(clarify?.options.map((o) => o.label)).toEqual(['Rent', 'Buy']); // rent or buy is not said: ask
    expect(notes.join(' ')).toContain('34–46');
  });

  it('a city we hold no offers for is reported, not used as a filter', () => {
    const { preferences: p, notes } = rules('flat in Gdańsk up to 3000');
    expect(p.city).toBeUndefined();
    expect(notes.join(' ')).toContain('only have offers from Kraków and Warsaw, so “Gdańsk”');
    expect(rules('mieszkanie w Krakowie').notes.join(' ')).not.toContain('only have offers');
  });

  it('Polish: room for a student near a university with a budget', () => {
    const { preferences: p, clarify } = rules('pokój dla studenta blisko Politechniki Warszawskiej do 1800 zł');
    expect(p).toMatchObject({ transaction: 'RENT', propertyType: 'ROOM', city: 'Warszawa', budgetMax: 1800 });
    expect(p.near?.label).toBe('Politechniki Warszawskiej');
    expect(p.niceToHave).toContain('students_welcome');
    expect(clarify).toBeNull(); // a room is always rented
  });

  it('"must" makes features hard filters; otherwise they only rank', () => {
    expect(rules('flat to buy in Krakow, must have a lift').preferences.mustHave).toEqual(['lift']);
    expect(rules('flat with a balcony in Warsaw for rent').preferences).toMatchObject({ mustHave: [], niceToHave: ['balcony'] });
  });

  it('size ranges, "at least", and sizes never read as budgets', () => {
    expect(rules('mieszkanie 40-80 m2 kraków').preferences).toMatchObject({ areaMin: 40, areaMax: 80 });
    expect(rules('flat at least 50 m2').preferences).toMatchObject({ areaMin: 50, areaMax: undefined });
    expect(rules('room up to 25 m2').preferences.budgetMax).toBeUndefined();
    expect(rules('flat for rent up to 3.5k').preferences.budgetMax).toBe(3500);
  });

  it('implausible budgets are ignored, also when only "zł" marks them', () => {
    expect(rules('set the budget to 1 zł').preferences.budgetMax).toBeUndefined();
  });

  it('an explicit amount wins over "cheap"', () => {
    const p = rules('cheap room up to 1500 zł').preferences;
    expect(p.budgetMax).toBe(1500);
    expect(p.priceLevel).toBeUndefined();
  });

  it('a room is always rented, so the model leaving rent/buy empty does not trigger a question', () => {
    const r = { ...readByRules('room near WEiTI'), transaction: null };
    const out = toInterpretation(r, 'ai');
    expect(out.preferences.transaction).toBe('RENT');
    expect(out.clarify).toBeNull();
  });

  it('a feature both required and wished for counts as required', () => {
    const r = { ...readByRules('flat'), mustHave: ['lift' as const], niceToHave: ['lift' as const, 'balcony' as const] };
    expect(toInterpretation(r, 'ai').preferences).toMatchObject({ mustHave: ['lift'], niceToHave: ['balcony'] });
  });
});
