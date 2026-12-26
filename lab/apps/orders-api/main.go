// orders-api: a small, production-shaped Go HTTP service used throughout DevOps Dojo.
// Standard library only. Config comes from env vars (12-factor) and an optional file.
package main

import (
	"context"
	"encoding/json"
	"errors"
	"flag"
	"fmt"
	"log/slog"
	"net/http"
	"os"
	"os/signal"
	"sort"
	"strconv"
	"strings"
	"sync/atomic"
	"syscall"
	"time"
)

var version = "1.0.0" // overridden with -ldflags "-X main.version=..."

// Config is everything the service reads from its environment.
type Config struct {
	Port              int
	Env               string
	LogLevel          string
	LogFormat         string
	Greeting          string
	RequireDBPassword bool
	DBPassword        string
	ConfigPath        string
	StartupDelay      time.Duration
	ShutdownDelay     time.Duration
	LabSwitches       bool
	FileConfig        map[string]string
}

func getenv(k, def string) string {
	if v, ok := os.LookupEnv(k); ok && v != "" {
		return v
	}
	return def
}

// LoadConfig reads configuration from the environment and validates it.
func LoadConfig(env func(string) (string, bool)) (Config, error) {
	get := func(k, def string) string {
		if v, ok := env(k); ok && v != "" {
			return v
		}
		return def
	}
	c := Config{
		Env:        get("APP_ENV", "local"),
		LogLevel:   strings.ToLower(get("LOG_LEVEL", "info")),
		LogFormat:  get("LOG_FORMAT", "json"),
		Greeting:   get("GREETING", "hello"),
		ConfigPath: get("CONFIG_PATH", ""),
		FileConfig: map[string]string{},
	}
	var err error
	if c.Port, err = strconv.Atoi(get("PORT", "8080")); err != nil || c.Port <= 0 || c.Port > 65535 {
		return c, fmt.Errorf("invalid PORT %q", get("PORT", ""))
	}
	c.RequireDBPassword = get("REQUIRE_DB_PASSWORD", "false") == "true"
	c.DBPassword, _ = env("DB_PASSWORD")
	c.LabSwitches = get("LAB_SWITCHES", "false") == "true"
	if c.RequireDBPassword && c.DBPassword == "" {
		return c, errors.New("DB_PASSWORD is required when REQUIRE_DB_PASSWORD=true")
	}
	switch c.LogLevel {
	case "debug", "info", "warn", "error":
	default:
		return c, fmt.Errorf("invalid LOG_LEVEL %q (debug|info|warn|error)", c.LogLevel)
	}
	if c.StartupDelay, err = time.ParseDuration(get("STARTUP_DELAY", "2s")); err != nil {
		return c, fmt.Errorf("invalid STARTUP_DELAY: %w", err)
	}
	if c.ShutdownDelay, err = time.ParseDuration(get("SHUTDOWN_DELAY", "5s")); err != nil {
		return c, fmt.Errorf("invalid SHUTDOWN_DELAY: %w", err)
	}
	if c.ConfigPath != "" {
		b, err := os.ReadFile(c.ConfigPath)
		if err != nil {
			return c, fmt.Errorf("reading CONFIG_PATH: %w", err)
		}
		for _, line := range strings.Split(string(b), "\n") {
			line = strings.TrimSpace(line)
			if line == "" || strings.HasPrefix(line, "#") {
				continue
			}
			if k, v, ok := strings.Cut(line, ":"); ok {
				c.FileConfig[strings.TrimSpace(k)] = strings.Trim(strings.TrimSpace(v), `"`)
			}
		}
	}
	return c, nil
}

// Server holds handlers and readiness state.
type Server struct {
	cfg      Config
	ready    atomic.Bool
	draining atomic.Bool
	requests atomic.Int64
	hostname string
	log      *slog.Logger
	lab      labState
}

func NewServer(cfg Config, log *slog.Logger) *Server {
	h, _ := os.Hostname()
	return &Server{cfg: cfg, hostname: h, log: log}
}

func writeJSON(w http.ResponseWriter, code int, v any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(code)
	_ = json.NewEncoder(w).Encode(v)
}

func (s *Server) Routes() http.Handler {
	mux := http.NewServeMux()
	mux.HandleFunc("/healthz", func(w http.ResponseWriter, r *http.Request) {
		writeJSON(w, http.StatusOK, map[string]string{"status": "ok"})
	})
	mux.HandleFunc("/readyz", func(w http.ResponseWriter, r *http.Request) {
		if s.draining.Load() {
			writeJSON(w, http.StatusServiceUnavailable, map[string]string{"status": "draining"})
			return
		}
		if !s.ready.Load() {
			writeJSON(w, http.StatusServiceUnavailable, map[string]string{"status": "starting"})
			return
		}
		writeJSON(w, http.StatusOK, map[string]string{"status": "ready"})
	})
	mux.HandleFunc("/metrics", func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "text/plain; version=0.0.4")
		fmt.Fprintf(w, "# HELP orders_http_requests_total Requests served.\n# TYPE orders_http_requests_total counter\norders_http_requests_total %d\n", s.requests.Load())
		fmt.Fprintf(w, "# HELP orders_build_info Build information.\n# TYPE orders_build_info gauge\norders_build_info{version=%q,env=%q} 1\n", version, s.cfg.Env)
	})
	mux.HandleFunc("/config", func(w http.ResponseWriter, r *http.Request) {
		writeJSON(w, http.StatusOK, map[string]any{
			"env": s.cfg.Env, "log_level": s.cfg.LogLevel, "greeting": s.cfg.Greeting,
			"db_password_set": s.cfg.DBPassword != "", "file_config": s.cfg.FileConfig,
		})
	})
	if s.cfg.LabSwitches {
		s.labRoutes(mux)
	}
	mux.HandleFunc("/", func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path != "/" && !strings.HasPrefix(r.URL.Path, "/orders") {
			writeJSON(w, http.StatusNotFound, map[string]string{"error": "not found"})
			return
		}
		s.requests.Add(1)
		writeJSON(w, http.StatusOK, map[string]any{
			"service": "orders-api", "version": version, "env": s.cfg.Env,
			"pod": s.hostname, "greeting": s.cfg.Greeting, "path": r.URL.Path,
		})
	})
	return s.logRequests(mux)
}

func (s *Server) logRequests(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		start := time.Now()
		next.ServeHTTP(w, r)
		if r.URL.Path != "/healthz" && r.URL.Path != "/readyz" {
			s.log.Debug("request", "method", r.Method, "path", r.URL.Path, "took", time.Since(start).String())
		}
	})
}

func newLogger(cfg Config) *slog.Logger {
	lvl := map[string]slog.Level{"debug": slog.LevelDebug, "info": slog.LevelInfo, "warn": slog.LevelWarn, "error": slog.LevelError}[cfg.LogLevel]
	opts := &slog.HandlerOptions{Level: lvl}
	if cfg.LogFormat == "text" {
		return slog.New(slog.NewTextHandler(os.Stdout, opts))
	}
	return slog.New(slog.NewJSONHandler(os.Stdout, opts))
}

func printEnv() {
	var keys []string
	for _, kv := range os.Environ() {
		k, v, _ := strings.Cut(kv, "=")
		if strings.Contains(strings.ToUpper(k), "PASSWORD") || strings.Contains(strings.ToUpper(k), "SECRET") || strings.Contains(strings.ToUpper(k), "TOKEN") {
			v = "<redacted>"
		}
		keys = append(keys, k+"="+v)
	}
	sort.Strings(keys)
	fmt.Println(strings.Join(keys, "\n"))
}

func main() {
	if len(os.Args) > 1 && os.Args[1] == "load" {
		os.Exit(runLoad(os.Args[2:], os.Stdout))
	}
	showEnv := flag.Bool("print-env", false, "print the environment (secrets redacted) and exit")
	showVersion := flag.Bool("version", false, "print version and exit")
	flag.Parse()
	if *showEnv {
		printEnv()
		return
	}
	if *showVersion {
		fmt.Println(version)
		return
	}

	cfg, err := LoadConfig(os.LookupEnv)
	if err != nil {
		slog.New(slog.NewJSONHandler(os.Stderr, nil)).Error("fatal: " + err.Error())
		os.Exit(1)
	}
	log := newLogger(cfg)
	s := NewServer(cfg, log)
	srv := &http.Server{Addr: fmt.Sprintf(":%d", cfg.Port), Handler: s.Routes(), ReadHeaderTimeout: 5 * time.Second}

	go func() {
		time.Sleep(cfg.StartupDelay) // simulate warm-up (caches, connections)
		s.ready.Store(true)
		log.Info("ready", "port", cfg.Port, "env", cfg.Env, "version", version)
	}()

	ctx, stop := signal.NotifyContext(context.Background(), syscall.SIGTERM, syscall.SIGINT)
	defer stop()
	go func() {
		<-ctx.Done()
		// 1) fail readiness so endpoints controllers remove us, 2) wait for that to propagate, 3) drain.
		s.draining.Store(true)
		log.Info("shutting down", "drain", cfg.ShutdownDelay.String())
		time.Sleep(cfg.ShutdownDelay)
		sctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
		defer cancel()
		_ = srv.Shutdown(sctx)
	}()

	log.Info("starting", "port", cfg.Port, "version", version)
	if err := srv.ListenAndServe(); err != nil && !errors.Is(err, http.ErrServerClosed) {
		log.Error("server error", "err", err)
		os.Exit(1)
	}
}
