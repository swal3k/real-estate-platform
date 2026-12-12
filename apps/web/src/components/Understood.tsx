import { X } from 'lucide-react';
import type { Feature, SearchResolution } from '@estate/shared';
import type { ParamsPatch, UpdateParams } from '../lib/params';
import { FEATURE_LABELS, pln, TAG_LABELS } from '../lib/format';

interface Chip {
  key: string;
  label: string;
  /** URL patch that removes this chip. */
  remove: ParamsPatch;
}

const list = (v: string | null) => (v ?? '').split(',').filter(Boolean);
const without = (v: string | null, item: string) =>
  list(v)
    .filter((x) => x !== item)
    .join(',') || null;

/** Every active preference as a removable chip: what the search understood, in words, and one tap to undo it. */
export function chipsFor(params: URLSearchParams, resolution: SearchResolution | null): Chip[] {
  const chips: Chip[] = [];
  const g = (k: string) => params.get(k);
  const rent = (g('transaction') ?? 'RENT') === 'RENT';

  if (g('city')) chips.push({ key: 'city', label: g('city')!, remove: { city: null } });
  if (g('type')) chips.push({ key: 'type', label: g('type') === 'ROOM' ? 'Room in shared flat' : 'Whole flat', remove: { type: null } });
  if (g('budgetMax'))
    chips.push({ key: 'budget', label: `Up to ${pln(Number(g('budgetMax')))}${rent ? ' a month' : ''}`, remove: { budgetMax: null } });
  if (g('priceLevel') === 'low') {
    const cap = resolution?.lowPriceCap;
    const unit = resolution?.lowPriceMetric === 'per_m2' ? ' per m²' : ' a month';
    chips.push({ key: 'cheap', label: cap ? `Cheap: up to ${pln(cap)}${unit}` : 'Cheap', remove: { priceLevel: null } });
  }
  const min = g('areaMin');
  const max = g('areaMax');
  if (min || max)
    chips.push({
      key: 'area',
      label: min && max ? `${min}-${max} m²` : min ? `From ${min} m²` : `Up to ${max} m²`,
      remove: { areaMin: null, areaMax: null },
    });
  if (g('roomsMin')) chips.push({ key: 'rooms', label: `${g('roomsMin')}+ rooms`, remove: { roomsMin: null } });
  if (g('nearLabel')) {
    const km = g('nearKm') ?? '3';
    chips.push({
      key: 'near',
      label: `Near ${g('nearLabel')} (${km} km)`,
      remove: { nearLabel: null, nearLat: null, nearLng: null, nearKm: null },
    });
  }
  for (const f of list(g('must')))
    chips.push({ key: `must-${f}`, label: `Must: ${FEATURE_LABELS[f as Feature] ?? f}`, remove: { must: without(g('must'), f) } });
  for (const f of list(g('nice')))
    chips.push({ key: `nice-${f}`, label: `Nice: ${FEATURE_LABELS[f as Feature] ?? f}`, remove: { nice: without(g('nice'), f) } });
  for (const t of list(g('tags')))
    chips.push({ key: `tag-${t}`, label: `${TAG_LABELS[t] ?? t}*`, remove: { tags: without(g('tags'), t) } });
  if (g('cond') === 'good') chips.push({ key: 'cond', label: 'Good condition first', remove: { cond: null } });
  if (g('q')) chips.push({ key: 'q', label: `Words: “${g('q')}”`, remove: { q: null } });
  return chips;
}

export function Understood({
  params,
  resolution,
  update,
}: {
  params: URLSearchParams;
  resolution: SearchResolution | null;
  update: UpdateParams;
}) {
  const chips = chipsFor(params, resolution);
  if (!chips.length) return null;
  const hasTags = chips.some((c) => c.key.startsWith('tag-'));
  return (
    <div className="understood">
      <h2 className="understood__label" id="understood-h">
        Searching for
      </h2>
      <ul className="understood__chips" aria-labelledby="understood-h">
        {chips.map((c) => (
          <li key={c.key} className="pill">
            <span>{c.label}</span>
            <button type="button" className="pill__remove" aria-label={`Remove ${c.label}`} onClick={() => update(c.remove)}>
              <X size={14} aria-hidden="true" />
            </button>
          </li>
        ))}
      </ul>
      {params.get('nearLabel') && (
        <p className="understood__foot">
          Distances are in a straight line. Offers that show only an approximate area are left out of “near” searches.
        </p>
      )}
      {hasTags && <p className="understood__foot">* Based on what listing descriptions say, not checked on a map.</p>}
    </div>
  );
}
