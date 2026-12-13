import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { Heart } from 'lucide-react';
import type { ListingSummary } from '@estate/shared';
import { ApiError, listingsBatchUrl } from '../lib/api';
import { useSaved } from '../lib/saved';
import { ListingRow } from './ListingRow';
import { ResultsSkeleton } from './States';

const SHOWN = 24;

/**
 * Offers saved with the heart, newest first. The ids live only in this browser and are fetched in one request;
 * loaded offers are kept, so removing a heart takes the row away at once without a refetch.
 * Offers that no longer exist are dropped from the saved list.
 */
export function SavedOffers() {
  const { saved, toggle } = useSaved();
  const { hash } = useLocation();
  const [byId, setById] = useState<Record<string, ListingSummary>>({});
  const [failed, setFailed] = useState(false);
  const ref = useRef<HTMLElement>(null);

  const ids = saved.slice(0, SHOWN);
  const missing = ids.filter((id) => !byId[id]);
  const missingKey = missing.join(',');

  useEffect(() => {
    if (!missingKey) return;
    const ctrl = new AbortController();
    setFailed(false);
    const want = missingKey.split(',');
    fetch(listingsBatchUrl(want), { signal: ctrl.signal })
      .then(async (res) => {
        if (!res.ok) throw new ApiError(res.status, res.statusText);
        const { items } = (await res.json()) as { items: ListingSummary[] };
        const next: Record<string, ListingSummary> = {};
        for (const l of items) next[String(l.id)] = l;
        setById((prev) => ({ ...prev, ...next }));
        // Ids the source no longer has are dropped from the saved list.
        for (const id of want) if (!next[id]) toggle(id);
      })
      .catch((error: Error) => error.name !== 'AbortError' && setFailed(true));
    return () => ctrl.abort();
  }, [missingKey, toggle]);

  // The header's heart links to /for-you#saved.
  const wantsFocus = hash === '#saved';
  useEffect(() => {
    if (wantsFocus) ref.current?.scrollIntoView({ block: 'start' });
  }, [wantsFocus]);

  if (saved.length === 0 && !wantsFocus) return null;

  const loaded = ids.map((id) => byId[id]).filter((l): l is ListingSummary => Boolean(l));

  return (
    <section className="saved" id="saved" ref={ref} aria-labelledby="saved-h" aria-busy={missing.length > 0 && !failed}>
      <h2 id="saved-h" className="results-meta__count">
        {saved.length === 0 ? 'Saved offers' : saved.length === 1 ? '1 saved offer' : `${saved.length} saved offers`}
      </h2>
      {saved.length === 0 ? (
        <p className="saved__empty">
          <Heart size={18} aria-hidden="true" />
          Nothing saved yet. Tap the heart on any offer to keep it here, in this browser only.
        </p>
      ) : (
        <>
          {failed && <p className="notice">Some saved offers could not be loaded. Try again in a moment.</p>}
          <ul className="results">
            {loaded.map((l, i) => (
              <ListingRow key={l.id} listing={l} index={i} search="" reasons={[]} />
            ))}
          </ul>
          {missing.length > 0 && !failed && <ResultsSkeleton rows={Math.min(missing.length, 2)} />}
          {saved.length > SHOWN && <p className="muted">Showing the {SHOWN} most recently saved.</p>}
        </>
      )}
    </section>
  );
}
