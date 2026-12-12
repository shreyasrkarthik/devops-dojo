// CodeMirror 6 wrapper: one EditorView, one EditorState per file (keeps undo history per file).
import { EditorView, basicSetup } from 'codemirror';
import { EditorState, Prec } from '@codemirror/state';
import { keymap } from '@codemirror/view';
import { indentWithTab } from '@codemirror/commands';
import { yaml } from '@codemirror/lang-yaml';
import { StreamLanguage, HighlightStyle, syntaxHighlighting, indentUnit } from '@codemirror/language';
import { setDiagnostics } from '@codemirror/lint';
import { tags as t } from '@lezer/highlight';

const hcl = StreamLanguage.define({
  name: 'hcl',
  startState: () => ({ inString: false, heredoc: null }),
  token(stream, st) {
    if (st.heredoc) {
      if (stream.sol() && stream.match(new RegExp(`^\\s*${st.heredoc}\\s*$`))) { st.heredoc = null; return 'keyword'; }
      stream.skipToEnd(); return 'string';
    }
    if (stream.eatSpace()) return null;
    if (stream.match('#') || stream.match('//')) { stream.skipToEnd(); return 'comment'; }
    if (stream.match('/*')) { while (!stream.eol() && !stream.match('*/')) stream.next(); return 'comment'; }
    const hd = stream.match(/^<<-?([A-Za-z_]+)/);
    if (hd) { st.heredoc = hd[1]; return 'keyword'; }
    if (stream.peek() === '"') {
      stream.next();
      let depth = 0;
      while (!stream.eol()) {
        const ch = stream.next();
        if (ch === '\\') { stream.next(); continue; }
        if (ch === '$' && stream.peek() === '{') depth++;
        if (ch === '}' && depth) depth--;
        if (ch === '"' && !depth) break;
      }
      return 'string';
    }
    if (stream.match(/^-?\d+(\.\d+)?/)) return 'number';
    if (stream.match(/^(true|false|null)\b/)) return 'atom';
    if (stream.sol() || /^\s*$/.test(stream.string.slice(0, stream.pos))) {
      if (stream.match(/^(resource|data|variable|output|locals|module|provider|terraform|required_providers|backend|moved|import|lifecycle|dynamic)\b/)) return 'keyword';
    }
    if (stream.match(/^(for|in|if)\b/)) return 'keyword';
    if (stream.match(/^[A-Za-z_][\w-]*(?=\s*=(?!=))/)) return 'propertyName';
    if (stream.match(/^[A-Za-z_][\w-]*(?=\s*\()/)) return 'variableName.function';
    if (stream.match(/^[A-Za-z_][\w.\-[\]*]*/)) return 'variableName';
    stream.next();
    return null;
  },
});

const style = HighlightStyle.define([
  { tag: [t.keyword, t.definitionKeyword], color: 'var(--syn-key)', fontWeight: '600' },
  { tag: [t.propertyName, t.definition(t.propertyName)], color: 'var(--syn-prop)' },
  { tag: [t.string, t.special(t.string)], color: 'var(--syn-str)' },
  { tag: [t.number, t.bool, t.atom, t.null], color: 'var(--syn-num)' },
  { tag: [t.comment, t.lineComment, t.blockComment], color: 'var(--syn-com)', fontStyle: 'italic' },
  { tag: [t.function(t.variableName)], color: 'var(--syn-fn)' },
  { tag: [t.meta, t.processingInstruction, t.punctuation, t.separator], color: 'var(--syn-punc)' },
  { tag: [t.typeName, t.labelName, t.tagName], color: 'var(--syn-prop)' },
]);

const theme = EditorView.theme({
  '&': { height: '100%', fontSize: '13.5px', backgroundColor: 'var(--ed-bg)', color: 'var(--ed-ink)' },
  '.cm-scroller': { fontFamily: 'var(--mono)', lineHeight: '1.6' },
  '.cm-content': { caretColor: 'var(--ed-ink)', padding: '10px 0' },
  '.cm-gutters': { backgroundColor: 'var(--ed-bg)', color: 'var(--ed-gutter)', border: 'none' },
  '.cm-activeLine, .cm-activeLineGutter': { backgroundColor: 'var(--ed-active)' },
  '&.cm-focused .cm-selectionBackground, .cm-selectionBackground, ::selection': { backgroundColor: 'var(--ed-sel) !important' },
  '.cm-cursor': { borderLeftColor: 'var(--ed-ink)' },
  '&.cm-focused': { outline: 'none' },
  '.cm-tooltip': { backgroundColor: 'var(--panel)', color: 'var(--ink)', border: '1px solid var(--line)' },
  '.cm-panels': { backgroundColor: 'var(--panel)', color: 'var(--ink)' },
  '.cm-lintRange-error': { backgroundImage: 'none', textDecoration: 'underline wavy #e5484d' },
});

function langFor(name) {
  if (/\.(tf|tfvars|hcl)$/.test(name)) return [hcl];
  if (/\.(ya?ml|tpl)$/.test(name)) return [yaml()];
  return [];
}

export class Editor {
  constructor(host, onChange, onRun) {
    this.states = new Map();
    this.onChange = onChange;
    this.onRun = onRun;
    this.current = null;
    this.view = new EditorView({ parent: host, state: EditorState.create({ doc: '' }) });
  }
  extensions(name) {
    return [
      basicSetup,
      Prec.highest(keymap.of([
        { key: 'Mod-Enter', run: () => { this.onRun(); return true; } },
        { key: 'Mod-s', run: () => { this.onRun(); return true; } },
        indentWithTab,
      ])),
      indentUnit.of('  '),
      EditorState.tabSize.of(2),
      theme,
      syntaxHighlighting(style),
      ...langFor(name),
      EditorView.lineWrapping,
      EditorView.updateListener.of((u) => { if (u.docChanged) this.onChange(this.current, u.state.doc.toString()); }),
    ];
  }
  /** Replace all files (new lesson). */
  load(files) {
    this.states.clear();
    for (const [name, text] of Object.entries(files)) this.states.set(name, EditorState.create({ doc: text, extensions: this.extensions(name) }));
  }
  show(name) {
    if (this.current && this.states.has(this.current)) this.states.set(this.current, this.view.state);
    this.current = name;
    this.view.setState(this.states.get(name) || EditorState.create({ doc: '', extensions: this.extensions(name) }));
  }
  setFile(name, text) {
    const st = EditorState.create({ doc: text, extensions: this.extensions(name) });
    this.states.set(name, st);
    if (this.current === name) this.view.setState(st);
  }
  value(name) {
    if (name === this.current) return this.view.state.doc.toString();
    return this.states.get(name)?.doc.toString() ?? '';
  }
  all() {
    if (this.current) this.states.set(this.current, this.view.state);
    return Object.fromEntries([...this.states].map(([k, s]) => [k, s.doc.toString()]));
  }
  /** Mark parse errors inline. errors: [{file, line, message}] */
  diagnose(errors) {
    const doc = this.view.state.doc;
    const mine = errors.filter((e) => e.line && (e.file === this.current || this.current.endsWith(e.file)));
    const diags = mine.filter((e) => e.line <= doc.lines).map((e) => { const l = doc.line(e.line); return { from: l.from, to: Math.max(l.to, l.from + 1) > doc.length ? doc.length : Math.max(l.to, l.from), severity: 'error', message: e.message }; });
    this.view.dispatch(setDiagnostics(this.view.state, diags));
  }
  focus() { this.view.focus(); }
}
