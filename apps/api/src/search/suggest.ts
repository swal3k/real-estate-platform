/**
 * Zero-result suggestions: one candidate search per hard condition, each with only that condition removed.
 * Pure (unit-tested); service.ts runs the counts and keeps the candidates that return offers.
 */
import type { Feature, Preferences } from '@estate/shared';

const FEATURE_WORDS: Record<Feature, string> = {
  balcony: 'a balcony',
  lift: 'a lift',
  parking: 'parking',
  furnished: 'furnished',
  pets_allowed: 'pets allowed',
  students_welcome: 'students welcome',
  air_conditioning: 'air conditioning',
  garden: 'a garden',
};

export interface Candidate {
  label: string;
  prefs: Preferences;
  /** URL params to change so the web app can apply the suggestion in one tap. */
  patch: Record<string, string | null>;
}

export function dropOneCandidates(p: Preferences): Candidate[] {
  const out: Candidate[] = [];
  for (const f of p.mustHave) {
    const rest = p.mustHave.filter((x) => x !== f);
    out.push({
      label: `Without “must have ${FEATURE_WORDS[f]}”`,
      prefs: { ...p, mustHave: rest },
      patch: { must: rest.join(',') || null },
    });
  }
  if (p.budgetMax !== undefined)
    out.push({ label: 'Without the budget limit', prefs: { ...p, budgetMax: undefined }, patch: { budgetMax: null } });
  if (p.priceLevel === 'low')
    out.push({ label: 'Not only the cheapest third', prefs: { ...p, priceLevel: undefined }, patch: { priceLevel: null } });
  if (p.areaMin !== undefined || p.areaMax !== undefined)
    out.push({ label: 'Any size', prefs: { ...p, areaMin: undefined, areaMax: undefined }, patch: { areaMin: null, areaMax: null } });
  if (p.roomsMin !== undefined) out.push({ label: 'Any number of rooms', prefs: { ...p, roomsMin: undefined }, patch: { roomsMin: null } });
  if (p.near) {
    out.push({
      label: `Not only near ${p.near.label.split(',')[0]}`,
      prefs: { ...p, near: undefined },
      patch: { nearLabel: null, nearLat: null, nearLng: null, nearKm: null },
    });
  }
  if (p.propertyType) {
    const other = p.propertyType === 'ROOM' ? 'whole flats' : 'rooms';
    out.push({ label: `Also ${other}`, prefs: { ...p, propertyType: undefined }, patch: { type: null } });
  }
  if (p.city) out.push({ label: `Any city, not only ${p.city}`, prefs: { ...p, city: undefined }, patch: { city: null } });
  if (p.text) out.push({ label: `Without the words “${p.text}”`, prefs: { ...p, text: undefined }, patch: { q: null } });
  return out;
}
