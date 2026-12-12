# UptimeHQ Lite: Engineering Specification v2

**Status:** Ready for implementation, starting at Phase 0
**Date:** 2026-12-12
**Supersedes:** v1.0

## 1. Goal

Evaluate Next.js Go Route Handlers (`route.go`) by building a small, working uptime monitor.

The project succeeds when:

1. A user can monitor public HTTP/HTTPS URLs and see status, latency, uptime, and incidents.
2. Every API endpoint is a Go Route Handler.
3. `FINDINGS.md` records what works, what fails, and whether to adopt `route.go`.

`route.go` is experimental and not recommended for production by Next.js. This app is a single-user, local evaluation project.

## 2. Scope

| In | Out |
|---|---|
| Up to 50 monitors | Accounts, sessions, teams |
| GET and HEAD checks | Custom headers and request bodies |
| Incidents with thresholds | Notifications, status pages |
| Uptime and latency for 24h and 7d | Percentiles, multi-region |
| SQLite, one file | PostgreSQL, Redis, Docker, queues |
| External tick script | In-process timers or background goroutines |
| Two UI pages | Component libraries, client state libraries |

## 3. Platform constraints

Source: https://nextjs.org/docs/app/api-reference/file-conventions/route-go (updated 2026-12-06). Recheck against the installed version in Phase 0.

| Constraint | Design consequence |
|---|---|
| Requires `experimental.goRoutes`, Turbopack, Go 1.24+ | Next.js 16.5 or later; no Webpack |
| Route packages cannot be `package main` | Use `package route` |
| Handlers are `GET`, `POST`, etc. with `(http.ResponseWriter, *http.Request)` | No custom server or router |
| All routes must share one Go module | One root `go.mod` |
| CGO is disabled | SQLite driver must be `modernc.org/sqlite` |
| Builds do not download modules | Run `go mod download` before `next build` |
| Runtime file reads are not traced | Embed the schema with `go:embed` |
| Production runs all Go routes in one process; dev compiles each route separately | Coordinate through the database, never through memory |
| Direct `go test` lacks the generated wrapper | Put logic in `internal/`; keep routes thin |
| Executable targets the build machine's OS and architecture | Build where it will run |

## 4. Layout

```text
app/
  page.tsx                         summary, monitor table, add form, incidents
  monitors/[id]/page.tsx           detail, chart, checks, edit, pause, delete
  api/health/route.go              GET
  api/monitors/route.go            GET, POST
  api/monitors/[id]/route.go       GET, PATCH, DELETE
  api/monitors/[id]/checks/route.go  GET
  api/incidents/route.go           GET
  api/tick/route.go                POST
  api/dev/target/route.go          GET, POST (development only)
internal/
  store/     open DB, embedded schema.sql, queries
  monitor/   validation, state transitions, metrics
  checker/   safe HTTP client
  httpx/     JSON responses, request guards
scripts/tick.sh
FINDINGS.md
```

No repository interfaces or service layers until a second implementation exists.

## 5. Data

Timestamps are UTC Unix milliseconds (`INTEGER`). IDs are random UUIDs (`TEXT`).

**monitors**: `id`, `name`, `url`, `method`, `interval_s`, `timeout_s`, `expected_status`, `failure_threshold`, `recovery_threshold`, `paused`, `state`, `failures`, `successes`, `next_check_at`, `lease_token`, `lease_until`, `created_at`, `updated_at`

**checks**: `id`, `monitor_id`, `ok`, `status_code`, `latency_ms`, `error_code`, `checked_at`

**incidents**: `id`, `monitor_id`, `started_at`, `resolved_at`, `resolution` (`recovered` or `config_changed`)

**dev_target**: `id`, `status_code`

Rules:

- Child rows use `ON DELETE CASCADE`.
- Index `checks(monitor_id, checked_at)` and `monitors(next_check_at)`.
- Unique index on `incidents(monitor_id) WHERE resolved_at IS NULL`.
- Open with `busy_timeout(5000)`, `journal_mode(WAL)`, `foreign_keys(1)`, and immediate write transactions.
- Apply the schema idempotently (`CREATE ... IF NOT EXISTS`). No migration tool.
- Delete checks older than 7 days during each tick.

| Field | Allowed | Default |
|---|---|---|
| `name` | 1 to 100 characters, trimmed | required |
| `url` | absolute http/https, no userinfo | required |
| `method` | GET, HEAD | GET |
| `interval_s` | 60, 300, 900 | 60 |
| `timeout_s` | 1 to 30 | 10 |
| `expected_status` | 100 to 599 | 200 |
| `failure_threshold` | 1 to 5 | 2 |
| `recovery_threshold` | 1 to 5 | 1 |

## 6. State model

`state` is `pending`, `up`, or `down`. `paused` is a separate flag. The UI shows `paused` when the flag is set.

A success increments `successes` and zeroes `failures`. A failure does the reverse.

| State | Result | Condition | Next state | Incident |
|---|---|---|---|---|
| pending, up | success | any | up | none |
| pending, up | failure | below threshold | unchanged | none |
| pending, up | failure | at threshold | down | open |
| down | failure | any | down | keep |
| down | success | below threshold | down | keep |
| down | success | at threshold | up | resolve |

Lifecycle rules:

- **Pause:** clear the lease. Keep state, counters, and incident.
- **Resume:** state is `down` if an incident is open, otherwise `pending`. Due immediately.
- **URL, method, or expected status change:** zero counters, set `pending`, resolve any open incident as `config_changed`, clear the lease, due immediately.
- **Any other edit:** clear the lease.

## 7. Scheduling

`scripts/tick.sh` calls `POST /api/tick` every 15 seconds.

1. Authenticate `Authorization: Bearer <secret>` with a constant-time comparison. Reject all requests if the secret is unset.
2. Claim up to 10 due, unpaused, unleased monitors in one `UPDATE ... RETURNING`. Set a random token and a 90 second lease.
3. Check them with a concurrency of 5.
4. For each result, in one transaction: verify the token, insert the check, apply section 6, clear the lease.
5. Set `next_check_at = claimed_at + interval_s`.
6. Discard results whose token no longer matches.
7. If the request context is cancelled, record nothing for interrupted checks.
8. Return `{claimed, succeeded, failed, skipped}`.

Set `const MaxDuration = 75` in the tick route. Expired leases are reclaimed automatically.

A crash after the outbound request but before commit loses that result. The check repeats after lease expiry. This is acceptable.

## 8. Security

SSRF prevention is release-blocking.

- Allow only `http` and `https`. Reject userinfo.
- Validate the actual destination IP in `net.Dialer.Control`. This covers DNS rebinding.
- Unmap IPv4-mapped addresses first.
- Reject loopback, private, link-local, multicast, unspecified, `0.0.0.0/8`, `100.64.0.0/10`, `192.0.0.0/24`, `192.0.2.0/24`, `198.18.0.0/15`, `198.51.100.0/24`, `203.0.113.0/24`, and `240.0.0.0/4`.
- For IPv6, allow only `2000::/3`, excluding `2001::/32`, `2001:db8::/32`, and `2002::/16`.
- Set `Transport.Proxy = nil`, disable keep-alives, do not follow redirects, never read response bodies.
- Apply one total deadline per check and cap response header size.

Local application:

- Bind to `127.0.0.1` (`next dev -H 127.0.0.1`, same for `next start`).
- Writes with a body require `Content-Type: application/json`.
- Reject writes where `Sec-Fetch-Site` is present and is not `same-origin` or `none`.
- Limit bodies to 16 KiB and reject unknown fields.

**Development exception:** with `APP_ENV=development` and `UPTIMEHQ_ALLOW_LOOPBACK=1`, permit loopback destinations only. The same `APP_ENV` value enables `/api/dev/target`, which otherwise returns 404. All other blocks stay active.

## 9. API

| Method | Path | Notes |
|---|---|---|
| GET | `/api/health` | pings the database |
| GET, POST | `/api/monitors` | list includes 24h uptime; 409 at 50 monitors |
| GET, PATCH, DELETE | `/api/monitors/{id}` | detail includes 24h and 7d metrics; pause via `{"paused": true}` |
| GET | `/api/monitors/{id}/checks` | `?window=24h\|7d`, bucketed chart points and last 50 checks |
| GET | `/api/incidents` | last 50; optional `?monitor_id=` |
| POST | `/api/tick` | section 7 |
| GET, POST | `/api/dev/target` | GET returns the stored status; POST `{"status": 500}` sets it |

- Success: `{"data": ...}`.
- Error: `{"error": {"code", "message", "field"}}`.
- Statuses: 200, 201, 204, 400, 401, 403, 404, 409, 413, 415, 422, 500.
- Never return SQL errors, stack traces, or resolved IPs.

Metrics:

- Uptime is successful checks divided by completed checks. Label it "check-based".
- No checks returns `null`, displayed as "No data".
- Latency average, minimum, and maximum use successful checks only.
- Check error codes: `dns_error`, `connect_error`, `tls_error`, `timeout`, `unexpected_status`, `blocked_target`, `network_error`.

## 10. UI

- Plain React, Tailwind CSS, `fetch`.
- Poll every 30 seconds.
- Inline SVG latency chart.
- Loading, empty, and error states.
- Confirm deletion; disable buttons while saving.
- Display local time.

## 11. Configuration

```dotenv
APP_ENV=development
UPTIMEHQ_DB_PATH=/absolute/path/to/uptimehq.db
UPTIMEHQ_TICK_SECRET=replace-with-32-random-bytes
UPTIMEHQ_ALLOW_LOOPBACK=1
```

Commit `.env.example` only. Ignore `.env*` other than the example, and the database files. `tick.sh` reads the secret from its environment.

## 12. route.go evaluation

Record pass or fail, with evidence, in `FINDINGS.md`.

| # | Test | Pass condition |
|---|---|---|
| 1 | Minimal GET in dev | Returns JSON |
| 2 | `r.PathValue("id")`, query parameters | Correct values |
| 3 | JSON body with `MaxBytesReader` | Oversize body returns 413 |
| 4 | Undefined method, `OPTIONS`, `HEAD` | 405, 204 with `Allow`, automatic HEAD |
| 5 | Import from `internal/` | Compiles in dev and build |
| 6 | Edit a shared package | Affected routes recompile |
| 7 | Introduce a compile error, then fix | Clear error, then recovery |
| 8 | `.env` values visible to Go | `os.Getenv` returns them |
| 9 | `go:embed` schema | Works in build output |
| 10 | SQLite writes from several routes in dev | No lock errors during a tick |
| 11 | `next build` and `next start` | All endpoints work |
| 12 | `output: 'standalone'` | Runs without the Go toolchain |
| 13 | Developer experience | Record rebuild time, error quality, editor support |

## 13. Tests

- Unit (`go test ./internal/...`): validation, IP classification for IPv4 and IPv6, redirect handling, timeout, state transitions, metrics.
- Store (temporary SQLite file): competing claims, stale token, one open incident, cascade delete.
- Manual end to end:
  1. Monitor `http://127.0.0.1:3000/api/dev/target`.
  2. Set the target to 500. Confirm an incident after two checks.
  3. Set the target to 200. Confirm resolution after one check.
  4. Monitor `http://169.254.169.254/`. Confirm it is rejected or recorded as `blocked_target`.

## 14. Delivery plan

| Phase | Work | Exit condition |
|---|---|---|
| 0 | Verify versions and docs; minimal route; probe tests 1, 5, 8, 11 | Proceed or stop decision recorded |
| 1 | Store, validation, monitor CRUD | Tests 2 to 4 pass; CRUD works |
| 2 | Checker and SSRF controls | All security unit tests pass |
| 3 | Tick, state model, incidents, metrics | Store tests pass |
| 4 | UI and tick script | End-to-end scenario passes |
| 5 | Finish evaluation, README | All of section 12 recorded |

## 15. Instructions to the implementation agent

1. Start with Phase 0 only. Report and wait for approval between phases.
2. Read the documentation for the installed Next.js version before writing `route.go`. Do not invent APIs.
3. If the framework contradicts this specification, stop and report the evidence and the smallest fix.
4. Do not add a standalone Go server or fall back to `route.ts`.
5. Add dependencies only when the standard library cannot do the job.
6. At each phase end, report files changed, commands run, results, and limitations.
