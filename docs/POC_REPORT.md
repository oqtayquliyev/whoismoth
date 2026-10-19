# WhoIsMoth core-feature spike: VERDICT

**Core feature:** enter a username → automatically retrieve that profile's *actual personalized Instagram "Suggested for you" recommendation row* → collect repeated real observations → rank recurring accounts.

## Result: **BLOCKED**

The core feature cannot be delivered through any legitimate, authorized source. The blocker is external and not a code problem: **no official or licensed data source returns a profile's personalized recommendation row.** The only sources that do return it obtain it by scraping Instagram's logged-in endpoints, which is excluded by the assignment's own constraints (no scraping, no bypass, no credentials).

What *is* delivered: a real, authorized **profile-metadata** integration (photo, name, bio, follower/post counts for public professional targets), and the recurrence ranking over observations. The recommendation-retrieval provider is isolated behind a clean interface marked BLOCKED.

## Phase 1 — repository state (verified against the code, this session)

| Capability | State | Where |
|---|---|---|
| Username → report, workspace, versioned snapshots, comparison, ranking, dashboard | Implemented, tested | `src/lib/reports.ts`, `src/lib/scoring/engine.ts` |
| Suggestion data source | **User-captured only** — no automatic retrieval exists | `src/lib/providers/manual.ts` |
| Official profile metadata (photo, name, bio, counts) | Implemented, config-gated, tested | `src/lib/providers/businessDiscovery.ts` |
| Automatic suggestion provider | **Null by design** (blocked) behind a clean interface | `src/lib/providers/suggestions.ts` |
| Nothing mocked or faked | Confirmed — no provider returns invented data; unconfigured = "unavailable" | — |

## Phase 2 — every route evaluated

Treating no API name, marketing claim or sample JSON as proof; verified against vendor/Meta docs this session.

| Route | Returns the recommendation row? | Source | Verdict |
|---|---|---|---|
| **1. Official Instagram/Meta API** (Business Discovery, Hashtag Search, oEmbed) | **No.** No endpoint for suggested/similar/recommended accounts exists. Business Discovery returns profile metadata for public *professional* accounts only. | Licensed Meta API | Metadata only; **no suggestions** |
| **2. Commercial "suggested accounts" vendors** (socialcrawl, anysite, Apify related-profiles scraper) | Some *claim* the real row | **Scraping** Instagram's logged-in endpoints (socialcrawl: "Scrape Instagram Similar data"; Apify actor is a "scraper"; anysite is an unofficial API) | **Excluded** — violates Instagram Terms; not licensed |
| **3. Licensed datasets / documented integrations** | No | — | None found that carries the recommendation row |
| **4. User-authorized, user-operated capture** (no credentials held by WhoIsMoth) | Yes, for what the user can see | The user's own eyes/session, entered or pasted | **Implemented** — the working route |
| **5. Sanctioned testing/research program** | No such program grants access to another account's suggestion row | — | None exists; not invented |

Sources: [Meta Business Discovery](https://developers.facebook.com/documentation/instagram-platform/instagram-api-with-facebook-login/business-discovery) · [Phyllo: social media public data](https://www.getphyllo.com/post/social-media-public-data) · [socialcrawl similar](https://www.socialcrawl.dev/platforms/instagram/similar) · [Apify related-profiles scraper](https://apify.com/scrapio/instagram-related-person-scraper) · [Meta transparency: IG suggested accounts ranking](https://transparency.meta.com/features/explaining-ranking/ig-suggested-accounts/).

## Phase 3 — proof of concept

- **Suggestion retrieval:** no POC is possible, because no authorized source exists to test. A passing POC would require a scraping route, which is out of scope. Not run, not faked.
- **Official metadata (Business Discovery):** a genuine integration exists, but a live end-to-end run needs an App-Reviewed Instagram Professional access token, which is not available in this environment. I did not fabricate an HTTP transcript. The integration is covered by automated tests with a stubbed transport (`tests/metadata.test.ts`), which assert the exact request shape, correct parsing of real fields, and that personal/private/unknown targets return `not_professional` with no fabricated data. Steps to run the real POC yourself are below.

Every field WhoIsMoth shows is traceable to a source: `account_metadata.source` is either `user_entered` or `instagram_business_discovery`; the UI labels which.

## Phase 4 — what was implemented

- `businessDiscovery.ts`: official metadata provider (real photo/name/bio/counts, public professional only, never suggestions).
- `refreshOfficialMetadata()` in `reports.ts`: fills the target card automatically on report open when configured; caches for an hour; no-op otherwise.
- `suggestions.ts`: the `SuggestionProvider` interface and `automaticSuggestionProvider()` — the clean seam where a legitimate recommendation source would plug in. Returns null today, with `SUGGESTION_BLOCKER` naming the dependency.
- Admin → Privacy and audit lists every route's supported/authorized/available status honestly.

## Phase 5 — acceptance

- **Automatic recommendation retrieval: FAILED (BLOCKED).** Entering a username does not, and cannot via a legitimate source, fetch the real suggestion row. Dependency: an authorized source for Instagram's personalized suggestion row — none exists; the only providers scrape in violation of Instagram's Terms.
- **Authorized profile metadata: PASSES** (for public professional targets, once `IG_*` is configured).
- **Recurrence ranking over observations: PASSES**, over user-captured observations.

## Run the metadata POC (the part that can legitimately pass)

1. Create an Instagram **Professional** account; link a Facebook Page.
2. Create a Facebook app; complete **App Review** for `instagram_basic` + business discovery and business verification.
3. Get a user access token and your IG business account id.
4. Set `IG_ACCESS_TOKEN` and `IG_BUSINESS_ACCOUNT_ID`; redeploy.
5. Open a report for a **public professional** username → the card fills with the real photo and counts, labeled "Instagram (official Business Discovery)". A personal/private username shows "Unavailable". No run returns suggestions.
