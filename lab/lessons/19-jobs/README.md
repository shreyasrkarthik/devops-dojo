# Jobs that finish (and fail) properly

> Run-to-completion work with retries, deadlines and cleanup.

A **Job** runs pods until a number of them **succeed** (exit 0). It's the right home for migrations, reports, backfills, and anything that should end.

```yaml
apiVersion: batch/v1
kind: Job
metadata: { name: ledger-report }
spec:
  backoffLimit: 2                 # retries before the Job is marked Failed (default 6)
  activeDeadlineSeconds: 600      # hard wall-clock limit for the whole Job
  ttlSecondsAfterFinished: 3600   # garbage-collect the Job + pods an hour after it ends
  template:
    spec:
      restartPolicy: Never        # REQUIRED: Never or OnFailure (Always is invalid)
      containers:
        - name: report
          image: devops-dojo/ledger:1.0.0
          args: ["report"]
```

**`Never` vs `OnFailure`:**
- `Never` gives you a **new pod** per attempt, so failed pods and their logs stay around for debugging.
- `OnFailure` restarts the container **in the same pod**. It's cheaper, but logs from earlier attempts are harder to get.

**Retry behavior:** failed pods are retried with exponential backoff (10s, 20s, 40s… capped at 6 min). `backoffLimit` counts failures. `podFailurePolicy` (stable since 1.31) lets you say "exit code 42 is a bug, don't retry".

**Make jobs idempotent.** A Job can run more than once (node failure mid-run, retries), so a report that double-charges on a rerun is a bug in the job, not in Kubernetes.

Other knobs: `completions` + `parallelism` for fan-out work, and `completionMode: Indexed` to give each pod a `JOB_COMPLETION_INDEX`.

## Task

The nightly report was being run as a Deployment, and it crashloops after every successful run. Replace it with a Job `ledger-report`:
1. `args: ["report"]`, `restartPolicy: Never`.
2. `backoffLimit: 2`, `activeDeadlineSeconds: 600`, `ttlSecondsAfterFinished: 3600`.
3. Requests: cpu `200m`, memory `384Mi`; limit memory `384Mi`.

Check your work offline: `make check L=19-jobs`, then `make apply L=19-jobs && make verify L=19-jobs`.
