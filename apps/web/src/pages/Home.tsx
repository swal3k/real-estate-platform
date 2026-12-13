import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowRight, EyeOff, MessageSquareText, ReceiptText } from 'lucide-react';
import type { ListingDetail, ListingsResponse, ListingSummary } from '@estate/shared';
import { listingUrl, sized, useRemote } from '../lib/api';
import { useProfile } from '../lib/profile';
import { CostReceipt } from '../components/CostReceipt';
import { Mascot } from '../components/Mascot';
import { SaveButton } from '../components/SaveButton';
import { SearchBar } from '../components/SearchBar';
import { useRecommendations } from './ForYou';

type Transaction = 'RENT' | 'SELL';

/**
 * Photos are taken from real offers in the data set, picked by hand for light and clean framing. The hero one is
 * credited and linked; if an id is missing the hero falls back to plain green and a city tile to its newest offer.
 */
const HERO_OFFER_ID = '79';
const CITIES = ['Kraków', 'Warszawa'] as const;
const CITY_PHOTO_OFFER_ID: Record<(typeof CITIES)[number], string> = { Kraków: '67', Warszawa: '90' };

/** One per user scenario in SCENARIOS.md, so a first-time visitor sees what kind of sentence works. */
const EXAMPLES = [
  'Flat in Kraków, 40 to 80 m²',
  'Nice, cheap flat, about 40 m² in Kraków',
  'Room near WEiTI Politechnika up to 1800 zł',
  'Flat to buy in Warszawa with a balcony',
];

const COPY: Record<Transaction, { title: string; accent: string; lead: string; count: (n: number) => string }> = {
  RENT: {
    title: 'Find your place.',
    accent: 'See what it really costs.',
    lead: 'Rent, admin fee and utilities added up into one monthly figure. Describe what you need, or say it out loud.',
    count: (n) => `${n} rooms and flats to rent in Kraków and Warszawa`,
  },
  SELL: {
    title: 'Find a flat to buy.',
    accent: 'Compare the price per m².',
    lead: 'Price, price per m² and the monthly admin fee side by side. Describe what you need, or say it out loud.',
    count: (n) => `${n} flats for sale`,
  },
};

const HOW = [
  { icon: MessageSquareText, title: 'Ask in your own words', text: 'We turn the sentence into filters you can see and change.' },
  {
    icon: ReceiptText,
    title: 'Compare the real monthly cost',
    text: 'Rent, admin fee and utilities added up, not just the headline price.',
  },
  { icon: EyeOff, title: 'See what is missing', text: 'Fees a listing does not state are marked unknown, never guessed.' },
];

const query = (p: Record<string, string | number | undefined>) =>
  `/api/listings?${new URLSearchParams(Object.entries(p).flatMap(([k, v]) => (v === undefined ? [] : [[k, String(v)]])))}`;

const searchHref = (transaction: Transaction, city?: string) => {
  const p = new URLSearchParams();
  if (transaction === 'SELL') p.set('transaction', 'SELL');
  if (city) p.set('city', city);
  const s = p.toString();
  return s ? `/search?${s}` : '/search';
};

export function HomePage() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const transaction: Transaction = params.get('transaction') === 'SELL' ? 'SELL' : 'RENT';

  useEffect(() => {
    document.title = 'Lokum — rooms and flats by real monthly cost';
  }, []);

  const ask = (sentence: string) => {
    navigate(searchHref(transaction), { state: { ask: sentence } });
  };

  return (
    <div className="home">
      <Hero transaction={transaction} onAsk={ask} />
      <Cities transaction={transaction} />
      <FreshOffers transaction={transaction} />
      <section className="how" aria-labelledby="how-h">
        <h2 id="how-h">How Lokum works</h2>
        <ol>
          {HOW.map(({ icon: Icon, title, text }, i) => (
            <li key={title}>
              <span className="how__step" aria-hidden="true">
                <Icon size={20} />
              </span>
              <h3>
                <span className="visually-hidden">Step {i + 1}: </span>
                {title}
              </h3>
              <p>{text}</p>
            </li>
          ))}
        </ol>
      </section>
      <HomeForYou />
    </div>
  );
}

function Hero({ transaction, onAsk }: { transaction: Transaction; onAsk: (sentence: string) => void }) {
  const photo = useRemote<ListingDetail>(listingUrl(HERO_OFFER_ID));
  const total = useRemote<ListingsResponse>(query({ transaction, pageSize: 1 }));
  const copy = COPY[transaction];
  const offer = photo.status === 'ok' && photo.data.image ? photo.data : null;
  const [loaded, setLoaded] = useState(false);

  return (
    <section className="hero" aria-labelledby="hero-title">
      {offer && (
        <img
          className="hero__photo"
          data-loaded={loaded}
          src={sized(offer.image, 1600, 1000)}
          alt=""
          referrerPolicy="no-referrer"
          fetchPriority="high"
          onLoad={() => setLoaded(true)}
        />
      )}
      <div className="hero__content">
        <p className="hero__eyebrow" key={`count-${transaction}`}>
          {total.status === 'ok' ? copy.count(total.data.total) : 'Real offers in Kraków and Warszawa'}
        </p>
        <h1 id="hero-title" key={transaction} className="mode-in">
          {copy.title} <span>{copy.accent}</span>
        </h1>
        <p className="hero__lead mode-in" key={`lead-${transaction}`}>
          {copy.lead}
        </p>
        <div className="hero__ask" data-ask-anchor>
          <SearchBar variant="hero" onAsk={onAsk} />
        </div>
        <ul className="examples" aria-label="Try one of these">
          {EXAMPLES.map((e) => (
            <li key={e}>
              <button type="button" className="example example--glass" onClick={() => onAsk(e)}>
                {e}
              </button>
            </li>
          ))}
        </ul>
      </div>
      {offer && (
        <Link className="hero__credit" to={`/offer/${offer.id}`} state={{ back: '/' }}>
          Photo: an offer in {[offer.district, offer.city].filter(Boolean).join(', ')}
          <ArrowRight size={14} aria-hidden="true" />
        </Link>
      )}
    </section>
  );
}

/** One tile per city, with the number of offers in the current mode. */
function Cities({ transaction }: { transaction: Transaction }) {
  return (
    <section className="cities" aria-labelledby="cities-h">
      <h2 id="cities-h">Browse by city</h2>
      <ul>
        {CITIES.map((city) => (
          <CityTile key={city} city={city} transaction={transaction} />
        ))}
      </ul>
    </section>
  );
}

function CityTile({ city, transaction }: { city: (typeof CITIES)[number]; transaction: Transaction }) {
  const remote = useRemote<ListingsResponse>(query({ transaction, city, sort: 'newest', pageSize: 1 }));
  const photo = useRemote<ListingDetail>(listingUrl(CITY_PHOTO_OFFER_ID[city]));
  if (remote.status === 'error') return null;
  const count = remote.status === 'ok' ? remote.data.total : null;
  const image =
    photo.status === 'ok' ? photo.data.image : photo.status === 'error' && remote.status === 'ok' ? remote.data.items[0]?.image : null;

  return (
    <li className="city" data-empty={count === 0}>
      {image && <img src={sized(image, 900, 560)} alt="" loading="lazy" referrerPolicy="no-referrer" />}
      <div className="city__text">
        <h3>
          {count === 0 ? (
            city
          ) : (
            <Link to={searchHref(transaction, city)} className="city__link">
              {city}
            </Link>
          )}
        </h3>
        <p>
          {count === null
            ? 'Counting offers…'
            : count === 0
              ? `No flats ${transaction === 'SELL' ? 'for sale' : 'to rent'} here yet`
              : `${count} ${count === 1 ? 'offer' : 'offers'} ${transaction === 'SELL' ? 'for sale' : 'to rent'}`}
        </p>
      </div>
      {count !== 0 && <ArrowRight className="city__arrow" size={22} aria-hidden="true" />}
    </li>
  );
}

/** The newest offers, filterable by city, so the page can be browsed without typing anything. */
function FreshOffers({ transaction }: { transaction: Transaction }) {
  const [city, setCity] = useState<string | undefined>(undefined);
  const remote = useRemote<ListingsResponse>(query({ transaction, city, sort: 'newest', pageSize: 8 }));

  return (
    <section className="fresh" aria-labelledby="fresh-h">
      <div className="section-head">
        <h2 id="fresh-h">Newest offers</h2>
        <div className="tabs" role="group" aria-label="City">
          {[undefined, ...CITIES].map((c) => (
            <button key={c ?? 'all'} type="button" aria-pressed={city === c} onClick={() => setCity(c)}>
              {c ?? 'All'}
            </button>
          ))}
        </div>
      </div>

      {remote.status === 'loading' && (
        <ul className="cards" aria-hidden="true">
          {Array.from({ length: 4 }, (_, i) => (
            <li key={i} className="card card--loading">
              <div className="skeleton card__photo" />
              <div className="skeleton skeleton--title" />
              <div className="skeleton skeleton--bar" />
            </li>
          ))}
        </ul>
      )}
      {remote.status === 'error' && <p className="muted">We could not load offers just now.</p>}
      {remote.status === 'ok' && remote.data.items.length === 0 && (
        <p className="muted">No offers {transaction === 'SELL' ? 'for sale' : 'to rent'} here yet.</p>
      )}
      {remote.status === 'ok' && remote.data.items.length > 0 && (
        <>
          <ul className="cards">
            {remote.data.items.map((l) => (
              <OfferCard key={l.id} listing={l} />
            ))}
          </ul>
          <Link className="button button--ghost fresh__all" to={searchHref(transaction, city)}>
            See all {remote.data.total} offers <ArrowRight size={18} aria-hidden="true" />
          </Link>
        </>
      )}
    </section>
  );
}

function HomeForYou() {
  const { profile } = useProfile();
  const remote = useRecommendations(profile, 0, 4);

  return (
    <section className="home-for-you" aria-labelledby="home-for-you-h">
      <div className="section-head">
        <h2 id="home-for-you-h">For you</h2>
        {profile && (
          <Link to="/for-you" className="link-arrow">
            All picks <ArrowRight size={16} aria-hidden="true" />
          </Link>
        )}
      </div>

      {!profile && (
        <div className="invite">
          <Mascot size={88} />
          <div>
            <p className="invite__title">Tell us what you are looking for</p>
            <p className="invite__text">Five quick questions, saved only in this browser. We then pick offers for you and say why.</p>
          </div>
          <Link className="button invite__cta" to="/for-you">
            Start <ArrowRight size={18} aria-hidden="true" />
          </Link>
        </div>
      )}

      {profile && remote.status === 'loading' && (
        <ul className="cards" aria-hidden="true">
          {[0, 1, 2, 3].map((i) => (
            <li key={i} className="card card--loading">
              <div className="skeleton card__photo" />
              <div className="skeleton skeleton--title" />
              <div className="skeleton skeleton--bar" />
            </li>
          ))}
        </ul>
      )}
      {profile && remote.status === 'error' && <p className="muted">We could not load your picks just now.</p>}
      {profile && remote.status === 'ok' && remote.data.items.length === 0 && (
        <p className="muted">
          Nothing fits your preferences yet. <Link to="/for-you">See suggestions</Link>
        </p>
      )}
      {profile && remote.status === 'ok' && remote.data.items.length > 0 && (
        <ul className="cards">
          {remote.data.items.map((l) => (
            <OfferCard key={l.id} listing={l} />
          ))}
        </ul>
      )}
    </section>
  );
}

function OfferCard({ listing: l }: { listing: ListingSummary }) {
  const facts = [l.areaM2 ? `${l.areaM2} m²` : null, l.rooms ? `${l.rooms} ${l.rooms === 1 ? 'room' : 'rooms'}` : null];
  return (
    <li className="card">
      <div className="card__photo">
        {l.image && <img src={sized(l.image, 560, 350)} alt="" loading="lazy" referrerPolicy="no-referrer" width={280} height={175} />}
        <span className="card__type">{l.propertyType === 'ROOM' ? 'Room' : 'Flat'}</span>
        <SaveButton id={l.id} title={l.title} className="save-button--overlay" />
      </div>
      <h3 className="card__title">
        <Link to={`/offer/${l.id}`} state={{ back: '/' }}>
          {l.title}
        </Link>
      </h3>
      <p className="card__place">
        {[l.district, l.city].filter(Boolean).join(', ')}
        {facts.some(Boolean) && <span className="card__facts"> · {facts.filter(Boolean).join(' · ')}</span>}
      </p>
      <CostReceipt listing={l} />
    </li>
  );
}
