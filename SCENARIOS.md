# User journeys

All screenshots come from the running prototype with the committed seed data, at 1280 × 900.

## A. Kraków flats, 40–80 m²

Filters: city Kraków, whole flat, size 40–80. You can type it or open
`/?type=FLAT&city=Kraków&areaMin=40&areaMax=80`.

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
- The sentence does not say rent or buy, so the app **asks**: it shows rentals now and offers a one-tap switch to Buy. Buy recalculates "cheap" per m².
- Without an API key, a rule-based reader produces the same chips for this sentence.

**If nothing matches everything:** the app loosens one constraint at a time and says exactly what changed, for example "Raised the budget by 10% to 2 695 zł". Must-have features are never loosened.

## C. Student, by voice: a room near WEiTI (Warsaw University of Technology)

**1. Speaking.** The microphone button turns yellow, and the words appear in the field as they are recognised.

![Listening](docs/screenshots/c1-voice-listening.png)

**2. The result.** When the student stops speaking, "pokój dla studenta blisko WEiTI do 1800 zł" is read like a typed sentence:
- city Warszawa, a room, up to 1 800 zł a month;
- **near WEiTI (3 km)**, using known coordinates of university buildings;
- 2 rooms within 1 km and 2.3 km in a straight line;
- offers with only a district-level location are left out of "near" searches rather than guessed.

![Results](docs/screenshots/c2-voice-results.jpg)

**3. "For you".** "Save as my preferences" stores the search in this browser, with no account. The For you page then explains each pick with facts only:
- "1 km from WEiTI";
- "1590 zł a month in total, within your 1800 zł";
- for an offer with unknown fees, "1300 zł a month before fees not stated".

![For you](docs/screenshots/c3-for-you.jpg)

Voice uses the browser's Web Speech API, which works in Chrome, Edge and Safari. The button is not shown where the API is missing, such as in Firefox. In Chrome, the audio is processed by the browser vendor's speech service. These screenshots were taken with a simulated recognition result, because the preview browser has no microphone.
