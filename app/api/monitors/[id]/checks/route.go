package route

import (
	"net/http"
	"time"
	"uptimehq.local/app/internal/httpx"
	"uptimehq.local/app/internal/monitor"
	"uptimehq.local/app/internal/store"
)

func GET(w http.ResponseWriter, r *http.Request) {
	id := r.PathValue("id")
	if !monitor.ValidID(id) {
		httpx.Error(w, 400, "invalid_request", "Invalid monitor ID", "id")
		return
	}
	window := r.URL.Query().Get("window")
	if window == "" {
		window = "24h"
	}
	if window != "24h" && window != "7d" {
		httpx.Error(w, 400, "invalid_request", "Invalid window", "window")
		return
	}
	db, err := store.Open(r.Context())
	if err != nil {
		httpx.Error(w, 500, "internal_error", "Database unavailable", "")
		return
	}
	defer db.Close()
	_, err = store.Get(r.Context(), db, id)
	if err == store.ErrNotFound {
		httpx.Error(w, 404, "not_found", "Monitor not found", "")
		return
	}
	if err != nil {
		httpx.Error(w, 500, "internal_error", "Database unavailable", "")
		return
	}
	feed, err := store.Checks(r.Context(), db, id, window, time.Now().UnixMilli())
	if err != nil {
		httpx.Error(w, 500, "internal_error", "Unable to load checks", "")
		return
	}
	httpx.JSON(w, 200, feed)
}
