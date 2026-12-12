package checker

import (
	"context"
	"encoding/binary"
	"errors"
	"fmt"
	"net"
	"net/http"
	"net/http/httptest"
	"net/netip"
	"strings"
	"sync/atomic"
	"testing"
	"time"

	"uptimehq.local/app/internal/monitor"
)

func TestAddressPolicy(t *testing.T) {
	cases := []struct {
		ip      string
		allowed bool
	}{
		{"8.8.8.8", true}, {"1.1.1.1", true}, {"2001:4860:4860::8888", true}, {"2606:4700:4700::1111", true},
		{"0.1.2.3", false}, {"127.0.0.1", false}, {"10.0.0.1", false}, {"172.16.0.1", false},
		{"192.168.1.1", false}, {"169.254.169.254", false}, {"100.64.0.1", false}, {"100.127.255.255", false},
		{"192.0.0.1", false}, {"192.0.2.1", false}, {"198.18.0.1", false}, {"198.19.255.255", false},
		{"198.51.100.1", false}, {"203.0.113.1", false}, {"224.0.0.1", false}, {"240.0.0.1", false}, {"255.255.255.255", false},
		{"::", false}, {"::1", false}, {"fc00::1", false}, {"fe80::1", false}, {"ff02::1", false},
		{"100::1", false}, {"4000::1", false}, {"2001::1", false}, {"2001:db8::1", false}, {"2002::1", false},
		{"::ffff:127.0.0.1", false}, {"::ffff:10.1.2.3", false}, {"::ffff:8.8.8.8", true},
		{"fe80::1%3", false},
	}
	for _, tc := range cases {
		t.Run(tc.ip, func(t *testing.T) {
			if got := allowedIP(netip.MustParseAddr(tc.ip), false); got != tc.allowed {
				t.Fatalf("allowed=%v, want %v", got, tc.allowed)
			}
		})
	}
	if allowedIP(netip.Addr{}, true) {
		t.Fatal("invalid address accepted")
	}
	for _, ip := range []string{"127.0.0.1", "::1", "::ffff:127.0.0.1"} {
		if !allowedIP(netip.MustParseAddr(ip), true) {
			t.Fatalf("loopback rejected: %s", ip)
		}
	}
	for _, ip := range []string{"10.0.0.1", "169.254.169.254", "fc00::1", "2001:db8::1"} {
		if allowedIP(netip.MustParseAddr(ip), true) {
			t.Fatalf("development allowed %s", ip)
		}
	}
}

func testMonitor(target string) monitor.Monitor {
	return monitor.Monitor{URL: target, Method: "GET", Timeout: 1, Expected: 200}
}

func TestLoopbackFlagsAndDNS(t *testing.T) {
	var hits atomic.Int32
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) { hits.Add(1); w.WriteHeader(200) }))
	defer server.Close()
	for _, tc := range []struct {
		env, flag string
		allowed   bool
	}{
		{"production", "1", false}, {"development", "", false}, {"", "1", false}, {"development", "1", true},
	} {
		t.Setenv("APP_ENV", tc.env)
		t.Setenv("UPTIMEHQ_ALLOW_LOOPBACK", tc.flag)
		before := hits.Load()
		// localhost exercises resolution before net.Dialer.Control sees the actual IP.
		target := strings.Replace(server.URL, "127.0.0.1", "localhost", 1)
		result, err := Check(context.Background(), testMonitor(target))
		if err != nil {
			t.Fatal(err)
		}
		if tc.allowed && (!result.OK || hits.Load() != before+1) {
			t.Fatalf("allowed result=%+v hits=%d", result, hits.Load())
		}
		if !tc.allowed && (result.ErrorCode != "blocked_target" || hits.Load() != before) {
			t.Fatalf("blocked result=%+v hits=%d", result, hits.Load())
		}
	}
}

func TestRedirectProxyMethodAndStatus(t *testing.T) {
	t.Setenv("APP_ENV", "development")
	t.Setenv("UPTIMEHQ_ALLOW_LOOPBACK", "1")
	var redirected atomic.Int32
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path == "/redirected" {
			redirected.Add(1)
			w.WriteHeader(200)
			return
		}
		if r.Method == "HEAD" {
			w.WriteHeader(204)
			return
		}
		w.Header().Set("Location", "/redirected")
		w.WriteHeader(302)
	}))
	defer server.Close()
	t.Setenv("HTTP_PROXY", "http://127.0.0.1:1")
	t.Setenv("NO_PROXY", "")
	m := testMonitor(server.URL)
	m.Expected = 302
	result, err := Check(context.Background(), m)
	if err != nil || !result.OK || result.StatusCode == nil || *result.StatusCode != 302 || redirected.Load() != 0 {
		t.Fatalf("redirect result=%+v err=%v", result, err)
	}
	m.Method = "HEAD"
	m.Expected = 200
	result, err = Check(context.Background(), m)
	if err != nil || result.OK || result.StatusCode == nil || *result.StatusCode != 204 || result.ErrorCode != "unexpected_status" {
		t.Fatalf("HEAD result=%+v err=%v", result, err)
	}
}

func TestTimeoutCancellationAndHeaders(t *testing.T) {
	t.Setenv("APP_ENV", "development")
	t.Setenv("UPTIMEHQ_ALLOW_LOOPBACK", "1")
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path == "/headers" {
			w.Header().Set("X-Large", strings.Repeat("a", maxResponseHeaders+1))
			w.WriteHeader(200)
			return
		}
		<-r.Context().Done()
	}))
	defer server.Close()
	result, err := Check(context.Background(), testMonitor(server.URL))
	if err != nil || result.ErrorCode != "timeout" || result.StatusCode != nil {
		t.Fatalf("timeout result=%+v err=%v", result, err)
	}
	ctx, cancel := context.WithCancel(context.Background())
	cancel()
	if _, err := Check(ctx, testMonitor(server.URL)); !errors.Is(err, context.Canceled) {
		t.Fatalf("cancel err=%v", err)
	}
	ctx, cancel = context.WithTimeout(context.Background(), 50*time.Millisecond)
	defer cancel()
	if _, err := Check(ctx, testMonitor(server.URL)); !errors.Is(err, context.DeadlineExceeded) {
		t.Fatalf("interruption err=%v", err)
	}
	result, err = Check(context.Background(), testMonitor(server.URL+"/headers"))
	if err != nil || result.OK || result.ErrorCode != "network_error" {
		t.Fatalf("headers result=%+v err=%v", result, err)
	}
}

func TestTLSFailureAndRefusedConnection(t *testing.T) {
	t.Setenv("APP_ENV", "development")
	t.Setenv("UPTIMEHQ_ALLOW_LOOPBACK", "1")
	server := httptest.NewTLSServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) { w.WriteHeader(200) }))
	defer server.Close()
	result, err := Check(context.Background(), testMonitor(server.URL))
	if err != nil || result.ErrorCode != "tls_error" {
		t.Fatalf("TLS result=%+v err=%v", result, err)
	}
	listener, err := net.Listen("tcp4", "127.0.0.1:0")
	if err != nil {
		t.Fatal(err)
	}
	addr := listener.Addr().String()
	listener.Close()
	result, err = Check(context.Background(), testMonitor(fmt.Sprintf("http://%s", addr)))
	if err != nil || result.ErrorCode != "connect_error" {
		t.Fatalf("connect result=%+v err=%v", result, err)
	}
}

func TestInvalidTargetsNeverDial(t *testing.T) {
	for _, raw := range []string{"file:///etc/passwd", "http://user:pass@example.com", "/relative", "http://169.254.169.254/"} {
		t.Run(raw, func(t *testing.T) {
			t.Setenv("APP_ENV", "development")
			t.Setenv("UPTIMEHQ_ALLOW_LOOPBACK", "1")
			result, err := Check(context.Background(), testMonitor(raw))
			if err != nil || result.OK {
				t.Fatalf("result=%+v err=%v", result, err)
			}
			if raw == "http://169.254.169.254/" && result.ErrorCode != "blocked_target" {
				t.Fatalf("result=%+v", result)
			}
		})
	}
}

func TestResolvedDestinationAndProxy(t *testing.T) {
	t.Setenv("APP_ENV", "production")
	t.Setenv("UPTIMEHQ_ALLOW_LOOPBACK", "1")
	var targetHits, proxyHits atomic.Int32
	target := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) { targetHits.Add(1) }))
	defer target.Close()
	proxy := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) { proxyHits.Add(1) }))
	defer proxy.Close()
	t.Setenv("HTTP_PROXY", proxy.URL)
	t.Setenv("NO_PROXY", "")
	dns, err := net.ListenPacket("udp4", "127.0.0.1:0")
	if err != nil {
		t.Fatal(err)
	}
	defer dns.Close()
	go func() {
		buf := make([]byte, 1500)
		for {
			n, client, err := dns.ReadFrom(buf)
			if err != nil {
				return
			}
			if n < 17 {
				continue
			}
			end := 12
			for end < n && buf[end] != 0 {
				end += int(buf[end]) + 1
			}
			if end+5 > n {
				continue
			}
			end += 5
			answer := append([]byte(nil), buf[:end]...)
			binary.BigEndian.PutUint16(answer[2:4], 0x8180)
			if strings.Contains(string(buf[12:end]), "missing") {
				binary.BigEndian.PutUint16(answer[2:4], 0x8183)
				dns.WriteTo(answer, client)
				continue
			}
			qtype := binary.BigEndian.Uint16(buf[end-4 : end-2])
			if qtype == 1 {
				binary.BigEndian.PutUint16(answer[6:8], 1)
				answer = append(answer, 0xc0, 0x0c, 0, 1, 0, 1, 0, 0, 0, 1, 0, 4, 127, 0, 0, 1)
			}
			dns.WriteTo(answer, client)
		}
	}()
	resolver := &net.Resolver{PreferGo: true, Dial: func(ctx context.Context, network, address string) (net.Conn, error) {
		return (&net.Dialer{}).DialContext(ctx, "udp", dns.LocalAddr().String())
	}}
	_, port, err := net.SplitHostPort(target.Listener.Addr().String())
	if err != nil {
		t.Fatal(err)
	}
	m := testMonitor("http://rebinding.test:" + port)
	m.Timeout = 5
	result, err := check(context.Background(), m, resolver)
	if err != nil || result.ErrorCode != "blocked_target" || targetHits.Load() != 0 || proxyHits.Load() != 0 {
		t.Fatalf("blocked DNS result=%+v err=%v target=%d proxy=%d", result, err, targetHits.Load(), proxyHits.Load())
	}
	t.Setenv("APP_ENV", "development")
	result, err = check(context.Background(), m, resolver)
	if err != nil || !result.OK || targetHits.Load() != 1 || proxyHits.Load() != 0 {
		t.Fatalf("development DNS result=%+v err=%v target=%d proxy=%d", result, err, targetHits.Load(), proxyHits.Load())
	}
	m.URL = "http://missing.test:" + port
	result, err = check(context.Background(), m, resolver)
	if err != nil || result.ErrorCode != "dns_error" || targetHits.Load() != 1 {
		t.Fatalf("DNS failure result=%+v err=%v target=%d", result, err, targetHits.Load())
	}
}

func TestResponseBodyIsNotRead(t *testing.T) {
	t.Setenv("APP_ENV", "development")
	t.Setenv("UPTIMEHQ_ALLOW_LOOPBACK", "1")
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Length", "1000000")
		w.WriteHeader(200)
		w.(http.Flusher).Flush()
		<-r.Context().Done()
	}))
	defer server.Close()
	m := testMonitor(server.URL)
	m.Timeout = 2
	start := time.Now()
	result, err := Check(context.Background(), m)
	if err != nil || !result.OK || time.Since(start) >= time.Second {
		t.Fatalf("result=%+v err=%v elapsed=%v", result, err, time.Since(start))
	}
}
