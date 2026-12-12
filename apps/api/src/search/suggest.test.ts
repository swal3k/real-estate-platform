import { describe, expect, it } from 'vitest';
import { Preferences } from '@estate/shared';
import { dropOneCandidates } from './suggest.js';

describe('dropOneCandidates', () => {
  it('offers to drop each must-have separately, keeping the others', () => {
    const c = dropOneCandidates(Preferences.parse({ mustHave: ['garden', 'pets_allowed'] }));
    expect(c.map((x) => x.label)).toEqual(['Without “must have a garden”', 'Without “must have pets allowed”']);
    expect(c[0]!.prefs.mustHave).toEqual(['pets_allowed']);
    expect(c[0]!.patch).toEqual({ must: 'pets_allowed' });
    expect(c[1]!.patch).toEqual({ must: 'garden' });
  });

  it('removing the last must-have removes the param', () => {
    expect(dropOneCandidates(Preferences.parse({ mustHave: ['garden'] }))[0]!.patch).toEqual({ must: null });
  });

  it('covers every hard condition, one at a time, and nothing else changes', () => {
    const p = Preferences.parse({
      propertyType: 'ROOM',
      city: 'Warszawa',
      budgetMax: 1500,
      areaMin: 20,
      roomsMin: 2,
      near: { label: 'WEiTI, Warsaw University of Technology', lat: 1, lng: 1, maxKm: 1 },
      text: 'jacuzzi',
    });
    const c = dropOneCandidates(p);
    expect(c.map((x) => x.label)).toEqual([
      'Without the budget limit',
      'Any size',
      'Any number of rooms',
      'Not only near WEiTI',
      'Also whole flats',
      'Any city, not only Warszawa',
      'Without the words “jacuzzi”',
    ]);
    const near = c.find((x) => x.label.startsWith('Not only near'))!;
    expect(near.prefs).toEqual({ ...p, near: undefined });
    expect(near.patch).toEqual({ nearLabel: null, nearLat: null, nearLng: null, nearKm: null });
  });

  it('nothing to drop gives no suggestions', () => {
    expect(dropOneCandidates(Preferences.parse({}))).toEqual([]);
  });
});
