package store

import (
	"context"
	"fmt"
	"path/filepath"
	"testing"

	"uptimehq.local/app/internal/monitor"
)

func TestFeedWindowsAndLimits(t *testing.T) {
	t.Setenv("UPTIMEHQ_DB_PATH", filepath.Join(t.TempDir(), "feeds.db"))
	ctx := context.Background()
	db, err := Open(ctx)
	if err != nil {
		t.Fatal(err)
	}
	defer db.Close()
	name, address := "monitor", "https://example.com"
	m, _, err := Create(ctx, db, monitor.Input{Name: &name, URL: &address})
	if err != nil {
		t.Fatal(err)
	}
	const now int64 = 2_000_000_000_000
	day := int64(24 * 60 * 60 * 1000)
	empty, err := GetMetrics(ctx, db, m.ID, now-day, now)
	if err != nil || empty.Completed != 0 || empty.Uptime != nil || empty.Avg != nil {
		t.Fatalf("empty metrics %+v %v", empty, err)
	}
	for i := 0; i < 55; i++ {
		id := fmt.Sprintf("%03d", i)
		if _, err = db.ExecContext(ctx, "INSERT INTO checks(id,monitor_id,ok,latency_ms,checked_at) VALUES(?,?,1,?,?)", id, m.ID, i, now-1000); err != nil {
			t.Fatal(err)
		}
	}
	for _, row := range []struct {
		id string
		at int64
	}{{"start", now - day}, {"outside", now - day - 1}, {"end", now}} {
		if _, err = db.ExecContext(ctx, "INSERT INTO checks(id,monitor_id,ok,latency_ms,checked_at) VALUES(?,?,0,100,?)", row.id, m.ID, row.at); err != nil {
			t.Fatal(err)
		}
	}
	feed, err := Checks(ctx, db, m.ID, "24h", now)
	if err != nil || len(feed.Checks) != 50 || len(feed.Buckets) != 24 || feed.Checks[0].ID != "054" || feed.From != now-day || feed.To != now {
		t.Fatalf("feed %+v %v", feed, err)
	}
	if feed.Buckets[0].Average != nil || feed.Buckets[23].Average == nil || *feed.Buckets[23].Average != 27 {
		t.Fatalf("buckets %+v", feed.Buckets)
	}
	metrics, err := GetMetrics(ctx, db, m.ID, now-day, now)
	if err != nil || metrics.Completed != 56 || metrics.Uptime == nil || *metrics.Uptime != 55.0/56 || metrics.Min == nil || *metrics.Min != 0 || *metrics.Max != 54 {
		t.Fatalf("metrics %+v %v", metrics, err)
	}
	week, err := Checks(ctx, db, m.ID, "7d", now)
	if err != nil || len(week.Buckets) != 28 || week.From != now-7*day {
		t.Fatalf("week %+v %v", week, err)
	}
}
