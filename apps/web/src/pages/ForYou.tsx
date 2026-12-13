import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Info } from 'lucide-react';
import { preferencesToParams, type Preferences, type RecommendationsResponse } from '@estate/shared';
import { ApiError, type Remote } from '../lib/api';
import { count } from '../lib/format';
import { applyPatch } from '../lib/params';
import { preferencesFromParams, useProfile } from '../lib/profile';
import { Suggestions } from '../components/Suggestions';
import { chipsFor } from '../components/Understood';
import { ListingRow } from '../components/ListingRow';
import { Onboarding } from '../components/Onboarding';
import { SavedOffers } from '../components/SavedOffers';
import { EmptyState, ErrorState, ResultsSkeleton } from '../components/States';

export function useRecommendations(profile: Preferences | null, reload: number, limit = 6): Remote<RecommendationsResponse> {
  const [state, setState] = useState<Remote<RecommendationsResponse>>({ status: 'loading' });
  const body = profile ? JSON.stringify({ preferences: profile, limit }) : null;
  useEffect(() => {
    if (!body) return;
    const ctrl = new AbortController();
    setState({ status: 'loading' });
    fetch('/api/recommendations', { method: 'POST', headers: { 'content-type': 'application/json' }, body, signal: ctrl.signal })
      .then(async (res) => {
        if (!res.ok) throw new ApiError(res.status, `${res.status} ${res.statusText}`);
        setState({ status: 'ok', data: (await res.json()) as RecommendationsResponse, url: body });
      })
      .catch((error: Error) => error.name !== 'AbortError' && setState({ status: 'error', error }));
    return () => ctrl.abort();
  }, [body, reload]);
  return state;
}

export function ForYouPage() {
  const { profile, save, forget } = useProfile();
  const [editing, setEditing] = useState(false);
  const [reload, setReload] = useState(0);
  const remote = useRecommendations(editing ? null : profile, reload);
  const headingRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    document.title = 'For you — Lokum';
  }, []);

  if (!profile || editing) {
    return (
      <div className="for-you">
        <h1 tabIndex={-1} ref={headingRef}>
          For you
        </h1>
        <SavedOffers />
        <Onboarding
          initial={profile}
          onSave={(p) => {
            save(p);
            setEditing(false);
            requestAnimationFrame(() => headingRef.current?.focus());
          }}
          onCancel={profile ? () => setEditing(false) : undefined}
        />
      </div>
    );
  }

  const params = new URLSearchParams(preferencesToParams(profile));
  const chips = chipsFor(params, remote.status === 'ok' ? remote.data.resolution : null);

  return (
    <div className="for-you">
      <div className="for-you__head">
        <h1 tabIndex={-1} ref={headingRef}>
          For you
        </h1>
        <p className="for-you__profile">
          <span className="visually-hidden">Your saved preferences: </span>
          {chips.length ? chips.map((c) => c.label).join(' · ') : 'Anything to rent in Kraków or Warsaw'}
        </p>
        <div className="for-you__actions">
          <button type="button" className="button button--ghost button--small" onClick={() => setEditing(true)}>
            Edit preferences
          </button>
          <button
            type="button"
            className="button button--ghost button--small"
            onClick={() => {
              forget();
              requestAnimationFrame(() => headingRef.current?.focus());
            }}
          >
            Forget them
          </button>
        </div>
      </div>

      <SavedOffers />

      <section aria-labelledby="fy-results" aria-busy={remote.status === 'loading'}>
        <h2 id="fy-results" className="results-meta__count">
          {remote.status === 'ok'
            ? remote.data.total === 1
              ? '1 matching offer'
              : remote.data.items.length >= remote.data.total
                ? `${count(remote.data.total)} matching offers`
                : `Best ${remote.data.items.length} of ${count(remote.data.total)} matching offers`
            : 'Finding offers…'}
        </h2>

        {remote.status === 'loading' && <ResultsSkeleton rows={3} />}
        {remote.status === 'error' && (
          <ErrorState title="We could not load your offers" onRetry={() => setReload((n) => n + 1)}>
            The service did not respond. Try again in a moment.
          </ErrorState>
        )}
        {remote.status === 'ok' && remote.data.total === 0 && (
          <EmptyState
            title="Nothing fits all of this yet"
            action={
              <>
                <Suggestions
                  items={remote.data.resolution.suggestions}
                  apply={(patch) => {
                    // Suggestions are URL patches; apply one to the profile through the same URL shape.
                    const next = preferencesFromParams(applyPatch(new URLSearchParams(preferencesToParams(profile)), patch));
                    if (next) save(next);
                  }}
                />
                <button type="button" className="link-button" onClick={() => setEditing(true)}>
                  Edit preferences
                </button>
              </>
            }
          >
            {remote.data.resolution.suggestions.length
              ? 'Changing just one preference would help. This updates what you saved:'
              : 'Must-have features and a fixed budget remove the most offers. Try fewer must-haves or a higher budget.'}
          </EmptyState>
        )}
        {remote.status === 'ok' && remote.data.total > 0 && (
          <>
            {remote.data.resolution.relaxed.length > 0 && (
              <div className="notice notice--stack relaxed" role="status">
                <Info size={16} aria-hidden="true" />
                <div>
                  <p className="notice__title">Nothing matched everything, so we loosened your preferences for now</p>
                  <ul>
                    {remote.data.resolution.relaxed.map((r) => (
                      <li key={r}>{r}</li>
                    ))}
                  </ul>
                </div>
              </div>
            )}
            <ul className="results">
              {remote.data.items.map((l, i) => (
                <ListingRow key={l.id} listing={l} index={i} search="" reasons={l.reasons} />
              ))}
            </ul>
            {remote.data.total > remote.data.items.length && (
              <p>
                <Link to={`/search?${params.toString()}`}>See all {remote.data.total} matching offers</Link>
              </p>
            )}
          </>
        )}
      </section>
    </div>
  );
}
