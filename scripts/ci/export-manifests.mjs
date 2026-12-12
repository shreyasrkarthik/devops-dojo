#!/usr/bin/env node
// CI: write every Kubernetes manifest from lesson solutions (and rendered charts) to a folder
// so kubeconform can validate them against the real Kubernetes OpenAPI schemas.
import fs from 'node:fs';
import path from 'node:path';
import { LESSONS } from '../../web/src/content/generated.js';
import { renderChart } from '../../web/src/engine/helm.js';
import { dump } from '../../web/src/engine/yaml.js';

const out = process.argv[2] || 'build/manifests';
fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out, { recursive: true });
let n = 0;
for (const l of LESSONS.filter((x) => x.type !== 'quiz')) {
  for (const [name, text] of Object.entries(l.solution)) {
    if (!/\.ya?ml$/.test(name) || name.startsWith('chart/') || (l.nonK8s || []).includes(name)) continue;
    fs.writeFileSync(path.join(out, `${l.dir}__${name.replace(/\//g, '_')}`), text); n++;
  }
  if (l.helm) {
    const files = Object.fromEntries(Object.entries(l.solution).filter(([k]) => k.startsWith('chart/')).map(([k, v]) => [k.slice(6), v]));
    for (const env of l.helm.envs || [null]) {
      const r = await renderChart(files, { env });
      fs.writeFileSync(path.join(out, `${l.dir}__rendered-${env || 'default'}.yaml`), r.objects.map((o) => dump(o)).join('---\n')); n++;
    }
  }
}
console.log(`wrote ${n} manifest files to ${out}`);
