#!/usr/bin/env node
// Generates the lab kit from the same lesson sources the web app uses:
//   lab/lessons/<dir>/{README.md, starter/, solution/, broken/, apply.sh, verify.sh, broken.sh, clean.sh, needs}
//   lab/charts/orders-api   (reference chart = Helm lesson 29 solution)
//   lab/terraform           (reference stack = Terraform lesson 34 solution)
//   lab/tools/grade.mjs     (offline grader, bundled)
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import * as esbuild from 'esbuild';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
execFileSync(process.execPath, [path.join(root, 'scripts/gen-content.mjs')], { stdio: 'inherit' });
const { LESSONS } = await import(path.join(root, 'web/src/content/generated.js') + `?t=${Date.now()}`);
const lab = path.join(root, 'lab');
const rm = (p) => fs.rmSync(p, { recursive: true, force: true });
const write = (p, s, mode) => { fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, s); if (mode) fs.chmodSync(p, mode); };
const writeTree = (base, files) => { for (const [k, v] of Object.entries(files)) write(path.join(base, k), v); };

rm(path.join(lab, 'lessons'));
const header = (l) => `#!/usr/bin/env bash
# ${l.title} — generated from web/src/content/lessons/${l.dir}. Do not edit.
set -euo pipefail
: "\${DIR:?set DIR to the folder with your files}"
export NS="\${NS:-dojo-${l.id}}"
`;
const readme = (l) => {
  const out = [`# ${l.title}`, `> ${l.summary || ''}`];
  if (l.predict) out.push('## 1. Predict', 'Write your answers down before you run anything.', l.predict.map((p, i) => `${i + 1}. ${p.q}\n${p.options.map((o) => `   - ${o}`).join('\n')}`).join('\n'));
  out.push(l.theory, '## Task', l.task, `Check your work offline: \`make check L=${l.dir}\`${l.local ? `, then \`make apply L=${l.dir} && make verify L=${l.dir}\`` : ''}.`);
  if (l.local?.broken) out.push(`See it fail first: \`make broken L=${l.dir}\`.`);
  if (l.board) out.push('## Over the board', l.board);
  if (l.explain) out.push('## Explain it', `**${l.explain.question}** Say your answer out loud in two minutes. The model answers and the scorecard are on the website.`);
  return out.join('\n\n') + '\n';
};
for (const l of LESSONS) {
  const d = path.join(lab, 'lessons', l.dir);
  write(path.join(d, 'README.md'), readme(l));
  if (l.quiz) continue;
  writeTree(path.join(d, 'starter'), l.files);
  writeTree(path.join(d, 'solution'), l.solution);
  if (l.broken) writeTree(path.join(d, 'broken'), l.broken);
  if (!l.local) continue;
  const needs = [...(l.local.needs || []), ...(l.local.terraform ? ['terraform'] : [])];
  if (needs.length) write(path.join(d, 'needs'), needs.join(' ') + '\n');
  const nsLine = l.local.terraform ? '' : 'kubectl create namespace "$NS" --dry-run=client -o yaml | kubectl apply -f - >/dev/null\n';
  write(path.join(d, 'apply.sh'), header(l) + nsLine + l.local.apply.map((x) => `echo "+ ${x.replace(/"/g, '\\"').replace(/\$/g, '\\$')}"\n${x}`).join('\n') + '\n', 0o755);
  write(path.join(d, 'verify.sh'), header(l) + l.local.verify.join('\n') + '\n', 0o755);
  // `make broken`: the failing manifests in their own namespace; succeeds only if they really fail.
  if (l.local.broken) write(path.join(d, 'broken.sh'), header(l).replace(/export NS=.*\n/, `export NS="dojo-${l.id}-broken"\n`) + nsLine + 'kubectl apply -n "$NS" -f "$DIR"\n' + l.local.broken.join('\n') + '\n', 0o755);
  const clean = l.local.clean || (l.local.terraform ? ['rm -rf "$DIR/.terraform" "$DIR/.terraform.lock.hcl"'] : [`kubectl delete namespace "$NS" --ignore-not-found --timeout=180s`, ...(l.local.ownsNamespace ? [`kubectl delete namespace ${l.local.ownsNamespace} --ignore-not-found --timeout=180s`] : [])]);
  write(path.join(d, 'clean.sh'), header(l).replace(': "${DIR:?set DIR to the folder with your files}"\n', 'DIR="${DIR:-$(dirname "$0")/work}"\n') + [...clean, ...(l.local.broken ? [`kubectl delete namespace dojo-${l.id}-broken --ignore-not-found --timeout=180s`] : [])].join('\n') + '\n', 0o755);
}

// reference chart + terraform stack
const byDir = Object.fromEntries(LESSONS.map((l) => [l.dir, l]));
rm(path.join(lab, 'charts/orders-api'));
const chart = Object.fromEntries(Object.entries(byDir['29-config-checksum'].solution).filter(([k]) => k.startsWith('chart/')).map(([k, v]) => [k.slice(6), v]));
writeTree(path.join(lab, 'charts/orders-api'), chart);
write(path.join(lab, 'charts/orders-api/.helmignore'), '.DS_Store\n*.swp\n');
rm(path.join(lab, 'terraform'));
writeTree(path.join(lab, 'terraform'), byDir['34-terraform-modules'].solution);
write(path.join(lab, 'terraform/README.md'), '# Terraform stack (generated from lesson 34)\n\nInstalls ingress-nginx + metrics-server and deploys orders-api to `orders-dev`, `orders-test`, `orders-prod` on a KIND cluster **without** the helm-installed add-ons:\n\n```bash\nmake cluster-bare images   # from lab/\nmake tf-up\n```\n');

// offline grader
await esbuild.build({ entryPoints: [path.join(root, 'web/src/cli/grade-cli.js')], bundle: true, platform: 'node', format: 'esm', target: 'node18', outfile: path.join(lab, 'tools/grade.mjs'), banner: { js: '#!/usr/bin/env node\n// Generated by scripts/gen-lab.mjs — offline DevOps Dojo grader.' }, legalComments: 'none' });
fs.chmodSync(path.join(lab, 'tools/grade.mjs'), 0o755);
console.log(`lab kit: ${LESSONS.length} lessons, chart, terraform stack, tools/grade.mjs`);
