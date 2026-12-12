package store

import (
	"context"
	"database/sql"
	"errors"
	"path/filepath"
	"sync"
	"testing"

	"uptimehq.local/app/internal/monitor"
)

func TestLifecycleAndCascade(t *testing.T) {
	t.Setenv("UPTIMEHQ_DB_PATH", filepath.Join(t.TempDir(), "test.db"))
	ctx := context.Background()
	db, err := Open(ctx)
	if err != nil {
		t.Fatal(err)
	}
	defer db.Close()
	name, address := " Example ", "https://example.com"
	m, field, err := Create(ctx, db, monitor.Input{Name: &name, URL: &address})
	if err != nil {
		t.Fatalf("create %s: %v", field, err)
	}
	if m.Name != "Example" || m.State != "pending" || m.Interval != 60 {
		t.Fatalf("unexpected defaults: %+v", m)
	}
	_, err = db.ExecContext(ctx, "INSERT INTO incidents(id,monitor_id,started_at) VALUES('incident',?,1)", m.ID)
	if err != nil {
		t.Fatal(err)
	}
	_, err = db.ExecContext(ctx, "UPDATE monitors SET state='down',failures=2,lease_token='stale',lease_until=1 WHERE id=?", m.ID)
	if err != nil {
		t.Fatal(err)
	}
	paused := true
	m, _, err = Patch(ctx, db, m.ID, monitor.Input{Paused: &paused})
	if err != nil || !m.Paused || m.State != "down" {
		t.Fatalf("pause: %+v %v", m, err)
	}
	paused = false
	m, _, err = Patch(ctx, db, m.ID, monitor.Input{Paused: &paused})
	if err != nil || m.State != "down" {
		t.Fatalf("resume: %+v %v", m, err)
	}
	newURL := "https://example.org"
	m, _, err = Patch(ctx, db, m.ID, monitor.Input{URL: &newURL})
	if err != nil || m.State != "pending" || m.Failures != 0 {
		t.Fatalf("reset: %+v %v", m, err)
	}
	var resolution string
	var lease sql.NullString
	if err = db.QueryRowContext(ctx, "SELECT resolution FROM incidents WHERE id='incident'").Scan(&resolution); err != nil || resolution != "config_changed" {
		t.Fatalf("incident: %s %v", resolution, err)
	}
	if err = db.QueryRowContext(ctx, "SELECT lease_token FROM monitors WHERE id=?", m.ID).Scan(&lease); err != nil || lease.Valid {
		t.Fatalf("lease: %+v %v", lease, err)
	}
	if _, err = db.ExecContext(ctx, "INSERT INTO checks(id,monitor_id,ok,latency_ms,checked_at) VALUES('check',?,1,10,1)", m.ID); err != nil {
		t.Fatal(err)
	}
	if err = Delete(ctx, db, m.ID); err != nil {
		t.Fatal(err)
	}
	var count int
	if err = db.QueryRowContext(ctx, "SELECT (SELECT count(*) FROM checks)+(SELECT count(*) FROM incidents)").Scan(&count); err != nil || count != 0 {
		t.Fatalf("cascade: %d %v", count, err)
	}
}

func TestConcurrentMonitorLimit(t *testing.T) {
	t.Setenv("UPTIMEHQ_DB_PATH", filepath.Join(t.TempDir(), "test.db"))
	ctx := context.Background()
	db, err := Open(ctx)
	if err != nil {
		t.Fatal(err)
	}
	defer db.Close()
	name, address := "test", "https://example.com"
	in := monitor.Input{Name: &name, URL: &address}
	for i := 0; i < 49; i++ {
		if _, _, err = Create(ctx, db, in); err != nil {
			t.Fatal(err)
		}
	}
	var wg sync.WaitGroup
	results := make(chan error, 2)
	for i := 0; i < 2; i++ {
		wg.Add(1)
		go func() { defer wg.Done(); _, _, err := Create(ctx, db, in); results <- err }()
	}
	wg.Wait()
	close(results)
	success, limited := 0, 0
	for err := range results {
		if err == nil {
			success++
		} else if errors.Is(err, ErrLimit) {
			limited++
		} else {
			t.Fatal(err)
		}
	}
	if success != 1 || limited != 1 {
		t.Fatalf("success=%d limited=%d", success, limited)
	}
}
