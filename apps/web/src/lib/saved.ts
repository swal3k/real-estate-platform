import { useCallback, useSyncExternalStore } from 'react';

/**
 * Saved offers: only listing ids, kept in this browser (no account, nothing leaves the device).
 * One shared store, so the header count, the hearts on cards and the offer page stay in step.
 */
const KEY = 'lokum.saved.v1';
const MAX = 200;

let ids: readonly string[] = read();
const listeners = new Set<() => void>();

function read(): readonly string[] {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]');
    return Array.isArray(parsed) ? parsed.filter((v): v is string => typeof v === 'string').slice(0, MAX) : [];
  } catch {
    return []; // storage blocked (private mode) or corrupted JSON
  }
}

function write(next: readonly string[]) {
  ids = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    /* storage unavailable: keep it for this visit */
  }
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  // Keep tabs in sync.
  const onStorage = (e: StorageEvent) => {
    if (e.key !== KEY) return;
    ids = read();
    listener();
  };
  window.addEventListener('storage', onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener('storage', onStorage);
  };
}

/** Saved ids, newest first. */
export function useSaved() {
  const saved = useSyncExternalStore(subscribe, () => ids);
  const toggle = useCallback((id: string) => {
    write(ids.includes(id) ? ids.filter((v) => v !== id) : [id, ...ids].slice(0, MAX));
  }, []);
  return { saved, toggle, isSaved: (id: string) => saved.includes(id) };
}
