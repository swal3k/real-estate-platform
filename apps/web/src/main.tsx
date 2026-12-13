import { createRoot } from 'react-dom/client';
import { StrictMode, useEffect } from 'react';
import { BrowserRouter, Link, Route, Routes, useLocation } from 'react-router-dom';
import { AppHeader } from './components/AppHeader';
import { Assistant } from './components/Assistant';
import { SiteFooter } from './components/SiteFooter';
import { HomePage } from './pages/Home';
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

/** A new page starts at the top; changing filters on the same page keeps the scroll position. */
function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

function App() {
  return (
    <>
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <ScrollToTop />
      <AppHeader />
      <main id="main">
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/search" element={<SearchPage />} />
          <Route path="/offer/:id" element={<OfferPage />} />
          <Route path="/for-you" element={<ForYouPage />} />
          <Route
            path="*"
            element={
              <p>
                Page not found. <Link to="/search">Search all offers</Link>
              </p>
            }
          />
        </Routes>
      </main>
      <SiteFooter />
      <Assistant />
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
