# Data model for UptimeHQ Lite

SQLite stores timestamps as UTC Unix milliseconds in `INTEGER` columns, identifiers as random UUIDs in `TEXT`, and booleans as integers constrained to 0 or 1. Columns are required unless marked nullable. [Engineering spec](spec.md#5-data)

## Monitor

| Fields | Type and validation |
|---|---|
| `id` | UUID primary key |
| `name` | Trimmed text, 1–100 characters |
| `url` | Absolute HTTP or HTTPS URL with a host and no userinfo. Destination policy applies at check time. |
| `method` | `GET` or `HEAD`, defaults to `GET` |
| `interval_s` | 60, 300, or 900, defaults to 60 |
| `timeout_s` | Integer from 1 to 30, defaults to 10 |
| `expected_status` | Integer from 100 to 599, defaults to 200 |
| `failure_threshold`, `recovery_threshold` | Integers from 1 to 5, defaults to 2 and 1, respectively |
| `paused` | Boolean, defaults to false |
| `state` | `pending`, `up`, or `down`, defaults to `pending` |
| `failures`, `successes` | Nonnegative consecutive streaks, both initially zero. At most one is positive. |
| `next_check_at` | Initially the creation time |
| `lease_token`, `lease_until` | Nullable token and expiry. Set and clear the pair together. |
| `created_at`, `updated_at` | Initialize to creation time. Update `updated_at` on a configuration edit or committed result. |

Index `next_check_at`. Enforce the 50-row limit with count and insert in one immediate write transaction.

## Check

| Fields | Type and validation |
|---|---|
| `id` | UUID primary key |
| `monitor_id` | Required monitor foreign key, delete cascades |
| `ok` | Boolean indicating that a completed check observed the expected status |
| `status_code` | Nullable HTTP status. Null when a check had no usable response. |
| `latency_ms` | Nonnegative elapsed milliseconds measured from the start of the check |
| `error_code` | Nullable. Null on success. On failure, one of `dns_error`, `connect_error`, `tls_error`, `timeout`, `unexpected_status`, `blocked_target`, `network_error`. |
| `checked_at` | UTC time when the result became available |

Index `(monitor_id, checked_at)`. An unexpected response status retains its status and records `unexpected_status`. An interrupted attempt creates no check. Prune rows strictly older than seven days on every authorized tick, including when no monitors are due.

## Incident

| Fields | Type and validation |
|---|---|
| `id` | UUID primary key |
| `monitor_id` | Required monitor foreign key, delete cascades |
| `started_at` | Time of the check that trips the failure threshold |
| `resolved_at` | Nullable. The recovery check time or edit time. |
| `resolution` | Nullable. `recovered` or `config_changed` when resolved. |

A unique partial index on `monitor_id` where `resolved_at IS NULL` enforces one open incident per monitor. `resolved_at` and `resolution` are null together. Cleaning up check history leaves incident history available.

## Development target

`dev_target` stores a singleton integer key `id = 1` and `status_code`. Seed it with 200 using an idempotent insert. Store only final fixture status values 200–599. The fixture reads the same file from its own route process.

## State transitions

Every committed success increments `successes` and zeroes `failures`. Every committed failure increments `failures` and zeroes `successes`. Compare the updated count with the current threshold using greater than or equal.

| Current state | Result or action | Next state and incident effect |
|---|---|---|
| `pending` or `up` | Success | `up` |
| `pending` or `up` | Failure below threshold | Preserve current state |
| `pending` or `up` | Failure reaches threshold | `down`, open an incident |
| `down` | Failure or success below recovery threshold | `down`, keep incident open |
| `down` | Recovery threshold reached | `up`, resolve as `recovered` |
| Any | Pause | Set `paused`, clear lease, keep stored state, streaks, and incident |
| Paused | Resume | Clear `paused`. Open incident gives `down`, otherwise `pending`. Keep streaks and set `next_check_at` to now. |
| Any | URL, method, or expected status changes | Clear lease and streaks, set `pending` and due now, resolve any open incident as `config_changed`. Apply any supplied pause flag. |
| Any | Other accepted edit | Clear lease. Keep the schedule unless resuming. |

A patch that changes a probe field and resumes in the same request applies the config reset. Compare effective validated field values. The UI derives the displayed status `paused` from the flag.

## Transaction boundaries

- **Open.** Use an absolute file URI and the required per-connection pragmas. Use idempotent embedded DDL and seed the fixture once.
- **Claim.** In an immediate write transaction, prune old checks and claim at most ten due, unpaused rows with no active lease. Use one `UPDATE … RETURNING` for the claims. Assign fresh tokens and one common claim time with a 90-second lease. Materialize results, close the cursor, and commit before making any HTTP requests.
- **Finalize.** Match monitor ID and token in an immediate transaction. On a match with a live context, insert the check and update the streaks, state, incident, and schedule together. Set `next_check_at` to claim time plus the monitor interval, then clear the lease. A stale token or deleted monitor makes the completion a no-op. On cancellation or rollback, a retained lease can expire and the unchanged due time allows retry.
- **Mutate.** Enforce create capacity and apply patch transitions in immediate transactions. Delete cascades through checks and incidents. The token guard keeps in-flight results from restoring deleted state or writing against edited configuration.

See the [HTTP contract](contracts/http-api.md#metrics-and-feeds) for derived metrics.
