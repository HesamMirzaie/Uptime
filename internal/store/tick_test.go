package store

import (
	"context"
	"database/sql"
	"errors"
	"path/filepath"
	"sync"
	"testing"
	"time"

	"uptimehq.local/app/internal/checker"
	"uptimehq.local/app/internal/monitor"
)

func TestClaimFencingTransitionsAndMetrics(t *testing.T) {
	t.Setenv("UPTIMEHQ_DB_PATH", filepath.Join(t.TempDir(), "tick.db"))
	ctx := context.Background()
	db, err := Open(ctx)
	if err != nil {
		t.Fatal(err)
	}
	defer db.Close()
	other, err := Open(ctx)
	if err != nil {
		t.Fatal(err)
	}
	defer other.Close()
	name, address := "fixture", "https://example.com"
	recovery := 2
	m, _, err := Create(ctx, db, monitor.Input{Name: &name, URL: &address, RecoveryThreshold: &recovery})
	if err != nil {
		t.Fatal(err)
	}
	now := time.Now().UnixMilli()
	if _, err = db.ExecContext(ctx, "INSERT INTO checks(id,monitor_id,ok,latency_ms,checked_at) VALUES('old',?,1,10,?)", m.ID, now-8*24*60*60*1000); err != nil {
		t.Fatal(err)
	}
	var wg sync.WaitGroup
	claimsCh := make(chan []Claim, 2)
	errCh := make(chan error, 2)
	for _, conn := range []*sql.DB{db, other} {
		wg.Add(1)
		go func(conn *sql.DB) { defer wg.Done(); claims, e := ClaimDue(ctx, conn); claimsCh <- claims; errCh <- e }(conn)
	}
	wg.Wait()
	close(claimsCh)
	close(errCh)
	for err := range errCh {
		if err != nil {
			t.Fatal(err)
		}
	}
	var first Claim
	total := 0
	for claims := range claimsCh {
		total += len(claims)
		if len(claims) > 0 {
			first = claims[0]
		}
	}
	if total != 1 {
		t.Fatalf("competing claims = %d", total)
	}
	var count int
	if err = db.QueryRowContext(ctx, "SELECT count(*) FROM checks").Scan(&count); err != nil || count != 0 {
		t.Fatalf("prune count=%d err=%v", count, err)
	}
	if _, err = db.ExecContext(ctx, "UPDATE monitors SET lease_until=0 WHERE id=?", m.ID); err != nil {
		t.Fatal(err)
	}
	reclaimed, err := ClaimDue(ctx, other)
	if err != nil || len(reclaimed) != 1 {
		t.Fatalf("reclaim: %+v %v", reclaimed, err)
	}
	failure := checker.Result{OK: false, ErrorCode: "timeout", LatencyMS: 100, CheckedAt: time.Now().UnixMilli()}
	if ok, err := Complete(ctx, db, first, failure); err != nil || ok {
		t.Fatalf("stale commit=%v err=%v", ok, err)
	}
	if ok, err := Complete(ctx, db, reclaimed[0], failure); err != nil || !ok {
		t.Fatalf("first commit=%v err=%v", ok, err)
	}
	read, err := Get(ctx, db, m.ID)
	if err != nil || read.State != "pending" || read.Failures != 1 || read.NextCheck != reclaimed[0].ClaimedAt+60000 {
		t.Fatalf("first state=%+v err=%v", read, err)
	}
	due := func() Claim {
		t.Helper()
		if _, err = db.ExecContext(ctx, "UPDATE monitors SET next_check_at=0 WHERE id=?", m.ID); err != nil {
			t.Fatal(err)
		}
		claims, err := ClaimDue(ctx, db)
		if err != nil || len(claims) != 1 {
			t.Fatalf("claim %+v %v", claims, err)
		}
		return claims[0]
	}
	failure.CheckedAt++
	if ok, err := Complete(ctx, db, due(), failure); err != nil || !ok {
		t.Fatalf("second failure %v %v", ok, err)
	}
	read, err = Get(ctx, db, m.ID)
	if err != nil || read.State != "down" || read.Failures != 2 {
		t.Fatalf("down=%+v err=%v", read, err)
	}
	incidents, err := Incidents(ctx, db, m.ID)
	if err != nil || len(incidents) != 1 || incidents[0].ResolvedAt != nil {
		t.Fatalf("open incident %+v %v", incidents, err)
	}
	if _, err = db.ExecContext(ctx, "INSERT INTO incidents(id,monitor_id,started_at) VALUES('duplicate',?,?)", m.ID, now); err == nil {
		t.Fatal("duplicate open incident accepted")
	}
	status := 200
	success := checker.Result{OK: true, StatusCode: &status, LatencyMS: 20, CheckedAt: failure.CheckedAt + 1}
	if ok, err := Complete(ctx, db, due(), success); err != nil || !ok {
		t.Fatalf("first recovery %v %v", ok, err)
	}
	read, err = Get(ctx, db, m.ID)
	if err != nil || read.State != "down" || read.Successes != 1 {
		t.Fatalf("partial recovery %+v %v", read, err)
	}
	success.CheckedAt++
	if ok, err := Complete(ctx, db, due(), success); err != nil || !ok {
		t.Fatalf("second recovery %v %v", ok, err)
	}
	read, err = Get(ctx, db, m.ID)
	if err != nil || read.State != "up" {
		t.Fatalf("recovered %+v %v", read, err)
	}
	incidents, err = Incidents(ctx, db, m.ID)
	if err != nil || len(incidents) != 1 || incidents[0].Resolution == nil || *incidents[0].Resolution != "recovered" {
		t.Fatalf("resolved %+v %v", incidents, err)
	}
	metrics, err := GetMetrics(ctx, db, m.ID, now-1000, success.CheckedAt+1)
	if err != nil || metrics.Completed != 4 || metrics.Uptime == nil || *metrics.Uptime != 0.5 || metrics.Avg == nil || *metrics.Avg != 20 {
		t.Fatalf("metrics %+v %v", metrics, err)
	}
	feed, err := Checks(ctx, db, m.ID, "24h", success.CheckedAt+1)
	if err != nil || len(feed.Checks) != 4 || len(feed.Buckets) != 24 || feed.Buckets[23].Average == nil || *feed.Buckets[23].Average != 20 {
		t.Fatalf("feed %+v %v", feed, err)
	}
	claim := due()
	cancelled, cancel := context.WithCancel(ctx)
	cancel()
	if ok, err := Complete(cancelled, db, claim, success); ok || !errors.Is(err, context.Canceled) {
		t.Fatalf("cancelled completion %v %v", ok, err)
	}
	paused := true
	if _, _, err = Patch(ctx, db, m.ID, monitor.Input{Paused: &paused}); err != nil {
		t.Fatal(err)
	}
	if ok, err := Complete(ctx, db, claim, success); err != nil || ok {
		t.Fatalf("edited lease %v %v", ok, err)
	}
}
