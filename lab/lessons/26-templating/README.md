# Templates, helpers & labels

> Named templates, include, nindent, toYaml, and the label contract.

Templates are Go `text/template` plus the Sprig function library. Four idioms cover about 90% of real charts:

```yaml
metadata:
  name: {{ include "orders-api.fullname" . }}        # call a named template with the current context "."
  labels:
    {{- include "orders-api.labels" . | nindent 4 }}  # newline + indent 4: keeps YAML structure
spec:
  template:
    spec:
      containers:
        - resources:
            {{- toYaml .Values.resources | nindent 12 }}   # dump a whole values subtree as YAML
```

- **`{{-` / `-}}`** trim whitespace on that side. Most "my YAML is broken" Helm bugs are whitespace bugs. When unsure, run `helm template` and read the output.
- **`include` vs `template`**: `include` returns a string you can pipe (`| nindent 4`), while `template` can't be piped. Always use `include`.
- **`nindent N`** must equal the column where the content belongs. Count the spaces.

#### Named templates (`_helpers.tpl`)
```yaml
{{- define "orders-api.selectorLabels" -}}
app.kubernetes.io/name: {{ .Chart.Name }}
app.kubernetes.io/instance: {{ .Release.Name }}
{{- end }}
```
#### The label contract
- **Selector labels** (`name` + `instance`) go in `spec.selector` and the Service selector. They're immutable, so never put the version in them.
- **Full labels** add `helm.sh/chart`, `app.kubernetes.io/version` and `app.kubernetes.io/managed-by: Helm`. They go on every object's metadata.
- Including `instance` means two releases of the same chart (`orders-api-blue`, `orders-api-green`) never select each other's pods.

## Task

Make the chart reusable:
1. In `_helpers.tpl`, define `orders-api.fullname`, `orders-api.selectorLabels` and `orders-api.labels` (labels must include the selector labels plus `app.kubernetes.io/managed-by`).
2. Deployment and Service: use `fullname` for names, `selectorLabels` for selectors, `labels` for metadata.
3. Deployment: `replicas` from `.Values.replicaCount`, image from values (tag defaulting to appVersion), and `resources` via `toYaml .Values.resources`.

Check your work offline: `make check L=26-templating`, then `make apply L=26-templating && make verify L=26-templating`.
