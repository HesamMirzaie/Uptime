package store

import (
	"context"
	"database/sql"
	"net/http"
	"net/http/httptest"
	"path/filepath"
	"sync"
	"sync/atomic"
	"testing"
	"time"

	"uptimehq.local/app/internal/monitor"
)

func TestConcurrentTicksAndWorkerLimit(t *testing.T) {
	t.Setenv("UPTIMEHQ_DB_PATH", filepath.Join(t.TempDir(), "tick.db"))
	t.Setenv("APP_ENV", "development")
	t.Setenv("UPTIMEHQ_ALLOW_LOOPBACK", "1")
	var active, maximum atomic.Int32
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		n := active.Add(1)
		for {
			previous := maximum.Load()
			if n <= previous || maximum.CompareAndSwap(previous, n) {
				break
			}
		}
		time.Sleep(100 * time.Millisecond)
		active.Add(-1)
		w.WriteHeader(200)
	}))
	defer server.Close()
	ctx := context.Background()
	db, err := Open(ctx)
	if err != nil {
		t.Fatal(err)
	}
	defer db.Close()
	second, err := Open(ctx)
	if err != nil {
		t.Fatal(err)
	}
	defer second.Close()
	name := "monitor"
	for i := 0; i < 10; i++ {
		if _, _, err = Create(ctx, db, monitor.Input{Name: &name, URL: &server.URL}); err != nil {
			t.Fatal(err)
		}
	}
	var wg sync.WaitGroup
	results := make(chan TickResult, 2)
	errorsCh := make(chan error, 2)
	for _, conn := range []*sql.DB{db, second} {
		wg.Add(1)
		go func(db *sql.DB) { defer wg.Done(); result, err := RunTick(ctx, db); results <- result; errorsCh <- err }(conn)
	}
	wg.Wait()
	close(results)
	close(errorsCh)
	for err := range errorsCh {
		if err != nil {
			t.Fatal(err)
		}
	}
	claimed, succeeded := 0, 0
	for result := range results {
		claimed += result.Claimed
		succeeded += result.Succeeded
		if result.Failed != 0 || result.Skipped != 0 {
			t.Fatalf("result=%+v", result)
		}
	}
	if claimed != 10 || succeeded != 10 || maximum.Load() > 5 {
		t.Fatalf("claimed=%d succeeded=%d max=%d", claimed, succeeded, maximum.Load())
	}
	var checks int
	if err = db.QueryRowContext(ctx, "SELECT count(*) FROM checks").Scan(&checks); err != nil || checks != 10 {
		t.Fatalf("checks=%d err=%v", checks, err)
	}
}

func TestInterruptedTickRecordsNoCheck(t *testing.T) {
	t.Setenv("UPTIMEHQ_DB_PATH", filepath.Join(t.TempDir(), "tick.db"))
	t.Setenv("APP_ENV", "development")
	t.Setenv("UPTIMEHQ_ALLOW_LOOPBACK", "1")
	started := make(chan struct{}, 1)
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) { started <- struct{}{}; <-r.Context().Done() }))
	defer server.Close()
	db, err := Open(context.Background())
	if err != nil {
		t.Fatal(err)
	}
	defer db.Close()
	name := "monitor"
	if _, _, err = Create(context.Background(), db, monitor.Input{Name: &name, URL: &server.URL}); err != nil {
		t.Fatal(err)
	}
	ctx, cancel := context.WithCancel(context.Background())
	done := make(chan error, 1)
	go func() { _, err := RunTick(ctx, db); done <- err }()
	select {
	case <-started:
	case <-time.After(5 * time.Second):
		t.Fatal("check did not start")
	}
	cancel()
	if err = <-done; err != context.Canceled {
		t.Fatalf("err=%v", err)
	}
	var count int
	if err = db.QueryRow("SELECT count(*) FROM checks").Scan(&count); err != nil || count != 0 {
		t.Fatalf("checks=%d err=%v", count, err)
	}
}
