import { Link } from 'react-router-dom';
import { LogoMark } from './Logo';

/** Site footer: what Lokum is, where the offers come from, and what it does not keep. */
export function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="site-footer__inner">
        <div className="site-footer__brand">
          <Link className="wordmark" to="/">
            <LogoMark />
            Lokum
          </Link>
          <p>Rooms and flats in Kraków and Warszawa, compared by what you really pay each month.</p>
        </div>
        <nav className="site-footer__nav" aria-label="Footer">
          <Link to="/search">Search</Link>
          <Link to="/for-you">For you</Link>
          <Link to="/for-you#saved">Saved offers</Link>
          <a href="https://github.com/swal3k/real-estate-platform" target="_blank" rel="noreferrer">
            Source code<span className="visually-hidden"> (opens in a new tab)</span>
          </a>
        </nav>
        <div className="site-footer__notes">
          <p>
            Offers come from otodom.pl and link back to the original listing. Summaries and features marked as AI-read can be wrong, so
            check them with the advertiser.
          </p>
          <p>
            We do not store advertiser names, phone numbers or e-mail addresses. Your preferences and saved offers stay in this browser.
          </p>
        </div>
      </div>
    </footer>
  );
}
