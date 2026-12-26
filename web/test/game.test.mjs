import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rankFor, elo, RANKS, ITEMS, RARITY, puzzlePlan, dailyOrders, onLessonPassed, openCrate, buy, useItem, emptyGame, streak, badges, TAILWIND_MS } from '../src/app/game.js';
import { TOUR, MODULE_PIECE } from '../src/world/tour.js';
import { MODULES } from '../src/content/modules.js';
import { pilotHint } from '../src/app/pilot.js';

const lessons = [
  { id: 'a', module: 'basics', xp: 20, type: 'code', title: 'A' },
  { id: 'b', module: 'basics', xp: 20, type: 'code', title: 'B' },
  { id: 'c', module: 'incidents', xp: 40, type: 'boss', title: 'C' },
];
const modules = [{ id: 'basics', title: 'Zero' }, { id: 'incidents', title: 'Incidents' }];
const prog = (lessonsMap = {}) => ({ lessons: lessonsMap, days: [] });

test('titles and Elo: everyone starts at 800, Grandmaster is the orange king', () => {
  assert.equal(rankFor(0).name, 'Novice');
  assert.equal(rankFor(0).elo, 800);
  assert.equal(rankFor(150).name, 'Club Player');
  assert.equal(rankFor(99999).name, 'Grandmaster');
  assert.equal(rankFor(99999).piece, 'king-orange');
  assert.equal(rankFor(275).pct, 50);
  assert.equal(elo(420), 1220);
  assert.deepEqual(RANKS.map((r) => r.piece), ['pawn', 'knight', 'bishop', 'rook', 'queen', 'king', 'king-orange']);
  assert.equal(ITEMS.spyglass.name, 'Engine eval');
  assert.equal(ITEMS.tailwind.name, 'Time bonus');
  assert.equal(RARITY.epic.label, 'Championship prize');
});
test("the course board is a legal knight's tour with one piece per module", () => {
  assert.equal(TOUR.length, MODULES.length);
  assert.equal(MODULE_PIECE.length, MODULES.length);
  assert.equal(new Set(TOUR.map((t) => t.join())).size, TOUR.length);
  for (const [f, r] of TOUR) assert.ok(f >= 0 && f < 8 && r >= 0 && r < 8);
  for (let i = 1; i < TOUR.length; i++) {
    const d = [Math.abs(TOUR[i][0] - TOUR[i - 1][0]), Math.abs(TOUR[i][1] - TOUR[i - 1][1])].sort().join();
    assert.equal(d, '1,2', `step ${i} is a knight move`);
  }
  assert.equal(MODULE_PIECE[MODULES.findIndex((m) => m.id === 'incidents')], 'king');
});
test('first pass: xp, welcome crate; tailwind doubles; reveal halves', () => {
  const g = emptyGame();
  const r = onLessonPassed({ lesson: lessons[0], lessons, modules, progress: prog(), game: g, now: 1000 });
  assert.equal(r.lessonPatch.xpEarned, 20);
  assert.ok(r.events.some((e) => e.type === 'crate' && e.crate.rarity === 'common'));
  const t = onLessonPassed({ lesson: lessons[0], lessons, modules, progress: prog(), game: { ...g, tailwindUntil: 5000 }, now: 1000 });
  assert.equal(t.lessonPatch.xpEarned, 40);
  const h = onLessonPassed({ lesson: lessons[0], lessons, modules, progress: prog({ a: { revealed: true } }), game: g, now: 1000 });
  assert.equal(h.lessonPatch.xpEarned, 10);
  const s = onLessonPassed({ lesson: lessons[0], lessons, modules, progress: prog({ a: { revealed: true, spyglass: true } }), game: g, now: 1000 });
  assert.equal(s.lessonPatch.xpEarned, 20);
});
test('repeat passes give nothing; module completion gives a rare crate; storms give epic', () => {
  assert.deepEqual(onLessonPassed({ lesson: lessons[0], lessons, modules, progress: prog({ a: { status: 'passed' } }), game: emptyGame() }).events, [{ type: 'repeat' }]);
  const r = onLessonPassed({ lesson: lessons[1], lessons, modules, progress: prog({ a: { status: 'passed' } }), game: emptyGame() });
  assert.ok(r.events.some((e) => e.type === 'crate' && e.crate.rarity === 'rare'));
  const s = onLessonPassed({ lesson: lessons[2], lessons, modules, progress: prog({ a: { status: 'passed' } }), game: emptyGame() });
  assert.ok(s.events.some((e) => e.type === 'crate' && e.crate.rarity === 'epic'));
});
test('daily order completes once', () => {
  const now = new Date(2026, 11, 12, 10).getTime();
  const date = '2026-12-12';
  const goal = dailyOrders(date)[0].goal;
  const g = { ...emptyGame(), orders: { date, accepted: 'light', rewarded: false }, xpDays: { [date]: goal - 5 } };
  const r = onLessonPassed({ lesson: lessons[0], lessons, modules, progress: prog({ b: { status: 'passed' } }), game: g, now });
  assert.ok(r.events.some((e) => e.type === 'order'));
  assert.equal(r.gamePatch.orders.rewarded, true);
});
test('crates open deterministically; shop and items', () => {
  const g = { ...emptyGame(), crates: [{ id: 'x1-epic', rarity: 'epic' }] };
  const a = openCrate(g, 'x1-epic'), b = openCrate(g, 'x1-epic');
  assert.deepEqual(a.reward, b.reward);
  assert.ok(a.reward.pearls >= 80 && a.reward.pearls <= 140);
  assert.equal(a.reward.items.spyglass, 1);
  assert.equal(a.gamePatch.crates.length, 0);
  assert.equal(buy({ ...emptyGame(), pearls: 10 }, 'spyglass'), null);
  assert.equal(buy({ ...emptyGame(), pearls: 100 }, 'tailwind').pearls, 40);
  const u = useItem({ ...emptyGame(), items: { tailwind: 1 } }, 'tailwind', 1000);
  assert.equal(u.tailwindUntil, 1000 + TAILWIND_MS);
  assert.equal(useItem(emptyGame(), 'tailwind'), null);
});
test('streak counts consecutive days ending today or yesterday', () => {
  const t = new Date(2026, 11, 12);
  assert.equal(streak(['2026-12-10', '2026-12-11', '2026-12-12'], t), 3);
  assert.equal(streak(['2026-12-10', '2026-12-11'], t), 2);
  assert.equal(streak(['2026-12-09'], t), 0);
});
test('badges are computed from progress', () => {
  const b = badges({ lessons, modules, progress: prog({ a: { status: 'passed' } }), game: emptyGame() });
  assert.equal(b.find((x) => x.id === 'first-line').earned, true);
  assert.equal(b.find((x) => x.id === 'zero').earned, false);
});
test('pilot asks a question first, then nudges, never prints solutions', () => {
  const res = { results: [{ pass: false, msg: 'Selector matches', detail: 'The Deployment "x" is invalid: spec.template.metadata.labels: Invalid value: map[string]string{"app":"o"}: `selector` does not match template `labels`', hint: 'h' }], outputs: {}, errors: [] };
  assert.match(pilotHint({}, res, 0).text, /side by side/);
  assert.match(pilotHint({}, res, 1).text, /count their pods/);
  assert.equal(pilotHint({}, { results: [{ pass: true }], outputs: {} }, 0).done, true);
});

test('daily puzzle plan: next unsolved lessons cover the Elo still needed; solved-today listed', () => {
  const L = [{ id: 'a', xp: 15 }, { id: 'b', xp: 15 }, { id: 'c', xp: 20 }, { id: 'd', xp: 25 }];
  const today = '2026-12-13';
  const noon = new Date('2026-12-13T12:00:00').getTime(), yesterday = new Date('2026-12-12T12:00:00').getTime();
  let p = puzzlePlan({ lessons: L, progress: { lessons: {} }, goal: 40, todayXp: 0, today });
  assert.deepEqual(p.next.map((l) => l.id), ['a', 'b', 'c']);
  assert.equal(p.need, 40);
  assert.ok(p.reachable);
  const progress = { lessons: { a: { status: 'passed', passedAt: yesterday }, b: { status: 'passed', passedAt: noon, xpEarned: 15 } } };
  p = puzzlePlan({ lessons: L, progress, goal: 40, todayXp: 15, today });
  assert.deepEqual(p.solvedToday.map((l) => l.id), ['b']);
  assert.deepEqual(p.next.map((l) => l.id), ['c', 'd']);
  assert.equal(p.need, 25);
  p = puzzlePlan({ lessons: L, progress, goal: 40, todayXp: 40, today });
  assert.deepEqual(p.next, []);
  assert.equal(p.need, 0);
  p = puzzlePlan({ lessons: L, progress, goal: 200, todayXp: 0, today });
  assert.equal(p.reachable, false);
});
