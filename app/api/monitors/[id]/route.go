package route

import (
	"errors"
	"net/http"
	"time"
	"uptimehq.local/app/internal/httpx"
	"uptimehq.local/app/internal/monitor"
	"uptimehq.local/app/internal/store"
)

func valid(w http.ResponseWriter, r *http.Request) bool {
	if !monitor.ValidID(r.PathValue("id")) {
		httpx.Error(w, 400, "invalid_request", "Invalid monitor ID", "id")
		return false
	}
	return true
}
func fail(w http.ResponseWriter, err error) {
	if errors.Is(err, store.ErrNotFound) {
		httpx.Error(w, 404, "not_found", "Monitor not found", "")
	} else {
		httpx.Error(w, 500, "internal_error", "Database operation failed", "")
	}
}
func GET(w http.ResponseWriter, r *http.Request) {
	if !valid(w, r) {
		return
	}
	db, err := store.Open(r.Context())
	if err != nil {
		fail(w, err)
		return
	}
	defer db.Close()
	m, err := store.Get(r.Context(), db, r.PathValue("id"))
	if err != nil {
		fail(w, err)
		return
	}
	now := time.Now().UnixMilli()
	day, err := store.GetMetrics(r.Context(), db, m.ID, now-24*60*60*1000, now)
	if err != nil {
		fail(w, err)
		return
	}
	week, err := store.GetMetrics(r.Context(), db, m.ID, now-7*24*60*60*1000, now)
	if err != nil {
		fail(w, err)
		return
	}
	httpx.JSON(w, 200, struct {
		monitor.Monitor
		Metrics map[string]store.Metrics `json:"metrics"`
	}{m, map[string]store.Metrics{"24h": day, "7d": week}})
}
func PATCH(w http.ResponseWriter, r *http.Request) {
	if !valid(w, r) {
		return
	}
	var in monitor.Input
	if !httpx.Body(w, r, &in) {
		return
	}
	db, err := store.Open(r.Context())
	if err != nil {
		fail(w, err)
		return
	}
	defer db.Close()
	m, field, err := store.Patch(r.Context(), db, r.PathValue("id"), in)
	if err != nil {
		if field != "" {
			httpx.Error(w, 422, "validation_failed", err.Error(), field)
		} else {
			fail(w, err)
		}
		return
	}
	httpx.JSON(w, 200, m)
}
func DELETE(w http.ResponseWriter, r *http.Request) {
	if !valid(w, r) || !httpx.Empty(w, r) {
		return
	}
	db, err := store.Open(r.Context())
	if err != nil {
		fail(w, err)
		return
	}
	defer db.Close()
	if err = store.Delete(r.Context(), db, r.PathValue("id")); err != nil {
		fail(w, err)
		return
	}
	w.WriteHeader(204)
}
