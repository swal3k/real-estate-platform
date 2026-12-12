import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Link, NavLink, Route, Routes } from 'react-router-dom';
import { SearchPage } from './pages/Search';
import { OfferPage } from './pages/Offer';
import { ForYouPage } from './pages/ForYou';
import './styles.css';

// Dev-only switch between demo and worst-case API data; not included in production builds.
let DevToggle: () => React.ReactNode = () => null;
if (import.meta.env.DEV) {
  const dev = await import('./dev/DataToggle');
  dev.installDataToggle();
  DevToggle = dev.DataToggle;
}

function App() {
  return (
    <>
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <header className="shell-header">
        <div className="shell-header__inner">
          <Link className="wordmark" to="/">
            <span className="wordmark__mark" aria-hidden="true" />
            Lokum
          </Link>
          <nav aria-label="Main" className="shell-nav">
            <NavLink to="/" end>
              Search
            </NavLink>
            <NavLink to="/for-you">For you</NavLink>
          </nav>
          <span className="shell-header__note">100 real offers in Kraków and Warszawa</span>
        </div>
      </header>
      <main id="main">
        <Routes>
          <Route path="/" element={<SearchPage />} />
          <Route path="/offer/:id" element={<OfferPage />} />
          <Route path="/for-you" element={<ForYouPage />} />
          <Route
            path="*"
            element={
              <p>
                Page not found. <Link to="/">Go to search</Link>
              </p>
            }
          />
        </Routes>
      </main>
      <DevToggle />
    </>
  );
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </StrictMode>,
);
