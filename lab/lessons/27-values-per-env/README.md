# One chart, three environments

> Layered values files for dev, test and prod.

The same chart and the same image get promoted through dev → test → prod. **Only values change.** Helm merges values in order, with later sources winning:

```
values.yaml  ←  -f values-prod.yaml  ←  --set image.tag=1.4.2
 (defaults)      (environment)            (pipeline: what to deploy)
```
Maps merge **deeply**: `values-prod.yaml` can set just `resources.limits.memory` and keep the other defaults. **Lists are replaced whole**, so a list of env vars in a prod file wipes the defaults entirely.

#### What belongs where
| Put in `values.yaml` | Put in `values-<env>.yaml` | Pass with `--set` from CI |
|---|---|---|
| Sensible defaults for every env | Replica counts, resources, log level, hostnames, feature flags, storage class | `image.tag` (the artifact being promoted) |

Keep env files **small**. They should only show what *differs*, so a reviewer can see in 10 seconds how prod differs from dev. Don't pin `image.tag` in env files: the pipeline decides the version, and Git decides the configuration. (GitOps flips this: the tag lives in Git per env. More on that in the next module.)

**Check your merge:** `helm template . -f values-prod.yaml | less`, or `helm get values orders-api -n prod --all` on a live release.

## Task

Write the three environment files so that:

| | dev | test | prod |
|---|---|---|---|
| replicaCount | 1 | 2 | 3 |
| config.logLevel | debug | info | warn |
| resources | defaults | defaults | requests cpu `250m`/mem `128Mi`, limit mem `256Mi` |

Don't set `image.tag` in any env file. The Helm tab renders all three; the kubectl tab simulates **prod**.

Check your work offline: `make check L=27-values-per-env`, then `make apply L=27-values-per-env && make verify L=27-values-per-env`.
