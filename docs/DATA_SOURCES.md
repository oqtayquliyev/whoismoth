# Data sources: status

Assessed 19 October 2026. Re-check before adding a provider.

| Source | Implemented | Authorized | Technically available | Decision |
|---|---|---|---|---|
| **User-recorded captures** — the user opens the profile in their own Instagram, copies or types the suggested accounts, reviews and saves | Yes (`src/lib/providers/manual.ts`, `src/lib/capture/parse.ts`) | Yes: the user reports what they can see; WhoIsMoth contacts no Instagram system | Yes | **In use** |
| Target profile details (name, bio, counts, private/verified) | Yes, user-entered with source `user_entered` and a timestamp per field | Yes | Yes | **In use**; anything not entered shows "Unavailable" |
| Profile photos | No | Fetching Instagram images server-side means scraping their CDN | — | Neutral placeholder shown |
| **Instagram Business Discovery** (official profile metadata) | Yes (`src/lib/providers/businessDiscovery.ts`), config-gated | Yes, official Meta API | Public **professional** accounts only; needs the owner's IG Professional account + App Review | **In use when configured** — real photo, name, bio, follower and post counts. Never suggestions. |
| Automatic suggested-accounts retrieval | No | No authorized source exists | The “Suggested for you” row is a logged-in UI surface, not in any API | **Not possible** — see `docs/FEASIBILITY.md` |
| Instagram Basic Display API | No | — | Retired by Meta in December 2024 | Not possible |
| Scraping, headless browsers, reusing a logged-in session or cookies | No | No: contrary to Instagram's Terms of Use; requires credentials WhoIsMoth must never handle; for private profiles it would bypass the owner's privacy settings | Blocked by anti-automation controls | **Will not implement** |
| Third-party "Instagram viewer" APIs | No | Unclear provenance, typically scraping-based | — | Not implemented |

## Live data

There is no authorized way for a third-party service to show another person's
Instagram suggested accounts or private profile details "live". The workspace
therefore never displays a live status; every value shows its source and the
time it was recorded.

## Adding a provider

A provider must output `ValidSnapshot` (`src/lib/providers/types.ts`) with a
source type and capture method you can defend, and report its
supported/authorized/available status in `providerStatuses()`. The scoring
engine, database and UI need no changes. Never add a provider that requires
Instagram passwords, cookies or tokens.
