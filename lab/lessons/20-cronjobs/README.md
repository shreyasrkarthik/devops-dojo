# CronJobs and the overlap problem

> Schedules, time zones, concurrency and history.

A **CronJob** creates a Job on a schedule. The Job spec lives under `spec.jobTemplate.spec`, so it's one level deeper than you think.

```yaml
apiVersion: batch/v1
kind: CronJob
metadata: { name: ledger-nightly-report }
spec:
  schedule: "30 2 * * *"            # min hour day-of-month month day-of-week
  timeZone: "America/Los_Angeles"   # stable since 1.27; default is the controller's TZ (usually UTC)
  concurrencyPolicy: Forbid         # Allow | Forbid | Replace
  startingDeadlineSeconds: 600      # if missed by >10 min (controller down), skip it
  successfulJobsHistoryLimit: 3
  failedJobsHistoryLimit: 1
  jobTemplate:
    spec:
      backoffLimit: 2
      template:
        spec:
          restartPolicy: Never
          containers: [...]
```

#### concurrencyPolicy decides what happens if the last run is still going
- `Allow` (default): runs overlap. Dangerous for anything that writes.
- `Forbid`: skip the new run.
- `Replace`: kill the old run and start the new one.

#### Things that go wrong in production
- **Time zones and DST.** `0 2 * * *` in a DST zone runs twice or zero times on changeover days. Pin `timeZone` and avoid 01:00–03:00 local if it matters.
- **Quote the schedule.** `*/5 * * * *` unquoted starts with `*`, which YAML reads as an alias.
- **Test it now, don't wait for 2:30am:** `kubectl create job --from=cronjob/ledger-nightly-report manual-1`.

## Task

Create CronJob `ledger-nightly-report` that runs `ledger report`:
1. Schedule **02:30 every day**, `timeZone: America/Los_Angeles`.
2. `concurrencyPolicy: Forbid`, `startingDeadlineSeconds: 600`.
3. Keep 3 successful and 1 failed Job in history.
4. Job: `backoffLimit: 2`, `restartPolicy: Never`, memory request and limit `384Mi`.

Check your work offline: `make check L=20-cronjobs`, then `make apply L=20-cronjobs && make verify L=20-cronjobs`.
