package monitor

import "testing"

func TestValidation(t *testing.T) {
	valid := Monitor{Name: "Example", URL: "https://example.com", Method: "GET", Interval: 60, Timeout: 10, Expected: 200, FailureThreshold: 2, RecoveryThreshold: 1}
	cases := []struct {
		name   string
		change func(*Monitor)
		field  string
	}{
		{"valid", func(*Monitor) {}, ""},
		{"empty name", func(m *Monitor) { m.Name = "" }, "name"},
		{"userinfo", func(m *Monitor) { m.URL = "https://user:pass@example.com" }, "url"},
		{"relative", func(m *Monitor) { m.URL = "/path" }, "url"},
		{"scheme", func(m *Monitor) { m.URL = "ftp://example.com" }, "url"},
		{"method", func(m *Monitor) { m.Method = "POST" }, "method"},
		{"interval", func(m *Monitor) { m.Interval = 61 }, "interval_s"},
		{"timeout", func(m *Monitor) { m.Timeout = 31 }, "timeout_s"},
		{"status", func(m *Monitor) { m.Expected = 99 }, "expected_status"},
		{"failure", func(m *Monitor) { m.FailureThreshold = 0 }, "failure_threshold"},
		{"recovery", func(m *Monitor) { m.RecoveryThreshold = 6 }, "recovery_threshold"},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			m := valid
			tc.change(&m)
			field, err := m.Validate()
			if field != tc.field || (err != nil) != (tc.field != "") {
				t.Fatalf("field=%q err=%v", field, err)
			}
		})
	}
}
