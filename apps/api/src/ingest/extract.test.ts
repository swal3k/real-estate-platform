import { describe, expect, it } from 'vitest';
import { extractListing, htmlToText, parseAmount, parseCount, parseFloor, redactContacts } from './extract.js';
import type { RawOffer } from './raw.js';

describe('parseFloor', () => {
  it.each([
    ['floor_3', 3],
    ['ground_floor', 0],
    ['cellar', -1],
    ['FIRST', 1],
    ['GROUND', 0],
    ['floor_higher_10', null],
    ['garret', null],
    [undefined, null],
  ])('%s → %s', (input, expected) => expect(parseFloor(input)).toBe(expected));
});

describe('parseCount', () => {
  it.each([
    ['3', 3],
    ['THREE', 3],
    [2, 2],
    ['more', null],
    ['0', null],
    [null, null],
  ])('%s → %s', (input, expected) => expect(parseCount(input)).toBe(expected));
});

describe('parseAmount', () => {
  it('treats 0 and empty as unknown, not zero', () => {
    expect(parseAmount(0)).toBeNull();
    expect(parseAmount('')).toBeNull();
    expect(parseAmount(undefined)).toBeNull();
  });
  it('handles spaces and decimal commas', () => {
    expect(parseAmount('3 200')).toBe(3200);
    expect(parseAmount('52,3')).toBe(52.3);
  });
});

describe('htmlToText', () => {
  it('keeps structure, drops tags, decodes entities', () => {
    expect(htmlToText('<p><b>Hello</b>&nbsp;world</p><ul><li>one</li><li>two &amp; three</li></ul>')).toBe(
      'Hello world\n\n- one\n- two & three',
    );
  });
});

describe('redactContacts', () => {
  it('masks phone numbers and emails but keeps prices and areas', () => {
    expect(redactContacts('Tel. +48 512 345 678 lub 512-345-678, jan.k@example.com')).toBe(
      'Tel. [phone removed] lub [phone removed], [email removed]',
    );
    expect(redactContacts('Cena 3 200 zł, 52 m2, kaucja 4000, sprzedaż 1 250 000 zł')).toBe(
      'Cena 3 200 zł, 52 m2, kaucja 4000, sprzedaż 1 250 000 zł',
    );
  });
});

const raw = (over: Partial<RawOffer['ad']> = {}, target: Record<string, unknown> = {}): RawOffer => ({
  segment: 'test',
  fetchedAt: '2026-12-10T00:00:00Z',
  searchItem: { id: '1', slug: 'x-ID1', estate: 'FLAT', transaction: 'RENT', isCrossListed: false, isPromoted: false },
  ad: {
    id: 1,
    slug: 'x-ID1',
    title: 'Flat',
    description: '<p>Nice</p>',
    characteristics: [
      { key: 'price', value: '3200' },
      { key: 'rent', value: '650' },
      { key: 'm', value: '52' },
      { key: 'rooms_num', value: '3' },
      { key: 'floor_no', value: 'floor_3' },
    ],
    location: { coordinates: { latitude: 50.01, longitude: 19.89 }, mapDetails: { radius: 0 } },
    target: { Extras_types: ['balcony'], Equipment_types: ['furniture'], hidePrice: '0', ...target },
    ...over,
  },
});

describe('extractListing', () => {
  it('maps portal fields and records provenance', () => {
    const l = extractListing(raw());
    expect(l).toMatchObject({ pricePln: 3200, adminFeePln: 650, areaM2: 52, rooms: 3, floor: 3, locationExact: true });
    expect(l.provenance.pricePln).toBe('portal');
  });

  it('hidden price becomes null, never 0', () => {
    expect(extractListing(raw({}, { hidePrice: '1' })).pricePln).toBeNull();
  });

  it('a feature that is not ticked is unknown (null), not false', () => {
    const l = extractListing(raw());
    expect(l.features.balcony).toBe(true);
    expect(l.features.furnished).toBe(true);
    expect(l.features.lift).toBeNull();
    expect(l.features.pets_allowed).toBeNull();
  });

  it('approximate location (radius > 0) is not marked exact', () => {
    const l = extractListing(raw({ location: { coordinates: { latitude: 52.2, longitude: 21 }, mapDetails: { radius: 7500 } } }));
    expect(l.locationExact).toBe(false);
  });
});
