import { Fragment } from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft, ChevronRight } from 'lucide-react';

/** Page links (not buttons) so pages are shareable and the browser's back button works. */
export function Pagination({ page, pageCount, hrefFor }: { page: number; pageCount: number; hrefFor: (p: number) => string }) {
  if (pageCount <= 1) return null;
  const pages = Array.from({ length: pageCount }, (_, i) => i + 1).filter((p) => p === 1 || p === pageCount || Math.abs(p - page) <= 1);

  return (
    <nav className="pagination" aria-label="Results pages">
      {page > 1 ? (
        <Link to={hrefFor(page - 1)} aria-label="Previous page">
          <ChevronLeft size={18} aria-hidden="true" />
        </Link>
      ) : (
        <span aria-disabled="true">
          <ChevronLeft size={18} aria-hidden="true" />
        </span>
      )}
      {pages.map((p, i) => (
        <Fragment key={p}>
          {i > 0 && p - pages[i - 1]! > 1 && <span aria-hidden="true">…</span>}
          <Link to={hrefFor(p)} aria-current={p === page ? 'page' : undefined} aria-label={`Page ${p}`}>
            {p}
          </Link>
        </Fragment>
      ))}
      {page < pageCount ? (
        <Link to={hrefFor(page + 1)} aria-label="Next page">
          <ChevronRight size={18} aria-hidden="true" />
        </Link>
      ) : (
        <span aria-disabled="true">
          <ChevronRight size={18} aria-hidden="true" />
        </span>
      )}
    </nav>
  );
}
