# Go Route Handler evaluation

## Phase 0 decision

**Proceed to Phase 1 after approval.** The minimal handler works in development and in a production build on this machine. The first development attempt hung and a later restart crashed in Turbopack's persistent cache. Moving the generated development cache aside allowed the development probe to pass. This is an observed development reliability issue to revisit during the full evaluation.

Environment on December 12, 2026: Windows amd64, Node 24.21.0, npm 11.19.0, Go 1.27.4, Next.js 16.5.1, React and React DOM 19.2.3. The installed Next.js route.go documentation was checked against the spec. It documents the experimental flag, Turbopack, Go 1.24+, handler signatures, shared modules and internal imports, CGO-disabled builds, and runtime environment behavior.

| Evaluation | Result | Evidence |
|---|---|---|
| 1. Minimal GET in dev | Pass after cache recovery | `npm.cmd run dev` and `curl.exe -sS -i --max-time 120 http://127.0.0.1:3000/api/health` returned HTTP 200, JSON `{"data":{"environment_loaded":true,"phase":0}}`. Dev log reported GET 200. |
| 5. Shared internal import | Pass | The health route calls `internal/probe`. The development request returned its result and `npm.cmd run build` compiled successfully. |
| 8. Environment | Pass | A temporary nonsecret `.env.local` value was checked through `os.Getenv` in the shared package. Both dev and production returned `environment_loaded: true`. |
| 11. Build and start | Partial pass | `go mod download` reported no dependencies. `npm.cmd run build` succeeded in 29 seconds and listed `/api/health`. `npm.cmd run start` and the same curl request returned HTTP 200 and the expected JSON. The complete endpoint matrix awaits Phase 5. |

The initial development server reported `Compiling /api/health` but a curl request timed out at 120 seconds. On a later dev restart Turbopack exited with a panic stating that a task was missing in memory or persistent storage. The generated `.next/dev` directory was renamed and a fresh dev server returned the expected response. This does not establish the cause of the initial timeout.

At the end of Phase 0, the health route was a feasibility probe and did not yet ping SQLite. Full adoption of route.go remains undecided until the remaining checks and app requirements are evaluated.

## Phase 1

The health route now opens and pings SQLite. Monitor create, list, detail, update, pause, resume, delete, the 50-monitor limit, and the development target were exercised through Next.js. The store tests cover a race for the final slot, configuration reset, incident resolution, lease clearing, and child-row cascades.

| Evaluation | Result | Evidence |
|---|---|---|
| 2. Path values and query parameters | Pass | A temporary Go route returned `{"id":"abc","query":"xyz"}` for `/api/probe/abc?value=xyz`. The real monitor detail route also returned the created UUID. The temporary route was removed. |
| 3. MaxBytesReader | Pass | A 16,385-byte POST returned 413. A Go request test with unknown content length also returned 413. |
| 4. Methods | Pass | PUT returned 405, OPTIONS returned 204 with `Allow: GET, HEAD, OPTIONS, POST`, and HEAD returned 200. |

Commands included `go test ./internal/...`, `go mod download`, `npm.cmd run dev`, and `npm.cmd run build`. The production build completed in 18.3 seconds. Under `npm.cmd run start`, health returned 200, the 50 created monitors were visible, and both development target methods returned 404 with `APP_ENV=production`. The development target returned the configured 500 status in development. The validation database was isolated from application data.

The selected `modernc.org/sqlite v1.64.0` requires Go 1.26, so the module now records that minimum. `go mod tidy` reports an invalid Go import path for the Next.js dynamic route directory `[id]`. The installed Next.js documentation explains that it compiles such directories through a virtual directory. `go mod download`, the internal tests, and the Next.js build succeeded despite that limitation. Remaining evaluation items and outbound checks belong to later phases.

## Phase 2

The outbound checker uses `net.Dialer.Control` to validate each resolved socket destination, including IPv4-mapped IPv6 addresses. It applies the documented IPv4 and IPv6 blocks and only allows loopback when both development settings are present. The transport has no proxy, does not reuse connections or follow redirects, limits response headers to 64 KiB, and closes response bodies without reading them. Each check uses one timeout and returns a cancellation error when its parent request is interrupted.

`CGO_ENABLED=0 go test -count=1 ./internal/...` passed on Windows amd64. The checker tests cover the specified address classes and prefixes, both development flags, a controlled DNS response resolving a hostname to loopback, proxy bypass, redirects, GET and HEAD, unexpected status, response-body handling, oversized headers, timeouts, cancellation, DNS failure, connection failure, TLS certificate failure, and the link-local metadata address. The controlled DNS test confirmed that a blocked target and a configured proxy received no requests.

The checker is a library at this phase. Phase 3 must call it from the tick route, discard results on parent cancellation, and persist results only for the matching lease. The end-to-end incident and link-local scenarios remain for Phase 4.

## Phase 3

The authenticated tick endpoint now claims due monitors in SQLite, checks them with up to five workers, and commits checks and incident transitions using lease tokens. The checks and incidents endpoints provide the rolling feeds, chart buckets, and metrics described in the contract.

`CGO_ENABLED=0 go test -count=1 ./internal/...` and `go vet ./internal/...` passed. The store tests cover competing claims across separate connections, expired leases, stale and interrupted results, incident thresholds and uniqueness, retention, pause invalidation, cascade deletion, the worker limit, window boundaries, chart buckets, and the 50-result feed limit.

`go mod download` and `npm.cmd run build` succeeded. In development, a temporary fixture monitor produced two failed checks and one successful check. The monitor moved to down and then up, its incident resolved as `recovered`, the checks feed returned three rows, and 24-hour uptime was one third. The test moved the due time directly in its isolated database between ticks to avoid waiting for the interval. An unauthenticated tick returned 401. Another run completed five checks while twelve fixture writes ran concurrently, with no observed SQLite lock errors.

Under `npm.cmd run start`, the monitor list, 24-hour check feed, incident feed, invalid-window response, and authenticated tick were checked successfully. The Phase 4 browser and tick-script scenarios and the remaining route.go evaluation items remain pending.

## Phase 4

The dashboard and monitor detail page now show monitor status, check-based uptime, latency, checks, and incidents. They poll the API, support monitor edits and pause or resume, and confirm deletion. The Bash runner invokes the authenticated tick endpoint on a 15-second cadence.

Using a separate development database, the browser created and edited a monitor, paused and resumed it, switched chart windows, and showed loading, empty, missing-monitor, and database-error states. With the runner operating on its normal cadence, the fixture returned 500 twice and the browser showed the monitor down with an open incident. After the fixture changed to 200, polling showed the monitor up, the recovered incident, three checks, and 33.33% uptime. A monitor of `http://169.254.169.254/` produced `blocked_target` checks in the browser. The browser also displayed the delete confirmation and returned to the dashboard after deletion of the isolated fixture monitor.

`bash -n scripts/tick.sh`, `npx tsc --noEmit`, and `npm.cmd run build` passed. The runner exited with an error when the secret was missing and reported failed 401 requests without showing the secret. Git Bash on Windows reached the loopback-bound Next.js server. The installed WSL environment could not reach the Windows server at its own `127.0.0.1`, so the scheduled end-to-end run used Git Bash.

The production build was started and the dashboard, incident list, and missing-monitor view were checked in a browser. Standalone packaging, the rest of the route.go evaluation matrix, and the final adoption decision remain in Phase 5.

## Final evaluation

The results below apply to the tested Windows amd64 machine with Node 24.21.0, Go 1.27.4, and Next.js 16.5.1. Timings are individual observations rather than benchmarks. Evidence from earlier phases is retained above.

| # | Result | Evidence |
|---|---|---|
| 1 | Pass | The development GET returned HTTP 200 JSON. The initial cold attempt timed out and a subsequent development cache panic required moving the generated cache aside, as recorded in Phase 0. |
| 2 | Pass | A temporary dynamic route returned the correct `PathValue` and query value. The real monitor and checks routes also resolved IDs and window queries. |
| 3 | Pass | A request over 16 KiB returned 413. An internal test covered a body without a known content length. |
| 4 | Pass | Undefined PUT returned 405. OPTIONS returned 204 with `Allow: GET, HEAD, OPTIONS, POST`. Automatic HEAD returned 200 with no body. |
| 5 | Pass | Routes imported shared `internal/` packages and compiled in development and the production build. |
| 6 | Pass | A temporary header change in `internal/httpx` appeared in both health and monitor responses after automatic recompilation. Both requests took 3.39 seconds together. The temporary change was removed. |
| 7 | Pass | An undefined identifier in the shared package produced HTTP 500 and a diagnostic naming `internal/httpx/httpx.go:13:39` and the undefined identifier. After removing it, health and monitor requests returned 200 in 3.08 seconds together. |
| 8 | Pass | The Phase 0 route read a nonsecret value from `.env.local` through `os.Getenv` in dev and production. |
| 9 | Pass | A standalone copy outside the project, containing no `schema.sql`, initialized a fresh database. Health, monitor creation, and a tick succeeded. The database contained monitors, checks, incidents, and dev_target tables. |
| 10 | Pass | Five monitor checks completed while a separate development route performed twelve writes. No SQLite lock errors were observed. |
| 11 | Pass | The normal `next build` and `next start` run returned successful results for health, monitor list/create/detail/patch/delete, checks, incidents, tick, and development target GET/POST. A tick claimed and completed the fixture check. |
| 12 | Pass | A build with `UPTIMEHQ_STANDALONE=1` was copied outside the source tree with static assets. Its server started on the same Windows architecture with Go absent from PATH. Health, dashboard HTML and CSS, monitor creation, tick, and checks succeeded. |
| 13 | Pass with limitations | Shared-package rebuild and error-recovery timings are in rows 6–7. The compiler diagnostic included the file, line, column, and source excerpt. VS Code had Go extension 0.58.0 and gopls 0.24.0 installed. `gopls check` returned no diagnostics for the shared package and dynamic route file, while `go list` on the bracketed route directory failed with an invalid import path. Interactive editor completion and navigation were not evaluated. |

The first standalone build used `output: 'standalone'` unconditionally. Although endpoint requests worked, Next.js printed a warning that `next start` is unsupported for that configuration. The configuration now enables standalone output only when `UPTIMEHQ_STANDALONE=1` is set for the build. Both the normal build/start path and the conditional standalone build were retested.

**Adoption decision.** Use `route.go` for this local experiment and further evaluation. The required workflows worked on this host, including the CGO-free SQLite driver and standalone packaging. The development cache failure, dynamic-route Go tooling limitation, and untested interactive editor features make the developer experience less predictable. Keep the decision limited to this local evaluation until the framework is stable and its production guidance changes.
