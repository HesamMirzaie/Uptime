// Package checker performs bounded HTTP checks with destination filtering.
package checker

import (
	"context"
	"crypto/tls"
	"errors"
	"net"
	"net/http"
	"net/http/httptrace"
	"net/netip"
	"net/url"
	"os"
	"sync/atomic"
	"syscall"
	"time"

	"uptimehq.local/app/internal/monitor"
)

const maxResponseHeaders = 64 << 10

var blockedTarget = errors.New("blocked target")

var deniedPrefixes = []netip.Prefix{
	netip.MustParsePrefix("0.0.0.0/8"),
	netip.MustParsePrefix("100.64.0.0/10"),
	netip.MustParsePrefix("192.0.0.0/24"),
	netip.MustParsePrefix("192.0.2.0/24"),
	netip.MustParsePrefix("198.18.0.0/15"),
	netip.MustParsePrefix("198.51.100.0/24"),
	netip.MustParsePrefix("203.0.113.0/24"),
	netip.MustParsePrefix("240.0.0.0/4"),
	netip.MustParsePrefix("2001::/32"),
	netip.MustParsePrefix("2001:db8::/32"),
	netip.MustParsePrefix("2002::/16"),
}

var publicIPv6 = netip.MustParsePrefix("2000::/3")

// Result describes a completed check. A nil status indicates no HTTP response.
type Result struct {
	OK         bool
	StatusCode *int
	LatencyMS  int64
	ErrorCode  string
	CheckedAt  int64
}

func allowedIP(ip netip.Addr, allowLoopback bool) bool {
	if !ip.IsValid() || ip.Zone() != "" {
		return false
	}
	ip = ip.Unmap()
	if ip.IsLoopback() {
		return allowLoopback
	}
	if !ip.IsGlobalUnicast() || ip.IsPrivate() || ip.IsLinkLocalUnicast() {
		return false
	}
	if ip.Is6() && !publicIPv6.Contains(ip) {
		return false
	}
	for _, prefix := range deniedPrefixes {
		if prefix.Contains(ip) {
			return false
		}
	}
	return true
}

// Check returns a result for a completed check. A canceled parent context
// returns an error instead, so callers can discard interrupted work.
func Check(ctx context.Context, m monitor.Monitor) (Result, error) {
	return check(ctx, m, nil)
}

func check(ctx context.Context, m monitor.Monitor, resolver *net.Resolver) (Result, error) {
	started := time.Now()
	result := Result{}
	finish := func() {
		result.LatencyMS = time.Since(started).Milliseconds()
		result.CheckedAt = time.Now().UTC().UnixMilli()
	}
	if err := ctx.Err(); err != nil {
		return result, err
	}
	if m.Timeout < 1 || m.Timeout > 30 {
		result.ErrorCode = "network_error"
		finish()
		return result, nil
	}
	checkCtx, cancel := context.WithTimeout(ctx, time.Duration(m.Timeout)*time.Second)
	defer cancel()
	u, err := url.Parse(m.URL)
	if err != nil || u == nil || (u.Scheme != "http" && u.Scheme != "https") || u.Hostname() == "" || u.User != nil || (m.Method != "GET" && m.Method != "HEAD") {
		result.ErrorCode = "network_error"
		finish()
		return result, nil
	}

	allowLoopback := os.Getenv("APP_ENV") == "development" && os.Getenv("UPTIMEHQ_ALLOW_LOOPBACK") == "1"
	var blocked atomic.Bool
	var tlsFailed atomic.Bool
	dialer := &net.Dialer{
		Resolver: resolver,
		Control: func(network, address string, conn syscall.RawConn) error {
			host, _, err := net.SplitHostPort(address)
			if err != nil {
				blocked.Store(true)
				return blockedTarget
			}
			ip, err := netip.ParseAddr(host)
			if err != nil || !allowedIP(ip, allowLoopback) {
				blocked.Store(true)
				return blockedTarget
			}
			return nil
		},
	}
	transport := &http.Transport{
		Proxy:                  nil,
		DialContext:            dialer.DialContext,
		DisableKeepAlives:      true,
		MaxResponseHeaderBytes: maxResponseHeaders,
	}
	protocols := new(http.Protocols)
	protocols.SetHTTP1(true)
	transport.Protocols = protocols
	defer transport.CloseIdleConnections()
	trace := &httptrace.ClientTrace{TLSHandshakeDone: func(_ tls.ConnectionState, err error) {
		if err != nil {
			tlsFailed.Store(true)
		}
	}}
	checkCtx = httptrace.WithClientTrace(checkCtx, trace)
	req, err := http.NewRequestWithContext(checkCtx, m.Method, u.String(), nil)
	if err != nil {
		result.ErrorCode = "network_error"
		finish()
		return result, nil
	}
	response, err := transport.RoundTrip(req)
	if err != nil {
		if ctx.Err() != nil {
			return Result{}, ctx.Err()
		}
		switch {
		case errors.Is(checkCtx.Err(), context.DeadlineExceeded):
			result.ErrorCode = "timeout"
		case blocked.Load():
			result.ErrorCode = "blocked_target"
		case tlsFailed.Load():
			result.ErrorCode = "tls_error"
		default:
			var dnsErr *net.DNSError
			var opErr *net.OpError
			var netErr net.Error
			switch {
			case errors.As(err, &netErr) && netErr.Timeout():
				result.ErrorCode = "timeout"
			case errors.As(err, &dnsErr):
				result.ErrorCode = "dns_error"
			case errors.As(err, &opErr) && opErr.Op == "dial":
				result.ErrorCode = "connect_error"
			default:
				result.ErrorCode = "network_error"
			}
		}
		finish()
		return result, nil
	}
	defer response.Body.Close()
	if ctx.Err() != nil {
		return Result{}, ctx.Err()
	}
	status := response.StatusCode
	result.StatusCode = &status
	result.OK = status == m.Expected
	if !result.OK {
		result.ErrorCode = "unexpected_status"
	}
	finish()
	return result, nil
}
