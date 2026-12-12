package main

import (
	"encoding/json"
	"io"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func envFrom(m map[string]string) func(string) (string, bool) {
	return func(k string) (string, bool) { v, ok := m[k]; return v, ok }
}

func newTestServer(t *testing.T, env map[string]string) *Server {
	t.Helper()
	cfg, err := LoadConfig(envFrom(env))
	if err != nil {
		t.Fatalf("LoadConfig: %v", err)
	}
	return NewServer(cfg, slog.New(slog.NewTextHandler(io.Discard, nil)))
}

func get(t *testing.T, h http.Handler, path string) (int, map[string]any) {
	t.Helper()
	rr := httptest.NewRecorder()
	h.ServeHTTP(rr, httptest.NewRequest(http.MethodGet, path, nil))
	var body map[string]any
	_ = json.Unmarshal(rr.Body.Bytes(), &body)
	return rr.Code, body
}

func TestDefaults(t *testing.T) {
	cfg, err := LoadConfig(envFrom(nil))
	if err != nil {
		t.Fatal(err)
	}
	if cfg.Port != 8080 || cfg.LogLevel != "info" || cfg.Env != "local" {
		t.Fatalf("unexpected defaults: %+v", cfg)
	}
}

func TestRequiredPassword(t *testing.T) {
	if _, err := LoadConfig(envFrom(map[string]string{"REQUIRE_DB_PASSWORD": "true"})); err == nil || !strings.Contains(err.Error(), "DB_PASSWORD is required") {
		t.Fatalf("expected required-password error, got %v", err)
	}
	if _, err := LoadConfig(envFrom(map[string]string{"REQUIRE_DB_PASSWORD": "true", "DB_PASSWORD": "x"})); err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
}

func TestInvalidValues(t *testing.T) {
	for _, env := range []map[string]string{{"PORT": "eighty"}, {"PORT": "70000"}, {"LOG_LEVEL": "loud"}, {"STARTUP_DELAY": "soon"}} {
		if _, err := LoadConfig(envFrom(env)); err == nil {
			t.Errorf("expected error for %v", env)
		}
	}
}

func TestConfigFile(t *testing.T) {
	p := filepath.Join(t.TempDir(), "config.yaml")
	if err := os.WriteFile(p, []byte("# comment\nfeature: fast-checkout\ncurrency: \"USD\"\n"), 0o600); err != nil {
		t.Fatal(err)
	}
	cfg, err := LoadConfig(envFrom(map[string]string{"CONFIG_PATH": p}))
	if err != nil {
		t.Fatal(err)
	}
	if cfg.FileConfig["feature"] != "fast-checkout" || cfg.FileConfig["currency"] != "USD" {
		t.Fatalf("file config = %v", cfg.FileConfig)
	}
	if _, err := LoadConfig(envFrom(map[string]string{"CONFIG_PATH": "/nope"})); err == nil {
		t.Fatal("expected error for missing config file")
	}
}

func TestHealthAndReadiness(t *testing.T) {
	s := newTestServer(t, nil)
	h := s.Routes()
	if code, _ := get(t, h, "/healthz"); code != 200 {
		t.Fatalf("healthz = %d", code)
	}
	if code, body := get(t, h, "/readyz"); code != 503 || body["status"] != "starting" {
		t.Fatalf("readyz before ready = %d %v", code, body)
	}
	s.ready.Store(true)
	if code, _ := get(t, h, "/readyz"); code != 200 {
		t.Fatalf("readyz when ready = %d", code)
	}
	s.draining.Store(true)
	if code, body := get(t, h, "/readyz"); code != 503 || body["status"] != "draining" {
		t.Fatalf("readyz while draining = %d %v", code, body)
	}
	if code, _ := get(t, h, "/healthz"); code != 200 {
		t.Fatal("liveness must stay green while draining")
	}
}

func TestRootAndOrders(t *testing.T) {
	s := newTestServer(t, map[string]string{"APP_ENV": "test", "GREETING": "hi"})
	h := s.Routes()
	code, body := get(t, h, "/")
	if code != 200 || body["service"] != "orders-api" || body["env"] != "test" || body["greeting"] != "hi" {
		t.Fatalf("/ = %d %v", code, body)
	}
	if code, body := get(t, h, "/orders/42"); code != 200 || body["path"] != "/orders/42" {
		t.Fatalf("/orders/42 = %d %v", code, body)
	}
	if code, _ := get(t, h, "/health"); code != 404 {
		t.Fatalf("unknown path should 404, got %d", code)
	}
}

func TestConfigEndpointHidesSecret(t *testing.T) {
	s := newTestServer(t, map[string]string{"DB_PASSWORD": "hunter2"})
	rr := httptest.NewRecorder()
	s.Routes().ServeHTTP(rr, httptest.NewRequest(http.MethodGet, "/config", nil))
	if strings.Contains(rr.Body.String(), "hunter2") {
		t.Fatal("secret leaked in /config")
	}
	if !strings.Contains(rr.Body.String(), `"db_password_set":true`) {
		t.Fatalf("expected db_password_set true: %s", rr.Body.String())
	}
}

func TestMetrics(t *testing.T) {
	s := newTestServer(t, nil)
	h := s.Routes()
	get(t, h, "/")
	get(t, h, "/orders")
	rr := httptest.NewRecorder()
	h.ServeHTTP(rr, httptest.NewRequest(http.MethodGet, "/metrics", nil))
	if !strings.Contains(rr.Body.String(), "orders_http_requests_total 2") {
		t.Fatalf("metrics: %s", rr.Body.String())
	}
}
