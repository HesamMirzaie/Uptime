# HTTP API contract for UptimeHQ Lite

Every endpoint is relative to the same loopback Next.js origin. Application JSON uses `Cache-Control: no-store`. Success bodies use `{"data": ...}`. Error bodies use `{"error":{"code":"...","message":"...","field":null}}`. Use a field name when relevant. Error messages are safe to display and omit SQL errors, stack traces, and resolved addresses.

## Endpoints

| Method and path | Input | Success |
|---|---|---|
| `GET /api/health` | None. Ping SQLite. | 200, `data: {status: "ok"}` |
| `GET /api/monitors` | None | 200, array of monitor records with `uptime_24h` |
| `POST /api/monitors` | Create object | 201, monitor record and `Location` set to the detail API path |
| `GET /api/monitors/{id}` | UUID path parameter | 200, monitor record and `metrics` |
| `PATCH /api/monitors/{id}` | Partial edit object | 200, updated monitor record |
| `DELETE /api/monitors/{id}` | Empty body | 204, empty response |
| `GET /api/monitors/{id}/checks` | UUID, optional `window` of `24h` or `7d`. Defaults to `24h`. | 200, check feed and bucketed latency |
| `GET /api/incidents` | Optional `monitor_id` UUID | 200, up to 50 incident records |
| `POST /api/tick` | Empty body, bearer authorization | 200, `data: {claimed, succeeded, failed, skipped}` |
| `GET /api/dev/target` | Development mode | Emits the stored HTTP status with an empty body. Defaults to 200. |
| `POST /api/dev/target` | Development mode, `{"status":500}` | 200, `data: {status: 500}`. Accepts integers from 200 to 599. |

The fixture GET sets the wire status because the checker compares the HTTP status. The fixture uses `Cache-Control: no-store`. Both explicit dev fixture methods return 404 when `APP_ENV` differs from `development`. Next.js supplies automatic HEAD and OPTIONS where applicable and 405 for unsupported methods. HEAD, OPTIONS, and 204 responses have no application JSON body. [Next.js method behavior](https://nextjs.org/docs/app/api-reference/file-conventions/route-go#http-methods)

## Monitor fields

- Create requires `name` and `url`. It accepts `method`, `interval_s`, `timeout_s`, `expected_status`, `failure_threshold`, and `recovery_threshold`. See the [data model](../data-model.md#monitor) for types, limits, and defaults.
- PATCH accepts those same fields plus `paused`. Omitted fields keep their value. Reject explicit nulls and empty patch objects. Apply edits atomically.
- A monitor record contains the create fields plus `id`, `paused`, `state`, `failures`, `successes`, `next_check_at`, `created_at`, and `updated_at`. The `state` field represents the persisted state. The UI derives its paused label. Lease fields are internal. Lists are ordered by creation time descending, then ID descending.

## Metrics and feeds

- `uptime_24h` is a fraction from 0 to 1 or null. The detail endpoint adds `metrics` with `24h` and `7d` keys. Each value includes `uptime`, `completed_checks`, `avg_latency_ms`, `min_latency_ms`, and `max_latency_ms`. Uptime uses all completed checks. Latency uses successful checks. Null represents an absent denominator or absent successful latency samples.
- The check feed includes `window`, `from`, `to`, `buckets`, and `checks`. Each bucket contains `start_at`, `end_at`, `avg_latency_ms`, `successful_checks`, and `failed_checks`. Counts include every completed check in the bucket, while the average uses successful checks only. Return fixed one-hour buckets for 24h or six-hour buckets for 7d, ordered by start time. Use null averages where no successes occurred. Use rolling half-open UTC windows `[from, to)` for both metrics and the chart. Timestamps are Unix milliseconds.
- The `checks` array contains the last 50 results within the requested window, ordered by `checked_at` descending, then ID descending. Its fields follow the [check model](../data-model.md#check).
- Incident arrays contain `id`, `monitor_id`, `started_at`, `resolved_at`, and `resolution`, ordered by `started_at` descending, then ID descending. A valid filter with no matches returns an empty list.
- Tick counters include only committed successes and failures. Stale, deleted, or interrupted claims count as skipped if a response can still be sent. On a 200 response, `claimed = succeeded + failed + skipped`. A database error returns 500. Previously committed results remain durable.

## Write guards and errors

Reject writes when a present `Sec-Fetch-Site` value differs from `same-origin` and `none`. Body-bearing writes require the parsed `application/json` media type, with parameters allowed. Limit reads to 16 KiB with `http.MaxBytesReader` and require exactly one JSON object, known fields, and end of input. Bodyless routes expect an empty body. Tick authentication uses the Authorization bearer token and fails closed when the configured secret is empty.

| Status | Code | Meaning |
|---|---|---|
| 400 | `invalid_request` | Invalid UUID or query value, malformed JSON, trailing content, or unexpected body |
| 401 | `unauthorized` | Missing or invalid bearer token, or server secret unset |
| 403 | `forbidden` | Disallowed fetch site on a write |
| 404 | `not_found` | Missing monitor or disabled dev fixture |
| 409 | `monitor_limit` | Monitor capacity reached |
| 413 | `body_too_large` | Body exceeds 16 KiB |
| 415 | `unsupported_media_type` | Body-bearing write lacks the supported media type |
| 422 | `validation_failed` | Object fails validation, contains unknown fields, or has an invalid field type or value |
| 500 | `internal_error` | Database or other internal server failure |

Check outcome codes are persisted result data. Ordinary informational HTTP statuses precede the final status reported to the checker. The configured expected-status range is 100–599. [Go HTTP Transport](https://pkg.go.dev/net/http#Transport)
