# UI and tick script contracts

## Dashboard at `/`

- Show monitor totals by displayed status, the monitor table, the create form, and recent incidents.
- The monitor table links each row to its detail page and shows name, URL, displayed status, and 24-hour check-based uptime.
- Expose the monitor configuration fields and their defaults. Show field errors and the monitor limit returned by the API.

## Monitor detail at `/monitors/{id}`

- Show the current configuration and status, metrics for 24h and 7d, an inline SVG latency chart, recent checks, and incident history.
- Switching the chart window reloads the check feed. Missing buckets appear as gaps. Display null metrics as `No data` and uptime as a percentage labeled `check-based`. Format timestamps in the browser's local time.
- Provide edit, pause or resume, and delete controls. Confirm before deleting. Disable mutation controls during saves, display API errors, and return to the dashboard after deletion. A missing monitor has a visible not-found state and a dashboard link.

## Shared behavior

- Fetch on page load, poll every 30 seconds, and refresh after successful mutations. Ignore or cancel stale responses after navigation or window changes.
- Render loading, empty, and error states. Polling retains the current view while refreshing. Display the paused label when the stored flag is set.

## Tick runner

- `bash scripts/tick.sh` calls `POST http://127.0.0.1:3000/api/tick` with the bearer token from `UPTIMEHQ_TICK_SECRET` in its environment.
- The runner fails at startup if the secret is missing. It sends an empty request every 15 seconds, with an 80-second client timeout. Slow calls can overlap. The server coordinates concurrent claims through SQLite.
- Report unsuccessful calls without printing the secret. Reap completed requests and keep the cadence. Ctrl+C stops the runner and cleans up active calls.

The [HTTP contract](http-api.md) defines the data consumed by the pages and runner.
