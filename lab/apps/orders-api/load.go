package main

import (
	"bytes"
	"context"
	"errors"
	"flag"
	"fmt"
	"io"
	"net/http"
	"os"
	"os/signal"
	"sort"
	"sync"
	"syscall"
	"time"
)

// `orders-api load` is a small load generator, so the labs need no extra image:
//
//	orders-api load -url http://orders-api/lab/burn?ms=25 -rps 40 -duration 60s
//
// It sends at a FIXED rate, like real users do. Users don't slow down because your
// service is slow. When -c requests are already waiting, new ones are counted as "dropped".

type loadStats struct {
	mu                                                 sync.Mutex
	ok, limited, clientErr, serverErr, failed, dropped int
	took                                               []time.Duration
}

func (s *loadStats) record(code int, err error, d time.Duration) {
	s.mu.Lock()
	defer s.mu.Unlock()
	switch {
	case err != nil:
		s.failed++
		return
	case code == http.StatusTooManyRequests:
		s.limited++
	case code >= 500:
		s.serverErr++
	case code >= 400:
		s.clientErr++
	default:
		s.ok++
		s.took = append(s.took, d)
	}
}

// percentile returns the p-th percentile (0-100) of the durations.
func percentile(d []time.Duration, p int) time.Duration {
	if len(d) == 0 {
		return 0
	}
	c := append([]time.Duration(nil), d...)
	sort.Slice(c, func(i, j int) bool { return c[i] < c[j] })
	return c[(len(c)-1)*p/100]
}

func (s *loadStats) line(label string) string {
	s.mu.Lock()
	defer s.mu.Unlock()
	return fmt.Sprintf("%-6s ok=%-6d 429=%-6d 4xx=%-4d 5xx=%-4d failed=%-5d dropped=%-5d p50=%-8s p99=%s",
		label, s.ok, s.limited, s.clientErr, s.serverErr, s.failed, s.dropped,
		percentile(s.took, 50).Round(time.Millisecond), percentile(s.took, 99).Round(time.Millisecond))
}

func runLoad(args []string, out io.Writer) int {
	fs := flag.NewFlagSet("load", flag.ContinueOnError)
	url := fs.String("url", "", "address to call (required)")
	method := fs.String("method", http.MethodGet, "HTTP method")
	bodyBytes := fs.Int("body-bytes", 0, "size of the request body to send")
	rps := fs.Int("rps", 10, "requests per second")
	inflight := fs.Int("c", 50, "most requests waiting at the same time")
	duration := fs.Duration("duration", 30*time.Second, "how long to run")
	timeout := fs.Duration("timeout", 30*time.Second, "give up on a request after this long")
	if err := fs.Parse(args); err != nil {
		return 2
	}
	if *url == "" || *rps < 1 || *inflight < 1 {
		fmt.Fprintln(out, "load: need -url, and -rps and -c of at least 1")
		return 2
	}
	ctx, stop := signal.NotifyContext(context.Background(), syscall.SIGTERM, syscall.SIGINT)
	defer stop()
	ctx, cancel := context.WithTimeout(ctx, *duration)
	defer cancel()

	client := &http.Client{Timeout: *timeout, Transport: &http.Transport{MaxIdleConnsPerHost: *inflight}}
	body := bytes.Repeat([]byte("x"), *bodyBytes)
	stats := &loadStats{}
	slots := make(chan struct{}, *inflight)
	var wg sync.WaitGroup
	fmt.Fprintf(out, "load: %s %s at %d requests/s for %s\n", *method, *url, *rps, *duration)

	start := time.Now()
	report := time.NewTicker(5 * time.Second)
	defer report.Stop()
	tick := time.NewTicker(10 * time.Millisecond)
	defer tick.Stop()
	sent := 0
	for running := true; running; {
		select {
		case <-ctx.Done():
			running = false
		case <-report.C:
			fmt.Fprintln(out, stats.line(fmt.Sprintf("%ds", int(time.Since(start).Seconds()))))
		case <-tick.C:
			for due := int(time.Since(start).Seconds() * float64(*rps)); sent < due; sent++ {
				select {
				case slots <- struct{}{}:
				default:
					stats.mu.Lock()
					stats.dropped++
					stats.mu.Unlock()
					continue
				}
				wg.Add(1)
				go func() {
					defer wg.Done()
					defer func() { <-slots }()
					t := time.Now()
					code, err := callOnce(client, *method, *url, body)
					stats.record(code, err, time.Since(t))
				}()
			}
		}
	}
	wg.Wait()
	fmt.Fprintln(out, stats.line("total"))
	if stats.ok == 0 {
		fmt.Fprintln(out, "load: nothing succeeded")
		return 1
	}
	return 0
}

func callOnce(client *http.Client, method, url string, body []byte) (int, error) {
	req, err := http.NewRequest(method, url, bytes.NewReader(body))
	if err != nil {
		return 0, err
	}
	res, err := client.Do(req)
	if err != nil {
		return 0, err
	}
	defer res.Body.Close()
	if _, err := io.Copy(io.Discard, res.Body); err != nil && !errors.Is(err, os.ErrClosed) {
		return 0, err // cut off in the middle, for example because the pod was killed
	}
	return res.StatusCode, nil
}
