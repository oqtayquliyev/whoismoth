# WHOISMOTH

**One product. Five seats. Honest takes.**

Creators put a product on the table and choose five seats: any mix of Strategist, Business analyst, Copywriter, Designer, Developer, Security tester, Tester, Final QA, Marketer, Investor and User. Signed-in people take a seat (or spin the bottle and let it pick one), get 48 hours to write a structured take, and the creator approves it, asks for a revision, or rejects it for a published reason. Approved takes earn XP; on funded tables they also earn money. The creator can pass the bottle to the best take at the table.

This replaces the previous WhoIsMoth app (Instagram suggestion tracker) entirely. Only generic infrastructure was kept: the Postgres/SQLite database layer, crypto helpers, the rate limiter and the Gumroad sale-verification approach.

## Flow

```
creator ── /submit (4 steps: product → brief → 5 seats → review)
   │            free table → open now      paid table → Gumroad → ping verified → open
   ▼
/p/[slug]  the round table: click an open seat or spin the bottle → claim (48h hold)
   ▼
/seat/[id] judge workspace: role brief + structured take (verdict, what works, fixes,
           suggestion, score, tested/opinion, evidence, conflict-of-interest) → submit
   ▼
creator on /p/[slug]: approve · ask for revision (max 2, reason required) · reject (published reason)
   │      approve → XP (+10, +5 if spun) and reward ledger credit on funded tables
   │      undecided 7 days → auto-approve        reject → judge can appeal → admin decides
   ▼
pass the bottle (+25 XP) · /p/[slug]/report consolidated report (private link, Save as PDF)
admin records payouts → judge ledger
```

Seat states: `open → taken → submitted → approved | revision → submitted… | rejected → (appeal) → approved`.

## Human Contribution Protocol (migration 011)

WHOISMOTH rewards verified contribution, not polished text, and never uses AI-text detectors.

- **Perspectives and roles.** Five perspectives (Experience, Clarity, Function, Business, Human reality) map to 11 roles (`PERSPECTIVE_OF` in `roles.ts`). The submit wizard asks what the creator wants to find out and suggests seats (`GOALS`); every seat stays editable.
- **Contribution modes per seat.** Human-only, human-led (recommended default), human and AI collaboration. Each seat also sets an evidence requirement (none, link, steps, both) and optional acceptance criteria.
- **Terms before work.** `claimSeat` refuses without accepting the terms and freezes them in `seats.terms_snapshot`; later edits never change an accepted assignment.
- **Observe, then explain.** Submission requires first observations (not in collaboration mode), the evidence the seat asks for, and an AI-use declaration that matches the mode (`protocolError`).
- **Checks are signals.** On submit: identical findings, low effort, submission within 3 minutes of claiming, take never mentions the product. Each is logged as an event; a flagged one opens an `integrity_signals` row. Only an admin can confirm or dismiss one, with a written reason (`/admin/signals`). Nothing auto-rejects.
- **Follow-ups.** About one in four takes gets an automatic question quoting the reviewer's first finding; creators can ask one on any submitted take.
- **Contribution Receipt** at `/seat/[id]/receipt` (reviewer, creator, admin only), built from the append-only `contribution_events` log plus the data: terms, checks, evidence, AI declaration, follow-up, revisions, decision, payment status. A check shows only after it has run.
- **Two separate scores.** Contribution checks (did the work happen) and the creator's 1-5 quality rubric (relevance, specific, actionable, evidence; never agreement). Both appear on the receipt and the profile.

Not yet built from the product brief: onboarding and privacy settings, file uploads, task marketplace filters and waitlists, cancellation and refund workflow, per-seat count configuration, admin screens for seats/refunds/abuse reports, and the fuller lifecycle statuses (Funded, Under review, Payable are currently derived, not stored).

## Pages

| Route | What |
|---|---|
| `/` | Landing + Product Hunt-style list of open tables (top/new, categories, search), spin card, weekly leaderboard |
| `/login`, `/signup`, `/verify`, `/forgot`, `/reset`, `/check-email` | Continue with Google, or email + password with verification and reset |
| `/submit` | Guided 4-step table creation with cost summary |
| `/p/[slug]` | The table (spin/claim), seats, owner review panel, funding, close |
| `/p/[slug]/report` | Consolidated report: summary, top 5 fixes (deduplicated), disagreement, unvalidated opinions, every take |
| `/seat/[id]` | Judge workspace, revision notes, appeal |
| `/spin` | Spin the bottle across all tables, optional role filter |
| `/dashboard` | My tables / my seats |
| `/earnings` | Payable, pending, earned, paid; ledger; payouts |
| `/u/[handle]`, `/leaderboard` | Reputation per seat type, rank, XP |
| `/inbox`, `/settings` | Notifications; profile, skills, payout details, password |
| `/admin/*` | Overview + setup check, tables, users, disputes & flagged takes, payouts, payments, audit log |
| `/guidelines`, `/terms`, `/privacy`, `/contact` | Rules and legal drafts |

## Stack

Next.js 15 App Router with server actions, React 19, plain CSS (no Tailwind), Postgres (Supabase) in production, SQLite (`node:sqlite`) locally and in tests. Fonts: Bricolage Grotesque (display) + Figtree (text) from Google Fonts.

```
src/lib/        framework-free domain code (tested)
  auth.ts       scrypt passwords, email tokens, sessions, Google OIDC (code + PKCE), account linking
  tables.ts     tables, seats, atomic claims, holds, spin candidates, upvotes
  takes.ts      takes, decisions, auto-approve, bottle, appeals, XP, ledger, payouts, reputation
  payments.ts   Gumroad checkout + ping + sale verification + idempotent funding
  report.ts     consolidated report (pure)
  admin.ts      admin read models, manual sale confirmation
  roles.ts      seat definitions, ranks, XP values (pure, client-safe)
  session.ts    cookies / current user / admin gate (Next only)
src/app/actions server actions (auth, tables, account, admin)
src/app/api     Google OAuth, Gumroad webhook, cron, health
```

## Database

`migrations/010_whoismoth_tables.sql` (SQLite) and `supabase/migrations/010_whoismoth_tables.sql` (Postgres) define the same tables: `users`, `auth_accounts`, `sessions`, `email_tokens`, `products`, `seats`, `takes`, `upvotes`, `xp_events`, `orders`, `payment_events`, `payouts`, `ledger_entries`, `disputes`, `notifications`, `audit_events`, `rate_limits`.

Integrity is enforced by the database: `UNIQUE(product_id, position)` and `UNIQUE(product_id, judge_id)` on seats (no double booking, one seat per person per table); claims are a single conditional `UPDATE … WHERE status='open'`; `orders.external_sale_id` unique (one sale funds one table); `payment_events.event_key` unique (webhook de-dup); `ledger_entries UNIQUE(seat_id, kind)` (a reward is credited once); `xp_events UNIQUE(user_id, kind, ref_id)`. The ledger is append-only: balances are always sums, never an editable field.

**Supabase:** this is a fresh schema. If your database still holds the old app's tables, back up, run `supabase/reset_previous_app.sql` (destructive, optional), then run `supabase/migrations/010_whoismoth_tables.sql` in the SQL Editor (or `npm run db:migrate`). RLS is enabled and revoked from `anon`/`authenticated` on every table.

## Upgrading from the old WhoIsMoth folder

If you copied this over the old project, delete the leftovers first; `postcss.config.mjs` still loads Tailwind, which is no longer installed:

```bash
rm -rf docs postcss.config.mjs tailwind.config.ts tsconfig.tsbuildinfo migrations/001_init.sql migrations/002_capture_sessions.sql migrations/003_profile_photo.sql supabase/migrations/001_init.sql supabase/migrations/002_capture_sessions.sql supabase/migrations/003_profile_photo.sql
```

Then fix the database (see Database above) and check `https://<your-domain>/api/health`: it returns `{"ok":true}` when the schema is right, or names the problem and the fix.

## Setup

```bash
npm install
cp .env.example .env.local   # set APP_SECRET; AUTH_DEV_PRINT_EMAILS=true for local email links
npm run dev
npm test                     # 44 node:test cases, no extra deps
```

### Google sign-in
Google Cloud Console → Credentials → OAuth client ID (Web). Redirect URI `https://whoismoth.com/api/auth/google/callback` (plus `http://localhost:3000/...` for dev). Set `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`. Without them the Google button is hidden.

### Email
Resend: verify your domain, set `RESEND_API_KEY` and `EMAIL_FROM`. Required for email sign-up in production.

### Gumroad (paid tables)
Gumroad does not split one purchase among several people. WHOISMOTH collects the whole amount (rewards + fee) as one sale, credits each judge's ledger on approval, and an admin pays judges out by hand and records it in `/admin/payouts`.

1. Create a **pay-what-you-want** product (e.g. "WHOISMOTH table funding", minimum $1). URL → `GUMROAD_PRODUCT_URL`; product ID → `GUMROAD_PRODUCT_ID`.
2. Settings → Advanced → Applications → create app → access token → `GUMROAD_ACCESS_TOKEN` (required).
3. Settings → Advanced → Ping → `https://whoismoth.com/api/webhooks/gumroad?token=<GUMROAD_WEBHOOK_SECRET>`.
4. Test with `GUMROAD_ALLOW_TEST_PURCHASES=true`, then set it back to `false`.

The checkout link carries `?whoismoth_ref=…&price=…`. Gumroad echoes URL params in the ping as `url_params[...]`. The `price` prefill for pay-what-you-want products is not documented by Gumroad, so the page also tells the creator the exact amount; the server rejects sales below the order amount (`underpaid`). If a ping is lost, confirm the sale in `/admin/payments` by order ref + sale id (re-verified with Gumroad). Refund/dispute pings close the table. **Refunds of unfilled paid seats are manual** (Gumroad partial refund) for now.

### Cron
`vercel.json` runs `/api/cron/tick` daily: auto-approves takes left undecided for 7 days, closes tables past deadline, clears expired sessions/tokens. Set `CRON_SECRET`.

## Security notes
Server-side validation and authorization on every action; parameterized SQL; scrypt passwords; hashed session ids and email tokens; Google ID token checked for issuer/audience/expiry, PKCE + state cookie; email linking only for Google-verified emails; email confirmation by POST (link scanners cannot burn tokens); same reply for existing/missing accounts on reset and sign-up; rate limits on sign-up, login, reset, claims, upvotes, table creation and the webhook; Next server actions' built-in Origin check (CSRF); CSP/HSTS/frame headers; reports private (owner, admin, or secret link; 404 otherwise); audit log for money and moderation events.

## Status and limitations
- **Update:** `npm install`, `tsc`, `npm test` (44 pass) and `next build` were run for the Contribution Protocol work, and the full seat flow was exercised in a browser. Earlier note: **not built or run under Next.js originally.** The workspace this was written in could not reach the npm registry, so `npm install`, `next build` and `tsc` were not run. What was verified: all 34 domain tests pass on Node 22 + SQLite, every page and server action was rendered/executed against a seeded database with React 19 through a stub harness, and layouts were checked at desktop and 390px. Run `npm install && npm run typecheck && npm run build` first and fix anything it reports.
- No file uploads yet (logos are generated monograms; evidence is a link).
- Notification emails are not sent; the in-app inbox is the channel.
- Payouts are manual; no automated payout provider is integrated.
- Legal pages are drafts.
