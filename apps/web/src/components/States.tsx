import type { ReactNode } from 'react';
import { Mascot } from './Mascot';

export function ResultsSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <ul className="results" aria-hidden="true">
      {Array.from({ length: rows }, (_, i) => (
        <li key={i}>
          <div className="row">
            <div className="row__photo skeleton" />
            <div className="row__facts">
              <div className="skeleton skeleton--title" />
              <div className="skeleton skeleton--text skeleton--short" />
              <div className="skeleton skeleton--text" />
            </div>
            <div className="row__cost">
              <div className="skeleton skeleton--amount" />
              <div className="skeleton skeleton--bar" />
            </div>
          </div>
        </li>
      ))}
    </ul>
  );
}

export function EmptyState({ title, children, action }: { title: string; children: ReactNode; action?: ReactNode }) {
  return (
    <div className="state" role="status">
      <Mascot size={72} className="state__mascot" />
      <h2>{title}</h2>
      <p>{children}</p>
      {action}
    </div>
  );
}

export function ErrorState({
  title,
  children,
  onRetry,
  retryLabel = 'Try again',
}: {
  title: string;
  children: ReactNode;
  onRetry?: () => void;
  retryLabel?: string;
}) {
  return (
    <div className="state state--error" role="alert">
      <Mascot size={72} className="state__mascot" />
      <h2>{title}</h2>
      <p>{children}</p>
      {onRetry && (
        <button type="button" className="button button--ghost" onClick={onRetry}>
          {retryLabel}
        </button>
      )}
    </div>
  );
}
