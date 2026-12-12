package store

import (
	"context"
	"database/sql"
	_ "embed"
	"errors"
	"fmt"
	"net/url"
	"os"
	"path/filepath"
	"runtime"
	"strings"
	"time"

	_ "modernc.org/sqlite"
	"uptimehq.local/app/internal/monitor"
)

//go:embed schema.sql
var schema string

var ErrLimit = errors.New("monitor limit reached")
var ErrNotFound = errors.New("monitor not found")

func Open(ctx context.Context) (*sql.DB, error) {
	path := os.Getenv("UPTIMEHQ_DB_PATH")
	if !filepath.IsAbs(path) {
		return nil, errors.New("UPTIMEHQ_DB_PATH must be absolute")
	}
	uriPath := filepath.ToSlash(path)
	if runtime.GOOS == "windows" && !strings.HasPrefix(uriPath, "/") {
		uriPath = "/" + uriPath
	}
	u := url.URL{Scheme: "file", Path: uriPath}
	q := u.Query()
	q.Add("_pragma", "busy_timeout(5000)")
	q.Add("_pragma", "journal_mode(WAL)")
	q.Add("_pragma", "foreign_keys(1)")
	q.Set("_txlock", "immediate")
	u.RawQuery = q.Encode()
	db, err := sql.Open("sqlite", u.String())
	if err != nil {
		return nil, err
	}
	if _, err = db.ExecContext(ctx, schema); err != nil {
		db.Close()
		return nil, err
	}
	return db, nil
}

const columns = "id,name,url,method,interval_s,timeout_s,expected_status,failure_threshold,recovery_threshold,paused,state,failures,successes,next_check_at,created_at,updated_at"

type scanner interface{ Scan(...any) error }

func scan(row scanner) (monitor.Monitor, error) {
	var m monitor.Monitor
	err := row.Scan(&m.ID, &m.Name, &m.URL, &m.Method, &m.Interval, &m.Timeout, &m.Expected, &m.FailureThreshold, &m.RecoveryThreshold, &m.Paused, &m.State, &m.Failures, &m.Successes, &m.NextCheck, &m.Created, &m.Updated)
	return m, err
}

func Create(ctx context.Context, db *sql.DB, in monitor.Input) (monitor.Monitor, string, error) {
	m := monitor.Monitor{Method: "GET", Interval: 60, Timeout: 10, Expected: 200, FailureThreshold: 2, RecoveryThreshold: 1, State: "pending"}
	m.Apply(in)
	if field, err := m.Validate(); err != nil {
		return m, field, err
	}
	id, err := monitor.NewID()
	if err != nil {
		return m, "", err
	}
	m.ID = id
	now := time.Now().UTC().UnixMilli()
	m.Created = now
	m.Updated = now
	m.NextCheck = now
	tx, err := db.BeginTx(ctx, nil)
	if err != nil {
		return m, "", err
	}
	defer tx.Rollback()
	var n int
	if err = tx.QueryRowContext(ctx, "SELECT count(*) FROM monitors").Scan(&n); err != nil {
		return m, "", err
	}
	if n >= 50 {
		return m, "", ErrLimit
	}
	_, err = tx.ExecContext(ctx, "INSERT INTO monitors ("+columns+") VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)", m.ID, m.Name, m.URL, m.Method, m.Interval, m.Timeout, m.Expected, m.FailureThreshold, m.RecoveryThreshold, m.Paused, m.State, m.Failures, m.Successes, m.NextCheck, m.Created, m.Updated)
	if err != nil {
		return m, "", err
	}
	return m, "", tx.Commit()
}

func Get(ctx context.Context, db *sql.DB, id string) (monitor.Monitor, error) {
	m, err := scan(db.QueryRowContext(ctx, "SELECT "+columns+" FROM monitors WHERE id=?", id))
	if errors.Is(err, sql.ErrNoRows) {
		return m, ErrNotFound
	}
	return m, err
}

func List(ctx context.Context, db *sql.DB) ([]monitor.Monitor, error) {
	rows, err := db.QueryContext(ctx, "SELECT "+columns+" FROM monitors ORDER BY created_at DESC,id DESC")
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	items := []monitor.Monitor{}
	for rows.Next() {
		m, err := scan(rows)
		if err != nil {
			return nil, err
		}
		items = append(items, m)
	}
	return items, rows.Err()
}

func Patch(ctx context.Context, db *sql.DB, id string, in monitor.Input) (monitor.Monitor, string, error) {
	tx, err := db.BeginTx(ctx, nil)
	if err != nil {
		return monitor.Monitor{}, "", err
	}
	defer tx.Rollback()
	m, err := scan(tx.QueryRowContext(ctx, "SELECT "+columns+" FROM monitors WHERE id=?", id))
	if errors.Is(err, sql.ErrNoRows) {
		return m, "", ErrNotFound
	}
	if err != nil {
		return m, "", err
	}
	old := m
	m.Apply(in)
	if field, err := m.Validate(); err != nil {
		return m, field, err
	}
	now := time.Now().UTC().UnixMilli()
	changed := old.URL != m.URL || old.Method != m.Method || old.Expected != m.Expected
	if changed {
		m.State = "pending"
		m.Failures = 0
		m.Successes = 0
		m.NextCheck = now
		if _, err = tx.ExecContext(ctx, "UPDATE incidents SET resolved_at=?,resolution='config_changed' WHERE monitor_id=? AND resolved_at IS NULL", now, id); err != nil {
			return m, "", err
		}
	} else if old.Paused && !m.Paused {
		var open int
		if err = tx.QueryRowContext(ctx, "SELECT EXISTS(SELECT 1 FROM incidents WHERE monitor_id=? AND resolved_at IS NULL)", id).Scan(&open); err != nil {
			return m, "", err
		}
		m.State = "pending"
		if open == 1 {
			m.State = "down"
		}
		m.NextCheck = now
	}
	m.Updated = now
	_, err = tx.ExecContext(ctx, `UPDATE monitors SET name=?,url=?,method=?,interval_s=?,timeout_s=?,expected_status=?,failure_threshold=?,recovery_threshold=?,paused=?,state=?,failures=?,successes=?,next_check_at=?,updated_at=?,lease_token=NULL,lease_until=NULL WHERE id=?`, m.Name, m.URL, m.Method, m.Interval, m.Timeout, m.Expected, m.FailureThreshold, m.RecoveryThreshold, m.Paused, m.State, m.Failures, m.Successes, m.NextCheck, m.Updated, id)
	if err != nil {
		return m, "", err
	}
	return m, "", tx.Commit()
}

func Delete(ctx context.Context, db *sql.DB, id string) error {
	result, err := db.ExecContext(ctx, "DELETE FROM monitors WHERE id=?", id)
	if err != nil {
		return err
	}
	n, err := result.RowsAffected()
	if err != nil {
		return err
	}
	if n == 0 {
		return ErrNotFound
	}
	return nil
}

type Metrics struct {
	Uptime    *float64 `json:"uptime"`
	Completed int      `json:"completed_checks"`
	Avg       *float64 `json:"avg_latency_ms"`
	Min       *float64 `json:"min_latency_ms"`
	Max       *float64 `json:"max_latency_ms"`
}

func GetMetrics(ctx context.Context, db *sql.DB, id string, from, to int64) (Metrics, error) {
	var m Metrics
	err := db.QueryRowContext(ctx, `SELECT CAST(sum(CASE WHEN ok=1 THEN 1 ELSE 0 END) AS REAL)/NULLIF(count(*),0), count(*), avg(CASE WHEN ok=1 THEN latency_ms END), min(CASE WHEN ok=1 THEN latency_ms END), max(CASE WHEN ok=1 THEN latency_ms END) FROM checks WHERE monitor_id=? AND checked_at>=? AND checked_at<?`, id, from, to).Scan(&m.Uptime, &m.Completed, &m.Avg, &m.Min, &m.Max)
	if err != nil {
		return m, fmt.Errorf("metrics: %w", err)
	}
	return m, nil
}
