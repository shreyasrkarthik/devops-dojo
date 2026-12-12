// A compact Helm template renderer (Go text/template subset + common Sprig funcs).
// Supports: {{ .Values.x }}, {{- trim -}}, pipelines, if/else if/else/end, range, with,
// define/include/template, $ root, variables ($x := ...), comments, and the
// functions most charts use. Unsupported functions produce Helm's real error text.

import { toYaml, parseDocs } from './yaml.js';
import { deepMerge, isObj } from './util.js';

export class TemplateError extends Error {
  constructor(file, line, msg) { super(`template: ${file}:${line}: ${msg}`); this.file = file; this.line = line; }
}

// ---------- lexing into text / action nodes ----------
function lex(src, file) {
  const out = [];
  let i = 0;
  let line = 1;
  while (i < src.length) {
    const open = src.indexOf('{{', i);
    if (open < 0) { out.push({ t: 'text', v: src.slice(i), line }); break; }
    let text = src.slice(i, open);
    const trimLeft = src[open + 2] === '-' && /\s/.test(src[open + 3] || '');
    const close = src.indexOf('}}', open);
    if (close < 0) throw new TemplateError(file, line, 'unclosed action');
    const trimRight = src[close - 1] === '-' && /\s/.test(src[close - 2] || '');
    let inner = src.slice(open + 2 + (trimLeft ? 1 : 0), close - (trimRight ? 1 : 0)).trim();
    if (trimLeft) text = text.replace(/\s+$/, '');
    if (text) out.push({ t: 'text', v: text, line });
    line += (src.slice(i, open).match(/\n/g) || []).length;
    out.push({ t: 'act', v: inner, line, trimRight });
    line += (src.slice(open, close).match(/\n/g) || []).length;
    i = close + 2;
    if (trimRight) { const m = src.slice(i).match(/^\s*/)[0]; line += (m.match(/\n/g) || []).length; i += m.length; }
  }
  return out;
}

// ---------- parse into a tree ----------
function parse(tokens, file, defines) {
  let pos = 0;
  function block(stopAt) {
    const nodes = [];
    while (pos < tokens.length) {
      const tk = tokens[pos];
      if (tk.t === 'text') { nodes.push(tk); pos++; continue; }
      const a = tk.v;
      if (a.startsWith('/*')) { pos++; continue; }
      const kw = a.split(/\s+/)[0];
      if (stopAt.includes(kw)) return nodes;
      pos++;
      if (kw === 'if' || kw === 'range' || kw === 'with') {
        const node = { t: kw, expr: a.slice(kw.length).trim(), line: tk.line, body: block(['else', 'end']), elseBody: null };
        if (!node.expr) throw new TemplateError(file, tk.line, `missing value for ${kw}`);
        let cur = node;
        while (pos < tokens.length && tokens[pos].v.split(/\s+/)[0] === 'else') {
          const e = tokens[pos].v; pos++;
          const rest = e.slice(4).trim();
          if (rest.startsWith('if ')) {
            const sub = { t: 'if', expr: rest.slice(3).trim(), line: tokens[pos - 1].line, body: block(['else', 'end']), elseBody: null };
            cur.elseBody = [sub]; cur = sub;
          } else {
            cur.elseBody = block(['end']);
          }
        }
        if (pos >= tokens.length) throw new TemplateError(file, tk.line, `unexpected EOF (missing {{ end }} for {{ ${kw} }})`);
        pos++; // consume end
        nodes.push(node);
      } else if (kw === 'define') {
        const name = (a.match(/define\s+"([^"]+)"/) || [])[1];
        if (!name) throw new TemplateError(file, tk.line, 'define requires a quoted name');
        const body = block(['end']);
        if (pos >= tokens.length) throw new TemplateError(file, tk.line, `unexpected EOF (missing {{ end }} for define "${name}")`);
        pos++;
        defines[name] = { body, file };
      } else if (kw === 'end' || kw === 'else') {
        throw new TemplateError(file, tk.line, `unexpected {{${kw}}}`);
      } else if (kw === 'template') {
        const m = a.match(/template\s+"([^"]+)"\s*(.*)$/);
        nodes.push({ t: 'out', expr: `include "${m[1]}" ${m[2] || '.'}`, line: tk.line });
      } else {
        nodes.push({ t: 'out', expr: a, line: tk.line });
      }
    }
    if (stopAt.length) throw new TemplateError(file, tokens.at(-1)?.line ?? 1, `unexpected EOF (missing {{ end }})`);
    return nodes;
  }
  return block([]);
}

// ---------- expression evaluation ----------
function tokenizeExpr(s) {
  const toks = [];
  let i = 0;
  while (i < s.length) {
    const c = s[i];
    if (/\s/.test(c)) { i++; continue; }
    if (c === '"') { let j = i + 1, v = ''; while (j < s.length && s[j] !== '"') { if (s[j] === '\\') { const n = s[j + 1]; v += n === 'n' ? '\n' : n; j += 2; } else v += s[j++]; } toks.push({ k: 'str', v }); i = j + 1; continue; }
    if (c === '`') { const j = s.indexOf('`', i + 1); toks.push({ k: 'str', v: s.slice(i + 1, j) }); i = j + 1; continue; }
    if (c === "'") { toks.push({ k: 'str', v: s[i + 1] }); i += 3; continue; }
    if (c === '(' || c === ')' || c === '|') { toks.push({ k: c }); i++; continue; }
    if (s.startsWith(':=', i)) { toks.push({ k: ':=' }); i += 2; continue; }
    if (c === '=' ) { toks.push({ k: '=' }); i++; continue; }
    const m = s.slice(i).match(/^(-?\d+(\.\d+)?)(?![\w.])/);
    if (m) { toks.push({ k: 'num', v: Number(m[1]) }); i += m[1].length; continue; }
    const w = s.slice(i).match(/^[$.]?[\w$]*(\.[\w]+)*/);
    if (w && w[0]) { toks.push({ k: 'word', v: w[0] }); i += w[0].length; continue; }
    throw new Error(`unexpected "${c}" in operand`);
  }
  return toks;
}

function truthy(v) {
  if (v === undefined || v === null || v === false || v === 0 || v === '') return false;
  if (Array.isArray(v)) return v.length > 0;
  if (isObj(v)) return Object.keys(v).length > 0;
  return true;
}

function fmtVal(v) {
  if (v === undefined || v === null) return '';
  if (Array.isArray(v)) return '[' + v.map(fmtVal).join(' ') + ']';
  if (isObj(v)) return 'map[' + Object.keys(v).sort().map((k) => `${k}:${fmtVal(v[k])}`).join(' ') + ']';
  return String(v);
}

function indentStr(n, s) { const pad = ' '.repeat(n); return String(s ?? '').split('\n').map((l) => pad + l).join('\n'); }

async function sha256Hex(str) {
  // tiny sync SHA-256 (used for checksum annotations)
  const K = [0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2];
  const bytes = new TextEncoder().encode(str);
  const l = bytes.length * 8;
  const withPad = new Uint8Array(((bytes.length + 9 + 63) >> 6) << 6);
  withPad.set(bytes); withPad[bytes.length] = 0x80;
  const dv = new DataView(withPad.buffer);
  dv.setUint32(withPad.length - 4, l >>> 0); dv.setUint32(withPad.length - 8, Math.floor(l / 2 ** 32));
  let h = [0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19];
  const w = new Uint32Array(64);
  const r = (x, n) => (x >>> n) | (x << (32 - n));
  for (let o = 0; o < withPad.length; o += 64) {
    for (let i = 0; i < 16; i++) w[i] = dv.getUint32(o + i * 4);
    for (let i = 16; i < 64; i++) { const s0 = r(w[i-15],7)^r(w[i-15],18)^(w[i-15]>>>3); const s1 = r(w[i-2],17)^r(w[i-2],19)^(w[i-2]>>>10); w[i] = (w[i-16]+s0+w[i-7]+s1)>>>0; }
    let [a,b,c,d,e,f,g,hh] = h;
    for (let i = 0; i < 64; i++) { const S1=r(e,6)^r(e,11)^r(e,25); const ch=(e&f)^(~e&g); const t1=(hh+S1+ch+K[i]+w[i])>>>0; const S0=r(a,2)^r(a,13)^r(a,22); const mj=(a&b)^(a&c)^(b&c); const t2=(S0+mj)>>>0; hh=g; g=f; f=e; e=(d+t1)>>>0; d=c; c=b; b=a; a=(t1+t2)>>>0; }
    h = h.map((x, i) => (x + [a,b,c,d,e,f,g,hh][i]) >>> 0);
  }
  return h.map((x) => x.toString(16).padStart(8, '0')).join('');
}

export class Renderer {
  constructor(files, ctx) {
    this.defines = {};
    this.trees = {};
    this.ctx = ctx;
    this.files = files;
    for (const [name, src] of Object.entries(files)) {
      this.trees[name] = parse(lex(src, name), name, this.defines);
    }
  }

  funcs(file, line) {
    const self = this;
    const err = (m) => { throw new TemplateError(file, line, m); };
    return {
      quote: (...a) => a.map((v) => JSON.stringify(fmtVal(v))).join(' '),
      squote: (...a) => a.map((v) => `'${fmtVal(v)}'`).join(' '),
      default: (d, v) => (truthy(v) ? v : d),
      required: (msg, v) => (v === undefined || v === null || v === '' ? err(`error calling required: ${msg}`) : v),
      toYaml: (v) => toYaml(v),
      toJson: (v) => JSON.stringify(v),
      nindent: (n, s) => '\n' + indentStr(n, s),
      indent: (n, s) => indentStr(n, s),
      upper: (s) => fmtVal(s).toUpperCase(),
      lower: (s) => fmtVal(s).toLowerCase(),
      title: (s) => fmtVal(s).replace(/\b\w/g, (c) => c.toUpperCase()),
      trim: (s) => fmtVal(s).trim(),
      trunc: (n, s) => (n >= 0 ? fmtVal(s).slice(0, n) : fmtVal(s).slice(n)),
      trimSuffix: (suf, s) => (fmtVal(s).endsWith(suf) ? fmtVal(s).slice(0, -suf.length) : fmtVal(s)),
      trimPrefix: (pre, s) => (fmtVal(s).startsWith(pre) ? fmtVal(s).slice(pre.length) : fmtVal(s)),
      replace: (a, b, s) => fmtVal(s).split(a).join(b),
      contains: (sub, s) => fmtVal(s).includes(sub),
      hasPrefix: (p, s) => fmtVal(s).startsWith(p),
      printf: (f, ...a) => { let i = 0; return f.replace(/%[sdvq%]/g, (m) => (m === '%%' ? '%' : m === '%q' ? JSON.stringify(fmtVal(a[i++])) : fmtVal(a[i++]))); },
      print: (...a) => a.map(fmtVal).join(''),
      eq: (a, ...b) => b.some((x) => x === a),
      ne: (a, b) => a !== b,
      lt: (a, b) => a < b, le: (a, b) => a <= b, gt: (a, b) => a > b, ge: (a, b) => a >= b,
      not: (v) => !truthy(v),
      and: (...a) => a.reduce((acc, v) => (truthy(acc) ? v : acc)),
      or: (...a) => a.find((v) => truthy(v)) ?? a.at(-1),
      empty: (v) => !truthy(v),
      int: (v) => parseInt(v, 10) || 0,
      toString: (v) => fmtVal(v),
      b64enc: (v) => (typeof btoa === 'function' ? btoa(fmtVal(v)) : Buffer.from(fmtVal(v)).toString('base64')),
      list: (...a) => a,
      dict: (...a) => { const o = {}; for (let i = 0; i < a.length; i += 2) o[a[i]] = a[i + 1]; return o; },
      hasKey: (m, k) => isObj(m) && k in m,
      ternary: (a, b, c) => (truthy(c) ? a : b),
      include: (name, dot) => {
        let d = self.defines[name];
        if (!d) {
          const fileKey = String(name).replace(/^[^/]+\//, '');
          if (self.trees[fileKey]) d = { body: self.trees[fileKey], file: fileKey };
        }
        if (!d) err(`error calling include: template: no template "${name}" associated with template "gotpl"`);
        return self.exec(d.body, dot, d.file, { $: self.ctx });
      },
      sha256sum: (s) => self.sha(fmtVal(s)),
    };
  }

  sha(s) { return this.shaCache?.[s] ?? `__SHA__${s.length}`; }

  evalPipeline(src, dot, vars, file, line) {
    let toks;
    try { toks = tokenizeExpr(src); } catch (e) { throw new TemplateError(file, line, e.message); }
    // variable declaration
    if (toks.length > 2 && toks[0].k === 'word' && toks[0].v.startsWith('$') && (toks[1].k === ':=' || toks[1].k === '=')) {
      vars[toks[0].v] = this.evalTokens(toks.slice(2), dot, vars, file, line);
      return { value: '', silent: true };
    }
    return { value: this.evalTokens(toks, dot, vars, file, line) };
  }

  evalTokens(toks, dot, vars, file, line) {
    // split by top-level |
    const cmds = [[]];
    let depth = 0;
    for (const t of toks) {
      if (t.k === '(') depth++;
      if (t.k === ')') depth--;
      if (t.k === '|' && depth === 0) cmds.push([]);
      else cmds.at(-1).push(t);
    }
    let prev;
    cmds.forEach((cmd, idx) => {
      prev = this.evalCmd(cmd, dot, vars, file, line, idx > 0 ? [prev] : []);
    });
    return prev;
  }

  evalCmd(cmd, dot, vars, file, line, piped) {
    if (cmd.length === 0) throw new TemplateError(file, line, 'missing command');
    const args = [];
    for (let i = 0; i < cmd.length; i++) {
      const t = cmd[i];
      if (t.k === '(') {
        let d = 1, j = i + 1;
        while (j < cmd.length && d > 0) { if (cmd[j].k === '(') d++; if (cmd[j].k === ')') d--; j++; }
        args.push({ val: this.evalTokens(cmd.slice(i + 1, j - 1), dot, vars, file, line) });
        i = j - 1;
      } else args.push(t);
    }
    const head = args[0];
    const fns = this.funcs(file, line);
    if (head.k === 'word' && !head.v.startsWith('.') && !head.v.startsWith('$') && !['true', 'false', 'nil'].includes(head.v)) {
      const fn = fns[head.v];
      if (!fn) throw new TemplateError(file, line, `function "${head.v}" not defined`);
      const vals = args.slice(1).map((a) => this.operand(a, dot, vars, file, line)).concat(piped);
      return fn(...vals);
    }
    if (args.length > 1 || piped.length) {
      if (args.length === 1 && piped.length) throw new TemplateError(file, line, `can't give argument to non-function ${head.v ?? 'value'}`);
    }
    return this.operand(head, dot, vars, file, line);
  }

  operand(a, dot, vars, file, line) {
    if ('val' in a) return a.val;
    if (a.k === 'str' || a.k === 'num') return a.v;
    const w = a.v;
    if (w === 'true') return true;
    if (w === 'false') return false;
    if (w === 'nil') return null;
    if (w === '.') return dot;
    let base, path;
    if (w.startsWith('$')) {
      const [v, ...rest] = w.split('.');
      base = v === '$' ? vars.$ : vars[v];
      if (v !== '$' && !(v in vars)) throw new TemplateError(file, line, `undefined variable "${v}"`);
      path = rest;
    } else {
      base = dot; path = w.split('.').slice(1);
    }
    let cur = base, walked = '';
    for (const p of path) {
      if (cur === undefined || cur === null) {
        throw new TemplateError(file, line, `executing "${file}" at <${w}>: nil pointer evaluating interface {}.${p}`);
      }
      cur = isObj(cur) ? cur[p] : undefined;
      walked += '.' + p;
    }
    return cur;
  }

  exec(nodes, dot, file, vars) {
    let out = '';
    for (const n of nodes) {
      if (n.t === 'text') { out += n.v; continue; }
      if (n.t === 'out') {
        const r = this.evalPipeline(n.expr, dot, vars, file, n.line);
        if (!r.silent) out += fmtVal(r.value);
        continue;
      }
      const v = this.evalPipeline(n.expr, dot, vars, file, n.line).value;
      if (n.t === 'if') {
        out += truthy(v) ? this.exec(n.body, dot, file, vars) : n.elseBody ? this.exec(n.elseBody, dot, file, vars) : '';
      } else if (n.t === 'with') {
        out += truthy(v) ? this.exec(n.body, v, file, { ...vars }) : n.elseBody ? this.exec(n.elseBody, dot, file, vars) : '';
      } else if (n.t === 'range') {
        const items = Array.isArray(v) ? v : isObj(v) ? Object.keys(v).sort().map((k) => v[k]) : [];
        if (!items.length && n.elseBody) out += this.exec(n.elseBody, dot, file, vars);
        for (const it of items) out += this.exec(n.body, it, file, { ...vars });
      }
    }
    return out;
  }

  async render() {
    // pre-compute sha256 for any sha256sum usage by a dry pass
    this.shaCache = {};
    const results = {};
    const pass = () => {
      for (const [name, tree] of Object.entries(this.trees)) {
        const base = name.split('/').pop();
        if (base.startsWith('_') || base === 'NOTES.txt') continue;
        results[name] = this.exec(tree, this.ctx, name, { $: this.ctx });
      }
    };
    pass();
    // second pass fills real hashes for sha256sum inputs (keeps renderer synchronous otherwise)
    const pending = [];
    const origSha = this.sha.bind(this);
    this.sha = (s) => { if (!(s in this.shaCache)) pending.push(s); return origSha(s); };
    pass();
    for (const s of pending) this.shaCache[s] = await sha256Hex(s);
    this.sha = (s) => this.shaCache[s];
    pass();
    return results;
  }
}

/**
 * Render a chart given a files map with paths relative to the chart root
 * (Chart.yaml, values.yaml, values-<env>.yaml, templates/*).
 * Returns { manifests: [{file, text}], objects, text, error, values }.
 */
export async function renderChart(files, { env = null, release = 'orders-api', namespace = 'default', extraValues = null } = {}) {
  const chartY = parseDocs(files['Chart.yaml'] || '', 'Chart.yaml');
  if (!files['Chart.yaml']) return { error: { file: 'Chart.yaml', message: 'Chart.yaml file is missing' } };
  if (chartY.error) return { error: chartY.error };
  const chart = chartY.docs[0] || {};
  for (const req of ['apiVersion', 'name', 'version']) {
    if (!chart[req]) return { error: { file: 'Chart.yaml', message: `validation: chart.metadata.${req} is required` } };
  }
  let values = {};
  if (files['values.yaml']) {
    const v = parseDocs(files['values.yaml'], 'values.yaml');
    if (v.error) return { error: v.error };
    values = v.docs[0] || {};
  }
  if (env) {
    const fname = `values-${env}.yaml`;
    if (files[fname] !== undefined) {
      const v = parseDocs(files[fname], fname);
      if (v.error) return { error: v.error };
      values = deepMerge(values, v.docs[0] || {});
    }
  }
  if (extraValues) values = deepMerge(values, extraValues);
  const ctx = {
    Values: values,
    Release: { Name: release, Namespace: namespace, Service: 'Helm', IsInstall: true, IsUpgrade: false, Revision: 1 },
    Chart: { Name: chart.name, Version: chart.version, AppVersion: chart.appVersion, ApiVersion: chart.apiVersion },
    Capabilities: { KubeVersion: { Version: 'v1.32.2', Major: '1', Minor: '32' } },
    Template: { BasePath: `${chart.name}/templates` },
  };
  const tplFiles = Object.fromEntries(Object.entries(files).filter(([k]) => k.startsWith('templates/')));
  let rendered;
  try {
    const r = new Renderer(tplFiles, ctx);
    rendered = await r.render();
  } catch (e) {
    if (e instanceof TemplateError) return { error: { file: e.file, line: e.line, message: e.message }, values };
    return { error: { file: 'templates', message: e.message }, values };
  }
  const manifests = [];
  const objects = [];
  for (const [file, text] of Object.entries(rendered).sort()) {
    if (!text.trim()) continue;
    const p = parseDocs(text, `${chart.name}/${file}`);
    if (p.error) {
      return { error: { file, line: p.error.line, message: `YAML parse error on ${chart.name}/${file}: ${p.error.message}` }, values, manifests: [{ file, text }] };
    }
    if (!p.docs.length) continue;
    manifests.push({ file, text });
    for (const d of p.docs) objects.push(d);
  }
  const textOut = manifests.map((m) => `---\n# Source: ${chart.name}/${m.file}\n${m.text.replace(/^\s*\n/, '').replace(/\s+$/, '')}`).join('\n');
  return { manifests, objects, text: textOut, error: null, values, chart };
}
