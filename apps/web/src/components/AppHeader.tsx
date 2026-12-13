import { useEffect, useState } from 'react';
import { ArrowRight, Heart, Sparkles } from 'lucide-react';
import { Link, NavLink, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import type { ListingsResponse } from '@estate/shared';
import { trackSearchEvent, useRemote } from '../lib/api';
import { applyPatch } from '../lib/params';
import { useSaved } from '../lib/saved';
import { LogoMark } from './Logo';

type Transaction = 'RENT' | 'SELL';

/**
 * Sticky app bar, modelled on the biolokalnie nav: brand and the rent/buy mode on the left,
 * saved offers (round button with a count) and the For you call to action on the right.
 * The mode lives in the URL (`transaction`), so it is shareable and the search page reads it directly.
 */
export function AppHeader() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const onSearch = pathname === '/search';
  const modeInUrl = pathname === '/' || onSearch;
  const transaction: Transaction = modeInUrl && params.get('transaction') === 'SELL' ? 'SELL' : 'RENT';

  const choose = (t: Transaction) => {
    const patch = { transaction: t === 'RENT' ? null : t, page: null };
    if (onSearch) {
      trackSearchEvent(params.get('ev'), { editedChips: true });
      setParams(applyPatch(params, patch));
    } else if (pathname === '/') {
      setParams(applyPatch(params, patch), { replace: true });
    } else {
      navigate(t === 'RENT' ? '/search' : '/search?transaction=SELL');
    }
  };

  // How many offers each mode has, shown as a small tag on the switch.
  const rentCount = useRemote<ListingsResponse>('/api/listings?transaction=RENT&pageSize=1');
  const sellCount = useRemote<ListingsResponse>('/api/listings?transaction=SELL&pageSize=1');
  const countOf = (t: Transaction) => {
    const r = t === 'RENT' ? rentCount : sellCount;
    return r.status === 'ok' ? r.data.total : null;
  };

  // The bar is borderless over the top of the page and gets its edge once content scrolls under it.
  const { saved } = useSaved();

  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <header className={scrolled ? 'app-bar app-bar--scrolled' : 'app-bar'}>
      <div className="app-bar__inner">
        <Link className="wordmark" to="/">
          <LogoMark />
          Lokum
        </Link>
        <div className="mode-switch" data-active={transaction} role="group" aria-label="Rent or buy">
          <span className="mode-switch__thumb" aria-hidden="true" />
          {(['RENT', 'SELL'] as const).map((t) => (
            <button key={t} type="button" aria-pressed={transaction === t} onClick={() => choose(t)}>
              {t === 'RENT' ? 'Rent' : 'Buy'}
              {countOf(t) !== null && (
                <span className="mode-switch__tag" aria-hidden="true">
                  {countOf(t)}
                </span>
              )}
            </button>
          ))}
        </div>
        <Link
          className="app-bar__saved"
          to="/for-you#saved"
          aria-label={saved.length === 0 ? 'Saved offers, none yet' : `Saved offers, ${saved.length}`}
        >
          <Heart size={19} aria-hidden="true" />
          {saved.length > 0 && (
            <span className="app-bar__count" key={saved.length} aria-hidden="true">
              {saved.length}
            </span>
          )}
        </Link>
        <NavLink className="app-bar__cta" to="/for-you">
          <Sparkles className="app-bar__cta-icon" size={17} aria-hidden="true" />
          <span className="app-bar__cta-label">For you</span>
          <ArrowRight className="app-bar__cta-arrow" size={16} aria-hidden="true" />
        </NavLink>
      </div>
    </header>
  );
}
