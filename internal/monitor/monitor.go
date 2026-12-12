package monitor

import (
	"crypto/rand"
	"encoding/hex"
	"errors"
	"net/url"
	"strings"
	"unicode/utf8"
)

type Monitor struct {
	ID                string `json:"id"`
	Name              string `json:"name"`
	URL               string `json:"url"`
	Method            string `json:"method"`
	Interval          int    `json:"interval_s"`
	Timeout           int    `json:"timeout_s"`
	Expected          int    `json:"expected_status"`
	FailureThreshold  int    `json:"failure_threshold"`
	RecoveryThreshold int    `json:"recovery_threshold"`
	Paused            bool   `json:"paused"`
	State             string `json:"state"`
	Failures          int    `json:"failures"`
	Successes         int    `json:"successes"`
	NextCheck         int64  `json:"next_check_at"`
	Created           int64  `json:"created_at"`
	Updated           int64  `json:"updated_at"`
}

type Input struct {
	Name              *string `json:"name"`
	URL               *string `json:"url"`
	Method            *string `json:"method"`
	Interval          *int    `json:"interval_s"`
	Timeout           *int    `json:"timeout_s"`
	Expected          *int    `json:"expected_status"`
	FailureThreshold  *int    `json:"failure_threshold"`
	RecoveryThreshold *int    `json:"recovery_threshold"`
	Paused            *bool   `json:"paused"`
}

func NewID() (string, error) {
	b := make([]byte, 16)
	if _, err := rand.Read(b); err != nil {
		return "", err
	}
	b[6] = (b[6] & 15) | 64
	b[8] = (b[8] & 63) | 128
	s := hex.EncodeToString(b)
	return s[:8] + "-" + s[8:12] + "-" + s[12:16] + "-" + s[16:20] + "-" + s[20:], nil
}

func ValidID(id string) bool {
	if len(id) != 36 || id[8] != '-' || id[13] != '-' || id[18] != '-' || id[23] != '-' {
		return false
	}
	_, err := hex.DecodeString(strings.ReplaceAll(id, "-", ""))
	return err == nil
}

func (m *Monitor) Apply(in Input) {
	if in.Name != nil {
		m.Name = strings.TrimSpace(*in.Name)
	}
	if in.URL != nil {
		m.URL = *in.URL
	}
	if in.Method != nil {
		m.Method = *in.Method
	}
	if in.Interval != nil {
		m.Interval = *in.Interval
	}
	if in.Timeout != nil {
		m.Timeout = *in.Timeout
	}
	if in.Expected != nil {
		m.Expected = *in.Expected
	}
	if in.FailureThreshold != nil {
		m.FailureThreshold = *in.FailureThreshold
	}
	if in.RecoveryThreshold != nil {
		m.RecoveryThreshold = *in.RecoveryThreshold
	}
	if in.Paused != nil {
		m.Paused = *in.Paused
	}
}

func (m Monitor) Validate() (string, error) {
	if n := utf8.RuneCountInString(m.Name); n < 1 || n > 100 {
		return "name", errors.New("Name must contain 1 to 100 characters")
	}
	u, err := url.Parse(m.URL)
	if err != nil || u == nil || (u.Scheme != "http" && u.Scheme != "https") || u.Hostname() == "" || u.User != nil {
		return "url", errors.New("Enter an absolute HTTP or HTTPS URL without user information")
	}
	if m.Method != "GET" && m.Method != "HEAD" {
		return "method", errors.New("Method must be GET or HEAD")
	}
	if m.Interval != 60 && m.Interval != 300 && m.Interval != 900 {
		return "interval_s", errors.New("Invalid interval")
	}
	if m.Timeout < 1 || m.Timeout > 30 {
		return "timeout_s", errors.New("Timeout must be between 1 and 30")
	}
	if m.Expected < 100 || m.Expected > 599 {
		return "expected_status", errors.New("Status must be between 100 and 599")
	}
	if m.FailureThreshold < 1 || m.FailureThreshold > 5 {
		return "failure_threshold", errors.New("Threshold must be between 1 and 5")
	}
	if m.RecoveryThreshold < 1 || m.RecoveryThreshold > 5 {
		return "recovery_threshold", errors.New("Threshold must be between 1 and 5")
	}
	return "", nil
}
