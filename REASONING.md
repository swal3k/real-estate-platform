# Reasoning

**Product bet:** people renting in Kraków and Warsaw choose by *what they will really pay each month* and *how far it is from where they go every day*. Portals show the headline rent. Lokum shows the full monthly cost, and says what is still unknown.

## Data, and why

100 otodom offers, picked to cover the three user journeys: Kraków (20 flats to rent, 30 for sale) and Warsaw (32 flats and 18 rooms to rent). For each offer we keep the money (price, admin fee, deposit), size and layout, 8 features such as balcony, lift and pets, the location (exact or district only), images and the description. We kept what a renter decides on (full monthly cost, size, place) and what the filters need; floor, build year and market are shown on the offer page but not used for search. Every field records its source: `portal`, `ai` or `derived`. Contact and owner data are never stored (GDPR), and phone numbers and emails are removed from descriptions.

## Messy data

- **Unknown is `null`, never `0`.** An unknown amount is a hatched part of the cost bar, not a smaller price.
- **The portal wins over text.** AI only fills empty fields. When they disagree (36 offers), the offer page says so.
- **Quality flags mark oddities**, e.g. an admin fee higher than the rent. The 20 offers located only to the district are left out of distance search instead of guessed.
- **The utilities lump sum is counted once.** Room landlords often put it in the "admin fee" field; when the text's amount matches, it is not added again.
- **Cross-listed duplicates** are grouped into one result (one pair in this sample; the heuristic matters more at scale).

## Where AI is used, and why

1. **Enrichment at ingest** (Claude Haiku, structured output). Fees, utilities, deposit, condition and neighbourhood live only in free Polish text, which rules cannot read reliably. Cached by prompt hash; all 100 offers cost about $0.04.
2. **Reading a search sentence** into the *same* schema the filters use, shown as removable chips with notes such as "40 m² read as 34–46 m²". The model never writes SQL, and "cheap" means the cheapest third of comparable offers in our data, not the model's opinion. Without a key, or over the call limit, a rule-based reader answers.

AI is **not** used for ranking, prices or distances, so those can be explained. Voice, the chat, onboarding and the "For you" page add no new logic: they all produce the same `Preferences` the filters use, and one ranking serves search and recommendations.

**Measured** (`npm run eval`, 15 offers labelled by hand, 11 queries; a small set, so directional, not a benchmark):

| What was measured | Without AI | With AI |
|---|---|---|
| "Is the monthly cost complete?" right | 53% | 93% |
| Deposits read correctly | 77% | 100% |
| Offers wrongly shown as complete | 0 | 0 |
| Query fields / whole queries right | 86% / 7 of 11 | 94% / 9 of 11 |

One query was a prompt-injection attempt; neither reader followed it.

## Key assumption

What advertisers write about fees is accurate enough to add up. When it is not, we say "unknown" or "these disagree" rather than show a precise but wrong number.

## Success metric

**The share of searches where the person opens one of the top 10 results without editing the chips.** One number for "we understood the intent and ranked well", logged in `search_events`. Counter-metric: searches that end with zero results.

## Failure mode

**The same money described twice.** The portal says rent 1300 + fee 400; the text says rent 1250 + bills 450. We add the 450 as utilities and show 2150 instead of 1700. The conflict notice appears, but the headline number is wrong.

## With more time

- A per-field confidence score, a review queue for conflicts, and a larger labelled set with the eval in CI.
- Transit time instead of straight-line distance, a map, and scheduled re-fetching; cities in one shared list, so a new city is config plus one ingest run.
- A public deployment: not done because the offers and photos belong to otodom.
