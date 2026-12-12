import { ArrowRight } from 'lucide-react';
import type { Suggestion } from '@estate/shared';
import { count } from '../lib/format';

/**
 * Zero-result suggestions: each button removes one condition and shows how many offers that gives.
 * Counts come from the server, so a suggestion never leads to another empty page.
 */
export function Suggestions({ items, apply }: { items: Suggestion[]; apply: (patch: Suggestion['patch']) => void }) {
  if (!items.length) return null;
  return (
    <ul className="suggestions" aria-label="Ways to get results">
      {items.map((s) => (
        <li key={s.label}>
          <button type="button" className="suggestion" onClick={() => apply(s.patch)}>
            <span className="suggestion__label">{s.label}</span>
            <span className="suggestion__count">
              {count(s.count)} {s.count === 1 ? 'offer' : 'offers'}
              <ArrowRight size={16} aria-hidden="true" />
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}
