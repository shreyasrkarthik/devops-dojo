// DevOps Gambit game rules. Pure functions so they are unit-testable and identical on every device.
// Storage keys are kept from earlier versions so saved progress carries over:
//   pearls = Tempo, crates = prize envelopes, spyglass = Engine eval, tailwind = Time bonus.

/** Your XP is shown as an Elo rating: everyone starts at 800. */
export const ELO_START = 800;
export const elo = (xp) => ELO_START + xp;

/** Titles, each with the piece shown for it. Thresholds are in XP (Elo = 800 + XP). */
export const RANKS = [
  { xp: 0, name: 'Novice', piece: 'pawn' },
  { xp: 150, name: 'Club Player', piece: 'knight' },
  { xp: 400, name: 'Expert', piece: 'bishop' },
  { xp: 700, name: 'Candidate Master', piece: 'rook' },
  { xp: 1000, name: 'FIDE Master', piece: 'queen' },
  { xp: 1300, name: 'International Master', piece: 'king' },
  { xp: 1550, name: 'Grandmaster', piece: 'king-orange' },
];

export const ITEMS = {
  spyglass: { name: 'Engine eval', price: 40, blurb: 'See the reference solution without losing any Elo.' },
  tailwind: { name: 'Time bonus', price: 60, blurb: 'Double Elo gains for 30 minutes.' },
};
export const TAILWIND_MS = 30 * 60 * 1000;
export const RARITY = {
  common: { label: 'Club prize', pearls: [10, 25], items: { spyglass: 0.2 } },
  rare: { label: 'Tournament prize', pearls: [30, 60], items: { spyglass: 0.5, tailwind: 0.3 } },
  epic: { label: 'Championship prize', pearls: [80, 140], items: { spyglass: 1, tailwind: 0.6 } },
};

export function emptyGame() {
  return { pearls: 0, items: { spyglass: 1, tailwind: 0 }, crates: [], opened: 0, orders: null, tailwindUntil: 0, notes: {}, xpDays: {}, updatedAt: 0 };
}

export function rankFor(xp) {
  let i = 0;
  while (i + 1 < RANKS.length && xp >= RANKS[i + 1].xp) i++;
  const next = RANKS[i + 1];
  return { index: i, name: RANKS[i].name, piece: RANKS[i].piece, elo: elo(xp), floor: RANKS[i].xp, next: next ? next.xp : null, nextName: next?.name || null, pct: next ? Math.round(((xp - RANKS[i].xp) / (next.xp - RANKS[i].xp)) * 100) : 100 };
}

export function dayKey(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** The daily puzzle: three goals of different length; pick one per day. */
export function dailyOrders(date = dayKey()) {
  const seed = [...date].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
  const bump = seed % 3; // 0..2
  return [
    { id: 'light', title: 'Blitz', goal: 30 + bump * 5, crate: 'common', blurb: 'A quick game: a little Elo today.' },
    { id: 'steady', title: 'Rapid', goal: 70 + bump * 10, crate: 'rare', blurb: 'A proper game. A solid session.' },
    { id: 'heavy', title: 'Classical', goal: 140 + bump * 15, crate: 'epic', blurb: 'A long game, for when you are in form.' },
  ];
}

/** Total XP from lesson records (xpEarned), with a fallback for records from before XP was stored. */
export function totalXp(lessons, progress) {
  return lessons.reduce((s, l) => {
    const p = progress.lessons[l.id];
    if (p?.status !== 'passed') return s;
    return s + (p.xpEarned ?? (p.revealed ? Math.ceil(l.xp / 2) : l.xp));
  }, 0);
}

/**
 * Called when a lesson passes. Returns { lessonPatch, gamePatch, events } where events
 * describe what to celebrate: xp, crates earned, rank change, order completed.
 */
export function onLessonPassed({ lesson, lessons, modules, progress, game, now = Date.now() }) {
  const prev = progress.lessons[lesson.id] || {};
  const events = [];
  if (prev.status === 'passed') return { lessonPatch: {}, gamePatch: {}, events: [{ type: 'repeat' }] };
  const tail = (game.tailwindUntil || 0) > now;
  let xp = prev.revealed && !prev.spyglass ? Math.ceil(lesson.xp / 2) : lesson.xp;
  if (tail) xp *= 2;
  const today = dayKey(new Date(now));
  const xpDays = { ...game.xpDays, [today]: (game.xpDays?.[today] || 0) + xp };
  const crates = [...(game.crates || [])];
  const mk = (rarity, source) => { const c = { id: `${now.toString(36)}-${crates.length}-${rarity}`, rarity, source, at: now }; crates.push(c); events.push({ type: 'crate', crate: c }); };
  const before = totalXp(lessons, progress);
  events.push({ type: 'xp', xp, tailwind: tail, revealed: !!(prev.revealed && !prev.spyglass) });

  const passedBefore = lessons.filter((l) => progress.lessons[l.id]?.status === 'passed').length;
  if (passedBefore === 0) mk('common', 'Your first move');
  if (lesson.type === 'boss' || lesson.module === 'incidents') mk('epic', `Survived time trouble: ${lesson.title}`);
  const mod = modules.find((m) => m.id === lesson.module);
  const modLessons = lessons.filter((l) => l.module === lesson.module);
  if (modLessons.every((l) => l.id === lesson.id || progress.lessons[l.id]?.status === 'passed')) mk('rare', `Opening mastered: ${mod?.title || lesson.module}`);

  let orders = game.orders;
  if (orders?.date === today && orders.accepted && !orders.rewarded) {
    const goal = dailyOrders(today).find((o) => o.id === orders.accepted);
    if (goal && xpDays[today] >= goal.goal) {
      orders = { ...orders, rewarded: true };
      mk(goal.crate, `Daily order: ${goal.title}`);
      events.push({ type: 'order', order: goal });
    }
  }
  const after = before + xp;
  const r0 = rankFor(before), r1 = rankFor(after);
  if (r1.index > r0.index) events.push({ type: 'rank', rank: r1 });
  return { lessonPatch: { xpEarned: xp }, gamePatch: { xpDays, crates, orders }, events };
}

/** Seeded RNG so opening the same crate id gives the same contents on every device. */
export function rng(seedStr) {
  let h = 2166136261;
  for (const ch of seedStr) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); }
  return () => { h ^= h << 13; h ^= h >>> 17; h ^= h << 5; return ((h >>> 0) % 100000) / 100000; };
}

export function openCrate(game, crateId) {
  const crate = (game.crates || []).find((c) => c.id === crateId);
  if (!crate) return null;
  const R = RARITY[crate.rarity] || RARITY.common;
  const r = rng(crate.id);
  const pearls = R.pearls[0] + Math.floor(r() * (R.pearls[1] - R.pearls[0] + 1));
  const items = {};
  for (const [k, p] of Object.entries(R.items)) if (r() < p) items[k] = 1;
  const nextItems = { ...game.items };
  for (const k of Object.keys(items)) nextItems[k] = (nextItems[k] || 0) + 1;
  return {
    reward: { pearls, items, rarity: crate.rarity },
    gamePatch: { pearls: (game.pearls || 0) + pearls, items: nextItems, crates: game.crates.filter((c) => c.id !== crateId), opened: (game.opened || 0) + 1 },
  };
}

export function buy(game, item) {
  const it = ITEMS[item];
  if (!it || (game.pearls || 0) < it.price) return null;
  return { pearls: game.pearls - it.price, items: { ...game.items, [item]: (game.items?.[item] || 0) + 1 } };
}

export function useItem(game, item, now = Date.now()) {
  if (!(game.items?.[item] > 0)) return null;
  const patch = { items: { ...game.items, [item]: game.items[item] - 1 } };
  if (item === 'tailwind') patch.tailwindUntil = Math.max(game.tailwindUntil || 0, now) + TAILWIND_MS;
  return patch;
}

export function streak(days = [], today = new Date()) {
  const set = new Set(days);
  const d = new Date(today);
  if (!set.has(dayKey(d))) d.setDate(d.getDate() - 1);
  let n = 0;
  while (set.has(dayKey(d))) { n++; d.setDate(d.getDate() - 1); }
  return n;
}

/**
 * The daily puzzle as concrete moves, so a chosen game is never a bare number:
 * lessons solved today, plus the next unsolved lessons in course order that cover the Elo still needed.
 * Uses each lesson's base Elo (a Time bonus or a revealed solution changes the real amount).
 */
export function puzzlePlan({ lessons, progress, goal, todayXp = 0, today = dayKey() }) {
  const solvedToday = lessons.filter((l) => {
    const p = progress.lessons[l.id];
    return p?.status === 'passed' && p.passedAt && dayKey(new Date(p.passedAt)) === today;
  });
  const need = Math.max(0, goal - todayXp);
  const next = [];
  let sum = 0;
  for (const l of lessons) {
    if (sum >= need) break;
    if (progress.lessons[l.id]?.status === 'passed') continue;
    next.push(l);
    sum += l.xp;
  }
  return { solvedToday, next, need, reachable: sum >= need };
}

/** Brilliancies (badges), computed from progress (never stored, so they can't drift). */
export function badges({ lessons, modules, progress, game }) {
  const passed = (id) => progress.lessons[id]?.status === 'passed';
  const modDone = (m) => lessons.filter((l) => l.module === m).every((l) => passed(l.id));
  const anyPassed = lessons.some((l) => passed(l.id));
  const list = [
    { id: 'first-line', name: 'First move', desc: 'Complete any lesson', earned: anyPassed, mark: '!' },
    { id: 'zero', name: 'Opening theory', desc: 'Finish Zero to Cluster', earned: modDone('basics'), mark: '!' },
    { id: 'first-pod', name: 'Pawn to e4', desc: 'Pass "Your first Pod"', earned: passed('first-pod'), mark: '!' },
    { id: 'storm', name: 'Out of time trouble', desc: 'Pass any Incident Day lesson', earned: lessons.some((l) => l.module === 'incidents' && passed(l.id)), mark: '!!' },
    { id: 'helm', name: 'Queen\'s Gambit', desc: 'Finish the Helm module', earned: modDone('helm'), mark: '!!' },
    { id: 'terraform', name: 'Castled', desc: 'Finish the Terraform module', earned: modDone('terraform'), mark: '!!' },
    { id: 'hardway', name: 'Endgame technique', desc: 'Finish The Hard Way', earned: modDone('hardway'), mark: '!!' },
    { id: 'clean', name: 'No engine needed', desc: 'Pass 10 lessons without seeing a solution', earned: lessons.filter((l) => passed(l.id) && !progress.lessons[l.id]?.revealed).length >= 10, mark: '!!' },
    { id: 'week', name: 'Unbeaten week', desc: 'Practice 7 days in a row', earned: streak(progress.days) >= 7, mark: '!' },
    { id: 'crates', name: 'Prize collector', desc: 'Open 10 prize envelopes', earned: (game.opened || 0) >= 10, mark: '!' },
    { id: 'all', name: 'Grandmaster', desc: 'Complete every lesson', earned: lessons.every((l) => passed(l.id)), mark: '!!' },
  ];
  return list;
}
