package main

import (
	"crypto/sha256"
	"net/http"
	"strconv"
	"sync"
	"time"
)

// Lab switches: ways to make this service misbehave on purpose, so you can watch
// Kubernetes react. They exist only when LAB_SWITCHES=true; otherwise every /lab path is a 404.
//
//	POST /lab/leak?mb=50   allocate 50 MiB and never let go (a memory leak)
//	POST /lab/free         drop everything leaked so far
//	GET  /lab/burn?ms=25   keep one CPU core busy for 25 ms (an expensive request)
//	GET  /lab/slow?ms=500  wait 500 ms without using CPU (a slow dependency)

const (
	maxLeakMB = 1024
	maxBurnMS = 5000
	maxSlowMS = 30000
)

type labState struct {
	mu     sync.Mutex
	leaked [][]byte
}

// queryInt reads ?name=N and keeps it between 0 and max.
func queryInt(r *http.Request, name string, def, max int) int {
	n, err := strconv.Atoi(r.URL.Query().Get(name))
	if err != nil {
		n = def
	}
	if n < 0 {
		return 0
	}
	if n > max {
		return max
	}
	return n
}

func (l *labState) leak(mb int) int {
	b := make([]byte, mb<<20)
	for i := 0; i < len(b); i += 4096 {
		b[i] = 1 // touch every page: the kernel only charges memory that is really used
	}
	l.mu.Lock()
	defer l.mu.Unlock()
	l.leaked = append(l.leaked, b)
	total := 0
	for _, x := range l.leaked {
		total += len(x)
	}
	return total >> 20
}

func (l *labState) free() {
	l.mu.Lock()
	defer l.mu.Unlock()
	l.leaked = nil
}

// burn keeps one core busy with real work (hashing) for about d.
func burn(d time.Duration) int {
	sum := sha256.Sum256([]byte("orders-api"))
	rounds := 0
	for end := time.Now().Add(d); time.Now().Before(end); rounds++ {
		for i := 0; i < 100; i++ {
			sum = sha256.Sum256(sum[:])
		}
	}
	return rounds * 100
}

func (s *Server) labRoutes(mux *http.ServeMux) {
	post := func(h http.HandlerFunc) http.HandlerFunc {
		return func(w http.ResponseWriter, r *http.Request) {
			if r.Method != http.MethodPost {
				w.Header().Set("Allow", http.MethodPost)
				writeJSON(w, http.StatusMethodNotAllowed, map[string]string{"error": "use POST"})
				return
			}
			h(w, r)
		}
	}
	mux.HandleFunc("/lab/leak", post(func(w http.ResponseWriter, r *http.Request) {
		mb := queryInt(r, "mb", 10, maxLeakMB)
		total := s.lab.leak(mb)
		s.log.Warn("lab: leaked memory on purpose", "mb", mb, "total_mb", total)
		writeJSON(w, http.StatusOK, map[string]any{"leaked_mb": mb, "total_mb": total, "pod": s.hostname})
	}))
	mux.HandleFunc("/lab/free", post(func(w http.ResponseWriter, r *http.Request) {
		s.lab.free()
		writeJSON(w, http.StatusOK, map[string]any{"total_mb": 0, "pod": s.hostname})
	}))
	mux.HandleFunc("/lab/burn", func(w http.ResponseWriter, r *http.Request) {
		s.requests.Add(1)
		ms := queryInt(r, "ms", 25, maxBurnMS)
		writeJSON(w, http.StatusOK, map[string]any{"burned_ms": ms, "hashes": burn(time.Duration(ms) * time.Millisecond), "pod": s.hostname})
	})
	mux.HandleFunc("/lab/slow", func(w http.ResponseWriter, r *http.Request) {
		s.requests.Add(1)
		ms := queryInt(r, "ms", 500, maxSlowMS)
		select {
		case <-time.After(time.Duration(ms) * time.Millisecond):
			writeJSON(w, http.StatusOK, map[string]any{"waited_ms": ms, "pod": s.hostname})
		case <-r.Context().Done(): // the caller gave up, so we stop too
		}
	})
}
