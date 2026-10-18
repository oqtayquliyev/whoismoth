# Data sources: status

Assessed 19 October 2026. Re-check before adding a provider.

| Source | Supported here | Authorized | Technically available | Decision |
|---|---|---|---|---|
| **User-recorded observations** (user types accounts they saw while signed in to their own Instagram) | Yes (`src/lib/providers/manual.ts`) | Yes: the user reports what they can see; WhoIsMoth touches no Instagram system | Yes | **In use** |
| Instagram Graph API / Instagram API with Instagram Login (Meta) | No | Only for accounts that authorize your app, typically business/creator accounts you manage | Does not expose another user's "Suggested for you" list or following list | Not implemented |
| Instagram Basic Display API | No | — | Retired by Meta in December 2024 | Not implemented |
| Scraping, headless browsers, or reusing a user's logged-in session/cookies | No | No: contrary to Instagram's Terms of Use; requires credentials WhoIsMoth must never handle | Fragile and blocked | **Will not implement** |
| Third-party "who did X follow" APIs | No | Unclear provenance; typically scraping-based | — | Not implemented |

## Adding a provider

Implement `DataProvider` (`src/lib/providers/types.ts`): `status()` must report
`supported/authorized/available` honestly, and `parseBatch()` must output
`ObservationInput` rows with a `sourceType` and a provenance you can defend.
The scoring engine, database and UI need no changes. Do not add a provider that
requires Instagram passwords, cookies or tokens.
