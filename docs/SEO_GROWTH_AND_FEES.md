# SEO, content and fees: what changed and what to do next (Nov 2026)

## What shipped

| Area | Pages / files |
|---|---|
| Blog engine | `/blog`, `/blog/[slug]` (static, ISR 1h), `/blog/rss.xml`, per-article OG images (`opengraph-image.tsx`) |
| 10 articles | `src/lib/content/articles1.ts`, `articles2.ts`: vs Upwork, vs Toptal, vs Fiverr, platform fees 2026, brief-writing guide, team hiring, 9 new AI-era roles, why hire humans, hiring an AI automation engineer, freelancer earnings |
| Infographics | `src/components/content/Blocks.tsx`: stat strips, bar charts, donuts, comparison tables, timelines, AI-vs-human split, step cards, CTA |
| Interactive | `FeeCompare` (fee calculator by work value and team size), `PromptBox` (animated "right questions" brief with copy), `RoleBriefPicker` (role tabs) |
| Role landing pages | `/hire` + 23 × `/hire/[role]` (9 new AI-era roles). Each: brief prompt box, AI drafts vs human owns, deliverables, hiring signals, templates incl. the role, FAQ, Service + FAQ + Breadcrumb JSON-LD |
| Comparison hub | `/compare` (calculator + feature matrix vs Upwork, Fiverr, Toptal) |
| Existing pages | Homepage copy (AI-era, "asking the right questions" section, why-us strip, guides, FAQ JSON-LD); pricing (competitor calculator, "never charged", FAQ); hire-freelancers, freelance-jobs, how-it-works copy + live fees |
| Technical SEO | Unique title/description/canonical for every `/human-jobs?role=` and `?industry=` view (previously all shared one), Organization + WebSite JSON-LD, OG/Twitter defaults, sitemap now includes blog, hire pages, compare and ~all Role Market roles, RSS |

Fees in all content come from **Admin → Pricing** at render time (`{clientFee}`, `{proFee}`, `{proKeep}` tokens), so changing fees never leaves stale copy. Competitor fee figures live in one file, `src/lib/content/competitors.ts`, with `FEES_CHECKED`; re-check them every quarter.

## Gaps found

1. **Role pages were not indexable as distinct pages.** `/human-jobs?role=…` all shared one title and canonical. Fixed with `generateMetadata`. Longer term, move them to path URLs (`/roles/[slug]`) with 301s.
2. **Hard-coded "10%" in copy** (hire-freelancers, freelance-jobs) would go stale if fees changed. Now live.
3. **`/pricing` returns 500 if `APP_URL` is not https in production** (`env()` throws). Correct in production, but the page should degrade like the others do.
4. **No vetting signal.** Toptal sells screening; Upwork sells reviews. Add a visible "verified" level (identity + portfolio check + first approved seat) and show approval rate on profiles.
5. **No proof content yet.** Add 3–5 real case studies (project, roles, budget, outcome) once projects complete; they are the strongest pages for both SEO and conversion.
6. **The brief questions are marketing only.** Wire them into `/submit`: when a role is added, pre-fill its brief with the role's questions from `hireRoles.ts` (the `?role=` param already exists).
7. **Proposal quality.** Ask applicants to answer the seat's top 3 questions in their proposal instead of free text.

## Fees: an honest assessment

Current model: client 10% + professional 10% = 20% of the budget, about **18% of what the client pays**.

| On a $3,000, 3-person project | Client pays | Team keeps | Platform share |
|---|---|---|---|
| WhoIsMoth (10/10) | $3,300 | $2,700 | 18.2% |
| Upwork (≈5% + contract fees, ≈10% freelancer) | ≈$3,165 | ≈$2,700 | ≈14.7% |
| Fiverr (5.5% / 20%) | ≈$3,165 | $2,400 | ≈24.2% |
| Toptal (est. 40% markup + $79) | ≈$4,279 | $3,000 | ≈29.9% |

So today WhoIsMoth is **better for professionals than Fiverr and Upwork** (same 90% as Upwork's typical rate but no paid Connects) and far more transparent than Toptal, but **a client hiring on Upwork's Basic plan pays a little less**. The content says this honestly; that is safer legally and builds trust.

**Why fees cannot simply be cut today:** checkout runs through Gumroad, which keeps about 10% + $0.50 plus ~2.9% + $0.30 processing, roughly **14.5% of the client's payment**. At 10/10 the platform nets about 5.5% before payout costs; `budget.ts` notes that lower tiers already lost money.

**Recommended path to fees that beat Upwork for both sides:**

1. Move card checkout to a payments processor with marketplace payouts (e.g. Stripe Connect, ~3% all-in). This is the single biggest lever.
2. Then switch to **client 5% + professional 8%** (Admin → Pricing, no code change). Net margin rises to about 9–10% while clients pay the same as Upwork Basic and professionals keep 92% with free applications.
3. Optional: 3% client fee for Payoneer/bank-transfer invoices (no card cost), and a lower professional fee (e.g. 5%) once lifetime billings with the same client pass $10,000, to reward repeat teams.

All of these are admin settings once the processor is changed; every page and calculator updates automatically.
