import { marked } from 'marked';
import { LESSONS } from '../content/generated.js';
import { MODULES } from '../content/modules.js';
import { grade } from '../engine/grade.js';
import { Store } from './storage.js';
import { Editor } from './editor.js';

const REPO = 'https://github.com/shreyasrkarthik/devops-dojo';
const $ = (s, r = document) => r.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const byId = new Map(LESSONS.map((l, i) => [l.id, { ...l, index: i }]));
const TYPE_LABEL = { code: 'Lesson', debug: 'Debug', quiz: 'Quiz', boss: 'Boss fight' };
const LEVELS = [[0, 'Junior'], [150, 'Associate'], [350, 'Engineer'], [600, 'Senior'], [850, 'Staff'], [1100, 'Principal']];

marked.setOptions({ gfm: true, breaks: false });
const md = (s) => marked.parse(s || '');

// ---------------- state ----------------
const S = {
  view: 'home',
  lesson: null,
  activeFile: null,
  result: null,
  outTab: 'checks',
  pane: 'learn', // mobile: learn | code | output
  running: false,
  quizPick: {},
  quizChecked: false,
};
const store = new Store(setSync);
let editor;
let saveTimer;

// ---------------- derived ----------------
function lessonXp(l) {
  const p = store.lesson(l.id);
  if (p?.status !== 'passed') return 0;
  return p.revealed ? Math.ceil(l.xp / 2) : l.xp;
}
function totalXp() { return LESSONS.reduce((s, l) => s + lessonXp(l), 0); }
function maxXp() { return LESSONS.reduce((s, l) => s + l.xp, 0); }
function level(xp) {
  let i = 0;
  while (i + 1 < LEVELS.length && xp >= LEVELS[i + 1][0]) i++;
  const next = LEVELS[i + 1];
  return { n: i + 1, name: LEVELS[i][1], floor: LEVELS[i][0], next: next ? next[0] : null };
}
function passedCount() { return LESSONS.filter((l) => store.lesson(l.id)?.status === 'passed').length; }
function streak() {
  const days = new Set(store.progress.days || []);
  let n = 0;
  const d = new Date();
  const key = (x) => `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
  if (!days.has(key(d))) d.setDate(d.getDate() - 1);
  while (days.has(key(d))) { n++; d.setDate(d.getDate() - 1); }
  return n;
}
function nextLesson() {
  return LESSONS.find((l) => store.lesson(l.id)?.status !== 'passed') || LESSONS[LESSONS.length - 1];
}
function moduleStats(m) {
  const ls = LESSONS.filter((l) => l.module === m.id);
  return { ls, done: ls.filter((l) => store.lesson(l.id)?.status === 'passed').length };
}

// ---------------- sync chip ----------------
function setSync(state) {
  const el = $('#sync');
  if (!el) return;
  const t = { local: 'Saved in this browser', cloud: 'Synced to your account', saving: 'Saving…', connecting: 'Connecting…', nostore: 'Not saved (storage blocked)' }[state] || '';
  el.textContent = t;
  el.dataset.state = state;
}

// ---------------- top bar & sidebar ----------------
function renderTop() {
  const xp = totalXp();
  const lv = level(xp);
  const pct = lv.next ? Math.round(((xp - lv.floor) / (lv.next - lv.floor)) * 100) : 100;
  $('#stats').innerHTML = `
    <span class="stat" title="Lessons completed"><b>${passedCount()}</b>/${LESSONS.length}</span>
    <span class="stat lv" title="${lv.next ? `${lv.next - xp} XP to next level` : 'Max level'}">
      <span>Lv ${lv.n} · ${lv.name}</span><span class="bar"><i style="width:${pct}%"></i></span><b>${xp} XP</b>
    </span>
    <span class="stat" title="Days in a row with practice">🔥 <b>${streak()}</b></span>`;
}

function renderSide() {
  const cur = S.lesson?.id;
  $('#side').innerHTML = `
    <a class="home-link ${S.view === 'home' ? 'on' : ''}" href="#home">Course overview</a>
    ${MODULES.map((m) => {
      const { ls, done } = moduleStats(m);
      const open = ls.some((l) => l.id === cur) || (!cur && m.id === nextLesson().module);
      return `<details class="mod" ${open ? 'open' : ''}>
        <summary><span class="mi">${m.icon}</span><span class="mt">${esc(m.title)}</span><span class="mc">${done}/${ls.length}</span></summary>
        <ol>${ls.map((l) => {
          const st = store.lesson(l.id)?.status;
          return `<li><a href="#${l.id}" class="${l.id === cur ? 'on' : ''}" data-st="${st || ''}"><span class="dot" aria-hidden="true"></span><span>${esc(l.title)}</span>${l.type !== 'code' ? `<em class="tag t-${l.type}">${TYPE_LABEL[l.type]}</em>` : ''}</a></li>`;
        }).join('')}</ol>
      </details>`;
    }).join('')}
    <div class="side-foot">
      <button class="link" data-act="export">Export / import progress</button>
      <a class="link" href="${REPO}">GitHub repo &amp; KIND lab kit ↗</a>
    </div>`;
}

// ---------------- home ----------------
function renderHome() {
  S.view = 'home';
  S.lesson = null;
  document.body.dataset.view = 'home';
  const xp = totalXp();
  const nl = nextLesson();
  const done = passedCount();
  $('#main').innerHTML = `
  <section class="hero">
    <div class="field">
      <p class="kicker">DevOps Dojo · Kubernetes, Helm &amp; Terraform for backend engineers</p>
      <h1>${done ? `${done} of ${LESSONS.length} lessons done.` : 'Ship Go and Java services to Kubernetes like a senior engineer.'}</h1>
      <p class="sub">${done ? `${xp} of ${maxXp()} XP. Next up: <b>${esc(nl.title)}</b>.` : `${LESSONS.length} hands-on lessons. Write real manifests, charts and Terraform; a simulated cluster answers exactly like <code>kubectl</code>. Replay any lesson on your own KIND cluster when you want the real thing.`}</p>
      <a class="btn big" href="#${nl.id}">${done ? 'Continue' : 'Start the first lesson'} →</a>
    </div>
    <div class="chart" aria-label="Progress by module">
      ${MODULES.map((m) => {
        const { ls, done: d } = moduleStats(m);
        return `<a class="row" href="#${(ls.find((l) => store.lesson(l.id)?.status !== 'passed') || ls[0]).id}">
          <span class="rl">${m.icon} ${esc(m.title)}</span>
          <span class="rb"><i style="width:${(d / ls.length) * 100}%"></i></span>
          <span class="rn">${d}/${ls.length}</span></a>`;
      }).join('')}
    </div>
  </section>
  <section class="how">
    <div><h3>Learn the why</h3><p>Every lesson opens with the mental model and the production trade-offs, not just the YAML.</p></div>
    <div><h3>Write it by hand</h3><p>Multi-file editor for manifests, Helm charts, Terraform and CI pipelines. <kbd>⌘/Ctrl</kbd>+<kbd>Enter</kbd> runs the checks.</p></div>
    <div><h3>Read real cluster output</h3><p>The simulator reproduces API-server errors, pod statuses, events, endpoints and <code>curl</code> through Ingress.</p></div>
    <div><h3>Optional: run it on KIND</h3><p>Each lesson has <code>make apply</code> / <code>make verify</code> in the lab kit, the same Go and Java apps on a real cluster.</p></div>
  </section>
  <section class="mods">
    ${MODULES.map((m) => {
      const { ls, done: d } = moduleStats(m);
      return `<article class="modcard"><h3><span>${m.icon}</span> ${esc(m.title)}</h3><p>${esc(m.blurb)}</p>
        <ol>${ls.map((l) => `<li data-st="${store.lesson(l.id)?.status || ''}"><a href="#${l.id}">${esc(l.title)}</a></li>`).join('')}</ol>
        <p class="mm">${d}/${ls.length} done</p></article>`;
    }).join('')}
  </section>`;
  renderSide();
  renderTop();
  window.scrollTo(0, 0);
}

// ---------------- lesson ----------------
function filesFor(l) {
  const saved = store.lesson(l.id)?.files;
  return { ...l.files, ...(saved || {}) };
}

function localPanel(l) {
  if (!l.local) return `<p class="muted">This lesson has no cluster step${l.type === 'quiz' ? ' (it is a quiz)' : ' (it runs in CI, not in a cluster)'}.</p>`;
  const needs = l.local.needs || [];
  const extra = needs.filter((n) => ['argocd', 'argo-rollouts'].includes(n));
  return `
  <p>Optional: run this lesson for real on a local <a href="https://kind.sigs.k8s.io/">KIND</a> cluster. You need Docker, kind, kubectl, helm${l.local.terraform ? ' and terraform' : ''}. The checks are the same ones as here.</p>
  <pre class="cmd"><code># once
git clone ${REPO}.git && cd devops-dojo/lab
make cluster        # KIND + ingress-nginx + metrics-server + app images${extra.length ? `\nmake ${extra.join(' ')}   # extra controller for this lesson` : ''}

# this lesson
make start  L=${l.dir}    # copy the starter into lessons/${l.dir}/work
make check  L=${l.dir}    # same checks as the website, offline
make apply  L=${l.dir}    # apply your work to the cluster
make verify L=${l.dir}    # real rollout / curl / wait checks
make clean  L=${l.dir}</code></pre>
  <div class="row-btns"><button class="btn ghost" data-act="copy-script">Copy my current files as a script</button></div>
  <p class="muted small">The script writes your editor files into <code>lessons/${l.dir}/work</code> so you can skip retyping.</p>`;
}

function renderLesson(id) {
  const l = byId.get(id);
  if (!l) return renderHome();
  S.view = 'lesson';
  S.lesson = l;
  S.result = null;
  S.outTab = 'checks';
  S.quizPick = { ...(store.lesson(l.id)?.quiz || {}) };
  S.quizChecked = store.lesson(l.id)?.status === 'passed';
  document.body.dataset.view = 'lesson';
  const mod = MODULES.find((m) => m.id === l.module);
  const st = store.lesson(l.id);
  const prev = LESSONS[l.index - 1];
  const next = LESSONS[l.index + 1];
  $('#main').innerHTML = `
  <div class="lesson" data-pane="${S.pane}">
    <nav class="panes" aria-label="Lesson panes">
      <button data-pane="learn">Learn</button><button data-pane="code">${l.type === 'quiz' ? 'Quiz' : 'Code'}</button>${l.type === 'quiz' ? '' : '<button data-pane="output">Output</button>'}
    </nav>
    <article class="learn">
      <p class="crumbs"><a href="#home">Course</a> / ${mod.icon} ${esc(mod.title)} · ${l.index + 1} of ${LESSONS.length}</p>
      <h1>${esc(l.title)}</h1>
      <p class="meta"><span class="tag t-${l.type}">${TYPE_LABEL[l.type]}</span> <span>${l.xp} XP</span> ${st?.status === 'passed' ? '<span class="tag t-done">Completed</span>' : ''}</p>
      <div class="prose">${md(l.theory)}</div>
      <section class="task"><h2>Your task</h2><div class="prose">${md(l.task)}</div></section>
      ${l.type !== 'quiz' ? `<details class="local"><summary>Run it on a real KIND cluster (optional)</summary>${localPanel(l)}</details>` : ''}
      <nav class="pn">${prev ? `<a href="#${prev.id}">← ${esc(prev.title)}</a>` : '<span></span>'}${next ? `<a href="#${next.id}">${esc(next.title)} →</a>` : ''}</nav>
    </article>
    ${l.type === 'quiz' ? renderQuizHtml(l) : `
    <section class="bench">
      <div class="files" role="tablist"></div>
      <div class="edwrap"><div id="ed"></div></div>
      <div class="toolbar">
        <button class="btn" data-act="run" title="⌘/Ctrl + Enter">▶ Run checks</button>
        <button class="btn ghost" data-act="reset-file">Reset file</button>
        <button class="btn ghost" data-act="solution">${st?.revealed ? 'Solution shown' : 'Show solution'}</button>
        <span class="tb-note" id="tbnote"></span>
      </div>
    </section>
    <section class="out">
      <div class="otabs" role="tablist"></div>
      <div class="obody" id="obody"><p class="muted pad">Press <b>Run checks</b> to apply your files to the simulated cluster.</p></div>
    </section>`}
  </div>`;
  if (l.type !== 'quiz') mountEditor(l);
  else bindQuiz(l);
  renderSide();
  renderTop();
  $('#main').scrollTo?.(0, 0);
  window.scrollTo(0, 0);
  if (!st) store.patchLesson(l.id, { status: 'started' });
}

// ---------------- editor / files ----------------
function mountEditor(l) {
  const files = filesFor(l);
  const names = Object.keys(files);
  editor = new Editor($('#ed'), onEdit, run);
  editor.load(files);
  S.activeFile = names[0];
  editor.show(S.activeFile);
  renderFileTabs();
}

function renderFileTabs() {
  const names = Object.keys(S.lesson.files);
  $('.files').innerHTML = names.map((n) => `<button role="tab" aria-selected="${n === S.activeFile}" data-file="${esc(n)}">${esc(n)}</button>`).join('');
}

function onEdit(name, text) {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    const l = S.lesson;
    if (!l) return;
    const all = editor.all();
    const changed = Object.fromEntries(Object.entries(all).filter(([k, v]) => l.files[k] !== v));
    store.patchLesson(l.id, { files: changed, status: store.lesson(l.id)?.status === 'passed' ? 'passed' : 'started' });
  }, 700);
}

// ---------------- output ----------------
function colorize(text) {
  return esc(text)
    .replace(/^(\$ .*)$/gm, '<span class="p">$1</span>')
    .replace(/^(# .*)$/gm, '<span class="c">$1</span>')
    .replace(/\b(Running|Completed|Complete|Bound|created|configured|Synced|Healthy)\b/g, '<span class="ok">$1</span>')
    .replace(/\b(Error|error|Failed|FailedMount|FailedScheduling|FailedCreate|BackOff|CrashLoopBackOff|ImagePullBackOff|ErrImagePull|CreateContainerConfigError|OOMKilled|Pending|ContainerCreating|Unhealthy|Warning|BackoffLimitExceeded|ProvisioningFailed|forbidden|invalid|refused|not found)\b/g, '<span class="bad">$1</span>')
    .replace(/(&lt;none&gt;|&lt;unknown&gt;)/g, '<span class="warn">$1</span>')
    .replace(/^(\s*[+] .*)$/gm, '<span class="ok">$1</span>')
    .replace(/^(│.*|╷|╵)$/gm, '<span class="bad">$1</span>');
}

function renderOut() {
  const r = S.result;
  const tabs = [['checks', r ? `Checks ${r.results.filter((x) => x.pass).length}/${r.results.length}` : 'Checks']];
  if (r?.outputs.kubectl) tabs.push(['kubectl', 'kubectl']);
  if (r?.outputs.helm) tabs.push(['helm', 'helm template']);
  if (r?.outputs.terraform) tabs.push(['terraform', 'terraform plan']);
  if (!tabs.some(([k]) => k === S.outTab)) S.outTab = 'checks';
  $('.otabs').innerHTML = tabs.map(([k, label]) => `<button role="tab" data-otab="${k}" aria-selected="${k === S.outTab}">${label}</button>`).join('');
  const body = $('#obody');
  if (!r) return;
  if (S.outTab === 'checks') {
    const passed = r.passed;
    const l = S.lesson;
    const st = store.lesson(l.id);
    body.innerHTML = `
      ${passed ? `<div class="win"><b>Passed.</b> +${st?.revealed ? Math.ceil(l.xp / 2) : l.xp} XP${st?.revealed ? ' (half, solution was shown)' : ''}. ${LESSONS[l.index + 1] ? `<a class="btn" href="#${LESSONS[l.index + 1].id}">Next lesson →</a>` : 'Course complete.'}</div>` : ''}
      <ul class="checks">${r.results.map((c) => `
        <li class="${c.pass ? 'pass' : 'fail'}">
          <span class="ic" aria-label="${c.pass ? 'passed' : 'failed'}">${c.pass ? '✓' : '✗'}</span>
          <div><span class="cm">${md(c.msg).replace(/^<p>|<\/p>\n?$/g, '')}</span>
          ${!c.pass && c.detail ? `<pre class="cd">${esc(c.detail)}</pre>` : ''}
          ${!c.pass && c.hint ? `<details class="hint"><summary>Hint</summary>${md(c.hint)}</details>` : ''}</div>
        </li>`).join('')}</ul>`;
  } else {
    body.innerHTML = `<pre class="term">${colorize(r.outputs[S.outTab] || '')}</pre>`;
  }
}

async function run() {
  if (S.running || !S.lesson || S.lesson.type === 'quiz') return;
  S.running = true;
  const btn = $('[data-act="run"]');
  if (btn) { btn.disabled = true; btn.textContent = 'Applying…'; }
  const l = S.lesson;
  try {
    const files = editor.all();
    const r = await grade(l, files);
    S.result = r;
    editor.diagnose(r.errors || []);
    const prev = store.lesson(l.id) || {};
    const changed = Object.fromEntries(Object.entries(files).filter(([k, v]) => l.files[k] !== v));
    const patch = { files: changed, attempts: (prev.attempts || 0) + 1, touch: true };
    if (r.passed) { patch.status = 'passed'; patch.passedAt = prev.passedAt || Date.now(); }
    else patch.status = prev.status === 'passed' ? 'passed' : 'started';
    store.patchLesson(l.id, patch);
    if (r.passed && !prev.status?.includes('passed')) S.outTab = 'checks';
    else if (!r.passed && S.outTab === 'checks' && r.results.every((x) => x.id !== '_parse') && r.outputs.kubectl && !prev.attempts) S.outTab = 'checks';
    if (window.matchMedia('(max-width: 900px)').matches) setPane('output');
    renderOut();
    renderTop();
    renderSide();
    const note = $('#tbnote');
    if (note) note.textContent = r.passed ? 'All checks pass' : `${r.results.filter((x) => !x.pass).length} check(s) failing`;
  } finally {
    S.running = false;
    if (btn) { btn.disabled = false; btn.textContent = '▶ Run checks'; }
  }
}

// ---------------- quiz ----------------
function renderQuizHtml(l) {
  return `<section class="bench quiz"><form id="quiz">
    ${l.quiz.map((q, i) => {
      const pick = S.quizPick[i];
      const show = S.quizChecked && pick !== undefined;
      return `<fieldset class="q ${show ? (pick === q.answer ? 'right' : 'wrong') : ''}">
        <legend><span>${i + 1}</span> ${md(q.q).replace(/^<p>|<\/p>\n?$/g, '')}</legend>
        ${q.options.map((o, j) => `<label class="opt ${show && j === q.answer ? 'ans' : ''}"><input type="radio" name="q${i}" value="${j}" ${pick === j ? 'checked' : ''}> <span>${md(o).replace(/^<p>|<\/p>\n?$/g, '')}</span></label>`).join('')}
        ${show ? `<div class="why">${pick === q.answer ? '✓ ' : '✗ '}${md(q.explain)}</div>` : ''}
      </fieldset>`;
    }).join('')}
    <div class="toolbar"><button class="btn" type="submit">Check answers</button><span class="tb-note" id="qnote"></span></div>
  </form></section>`;
}

function bindQuiz(l) {
  const form = $('#quiz');
  form.addEventListener('change', (e) => {
    const m = e.target.name?.match(/^q(\d+)$/);
    if (m) { S.quizPick[m[1]] = Number(e.target.value); }
  });
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    S.quizChecked = true;
    const right = l.quiz.filter((q, i) => S.quizPick[i] === q.answer).length;
    const all = right === l.quiz.length;
    const prev = store.lesson(l.id) || {};
    store.patchLesson(l.id, { quiz: S.quizPick, attempts: (prev.attempts || 0) + 1, status: all ? 'passed' : prev.status === 'passed' ? 'passed' : 'started', touch: true, ...(all && !prev.passedAt ? { passedAt: Date.now() } : {}) });
    const sec = form.closest('.bench');
    sec.outerHTML = renderQuizHtml(l);
    bindQuiz(l);
    $('#qnote').innerHTML = all ? `<b>All correct, +${l.xp} XP.</b> ${LESSONS[l.index + 1] ? `<a class="btn" href="#${LESSONS[l.index + 1].id}">Next lesson →</a>` : ''}` : `${right}/${l.quiz.length} correct. Read the explanations and try again.`;
    renderTop();
    renderSide();
  });
}

// ---------------- modal ----------------
function modal(html, onMount) {
  const d = $('#modal');
  d.innerHTML = `<div class="mbox" role="dialog" aria-modal="true">${html}</div>`;
  d.hidden = false;
  d.onclick = (e) => { if (e.target === d || e.target.dataset.close !== undefined) close(); };
  function close() { d.hidden = true; d.innerHTML = ''; }
  onMount?.(d, close);
  d.querySelector('button, textarea')?.focus();
}

function exportDialog() {
  const json = JSON.stringify(store.progress, null, 1);
  modal(`<h2>Export or import progress</h2>
    <p>Progress is saved automatically ${store.mode === 'cloud' ? 'to your account' : 'in this browser'}. Copy this JSON to back it up or move it elsewhere; paste a backup and press Import to restore it (newest lesson wins).</p>
    <textarea id="pjson" rows="10" spellcheck="false">${esc(json)}</textarea>
    <div class="row-btns"><button class="btn" data-x="copy">Copy</button><button class="btn ghost" data-x="import">Import pasted JSON</button><button class="btn ghost" data-x="reset">Reset all progress…</button><button class="btn ghost" data-close>Close</button></div>
    <p class="muted small" id="pmsg"></p>`, (d, close) => {
    d.querySelector('[data-x=copy]').onclick = async () => { try { await navigator.clipboard.writeText($('#pjson').value); $('#pmsg').textContent = 'Copied.'; } catch { $('#pjson').select(); $('#pmsg').textContent = 'Select-all is on; press ⌘/Ctrl+C.'; } };
    d.querySelector('[data-x=import]').onclick = () => {
      try {
        const p = JSON.parse($('#pjson').value);
        if (!p || typeof p.lessons !== 'object') throw new Error('not a progress file');
        const { mergeProgressFn } = window.__dojo;
        store.replaceAll(mergeProgressFn(store.progress, p));
        $('#pmsg').textContent = 'Imported.';
        route();
      } catch (e) { $('#pmsg').textContent = `Could not import: ${e.message}`; }
    };
    d.querySelector('[data-x=reset]').onclick = (e) => {
      if (e.target.dataset.armed) { store.replaceAll({ v: 1, lessons: {}, days: [] }); close(); route(); return; }
      e.target.dataset.armed = '1';
      e.target.textContent = 'Click again to erase everything';
    };
  });
}

function solutionDialog() {
  const l = S.lesson;
  const st = store.lesson(l.id);
  const load = () => {
    for (const [k, v] of Object.entries(l.solution)) editor.setFile(k, v);
    editor.show(S.activeFile);
    store.patchLesson(l.id, { revealed: st?.status !== 'passed' ? true : st.revealed, files: Object.fromEntries(Object.entries(l.solution).filter(([k, v]) => l.files[k] !== v)) });
    $('[data-act="solution"]').textContent = 'Solution shown';
  };
  if (st?.revealed || st?.status === 'passed') return load();
  modal(`<h2>Show the reference solution?</h2>
    <p>It replaces your files in the editor. You'll still need to run the checks, and the lesson then awards <b>half XP</b> (${Math.ceil(l.xp / 2)} instead of ${l.xp}).</p>
    <p class="muted">Tip: read the failing check's detail and hint first. Fixing it yourself is where the learning happens.</p>
    <div class="row-btns"><button class="btn" data-x="yes">Show solution</button><button class="btn ghost" data-close>Keep trying</button></div>`, (d, close) => {
    d.querySelector('[data-x=yes]').onclick = () => { close(); load(); };
  });
}

function copyScript() {
  const l = S.lesson;
  const files = editor.all();
  const lines = ['cd devops-dojo/lab', `mkdir -p lessons/${l.dir}/work`];
  for (const [name, text] of Object.entries(files)) {
    const dir = name.includes('/') ? name.slice(0, name.lastIndexOf('/')) : '';
    if (dir) lines.push(`mkdir -p "lessons/${l.dir}/work/${dir}"`);
    lines.push(`cat > "lessons/${l.dir}/work/${name}" <<'DOJO_EOF'`, text.replace(/\n?$/, ''), 'DOJO_EOF');
  }
  lines.push(`make check L=${l.dir} && make apply L=${l.dir} && make verify L=${l.dir}`);
  const script = lines.join('\n') + '\n';
  modal(`<h2>Your files as a shell script</h2><p>Paste this in a terminal at the folder where you cloned the repo.</p>
    <textarea rows="12" spellcheck="false" id="sh">${esc(script)}</textarea>
    <div class="row-btns"><button class="btn" data-x="copy">Copy</button><button class="btn ghost" data-close>Close</button></div><p class="muted small" id="shmsg"></p>`, (d) => {
    d.querySelector('[data-x=copy]').onclick = async () => { try { await navigator.clipboard.writeText(script); $('#shmsg').textContent = 'Copied.'; } catch { $('#sh').select(); $('#shmsg').textContent = 'Selected; press ⌘/Ctrl+C.'; } };
  });
}

// ---------------- events ----------------
function setPane(p) {
  S.pane = p;
  const el = $('.lesson');
  if (el) el.dataset.pane = p;
  document.querySelectorAll('.panes button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.pane === p)));
}

document.addEventListener('click', (e) => {
  const t = e.target.closest('button, a');
  if (!t) return;
  if (t.dataset.file) { S.activeFile = t.dataset.file; editor.show(S.activeFile); renderFileTabs(); if (S.result) editor.diagnose(S.result.errors || []); return; }
  if (t.dataset.otab) { S.outTab = t.dataset.otab; renderOut(); return; }
  if (t.dataset.pane && t.closest('.panes')) { setPane(t.dataset.pane); return; }
  switch (t.dataset.act) {
    case 'run': run(); break;
    case 'reset-file': editor.setFile(S.activeFile, S.lesson.files[S.activeFile]); onEdit(S.activeFile, S.lesson.files[S.activeFile]); break;
    case 'solution': solutionDialog(); break;
    case 'export': exportDialog(); break;
    case 'copy-script': copyScript(); break;
    case 'menu': document.body.classList.toggle('side-open'); break;
    default: break;
  }
  if (t.matches('#side a')) document.body.classList.remove('side-open');
});

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !$('#modal').hidden) { $('#modal').hidden = true; $('#modal').innerHTML = ''; }
});

function route() {
  const h = decodeURIComponent(location.hash.replace(/^#/, ''));
  if (h && byId.has(h)) renderLesson(h);
  else renderHome();
}
window.addEventListener('hashchange', route);
store.subscribe(() => { renderTop(); });

// boot
import { mergeProgress } from './storage.js';
window.__dojo = { mergeProgressFn: mergeProgress, store, grade, LESSONS };
setSync('local');
route();
// cloud sync lights up later (never blocks first render)
setTimeout(() => {
  store.connectCloud().then((ok) => { if (ok) { renderSide(); renderTop(); if (S.view === 'home') renderHome(); } });
}, 0);
