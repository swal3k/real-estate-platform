import { useState, type CSSProperties } from 'react';
import { Link } from 'react-router-dom';
import { BedDouble, Building2, Check, Copy, MapPin, Ruler } from 'lucide-react';
import type { ListingSummary } from '@estate/shared';
import { sized } from '../lib/api';
import { area, FEATURE_LABELS, floorLabel, roomsLabel } from '../lib/format';
import { CostReceipt } from './CostReceipt';
import { SaveButton } from './SaveButton';

const ROW_FEATURES = ['balcony', 'furnished', 'lift', 'parking', 'pets_allowed'] as const;

export function ListingRow({
  listing: l,
  index,
  search,
  onOpen,
  reasons,
}: {
  listing: ListingSummary;
  index: number;
  search: string;
  onOpen?: () => void;
  /** "Why this offer" lines (For you page). */
  reasons?: string[];
}) {
  const facts = [
    { icon: Ruler, text: area(l.areaM2) },
    { icon: BedDouble, text: roomsLabel(l) },
    { icon: Building2, text: floorLabel(l.floor) },
  ].filter((f) => f.text);
  const features = ROW_FEATURES.filter((f) => l.features[f]);
  const [photoFailed, setPhotoFailed] = useState(false);

  return (
    <li style={{ '--i': index } as CSSProperties}>
      <article className="row" aria-labelledby={`t-${l.id}`}>
        <div className="row__photo">
          {l.image && !photoFailed && (
            <img
              src={sized(l.image, 320, 240)}
              alt=""
              loading={index < 3 ? 'eager' : 'lazy'}
              referrerPolicy="no-referrer"
              width={160}
              height={120}
              onError={() => setPhotoFailed(true)}
            />
          )}
          <span className="card__type">{l.propertyType === 'ROOM' ? 'Room' : 'Flat'}</span>
          <SaveButton id={l.id} title={l.title} className="save-button--overlay" />
        </div>
        <div className="row__facts">
          <h3 className="row__title" id={`t-${l.id}`}>
            <Link to={`/offer/${l.id}`} state={reasons ? { back: '/for-you' } : { from: search }} onClick={onOpen}>
              {l.title}
            </Link>
          </h3>
          <p className="row__place">{[l.district, l.city].filter(Boolean).join(', ')}</p>
          {reasons && reasons.length > 0 ? (
            <ul className="reasons" aria-label="Why this offer">
              {reasons.map((r) => (
                <li key={r}>
                  <Check size={14} aria-hidden="true" />
                  {r}
                </li>
              ))}
            </ul>
          ) : (
            l.summary && <p className="row__summary">{l.summary}</p>
          )}
          <ul className="facts">
            {facts.map(({ icon: Icon, text }) => (
              <li key={text}>
                <Icon size={14} aria-hidden="true" />
                {text}
              </li>
            ))}
          </ul>
          {((l.distanceKm !== null && !reasons) || features.length > 0 || l.duplicates > 0) && (
            <div className="badges">
              {l.distanceKm !== null && !reasons && (
                <span className="badge badge--green">
                  <MapPin size={12} aria-hidden="true" /> {l.distanceKm} km away
                </span>
              )}
              {features.map((f) => (
                <span className="badge" key={f}>
                  {FEATURE_LABELS[f]}
                </span>
              ))}
              {l.duplicates > 0 && (
                <span className="badge">
                  <Copy size={12} aria-hidden="true" /> Listed {l.duplicates + 1} times
                </span>
              )}
            </div>
          )}
        </div>
        <div className="row__cost">
          <CostReceipt listing={l} />
        </div>
      </article>
    </li>
  );
}
