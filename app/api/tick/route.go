package route

import (
	"context"
	"net/http"
	"os"
	"time"

	"uptimehq.local/app/internal/httpx"
	"uptimehq.local/app/internal/monitor"
	"uptimehq.local/app/internal/store"
)

const MaxDuration = 75

func POST(w http.ResponseWriter, r *http.Request) {
	if !httpx.Empty(w, r) {
		return
	}
	if !monitor.AuthorizedTick(r.Header.Get("Authorization"), os.Getenv("UPTIMEHQ_TICK_SECRET")) {
		httpx.Error(w, 401, "unauthorized", "Invalid tick authorization", "")
		return
	}
	ctx, cancel := context.WithTimeout(r.Context(), 75*time.Second)
	defer cancel()
	db, err := store.Open(ctx)
	if err != nil {
		httpx.Error(w, 500, "internal_error", "Database unavailable", "")
		return
	}
	defer db.Close()
	result, err := store.RunTick(ctx, db)
	if err != nil {
		if r.Context().Err() != nil {
			return
		}
		httpx.Error(w, 500, "internal_error", "Tick failed", "")
		return
	}
	httpx.JSON(w, 200, result)
}
