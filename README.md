# UptimeHQ Lite

A single-user local uptime monitor built to evaluate Next.js Go Route Handlers. It checks up to 50 HTTP or HTTPS endpoints, records incidents, and shows check-based uptime and successful-check latency for 24 hours and seven days. The evaluation and adoption decision are in [FINDINGS.md](FINDINGS.md).

## Requirements

- Node.js 20.9 or newer, npm, and Go 1.26 or newer on PATH for development and builds. This project uses Next.js 16.5.1 and a pure Go SQLite driver.
- Bash, curl, and access to the same loopback interface as the Next.js server for the tick runner. Git Bash worked on the tested Windows host.
- A writable local directory for the SQLite database. WAL mode also creates `-wal` and `-shm` files beside it.

The following commands use PowerShell on Windows. On other systems use equivalent shell environment variables and an absolute local database path.

## Install and run

From the project directory:

```powershell
npm.cmd ci
go mod download
$env:APP_ENV = 'production'
$env:UPTIMEHQ_DB_PATH = Join-Path (Get-Location).Path 'uptimehq.db'
$random = [Security.Cryptography.RandomNumberGenerator]::Create()
$secretBytes = New-Object byte[] 32
$random.GetBytes($secretBytes)
$random.Dispose()
$env:UPTIMEHQ_TICK_SECRET = [Convert]::ToHexString($secretBytes)
$env:UPTIMEHQ_TICK_SECRET
npm.cmd run dev
```

Copy the generated secret from the terminal into the runner terminal, and keep it private. Open [http://127.0.0.1:3000](http://127.0.0.1:3000). The database and schema are created when a route first accesses them. Keep the server bound to `127.0.0.1`. The included `dev` and `start` scripts set this binding.

The server rendered pages call the local API using the current `PORT` value, which defaults to `3000`. Set `UPTIMEHQ_INTERNAL_ORIGIN` if the server needs a different internal address, such as `http://127.0.0.1:3100`.

In a second terminal, set `UPTIMEHQ_TICK_SECRET` to the same value as the server and start the runner:

```powershell
$env:UPTIMEHQ_TICK_SECRET = 'the-same-secret-as-the-server'
$env:UPTIMEHQ_ORIGIN = 'http://127.0.0.1:3000'
& 'C:\Program Files\Git\bin\bash.exe' scripts/tick.sh
```

On a Unix-like system with Bash, run `bash scripts/tick.sh` after exporting the same secret. Set `UPTIMEHQ_ORIGIN` if Next.js is running on another port. The runner calls the tick endpoint every 15 seconds. Stop it with Ctrl+C. The tick endpoint rejects requests when the server secret is unset or does not match.

The server also reads settings from `.env.local`. Use [.env.example](.env.example) as a guide and set an absolute database path and a unique secret generated from at least 32 random bytes. Keep the secret private. The runner reads its own environment, so set the secret in its terminal as well.

## Checks and incidents

Add a URL on the dashboard. Choose GET or HEAD, the interval, timeout, expected status, and failure and recovery thresholds. A monitor begins as pending. An incident opens after the configured consecutive failures and resolves after the configured consecutive successes. Pause keeps the state and any open incident. Resume makes the monitor due immediately. Changing the URL, method, or expected status resets its state and resolves an open incident as a configuration change.

Uptime is the percentage of completed checks that succeeded. Latency statistics use successful checks. Empty windows show `No data`. Check history older than seven days is removed during ticks. Deleting a monitor deletes its checks and incidents.

The checker rejects private, loopback, link-local, and other blocked destinations at dial time. For the local fixture only, set both `APP_ENV=development` and `UPTIMEHQ_ALLOW_LOOPBACK=1` in the server environment. The fixture at `/api/dev/target` is available only in development. The same setting permits loopback monitor URLs.

## Build and start

```powershell
go mod download
npm.cmd run build
npm.cmd run start
```

Set `APP_ENV`, `UPTIMEHQ_DB_PATH`, and `UPTIMEHQ_TICK_SECRET` in the server environment before starting. Run the tick script separately. Build and run on the same operating system and architecture because the Go executable targets the build machine.

## Standalone output

Build an optional standalone package with `UPTIMEHQ_STANDALONE=1`. Copy the static assets into the generated directory before moving it. The standalone runtime needs Node.js but does not need Go on PATH.

```powershell
$env:UPTIMEHQ_STANDALONE = '1'
go mod download
npm.cmd run build
Copy-Item .next/static .next/standalone/.next/static -Recurse -Force
if (Test-Path public) { Copy-Item public .next/standalone/public -Recurse -Force }
$env:HOSTNAME = '127.0.0.1'
$env:PORT = '3000'
$env:APP_ENV = 'production'
$env:UPTIMEHQ_DB_PATH = 'C:\absolute\local\path\uptimehq.db'
$env:UPTIMEHQ_TICK_SECRET = 'your-secret'
node .next/standalone/server.js
```

Use `node .next/standalone/server.js` for that build. For the normal `npm run start` workflow, clear `UPTIMEHQ_STANDALONE` and rebuild.

## Validation

```powershell
$env:CGO_ENABLED = '0'
go test ./internal/...
go vet ./internal/...
npm.cmd run build
```

[quickstart.md](quickstart.md) contains the incident and blocked-address scenarios. Direct `go test ./...` and `go mod tidy` encounter the bracketed Next.js route directories on this toolchain. The internal packages can be tested directly, while Next.js compiles route packages through its generated wrapper.
