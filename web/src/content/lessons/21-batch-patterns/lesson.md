---
id: batch-patterns
title: Batch patterns & migrations
module: batch
type: quiz
xp: 15
summary: Where batch work belongs in a deploy pipeline.
---
#### Database migrations: three common patterns
1. **Helm hook Job** (`helm.sh/hook: pre-upgrade`). Runs before the new version rolls out, and the release fails if the migration fails. It's simple, and very common.
2. **initContainer** on the app. It runs on *every* pod start, so 10 replicas means 10 concurrent migrations unless the tool takes a lock (Flyway and Liquibase do). It's easy to get wrong.
3. **Separate pipeline step** (a CI job runs the migration, then deploys). Most explicit, and best for prod.

Whatever you pick, migrations must be **backward compatible** with the version still running (expand → migrate → contract), because during a rolling update **both versions serve traffic**.

#### Sidecars in Jobs
A Job only completes when **all** containers exit. A log-shipper or proxy sidecar that never exits keeps the Job running forever. Native sidecars (`initContainers` with `restartPolicy: Always`, on by default since 1.29) fix this: Kubernetes stops them when the main container ends.

## Task
Answer every question correctly.
