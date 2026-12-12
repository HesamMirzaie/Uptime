package monitor

import "testing"

func TestAuthorizedTick(t *testing.T) {
	for _, tc := range []struct {
		header, secret string
		want           bool
	}{
		{"Bearer secret", "secret", true},
		{"Bearer wrong", "secret", false},
		{"Bearer secret", "", false},
		{"", "secret", false},
		{"Basic secret", "secret", false},
		{"Bearer ", "secret", false},
	} {
		if got := AuthorizedTick(tc.header, tc.secret); got != tc.want {
			t.Fatalf("header=%q got=%v", tc.header, got)
		}
	}
}
