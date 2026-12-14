# Lokum: rooms and flats by what you really pay each month

A prototype for the Docplanner (Noa) recruitment task "Smart Real Estate Listings Platform". It uses 100 real otodom offers from Kraków and Warsaw, with a home page, search, filters, pagination, an offer page, a chat search, voice input, a chat guide and a "For you" page. The web app is an installable PWA.

- **[REASONING.md](REASONING.md)**: the one-page reasoning (data, messy data, AI, assumption, metric, failure mode, next steps).
- **[SCENARIOS.md](SCENARIOS.md)**: user journeys A, B and C with screenshots.
- **[eval/results.md](eval/results.md)**: the latest `npm run eval` output.

## Run it

You need Node 22+ and Docker.

```bash
npm install
```

```bash
npm run db:up
```

```bash
npm run seed
```

`npm run seed` creates the tables and loads `seed/listings.sql`, which contains the 100 offers already normalised and AI-enriched. You do not need to scrape anything or have an API key.

Start the API (port 3101) and the web app (Vite) in two terminals, then open the URL Vite prints:

```bash
npm run dev:api
```

```bash
npm run dev:web
```

### AI (optional)

The app works without AI. Chat search then uses the rule-based reader. To use Claude for chat search and the eval, sign in once:

```bash
ant auth login
```

Alternatively, copy `.env.example` to `.env` and set `ANTHROPIC_API_KEY`. `.env` is gitignored, and the key is never committed.

Model calls from the search box are capped at 10 a minute per client and 1,000 a day (`AI_CALLS_PER_MINUTE`, `AI_CALLS_PER_DAY`), so a shared link or a script cannot run up the bill. Over a cap, the rule-based reader answers instead of an error. Repeated sentences come from a cache and are not counted.

### Other scripts

| Command | What it does |
|---|---|
| `npm test` | Unit tests (vitest): normalisation, enrichment rules, query building, relaxation, zero-result suggestions, interpretation, geo, reasons |
| `npm run typecheck` | TypeScript, strict |
| `npm run lint` | ESLint (typescript-eslint, React hooks rules) |
| `npm run format:check` | Prettier; `npm run format` rewrites |
| `npm run build -w apps/web` then `npm run preview -w apps/web` | Production build on port 4174, with the service worker, so the app can be installed (localhost counts as secure) |
| `npm run icons -w apps/web` | Regenerates the app icons in `apps/web/public` from `icon.svg` |
| `npm run eval` | Measures AI extraction and interpretation against hand labels in `eval/` (about $0.01 with a key; without one, only the rule-based reader is scored) |
| `npm run ingest:fetch` | Re-downloads offers from otodom, one request every 1.5 s (slow, and optional) |
| `npm run ingest` | extract → normalize → enrich (Claude, cached) → load, and re-exports the seed |

## How it is built

```
packages/shared   zod schemas shared by API and web (Listing, Preferences, API types)
apps/api          Fastify 5 + mysql2
  ingest/         fetch → extract → normalize → dedupe → enrich (AI) → load
  search/         SQL builder (FULLTEXT, ST_Distance_Sphere, soft ranking), "cheap" percentile, relaxation, reasons
  interpret/      sentence → Preferences: Claude structured output, rule-based fallback
  geo/            known university locations → MySQL cache → Nominatim (1 request/s, cached)
apps/web          React 19 + Vite, react-router, no UI kit; vite-plugin-pwa (app shell cached, /api always from the network)
```

**API endpoints:**

| Endpoint | Purpose |
|---|---|
| `GET /api/listings` | Search, filter and paginate; returns `resolution`, which says what was loosened and the "cheap" cap |
| `GET /api/listings/:id` | One offer |
| `GET /api/listings/batch?ids=3,17,42` | Up to 50 offers by id, in one request (saved offers); unknown ids are left out |
| `POST /api/interpret` | Turns a sentence into preferences |
| `PATCH /api/search-events/:id` | Records search outcomes (see "Success metric") |
| `POST /api/recommendations` | Picks for the "For you" page, with reasons |
| `GET /api/stats/price-levels` | "Cheap" caps and medians per segment |

**Data rules:**
- `null` means unknown, never `0`.
- Every field records its source: portal, description, AI or derived.
- Portal values always win over AI.
- No contact or owner data is stored, and phone numbers are removed from descriptions.

## Success metric

The share of searches where the person opens one of the top 10 results without editing the chips the app understood. Counter-metric: the share of searches with zero results.

```sql
SELECT COUNT(*) AS searches,
       ROUND(100 * AVG(opened_rank IS NOT NULL AND opened_rank <= 10 AND NOT edited_chips)) AS success_pct,
       ROUND(100 * AVG(result_count = 0)) AS zero_results_pct
FROM search_events;
```

The events in a local database are from development testing, not from real users.

## Known limits

- 100 offers, and a snapshot only: there is no re-fetching.
- Distance is in a straight line.
- Neighbourhood tags ("quiet", "green") are the advertiser's words, not checked against a map.
- The eval set is small: 15 offers and 10 queries. Labels were written from the description text. See REASONING.md for the known failure mode.
- The profile lives in one browser (localStorage) and does not sync.

## Time spent

About 4 hours of coding (230 minutes), including writing prompts for Claude Code and reviewing and testing its work. On top of that, about 1.5 hours away from the computer: planning, the requirements, UX and the visual design. About 5.5 hours in total.
