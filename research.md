# Research for UptimeHQ Lite

Reviewed December 12, 2026 against [the engineering specification](spec.md). The workspace has Node 24.21.0, npm 11.19.0, and Go 1.27.4 for Windows amd64. Next.js is absent from the project. All platform behavior below is documentation evidence until the implementation probes run.

## Next.js and the Go toolchain

**Decision.** Pin Next.js 16.5.1 as the Phase 0 candidate. Build and run on Windows amd64 first. Keep Turbopack, enable `experimental.goRoutes`, use one root Go module, and put ordinary `package route` handlers under `app/api`. Scaffold TypeScript and React in Phase 0 with npm and a lockfile. Record the installed versions and recheck the tagged docs before writing the first Go route. [Next.js 16.5.1 registry metadata](https://registry.npmjs.org/next/16.5.1) · [Versioned route.go reference](https://github.com/vercel/next.js/blob/v16.5.1/docs/01-app/03-api-reference/03-file-conventions/route-go.mdx)

**Rationale.** The tagged guide confirms `net/http` handlers, dynamic segments via `PathValue`, method fallback, and shared internal imports. Development compiles each route separately. Production compiles one shared executable for the build host with CGO disabled. The framework can read the literal `MaxDuration` declaration, while the tick will enforce a local request-context deadline as well. The docs describe process environment access, so Phase 0 tests whether Next loads a harmless value from an env file into the Go process. If the Phase 0 gate fails, record the smallest evidence-based change and stop for review. [Go Route Handlers](https://nextjs.org/docs/app/api-reference/file-conventions/route-go) · [Next.js environment variables](https://nextjs.org/docs/app/guides/environment-variables)

**Alternatives considered.** A canary adds version variability. Webpack lacks Go Route Handler support. Another server or TypeScript route would bypass the behavior this project measures.

## SQLite, transactions, and time

**Decision.** Use `database/sql` with a pinned `modernc.org/sqlite` release compatible with the selected Go version and native target. Verify the driver and SQLite versions during implementation Phase 1. Embed the schema and use an absolute local SQLite path with driver options that enable the required pragmas on every connection. Use the driver's immediate transaction mode for writes. Close the `RETURNING` rows and commit the claim before starting HTTP work.

**Rationale.** WAL supports concurrent readers with a single writer across the dev route processes. Busy timeout and foreign keys apply per connection. Immediate transactions protect the 50-monitor count and insert, claims, state changes, incident uniqueness, and related writes. SQLite leaves `RETURNING` row order unspecified, so order the candidate selection by `next_check_at, id` and treat returned rows as a set. [Driver options](https://pkg.go.dev/modernc.org/sqlite#Driver.Open) · [SQLite transactions](https://www.sqlite.org/lang_transaction.html) · [SQLite RETURNING](https://www.sqlite.org/lang_returning.html) · [SQLite WAL](https://www.sqlite.org/wal.html)

**Alternatives considered.** A CGO driver conflicts with the framework build. A process mutex cannot coordinate the independent development processes.

## Claiming and cancellation

**Decision.** Leave `next_check_at` due during a lease. Advance it from claim time when the result transaction commits, regardless of the check outcome. Use up to five request-scoped workers with a maximum of ten claims. Per-check timeout starts when the worker begins that check. Use a 75-second parent context budget and the documented `MaxDuration = 75` literal in the tick route.

**Rationale.** Two 30-second waves leave a nominal 15 seconds for claim, result writes, pruning, and response. Parent cancellation discards interrupted or uncommitted work. A check whose own deadline expires under a live parent records `timeout`. If a new tick reclaims an expired lease, the token change fences out the old result. A timed-out request can leave work due for retry after lease expiry.

**Alternatives considered.** Advancing at claim time would delay retry after a crash, especially on a 900-second interval. Keeping a transaction open during HTTP work would hold SQLite's write lock.

## HTTP checker and write guards

**Decision.** Parse monitor URLs on create or edit. Validate the resolved socket address before connecting using `net.Dialer.Control`, unmap mapped IPv4, and enforce the complete IP policy in [spec §8](spec.md#8-security). Use one `Transport.RoundTrip` with explicit HTTP/1.1, no proxy, no connection reuse, a 64 KiB response-header cap, and default TLS certificate verification. Compare the returned status with `expected_status`, measure through receipt of response headers, and close the body without reading it. Compare fixed-length SHA-256 digests of the tick bearer secret with a constant-time primitive.

**Rationale.** A hostname check during monitor creation cannot ensure that the eventual socket address is public. The socket hook covers each dial, including retries or fallbacks. The loopback exception requires both development flags and grants only loopback addresses. The optional Fetch Metadata header and strict JSON handling apply at the API write boundary, including explicit treatment of the bodyless tick and delete. [Go Dialer](https://pkg.go.dev/net#Dialer) · [Go HTTP transport](https://pkg.go.dev/net/http#Transport) · [Go constant-time primitives](https://pkg.go.dev/crypto/subtle#ConstantTimeCompare)

**Alternatives considered.** Using the default HTTP client would inherit redirect and proxy behaviors. Separate DNS validation and connection resolution leaves the actual destination unchecked.

## Metrics and UI refresh

**Decision.** Use one UTC snapshot time per response. Use rolling 24-hour and 7-day windows with one-hour and six-hour buckets, respectively, aligned to the window start. Compute uptime from raw completed checks and chart average latency from successful checks. Use explicit nulls for no data. Poll same-origin JSON every 30 seconds and refresh after successful edits.

**Rationale.** Both windows can use the indexed check timestamps. An outage stays in the uptime denominator, while its failed attempts do not change successful latency. Fixed-size charts make empty or failure-only periods visible and keep API payloads small.

**Alternatives considered.** Sampling a run of checks could visually omit outages. Materialized aggregates and a client state library add storage and synchronization for a small local workload.

## Shell and validation

**Decision.** Use PowerShell for native Windows probe commands and a Bash environment that reaches the same loopback server for `scripts/tick.sh`. Launch a tick every 15 seconds with an 80-second client timeout. Reap completed requests during the run and clean up active calls on exit. Validate the standalone package on the build platform with Node available and Go unavailable.

**Rationale.** Concurrent calls preserve the specified cadence when a tick takes longer than 15 seconds. The client deadline bounds the number of active calls, and SQLite leases prevent duplicate claims. Competing server claims get a dedicated concurrency test. [Next.js standalone output](https://nextjs.org/docs/app/api-reference/config/next-config-js/output)

**Alternatives considered.** A timer embedded in the Go process violates the spec and would interact with route rebuilds and process restarts.
