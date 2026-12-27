# HC Garden campus refresh and mobile release

Target public availability by **27 December 2026 (Singapore time)**, subject to store eligibility and review. Aim to submit by **18 December** for accounts already eligible for production.

## Current app review

The December 2026 repository starts from `600f429`, a static web app converted from the original React Native project. Its map shows three trails and 40 trail stops. The searchable catalog has 119 flora and 18 fauna entries, and the history view has 11 photos. Browser checks on the published upstream app covered the map, catalog search, species details, trail links, historical photos, and acknowledgements. [Published upstream app](https://xlzior.github.io/hc-garden-revived/)

The campus overlay is a single georeferenced PNG. A replacement needs a school-approved map and verified reference points so the overlay and existing pins stay aligned. The refreshed Campus tab starts with the 2025 Heritage Centre renovation and links to the nearby Clock Tower stop. The building, path, photo, and planting inventory still needs a campus walk. [Insights @ HCI](https://insights.hci.edu.sg/post/a-glimpse-into-hwa-chong-s-history-hwa-chong-s-heritage-center)

The web shell and content can reopen offline after a successful online visit. Legacy Imgur photos and OpenStreetMap tiles need connectivity. Keep the local campus overlay available and bundle the agreed set of owned photos for the store build. Distance sorting currently uses web geolocation. Check the permission behavior on both native platforms and connect it to an explicit user action before release.

## Three-week schedule

| Dates (SGT) | Work | Completion check |
| --- | --- | --- |
| 6–12 December | Confirm store ownership and existing listing identities. Ask Estates/Gardens for the current map and campus changes. Walk all three trails, prioritize stops with changed access, and capture photos and plant observations. Generate test projects. | Approved field inventory with an owner for each entry. Test distribution started as soon as the store account permits. |
| 13–19 December | Write and review plant and landmark entries. Add approved photos, reconcile route coordinates and the overlay, and verify data links. Test on real iPhone and Android devices, including offline mode. Prepare listing text, artwork, screenshots, privacy disclosures and signed builds. | Content freeze by 16 December. Submit eligible builds by 18 December. |
| 20–27 December | Follow store feedback, address release blockers, and check the approved listings and install flows. Finish any mandatory Play testing and apply for production access as soon as eligible. | Public availability confirmed on both stores, or record the outstanding review or account requirement and revise the date. |

Google Play requires eligible newer personal accounts to run a closed test with at least 12 continuously opted-in testers for 14 days before applying for production access. If that applies, start the test in the first few days. The production-access application and app review can push availability beyond 27 December. [Google Play closed testing requirements](https://support.google.com/googleplay/android-developer/answer/14151465)

## Account ownership

School access to either store account is unconfirmed. Ask the school’s IT or administration team during the first two days to check for existing accounts and old HC Garden listings. Have the account owners confirm the listing identifiers and invite the release team through the consoles.

The original Expo project used `com.hci.biodiversity2019` as both the iOS bundle identifier and Android package name. A public lookup in the Singapore storefront returned no listing on either store on 6 December. Use the identifier to search inside the developer consoles for an existing or unpublished app record before choosing the production identifier. [Original Expo configuration](https://github.com/xlzior/hci-biodiversity/blob/master/app.json)

If the accounts need to be created, have an authorized school representative begin Apple Developer Program and Google Play Console organization verification while the campus survey proceeds. Confirm which school legal entity will publish the app and check its D‑U‑N‑S number. An eligible educational institution can request Apple’s membership fee waiver. Allow for identity verification and store review before confirming the public date. [Apple organization enrollment](https://developer.apple.com/help/account/membership/program-enrollment/) [Google Play organization requirements](https://support.google.com/googleplay/android-developer/answer/13628312)

If account verification or signing is still pending in Week 3, target a tested web release for the approved audience and keep the native packages ready for submission once access is available.

## Campus and plant survey

Compare today’s campus with the app stop by stop. Begin around the Clock Tower and Heritage Centre on the Kah Kee trail, then survey the rest of Kah Kee, Kong Chian and Jing Xian. Ask Estates about new structures, renamed spaces, changed walking routes and visitor access. Record additions, moves and removals, along with the map or staff source confirming each change.

Four existing photo hotspots need field identification. Check Beside Clock Tower (`trail-03/route-15`, missing species record `flora-117`), the Arid Garden (`trail-03/route-14`), High School Block D (`trail-03/route-18`), and Kong Chian Administration Centre (II) (`trail-02/route-04`). All existing species-to-trail links point to valid stops.

| Field | Buildings and trails | Plants |
| --- | --- | --- |
| Identification | Official building name, alternate names, opening or renovation date | Common name, scientific name, identification confidence |
| Location | Approved visitor-side point, GPS, nearest trail stop, any access changes | Trail stop ID, observation location, date seen |
| Photography | Exterior, signage, and a wide photo of the approach | Whole plant, leaves and stems, flowers or fruit when present, and a context shot |
| Publication | Photographer, approved credit, permission, alt text, reviewer | Photographer, approved credit, permission, alt text, botanical reviewer |
| Source | Estates confirmation or official school publication | Field observation and an authoritative species reference |

Capture new photos during the walk. Keep originals in the school’s shared folder and export optimized copies for the app. Photograph places and plants from approved routes, and frame photos to avoid identifiable students. Keep location notes and relevant dates in the inventory.

For each verified plant, write about 60–100 words covering how to identify it, where it was observed on campus, and one sourced fact about its ecology or relationship to local wildlife. Use the field notes for the campus observation and a source such as NParks for identification and background. Hold uncertain IDs for review. For buildings, write a short description of what changed, what visitors can see, and how it relates to the trail. [NParks Flora & Fauna Web](https://www.nparks.gov.sg/florafaunaweb/)

## Store release

- Confirm school control of Apple Developer and Play Console, and check whether the original iOS and Android store listings still exist. For an update, reuse their bundle ID and package ID, increment the build numbers, and arrange the appropriate signing access. The repository’s Capacitor identifier is for development until the school confirms it.
- Add the verified content, review rights to the original project and media, and check that all primary flows work with real phones. Test startup, all tabs, route navigation, catalog search, photo views, offline startup, denied location permission, rotation, and safe areas. Provide bundled offline functionality and describe it accurately in Apple’s review notes. [Apple App Review Guidelines](https://developer.apple.com/app-store/review/guidelines/#minimum-functionality)
- Build iOS with Xcode 26 or later using a supported iOS SDK and distribute with TestFlight. Build a signed Android App Bundle targeting API 36 or higher and test via Play Console. Use school-controlled signing and store access. [Apple SDK requirements](https://developer.apple.com/support/upcoming-requirements/requirement-20260428a/) [Google Play target API requirements](https://support.google.com/googleplay/android-developer/answer/11926878)
- Prepare a support contact, public privacy policy, accurate Apple App Privacy and Google Play Data Safety answers, content ratings, device screenshots, and store artwork. Verify the effect of third-party tile and photo requests and the optional location flow before making privacy disclosures.
