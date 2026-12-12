package monitor

import (
	"crypto/sha256"
	"crypto/subtle"
	"strings"
)

func AuthorizedTick(header, secret string) bool {
	if secret == "" {
		return false
	}
	scheme, token, ok := strings.Cut(header, " ")
	if !ok || scheme != "Bearer" || token == "" {
		return false
	}
	expected := sha256.Sum256([]byte(secret))
	actual := sha256.Sum256([]byte(token))
	return subtle.ConstantTimeCompare(expected[:], actual[:]) == 1
}
