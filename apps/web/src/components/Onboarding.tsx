import { useId, useState, type FormEvent } from 'react';
import { FEATURES, Preferences, type Feature } from '@estate/shared';
import { FEATURE_LABELS } from '../lib/format';
import { CITIES } from './Filters';

type Kind = 'ROOM' | 'FLAT' | 'ANY';

/**
 * Five short questions, all optional except rent/buy. Each answer maps to exactly one preference; nothing else
 * is inferred. Free text "near" is resolved to coordinates by the server when recommendations load.
 */
export function Onboarding({
  initial,
  onSave,
  onCancel,
}: {
  initial: Preferences | null;
  onSave: (p: Preferences) => void;
  onCancel?: () => void;
}) {
  const id = useId();
  const [transaction, setTransaction] = useState<'RENT' | 'SELL'>(initial?.transaction ?? 'RENT');
  const [kind, setKind] = useState<Kind>(initial?.propertyType ?? 'ANY');
  const [city, setCity] = useState(initial?.city ?? '');
  const [budget, setBudget] = useState(initial?.budgetMax ? String(initial.budgetMax) : '');
  const [cheap, setCheap] = useState(initial?.priceLevel === 'low');
  const [near, setNear] = useState(initial?.near?.label ?? '');
  const [must, setMust] = useState<Set<Feature>>(new Set(initial?.mustHave ?? []));

  const rent = transaction === 'RENT';
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const budgetMax = cheap ? undefined : Number(budget.replace(/[^\d]/g, '')) || undefined;
    const keepNear = initial?.near && initial.near.label === near.trim() ? initial.near : undefined;
    onSave(
      Preferences.parse({
        transaction,
        propertyType: kind === 'ANY' || (!rent && kind === 'ROOM') ? undefined : kind,
        city: city || undefined,
        budgetMax,
        priceLevel: cheap && !budgetMax ? 'low' : undefined,
        near: near.trim() ? (keepNear ?? { label: near.trim() }) : undefined,
        mustHave: [...must],
        niceToHave: initial?.niceToHave ?? [],
        neighbourhood: initial?.neighbourhood ?? [],
        preferGoodCondition: initial?.preferGoodCondition ?? false,
      }),
    );
  };

  return (
    <form className="onboarding panel" onSubmit={submit} aria-labelledby={`${id}-h`}>
      <h2 id={`${id}-h`}>{initial ? 'Edit what you are looking for' : 'Tell us what you are looking for'}</h2>
      <p className="muted onboarding__intro">Saved only in this browser. No account, and you can change or forget it any time.</p>

      <fieldset className="q">
        <legend>Rent or buy?</legend>
        <div className="segmented">
          {(['RENT', 'SELL'] as const).map((t) => (
            <label key={t}>
              <input type="radio" name={`${id}-tr`} checked={transaction === t} onChange={() => setTransaction(t)} />
              <span>{t === 'RENT' ? 'Rent' : 'Buy'}</span>
            </label>
          ))}
        </div>
      </fieldset>

      {rent && (
        <fieldset className="q">
          <legend>What kind of place?</legend>
          <div className="chips">
            {(
              [
                ['ROOM', 'A room in a shared flat'],
                ['FLAT', 'A whole flat'],
                ['ANY', 'Either'],
              ] as const
            ).map(([v, label]) => (
              <label className="chip" key={v}>
                <input type="radio" name={`${id}-kind`} checked={kind === v} onChange={() => setKind(v)} />
                <span>{label}</span>
              </label>
            ))}
          </div>
        </fieldset>
      )}

      <div className="q">
        <label className="field__label" htmlFor={`${id}-city`}>
          City
        </label>
        <select id={`${id}-city`} className="select" value={city} onChange={(e) => setCity(e.target.value)}>
          <option value="">Kraków or Warszawa</option>
          {CITIES.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
      </div>

      <div className="q">
        <label className="field__label" htmlFor={`${id}-budget`}>
          {rent ? 'Most you want to pay a month, everything included (zł)' : 'Most you want to pay (zł)'}
        </label>
        <input
          id={`${id}-budget`}
          className="input"
          inputMode="numeric"
          placeholder={rent ? 'e.g. 1800' : 'e.g. 600000'}
          value={budget}
          onChange={(e) => setBudget(e.target.value)}
          disabled={cheap}
        />
        <label className="check">
          <input type="checkbox" checked={cheap} onChange={(e) => setCheap(e.target.checked)} />
          <span>No fixed number, just the cheaper ones</span>
        </label>
      </div>

      <div className="q">
        <label className="field__label" htmlFor={`${id}-near`}>
          A place you go to every day <span className="muted">(optional)</span>
        </label>
        <input
          id={`${id}-near`}
          className="input"
          placeholder="e.g. WEiTI, AGH, or a street"
          value={near}
          onChange={(e) => setNear(e.target.value)}
          aria-describedby={`${id}-near-hint`}
        />
        <p id={`${id}-near-hint`} className="hint">
          We show offers within 3 km in a straight line.
        </p>
      </div>

      <fieldset className="q">
        <legend>
          Must have <span className="muted">(optional)</span>
        </legend>
        <div className="chips">
          {FEATURES.map((f) => (
            <label className="chip" key={f}>
              <input
                type="checkbox"
                checked={must.has(f)}
                onChange={() => {
                  const next = new Set(must);
                  if (next.has(f)) next.delete(f);
                  else next.add(f);
                  setMust(next);
                }}
              />
              <span>{FEATURE_LABELS[f]}</span>
            </label>
          ))}
        </div>
        <p className="hint">Only offers that state these are shown, so pick only what you cannot live without.</p>
      </fieldset>

      <div className="onboarding__actions">
        <button className="button" type="submit">
          {initial ? 'Save' : 'Show my offers'}
        </button>
        {onCancel && (
          <button className="button button--ghost" type="button" onClick={onCancel}>
            Cancel
          </button>
        )}
      </div>
    </form>
  );
}
