# Original plan

The plan written with Claude Code in plan mode on 2026-12-10, before any code. It is in Polish, as written; only two personal notes were removed.

- **Time:** the plan estimated about 7 hours and listed what to cut first (voice, then onboarding, then a simpler dedupe). The real total was about 5.5 hours and nothing on that list was cut; see "Time spent" in the README.
- **What changed during the work:** among others the dedupe rule (it now needs a shared photo or locations under 150 m apart), the loosening steps and some file names. REASONING.md describes what was built.

---

# Plan: Docplanner — Smart Real Estate Listings (zadanie rekrutacyjne)

## Context

Zadanie techniczne Docplanner (zespół Noa): uproszczony portal ogłoszeń nieruchomości w stylu otodom. Trzeba pobrać ~100 prawdziwych ofert, znormalizować je do MySQL, udostępnić listę z wyszukiwaniem i paginacją oraz stronę oferty, a AI użyć tam, gdzie daje wartość. Najważniejszy jest 1-stronicowy raport z uzasadnieniem. Do tego 2 scenariusze użytkownika (B = czat zamiast wyszukiwarki). Limit to 6 godzin, termin: 15.12. Stack Noa: TS + Node, React, MySQL, AI dowolne.

Cel: nie tylko odhaczyć punkty zadania, ale rozwiązać realny problem. **Persona: młody dorosły lub student szukający mieszkania albo pokoju na wynajem** (lub zakup). Uzgodnione decyzje:
- Wynajem i sprzedaż, mieszkania i pokoje. Rozdziela je pole `transaction` (twardy filtr, nigdy się nie mieszają w wynikach).
- Czat AI zamiast miliona filtrów, z edytowalnymi chipami filtrów (human-in-the-loop).
- Dodatki: wyszukiwanie „blisko miejsca” (geo), pełny miesięczny koszt najmu, profil (onboarding i ostatnie wyszukiwania) z sekcją „Dla Ciebie”, wprowadzanie głosem.
- Model AI: Claude API (`claude-haiku-5-5`). Repozytorium: `~/Developer/docplanner-estate`.

Zweryfikowane źródło: otodom zwraca `__NEXT_DATA__` z JSON-em ogłoszenia (cena, `characteristics` z czynszem, `target.Extras_types`, `Equipment_types`, `location.coordinates` + `mapDetails.radius`, `description` w HTML). Kategoria pokoi na wynajem istnieje (Warszawa: ok. 380 ofert, `estate: ROOM`). robots.txt nie blokuje `/pl/oferta/`.

## Architektura

Monorepo z npm workspaces:

```
docplanner-estate/
  docker-compose.yml          # MySQL 8 (utf8mb4_0900_ai_ci: „krakow” = „Kraków”)
  packages/shared/            # schematy zod + typy: Listing, Preferences, InterpretResult
  apps/api/                   # Fastify + TS
    src/db/migrations/*.sql   # zwykłe migracje SQL
    src/ingest/{fetch,extract,normalize,enrich,dedupe,load}.ts
    src/search/{query.ts,rank.ts,interpret.ts,fallbackParser.ts,geocode.ts}
    src/routes/{listings,interpret,recommendations,stats}.ts
  apps/web/                   # React + Vite + TS
    src/pages/{Search,Offer,Onboarding}.tsx
    src/components/{ChatBox,FilterChips,ListingCard,VoiceButton,ForYou}.tsx
    src/lib/profile.ts        # profil w localStorage
  eval/{extraction.labeled.json,queries.json,run.ts}
  seed/listings.sql           # znormalizowane ~100 ofert → działa bez scrapowania i bez klucza
  REASONING.md  SCENARIOS.md  README.md
```

**Główna idea architektoniczna: jeden schemat `Preferences`** (zod, w `packages/shared`). Powstaje z trzech wejść: czatu (LLM), onboardingu (3 pytania) i ręcznej edycji chipów. Ta sama funkcja `rank()` obsługuje wyniki wyszukiwania i sekcję „Dla Ciebie”.

```
Preferences = { transaction, propertyType?, city?, near?: {label, lat, lng, maxKm},
  budgetMax?, priceLevel?: 'low', areaMin?, areaMax?, roomsMin?,
  mustHave: Feature[], niceToHave: Feature[], neighbourhood: Tag[], text? }
```

## Pipeline danych (osobne, idempotentne etapy)

1. **fetch:** strony wyników otodom dla 4 segmentów: Warszawa pokoje na wynajem 20, Warszawa mieszkania na wynajem 30, Kraków mieszkania na wynajem 20, Kraków mieszkania na sprzedaż 30. Następnie strony ofert, z przerwą 1,5 s. Zapis do `data/raw/{id}.json` (gitignore). Zapisujemy **tylko** obiekt `ad`, **bez `contactDetails`/`owner`** (RODO). Raz pobrane nie jest pobierane ponownie.
2. **extract:** deterministycznie z JSON-a. Enumy na liczby (`THREE`→3, `floor_2`/`ground_floor`→2/0). `hidePrice` → `price = NULL`, nigdy 0. Opis bez HTML-a. Oferty deweloperskie z zakresami cen i metraży zostają pominięte (decyzja opisana w raporcie).
3. **normalize:** sprawdzenie sensowności (cena za m² i najem poza zakresem → `NULL` + flaga), kanoniczna nazwa miasta i dzielnicy, `quality_score` = kompletność pól.
4. **enrich (AI, raz przy imporcie):** Claude, structured output walidowany zodem, cache po hashu treści. Wyciąga z opisu:
   - `condition`,
   - brakujące cechy (balkon, winda, parking, umeblowanie, zwierzęta, „dla studentów”),
   - `utilities_included` i kwotę mediów / `deposit_pln`, jeśli opis je podaje,
   - `neighbourhood_tags` (cicho, zielono, blisko komunikacji, sklepy),
   - 2-zdaniowe neutralne `summary`,
   - flagę `description_conflicts` (opis przeczy polom).

   **Zasada:** pola strukturalne portalu zawsze wygrywają z AI. Kolumna `provenance` mówi, skąd pochodzi każda wartość.
5. **dedupe:** grupowanie po heurystyce (miasto, metraż ±1 m², cena ±3%, pokoje, piętro) z sygnałem `isCrossListed` → `dedupe_group_id`. Lista pokazuje jedną ofertę z grupy.
6. **load:** upsert po `(source, source_id)`, eksport do `seed/listings.sql`.

**Pełny koszt miesięczny (najem):** `total_monthly_pln = najem + czynsz administracyjny (characteristics.rent) + media (jeśli znane)`. Gdy media są nieznane, UI pokazuje „+ media (brak danych)”. Kwot nie zgadujemy. Domyślnie sortujemy i filtrujemy po pełnym koszcie.

## Schemat MySQL

`listings`:
- **źródło:** `source`, `source_id`, `url`, `title`, `description_clean`, `summary`, `images` JSON,
- **typ:** `transaction` ENUM(SELL,RENT), `property_type` ENUM(FLAT,ROOM),
- **cena:** `price_pln`, `admin_fee_pln`, `utilities_included`, `utilities_pln`, `total_monthly_pln`, `deposit_pln`, `price_per_m2`,
- **mieszkanie:** `area_m2`, `rooms`, `floor`, `total_floors`, `build_year`, `market`, `condition`, cechy jako kolumny BOOL, `neighbourhood_tags` JSON,
- **lokalizacja:** `city`, `district`, `street`, `lat`, `lng`, `location_exact` (radius = 0),
- **jakość:** `quality_score`, `description_conflicts`, `dedupe_group_id`, `provenance` JSON, `scraped_at`.

Indeksy: `FULLTEXT(title, description_clean, district, street)`, `(transaction, property_type, city, total_monthly_pln)`, `(city, price_pln)`.

`geocode_cache(query, lat, lng, label)`, `search_events(id, text, preferences JSON, result_count, opened_listing_id, edited_chips BOOL, created_at)`. Ta druga tabela zasila metrykę sukcesu.

## API (Fastify)

- `GET /api/listings`: filtry z `Preferences` jako query params + `q` (FULLTEXT) + `page`. Odległość liczona przez `ST_Distance_Sphere(POINT(lng,lat), POINT(?,?))`. Ranking: dopasowanie twardych filtrów, potem `rank()` (cechy nice-to-have, tagi okolicy, stan, `quality_score`, odległość).
- `GET /api/listings/:id`: pełna oferta, podsumowanie, rozbicie kosztu, mapa jako link, pochodzenie danych.
- `POST /api/interpret {text}` → `{preferences, explanation, clarifyingQuestion?}`:
  - Claude z narzędziem/JSON-em zgodnym z `Preferences`, walidowany przez zod.
  - **Niejasne słowa rozstrzygają dane, nie model:** „cheap” → `priceLevel: low`, rozwiązywane w SQL jako 33. percentyl `total_monthly_pln` (najem) lub `price_per_m2` (sprzedaż) w danym mieście i typie. „40m” → 34–46.
  - „near X” → `near.label`, potem geokodowanie na serwerze: Nominatim z cache i własnym User-Agentem, a gdy zawiedzie, mała tabela uczelni jako fallback.
  - Niejasne „kupno czy najem?” → `clarifyingQuestion`.
  - „Nice neighbourhood” → miękkie tagi z komunikatem w UI „na podstawie opisów ogłoszeń, niezweryfikowane”.
  - Bez klucza API: `fallbackParser.ts` (regexy: miasto, m², „tani/cheap”, pokój/mieszkanie, najem/kupno).
- `POST /api/recommendations {preferences, seenIds}` → top 6 z `rank()`, bez już oglądanych.
- `GET /api/stats/price-levels`: percentyle dla miast i typów (do chipa „tanio < X zł”).
- **Zero wyników:** serwer luzuje filtry krok po kroku (najpierw nice-to-have, potem odległość ×1,5, potem budżet +10%) i zwraca, co poluzował.

## Frontend (React + Vite)

- **Search:**
  - ChatBox jako główne wejście, z mikrofonem obok. VoiceButton korzysta z Web Speech API (pl-PL/en-US) i jest ukryty, gdy przeglądarka go nie wspiera.
  - Pod czatem edytowalne FilterChips z wyjaśnieniem interpretacji i dodatkowy panel klasycznych filtrów.
  - Lista z paginacją. Karta oferty pokazuje pełny koszt miesięczny, metraż, odległość od wskazanego miejsca i odznakę „ten sam lokal w N ogłoszeniach”.
- **Offer:**
  - zdjęcia (linki do CDN źródła) i dane z ich pochodzeniem,
  - podsumowanie AI z etykietą,
  - rozbicie kosztu i ostrzeżenie o konflikcie opisu z danymi,
  - link do oryginału.
- **Onboarding** (opcjonalny, do pominięcia): najem czy kupno → gdzie uczysz się lub pracujesz (geokodowanie) → budżet → 3 cechy obowiązkowe. Wynik to `Preferences`.
- **Profil** (`lib/profile.ts`):
  - ostatnie 10 zinterpretowanych `Preferences` + wynik onboardingu → scalony profil (najnowsza transakcja i miasto, mediana budżetu, najczęstsze cechy),
  - sekcja „Dla Ciebie” na stronie głównej, przycisk „wyczyść profil”,
  - bez logowania, dane zostają w przeglądarce (świadoma decyzja dotycząca prywatności, opisana w raporcie).

## Ewaluacja

- `eval/extraction.labeled.json`: 15 ręcznie oznaczonych ofert → trafność dla każdego pola (stan, cechy, media w cenie).
- `eval/queries.json`: 10 zapytań, w tym A, B i zapytanie studenta o WEiTI PW → poprawność `Preferences`.
- `npm run eval` wypisuje tabelę wyników, a liczby trafiają do REASONING.md.
- Testy jednostkowe (vitest): normalizatory (enumy, ceny, `hidePrice`), `fallbackParser`, rozwiązywanie `priceLevel`, luzowanie filtrów.

## Dokumenty

- **REASONING.md (1 strona):**
  - jakie dane i dlaczego, jak traktowany jest bałagan w danych, gdzie AI i dlaczego (oraz gdzie celowo nie),
  - **założenie:** pola portalu są bardziej wiarygodne niż opis,
  - **metryka:** odsetek wyszukiwań zakończonych otwarciem oferty z top 10 bez edycji chipów (`search_events`),
  - **ograniczenia:** zależność od wewnętrznego JSON-a otodom; brak polskiej odmiany w FULLTEXT; odległość w linii prostej zamiast czasu dojazdu; „ładna okolica” tylko z opisów; brak cold-start i ewaluacji rekomendacji przy 100 ofertach i zerze użytkowników,
  - **więcej czasu:** czas dojazdu komunikacją, drugie źródło i deduplikacja przez embeddingi, polska odmiana, dane o okolicy z OSM, paginacja kursorowa.
- **SCENARIOS.md:** A (Kraków 40–80 m²), B („nice, cheap flat, 40m in Kraków”), C (student: pokój blisko WEiTI PW, głosem), ze zrzutami ekranu.
- **README:** uruchomienie (`docker compose up`, seed, `npm run dev`), opcjonalny `ANTHROPIC_API_KEY`, co jest mockiem, uczciwy czas pracy, krótka notka o pracy z Claude Code.

## Kolejność i budżet (priorytet od góry; dolne kroki odpadają pierwsze)

| # | Krok | Czas |
|---|---|---|
| 1 | Szkielet repo, docker MySQL, migracje, fetch + extract | 0:45 |
| 2 | normalize, dedupe, load, seed | 0:45 |
| 3 | API: lista, filtry, FULLTEXT, szczegóły, paginacja | 0:45 |
| 4 | Web: lista, filtry, strona oferty → **scenariusz A działa** | 1:00 |
| 5 | enrich (AI) + pełny koszt miesięczny | 0:35 |
| 6 | interpret + chipy + fallback + luzowanie → **scenariusz B** | 0:45 |
| 7 | geo (Nominatim + odległość) → **scenariusz C** | 0:30 |
| 8 | profil, onboarding, „Dla Ciebie” | 0:45 |
| 9 | głos | 0:15 |
| 10 | eval, testy, REASONING / SCENARIOS / README | 0:45 |

Suma to ok. 7 h, czyli około godzinę powyżej limitu 6 h. Kolejność cięć: głos → onboarding (zostaje profil z historii wyszukiwań) → dedupe uproszczony do samej flagi. Rzeczywisty czas trafia do README.

## Weryfikacja

1. `docker compose up -d` → `npm run migrate` → `npm run seed`: 100 rekordów, zapytania kontrolne SQL (brak cen = 0, brak `contactDetails`).
2. `npm test` (vitest) i `npm run eval`: tabela trafności.
3. Podgląd w panelu przeglądarki (`.claude/launch.json` dla api i web). Przejście scenariuszy:
   - **A:** Kraków 40–80 m², wyniki zgodne z filtrami.
   - **B:** czat „nice, cheap flat, 40m in Kraków”, chipy pokazują próg ceny.
   - **C:** „cheap room near WEiTI Politechnika Warszawska, nice neighbourhood”, sortowanie po km.
   - **Zero wyników:** komunikat o poluzowanych filtrach.
   - **Bez klucza:** działa fallbackParser.
   - **Telefon:** test na szerokości mobilnej.
4. Zrzuty ekranu do SCENARIOS.md.
