// Small helpers shared by the engine.

/** Safe deep getter: get(obj, 'spec.template.spec.containers[0].image') */
export function get(obj, path, dflt) {
  if (obj == null) return dflt;
  const parts = String(path)
    .replace(/\[(\d+)\]/g, '.$1')
    .split('.')
    .filter(Boolean);
  let cur = obj;
  for (const p of parts) {
    if (cur == null) return dflt;
    cur = cur[p];
  }
  return cur === undefined ? dflt : cur;
}

export function isObj(v) {
  return v !== null && typeof v === 'object' && !Array.isArray(v);
}

/** Helm-style deep merge: maps merge, everything else (incl. arrays) is replaced. */
export function deepMerge(base, over) {
  if (!isObj(base) || !isObj(over)) return over === undefined ? base : over;
  const out = { ...base };
  for (const [k, v] of Object.entries(over)) {
    if (v === null) { delete out[k]; continue; }
    out[k] = isObj(v) && isObj(base[k]) ? deepMerge(base[k], v) : v;
  }
  return out;
}

/** Parse a Kubernetes quantity into a number (cores for cpu, bytes for memory). */
export function parseQuantity(q) {
  if (q == null || q === '') return null;
  if (typeof q === 'number') return q;
  const m = String(q).trim().match(/^([0-9.]+)\s*([a-zA-Z]*)$/);
  if (!m) return NaN;
  const n = parseFloat(m[1]);
  const suf = m[2];
  const bin = { Ki: 2 ** 10, Mi: 2 ** 20, Gi: 2 ** 30, Ti: 2 ** 40 };
  const dec = { k: 1e3, K: 1e3, M: 1e6, G: 1e9, T: 1e12, m: 1e-3, '': 1 };
  if (suf in bin) return n * bin[suf];
  if (suf in dec) return n * dec[suf];
  return NaN;
}

export const MI = 2 ** 20;

/** Deterministic pseudo-random suffix so simulated pod names are stable between runs. */
export function hashSuffix(seed, len = 5) {
  let h = 2166136261;
  for (const ch of String(seed)) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); }
  const alphabet = 'bcdfghjklmnpqrstvwxz2456789';
  let out = '';
  for (let i = 0; i < len; i++) {
    h = Math.imul(h ^ (h >>> 13), 2654435761) >>> 0;
    out += alphabet[h % alphabet.length];
  }
  return out;
}

export function pad(s, n) {
  s = String(s);
  return s.length >= n ? s + ' ' : s + ' '.repeat(n - s.length);
}

/** Render rows as a kubectl-style table. */
export function table(headers, rows) {
  const widths = headers.map((h, i) => Math.max(h.length, ...rows.map((r) => String(r[i] ?? '').length)) + 3);
  const line = (r) => r.map((c, i) => (i === r.length - 1 ? String(c ?? '') : String(c ?? '').padEnd(widths[i]))).join('');
  return [line(headers), ...rows.map(line)].join('\n');
}
