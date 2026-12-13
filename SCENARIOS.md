# User journeys

All screenshots come from the running prototype with the committed seed data, at 1280 × 900.

## Start: the home page

![Home](docs/screenshots/home.jpg)

The home page says what Lokum does and takes a sentence straight away, typed or spoken. The four example chips run journeys A, B and C. Rent or Buy in the top bar applies to every search and to the offers shown below the hero: two city tiles and the newest offers, filterable by city, so the page can be browsed without typing. "For you" shows four picks once preferences are saved, and an invitation to set them before that. Once the main search field scrolls out of view, the guide (the house mascot) appears in the corner and takes a sentence from any page. The heart on any offer keeps it in this browser, with no account; the heart in the top bar counts them and opens them at the top of For you.

## A. Kraków flats, 40–80 m²

Filters: city Kraków, whole flat, size 40–80. You can type it or open
`/search?type=FLAT&city=Kraków&areaMin=40&areaMax=80`.

![Scenario A](docs/screenshots/a-krakow-40-80.jpg)

**What it shows:**
- **8 offers.** The filters appear as removable chips, and the URL holds the whole search, so it can be shared and the back button works.
- **A cost bar for every offer.** It splits rent, admin fee and utilities. A hatched end means part of the cost is not stated, so "6 199 zł / month + unknown" does not pretend to be complete.
- **Clear sources.** The second offer's 150 zł of utilities came from the description, and the offer page says so.

## B. Vague chat: "nice, cheap flat, 40m in Kraków"

![Scenario B](docs/screenshots/b-chat-vague.jpg)

The sentence is turned into the same filters as in A. Every guess is visible and can be removed:
- "40m" becomes **34–46 m²**. A note explains the ±15%.
- "cheap" becomes **up to 2 950 zł a month**: the cheapest third of comparable Kraków rentals, by *full* monthly cost. It is computed from our data, not guessed by the model.
- "nice" becomes **good condition first**. This only ranks the results and never hides offers.
- The sentence does not say rent or buy, so the app **asks**: it shows rentals now and offers a one-tap switch to Buy. Buy recalculates "cheap" per m². If Buy is already selected in the top bar, the app uses it and does not ask.
- Without an API key, a rule-based reader produces the same chips for this sentence.

**If nothing matches everything:** the app loosens one constraint at a time and says exactly what changed, for example "Raised the budget by 10% to 2 695 zł". Must-have features are never loosened.

## C. Student, by voice: a room near WEiTI (Warsaw University of Technology)

**1. Speaking.** On the home page, the microphone button turns amber, and the words appear in the field as they are recognised.

![Listening](docs/screenshots/c1-voice-listening.jpg)

**2. The result.** When the student stops speaking, "pokój dla studenta blisko WEiTI do 1800 zł" is read like a typed sentence:
- city Warszawa, a room, up to 1 800 zł a month;
- **near WEiTI (3 km)**, using known coordinates of university buildings;
- 2 rooms within 1 km and 2.3 km in a straight line;
- offers with only a district-level location are left out of "near" searches rather than guessed.

![Results](docs/screenshots/c2-voice-results.jpg)

**3. "For you".** "Save as my preferences" stores the search in this browser, with no account. The For you page then explains each pick with facts only:
- "1 km from WEiTI";
- "1590 zł a month in total, within your 1800 zł";
- for an offer with unknown fees, "Rent 1300 zł; fees not stated, so it may go over your 1800 zł".

![For you](docs/screenshots/c3-for-you.jpg)

Voice uses the browser's Web Speech API, which works in Chrome, Edge and Safari. The button is not shown where the API is missing, such as in Firefox. In Chrome, the audio is processed by the browser vendor's speech service. These screenshots were taken with a simulated recognition result, because the preview browser has no microphone.
