import * as yaml from 'js-yaml';

/**
 * Parse a (possibly multi-document) YAML string.
 * Returns { docs, error } where error = { message, line, file } on failure.
 */
export function parseDocs(text, file = 'input.yaml') {
  if (/^\t/m.test(text)) {
    const line = text.split('\n').findIndex((l) => /^\t/.test(l)) + 1;
    return { docs: [], error: { file, line, message: 'found a tab character used for indentation (YAML only allows spaces)' } };
  }
  try {
    const docs = yaml.loadAll(text).filter((d) => d !== null && d !== undefined);
    return { docs, error: null };
  } catch (e) {
    return {
      docs: [],
      error: { file, line: e.mark ? e.mark.line + 1 : null, message: e.reason || e.message },
    };
  }
}

/** Like `helm`'s toYaml: sorted keys, no line wrapping, no trailing newline. */
export function toYaml(v) {
  if (v === undefined || v === null) return 'null';
  return yaml.dump(v, { sortKeys: true, lineWidth: -1, noRefs: true }).replace(/\n$/, '');
}

export function dump(v) {
  return yaml.dump(v, { lineWidth: -1, noRefs: true });
}
