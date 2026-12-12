package store

import (
	"context"
	"database/sql"
	"sync"

	"uptimehq.local/app/internal/checker"
)

type TickResult struct {
	Claimed   int `json:"claimed"`
	Succeeded int `json:"succeeded"`
	Failed    int `json:"failed"`
	Skipped   int `json:"skipped"`
}

// RunTick keeps outbound work and writes within the caller's context.
func RunTick(ctx context.Context, db *sql.DB) (TickResult, error) {
	claims, err := ClaimDue(ctx, db)
	if err != nil {
		return TickResult{}, err
	}
	counts := TickResult{Claimed: len(claims)}
	type outcome struct {
		ok, committed bool
		err           error
	}
	jobs := make(chan Claim, len(claims))
	results := make(chan outcome, len(claims))
	for _, claim := range claims {
		jobs <- claim
	}
	close(jobs)
	var workers sync.WaitGroup
	workerCount := 5
	if len(claims) < workerCount {
		workerCount = len(claims)
	}
	for i := 0; i < workerCount; i++ {
		workers.Add(1)
		go func() {
			defer workers.Done()
			for claim := range jobs {
				result, err := checker.Check(ctx, claim.Monitor)
				if err != nil {
					results <- outcome{err: err}
					continue
				}
				committed, err := Complete(ctx, db, claim, result)
				results <- outcome{ok: result.OK, committed: committed, err: err}
			}
		}()
	}
	workers.Wait()
	close(results)
	var firstError error
	for result := range results {
		if result.err != nil {
			if ctx.Err() != nil {
				counts.Skipped++
			} else if firstError == nil {
				firstError = result.err
			}
		} else if !result.committed {
			counts.Skipped++
		} else if result.ok {
			counts.Succeeded++
		} else {
			counts.Failed++
		}
	}
	if ctx.Err() != nil {
		return counts, ctx.Err()
	}
	return counts, firstError
}
