# WhoIsMoth recommendation observation prototype

Status: research specification and offline analysis prototype. This is **not** an automated Instagram integration, and no synthetic output is evidence about Instagram's real behavior.

## Research question and unit of observation

Study what recommendation accounts are visibly presented in a precisely named Instagram interface, and how those lists vary over time and between consenting viewers. The observation unit is one ordered list seen by one viewer, for one target profile, on one recommendation surface, at one timestamp. A list must not be described simply as “the target's recommendations”: the viewer/session context may affect what that viewer sees.

Keep separate:

- **Target profile:** the profile whose page or context is being examined.
- **Viewing account:** a consenting participant's own account/context. Store a study pseudonym, never credentials, cookies, or tokens.
- **Recommendation surface:** exact UI location and label, recorded as a controlled vocabulary plus a UI version/note. Do not combine profile suggestions, search suggestions, Explore, feed recommendations, or other surfaces.
- **Observation time:** timestamp with timezone; record time since page load and refresh/action sequence where known.

## Experiment protocol

1. Pre-register the surface definition, eligibility rules, outcomes, time schedule and exclusions. Start with one surface only. A researcher first verifies, by ordinary manual use, that participants can consistently locate and identify it; this study does not use a browser collector or automated Instagram access.
2. Recruit consenting viewers who record only what Instagram visibly presents to them. Participants use their own accounts; the study never asks for passwords or session material. Obtain consent from participants and appropriate permission/consent for any target account research involving non-public context. Do not collect private profile material beyond what participants are authorized to view.
3. Select a target panel before observations. Record public/private and professional/personal status only when lawfully known. Sample targets across predeclared strata; avoid selecting targets because a desired result appeared.
4. Each viewer records the same target/surface at predeclared windows (for example, baseline, +1 day, +7 days, +28 days), at a consistent local-time window. Capture username, visible order, optional displayed metadata, exact surface, timestamp, viewer pseudonym, target, device/browser/app context, locale, and whether the list was refreshed. No repeated refreshing to elicit changes.
5. Randomize target order within each viewer/session. Where feasible, counterbalance observation time slots across viewers. Ask viewers not to follow/unfollow, search for candidates, sync contacts, or otherwise change study-relevant settings during the observation period; record deviations rather than silently excluding them.
6. Keep direct-profile recommendations distinct from other list types. Store contemporaneous captures as immutable versions. Redact incidental personal content; store usernames only when necessary for the research question, with access controls, retention limits, deletion process, and a clear participant notice.
7. Analyze descriptive patterns first. A second confirmatory sample or time block is required before treating a pattern as replicated. Do not infer why Instagram recommended an account, profile visits, mutual follows, or personal relationships.

## Proposed research schema (not migrated)

Existing `reports.target_username`, `snapshots.captured_at`, `source_type`, and ordered `snapshot_accounts` cover parts of the target/list/time model. They do not identify a viewing account or a study surface in a research-safe way. Proposed additive research tables:

```sql
research_studies (
  id, protocol_version, title, preregistered_at, consent_version,
  retention_until, status
)
research_targets (
  id, study_id, normalized_username, target_type, visibility,
  selection_stratum, consent_status, created_at
)
research_viewers (
  id, study_id, participant_code, consented_at, withdrawn_at
  -- participant_code is pseudonymous; no IG identifiers or login data
)
recommendation_surfaces (
  id, study_id, surface_key, visible_label, location_description,
  UI_context_version
)
research_observations (
  id, study_id, target_id, viewer_id, surface_id, observed_at,
  provenance, method, session_context_json, protocol_deviation,
  source_snapshot_id NULL
)
research_observation_accounts (
  observation_id, normalized_username, position,
  displayed_follower_count NULL, metadata_observed_at NULL,
  PRIMARY KEY (observation_id, normalized_username),
  UNIQUE (observation_id, position)
)
```

`provenance` is constrained to `lawfully_observed` or `synthetic`; analyses reject mixed provenance. The existing user capture workflow can later populate the research layer via an explicit opt-in mapping, but should not silently turn ordinary reports into a study. No schema migration is included in this prototype.

## Outcomes and hypotheses

Use one record per observation, not a profile-level aggregate. For lists A and B, report Jaccard overlap `|A ∩ B| / |A ∪ B|`, shared and unique usernames, and position changes for shared entries. Report recurrence as count and fraction of observations within a specified target × surface × viewer stratum. Record missing/partial lists and observation intervals.

| Hypothesis | Measure and baseline | Evidence supporting / rejecting |
|---|---|---|
| H1: Same-viewer lists on the same target/surface are more stable over short intervals than over longer intervals. | Pairwise Jaccard by predeclared time-gap bands; compare short vs long gaps within viewer-target strata. | Support: predeclared within-stratum difference in the predicted direction, uncertainty interval excluding zero, replicated in a held-out time block. Reject: interval includes zero or reliably reverses. This remains temporal association, not an algorithmic cause. |
| H2: The same target/surface produces viewer-context differences. | Same-window cross-viewer Jaccard; compare with same-viewer repeat baseline, matching target, surface, and time window. | Support: cross-viewer overlap is reliably lower than the matched same-viewer baseline and replicates. Reject: cross-viewer overlap is comparable/higher within a predeclared equivalence margin. |
| H3: More popular accounts appear more often in captured lists. | Popularity vs observation rate, with follower counts measured near capture. Requires an independently defined eligible-account denominator/baseline sampled under the same lawful protocol. | Support: association exceeds the predeclared baseline and replicates, with target/viewer/time clustering handled. Reject: no association or reverse association under a sufficiently powered design. Without the candidate-universe baseline, **not testable** from recommendation lists alone. |
| H4: Account order changes across observations. | Position transition matrix, median absolute position shift, and entry/exit rates; compare same-viewer repeat observations at matched intervals. | Support: shifts exceed a predeclared recording-error threshold and replicate. Reject: shifts fall within that threshold or fail to replicate. Rank movement is descriptive, not evidence of changing relationship or cause. |
| H5: Recurrence differs by viewer context. | Per-account appearance rates by viewer and between-viewer differences, controlling for target, surface, and time window. | Support: reproducible between-viewer variance above within-viewer repeat variance. Reject: variance falls within predeclared equivalence bounds. No inference about why viewers differ. |

Use confidence intervals clustered at least by target and viewer (or a hierarchical model with those random effects), predeclare an equivalence margin for null claims, adjust for multiple account-level comparisons, and report sample size/coverage. A repeated recommendation is an observed recurrence only. It is never evidence of a profile visit, mutual follow, or personal relationship.

### Confounders and controls

Hold surface, target, schedule, and capture instructions fixed. Record viewer context, target visibility/type, locale, device and interface version, time zone, refresh behavior, follow state known to the participant, contact-sync setting if voluntarily reported, and protocol deviations. Randomize target order and counterbalance time windows. Do not ask participants to manipulate follows, searches, contacts, or other engagement signals. Treat changed settings, app versions, missing surfaces, and irregular capture timing as covariates or predeclared exclusions. Observational controls reduce confounding but do not establish causation.

## Analysis prototype

`src/lib/research/analysis.ts` is a pure descriptive module. It reports recurrence, relative follower-count bands, temporal Jaccard overlap, position changes, and cross-viewer list differences while keeping target and surface groups separate. It requires provenance labels and refuses to pool synthetic with lawfully observed records. Popularity bands are relative to the analyzed records and are not a test of popularity enrichment; H3 needs the independent candidate baseline above.

`tests/research-analysis.test.ts` supplies clearly labeled synthetic fixtures to check calculations and provenance separation. Those fixtures test software behavior only. No Instagram observations were collected for this implementation.

## Authorized data access and automatic mode

The prototype does not add a new automatic source. Meta's official Instagram API documentation describes professional-account capabilities and Business Discovery metadata; it does not document retrieval of the visible personalized recommendation list. Meta's Instagram Terms prohibit automated collection without express permission, including when logged in, and Meta's automated-data-collection terms require express written permission or explicit authorization. Therefore a user session or extension is not treated as authorization. Manual participant recording is the only included observation path unless Meta later gives written authorization for a specific capture mechanism or documents an API that supplies this exact data for this use.

For username-in/results-out to become a valid product claim, evidence must include a Meta-documented endpoint or written authorization naming the returned recommendation surface, target/viewer semantics, commercial use, retention rules, and rate limits, plus a live POC showing that it returns the relevant actual list. A generic similar-account provider, public-profile API, or demo response is insufficient.

Sources checked: [Instagram Terms of Use](https://help.instagram.com/termsofuse), [Meta Automated Data Collection Terms](https://www.facebook.com/legal/automated_data_collection_terms), [Meta's explanation of scraping](https://about.fb.com/news/2021/04/how-we-combat-scraping/), [Instagram API documentation](https://developers.facebook.com/docs/instagram-platform/).
