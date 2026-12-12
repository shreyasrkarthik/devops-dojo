// Progress storage.
//  - LocalStore: the browser (always on, instant).
//  - Cloud: when served as a Claude artifact with the `db` + `user` capabilities,
//    each lesson is one private doc at data/users/<id>/<lessonId>, so progress
//    follows the learner across devices. Merge rule: newest updatedAt wins.

import { emptyGame } from './game.js';

const KEY = 'devops-dojo:progress:v1';

export function emptyProgress() {
  return { v: 1, lessons: {}, days: [], game: emptyGame() };
}

function readLocal() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return emptyProgress();
    const p = JSON.parse(raw);
    return { ...emptyProgress(), ...p, lessons: p.lessons || {}, days: p.days || [], game: { ...emptyGame(), ...(p.game || {}) } };
  } catch {
    return emptyProgress();
  }
}

function writeLocal(p) {
  try { localStorage.setItem(KEY, JSON.stringify(p)); return true; } catch { return false; }
}

export function today() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** Merge two records of the same lesson: newest edit wins, but a pass is never lost. */
export function mergeLesson(x, y) {
  if (!x) return y;
  if (!y) return x;
  const [older, newer] = (x.updatedAt || 0) <= (y.updatedAt || 0) ? [x, y] : [y, x];
  const out = { ...older, ...newer };
  const passed = [x, y].filter((r) => r.status === 'passed');
  if (passed.length) {
    const first = passed.sort((a, b) => (a.passedAt || Infinity) - (b.passedAt || Infinity))[0];
    out.status = 'passed';
    out.passedAt = first.passedAt;
    out.revealed = first.revealed;
    if (first.quiz) out.quiz = first.quiz;
  }
  out.attempts = Math.max(x.attempts || 0, y.attempts || 0);
  return out;
}

/** Merge b into a, lesson by lesson; days are unioned. */
export function mergeProgress(a, b) {
  const out = { ...a, lessons: { ...a.lessons } };
  for (const [id, l] of Object.entries(b.lessons || {})) out.lessons[id] = mergeLesson(out.lessons[id], l);
  out.days = [...new Set([...(a.days || []), ...(b.days || [])])].sort().slice(-400);
  const ga = a.game || emptyGame(), gb = b.game || emptyGame();
  out.game = { ...emptyGame(), ...((gb.updatedAt || 0) > (ga.updatedAt || 0) ? gb : ga) };
  return out;
}

export class Store {
  constructor(onStatus) {
    this.p = readLocal();
    this.onStatus = onStatus || (() => {});
    this.cloud = null; // { db, uid }
    this.queue = new Map(); // docId -> body (latest pending)
    this.inflight = new Set();
    this.mode = 'local';
    this.listeners = new Set();
  }
  get progress() { return this.p; }
  lesson(id) { return this.p.lessons[id] || null; }
  subscribe(fn) { this.listeners.add(fn); return () => this.listeners.delete(fn); }
  emit() { for (const fn of this.listeners) fn(this.p); }

  patchLesson(id, patch) {
    const cur = this.p.lessons[id] || {};
    const next = { ...cur, ...patch, updatedAt: Date.now() };
    this.p.lessons[id] = next;
    if (patch.status === 'passed' || patch.touch) {
      const d = today();
      if (!this.p.days.includes(d)) this.p.days = [...this.p.days, d].slice(-400);
      this.enqueue('_meta', { days: this.p.days, updatedAt: Date.now() });
    }
    delete next.touch;
    this.persist(id, next);
    this.emit();
  }

  get game() { return this.p.game; }

  patchGame(patch) {
    this.p.game = { ...this.p.game, ...patch, updatedAt: Date.now() };
    writeLocal(this.p);
    if (this.cloud) this.enqueue('_game', this.p.game);
    this.emit();
  }

  replaceAll(p) {
    this.p = { ...emptyProgress(), ...p, game: { ...emptyGame(), ...(p.game || {}) } };
    writeLocal(this.p);
    if (this.cloud) {
      for (const [id, l] of Object.entries(this.p.lessons)) this.enqueue(id, l);
      this.enqueue('_meta', { days: this.p.days, updatedAt: Date.now() });
      this.enqueue('_game', this.p.game);
    }
    this.emit();
  }

  persist(id, body) {
    const ok = writeLocal(this.p);
    if (this.cloud) this.enqueue(id, body);
    else this.onStatus(ok ? 'local' : 'nostore');
  }

  enqueue(docId, body) {
    if (!this.cloud) return;
    this.queue.set(docId, body);
    this.onStatus('saving');
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.flush(), 900);
  }

  async flush() {
    if (!this.cloud) return;
    for (const [docId, body] of [...this.queue]) {
      if (this.inflight.has(docId)) continue; // one write at a time per doc
      this.queue.delete(docId);
      this.inflight.add(docId);
      try {
        await this.cloud.db.collection(`data/users/${this.cloud.uid}`).doc(docId).set(JSON.parse(JSON.stringify(body)));
      } catch (e) {
        if (e?.code === 'unavailable') { this.queue.set(docId, body); }
        else if (e?.code === 'invalid_argument' || e?.code === 'revoked' || e?.code === 'not_granted') { this.cloud = null; this.mode = 'local'; this.onStatus('local'); }
      } finally {
        this.inflight.delete(docId);
      }
    }
    if (this.queue.size) { clearTimeout(this.timer); this.timer = setTimeout(() => this.flush(), 1500); }
    else if (this.cloud) this.onStatus('cloud');
  }

  /** Try to connect to the Claude artifact store. Safe to call anywhere. */
  async connectCloud() {
    try {
      if (typeof window === 'undefined' || !window.claude || typeof window.claude.use !== 'function') return false;
      const [db, user] = await Promise.all([window.claude.use('db'), window.claude.use('user')]);
      if (!db || !user) return false;
      const uid = await user.id();
      if (!uid) return false;
      this.onStatus('connecting');
      const col = db.collection(`data/users/${uid}`);
      const snap = await Promise.race([col.get(), new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), 10000))]);
      const remote = emptyProgress();
      for (const d of snap.docs) {
        if (!d.exists) continue;
        const body = d.data();
        if (d.id === '_meta') remote.days = Array.isArray(body.days) ? body.days : [];
        else if (d.id === '_game') remote.game = { ...emptyGame(), ...body };
        else remote.lessons[d.id] = body;
      }
      const merged = mergeProgress(this.p, remote);
      this.cloud = { db, uid };
      this.mode = 'cloud';
      // push local entries that are newer than (or missing from) the cloud copy
      for (const [id, l] of Object.entries(merged.lessons)) {
        const r = remote.lessons[id];
        if (!r || JSON.stringify(r) !== JSON.stringify(l)) this.queue.set(id, l);
      }
      if (merged.days.length !== remote.days.length) this.queue.set('_meta', { days: merged.days, updatedAt: Date.now() });
      if (JSON.stringify(merged.game) !== JSON.stringify(remote.game)) this.queue.set('_game', merged.game);
      this.p = merged;
      writeLocal(this.p);
      this.emit();
      if (this.queue.size) this.flush(); else this.onStatus('cloud');
      return true;
    } catch {
      this.onStatus('local');
      return false;
    }
  }
}
