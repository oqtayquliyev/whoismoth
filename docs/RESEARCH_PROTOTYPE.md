# WhoIsMoth recommendation research prototype

## Purpose

This prototype describes patterns in recommendation lists that a user has recorded. It does not automatically retrieve Instagram recommendations and does not expose Instagram's internal algorithm.

## Observation unit

Each observation should be interpreted in the context of:

- target profile username
- viewing account/session, if the user chooses to record it
- recommendation surface (for example, profile suggestions, Explore, or search)
- capture timestamp
- ordered usernames visible in that capture
- capture method and provenance

The current application records the target, timestamp, recommendation surface, capture method, and ordered usernames. It does not currently record a viewer identifier. Therefore, the current product cannot perform a valid between-viewer comparison. Do not infer viewer identity from other fields.

## Descriptive measures

The research module calculates:

- recurrence: number of unique accounts observed in at least two captures
- adjacent-list Jaccard similarity: shared accounts divided by the union of accounts in two consecutive lists
- additions and removals between consecutive captures
- rank changes and rank correlation among accounts shared by two lists
- aggregate observation and unique-account counts

These are descriptive statistics. They do not establish causation, explain Instagram's internal ranking logic, or indicate that one account follows, visits, messages, or knows another account.

## Experiment guidance

For meaningful comparisons, keep the target, viewer context, recommendation surface, and capture procedure as consistent as possible. Record changes to these conditions when known. Compare repeated captures over time and, separately, compare viewers only when the viewer context is explicitly documented. Treat missing context as a limitation rather than guessing it.

## Data-source boundary

The automatic suggestion provider remains unavailable because no authorized source for the exact recommendation list has been verified. The existing user-assisted capture flow remains the data-acquisition path. Official Business Discovery can populate limited metadata for eligible public professional accounts; it does not return recommendation lists.

## Validation

The analysis functions are deterministic and covered by unit tests using synthetic observations. Synthetic tests validate calculations only. They do not validate claims about Instagram's actual algorithm. The UI labels these outputs as research signals and repeats the limitations alongside the results.
