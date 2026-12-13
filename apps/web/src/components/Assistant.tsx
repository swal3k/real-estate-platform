import { useEffect, useId, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { Mascot } from './Mascot';
import { SearchBar } from './SearchBar';

const SUGGESTIONS = ['Room near Politechnika up to 1800 zł', 'Flat in Kraków with a balcony'];

/**
 * The guide as a chat launcher in the corner. It stays out of the way while the page's own search field is on
 * screen (pages mark it with `data-ask-anchor`) and appears once that field scrolls away, or on pages without one.
 * A sentence asked here goes to the search page, exactly like one typed in the main field.
 */
export function Assistant() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [anchorVisible, setAnchorVisible] = useState(false);
  const [open, setOpen] = useState(false);
  const launcherRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const panelId = useId();

  useEffect(() => {
    const anchor = document.querySelector('[data-ask-anchor]');
    if (!anchor) {
      setAnchorVisible(false);
      return;
    }
    const io = new IntersectionObserver(([entry]) => setAnchorVisible(entry?.isIntersecting ?? false), { threshold: 0 });
    io.observe(anchor);
    return () => io.disconnect();
  }, [pathname]);

  useEffect(() => setOpen(false), [pathname]);

  useEffect(() => {
    if (open) panelRef.current?.querySelector<HTMLInputElement>('input[type="search"]')?.focus();
  }, [open]);

  const close = () => {
    setOpen(false);
    launcherRef.current?.focus();
  };

  const ask = (sentence: string) => {
    const keepsMode = pathname === '/' || pathname === '/search';
    const mode = keepsMode && params.get('transaction') === 'SELL' ? '?transaction=SELL' : '';
    setOpen(false);
    if (pathname === '/search') window.scrollTo({ top: 0 });
    navigate(`/search${mode}`, { state: { ask: sentence } });
  };

  const shown = open || !anchorVisible;

  return (
    <div className="assistant" data-shown={shown} inert={!shown}>
      {open && (
        <div
          ref={panelRef}
          id={panelId}
          className="assistant__panel"
          role="dialog"
          aria-labelledby={titleId}
          onKeyDown={(e) => {
            if (e.key === 'Escape') close();
          }}
        >
          <div className="assistant__head">
            <Mascot size={40} />
            <div>
              <p id={titleId} className="assistant__name">
                Lokum guide
              </p>
              <p className="assistant__status">Reads your sentence, shows the filters</p>
            </div>
            <button type="button" className="assistant__close" onClick={close} aria-label="Close the guide">
              <X size={18} aria-hidden="true" />
            </button>
          </div>
          <p className="assistant__bubble">
            Hi! Tell me what you are looking for, in your own words. I will turn it into filters and point out the fees a listing does not
            mention.
          </p>
          <ul className="assistant__suggestions" aria-label="Try one of these">
            {SUGGESTIONS.map((s) => (
              <li key={s}>
                <button type="button" className="example" onClick={() => ask(s)}>
                  {s}
                </button>
              </li>
            ))}
          </ul>
          <SearchBar variant="chat" onAsk={ask} />
        </div>
      )}
      <button
        ref={launcherRef}
        type="button"
        className="assistant__launcher"
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        aria-label={open ? 'Close the guide' : 'Ask the Lokum guide'}
        onClick={() => (open ? close() : setOpen(true))}
      >
        <Mascot size={44} />
        {!open && <span className="assistant__hint">Ask me</span>}
      </button>
    </div>
  );
}
