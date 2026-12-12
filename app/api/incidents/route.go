package route

import (
	"net/http"
	"uptimehq.local/app/internal/httpx"
	"uptimehq.local/app/internal/monitor"
	"uptimehq.local/app/internal/store"
)

func GET(w http.ResponseWriter, r *http.Request) {
	id := r.URL.Query().Get("monitor_id")
	if id != "" && !monitor.ValidID(id) {
		httpx.Error(w, 400, "invalid_request", "Invalid monitor ID", "monitor_id")
		return
	}
	db, err := store.Open(r.Context())
	if err != nil {
		httpx.Error(w, 500, "internal_error", "Database unavailable", "")
		return
	}
	defer db.Close()
	incidents, err := store.Incidents(r.Context(), db, id)
	if err != nil {
		httpx.Error(w, 500, "internal_error", "Unable to load incidents", "")
		return
	}
	httpx.JSON(w, 200, incidents)
}
