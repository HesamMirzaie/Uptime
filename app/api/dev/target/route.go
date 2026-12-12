package route

import (
	"net/http"
	"os"
	"uptimehq.local/app/internal/httpx"
	"uptimehq.local/app/internal/store"
)

func enabled(w http.ResponseWriter) bool {
	if os.Getenv("APP_ENV") != "development" {
		httpx.Error(w, 404, "not_found", "Not found", "")
		return false
	}
	return true
}
func GET(w http.ResponseWriter, r *http.Request) {
	if !enabled(w) {
		return
	}
	db, err := store.Open(r.Context())
	if err != nil {
		httpx.Error(w, 500, "internal_error", "Database unavailable", "")
		return
	}
	defer db.Close()
	var status int
	if err = db.QueryRowContext(r.Context(), "SELECT status_code FROM dev_target WHERE id=1").Scan(&status); err != nil {
		httpx.Error(w, 500, "internal_error", "Database unavailable", "")
		return
	}
	w.Header().Set("Cache-Control", "no-store")
	w.WriteHeader(status)
}
func POST(w http.ResponseWriter, r *http.Request) {
	if !enabled(w) {
		return
	}
	var body struct {
		Status *int `json:"status"`
	}
	if !httpx.Body(w, r, &body) {
		return
	}
	if body.Status == nil || *body.Status < 200 || *body.Status > 599 {
		httpx.Error(w, 422, "validation_failed", "Status must be between 200 and 599", "status")
		return
	}
	db, err := store.Open(r.Context())
	if err != nil {
		httpx.Error(w, 500, "internal_error", "Database unavailable", "")
		return
	}
	defer db.Close()
	if _, err = db.ExecContext(r.Context(), "UPDATE dev_target SET status_code=? WHERE id=1", *body.Status); err != nil {
		httpx.Error(w, 500, "internal_error", "Database unavailable", "")
		return
	}
	httpx.JSON(w, 200, map[string]int{"status": *body.Status})
}
