package httpx

import (
	"net/http/httptest"
	"strings"
	"testing"
)

func TestBodyGuards(t *testing.T) {
	cases := []struct {
		name, body, media, site string
		status                  int
	}{
		{"valid", `{"name":"ok"}`, "application/json", "", 200},
		{"streamed oversized", strings.Repeat("x", 16385), "application/json", "", 413},
		{"unknown", `{"extra":1}`, "application/json", "", 422},
		{"null", `{"name":null}`, "application/json", "", 422},
		{"trailing", `{"name":"ok"} {}`, "application/json", "", 400},
		{"wrong media", `{"name":"ok"}`, "text/plain", "", 415},
		{"cross site", `{"name":"ok"}`, "application/json", "cross-site", 403},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			req := httptest.NewRequest("POST", "/", strings.NewReader(tc.body))
			req.ContentLength = -1
			req.Header.Set("Content-Type", tc.media)
			if tc.site != "" {
				req.Header.Set("Sec-Fetch-Site", tc.site)
			}
			w := httptest.NewRecorder()
			var body struct {
				Name string `json:"name"`
			}
			ok := Body(w, req, &body)
			if w.Code != tc.status || ok != (tc.status == 200) {
				t.Fatalf("status=%d ok=%v", w.Code, ok)
			}
		})
	}
}
