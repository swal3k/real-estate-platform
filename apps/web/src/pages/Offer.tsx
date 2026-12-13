import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { AlertTriangle, ArrowLeft, Check, ExternalLink, MapIcon, Minus, X } from 'lucide-react';
import { FEATURES, type ListingDetail } from '@estate/shared';
import { ApiError, listingUrl, useRemote } from '../lib/api';
import {
  area,
  CONDITION_LABELS,
  FEATURE_LABELS,
  FLAG_TEXT,
  floorLabel,
  pln,
  PROVENANCE_LABELS,
  roomsLabel,
  TAG_LABELS,
} from '../lib/format';
import { CostReceipt } from '../components/CostReceipt';
import { Gallery } from '../components/Gallery';
import { SaveButton } from '../components/SaveButton';
import { ErrorState } from '../components/States';

export function OfferPage() {
  const { id = '' } = useParams();
  const location = useLocation();
  const state = location.state as { from?: string; back?: string } | null;
  const from = state?.from;
  const [reload, setReload] = useState(0);
  const remote = useRemote<ListingDetail>(listingUrl(id), reload);
  const headingRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (remote.status === 'ok') {
      document.title = `${remote.data.title} — Lokum`;
      headingRef.current?.focus();
    }
  }, [remote]);

  const back = (
    <Link className="back" to={state?.back ?? (from !== undefined ? `/search?${from}` : '/search')}>
      <ArrowLeft size={18} aria-hidden="true" />{' '}
      {state?.back === '/for-you'
        ? 'Back to For you'
        : state?.back === '/'
          ? 'Back to home'
          : from !== undefined
            ? 'Back to results'
            : 'Search all offers'}
    </Link>
  );

  if (remote.status === 'loading') {
    return (
      <>
        {back}
        <div className="offer" aria-busy="true" aria-label="Loading offer">
          <div className="offer__main">
            <div className="skeleton skeleton--heading" />
            <div className="skeleton mosaic mosaic--empty" />
          </div>
          <div className="offer__aside">
            <div className="skeleton skeleton--panel" />
          </div>
        </div>
      </>
    );
  }
  if (remote.status === 'error') {
    const notFound = remote.error instanceof ApiError && remote.error.status === 404;
    return (
      <>
        {back}
        <ErrorState
          title={notFound ? 'This offer does not exist' : 'We could not load this offer'}
          onRetry={notFound ? undefined : () => setReload((n) => n + 1)}
        >
          {notFound
            ? 'It may have been removed. Go back to the results to pick another one.'
            : 'The service did not respond. Try again in a moment.'}
        </ErrorState>
      </>
    );
  }

  const l = remote.data;
  return (
    <>
      {back}
      {/* DOM order = reading and tab order on phones: title, photos, cost and contact, then the details.
          On wide screens the grid puts cost and contact in a sticky right column. */}
      <article className="offer" aria-labelledby="offer-title">
        <div className="offer__main offer__lead">
          <header className="offer__head">
            <div className="offer__titles">
              <h1 className="offer__title" id="offer-title" tabIndex={-1} ref={headingRef}>
                {l.title}
              </h1>
              <p className="offer__place">{[l.street, l.district, l.city].filter(Boolean).join(', ')}</p>
            </div>
            <SaveButton id={l.id} title={l.title} className="offer__save" />
          </header>
        </div>

        <div className="offer__gallery">
          <Gallery images={l.images} title={l.title} />
        </div>

        <aside className="offer__aside" aria-label="Cost and contact">
          <section className="panel offer__cost" aria-labelledby="cost-h">
            <h2 id="cost-h">{l.transaction === 'RENT' ? 'Monthly cost' : 'Price'}</h2>
            <CostReceipt listing={l} size="large" />
            {l.transaction === 'RENT' && <Breakdown l={l} />}
          </section>

          <section className="panel offer__location" aria-labelledby="loc-h">
            <h2 id="loc-h">Location</h2>
            <p className="offer__area">
              {[l.district, l.city].filter(Boolean).join(', ')}
              {!l.locationExact && <span className="muted"> (approximate area only)</span>}
            </p>
            {l.lat !== null && l.lng !== null && (
              <a
                href={`https://www.openstreetmap.org/?mlat=${l.lat}&mlon=${l.lng}#map=${l.locationExact ? 17 : 13}/${l.lat}/${l.lng}`}
                target="_blank"
                rel="noreferrer"
              >
                <MapIcon size={16} aria-hidden="true" /> Open map
                <span className="visually-hidden"> (opens in a new tab)</span>
              </a>
            )}
          </section>

          <a className="button offer__contact" href={l.url} target="_blank" rel="noreferrer">
            Contact on otodom <ExternalLink size={16} aria-hidden="true" />
            <span className="visually-hidden"> (opens in a new tab)</span>
          </a>
          {l.duplicateListings.length > 0 && (
            <section className="panel" aria-labelledby="dup-h">
              <h2 id="dup-h">Also listed as</h2>
              <ul className="offer__duplicates">
                {l.duplicateListings.map((d) => (
                  <li key={d.id}>
                    <a href={d.url} target="_blank" rel="noreferrer">
                      Another listing, {d.pricePln === null ? 'price not stated' : pln(d.pricePln)}
                    </a>
                  </li>
                ))}
              </ul>
            </section>
          )}
          <p className="muted offer__quality">Data quality {l.qualityScore}/100: how complete and checkable this listing is.</p>
        </aside>

        <div className="offer__main offer__rest">
          {l.summary && (
            <section className="panel summary" aria-labelledby="summary-h">
              <h2 id="summary-h">In short</h2>
              <p>{l.summary}</p>
              <p className="source-tag">Written by AI from the advertiser's description. Check the details below.</p>
            </section>
          )}

          {l.qualityFlags.some((f) => FLAG_TEXT[f] && f !== 'short_description') && (
            <section aria-labelledby="notes-h" className="notices">
              <h2 id="notes-h" className="visually-hidden">
                Notes about this offer's data
              </h2>
              {l.qualityFlags
                .filter((f) => FLAG_TEXT[f] && f !== 'short_description')
                .map((f) => (
                  <p className="notice" key={f}>
                    <AlertTriangle size={16} aria-hidden="true" />
                    {FLAG_TEXT[f]}
                  </p>
                ))}
            </section>
          )}

          {l.descriptionConflicts && (
            <section className="notice notice--stack" aria-labelledby="conflicts-h">
              <AlertTriangle size={16} aria-hidden="true" />
              <div>
                <h2 id="conflicts-h" className="notice__title">
                  The description and the listing fields disagree
                </h2>
                <ul>
                  {l.descriptionConflicts.map((c) => (
                    <li key={c}>{c}</li>
                  ))}
                </ul>
                <p className="source-tag">Found by AI. Ask the advertiser which is right.</p>
              </div>
            </section>
          )}

          <section className="panel" aria-labelledby="facts-h">
            <h2 id="facts-h">Key facts</h2>
            <dl className="dl">
              <Fact label="Size" value={area(l.areaM2)} />
              <Fact label="Layout" value={roomsLabel(l)} />
              <Fact label="Floor" value={floorLabel(l.floor, l.totalFloors)} />
              <Fact label="Condition" value={l.condition ? (CONDITION_LABELS[l.condition] ?? null) : null} />
              <Fact label="Built" value={l.buildYear ? String(l.buildYear) : null} />
              <Fact label="Market" value={l.market === 'PRIMARY' ? 'New build' : l.market === 'SECONDARY' ? 'Resale' : null} />
              <Fact
                label="Advertiser"
                value={l.advertiserType === 'PRIVATE' ? 'Private owner' : l.advertiserType === 'AGENCY' ? 'Agency' : null}
              />
            </dl>
          </section>

          <section className="panel" aria-labelledby="features-h">
            <h2 id="features-h">Features</h2>
            <ul className="feature-list">
              {FEATURES.map((f) => {
                const v = l.features[f];
                const source = l.provenance[`features.${f}`];
                return (
                  <li key={f}>
                    <span className="inline-icon">
                      {v === true ? (
                        <Check size={16} className="yes" aria-hidden="true" />
                      ) : v === false ? (
                        <X size={16} className="no" aria-hidden="true" />
                      ) : (
                        <Minus size={16} className="muted" aria-hidden="true" />
                      )}
                      {FEATURE_LABELS[f]}
                      <span className="visually-hidden">: {v === true ? 'yes' : v === false ? 'no' : 'not stated'}</span>
                    </span>
                    <span className="source-tag">{v === null ? 'Not stated' : (PROVENANCE_LABELS[source ?? ''] ?? '')}</span>
                  </li>
                );
              })}
            </ul>
          </section>

          {l.neighbourhoodTags && l.neighbourhoodTags.length > 0 && (
            <section className="panel" aria-labelledby="area-h">
              <h2 id="area-h">The area, according to the advertiser</h2>
              <ul className="badges badges--list">
                {l.neighbourhoodTags.map((t) => (
                  <li className="badge" key={t}>
                    {TAG_LABELS[t] ?? t}
                  </li>
                ))}
              </ul>
              <p className="source-tag offer__tags-note">Unverified: read by AI from the listing description, not checked against a map.</p>
            </section>
          )}

          <Description text={l.descriptionClean} />
        </div>
      </article>

      {/* Phones and tablets: the figure that matters and the way to act on it stay in reach. */}
      <div className="offer-bar">
        <p className="offer-bar__cost">
          <span className="offer-bar__amount">{l.transaction === 'RENT' ? pln(l.totalMonthlyPln ?? l.pricePln) : pln(l.pricePln)}</span>
          <span className="offer-bar__sub">
            {l.transaction === 'RENT'
              ? l.totalMonthlyPln !== null
                ? 'known monthly total'
                : 'rent, fees not stated'
              : l.pricePerM2
                ? `${pln(l.pricePerM2)} per m²`
                : 'price'}
          </span>
        </p>
        <a className="button offer-bar__contact" href={l.url} target="_blank" rel="noreferrer">
          View on otodom <ExternalLink size={16} aria-hidden="true" />
          <span className="visually-hidden"> (opens in a new tab)</span>
        </a>
      </div>
    </>
  );
}

function Fact({ label, value }: { label: string; value: string | null }) {
  return (
    <div>
      <dt>{label}</dt>
      <dd>{value ?? <span className="muted">Not stated</span>}</dd>
    </div>
  );
}

function Breakdown({ l }: { l: ListingDetail }) {
  const utilities = l.utilitiesIncluded
    ? 'Included'
    : l.qualityFlags.includes('admin_fee_is_utilities')
      ? 'In the fee above'
      : l.utilitiesPln !== null
        ? pln(l.utilitiesPln)
        : null;
  return (
    <table className="breakdown">
      <caption className="visually-hidden">Monthly cost breakdown</caption>
      <tbody>
        <tr>
          <th scope="row">Rent</th>
          <td>{pln(l.pricePln)}</td>
        </tr>
        <tr>
          <th scope="row">Admin fee (czynsz)</th>
          <td>
            {l.adminFeePln !== null ? pln(l.adminFeePln) : <span className="muted">Not stated</span>}
            {l.provenance.adminFeePln === 'ai' && <span className="breakdown__source">from description</span>}
          </td>
        </tr>
        <tr>
          <th scope="row">Utilities</th>
          <td>
            {utilities ?? <span className="muted">Not stated</span>}
            {utilities && (l.provenance.utilitiesPln === 'ai' || l.provenance.utilitiesIncluded === 'ai') && (
              <span className="breakdown__source">from description</span>
            )}
          </td>
        </tr>
        <tr className="breakdown__total">
          <th scope="row">Known total</th>
          <td>{pln(l.totalMonthlyPln)}</td>
        </tr>
        <tr>
          <th scope="row">Deposit, once</th>
          <td>{l.depositPln !== null ? pln(l.depositPln) : <span className="muted">Not stated</span>}</td>
        </tr>
      </tbody>
    </table>
  );
}

function Description({ text }: { text: string }) {
  const long = text.length > 900;
  const [open, setOpen] = useState(!long);
  return (
    <section className="panel" aria-labelledby="desc-h">
      <h2 id="desc-h">Description from the advertiser</h2>
      <div className="description" id="desc" data-collapsed={!open}>
        {text.replace(/\n{3,}/g, '\n\n').trim() || <span className="muted">No description.</span>}
      </div>
      {long && (
        <button
          type="button"
          className="button button--ghost description__toggle"
          aria-expanded={open}
          aria-controls="desc"
          onClick={() => setOpen((o) => !o)}
        >
          {open ? 'Show less' : 'Show full description'}
        </button>
      )}
    </section>
  );
}
