import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { BookmarkCheck, ChevronDown, Info, SlidersHorizontal } from 'lucide-react';
import { preferencesToParams, type Interpretation } from '@estate/shared';
import { ApiError, interpretText, listingsUrl, trackSearchEvent, useRemote, type ListingsResponse } from '../lib/api';
import { count } from '../lib/format';
import { applyPatch, clearedParams, useMinWidth, type ParamsPatch } from '../lib/params';
import { preferencesFromParams, useProfile } from '../lib/profile';
import { ClarifyQuestion } from '../components/ClarifyQuestion';
import { activeFilterCount, Filters } from '../components/Filters';
import { ListingRow } from '../components/ListingRow';
import { Pagination } from '../components/Pagination';
import { SearchBar } from '../components/SearchBar';
import { EmptyState, ErrorState, ResultsSkeleton } from '../components/States';
import { Suggestions } from '../components/Suggestions';
import { Understood } from '../components/Understood';

const SORT_LABELS = {
  relevance: 'Best match',
  price_asc: 'Cheapest first',
  price_desc: 'Most expensive first',
  area_desc: 'Largest first',
  newest: 'Newest first',
} as const;

/** Same breakpoint as `@container page (min-width: 56rem)` in styles.css: filters become a sidebar. */
const SIDEBAR_MIN_REM = 56;

export function SearchPage() {
  const [params, setParams] = useSearchParams();
  const [reload, setReload] = useState(0);
  const [reading, setReading] = useState<'idle' | 'busy' | 'error'>('idle');
  const [understood, setUnderstood] = useState<Interpretation | null>(null);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const resultsRef = useRef<HTMLHeadingElement>(null);
  const layoutRef = useRef<HTMLDivElement>(null);
  const sidebar = useMinWidth(layoutRef, SIDEBAR_MIN_REM);

  const transaction = params.get('transaction') ?? 'RENT';
  const eventId = params.get('ev');
  const page = Number(params.get('page') ?? 1);
  const filterCount = activeFilterCount(params);
  const remote = useRemote<ListingsResponse>(listingsUrl(params), reload);

  useEffect(() => {
    document.title = 'Lokum — rooms and flats by real monthly cost';
  }, []);

  /** Any filter change resets to page 1. Changing what the chat understood counts as an edit (success metric). */
  const update = (patch: ParamsPatch) => {
    if (Object.keys(patch).some((k) => k !== 'page' && k !== 'sort')) trackSearchEvent(eventId, { editedChips: true });
    const next = applyPatch(params, patch);
    if (!('page' in patch)) next.delete('page');
    setParams(next);
  };
  const clearFilters = () => setParams(clearedParams(transaction));
  const hrefFor = (p: number) => `/search?${applyPatch(params, { page: p === 1 ? null : String(p) }).toString()}`;

  const [sentence, setSentence] = useState('');
  const ask = async (text: string) => {
    setSentence(text);
    setReading('busy');
    try {
      const result = await interpretText(text);
      const ev: Record<string, string> = result.eventId ? { ev: String(result.eventId) } : {};
      // The sentence did not say rent or buy, but the app bar already does: answer the question from it.
      const fromMode =
        result.clarify && transaction === 'SELL' ? result.clarify.options.find((o) => o.params.transaction === 'SELL') : undefined;
      if (fromMode) {
        setUnderstood({ ...result, clarify: null });
        setParams({ ...fromMode.params, ...ev });
      } else {
        setUnderstood(result);
        setParams({ ...preferencesToParams(result.preferences), ...ev });
      }
      setReading('idle');
    } catch {
      setReading('error');
    }
  };

  // A sentence typed on the home page arrives in navigation state; read it once.
  const location = useLocation();
  const navigate = useNavigate();
  const pending = (location.state as { ask?: string } | null)?.ask;
  useEffect(() => {
    if (!pending) return;
    navigate({ search: location.search }, { replace: true, state: null });
    ask(pending);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- run once per sentence handed over
  }, [pending]);

  // After paging, move focus to the results heading so keyboard and screen reader users land on the new page.
  const firstRender = useRef(true);
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    resultsRef.current?.focus();
  }, [page]);

  // Report how many results a chat search produced, once per event. Only a response for the current URL counts:
  // right after navigation the previous results are still in state.
  const reported = useRef<string | null>(null);
  useEffect(() => {
    if (remote.status === 'ok' && remote.url === listingsUrl(params) && eventId && reported.current !== eventId) {
      reported.current = eventId;
      trackSearchEvent(eventId, { resultCount: remote.data.total });
    }
  }, [remote, eventId, params]);

  // Notes and the rent-or-buy question belong to the sentence that produced them; hide them once the user moves on.
  const showUnderstood = understood !== null && eventId === String(understood.eventId);
  const badRequest = remote.status === 'error' && remote.error instanceof ApiError && remote.error.status === 400;

  return (
    <>
      <div className="search-head">
        <h1>
          {transaction === 'RENT'
            ? 'Rooms and flats to rent, by what you really pay each month'
            : 'Flats for sale, compared by price per m²'}
        </h1>
        <div data-ask-anchor>
          <SearchBar onAsk={ask} sentence={sentence} busy={reading === 'busy'} failed={reading === 'error'} />
        </div>
        {showUnderstood && understood.clarify && (
          <ClarifyQuestion
            clarify={understood.clarify}
            transaction={transaction}
            onPick={(choice) => {
              setUnderstood({ ...understood, clarify: null });
              setParams({ ...choice, ev: String(understood.eventId) });
            }}
          />
        )}
        <Understood
          params={params}
          resolution={remote.status === 'ok' ? remote.data.resolution : null}
          update={(patch) => {
            update(patch);
            // The removed chip's button is gone; move focus to the result count, which announces the new total.
            requestAnimationFrame(() => resultsRef.current?.focus());
          }}
        />
        {(filterCount > 0 || params.has('priceLevel')) && <SaveAsProfile params={params} />}
        {showUnderstood && understood.notes.length > 0 && (
          <ul className="understood__notes">
            {understood.notes.map((n) => (
              <li key={n}>
                <Info size={14} aria-hidden="true" /> {n}
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="search-layout" ref={layoutRef}>
        <details
          className="filters-panel"
          data-sidebar={sidebar || undefined}
          open={sidebar || filtersOpen}
          onToggle={(e) => {
            const el = e.currentTarget;
            if (sidebar && !el.open)
              el.open = true; // the sidebar cannot be collapsed
            else if (!sidebar) setFiltersOpen(el.open);
          }}
        >
          <summary tabIndex={sidebar ? -1 : undefined}>
            <span className="inline-icon">
              <SlidersHorizontal size={18} aria-hidden="true" /> Filters{filterCount ? ` (${filterCount})` : ''}
            </span>
            {!sidebar && <ChevronDown size={18} aria-hidden="true" className="filters-panel__chevron" />}
          </summary>
          <Filters params={params} update={update} />
        </details>

        <section aria-labelledby="results-heading" data-stale={reading === 'busy' || undefined}>
          <div className="results-meta">
            <h2 id="results-heading" className="results-meta__count" tabIndex={-1} ref={resultsRef} aria-live="polite">
              {remote.status === 'ok'
                ? `${count(remote.data.total)} ${remote.data.total === 1 ? 'offer' : 'offers'}`
                : remote.status === 'loading'
                  ? 'Searching…'
                  : 'Results'}
            </h2>
            <label className="inline-icon">
              <span className="field__label">Sort</span>
              <select
                className="select"
                value={params.get('sort') ?? 'relevance'}
                onChange={(e) => update({ sort: e.target.value === 'relevance' ? null : e.target.value })}
              >
                {Object.entries(SORT_LABELS).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {remote.status === 'loading' && <ResultsSkeleton />}
          {remote.status === 'error' && (
            <ErrorState
              title="We could not load offers"
              {...(badRequest ? { retryLabel: 'Clear filters', onRetry: clearFilters } : { onRetry: () => setReload((n) => n + 1) })}
            >
              {badRequest
                ? 'One of the filters has a value we cannot use. Clear the filters and try again.'
                : 'We could not reach the offers just now. Try again in a moment.'}
            </ErrorState>
          )}
          {remote.status === 'ok' && remote.data.total === 0 && (
            <EmptyState
              title="No offers match all of these filters"
              action={
                <>
                  <Suggestions items={remote.data.resolution.suggestions} apply={update} />
                  {(filterCount > 0 || params.has('q') || params.has('priceLevel')) && (
                    <button type="button" className="link-button" onClick={clearFilters}>
                      Clear all filters
                    </button>
                  )}
                </>
              }
            >
              {remote.data.resolution.suggestions.length
                ? 'Changing just one of them would help:'
                : 'Widening the size range or the budget usually helps. Must-have features only match offers that state them.'}
            </EmptyState>
          )}
          {remote.status === 'ok' && remote.data.total > 0 && (
            <>
              {remote.data.resolution.relaxed.length > 0 && (
                <div className="notice notice--stack relaxed" role="status">
                  <Info size={16} aria-hidden="true" />
                  <div>
                    <p className="notice__title">Nothing matched everything, so we loosened the search</p>
                    <ul>
                      {remote.data.resolution.relaxed.map((r) => (
                        <li key={r}>{r}</li>
                      ))}
                    </ul>
                  </div>
                </div>
              )}
              <ul className="results" key={params.toString()}>
                {remote.data.items.map((l, i) => (
                  <ListingRow
                    key={l.id}
                    listing={l}
                    index={i}
                    search={params.toString()}
                    onOpen={() =>
                      trackSearchEvent(eventId, {
                        openedListingId: l.id,
                        openedRank: (remote.data.page - 1) * remote.data.pageSize + i + 1,
                      })
                    }
                  />
                ))}
              </ul>
              <Pagination page={remote.data.page} pageCount={Math.ceil(remote.data.total / remote.data.pageSize)} hrefFor={hrefFor} />
            </>
          )}
        </section>
      </div>
    </>
  );
}

/** Saves the current filters as the For you profile. */
function SaveAsProfile({ params }: { params: URLSearchParams }) {
  const { save } = useProfile();
  const [savedFor, setSavedFor] = useState<string | null>(null);
  return (
    <p className="save-profile" aria-live="polite">
      {savedFor === params.toString() ? (
        <>
          <BookmarkCheck size={16} aria-hidden="true" /> Saved. <Link to="/for-you">See offers picked for you</Link>
        </>
      ) : (
        <button
          type="button"
          className="link-button"
          onClick={() => {
            const profile = preferencesFromParams(params);
            if (profile) {
              save(profile);
              setSavedFor(params.toString());
            }
          }}
        >
          Save as my preferences
        </button>
      )}
    </p>
  );
}
