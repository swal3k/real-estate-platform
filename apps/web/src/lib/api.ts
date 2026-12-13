import { useEffect, useState } from 'react';
import type { Interpretation, ListingDetail, ListingsResponse } from '@estate/shared';

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

async function getJson<T>(url: string, signal: AbortSignal): Promise<T> {
  const res = await fetch(url, { signal });
  if (!res.ok) throw new ApiError(res.status, `${res.status} ${res.statusText}`);
  return res.json() as Promise<T>;
}

export type Remote<T> = { status: 'loading' } | { status: 'error'; error: Error } | { status: 'ok'; data: T; url: string };

/** Fetches on key change, aborts stale requests, keeps the shape explicit so every state gets rendered. */
export function useRemote<T>(url: string | null, reloadKey = 0): Remote<T> {
  const [state, setState] = useState<Remote<T>>({ status: 'loading' });
  useEffect(() => {
    if (!url) return;
    const ctrl = new AbortController();
    setState({ status: 'loading' });
    getJson<T>(url, ctrl.signal).then(
      (data) => setState({ status: 'ok', data, url }),
      (error: Error) => {
        if (error.name !== 'AbortError') setState({ status: 'error', error });
      },
    );
    return () => ctrl.abort();
  }, [url, reloadKey]);
  return state;
}

export const listingsUrl = (params: URLSearchParams) => `/api/listings?${params.toString()}`;
export const listingsBatchUrl = (ids: string[]) => `/api/listings/batch?ids=${ids.map(encodeURIComponent).join(',')}`;
export const listingUrl = (id: string) => `/api/listings/${encodeURIComponent(id)}`;
export type { Interpretation, ListingDetail, ListingsResponse };

export async function interpretText(text: string, signal?: AbortSignal): Promise<Interpretation> {
  const res = await fetch('/api/interpret', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ text }),
    signal,
  });
  if (!res.ok) throw new ApiError(res.status, `${res.status} ${res.statusText}`);
  return res.json() as Promise<Interpretation>;
}

/** Fire-and-forget update of a search event (success metric). Never blocks or breaks the UI. */
export function trackSearchEvent(
  id: string | null,
  patch: { resultCount?: number; openedListingId?: number; openedRank?: number; editedChips?: true },
) {
  if (!id) return;
  fetch(`/api/search-events/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(patch),
    keepalive: true,
  }).catch(() => {});
}

/** otodom's CDN resizes on the fly; thumbnails are ~3x lighter than originals. */
export function sized(url: string | null, w: number, h: number): string | undefined {
  return url ? `${url};s=${w}x${h};q=80` : undefined;
}
