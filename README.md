# WhoIsMoth

*Notice the signals.* WhoIsMoth is a guided workspace for comparing Instagram's suggested-account recommendations across several refreshes: enter a username, open the real profile on Instagram, capture the suggestions a few times, see what is new, gone or moved after each capture, and get a ranked report of the accounts that keep coming back. The full report unlocks for a one-time $1.99 through Gumroad.

**What powers the analysis:** captures the user records (pasted or typed, then reviewed). There is no authorized way to read another person's suggestions or private profile details automatically, so WhoIsMoth never scrapes Instagram, never asks for a login, and never shows a fake "live" status. See `docs/DATA_SOURCES.md`.

WhoIsMoth does not access private following lists, does not scrape Instagram, never asks for Instagram credentials, and never claims a recommendation proves a follow. It is not affiliated with Instagram or Meta.

---

## Architecture

```
Browser ──► Next.js App Router (src/app)
              │  pages: landing, /analyze, /report/[id], /admin/*, legal
              │  API:   /api/reports/*, /api/webhooks/gumroad, /api/auth/*, /api/admin/*
              ▼
           src/lib  (server only, framework-free except http.ts / adminPage.ts)
              ├─ providers/   data acquisition  ── user captures + official Business Discovery
              │                (official profile metadata; no API returns suggestions)
              ├─ capture/     paste parser (pulls usernames out of copied Instagram text)
              ├─ scoring/     pure evidence engine + capture comparison (no I/O)
              ├─ reports.ts   repository + access-controlled ReportView
              ├─ payments/    Gumroad checkout, ping handling, verification, fulfilment
              ├─ auth/        magic-link sign-in, sessions, admin allowlist gate
              ├─ settings.ts  admin-editable thresholds & weights (validated)
              ├─ retention.ts expiry & purge      ├─ audit.ts   admin/security log
              ├─ ratelimit.ts SQLite fixed window └─ env.ts     config validation
              ▼
           db.ts: Supabase Postgres (DATABASE_URL, production)
                  or SQLite via node:sqlite (local dev and tests)
```

The layers are independent: providers produce `ObservationInput`; the engine scores them without knowing where they came from; the repository stores results; the API decides what each viewer may see.

**Flow:** report → observation session (target 5 captures, finish from 3) → versioned snapshots (ordered accounts, per-capture source, method, time and quality notes) → evidence scoring → results dashboard. Identical consecutive captures are refused unless confirmed, double-submits are idempotent (client key), and corrections create a new version instead of editing the old one. Finished reports re-score automatically when a capture is added, corrected or removed.

**Access control is server-side.** `buildReportView()` returns locked rows as `{ rank, locked: true, illustration }` — no username, score or explanation — and, once an unpaid analysis is finished, returns captures, diffs and report sections without usernames (counts only), so they cannot reveal locked rows either. Reports are readable only by the browser cookie that created them (keyed-hashed at rest). The browser never talks to the database.

## Requirements

- Production: Vercel + Supabase (Postgres).
- Local development: Node.js **22.13 or newer**; without `DATABASE_URL` it uses a local SQLite file.

## Local installation

```bash
npm install
cp .env.example .env.local      # then edit: at minimum APP_SECRET
npm run db:migrate              # optional: migrations also run on first request
npm run dev                     # http://localhost:3000
```

For a quick local admin login without email, set `AUTH_DEV_PRINT_LINKS=true` in `.env.local`; sign-in links are printed to the server console. This is refused in production.

## Environment variables

| Variable | Required | Purpose |
|---|---|---|
| `APP_URL` | yes | Public base URL (https in production). Used for CSRF origin checks and email links. |
| `APP_SECRET` | yes | ≥ 32 random chars. Keys the hashes of visitor cookies and IPs. `openssl rand -base64 48` |
| `DATABASE_URL` | yes in production | Supabase Transaction pooler connection string. |
| `DATABASE_PATH` | no | Local SQLite file when `DATABASE_URL` is unset. |
| `CRON_SECRET` | yes on Vercel | Authorizes the daily purge cron. |
| `IG_ACCESS_TOKEN`, `IG_BUSINESS_ACCOUNT_ID` | optional | Turn on official profile metadata (photo, name, bio, counts) for public professional targets via Business Discovery. Requires App Review. Never returns suggestions. See `docs/FEASIBILITY.md`. |
| `ADMIN_EMAILS` | yes for admin | Comma-separated allowlist. Set to `oqtayquliyev4@gmail.com`. |
| `RESEND_API_KEY`, `EMAIL_FROM` | yes for admin in production | Delivers sign-in links via Resend. |
| `AUTH_DEV_PRINT_LINKS` | dev only | Print sign-in links to the console. |
| `GUMROAD_PRODUCT_URL` | yes for checkout | Product page URL. |
| `GUMROAD_PRODUCT_ID` | yes for checkout | Used to check every sale is for this product. |
| `GUMROAD_WEBHOOK_SECRET` | yes for checkout | ≥ 24 random chars, appended to the Ping URL. |
| `GUMROAD_ACCESS_TOKEN` | recommended | Confirms each sale with `GET /v2/sales/:id`. |
| `GUMROAD_EXPECTED_PRICE_CENTS` | no | Rejects verified sales below this amount (e.g. `199`). |
| `GUMROAD_ALLOW_TEST_PURCHASES` | no | `true` only while testing. |
| `OPERATOR_NAME`, `OPERATOR_JURISDICTION`, `CONTACT_EMAIL` | for launch | Shown on legal and contact pages. |

`src/lib/env.ts` validates these at first use and refuses unsafe combinations (short secrets, http in production, dev links in production).

## Database

Two schema sets with identical tables: `supabase/migrations/*.sql` (Postgres, production) and `migrations/*.sql` (SQLite, local dev and tests). Tables: `users`, `sessions`, `login_tokens`, `visitors`, `reports`, `observation_sessions`, `snapshots` (versioned, `UNIQUE(session_id, capture_number, version)`, `UNIQUE(report_id, client_key)`), `snapshot_accounts` (`UNIQUE(snapshot_id, position)`), `report_accounts` (per report, `UNIQUE(report_id, username)`), `account_metadata` (one row per field with `source` and `recorded_at`), `report_results`, `purchase_intents`, `payments`, `payment_events`, `settings`, `admin_audit_events`, `rate_limits`. The legacy `observations` table from version 1 is kept read-only; `002_capture_sessions.sql` converts its rows into sessions and snapshots. Foreign keys cascade from reports to observations/results; `payments(provider, external_sale_id)` is unique so one sale unlocks one report; `payment_events.event_key` is unique to de-duplicate webhooks. All app SQL sticks to syntax both databases accept (`tests/postgres-compat.test.ts` enforces this).

- **Supabase setup:** run each file in `supabase/migrations/` once, in order, in Supabase → SQL Editor (`001_init.sql`, then `002_capture_sessions.sql`). Or run `npm run db:migrate` with `DATABASE_URL` set. **Run a new migration before pushing the code that needs it.**
- **Row-level security:** the migration enables RLS on every table and revokes all access from Supabase's `anon` and `authenticated` roles, so Supabase's public API and anon key can read nothing. The app connects server-side over `DATABASE_URL` as the database owner. Never put `DATABASE_URL` or a service-role key in a `NEXT_PUBLIC_` variable.
- **Retention:** reports expire `retentionDays` after creation (admin setting, default 30), are unreadable immediately after, and are deleted by the daily Vercel Cron (`/api/cron/purge`, protected by `CRON_SECRET`).
- **Deletion:** owners delete from the report page; admins from `/admin/reports/[id]`.

## Authentication setup

Admin sign-in is passwordless email: `/admin/login` → emailed one-time link (15 min) → `/admin/login/confirm` → button POST → 12-hour `HttpOnly`, `Secure`, `SameSite=Lax`, `__Host-` cookie. Only SHA-256 hashes of tokens and sessions are stored. Every admin page and admin API re-checks the signed-in, verified email against `ADMIN_EMAILS` on the server; removing an address revokes access on the next request. The login endpoint gives the same reply for any address, so it cannot be used to discover the admin email.

1. Create a [Resend](https://resend.com) account, verify your sending domain, create an API key.
2. Set `RESEND_API_KEY`, `EMAIL_FROM`, `ADMIN_EMAILS`.
3. Without these, `/admin` shows a setup screen and nothing is reachable.

## Gumroad product and webhook configuration

Gumroad's dashboard labels below were accurate when written; Gumroad may move them.

1. **Create the product**: a digital product priced at $1.99, e.g. "WhoIsMoth full report". Note its URL → `GUMROAD_PRODUCT_URL`.
2. **Product ID**: from the product's settings (shown in the license-key section). → `GUMROAD_PRODUCT_ID`.
3. **Choose a verification route** (at least one):
   - *Recommended*: Settings → Advanced → Applications → create an application → generate an access token. → `GUMROAD_ACCESS_TOKEN`. Each sale is confirmed with `GET https://api.gumroad.com/v2/sales/:id`.
   - *Alternative*: enable "Generate a unique license key per sale" on the product. Sales are then confirmed with `POST https://api.gumroad.com/v2/licenses/verify`.
   - Enable license keys **in either case**: they are the buyer's fallback (paste the key from the receipt on the report page) if a ping goes missing.
4. **Ping**: Settings → Advanced → Ping → `https://YOUR_DOMAIN/api/webhooks/gumroad?token=GUMROAD_WEBHOOK_SECRET`.
5. Test with `GUMROAD_ALLOW_TEST_PURCHASES=true`, then set it back to `false`. During the test, confirm the report unlocks on its own. If `/admin/payments` instead lists the ping with reason `unknown_reference`, Gumroad did not echo the `whoismoth_ref` parameter for your product setup; buyers can still unlock with their license key, and you should check Gumroad's current Ping documentation for how URL parameters are passed.

How a purchase is trusted: the report's Unlock button creates a random reference bound to that report and sends the buyer to `GUMROAD_PRODUCT_URL?whoismoth_ref=…`. Gumroad echoes URL parameters in its Ping as `url_params[...]`. Gumroad pings are **not signed**, so the URL token only filters noise; the server re-confirms the sale with Gumroad's API, checks product, test flag and amount, then grants access. Returning from checkout grants nothing. Refund/dispute pings (or a refunded sale) re-lock the report. Duplicate deliveries are ignored; if Gumroad's API is unreachable the endpoint returns 503 so the ping can be retried. No card data ever reaches WhoIsMoth.

**Branding:** the checkout copy names Gumroad in text. If you want the Gumroad logo next to it, download the official asset from Gumroad's brand/press resources and follow their current guidelines; it is not bundled here.

## Deployment (Vercel + Supabase + Cloudflare DNS)

1. **Supabase:** create a project in the Frankfurt region (`vercel.json` pins functions to `fra1` to match). Run `supabase/migrations/001_init.sql` in the SQL Editor. Copy the **Transaction pooler** connection string (port 6543) → `DATABASE_URL`.
2. **Vercel:** import the GitHub repo; add the variables from `.env.example` (`DATABASE_URL`, `APP_URL=https://whoismoth.com`, `APP_SECRET`, `CRON_SECRET`, `ADMIN_EMAILS`, Resend, Gumroad, operator details); deploy.
3. **Domain:** Vercel → Settings → Domains → add `whoismoth.com` and `www.whoismoth.com`; add the records Vercel shows in Cloudflare DNS with the proxy set to **DNS only**.

Vercel provides HTTPS and sets `X-Forwarded-For`, which the rate limiter uses. The purge cron runs daily at 03:00 UTC.

## Security notes

Implemented: server-side validation of every input; parameterized SQL only; report IDs with 128-bit randomness plus ownership checks (unknown and foreign IDs both return 404); Origin checks on every cookie-authenticated mutation (CSRF); rate limits on report creation, analysis, observations, license redemption, sign-in and webhook token failures; safe error messages; CSP, HSTS, `X-Frame-Options`, `nosniff`, referrer and permissions policies; `no-store` on reports and admin; audit log with secret-looking metadata keys dropped; idempotent fulfilment; webhook de-duplication. Nothing logs passwords, tokens or payment secrets.

To tighten further: move to a nonce-based CSP (removes `'unsafe-inline'` for scripts), self-host the fonts (removes the Google Fonts connection), and run `npm run audit:deps` in CI. This application has **not** been independently security-audited.

## Testing

```bash
npm test          # node:test suites in tests/ (no extra dependencies)
npm run typecheck # tsc --noEmit (after npm install)
```

| Suite | Covers |
|---|---|
| `scoring.test.ts` | 40/25/20/15 weights, ranking, renormalization when a component is missing, position trend, follower counts not used as evidence, popular-account filter, in-capture duplicates, capture diffs, report sections, determinism, no relationship claims, capture/profile validation, paste parser |
| `username.test.ts` | normalization, URL/path/SQL/script rejection, format rules |
| `auth.test.ts` | single-use tokens, expiry, hashed storage, 401/403/ok admin gate, allowlist revocation, env validation |
| `metadata.test.ts` | official Business Discovery provider: configured/unavailable status, real metadata parsing, personal/private → not_professional (never fabricated), no request without config, target card fill + source label + cached refresh |
| `access.test.ts` | IDOR protection, workspace before finishing, minimum captures, free vs paid payloads (no locked username anywhere in the JSON), refund re-lock, sale replay, duplicate-snapshot and double-submit protection, versioned corrections re-ranking, capture removal, sourced target metadata with Unavailable gaps, deletion and retention |
| `payments.test.ts` | checkout reference binding, bad tokens, API confirmation, forged/foreign/low/test sales, duplicate deliveries, transient retry, refunds, license-key route, "return URL grants nothing" |
| `security.test.ts` | rate limiting, audit redaction, keyed hashing |

Manual checks before launch: mobile layouts at 360px / tablet / desktop, keyboard-only navigation (visible focus, skip link), reduced-motion behaviour, and an automated accessibility pass (e.g. axe DevTools or Lighthouse) on `/`, `/report/[id]` and `/admin`.

## Known limitations

- **Suggestions have no automated source.** Instagram exposes no API for a profile's suggested accounts, so they are always user-captured. **Official profile metadata** (photo/name/bio/counts) *is* retrieved automatically when `IG_*` is configured, but only for public professional targets. Full analysis in `docs/FEASIBILITY.md`; source matrix in `docs/DATA_SOURCES.md`.
- The paste parser is heuristic (Instagram's copied text varies); every capture is reviewed before saving.
- **The score is experimental and unvalidated.** See `docs/SCORING.md`.
- Locked results hide data the user typed themselves; the product copy says so plainly.
- Reports are tied to one browser; clearing cookies loses access.
- Visitor/page-view analytics are deliberately not collected; the dashboard shows reliable counts only.
- Legal pages are drafts with flagged sections that need professional review for your jurisdiction.
- **Build status:** the core library and all tests were run with Node 22 against SQLite, and the code type-checks. The Next.js build, browser rendering and the Postgres driver against a live Supabase database could not be run where this was written (package registry unavailable). Your first Vercel deploy is the first full build; check its log and click through the site once.
