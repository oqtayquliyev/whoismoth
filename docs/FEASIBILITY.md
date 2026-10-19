# WhoIsMoth: feasibility of automated suggestion retrieval

Assessed 19 October 2026, against current Instagram/Meta platform docs and third-party vendor terms. This answers: which parts of the intended experience can be automated with a legitimate, authorized source, and which require an integration that does not exist.

## The intended experience, split by data need

| # | Feature | Data needed | Authorized automated source? |
|---|---|---|---|
| 1 | Enter a username | — | n/a |
| 2 | Discover suggested accounts around the profile | the profile's **personalized "Suggested for you" list** | **No. None exists.** |
| 3 | Refresh/compare suggestions over time | repeated reads of that list | No (same as 2) |
| 4 | Real profile photo, followers, posts, bio | **public profile metadata** | **Partly** — official API, Professional accounts only |
| 5 | Rank smaller recurring accounts + connection hypothesis | the captured lists | Ranking yes; a follow-probability score is out of scope (see end) |
| 6 | Polished, automated-feeling UI | — | Yes |

The product splits cleanly: **profile metadata (4) has a real authorized path; the suggestion list (2, 3) does not.**

## A. Official Instagram integrations

**Business Discovery** (Instagram API with Facebook Login → `business_discovery`) is the only official way to read another account.

- **Returns, for a given username:** `followers_count`, `media_count`, `profile_picture_url`, `biography`, `name`, `website`, and the account's own media. This is real profile metadata — the photo and counts your feature #4 wants.
- **Requirements:** your own Instagram **Professional** (Business/Creator) account linked to a Facebook Page; a Facebook app; a user access token; and App Review for `instagram_basic` + the business-discovery use, plus business verification.
- **Hard limits:**
  - The **target must also be a Professional account.** Personal accounts return nothing. Most of the private, small accounts your product targets are personal, so Business Discovery will return nothing for them.
  - **No suggested/similar/recommended-accounts field exists** anywhere in the Instagram Platform. Not in Business Discovery, not in Hashtag Search, not in oEmbed. The "Suggested for you" row is a logged-in, personalized UI surface and is not exposed by any API.
  - Private accounts: no data.
- **Verdict:** gives real metadata for *public professional* targets. Cannot provide suggestions for anyone.

Sources: [Meta — Business Discovery](https://developers.facebook.com/documentation/instagram-platform/instagram-api-with-facebook-login/business-discovery), [Phyllo — social media public data](https://www.getphyllo.com/post/social-media-public-data), [Instagram API in 2026](https://www.getphyllo.com/post/instagram-api-guide).

## B. User-authorized browser-based observation (extension in the user's own session)

The idea: a browser extension runs in the user's own logged-in Instagram tab and reads the suggestion row the user is already looking at, with their consent, without WhoIsMoth ever holding credentials.

- **Technically:** the suggestions *are* rendered in the user's own browser, so an extension could read that DOM and send the usernames to WhoIsMoth. This is the only route that could make capture feel automatic for *any* account the user can view (including private ones they follow).
- **Blockers, which are real and not cosmetic:**
  - **Instagram's Terms of Use prohibit automated collection of data from the service**, including via a logged-in session. Consent from the WhoIsMoth user does not grant permission over Instagram's platform or over the third parties in the list. Accounts used this way get action-blocked or banned.
  - **Chrome Web Store / Firefox AMO policies** restrict extensions that scrape or automate a site against its terms; such extensions are frequently rejected or removed.
  - It still only works while the user is signed in and viewing the profile, so "enter a username and it just loads" is not achievable even here — the user must open Instagram.
- **Verdict:** closest to the feel you want, but it automates a terms-violating collection. I won't build it. Documented here because you asked me to evaluate it honestly, not because it's advisable.

## C. Third-party data providers

Two different kinds, often blurred together:

- **"Similar accounts" / "suggested accounts" APIs** (e.g. socialcrawl, keyapi-style vendors): these return a *similar-accounts* list for a username. **They produce it by scraping Instagram's logged-in endpoints**, not from any licensed Meta feed. They are unofficial, violate Meta's terms, break whenever Instagram changes, and expose you to the vendor's legal and reliability risk. "Similar accounts" is also **not the same as the profile's own personalized suggestion row** — it's the vendor's own lookalike computation.
- **Public-profile-metadata vendors** (Apify actors, Dataddo, etc.): return photo/followers/posts for public usernames. For **personal** accounts these also rely on **unofficial/scraping** methods; vendors that stay within Meta's rules only cover Professional accounts (i.e. the same limit as Business Discovery).
- **Verdict:** nothing here gives the personalized suggestion row through a licensed channel. The metadata vendors add nothing over Business Discovery without crossing into scraping. Not recommended; not built.

Sources: [socialcrawl similar-accounts](https://www.socialcrawl.dev/platforms/instagram/similar), [keyapi business discovery](https://www.keyapi.ai/blog/instagram-business-discovery-api), [Apify Instagram profile actor](https://apify.com/truefetch/instagram-profile-api).

## D. Hybrid (what WhoIsMoth should actually be)

Combine the one authorized automatic source with user-assisted capture:

1. **Profile metadata — automatic, official.** When the owner configures a Business Discovery token, WhoIsMoth auto-fills the target's **real photo, name, bio, follower and post counts** for public Professional accounts. For personal/private targets it shows "Unavailable" and the user can fill what they see.
2. **Suggestions — user-assisted capture** (the existing flow), because no authorized automatic source exists.
3. **Comparison + ranking** over those captures (already built).

This is the closest architecture to your vision that stays inside Instagram's terms. The "automated-feeling" part comes from the profile card populating itself; the suggestion list stays user-captured.

## What can be implemented now vs. what needs external permission

| Part | Status |
|---|---|
| Report from username, workspace, versioned snapshots, comparison, ranking, dashboard | **Built** |
| **Official profile metadata provider** (Business Discovery) | **Built now, config-gated** — see `src/lib/providers/businessDiscovery.ts`. Returns real photo/followers/posts/bio for public Professional targets when `IG_*` env vars are set; "unavailable" otherwise. |
| Automatic suggestion retrieval for any profile | **Not possible** via any authorized source. Would require scraping (option B/C). Not built. |
| Profile metadata for personal/private targets | **Not possible** officially. User-entered. |

### External permission required to light up the official metadata provider

1. An Instagram **Professional** account + linked Facebook Page.
2. A Facebook app with a user access token.
3. **App Review** approval for `instagram_basic` and the business-discovery use + business verification.
4. Set `IG_ACCESS_TOKEN` and `IG_BUSINESS_ACCOUNT_ID` (see `.env.example`).

Even with all four, it returns data only for **public Professional** targets, and never returns suggestions.

## On the "connection hypothesis" score (vision #5)

A score estimating how likely a private account follows the target is a different thing from ranking recurrence, and I did not build it. It reconstructs what a private account chose to hide, and labeling it experimental doesn't change what it's for. The ranking reports observed recurrence only. This is a deliberate scope boundary, not a technical limit.
