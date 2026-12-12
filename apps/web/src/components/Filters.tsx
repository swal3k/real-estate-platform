import { useEffect, useId, useState } from 'react';
import { FEATURES, type Feature } from '@estate/shared';
import type { UpdateParams } from '../lib/params';
import { FEATURE_LABELS } from '../lib/format';

export const CITIES = ['Kraków', 'Warszawa'];

/** Number input that commits on blur / Enter, so typing "4000" does not fire four searches. */
function NumberInput({
  id,
  value,
  onCommit,
  label,
  placeholder,
}: {
  id?: string;
  value: string;
  onCommit: (v: string) => void;
  label?: string;
  placeholder: string;
}) {
  const [draft, setDraft] = useState(value);
  useEffect(() => setDraft(value), [value]);
  const commit = () => {
    const clean = draft.replace(/[^\d]/g, '');
    if (clean !== value) onCommit(clean);
  };
  return (
    <input
      id={id}
      className="input"
      inputMode="numeric"
      aria-label={label}
      placeholder={placeholder}
      value={draft}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => e.key === 'Enter' && commit()}
    />
  );
}

export function Filters({ params, update }: { params: URLSearchParams; update: UpdateParams }) {
  const id = useId();
  const transaction = params.get('transaction') ?? 'RENT';
  const must = new Set((params.get('must') ?? '').split(',').filter(Boolean) as Feature[]);

  const toggleFeature = (f: Feature) => {
    const next = new Set(must);
    if (next.has(f)) next.delete(f);
    else next.add(f);
    update({ must: [...next].join(',') || null });
  };

  return (
    <div className="filters">
      <div className="field">
        <label className="field__label" htmlFor={`${id}-city`}>
          City
        </label>
        <select
          className="select"
          id={`${id}-city`}
          value={params.get('city') ?? ''}
          onChange={(e) => update({ city: e.target.value || null })}
        >
          <option value="">Any city</option>
          {CITIES.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
      </div>

      <div className="field">
        <label className="field__label" htmlFor={`${id}-type`}>
          Looking for
        </label>
        <select
          className="select"
          id={`${id}-type`}
          value={params.get('type') ?? ''}
          onChange={(e) => update({ type: e.target.value || null })}
        >
          <option value="">Room or flat</option>
          <option value="FLAT">Whole flat</option>
          <option value="ROOM">Room in a shared flat</option>
        </select>
      </div>

      <fieldset className="field field--group">
        <legend className="field__label">Size (m²)</legend>
        <div className="range">
          <NumberInput
            label="Minimum size in m²"
            placeholder="Min"
            value={params.get('areaMin') ?? ''}
            onCommit={(v) => {
              const max = Number(params.get('areaMax'));
              update(v && max && Number(v) > max ? { areaMin: String(max), areaMax: v } : { areaMin: v || null });
            }}
          />
          <span aria-hidden="true">to</span>
          <NumberInput
            label="Maximum size in m²"
            placeholder="Max"
            value={params.get('areaMax') ?? ''}
            onCommit={(v) => {
              const min = Number(params.get('areaMin'));
              update(v && min && Number(v) < min ? { areaMin: v, areaMax: String(min) } : { areaMax: v || null });
            }}
          />
        </div>
      </fieldset>

      <div className="field">
        <label className="field__label" htmlFor={`${id}-budget`}>
          {transaction === 'RENT' ? 'Max total per month (zł)' : 'Max price (zł)'}
        </label>
        <NumberInput
          id={`${id}-budget`}
          value={params.get('budgetMax') ?? ''}
          onCommit={(v) => update({ budgetMax: v || null })}
          placeholder={transaction === 'RENT' ? 'e.g. 3500' : 'e.g. 700000'}
        />
      </div>

      <div className="field">
        <label className="field__label" htmlFor={`${id}-rooms`}>
          Rooms
        </label>
        <select
          className="select"
          id={`${id}-rooms`}
          value={params.get('roomsMin') ?? ''}
          onChange={(e) => update({ roomsMin: e.target.value || null })}
        >
          <option value="">Any</option>
          <option value="1">1+</option>
          <option value="2">2+</option>
          <option value="3">3+</option>
          <option value="4">4+</option>
        </select>
      </div>

      <fieldset className="field field--group">
        <legend className="field__label">Must have</legend>
        <div className="chips">
          {FEATURES.map((f) => (
            <label className="chip" key={f}>
              <input type="checkbox" checked={must.has(f)} onChange={() => toggleFeature(f)} />
              <span>{FEATURE_LABELS[f]}</span>
            </label>
          ))}
        </div>
      </fieldset>
    </div>
  );
}

export function activeFilterCount(params: URLSearchParams): number {
  return (
    ['city', 'type', 'areaMin', 'areaMax', 'budgetMax', 'roomsMin'].filter((k) => params.get(k)).length +
    (params.get('must')?.split(',').filter(Boolean).length ?? 0)
  );
}
