#!/usr/bin/env node
// CI: render every Helm lesson solution with the REAL helm binary and with the
// in-browser renderer; fail if the resulting objects differ. Keeps the simulator honest.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { isDeepStrictEqual } from 'node:util';
import { LESSONS } from '../../web/src/content/generated.js';
import { renderChart } from '../../web/src/engine/helm.js';
import { parseDocs } from '../../web/src/engine/yaml.js';

const key = (o) => `${o.kind}/${o.metadata?.name}`;
const sort = (objs) => [...objs].sort((a, b) => key(a).localeCompare(key(b)));
let failures = 0, compared = 0;
for (const l of LESSONS.filter((x) => x.helm)) {
  const files = Object.fromEntries(Object.entries(l.solution).filter(([k]) => k.startsWith('chart/')).map(([k, v]) => [k.slice(6), v]));
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'chart-'));
  for (const [k, v] of Object.entries(files)) { fs.mkdirSync(path.dirname(path.join(dir, k)), { recursive: true }); fs.writeFileSync(path.join(dir, k), v); }
  for (const env of l.helm.envs || [null]) {
    const ns = env || 'default';
    const args = ['template', l.helm.release || 'orders-api', dir, '--namespace', ns, ...(env ? ['-f', path.join(dir, `values-${env}.yaml`)] : [])];
    const real = sort(parseDocs(execFileSync('helm', args, { encoding: 'utf8' })).docs);
    const mine = await renderChart(files, { env, release: l.helm.release || 'orders-api', namespace: ns });
    compared++;
    if (mine.error) { console.log(`✗ ${l.dir} [${ns}] simulator error: ${mine.error.message}`); failures++; continue; }
    const ours = sort(mine.objects);
    if (!isDeepStrictEqual(real, ours)) {
      failures++;
      console.log(`✗ ${l.dir} [${ns}] differs from real helm`);
      console.log('  real:', JSON.stringify(real, null, 1).slice(0, 4000));
      console.log('  ours:', JSON.stringify(ours, null, 1).slice(0, 4000));
    } else console.log(`✓ ${l.dir} [${ns}] ${real.length} objects identical`);
  }
}
console.log(`${compared} renders compared, ${failures} mismatches`);
process.exit(failures ? 1 : 0);
