# Recommendation Signal Score (experimental)

Version: `rss-0.1-experimental` (`src/lib/scoring/engine.ts`)

## What it is

An ordering heuristic over accounts the user **recorded seeing** in Instagram
recommendation surfaces. It answers one question: *which accounts recurred most
consistently in these observations?*

## What it is not

- Not a probability. A score of 80 does not mean "80% likely".
- Not validated. It has never been compared with consented ground truth.
- Not evidence of a follow, recent or otherwise. Instagram's suggestions depend
  on the viewer's own activity, contacts, location, popularity, ads and many
  undisclosed factors.

Until it is validated against consented ground truth, the product must keep the
name "Recommendation Signal Score" and the "experimental" label.

## Inputs

Each observation: `batchId` (one sitting), `username`, optional `position`,
optional public `followerCount`, `observedAt`, `sourceType`. A username recorded
twice in one sitting counts once.

## Components (each 0–1, or "unknown")

| Component   | Meaning                                                                 | Unknown when |
|-------------|-------------------------------------------------------------------------|--------------|
| frequency   | sets containing the account ÷ all sets                                  | never        |
| persistence | time between first and last appearance ÷ total time span               | one set, or all sets share a timestamp |
| position    | mean of `1 − (pos−1)/(maxPos−1)` per set (1 = top of list)              | no positions recorded |
| emergence   | absent from earliest set(s), then present in most later sets            | fewer than 3 sets |

`raw = Σ(weight × component) / Σ(weight of known components)`

## Completeness and confidence

`completeness = 0.5 × (share of weight with data) + 0.2 × (follower count known) + 0.3 × min(1, sets ÷ confidenceSessions)`

`score = round(100 × raw × (0.6 + 0.4 × completeness))`. Thin data lowers the score.

Confidence label: **higher** needs ≥ `confidenceSessions` sets and completeness ≥ 0.75;
**moderate** needs ≥ 2 sets and completeness ≥ 0.5; otherwise **low**.

## Exclusions

- `followerCount ≥ celebrityFollowerThreshold` → excluded as a popular account.
  Accounts with no recorded count cannot be filtered; the explanation says so.
- Fewer than `minAppearances` appearances → excluded (lowered to the number of
  sets when fewer sets exist, with a note). Small accounts receive **no** bonus.

All thresholds and weights are admin settings (`/admin/settings`).

## Explanations

Every result stores `observed` (facts from the data), `inferred` (what the
heuristic reads into them, with the "not evidence of a follow" caveat on
emergence), `missing` (data gaps) and the component values.

## Known limitations

- Personalisation: two people looking at the same profile see different suggestions.
- Observations are user-entered and unverifiable; typos create new accounts.
- Follower counts are whatever the user typed.
- Weights are hand-picked, not learned.
- Rank 1 being "highest" means only "most consistent in these observations".

## Validation plan (before removing "experimental")

Collect consented ground truth (users who share their own following changes),
measure ranking quality (e.g. precision@k against a random baseline), check
calibration if scores are ever presented as likelihoods, and version the scorer.
