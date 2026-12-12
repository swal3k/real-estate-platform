import { useCallback, useEffect, useState } from 'react';
import { ListingsQuery, Preferences, queryToPreferences } from '@estate/shared';

/**
 * The profile is just saved Preferences, kept in this browser only: no account, nothing personal leaves the device
 * except the preferences sent with each recommendations request. Versioned key; invalid data is ignored, not trusted.
 */
const KEY = 'lokum.profile.v1';

export function loadProfile(): Preferences | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const parsed = Preferences.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : null;
  } catch {
    return null; // storage blocked (private mode) or corrupted JSON
  }
}

export function useProfile() {
  const [profile, setProfile] = useState<Preferences | null>(() => loadProfile());

  // Keep tabs in sync.
  useEffect(() => {
    const onStorage = (e: StorageEvent) => e.key === KEY && setProfile(loadProfile());
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const save = useCallback((p: Preferences) => {
    try {
      localStorage.setItem(KEY, JSON.stringify(p));
    } catch {
      /* storage unavailable: keep it for this visit */
    }
    setProfile(p);
  }, []);

  const forget = useCallback(() => {
    try {
      localStorage.removeItem(KEY);
    } catch {
      /* ignore */
    }
    setProfile(null);
  }, []);

  return { profile, save, forget };
}

/** The current search URL as a profile (for "Save as my preferences"). */
export function preferencesFromParams(params: URLSearchParams): Preferences | null {
  const q = ListingsQuery.safeParse(Object.fromEntries(params));
  return q.success ? queryToPreferences(q.data) : null;
}
