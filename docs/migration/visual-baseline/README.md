# Campus+ — Visual & Functional Baseline (Phase 1)

Captured: 2026-12-24 · Implementation: **original Next.js 16.4.6 production build**
(`next build` + `next start`, commit `597ecb21f18a2c43a6140dc2bc92ac58a009ad13`)
Backend: **disposable fixture Supabase** (`scripts/dev/perf/serve.mjs`): embedded
PostgreSQL 18.6, all 101 migrations, deterministic seed (12 accounts, 8
communities, 240 posts, 420 messages, 144 notifications), 25 ms stub RTT.

## What this baseline is — and is not

* It is a **deterministic fixture** capture, exactly as the migration directive
  permits when external services are unavailable: no hosted Supabase project, no
  Google OAuth, no production data is involved or pretendable here.
* **No browser is available in this sandbox** (Playwright's browser CDN is
  unreachable and no system browser exists). Therefore the baseline is the
  **server-rendered HTML** of every route in every state, plus the exact
  response status and redirect target. The rendered pixels are a pure function
  of this HTML plus the CSS and client JS — which the migration carries over
  byte-for-byte — so HTML-level parity between the two implementations is the
  strongest visual-regression evidence this environment can produce.
* Browser-rendered checks (pixel diffs, animations, real Realtime, physical
  mobile) remain documented post-deployment verification items, not silently
  waived ones (see `docs/migration/FINAL-REPORT.md`).

## Contents

`original/` — one `.html.gz` (raw server-rendered body, gzipped) and `.text`
(tag-stripped projection) per captured state, plus `manifest.json`:

| Field | Meaning |
| --- | --- |
| `route` | final path (fixture ids substituted) |
| `state` | `anon` (no session) / `student` / `admin` / `moderator` |
| `status` | HTTP status of the first response |
| `finalUrl` | redirect target when 3xx, else the URL |
| `bytes` / `sha256` | size + hash of the raw body |
| `textSha256` | hash of the tag-stripped projection (layout-invariant to script/style/comment churn) |

Coverage: **114 captures** over the full route inventory in
`docs/migration/INVENTORY.md` §1 (18 division timetables, all create/edit
surfaces, staff surfaces in student + staff states, public discovery, legacy
redirects, robots/sitemap).

Result at capture time: `104 × 200`, `7 × 307`, `3 × 308`, `0 × 404`, `0 × 5xx`.
The 3xx set is the documented legacy-redirect table (INVENTORY §1.4) — it must
reproduce exactly.

## Deterministic fixture caveats (applies to BOTH implementations)

1. Routes whose fixture row does not exist render their honest empty/not-found
   state (`/campus/events/[id]/passes/missing`, `/campus/study/missing`,
   `/profile/achievements/[id]/edit` — the seed creates no ticket passes,
   study-partner posts or profile achievements). This is a property of the
   fixture, not of either framework.
2. The division timetable renders the **current** Asia/Kolkata day, so
   captures taken at different moments may differ only in the NOW/NEXT class
   indicator. The comparison step normalizes the class-indicator region.
3. Feed content on `/home`, `/explore` etc. is client-loaded (no-store,
   authenticated endpoint); the SSR shell is what is compared, plus the
   endpoint JSON itself (captured separately in the perf comparison).
4. Timestamps inside the fixture rows are fixed by the seed; wall-clock values
   (`last_seen`, reminder windows) are normalized in the diff step.

## Re-running

```bash
# 1. fixture backend
node scripts/dev/perf/serve.mjs --port 3111
# 2. implementation under test (baseline: next start on :3000; migrated: node server)
node scripts/dev/migration/capture-routes.mjs http://127.0.0.1:3000 \
  docs/migration/visual-baseline/original original
# 3. migrated implementation
node scripts/dev/migration/capture-routes.mjs http://127.0.0.1:4173 \
  docs/migration/visual-comparison/migrated migrated
# 4. diff
node scripts/dev/migration/compare-captures.mjs \
  docs/migration/visual-baseline/original docs/migration/visual-comparison/migrated
```
