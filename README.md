# Implementation starter: Autopilot and the proof loop

Drop-in files that follow your repo's conventions: pure `src/lib` modules, `node:test`, `.ts` import extensions, and SQLite/Postgres-compatible SQL with ISO timestamps and integer cents.

| File | Copy to |
|---|---|
| `migrations/019_autopilot_proof.sql` | `migrations/` **and** `supabase/migrations/` (uncomment the RLS lines in the Supabase copy) |
| `src/lib/autopilot.ts` | `src/lib/autopilot.ts` |
| `tests/autopilot.test.ts` | `tests/autopilot.test.ts` |

**Verified on 28 Oct 2026:** 11/11 tests pass on Node 22 (`npm test`). `tsc --strict` is clean. Migration 019 applies on top of 010–018 in SQLite.

## What's inside `autopilot.ts`

- `planActions(snapshot, now)`: all automatic actions due now, each with an idempotency key. The actions are hold reminders and release, Opportunity Inbox offer batches, creator-authorized price raises, Silent Consent, creator nudges, stuck-table escalation, and "shipped?" and "did it move?" check-ins.
- `matchScore` / `pickBatch`: Opportunity Inbox matching (role credibility, category track record, awake hours, novelty, hold headroom).
- `credibilityGain` / `credibilityAt` / `credibilityLevel`: the spendable reputation currency with agreement and outcome factors and a 180-day half-life.
- `consensus` / `verdictFor`: the Consensus Engine and the one-line Verdict.
- `marketplacePulse`: the founder's daily "what needs me" summary.

## Wiring it in (next steps)

1. Change `vercel.json` cron to `*/10 * * * *` (Vercel Pro) or schedule with Supabase `pg_cron`. Keep `runDaily()` for the nightly cleanup.
2. Write `loadAutopilotSnapshot(db)` in `src/lib/cron.ts`: open tables with their seats, `seat_offers` counts per seat, and `fix_outcomes`.
3. Execute each action once:
   ```ts
   const r = await db.run('INSERT INTO autopilot_runs (key, kind, created_at) VALUES (?, ?, ?) ON CONFLICT DO NOTHING', [a.key, a.kind, nowIso()]);
   if (r.changes) await execute(a); // notify() + sendEmail(), releaseHold(), decideTake(... 'approve'), insert seat_offers …
   ```
4. Silent Consent needs `agreesWithAnotherSeat`, so tag fixes with issue codes first (`finding_codes`). Until then it stays off, because the flag is false.
5. Email the `marketplacePulse()` result to the admin every morning.
