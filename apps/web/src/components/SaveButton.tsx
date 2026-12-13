import { Heart } from 'lucide-react';
import { useSaved } from '../lib/saved';

/** Heart toggle for one offer. The state is announced by aria-pressed; the label names the offer. */
export function SaveButton({ id, title, className = '' }: { id: number | string; title: string; className?: string }) {
  const { isSaved, toggle } = useSaved();
  const key = String(id);
  const saved = isSaved(key);
  return (
    <button
      type="button"
      className={`save-button ${className}`.trim()}
      aria-pressed={saved}
      aria-label={`Save ${title}`}
      title={saved ? 'Saved' : 'Save'}
      onClick={(e) => {
        e.preventDefault(); // inside card links
        e.stopPropagation();
        toggle(key);
      }}
    >
      <Heart size={20} aria-hidden="true" fill={saved ? 'currentColor' : 'none'} />
    </button>
  );
}
