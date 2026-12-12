package httpx

import (
	"bytes"
	"encoding/json"
	"errors"
	"io"
	"mime"
	"net/http"
)

func JSON(w http.ResponseWriter, status int, data any) {
	w.Header().Set("Content-Type", "application/json")
	w.Header().Set("Cache-Control", "no-store")
	w.WriteHeader(status)
	json.NewEncoder(w).Encode(map[string]any{"data": data})
}
func Error(w http.ResponseWriter, status int, code, message, field string) {
	w.Header().Set("Content-Type", "application/json")
	w.Header().Set("Cache-Control", "no-store")
	var f any
	if field != "" {
		f = field
	}
	w.WriteHeader(status)
	json.NewEncoder(w).Encode(map[string]any{"error": map[string]any{"code": code, "message": message, "field": f}})
}
func Guard(w http.ResponseWriter, r *http.Request) bool {
	site := r.Header.Get("Sec-Fetch-Site")
	if site != "" && site != "same-origin" && site != "none" {
		Error(w, 403, "forbidden", "Write rejected", "")
		return false
	}
	return true
}
func Body(w http.ResponseWriter, r *http.Request, dst any) bool {
	if !Guard(w, r) {
		return false
	}
	media, _, err := mime.ParseMediaType(r.Header.Get("Content-Type"))
	if err != nil || media != "application/json" {
		Error(w, 415, "unsupported_media_type", "Expected application/json", "")
		return false
	}
	raw, err := io.ReadAll(http.MaxBytesReader(w, r.Body, 16<<10))
	if err != nil {
		var max *http.MaxBytesError
		if errors.As(err, &max) {
			Error(w, 413, "body_too_large", "Request body too large", "")
		} else {
			Error(w, 400, "invalid_request", "Invalid request body", "")
		}
		return false
	}
	var fields map[string]json.RawMessage
	if err = json.Unmarshal(raw, &fields); err != nil || fields == nil {
		Error(w, 400, "invalid_request", "Expected a JSON object", "")
		return false
	}
	if len(fields) == 0 {
		Error(w, 422, "validation_failed", "At least one field is required", "")
		return false
	}
	for key, value := range fields {
		if bytes.Equal(bytes.TrimSpace(value), []byte("null")) {
			Error(w, 422, "validation_failed", "Null is not allowed", key)
			return false
		}
	}
	decoder := json.NewDecoder(bytes.NewReader(raw))
	decoder.DisallowUnknownFields()
	if err = decoder.Decode(dst); err != nil {
		Error(w, 422, "validation_failed", "Invalid field or value", "")
		return false
	}
	return true
}
func Empty(w http.ResponseWriter, r *http.Request) bool {
	if !Guard(w, r) {
		return false
	}
	data, err := io.ReadAll(http.MaxBytesReader(w, r.Body, 16<<10))
	if err != nil {
		var max *http.MaxBytesError
		if errors.As(err, &max) {
			Error(w, 413, "body_too_large", "Request body too large", "")
		} else {
			Error(w, 400, "invalid_request", "Invalid body", "")
		}
		return false
	}
	if len(data) > 0 {
		Error(w, 400, "invalid_request", "Expected an empty body", "")
		return false
	}
	return true
}
