import { useEffect, useState, type RefObject } from 'react';

/** A change to the search URL: a string sets the param, null removes it. */
export type ParamsPatch = Record<string, string | null>;
export type UpdateParams = (patch: ParamsPatch) => void;

export function applyPatch(params: URLSearchParams, patch: ParamsPatch): URLSearchParams {
  const next = new URLSearchParams(params);
  for (const [key, value] of Object.entries(patch)) {
    if (value === null || value === '') next.delete(key);
    else next.set(key, value);
  }
  return next;
}

/** Params with every filter removed; the rent/buy choice is kept because it is not a filter. */
export function clearedParams(transaction: string): Record<string, string> {
  return transaction === 'RENT' ? {} : { transaction };
}

/** True while the element is at least `minRem` wide. Follows resizing and text zoom. */
export function useMinWidth(ref: RefObject<HTMLElement | null>, minRem: number): boolean {
  const [wide, setWide] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => setWide(el.clientWidth >= minRem * parseFloat(getComputedStyle(document.documentElement).fontSize));
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [ref, minRem]);
  return wide;
}
