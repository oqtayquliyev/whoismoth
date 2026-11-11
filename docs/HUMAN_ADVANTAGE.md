# Human Advantage Explorer

## Deploy
1. Run migration `025_human_advantage.sql` (`npm run db:migrate` on Supabase; SQLite migrates itself). `EXPECTED_SCHEMA` is bumped.
2. Nothing else. On the first request the app seeds the taxonomy, roles, mappings, future professions and sources into the `hx_*` tables (versioned by `SEED_VERSION` in `src/lib/human/store.ts`). Re-seeding never overwrites admin edits.

## Where things are
| Area | Path |
|---|---|
| Taxonomy seed (573 capabilities, 15 families) | `src/lib/human/capabilitySeed.ts`, `families.ts` |
| Future professions (25 profiles, 17 fields each) | `src/lib/human/futureSeed.ts` |
| Evidence sources | `src/lib/human/sources.ts` |
| Role ↔ capability derivation | `src/lib/human/mapping.ts` |
| Matching engine (pure, tested) | `src/lib/human/match.ts` |
| Queries, seeding, caching | `src/lib/human/store.ts` |
| Admin writes | `src/lib/human/admin.ts`, `/admin/human` |
| Pages | `/human-jobs` (overview, role and industry detail), `/capabilities`, `/capabilities/[id]`, `/discover`, `/roles` (+ `/roles/export` CSV), `/future`, `/future/[id]`, `/compare`, `/industries`, `/methodology` |
| API | `/api/human/{capabilities,capabilities/[id],match,suggest,roles,profile}` |
| Human skills on seats and profiles | `seats.human_skills`, `users.human_skills` (newline-separated capability ids) |

## Data integrity rules
- No vacancy counts, salaries, growth figures or demand percentages are published. Admin save rejects money and percentage figures in future profiles.
- Each capability states the reason people stay involved (assist, simulate, relationship, physical presence, legal authority, accountability, context), never "AI cannot".
- Role mappings record their source: research record, responsibilities match, text match, or editor (curated).
- Professional human strengths are self-declared and labelled as such; role-based skills are labelled "typical".
- Source URLs left empty were not confirmed for this release; review them in `/admin/human?tab=sources`.
