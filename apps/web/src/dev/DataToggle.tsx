/**
 * DEV ONLY. "Demo / Worst case / Empty / One / 1,284" switch that swaps API responses at the fetch boundary, so the
 * real components render worst-case data. Never bundled into production (main.tsx imports it under import.meta.env.DEV).
 * The choice lives in ?data= on first load and in sessionStorage after that, so reloads and in-app navigation keep it.
 * The switch is hidden until a ?data= link opens it; ?data=off hides it again.
 */
import { useState } from 'react';
import type { ListingDetail, ListingSummary } from '@estate/shared';
import { asRecommendations, WORST, worstDetail } from './fixtures';

const MODES = ['demo', 'worst', 'empty', 'one', 'many'] as const;
type Mode = (typeof MODES)[number];
const LABEL: Record<Mode, string> = { demo: 'Demo data', worst: 'Worst case', empty: 'Empty', one: 'One', many: '1,284' };
const KEY = 'lokum.dev.data';

function currentMode(): Mode {
  const fromUrl = new URLSearchParams(location.search).get('data');
  if (fromUrl === 'off') sessionStorage.removeItem(KEY);
  if (fromUrl && (MODES as readonly string[]).includes(fromUrl)) sessionStorage.setItem(KEY, fromUrl);
  const m = sessionStorage.getItem(KEY);
  return m && (MODES as readonly string[]).includes(m) ? (m as Mode) : 'demo';
}

function items(mode: Mode): { items: ListingSummary[]; total: number } {
  if (mode === 'empty') return { items: [], total: 0 };
  if (mode === 'one') return { items: [WORST[1]!], total: 1 };
  if (mode === 'many') return { items: Array.from({ length: 12 }, (_, i) => ({ ...WORST[i % WORST.length]!, id: 9101 + i })), total: 1284 };
  return { items: WORST, total: WORST.length };
}

const RELAXED = [
  'Ignored the words “jacuzzi, sauna, widok na Wawel, blisko Galerii Krakowskiej” because no offer mentions them',
  'Widened the distance to 4.5 km from Wydział Elektroniki i Technik Informacyjnych Politechniki Warszawskiej',
  'Raised the budget by 10% to 2 695 zł',
];

export function installDataToggle() {
  const mode = currentMode();
  if (mode === 'demo') return;
  const real = window.fetch.bind(window);
  const json = (body: unknown) => Promise.resolve(new Response(JSON.stringify(body), { headers: { 'content-type': 'application/json' } }));
  window.fetch = (input, init) => {
    const url = new URL(typeof input === 'string' ? input : input instanceof URL ? input.href : input.url, location.origin);
    const resolution = {
      lowPriceCap: 2950,
      lowPriceMetric: 'monthly',
      relaxed: mode === 'worst' ? RELAXED : [],
      suggestions:
        mode === 'empty'
          ? [
              { label: 'Without “must have air conditioning”', count: 1284, patch: { must: 'balcony,garden' } },
              {
                label: 'Not only near Wydział Elektroniki i Technik Informacyjnych Politechniki Warszawskiej',
                count: 12,
                patch: { nearLabel: null, nearLat: null, nearLng: null, nearKm: null },
              },
              { label: 'Without the budget limit', count: 1, patch: { budgetMax: null } },
            ]
          : [],
    };
    const detail = url.pathname.match(/^\/api\/listings\/(\d+)$/);
    if (detail) {
      return real('/api/listings/36', init)
        .then((r) => (r.ok ? (r.json() as Promise<ListingDetail>) : null))
        .catch(() => null)
        .then((d) => json(worstDetail(Number(detail[1]), d)));
    }
    if (url.pathname === '/api/listings') {
      const page = Number(url.searchParams.get('page') ?? 1);
      return json({ ...items(mode), page, pageSize: 12, resolution });
    }
    if (url.pathname === '/api/recommendations') {
      const r = items(mode);
      return json({ items: asRecommendations(r.items.slice(0, 6)), total: r.total, resolution });
    }
    return real(input, init);
  };
}

export function DataToggle() {
  const [mode] = useState(currentMode);
  // Hidden until opened with ?data=worst (or another mode), so it never sits over the app by surprise; ?data=off hides it.
  if (sessionStorage.getItem(KEY) === null) return null;
  return (
    <div
      role="group"
      aria-label="Dev data set"
      style={{
        position: 'fixed',
        bottom: 12,
        left: '50%',
        translate: '-50% 0',
        zIndex: 1000,
        display: 'flex',
        gap: 2,
        padding: 3,
        background: '#e5e7eb',
        borderRadius: 999,
        font: '12px system-ui, sans-serif',
        boxShadow: '0 1px 3px rgb(0 0 0 / 0.2)',
      }}
    >
      {MODES.map((m) => (
        <button
          key={m}
          type="button"
          aria-pressed={m === mode}
          onClick={() => {
            sessionStorage.setItem(KEY, m);
            const u = new URL(location.href);
            u.searchParams.set('data', m);
            location.href = u.href;
          }}
          style={{
            border: 0,
            borderRadius: 999,
            padding: '4px 10px',
            cursor: 'pointer',
            background: m === mode ? '#fff' : 'transparent',
            color: '#111',
            font: 'inherit',
          }}
        >
          {LABEL[m]}
        </button>
      ))}
    </div>
  );
}
