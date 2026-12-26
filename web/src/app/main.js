import { marked } from 'marked';
import { LESSONS } from '../content/generated.js';
import { MODULES } from '../content/modules.js';
import { grade } from '../engine/grade.js';
import { Store, mergeProgress } from './storage.js';
import { Editor } from './editor.js';
import { RANKS, ITEMS, RARITY, rankFor, elo, dailyOrders, dayKey, totalXp, onLessonPassed, openCrate, buy, useItem, streak, badges, puzzlePlan } from './game.js';
import { pilotHint } from './pilot.js';
import { sprite, logoMark, pieceImg, rankImg, scene, secondPortrait, tempoIcon, prizeIcon, itemIcon, brilliancy, boardMap, themeIcon } from './art.js';
import { MODULE_PIECE, TOUR, squareName } from '../world/tour.js';

const REPO = 'https://github.com/shreyasrkarthik/devops-dojo';
const $ = (s, r = document) => r.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const byId = new Map(LESSONS.map((l, i) => [l.id, { ...l, index: i }]));
const TYPE_LABEL = { code: 'Puzzle', debug: 'Blunder check', quiz: 'Quiz', concept: 'Study', boss: 'Endgame', master: 'Master game' };
const PAGES = ['home', 'board', 'puzzle', 'cabinet', 'scoresheet'];
const ALIASES = { chart: 'board', orders: 'puzzle', hold: 'cabinet', logbook: 'scoresheet', port: 'home' }; // links from earlier versions
marked.setOptions({ gfm: true });
const md = (s) => marked.parse(s || '');
const inline = (s) => md(s).replace(/^<p>|<\/p>\n?$/g, '');

const S = { view: 'home', lesson: null, activeFile: null, result: null, outTab: 'checks', pane: 'learn', running: false, quizPick: {}, quizChecked: false, hintLevel: 0, boardModule: null };
const store = new Store(setSync);
let editor;
let saveTimer;

// ---------------- derived ----------------
const P = () => store.progress;
const G = () => store.game;
const xpNow = () => totalXp(LESSONS, P());
const passed = (id) => P().lessons[id]?.status === 'passed';
const passedCount = () => LESSONS.filter((l) => passed(l.id)).length;
const nextLesson = () => LESSONS.find((l) => !passed(l.id)) || LESSONS[LESSONS.length - 1];
const modStats = (m) => { const ls = LESSONS.filter((l) => l.module === m.id); return { ls, done: ls.filter((l) => passed(l.id)).length }; };
const bonusLeft = () => Math.max(0, (G().tailwindUntil || 0) - Date.now());
const greeting = () => { const h = new Date().getHours(); return h < 5 ? 'Late night' : h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening'; };
const isMaster = (m) => m.track === 'master';
const isTrouble = (l) => l.module === 'incidents';
/** Today's chosen game, its progress and its plan of lessons (null if none chosen). */
function dailyGame() {
  const today = dayKey();
  const ord = G().orders?.date === today && G().orders.accepted ? G().orders : null;
  if (!ord) return null;
  const goal = dailyOrders(today).find((o) => o.id === ord.accepted);
  if (!goal) return null;
  const todayXp = G().xpDays?.[today] || 0;
  return { ...goal, todayXp, won: !!ord.rewarded, plan: puzzlePlan({ lessons: LESSONS, progress: P(), goal: goal.goal, todayXp, today }) };
}
const moveRow = (l, done) => `<li class="${done ? 'solved' : ''}"><a href="#${l.id}"><span class="mv-ic">${done ? '✓' : ''}</span><span class="mv-t">${esc(l.title)}<small>${esc(MODULES.find((m) => m.id === l.module)?.title || '')} · ${TYPE_LABEL[l.type]}</small></span><em>${done ? `+${P().lessons[l.id]?.xpEarned ?? l.xp}` : `+${l.xp}`} Elo</em></a></li>`;
const modPiece = (i, size, cls = '') => pieceImg(MODULE_PIECE[i] || 'pawn', size, 'ivory', cls);
const COURSE = MODULES.filter((m) => !isMaster(m)), MASTER = MODULES.filter(isMaster);
const MASTER_FIRST = LESSONS.find((l) => l.module === MASTER[0].id);

// ---------------- theme (light / dark) ----------------
// Follows the device setting until the player picks one with the header switch.
const THEME_KEY = 'gambit-theme';
const savedTheme = () => { try { return localStorage.getItem(THEME_KEY); } catch { return null; } };
const systemDark = matchMedia('(prefers-color-scheme: dark)');
const currentTheme = () => document.documentElement.dataset.theme || 'light';
function applyTheme(t) {
  document.documentElement.dataset.theme = t;
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', t === 'dark' ? '#141413' : '#faf9f5');
}
applyTheme(savedTheme() || (systemDark.matches ? 'dark' : 'light'));
systemDark.addEventListener?.('change', (e) => { if (!savedTheme()) { applyTheme(e.matches ? 'dark' : 'light'); renderTop(); } });
function toggleTheme() {
  const next = currentTheme() === 'dark' ? 'light' : 'dark';
  try { localStorage.setItem(THEME_KEY, next); } catch {}
  applyTheme(next);
  renderTop();
}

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
  const tb = bonusLeft();
  $('#nav').innerHTML = [['home', 'Home', 'Home'], ['board', 'The Board', 'Board'], ['puzzle', 'Daily Puzzle', 'Puzzle'], ['cabinet', 'Trophy Cabinet', 'Cabinet'], ['scoresheet', 'Scoresheet', 'Scores']]
    .map(([id, label, short]) => `<a href="#${id}" class="${S.view === id ? 'on' : ''}" ${id === 'cabinet' && G().crates.length ? `data-badge="${G().crates.length}"` : ''}><span class="full">${label}</span><span class="short">${short}</span></a>`).join('');
  $('#stats').innerHTML = `
    ${tb ? `<span class="chip bonus" title="Time bonus: double Elo gains">Time bonus ${Math.ceil(tb / 60000)}m</span>` : ''}
    <span class="chip run" title="Days in a row with practice"><b>${streak(P().days)}</b>&nbsp;day unbeaten run</span>
    <a class="chip tempo" href="#cabinet" title="Tempo">${tempoIcon()} <b>${G().pearls || 0}</b></a>
    <a class="rank" href="#cabinet" title="${r.next ? `${r.next - xp} Elo to ${r.nextName}` : 'Top title'}">
      <span class="rpiece">${rankImg(r.index, 36)}</span>
      <span class="rk"><span class="rn">${r.name}</span><span class="xpbar"><i style="width:${r.pct}%"></i></span><span class="xpn"><b>${elo(xp)}</b> Elo</span></span>
    </a>
    <button class="themebtn" data-act="theme" aria-label="Switch to ${currentTheme() === 'dark' ? 'light' : 'dark'} theme" title="Switch to ${currentTheme() === 'dark' ? 'light' : 'dark'} theme">${themeIcon(currentTheme() === 'dark')}</button>`;
}
setInterval(() => { if (bonusLeft() || $('.chip.bonus')) renderTop(); }, 30000);

// ---------------- drawer (all lessons) ----------------
function renderDrawer() {
  const cur = S.lesson?.id;
  $('#drawer').innerHTML = `<div class="dhead"><b>All openings</b><button class="x" data-act="drawer" aria-label="Close">✕</button></div>
  ${MODULES.map((m, i) => {
    const { ls, done } = modStats(m);
    const open = ls.some((l) => l.id === cur) || (!cur && m.id === nextLesson().module);
    return `<details class="mod" ${open ? 'open' : ''}><summary><span class="mn">${i + 1}</span><span class="mt">${esc(m.title)}</span><span class="mc">${done}/${ls.length}</span></summary>
      <ol>${ls.map((l) => `<li><a href="#${l.id}" class="${l.id === cur ? 'on' : ''}" data-st="${P().lessons[l.id]?.status || ''}"><span class="dot"></span><span class="lt">${esc(l.title)}</span>${l.type !== 'code' ? `<em class="tag t-${l.type}">${TYPE_LABEL[l.type]}</em>` : ''}</a></li>`).join('')}</ol></details>`;
  }).join('')}`;
}

const progressBar = (done, total) => `<span class="bar" aria-label="${done} of ${total} done"><i style="width:${total ? Math.round((done / total) * 100) : 0}%"></i></span>`;

// ---------------- HOME ----------------
function openingCard(m, nl) {
  const i = MODULES.indexOf(m);
  const { ls, done: d } = modStats(m);
  const target = ls.find((l) => !passed(l.id)) || ls[0];
  return `<a class="opening ${m.id === 'incidents' ? 'trouble' : ''} ${d === ls.length ? 'mastered' : ''} ${m.id === nl.module ? 'now' : ''}" href="#${target.id}">
    <span class="op-piece">${modPiece(i, 72)}</span>
    <span class="pn">${String(i + 1).padStart(2, '0')} · ${squareName(TOUR[i])}</span>
    <h3>${esc(m.title)}</h3><p>${esc(m.blurb)}</p>
    ${progressBar(d, ls.length)}<span class="pm">${d === ls.length ? 'Mastered' : d ? `${d}/${ls.length} · continue` : `${ls.length} ${isMaster(m) ? 'master games' : 'lessons'}`}</span></a>`;
}
function renderHome() {
  S.view = 'home'; S.lesson = null;
  document.body.dataset.view = 'home';
  const done = passedCount();
  const nl = nextLesson();
  const xp = xpNow();
  const r = rankFor(xp);
  const today = dayKey();
  const ord = G().orders?.date === today ? G().orders : null;
  const goal = ord?.accepted ? dailyOrders(today).find((o) => o.id === ord.accepted) : null;
  const todayXp = G().xpDays?.[today] || 0;
  const curMod = MODULES.find((m) => m.id === nl.module);
  const cm = modStats(curMod);
  $('#main').innerHTML = `
  <section class="hero">
    <div class="hero-copy">
      <p class="eye">${greeting()}, ${esc(r.name)}<span class="eye-more"> · Kubernetes · Helm · Terraform</span></p>
      <h1>Learn Kubernetes<br>one move at a time.</h1>
      <p class="sub">${LESSONS.length} lessons, from "what is a container?" to Helm, Terraform and real production incidents. You write the YAML; a simulated cluster answers like <code>kubectl</code>.</p>
      <div class="cta"><a class="btn big" href="#${nl.id}">${done ? 'Continue your game' : 'Play your first move'}</a><a class="btn ghost big" href="#board">See the board</a></div>
      <p class="next">${done ? `Next move: <b>${esc(nl.title)}</b> · ${done}/${LESSONS.length} complete` : 'New here? Zero to Cluster assumes nothing.'}${passed(MASTER_FIRST.id) ? '' : ` Already senior? <a href="#${MASTER_FIRST.id}">Start with a master game</a>.`}</p>
    </div>
    ${scene('hero', 'hero-art', 'An orange chess king on a board under a rising sun, the black army waiting across it')}
  </section>
  <section class="cards3">
    ${(() => {
      const dg = dailyGame();
      if (!dg) return `<a class="card" href="#puzzle"><h3>Daily puzzle</h3><p>Pick today's game: Blitz, Rapid or Classical.</p><small>Win it for a prize envelope</small></a>`;
      if (dg.won) return `<a class="card" href="#cabinet"><h3>Daily puzzle · ${esc(dg.title)}</h3><p>Won. Your prize is waiting.</p>${progressBar(1, 1)}<small>Open it in the trophy cabinet</small></a>`;
      const nxt = dg.plan.next[0];
      return `<a class="card" href="${nxt ? `#${nxt.id}` : '#puzzle'}"><h3>Daily puzzle · ${esc(dg.title)}</h3><p>${nxt ? `Next move: ${esc(nxt.title)}` : `${dg.todayXp}/${dg.goal} Elo`}</p>${progressBar(Math.min(dg.todayXp, dg.goal), dg.goal)}<small>${dg.todayXp}/${dg.goal} Elo · ${dg.plan.need} to go</small></a>`;
    })()}
    <a class="card" href="#${nl.id}"><h3>Current opening</h3><p>${esc(curMod.title)}</p>${progressBar(cm.done, cm.ls.length)}<small>${cm.done} of ${cm.ls.length} lessons</small></a>
    <a class="card" href="#cabinet"><h3>${r.next ? 'Next title' : 'Your title'}</h3><p>${r.next ? `${esc(r.nextName)} at ${elo(r.next)}` : esc(r.name)}</p>${progressBar(r.pct, 100)}<small>${r.next ? `${r.next - xp} Elo to go` : 'The top of the ladder'}</small></a>
  </section>
  <section class="openings">
    <header class="sec"><h2>The openings</h2><p>${COURSE.length} modules, played in order along a knight's tour. Each one ends when you've solved all its lessons.</p></header>
    <div class="grid">${COURSE.map((m) => openingCard(m, nl)).join('')}</div>
  </section>
  <section class="openings master">
    <header class="sec"><h2>Master games</h2><p>For engineers who already ship to Kubernetes. No fill-in-the-blanks: you predict, write from an empty file, run it on a real cluster, break it, and explain it like you would in a senior or staff interview. Play them in any order.</p></header>
    <div class="grid">${MASTER.map((m) => openingCard(m, nl)).join('')}
      <div class="setup"><h3>Set up your real board once</h3><p>Docker, <code>kind</code> 0.33+, <code>kubectl</code>, <code>helm</code> and Node 20+. About 8 GB of free memory is comfortable.</p>
        <pre class="cmd"><code>git clone ${REPO}.git
cd devops-dojo/lab
make prereqs     # checks your tools
make cluster     # 3 nodes in Docker</code></pre>
        <p class="small muted">Inspired by Kelsey Hightower's <a href="https://github.com/kelseyhightower/kubernetes-the-hard-way">Kubernetes the Hard Way</a>: take the long route, so you know what each step does.</p></div></div>
  </section>
  <section class="how">
    <div><h3>Study the theory</h3><p>Nodes, pods, ReplicaSets, Services: explained plainly, from zero, before you touch YAML.</p></div>
    <div><h3>Make your move</h3><p>Write real manifests, Helm charts, Terraform and CI pipelines in the editor, checked as you go.</p></div>
    <div><h3>Read the board</h3><p>See API-server errors, pod statuses, events and curl through ingress, just like kubectl.</p></div>
    <div><h3>Play over the board</h3><p>Every lesson also runs on a real <a href="${REPO}">KIND cluster</a> with <code>make apply</code> and <code>make verify</code>.</p></div>
  </section>`;
  renderTop(); renderDrawer();
  window.scrollTo(0, 0);
}

// ---------------- THE BOARD ----------------
function renderBoard() {
  S.view = 'board'; S.lesson = null;
  document.body.dataset.view = 'board';
  const current = nextLesson().module;
  S.boardModule ||= current;
  const modules = MODULES.map((m) => { const { ls, done } = modStats(m); return { id: m.id, title: m.title, done, total: ls.length }; });
  $('#main').innerHTML = `<section class="boardpage">
    <div class="board-map">${boardMap({ modules, current, tour: TOUR, pieceFor: (i) => MODULE_PIECE[i] })}</div>
    <aside class="board-side"><header class="board-title"><h1>The Board</h1><p>Your course is a knight's tour across the board. Filled medallions are openings you've mastered, the orange one is where your king stands, and the dotted trail shows the way ahead. Tap a square.</p></header>
    <div id="boardSide"></div></aside></section>`;
  renderBoardSide();
  markBoard();
  renderTop(); renderDrawer();
  window.scrollTo(0, 0);
}
const markBoard = () => document.querySelectorAll('.b-med').forEach((g) => g.classList.toggle('sel', g.dataset.mod === S.boardModule));
function pickModule(id) { S.boardModule = id; markBoard(); renderBoardSide(true); }
function renderBoardSide(fromPick = false) {
  const side = $('#boardSide');
  if (!side) return;
  side.innerHTML = MODULES.map((m, i) => {
    const { ls, done } = modStats(m);
    return `<details class="bmod ${m.id === 'incidents' ? 'trouble' : ''}" ${m.id === S.boardModule ? 'open' : ''} data-mod="${m.id}">
      <summary><span class="bp">${modPiece(i, 34)}</span><span class="mt"><small>${i + 1} · ${squareName(TOUR[i])}</small>${esc(m.title)}</span><span class="mc">${done}/${ls.length}</span></summary>
      <p>${esc(m.blurb)}</p>
      <ol>${ls.map((l) => `<li data-st="${P().lessons[l.id]?.status || ''}"><a href="#${l.id}"><span class="dot"></span>${esc(l.title)}</a> <em>${l.xp} Elo</em></li>`).join('')}</ol></details>`;
  }).join('');
  const open = side.querySelector('details[open]');
  if (!open) return;
  if (!matchMedia('(max-width: 900px)').matches) side.scrollTop = open.offsetTop - side.offsetTop - 8;
  else if (fromPick) open.scrollIntoView({ behavior: 'smooth', block: 'start' }); // phones: only move when the player tapped a square
}

// ---------------- DAILY PUZZLE ----------------
function renderPuzzle() {
  S.view = 'puzzle'; S.lesson = null;
  document.body.dataset.view = 'puzzle';
  const today = dayKey();
  const ord = G().orders?.date === today ? G().orders : null;
  const todayXp = G().xpDays?.[today] || 0;
  const g = dailyGame();
  const allDone = passedCount() === LESSONS.length;
  const game = g ? `<section class="game ${g.won ? 'won' : ''}" id="today-game">
      <div class="game-head">${prizeIcon(g.crate, 72)}<div><p class="eye">Today's game · ${esc(g.title)}</p>
        <h2>${g.won ? 'Won. Your prize is in the cabinet.' : `${Math.min(g.todayXp, g.goal)} of ${g.goal} Elo`}</h2>
        ${progressBar(Math.min(g.todayXp, g.goal), g.goal)}
        <p class="muted small">${g.won ? 'Keep playing if you like: every lesson still adds to your rating.' : `Solve lessons to earn Elo. ${g.plan.need} Elo to go${g.plan.next.length ? `, about ${g.plan.next.length} lesson${g.plan.next.length > 1 ? 's' : ''}` : ''}.`}</p></div>
        ${g.won ? `<a class="btn" href="#cabinet">Open your prize</a>` : g.plan.next[0] ? `<a class="btn big" href="#${g.plan.next[0].id}" data-x="next-move">Play the next move</a>` : ''}</div>
      ${!g.won && g.plan.next.length ? `<h3 class="mvh">Your moves for today</h3><ol class="movelist">${g.plan.next.map((l) => moveRow(l, false)).join('')}</ol>` : ''}
      ${!g.won && !g.plan.reachable ? '<p class="note">There aren’t enough unsolved lessons left to reach this target. Every lesson you solve still counts toward your rating.</p>' : ''}
      ${g.plan.solvedToday.length ? `<h3 class="mvh">Solved today</h3><ol class="movelist">${g.plan.solvedToday.map((l) => moveRow(l, true)).join('')}</ol>` : ''}
    </section>` : '';
  $('#main').innerHTML = `<section class="page">
    <header class="sec"><h1>Daily puzzle</h1><p>${allDone && !g ? 'You have solved every lesson, so there is no Elo left to win today. Revisit any lesson for practice.' : 'Choose today\'s game. Each one is a set of real lessons; solve enough of them to reach its Elo target and win a prize envelope. New games arrive at midnight.'}</p></header>
    ${game}
    <div class="orders ${g ? 'chosen' : ''}">${dailyOrders(today).map((o) => {
      const mine = ord?.accepted === o.id;
      const plan = puzzlePlan({ lessons: LESSONS, progress: P(), goal: o.goal, todayXp, today });
      return `<article class="order ${mine ? 'mine' : ''} r-${o.crate}">
        ${prizeIcon(o.crate, g ? 44 : 64)}
        <h3>${esc(o.title)}</h3><p>${esc(o.blurb)}</p><p class="goal">Earn <b>${o.goal} Elo</b> today</p>
        <p class="small">${plan.next.length && !mine ? `About ${plan.next.length} lesson${plan.next.length > 1 ? 's' : ''}, starting with “${esc(plan.next[0].title)}”` : ''}</p><p class="small muted">Prize: ${RARITY[o.crate].label}</p>
        ${mine ? '<p class="small chosen-tag">Your game today</p>'
          : ord?.accepted ? '<p class="small muted">You already chose today’s game.</p>' : allDone ? '' : `<button class="btn" data-order="${o.id}">Play this</button>`}
      </article>`;
    }).join('')}</div>
    <p class="muted center">Earned today: <b>${todayXp} Elo</b>. Prizes also come from mastering an opening (tournament prize) and surviving time trouble (championship prize).</p>
  </section>`;
  renderTop(); renderDrawer();
}

// ---------------- TROPHY CABINET ----------------
function renderCabinet() {
  S.view = 'cabinet'; S.lesson = null;
  document.body.dataset.view = 'cabinet';
  const g = G();
  const b = badges({ lessons: LESSONS, modules: MODULES, progress: P(), game: g });
  const xp = xpNow();
  const r = rankFor(xp);
  $('#main').innerHTML = `<section class="page cabinet">
    <header class="sec banner">${scene('trophy', 'banner-img', 'A polished copper trophy on a black marble plinth')}<div><h1>Trophy cabinet</h1><p>Your title, prizes, kit and brilliancies.</p></div></header>
    <div class="holdgrid">
      <section class="panel"><h2>Your title</h2>
        <div class="rankbig">${rankImg(r.index, 96, 'big')}<div><b class="rname">${esc(r.name)}</b><p><b>${elo(xp)}</b> Elo${r.next ? ` · ${r.next - xp} to ${esc(r.nextName)}` : ''}</p>${progressBar(r.pct, 100)}</div></div>
        <ol class="ranks">${RANKS.map((x, i) => `<li class="${i <= r.index ? 'got' : ''} ${i === r.index ? 'now' : ''}">${rankImg(i, 34)}<span>${x.name}</span><em>${elo(x.xp)}</em></li>`).join('')}</ol>
      </section>
      <section class="panel"><h2>Prize envelopes</h2>
        ${g.crates.length ? `<div class="crates">${g.crates.map((c) => `<div class="crate r-${c.rarity}">${prizeIcon(c.rarity, 64)}<b>${RARITY[c.rarity].label}</b><span class="small">${esc(c.source)}</span><button class="btn small" data-open="${c.id}">Open</button></div>`).join('')}</div>`
          : '<p class="muted">No prizes waiting. Win them with lessons, daily puzzles, mastered openings and time trouble.</p>'}
        <h2 class="mt">Your kit</h2>
        ${Object.entries(ITEMS).map(([k, it]) => `<div class="item">${itemIcon(k)}<div><b>${it.name} × ${g.items[k] || 0}</b><p class="small">${it.blurb}</p></div>
          ${k === 'tailwind' ? `<button class="btn small" data-use="tailwind" ${g.items.tailwind ? '' : 'disabled'}>${bonusLeft() ? 'Extend' : 'Start'}</button>` : ''}</div>`).join('')}
        <p class="small muted">Use an Engine eval from any lesson's Solution button.</p>
        <h2 class="mt">Shop</h2><p class="small">Spend Tempo on kit. You have ${tempoIcon()} <b>${g.pearls || 0}</b>.</p>
        ${Object.entries(ITEMS).map(([k, it]) => `<div class="item">${itemIcon(k, 30)}<b>${it.name}</b><button class="btn small ghost" data-buy="${k}" ${(g.pearls || 0) >= it.price ? '' : 'disabled'}>${tempoIcon(14)} ${it.price}</button></div>`).join('')}
      </section>
      <section class="panel wide"><h2>Brilliancies</h2><div class="flags">${b.map((x) => `<div class="flag ${x.earned ? 'got' : ''}" title="${esc(x.desc)}">${brilliancy(x.mark, x.earned)}<b>${esc(x.name)}</b><span class="small">${esc(x.desc)}</span></div>`).join('')}</div>
        <p class="small muted">${passedCount()}/${LESSONS.length} lessons · ${g.opened || 0} prizes opened · ${streak(P().days)}-day unbeaten run · <button class="link" data-act="export">Export / import progress</button></p></section>
    </div></section>`;
  renderTop(); renderDrawer();
}

// ---------------- SCORESHEET ----------------
function renderScoresheet() {
  S.view = 'scoresheet'; S.lesson = null;
  document.body.dataset.view = 'scoresheet';
  const notes = Object.entries(G().notes || {}).filter(([, v]) => v && v.trim());
  const rows = LESSONS.filter((l) => passed(l.id)).map((l) => ({ l, p: P().lessons[l.id] })).sort((a, b) => (a.p.passedAt || 0) - (b.p.passedAt || 0));
  $('#main').innerHTML = `<section class="page"><header class="sec"><h1>Scoresheet</h1><p>Every move you've made, and your own notes. Write a note under any lesson; together they become your personal Kubernetes cheat sheet.</p></header>
    ${rows.length ? `<ol class="moves">${rows.map(({ l, p }, i) => `<li><span class="mvn">${i + 1}.</span><a href="#${l.id}">${esc(l.title)}</a><em>+${p.xpEarned ?? l.xp}${p.revealed && !p.spyglass ? ' (engine)' : ''}</em></li>`).join('')}</ol>` : ''}
    ${notes.length ? `<div class="logs">${notes.map(([id, text]) => { const l = byId.get(id); return l ? `<article class="panel"><h3><a href="#${id}">${esc(l.title)}</a></h3><div class="prose">${md(esc(text))}</div></article>` : ''; }).join('')}</div>`
      : '<p class="muted center">No notes yet. Open any lesson and write a line in its scoresheet note.</p>'}</section>`;
  renderTop(); renderDrawer();
}

// ---------------- LESSON ----------------
/** On lesson pages: today's game progress, linking back to the puzzle page. */
function renderDailyChip() {
  const el = $('#dailyChip');
  if (!el) return;
  const g = dailyGame();
  el.innerHTML = g ? `<a class="daily-chip ${g.won ? 'won' : ''}" href="#puzzle" title="Today's game">${g.title} · ${g.won ? 'won' : `${Math.min(g.todayXp, g.goal)}/${g.goal} Elo`}</a>` : '';
}
const filesFor = (l) => ({ ...l.files, ...(P().lessons[l.id]?.files || {}) });

function localPanel(l) {
  if (!l.local) return `<p class="muted">${l.quiz ? 'Study lesson: nothing to run on a cluster.' : 'This lesson runs in CI, not in a cluster.'}</p>`;
  const extra = (l.local.needs || []).filter((n) => ['argocd', 'argo-rollouts'].includes(n));
  return `<p>Optional: play this lesson over the board, on a local <a href="https://kind.sigs.k8s.io/">KIND</a> cluster (Docker, kind, kubectl, helm${l.local.terraform ? ', terraform' : ''}).</p>
  <pre class="cmd"><code>git clone ${REPO}.git && cd devops-dojo/lab
make cluster${extra.length ? `\nmake ${extra.join(' ')}` : ''}
make start  L=${l.dir}
make check  L=${l.dir}
make apply  L=${l.dir} && make verify L=${l.dir}${l.local.broken ? `\nmake broken L=${l.dir}   # see the failure for real` : ''}</code></pre>
  <button class="btn small ghost" data-act="copy-script">Copy my files as a script</button>`;
}

// ---------------- MASTER GAMES (predict, learn, write, run and break, explain) ----------------
const rec = (l) => P().lessons[l.id] || {};
const stepHead = (n, title, sub) => `<header class="step-h"><span class="mn">${n}</span><div><h2>${title}</h2><p>${sub}</p></div></header>`;
const stepRail = () => `<nav class="steps" aria-label="Steps of this game">${['Predict', 'Learn', 'Write', 'Run and break', 'Explain'].map((t, i) => `<button data-step="${i + 1}"><span>${i + 1}</span>${t}</button>`).join('')}</nav>`;
function predictHtml(l) {
  const { picks = {}, shown = false } = rec(l).predict || {};
  const all = l.predict.every((_, i) => picks[i] !== undefined);
  return `<section class="mstep predict" id="step1">${stepHead(1, 'Predict', 'Commit to an answer before you know. Being wrong here is what makes it stick.')}
    ${l.predict.map((q, i) => `<fieldset class="q ${shown ? (picks[i] === q.answer ? 'right' : 'wrong') : ''}"><legend><span>${'abc'[i] || i + 1}</span><b>${inline(q.q)}</b></legend>
      ${q.options.map((o, j) => `<label class="opt ${shown && j === q.answer ? 'ans' : ''}"><input type="radio" name="pred${i}" data-pred="${i}" value="${j}" ${picks[i] === j ? 'checked' : ''} ${shown ? 'disabled' : ''}><span>${inline(o)}</span></label>`).join('')}
      ${shown ? `<div class="why">${picks[i] === q.answer ? '✓ ' : '✗ '}${md(q.explain)}</div>` : ''}</fieldset>`).join('')}
    ${shown ? '<button class="link" data-act="predict-again">Hide the answers and predict again</button>' : `<p class="lock">${all ? 'Locked in. Run the lab, then come back and check yourself.' : 'Pick one answer for each.'}</p><button class="btn small ghost" data-act="predict-show" ${all ? '' : 'disabled'}>I ran it. Show what really happens</button>`}</section>`;
}
function explainHtml(l) {
  const { text = '', shown = false, rubric = [] } = rec(l).explain || {};
  const e = l.explain;
  return `<section class="mstep explain" id="step5">${stepHead(5, 'Explain', 'If you can run it but not explain it, an interviewer sees no difference.')}
    <blockquote class="iq">${inline(e.question)}</blockquote>
    <p>Say your answer out loud for two minutes, then write the key points here. It is saved with your progress.</p>
    <div class="clockrow"><button class="btn small" data-act="talk">Start 2:00</button><span id="talk" role="timer" aria-live="off"></span></div>
    <textarea id="explain" rows="6" placeholder="My answer, in short points">${esc(text)}</textarea>
    ${shown ? `<div class="answers"><article><h3>A senior answer</h3><ul>${e.senior.map((x) => `<li>${inline(x)}</li>`).join('')}</ul></article>
      <article class="staff"><h3>What a staff engineer adds</h3><ul>${e.staff.map((x) => `<li>${inline(x)}</li>`).join('')}</ul></article></div>
      <h3 class="sc">Score yourself honestly <span id="score">${rubric.length}/${e.rubric.length}</span></h3>
      <div class="rubric">${e.rubric.map((x, i) => `<label class="opt"><input type="checkbox" data-rub="${i}" ${rubric.includes(i) ? 'checked' : ''}><span>${inline(x)}</span></label>`).join('')}</div>`
      : `<button class="btn small ghost" data-act="explain-show" ${text.trim() ? '' : 'disabled'}>Compare with a senior and a staff answer</button>`}</section>`;
}
const patchRec = (key, patch) => store.patchLesson(S.lesson.id, { [key]: { ...(rec(S.lesson)[key] || {}), ...patch } });
const redraw = (id, html) => { const el = $(id); if (el) el.outerHTML = html(S.lesson); };
function startTalk() {
  clearInterval(S.talk);
  const end = Date.now() + 120000;
  const tick = () => {
    const el = $('#talk'), left = Math.max(0, Math.round((end - Date.now()) / 1000));
    if (!el) return clearInterval(S.talk);
    el.textContent = left ? `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}` : "Time. Write down what you'd say better.";
    if (!left) clearInterval(S.talk);
  };
  tick(); S.talk = setInterval(tick, 500);
}

function renderLesson(id) {
  const l = byId.get(id);
  if (!l) return renderHome();
  S.view = 'lesson'; S.lesson = l; S.result = null; S.outTab = 'checks'; S.hintLevel = 0; S.pilotMin = undefined;
  S.quizPick = { ...(P().lessons[l.id]?.quiz || {}) };
  S.quizChecked = passed(l.id);
  document.body.dataset.view = 'lesson';
  const mod = MODULES.find((m) => m.id === l.module);
  const mi = MODULES.indexOf(mod);
  const st = P().lessons[l.id];
  const prev = LESSONS[l.index - 1], next = LESSONS[l.index + 1];
  const trouble = isTrouble(l);
  $('#main').innerHTML = `
  <div class="lesson ${trouble ? 'is-trouble' : ''}" data-pane="${S.pane}">
    <nav class="panes"><button data-pane="learn">Learn</button><button data-pane="code">${l.quiz ? 'Quiz' : 'Code'}</button>${l.quiz ? '' : '<button data-pane="output">Output</button>'}</nav>
    <article class="learn">
      ${trouble ? `<div class="trouble-banner">${scene(l.type === 'boss' ? 'endgame' : 'clock', 'tb-img', '')}<span>${l.type === 'boss' ? 'Endgame' : 'Time trouble'}</span></div>` : ''}
      <div class="lbar"><button class="btn small ghost" data-act="drawer">☰ Lessons</button><span class="crumbs">Opening ${mi + 1} · ${esc(mod.title)} · move ${l.index + 1}/${LESSONS.length}</span><span id="dailyChip"></span></div>
      <h1>${esc(l.title)}</h1>
      <p class="meta"><span class="tag t-${l.type}">${TYPE_LABEL[l.type]}</span><span class="xpv">${l.xp} Elo</span>${st?.status === 'passed' ? `<span class="tag t-done">Solved · +${st.xpEarned ?? l.xp} Elo</span>` : ''}</p>
      ${l.type === 'master' ? `${stepRail()}${predictHtml(l)}
      <section class="mstep" id="step2">${stepHead(2, 'Learn', 'Just enough to make sense of what you are about to see.')}<div class="prose">${md(l.theory)}</div></section>
      <section class="mstep task" id="step3">${stepHead(3, 'Write', 'From an empty file, by hand. The checks tell you what is missing.')}<div class="prose">${md(l.task)}</div></section>
      <section class="mstep" id="step4">${stepHead(4, 'Run and break', 'On your own cluster. Type the commands, and look at each result before the next.')}<div class="prose">${md(l.board)}</div><details class="local"><summary>Set up, and the make shortcuts</summary>${localPanel(l)}</details></section>
      ${explainHtml(l)}` : `<div class="prose">${md(l.theory)}</div>
      <section class="task"><h2>${l.quiz ? 'Quiz' : 'Your move'}</h2><div class="prose">${md(l.task)}</div></section>
      ${l.quiz ? '' : `<details class="local"><summary>${l.board ? 'Play it on a real KIND cluster: watch it really happen' : 'Play it on a real KIND cluster (optional)'}</summary>${localPanel(l)}${l.board ? `<div class="prose">${md(l.board)}</div>` : ''}</details>`}`}
      <details class="logbook" ${G().notes?.[l.id] ? 'open' : ''}><summary>Scoresheet note for this lesson</summary><textarea id="note" rows="4" placeholder="What clicked? What tripped you up? (Markdown OK)">${esc(G().notes?.[l.id] || '')}</textarea></details>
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
  renderDailyChip();
  renderPilot();
  renderTop(); renderDrawer();
  window.scrollTo(0, 0);
  if (!st) store.patchLesson(l.id, { status: 'started' });
}

function renderPilot() {
  const el = $('#pilot');
  if (!el || !S.lesson) return;
  const h = pilotHint(S.lesson, S.result, S.hintLevel);
  const canMore = S.result && !h.done && S.hintLevel < 2;
  el.classList.toggle('min', S.pilotMin ?? !S.result);
  el.classList.toggle('hint', !!S.result && !h.done);
  el.innerHTML = `<button class="pface" data-act="pilot-min" aria-label="Toggle Your Second">${secondPortrait(52)}</button><div class="pbody"><b>Your Second</b><div class="pmsg">${md(h.text)}</div>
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
  const dg = dailyGame(), nextUp = dg && !dg.won && dg.plan.next[0] ? dg.plan.next[0] : LESSONS[l.index + 1];
  body.innerHTML = `${r.passed ? `<div class="win"><b>Checkmate.</b> ${st?.xpEarned != null ? `+${st.xpEarned} Elo` : ''}${st?.revealed && !st?.spyglass ? ' (half: solution shown)' : ''}${dg ? ` <span class="small">· ${dg.title} ${dg.won ? 'won' : `${Math.min(dg.todayXp, dg.goal)}/${dg.goal}`}</span>` : ''} ${nextUp ? `<a class="btn small" href="#${nextUp.id}">${dg && !dg.won ? 'Next move' : 'Next lesson'} →</a>` : ''}</div>` : ''}
    <ul class="checks">${r.results.map((c) => `<li class="${c.pass ? 'pass' : 'fail'}"><span class="ic">${c.pass ? '✓' : '✗'}</span><div><span class="cmsg">${inline(c.msg)}</span>
      ${!c.pass && c.detail ? `<pre class="cd">${esc(c.detail)}</pre>` : ''}${!c.pass && c.hint ? `<details class="hint"><summary>Hint</summary>${md(c.hint)}</details>` : ''}</div></li>`).join('')}</ul>`;
}

/** Shared by code and quiz lessons when a lesson passes for the first time. */
function celebratePass(l, extraLessonPatch = {}) {
  const res = onLessonPassed({ lesson: l, lessons: LESSONS, modules: MODULES, progress: P(), game: G() });
  store.patchLesson(l.id, { ...extraLessonPatch, status: 'passed', passedAt: P().lessons[l.id]?.passedAt || Date.now(), ...res.lessonPatch, touch: true });
  if (Object.keys(res.gamePatch).length) store.patchGame(res.gamePatch);
  const xpE = res.events.find((e) => e.type === 'xp');
  const dg = dailyGame();
  if (xpE) toast(`<b>+${xpE.xp} Elo</b>${xpE.tailwind ? ' · time bonus ×2' : ''}${xpE.revealed ? ' · half (solution shown)' : ''}${dg ? `<br><span class="small">${dg.title}: ${dg.won ? 'won!' : `${Math.min(dg.todayXp, dg.goal)}/${dg.goal} Elo`}</span>` : ''}`);
  renderDailyChip();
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

// ---------------- quiz / study ----------------
function quizHtml(l) {
  return `<section class="bench quiz"><form id="quiz"><h2 class="qh">Quiz · ${l.quiz.length} questions</h2>
    ${l.quiz.map((q, i) => {
      const pick = S.quizPick[i];
      const show = S.quizChecked && pick !== undefined;
      return `<fieldset class="q ${show ? (pick === q.answer ? 'right' : 'wrong') : ''}"><legend><span>${i + 1}</span><b>${inline(q.q)}</b></legend>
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
    const dg = dailyGame(), nextUp = dg && !dg.won && dg.plan.next[0] ? dg.plan.next[0] : LESSONS[l.index + 1];
    $('#qnote').innerHTML = all ? `<b>All correct.</b> ${nextUp ? `<a class="btn small" href="#${nextUp.id}">${dg && !dg.won ? 'Next move' : 'Next lesson'} →</a>` : ''}` : `${right}/${l.quiz.length} correct. Read the explanations, then try again.`;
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
  const close = () => { d.hidden = true; d.innerHTML = ''; };
  d.onclick = (e) => { if (e.target === d || e.target.dataset.close !== undefined) close(); };
  onMount?.(d, close);
  d.querySelector('button, textarea')?.focus();
  return close;
}

function rewardDialog(rank, crates) {
  modal(`${rank ? `<div class="promo">${rankImg(rank.index, 140, 'big')}<p class="kick">New title</p><h2>${esc(rank.name)}</h2><p class="muted">${elo(rank.floor)} Elo</p></div>` : ''}
    ${crates.length ? `<h2>${crates.length === 1 ? 'You won a prize' : `You won ${crates.length} prizes`}</h2><div class="crates">${crates.map((c) => `<div class="crate r-${c.rarity}">${prizeIcon(c.rarity, 64)}<b>${RARITY[c.rarity].label}</b><span class="small">${esc(c.source)}</span></div>`).join('')}</div>` : ''}
    <div class="row-btns">${crates.length ? `<button class="btn" data-x="open">Open ${crates.length > 1 ? 'the first one' : 'it'} now</button>` : ''}<button class="btn ghost" data-close>${crates.length ? 'Later' : 'Continue'}</button></div>`, (d, close) => {
    d.querySelector('[data-x=open]')?.addEventListener('click', () => { close(); openCrateDialog(crates[0].id); });
  }, 'reward');
}

function openCrateDialog(id) {
  const g = G();
  const crate = g.crates.find((c) => c.id === id);
  if (!crate) return;
  const res = openCrate(g, id);
  modal(`<div class="envelope r-${crate.rarity}" id="envelope">${prizeIcon(crate.rarity, 140)}</div><div class="loot" id="loot" hidden>
      ${scene('trophy', 'loot-img', '')}
      <h2>${RARITY[crate.rarity].label}</h2>
      <p class="lootline">${tempoIcon(22)} <b>+${res.reward.pearls} Tempo</b></p>
      ${Object.keys(res.reward.items).map((k) => `<p class="lootline">${itemIcon(k, 30)} <b>+1 ${ITEMS[k].name}</b></p>`).join('')}
      <div class="row-btns"><button class="btn" data-close>Add to cabinet</button></div></div>`, () => {
    store.patchGame(res.gamePatch);
    const reveal = () => { $('#envelope')?.remove(); const lt = $('#loot'); if (lt) lt.hidden = false; renderTop(); if (S.view === 'cabinet') renderCabinet(); };
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return reveal();
    $('#envelope').classList.add('opening');
    setTimeout(reveal, 900);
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
  const ev = G().items.spyglass || 0;
  modal(`<h2>Look at the reference solution?</h2>
    <p>It replaces your files in the editor; you still press Run to pass.</p>
    <div class="choice">${itemIcon('spyglass', 36)}<div><b>Use an Engine eval</b> (you have ${ev})<p class="small">No Elo lost. Engine evals come from prizes or the shop.</p></div><button class="btn" data-x="spy" ${ev ? '' : 'disabled'}>Use Engine eval</button></div>
    <div class="choice"><div class="noicon">½</div><div><b>Reveal anyway</b><p class="small">This lesson then awards half Elo (${Math.ceil(l.xp / 2)} instead of ${l.xp}).</p></div><button class="btn ghost" data-x="yes">Reveal</button></div>
    <p class="muted small">Tip: ask Your Second for a nudge first. Finding the move yourself is where the learning happens.</p>
    <div class="row-btns"><button class="btn ghost" data-close>Keep trying</button></div>`, (d, close) => {
    d.querySelector('[data-x=spy]').onclick = () => { store.patchGame(useItem(G(), 'spyglass') || {}); close(); load({ revealed: true, spyglass: true }); renderTop(); };
    d.querySelector('[data-x=yes]').onclick = () => { close(); load({ revealed: true }); };
  });
}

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
  const med = e.target.closest?.('.b-med');
  if (med) { pickModule(med.dataset.mod); return; }
  const t = e.target.closest('button, a');
  if (!t) return;
  if (t.dataset.file) { S.activeFile = t.dataset.file; editor.show(S.activeFile); renderFileTabs(); if (S.result) editor.diagnose(S.result.errors || []); return; }
  if (t.dataset.otab) { S.outTab = t.dataset.otab; renderOut(); return; }
  if (t.dataset.pane && t.closest('.panes')) { setPane(t.dataset.pane); return; }
  if (t.dataset.step) { $(`#step${t.dataset.step}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' }); return; }
  if (t.dataset.order) {
    store.patchGame({ orders: { date: dayKey(), accepted: t.dataset.order, rewarded: false } });
    toast('Game on. Here are your moves.');
    renderPuzzle();
    $('#today-game')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    return;
  }
  if (t.dataset.open) { openCrateDialog(t.dataset.open); return; }
  if (t.dataset.buy) { const p = buy(G(), t.dataset.buy); if (p) { store.patchGame(p); toast(`Bought an ${ITEMS[t.dataset.buy].name}.`); renderCabinet(); } return; }
  if (t.dataset.use) { const p = useItem(G(), t.dataset.use); if (p) { store.patchGame(p); toast('Time bonus started: double Elo for 30 minutes.'); renderCabinet(); } return; }
  switch (t.dataset.act) {
    case 'run': run(); break;
    case 'reset-file': editor.setFile(S.activeFile, S.lesson.files[S.activeFile]); onEdit(); break;
    case 'solution': solutionDialog(); break;
    case 'export': exportDialog(); break;
    case 'copy-script': copyScript(); break;
    case 'hint': S.hintLevel = Math.min(2, S.hintLevel + 1); renderPilot(); break;
    case 'pilot-min': S.pilotMin = !$('#pilot')?.classList.contains('min'); $('#pilot')?.classList.toggle('min', S.pilotMin); break;
    case 'drawer': document.body.classList.toggle('drawer-open'); break;
    case 'theme': toggleTheme(); break;
    case 'predict-show': patchRec('predict', { shown: true }); redraw('#step1', predictHtml); break;
    case 'predict-again': patchRec('predict', { picks: {}, shown: false }); redraw('#step1', predictHtml); break;
    case 'explain-show': patchRec('explain', { text: $('#explain').value, shown: true }); redraw('#step5', explainHtml); break;
    case 'talk': startTalk(); break;
    default: break;
  }
  if (t.matches('#drawer a')) document.body.classList.remove('drawer-open');
});
document.addEventListener('change', (e) => {
  const { pred, rub } = e.target.dataset || {};
  if (!S.lesson || (pred === undefined && rub === undefined)) return;
  if (pred !== undefined) {
    patchRec('predict', { picks: { ...(rec(S.lesson).predict?.picks || {}), [pred]: Number(e.target.value) } });
    if (S.lesson.predict.every((_, i) => rec(S.lesson).predict.picks[i] !== undefined)) { $('[data-act=predict-show]').disabled = false; $('.lock').textContent = 'Locked in. Run the lab, then come back and check yourself.'; }
  } else {
    const rubric = [...document.querySelectorAll('[data-rub]:checked')].map((x) => Number(x.dataset.rub));
    patchRec('explain', { rubric });
    $('#score').textContent = `${rubric.length}/${S.lesson.explain.rubric.length}`;
  }
});
document.addEventListener('input', (e) => {
  if (e.target.id === 'explain' && S.lesson) {
    const b = $('[data-act=explain-show]'); if (b) b.disabled = !e.target.value.trim();
    clearTimeout(S.explainTimer);
    const id = S.lesson.id, text = e.target.value;
    S.explainTimer = setTimeout(() => store.patchLesson(id, { explain: { ...(P().lessons[id]?.explain || {}), text } }), 700);
    return;
  }
  if (e.target.id !== 'note' || !S.lesson) return;
  clearTimeout(S.noteTimer);
  const id = S.lesson.id, val = e.target.value;
  S.noteTimer = setTimeout(() => store.patchGame({ notes: { ...G().notes, [id]: val } }), 700);
});
document.addEventListener('keydown', (e) => {
  const med = e.target.closest?.('.b-med');
  if (med && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); pickModule(med.dataset.mod); return; }
  if (e.key !== 'Escape') return;
  if (!$('#modal').hidden) $('#modal').querySelector('[data-close]')?.click();
  document.body.classList.remove('drawer-open');
});

function route() {
  let h = decodeURIComponent(location.hash.replace(/^#/, ''));
  if (ALIASES[h]) { h = ALIASES[h]; history.replaceState(null, '', `#${h}`); }
  if (h && byId.has(h)) return renderLesson(h);
  ({ board: renderBoard, puzzle: renderPuzzle, cabinet: renderCabinet, scoresheet: renderScoresheet }[h] || renderHome)();
}
window.addEventListener('hashchange', route);
store.subscribe(() => renderTop());

// boot
document.body.insertAdjacentHTML('afterbegin', sprite());
$('#logo').innerHTML = `${logoMark(30)}<span>DevOps <i>Gambit</i></span>`;
window.__dojo = { store, grade, LESSONS, PAGES, theme: currentTheme };
setSync('local');
route();
setTimeout(() => { store.connectCloud().then((ok) => { if (ok) route(); }); }, 0);
