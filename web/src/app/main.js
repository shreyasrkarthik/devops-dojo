import { marked } from 'marked';
import { LESSONS } from '../content/generated.js';
import { MODULES } from '../content/modules.js';
import { grade } from '../engine/grade.js';
import { Store, mergeProgress } from './storage.js';
import { Editor } from './editor.js';
import { RANKS, ITEMS, RARITY, rankFor, dailyOrders, dayKey, totalXp, onLessonPassed, openCrate, buy, useItem, streak, badges } from './game.js';
import { pilotHint } from './pilot.js';
import { helmWheel, insignia, pilotPortrait, crateIcon, pearlIcon, itemIcon, flag } from './art.js';

const REPO = 'https://github.com/shreyasrkarthik/devops-dojo';
const $ = (s, r = document) => r.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const byId = new Map(LESSONS.map((l, i) => [l.id, { ...l, index: i }]));
const TYPE_LABEL = { code: 'Hands-on', debug: 'Debug', quiz: 'Quiz', concept: 'Concept', boss: 'Storm' };
const PAGES = ['home', 'chart', 'orders', 'hold', 'logbook'];
marked.setOptions({ gfm: true });
const md = (s) => marked.parse(s || '');
const inline = (s) => md(s).replace(/^<p>|<\/p>\n?$/g, '');

const S = { view: 'home', lesson: null, activeFile: null, result: null, outTab: 'checks', pane: 'learn', running: false, quizPick: {}, quizChecked: false, hintLevel: 0, world: null, modalWorld: null, chartModule: null };
const store = new Store(setSync);
let editor;
let saveTimer;
let worldMod = null; // lazily imported three.js world (keeps first paint fast)
const loadWorld = () => (worldMod ||= import('../world/world.js'));

// ---------------- derived ----------------
const P = () => store.progress;
const G = () => store.game;
const xpNow = () => totalXp(LESSONS, P());
const passed = (id) => P().lessons[id]?.status === 'passed';
const passedCount = () => LESSONS.filter((l) => passed(l.id)).length;
const nextLesson = () => LESSONS.find((l) => !passed(l.id)) || LESSONS[LESSONS.length - 1];
const modStats = (m) => { const ls = LESSONS.filter((l) => l.module === m.id); return { ls, done: ls.filter((l) => passed(l.id)).length }; };
const tailwindLeft = () => Math.max(0, (G().tailwindUntil || 0) - Date.now());
const greeting = () => { const h = new Date().getHours(); return h < 5 ? 'Night watch' : h < 12 ? 'Morning' : h < 18 ? 'Afternoon' : 'Evening'; };

// ---------------- world mounting ----------------
async function mountWorld(host, make) {
  disposeWorld();
  const token = (S.worldToken = Symbol('w'));
  try {
    const W = await loadWorld();
    if (S.worldToken !== token || !host.isConnected) return;
    if (!W.webglAvailable()) { host.classList.add('nowebgl'); return; }
    S.world = make(W);
    host.classList.add('live');
    window.__dojo.three = W.stats;
  } catch (e) {
    host.classList.add('nowebgl');
    console.warn('3D disabled:', e?.message);
  }
}
function disposeWorld() { S.worldToken = null; try { S.world?.dispose(); } catch {} S.world = null; }

// ---------------- sync chip ----------------
function setSync(state) {
  const el = $('#sync');
  if (!el) return;
  el.dataset.state = state;
  el.title = { local: 'Progress saved in this browser', cloud: 'Progress synced to your account', saving: 'Saving…', connecting: 'Connecting…', nostore: 'Storage blocked: progress will not be saved' }[state] || '';
}

// ---------------- top bar ----------------
function renderTop() {
  const xp = xpNow();
  const r = rankFor(xp);
  const tw = tailwindLeft();
  $('#nav').innerHTML = [['home', 'Port'], ['chart', 'Chart'], ['orders', 'Orders'], ['hold', 'Hold'], ['logbook', 'Logbook']]
    .map(([id, label]) => `<a href="#${id}" class="${S.view === id ? 'on' : ''}" ${id === 'hold' && G().crates.length ? `data-badge="${G().crates.length}"` : ''}>${label}</a>`).join('');
  $('#stats').innerHTML = `
    ${tw ? `<span class="chip tail" title="Tailwind: double XP">Tailwind ${Math.ceil(tw / 60000)}m</span>` : ''}
    <span class="chip" title="Days in a row at sea"><b>${streak(P().days)}</b>&nbsp;day streak</span>
    <a class="chip pearls" href="#hold" title="Pearls">${pearlIcon()} <b>${G().pearls || 0}</b></a>
    <a class="rank" href="#hold" title="${r.next ? `${r.next - xp} XP to ${r.nextName}` : 'Top rank'}">
      ${insignia(r.index, 34)}
      <span class="rk"><span class="rn">${r.name}</span><span class="xpbar"><i style="width:${r.pct}%"></i></span><span class="xpn">${xp} XP</span></span>
    </a>`;
}
setInterval(() => { if (tailwindLeft() || $('.chip.tail')) renderTop(); }, 30000);

// ---------------- drawer (all lessons) ----------------
function renderDrawer() {
  const cur = S.lesson?.id;
  $('#drawer').innerHTML = `<div class="dhead"><b>Voyage</b><button class="x" data-act="drawer" aria-label="Close">✕</button></div>
  ${MODULES.map((m, i) => {
    const { ls, done } = modStats(m);
    const open = ls.some((l) => l.id === cur) || (!cur && m.id === nextLesson().module);
    return `<details class="mod" ${open ? 'open' : ''}><summary><span class="mn">${i + 1}</span><span class="mt">${esc(m.title)}</span><span class="mc">${done}/${ls.length}</span></summary>
      <ol>${ls.map((l) => `<li><a href="#${l.id}" class="${l.id === cur ? 'on' : ''}" data-st="${P().lessons[l.id]?.status || ''}"><span class="dot"></span><span class="lt">${esc(l.title)}</span>${l.type !== 'code' ? `<em class="tag t-${l.type}">${TYPE_LABEL[l.type]}</em>` : ''}</a></li>`).join('')}</ol></details>`;
  }).join('')}`;
}

function stackBar(m) {
  const { ls } = modStats(m);
  return `<span class="stack" aria-label="${ls.filter((l) => passed(l.id)).length} of ${ls.length} done">${ls.map((l, i) => `<i class="${passed(l.id) ? 'f' : ''}" style="--c:${['#c23b2b', '#2459a6', '#2ec4b6', '#e8b130', '#ff6a2b', '#3f8f5a'][i % 6]}"></i>`).join('')}</span>`;
}

// ---------------- PORT (home) ----------------
function renderHome() {
  S.view = 'home'; S.lesson = null;
  document.body.dataset.view = 'home';
  const done = passedCount();
  const nl = nextLesson();
  const r = rankFor(xpNow());
  const today = dayKey();
  const ord = G().orders?.date === today ? G().orders : null;
  const goal = ord?.accepted ? dailyOrders(today).find((o) => o.id === ord.accepted) : null;
  const todayXp = G().xpDays?.[today] || 0;
  $('#main').innerHTML = `
  <section class="hero">
    <div class="hero3d" id="hero3d"></div>
    <div class="hero-ui">
      <div class="hero-copy">
        <p class="greet">${greeting()}, ${r.name}.</p>
        <h1>Ship Go and Java services to Kubernetes.</h1>
        <p class="sub">${LESSONS.length} hands-on lessons, from "what is a container?" to Helm, Terraform and real production incidents. You write the YAML; a simulated cluster answers like <code>kubectl</code>.</p>
        <div class="cta"><a class="btn big" href="#${nl.id}">${done ? 'Continue voyage' : 'Start at lesson 1'}</a><a class="btn ghost big" href="#chart">Open the chart</a></div>
        <p class="next">${done ? `Next: <b>${esc(nl.title)}</b> · ${done}/${LESSONS.length} complete` : 'New here? Zero to Cluster assumes nothing.'}</p>
      </div>
      <aside class="hero-card">
        <h3>Today's orders</h3>
        ${goal ? `<p><b>${esc(goal.title)}</b>: earn ${goal.goal} XP</p><div class="gauge"><i style="width:${Math.min(100, (todayXp / goal.goal) * 100)}%"></i></div><p class="small">${todayXp}/${goal.goal} XP${ord.rewarded ? ' · crate earned' : ''}</p>`
          : `<p>Pick one of three goals for today and earn a crate.</p><a class="btn small" href="#orders">Choose orders</a>`}
        <hr>
        <h3>In the hold</h3>
        <p class="hold-row">${crateIcon(G().crates[0]?.rarity || 'common', 40)}<span><b>${G().crates.length}</b> crate${G().crates.length === 1 ? '' : 's'} to open<br><span class="small">${G().items.spyglass || 0} spyglass · ${G().items.tailwind || 0} tailwind</span></span></p>
      </aside>
    </div>
  </section>
  <section class="ports">
    <header class="sec"><h2>Ports of call</h2><p>Eleven modules, sailed in order. Each container is a lesson.</p></header>
    <div class="grid">${MODULES.map((m, i) => {
      const { ls, done: d } = modStats(m);
      const target = ls.find((l) => !passed(l.id)) || ls[0];
      return `<a class="port ${m.id === 'incidents' ? 'storm' : ''} ${d === ls.length ? 'cleared' : ''}" href="#${target.id}">
        <span class="pn">${String(i + 1).padStart(2, '0')}</span>
        <h3>${esc(m.title)}</h3><p>${esc(m.blurb)}</p>
        ${stackBar(m)}<span class="pm">${d === ls.length ? 'Port cleared' : d ? `${d}/${ls.length} · continue` : `${ls.length} lessons`}</span></a>`;
    }).join('')}</div>
  </section>
  <section class="how">
    <div><h3>Learn from zero</h3><p>Nodes, pods, ReplicaSets, Services: explained plainly before you touch YAML.</p></div>
    <div><h3>Write it by hand</h3><p>Real manifests, Helm charts, Terraform and CI pipelines, checked as you go.</p></div>
    <div><h3>Read real output</h3><p>API-server errors, pod statuses, events and curl through ingress, just like kubectl.</p></div>
    <div><h3>Then do it for real</h3><p>Every lesson has a <a href="${REPO}">KIND lab</a> with <code>make apply</code> and <code>make verify</code>.</p></div>
  </section>`;
  renderTop(); renderDrawer();
  const host = $('#hero3d');
  mountWorld(host, (W) => W.portScene(host, { progress: done / LESSONS.length }));
  window.scrollTo(0, 0);
}

// ---------------- CHART ----------------
function renderChart() {
  S.view = 'chart'; S.lesson = null;
  document.body.dataset.view = 'chart';
  const current = nextLesson().module;
  S.chartModule ||= current;
  $('#main').innerHTML = `<section class="chart">
    <div class="chart3d" id="chart3d"><div class="chart-title"><h1>The chart</h1><p>Click a port to see its lessons. Your ship marks where you are.</p></div></div>
    <aside class="chart-side" id="chartSide"></aside></section>`;
  renderChartSide();
  renderTop(); renderDrawer();
  const host = $('#chart3d');
  mountWorld(host, (W) => W.chartScene(host, {
    modules: MODULES.map((m) => ({ id: m.id, title: m.title, ...(({ ls, done }) => ({ done, total: ls.length }))(modStats(m)) })),
    current,
    onPick: (id) => { S.chartModule = id; renderChartSide(); },
  }));
}
function renderChartSide() {
  const side = $('#chartSide');
  if (!side) return;
  side.innerHTML = MODULES.map((m, i) => {
    const { ls, done } = modStats(m);
    return `<details class="cmod ${m.id === 'incidents' ? 'storm' : ''}" ${m.id === S.chartModule ? 'open' : ''} data-mod="${m.id}">
      <summary><span class="mn">${i + 1}</span><span class="mt">${esc(m.title)}</span><span class="mc">${done}/${ls.length}</span></summary>
      <p>${esc(m.blurb)}</p>
      <ol>${ls.map((l) => `<li data-st="${P().lessons[l.id]?.status || ''}"><a href="#${l.id}"><span class="dot"></span>${esc(l.title)}</a> <em>${l.xp} XP</em></li>`).join('')}</ol></details>`;
  }).join('');
  // desktop: the side list scrolls on its own. Phones: the whole page scrolls, so never jump past the 3D chart
  const open = side.querySelector('details[open]');
  if (open && !matchMedia('(max-width: 900px)').matches) side.scrollTop = open.offsetTop - side.offsetTop - 8;
}

// ---------------- ORDERS ----------------
function renderOrders() {
  disposeWorld();
  S.view = 'orders'; S.lesson = null;
  document.body.dataset.view = 'orders';
  const today = dayKey();
  const ord = G().orders?.date === today ? G().orders : null;
  const todayXp = G().xpDays?.[today] || 0;
  $('#main').innerHTML = `<section class="page">
    <header class="sec"><h1>Today's orders</h1><p>Pick one goal for today. Hit it and a crate is craned into your hold. Orders reset at midnight.</p></header>
    <div class="orders">${dailyOrders(today).map((o) => {
      const mine = ord?.accepted === o.id;
      return `<article class="order ${mine ? 'mine' : ''} r-${o.crate}">
        ${crateIcon(o.crate, 64)}
        <h3>${esc(o.title)}</h3><p>${esc(o.blurb)}</p><p class="goal">Earn <b>${o.goal} XP</b> today</p><p class="small">Reward: ${RARITY[o.crate].label}</p>
        ${mine ? `<div class="gauge"><i style="width:${Math.min(100, (todayXp / o.goal) * 100)}%"></i></div><p class="small">${todayXp}/${o.goal} XP ${ord.rewarded ? '· completed, crate earned' : ''}</p>`
          : ord?.accepted ? '<p class="small muted">You already chose today’s orders.</p>' : `<button class="btn" data-order="${o.id}">Accept</button>`}
      </article>`;
    }).join('')}</div>
    <p class="muted center">Earned today: <b>${todayXp} XP</b>. Crates also come from clearing a module (rare) and surviving a storm lesson (epic).</p>
  </section>`;
  renderTop(); renderDrawer();
}

// ---------------- HOLD ----------------
function renderHold() {
  disposeWorld();
  S.view = 'hold'; S.lesson = null;
  document.body.dataset.view = 'hold';
  const g = G();
  const b = badges({ lessons: LESSONS, modules: MODULES, progress: P(), game: g });
  const xp = xpNow();
  const r = rankFor(xp);
  $('#main').innerHTML = `<section class="page">
    <header class="sec"><h1>The hold</h1><p>Your crates, gear and rank.</p></header>
    <div class="holdgrid">
      <section class="panel"><h2>Crates</h2>
        ${g.crates.length ? `<div class="crates">${g.crates.map((c) => `<div class="crate r-${c.rarity}">${crateIcon(c.rarity, 72)}<b>${RARITY[c.rarity].label}</b><span class="small">${esc(c.source)}</span><button class="btn small" data-open="${c.id}">Open</button></div>`).join('')}</div>`
          : '<p class="muted">No crates yet. Complete lessons, daily orders, modules and storms to earn them.</p>'}
      </section>
      <section class="panel"><h2>Gear</h2>
        ${Object.entries(ITEMS).map(([k, it]) => `<div class="item">${itemIcon(k)}<div><b>${it.name} × ${g.items[k] || 0}</b><p class="small">${it.blurb}</p></div>
          ${k === 'tailwind' ? `<button class="btn small" data-use="tailwind" ${g.items.tailwind ? '' : 'disabled'}>${tailwindLeft() ? 'Extend' : 'Hoist'}</button>` : ''}</div>`).join('')}
        <p class="small muted">Use a Spyglass from any lesson's Solution button.</p>
        <h2 class="mt">Chandlery</h2><p class="small">Spend pearls on gear. You have ${pearlIcon()} <b>${g.pearls || 0}</b>.</p>
        ${Object.entries(ITEMS).map(([k, it]) => `<div class="item">${itemIcon(k, 32)}<b>${it.name}</b><button class="btn small ghost" data-buy="${k}" ${(g.pearls || 0) >= it.price ? '' : 'disabled'}>${pearlIcon(14)} ${it.price}</button></div>`).join('')}
      </section>
      <section class="panel"><h2>Rank</h2>
        <div class="rankbig">${insignia(r.index, 72)}<div><b class="rname">${r.name}</b><p>${xp} XP${r.next ? ` · ${r.next - xp} to ${r.nextName}` : ''}</p><div class="gauge"><i style="width:${r.pct}%"></i></div></div></div>
        <ol class="ranks">${RANKS.map((x, i) => `<li class="${i <= r.index ? 'got' : ''}">${insignia(i, 26)}<span>${x.name}</span><em>${x.xp} XP</em></li>`).join('')}</ol>
      </section>
      <section class="panel wide"><h2>Signal flags</h2><div class="flags">${b.map((x) => `<div class="flag ${x.earned ? 'got' : ''}" title="${esc(x.desc)}">${flag(x.flag, x.earned)}<b>${esc(x.name)}</b><span class="small">${esc(x.desc)}</span></div>`).join('')}</div>
        <p class="small muted">${passedCount()}/${LESSONS.length} lessons · ${g.opened || 0} crates opened · ${streak(P().days)}-day streak · <button class="link" data-act="export">Export / import progress</button></p></section>
    </div></section>`;
  renderTop(); renderDrawer();
}

// ---------------- LOGBOOK ----------------
function renderLogbook() {
  disposeWorld();
  S.view = 'logbook'; S.lesson = null;
  document.body.dataset.view = 'logbook';
  const notes = Object.entries(G().notes || {}).filter(([, v]) => v && v.trim());
  $('#main').innerHTML = `<section class="page"><header class="sec"><h1>Logbook</h1><p>Your own notes, one page per lesson. Write them in the Logbook box under any lesson. They become your personal Kubernetes cheat sheet.</p></header>
    ${notes.length ? `<div class="logs">${notes.map(([id, text]) => { const l = byId.get(id); return l ? `<article class="panel"><h3><a href="#${id}">${esc(l.title)}</a></h3><div class="prose">${md(esc(text))}</div></article>` : ''; }).join('')}</div>`
      : '<p class="muted center">No entries yet. Open any lesson and write a line in its Logbook.</p>'}</section>`;
  renderTop(); renderDrawer();
}

// ---------------- LESSON ----------------
const filesFor = (l) => ({ ...l.files, ...(P().lessons[l.id]?.files || {}) });

function localPanel(l) {
  if (!l.local) return `<p class="muted">${l.quiz ? 'Concept lesson: nothing to run on a cluster.' : 'This lesson runs in CI, not in a cluster.'}</p>`;
  const extra = (l.local.needs || []).filter((n) => ['argocd', 'argo-rollouts'].includes(n));
  return `<p>Optional: run this lesson for real on a local <a href="https://kind.sigs.k8s.io/">KIND</a> cluster (Docker, kind, kubectl, helm${l.local.terraform ? ', terraform' : ''}).</p>
  <pre class="cmd"><code>git clone ${REPO}.git && cd devops-dojo/lab
make cluster${extra.length ? `\nmake ${extra.join(' ')}` : ''}
make start  L=${l.dir}
make check  L=${l.dir}
make apply  L=${l.dir} && make verify L=${l.dir}</code></pre>
  <button class="btn small ghost" data-act="copy-script">Copy my files as a script</button>`;
}

function renderLesson(id) {
  const l = byId.get(id);
  if (!l) return renderHome();
  disposeWorld();
  S.view = 'lesson'; S.lesson = l; S.result = null; S.outTab = 'checks'; S.hintLevel = 0; S.pilotMin = undefined;
  S.quizPick = { ...(P().lessons[l.id]?.quiz || {}) };
  S.quizChecked = passed(l.id);
  document.body.dataset.view = 'lesson';
  const mod = MODULES.find((m) => m.id === l.module);
  const mi = MODULES.indexOf(mod);
  const st = P().lessons[l.id];
  const prev = LESSONS[l.index - 1], next = LESSONS[l.index + 1];
  const storm = l.module === 'incidents';
  $('#main').innerHTML = `
  <div class="lesson ${storm ? 'is-storm' : ''}" data-pane="${S.pane}">
    <nav class="panes"><button data-pane="learn">Learn</button><button data-pane="code">${l.quiz ? 'Checkpoint' : 'Code'}</button>${l.quiz ? '' : '<button data-pane="output">Output</button>'}</nav>
    <article class="learn">
      ${storm ? '<div class="storm3d" id="storm3d"><span>Storm warning</span></div>' : ''}
      <div class="lbar"><button class="btn small ghost" data-act="drawer">☰ Lessons</button><span class="crumbs">Port ${mi + 1} · ${esc(mod.title)} · lesson ${l.index + 1}/${LESSONS.length}</span></div>
      <h1>${esc(l.title)}</h1>
      <p class="meta"><span class="tag t-${l.type}">${TYPE_LABEL[l.type]}</span><span class="xpv">${l.xp} XP</span>${st?.status === 'passed' ? `<span class="tag t-done">Completed · +${st.xpEarned ?? l.xp} XP</span>` : ''}</p>
      <div class="prose">${md(l.theory)}</div>
      <section class="task"><h2>${l.quiz ? 'Checkpoint' : 'Your orders'}</h2><div class="prose">${md(l.task)}</div></section>
      ${l.quiz ? '' : `<details class="local"><summary>Run it on a real KIND cluster (optional)</summary>${localPanel(l)}</details>`}
      <details class="logbook" ${G().notes?.[l.id] ? 'open' : ''}><summary>Logbook: your notes for this lesson</summary><textarea id="note" rows="4" placeholder="What clicked? What tripped you up? (Markdown OK)">${esc(G().notes?.[l.id] || '')}</textarea></details>
      <nav class="pn">${prev ? `<a href="#${prev.id}">← ${esc(prev.title)}</a>` : '<span></span>'}${next ? `<a href="#${next.id}">${esc(next.title)} →</a>` : ''}</nav>
    </article>
    ${l.quiz ? quizHtml(l) : `
    <section class="bench">
      <div class="files" role="tablist"></div>
      <div class="edwrap"><div id="ed"></div></div>
      <div class="toolbar">
        <button class="btn" data-act="run" title="⌘/Ctrl + Enter">Run checks</button>
        <button class="btn ghost" data-act="reset-file">Reset file</button>
        <button class="btn ghost" data-act="solution">${st?.revealed ? 'Solution shown' : 'Solution'}</button>
        <span class="tb-note" id="tbnote"></span>
      </div>
    </section>
    <section class="out"><div class="otabs" role="tablist"></div><div class="obody" id="obody"><p class="muted pad">Press <b>Run checks</b> to apply your files to the simulated cluster.</p></div></section>`}
    <aside class="pilot" id="pilot"></aside>
  </div>`;
  if (l.quiz) bindQuiz(l); else mountEditor(l);
  renderPilot();
  renderTop(); renderDrawer();
  window.scrollTo(0, 0);
  if (!st) store.patchLesson(l.id, { status: 'started' });
  if (storm) { const host = $('#storm3d'); mountWorld(host, (W) => W.stormScene(host)); }
}

function renderPilot() {
  const el = $('#pilot');
  if (!el || !S.lesson) return;
  const h = pilotHint(S.lesson, S.result, S.hintLevel);
  const canMore = S.result && !h.done && S.hintLevel < 2;
  el.classList.toggle('min', S.pilotMin ?? !S.result);
  el.classList.toggle('hint', !!S.result && !h.done);
  el.innerHTML = `<button class="pface" data-act="pilot-min" aria-label="Toggle the Pilot">${pilotPortrait(52)}</button><div class="pbody"><b>The Pilot</b><div class="pmsg">${md(h.text)}</div>
    <div class="pbtns">${canMore ? `<button class="link" data-act="hint">${S.hintLevel === 0 ? 'Give me a nudge' : 'Where exactly?'}</button>` : ''}<button class="link" data-act="pilot-min">Hide</button></div></div>`;
}

function mountEditor(l) {
  const files = filesFor(l);
  editor = new Editor($('#ed'), onEdit, run);
  editor.load(files);
  S.activeFile = Object.keys(files)[0];
  editor.show(S.activeFile);
  renderFileTabs();
}
function renderFileTabs() {
  $('.files').innerHTML = Object.keys(S.lesson.files).map((n) => `<button role="tab" aria-selected="${n === S.activeFile}" data-file="${esc(n)}">${esc(n)}</button>`).join('');
}
function onEdit() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    const l = S.lesson;
    if (!l || l.quiz) return;
    const changed = Object.fromEntries(Object.entries(editor.all()).filter(([k, v]) => l.files[k] !== v));
    store.patchLesson(l.id, { files: changed, status: passed(l.id) ? 'passed' : 'started' });
  }, 700);
}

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
  if (S.outTab !== 'checks') { body.innerHTML = `<pre class="term">${colorize(r.outputs[S.outTab] || '')}</pre>`; return; }
  const l = S.lesson, st = P().lessons[l.id];
  body.innerHTML = `${r.passed ? `<div class="win"><b>Cargo delivered.</b> ${st?.xpEarned != null ? `+${st.xpEarned} XP` : ''}${st?.revealed && !st?.spyglass ? ' (half: solution shown)' : ''} ${LESSONS[l.index + 1] ? `<a class="btn small" href="#${LESSONS[l.index + 1].id}">Next lesson →</a>` : ''}</div>` : ''}
    <ul class="checks">${r.results.map((c) => `<li class="${c.pass ? 'pass' : 'fail'}"><span class="ic">${c.pass ? '✓' : '✗'}</span><div><span class="cm">${inline(c.msg)}</span>
      ${!c.pass && c.detail ? `<pre class="cd">${esc(c.detail)}</pre>` : ''}${!c.pass && c.hint ? `<details class="hint"><summary>Hint</summary>${md(c.hint)}</details>` : ''}</div></li>`).join('')}</ul>`;
}

/** Shared by code and quiz lessons when a lesson passes for the first time. */
function celebratePass(l, extraLessonPatch = {}) {
  const res = onLessonPassed({ lesson: l, lessons: LESSONS, modules: MODULES, progress: P(), game: G() });
  store.patchLesson(l.id, { ...extraLessonPatch, status: 'passed', passedAt: P().lessons[l.id]?.passedAt || Date.now(), ...res.lessonPatch, touch: true });
  if (Object.keys(res.gamePatch).length) store.patchGame(res.gamePatch);
  const xpE = res.events.find((e) => e.type === 'xp');
  if (xpE) toast(`<b>+${xpE.xp} XP</b>${xpE.tailwind ? ' · tailwind ×2' : ''}${xpE.revealed ? ' · half (solution shown)' : ''}`);
  const crates = res.events.filter((e) => e.type === 'crate').map((e) => e.crate);
  const rank = res.events.find((e) => e.type === 'rank');
  if (rank || crates.length) setTimeout(() => rewardDialog(rank?.rank, crates), 700);
}

async function run() {
  if (S.running || !S.lesson || S.lesson.quiz) return;
  S.running = true;
  const btn = $('[data-act="run"]');
  if (btn) { btn.disabled = true; btn.textContent = 'Applying…'; }
  const l = S.lesson;
  try {
    const files = editor.all();
    const r = await grade(l, files);
    S.result = r; S.hintLevel = 0; S.pilotMin = r.passed || matchMedia('(max-width: 900px)').matches ? (S.pilotMin ?? true) : false;
    editor.diagnose(r.errors || []);
    const prev = P().lessons[l.id] || {};
    const changed = Object.fromEntries(Object.entries(files).filter(([k, v]) => l.files[k] !== v));
    if (r.passed && prev.status !== 'passed') celebratePass(l, { files: changed, attempts: (prev.attempts || 0) + 1 });
    else store.patchLesson(l.id, { files: changed, attempts: (prev.attempts || 0) + 1, touch: true, status: prev.status === 'passed' ? 'passed' : 'started' });
    S.outTab = 'checks';
    if (matchMedia('(max-width: 900px)').matches) setPane('output');
    renderOut(); renderPilot(); renderTop(); renderDrawer();
    const note = $('#tbnote');
    if (note) note.textContent = r.passed ? 'All checks pass' : `${r.results.filter((x) => !x.pass).length} check(s) failing`;
  } finally {
    S.running = false;
    if (btn) { btn.disabled = false; btn.textContent = 'Run checks'; }
  }
}

// ---------------- quiz / concept ----------------
function quizHtml(l) {
  return `<section class="bench quiz"><form id="quiz"><h2 class="qh">Checkpoint · ${l.quiz.length} questions</h2>
    ${l.quiz.map((q, i) => {
      const pick = S.quizPick[i];
      const show = S.quizChecked && pick !== undefined;
      return `<fieldset class="q ${show ? (pick === q.answer ? 'right' : 'wrong') : ''}"><legend><span>${i + 1}</span> ${inline(q.q)}</legend>
        ${q.options.map((o, j) => `<label class="opt ${show && j === q.answer ? 'ans' : ''}"><input type="radio" name="q${i}" value="${j}" ${pick === j ? 'checked' : ''}><span>${inline(o)}</span></label>`).join('')}
        ${show ? `<div class="why">${pick === q.answer ? '✓ ' : '✗ '}${md(q.explain)}</div>` : ''}</fieldset>`;
    }).join('')}
    <div class="toolbar"><button class="btn" type="submit">Check answers</button><span class="tb-note" id="qnote"></span></div></form></section>`;
}
function bindQuiz(l) {
  const form = $('#quiz');
  form.addEventListener('change', (e) => { const m = e.target.name?.match(/^q(\d+)$/); if (m) S.quizPick[m[1]] = Number(e.target.value); });
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    S.quizChecked = true;
    const right = l.quiz.filter((q, i) => S.quizPick[i] === q.answer).length;
    const all = right === l.quiz.length;
    const prev = P().lessons[l.id] || {};
    if (all && prev.status !== 'passed') celebratePass(l, { quiz: S.quizPick, attempts: (prev.attempts || 0) + 1 });
    else store.patchLesson(l.id, { quiz: S.quizPick, attempts: (prev.attempts || 0) + 1, touch: true, status: prev.status === 'passed' ? 'passed' : 'started' });
    form.closest('.bench').outerHTML = quizHtml(l);
    bindQuiz(l);
    $('#qnote').innerHTML = all ? `<b>All correct.</b> ${LESSONS[l.index + 1] ? `<a class="btn small" href="#${LESSONS[l.index + 1].id}">Next lesson →</a>` : ''}` : `${right}/${l.quiz.length} correct. Read the explanations, then try again.`;
    renderTop(); renderDrawer();
  });
}

// ---------------- dialogs & toasts ----------------
function toast(html) {
  const t = document.createElement('div');
  t.className = 'toast';
  t.innerHTML = html;
  $('#toasts').appendChild(t);
  setTimeout(() => t.classList.add('out'), 2600);
  setTimeout(() => t.remove(), 3200);
}

function modal(html, onMount, cls = '') {
  const d = $('#modal');
  d.innerHTML = `<div class="mbox ${cls}" role="dialog" aria-modal="true">${html}</div>`;
  d.hidden = false;
  const close = () => { try { S.modalWorld?.dispose(); } catch {} S.modalWorld = null; d.hidden = true; d.innerHTML = ''; };
  d.onclick = (e) => { if (e.target === d || e.target.dataset.close !== undefined) close(); };
  onMount?.(d, close);
  d.querySelector('button, textarea')?.focus();
  return close;
}

function rewardDialog(rank, crates) {
  modal(`${rank ? `<div class="promo">${insignia(rank.index, 96)}<p class="kick">Promotion</p><h2>${rank.name}</h2></div>` : ''}
    ${crates.length ? `<h2>${crates.length === 1 ? 'A crate was craned aboard' : `${crates.length} crates were craned aboard`}</h2><div class="crates">${crates.map((c) => `<div class="crate r-${c.rarity}">${crateIcon(c.rarity, 64)}<b>${RARITY[c.rarity].label}</b><span class="small">${esc(c.source)}</span></div>`).join('')}</div>` : ''}
    <div class="row-btns">${crates.length ? `<button class="btn" data-x="open">Open ${crates.length > 1 ? 'the first one' : 'it'} now</button>` : ''}<button class="btn ghost" data-close>${crates.length ? 'Later' : 'Aye'}</button></div>`, (d, close) => {
    d.querySelector('[data-x=open]')?.addEventListener('click', () => { close(); openCrateDialog(crates[0].id); });
  }, 'reward');
}

function openCrateDialog(id) {
  const g = G();
  const crate = g.crates.find((c) => c.id === id);
  if (!crate) return;
  const res = openCrate(g, id);
  modal(`<div class="crate3d" id="crate3d">${crateIcon(crate.rarity, 120)}</div><div class="loot" id="loot" hidden>
      <h2>${RARITY[crate.rarity].label}</h2>
      <p class="lootline">${pearlIcon(22)} <b>+${res.reward.pearls} pearls</b></p>
      ${Object.keys(res.reward.items).map((k) => `<p class="lootline">${itemIcon(k, 30)} <b>+1 ${ITEMS[k].name}</b></p>`).join('')}
      <div class="row-btns"><button class="btn" data-close>Stow it</button></div></div>`, async (d) => {
    store.patchGame(res.gamePatch);
    const reveal = () => { const lt = $('#loot'); if (lt) lt.hidden = false; renderTop(); if (S.view === 'hold') renderHold(); };
    const host = $('#crate3d');
    try {
      const W = await loadWorld();
      if (!W.webglAvailable() || matchMedia('(prefers-reduced-motion: reduce)').matches) return reveal();
      host.innerHTML = '';
      S.modalWorld = W.crateScene(host, { rarity: crate.rarity, onOpened: () => setTimeout(reveal, 250) });
    } catch { reveal(); }
  }, 'cratebox');
}

function solutionDialog() {
  const l = S.lesson;
  const st = P().lessons[l.id];
  const load = (patch) => {
    for (const [k, v] of Object.entries(l.solution)) editor.setFile(k, v);
    editor.show(S.activeFile);
    store.patchLesson(l.id, { ...patch, files: Object.fromEntries(Object.entries(l.solution).filter(([k, v]) => l.files[k] !== v)) });
    $('[data-act="solution"]').textContent = 'Solution shown';
  };
  if (st?.revealed || st?.status === 'passed') return load({});
  const spy = G().items.spyglass || 0;
  modal(`<h2>Look at the reference solution?</h2>
    <p>It replaces your files in the editor; you still press Run to pass.</p>
    <div class="choice">${itemIcon('spyglass', 36)}<div><b>Use a Spyglass</b> (you have ${spy})<p class="small">No XP lost. Spyglasses come from crates or the Chandlery.</p></div><button class="btn" data-x="spy" ${spy ? '' : 'disabled'}>Use Spyglass</button></div>
    <div class="choice"><div class="noicon">½</div><div><b>Reveal anyway</b><p class="small">This lesson then awards half XP (${Math.ceil(l.xp / 2)} instead of ${l.xp}).</p></div><button class="btn ghost" data-x="yes">Reveal</button></div>
    <p class="muted small">Tip: ask the Pilot for a nudge first. Fixing it yourself is where the learning happens.</p>
    <div class="row-btns"><button class="btn ghost" data-close>Keep trying</button></div>`, (d, close) => {
    d.querySelector('[data-x=spy]').onclick = () => { store.patchGame(useItemPatch('spyglass')); close(); load({ revealed: true, spyglass: true }); renderTop(); };
    d.querySelector('[data-x=yes]').onclick = () => { close(); load({ revealed: true }); };
  });
}
const useItemPatch = (k) => useItem(G(), k) || {};

function exportDialog() {
  const json = JSON.stringify(store.progress, null, 1);
  modal(`<h2>Export or import progress</h2>
    <p>Progress saves automatically ${store.mode === 'cloud' ? 'to your account' : 'in this browser'}. Copy this to back it up or move it to another device; paste a backup and press Import to restore it.</p>
    <textarea id="pjson" rows="10" spellcheck="false">${esc(json)}</textarea>
    <div class="row-btns"><button class="btn" data-x="copy">Copy</button><button class="btn ghost" data-x="import">Import pasted JSON</button><button class="btn ghost" data-x="reset">Reset all progress…</button><button class="btn ghost" data-close>Close</button></div>
    <p class="muted small" id="pmsg"></p>`, (d, close) => {
    d.querySelector('[data-x=copy]').onclick = async () => { try { await navigator.clipboard.writeText($('#pjson').value); $('#pmsg').textContent = 'Copied.'; } catch { $('#pjson').select(); $('#pmsg').textContent = 'Selected: press ⌘/Ctrl+C.'; } };
    d.querySelector('[data-x=import]').onclick = () => {
      try {
        const p = JSON.parse($('#pjson').value);
        if (!p || typeof p.lessons !== 'object') throw new Error('not a progress file');
        store.replaceAll(mergeProgress(store.progress, p));
        $('#pmsg').textContent = 'Imported.';
        renderTop();
      } catch (e) { $('#pmsg').textContent = `Could not import: ${e.message}`; }
    };
    d.querySelector('[data-x=reset]').onclick = (e) => {
      if (e.target.dataset.armed) { store.replaceAll({ v: 1, lessons: {}, days: [] }); close(); route(); return; }
      e.target.dataset.armed = '1'; e.target.textContent = 'Click again to erase everything';
    };
  });
}

function copyScript() {
  const l = S.lesson;
  const lines = ['cd devops-dojo/lab', `mkdir -p lessons/${l.dir}/work`];
  for (const [name, text] of Object.entries(editor.all())) {
    const dir = name.includes('/') ? name.slice(0, name.lastIndexOf('/')) : '';
    if (dir) lines.push(`mkdir -p "lessons/${l.dir}/work/${dir}"`);
    lines.push(`cat > "lessons/${l.dir}/work/${name}" <<'DOJO_EOF'`, text.replace(/\n?$/, ''), 'DOJO_EOF');
  }
  lines.push(`make check L=${l.dir} && make apply L=${l.dir} && make verify L=${l.dir}`);
  const script = lines.join('\n') + '\n';
  modal(`<h2>Your files as a shell script</h2><p>Paste this in a terminal where you cloned the repo.</p><textarea rows="12" spellcheck="false" id="sh">${esc(script)}</textarea>
    <div class="row-btns"><button class="btn" data-x="copy">Copy</button><button class="btn ghost" data-close>Close</button></div><p class="muted small" id="shmsg"></p>`, (d) => {
    d.querySelector('[data-x=copy]').onclick = async () => { try { await navigator.clipboard.writeText(script); $('#shmsg').textContent = 'Copied.'; } catch { $('#sh').select(); $('#shmsg').textContent = 'Selected: press ⌘/Ctrl+C.'; } };
  });
}

// ---------------- events ----------------
function setPane(p) {
  S.pane = p;
  const el = $('.lesson');
  if (el) el.dataset.pane = p;
}

document.addEventListener('click', (e) => {
  const t = e.target.closest('button, a');
  if (!t) return;
  if (t.dataset.file) { S.activeFile = t.dataset.file; editor.show(S.activeFile); renderFileTabs(); if (S.result) editor.diagnose(S.result.errors || []); return; }
  if (t.dataset.otab) { S.outTab = t.dataset.otab; renderOut(); return; }
  if (t.dataset.pane && t.closest('.panes')) { setPane(t.dataset.pane); return; }
  if (t.dataset.order) { store.patchGame({ orders: { date: dayKey(), accepted: t.dataset.order, rewarded: false } }); toast('Orders accepted. Fair winds.'); renderOrders(); return; }
  if (t.dataset.open) { openCrateDialog(t.dataset.open); return; }
  if (t.dataset.buy) { const p = buy(G(), t.dataset.buy); if (p) { store.patchGame(p); toast(`Bought a ${ITEMS[t.dataset.buy].name}.`); renderHold(); } return; }
  if (t.dataset.use) { const p = useItem(G(), t.dataset.use); if (p) { store.patchGame(p); toast('Tailwind hoisted: double XP for 30 minutes.'); renderHold(); } return; }
  switch (t.dataset.act) {
    case 'run': run(); break;
    case 'reset-file': editor.setFile(S.activeFile, S.lesson.files[S.activeFile]); onEdit(); break;
    case 'solution': solutionDialog(); break;
    case 'export': exportDialog(); break;
    case 'copy-script': copyScript(); break;
    case 'hint': S.hintLevel = Math.min(2, S.hintLevel + 1); renderPilot(); break;
    case 'pilot-min': S.pilotMin = !$('#pilot')?.classList.contains('min'); $('#pilot')?.classList.toggle('min', S.pilotMin); break;
    case 'drawer': document.body.classList.toggle('drawer-open'); break;
    default: break;
  }
  if (t.matches('#drawer a')) document.body.classList.remove('drawer-open');
});
document.addEventListener('input', (e) => {
  if (e.target.id !== 'note' || !S.lesson) return;
  clearTimeout(S.noteTimer);
  const id = S.lesson.id, val = e.target.value;
  S.noteTimer = setTimeout(() => store.patchGame({ notes: { ...G().notes, [id]: val } }), 700);
});
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape') return;
  if (!$('#modal').hidden) $('#modal').querySelector('[data-close]')?.click();
  document.body.classList.remove('drawer-open');
});

function route() {
  const h = decodeURIComponent(location.hash.replace(/^#/, ''));
  if (h && byId.has(h)) return renderLesson(h);
  ({ chart: renderChart, orders: renderOrders, hold: renderHold, logbook: renderLogbook }[h] || renderHome)();
}
window.addEventListener('hashchange', route);
store.subscribe(() => renderTop());

// boot
$('#logo').innerHTML = `${helmWheel(28)}<span>DevOps Dojo</span>`;
window.__dojo = { store, grade, LESSONS, three: null, PAGES };
setSync('local');
route();
setTimeout(() => { store.connectCloud().then((ok) => { if (ok) route(); }); }, 0);
