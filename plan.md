# Implementation plan for UptimeHQ Lite

**Date** December 12, 2026 · **Branch** None. The workspace has no Git repository. · **Input** [Engineering specification v2](spec.md)

## Summary

Build a loopback-bound uptime monitor for up to 50 public HTTP and HTTPS URLs. Keep all API endpoints in Next.js Go Route Handlers and use one SQLite database for shared state. A Bash script drives checks through an authenticated tick endpoint. Two React pages show current status, check-based uptime, successful-check latency, and incidents. Finish with a go or no-go decision for adopting `route.go`, supported by evidence in `FINDINGS.md`.

## Technical context

| Area | Design |
|---|---|
| Platform | Next.js 16.5.1 candidate, App Router, Turbopack, `experimental.goRoutes`, TypeScript and React for the UI |
| Toolchain | Native Windows amd64 first. Observed Node 24.21.0, npm 11.19.0, Go 1.27.4. The tagged Next.js docs specify Go 1.24+ for compilation. Exact installed Next.js version and runtime behavior will be verified in implementation Phase 0. |
| Dependencies | npm lockfile, Tailwind CSS for UI, `modernc.org/sqlite` under `database/sql`. Use Go and browser standard APIs for remaining requirements. |
| Storage | Absolute path on a local disk, idempotent embedded schema, WAL, 5-second busy timeout, foreign keys, immediate write transactions |
| Workload | 50 monitors, three intervals, 7-day check retention, last 50 results per feed, up to 10 claims and 5 active probes per tick |
| Execution budget | 15-second external tick cadence, 1–30 second per-check deadlines, 75-second route budget, 90-second leases |
| Testing | Go unit and temporary SQLite tests under `internal/`. Next.js dev and production HTTP tests. Browser and standalone smoke tests. |

## Constitution check

The workspace contains no Spec Kit constitution or setup script. This plan uses [the spec's scope, security rules, and phase approvals](spec.md) as gates. The design keeps the APIs in Go Route Handlers, runtime coordination in SQLite, and scheduling outside the app. The checker enforces the outbound policy at dial time. All destructive UI actions require confirmation, and the browser and database interfaces stay local.

**Post-design check.** The storage, contract, and validation artifacts cover the security requirements and failure paths. The framework and security gates require execution in implementation Phases 0 and 2, respectively.

## Project structure

```text
app/
  page.tsx
  monitors/[id]/page.tsx
  api/
    health/route.go
    monitors/route.go
    monitors/[id]/route.go
    monitors/[id]/checks/route.go
    incidents/route.go
    tick/route.go
    dev/target/route.go
internal/
  store/                  SQLite access and embedded schema
  monitor/                Configuration, transitions, metrics
  checker/                Bound outbound HTTP and IP policy
  httpx/                  API JSON, guard, and error helpers
scripts/tick.sh
.env.example
FINDINGS.md
README.md
```

Keep the root npm and Go manifests, a minimal Next.js configuration, and the two UI routes in this workspace. Use concrete store functions and thin route packages so the Go logic can use ordinary unit tests.

## Planning artifacts

| Artifact | Coverage |
|---|---|
| [Research](research.md) | Version and runtime evidence, storage, scheduling, checker, metrics |
| [Data model](data-model.md) | Stored fields, transition rules, transactional invariants |
| [HTTP API](contracts/http-api.md) | Request and response shapes, validation, method behavior |
| [UI and tick script](contracts/ui-and-script.md) | User-visible behavior and script interface |
| [Quickstart](quickstart.md) | Commands and expected outcomes for implementation validation |

## Implementation phases

Start with Phase 0. At the end of each phase, report files changed, commands, results, and limitations. Wait for approval before starting the next phase, as required by [spec §15](spec.md#15-instructions-to-the-implementation-agent). If framework behavior contradicts the spec, stop with the observed evidence and smallest fix.

| Phase | Work in order | Exit condition |
|---|---|---|
| 0. Feasibility | Record toolchain versions, scaffold the pinned Next app and root Go module, and read the installed release's docs. Add only enough Go surface to prove a health GET, shared `internal/` import, and an env-file value in Go. Smoke-test the same probe in dev and production. Start `FINDINGS.md`. | Evaluation #1, #5, #8, and the Phase 0 portion of #11 have evidence. Record proceed or stop. |
| 1. Storage and CRUD | Embed the schema and open SQLite with the required options. Implement health, monitor CRUD, dev fixture, input validation and write guards, transactional limits, and edit/reset behavior. Establish the read-side contract for empty metrics. | Evaluation #2–4 pass. Create, list, detail, edit, pause, resume, delete, cap, and cascades work. |
| 2. HTTP checker | Implement destination policy and deadline in `internal/checker`. Exercise the policy table, mapped address handling, both development flags, redirects, header cap, and timeout with controlled fixtures. | All checker security tests pass. Real tick probes depend on this gate. |
| 3. Scheduling and metrics | Implement bearer authentication, claims, completion transactions and retention, incident transitions, checks and incidents reads, and metrics. | Temporary-file store tests and live concurrent dev route writes pass. Interrupted and stale claims write no results. |
| 4. UI and runner | Build the dashboard and detail page, polling and mutation states, inline SVG, and the authenticated tick script. | The local 500 → incident → 200 → recovered scenario passes, and the blocked-target assertion passes. |
| 5. Evaluation and delivery | Complete all route.go checks, including a same-platform standalone run. Write setup and operator instructions in `README.md`. | All 13 rows have pass/fail evidence in `FINDINGS.md` and a supported adoption decision. |

## Findings and adoption

Record the operating system and architecture, exact package versions, command and expected outcome, actual result, and relevant logs or timings. Distinguish the Phase 0 production smoke check from the full endpoint matrix in Phase 5. Evaluate the rebuild, error recovery, and editor workflow on the actual host. The adoption decision depends on passing the app requirements and the evaluation evidence for the intended local use.
