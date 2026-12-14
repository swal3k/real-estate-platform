import { describe, expect, it } from 'vitest';
import { findKnownPlace } from './places.js';

describe('known places (abbreviations and Polish inflection)', () => {
  it.each([
    ['WEiTI PW', 'WEiTI'],
    ['wydział elektroniki i technik informacyjnych', 'WEiTI'],
    ['Politechniki Warszawskiej', 'Warsaw University of Technology'],
    ['Politechnika Krakowska', 'Cracow University of Technology'],
    ['AGH', 'AGH'],
    ['Uniwersytetu Jagiellońskiego', 'Jagiellonian'],
    ['SGH', 'SGH'],
    ['Wydział Elektroniki i Technik Informacyjnych PW', 'WEiTI'],
    ['the electronics faculty of Warsaw University of Technology', 'WEiTI'],
    ['Faculty of Electronics and Information Technology', 'WEiTI'],
    ['Warsaw Tech', 'Warsaw University of Technology'],
  ])('%s → %s', (q, name) => {
    expect(findKnownPlace(q)?.name).toContain(name);
  });

  it('the city decides an ambiguous "Politechnika"', () => {
    expect(findKnownPlace('Politechnika', 'Kraków')?.city).toBe('Kraków');
    expect(findKnownPlace('Politechnika', 'Warszawa')?.city).toBe('Warszawa');
  });

  it('unknown places fall through to the geocoder', () => {
    expect(findKnownPlace('Pałac Kultury')).toBeNull();
    expect(findKnownPlace('Puławska 12')).toBeNull(); // "pw" must be a whole word
  });
});
