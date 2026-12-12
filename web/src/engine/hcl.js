// A small, forgiving HCL2 parser — enough to grade Terraform exercises.
// Produces: { attrs: {name: value}, blocks: [{type, labels, body, line}] }
// Literal values become JS values; anything else (references, function calls,
// conditionals) becomes { expr: '<raw source>' }.

export class HclError extends Error {
  constructor(message, line) { super(message); this.line = line; }
}

function tokenize(src) {
  const toks = [];
  let i = 0, line = 1;
  const push = (type, value) => toks.push({ type, value, line });
  while (i < src.length) {
    const c = src[i];
    if (c === '\n') { push('nl', '\n'); line++; i++; continue; }
    if (c === ' ' || c === '\t' || c === '\r') { i++; continue; }
    if (c === '#' || (c === '/' && src[i + 1] === '/')) { while (i < src.length && src[i] !== '\n') i++; continue; }
    if (c === '/' && src[i + 1] === '*') {
      const end = src.indexOf('*/', i + 2);
      if (end < 0) throw new HclError('unterminated block comment', line);
      line += (src.slice(i, end).match(/\n/g) || []).length; i = end + 2; continue;
    }
    if (c === '<' && src[i + 1] === '<') {
      const m = src.slice(i).match(/^<<(-?)([A-Za-z_]+)\n/);
      if (m) {
        const marker = m[2];
        let j = i + m[0].length;
        const startLine = line; line++;
        const lines = [];
        for (;;) {
          const nl = src.indexOf('\n', j);
          const l = src.slice(j, nl < 0 ? src.length : nl);
          if (l.trim() === marker) { j = nl < 0 ? src.length : nl; break; }
          if (nl < 0) throw new HclError(`unterminated heredoc ${marker}`, startLine);
          lines.push(l); j = nl + 1; line++;
        }
        let body = lines;
        if (m[1] === '-') {
          const ind = Math.min(...lines.filter((l) => l.trim()).map((l) => l.match(/^\s*/)[0].length));
          body = lines.map((l) => l.slice(ind));
        }
        toks.push({ type: 'str', value: body.join('\n') + '\n', line: startLine });
        i = j; continue;
      }
    }
    if (c === '"') {
      let j = i + 1, out = '', depth = 0;
      while (j < src.length) {
        const d = src[j];
        if (d === '\\' && depth === 0) { const n = src[j + 1]; out += n === 'n' ? '\n' : n === 't' ? '\t' : n; j += 2; continue; }
        if ((d === '$' || d === '%') && src[j + 1] === '{') { depth++; out += d + '{'; j += 2; continue; }
        if (d === '}' && depth > 0) { depth--; out += d; j++; continue; }
        if (d === '"' && depth === 0) break;
        if (d === '\n') throw new HclError('unterminated string (missing closing ")', line);
        out += d; j++;
      }
      if (j >= src.length) throw new HclError('unterminated string', line);
      push('str', out); i = j + 1; continue;
    }
    const num = src.slice(i).match(/^-?\d+(\.\d+)?([eE][+-]?\d+)?/);
    if (num && !/[A-Za-z_]/.test(src[i + num[0].length] || '')) { push('num', Number(num[0])); i += num[0].length; continue; }
    const id = src.slice(i).match(/^[A-Za-z_][A-Za-z0-9_\-]*/);
    if (id) { push('id', id[0]); i += id[0].length; continue; }
    const two = src.slice(i, i + 2);
    if (['==', '!=', '>=', '<=', '&&', '||', '=>', '..'].includes(two)) { push('op', two); i += 2; continue; }
    if ('{}[]()=,:.?!<>+-*/%'.includes(c)) { push('p', c); i++; continue; }
    throw new HclError(`unexpected character '${c}'`, line);
  }
  push('eof', null);
  return toks;
}

class Parser {
  constructor(src) { this.src = src; this.t = tokenize(src); this.i = 0; }
  peek(o = 0) { return this.t[this.i + o]; }
  next() { return this.t[this.i++]; }
  skipNl() { while (this.peek().type === 'nl') this.i++; }
  is(type, value) { const t = this.peek(); return t.type === type && (value === undefined || t.value === value); }
  expect(type, value) {
    const t = this.next();
    if (t.type !== type || (value !== undefined && t.value !== value)) {
      throw new HclError(`expected ${value ?? type} but found ${t.value === '\n' ? 'newline' : t.value ?? 'end of file'}`, t.line);
    }
    return t;
  }

  body(closing) {
    const body = { attrs: {}, blocks: [] };
    for (;;) {
      this.skipNl();
      const t = this.peek();
      if (closing && t.type === 'p' && t.value === '}') return body;
      if (t.type === 'eof') {
        if (closing) throw new HclError('missing closing } for block', t.line);
        return body;
      }
      if (t.type !== 'id') throw new HclError(`expected an argument or block name, found '${t.value}'`, t.line);
      const name = this.next();
      if (this.is('p', '=')) {
        this.next();
        if (name.value in body.attrs) throw new HclError(`duplicate argument "${name.value}"`, name.line);
        body.attrs[name.value] = this.expr();
        const after = this.peek();
        if (!(after.type === 'nl' || after.type === 'eof' || (after.type === 'p' && after.value === '}'))) {
          throw new HclError(`unexpected '${after.value}' after argument "${name.value}" (one argument per line)`, after.line);
        }
        continue;
      }
      const labels = [];
      while (this.is('str') || this.is('id')) labels.push(this.next().value);
      if (!this.is('p', '{')) {
        throw new HclError(`expected '=' or '{' after "${name.value}"`, this.peek().line);
      }
      this.next();
      const inner = this.body(true);
      this.expect('p', '}');
      body.blocks.push({ type: name.value, labels, body: inner, line: name.line });
    }
  }

  // Parse a value. Returns JS literal or {expr}.
  expr() {
    this.skipNlInside = false;
    const start = this.i;
    const v = this.primary();
    // If more tokens follow on the same logical expression, treat whole thing as an expression.
    if (this.continuesExpr()) {
      this.i = start;
      return { expr: this.rawUntilEnd() };
    }
    return v;
  }

  continuesExpr() {
    const t = this.peek();
    if (t.type === 'op') return true;
    if (t.type === 'p' && '?+-*/%<>!.['.includes(t.value)) return true;
    return false;
  }

  rawUntilEnd() {
    let depth = 0;
    const parts = [];
    for (;;) {
      const t = this.peek();
      if (t.type === 'eof') break;
      if (depth === 0 && (t.type === 'nl' || (t.type === 'p' && (t.value === '}' || t.value === ',' || t.value === ']')))) break;
      if (t.type === 'p' && '([{'.includes(t.value)) depth++;
      if (t.type === 'p' && ')]}'.includes(t.value)) depth--;
      this.next();
      if (t.type === 'nl') continue;
      parts.push(t.type === 'str' ? JSON.stringify(t.value) : String(t.value));
    }
    return parts.join(' ').replace(/ \. /g, '.').replace(/ ?([()[\]]) ?/g, '$1').replace(/\s+/g, ' ').trim();
  }

  primary() {
    const t = this.peek();
    if (t.type === 'str') { this.next(); return t.value; }
    if (t.type === 'num') { this.next(); return t.value; }
    if (t.type === 'id' && (t.value === 'true' || t.value === 'false')) { this.next(); return t.value === 'true'; }
    if (t.type === 'id' && t.value === 'null') { this.next(); return null; }
    if (t.type === 'p' && (t.value === '[' || t.value === '{')) {
      // for-expressions: [for x in xs : f(x)] / {for k, v in m : k => v}
      let j = this.i + 1;
      while (this.t[j] && this.t[j].type === 'nl') j++;
      if (this.t[j] && this.t[j].type === 'id' && this.t[j].value === 'for') {
        const open = t.value, close = open === '[' ? ']' : '}';
        const s = this.i; this.next(); let d = 1;
        while (d > 0) { const x = this.next(); if (x.type === 'eof') throw new HclError(`unclosed ${open} in for expression`, t.line); if (x.value === open) d++; if (x.value === close) d--; }
        return { expr: this.t.slice(s, this.i).filter((x) => x.type !== 'nl').map((x) => (x.type === 'str' ? JSON.stringify(x.value) : String(x.value))).join(' ') };
      }
      return t.value === '[' ? this.list() : this.object();
    }
    if (t.type === 'id') {
      // reference or function call
      let raw = this.next().value;
      for (;;) {
        if (this.is('p', '.')) { this.next(); const n = this.next(); raw += '.' + n.value; continue; }
        if (this.is('p', '[')) { const s = this.i; this.next(); let d = 1; while (d > 0) { const x = this.next(); if (x.type === 'eof') throw new HclError('unclosed [', t.line); if (x.value === '[') d++; if (x.value === ']') d--; } raw += this.src ? this.tokRaw(s, this.i) : ''; continue; }
        if (this.is('p', '(')) { const s = this.i; this.next(); let d = 1; while (d > 0) { const x = this.next(); if (x.type === 'eof') throw new HclError(`unclosed ( in call to ${raw}`, t.line); if (x.value === '(') d++; if (x.value === ')') d--; } raw += this.tokRaw(s, this.i); continue; }
        break;
      }
      return { expr: raw };
    }
    if (t.type === 'p' && (t.value === '(' || t.value === '!' || t.value === '-')) {
      return { expr: this.rawUntilEnd() };
    }
    throw new HclError(`invalid expression starting with '${t.value === '\n' ? 'newline' : t.value}'`, t.line);
  }

  tokRaw(a, b) {
    return this.t.slice(a, b).filter((x) => x.type !== 'nl').map((x) => (x.type === 'str' ? JSON.stringify(x.value) : String(x.value))).join('').replace(/,/g, ', ');
  }

  list() {
    this.expect('p', '[');
    const out = [];
    for (;;) {
      this.skipNl();
      if (this.is('p', ']')) { this.next(); return out; }
      out.push(this.expr());
      this.skipNl();
      if (this.is('p', ',')) { this.next(); continue; }
      this.skipNl();
      if (this.is('p', ']')) { this.next(); return out; }
      throw new HclError(`expected , or ] in list, found '${this.peek().value}'`, this.peek().line);
    }
  }

  object() {
    this.expect('p', '{');
    const out = {};
    for (;;) {
      this.skipNl();
      if (this.is('p', '}')) { this.next(); return out; }
      const k = this.next();
      let key = k.value;
      if (k.type === 'p' && k.value === '(') { // (expr) = value
        let d = 1; key = '('; while (d > 0) { const x = this.next(); if (x.value === '(') d++; if (x.value === ')') d--; key += x.value; }
      } else if (!['id', 'str', 'num'].includes(k.type)) throw new HclError(`invalid object key '${k.value}'`, k.line);
      while (this.is('p', '.')) { this.next(); key += '.' + this.next().value; }
      if (this.is('p', '=') || this.is('p', ':')) this.next();
      else throw new HclError(`expected = after object key "${key}"`, this.peek().line);
      out[key] = this.expr();
      if (this.is('p', ',')) this.next();
    }
  }
}

export function parseHcl(src, file = 'main.tf') {
  try {
    return { body: new Parser(src).body(false), error: null };
  } catch (e) {
    if (e instanceof HclError) return { body: { attrs: {}, blocks: [] }, error: { file, line: e.line, message: e.message } };
    throw e;
  }
}

/** Stringify any parsed value for loose comparisons in checks. */
export function raw(v) {
  if (v && typeof v === 'object' && 'expr' in v) return v.expr;
  if (typeof v === 'string') return v;
  return JSON.stringify(v);
}

/** Query helper over one or more parsed .tf files. */
export class Tf {
  constructor(bodies = []) {
    this.blocks = bodies.flatMap((b) => b.blocks);
    this.attrs = Object.assign({}, ...bodies.map((b) => b.attrs));
  }
  all(type) { return this.blocks.filter((b) => b.type === type); }
  resources(rtype) { return this.all('resource').filter((b) => !rtype || b.labels[0] === rtype); }
  resource(rtype, name) { return this.all('resource').find((b) => b.labels[0] === rtype && (!name || b.labels[1] === name)); }
  data(dtype, name) { return this.all('data').find((b) => b.labels[0] === dtype && (!name || b.labels[1] === name)); }
  variable(name) { return this.all('variable').find((b) => b.labels[0] === name); }
  output(name) { return this.all('output').find((b) => b.labels[0] === name); }
  module(name) { return this.all('module').find((b) => !name || b.labels[0] === name); }
  provider(name) { return this.all('provider').find((b) => b.labels[0] === name); }
  terraform() { return this.all('terraform')[0]; }
  requiredProviders() {
    const t = this.terraform();
    const rp = t && t.body.blocks.find((b) => b.type === 'required_providers');
    return rp ? rp.body.attrs : {};
  }
  static attr(block, name) { return block ? block.body.attrs[name] : undefined; }
  static sub(block, type) { return block ? block.body.blocks.filter((b) => b.type === type) : []; }
}
