package store

import (
	"context"
	"database/sql"
	"errors"
	"time"

	"uptimehq.local/app/internal/checker"
	"uptimehq.local/app/internal/monitor"
)

type Claim struct {
	Monitor   monitor.Monitor
	Token     string
	ClaimedAt int64
}

// ClaimDue prunes retained checks and atomically leases at most ten monitors.
func ClaimDue(ctx context.Context, db *sql.DB) ([]Claim, error) {
	token, err := monitor.NewID()
	if err != nil {
		return nil, err
	}
	tx, err := db.BeginTx(ctx, nil)
	if err != nil {
		return nil, err
	}
	defer tx.Rollback()
	now := time.Now().UTC().UnixMilli()
	if _, err = tx.ExecContext(ctx, "DELETE FROM checks WHERE checked_at < ?", now-int64(7*24*time.Hour/time.Millisecond)); err != nil {
		return nil, err
	}
	rows, err := tx.QueryContext(ctx, `UPDATE monitors SET lease_token=?,lease_until=? WHERE id IN
		(SELECT id FROM monitors WHERE paused=0 AND next_check_at<=? AND (lease_token IS NULL OR lease_until<=?) ORDER BY next_check_at,id LIMIT 10)
		RETURNING `+columns, token, now+90000, now, now)
	if err != nil {
		return nil, err
	}
	claims := []Claim{}
	for rows.Next() {
		m, err := scan(rows)
		if err != nil {
			rows.Close()
			return nil, err
		}
		claims = append(claims, Claim{Monitor: m, Token: token, ClaimedAt: now})
	}
	err = rows.Err()
	closeErr := rows.Close()
	if err != nil {
		return nil, err
	}
	if closeErr != nil {
		return nil, closeErr
	}
	if err = tx.Commit(); err != nil {
		return nil, err
	}
	return claims, nil
}

// Complete commits a check and its state transition only if the lease remains current.
func Complete(ctx context.Context, db *sql.DB, claim Claim, result checker.Result) (bool, error) {
	tx, err := db.BeginTx(ctx, nil)
	if err != nil {
		return false, err
	}
	defer tx.Rollback()
	m, err := scan(tx.QueryRowContext(ctx, "SELECT "+columns+" FROM monitors WHERE id=? AND lease_token=?", claim.Monitor.ID, claim.Token))
	if errors.Is(err, sql.ErrNoRows) {
		return false, nil
	}
	if err != nil {
		return false, err
	}
	checkID, err := monitor.NewID()
	if err != nil {
		return false, err
	}
	var errorCode any
	if result.ErrorCode != "" {
		errorCode = result.ErrorCode
	}
	if _, err = tx.ExecContext(ctx, "INSERT INTO checks(id,monitor_id,ok,status_code,latency_ms,error_code,checked_at) VALUES(?,?,?,?,?,?,?)", checkID, m.ID, result.OK, result.StatusCode, result.LatencyMS, errorCode, result.CheckedAt); err != nil {
		return false, err
	}
	if result.OK {
		m.Successes++
		m.Failures = 0
		if m.State == "down" && m.Successes >= m.RecoveryThreshold {
			if _, err = tx.ExecContext(ctx, "UPDATE incidents SET resolved_at=?,resolution='recovered' WHERE monitor_id=? AND resolved_at IS NULL", result.CheckedAt, m.ID); err != nil {
				return false, err
			}
			m.State = "up"
		} else if m.State != "down" {
			m.State = "up"
		}
	} else {
		m.Failures++
		m.Successes = 0
		if m.State != "down" && m.Failures >= m.FailureThreshold {
			incidentID, err := monitor.NewID()
			if err != nil {
				return false, err
			}
			if _, err = tx.ExecContext(ctx, "INSERT INTO incidents(id,monitor_id,started_at) VALUES(?,?,?)", incidentID, m.ID, result.CheckedAt); err != nil {
				return false, err
			}
			m.State = "down"
		}
	}
	_, err = tx.ExecContext(ctx, `UPDATE monitors SET state=?,failures=?,successes=?,next_check_at=?,lease_token=NULL,lease_until=NULL,updated_at=? WHERE id=? AND lease_token=?`,
		m.State, m.Failures, m.Successes, claim.ClaimedAt+int64(m.Interval)*1000, result.CheckedAt, m.ID, claim.Token)
	if err != nil {
		return false, err
	}
	if err = ctx.Err(); err != nil {
		return false, err
	}
	if err = tx.Commit(); err != nil {
		return false, err
	}
	return true, nil
}
