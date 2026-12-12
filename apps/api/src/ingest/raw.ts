import { fileURLToPath } from 'node:url';

/** data/raw at the repo root (gitignored). */
export const RAW_DIR = fileURLToPath(new URL('../../../../data/raw', import.meta.url));

export interface SearchItem {
  id: string;
  slug: string;
  estate: 'FLAT' | 'ROOM';
  transaction: 'RENT' | 'SELL';
  isCrossListed: boolean;
  isPromoted: boolean;
}

/**
 * otodom's internal offer JSON. Typed loosely on purpose: it is a third-party format that changes without notice,
 * and extract.ts validates every field it reads.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type OtodomAd = Record<string, any>;

/** One file in data/raw: a whitelisted subset of otodom's offer JSON. */
export interface RawOffer {
  segment: string;
  fetchedAt: string;
  searchItem: SearchItem;
  ad: OtodomAd;
}
