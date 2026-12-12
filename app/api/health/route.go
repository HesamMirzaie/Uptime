package route

import (
	"net/http"
	"uptimehq.local/app/internal/httpx"
	"uptimehq.local/app/internal/store"
)

func GET(w http.ResponseWriter, r *http.Request) {
	db, err := store.Open(r.Context())
	if err != nil {
		httpx.Error(w, 500, "internal_error", "Database unavailable", "")
		return
	}
	defer db.Close()
	if err = db.PingContext(r.Context()); err != nil {
		httpx.Error(w, 500, "internal_error", "Database unavailable", "")
		return
	}
	httpx.JSON(w, 200, map[string]string{"status": "ok"})
}
