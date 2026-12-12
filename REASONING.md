# Reasoning

**Product bet:** people renting in Kraków and Warsaw choose by *what they will really pay each month* and *how far it is from where they go every day*. Portals show the headline rent. Lokum shows the full monthly cost, and says what is still unknown.

## What data was extracted, and why

The dataset is 100 otodom offers, chosen to cover the three user journeys:

| City | Rent: flats | Rent: rooms | Sale: flats |
|---|---|---|---|
| Kraków | 20 | – | 30 |
| Warsaw | 32 | 18 | – |

Fields kept for each offer:

- **Money:** price, admin fee, deposit.
- **Size and layout:** area, rooms, floor.
- **Features:** 8 features (balcony, lift, parking, furnished, pets, students welcome, air conditioning, garden).
- **Location:** coordinates, plus whether they are exact or only the district.
- **Content:** images and the description.

Each field records its source: `portal`, `ai` or `derived`. Contact details and owner data are never stored (GDPR), and phone numbers are removed from descriptions.

## Messy data

- **Unknown is `null`, never `0`.** The UI shows an unknown amount as a hatched part of the cost bar, not as a smaller price.
- **The portal wins over text.** AI only fills empty fields.
- **Disagreements are shown, not hidden.** 36 offers have a mismatch between the description and the portal fields, and the offer page says so.
- **Quality flags mark the oddities.** Examples:
  - a room listed with the whole flat's area;
  - an admin fee that is higher than the rent;
  - a location known only to the district (20 offers). These are left out of distance search instead of being guessed.
- **The utilities lump sum is counted once.** Room landlords often put the utilities lump sum in the "admin fee" field. If the text's utilities amount equals that fee, it is not counted a second time.
- **Cross-listed duplicates** are grouped into one result.

## Where AI is used, and why

1. **Enrichment at ingest (Claude Haiku, structured output).** Fees, utilities, deposit, condition, neighbourhood mentions and a short English summary live only in free Polish text. Rules cannot read that reliably. Results are cached by prompt hash, and the run over all 100 offers cost about $0.04.
2. **Reading a search sentence.** The model fills the *same* preferences schema the filters use. The person sees the result as removable chips, plus notes such as "40 m² read as 34–46 m²". When the model is unavailable, a rule-based reader takes over.
   - The model never writes SQL.
   - "Cheap" is not the model's opinion. It is the cheapest third of comparable offers in our data.

AI is **not** used for ranking, prices or distances. Those are computed so they can be explained.

**Measured (`npm run eval`, 15 offers labelled by hand, 10 queries):**

| What was measured | Without AI | With AI |
|---|---|---|
| Offers where "is the monthly cost complete?" was right | 53% (portal fields only) | 93% |
| Deposits read correctly | 77% | 100% |
| Offers wrongly shown as complete | 0 | 0 |
| Query fields read correctly | 87% (rules) | 93% (model) |
| Queries read fully right | 7/10 (rules) | 8/10 (model) |

One query was a prompt-injection attempt. Neither reader followed it.

## Key assumption

What advertisers write about fees is accurate enough to add up. When it is not, we prefer to say "unknown" or "these disagree" over showing a precise but wrong number.

## Success metric

**The share of searches where the person opens one of the top 10 results without editing the chips the app understood.**

- It measures, in one number, whether we read their intent and ranked well.
- It is logged in `search_events` (see the SQL in the README).
- Counter-metric: the share of searches that end with zero results.

## Failure mode

**The same money described twice.** In one labelled offer, the portal says rent 1300 + fee 400, while the text says rent 1250 + bills 450. We add the 450 as utilities and show 2150 instead of 1700. The conflict notice appears, but the headline number is wrong.

A related issue: "with a lift, parking is a must" makes *both* features required, so the results shrink. The chip is visible and removable, but the person has to notice it.

## With more time

- A per-field confidence score, plus a review queue for conflicting offers.
- Re-checking that the sum matches whenever the text states a total.
- A larger labelled set, with the eval running in CI.
- Real travel time (transit) instead of straight-line distance, and a map.
- Scheduled re-fetching with change detection.
- A/B testing soft ranking against the success metric.
