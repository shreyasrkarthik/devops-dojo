// Runs a lesson's checks against the learner's files and produces the
// simulated tool output (kubectl / helm template / terraform plan).

import { parseDocs } from './yaml.js';
import { parseHcl, Tf, raw } from './hcl.js';
import { renderChart } from './helm.js';
import { simulate } from './sim.js';
import { K8s } from './k8s.js';
import { get } from './util.js';

const isYaml = (f) => /\.ya?ml$/.test(f);
const isTf = (f) => /\.tf$/.test(f);
const isTfvars = (f) => /\.tfvars$/.test(f);

function tfPlan(tf, tfvarsByFile, label) {
  const lines = [`$ terraform plan${label ? ` -var-file=${label}` : ''}`, ''];
  const errs = [];
  // undeclared variable references
  const declared = new Set(tf.all('variable').map((v) => v.labels[0]));
  const declaredLocals = new Set(tf.all('locals').flatMap((l) => Object.keys(l.body.attrs)));
  const refs = new Set();
  const walk = (body) => {
    for (const v of Object.values(body.attrs)) collect(v);
    for (const b of body.blocks) walk(b.body);
  };
  const collect = (v) => {
    if (v == null) return;
    if (typeof v === 'string') { for (const m of v.matchAll(/var\.([A-Za-z_][\w-]*)/g)) refs.add(m[1]); return; }
    if (Array.isArray(v)) return v.forEach(collect);
    if (typeof v === 'object') {
      if ('expr' in v) { for (const m of String(v.expr).matchAll(/(?<![\w.])var\.([A-Za-z_][\w-]*)/g)) refs.add(m[1]); for (const m of String(v.expr).matchAll(/(?<![\w.])local\.([A-Za-z_][\w-]*)/g)) if (!declaredLocals.has(m[1])) errs.push(`Error: Reference to undeclared local value\n\n  A local value with the name "${m[1]}" has not been declared.`); return; }
      Object.values(v).forEach(collect);
    }
  };
  for (const b of tf.blocks) walk(b.body);
  for (const r of refs) if (!declared.has(r)) errs.push(`Error: Reference to undeclared input variable\n\n  An input variable with the name "${r}" has not been declared. This variable can be\n  declared with a variable "${r}" {} block.`);
  // required providers for resource prefixes
  const rp = tf.requiredProviders();
  const used = new Set(tf.resources().concat(tf.all('data')).map((r) => r.labels[0].split('_')[0]));
  for (const p of used) {
    if (['terraform', 'null', 'random', 'local', 'time'].includes(p)) continue;
    if (!(p in rp)) errs.push(`Error: Missing required provider\n\n  This configuration requires provider registry.terraform.io/hashicorp/${p}, but that\n  provider isn't declared in required_providers. (Declare it so the version is pinned.)`);
  }
  // variables without defaults and without tfvars
  const supplied = Object.assign({}, ...Object.values(tfvarsByFile || {}));
  for (const v of tf.all('variable')) {
    const name = v.labels[0];
    if (!('default' in v.body.attrs) && !(name in supplied) && !tf.__isModule) {
      errs.push(`Error: No value for required variable\n\n  The root module input variable "${name}" is not set, and has no default value.\n  Use a -var or -var-file command line argument to provide a value.`);
    }
    // validation blocks (simple: contains(list, var.x))
    for (const val of Tf.sub(v, 'validation')) {
      const cond = raw(val.body.attrs.condition);
      const m = cond.match(/contains\(\[(.+?)\],\s*var\.(\w+)\)/);
      const value = name in supplied ? supplied[name] : v.body.attrs.default;
      if (m && m[2] === name && typeof value === 'string') {
        const allowed = [...m[1].matchAll(/"([^"]+)"/g)].map((x) => x[1]);
        if (!allowed.includes(value)) errs.push(`Error: Invalid value for variable\n\n  on variables.tf: var.${name} is "${value}"\n\n  ${raw(val.body.attrs.error_message)}`);
      }
    }
  }
  if (errs.length) return { text: lines.concat(errs.map((e) => '╷\n│ ' + e.split('\n').join('\n│ ') + '\n╵')).join('\n'), errors: errs };
  const adds = [];
  for (const r of tf.resources()) {
    const fe = r.body.attrs.for_each;
    const cnt = r.body.attrs.count;
    let keys = [null];
    if (fe !== undefined) {
      const src = raw(fe);
      const vn = (src.match(/^var\.(\w+)$/) || [])[1];
      const val = vn ? (vn in supplied ? supplied[vn] : tf.variable(vn)?.body.attrs.default) : (fe && typeof fe === 'object' && !('expr' in fe) ? fe : null);
      keys = val && typeof val === 'object' ? (Array.isArray(val) ? val : Object.keys(val)) : ['<each>'];
    } else if (typeof cnt === 'number') keys = [...Array(cnt).keys()];
    for (const key of keys) {
      const addr = `${r.labels[0]}.${r.labels[1]}${key === null ? '' : typeof key === 'number' ? `[${key}]` : `["${key}"]`}`;
      adds.push(addr);
      lines.push(`  # ${addr} will be created`, `  + resource "${r.labels[0]}" "${r.labels[1]}" {`);
      for (const [k, v] of Object.entries(r.body.attrs)) {
        if (k === 'for_each' || k === 'count' || k === 'depends_on') continue;
        let shown = typeof v === 'object' && v !== null && !('expr' in v) ? JSON.stringify(v) : typeof v === 'string' ? `"${v}"` : raw(v);
        if (typeof v === 'object' && v && 'expr' in v) {
          const vm = v.expr.match(/^var\.(\w+)$/);
          if (vm && (vm[1] in supplied || tf.variable(vm[1])?.body.attrs.default !== undefined)) shown = JSON.stringify(vm[1] in supplied ? supplied[vm[1]] : tf.variable(vm[1]).body.attrs.default);
          else if (/each\.(key|value)/.test(v.expr) && key !== null) shown = `(known after for_each: ${key})`;
          else shown = '(known after apply)';
        }
        lines.push(`      + ${k.padEnd(18)} = ${shown}`);
      }
      for (const b of r.body.blocks) lines.push(`      + ${b.type} {`, ...Object.entries(b.body.attrs).map(([k, v]) => `          + ${k} = ${typeof v === 'string' ? `"${v}"` : raw(v)}`), '        }');
      lines.push('    }', '');
    }
  }
  for (const m of tf.all('module')) {
    lines.push(`  # module.${m.labels[0]}${m.body.attrs.for_each ? '["…"]' : ''} will be created (source = ${raw(m.body.attrs.source)})`, '');
    adds.push(`module.${m.labels[0]}`);
  }
  lines.push(`Plan: ${adds.length} to add, 0 to change, 0 to destroy.`);
  return { text: lines.join('\n'), errors: [], adds };
}

/**
 * grade(lesson, files) → { passed, results:[{id,msg,pass,detail,hint}], outputs:{kubectl, helm, terraform}, errors:[] }
 */
export async function grade(lesson, files) {
  const errors = [];
  const yamlDocs = {};
  const objects = [];
  for (const [name, text] of Object.entries(files)) {
    if (!isYaml(name) || name.startsWith('chart/') || lesson.nonK8s?.includes(name)) continue;
    const p = parseDocs(text, name);
    if (p.error) { errors.push({ ...p.error, kind: 'yaml' }); continue; }
    yamlDocs[name] = p.docs;
    for (const d of p.docs) if (d && typeof d === 'object' && (d.kind || d.apiVersion || d.metadata)) objects.push(Object.defineProperty({ ...d }, '__file', { value: name, enumerable: false }));
  }
  for (const name of lesson.nonK8s || []) {
    if (files[name] === undefined) continue;
    const p = parseDocs(files[name], name);
    if (p.error) errors.push({ ...p.error, kind: 'yaml' });
    else yamlDocs[name] = p.docs;
  }
  // Terraform
  const tfBodies = [];
  const tfMods = {};
  const tfvars = {};
  for (const [name, text] of Object.entries(files)) {
    if (isTf(name)) {
      const p = parseHcl(text, name);
      if (p.error) { errors.push({ ...p.error, kind: 'hcl' }); continue; }
      const mm = name.match(/^modules\/([^/]+)\//);
      if (mm) (tfMods[mm[1]] ||= []).push(p.body);
      else tfBodies.push(p.body);
    }
    if (isTfvars(name)) {
      const p = parseHcl(text, name);
      if (p.error) errors.push({ ...p.error, kind: 'hcl' });
      else tfvars[name] = p.body.attrs;
    }
  }
  const tf = new Tf(tfBodies);
  const tfmod = Object.fromEntries(Object.entries(tfMods).map(([k, v]) => { const t = new Tf(v); t.__isModule = true; return [k, t]; }));
  const outputs = {};
  // Helm
  let helm = null;
  if (lesson.helm) {
    const chartFiles = Object.fromEntries(Object.entries(files).filter(([k]) => k.startsWith('chart/')).map(([k, v]) => [k.slice(6), v]));
    const envs = lesson.helm.envs || [null];
    helm = {};
    const texts = [];
    for (const env of envs) {
      const r = await renderChart(chartFiles, { env, release: lesson.helm.release || 'orders-api', namespace: env || 'default' });
      helm[env || 'default'] = r;
      if (r.error) {
        texts.push(`$ helm template ${lesson.helm.release || 'orders-api'} ./chart${env ? ` -f chart/values-${env}.yaml` : ''}\nError: ${r.error.message}${r.error.line ? ` (line ${r.error.line})` : ''}`);
        errors.push({ file: 'chart/' + (r.error.file || ''), line: r.error.line, message: r.error.message, kind: 'helm' });
      } else {
        texts.push(`$ helm template ${lesson.helm.release || 'orders-api'} ./chart${env ? ` -f chart/values-${env}.yaml` : ''}\n${r.text}`);
      }
    }
    outputs.helm = texts.join('\n\n');
  }
  // Simulation
  let sim = null;
  const simObjects = lesson.helm ? (helm[lesson.helm.simulateEnv || lesson.helm.envs?.[0] || 'default']?.objects || []) : objects;
  if (lesson.simulate !== false && (simObjects.length || lesson.existing)) {
    sim = simulate(simObjects, {
      namespace: lesson.namespace || 'default',
      existing: lesson.existing || [],
      namespaces: lesson.namespaces || [],
      fileLabel: lesson.helm ? `<(helm template ... -f values-${lesson.helm.simulateEnv || lesson.helm.envs?.[0]})` : Object.keys(files).filter(isYaml).filter((f) => !(lesson.nonK8s || []).includes(f)).join(' -f '),
    });
    outputs.kubectl = sim.text;
  }
  if (tfBodies.length && lesson.terraform !== false) {
    const plans = [];
    const varFiles = Object.keys(tfvars);
    if (varFiles.length && lesson.planPerVarFile !== false) {
      for (const vf of varFiles) plans.push(tfPlan(tf, { [vf]: tfvars[vf] }, vf));
    } else plans.push(tfPlan(tf, tfvars));
    for (const [name, mt] of Object.entries(tfmod)) {
      // validate module references (undeclared vars / missing providers) without requiring values
      const mp = tfPlan(mt, {}, null);
      if (mp.errors.length) plans.push({ text: `# module ${name}\n` + mp.text, errors: mp.errors });
    }
    outputs.terraform = plans.map((p) => p.text).join('\n\n');
    tf.plans = plans;
  }

  const k = new K8s(objects);
  const ctx = { files, k, K8s, tf, tfmod, Tf, raw, yaml: yamlDocs, helm, sim, get, tfvars, errors };
  const results = [];
  for (const c of lesson.checks || []) {
    let pass = false, detail = null;
    try {
      const r = await c.test(ctx);
      if (r === true) pass = true;
      else if (typeof r === 'string') detail = r;
    } catch (e) {
      detail = null;
    }
    results.push({ id: c.id, msg: c.msg, pass, detail, hint: c.hint });
  }
  // parse errors fail everything with a clear message first
  if (errors.length) {
    results.unshift({ id: '_parse', msg: 'Files parse cleanly', pass: false, detail: errors.map((e) => `${e.file}${e.line ? `:${e.line}` : ''} — ${e.message}`).join('\n'), hint: 'Fix the syntax error first; checks below may be wrong until it parses.' });
  }
  const passed = results.length > 0 && results.every((r) => r.pass);
  return { passed, results, outputs, errors, sim };
}

export { get };
