import type { ListingSummary } from '@estate/shared';
import { pln } from '../lib/format';

/**
 * The full monthly cost split into its parts. Parts the listing does not state are drawn hatched and labelled
 * "unknown"; they are never estimated.
 */
export function CostReceipt({ listing: l, size = 'row' }: { listing: ListingSummary; size?: 'row' | 'large' }) {
  if (l.transaction === 'SELL') {
    return (
      <div className="receipt">
        <div className="receipt__total">
          <span className="receipt__amount" style={size === 'large' ? { fontSize: 'var(--step-3)' } : undefined}>
            {pln(l.pricePln)}
          </span>
        </div>
        <span className="receipt__sub">
          <span className="nowrap">{l.pricePerM2 ? `${pln(l.pricePerM2)} per m²` : 'Price per m² unknown'}</span>
          {l.adminFeePln ? (
            <>
              , <span className="nowrap">admin fee {pln(l.adminFeePln)}&nbsp;/&nbsp;month</span>
            </>
          ) : null}
        </span>
      </div>
    );
  }

  // "Price on request": no bar, because a bar of fees alone would look like the whole cost.
  if (l.pricePln === null) {
    return (
      <div className="receipt">
        <div className="receipt__total">
          <span className="receipt__amount receipt__amount--muted">Price on request</span>
        </div>
        <span className="receipt__sub">
          The advertiser did not give the rent
          {l.adminFeePln ? (
            <>
              ; admin fee <span className="nowrap">{pln(l.adminFeePln)}</span>
            </>
          ) : null}
          .
        </span>
      </div>
    );
  }

  const rent = l.pricePln;
  const fee = l.adminFeePln;
  const utilities = l.utilitiesIncluded ? 0 : l.utilitiesPln;
  // The advertiser typed the utilities charge into the admin-fee field: it is already in the fee.
  const utilitiesInFee = l.qualityFlags.includes('admin_fee_is_utilities');
  const utilitiesUnknown = !l.utilitiesIncluded && !utilitiesInFee && l.utilitiesPln === null;
  const known = rent + (fee ?? 0) + (utilities ?? 0);
  // Unknown parts get a fixed visual share so they are visible but never look like a number.
  const unknownShare = 0.14;
  const unknownParts = (fee === null ? 1 : 0) + (utilitiesUnknown ? 1 : 0);
  const knownShare = 1 - unknownShare * unknownParts;
  const pct = (v: number) => `${(known ? (v / known) * knownShare : 0) * 100}%`;

  const missing = [fee === null ? 'admin fee' : null, utilitiesUnknown ? 'utilities' : null].filter(Boolean);
  const label =
    `${pln(l.totalMonthlyPln)} per month: rent ${pln(l.pricePln)}` +
    (fee !== null ? `, admin fee ${pln(fee)}` : '') +
    (l.utilitiesIncluded
      ? ', utilities included'
      : utilitiesInFee
        ? ', utilities included in the fee'
        : utilities
          ? `, utilities ${pln(utilities)}`
          : '') +
    (missing.length ? `. Not stated: ${missing.join(' and ')}.` : '.');

  return (
    <div className="receipt">
      <div className="receipt__total">
        <span className="receipt__amount" style={size === 'large' ? { fontSize: 'var(--step-3)' } : undefined}>
          {pln(l.totalMonthlyPln)}
        </span>
        <span className="receipt__unit">/ month{missing.length ? ' + unknown' : ''}</span>
      </div>
      <div className="receipt__bar" role="img" aria-label={label}>
        <span className="seg seg--rent" style={{ width: pct(rent) }} />
        {fee !== null && fee > 0 && <span className="seg seg--fee" style={{ width: pct(fee) }} />}
        {fee === null && <span className="seg seg--unknown" style={{ width: `${unknownShare * 100}%` }} />}
        {!!utilities && <span className="seg seg--utilities" style={{ width: pct(utilities) }} />}
        {utilitiesUnknown && <span className="seg seg--unknown" style={{ width: `${unknownShare * 100}%` }} />}
      </div>
      <ul className="receipt__legend" aria-hidden="true">
        <li>
          <span className="key seg--rent" /> Rent {pln(l.pricePln)}
        </li>
        {fee !== null && fee > 0 && (
          <li>
            <span className="key seg--fee" /> {utilitiesInFee ? 'Admin fee + utilities' : 'Admin fee'} {pln(fee)}
          </li>
        )}
        {l.utilitiesIncluded && <li>Utilities included</li>}
        {!!utilities && (
          <li>
            <span className="key seg--utilities" /> Utilities {pln(utilities)}
          </li>
        )}
        {missing.length > 0 && (
          <li>
            <span className="key seg--unknown" /> {missing.join(', ')} unknown
          </li>
        )}
      </ul>
    </div>
  );
}
