# Anatomy of a Helm chart

> Chart.yaml, values.yaml, templates/, and what helm template really does.

You now have ~8 YAML files per service, copied per environment with small edits. That doesn't scale. **Helm** packages them as a **chart**: templates plus default values that you override per install.

```
chart/
├── Chart.yaml          # metadata: name, chart version, appVersion
├── values.yaml         # defaults, the chart's "API"
├── values-dev.yaml     # (our convention) per-environment overrides
└── templates/          # Go templates → Kubernetes YAML
    ├── _helpers.tpl    # named snippets; files starting with _ are not rendered
    ├── deployment.yaml
    └── NOTES.txt       # printed after install
```

#### Chart.yaml
```yaml
apiVersion: v2          # v2 = Helm 3 charts (v1 is Helm 2, legacy)
name: orders-api
type: application
version: 0.1.0          # CHART version (SemVer), bump when templates change
appVersion: "1.0.0"     # version of the APP inside; QUOTE IT
```
Two versions, two lifecycles: change a template and you bump `version`. Ship new code and you change `appVersion` (or override `image.tag`). Unquoted `appVersion: 1.0` is the YAML number `1`, which gives you an image tag of `:1`.

#### What Helm does
`helm template` = **values (defaults ← -f files ← --set) + templates → YAML**. `helm install/upgrade` does the same, then applies it in dependency order and records a **release** (a Secret in the namespace) so it can diff, upgrade and roll back later.

`{{ .Values.image.tag | default .Chart.AppVersion }}` reads as: use `image.tag` if non-empty, else the chart's appVersion. Built-in objects: `.Values`, `.Release.Name/.Namespace`, `.Chart.*`, `.Capabilities`.

## Task

The Helm tab shows the chart failing to render. Fix it:
1. `Chart.yaml`: `apiVersion: v2`, `name: orders-api`, `version: 0.1.0`, `appVersion: "1.0.0"` (string), `type: application`.
2. `values.yaml`: `image.repository: devops-dojo/orders-api` and `image.tag: ""` so the tag defaults to appVersion.

Check your work offline: `make check L=25-chart-anatomy`, then `make apply L=25-chart-anatomy && make verify L=25-chart-anatomy`.
