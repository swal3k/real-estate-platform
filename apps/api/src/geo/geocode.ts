/**
 * "near X" -> coordinates. Order: known places (offline, handles abbreviations) -> MySQL cache -> OpenStreetMap Nominatim.
 * Nominatim usage policy: at most 1 request per second, an identifying User-Agent, results cached. Misses are cached
 * too, so a typo is not sent again. Any failure returns null: the search then runs without distance and says so.
 */
import type { Pool, RowDataPacket } from 'mysql2/promise';
import { findKnownPlace, fold } from './places.js';

interface GeocodeCacheRow extends RowDataPacket {
  lat: string | null;
  lng: string | null;
  label: string | null;
}

export interface Place {
  label: string;
  lat: number;
  lng: number;
  city: string | null;
  source: 'known' | 'cache' | 'osm';
}

const USER_AGENT = 'lokum-listings-prototype/0.1 (local demo)';
let lastCall = 0;

async function nominatim(query: string): Promise<{ lat: number; lng: number; label: string } | null> {
  const wait = lastCall + 1100 - Date.now();
  if (wait > 0) await new Promise((r) => setTimeout(r, wait));
  lastCall = Date.now();
  const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&countrycodes=pl&q=${encodeURIComponent(query)}`;
  const res = await fetch(url, { headers: { 'User-Agent': USER_AGENT, 'Accept-Language': 'pl,en' }, signal: AbortSignal.timeout(5000) });
  if (!res.ok) throw new Error(`nominatim ${res.status}`);
  const [hit] = (await res.json()) as { lat: string; lon: string; display_name: string }[];
  return hit ? { lat: Number(hit.lat), lng: Number(hit.lon), label: hit.display_name.split(',').slice(0, 2).join(',') } : null;
}

export async function geocode(pool: Pool, label: string, city?: string): Promise<Place | null> {
  const known = findKnownPlace(label, city);
  if (known) return { label: known.name, lat: known.lat, lng: known.lng, city: known.city, source: 'known' };

  const query = city && !fold(label).includes(fold(city)) ? `${label}, ${city}` : label;
  const key = fold(query).slice(0, 255);
  const [[cached]] = await pool.query<GeocodeCacheRow[]>('SELECT lat, lng, label FROM geocode_cache WHERE query = ?', [key]);
  if (cached)
    return cached.lat === null
      ? null
      : { label: cached.label ?? label, lat: Number(cached.lat), lng: Number(cached.lng), city: city ?? null, source: 'cache' };

  try {
    const hit = await nominatim(query);
    await pool.query('INSERT IGNORE INTO geocode_cache (query, lat, lng, label) VALUES (?, ?, ?, ?)', [
      key,
      hit?.lat ?? null,
      hit?.lng ?? null,
      hit?.label ?? null,
    ]);
    return hit ? { ...hit, city: city ?? null, source: 'osm' } : null;
  } catch {
    return null; // network down or rate-limited: not cached, so a later search can retry
  }
}
