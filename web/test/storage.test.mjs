import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mergeLesson, mergeProgress } from '../src/app/storage.js';

test('newest edit wins for files', () => {
  const a = { status: 'started', files: { 'a.yaml': 'old' }, updatedAt: 1 };
  const b = { status: 'started', files: { 'a.yaml': 'new' }, updatedAt: 2 };
  assert.equal(mergeLesson(a, b).files['a.yaml'], 'new');
  assert.equal(mergeLesson(b, a).files['a.yaml'], 'new');
});
test('a pass is never lost to a newer "started" stub', () => {
  const passed = { status: 'passed', passedAt: 10, revealed: false, updatedAt: 10 };
  const stub = { status: 'started', updatedAt: 99 };
  const m = mergeLesson(passed, stub);
  assert.equal(m.status, 'passed');
  assert.equal(m.passedAt, 10);
  assert.equal(m.updatedAt, 99);
});
test('earliest pass keeps its revealed flag (no XP laundering)', () => {
  const p1 = { status: 'passed', passedAt: 5, revealed: true, updatedAt: 5 };
  const p2 = { status: 'passed', passedAt: 8, revealed: false, updatedAt: 8 };
  assert.equal(mergeLesson(p1, p2).revealed, true);
});
test('mergeProgress unions days and keeps lessons from both sides', () => {
  const m = mergeProgress({ lessons: { a: { status: 'passed', updatedAt: 1, passedAt: 1 } }, days: ['2026-12-01'] }, { lessons: { b: { status: 'started', updatedAt: 2 } }, days: ['2026-12-02', '2026-12-01'] });
  assert.deepEqual(Object.keys(m.lessons).sort(), ['a', 'b']);
  assert.deepEqual(m.days, ['2026-12-01', '2026-12-02']);
});
