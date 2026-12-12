# Validation quickstart

Run these scenarios after their implementation phases. Record the command, observed outcome, and evidence in `FINDINGS.md`. Use a fresh scratch database for the end-to-end scenarios.

## Phase 0 platform probe (historical)

The original feasibility probe and its results are recorded in [FINDINGS.md](FINDINGS.md). The current health route checks SQLite and no longer returns the temporary environment sentinel. Current prerequisites include Node.js 20.9 or newer and Go 1.26 or newer. Run on the same OS and architecture as the intended runtime. [Versioned Go Route Handler docs](https://github.com/vercel/next.js/blob/v16.5.1/docs/01-app/03-api-reference/03-file-conventions/route-go.mdx)

For current setup and startup commands, use [README.md](README.md). The original probe used the commands below.

```powershell
node --version
npm.cmd --version
go version
go env GOOS GOARCH
npm.cmd ci
npm.cmd ls next --depth=0
go mod download
if (!(Test-Path .env.local)) {
    Set-Content .env.local 'UPTIMEHQ_PHASE0_SENTINEL=route-go-env-ok' -Encoding utf8
}
npm.cmd exec --offline -- next dev --turbopack -H 127.0.0.1 -p 3000
```

From another terminal, request the health probe.

```powershell
curl.exe -i http://127.0.0.1:3000/api/health
```

The original probe returned a sentinel result. The current health endpoint instead requires `UPTIMEHQ_DB_PATH` and returns the database status. Stop the dev server, then build and start:

```powershell
go mod download
npm.cmd exec --offline -- next build --turbopack
npm.cmd exec --offline -- next start -H 127.0.0.1 -p 3000
```

Repeat the health call to check the production server. Remove any temporary sentinel afterward.

## Go and route checks

From Phase 1 onward, run the available internal tests. The complete suite is expected by Phase 3.

```powershell
go test ./internal/...
go test -count=5 ./internal/store
```

| Phase | Scenario | Expected |
|---|---|---|
| 1 | Request a newly created monitor by ID and test query parsing with a temporary nonsecret query probe | The dynamic path ID resolves to the stored monitor and the probe reads the expected value from `r.URL.Query()`. Remove the probe and repeat query checks with the feed handlers in Phase 3. |
| 1 | Send a body over 16 KiB, an unknown field, text/plain JSON, and a write marked cross-site | 413, 422, 415, and 403, respectively. The database is unchanged. Oversize coverage includes a streamed request with no Content-Length. |
| 1 | Use PUT, OPTIONS, and HEAD against the monitor collection | 405, 204 with `Allow`, and 200 with an empty body. |
| 1 | Create 50 monitors and attempt another, then delete one and retry | Attempt 51 returns 409. A subsequent create succeeds once a slot is free. A race for the final slot yields one successful create. |
| 2 | Run checker tests with controlled destinations | IPv4 and IPv6 policy fixtures pass, including mapped addresses and the dual-flag loopback exception. Redirect fixture records one request, deadline expiry records `timeout`, and oversized headers fail. |
| 3 | Run two authorized ticks concurrently against due monitors, including a dev fixture status write during a tick | No duplicate committed checks or database lock errors. |
| 3 | Edit or delete a leased monitor, then complete its old check. Separately, cancel a tick and reclaim an expired lease. | A stale or interrupted result stays out of history. The next valid claim can complete. |
| 3 | Exercise configuration changes, pause and resume, retention, bounds, and incident uniqueness | The transitions, metrics, and cascades match the model. |

See the [API contract](contracts/http-api.md) and [data model](data-model.md).

## End-to-end incident run

In the server terminal, use an empty scratch database directory and export the development settings and a fresh secret. Copy the generated secret into the client terminal's environment when using a separate session.

```powershell
$uptimeScratch = New-Item -ItemType Directory (Join-Path ([IO.Path]::GetTempPath()) ([guid]::NewGuid().ToString()))
$env:APP_ENV = 'development'
$env:UPTIMEHQ_ALLOW_LOOPBACK = '1'
$env:UPTIMEHQ_DB_PATH = Join-Path $uptimeScratch.FullName 'uptimehq.db'
$env:UPTIMEHQ_TICK_SECRET = [Convert]::ToHexString([Security.Cryptography.RandomNumberGenerator]::GetBytes(32))
npm.cmd exec --offline -- next dev --turbopack -H 127.0.0.1 -p 3000
```

Leave the tick script stopped during this deterministic run. In the client terminal set up the fixture and create the only monitor:

```powershell
$uptimeOrigin = 'http://127.0.0.1:3000'
$uptimeAuth = @{ Authorization = "Bearer $env:UPTIMEHQ_TICK_SECRET" }
Invoke-RestMethod "$uptimeOrigin/api/dev/target" -Method Post -ContentType application/json -Body '{"status":500}'
$uptimeMonitor = (Invoke-RestMethod "$uptimeOrigin/api/monitors" -Method Post -ContentType application/json -Body '{"name":"Local fixture","url":"http://127.0.0.1:3000/api/dev/target"}').data
$uptimeDetail = "$uptimeOrigin/api/monitors/$($uptimeMonitor.id)"
```

1. Run `Invoke-RestMethod "$uptimeOrigin/api/tick" -Method Post -Headers $uptimeAuth` immediately. Expect `claimed=1, failed=1`, state `pending`, and no incident.
2. Read `next_check_at` from `(Invoke-RestMethod $uptimeDetail).data`. At or after that UTC Unix millisecond timestamp, run the same tick command. Expect state `down` and one open incident from `GET /api/incidents?monitor_id={id}`.
3. POST `{"status":200}` to `/api/dev/target` with `application/json`. At or after the next due time, run the tick command again. Expect state `up`, one incident resolved as `recovered`, and two failures plus one success in the check feed. Both windows report 1/3 check-based uptime with latency based on the successful check.
4. Check that both UI pages show these results, the chart has gaps for empty buckets, and edit, pause, resume, delete confirmation, and polling work. Try the `7d` window and verify both loading and empty UI on a fresh monitor.
5. Verify a missing or incorrect tick bearer returns 401. Repeat the spec's link-local case in a test environment with no reachable link-local service. Expect validation failure or a completed check with `blocked_target`. The checker suite must establish that it never connects to the blocked test address.
6. In a Bash environment with access to the server's loopback interface, export the same secret and run `bash scripts/tick.sh`. Observe attempts every 15 seconds and confirm the script exits on Ctrl+C. Restart with production settings and verify that the dev fixture returns 404 and the loopback destination exception is disabled.

## Final route.go evaluation

Use [spec §12](spec.md#12-routego-evaluation) as the evidence matrix. Change a shared package and verify both dependent routes recompile. Introduce and repair a temporary compilation error. Record rebuild timing, diagnostics, and editor behavior. Use a fresh database outside the build output to show that the schema is embedded and initialized. Repeat the API smoke tests under `next start`.

For evaluation #12, enable standalone output and build. Copy emitted static assets if present and run from the standalone directory on the same platform with Node available and Go absent from PATH:

```powershell
$env:UPTIMEHQ_STANDALONE = '1'
go mod download
npm.cmd exec --offline -- next build --turbopack
if (Test-Path .next/static) { Copy-Item .next/static .next/standalone/.next/static -Recurse }
if (Test-Path public) { Copy-Item public .next/standalone/public -Recurse }
$env:HOSTNAME = '127.0.0.1'
$env:PORT = '3000'
Set-Location .next/standalone
node server.js
```

Supply `APP_ENV`, `UPTIMEHQ_DB_PATH`, and `UPTIMEHQ_TICK_SECRET` as runtime settings. Run the health and CRUD smoke tests and open the dashboard. Where the build machine has Go installed, copy the standalone directory and run this test on a same-platform runtime with no Go toolchain. Keep secrets out of the packaged env files. [Standalone output](https://nextjs.org/docs/app/api-reference/config/next-config-js/output)
