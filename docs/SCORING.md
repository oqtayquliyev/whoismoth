# Recommendation evidence score (experimental)

Version: `evidence-2.0-experimental` (`src/lib/scoring/engine.ts`). Pure, deterministic, unit-tested.

## What it measures

Which accounts kept appearing in the suggestion lists **the user captured**
across several refreshes of Instagram, and how their position changed.

## What it is not

- Not a probability, and not "probability of a relationship".
- Not validated against consented ground truth. The weights are product heuristics.
- Not evidence of a follow, recent or otherwise, or of any personal relationship
  or communication. Suggestions also depend on the viewer's own activity.
- Follower counts, post counts, photos, gender or appearance are **never** used
  as evidence that two people know each other.

## Inputs

Current versions of each capture (corrections replace a capture; removed
captures are excluded): capture number, time, ordered usernames. Duplicates
inside one capture count once, at their first position.

## Components (each 0–100)

| Weight | Component | Definition | Unavailable when |
|---|---|---|---|
| 40% | Repeat appearance | appearances ÷ valid captures | never |
| 25% | Consistency | longest unbroken run of appearances ÷ valid captures | fewer than 2 captures |
| 20% | Position and trend | 80% average position score (`1 − (pos−1)/(listLength−1)`) + 20% trend score (rising 1, steady 0.6, falling 0.3; trend from the slope of position over captures, ±0.5 positions per capture) | — (trend part dropped for single appearances) |
| 15% | Data completeness | 60% × min(1, captures ÷ suggested captures) + 40% × share of followers / following / posts recorded | never |

`score = round(Σ weightᵢ × componentᵢ ÷ Σ weights of available components)`.
Unavailable components have their weight redistributed; each result reports
`weightsUsed`, `completeness` and a `missing` list.

Coverage: **limited** (< 3 captures), **partial** (< suggested), **full**.

## Exclusions (not evidence, just filters)

- Accounts whose recorded follower count is at or above the popular-account
  threshold are set aside.
- Accounts seen fewer than `minAppearances` times (default 2) are not ranked
  (lowered to the number of captures when fewer exist, with a note).

All weights and thresholds are admin settings.

## Report sections

Computed from the same captures: newly appearing (in the latest capture for the
first time), disappeared (seen before, absent from the latest), most consistent,
biggest position changes (first to latest appearance), and a capture timeline
with added/removed counts.

## Reproducibility

Captures are versioned, never edited in place; `report_results` store the
component breakdown with `scoring_version`. Re-running the engine on the stored
current captures reproduces the ranking.

## Validation plan

Before calling this anything but experimental: collect consented ground truth,
measure ranking quality against a random baseline, and version any change.
