package route

import (
	"errors"
	"net/http"
	"time"
	"uptimehq.local/app/internal/httpx"
	"uptimehq.local/app/internal/monitor"
	"uptimehq.local/app/internal/store"
)

func GET(w http.ResponseWriter, r *http.Request) {
	db, err := store.Open(r.Context())
	if err != nil {
		httpx.Error(w, 500, "internal_error", "Database unavailable", "")
		return
	}
	defer db.Close()
	items, err := store.List(r.Context(), db)
	if err != nil {
		httpx.Error(w, 500, "internal_error", "Unable to list monitors", "")
		return
	}
	result := make([]any, 0, len(items))
	now := time.Now().UnixMilli()
	for _, m := range items {
		metrics, e := store.GetMetrics(r.Context(), db, m.ID, now-24*60*60*1000, now)
		if e != nil {
			httpx.Error(w, 500, "internal_error", "Unable to load metrics", "")
			return
		}
		result = append(result, struct {
			monitor.Monitor
			Uptime *float64 `json:"uptime_24h"`
		}{m, metrics.Uptime})
	}
	httpx.JSON(w, 200, result)
}
func POST(w http.ResponseWriter, r *http.Request) {
	var in monitor.Input
	if !httpx.Body(w, r, &in) {
		return
	}
	if in.Paused != nil {
		httpx.Error(w, 422, "validation_failed", "Paused is not allowed on creation", "paused")
		return
	}
	db, err := store.Open(r.Context())
	if err != nil {
		httpx.Error(w, 500, "internal_error", "Database unavailable", "")
		return
	}
	defer db.Close()
	m, field, err := store.Create(r.Context(), db, in)
	if err != nil {
		if field != "" {
			httpx.Error(w, 422, "validation_failed", err.Error(), field)
		} else if errors.Is(err, store.ErrLimit) {
			httpx.Error(w, 409, "monitor_limit", "Monitor limit reached", "")
		} else {
			httpx.Error(w, 500, "internal_error", "Unable to create monitor", "")
		}
		return
	}
	w.Header().Set("Location", "/api/monitors/"+m.ID)
	httpx.JSON(w, 201, m)
}
